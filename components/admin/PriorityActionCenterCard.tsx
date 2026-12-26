'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  Info,
  RefreshCw,
  Send,
  ShieldAlert,
} from 'lucide-react'
import {
  buildDailyExecutiveDigest,
  buildPriorityActions,
  formatAmountDH,
  formatDailyDigestTelegramMessage,
  formatSignedAmountDH,
  type ChequeSignal,
  type ClotureDeficitSignal,
  type DanoneDiscrepancySignal,
  type FefoSummarySignal,
  type InactiveClientsSummarySignal,
  type PriorityActionItem,
  type PrioritySeverity,
} from '@/lib/admin/executive-digest-engine'
import {
  auditDanoneDiscrepancies,
  type PurchaseDocAuditLike,
} from '@/lib/danoneDiscrepancyEngine'
import { getTelegramAlerts, triggerTelegramSmartAlert } from '@/lib/smart-alerts'

export interface PriorityActionCenterCardProps {
  isAr?: boolean
  agencyLabel?: string
  maxItems?: number
}

interface OperationalFeedsState {
  loading: boolean
  lastUpdatedAt: string | null
  fefoSummary: FefoSummarySignal | null
  cheques: ChequeSignal[]
  danoneDiscrepancies: DanoneDiscrepancySignal[]
  clotureDeficits: ClotureDeficitSignal[]
  inactiveClientsSummary: InactiveClientsSummarySignal | null
  sales: {
    totalSalesTTC: number
    cashCollected: number
    chequesTotal: number
    newCreditsTotal: number
    expensesTotal: number
    ticketsCount: number
    sellersClosedCount: number
    truckVarianceDH: number
    cashVarianceDH: number
  }
}

const INITIAL_FEEDS: OperationalFeedsState = {
  loading: true,
  lastUpdatedAt: null,
  fefoSummary: null,
  cheques: [],
  danoneDiscrepancies: [],
  clotureDeficits: [],
  inactiveClientsSummary: null,
  sales: {
    totalSalesTTC: 0,
    cashCollected: 0,
    chequesTotal: 0,
    newCreditsTotal: 0,
    expensesTotal: 0,
    ticketsCount: 0,
    sellersClosedCount: 0,
    truckVarianceDH: 0,
    cashVarianceDH: 0,
  },
}

const SEVERITY_STYLES: Record<
  PrioritySeverity,
  { row: string; badge: string; labelAr: string; labelFr: string }
> = {
  CRITICAL: {
    row: 'border-rose-200 bg-rose-50/70 hover:border-rose-300',
    badge: 'bg-rose-600 text-white',
    labelAr: 'حرج',
    labelFr: 'CRITICAL',
  },
  WARNING: {
    row: 'border-amber-200 bg-amber-50/60 hover:border-amber-300',
    badge: 'bg-amber-500 text-slate-950',
    labelAr: 'تحذير',
    labelFr: 'WARNING',
  },
  INFO: {
    row: 'border-sky-200 bg-sky-50/60 hover:border-sky-300',
    badge: 'bg-sky-600 text-white',
    labelAr: 'معلومة',
    labelFr: 'INFO',
  },
}

function getSeverityIcon(severity: PrioritySeverity) {
  if (severity === 'CRITICAL') return <AlertOctagon className="h-3.5 w-3.5 text-rose-600 shrink-0" />
  if (severity === 'WARNING') return <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
  return <Info className="h-3.5 w-3.5 text-sky-600 shrink-0" />
}

