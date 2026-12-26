/**
 * Pure Smart Client Churn Radar (by individual buying habit) &
 * Settlement Rounding Adjustment Engine (Écart de Règlement).
 *
 * Zero React/DOM/Node-fs dependencies — directly testable with `node --test`.
 */

export type ClientChurnStatus = 'CRITICAL_CHURN' | 'AT_RISK' | 'HEALTHY'

export type RoundingAccountingCategory = 'ECART_PERTES' | 'ECART_GAINS' | 'NONE'

export interface ChurnClientInput {
  id?: string | null
  code: string
  nom?: string | null
  name?: string | null
  tel?: string | null
  phone?: string | null
  vendeur?: string | null
  commerciale?: string | null
  agence?: string | null
  secteur?: string | null
  /** Weekly visit frequency (e.g. 1..7 from MS Access Frequance) */
  frequance?: number | null
  frequence?: number | null
  frequenceVisite?: number | null
  /** Optional explicit expected purchase interval in days */
  expectedIntervalDays?: number | null
  /** Optional schedule days object */
  tourneeJours?: {
    lundi?: boolean
    mardi?: boolean
    mercredi?: boolean
    jeudi?: boolean
    vendredi?: boolean
    samedi?: boolean
    dimanche?: boolean
  } | null
  lundi?: boolean
  mardi?: boolean
  mercredi?: boolean
  jeudi?: boolean
  vendredi?: boolean
  samedi?: boolean
  dimanche?: boolean
  /** Last visit / purchase date (ISO YYYY-MM-DD or FR DD/MM/YYYY) */
  dernierVisite?: string | null
  lastPurchaseDate?: string | null
  /** Fallback inactivity period in days (Periode from MS Access) */
  periode?: number | null
  daysSinceLastVisit?: number | null
  soldeActuel?: number | null
  avgTicketDh?: number | null
  /** Optional net profit contribution (from tournee-profitability-engine) */
  netProfitDh?: number | null
  statutMagasin?: 'ACTIF' | 'FERME' | string | null
  active?: boolean | null
}

export interface ChurnSaleRecordInput {
  id?: string | null
  invoiceNumber?: string | null
  clientId?: string | null
  clientCode?: string | null
  clientName?: string | null
  client?: string | null
  seller?: string | null
  sellerCode?: string | null
  agency?: string | null
  date?: string | Date | null
  createdAt?: string | Date | null
  total?: number | null
  amount?: number | null
  netAmount?: number | null
  status?: string | null
}

export interface ClientChurnOptions {
  /** Anchor date for inactivity computation (defaults to today) */
  referenceDate?: string | Date | null
  /** Trailing days window for inferring observed buying interval (default: 60) */
  historyWindowDays?: number
  /** Delay ratio >= criticalRatio triggers CRITICAL_CHURN (default: 2.0) */
  criticalRatio?: number
  /** Inactivity >= criticalMinDays for an active client triggers CRITICAL_CHURN (default: 14) */
  criticalMinDays?: number
  /** Delay ratio >= atRiskRatio triggers AT_RISK (default: 1.3) */
  atRiskRatio?: number
  /** Fallback expected interval in days when neither Frequance nor >=2 invoices exist (default: 7) */
  defaultIntervalDays?: number
  /** Include closed shops (default: false) */
  includeClosed?: boolean
  /** Include HEALTHY clients in items list (default: true) */
  includeHealthy?: boolean
}

export interface ClientChurnItem {
  id: string
  code: string
  name: string
  phone: string
  seller: string
  sector: string
  status: ClientChurnStatus
  expectedIntervalDays: number
  intervalSource: 'FREQUANCE' | 'SALES_HABIT_60D' | 'DEFAULT'
  daysSinceLastPurchase: number
  delayRatio: number
  lastPurchaseDateISO: string | null
  lastInvoiceRef: string | null
  lastInvoiceAmountDh: number
  avgTicketDh: number
  invoicesCount60d: number
  /** Estimated revenue at risk based on missed purchase cycles */
  revenueAtRiskDh: number
  /** Estimated monthly revenue run-rate at risk */
  monthlyRevenueAtRiskDh: number
  soldeActuelDh: number
  netProfitDh?: number
}

