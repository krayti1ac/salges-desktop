/**
 * SALGES Finance — Moteur pur de calcul de rentabilité et bénéfice net par tournée, vendeur/camion, secteur et client.
 *
 * Pure TypeScript (sans React, sans DOM, sans accès disque/réseau).
 *
 * Formules financières de référence :
 *  1) CA Net                = Vente Brute - Remises - Avoirs
 *  2) COGS (Coût d'Achat)   = Σ (Quantité × Prix d'achat unitaire de référence)
 *                             Les lignes sans prix d'achat valide incrémentent `missingCostItemsCount`
 *                             et leur CA net est neutralisé dans la marge brute (0 DH de profit fictif).
 *  3) Marge Brute           = CA Net (chiffré en coût) - COGS
 *  4) Coûts Opérationnels   = Coût Change Net (non récupéré) + Dépenses Route + Commissions Vendeur
 *  5) Bénéfice Net          = Marge Brute - Coûts Opérationnels
 *     Taux Marge Nette (%)  = (Bénéfice Net / CA Net) × 100
 */

export type ProfitabilityStatus = 'LOSS' | 'LOW_MARGIN' | 'HEALTHY'

export interface ProfitabilitySaleLine {
  saleId?: string
  date?: string
  agency?: string
  sellerCode: string
  sellerName?: string
  sectorCode?: string
  sectorName?: string
  clientCode: string
  clientName?: string
  productCode: string
  productRef?: string
  productName?: string
  quantity: number
  unitPrice: number
  grossAmount?: number
  discount?: number
  unitCost?: number | null
}

export interface ProfitabilityAvoirInput {
  id?: string
  date?: string
  agency?: string
  sellerCode: string
  sellerName?: string
  sectorCode?: string
  sectorName?: string
  clientCode: string
  clientName?: string
  productCode?: string
  productRef?: string
  quantity?: number
  amount: number
  unitCost?: number | null
  /** Si true et quantité/coût connus, crédite aussi le COGS (marchandise saine réintégrée en stock) */
  restockToInventory?: boolean
}

export interface ProfitabilityExchangeInput {
  id?: string
  date?: string
  agency?: string
  sellerCode: string
  sellerName?: string
  sectorCode?: string
  sectorName?: string
  clientCode?: string
  clientName?: string
  productCode?: string
  productRef?: string
  quantity?: number
  unitCost?: number | null
  /** Coût brut des marchandises avariées / périmées */
  damagedCost?: number
  /** Montant remboursé / repris par l'usine ou le fournisseur */
  recoveredAmount?: number
  /** Taux de récupération fournisseur (0..1) si recoveredAmount n'est pas fourni */
  recoveryRate?: number
  /** Coût net non récupéré directement fourni */
  netCost?: number
}

export interface ProfitabilityExpenseInput {
  id?: string
  date?: string
  agency?: string
  sellerCode: string
  sellerName?: string
  sectorCode?: string
  sectorName?: string
  clientCode?: string
  category?: string
  label?: string
  amount: number
  status?: 'pending' | 'approved' | 'rejected' | string
}

export interface ProfitabilityCommissionInput {
  id?: string
  date?: string
  agency?: string
  sellerCode: string
  sellerName?: string
  sectorCode?: string
  sectorName?: string
  clientCode?: string
  clientName?: string
  amount: number
}

export interface ProfitabilityCommissionRule {
  sellerCode?: string
  productCode?: string
  gainPerUnit?: number
  gainPercent?: number
}

export interface TourneeProfitabilityInput {
  sales: ProfitabilitySaleLine[]
  avoirs?: ProfitabilityAvoirInput[]
  exchanges?: ProfitabilityExchangeInput[]
  expenses?: ProfitabilityExpenseInput[]
  commissions?: ProfitabilityCommissionInput[]
  commissionRules?: ProfitabilityCommissionRule[]
  /** Dictionnaire des prix d'achat unitaires indexés par code article ou référence usine */
  purchaseCostByProduct?: Record<string, number>
  /** Seuil de marge nette faible en % (défaut: 5%) */
  lowMarginThresholdPct?: number
  /** Seuil d'alerte ratio change/CA brut par client (défaut: 8%) */
  clientChangeAlertPct?: number
  /** Seuil d'alerte ratio remise/CA brut par client (défaut: 10%) */
  clientDiscountAlertPct?: number
}

export interface ProfitabilityMetrics {
  venteBrute: number
  remises: number
  avoirs: number
  caNet: number
  cogs: number
  margeBrute: number
  tauxMargeBrutePct: number
  coutChangeNet: number
  depensesRoute: number
  commissionsVendeur: number
  totalCoutsOperationnels: number
  beneficeNet: number
  tauxMargeNettePct: number
  status: ProfitabilityStatus
  missingCostItemsCount: number
  missingCostRevenue: number
  missingCostSkus: string[]
}

