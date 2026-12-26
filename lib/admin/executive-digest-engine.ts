/**
 * Pure Executive Digest & Priority Action Center Engine.
 * Zero React/DOM/Node-fs dependencies — directly testable with `node --test`.
 */

export type PrioritySeverity = 'CRITICAL' | 'WARNING' | 'INFO'

export type PriorityCategory =
  | 'FEFO_FRIGO'
  | 'CHEQUE_RISK'
  | 'DANONE_DISCREPANCY'
  | 'CLOTURE_DEFICIT'
  | 'INACTIVE_CLIENT'

export interface PriorityActionItem {
  id: string
  category: PriorityCategory
  severity: PrioritySeverity
  titleAr: string
  titleFr: string
  detailAr: string
  detailFr: string
  href: string
  count: number
  amountDH?: number
  badgeAr?: string
  badgeFr?: string
  /** Internal deterministic tie-break weight (higher appears earlier within same severity). */
  priorityScore: number
}

export interface FefoLotSignal {
  productCode?: string | null
  productName?: string | null
  status?: 'EXPIRED' | 'CRITICAL' | 'WARNING' | 'OK' | string | null
  daysRemaining?: number | null
  quantityUnits?: number | null
  criticalQuantityUnits?: number | null
  nearestLotQuantity?: number | null
  locationType?: 'FRIGO' | 'TRUCK' | string | null
  nearestDlcDate?: string | null
}

export interface FefoSummarySignal {
  expiredCount?: number | null
  criticalCount?: number | null
  warningCount?: number | null
  urgentItems?: FefoLotSignal[] | null
}

export interface ChequeSignal {
  id?: string | null
  numero?: string | null
  clientName?: string | null
  montant?: number | null
  hoursLeft?: number | null
  echeance?: string | null
  status?: 'impaye' | 'a_deposer_48h' | 'depose' | 'encaisse' | string | null
}

export interface DanoneDiscrepancySignal {
  id?: string | null
  invoiceRef?: string | null
  severity?: 'CRITICAL' | 'WARNING' | 'OK' | string | null
  impactDH?: number | null
  label?: string | null
  resolved?: boolean | null
}

export interface DanoneSummarySignal {
  criticalCount?: number | null
  warningCount?: number | null
  overchargedFactoryFavorDH?: number | null
  netImpactDH?: number | null
}

export interface ClotureDeficitSignal {
  sellerCode?: string | null
  sellerName?: string | null
  /** Negative = cash shortage (deficit), positive = surplus */
  ecartCaisseDH?: number | null
  /** Positive = missing units count, or signed units discrepancy */
  ecartStockUnits?: number | null
  /** Negative = stock deficit value in DH, positive = surplus */
  ecartStockValueDH?: number | null
  dateCloture?: string | null
}

export interface InactiveClientSignal {
  code?: string | null
  name?: string | null
  daysSinceLastVisit?: number | null
  overdueDays?: number | null
  seller?: string | null
  balanceDH?: number | null
}

export interface InactiveClientsSummarySignal {
  overdueCount?: number | null
  inactiveCount?: number | null
  emptySectorsCount?: number | null
  lateSectorsCount?: number | null
}

export interface PriorityActionsInput {
  fefoLots?: FefoLotSignal[] | null
  fefoSummary?: FefoSummarySignal | null
  cheques?: ChequeSignal[] | null
  danoneDiscrepancies?: DanoneDiscrepancySignal[] | null
  danoneSummary?: DanoneSummarySignal | null
  clotureDeficits?: ClotureDeficitSignal[] | null
  inactiveClients?: InactiveClientSignal[] | null
  inactiveClientsSummary?: InactiveClientsSummarySignal | null
  maxItems?: number
}

export interface PriorityActionsOptions {
  maxItems?: number
}

export interface DailyExecutiveDigestInput {
  date?: string | Date | null
  agency?: string | null
  totalSalesTTC?: number | null
  cashCollected?: number | null
  chequesTotal?: number | null
  newCreditsTotal?: number | null
  /** Signed truck stock variance in DH (negative = deficit, positive = surplus) */
  truckVarianceDH?: number | null
  /** Signed cash box variance in DH (negative = deficit, positive = surplus) */
  cashVarianceDH?: number | null
  /** Optional explicit combined variance override if truck/cash breakdown is not provided */
  totalVarianceDH?: number | null
  expensesTotal?: number | null
  ticketsCount?: number | null
  sellersClosedCount?: number | null
  remainingCriticalAlertsCount?: number | null
  remainingWarningAlertsCount?: number | null
  priorityActions?: PriorityActionItem[] | null
}

