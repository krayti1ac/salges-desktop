import fs from 'fs'
import readline from 'readline'
import {
  getCandidateFilePaths,
  getSharedFilePath,
  readJsonSafely,
  writeJsonAtomically,
} from '@/lib/shared-paths'
import { normalizeDateToISO, normalizeSellerCode } from '@/lib/operational-loop-service'

export const YOCOM_SUMMARY_FILE = 'shared-yocom-ventes-summary.json'
export const YOCOM_CSV_FILE = 'ventes_cleaned.csv'

export interface YocomMonthAggregate {
  month: string
  linesCount: number
  totalTTC: number
  totalHT: number
  totalQty: number
}

export interface YocomSellerAggregate {
  sellerId: string
  sellerLabel: string
  linesCount: number
  totalQty: number
  totalTTC: number
}

export interface YocomStatsRow {
  date: string
  month: string
  ref: string
  famille: string
  article: string
  client: string
  clientType: 'normal' | 'demi_gros' | 'gros'
  secteur: string
  vendeurId: string
  vendeurLabel: string
  qtVendu: number
  qtAvoir: number
  qtNet: number
  pvMoyen: number
  total: number
  source?: 'YOCOM' | 'POS_LIVE' | 'SALGES_Desktop'
}

export interface YocomConsultBl {
  id: string
  codeClient: string
  client: string
  blNo: string
  date: string
  heure: string
  dureeMinutes: number
  bc: string
  totalHt: number
  totalTtc: number
  status: 'regle' | 'non_regle' | 'partiel' | 'facture'
  selected: boolean
  canal: 'depot' | 'vendeur' | 'chauffeur'
  vendeur: string
}

export interface ClientR00Metric {
  codeClient: string
  latestMonth: string
  lastVisiteDate: string
  caHistoriqueTotal: number
  caTotal: number
  nbJoursAchat: number
  derive: number
  uht: number
  lp: number
  raibi: number
  fdd: number
  remiseMoyenne: number
}

export interface YocomVentesSummary {
  version: number
  available: boolean
  generatedAt: string
  sourceFile: string
  totalLines: number
  uniqueDocumentsCount: number
  totalCABrutTTC: number
  totalAvoirsTTC: number
  totalCANetTTC: number
  totalCAHT: number
  totalQtyNet: number
  minDate: string
  maxDate: string
  latestMonth: string
  byMonth: YocomMonthAggregate[]
  bySeller: YocomSellerAggregate[]
  statsRows: YocomStatsRow[]
  recentConsultBls: YocomConsultBl[]
  clientR00Metrics: Record<string, ClientR00Metric>
}

export function parseCsvRow(line: string): string[] {
  const fields: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && i + 1 < line.length && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current)
      current = ''
    } else {
      current += ch
    }
  }
  fields.push(current)
  return fields
}

export function classifySalgesFamily(familleRaw: string, articleRaw: string): {
  famille: string
  isUht: boolean
  isLp: boolean
  isRaibi165: boolean
  isFdd96: boolean
} {
  const combined = `${familleRaw} ${articleRaw}`.toUpperCase()
  const isUht =
    combined.includes('UHT') ||
    combined.includes('CROISSANCE') ||
    /\b(1030|1040|1050|2050)\b/.test(combined)
  const isLp =
    combined.includes('LP ') ||
    combined.includes('PASTEURISE') ||
    /\b(1010|1011|1022|2001)\b/.test(combined)
  const isRaibi165 =
    combined.includes('JAMILA') ||
    combined.includes('RAIBI') ||
    /\b(1160|1200)\b/.test(combined)
  const isFdd96 =
    combined.includes('FROMAGE') ||
    combined.includes('JEBLI') ||
    combined.includes('GERVAIS') ||
    combined.includes('96P') ||
    combined.includes('CDL')

  let famille = 'YAOURT'
  if (isUht) {
    famille = 'UHT'
  } else if (isLp || combined.includes('LAIT') || combined.includes('LBEN')) {
    famille = 'LAIT'
  } else if (combined.includes('BOIRE') || isRaibi165 || combined.includes('ASSIRI')) {
    famille = 'YAOURT BOISSON'
  } else if (combined.includes('DANETTE') || combined.includes('DESSERT') || combined.includes('FLAN')) {
    famille = 'DESSERT'
  } else if (isFdd96) {
    famille = 'FROMAGE'
  } else if (combined.includes('BEURRE')) {
    famille = 'BEURRE'
  } else if (combined.includes('DANINO') || combined.includes('ENFANT') || combined.includes('MOUFID')) {
    famille = 'ENFANTS'
  }

  return { famille, isUht, isLp, isRaibi165, isFdd96 }
}

