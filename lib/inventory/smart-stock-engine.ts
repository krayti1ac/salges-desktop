/**
 * Pure Smart Stock Engine:
 * 1. Available stock with pending Préventes reservations (shortage detection)
 * 2. Smart factory reorder suggestions by product family velocity (LP/PLF vs UHT)
 * 3. Dead stock valuation & net margin erosion radar (safely ignoring missing purchase cost)
 *
 * Zero React/DOM/Node-fs dependencies — directly testable with `node --test`.
 */

export type StockAvailabilityStatus = 'SHORTAGE' | 'LOW' | 'OK'
export type StockFamilyCategory = 'LP_PLF' | 'UHT'

export interface SmartStockItemInput {
  id?: string | null
  code?: string | null
  reference?: string | null
  designation?: string | null
  nom?: string | null
  famille?: string | null
  category?: string | null
  emballage?: string | null
  /** Units per case/pack (colisage) */
  uniteEmb?: number | null
  colisage?: number | null
  /** Current physical stock in units */
  stockPhysique?: number | null
  stock?: number | null
  /** Optional pre-computed reserved stock in units */
  stockReserve?: number | null
  /** Optional pre-computed available stock in units */
  stockDisponible?: number | null
  /** Purchase cost (unit) — preferred over pmp when explicitly set */
  pa?: number | null
  /** Purchase cost PMP (unit) */
  prixAchatPMP?: number | null
  pmp?: number | null
  /** Optional explicit last purchase price from recent supplier invoice */
  lastPurchasePrice?: number | null
  /** Selling price (unit) */
  prixVente?: number | null
  /** Optional discount percentage (0-100) applied on selling price */
  remiseVentePct?: number | null
  /** Optional unit discount amount in DH */
  remiseVenteDH?: number | null
  /** Optional fallback daily sales signal if no salesHistory lines exist */
  qteSortiesVentes?: number | null
}

export interface PendingPreventeLineInput {
  code?: string | null
  ref?: string | null
  reference?: string | null
  codeArticle?: string | null
  productCode?: string | null
  quantity?: number | null
  qty?: number | null
  qteTotal?: number | null
  qteUnits?: number | null
  qteEmb?: number | null
  qteColis?: number | null
  qteCommande?: number | null
  uniteEmb?: number | null
  colisage?: number | null
  status?: string | null
  valider?: boolean | null
  shipped?: boolean | null
}

export interface PendingPreventeOrderInput {
  id?: string | null
  status?: string | null
  valider?: boolean | null
  shipped?: boolean | null
  items?: PendingPreventeLineInput[] | null
  lignes?: PendingPreventeLineInput[] | null
}

export type PendingPreventeInput = PendingPreventeLineInput | PendingPreventeOrderInput

export interface AvailableStockRow {
  code: string
  designation: string
  famille: string
  emballage: string
  uniteEmb: number
  stockPhysique: number
  stockReserve: number
  stockDisponible: number
  shortageUnits: number
  status: StockAvailabilityStatus
  pendingOrdersCount: number
}

export interface StockSaleLineInput {
  code?: string | null
  ref?: string | null
  reference?: string | null
  codeArticle?: string | null
  productCode?: string | null
  quantity?: number | null
  qty?: number | null
  qteTotal?: number | null
  date?: string | Date | null
  createdAt?: string | Date | null
}

export interface StockSaleTicketInput {
  date?: string | Date | null
  createdAt?: string | Date | null
  status?: string | null
  items?: StockSaleLineInput[] | null
  lines?: StockSaleLineInput[] | null
}

export type StockSaleMovementInput = StockSaleLineInput | StockSaleTicketInput

export interface ReorderSuggestionOptions {
  /** Number of trailing days used to compute average daily consumption (default: 7) */
  lookbackDays?: number
  /** Target coverage days for fresh milk / chilled dairy LP/PLF (default: 3) */
  freshTargetDays?: number
  /** Target coverage days for long-life UHT / butter / dry (default: 7) */
  uhtTargetDays?: number
  /** Reference date for window calculation (defaults to today) */
  referenceDate?: string | Date | null
  /** Optional lookup of latest supplier purchase prices by code/ref */
  lastPurchasePrices?: Record<string, number> | null
  /** Include items with 0 sales velocity in output (default: false) */
  includeZeroDemand?: boolean
}

