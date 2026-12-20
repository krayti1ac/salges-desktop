'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Activity,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  ExternalLink,
  RefreshCw,
  Search,
  ShieldAlert,
  Smartphone,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react'
import { useLanguage } from '@/lib/context/LanguageContext'
import { triggerTelegramSmartAlert } from '@/lib/smart-alerts'
import type {
  EvaluatedSyncHealthRow,
  SyncHealthKpiSummary,
  SyncHealthStatus,
} from '@/lib/sync-health-engine'

interface SyncHealthApiResponse {
  success: boolean
  source: 'supabase' | 'local' | 'hybrid' | 'empty'
  latestVersion: string | null
  fetchedAt: string
  summary: SyncHealthKpiSummary
  devices: EvaluatedSyncHealthRow[]
  error?: string
}

type FilterTab = 'all' | SyncHealthStatus

function formatRelativeMinutes(minutes: number, isAr: boolean): string {
  if (minutes < 1) return isAr ? 'الآن' : 'À l’instant'
  if (minutes < 60) return isAr ? `منذ ${minutes} د` : `Il y a ${minutes} min`
  const hours = Math.floor(minutes / 60)
  const remMin = minutes % 60
  if (hours < 24) {
    return isAr
      ? `منذ ${hours} س${remMin > 0 ? ` و${remMin} د` : ''}`
      : `Il y a ${hours}h${remMin > 0 ? ` ${remMin}m` : ''}`
  }
  const days = Math.floor(hours / 24)
  return isAr ? `منذ ${days} يوم` : `Il y a ${days} j`
}