export interface SellerProfitabilityRow extends ProfitabilityMetrics {
  dimension: 'seller'
  key: string
  label: string
  sellerCode: string
  sellerName: string
  agency: string
  sectors: string[]
  salesCount: number
  clientsCount: number
}

export interface SectorProfitabilityRow extends ProfitabilityMetrics {
  dimension: 'sector'
  key: string
  label: string
  sectorCode: string
  sectorName: string
  sellersCount: number
  clientsCount: number
  salesCount: number
}

export interface ClientProfitabilityRow extends ProfitabilityMetrics {
  dimension: 'client'
  key: string
  label: string
  clientCode: string
  clientName: string
  sellerCode: string
  sellerName: string
  sectorName: string
  salesCount: number
  changeRatioPct: number
  remiseRatioPct: number
  marginErosionAlert: boolean
  erosionReasons: string[]
}

export type ProfitabilityRow =
  | SellerProfitabilityRow
  | SectorProfitabilityRow
  | ClientProfitabilityRow

export interface TourneeProfitabilitySummary extends ProfitabilityMetrics {
  salesCount: number
  sellersCount: number
  sectorsCount: number
  clientsCount: number
  lossSellersCount: number
  lowMarginSellersCount: number
  healthySellersCount: number
  missingCostWarning: string | null
}

export interface TourneeProfitabilityReport {
  summary: TourneeProfitabilitySummary
  bySeller: SellerProfitabilityRow[]
  bySector: SectorProfitabilityRow[]
  byClient: ClientProfitabilityRow[]
  topProfitableClients: ClientProfitabilityRow[]
  marginErosionClients: ClientProfitabilityRow[]
}

export function roundMoney(value: number): number {
  const safe = Number.isFinite(value) ? value : 0
  const rounded = Number(safe.toFixed(2))
  return Object.is(rounded, -0) ? 0 : rounded
}

function toPositiveNumber(value: unknown): number {
  const n = typeof value === 'number' ? value : parseFloat(String(value ?? ''))
  return Number.isFinite(n) && n > 0 ? n : 0
}

function toFiniteNumber(value: unknown): number {
  const n = typeof value === 'number' ? value : parseFloat(String(value ?? ''))
  return Number.isFinite(n) ? n : 0
}

function cleanText(value: unknown, fallback = ''): string {
  const s = String(value ?? '').trim()
  return s || fallback
}

function normalizeKey(value: unknown): string {
  return cleanText(value).toUpperCase()
}

function normalizeSellerKey(raw: unknown): string {
  const clean = cleanText(raw)
  if (!clean) return 'NON_AFFECTE'
  const beforeColon = clean.includes(':') ? clean.split(':')[0].trim() : clean
  return beforeColon.toUpperCase() || clean.toUpperCase()
}

function normalizeCostLookup(
  purchaseCostByProduct?: Record<string, number>
): Map<string, number> {
  const map = new Map<string, number>()
  if (!purchaseCostByProduct) return map
  for (const [k, v] of Object.entries(purchaseCostByProduct)) {
    const cost = toPositiveNumber(v)
    if (cost <= 0) continue
    const upper = normalizeKey(k)
    if (!upper) continue
    map.set(upper, cost)
    const stripped = upper.replace(/^ART-/i, '').replace(/^PROD-/i, '').replace(/^TRK-/i, '')
    if (stripped && !map.has(stripped)) {
      map.set(stripped, cost)
    }
  }
  return map
}

function resolveUnitCost(
  inlineCost: number | null | undefined,
  productCode: string | undefined,
  productRef: string | undefined,
  costLookup: Map<string, number>
): number | null {
  const direct = toPositiveNumber(inlineCost)
  if (direct > 0) return direct

  const candidates = [productCode, productRef]
    .map((c) => normalizeKey(c))
    .filter(Boolean)

  for (const cand of candidates) {
    const exact = costLookup.get(cand)
    if (exact && exact > 0) return exact
    const stripped = cand.replace(/^ART-/i, '').replace(/^PROD-/i, '').replace(/^TRK-/i, '')
    const byStripped = costLookup.get(stripped)
    if (byStripped && byStripped > 0) return byStripped
  }

  return null
}