export interface ReorderSuggestionItem {
  code: string
  designation: string
  famille: string
  familyCategory: StockFamilyCategory
  uniteEmb: number
  stockPhysique: number
  stockReserve: number
  stockDisponible: number
  totalSoldInWindow: number
  avgDailySales: number
  daysOfCover: number | null
  targetCoverageDays: number
  suggestedColis: number
  suggestedUnits: number
  lastPurchasePrice: number
  estimatedCostDh: number
  needsReorder: boolean
}

export interface DeadStockAndMarginOptions {
  /** Minimum days with zero sales to flag as dead stock (default: 12, typical 10-15) */
  deadStockDays?: number
  /** Minimum safe net margin percentage threshold (default: 5) */
  minSafeMarginPct?: number
  /** Reference date for window calculation (defaults to today) */
  referenceDate?: string | Date | null
}

export interface DeadStockItem {
  code: string
  designation: string
  famille: string
  uniteEmb: number
  stockPhysique: number
  unitCostDh: number
  frozenValueDh: number
  lastSaleDateISO: string | null
  daysSinceLastSale: number | null
  thresholdDays: number
}

export interface ProductMarginEvaluation {
  hasValidCost: boolean
  purchasePrice: number
  sellingPrice: number
  netSellingPrice: number
  marginDh: number
  marginPct: number
  isEroded: boolean
  severity: 'NEGATIVE' | 'CRITICAL' | 'OK' | 'UNKNOWN'
}

export interface MarginErosionItem extends ProductMarginEvaluation {
  code: string
  designation: string
  famille: string
  stockPhysique: number
}

export interface DeadStockAndMarginReport {
  deadStock: DeadStockItem[]
  totalFrozenValueDh: number
  marginErosion: MarginErosionItem[]
  ignoredMissingCostCount: number
  deadStockDays: number
  minSafeMarginPct: number
}

const MS_PER_DAY = 86_400_000

const UHT_LONG_LIFE_CODES = new Set([
  '1030',
  '1040',
  '1041',
  '1050',
  'C1005',
  'C1187',
  'C1189',
  'C1190',
  'C1192',
  'C5000',
  'C5003',
  'F9013',
  'F9039',
  'F9058',
])

const SHIPPED_OR_CLOSED_STATUSES = new Set([
  'VALIDE',
  'VALIDEE',
  'VALIDÉ',
  'VALIDÉE',
  'APPROVED',
  'LIVRE',
  'LIVREE',
  'LIVRÉ',
  'LIVRÉE',
  'EXPEDIE',
  'EXPEDIEE',
  'EXPÉDIÉ',
  'EXPÉDIÉE',
  'CHARGE',
  'CHARGEE',
  'CHARGÉ',
  'CHARGÉE',
  'COMPLETED',
  'ANNULE',
  'ANNULEE',
  'ANNULÉ',
  'ANNULÉE',
  'CANCELLED',
  'CANCELED',
  'REJECTED',
  'REFUSE',
  'REFUSEE',
])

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

function round2(value: unknown): number {
  const n = safeNumber(value, 0)
  return Math.round((n + Number.EPSILON) * 100) / 100
}

export function normalizeStockCode(code?: string | null): string {
  return String(code ?? '').trim().toUpperCase()
}

export function expandStockCodeAliases(code?: string | null): string[] {
  const norm = normalizeStockCode(code)
  if (!norm) return []
  const aliases = new Set<string>([norm])
  if (/^[CF]\d+$/.test(norm)) {
    aliases.add(norm.slice(1))
  } else if (/^\d+$/.test(norm)) {
    aliases.add(`C${norm}`)
    aliases.add(`F${norm}`)
  }
  return Array.from(aliases)
}

function parseUtcDayMs(input?: string | Date | null): number | null {
  if (!input) return null
  if (input instanceof Date) {
    if (!Number.isFinite(input.getTime())) return null
    return Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate())
  }
  const raw = String(input).trim()
  if (!raw) return null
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
  const frMatch = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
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

