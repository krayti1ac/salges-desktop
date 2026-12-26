import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCandidateFilePaths, readJsonSafely } from '@/lib/shared-paths'
import { DANONE_SUPPLIER_CATALOG } from '@/lib/danone-supplier-catalog'
import {
  SEED_T01_ARTICLES,
  calculateT01ArticleMetrics,
} from '@/lib/msAccessT01ArticlesEngine'
import {
  CLOTURES_VENDEURS_FILE,
  POS_OPERATIONS_FILE,
  normalizeDateToISO,
  normalizeSellerCode,
  sellerCodesMatch,
  type CloturesStore,
  type PosOperationRecord,
} from '@/lib/operational-loop-service'
import {
  computeTourneeProfitability,
  type ProfitabilityAvoirInput,
  type ProfitabilityCommissionRule,
  type ProfitabilityExchangeInput,
  type ProfitabilityExpenseInput,
  type ProfitabilitySaleLine,
  type TourneeProfitabilityReport,
} from '@/lib/finance/tournee-profitability-engine'

function toNum(v: unknown, fallback = 0): number {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''))
  return Number.isFinite(n) ? n : fallback
}

function asStr(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v.trim() : fallback
}

function isInDateRange(rawDate: string | undefined | null, fromISO: string, toISO: string): boolean {
  if (!rawDate) return false
  const iso = normalizeDateToISO(rawDate)
  return iso >= fromISO && iso <= toISO
}

function getDateRangeForPreset(preset: string, customFrom?: string | null, customTo?: string | null): {
  dateFrom: string
  dateTo: string
} {
  const now = new Date()
  const todayISO = now.toISOString().slice(0, 10)

  if (preset === 'today') {
    return { dateFrom: todayISO, dateTo: todayISO }
  }
  if (preset === 'week') {
    const start = new Date(now)
    const day = start.getDay()
    const diffToMonday = day === 0 ? 6 : day - 1
    start.setDate(start.getDate() - diffToMonday)
    return { dateFrom: start.toISOString().slice(0, 10), dateTo: todayISO }
  }
  if (preset === 'month') {
    const monthStart = `${todayISO.slice(0, 7)}-01`
    return { dateFrom: monthStart, dateTo: todayISO }
  }

  const from = customFrom && /^\d{4}-\d{2}-\d{2}$/.test(customFrom) ? customFrom : `${todayISO.slice(0, 7)}-01`
  const to = customTo && /^\d{4}-\d{2}-\d{2}$/.test(customTo) ? customTo : todayISO
  return from <= to ? { dateFrom: from, dateTo: to } : { dateFrom: to, dateTo: from }
}