const PriorityActionCenterCard = React.memo(function PriorityActionCenterCard({
  isAr = false,
  agencyLabel = 'SALGES Nador (Toutes Agences)',
  maxItems = 6,
}: PriorityActionCenterCardProps) {
  const [feeds, setFeeds] = useState<OperationalFeedsState>(INITIAL_FEEDS)
  const [sendStatus, setSendStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle')
  const [sendError, setSendError] = useState<string>('')
  const [showPreview, setShowPreview] = useState<boolean>(false)

  const loadOperationalFeeds = useCallback(async () => {
    setFeeds((prev) => ({ ...prev, loading: true }))
    const todayISO = new Date().toISOString().slice(0, 10)

    try {
      const [lotsJson, achatsJson, cloturesJson, dailyJson, coverageJson] = await Promise.all([
        fetch('/api/product-lots?location=FRIGO', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/achats', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch(`/api/sync-clotures?seller=105&date=${encodeURIComponent(todayISO)}`, {
          cache: 'no-store',
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch(`/api/reports/daily-summary?date=${encodeURIComponent(todayISO)}`, {
          cache: 'no-store',
        })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/admin/fleet/coverage?period=week', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ])

      // 1. FEFO H15 FRIGO summary
      const fefoSummary: FefoSummarySignal | null = lotsJson?.summary
        ? {
            expiredCount: Number(lotsJson.summary.expiredCount || 0),
            criticalCount: Number(lotsJson.summary.criticalCount || 0),
            warningCount: Number(lotsJson.summary.warningCount || 0),
            urgentItems: Array.isArray(lotsJson.summary.urgentItems)
              ? lotsJson.summary.urgentItems
              : [],
          }
        : null

      // 2. Centrale Danone discrepancies from live purchase docs
      let danoneDiscrepancies: DanoneDiscrepancySignal[] = []
      const rawPurchaseDocs = Array.isArray(achatsJson?.records)
        ? (achatsJson.records as PurchaseDocAuditLike[])
        : []
      if (rawPurchaseDocs.length > 0) {
        try {
          const audit = auditDanoneDiscrepancies({ purchaseDocs: rawPurchaseDocs.slice(0, 30) })
          danoneDiscrepancies = audit.items.map((item) => ({
            id: item.id,
            invoiceRef: item.invoiceRef,
            severity: item.severity,
            impactDH: item.impactDH,
            label: item.label,
            resolved: false,
          }))
        } catch {
          danoneDiscrepancies = []
        }
      }

      // 3. Cheques (live cloture snapshot + Telegram impayé alerts)
      const cheques: ChequeSignal[] = []
      const liveCheques = Array.isArray(cloturesJson?.liveSnapshot?.chequesList)
        ? cloturesJson.liveSnapshot.chequesList
        : []
      for (const chq of liveCheques) {
        cheques.push({
          id: String(chq.id || ''),
          numero: String(chq.numero || ''),
          clientName: String(chq.clientName || ''),
          montant: Number(chq.montant || 0),
          hoursLeft: chq.hoursLeft !== undefined ? Number(chq.hoursLeft) : 48,
          echeance: String(chq.echeance || ''),
          status: String(chq.status || 'a_deposer_48h'),
        })
      }
      const sessionAlerts = getTelegramAlerts()
      const hasImpayeAlready = cheques.some((c) => String(c.status || '').toLowerCase() === 'impaye')
      if (!hasImpayeAlready) {
        for (const al of sessionAlerts) {
          if (al?.type === 'CHEQUE_IMPAYE') {
            const amountMatch = String(al.message || '').match(/(\d[\d\s]*[.,]\d{2})\s*DH/i)
            const parsedAmount = amountMatch
              ? Number(amountMatch[1].replace(/\s+/g, '').replace(',', '.'))
              : 0
            cheques.push({
              id: al.id,
              numero: al.id,
              clientName: al.agency,
              montant: Number.isFinite(parsedAmount) ? parsedAmount : 0,
              status: 'impaye',
            })
            break
          }
        }
      }

      // 4. Today's clôtures & truck/cash variances
      const savedClotures: Array<Record<string, unknown>> = Array.isArray(cloturesJson?.guichetClosures)
        ? cloturesJson.guichetClosures
        : Array.isArray(cloturesJson?.savedClotures)
          ? cloturesJson.savedClotures
          : []
      const todayClosures = savedClotures.filter(
        (c) => String(c?.dateCloture || '').slice(0, 10) === todayISO
      )

      const clotureDeficits: ClotureDeficitSignal[] = []
      let cashVarianceDH = 0
      let truckVarianceDH = 0

      for (const cl of todayClosures) {
        const cashVar = Number(cl?.ecartCaisse || 0)
        const stockUnits = Number(cl?.ecartStockUnits || 0)
        cashVarianceDH += Number.isFinite(cashVar) ? cashVar : 0
        const payload = (cl?.payload || {}) as Record<string, unknown>
        const stockLines = Array.isArray(payload.stockLines)
          ? (payload.stockLines as Array<Record<string, unknown>>)
          : []
        let closureStockVarDH = 0
        for (const line of stockLines) {
          const expected =
            Number(line.stockMatin || 0) - Number(line.ventesBL || 0) + Number(line.avoirs || 0)
          const diff = Number(line.stockSoir ?? expected) - expected
          closureStockVarDH += diff * Number(line.pu || 0)
        }
        truckVarianceDH += Number.isFinite(closureStockVarDH) ? closureStockVarDH : 0

        if (cashVar < -0.01 || stockUnits > 0 || closureStockVarDH < -0.01 || cashVar > 0.01) {
          clotureDeficits.push({
            sellerCode: String(cl?.sellerCode || ''),
            sellerName: String(cl?.sellerName || cl?.sellerCode || ''),
            ecartCaisseDH: cashVar,
            ecartStockUnits: stockUnits,
            ecartStockValueDH: closureStockVarDH,
            dateCloture: todayISO,
          })
        }
      }

      // Fallback check on live snapshot stock lines if no saved closure yet today
      if (clotureDeficits.length === 0 && Array.isArray(cloturesJson?.liveSnapshot?.stockLines)) {
        let liveMissingUnits = 0
        let liveStockValDH = 0
        for (const line of cloturesJson.liveSnapshot.stockLines as Array<Record<string, unknown>>) {
          const expected =
            Number(line.stockMatin || 0) - Number(line.ventesBL || 0) + Number(line.avoirs || 0)
          const diff = Number(line.stockSoir ?? expected) - expected
          if (diff < 0) {
            liveMissingUnits += Math.abs(diff)
            liveStockValDH += diff * Number(line.pu || 0)
          }
        }
        if (liveMissingUnits > 0) {
          truckVarianceDH += liveStockValDH
          clotureDeficits.push({
            sellerCode: String(cloturesJson?.liveSnapshot?.sellerCode || '105'),
            sellerName: `Camion ${String(cloturesJson?.liveSnapshot?.sellerCode || '105')}`,
            ecartCaisseDH: 0,
            ecartStockUnits: liveMissingUnits,
            ecartStockValueDH: liveStockValDH,
            dateCloture: todayISO,
          })
        }
      }

      // 5. Inactive / overdue clients from fleet coverage radar
      let inactiveClientsSummary: InactiveClientsSummarySignal | null = null
      if (coverageJson?.success && coverageJson?.summary) {
        const totalClients = Number(coverageJson.summary.totalClients || 0)
        const visitedClients = Number(coverageJson.summary.visitedClients || 0)
        const unvisited = Math.max(0, totalClients - visitedClients)
        inactiveClientsSummary = {
          overdueCount: unvisited,
          emptySectorsCount: Number(coverageJson.summary.emptySectors || 0),
          lateSectorsCount: Number(coverageJson.summary.lateSectors || 0),
        }
      }

      // 6. Daily sales totals from /api/reports/daily-summary + closures fallback
      const reportSales = dailyJson?.report?.sales
      const reportOps = dailyJson?.report?.operations
      const closuresCash = todayClosures.reduce((s, c) => s + Number(c?.actualCash || 0), 0)
      const closuresCheques = todayClosures.reduce((s, c) => s + Number(c?.chequesTotal || 0), 0)
      const closuresCredit = todayClosures.reduce((s, c) => s + Number(c?.creditTotal || 0), 0)
      const closuresExpenses = todayClosures.reduce((s, c) => s + Number(c?.expensesTotal || 0), 0)

      const cashCollected = Number(reportSales?.cashAmount || 0) || closuresCash
      const chequesTotal = Number(reportSales?.checkAmount || 0) || closuresCheques
      const newCreditsTotal = Number(reportSales?.creditAmount || 0) || closuresCredit
      const totalSalesTTC =
        Number(reportSales?.totalAmount || 0) || cashCollected + chequesTotal + newCreditsTotal
      const expensesTotal = Number(reportOps?.expensesAmount || 0) || closuresExpenses

      setFeeds({
        loading: false,
        lastUpdatedAt: new Date().toLocaleTimeString('fr-FR', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        fefoSummary,
        cheques,
        danoneDiscrepancies,
        clotureDeficits,
        inactiveClientsSummary,
        sales: {
          totalSalesTTC,
          cashCollected,
          chequesTotal,
          newCreditsTotal,
          expensesTotal,
          ticketsCount: Number(reportSales?.ticketsCount || 0),
          sellersClosedCount: todayClosures.length,
          truckVarianceDH,
          cashVarianceDH,
        },
      })
    } catch {
      setFeeds((prev) => ({ ...prev, loading: false }))
    }
  }, [])

  useEffect(() => {
    void loadOperationalFeeds()
    const onRefresh = () => void loadOperationalFeeds()
    window.addEventListener('salges_clotures_updated', onRefresh)
    window.addEventListener('salges_pos_sales_updated', onRefresh)
    window.addEventListener('salges-telegram-alert', onRefresh)
    return () => {
      window.removeEventListener('salges_clotures_updated', onRefresh)
      window.removeEventListener('salges_pos_sales_updated', onRefresh)
      window.removeEventListener('salges-telegram-alert', onRefresh)
    }
  }, [loadOperationalFeeds])

  const priorityActions: PriorityActionItem[] = useMemo(
    () =>
      buildPriorityActions(
        {
          fefoSummary: feeds.fefoSummary,
          cheques: feeds.cheques,
          danoneDiscrepancies: feeds.danoneDiscrepancies,
          clotureDeficits: feeds.clotureDeficits,
          inactiveClientsSummary: feeds.inactiveClientsSummary,
        },
        { maxItems }
      ),
    [feeds, maxItems]
  )

  const criticalCount = useMemo(
    () => priorityActions.filter((a) => a.severity === 'CRITICAL').length,
    [priorityActions]
  )
  const warningCount = useMemo(
    () => priorityActions.filter((a) => a.severity === 'WARNING').length,
    [priorityActions]
  )

  const digest = useMemo(
    () =>
      buildDailyExecutiveDigest({
        date: new Date(),
        agency: agencyLabel,
        totalSalesTTC: feeds.sales.totalSalesTTC,
        cashCollected: feeds.sales.cashCollected,
        chequesTotal: feeds.sales.chequesTotal,
        newCreditsTotal: feeds.sales.newCreditsTotal,
        expensesTotal: feeds.sales.expensesTotal,
        truckVarianceDH: feeds.sales.truckVarianceDH,
        cashVarianceDH: feeds.sales.cashVarianceDH,
        ticketsCount: feeds.sales.ticketsCount,
        sellersClosedCount: feeds.sales.sellersClosedCount,
        remainingCriticalAlertsCount: criticalCount,
        remainingWarningAlertsCount: warningCount,
        priorityActions,
      }),
    [agencyLabel, feeds.sales, criticalCount, warningCount, priorityActions]
  )

  const telegramMessage = useMemo(() => formatDailyDigestTelegramMessage(digest), [digest])

  const handleSendTelegramDigest = useCallback(() => {
    setSendStatus('sending')
    setSendError('')
    try {
      triggerTelegramSmartAlert({
        type: 'DAILY_DIGEST',
        severity: digest.remainingCriticalAlertsCount > 0 ? 'warning' : 'info',
        title: `📊 ملخص نهاية اليوم — ${digest.dateFormatted} (${digest.agency})`,
        message: telegramMessage,
        agency: digest.agency,
        user: 'Direction Générale',
      })
      setSendStatus('success')
    } catch (err) {
      setSendStatus('error')
      setSendError(err instanceof Error ? err.message : 'Erreur envoi Telegram')
    }
  }, [digest, telegramMessage])

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3.5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 text-white shadow-xs ${
              criticalCount > 0 ? 'bg-rose-600' : warningCount > 0 ? 'bg-amber-500' : 'bg-emerald-600'
            }`}
          >
            <ShieldAlert className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                {isAr
                  ? 'صندوق الأولويات التنفيذية — Priority Action Center'
                  : 'Centre d’Actions Prioritaires — Priority Action Center'}
              </h3>
              {criticalCount > 0 && (
                <span className="rounded-full bg-rose-100 border border-rose-300 px-2 py-0.5 text-[10px] font-extrabold text-rose-800">
                  {criticalCount} {isAr ? 'حرج' : 'CRITICAL'}
                </span>
              )}
              {warningCount > 0 && (
                <span className="rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
                  {warningCount} {isAr ? 'تحذير' : 'WARNING'}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              {isAr
                ? 'أهم التنبيهات المرتّبة بالأهمية (FEFO، الشيكات، فوارق دانون، تصفية الشاحنات، الزبائن المنقطعون)'
                : 'Alertes classées par urgence (FEFO H15, chèques 48h/impayés, écarts Danone, clôture, clients inactifs)'}
              {feeds.lastUpdatedAt ? ` · ${feeds.lastUpdatedAt}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => void loadOperationalFeeds()}
            disabled={feeds.loading}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${feeds.loading ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث' : 'Actualiser'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5 text-sky-600" />
            <span>{isAr ? 'معاينة' : 'Aperçu'}</span>
          </button>

          <button
            type="button"
            onClick={handleSendTelegramDigest}
            disabled={sendStatus === 'sending'}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] px-3 py-1.5 text-[11px] font-bold text-white shadow-xs transition cursor-pointer disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            <span>📲 إرسال ملخص اليوم إلى Telegram</span>
          </button>
        </div>
      </div>

      {/* Send Status Feedback */}
      {sendStatus === 'success' && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-800 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            {isAr
              ? `تم إرسال ملخص نهاية اليوم (${digest.dateFormatted}) إلى Telegram بنجاح.`
              : `Daily Executive Digest (${digest.dateFormatted}) envoyé sur Telegram avec succès.`}
          </span>
          <button
            type="button"
            onClick={() => setSendStatus('idle')}
            className="text-[10px] underline cursor-pointer"
          >
            OK
          </button>
        </div>
      )}
      {sendStatus === 'error' && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-bold text-rose-800">
          {isAr ? 'تعذر إرسال الملخص إلى Telegram:' : 'Échec envoi Telegram :'}{' '}
          {sendError || 'Erreur réseau'}
        </div>
      )}

      {/* Priority Actions List */}
      {feeds.loading && priorityActions.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">
          {isAr ? 'جاري فحص الأولويات التشغيلية...' : 'Analyse des priorités opérationnelles...'}
        </div>
      ) : priorityActions.length === 0 ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-3 flex items-center gap-2.5 text-xs text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span className="font-bold">
            {isAr
              ? 'الوضع مستقر — لا توجد أولويات حرجة أو تنبيهات عاجلة حالياً (0 تنبيهات).'
              : 'Situation nominale — Aucune alerte critique ou prioritaire en attente (0 alerte).'}
          </span>
        </div>
      ) : (
        <div className="grid gap-2 md:grid-cols-2">
          {priorityActions.map((item) => {
            const style = SEVERITY_STYLES[item.severity]
            return (
              <div
                key={item.id}
                className={`rounded-lg border px-3 py-2.5 transition flex items-start justify-between gap-2.5 ${style.row}`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {getSeverityIcon(item.severity)}
                    <span
                      className={`rounded px-1.5 py-0.2 text-[9px] font-extrabold uppercase tracking-wide ${style.badge}`}
                    >
                      {isAr ? style.labelAr : style.labelFr}
                    </span>
                    {item.badgeFr && (
                      <span className="rounded bg-white/80 border border-slate-200 px-1.5 py-0.2 text-[9px] font-mono font-bold text-slate-700">
                        {isAr ? item.badgeAr || item.badgeFr : item.badgeFr}
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-extrabold text-slate-900 leading-snug">
                    {isAr ? item.titleAr : item.titleFr}
                  </div>
                  <p className="text-[11px] text-slate-600 leading-snug">
                    {isAr ? item.detailAr : item.detailFr}
                  </p>
                </div>

                <Link
                  href={item.href}
                  className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-800 hover:border-sky-400 hover:text-sky-700 transition self-center"
                >
                  <span>{isAr ? 'فتح' : 'Ouvrir'}</span>
                  <ArrowRight className={`h-3 w-3 ${isAr ? 'rotate-180' : ''}`} />
                </Link>
              </div>
            )
          })}
        </div>
      )}

      {/* Daily Executive Digest Compact Metrics Strip */}
      <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
            {isAr
              ? `معاينة ملخص نهاية اليوم (${digest.dateFormatted})`
              : `Aperçu Daily Executive Digest (${digest.dateFormatted})`}
          </span>
          <span className="text-[10px] font-mono font-bold text-slate-500">{digest.agency}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
          <div className="rounded-md bg-white border border-slate-200 px-2.5 py-1.5">
            <div className="text-[10px] text-slate-500 font-semibold">
              {isAr ? 'المبيعات TTC' : 'CA TTC'}
            </div>
            <div className="font-mono font-extrabold text-slate-900">
              {formatAmountDH(digest.totalSalesTTC)}
            </div>
          </div>

          <div className="rounded-md bg-white border border-slate-200 px-2.5 py-1.5">
            <div className="text-[10px] text-emerald-700 font-semibold">ESPECE</div>
            <div className="font-mono font-extrabold text-emerald-800">
              {formatAmountDH(digest.cashCollected)}
            </div>
          </div>

          <div className="rounded-md bg-white border border-slate-200 px-2.5 py-1.5">
            <div className="text-[10px] text-sky-700 font-semibold">CHEQ/EFF</div>
            <div className="font-mono font-extrabold text-sky-800">
              {formatAmountDH(digest.chequesTotal)}
            </div>
          </div>

          <div className="rounded-md bg-white border border-slate-200 px-2.5 py-1.5">
            <div className="text-[10px] text-purple-700 font-semibold">CREDIT</div>
            <div className="font-mono font-extrabold text-purple-800">
              {formatAmountDH(digest.newCreditsTotal)}
            </div>
          </div>

          <div className="rounded-md bg-white border border-slate-200 px-2.5 py-1.5">
            <div className="text-[10px] text-slate-500 font-semibold">
              {isAr ? 'العجز / الفائض' : 'Écart Global'}
            </div>
            <div
              className={`font-mono font-extrabold ${
                digest.varianceStatus === 'DEFICIT'
                  ? 'text-rose-700'
                  : digest.varianceStatus === 'SURPLUS'
                    ? 'text-amber-700'
                    : 'text-emerald-700'
              }`}
            >
              {formatSignedAmountDH(digest.totalVarianceDH)}
            </div>
          </div>

          <div className="rounded-md bg-white border border-slate-200 px-2.5 py-1.5">
            <div className="text-[10px] text-slate-500 font-semibold">
              {isAr ? 'تنبيهات حرجة' : 'Critiques'}
            </div>
            <div
              className={`font-mono font-extrabold ${
                digest.remainingCriticalAlertsCount > 0 ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              {digest.remainingCriticalAlertsCount}
            </div>
          </div>
        </div>

        {showPreview && (
          <pre
            dir="auto"
            className="mt-2.5 rounded-lg border border-slate-200 bg-slate-900 text-slate-100 p-3 text-[11px] leading-relaxed whitespace-pre-wrap font-mono overflow-x-auto"
          >
            {telegramMessage}
          </pre>
        )}
      </div>
    </div>
  )
})

PriorityActionCenterCard.displayName = 'PriorityActionCenterCard'

export default PriorityActionCenterCard