export function resolveStockFamilyCategory(
  code?: string | null,
  famille?: string | null,
  designation?: string | null
): StockFamilyCategory {
  const normCode = normalizeStockCode(code)
  const text = `${String(famille ?? '')} ${String(designation ?? '')}`.trim()

  if (
    /\buht\b|beurre|croissance|st[ée]rilis|cremio|\bcdl\b|fromage\s+fondu|longue\s+conservation|زبدة|معقم/i.test(
      text
    )
  ) {
    return 'UHT'
  }
  if (UHT_LONG_LIFE_CODES.has(normCode)) {
    return 'UHT'
  }
  return 'LP_PLF'
}

function isOrderPending(entry: { status?: string | null; valider?: boolean | null; shipped?: boolean | null }): boolean {
  if (entry.valider === true || entry.shipped === true) return false
  const status = normalizeStockCode(entry.status)
  if (status && SHIPPED_OR_CLOSED_STATUSES.has(status)) return false
  return true
}

function resolveLineQtyUnits(line: PendingPreventeLineInput, fallbackUniteEmb = 1): number {
  const directUnits = safeNumber(line.qteTotal ?? line.qteUnits ?? line.quantity ?? line.qty, Number.NaN)
  if (Number.isFinite(directUnits) && directUnits > 0) {
    return Math.floor(directUnits)
  }
  const colis = safeNumber(line.qteColis ?? line.qteEmb ?? line.qteCommande, 0)
  const pack = Math.max(1, Math.floor(safeNumber(line.uniteEmb ?? line.colisage, fallbackUniteEmb)))
  return colis > 0 ? Math.floor(colis * pack) : 0
}

function resolveItemPrimaryCode(item: SmartStockItemInput): string {
  return normalizeStockCode(item.reference ?? item.code ?? item.id)
}

function resolveItemDesignation(item: SmartStockItemInput, fallbackCode: string): string {
  return String(item.designation ?? item.nom ?? fallbackCode).trim() || fallbackCode
}

function resolveItemFamille(item: SmartStockItemInput): string {
  return String(item.famille ?? item.category ?? 'GÉNÉRAL').trim() || 'GÉNÉRAL'
}

function resolveItemUniteEmb(item: SmartStockItemInput): number {
  return Math.max(1, Math.floor(safeNumber(item.uniteEmb ?? item.colisage, 1)))
}

function resolveItemPhysicalStock(item: SmartStockItemInput): number {
  return Math.max(0, Math.floor(safeNumber(item.stockPhysique ?? item.stock, 0)))
}

function lookupPriceByCode(
  map: Record<string, number> | null | undefined,
  code: string
): number | null {
  if (!map || typeof map !== 'object') return null
  for (const alias of expandStockCodeAliases(code)) {
    const val = safeNumber(map[alias], 0)
    if (val > 0) return round2(val)
  }
  return null
}

function flattenSalesMovements(
  salesHistory: StockSaleMovementInput[] | null | undefined
): Array<{ code: string; quantity: number; dayMs: number | null }> {
  if (!Array.isArray(salesHistory) || salesHistory.length === 0) return []
  const movements: Array<{ code: string; quantity: number; dayMs: number | null }> = []

  for (const entry of salesHistory) {
    if (!entry || typeof entry !== 'object') continue
    const ticket = entry as StockSaleTicketInput
    const status = normalizeStockCode(ticket.status)
    if (status === 'CANCELLED' || status === 'CANCELED' || status === 'ANNULEE') continue

    const nested = Array.isArray(ticket.items)
      ? ticket.items
      : Array.isArray(ticket.lines)
        ? ticket.lines
        : null

    if (nested) {
      const parentDayMs = parseUtcDayMs(ticket.date ?? ticket.createdAt)
      for (const line of nested) {
        if (!line || typeof line !== 'object') continue
        const code = normalizeStockCode(line.code ?? line.ref ?? line.reference ?? line.codeArticle ?? line.productCode)
        const qty = Math.max(0, safeNumber(line.qteTotal ?? line.quantity ?? line.qty, 0))
        if (!code || qty <= 0) continue
        const lineDayMs = parseUtcDayMs(line.date ?? line.createdAt) ?? parentDayMs
        movements.push({ code, quantity: qty, dayMs: lineDayMs })
      }
      continue
    }

    const flat = entry as StockSaleLineInput
    const code = normalizeStockCode(flat.code ?? flat.ref ?? flat.reference ?? flat.codeArticle ?? flat.productCode)
    const qty = Math.max(0, safeNumber(flat.qteTotal ?? flat.quantity ?? flat.qty, 0))
    if (!code || qty <= 0) continue
    movements.push({
      code,
      quantity: qty,
      dayMs: parseUtcDayMs(flat.date ?? flat.createdAt),
    })
  }

  return movements
}