function createEmptySummary(): YocomVentesSummary {
  return {
    version: 1,
    available: false,
    generatedAt: new Date().toISOString(),
    sourceFile: YOCOM_CSV_FILE,
    totalLines: 0,
    uniqueDocumentsCount: 0,
    totalCABrutTTC: 0,
    totalAvoirsTTC: 0,
    totalCANetTTC: 0,
    totalCAHT: 0,
    totalQtyNet: 0,
    minDate: '',
    maxDate: '',
    latestMonth: '',
    byMonth: [],
    bySeller: [],
    statsRows: [],
    recentConsultBls: [],
    clientR00Metrics: {},
  }
}

function formatDateFrFromIso(dateIso: string): string {
  const m = dateIso.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return dateIso
  return `${m[3]}/${m[2]}/${m[1]}`
}

export async function buildOrLoadYocomVentesSummary(forceRebuild = false): Promise<YocomVentesSummary> {
  const summaryPath = getSharedFilePath(YOCOM_SUMMARY_FILE)
  if (!forceRebuild && fs.existsSync(/*turbopackIgnore: true*/ summaryPath)) {
    const cached = await readJsonSafely<YocomVentesSummary | null>(summaryPath, null)
    if (cached && cached.version === 1) {
      return cached
    }
  }

  const csvPath = getSharedFilePath(YOCOM_CSV_FILE)
  if (!fs.existsSync(/*turbopackIgnore: true*/ csvPath)) {
    return createEmptySummary()
  }

  let totalLines = 0
  let totalCABrutTTC = 0
  let totalAvoirsTTC = 0
  let totalCAHT = 0
  let totalQtyNet = 0
  let minDate = ''
  let maxDate = ''

  const byMonthMap = new Map<string, YocomMonthAggregate>()
  const bySellerMap = new Map<string, YocomSellerAggregate>()
  const uniqueDocs = new Set<string>()

  interface BlAccum {
    blNo: string
    codeClient: string
    client: string
    dateISO: string
    heure: string
    totalHt: number
    totalTtc: number
    vendeur: string
    isAvoir: boolean
  }
  const recentDocsMap = new Map<string, BlAccum>()

  interface StatsAccum {
    date: string
    month: string
    ref: string
    famille: string
    article: string
    client: string
    secteur: string
    vendeurId: string
    vendeurLabel: string
    qtVendu: number
    qtAvoir: number
    total: number
  }
  const statsGroupMap = new Map<string, StatsAccum>()

  interface ClientAccum {
    latestMonth: string
    lastVisiteDate: string
    caHistoriqueTotal: number
    monthDays: Set<string>
    monthTTC: number
    monthTtcNonUht: number
    qtyUht: number
    qtyLp: number
    qtyRaibi: number
    qtyFdd: number
    remiseSum: number
    linesCount: number
  }
  const clientAggMap = new Map<string, ClientAccum>()

  const rl = readline.createInterface({
    input: fs.createReadStream(/*turbopackIgnore: true*/ csvPath, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  })

  let isHeader = true
  for await (const rawLine of rl) {
    if (isHeader) {
      isHeader = false
      continue
    }
    if (!rawLine || !rawLine.trim()) continue

    const cols = parseCsvRow(rawLine)
    if (cols.length < 16) continue

    totalLines++

    const docNo = (cols[0] || '').trim()
    const articleRaw = (cols[1] || '').trim()
    const qtRaw = parseFloat(cols[2] || '0') || 0
    const blHeaderTtc = parseFloat(cols[3] || '0') || 0
    const clientName = (cols[4] || '').trim() || 'Client Divers'
    const dateISO = (cols[5] || '').trim()
    const heure = (cols[6] || '').trim() || '12:00:00'
    const codeClient = (cols[7] || '').trim() || '999'
    const typeRaw = (cols[8] || '').trim().toUpperCase()
    const agenceRaw = (cols[9] || '').trim()
    const secteurRaw = (cols[11] || '').trim()
    const familleRaw = (cols[12] || '').trim()
    const puRaw = parseFloat(cols[13] || '0') || 0
    const lineHtRaw = parseFloat(cols[14] || '0') || 0
    const lineTtcRaw = parseFloat(cols[15] || '0') || 0
    const remiseRaw = parseFloat(cols[17] || '0') || 0
    const blHeaderHt = parseFloat(cols[18] || '0') || 0

    const isAvoir = typeRaw.includes('AVOIR') || typeRaw.includes('RET') || qtRaw < 0 || lineTtcRaw < 0
    const absQty = Math.abs(qtRaw)
    const absTtc = lineTtcRaw !== 0 ? Math.abs(lineTtcRaw) : Math.abs(absQty * puRaw)
    const absHt = lineHtRaw !== 0 ? Math.abs(lineHtRaw) : absTtc

    const signedQty = isAvoir ? -absQty : absQty
    const signedTtc = isAvoir ? -absTtc : absTtc
    const signedHt = isAvoir ? -absHt : absHt

    if (isAvoir) {
      totalAvoirsTTC += absTtc
    } else {
      totalCABrutTTC += absTtc
    }
    totalCAHT += signedHt
    totalQtyNet += signedQty

    if (dateISO) {
      if (!minDate || dateISO < minDate) minDate = dateISO
      if (!maxDate || dateISO > maxDate) maxDate = dateISO
    }

    const rowMonth = dateISO.length >= 7 ? dateISO.slice(0, 7) : ''
    if (rowMonth) {
      const mAgg = byMonthMap.get(rowMonth) || {
        month: rowMonth,
        linesCount: 0,
        totalTTC: 0,
        totalHT: 0,
        totalQty: 0,
      }
      mAgg.linesCount += 1
      mAgg.totalTTC += signedTtc
      mAgg.totalHT += signedHt
      mAgg.totalQty += signedQty
      byMonthMap.set(rowMonth, mAgg)
    }

    const sellerId = normalizeSellerCode(agenceRaw) || 'DEPOT'
    const sellerLabel = agenceRaw ? agenceRaw.replace(/:\s+/, ':') : sellerId
    const sAgg = bySellerMap.get(sellerId) || {
      sellerId,
      sellerLabel,
      linesCount: 0,
      totalQty: 0,
      totalTTC: 0,
    }
    sAgg.linesCount += 1
    sAgg.totalQty += signedQty
    sAgg.totalTTC += signedTtc
    bySellerMap.set(sellerId, sAgg)

    if (docNo) {
      uniqueDocs.add(docNo)
      const existingDoc = recentDocsMap.get(docNo)
      if (existingDoc) {
        if (blHeaderTtc > 0 && existingDoc.totalTtc === 0) {
          existingDoc.totalTtc = blHeaderTtc
          existingDoc.totalHt = blHeaderHt > 0 ? blHeaderHt : blHeaderTtc
        } else if (blHeaderTtc === 0) {
          existingDoc.totalTtc += signedTtc
          existingDoc.totalHt += signedHt
        }
      } else {
        recentDocsMap.set(docNo, {
          blNo: docNo,
          codeClient,
          client: clientName,
          dateISO,
          heure,
          totalHt: blHeaderHt > 0 ? blHeaderHt : signedHt,
          totalTtc: blHeaderTtc > 0 ? blHeaderTtc : signedTtc,
          vendeur: sellerLabel,
          isAvoir,
        })
        if (recentDocsMap.size > 600) {
          const kept = Array.from(recentDocsMap.entries())
            .sort((a, b) => `${b[1].dateISO} ${b[1].heure}`.localeCompare(`${a[1].dateISO} ${a[1].heure}`))
            .slice(0, 300)
          recentDocsMap.clear()
          for (const [k, v] of kept) recentDocsMap.set(k, v)
        }
      }
    }

    const classified = classifySalgesFamily(familleRaw, articleRaw)
    const articleRefMatch = articleRaw.match(/^([A-Za-z0-9.]+)/)
    const articleRef = articleRefMatch ? articleRefMatch[1] : articleRaw.slice(0, 12)
    const secteurCode = secteurRaw.includes(':') ? secteurRaw.split(':')[0].trim() : secteurRaw || 'NADOR'

    if (rowMonth) {
      const groupKey = `${rowMonth}|${sellerId}|${articleRef}|${secteurCode}|${clientName}`
      const st = statsGroupMap.get(groupKey) || {
        date: dateISO,
        month: rowMonth,
        ref: articleRef,
        famille: classified.famille,
        article: articleRaw,
        client: clientName,
        secteur: secteurCode,
        vendeurId: sellerId,
        vendeurLabel: sellerLabel,
        qtVendu: 0,
        qtAvoir: 0,
        total: 0,
      }
      if (dateISO > st.date) st.date = dateISO
      if (isAvoir) {
        st.qtAvoir += absQty
        st.total -= absTtc
      } else {
        st.qtVendu += absQty
        st.total += absTtc
      }
      statsGroupMap.set(groupKey, st)

      if (statsGroupMap.size > 50000) {
        const sortedMonths = Array.from(byMonthMap.keys()).sort()
        const cutoffMonth = sortedMonths.length > 2 ? sortedMonths[sortedMonths.length - 2] : sortedMonths[0]
        if (cutoffMonth) {
          for (const [k, v] of statsGroupMap.entries()) {
            if (v.month < cutoffMonth) {
              statsGroupMap.delete(k)
            }
          }
        }
      }
    }

    if (codeClient && rowMonth) {
      let cAgg = clientAggMap.get(codeClient)
      if (!cAgg) {
        cAgg = {
          latestMonth: rowMonth,
          lastVisiteDate: dateISO,
          caHistoriqueTotal: 0,
          monthDays: new Set<string>(),
          monthTTC: 0,
          monthTtcNonUht: 0,
          qtyUht: 0,
          qtyLp: 0,
          qtyRaibi: 0,
          qtyFdd: 0,
          remiseSum: 0,
          linesCount: 0,
        }
        clientAggMap.set(codeClient, cAgg)
      }

      cAgg.caHistoriqueTotal += signedTtc
      cAgg.remiseSum += remiseRaw
      cAgg.linesCount += 1
      if (dateISO > cAgg.lastVisiteDate) {
        cAgg.lastVisiteDate = dateISO
      }

      if (rowMonth > cAgg.latestMonth) {
        cAgg.latestMonth = rowMonth
        cAgg.monthDays = new Set<string>()
        cAgg.monthTTC = 0
        cAgg.monthTtcNonUht = 0
        cAgg.qtyUht = 0
        cAgg.qtyLp = 0
        cAgg.qtyRaibi = 0
        cAgg.qtyFdd = 0
      }

      if (rowMonth === cAgg.latestMonth) {
        cAgg.monthDays.add(dateISO)
        cAgg.monthTTC += signedTtc
        if (!classified.isUht) cAgg.monthTtcNonUht += signedTtc
        if (classified.isUht) cAgg.qtyUht += signedQty
        if (classified.isLp) cAgg.qtyLp += signedQty
        if (classified.isRaibi165) cAgg.qtyRaibi += signedQty
        if (classified.isFdd96) cAgg.qtyFdd += signedQty
      }
    }
  }

  const byMonth = Array.from(byMonthMap.values())
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((m) => ({
      ...m,
      totalTTC: Number(m.totalTTC.toFixed(2)),
      totalHT: Number(m.totalHT.toFixed(2)),
      totalQty: Number(m.totalQty.toFixed(2)),
    }))

  const latestMonth = byMonth.length > 0 ? byMonth[byMonth.length - 1].month : ''

  const bySeller = Array.from(bySellerMap.values())
    .sort((a, b) => b.totalTTC - a.totalTTC)
    .map((s) => ({
      ...s,
      totalQty: Number(s.totalQty.toFixed(2)),
      totalTTC: Number(s.totalTTC.toFixed(2)),
    }))

  let candidateStats = Array.from(statsGroupMap.values()).filter((r) => !latestMonth || r.month === latestMonth)
  if (candidateStats.length < 100 && byMonth.length >= 2) {
    const prevMonth = byMonth[byMonth.length - 2].month
    candidateStats = Array.from(statsGroupMap.values()).filter(
      (r) => r.month === latestMonth || r.month === prevMonth
    )
  }

  const statsRows: YocomStatsRow[] = candidateStats
    .sort((a, b) => Math.abs(b.total) - Math.abs(a.total))
    .slice(0, 600)
    .map((r) => {
      const qtNet = Number((r.qtVendu - r.qtAvoir).toFixed(2))
      const pvMoyen = qtNet !== 0 ? Number((r.total / qtNet).toFixed(2)) : 0
      return {
        date: r.date,
        month: r.month,
        ref: r.ref,
        famille: r.famille,
        article: r.article,
        client: r.client,
        clientType: 'normal',
        secteur: r.secteur,
        vendeurId: r.vendeurId,
        vendeurLabel: r.vendeurLabel,
        qtVendu: Number(r.qtVendu.toFixed(2)),
        qtAvoir: Number(r.qtAvoir.toFixed(2)),
        qtNet,
        pvMoyen,
        total: Number(r.total.toFixed(2)),
        source: 'YOCOM',
      }
    })

  const recentConsultBls: YocomConsultBl[] = Array.from(recentDocsMap.values())
    .sort((a, b) => `${b.dateISO} ${b.heure}`.localeCompare(`${a.dateISO} ${a.heure}`))
    .slice(0, 100)
    .map((d) => ({
      id: `yocom-${d.blNo}`,
      codeClient: d.codeClient,
      client: d.client,
      blNo: d.blNo,
      date: formatDateFrFromIso(d.dateISO),
      heure: d.heure,
      dureeMinutes: 3.0,
      bc: 'YOCOM',
      totalHt: Number(d.totalHt.toFixed(2)),
      totalTtc: Number(d.totalTtc.toFixed(2)),
      status: d.isAvoir ? 'partiel' : 'regle',
      selected: true,
      canal: d.vendeur === 'DEPOT' ? 'depot' : 'vendeur',
      vendeur: d.vendeur,
    }))

  const clientR00Metrics: Record<string, ClientR00Metric> = {}
  for (const [codeClient, rec] of clientAggMap.entries()) {
    const nbj = Math.max(1, rec.monthDays.size)
    const caTotal = Number(rec.monthTTC.toFixed(2))
    const derive = Math.round((rec.monthTtcNonUht / nbj) / 50) * 50
    const uht = Math.round((rec.qtyUht / nbj / 6) * 7)
    const lp = Math.trunc(rec.qtyLp / nbj)
    const raibi = Math.round((rec.qtyRaibi / nbj / 6) * 7)
    const fdd = Math.trunc(rec.qtyFdd)
    const remiseMoyenne = rec.linesCount > 0 ? Number((rec.remiseSum / rec.linesCount).toFixed(2)) : 0

    clientR00Metrics[codeClient] = {
      codeClient,
      latestMonth: rec.latestMonth,
      lastVisiteDate: rec.lastVisiteDate,
      caHistoriqueTotal: Number(rec.caHistoriqueTotal.toFixed(2)),
      caTotal,
      nbJoursAchat: nbj,
      derive,
      uht,
      lp,
      raibi,
      fdd,
      remiseMoyenne,
    }
  }

  const summary: YocomVentesSummary = {
    version: 1,
    available: true,
    generatedAt: new Date().toISOString(),
    sourceFile: YOCOM_CSV_FILE,
    totalLines,
    uniqueDocumentsCount: uniqueDocs.size,
    totalCABrutTTC: Number(totalCABrutTTC.toFixed(2)),
    totalAvoirsTTC: Number(totalAvoirsTTC.toFixed(2)),
    totalCANetTTC: Number((totalCABrutTTC - totalAvoirsTTC).toFixed(2)),
    totalCAHT: Number(totalCAHT.toFixed(2)),
    totalQtyNet: Number(totalQtyNet.toFixed(2)),
    minDate,
    maxDate,
    latestMonth,
    byMonth,
    bySeller,
    statsRows,
    recentConsultBls,
    clientR00Metrics,
  }

  await writeJsonAtomically(summaryPath, summary)
  return summary
}

export async function getConsolidatedYocomAndLivePosData(
  section: 'all' | 'stats' | 'clients' | 'bls' = 'all',
  forceRebuild = false
): Promise<{
  available: boolean
  generatedAt: string
  totalLines: number
  uniqueDocumentsCount: number
  totalCABrutTTC: number
  totalAvoirsTTC: number
  totalCANetTTC: number
  totalCAHT: number
  totalQtyNet: number
  minDate: string
  maxDate: string
  latestMonth: string
  byMonth: YocomMonthAggregate[]
  bySeller: YocomSellerAggregate[]
  statsRows?: YocomStatsRow[]
  recentConsultBls?: YocomConsultBl[]
  clientR00Metrics?: Record<string, ClientR00Metric>
}> {
  const [summary, liveTickets] = await Promise.all([
    buildOrLoadYocomVentesSummary(forceRebuild),
    readJsonSafely<Array<Record<string, any>>>(getCandidateFilePaths('shared-pos-sales.json'), []),
  ])

  const liveList = Array.isArray(liveTickets) ? liveTickets.filter((t) => t && t.id) : []
  const liveStatsRows: YocomStatsRow[] = []
  const liveBls: YocomConsultBl[] = []
  const mergedClients: Record<string, ClientR00Metric> = { ...summary.clientR00Metrics }

  for (const t of liveList) {
    const dateISO = normalizeDateToISO(t.createdAt || t.date)
    const month = dateISO.slice(0, 7)
    const sellerCode = normalizeSellerCode(t.sellerCode || t.agency || t.vendeur) || 'POS'
    const sellerLabel = String(t.agency || t.vendeur || sellerCode)
    const clientName = String(t.client || 'Client Comptoir')
    const clientCode = String(t.clientId || t.clientCode || '999')
    const totalTtc = Number(t.total || 0)
    const received = Number(t.received ?? totalTtc)

    liveBls.push({
      id: `live-${String(t.id)}`,
      codeClient: clientCode,
      client: clientName,
      blNo: String(t.id),
      date: formatDateFrFromIso(dateISO),
      heure: t.createdAt ? new Date(t.createdAt).toLocaleTimeString('fr-FR', { hour12: false }) : '12:00:00',
      dureeMinutes: 1.0,
      bc: String(t.source || 'POS_LIVE'),
      totalHt: Number((totalTtc / 1.2).toFixed(2)),
      totalTtc,
      status: received >= totalTtc ? 'regle' : received > 0 ? 'partiel' : 'non_regle',
      selected: true,
      canal: t.source === 'SALGES_Desktop' ? 'depot' : 'vendeur',
      vendeur: sellerLabel,
    })

    for (const it of t.items || []) {
      const qty = Number(it?.qte ?? it?.quantity ?? 0)
      if (qty === 0) continue
      const pu = Number(it?.pu ?? it?.price ?? 0)
      const lineTotal = Number(it?.total ?? qty * pu)
      const artName = String(it?.designation || it?.name || it?.code || 'Article POS')
      const classified = classifySalgesFamily(String(it?.category || ''), artName)
      liveStatsRows.push({
        date: dateISO,
        month,
        ref: String(it?.ref || it?.code || 'POS'),
        famille: classified.famille,
        article: artName,
        client: clientName,
        clientType: 'normal',
        secteur: String(t.secteur || 'POS'),
        vendeurId: sellerCode,
        vendeurLabel: sellerLabel,
        qtVendu: qty > 0 ? qty : 0,
        qtAvoir: qty < 0 ? Math.abs(qty) : 0,
        qtNet: qty,
        pvMoyen: pu || (qty !== 0 ? Number((lineTotal / qty).toFixed(2)) : 0),
        total: Number(lineTotal.toFixed(2)),
        source: t.source === 'SALGES_Desktop' ? 'SALGES_Desktop' : 'POS_LIVE',
      })
    }

    if (clientCode && clientCode !== '999') {
      const existing = mergedClients[clientCode]
      if (existing) {
        mergedClients[clientCode] = {
          ...existing,
          caHistoriqueTotal: Number((existing.caHistoriqueTotal + totalTtc).toFixed(2)),
          lastVisiteDate: dateISO > existing.lastVisiteDate ? dateISO : existing.lastVisiteDate,
        }
      } else {
        mergedClients[clientCode] = {
          codeClient: clientCode,
          latestMonth: month,
          lastVisiteDate: dateISO,
          caHistoriqueTotal: Number(totalTtc.toFixed(2)),
          caTotal: Number(totalTtc.toFixed(2)),
          nbJoursAchat: 1,
          derive: Math.round(totalTtc / 50) * 50,
          uht: 0,
          lp: 0,
          raibi: 0,
          fdd: 0,
          remiseMoyenne: 0,
        }
      }
    }
  }

  const base = {
    available: summary.available || liveList.length > 0,
    generatedAt: summary.generatedAt,
    totalLines: summary.totalLines + liveStatsRows.length,
    uniqueDocumentsCount: summary.uniqueDocumentsCount + liveBls.length,
    totalCABrutTTC: summary.totalCABrutTTC,
    totalAvoirsTTC: summary.totalAvoirsTTC,
    totalCANetTTC: Number((summary.totalCANetTTC + liveList.reduce((acc, t) => acc + Number(t.total || 0), 0)).toFixed(2)),
    totalCAHT: summary.totalCAHT,
    totalQtyNet: summary.totalQtyNet,
    minDate: summary.minDate,
    maxDate: summary.maxDate,
    latestMonth: summary.latestMonth,
    byMonth: summary.byMonth,
    bySeller: summary.bySeller,
  }

  if (section === 'stats') {
    return {
      ...base,
      statsRows: [...liveStatsRows, ...summary.statsRows],
    }
  }
  if (section === 'clients') {
    return {
      ...base,
      clientR00Metrics: mergedClients,
    }
  }
  if (section === 'bls') {
    return {
      ...base,
      recentConsultBls: [...liveBls, ...summary.recentConsultBls],
    }
  }
  return {
    ...base,
    statsRows: [...liveStatsRows, ...summary.statsRows],
    recentConsultBls: [...liveBls, ...summary.recentConsultBls],
    clientR00Metrics: mergedClients,
  }
}