function resolveCommissionRule(
  sellerKey: string,
  productCode: string,
  productRef: string | undefined,
  rules: ProfitabilityCommissionRule[]
): ProfitabilityCommissionRule | null {
  if (!rules.length) return null
  const prodKeys = new Set(
    [productCode, productRef]
      .map((p) => normalizeKey(p).replace(/^ART-/i, ''))
      .filter(Boolean)
  )

  let bestRule: ProfitabilityCommissionRule | null = null
  let bestScore = -1

  for (const rule of rules) {
    const rSeller = rule.sellerCode ? normalizeSellerKey(rule.sellerCode) : ''
    const rProd = rule.productCode ? normalizeKey(rule.productCode).replace(/^ART-/i, '') : ''

    if (rSeller && rSeller !== sellerKey) continue
    if (rProd && !prodKeys.has(rProd)) continue

    const score = (rSeller ? 2 : 0) + (rProd ? 1 : 0)
    if (score > bestScore) {
      bestScore = score
      bestRule = rule
    }
  }

  return bestRule
}

interface BucketAccumulator {
  venteBrute: number
  remises: number
  avoirs: number
  cogs: number
  coutChangeNet: number
  depensesRoute: number
  commissionsVendeur: number
  missingCostItemsCount: number
  missingCostRevenue: number
  missingCostSkus: Set<string>
  saleIds: Set<string>
  sellerCodes: Set<string>
  clientCodes: Set<string>
  sectors: Set<string>
}

function createAccumulator(): BucketAccumulator {
  return {
    venteBrute: 0,
    remises: 0,
    avoirs: 0,
    cogs: 0,
    coutChangeNet: 0,
    depensesRoute: 0,
    commissionsVendeur: 0,
    missingCostItemsCount: 0,
    missingCostRevenue: 0,
    missingCostSkus: new Set<string>(),
    saleIds: new Set<string>(),
    sellerCodes: new Set<string>(),
    clientCodes: new Set<string>(),
    sectors: new Set<string>(),
  }
}

export function classifyProfitabilityStatus(
  beneficeNet: number,
  caNet: number,
  tauxMargeNettePct: number,
  lowMarginThresholdPct = 5
): ProfitabilityStatus {
  if (beneficeNet < 0) return 'LOSS'
  if (caNet > 0 && tauxMargeNettePct < lowMarginThresholdPct) return 'LOW_MARGIN'
  return 'HEALTHY'
}

function finalizeMetrics(
  acc: BucketAccumulator,
  lowMarginThresholdPct: number
): ProfitabilityMetrics {
  const venteBrute = roundMoney(acc.venteBrute)
  const remises = roundMoney(acc.remises)
  const avoirs = roundMoney(acc.avoirs)
  const caNet = roundMoney(venteBrute - remises - avoirs)
  const cogs = roundMoney(Math.max(0, acc.cogs))

  const missingCostRevenue = roundMoney(Math.max(0, acc.missingCostRevenue))
  // Neutralise le CA net des articles sans prix d'achat pour éviter un profit fictif de 100%
  const uncostedExclusion =
    missingCostRevenue > 0 && caNet > 0 ? Math.min(missingCostRevenue, caNet) : 0
  const costedCaNet = roundMoney(caNet - uncostedExclusion)

  const margeBrute = roundMoney(costedCaNet - cogs)
  const tauxMargeBrutePct =
    costedCaNet > 0 ? roundMoney((margeBrute / costedCaNet) * 100) : 0

  const coutChangeNet = roundMoney(Math.max(0, acc.coutChangeNet))
  const depensesRoute = roundMoney(Math.max(0, acc.depensesRoute))
  const commissionsVendeur = roundMoney(Math.max(0, acc.commissionsVendeur))
  const totalCoutsOperationnels = roundMoney(
    coutChangeNet + depensesRoute + commissionsVendeur
  )

  const beneficeNet = roundMoney(margeBrute - totalCoutsOperationnels)
  const tauxMargeNettePct =
    caNet > 0 ? roundMoney((beneficeNet / caNet) * 100) : 0

  const status = classifyProfitabilityStatus(
    beneficeNet,
    caNet,
    tauxMargeNettePct,
    lowMarginThresholdPct
  )

  return {
    venteBrute,
    remises,
    avoirs,
    caNet,
    cogs,
    margeBrute,
    tauxMargeBrutePct,
    coutChangeNet,
    depensesRoute,
    commissionsVendeur,
    totalCoutsOperationnels,
    beneficeNet,
    tauxMargeNettePct,
    status,
    missingCostItemsCount: acc.missingCostItemsCount,
    missingCostRevenue,
    missingCostSkus: Array.from(acc.missingCostSkus).sort(),
  }
}