/**
 * 1) Computes stockPhysique, stockReserve (from pending unshipped Préventes),
 * and stockDisponible = Math.max(0, stockPhysique - stockReserve),
 * flagging SHORTAGE whenever reserved units exceed physical stock.
 */
export function computeAvailableStockWithReservations(
  stockItems: SmartStockItemInput[] | null | undefined,
  pendingPreventes: PendingPreventeInput[] | null | undefined
): AvailableStockRow[] {
  const safeItems = Array.isArray(stockItems) ? stockItems.filter(Boolean) : []
  if (safeItems.length === 0) return []

  // Build alias lookup -> primary item index
  const aliasToItemCode = new Map<string, string>()
  const packByCode = new Map<string, number>()

  for (const item of safeItems) {
    const code = resolveItemPrimaryCode(item)
    if (!code) continue
    const uniteEmb = resolveItemUniteEmb(item)
    packByCode.set(code, uniteEmb)
    for (const alias of expandStockCodeAliases(code)) {
      if (!aliasToItemCode.has(alias)) {
        aliasToItemCode.set(alias, code)
      }
    }
    if (item.code) {
      for (const alias of expandStockCodeAliases(item.code)) {
        if (!aliasToItemCode.has(alias)) {
          aliasToItemCode.set(alias, code)
        }
      }
    }
  }

  const reservedByCode = new Map<string, number>()
  const orderCountByCode = new Map<string, number>()

  const addReservation = (rawCode: string | null | undefined, qtyUnits: number) => {
    if (!rawCode || qtyUnits <= 0) return
    let matchedCode: string | undefined
    for (const alias of expandStockCodeAliases(rawCode)) {
      matchedCode = aliasToItemCode.get(alias)
      if (matchedCode) break
    }
    if (!matchedCode) return
    reservedByCode.set(matchedCode, (reservedByCode.get(matchedCode) || 0) + qtyUnits)
    orderCountByCode.set(matchedCode, (orderCountByCode.get(matchedCode) || 0) + 1)
  }

  for (const entry of Array.isArray(pendingPreventes) ? pendingPreventes : []) {
    if (!entry || typeof entry !== 'object') continue
    if (!isOrderPending(entry)) continue

    const orderObj = entry as PendingPreventeOrderInput
    const nestedLines = Array.isArray(orderObj.items)
      ? orderObj.items
      : Array.isArray(orderObj.lignes)
        ? orderObj.lignes
        : null

    if (nestedLines) {
      for (const line of nestedLines) {
        if (!line || typeof line !== 'object') continue
        if (!isOrderPending(line)) continue
        const rawCode = line.code ?? line.ref ?? line.reference ?? line.codeArticle ?? line.productCode
        const matched = rawCode ? expandStockCodeAliases(rawCode).map((a) => aliasToItemCode.get(a)).find(Boolean) : undefined
        const fallbackPack = matched ? packByCode.get(matched) || 1 : 1
        const qty = resolveLineQtyUnits(line, fallbackPack)
        addReservation(rawCode, qty)
      }
    } else {
      const flat = entry as PendingPreventeLineInput
      const rawCode = flat.code ?? flat.ref ?? flat.reference ?? flat.codeArticle ?? flat.productCode
      const matched = rawCode ? expandStockCodeAliases(rawCode).map((a) => aliasToItemCode.get(a)).find(Boolean) : undefined
      const fallbackPack = matched ? packByCode.get(matched) || 1 : 1
      const qty = resolveLineQtyUnits(flat, fallbackPack)
      addReservation(rawCode, qty)
    }
  }

  const rows: AvailableStockRow[] = []
  const seen = new Set<string>()

  for (const item of safeItems) {
    const code = resolveItemPrimaryCode(item)
    if (!code || seen.has(code)) continue
    seen.add(code)

    const uniteEmb = resolveItemUniteEmb(item)
    const stockPhysique = resolveItemPhysicalStock(item)
    const computedReserve = reservedByCode.get(code) || 0
    const stockReserve = Math.max(0, Math.floor(computedReserve + safeNumber(item.stockReserve, 0)))
    const stockDisponible = Math.max(0, stockPhysique - stockReserve)
    const shortageUnits = Math.max(0, stockReserve - stockPhysique)

    const status: StockAvailabilityStatus =
      stockReserve > stockPhysique
        ? 'SHORTAGE'
        : stockDisponible === 0 || (stockReserve > 0 && stockDisponible < uniteEmb)
          ? 'LOW'
          : 'OK'

    rows.push({
      code,
      designation: resolveItemDesignation(item, code),
      famille: resolveItemFamille(item),
      emballage: String(item.emballage ?? 'Colis').trim() || 'Colis',
      uniteEmb,
      stockPhysique,
      stockReserve,
      stockDisponible,
      shortageUnits,
      status,
      pendingOrdersCount: orderCountByCode.get(code) || 0,
    })
  }

  const rank: Record<StockAvailabilityStatus, number> = { SHORTAGE: 0, LOW: 1, OK: 2 }
  return rows.sort((a, b) => {
    const rDiff = rank[a.status] - rank[b.status]
    if (rDiff !== 0) return rDiff
    if (b.shortageUnits !== a.shortageUnits) return b.shortageUnits - a.shortageUnits
    if (b.stockReserve !== a.stockReserve) return b.stockReserve - a.stockReserve
    return a.code.localeCompare(b.code)
  })
}