async function buildProductCatalogMaps(): Promise<{
  purchaseCostByProduct: Record<string, number>
  productFamilyByProduct: Record<string, string>
}> {
  const costs: Record<string, number> = {}
  const families: Record<string, string> = {}

  const setCost = (key: string | undefined | null, value: number) => {
    const k = String(key || '').trim().toUpperCase()
    if (!k || !Number.isFinite(value) || value <= 0) return
    costs[k] = Number(value.toFixed(4))
  }

  const setFamily = (key: string | undefined | null, fam: string | undefined | null) => {
    const k = String(key || '').trim().toUpperCase()
    const f = String(fam || '').trim()
    if (!k || !f) return
    families[k] = f
  }

  // 1. Seed T01 Articles (MS Access net purchase cost TTC + category/family)
  for (const art of SEED_T01_ARTICLES) {
    const metrics = calculateT01ArticleMetrics(art)
    const netCost = metrics.pAchatNetTTC > 0 ? metrics.pAchatNetTTC : toNum(art.PrixAchat) || toNum(art.PrixAchatHT)
    if (netCost > 0) {
      setCost(art.CodeArticle, netCost)
    }
    const fam = asStr(art.CodeCategorie) || asStr(art.CodeFamille)
    if (fam) {
      setFamily(art.CodeArticle, fam)
    }
  }

  // 2. Danone Supplier Catalog (net factory purchase price after unit discount)
  for (const item of DANONE_SUPPLIER_CATALOG) {
    const netUnit = Math.max(0, toNum(item.puBrut) - toNum(item.tauxRemiseUnitaire))
    if (netUnit > 0) {
      setCost(item.codeInterne, netUnit)
      setCost(item.refUsine, netUnit)
      if (item.altRefUsine) setCost(item.altRefUsine, netUnit)
    }
  }

  // 3. YCOM catalog (PMP fallback + family when available)
  const yocomList = await readJsonSafely<Array<Record<string, unknown>>>(
    getCandidateFilePaths('shared-articles-yocom.json'),
    []
  )
  if (Array.isArray(yocomList)) {
    for (const row of yocomList) {
      const code = asStr(row?.code).toUpperCase()
      const ref = asStr(row?.ref).toUpperCase()
      const pmp = toNum(row?.pmp)
      if (pmp > 0) {
        if (code && !costs[code]) setCost(code, pmp)
        if (ref && !costs[ref]) setCost(ref, pmp)
      }
      const fam = asStr(row?.famille) || asStr(row?.categorie) || asStr(row?.family)
      if (fam) {
        if (code && !families[code]) setFamily(code, fam)
        if (ref && !families[ref]) setFamily(ref, fam)
      }
    }
  }

  // 4. Live Articles overrides (shared-article-images.json) take highest precedence
  const sharedArticles = await readJsonSafely<Record<string, Record<string, unknown>>>(
    getCandidateFilePaths('shared-article-images.json'),
    {}
  )
  if (sharedArticles && typeof sharedArticles === 'object') {
    for (const [entryKey, item] of Object.entries(sharedArticles)) {
      if (!item || typeof item !== 'object') continue
      const pa = toNum(item.prixAchat) || toNum(item.prixAchatHT)
      const code = asStr(item.code) || entryKey
      const ref = asStr(item.ref)
      const codeFrns = asStr(item.codeFrns)
      if (pa > 0) {
        setCost(code, pa)
        setCost(ref, pa)
        setCost(codeFrns, pa)
      }
      const fam = asStr(item.famille) || asStr(item.categorie) || asStr(item.family)
      if (fam) {
        setFamily(code, fam)
        setFamily(ref, fam)
        setFamily(codeFrns, fam)
      }
    }
  }

  return { purchaseCostByProduct: costs, productFamilyByProduct: families }
}