export type VarianceStatus = 'DEFICIT' | 'SURPLUS' | 'BALANCED'

export interface DailyExecutiveDigest {
  dateISO: string
  dateFormatted: string
  agency: string
  totalSalesTTC: number
  cashCollected: number
  chequesTotal: number
  newCreditsTotal: number
  expensesTotal: number
  truckVarianceDH: number
  cashVarianceDH: number
  totalVarianceDH: number
  varianceStatus: VarianceStatus
  collectionRatePct: number
  ticketsCount: number
  sellersClosedCount: number
  remainingCriticalAlertsCount: number
  remainingWarningAlertsCount: number
  topAlerts: Array<{
    severity: PrioritySeverity
    titleAr: string
    titleFr: string
  }>
}

export const DEFAULT_MAX_PRIORITY_ACTIONS = 6

const SEVERITY_RANK: Record<PrioritySeverity, number> = {
  CRITICAL: 0,
  WARNING: 1,
  INFO: 2,
}

export function safeNumber(value: unknown, fallback = 0): number {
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

export function round2(value: unknown): number {
  const n = safeNumber(value, 0)
  return Math.round((n + Number.EPSILON) * 100) / 100
}

export function safeCount(value: unknown): number {
  return Math.max(0, Math.floor(safeNumber(value, 0)))
}

function safeText(value: unknown, fallback = ''): string {
  if (value === null || value === undefined) return fallback
  const str = String(value).trim()
  if (!str || str === 'undefined' || str === 'null' || str === 'NaN') return fallback
  return str
}

export function formatAmountDH(value: unknown): string {
  const n = round2(value)
  const sign = n < 0 ? '-' : ''
  const abs = Math.abs(n)
  const [intPart, decPart] = abs.toFixed(2).split('.')
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `${sign}${grouped},${decPart} DH`
}

export function formatSignedAmountDH(value: unknown): string {
  const n = round2(value)
  if (n > 0) return `+${formatAmountDH(n)}`
  return formatAmountDH(n)
}

function normalizeDateParts(input?: string | Date | null): { iso: string; formatted: string } {
  const fallbackNow = new Date()
  let y = fallbackNow.getUTCFullYear()
  let m = fallbackNow.getUTCMonth() + 1
  let d = fallbackNow.getUTCDate()

  if (input instanceof Date && Number.isFinite(input.getTime())) {
    y = input.getFullYear()
    m = input.getMonth() + 1
    d = input.getDate()
  } else if (typeof input === 'string' && input.trim()) {
    const raw = input.trim()
    const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/)
    const frMatch = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
    if (isoMatch) {
      y = Number(isoMatch[1])
      m = Number(isoMatch[2])
      d = Number(isoMatch[3])
    } else if (frMatch) {
      d = Number(frMatch[1])
      m = Number(frMatch[2])
      y = Number(frMatch[3])
    } else {
      const parsed = new Date(raw)
      if (Number.isFinite(parsed.getTime())) {
        y = parsed.getFullYear()
        m = parsed.getMonth() + 1
        d = parsed.getDate()
      }
    }
  }

  const yyyy = String(y).padStart(4, '0')
  const mm = String(m).padStart(2, '0')
  const dd = String(d).padStart(2, '0')
  return {
    iso: `${yyyy}-${mm}-${dd}`,
    formatted: `${dd}/${mm}/${yyyy}`,
  }
}

/**
 * Collects, normalizes, and ranks the most urgent operational alerts across
 * H15 FRIGO FEFO, 48h/Impayé cheques, Centrale Danone discrepancies,
 * truck/cash daily closing deficits, and overdue/inactive clients.
 */