/**
 * 2) Computes average daily sales velocity over the last N days (default 7),
 * remaining days of cover, and suggested reorder colis/units using family-specific
 * target coverage (default 3d for LP/PLF fresh dairy, 7d for UHT/long-life).
 */
export function computeSmartReorderSuggestions(
  items: SmartStockItemInput[] | null | undefined,
  salesHistory: StockSaleMovementInput[] | null | undefined,
  options?: ReorderSuggestionOptions
): ReorderSuggestionItem[] {
  const safeItems = Array.isArray(items) ? items.filter(Boolean) : []
  if (safeItems.length === 0) return []

  const lookbackDays = Math.max(1, Math.floor(safeNumber(options?.lookbackDays, 7)))
  const freshTargetDays = Math.max(1, safeNumber(options?.freshTargetDays, 3))
  const uhtTargetDays = Math.max(1, safeNumber(options?.uhtTargetDays, 7))
  const includeZeroDemand = options?.includeZeroDemand === true
  const refDayMs = parseUtcDayMs(options?.referenceDate) ?? parseUtcDayMs(new Date())!
  const windowStartMs = refDayMs - (lookbackDays - 1) * MS_PER_DAY

  // Map aliases -> canonical item code
  const aliasToCode = new Map<string, string>()
  for (const item of safeItems) {
    const code = resolveItemPrimaryCode(item)
    if (!code) continue
    for (const alias of expandStockCodeAliases(code)) {
      if (!aliasToCode.has(alias)) aliasToCode.set(alias, code)
    }
    if (item.code) {
      for (const alias of expandStockCodeAliases(item.code)) {
        if (!aliasToCode.has(alias)) aliasToCode.set(alias, code)
      }
    }
  }

  const soldInWindowByCode = new Map<string, number>()
  const movements = flattenSalesMovements(salesHistory)

  for (const mv of movements) {
    if (mv.dayMs !== null && (mv.dayMs < windowStartMs || mv.dayMs > refDayMs)) {
      continue
    }
    const matched = expandStockCodeAliases(mv.code)
      .map((a) => aliasToCode.get(a))
      .find(Boolean)
    if (!matched) continue
    soldInWindowByCode.set(matched, (soldInWindowByCode.get(matched) || 0) + mv.quantity)
  }

  const suggestions: ReorderSuggestionItem[] = []
  const seen = new Set<string>()

  for (const item of safeItems) {
    const code = resolveItemPrimaryCode(item)
    if (!code || seen.has(code)) continue
    seen.add(code)

    const designation = resolveItemDesignation(item, code)
    const famille = resolveItemFamille(item)
    const uniteEmb = resolveItemUniteEmb(item)
    const familyCategory = resolveStockFamilyCategory(code, famille, designation)
    const targetCoverageDays = familyCategory === 'UHT' ? uhtTargetDays : freshTargetDays

    const stockPhysique = resolveItemPhysicalStock(item)
    const stockReserve = Math.max(0, Math.floor(safeNumber(item.stockReserve, 0)))
    const stockDisponible =
      item.stockDisponible !== undefined && item.stockDisponible !== null
        ? Math.max(0, Math.floor(safeNumber(item.stockDisponible, 0)))
        : Math.max(0, stockPhysique - stockReserve)

    const totalSoldInWindow = round2(soldInWindowByCode.get(code) || 0)
    const avgDailySales = round2(totalSoldInWindow / lookbackDays)

    if (avgDailySales <= 0 && !includeZeroDemand) {
      continue
    }

    let daysOfCover: number | null = null
    let suggestedColis = 0
    let suggestedUnits = 0

    if (avgDailySales > 0) {
      daysOfCover = round2(stockDisponible / avgDailySales)
      const targetUnits = Math.ceil(avgDailySales * targetCoverageDays)
      const deficitUnits = Math.max(0, targetUnits - stockDisponible)
      if (deficitUnits > 0) {
        suggestedColis = Math.ceil(deficitUnits / uniteEmb)
        suggestedUnits = suggestedColis * uniteEmb
      }
    }

    const explicitLastPrice = safeNumber(item.lastPurchasePrice, 0)
    const mappedLastPrice =
      lookupPriceByCode(options?.lastPurchasePrices, code) ??
      (item.code ? lookupPriceByCode(options?.lastPurchasePrices, item.code) : null)
    const paPrice = safeNumber(item.pa, 0)
    const pmpPrice = safeNumber(item.prixAchatPMP, 0)
    const lastPurchasePrice = round2(
      explicitLastPrice > 0
        ? explicitLastPrice
        : mappedLastPrice && mappedLastPrice > 0
          ? mappedLastPrice
          : paPrice > 0
            ? paPrice
            : pmpPrice > 0
              ? pmpPrice
              : 0
    )

    const estimatedCostDh = round2(suggestedUnits * lastPurchasePrice)

    suggestions.push({
      code,
      designation,
      famille,
      familyCategory,
      uniteEmb,
      stockPhysique,
      stockReserve,
      stockDisponible,
      totalSoldInWindow,
      avgDailySales,
      daysOfCover,
      targetCoverageDays,
      suggestedColis,
      suggestedUnits,
      lastPurchasePrice,
      estimatedCostDh,
      needsReorder: suggestedColis > 0,
    })
  }

  return suggestions.sort((a, b) => {
    if (a.needsReorder !== b.needsReorder) return a.needsReorder ? -1 : 1
    const aCover = a.daysOfCover ?? Number.POSITIVE_INFINITY
    const bCover = b.daysOfCover ?? Number.POSITIVE_INFINITY
    if (aCover !== bCover) return aCover - bCover
    if (b.suggestedColis !== a.suggestedColis) return b.suggestedColis - a.suggestedColis
    return a.code.localeCompare(b.code)
  })
}