async function fetchSupabaseProfitabilitySources(dateFrom: string, dateTo: string): Promise<{
  sales: ProfitabilitySaleLine[]
  avoirs: ProfitabilityAvoirInput[]
  exchanges: ProfitabilityExchangeInput[]
  expenses: ProfitabilityExpenseInput[]
  commissionRules: ProfitabilityCommissionRule[]
  seenSaleKeys: Set<string>
  connected: boolean
}> {
  const empty = {
    sales: [] as ProfitabilitySaleLine[],
    avoirs: [] as ProfitabilityAvoirInput[],
    exchanges: [] as ProfitabilityExchangeInput[],
    expenses: [] as ProfitabilityExpenseInput[],
    commissionRules: [] as ProfitabilityCommissionRule[],
    seenSaleKeys: new Set<string>(),
    connected: false,
  }

  const run = async () => {
    const supabase = await createClient()
    const startTs = `${dateFrom}T00:00:00`
    const endTs = `${dateTo}T23:59:59`

    const [salesRes, avoirsRes, returnsRes, exchangesRes, expensesRes, commRes] = await Promise.all([
      supabase
        .from('sales')
        .select(
          `
          id,
          invoice_number,
          total,
          discount,
          status,
          created_at,
          seller:profiles!seller_id(full_name, seller_code),
          client:clients!client_id(code, name, sector:sectors!sector_id(code, name)),
          sale_items(
            product_id,
            quantity,
            unit_price,
            discount,
            total,
            product:products!product_id(code, designation, ref)
          )
        `
        )
        .gte('created_at', startTs)
        .lte('created_at', endTs),
      supabase
        .from('client_avoirs')
        .select(
          `
          id,
          date,
          total_ttc,
          status,
          clients:client_id(code, name, sector),
          agencies:agency_id(code, name)
        `
        )
        .gte('date', dateFrom)
        .lte('date', dateTo),
      supabase
        .from('returns')
        .select(
          `
          id,
          client_name,
          quantity,
          refund_amount,
          created_at,
          product:products!product_id(code, ref),
          seller:profiles!seller_id(full_name, seller_code)
        `
        )
        .gte('created_at', startTs)
        .lte('created_at', endTs),
      supabase
        .from('product_exchanges')
        .select(
          `
          id,
          returned_qty,
          created_at,
          returned_product:products!returned_product_id(code, ref),
          client:clients!client_id(code, name, sector:sectors!sector_id(code, name)),
          seller:profiles!seller_id(full_name, seller_code)
        `
        )
        .gte('created_at', startTs)
        .lte('created_at', endTs),
      supabase
        .from('expenses')
        .select(
          `
          id,
          category,
          amount,
          date,
          description,
          approved,
          seller:profiles!seller_id(full_name, seller_code)
        `
        )
        .gte('date', dateFrom)
        .lte('date', dateTo),
      supabase
        .from('seller_commissions')
        .select(
          `
          gain,
          gain_percent,
          seller:profiles!seller_id(seller_code),
          product:products!product_id(code, ref)
        `
        ),
    ])

    if (salesRes.error && expensesRes.error) {
      return empty
    }

    const sales: ProfitabilitySaleLine[] = []
    const seenSaleKeys = new Set<string>()

    for (const row of (salesRes.data || []) as Record<string, unknown>[]) {
      if (asStr(row.status).toLowerCase() === 'cancelled') continue
      const saleId = asStr(row.id)
      const invoiceNumber = asStr(row.invoice_number)
      if (saleId) seenSaleKeys.add(saleId)
      if (invoiceNumber) seenSaleKeys.add(invoiceNumber)

      const seller = (row.seller || {}) as Record<string, unknown>
      const client = (row.client || {}) as Record<string, unknown>
      const sector = (client.sector || {}) as Record<string, unknown>
      const sellerCode = asStr(seller.seller_code) || 'NON_AFFECTE'
      const sellerName = asStr(seller.full_name) || sellerCode
      const agency = sellerName !== sellerCode ? `${sellerCode}:${sellerName}` : sellerCode
      const clientCode = asStr(client.code) || '999'
      const clientName = asStr(client.name) || '#clients divers'
      const sectorCode = asStr(sector.code) || asStr(sector.name)
      const sectorName = asStr(sector.name) || sectorCode || 'Secteur général'
      const rawCreatedAt = asStr(row.created_at)
      const date = normalizeDateToISO(rawCreatedAt)

      const items = (row.sale_items || []) as Record<string, unknown>[]
      const headerDiscount = toNum(row.discount)
      const linesGrossTotal = items.reduce(
        (sum, it) => sum + Math.max(0, toNum(it.quantity) * toNum(it.unit_price)),
        0
      )

      if (items.length === 0) {
        const total = toNum(row.total)
        if (total > 0) {
          sales.push({
            saleId: invoiceNumber || saleId,
            invoiceRef: invoiceNumber || saleId,
            date,
            createdAt: rawCreatedAt || undefined,
            agency,
            sellerCode,
            sellerName,
            sectorCode,
            sectorName,
            clientCode,
            clientName,
            productCode: 'DIVERS',
            quantity: 1,
            unitPrice: total + headerDiscount,
            grossAmount: total + headerDiscount,
            discount: headerDiscount,
          })
        }
        continue
      }

      for (const it of items) {
        const product = (it.product || {}) as Record<string, unknown>
        const qty = toNum(it.quantity)
        const unitPrice = toNum(it.unit_price)
        const gross = qty * unitPrice
        const lineDiscount = toNum(it.discount)
        const allocatedHeaderDiscount =
          headerDiscount > 0 && linesGrossTotal > 0 ? headerDiscount * (gross / linesGrossTotal) : 0

        sales.push({
          saleId: invoiceNumber || saleId,
          invoiceRef: invoiceNumber || saleId,
          date,
          createdAt: rawCreatedAt || undefined,
          agency,
          sellerCode,
          sellerName,
          sectorCode,
          sectorName,
          clientCode,
          clientName,
          productCode: asStr(product.code) || asStr(it.product_id) || 'UNKNOWN',
          productRef: asStr(product.ref) || undefined,
          productName: asStr(product.designation) || undefined,
          quantity: qty,
          unitPrice,
          grossAmount: gross,
          discount: lineDiscount + allocatedHeaderDiscount,
        })
      }
    }

    const avoirs: ProfitabilityAvoirInput[] = []
    for (const av of (avoirsRes.data || []) as Record<string, unknown>[]) {
      if (asStr(av.status).toLowerCase() === 'annule') continue
      const cl = (av.clients || {}) as Record<string, unknown>
      const ag = (av.agencies || {}) as Record<string, unknown>
      const agCode = asStr(ag.code) || asStr(ag.name) || 'NON_AFFECTE'
      const rawAvDate = asStr(av.date)
      avoirs.push({
        id: asStr(av.id),
        invoiceRef: asStr(av.id) ? `AV-${asStr(av.id).slice(0, 8)}` : undefined,
        date: normalizeDateToISO(rawAvDate),
        createdAt: rawAvDate || undefined,
        agency: asStr(ag.name) || agCode,
        sellerCode: agCode,
        sellerName: asStr(ag.name) || agCode,
        sectorName: asStr(cl.sector) || undefined,
        clientCode: asStr(cl.code) || '999',
        clientName: asStr(cl.name) || 'Client',
        amount: toNum(av.total_ttc),
      })
    }

    for (const ret of (returnsRes.data || []) as Record<string, unknown>[]) {
      const seller = (ret.seller || {}) as Record<string, unknown>
      const prod = (ret.product || {}) as Record<string, unknown>
      const sellerCode = asStr(seller.seller_code) || 'NON_AFFECTE'
      const rawRetCreatedAt = asStr(ret.created_at)
      avoirs.push({
        id: asStr(ret.id),
        invoiceRef: asStr(ret.id) ? `RET-${asStr(ret.id).slice(0, 8)}` : undefined,
        date: normalizeDateToISO(rawRetCreatedAt),
        createdAt: rawRetCreatedAt || undefined,
        sellerCode,
        sellerName: asStr(seller.full_name) || sellerCode,
        clientCode: asStr(ret.client_name) || '999',
        clientName: asStr(ret.client_name) || 'Client',
        productCode: asStr(prod.code) || undefined,
        productRef: asStr(prod.ref) || undefined,
        quantity: toNum(ret.quantity),
        amount: toNum(ret.refund_amount),
      })
    }

    const exchanges: ProfitabilityExchangeInput[] = []
    for (const ex of (exchangesRes.data || []) as Record<string, unknown>[]) {
      const seller = (ex.seller || {}) as Record<string, unknown>
      const client = (ex.client || {}) as Record<string, unknown>
      const sector = (client.sector || {}) as Record<string, unknown>
      const prod = (ex.returned_product || {}) as Record<string, unknown>
      const sellerCode = asStr(seller.seller_code) || 'NON_AFFECTE'
      exchanges.push({
        id: asStr(ex.id),
        date: normalizeDateToISO(asStr(ex.created_at)),
        sellerCode,
        sellerName: asStr(seller.full_name) || sellerCode,
        sectorCode: asStr(sector.code) || undefined,
        sectorName: asStr(sector.name) || undefined,
        clientCode: asStr(client.code) || undefined,
        clientName: asStr(client.name) || undefined,
        productCode: asStr(prod.code) || undefined,
        productRef: asStr(prod.ref) || undefined,
        quantity: toNum(ex.returned_qty),
      })
    }

    const expenses: ProfitabilityExpenseInput[] = []
    for (const exp of (expensesRes.data || []) as Record<string, unknown>[]) {
      if (exp.approved === false || exp.approved === 'false') continue
      const seller = (exp.seller || {}) as Record<string, unknown>
      const sellerCode = asStr(seller.seller_code) || 'NON_AFFECTE'
      expenses.push({
        id: asStr(exp.id),
        date: normalizeDateToISO(asStr(exp.date)),
        sellerCode,
        sellerName: asStr(seller.full_name) || sellerCode,
        category: asStr(exp.category),
        label: asStr(exp.description) || asStr(exp.category),
        amount: toNum(exp.amount),
        status: exp.approved === false ? 'rejected' : 'approved',
      })
    }

    const commissionRules: ProfitabilityCommissionRule[] = []
    for (const c of (commRes.data || []) as Record<string, unknown>[]) {
      const seller = (c.seller || {}) as Record<string, unknown>
      const prod = (c.product || {}) as Record<string, unknown>
      commissionRules.push({
        sellerCode: asStr(seller.seller_code) || undefined,
        productCode: asStr(prod.code) || asStr(prod.ref) || undefined,
        gainPerUnit: toNum(c.gain),
        gainPercent: toNum(c.gain_percent),
      })
    }

    return {
      sales,
      avoirs,
      exchanges,
      expenses,
      commissionRules,
      seenSaleKeys,
      connected: true,
    }
  }

  try {
    return await Promise.race([
      run(),
      new Promise<typeof empty>((resolve) => setTimeout(() => resolve(empty), 1200)),
    ])
  } catch {
    return empty
  }
}