export function buildPriorityActions(
  input?: PriorityActionsInput | null,
  options?: PriorityActionsOptions
): PriorityActionItem[] {
  if (!input || typeof input !== 'object') return []

  const rawMax = options?.maxItems ?? input.maxItems ?? DEFAULT_MAX_PRIORITY_ACTIONS
  const maxItems = Math.max(0, Math.floor(safeNumber(rawMax, DEFAULT_MAX_PRIORITY_ACTIONS)))
  if (maxItems === 0) return []

  const actions: PriorityActionItem[] = []

  // ---------------------------------------------------------------------------
  // 1. FEFO Expired / Critical / Warning lots in H15 FRIGO
  // ---------------------------------------------------------------------------
  const rawLots = Array.isArray(input.fefoLots)
    ? input.fefoLots
    : Array.isArray(input.fefoSummary?.urgentItems)
      ? input.fefoSummary.urgentItems
      : []

  const frigoLots = rawLots.filter((lot) => {
    if (!lot) return false
    const loc = safeText(lot.locationType, 'FRIGO').toUpperCase()
    return loc !== 'TRUCK'
  })

  const expiredLots = frigoLots.filter((l) => safeText(l.status).toUpperCase() === 'EXPIRED')
  const criticalLots = frigoLots.filter((l) => safeText(l.status).toUpperCase() === 'CRITICAL')
  const warningLots = frigoLots.filter((l) => safeText(l.status).toUpperCase() === 'WARNING')

  const expiredCount =
    expiredLots.length > 0 ? expiredLots.length : safeCount(input.fefoSummary?.expiredCount)
  const criticalCount =
    criticalLots.length > 0 ? criticalLots.length : safeCount(input.fefoSummary?.criticalCount)
  const warningCount =
    warningLots.length > 0 ? warningLots.length : safeCount(input.fefoSummary?.warningCount)

  if (expiredCount > 0) {
    const expiredUnits = expiredLots.reduce(
      (sum, l) => sum + safeCount(l.criticalQuantityUnits ?? l.quantityUnits ?? l.nearestLotQuantity),
      0
    )
    const sampleName = safeText(expiredLots[0]?.productName || expiredLots[0]?.productCode)
    actions.push({
      id: 'fefo-frigo-expired',
      category: 'FEFO_FRIGO',
      severity: 'CRITICAL',
      titleAr: `دفعات منتهية الصلاحية في H15 FRIGO (${expiredCount})`,
      titleFr: `Lots expirés en H15 FRIGO (${expiredCount})`,
      detailAr:
        expiredUnits > 0
          ? `${expiredUnits} وحدة منتهية تستوجب العزل الفوري${sampleName ? ` (${sampleName})` : ''}.`
          : `منتجات تجاوزت تاريخ DLC في غرفة التبريد وتستوجب العزل الفوري.`,
      detailFr:
        expiredUnits > 0
          ? `${expiredUnits} u. expirées à isoler immédiatement${sampleName ? ` (${sampleName})` : ''}.`
          : `Lots dépassant la DLC en chambre froide à bloquer immédiatement.`,
      href: '/admin/inventory?mode=frigo',
      count: expiredCount,
      badgeAr: 'منتهي DLC',
      badgeFr: 'EXPIRÉ DLC',
      priorityScore: 950 + expiredCount * 10,
    })
  }

  if (criticalCount > 0) {
    const criticalUnits = criticalLots.reduce(
      (sum, l) => sum + safeCount(l.criticalQuantityUnits ?? l.quantityUnits ?? l.nearestLotQuantity),
      0
    )
    const minDays = criticalLots.reduce((min, l) => {
      const d = safeNumber(l.daysRemaining, Number.POSITIVE_INFINITY)
      return d < min ? d : min
    }, Number.POSITIVE_INFINITY)
    const daysHint = Number.isFinite(minDays) ? `J-${Math.max(0, Math.floor(minDays))}` : 'FEFO'
    actions.push({
      id: 'fefo-frigo-critical',
      category: 'FEFO_FRIGO',
      severity: 'CRITICAL',
      titleAr: `دفعات FEFO حرجة في H15 FRIGO (${criticalCount})`,
      titleFr: `Lots FEFO critiques en H15 FRIGO (${criticalCount})`,
      detailAr:
        criticalUnits > 0
          ? `${criticalUnits} وحدة قريبة الانتهاء (${daysHint}) — أولوية الشحن صباحاً.`
          : `دفعات قريبة الانتهاء في غرفة التبريد (${daysHint}) تتطلب إخراجاً فورياً.`,
      detailFr:
        criticalUnits > 0
          ? `${criticalUnits} u. proches DLC (${daysHint}) — sortie prioritaire au chargement.`
          : `Lots proches DLC en chambre froide (${daysHint}) à écouler en priorité.`,
      href: '/admin/inventory?mode=frigo',
      count: criticalCount,
      badgeAr: daysHint,
      badgeFr: daysHint,
      priorityScore: 900 + criticalCount * 8,
    })
  }

  if (warningCount > 0) {
    actions.push({
      id: 'fefo-frigo-warning',
      category: 'FEFO_FRIGO',
      severity: 'WARNING',
      titleAr: `دفعات قريبة المراقبة في H15 FRIGO (${warningCount})`,
      titleFr: `Lots sous surveillance FEFO H15 FRIGO (${warningCount})`,
      detailAr: `${warningCount} صنف دخل نافذة التنبيه المبكر لتاريخ الصلاحية.`,
      detailFr: `${warningCount} référence(s) dans la fenêtre d'alerte préventive DLC.`,
      href: '/admin/inventory?mode=frigo',
      count: warningCount,
      badgeAr: 'مراقبة FEFO',
      badgeFr: 'Suivi FEFO',
      priorityScore: 450 + warningCount * 5,
    })
  }

  // ---------------------------------------------------------------------------
  // 2. Cheques: Rejected (Impayé) & Due within 48h
  // ---------------------------------------------------------------------------
  const cheques = Array.isArray(input.cheques) ? input.cheques.filter(Boolean) : []
  const impayeCheques = cheques.filter((c) => {
    const st = safeText(c.status).toLowerCase()
    return st === 'impaye' || st === 'impayé' || st === 'rejete' || st === 'rejeté'
  })
  const due48hCheques = cheques.filter((c) => {
    const st = safeText(c.status).toLowerCase()
    if (st === 'impaye' || st === 'impayé' || st === 'depose' || st === 'déposé' || st === 'encaisse' || st === 'encaissé') {
      return false
    }
    if (st === 'a_deposer_48h') return true
    const hours = safeNumber(c.hoursLeft, Number.POSITIVE_INFINITY)
    return hours <= 48
  })

  if (impayeCheques.length > 0) {
    const totalImpayeDH = round2(impayeCheques.reduce((sum, c) => sum + Math.max(0, safeNumber(c.montant)), 0))
    const sampleClient = safeText(impayeCheques[0]?.clientName)
    actions.push({
      id: 'cheques-impaye',
      category: 'CHEQUE_RISK',
      severity: 'CRITICAL',
      titleAr: `شيكات مرفوضة Impayé (${impayeCheques.length})`,
      titleFr: `Chèques impayés (${impayeCheques.length})`,
      detailAr: `قيمة ${formatAmountDH(totalImpayeDH)} — تجميد سقف الدين ومتابعة التحصيل${sampleClient ? ` (${sampleClient})` : ''}.`,
      detailFr: `Total ${formatAmountDH(totalImpayeDH)} — plafond crédit gelé et relance requise${sampleClient ? ` (${sampleClient})` : ''}.`,
      href: '/admin/comptabilite/cloture',
      count: impayeCheques.length,
      amountDH: totalImpayeDH,
      badgeAr: 'Impayé',
      badgeFr: 'Impayé',
      priorityScore: 930 + Math.min(50, Math.round(totalImpayeDH / 1000)),
    })
  }

  if (due48hCheques.length > 0) {
    const totalDueDH = round2(due48hCheques.reduce((sum, c) => sum + Math.max(0, safeNumber(c.montant)), 0))
    const hasOverdue = due48hCheques.some((c) => safeNumber(c.hoursLeft, 48) <= 0)
    actions.push({
      id: 'cheques-due-48h',
      category: 'CHEQUE_RISK',
      severity: hasOverdue ? 'CRITICAL' : 'WARNING',
      titleAr: `شيكات مستحقة خلال 48 ساعة (${due48hCheques.length})`,
      titleFr: `Chèques à échéance < 48h (${due48hCheques.length})`,
      detailAr: `إجمالي ${formatAmountDH(totalDueDH)} جاهز للإيداع البنكي قبل فوات الأجل.`,
      detailFr: `Montant total ${formatAmountDH(totalDueDH)} à remettre en banque sous 48h.`,
      href: '/admin/comptabilite/cloture',
      count: due48hCheques.length,
      amountDH: totalDueDH,
      badgeAr: 'أجل 48س',
      badgeFr: 'Échéance 48h',
      priorityScore: (hasOverdue ? 880 : 620) + Math.min(40, Math.round(totalDueDH / 1000)),
    })
  }

  // ---------------------------------------------------------------------------
  // 3. Unresolved Centrale Danone Invoice Discrepancies
  // ---------------------------------------------------------------------------
  const unresolvedDanone = (Array.isArray(input.danoneDiscrepancies) ? input.danoneDiscrepancies : []).filter(
    (d) => d && d.resolved !== true && safeText(d.severity).toUpperCase() !== 'OK'
  )
  const danoneCriticalList = unresolvedDanone.filter((d) => safeText(d.severity).toUpperCase() === 'CRITICAL')
  const danoneWarningList = unresolvedDanone.filter((d) => safeText(d.severity).toUpperCase() === 'WARNING')

  const danoneCriticalCount =
    danoneCriticalList.length > 0
      ? danoneCriticalList.length
      : safeCount(input.danoneSummary?.criticalCount)
  const danoneWarningCount =
    danoneWarningList.length > 0
      ? danoneWarningList.length
      : safeCount(input.danoneSummary?.warningCount)

  if (danoneCriticalCount > 0) {
    const impactDH = round2(
      danoneCriticalList.length > 0
        ? danoneCriticalList.reduce((sum, d) => sum + Math.abs(safeNumber(d.impactDH)), 0)
        : Math.abs(safeNumber(input.danoneSummary?.overchargedFactoryFavorDH ?? input.danoneSummary?.netImpactDH))
    )
    const sampleInvoice = safeText(danoneCriticalList[0]?.invoiceRef)
    actions.push({
      id: 'danone-discrepancy-critical',
      category: 'DANONE_DISCREPANCY',
      severity: 'CRITICAL',
      titleAr: `فوارق فواتير سنطرال دانون الحرجة (${danoneCriticalCount})`,
      titleFr: `Écarts critiques factures Centrale Danone (${danoneCriticalCount})`,
      detailAr:
        impactDH > 0
          ? `فارق مالي غير محلول بقيمة ${formatAmountDH(impactDH)}${sampleInvoice ? ` (فاتورة ${sampleInvoice})` : ''} قبل تحرير الشيك.`
          : `فوارق حرجة في الأسعار أو TVA أو الصناديق غير معالجة بعد.`,
      detailFr:
        impactDH > 0
          ? `Écart non résolu de ${formatAmountDH(impactDH)}${sampleInvoice ? ` (Facture ${sampleInvoice})` : ''} à régulariser avant paiement.`
          : `Anomalies critiques (PU / TVA / Emballages) non résolues.`,
      href: '/admin/achats',
      count: danoneCriticalCount,
      amountDH: impactDH > 0 ? impactDH : undefined,
      badgeAr: 'فارق مصنع',
      badgeFr: 'Écart Usine',
      priorityScore: 870 + Math.min(50, Math.round(impactDH / 100)),
    })
  } else if (danoneWarningCount > 0) {
    const impactDH = round2(
      danoneWarningList.length > 0
        ? danoneWarningList.reduce((sum, d) => sum + Math.abs(safeNumber(d.impactDH)), 0)
        : Math.abs(safeNumber(input.danoneSummary?.netImpactDH))
    )
    actions.push({
      id: 'danone-discrepancy-warning',
      category: 'DANONE_DISCREPANCY',
      severity: 'WARNING',
      titleAr: `فوارق تدقيق فواتير دانون (${danoneWarningCount})`,
      titleFr: `Écarts mineurs factures Danone (${danoneWarningCount})`,
      detailAr: `${danoneWarningCount} ملاحظة تدقيق للمراجعة في وحدة المشتريات${impactDH > 0 ? ` (${formatAmountDH(impactDH)})` : ''}.`,
      detailFr: `${danoneWarningCount} point(s) de contrôle à vérifier dans Achats${impactDH > 0 ? ` (${formatAmountDH(impactDH)})` : ''}.`,
      href: '/admin/achats',
      count: danoneWarningCount,
      amountDH: impactDH > 0 ? impactDH : undefined,
      badgeAr: 'تدقيق دانون',
      badgeFr: 'Audit Danone',
      priorityScore: 540 + danoneWarningCount * 5,
    })
  }

  // ---------------------------------------------------------------------------
  // 4. Truck Stock / Cash Box Deficits in Today's Clôture
  // ---------------------------------------------------------------------------
  const clotures = Array.isArray(input.clotureDeficits) ? input.clotureDeficits.filter(Boolean) : []
  const deficitEntries = clotures.filter((c) => {
    const cashVar = safeNumber(c.ecartCaisseDH, 0)
    const stockUnits = safeNumber(c.ecartStockUnits, 0)
    const stockVal = safeNumber(c.ecartStockValueDH, 0)
    return cashVar < -0.01 || stockUnits > 0 || stockVal < -0.01
  })
  const surplusOnlyEntries = clotures.filter((c) => {
    const cashVar = safeNumber(c.ecartCaisseDH, 0)
    const stockUnits = safeNumber(c.ecartStockUnits, 0)
    const stockVal = safeNumber(c.ecartStockValueDH, 0)
    return cashVar > 0.01 && stockUnits <= 0 && stockVal >= -0.01
  })

  if (deficitEntries.length > 0) {
    const totalCashDeficit = round2(
      deficitEntries.reduce((sum, c) => sum + Math.min(0, safeNumber(c.ecartCaisseDH, 0)), 0)
    )
    const totalStockDeficitDH = round2(
      deficitEntries.reduce((sum, c) => sum + Math.min(0, safeNumber(c.ecartStockValueDH, 0)), 0)
    )
    const totalStockMissingUnits = deficitEntries.reduce(
      (sum, c) => sum + Math.max(0, safeCount(c.ecartStockUnits)),
      0
    )
    const combinedDeficitDH = round2(totalCashDeficit + totalStockDeficitDH)
    const sellerHint = safeText(deficitEntries[0]?.sellerName || deficitEntries[0]?.sellerCode)

    actions.push({
      id: 'cloture-truck-cash-deficit',
      category: 'CLOTURE_DEFICIT',
      severity: 'CRITICAL',
      titleAr: `عجز شاحنات أو صندوق في تصفية اليوم (${deficitEntries.length})`,
      titleFr: `Déficit camion / caisse en clôture (${deficitEntries.length})`,
      detailAr: `${sellerHint ? `${sellerHint}: ` : ''}عجز مالي ${formatSignedAmountDH(combinedDeficitDH)}${totalStockMissingUnits > 0 ? ` · نقص ${totalStockMissingUnits} وحدة` : ''}.`,
      detailFr: `${sellerHint ? `${sellerHint} : ` : ''}Écart ${formatSignedAmountDH(combinedDeficitDH)}${totalStockMissingUnits > 0 ? ` · ${totalStockMissingUnits} u. manquantes` : ''}.`,
      href: '/admin/comptabilite/cloture',
      count: deficitEntries.length,
      amountDH: combinedDeficitDH,
      badgeAr: 'عجز تصفية',
      badgeFr: 'Écart Clôture',
      priorityScore: 910 + Math.min(50, Math.round(Math.abs(combinedDeficitDH) / 50)) + totalStockMissingUnits,
    })
  } else if (surplusOnlyEntries.length > 0) {
    const totalSurplusDH = round2(
      surplusOnlyEntries.reduce((sum, c) => sum + Math.max(0, safeNumber(c.ecartCaisseDH, 0)), 0)
    )
    actions.push({
      id: 'cloture-cash-surplus',
      category: 'CLOTURE_DEFICIT',
      severity: 'INFO',
      titleAr: `فائض صندوق مسجّل في تصفية اليوم (${surplusOnlyEntries.length})`,
      titleFr: `Excédent de caisse détecté (${surplusOnlyEntries.length})`,
      detailAr: `فائض بقيمة ${formatSignedAmountDH(totalSurplusDH)} للمطابقة في شباك التصفية.`,
      detailFr: `Excédent de ${formatSignedAmountDH(totalSurplusDH)} à rapprocher au guichet clôture.`,
      href: '/admin/comptabilite/cloture',
      count: surplusOnlyEntries.length,
      amountDH: totalSurplusDH,
      badgeAr: 'فائض صندوق',
      badgeFr: 'Excédent',
      priorityScore: 220,
    })
  }

  // ---------------------------------------------------------------------------
  // 5. Inactive / Overdue Clients
  // ---------------------------------------------------------------------------
  const inactiveClients = (Array.isArray(input.inactiveClients) ? input.inactiveClients : []).filter(Boolean)
  const summaryOverdue = safeCount(
    input.inactiveClientsSummary?.overdueCount ?? input.inactiveClientsSummary?.inactiveCount
  )
  const emptySectors = safeCount(input.inactiveClientsSummary?.emptySectorsCount)
  const lateSectors = safeCount(input.inactiveClientsSummary?.lateSectorsCount)

  const overdueClientCount = inactiveClients.length > 0 ? inactiveClients.length : summaryOverdue

  if (overdueClientCount > 0 || emptySectors > 0 || lateSectors > 0) {
    const maxGapDays = inactiveClients.reduce((max, c) => {
      const gap = Math.max(safeNumber(c.daysSinceLastVisit, 0), safeNumber(c.overdueDays, 0))
      return gap > max ? gap : max
    }, 0)

    const isWarningLevel =
      overdueClientCount >= 5 || maxGapDays >= 10 || emptySectors > 0 || lateSectors > 0

    const effectiveCount = overdueClientCount > 0 ? overdueClientCount : emptySectors + lateSectors
    const sampleClient = safeText(inactiveClients[0]?.name || inactiveClients[0]?.code)

    actions.push({
      id: 'clients-inactive-overdue',
      category: 'INACTIVE_CLIENT',
      severity: isWarningLevel ? 'WARNING' : 'INFO',
      titleAr:
        overdueClientCount > 0
          ? `زبائن منقطعون أو متأخرون عن الزيارة (${overdueClientCount})`
          : `قطاعات متأخرة بدون تغطية (${emptySectors + lateSectors})`,
      titleFr:
        overdueClientCount > 0
          ? `Clients inactifs ou en retard de visite (${overdueClientCount})`
          : `Secteurs en retard de couverture (${emptySectors + lateSectors})`,
      detailAr:
        overdueClientCount > 0
          ? `${overdueClientCount} زبون بحاجة لمتابعة تجارية${maxGapDays > 0 ? ` (أقصى تأخر ${Math.round(maxGapDays)} يوم)` : ''}${sampleClient ? ` — ${sampleClient}` : ''}.`
          : `${emptySectors} قطاع فارغ و${lateSectors} قطاع بتغطية منخفضة هذا الأسبوع.`,
      detailFr:
        overdueClientCount > 0
          ? `${overdueClientCount} client(s) à relancer${maxGapDays > 0 ? ` (retard max ${Math.round(maxGapDays)}j)` : ''}${sampleClient ? ` — ${sampleClient}` : ''}.`
          : `${emptySectors} secteur(s) non visité(s) et ${lateSectors} secteur(s) en retard.`,
      href: '/admin/clients',
      count: effectiveCount,
      badgeAr: isWarningLevel ? 'متابعة عاجلة' : 'تذكير زيارات',
      badgeFr: isWarningLevel ? 'Relance' : 'Suivi visites',
      priorityScore: (isWarningLevel ? 510 : 250) + Math.min(40, effectiveCount),
    })
  }

  return actions
    .sort((a, b) => {
      const sevDiff = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]
      if (sevDiff !== 0) return sevDiff
      if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore
      return a.id.localeCompare(b.id)
    })
    .slice(0, maxItems)
}