/**
 * Evaluates net selling margin for a single product.
 * Safely ignores items with missing or zero purchase cost (`hasValidCost: false`, `isEroded: false`)
 * to prevent false-positive margin erosion alerts.
 */
export function evaluateProductMargin(
  item: Pick<
    SmartStockItemInput,
    'pa' | 'prixAchatPMP' | 'pmp' | 'lastPurchasePrice' | 'prixVente' | 'remiseVentePct' | 'remiseVenteDH'
  >,
  minSafeMarginPct = 5
): ProductMarginEvaluation {
  const safeThreshold = safeNumber(minSafeMarginPct, 5)
  const sellingPrice = round2(safeNumber(item.prixVente, 0))

  // Prefer explicit PA or lastPurchasePrice; use prixAchatPMP when PA is not provided.
  // Never invent a cost when purchase price is 0 or missing.
  const hasExplicitPaField = item.pa !== undefined && item.pa !== null
  const pa = safeNumber(item.pa, 0)
  const lastPrice = safeNumber(item.lastPurchasePrice, 0)
  const pmpPurchase = safeNumber(item.prixAchatPMP, 0)

  const purchasePrice = round2(
    pa > 0
      ? pa
      : lastPrice > 0
        ? lastPrice
        : !hasExplicitPaField && pmpPurchase > 0
          ? pmpPurchase
          : 0
  )

  if (purchasePrice <= 0 || sellingPrice <= 0) {
    return {
      hasValidCost: false,
      purchasePrice,
      sellingPrice,
      netSellingPrice: sellingPrice,
      marginDh: 0,
      marginPct: 0,
      isEroded: false,
      severity: 'UNKNOWN',
    }
  }

  const discountPct = Math.min(100, Math.max(0, safeNumber(item.remiseVentePct, 0)))
  const discountDh = Math.max(0, safeNumber(item.remiseVenteDH, 0))
  const netSellingPrice = round2(Math.max(0, sellingPrice * (1 - discountPct / 100) - discountDh))
  const marginDh = round2(netSellingPrice - purchasePrice)
  const marginPct = netSellingPrice > 0 ? round2((marginDh / netSellingPrice) * 100) : -100

  const isEroded = marginPct < safeThreshold
  const severity: ProductMarginEvaluation['severity'] =
    marginDh < 0 ? 'NEGATIVE' : isEroded ? 'CRITICAL' : 'OK'

  return {
    hasValidCost: true,
    purchasePrice,
    sellingPrice,
    netSellingPrice,
    marginDh,
    marginPct,
    isEroded,
    severity,
  }
}

