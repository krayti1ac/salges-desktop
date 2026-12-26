/**
 * Pure Auto-Bonus (24+1 Auto-Gratuité) & Supplier Ristournes Tiers Engine.
 * Zero React/DOM/Node-fs dependencies — directly testable with `node --test`.
 */

export interface BonusCartLineInput {
  id?: string | null
  productCode: string
  productName?: string | null
  /** Paid units ordered/sold */
  quantity: number
  /** Unit selling price in DH */
  unitPrice: number
  /** Optional unit purchase cost in DH (for net margin after bonus calculation) */
  unitCost?: number | null
}

export interface AutoBonusRule {
  id: string
  label?: string | null
  /** Qualifying product code (supports C-prefix alias matching) */
  productCode: string
  /** Optional bonus product code (defaults to productCode) */
  bonusProductCode?: string | null
  bonusProductName?: string | null
  /** Qualifying paid quantity threshold (e.g. 24) */
  buyQty: number
  /** Free units granted per threshold (e.g. 1) */
  freeQty: number
  /** Whether multiples multiply the bonus (e.g. 48 => +2 when true, +1 when false). Default: true */
  stackable?: boolean
  /** Optional validity start date (YYYY-MM-DD or DD/MM/YYYY) */
  validFrom?: string | Date | null
  /** Optional validity end date (YYYY-MM-DD or DD/MM/YYYY) */
  validTo?: string | Date | null
  /** Whether rule is enabled. Default: true */
  active?: boolean
}

export interface ApplyAutoBonusOptions {
  referenceDate?: string | Date | null
}

export interface AppliedCartLine {
  id: string
  parentLineId?: string
  ruleId?: string
  productCode: string
  productName: string
  isBonusLine: boolean
  paidQty: number
  bonusQty: number
  totalOutQty: number
  unitPrice: number
  lineTotal: number
  effectiveUnitPrice: number
}

export interface BonusLineImpactSummary {
  lineId: string
  productCode: string
  productName: string
  paidQty: number
  bonusQty: number
  totalOutQty: number
  unitPrice: number
  lineTotal: number
  effectiveUnitPrice: number
  effectiveDiscountPct: number
  unitCost: number
  normalMarginPct: number | null
  netMarginAfterBonusDh: number | null
  netMarginAfterBonusPct: number | null
  appliedRuleIds: string[]
}

export interface AutoBonusResult {
  lines: AppliedCartLine[]
  bonusLines: AppliedCartLine[]
  lineImpacts: BonusLineImpactSummary[]
  totalPaidQty: number
  totalBonusQty: number
  totalStockOutQty: number
  totalInvoiceDh: number
  totalFreeGoodsValueDh: number
}

export interface SupplierRistourneTier {
  id: string
  label: string
  /** Minimum cumulative purchases in DH to unlock this tier */
  thresholdDh: number
  /** Rebate percentage (e.g. 1.0 for 1.0%, 1.5 for 1.5%, 2.0 for 2.0%) */
  ratePct: number
}

export interface SupplierRistourneTierStatus extends SupplierRistourneTier {
  achieved: boolean
  remainingDh: number
  projectedValueAtTierDh: number
}

export interface SupplierRistourneProgress {
  totalPurchasesDh: number
  currentTier: SupplierRistourneTier | null
  nextTier: SupplierRistourneTier | null
  currentRatePct: number
  earnedRistourneDh: number
  remainingToNextTierDh: number
  /** Progress percentage toward next tier (0..100); 100 when highest tier is reached */
  progressPct: number
  /** Progress percentage relative to the top tier threshold (0..100) */
  overallProgressPct: number
  /** Total ristourne at next tier threshold */
  projectedRistourneAtNextTierDh: number
  /** Additional ristourne gain unlocked upon reaching next tier */
  projectedBonusGainDh: number
  isTopTierReached: boolean
  tiersStatus: SupplierRistourneTierStatus[]
}

export const DEFAULT_DANONE_RISTOURNE_TIERS: SupplierRistourneTier[] = [
  { id: 'tier-1', label: 'Palier 1 (Bronze)', thresholdDh: 5_000_000, ratePct: 1.0 },
  { id: 'tier-2', label: 'Palier 2 (Argent)', thresholdDh: 10_000_000, ratePct: 1.5 },
  { id: 'tier-3', label: 'Palier 3 (Or)', thresholdDh: 15_000_000, ratePct: 2.0 },
]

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

function round4(value: unknown): number {
  const n = safeNumber(value, 0)
  return Math.round((n + Number.EPSILON) * 10000) / 10000
}

function normalizeCode(code?: string | null): string {
  return String(code ?? '').trim().toUpperCase()
}