/**
 * Computes and normalizes the Daily Executive Digest card metrics.
 * Guarantees finite numbers (never NaN/Infinity) for all monetary and count fields.
 */
export function buildDailyExecutiveDigest(
  metrics?: DailyExecutiveDigestInput | null
): DailyExecutiveDigest {
  const m = metrics && typeof metrics === 'object' ? metrics : {}
  const { iso, formatted } = normalizeDateParts(m.date)
  const agency = safeText(m.agency, 'SALGES Nador (Toutes Agences)')

  const cashCollected = round2(Math.max(0, safeNumber(m.cashCollected, 0)))
  const chequesTotal = round2(Math.max(0, safeNumber(m.chequesTotal, 0)))
  const newCreditsTotal = round2(Math.max(0, safeNumber(m.newCreditsTotal, 0)))
  const expensesTotal = round2(Math.max(0, safeNumber(m.expensesTotal, 0)))

  const hasExplicitSales = m.totalSalesTTC !== undefined && m.totalSalesTTC !== null
  const totalSalesTTC = hasExplicitSales
    ? round2(Math.max(0, safeNumber(m.totalSalesTTC, 0)))
    : round2(cashCollected + chequesTotal + newCreditsTotal)

  const truckVarianceDH = round2(safeNumber(m.truckVarianceDH, 0))
  const cashVarianceDH = round2(safeNumber(m.cashVarianceDH, 0))
  const hasExplicitTotalVariance =
    m.totalVarianceDH !== undefined &&
    m.totalVarianceDH !== null &&
    m.truckVarianceDH === undefined &&
    m.cashVarianceDH === undefined
  const totalVarianceDH = hasExplicitTotalVariance
    ? round2(safeNumber(m.totalVarianceDH, 0))
    : round2(truckVarianceDH + cashVarianceDH)

  const varianceStatus: VarianceStatus =
    totalVarianceDH < -0.01 ? 'DEFICIT' : totalVarianceDH > 0.01 ? 'SURPLUS' : 'BALANCED'

  const collectedTotal = round2(cashCollected + chequesTotal)
  const collectionRatePct =
    totalSalesTTC > 0 ? round2(Math.min(100, (collectedTotal / totalSalesTTC) * 100)) : 0

  const actionsList = Array.isArray(m.priorityActions) ? m.priorityActions : []
  const criticalFromActions = actionsList.filter((a) => a?.severity === 'CRITICAL').length
  const warningFromActions = actionsList.filter((a) => a?.severity === 'WARNING').length

  const remainingCriticalAlertsCount =
    m.remainingCriticalAlertsCount !== undefined && m.remainingCriticalAlertsCount !== null
      ? safeCount(m.remainingCriticalAlertsCount)
      : criticalFromActions

  const remainingWarningAlertsCount =
    m.remainingWarningAlertsCount !== undefined && m.remainingWarningAlertsCount !== null
      ? safeCount(m.remainingWarningAlertsCount)
      : warningFromActions

  const topAlerts = actionsList.slice(0, 3).map((a) => ({
    severity: a.severity,
    titleAr: safeText(a.titleAr, 'تنبيه تشغيلي'),
    titleFr: safeText(a.titleFr, 'Alerte opérationnelle'),
  }))

  return {
    dateISO: iso,
    dateFormatted: formatted,
    agency,
    totalSalesTTC,
    cashCollected,
    chequesTotal,
    newCreditsTotal,
    expensesTotal,
    truckVarianceDH,
    cashVarianceDH,
    totalVarianceDH,
    varianceStatus,
    collectionRatePct,
    ticketsCount: safeCount(m.ticketsCount),
    sellersClosedCount: safeCount(m.sellersClosedCount),
    remainingCriticalAlertsCount,
    remainingWarningAlertsCount,
    topAlerts,
  }
}