/**
 * 3) Detects:
 * - Dead stock: items with stockPhysique > 0 and zero sales in the trailing `deadStockDays` window (default 12d),
 *   computing their frozen capital value in DH (`frozenValueDh`).
 * - Margin erosion: items whose net margin after discounts falls below `minSafeMarginPct` (default 5%),
 *   safely ignoring items without a valid purchase price.
 */
export function detectDeadStockAndMarginErosion(
  items: SmartStockItemInput[] | null | undefined,
  salesHistory: StockSaleMovementInput[] | null | undefined,
  options?: DeadStockAndMarginOptions
): DeadStockAndMarginReport {
  const deadStockDays = Math.max(1, Math.floor(safeNumber(options?.deadStockDays, 12)))
  const minSafeMarginPct = safeNumber(options?.minSafeMarginPct, 5)
  const safeItems = Array.isArray(items) ? items.filter(Boolean) : []

  if (safeItems.length === 0) {
    return {
      deadStock: [],
      totalFrozenValueDh: 0,
      marginErosion: [],
      ignoredMissingCostCount: 0,
      deadStockDays,
      minSafeMarginPct,
    }
  }

  const refDayMs = parseUtcDayMs(options?.referenceDate) ?? parseUtcDayMs(new Date())!
  const windowStartMs = refDayMs - (deadStockDays - 1) * MS_PER_DAY

  const aliasToCode = new Map<string, string>()
  for (const item of safeItems) {
    const code = resolveItemPrimaryCode(item)
    if (!code) continue
    for (const alias of expandStockCodeAliases(code)) {
      if (!aliasToCode.has(alias)) aliasToCode.set(alias, code)
    }
    if (item.code) {
      for (const alias of expandStockCodeAliases(item.code)) {
        if (!aliasToCode.has(alias)) aliasToCode.set(alias, code)
      }
    }
  }

  const recentSaleCodes = new Set<string>()
  const latestSaleDayByCode = new Map<string, number>()

  for (const mv of flattenSalesMovements(salesHistory)) {
    const matched = expandStockCodeAliases(mv.code)
      .map((a) => aliasToCode.get(a))
      .find(Boolean)
    if (!matched) continue

    if (mv.dayMs === null) {
      // Undated sale movement counts as active movement
      recentSaleCodes.add(matched)
      continue
    }

    const prevLatest = latestSaleDayByCode.get(matched)
    if (prevLatest === undefined || mv.dayMs > prevLatest) {
      latestSaleDayByCode.set(matched, mv.dayMs)
    }
    if (mv.dayMs >= windowStartMs && mv.dayMs <= refDayMs) {
      recentSaleCodes.add(matched)
    }
  }

  const deadStock: DeadStockItem[] = []
  const marginErosion: MarginErosionItem[] = []
  let ignoredMissingCostCount = 0
  const seen = new Set<string>()

  for (const item of safeItems) {
    const code = resolveItemPrimaryCode(item)
    if (!code || seen.has(code)) continue
    seen.add(code)

    const designation = resolveItemDesignation(item, code)
    const famille = resolveItemFamille(item)
    const uniteEmb = resolveItemUniteEmb(item)
    const stockPhysique = resolveItemPhysicalStock(item)

    // A) Dead Stock check
    if (stockPhysique > 0 && !recentSaleCodes.has(code)) {
      const latestMs = latestSaleDayByCode.get(code)
      const daysSinceLastSale =
        latestMs !== undefined ? Math.max(0, Math.floor((refDayMs - latestMs) / MS_PER_DAY)) : null

      const paVal = safeNumber(item.pa, 0)
      const pmpVal = safeNumber(item.prixAchatPMP, 0)
      const pvVal = safeNumber(item.prixVente, 0)
      const unitCostDh = round2(paVal > 0 ? paVal : pmpVal > 0 ? pmpVal : pvVal)
      const frozenValueDh = round2(stockPhysique * unitCostDh)

      deadStock.push({
        code,
        designation,
        famille,
        uniteEmb,
        stockPhysique,
        unitCostDh,
        frozenValueDh,
        lastSaleDateISO: latestMs !== undefined ? toIsoDate(latestMs) : null,
        daysSinceLastSale,
        thresholdDays: deadStockDays,
      })
    }

    // B) Margin Erosion check
    const marginEval = evaluateProductMargin(item, minSafeMarginPct)
    if (!marginEval.hasValidCost) {
      ignoredMissingCostCount++
    } else if (marginEval.isEroded) {
      marginErosion.push({
        code,
        designation,
        famille,
        stockPhysique,
        ...marginEval,
      })
    }
  }

  deadStock.sort((a, b) => {
    if (b.frozenValueDh !== a.frozenValueDh) return b.frozenValueDh - a.frozenValueDh
    return b.stockPhysique - a.stockPhysique
  })

  marginErosion.sort((a, b) => {
    if (a.marginPct !== b.marginPct) return a.marginPct - b.marginPct
    return a.code.localeCompare(b.code)
  })

  const totalFrozenValueDh = round2(deadStock.reduce((sum, item) => sum + item.frozenValueDh, 0))

  return {
    deadStock,
    totalFrozenValueDh,
    marginErosion,
    ignoredMissingCostCount,
    deadStockDays,
    minSafeMarginPct,
  }
}