function expandAliases(code?: string | null): string[] {
  const norm = normalizeCode(code)
  if (!norm) return []
  const set = new Set<string>([norm])
  if (/^[CF]\d+$/.test(norm)) {
    set.add(norm.slice(1))
  } else if (/^\d+$/.test(norm)) {
    set.add(`C${norm}`)
    set.add(`F${norm}`)
  }
  return Array.from(set)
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

function isRuleValidOnDate(rule: AutoBonusRule, refDayMs: number): boolean {
  if (rule.active === false) return false
  const buyQty = Math.floor(safeNumber(rule.buyQty, 0))
  const freeQty = Math.floor(safeNumber(rule.freeQty, 0))
  if (buyQty <= 0 || freeQty <= 0) return false

  const fromMs = parseUtcDayMs(rule.validFrom)
  if (fromMs !== null && refDayMs < fromMs) return false

  const toMs = parseUtcDayMs(rule.validTo)
  if (toMs !== null && refDayMs > toMs) return false

  return true
}

function ruleMatchesProduct(rule: AutoBonusRule, productCode: string): boolean {
  const ruleAliases = expandAliases(rule.productCode)
  const productAliases = new Set(expandAliases(productCode))
  return ruleAliases.some((a) => productAliases.has(a))
}

/**
 * 1) Applies Auto-Gratuité (`buyQty + freeQty`) rules to cart lines:
 * - Preserves original paid line price untouched.
 * - Generates companion free lines (`isBonusLine: true`, `unitPrice: 0`, `lineTotal: 0`, `bonusQty`).
 * - Supports stackable vs non-stackable rules and validity windows (`validFrom`..`validTo`).
 * - Computes total stock units leaving warehouse (`paidQty + bonusQty`) and `effectiveUnitPrice`.
 */
export function applyAutoBonusRules(
  cartLines: BonusCartLineInput[] | null | undefined,
  bonusRules: AutoBonusRule[] | null | undefined,
  options?: ApplyAutoBonusOptions
): AutoBonusResult {
  const safeLines = Array.isArray(cartLines) ? cartLines.filter(Boolean) : []
  const safeRules = Array.isArray(bonusRules) ? bonusRules.filter(Boolean) : []
  const refDayMs = parseUtcDayMs(options?.referenceDate) ?? parseUtcDayMs(new Date())!

  const activeRules = safeRules.filter((r) => isRuleValidOnDate(r, refDayMs))

  const lines: AppliedCartLine[] = []
  const bonusLines: AppliedCartLine[] = []
  const lineImpacts: BonusLineImpactSummary[] = []

  let totalPaidQty = 0
  let totalBonusQty = 0
  let totalInvoiceDh = 0
  let totalFreeGoodsValueDh = 0

  safeLines.forEach((rawLine, index) => {
    const productCode = normalizeCode(rawLine.productCode)
    if (!productCode) return
    const lineId = String(rawLine.id || `line-${index + 1}`)
    const productName = String(rawLine.productName || productCode).trim() || productCode
    const paidQty = Math.max(0, Math.floor(safeNumber(rawLine.quantity, 0)))
    const unitPrice = round4(Math.max(0, safeNumber(rawLine.unitPrice, 0)))
    const unitCost = round4(Math.max(0, safeNumber(rawLine.unitCost, 0)))
    const lineTotal = round2(paidQty * unitPrice)

    const generatedForLine: AppliedCartLine[] = []
    const appliedRuleIds: string[] = []
    let lineBonusQty = 0

    for (const rule of activeRules) {
      if (!ruleMatchesProduct(rule, productCode)) continue
      const buyQty = Math.floor(safeNumber(rule.buyQty, 0))
      const freeQty = Math.floor(safeNumber(rule.freeQty, 0))
      if (paidQty < buyQty) continue

      const stackable = rule.stackable !== false
      const grantedQty = stackable ? Math.floor(paidQty / buyQty) * freeQty : freeQty
      if (grantedQty <= 0) continue

      const bonusCode = normalizeCode(rule.bonusProductCode) || productCode
      const bonusName =
        String(rule.bonusProductName || '').trim() || `${productName} (Gratuité ${buyQty}+${freeQty})`

      const bonusLine: AppliedCartLine = {
        id: `${lineId}::bonus::${rule.id}`,
        parentLineId: lineId,
        ruleId: rule.id,
        productCode: bonusCode,
        productName: bonusName,
        isBonusLine: true,
        paidQty: 0,
        bonusQty: grantedQty,
        totalOutQty: grantedQty,
        unitPrice: 0,
        lineTotal: 0,
        effectiveUnitPrice: 0,
      }

      generatedForLine.push(bonusLine)
      bonusLines.push(bonusLine)
      appliedRuleIds.push(rule.id)
      lineBonusQty += grantedQty
    }

    const totalOutQty = paidQty + lineBonusQty
    const effectiveUnitPrice = totalOutQty > 0 ? round4(lineTotal / totalOutQty) : unitPrice
    const effectiveDiscountPct =
      unitPrice > 0 && lineBonusQty > 0
        ? round2(((unitPrice - effectiveUnitPrice) / unitPrice) * 100)
        : 0

    const paidLine: AppliedCartLine = {
      id: lineId,
      productCode,
      productName,
      isBonusLine: false,
      paidQty,
      bonusQty: 0,
      totalOutQty: paidQty,
      unitPrice,
      lineTotal,
      effectiveUnitPrice,
    }

    lines.push(paidLine, ...generatedForLine)

    let normalMarginPct: number | null = null
    let netMarginAfterBonusDh: number | null = null
    let netMarginAfterBonusPct: number | null = null

    if (unitCost > 0 && unitPrice > 0) {
      normalMarginPct = round2(((unitPrice - unitCost) / unitPrice) * 100)
      netMarginAfterBonusDh = round2(lineTotal - totalOutQty * unitCost)
      netMarginAfterBonusPct =
        lineTotal > 0 ? round2((netMarginAfterBonusDh / lineTotal) * 100) : 0
    }

    lineImpacts.push({
      lineId,
      productCode,
      productName,
      paidQty,
      bonusQty: lineBonusQty,
      totalOutQty,
      unitPrice,
      lineTotal,
      effectiveUnitPrice,
      effectiveDiscountPct,
      unitCost,
      normalMarginPct,
      netMarginAfterBonusDh,
      netMarginAfterBonusPct,
      appliedRuleIds,
    })

    totalPaidQty += paidQty
    totalBonusQty += lineBonusQty
    totalInvoiceDh = round2(totalInvoiceDh + lineTotal)
    totalFreeGoodsValueDh = round2(totalFreeGoodsValueDh + lineBonusQty * unitPrice)
  })

  return {
    lines,
    bonusLines,
    lineImpacts,
    totalPaidQty,
    totalBonusQty,
    totalStockOutQty: totalPaidQty + totalBonusQty,
    totalInvoiceDh,
    totalFreeGoodsValueDh,
  }
}

/**
 * 2) Computes supplier tiered rebate (Ristournes) progress against cumulative period purchases.
 */
export function computeSupplierRistourneProgress(
  totalPurchasesDh: number,
  tiers: SupplierRistourneTier[] | null | undefined = DEFAULT_DANONE_RISTOURNE_TIERS
): SupplierRistourneProgress {
  const safeTotal = round2(Math.max(0, safeNumber(totalPurchasesDh, 0)))

  const cleanTiers: SupplierRistourneTier[] = (Array.isArray(tiers) ? tiers : [])
    .filter((t) => t && safeNumber(t.thresholdDh, 0) > 0 && safeNumber(t.ratePct, -1) >= 0)
    .map((t, idx) => ({
      id: String(t.id || `tier-${idx + 1}`),
      label: String(t.label || `Palier ${idx + 1}`).trim(),
      thresholdDh: round2(safeNumber(t.thresholdDh, 0)),
      ratePct: round2(safeNumber(t.ratePct, 0)),
    }))
    .sort((a, b) => a.thresholdDh - b.thresholdDh)

  if (cleanTiers.length === 0) {
    return {
      totalPurchasesDh: safeTotal,
      currentTier: null,
      nextTier: null,
      currentRatePct: 0,
      earnedRistourneDh: 0,
      remainingToNextTierDh: 0,
      progressPct: 0,
      overallProgressPct: 0,
      projectedRistourneAtNextTierDh: 0,
      projectedBonusGainDh: 0,
      isTopTierReached: false,
      tiersStatus: [],
    }
  }

  let currentTier: SupplierRistourneTier | null = null
  let nextTier: SupplierRistourneTier | null = null

  for (const tier of cleanTiers) {
    if (safeTotal >= tier.thresholdDh) {
      currentTier = tier
    } else if (!nextTier) {
      nextTier = tier
    }
  }

  const currentRatePct = currentTier ? currentTier.ratePct : 0
  const earnedRistourneDh = round2(safeTotal * (currentRatePct / 100))
  const isTopTierReached = nextTier === null

  const remainingToNextTierDh = nextTier
    ? round2(Math.max(0, nextTier.thresholdDh - safeTotal))
    : 0

  const progressPct = isTopTierReached
    ? 100
    : round2(Math.min(100, Math.max(0, (safeTotal / (nextTier?.thresholdDh ?? 1)) * 100)))

  const maxTierThreshold = cleanTiers[cleanTiers.length - 1].thresholdDh
  const overallProgressPct = round2(
    Math.min(100, Math.max(0, (safeTotal / maxTierThreshold) * 100))
  )

  const projectedRistourneAtNextTierDh = nextTier
    ? round2(nextTier.thresholdDh * (nextTier.ratePct / 100))
    : earnedRistourneDh

  const projectedBonusGainDh = nextTier
    ? round2(Math.max(0, projectedRistourneAtNextTierDh - earnedRistourneDh))
    : 0

  const tiersStatus: SupplierRistourneTierStatus[] = cleanTiers.map((t) => ({
    ...t,
    achieved: safeTotal >= t.thresholdDh,
    remainingDh: round2(Math.max(0, t.thresholdDh - safeTotal)),
    projectedValueAtTierDh: round2(t.thresholdDh * (t.ratePct / 100)),
  }))

  return {
    totalPurchasesDh: safeTotal,
    currentTier,
    nextTier,
    currentRatePct,
    earnedRistourneDh,
    remainingToNextTierDh,
    progressPct,
    overallProgressPct,
    projectedRistourneAtNextTierDh,
    projectedBonusGainDh,
    isTopTierReached,
    tiersStatus,
  }
}