async function computeReportForRange(params: {
  dateFrom: string
  dateTo: string
  agencyFilter?: string | null
  sellerFilter?: string | null
  purchaseCostByProduct: Record<string, number>
  productFamilyByProduct: Record<string, string>
}): Promise<{
  report: TourneeProfitabilityReport
  sources: { supabase: boolean; posTicketsCount: number; cloturesCount: number }
}> {
  const {
    dateFrom,
    dateTo,
    agencyFilter,
    sellerFilter,
    purchaseCostByProduct,
    productFamilyByProduct,
  } = params

  const [cloud, posTickets, posOps, cloturesStore] = await Promise.all([
    fetchSupabaseProfitabilitySources(dateFrom, dateTo),
    readJsonSafely<Array<Record<string, unknown>>>(getCandidateFilePaths('shared-pos-sales.json'), []),
    readJsonSafely<PosOperationRecord[]>(getCandidateFilePaths(POS_OPERATIONS_FILE), []),
    readJsonSafely<CloturesStore>(getCandidateFilePaths(CLOTURES_VENDEURS_FILE), {
      updatedAt: '',
      guichetClosures: [],
      comptoirRecords: [],
    }),
  ])

  const sales: ProfitabilitySaleLine[] = [...cloud.sales]
  const avoirs: ProfitabilityAvoirInput[] = [...cloud.avoirs]
  const exchanges: ProfitabilityExchangeInput[] = [...cloud.exchanges]
  const expenses: ProfitabilityExpenseInput[] = [...cloud.expenses]
  const commissionRules: ProfitabilityCommissionRule[] = [...cloud.commissionRules]

  const expenseSellerDateKeys = new Set<string>(
    expenses.map((e) => `${normalizeSellerCode(e.sellerCode)}|${normalizeDateToISO(e.date)}`)
  )

  let posTicketsUsed = 0
  if (Array.isArray(posTickets)) {
    for (const ticket of posTickets) {
      if (!ticket || ticket.cancelled || asStr(ticket.status).toLowerCase() === 'cancelled') continue
      const ticketDate = asStr(ticket.createdAt) || asStr(ticket.date)
      if (!isInDateRange(ticketDate, dateFrom, dateTo)) continue

      const id = asStr(ticket.id)
      const saleId = asStr(ticket.saleId)
      if ((id && cloud.seenSaleKeys.has(id)) || (saleId && cloud.seenSaleKeys.has(saleId))) {
        continue
      }
      posTicketsUsed += 1

      const rawAgency = asStr(ticket.agency) || asStr(ticket.vendeur)
      const sellerCode = normalizeSellerCode(asStr(ticket.sellerCode) || rawAgency) || 'NON_AFFECTE'
      const sellerName = rawAgency.includes(':') ? rawAgency.split(':')[1].trim() : rawAgency || sellerCode
      const agency = rawAgency || `${sellerCode}:${sellerName}`
      const clientCode = asStr(ticket.clientCode) || asStr(ticket.clientId) || '999'
      const clientName = asStr(ticket.client) || '#clients divers'
      const sectorName = asStr(ticket.sectorName) || asStr(ticket.secteur) || 'Tournée POS'
      const dateISO = normalizeDateToISO(ticketDate)

      const items = Array.isArray(ticket.items) ? (ticket.items as Record<string, unknown>[]) : []
      const grossFromTicket = toNum(ticket.grossTotal)
      const totalFromTicket = toNum(ticket.total)
      const exchangeTotal = toNum(ticket.exchangeTotal)
      const impliedDiscount = Math.max(0, grossFromTicket - totalFromTicket - exchangeTotal)
      const itemsGrossSum = items.reduce(
        (sum, it) => sum + Math.max(0, toNum(it.qte ?? it.quantity) * toNum(it.prix ?? it.unitPrice)),
        0
      )

      const ticketRef = asStr(ticket.invoiceNumber) || id || saleId || `POS-${posTicketsUsed}`
      const ticketTime = asStr(ticket.time) || undefined

      if (items.length === 0 && totalFromTicket > 0) {
        sales.push({
          saleId: ticketRef,
          invoiceRef: ticketRef,
          date: dateISO,
          createdAt: ticketDate || undefined,
          time: ticketTime,
          agency,
          sellerCode,
          sellerName,
          sectorName,
          clientCode,
          clientName,
          productCode: 'DIVERS',
          quantity: 1,
          unitPrice: grossFromTicket > 0 ? grossFromTicket : totalFromTicket,
          grossAmount: grossFromTicket > 0 ? grossFromTicket : totalFromTicket,
          discount: impliedDiscount,
        })
      } else {
        for (const it of items) {
          const qty = toNum(it.qte ?? it.quantity)
          const unitPrice = toNum(it.prix ?? it.unitPrice)
          const gross = qty * unitPrice
          const explicitLineDiscount = toNum(it.discount)
          const allocDiscount =
            explicitLineDiscount > 0
              ? explicitLineDiscount
              : impliedDiscount > 0 && itemsGrossSum > 0
                ? impliedDiscount * (gross / itemsGrossSum)
                : 0
          sales.push({
            saleId: ticketRef,
            invoiceRef: ticketRef,
            date: dateISO,
            createdAt: ticketDate || undefined,
            time: ticketTime,
            agency,
            sellerCode,
            sellerName,
            sectorName,
            clientCode,
            clientName,
            productCode: asStr(it.code) || asStr(it.ref) || 'UNKNOWN',
            productRef: asStr(it.ref) || undefined,
            productName: asStr(it.designation) || undefined,
            family: asStr(it.famille) || asStr(it.family) || asStr(it.categorie) || undefined,
            quantity: qty,
            unitPrice,
            grossAmount: gross,
            discount: allocDiscount,
          })
        }
      }

      if (exchangeTotal > 0) {
        exchanges.push({
          id: `EX-${id || posTicketsUsed}`,
          date: dateISO,
          agency,
          sellerCode,
          sellerName,
          sectorName,
          clientCode,
          clientName,
          netCost: exchangeTotal,
        })
      }
    }
  }

  if (Array.isArray(posOps)) {
    for (const op of posOps) {
      if (!op) continue
      const opDate = op.date || op.createdAt
      if (!isInDateRange(opDate, dateFrom, dateTo)) continue
      const dateISO = normalizeDateToISO(opDate)
      const sellerCode = normalizeSellerCode(op.sellerCode || op.sellerId) || 'NON_AFFECTE'
      const sellerName = asStr(op.sellerName) || sellerCode

      if (op.opType === 'EXPENSE') {
        if (op.status === 'rejected') continue
        const amount = toNum(op.amount)
        if (amount > 0) {
          expenses.push({
            id: op.id,
            date: dateISO,
            sellerCode,
            sellerName,
            category: op.category,
            label: op.label || op.category,
            amount,
            status: op.status || 'approved',
          })
          expenseSellerDateKeys.add(`${sellerCode}|${dateISO}`)
        }
      } else if (op.opType === 'RETURN') {
        const amount = toNum(op.amount)
        if (amount > 0) {
          avoirs.push({
            id: op.id,
            invoiceRef: op.id ? `RET-${op.id}` : undefined,
            date: dateISO,
            createdAt: op.createdAt || op.date || undefined,
            sellerCode,
            sellerName,
            clientCode: op.clientCode || '999',
            clientName: op.clientName || 'Client POS',
            amount,
          })
        }
      } else if (op.opType === 'EXCHANGE') {
        if (op.payload?.deductedFromInvoice) continue
        const amount = toNum(op.amount)
        if (amount > 0) {
          exchanges.push({
            id: op.id,
            date: dateISO,
            sellerCode,
            sellerName,
            clientCode: op.clientCode || undefined,
            clientName: op.clientName || undefined,
            netCost: amount,
          })
        }
      }
    }
  }

  // Merge road expenses from validated daily clotures (when not already present in live expenses)
  let cloturesUsed = 0
  const closures = Array.isArray(cloturesStore?.guichetClosures) ? cloturesStore.guichetClosures : []
  for (const cl of closures) {
    if (!cl || !isInDateRange(cl.dateCloture || cl.createdAt, dateFrom, dateTo)) continue
    cloturesUsed += 1
    const dateISO = normalizeDateToISO(cl.dateCloture || cl.createdAt)
    const sellerCode = normalizeSellerCode(cl.sellerCode) || 'NON_AFFECTE'
    const key = `${sellerCode}|${dateISO}`
    if (!expenseSellerDateKeys.has(key) && toNum(cl.expensesTotal) > 0) {
      expenses.push({
        id: `CLT-EXP-${cl.id}`,
        date: dateISO,
        sellerCode,
        sellerName: cl.sellerName || sellerCode,
        label: 'Charges de route (Clôture)',
        amount: toNum(cl.expensesTotal),
        status: 'approved',
      })
      expenseSellerDateKeys.add(key)
    }
  }

  // Apply optional agency & seller filters cleanly
  const cleanAgency = asStr(agencyFilter)
  const cleanSeller = asStr(sellerFilter)
  const matchesFilter = (rec: { agency?: string; sellerCode?: string; sellerName?: string }) => {
    if (cleanAgency && cleanAgency !== 'ALL') {
      const agNorm = cleanAgency.toLowerCase()
      const recAgency = asStr(rec.agency).toLowerCase()
      const agMatches =
        recAgency === agNorm ||
        recAgency.includes(agNorm) ||
        sellerCodesMatch(rec.sellerCode, cleanAgency)
      if (!agMatches) return false
    }
    if (cleanSeller && cleanSeller !== 'ALL') {
      if (!sellerCodesMatch(rec.sellerCode, cleanSeller)) return false
    }
    return true
  }

  const report = computeTourneeProfitability({
    sales: sales.filter(matchesFilter),
    avoirs: avoirs.filter(matchesFilter),
    exchanges: exchanges.filter(matchesFilter),
    expenses: expenses.filter(matchesFilter),
    commissionRules,
    purchaseCostByProduct,
    productFamilyByProduct,
  })

  return {
    report,
    sources: {
      supabase: cloud.connected,
      posTicketsCount: posTicketsUsed,
      cloturesCount: cloturesUsed,
    },
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const mode = searchParams.get('mode') || 'full'
    const period = searchParams.get('period') || 'month'
    const agency = searchParams.get('agency')
    const seller = searchParams.get('seller')

    const { purchaseCostByProduct, productFamilyByProduct } = await buildProductCatalogMaps()

    if (mode === 'cockpit') {
      const todayRange = getDateRangeForPreset('today')
      const monthRange = getDateRangeForPreset('month')
      const [todayRes, monthRes] = await Promise.all([
        computeReportForRange({
          ...todayRange,
          agencyFilter: agency,
          sellerFilter: seller,
          purchaseCostByProduct,
          productFamilyByProduct,
        }),
        computeReportForRange({
          ...monthRange,
          agencyFilter: agency,
          sellerFilter: seller,
          purchaseCostByProduct,
          productFamilyByProduct,
        }),
      ])

      return NextResponse.json(
        {
          success: true,
          today: {
            ...todayRange,
            summary: todayRes.report.summary,
          },
          month: {
            ...monthRange,
            summary: monthRes.report.summary,
          },
          sources: monthRes.sources,
        },
        { headers: { 'Cache-Control': 'no-store' } }
      )
    }

    const { dateFrom, dateTo } = getDateRangeForPreset(
      period,
      searchParams.get('dateFrom'),
      searchParams.get('dateTo')
    )

    const { report, sources } = await computeReportForRange({
      dateFrom,
      dateTo,
      agencyFilter: agency,
      sellerFilter: seller,
      purchaseCostByProduct,
      productFamilyByProduct,
    })

    return NextResponse.json(
      {
        success: true,
        report,
        meta: {
          period,
          dateFrom,
          dateTo,
          agency: agency || 'ALL',
          seller: seller || 'ALL',
          catalogCostCount: Object.keys(purchaseCostByProduct).length,
          sources,
        },
      },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (err: unknown) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Erreur calcul rentabilité tournée',
      },
      { status: 500 }
    )
  }
}