function formatDateTime(iso: string | null | undefined, isAr: boolean): string {
  if (!iso) return '—'
  const ms = Date.parse(iso)
  if (!Number.isFinite(ms)) return '—'
  return new Date(ms).toLocaleString(isAr ? 'ar-MA' : 'fr-FR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function SyncHealthDashboardPage() {
  const router = useRouter()
  const { language } = useLanguage()
  const isAr = language === 'ar'

  const [data, setData] = useState<SyncHealthApiResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filterStatus, setFilterStatus] = useState<FilterTab>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [autoRefresh, setAutoRefresh] = useState(true)

  const fetchSyncHealth = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true)
    try {
      const res = await fetch('/api/sync-health', { cache: 'no-store' })
      const json = (await res.json()) as SyncHealthApiResponse
      if (!res.ok || !json.success) {
        setError(json.error || (isAr ? 'تعذّر تحميل حالة المزامنة' : 'Échec du chargement de la santé sync'))
      } else {
        setData(json)
        setError(null)
      }
    } catch {
      setError(isAr ? 'خطأ في الاتصال بالخادم' : 'Erreur de connexion au serveur')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [isAr])

  useEffect(() => {
    void fetchSyncHealth(false)
  }, [fetchSyncHealth])

  useEffect(() => {
    if (!autoRefresh) return
    const timer = setInterval(() => {
      void fetchSyncHealth(false)
    }, 60_000)
    return () => clearInterval(timer)
  }, [autoRefresh, fetchSyncHealth])

  const filteredDevices = useMemo(() => {
    const devices = data?.devices || []
    const q = searchQuery.trim().toLowerCase()
    return devices.filter((dev) => {
      if (filterStatus !== 'all') {
        if (filterStatus === 'outdated') {
          if (!dev.isOutdated) return false
        } else if (dev.status !== filterStatus) {
          return false
        }
      }
      if (!q) return true
      return (
        dev.seller_code.toLowerCase().includes(q) ||
        dev.seller_name.toLowerCase().includes(q) ||
        (dev.agency_code || '').toLowerCase().includes(q) ||
        (dev.app_version || '').toLowerCase().includes(q) ||
        (dev.last_error || '').toLowerCase().includes(q)
      )
    })
  }, [data, filterStatus, searchQuery])

  const handleSendTelegramAlert = (dev: EvaluatedSyncHealthRow) => {
    const severity = dev.status === 'critical' ? 'critical' : 'warning'
    const reasons: string[] = []
    if (dev.failed_sales_count > 0) {
      reasons.push(`${dev.failed_sales_count} facture(s) en échec`)
    }
    if (dev.pending_sales_count + dev.syncing_sales_count > 0) {
      reasons.push(`${dev.pending_sales_count + dev.syncing_sales_count} facture(s) en attente`)
    }
    if (dev.isStale) {
      reasons.push(`inactif depuis ${formatRelativeMinutes(dev.minutesSinceHeartbeat, false)}`)
    }
    if (dev.isOutdated) {
      reasons.push(`version obsolète v${dev.app_version} (cible v${data?.latestVersion || '—'})`)
    }
    if (dev.last_error) {
      reasons.push(`erreur: ${dev.last_error}`)
    }

    triggerTelegramSmartAlert({
      type: 'CLOTURE_VENDEUR',
      severity,
      title: `📡 Alerte Sync POS — ${dev.seller_code} (${dev.seller_name})`,
      message:
        reasons.length > 0
          ? `Vendeur ${dev.seller_code} (${dev.seller_name}) : ${reasons.join(' · ')}. Vérifier avant clôture du soir.`
          : `Vérification manuelle de synchronisation demandée pour ${dev.seller_code} (${dev.seller_name}).`,
      agency: dev.agency_code || dev.seller_code,
      user: 'Monitoring Sync POS',
    })
  }

  const summary = data?.summary || {
    totalDevices: 0,
    activeTodayCount: 0,
    totalPendingSales: 0,
    totalFailedSales: 0,
    outdatedDevicesCount: 0,
    criticalDevicesCount: 0,
    warningDevicesCount: 0,
    healthyDevicesCount: 0,
  }

  const renderStatusBadge = (dev: EvaluatedSyncHealthRow) => {
    if (dev.status === 'critical') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
          <XCircle className="h-3.5 w-3.5" />
          <span>
            {dev.hasFailed
              ? isAr
                ? 'فواتير فاشلة'
                : 'Échec Sync'
              : isAr
                ? 'انقطاع > 4 ساعات'
                : 'Inactif > 4h'}
          </span>
        </span>
      )
    }
    if (dev.status === 'warning') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
          <AlertTriangle className="h-3.5 w-3.5" />
          <span>
            {dev.hasPending
              ? isAr
                ? 'فواتير معلّقة'
                : 'En attente'
              : isAr
                ? 'غير متصل'
                : 'Hors ligne'}
          </span>
        </span>
      )
    }
    if (dev.status === 'outdated') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-indigo-300 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
          <Smartphone className="h-3.5 w-3.5" />
          <span>{isAr ? 'إصدار قديم' : 'Version obsolète'}</span>
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
        <CheckCircle2 className="h-3.5 w-3.5" />
        <span>{isAr ? 'سليم' : 'Sain'}</span>
      </span>
    )
  }

  return (
    <div className="space-y-4 p-1 sm:p-2" dir={isAr ? 'rtl' : 'ltr'}>
      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-emerald-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              {isAr ? 'الأجهزة النشطة اليوم' : 'Appareils Actifs Aujourd’hui'}
            </span>
            <Activity className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">{summary.activeTodayCount}</span>
            <span className="text-xs font-semibold text-slate-400">
              / {summary.totalDevices} {isAr ? 'جهاز' : 'terminaux'}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-emerald-700">
            {summary.healthyDevicesCount} {isAr ? 'سليم بالكامل' : 'sains'}
          </p>
        </div>

        <div className="rounded-xl border border-amber-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              {isAr ? 'إجمالي الفواتير المعلّقة' : 'Factures en Attente (Offline)'}
            </span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-amber-700">{summary.totalPendingSales}</span>
            <span className="text-xs font-semibold text-slate-400">
              {isAr ? 'فاتورة' : 'BL'}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-amber-700">
            {summary.warningDevicesCount} {isAr ? 'جهاز في حالة تحذير' : 'appareil(s) en alerte'}
          </p>
        </div>

        <div
          className={`rounded-xl border p-4 shadow-xs ${
            summary.totalFailedSales > 0 || summary.criticalDevicesCount > 0
              ? 'border-rose-300 bg-rose-50/70'
              : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-rose-700">
              {isAr ? 'الفواتير الفاشلة (تنبيه حرج)' : 'Factures en Échec (Critique)'}
            </span>
            <ShieldAlert className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-rose-700">{summary.totalFailedSales}</span>
            <span className="text-xs font-semibold text-rose-500">
              {isAr ? 'فاشلة' : 'en échec'}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-rose-700">
            {summary.criticalDevicesCount}{' '}
            {isAr ? 'جهاز حرج (فشل أو انقطاع > 4س)' : 'critique(s) (échec ou inactif > 4h)'}
          </p>
        </div>

        <div className="rounded-xl border border-indigo-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              {isAr ? 'الأجهزة بإصدار قديم' : 'Appareils Version Obsolète'}
            </span>
            <Smartphone className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-indigo-700">
              {summary.outdatedDevicesCount}
            </span>
            <span className="text-xs font-semibold text-slate-400">
              {isAr ? 'تحتاج تحديث' : 'à mettre à jour'}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            {isAr ? 'الإصدار المعتمد:' : 'Version cible:'}{' '}
            <strong className="font-mono text-indigo-700">
              {data?.latestVersion ? `v${data.latestVersion}` : '—'}
            </strong>
          </p>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', fr: 'Tous', ar: 'الكل', count: summary.totalDevices },
              { id: 'critical', fr: 'Critiques', ar: 'حرج', count: summary.criticalDevicesCount },
              { id: 'warning', fr: 'En attente', ar: 'معلّق', count: summary.warningDevicesCount },
              { id: 'outdated', fr: 'Obsolètes', ar: 'إصدار قديم', count: summary.outdatedDevicesCount },
              { id: 'healthy', fr: 'Sains', ar: 'سليم', count: summary.healthyDevicesCount },
            ] as Array<{ id: FilterTab; fr: string; ar: string; count: number }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterStatus(tab.id)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                filterStatus === tab.id
                  ? 'bg-sky-700 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {isAr ? tab.ar : tab.fr} ({tab.count})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isAr ? 'بحث بكود البائع أو الوكالة...' : 'Rechercher vendeur, agence, erreur...'}
              className="w-56 rounded-lg border border-slate-300 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-800 focus:border-sky-500 focus:bg-white focus:outline-none"
            />
          </div>

          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>{isAr ? 'تحديث تلقائي (60ث)' : 'Auto (60s)'}</span>
          </label>

          <button
            type="button"
            onClick={() => void fetchSyncHealth(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-800 disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث فوري' : 'Actualiser'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      {/* Sellers Fleet Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2 text-[11px] font-semibold text-slate-500">
          <span>
            {isAr ? 'حالة أجهزة البائعين في الميدان' : 'État de la Flotte Terminaux PDA Vendeurs'}
          </span>
          <span className="font-mono">
            {isAr ? 'المصدر:' : 'Source:'} {data?.source || '—'} ·{' '}
            {isAr ? 'آخر تحديث:' : 'MAJ:'} {formatDateTime(data?.fetchedAt, isAr)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100/80 text-[11px] font-bold text-slate-700">
                <th className="px-3 py-2.5">{isAr ? 'البائع / الوكالة' : 'Vendeur / Agence'}</th>
                <th className="px-3 py-2.5">{isAr ? 'الحالة' : 'Statut'}</th>
                <th className="px-3 py-2.5">{isAr ? 'الإصدار' : 'Version POS'}</th>
                <th className="px-3 py-2.5 text-center">{isAr ? 'معلّقة' : 'En attente'}</th>
                <th className="px-3 py-2.5 text-center">{isAr ? 'فاشلة' : 'Échecs'}</th>
                <th className="px-3 py-2.5">{isAr ? 'آخر نبضة / مزامنة' : 'Dernier Signal / Sync'}</th>
                <th className="px-3 py-2.5">{isAr ? 'آخر خطأ مزامنة' : 'Dernière Erreur'}</th>
                <th className="px-3 py-2.5 text-right">{isAr ? 'إجراءات سريعة' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                    {isAr ? 'جارٍ تحميل بيانات صحة المزامنة...' : 'Chargement des signaux de synchronisation...'}
                  </td>
                </tr>
              ) : filteredDevices.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center">
                    <p className="text-sm font-bold text-slate-700">
                      {isAr
                        ? 'لا توجد نبضات مزامنة مسجّلة حالياً'
                        : 'Aucun signal de synchronisation PDA enregistré pour le moment'}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {isAr
                        ? 'تُرسَل نبضة تلقائية من تطبيق salges-pos عند دخول البائع وعند كل مزامنة وكل 5 دقائق.'
                        : 'Chaque appareil salges-pos envoie automatiquement son état au démarrage, après synchronisation et toutes les 5 minutes.'}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredDevices.map((dev) => (
                  <tr
                    key={dev.seller_code}
                    className={`transition hover:bg-slate-50/90 ${
                      dev.status === 'critical'
                        ? 'bg-rose-50/35'
                        : dev.status === 'warning'
                          ? 'bg-amber-50/30'
                          : ''
                    }`}
                  >
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2">
                        {dev.is_online && !dev.isStale ? (
                          <Wifi className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        ) : (
                          <WifiOff className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                        )}
                        <div>
                          <div className="font-bold text-slate-900">
                            <span className="font-mono text-sky-700">{dev.seller_code}</span> ·{' '}
                            {dev.seller_name || dev.seller_code}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {dev.agency_code || '—'}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-1">
                        {renderStatusBadge(dev)}
                        {dev.isOutdated && dev.status !== 'outdated' && (
                          <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                            {isAr ? 'إصدار قديم' : 'Obsolète'}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-3 py-2.5 font-mono">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
                          dev.isOutdated
                            ? 'bg-indigo-100 text-indigo-800'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        v{dev.app_version || '—'}
                      </span>
                    </td>

                    <td className="px-3 py-2.5 text-center font-mono">
                      <span
                        className={`inline-block min-w-7 rounded-md px-2 py-0.5 font-bold ${
                          dev.pending_sales_count + dev.syncing_sales_count > 0
                            ? 'bg-amber-100 text-amber-800'
                            : 'text-slate-400'
                        }`}
                      >
                        {dev.pending_sales_count + dev.syncing_sales_count}
                      </span>
                    </td>

                    <td className="px-3 py-2.5 text-center font-mono">
                      <span
                        className={`inline-block min-w-7 rounded-md px-2 py-0.5 font-bold ${
                          dev.failed_sales_count > 0
                            ? 'bg-rose-100 text-rose-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {dev.failed_sales_count}
                      </span>
                    </td>

                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-800">
                        {formatRelativeMinutes(dev.minutesSinceHeartbeat, isAr)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {isAr ? 'نبضة:' : 'Signal:'} {formatDateTime(dev.last_heartbeat_at, isAr)}
                        {dev.last_sync_at ? (
                          <>
                            {' '}
                            · {isAr ? 'مزامنة:' : 'Sync:'} {formatDateTime(dev.last_sync_at, isAr)}
                          </>
                        ) : null}
                      </div>
                    </td>

                    <td className="max-w-xs px-3 py-2.5">
                      {dev.last_error ? (
                        <span
                          title={dev.last_error}
                          className="line-clamp-2 rounded bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700"
                        >
                          {dev.last_error}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>

                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSendTelegramAlert(dev)}
                          title={isAr ? 'إرسال تنبيه Telegram' : 'Envoyer alerte Telegram'}
                          className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
                        >
                          <BellRing className="h-3 w-3" />
                          <span>Telegram</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            router.push(
                              `/admin/comptabilite/cloture?seller=${encodeURIComponent(dev.seller_code)}`
                            )
                          }
                          title={isAr ? 'فتح الإغلاق المسائي للبائع' : 'Ouvrir clôture soir vendeur'}
                          className="inline-flex items-center gap-1 rounded-md border border-sky-300 bg-sky-50 px-2 py-1 text-[11px] font-bold text-sky-800 hover:bg-sky-100 cursor-pointer"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>{isAr ? 'الإغلاق' : 'Clôture'}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