/**
 * Generates a UTF-8 BOM CSV string for one-click copy/export of suggested factory purchase orders.
 */
export function formatReorderSuggestionsCsv(
  suggestions: ReorderSuggestionItem[] | null | undefined
): string {
  const rows = (Array.isArray(suggestions) ? suggestions : []).filter((s) => s && s.suggestedColis > 0)
  const escapeCell = (val: unknown) => {
    const s = String(val ?? '')
    if (/[",;\n\r]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`
    }
    return s
  }

  const header = [
    'Code',
    'Designation',
    'Famille',
    'Categorie',
    'Stock_Disponible',
    'Vente_Moy_Jour',
    'Jours_Couverture',
    'Cible_Jours',
    'Colisage',
    'Commande_Colis',
    'Commande_Unites',
    'Dernier_PA_DH',
    'Cout_Estime_DH',
  ].join(';')

  const lines = rows.map((r) =>
    [
      escapeCell(r.code),
      escapeCell(r.designation),
      escapeCell(r.famille),
      escapeCell(r.familyCategory),
      r.stockDisponible,
      r.avgDailySales.toFixed(2),
      r.daysOfCover === null ? 'N/A' : r.daysOfCover.toFixed(1),
      r.targetCoverageDays,
      r.uniteEmb,
      r.suggestedColis,
      r.suggestedUnits,
      r.lastPurchasePrice.toFixed(2),
      r.estimatedCostDh.toFixed(2),
    ].join(';')
  )

  return `\uFEFF${[header, ...lines].join('\r\n')}`
}