export function computeTourneeProfitability(
  input: TourneeProfitabilityInput
): TourneeProfitabilityReport {
  const sales = Array.isArray(input?.sales) ? input.sales : []
  const avoirs = Array.isArray(input?.avoirs) ? input.avoirs : []
  const exchanges = Array.isArray(input?.exchanges) ? input.exchanges : []
  const expenses = Array.isArray(input?.expenses) ? input.expenses : []
  const explicitCommissions = Array.isArray(input?.commissions) ? input.commissions : []
  const commissionRules = Array.isArray(input?.commissionRules) ? input.commissionRules : []
  const costLookup = normalizeCostLookup(input?.purchaseCostByProduct)

  const lowMarginThresholdPct = toFiniteNumber(input?.lowMarginThresholdPct ?? 5)
  const clientChangeAlertPct = toPositiveNumber(input?.clientChangeAlertPct ?? 8) || 8
  const clientDiscountAlertPct = toPositiveNumber(input?.clientDiscountAlertPct ?? 10) || 10

  const summaryAcc = createAccumulator()

  const sellerAccMap = new Map<
    string,
    { acc: BucketAccumulator; sellerCode: string; sellerName: string; agency: string }
  >()
  const sectorAccMap = new Map<
    string,
    { acc: BucketAccumulator; sectorCode: string; sectorName: string }
  >()
  const clientAccMap = new Map<
    string,
    {
      acc: BucketAccumulator
      clientCode: string
      clientName: string
      sellerCode: string
      sellerName: string
      sectorName: string
    }
  >()

  // Track seller -> sectors revenue share for allocating route-level expenses/commissions cleanly
  const sellerSectorNetCa = new Map<string, Map<string, number>>()
  const sellerPrimarySector = new Map<string, { code: string; name: string }>()
  const clientMetaFallback = new Map<
    string,
    { clientName: string; sellerCode: string; sellerName: string; sectorCode: string; sectorName: string }
  >()

  const ensureSeller = (codeRaw: string, nameRaw?: string, agencyRaw?: string) => {
    const key = normalizeSellerKey(codeRaw)
    let entry = sellerAccMap.get(key)
    const displayCode = cleanText(codeRaw).includes(':')
      ? cleanText(codeRaw).split(':')[0].trim()
      : cleanText(codeRaw, key)
    const displayName =
      cleanText(nameRaw) ||
      (cleanText(codeRaw).includes(':') ? cleanText(codeRaw).split(':')[1].trim() : '') ||
      displayCode
    const agencyLabel = cleanText(agencyRaw) || (displayName !== displayCode ? `${displayCode}:${displayName}` : displayCode)

    if (!entry) {
      entry = {
        acc: createAccumulator(),
        sellerCode: displayCode,
        sellerName: displayName,
        agency: agencyLabel,
      }
      sellerAccMap.set(key, entry)
    } else {
      if (entry.sellerName === entry.sellerCode && displayName !== displayCode) {
        entry.sellerName = displayName
      }
      if (!entry.agency && agencyLabel) {
        entry.agency = agencyLabel
      }
    }
    return { key, entry }
  }

  const ensureSector = (sectorCodeRaw?: string, sectorNameRaw?: string) => {
    const name = cleanText(sectorNameRaw) || cleanText(sectorCodeRaw) || 'Secteur non défini'
    const code = cleanText(sectorCodeRaw) || name
    const key = normalizeKey(code) || normalizeKey(name) || 'NON_DEFINI'
    let entry = sectorAccMap.get(key)
    if (!entry) {
      entry = {
        acc: createAccumulator(),
        sectorCode: code,
        sectorName: name,
      }
      sectorAccMap.set(key, entry)
    } else if (entry.sectorName === entry.sectorCode && name !== code) {
      entry.sectorName = name
    }
    return { key, entry }
  }

  const ensureClient = (
    clientCodeRaw: string,
    clientNameRaw?: string,
    sellerCode?: string,
    sellerName?: string,
    sectorName?: string
  ) => {
    const code = cleanText(clientCodeRaw, 'DIVERS')
    const key = normalizeKey(code)
    const name = cleanText(clientNameRaw) || code
    let entry = clientAccMap.get(key)
    if (!entry) {
      entry = {
        acc: createAccumulator(),
        clientCode: code,
        clientName: name,
        sellerCode: cleanText(sellerCode, '-'),
        sellerName: cleanText(sellerName, '-'),
        sectorName: cleanText(sectorName, 'Secteur non défini'),
      }
      clientAccMap.set(key, entry)
    } else {
      if (entry.clientName === entry.clientCode && name !== code) {
        entry.clientName = name
      }
      if (entry.sellerCode === '-' && sellerCode) {
        entry.sellerCode = sellerCode
        entry.sellerName = cleanText(sellerName, sellerCode)
      }
      if (entry.sectorName === 'Secteur non défini' && sectorName) {
        entry.sectorName = sectorName
      }
    }
    return { key, entry }
  }

  // Track sellers that already have explicit commission rows (avoid double-counting rules)
  const sellersWithExplicitCommissions = new Set<string>()
  for (const comm of explicitCommissions) {
    if (toPositiveNumber(comm.amount) > 0) {
      sellersWithExplicitCommissions.add(normalizeSellerKey(comm.sellerCode))
    }
  }

  // 1) Process Sales Lines
  sales.forEach((line, idx) => {
    const qty = toPositiveNumber(line.quantity)
    const unitPrice = toPositiveNumber(line.unitPrice)
    const gross =
      line.grossAmount !== undefined && Number.isFinite(line.grossAmount)
        ? Math.max(0, line.grossAmount)
        : qty * unitPrice
    const discount = toPositiveNumber(line.discount)
    const lineNetBeforeAvoir = Math.max(0, gross - discount)

    const { key: sellerKey, entry: sellerEntry } = ensureSeller(
      line.sellerCode,
      line.sellerName,
      line.agency
    )
    const { key: sectorKey, entry: sectorEntry } = ensureSector(
      line.sectorCode,
      line.sectorName
    )
    const { key: clientKey, entry: clientEntry } = ensureClient(
      line.clientCode,
      line.clientName,
      sellerEntry.sellerCode,
      sellerEntry.sellerName,
      sectorEntry.sectorName
    )

    if (!sellerPrimarySector.has(sellerKey)) {
      sellerPrimarySector.set(sellerKey, {
        code: sectorEntry.sectorCode,
        name: sectorEntry.sectorName,
      })
    }
    const secMap = sellerSectorNetCa.get(sellerKey) || new Map<string, number>()
    secMap.set(sectorKey, (secMap.get(sectorKey) || 0) + Math.max(0.01, lineNetBeforeAvoir))
    sellerSectorNetCa.set(sellerKey, secMap)

    clientMetaFallback.set(clientKey, {
      clientName: clientEntry.clientName,
      sellerCode: sellerEntry.sellerCode,
      sellerName: sellerEntry.sellerName,
      sectorCode: sectorEntry.sectorCode,
      sectorName: sectorEntry.sectorName,
    })

    const resolvedCost = resolveUnitCost(
      line.unitCost,
      line.productCode,
      line.productRef,
      costLookup
    )
    const hasMissingCost = qty > 0 && resolvedCost === null
    const lineCogs = resolvedCost !== null ? qty * resolvedCost : 0
    const skuTag = cleanText(line.productCode || line.productRef || `SKU-${idx + 1}`)

    // Commission from rules if no explicit commission rows exist for this seller
    let lineCommission = 0
    if (!sellersWithExplicitCommissions.has(sellerKey) && commissionRules.length > 0) {
      const rule = resolveCommissionRule(
        sellerKey,
        line.productCode,
        line.productRef,
        commissionRules
      )
      if (rule) {
        const fixedPart = toPositiveNumber(rule.gainPerUnit) * qty
        const pctPart = (toPositiveNumber(rule.gainPercent) / 100) * lineNetBeforeAvoir
        lineCommission = fixedPart + pctPart
      }
    }

    const saleId = cleanText(line.saleId, `SALE-${idx}`)
    const buckets = [summaryAcc, sellerEntry.acc, sectorEntry.acc, clientEntry.acc]
    for (const acc of buckets) {
      acc.venteBrute += gross
      acc.remises += discount
      acc.cogs += lineCogs
      acc.commissionsVendeur += lineCommission
      acc.saleIds.add(saleId)
      acc.sellerCodes.add(sellerKey)
      acc.clientCodes.add(clientKey)
      acc.sectors.add(sectorEntry.sectorName)
      if (hasMissingCost) {
        acc.missingCostItemsCount += 1
        acc.missingCostRevenue += lineNetBeforeAvoir
        acc.missingCostSkus.add(skuTag)
      }
    }
  })

  // 2) Process Avoirs / Returns
  for (const av of avoirs) {
    const amount = toPositiveNumber(av.amount)
    if (amount <= 0) continue

    const clientKeyLookup = normalizeKey(av.clientCode)
    const fallbackClientMeta = clientMetaFallback.get(clientKeyLookup)

    const { entry: sellerEntry } = ensureSeller(
      av.sellerCode || fallbackClientMeta?.sellerCode || 'NON_AFFECTE',
      av.sellerName || fallbackClientMeta?.sellerName,
      av.agency
    )
    const { entry: sectorEntry } = ensureSector(
      av.sectorCode || fallbackClientMeta?.sectorCode,
      av.sectorName || fallbackClientMeta?.sectorName
    )
    const { entry: clientEntry } = ensureClient(
      av.clientCode || 'DIVERS',
      av.clientName || fallbackClientMeta?.clientName,
      sellerEntry.sellerCode,
      sellerEntry.sellerName,
      sectorEntry.sectorName
    )

    let restockCostCredit = 0
    if (av.restockToInventory && toPositiveNumber(av.quantity) > 0) {
      const uCost = resolveUnitCost(av.unitCost, av.productCode, av.productRef, costLookup)
      if (uCost !== null) {
        restockCostCredit = toPositiveNumber(av.quantity) * uCost
      }
    }

    const buckets = [summaryAcc, sellerEntry.acc, sectorEntry.acc, clientEntry.acc]
    for (const acc of buckets) {
      acc.avoirs += amount
      if (restockCostCredit > 0) {
        acc.cogs = Math.max(0, acc.cogs - restockCostCredit)
      }
    }
  }

  // 3) Process Exchanges / Damaged Change Net Cost (non récupéré)
  for (const ex of exchanges) {
    let netCost = 0
    if (ex.netCost !== undefined && Number.isFinite(ex.netCost)) {
      netCost = Math.max(0, ex.netCost)
    } else {
      let grossDamagedCost = toPositiveNumber(ex.damagedCost)
      if (grossDamagedCost <= 0 && toPositiveNumber(ex.quantity) > 0) {
        const uCost = resolveUnitCost(ex.unitCost, ex.productCode, ex.productRef, costLookup)
        if (uCost !== null) {
          grossDamagedCost = toPositiveNumber(ex.quantity) * uCost
        }
      }
      const recovered =
        ex.recoveredAmount !== undefined && Number.isFinite(ex.recoveredAmount)
          ? Math.max(0, ex.recoveredAmount)
          : grossDamagedCost * Math.min(1, Math.max(0, toFiniteNumber(ex.recoveryRate)))
      netCost = Math.max(0, grossDamagedCost - recovered)
    }

    if (netCost <= 0) continue

    const clientKeyLookup = ex.clientCode ? normalizeKey(ex.clientCode) : ''
    const fallbackClientMeta = clientKeyLookup ? clientMetaFallback.get(clientKeyLookup) : undefined

    const { key: sellerKey, entry: sellerEntry } = ensureSeller(
      ex.sellerCode || fallbackClientMeta?.sellerCode || 'NON_AFFECTE',
      ex.sellerName || fallbackClientMeta?.sellerName,
      ex.agency
    )

    summaryAcc.coutChangeNet += netCost
    sellerEntry.acc.coutChangeNet += netCost

    // Sector assignment (explicit, client fallback, or seller primary sector)
    const explicitSectorCode = ex.sectorCode || fallbackClientMeta?.sectorCode
    const explicitSectorName = ex.sectorName || fallbackClientMeta?.sectorName
    if (explicitSectorCode || explicitSectorName) {
      const { entry: sectorEntry } = ensureSector(explicitSectorCode, explicitSectorName)
      sectorEntry.acc.coutChangeNet += netCost
    } else {
      allocateAcrossSellerSectors(sellerKey, netCost, (sectorAcc, part) => {
        sectorAcc.coutChangeNet += part
      })
    }

    if (ex.clientCode) {
      const { entry: clientEntry } = ensureClient(
        ex.clientCode,
        ex.clientName || fallbackClientMeta?.clientName,
        sellerEntry.sellerCode,
        sellerEntry.sellerName,
        explicitSectorName || sellerPrimarySector.get(sellerKey)?.name
      )
      clientEntry.acc.coutChangeNet += netCost
    }
  }

  // Helper to proportionally allocate seller-level amounts across that seller's active sectors
  function allocateAcrossSellerSectors(
    sellerKey: string,
    totalAmount: number,
    apply: (sectorAcc: BucketAccumulator, part: number) => void
  ) {
    if (totalAmount <= 0) return
    const secMap = sellerSectorNetCa.get(sellerKey)
    if (secMap && secMap.size > 0) {
      let totalWeight = 0
      for (const w of secMap.values()) totalWeight += w
      if (totalWeight > 0) {
        for (const [secKey, weight] of secMap.entries()) {
          const secEntry = sectorAccMap.get(secKey)
          if (secEntry) {
            apply(secEntry.acc, totalAmount * (weight / totalWeight))
          }
        }
        return
      }
    }
    const primary = sellerPrimarySector.get(sellerKey)
    const { entry: fallbackSector } = ensureSector(primary?.code, primary?.name)
    apply(fallbackSector.acc, totalAmount)
  }

  // 4) Process Road / Truck Expenses (Dépenses Route)
  for (const exp of expenses) {
    if (String(exp.status || '').toLowerCase() === 'rejected') continue
    const amount = toPositiveNumber(exp.amount)
    if (amount <= 0) continue

    const { key: sellerKey, entry: sellerEntry } = ensureSeller(
      exp.sellerCode,
      exp.sellerName,
      exp.agency
    )

    summaryAcc.depensesRoute += amount
    sellerEntry.acc.depensesRoute += amount

    if (exp.sectorCode || exp.sectorName) {
      const { entry: sectorEntry } = ensureSector(exp.sectorCode, exp.sectorName)
      sectorEntry.acc.depensesRoute += amount
    } else {
      allocateAcrossSellerSectors(sellerKey, amount, (sectorAcc, part) => {
        sectorAcc.depensesRoute += part
      })
    }

    if (exp.clientCode) {
      const fallbackMeta = clientMetaFallback.get(normalizeKey(exp.clientCode))
      const { entry: clientEntry } = ensureClient(
        exp.clientCode,
        fallbackMeta?.clientName,
        sellerEntry.sellerCode,
        sellerEntry.sellerName,
        exp.sectorName || fallbackMeta?.sectorName
      )
      clientEntry.acc.depensesRoute += amount
    }
  }

  // 5) Process Explicit Seller Commissions
  for (const comm of explicitCommissions) {
    const amount = toPositiveNumber(comm.amount)
    if (amount <= 0) continue

    const { key: sellerKey, entry: sellerEntry } = ensureSeller(
      comm.sellerCode,
      comm.sellerName,
      comm.agency
    )

    summaryAcc.commissionsVendeur += amount
    sellerEntry.acc.commissionsVendeur += amount

    if (comm.sectorCode || comm.sectorName) {
      const { entry: sectorEntry } = ensureSector(comm.sectorCode, comm.sectorName)
      sectorEntry.acc.commissionsVendeur += amount
    } else {
      allocateAcrossSellerSectors(sellerKey, amount, (sectorAcc, part) => {
        sectorAcc.commissionsVendeur += part
      })
    }

    if (comm.clientCode) {
      const fallbackMeta = clientMetaFallback.get(normalizeKey(comm.clientCode))
      const { entry: clientEntry } = ensureClient(
        comm.clientCode,
        comm.clientName || fallbackMeta?.clientName,
        sellerEntry.sellerCode,
        sellerEntry.sellerName,
        comm.sectorName || fallbackMeta?.sectorName
      )
      clientEntry.acc.commissionsVendeur += amount
    }
  }

  // 6) Finalize aggregations
  const bySeller: SellerProfitabilityRow[] = Array.from(sellerAccMap.entries())
    .map(([key, item]) => {
      const metrics = finalizeMetrics(item.acc, lowMarginThresholdPct)
      return {
        dimension: 'seller' as const,
        key,
        label:
          item.sellerName && item.sellerName !== item.sellerCode
            ? `${item.sellerCode}: ${item.sellerName}`
            : item.sellerCode,
        sellerCode: item.sellerCode,
        sellerName: item.sellerName,
        agency: item.agency,
        sectors: Array.from(item.acc.sectors).sort(),
        salesCount: item.acc.saleIds.size,
        clientsCount: item.acc.clientCodes.size,
        ...metrics,
      }
    })
    .sort((a, b) => {
      if (b.beneficeNet !== a.beneficeNet) return b.beneficeNet - a.beneficeNet
      return b.caNet - a.caNet
    })

  const bySector: SectorProfitabilityRow[] = Array.from(sectorAccMap.entries())
    .map(([key, item]) => {
      const metrics = finalizeMetrics(item.acc, lowMarginThresholdPct)
      return {
        dimension: 'sector' as const,
        key,
        label:
          item.sectorName && item.sectorName !== item.sectorCode
            ? `${item.sectorCode} — ${item.sectorName}`
            : item.sectorName,
        sectorCode: item.sectorCode,
        sectorName: item.sectorName,
        sellersCount: item.acc.sellerCodes.size,
        clientsCount: item.acc.clientCodes.size,
        salesCount: item.acc.saleIds.size,
        ...metrics,
      }
    })
    .sort((a, b) => {
      if (b.beneficeNet !== a.beneficeNet) return b.beneficeNet - a.beneficeNet
      return b.caNet - a.caNet
    })

  const byClient: ClientProfitabilityRow[] = Array.from(clientAccMap.entries())
    .map(([key, item]) => {
      const metrics = finalizeMetrics(item.acc, lowMarginThresholdPct)
      const changeRatioPct =
        metrics.venteBrute > 0
          ? roundMoney((metrics.coutChangeNet / metrics.venteBrute) * 100)
          : metrics.coutChangeNet > 0
            ? 100
            : 0
      const remiseRatioPct =
        metrics.venteBrute > 0
          ? roundMoney((metrics.remises / metrics.venteBrute) * 100)
          : 0

      const erosionReasons: string[] = []
      if (metrics.beneficeNet < 0) erosionReasons.push('Bénéfice négatif')
      if (changeRatioPct >= clientChangeAlertPct) {
        erosionReasons.push(`Change élevé (${changeRatioPct}%)`)
      }
      if (remiseRatioPct >= clientDiscountAlertPct) {
        erosionReasons.push(`Remises élevées (${remiseRatioPct}%)`)
      }

      return {
        dimension: 'client' as const,
        key,
        label:
          item.clientName && item.clientName !== item.clientCode
            ? `${item.clientCode} — ${item.clientName}`
            : item.clientName,
        clientCode: item.clientCode,
        clientName: item.clientName,
        sellerCode: item.sellerCode,
        sellerName: item.sellerName,
        sectorName: item.sectorName,
        salesCount: item.acc.saleIds.size,
        changeRatioPct,
        remiseRatioPct,
        marginErosionAlert: erosionReasons.length > 0,
        erosionReasons,
        ...metrics,
      }
    })
    .sort((a, b) => {
      if (b.beneficeNet !== a.beneficeNet) return b.beneficeNet - a.beneficeNet
      return b.caNet - a.caNet
    })

  const topProfitableClients = byClient.filter((c) => c.beneficeNet > 0).slice(0, 10)
  const marginErosionClients = byClient
    .filter((c) => c.marginErosionAlert)
    .sort((a, b) => a.beneficeNet - b.beneficeNet)

  const summaryBase = finalizeMetrics(summaryAcc, lowMarginThresholdPct)
  const missingCostWarning =
    summaryBase.missingCostItemsCount > 0
      ? `${summaryBase.missingCostItemsCount} ligne(s) sans prix d'achat (${summaryBase.missingCostSkus.slice(0, 5).join(', ')}${summaryBase.missingCostSkus.length > 5 ? '…' : ''}) — ${summaryBase.missingCostRevenue.toFixed(2)} DH neutralisés dans le calcul de la marge brute pour éviter un profit fictif.`
      : null

  const summary: TourneeProfitabilitySummary = {
    ...summaryBase,
    salesCount: summaryAcc.saleIds.size,
    sellersCount: bySeller.length,
    sectorsCount: bySector.length,
    clientsCount: byClient.length,
    lossSellersCount: bySeller.filter((s) => s.status === 'LOSS').length,
    lowMarginSellersCount: bySeller.filter((s) => s.status === 'LOW_MARGIN').length,
    healthySellersCount: bySeller.filter((s) => s.status === 'HEALTHY').length,
    missingCostWarning,
  }

  return {
    summary,
    bySeller,
    bySector,
    byClient,
    topProfitableClients,
    marginErosionClients,
  }
}