/**
 * Formats a concise, structured bilingual (AR/FR) end-of-day summary message
 * ready for immediate dispatch via `triggerTelegramSmartAlert` (`lib/smart-alerts.ts`).
 * Strictly sanitized against `NaN`, `undefined`, and `null`.
 */
export function formatDailyDigestTelegramMessage(
  digestInput?: Partial<DailyExecutiveDigest> | null
): string {
  const safeDigest = buildDailyExecutiveDigest({
    date: digestInput?.dateISO || digestInput?.dateFormatted,
    agency: digestInput?.agency,
    totalSalesTTC: digestInput?.totalSalesTTC,
    cashCollected: digestInput?.cashCollected,
    chequesTotal: digestInput?.chequesTotal,
    newCreditsTotal: digestInput?.newCreditsTotal,
    truckVarianceDH: digestInput?.truckVarianceDH,
    cashVarianceDH: digestInput?.cashVarianceDH,
    totalVarianceDH:
      digestInput?.truckVarianceDH === undefined && digestInput?.cashVarianceDH === undefined
        ? digestInput?.totalVarianceDH
        : undefined,
    expensesTotal: digestInput?.expensesTotal,
    ticketsCount: digestInput?.ticketsCount,
    sellersClosedCount: digestInput?.sellersClosedCount,
    remainingCriticalAlertsCount: digestInput?.remainingCriticalAlertsCount,
    remainingWarningAlertsCount: digestInput?.remainingWarningAlertsCount,
  })

  const varianceIcon =
    safeDigest.varianceStatus === 'DEFICIT'
      ? '🔴'
      : safeDigest.varianceStatus === 'SURPLUS'
        ? '🟡'
        : '🟢'

  const varianceLabel =
    safeDigest.varianceStatus === 'DEFICIT'
      ? 'عجز / Déficit'
      : safeDigest.varianceStatus === 'SURPLUS'
        ? 'فائض / Excédent'
        : 'مطابق / Équilibré'

  const alertsBadge =
    safeDigest.remainingCriticalAlertsCount > 0
      ? `🚨 ${safeDigest.remainingCriticalAlertsCount} حرجة / critiques`
      : '✅ 0 حرجة / critiques'

  const lines: string[] = [
    `📊 ملخص نهاية اليوم — SALGES ERP (Daily Digest)`,
    `📅 التاريخ / Date : ${safeDigest.dateFormatted} | 🏢 الوكالة / Agence : ${safeDigest.agency}`,
    `────────────────────`,
    `💰 إجمالي المبيعات (CA TTC) : ${formatAmountDH(safeDigest.totalSalesTTC)}`,
    `💵 الكاش المقبوض (ESPECE) : ${formatAmountDH(safeDigest.cashCollected)}`,
    `🧾 الشيكات (CHEQ/EFF) : ${formatAmountDH(safeDigest.chequesTotal)}`,
    `📌 الديون الجديدة (CREDIT) : ${formatAmountDH(safeDigest.newCreditsTotal)}`,
    `${varianceIcon} إجمالي العجز/الفائض (شاحنات + صندوق) : ${formatSignedAmountDH(safeDigest.totalVarianceDH)} (${varianceLabel})`,
    `   ↳ شاحنات / Camions : ${formatSignedAmountDH(safeDigest.truckVarianceDH)} | صندوق / Caisse : ${formatSignedAmountDH(safeDigest.cashVarianceDH)}`,
    `⚠️ التنبيهات الحرجة المتبقية / Alertes critiques : ${alertsBadge}`,
  ]

  const topAlerts = Array.isArray(digestInput?.topAlerts) ? digestInput.topAlerts.slice(0, 3) : []
  if (topAlerts.length > 0) {
    lines.push(`────────────────────`)
    lines.push(`🎯 أهم الأولويات / Priorités :`)
    for (const item of topAlerts) {
      const icon = item?.severity === 'CRITICAL' ? '🔴' : item?.severity === 'WARNING' ? '🟠' : '🔵'
      const title = safeText(item?.titleAr || item?.titleFr, 'تنبيه تشغيلي')
      lines.push(`${icon} ${title}`)
    }
  }

  return lines.join('\n')
}