export interface ClientChurnReport {
  referenceDateISO: string
  items: ClientChurnItem[]
  criticalChurn: ClientChurnItem[]
  atRisk: ClientChurnItem[]
  healthyCount: number
  totalRevenueAtRiskDh: number
  totalMonthlyRevenueAtRiskDh: number
}

export interface SettlementRoundingOptions {
  /** Maximum absolute difference in DH eligible for rounding settlement (default: 1.00) */
  maxRoundingDh?: number
  /** Whether to apply rounding zeroing when eligible (default: true) */
  applyRounding?: boolean
}

export interface SettlementRoundingResult {
  balanceDue: number
  amountPaid: number
  /** Signed difference: balanceDue - amountPaid (+ => client paid less / ECART_PERTES; - => client paid more / ECART_GAINS) */
  rawDiffDh: number
  absDiffDh: number
  maxRoundingDh: number
  isEligible: boolean
  applied: boolean
  newBalance: number
  roundingDiffDh: number
  accountingCategory: RoundingAccountingCategory
  noteTag: string
}

const MS_PER_DAY = 86_400_000

export function roundMoney(value: unknown): number {
  const n = safeNumber(value, 0)
  return Math.round((n + Number.EPSILON) * 100) / 100
}

function safeNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback
  }
  if (typeof value === 'string') {
    const trimmed = value.trim().replace(/\s+/g, '').replace(',', '.')
    if (!trimmed) return fallback
    const parsed = Number(trimmed)
    return Number.isFinite(parsed) ? parsed : fallback
  }
  return fallback
}

function normalizeKey(value?: string | null): string {
  return String(value ?? '').trim().toUpperCase()
}

function parseUtcDayMs(input?: string | Date | null): number | null {
  if (!input) return null
  if (input instanceof Date) {
    if (!Number.isFinite(input.getTime())) return null
    return Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate())
  }
  const raw = String(input).trim()
  if (!raw || raw === '-' || raw === 'null' || raw === 'undefined') return null

  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (isoMatch) {
    const y = Number(isoMatch[1])
    const m = Number(isoMatch[2])
    const d = Number(isoMatch[3])
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return Date.UTC(y, m - 1, d)
    }
    return null
  }

  const frMatch = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})/)
  if (frMatch) {
    const d = Number(frMatch[1])
    const m = Number(frMatch[2])
    const y = Number(frMatch[3])
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return Date.UTC(y, m - 1, d)
    }
    return null
  }

  const parsed = new Date(raw)
  if (!Number.isFinite(parsed.getTime())) return null
  return Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate())
}