function escapeCsvCell(value: string | number | boolean | null | undefined, delimiter: string): string {
  const str = String(value ?? '')
  if (
    str.includes(delimiter) ||
    str.includes('"') ||
    str.includes('\n') ||
    str.includes('\r')
  ) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

/**
 * Exporte les lignes de rentabilité au format CSV avec UTF-8 BOM (\uFEFF)
 * pour une ouverture directe et propre dans Microsoft Excel.
 */
export function exportProfitabilityToCsv(
  rows: ProfitabilityRow[],
  options?: { delimiter?: string }
): string {
  const delimiter = options?.delimiter || ';'
  const headers = [
    'Dimension',
    'Code',
    'Libellé',
    'Vente Brute (DH)',
    'Remises (DH)',
    'Avoirs (DH)',
    'CA Net (DH)',
    "Coût d'Achat COGS (DH)",
    'Marge Brute (DH)',
    'Taux Marge Brute (%)',
    'Coût Change Net (DH)',
    'Dépenses Route (DH)',
    'Commissions Vendeur (DH)',
    'Total Coûts Terrain (DH)',
    'Bénéfice Net (DH)',
    'Taux Marge Nette (%)',
    'Statut',
    'Articles Sans Prix Achat',
  ]

  const lines: string[] = [headers.map((h) => escapeCsvCell(h, delimiter)).join(delimiter)]

  for (const row of rows || []) {
    const dimLabel =
      row.dimension === 'seller'
        ? 'Vendeur / Camion'
        : row.dimension === 'sector'
          ? 'Secteur'
          : 'Client'
    const code =
      row.dimension === 'seller'
        ? row.sellerCode
        : row.dimension === 'sector'
          ? row.sectorCode
          : row.clientCode

    const values = [
      dimLabel,
      code,
      row.label,
      row.venteBrute.toFixed(2),
      row.remises.toFixed(2),
      row.avoirs.toFixed(2),
      row.caNet.toFixed(2),
      row.cogs.toFixed(2),
      row.margeBrute.toFixed(2),
      row.tauxMargeBrutePct.toFixed(2),
      row.coutChangeNet.toFixed(2),
      row.depensesRoute.toFixed(2),
      row.commissionsVendeur.toFixed(2),
      row.totalCoutsOperationnels.toFixed(2),
      row.beneficeNet.toFixed(2),
      row.tauxMargeNettePct.toFixed(2),
      row.status,
      row.missingCostItemsCount,
    ]

    lines.push(values.map((v) => escapeCsvCell(v, delimiter)).join(delimiter))
  }

  return `\uFEFF${lines.join('\r\n')}`
}