function toIsoDate(ms: number): string {
  const d = new Date(ms)
  const yyyy = String(d.getUTCFullYear()).padStart(4, '0')
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(d.getUTCDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function isClosedClient(c: ChurnClientInput): boolean {
  if (c.active === false) return true
  const st = normalizeKey(c.statutMagasin)
  return st === 'FERME' || st === 'FERMÉ' || st === 'CLOSED'
}

function resolveClientWeeklyFrequency(c: ChurnClientInput): number {
  const explicit = safeNumber(c.frequance ?? c.frequence ?? c.frequenceVisite, 0)
  if (explicit > 0) return Math.min(7, explicit)

  if (c.tourneeJours && typeof c.tourneeJours === 'object') {
    const t = c.tourneeJours
    const count = [t.lundi, t.mardi, t.mercredi, t.jeudi, t.vendredi, t.samedi, t.dimanche].filter(
      Boolean
    ).length
    if (count > 0) return count
  }

  const flatCount = [c.lundi, c.mardi, c.mercredi, c.jeudi, c.vendredi, c.samedi, c.dimanche].filter(
    Boolean
  ).length
  return flatCount
}

interface NormalizedSale {
  clientCodeKey: string
  clientIdKey: string
  clientNameKey: string
  dayMs: number
  amountDh: number
  invoiceRef: string
  seller: string
}

function normalizeSales(salesHistory?: ChurnSaleRecordInput[] | null): NormalizedSale[] {
  if (!Array.isArray(salesHistory) || salesHistory.length === 0) return []
  const list: NormalizedSale[] = []
  for (const s of salesHistory) {
    if (!s || typeof s !== 'object') continue
    const status = normalizeKey(s.status)
    if (status === 'CANCELLED' || status === 'CANCELED' || status === 'ANNULEE') continue
    const dayMs = parseUtcDayMs(s.date ?? s.createdAt)
    if (dayMs === null) continue
    const amountDh = Math.max(0, roundMoney(s.netAmount ?? s.total ?? s.amount ?? 0))
    list.push({
      clientCodeKey: normalizeKey(s.clientCode),
      clientIdKey: normalizeKey(s.clientId),
      clientNameKey: normalizeKey(s.clientName ?? s.client),
      dayMs,
      amountDh,
      invoiceRef: String(s.invoiceNumber ?? s.id ?? '').trim() || `BL-${toIsoDate(dayMs)}`,
      seller: String(s.seller ?? s.agency ?? s.sellerCode ?? '').trim(),
    })
  }
  return list
}

/**
 * 1) Detects client churn dynamically relative to each client's individual buying habit:
 * - expectedIntervalDays: inferred from Frequance (7 / Frequance) or mean gap between invoices over the last 60 days.
 * - delayRatio = daysSinceLastPurchase / expectedIntervalDays
 * - CRITICAL_CHURN: delayRatio >= 2.0 OR >= 14 days inactive for an active client
 * - AT_RISK: delayRatio >= 1.3
 * - HEALTHY: within normal habit
 */
export function detectClientChurnByHabit(
  clients: ChurnClientInput[] | null | undefined,
  salesHistory: ChurnSaleRecordInput[] | null | undefined,
  options?: ClientChurnOptions
): ClientChurnReport {
  const refDayMs = parseUtcDayMs(options?.referenceDate) ?? parseUtcDayMs(new Date())!
  const referenceDateISO = toIsoDate(refDayMs)
  const historyWindowDays = Math.max(7, Math.floor(safeNumber(options?.historyWindowDays, 60)))
  const criticalRatio = Math.max(1.1, safeNumber(options?.criticalRatio, 2.0))
  const criticalMinDays = Math.max(1, Math.floor(safeNumber(options?.criticalMinDays, 14)))
  const atRiskRatio = Math.max(1.0, safeNumber(options?.atRiskRatio, 1.3))
  const defaultIntervalDays = Math.max(1, safeNumber(options?.defaultIntervalDays, 7))
  const includeClosed = options?.includeClosed === true
  const includeHealthy = options?.includeHealthy !== false

  const safeClients = Array.isArray(clients) ? clients.filter(Boolean) : []
  if (safeClients.length === 0) {
    return {
      referenceDateISO,
      items: [],
      criticalChurn: [],
      atRisk: [],
      healthyCount: 0,
      totalRevenueAtRiskDh: 0,
      totalMonthlyRevenueAtRiskDh: 0,
    }
  }

  const windowStartMs = refDayMs - historyWindowDays * MS_PER_DAY
  const normalizedSales = normalizeSales(salesHistory)

  // Index sales by clientCode, clientId, and clientName for O(1) lookup
  const salesByCode = new Map<string, NormalizedSale[]>()
  const salesById = new Map<string, NormalizedSale[]>()
  const salesByName = new Map<string, NormalizedSale[]>()

  for (const s of normalizedSales) {
    if (s.clientCodeKey) {
      const arr = salesByCode.get(s.clientCodeKey) || []
      arr.push(s)
      salesByCode.set(s.clientCodeKey, arr)
    }
    if (s.clientIdKey) {
      const arr = salesById.get(s.clientIdKey) || []
      arr.push(s)
      salesById.set(s.clientIdKey, arr)
    }
    if (s.clientNameKey) {
      const arr = salesByName.get(s.clientNameKey) || []
      arr.push(s)
      salesByName.set(s.clientNameKey, arr)
    }
  }

  const allEvaluated: ClientChurnItem[] = []
  const seenKeys = new Set<string>()

  for (const client of safeClients) {
    if (!includeClosed && isClosedClient(client)) continue

    const code = String(client.code || client.id || '').trim()
    if (!code) continue
    const dedupKey = normalizeKey(code)
    if (seenKeys.has(dedupKey)) continue
    seenKeys.add(dedupKey)

    const id = String(client.id || code).trim()
    const name = String(client.nom ?? client.name ?? code).trim() || code
    const phone = String(client.tel ?? client.phone ?? '').trim()
    const sector = String(client.secteur ?? '').trim()
    const codeKey = normalizeKey(code)
    const idKey = normalizeKey(id)
    const nameKey = normalizeKey(name)

    // Gather matched sales without duplicates
    const matchedSet = new Set<NormalizedSale>()
    for (const s of salesByCode.get(codeKey) || []) matchedSet.add(s)
    for (const s of salesById.get(idKey) || []) matchedSet.add(s)
    if (matchedSet.size === 0 && nameKey) {
      for (const s of salesByName.get(nameKey) || []) matchedSet.add(s)
    }

    const matchedSales = Array.from(matchedSet).sort((a, b) => a.dayMs - b.dayMs)
    const salesIn60d = matchedSales.filter((s) => s.dayMs >= windowStartMs && s.dayMs <= refDayMs)

    // Compute observed mean interval from distinct purchase days in last 60 days
    const uniqueDays60d = Array.from(new Set(salesIn60d.map((s) => s.dayMs))).sort((a, b) => a - b)
    let observedIntervalDays: number | null = null
    if (uniqueDays60d.length >= 2) {
      let gapSum = 0
      for (let i = 1; i < uniqueDays60d.length; i++) {
        gapSum += (uniqueDays60d[i] - uniqueDays60d[i - 1]) / MS_PER_DAY
      }
      const meanGap = gapSum / (uniqueDays60d.length - 1)
      if (meanGap > 0) {
        observedIntervalDays = roundMoney(Math.max(1, meanGap))
      }
    }

    const weeklyFreq = resolveClientWeeklyFrequency(client)
    const explicitInterval = safeNumber(client.expectedIntervalDays, 0)

    let expectedIntervalDays = defaultIntervalDays
    let intervalSource: ClientChurnItem['intervalSource'] = 'DEFAULT'

    if (explicitInterval > 0) {
      expectedIntervalDays = roundMoney(Math.max(1, explicitInterval))
      intervalSource = 'FREQUANCE'
    } else if (observedIntervalDays !== null) {
      // Actual purchase habit in last 60 days reflects real-world frequency
      expectedIntervalDays = observedIntervalDays
      intervalSource = 'SALES_HABIT_60D'
    } else if (weeklyFreq > 0) {
      expectedIntervalDays = roundMoney(Math.max(1, 7 / weeklyFreq))
      intervalSource = 'FREQUANCE'
    }

    const lastSale = matchedSales.length > 0 ? matchedSales[matchedSales.length - 1] : null
    const visitDayMs = parseUtcDayMs(client.dernierVisite ?? client.lastPurchaseDate)
    const latestActivityMs =
      lastSale && visitDayMs !== null
        ? Math.max(lastSale.dayMs, visitDayMs)
        : lastSale
          ? lastSale.dayMs
          : visitDayMs

    let daysSinceLastPurchase: number | null = null
    if (latestActivityMs !== null) {
      daysSinceLastPurchase = Math.max(0, Math.floor((refDayMs - latestActivityMs) / MS_PER_DAY))
    } else if (client.periode !== undefined && client.periode !== null) {
      daysSinceLastPurchase = Math.max(0, Math.floor(safeNumber(client.periode, 0)))
    } else if (client.daysSinceLastVisit !== undefined && client.daysSinceLastVisit !== null) {
      daysSinceLastPurchase = Math.max(0, Math.floor(safeNumber(client.daysSinceLastVisit, 0)))
    }

    const effectiveDays = daysSinceLastPurchase ?? 0
    const delayRatio =
      daysSinceLastPurchase !== null && expectedIntervalDays > 0
        ? roundMoney(effectiveDays / expectedIntervalDays)
        : 0

    const isKnownActiveClient =
      matchedSales.length > 0 || weeklyFreq > 0 || explicitInterval > 0 || latestActivityMs !== null

    let status: ClientChurnStatus = 'HEALTHY'
    if (daysSinceLastPurchase !== null && isKnownActiveClient) {
      if (delayRatio >= criticalRatio || effectiveDays >= criticalMinDays) {
        status = 'CRITICAL_CHURN'
      } else if (delayRatio >= atRiskRatio) {
        status = 'AT_RISK'
      }
    }

    const avgTicketFromSales =
      matchedSales.length > 0
        ? roundMoney(matchedSales.reduce((sum, s) => sum + s.amountDh, 0) / matchedSales.length)
        : 0
    const avgTicketDh = roundMoney(
      avgTicketFromSales > 0 ? avgTicketFromSales : Math.max(0, safeNumber(client.avgTicketDh, 0))
    )
    const soldeActuelDh = roundMoney(Math.max(0, safeNumber(client.soldeActuel, 0)))

    const missedCycles =
      status === 'HEALTHY' ? 0 : Math.max(1, Math.floor(effectiveDays / Math.max(1, expectedIntervalDays)))
    const baseTicketForRisk = avgTicketDh > 0 ? avgTicketDh : soldeActuelDh > 0 ? soldeActuelDh : 0
    const revenueAtRiskDh =
      status === 'HEALTHY' ? 0 : roundMoney(baseTicketForRisk * missedCycles)
    const monthlyRevenueAtRiskDh =
      status === 'HEALTHY'
        ? 0
        : roundMoney(baseTicketForRisk * (30 / Math.max(1, expectedIntervalDays)))

    const seller =
      String(client.vendeur ?? client.commerciale ?? client.agence ?? lastSale?.seller ?? '').trim() ||
      'Non assigné'

    allEvaluated.push({
      id,
      code,
      name,
      phone,
      seller,
      sector,
      status,
      expectedIntervalDays,
      intervalSource,
      daysSinceLastPurchase: effectiveDays,
      delayRatio,
      lastPurchaseDateISO: latestActivityMs !== null ? toIsoDate(latestActivityMs) : null,
      lastInvoiceRef: lastSale?.invoiceRef ?? null,
      lastInvoiceAmountDh: lastSale?.amountDh ?? 0,
      avgTicketDh,
      invoicesCount60d: salesIn60d.length,
      revenueAtRiskDh,
      monthlyRevenueAtRiskDh,
      soldeActuelDh,
      netProfitDh:
        client.netProfitDh !== undefined && client.netProfitDh !== null
          ? roundMoney(client.netProfitDh)
          : undefined,
    })
  }

  const statusRank: Record<ClientChurnStatus, number> = {
    CRITICAL_CHURN: 0,
    AT_RISK: 1,
    HEALTHY: 2,
  }

  allEvaluated.sort((a, b) => {
    const sDiff = statusRank[a.status] - statusRank[b.status]
    if (sDiff !== 0) return sDiff
    if (b.revenueAtRiskDh !== a.revenueAtRiskDh) return b.revenueAtRiskDh - a.revenueAtRiskDh
    if (b.delayRatio !== a.delayRatio) return b.delayRatio - a.delayRatio
    return a.code.localeCompare(b.code)
  })

  const criticalChurn = allEvaluated.filter((i) => i.status === 'CRITICAL_CHURN')
  const atRisk = allEvaluated.filter((i) => i.status === 'AT_RISK')
  const healthyCount = allEvaluated.filter((i) => i.status === 'HEALTHY').length
  const items = includeHealthy ? allEvaluated : [...criticalChurn, ...atRisk]

  const totalRevenueAtRiskDh = roundMoney(
    [...criticalChurn, ...atRisk].reduce((sum, i) => sum + i.revenueAtRiskDh, 0)
  )
  const totalMonthlyRevenueAtRiskDh = roundMoney(
    [...criticalChurn, ...atRisk].reduce((sum, i) => sum + i.monthlyRevenueAtRiskDh, 0)
  )

  return {
    referenceDateISO,
    items,
    criticalChurn,
    atRisk,
    healthyCount,
    totalRevenueAtRiskDh,
    totalMonthlyRevenueAtRiskDh,
  }
}

/**
 * 2) Computes client payment settlement with optional rounding write-off (Écart de Règlement).
 *
 * - Default threshold: `maxRoundingDh = 1.00` DH.
 * - When `|balanceDue - amountPaid| <= maxRoundingDh` and `applyRounding === true`:
 *   - Sets `newBalance = 0`
 *   - Computes signed `roundingDiffDh = roundMoney(balanceDue - amountPaid)`
 *   - Classifies as `ECART_PERTES` (> 0, client paid slightly less) or `ECART_GAINS` (< 0, client paid slightly more)
 * - When `|balanceDue - amountPaid| > maxRoundingDh`:
 *   - Refuses automatic zeroing (`applied = false`) and preserves actual remaining balance.
 */
export function computeSettlementWithRounding(
  balanceDue: number,
  amountPaid: number,
  options?: SettlementRoundingOptions
): SettlementRoundingResult {
  const safeBalance = roundMoney(Math.max(0, safeNumber(balanceDue, 0)))
  const safePaid = roundMoney(Math.max(0, safeNumber(amountPaid, 0)))
  const maxRoundingDh = roundMoney(Math.max(0, safeNumber(options?.maxRoundingDh, 1.0)))
  const applyRounding = options?.applyRounding !== false

  const rawDiffDh = roundMoney(safeBalance - safePaid)
  const absDiffDh = roundMoney(Math.abs(rawDiffDh))
  const isEligible = safeBalance > 0 && safePaid > 0 && absDiffDh > 0 && absDiffDh <= maxRoundingDh

  if (isEligible && applyRounding) {
    const accountingCategory: RoundingAccountingCategory =
      rawDiffDh > 0 ? 'ECART_PERTES' : 'ECART_GAINS'
    const signedStr = `${rawDiffDh > 0 ? '+' : ''}${rawDiffDh.toFixed(2)}`
    return {
      balanceDue: safeBalance,
      amountPaid: safePaid,
      rawDiffDh,
      absDiffDh,
      maxRoundingDh,
      isEligible: true,
      applied: true,
      newBalance: 0,
      roundingDiffDh: rawDiffDh,
      accountingCategory,
      noteTag: `[Écart règlement: ${signedStr} DH]`,
    }
  }

  return {
    balanceDue: safeBalance,
    amountPaid: safePaid,
    rawDiffDh,
    absDiffDh,
    maxRoundingDh,
    isEligible,
    applied: false,
    newBalance: roundMoney(Math.max(0, safeBalance - safePaid)),
    roundingDiffDh: 0,
    accountingCategory: 'NONE',
    noteTag: '',
  }
}
