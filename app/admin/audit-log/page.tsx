'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  WifiOff,
} from 'lucide-react'
import { useLanguage } from '@/lib/context/LanguageContext'
import { getCurrentUserAgencies } from '@/lib/user-agencies'
import {
  buildAuditLogCsv,
  computeAuditLogSummary,
  DEFAULT_AUDIT_LOG_LIMIT,
  MAX_AUDIT_LOG_LIMIT,
  parseAuditLogSearchParams,
} from '@/lib/audit/field-audit-dashboard'
import type { AuditLogFilter, AuditLogKpiSummary } from '@/lib/audit/field-audit-dashboard'
import type { FieldAuditEvent } from '@/lib/audit/field-audit-engine'
import { AuditLogKpiCards } from '@/components/admin/audit/AuditLogKpiCards'
import { AuditLogFilters } from '@/components/admin/audit/AuditLogFilters'
import { AuditLogEventsTable } from '@/components/admin/audit/AuditLogEventsTable'
import { AuditLogDetailsModal } from '@/components/admin/audit/AuditLogDetailsModal'

interface AuditLogApiResponse {
  success: boolean
  source?: string
  fetchedAt?: string
  summary: AuditLogKpiSummary
  events: FieldAuditEvent[]
  error?: string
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

function downloadCsv(csv: string, isAr: boolean) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `field-audit-log-${new Date().toISOString().slice(0, 10)}.csv`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
  void isAr
}

export default function AuditLogPage() {
  const { language } = useLanguage()
  const isAr = language === 'ar'

  const [filters, setFilters] = useState<AuditLogFilter>(parseAuditLogSearchParams(new URLSearchParams()))
  const [events, setEvents] = useState<FieldAuditEvent[]>([])
  const [summary, setSummary] = useState<AuditLogKpiSummary>(computeAuditLogSummary([]))
  const [agencies, setAgencies] = useState<string[]>([])
  const [sellers, setSellers] = useState<string[]>([])
  const [selectedEvent, setSelectedEvent] = useState<FieldAuditEvent | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [meta, setMeta] = useState<{ source?: string; fetchedAt?: string }>({})

  const load = useCallback(
    async (manual = false) => {
      if (manual) setRefreshing(true)
      try {
        setError(null)
        const params = new URLSearchParams()
        if (filters.dateFrom) params.set('dateFrom', filters.dateFrom)
        if (filters.dateTo) params.set('dateTo', filters.dateTo)
        if (filters.sellerCode) params.set('sellerCode', filters.sellerCode)
        if (filters.agencyCode) params.set('agencyCode', filters.agencyCode)
        if (filters.actionType) params.set('actionType', filters.actionType)
        if (filters.severity) params.set('severity', filters.severity)
        if (filters.search) params.set('search', filters.search)
        params.set('limit', String(DEFAULT_AUDIT_LOG_LIMIT))

        const res = await fetch(`/api/admin/audit-log?${params.toString()}`, {
          cache: 'no-store',
        })
        const json = (await res.json()) as AuditLogApiResponse
        if (!res.ok || !json.success) {
          throw new Error(json.error || 'Failed to load audit log')
        }
        setEvents(json.events)
        setSummary(json.summary || computeAuditLogSummary(json.events))
        setSellers(
          Array.from(
            new Set(json.events.map((event) => event.seller_code).filter(Boolean)),
          ),
        )
        setMeta({ source: json.source, fetchedAt: json.fetchedAt })
      } catch {
        setError(
          isAr
            ? 'تعذّر تحميل سجل التدقيق. تحقّق من الاتصال وأعد المحاولة.'
            : 'Impossible de charger le journal d’audit. Vérifiez la connexion puis réessayez.',
        )
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [filters, isAr],
  )

  useEffect(() => {
    setAgencies(getCurrentUserAgencies())
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => void load(false), 150)
    return () => clearTimeout(timer)
  }, [load])

  const sellersOptions = useMemo(
    () => Array.from(new Set([...sellers, ...events.map((event) => event.seller_code).filter(Boolean)])),
    [sellers, events],
  )

  const resetFilters = useCallback(() => {
    setFilters(parseAuditLogSearchParams(new URLSearchParams()))
  }, [])

  const updateFilter = useCallback((next: AuditLogFilter) => setFilters(next), [])

  const handleExport = useCallback(async () => {
    setExporting(true)
    try {
      const params = new URLSearchParams()
      if (filters.dateFrom) params.set('dateFrom', filters.dateFrom)
      if (filters.dateTo) params.set('dateTo', filters.dateTo)
      if (filters.sellerCode) params.set('sellerCode', filters.sellerCode)
      if (filters.agencyCode) params.set('agencyCode', filters.agencyCode)
      if (filters.actionType) params.set('actionType', filters.actionType)
      if (filters.severity) params.set('severity', filters.severity)
      if (filters.search) params.set('search', filters.search)
      params.set('limit', String(MAX_AUDIT_LOG_LIMIT))
      const res = await fetch(`/api/admin/audit-log?${params.toString()}`, {
        cache: 'no-store',
      })
      const json = (await res.json()) as AuditLogApiResponse
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to export')
      }
      downloadCsv(buildAuditLogCsv(json.events), isAr)
    } catch {
      setError(
        isAr
          ? 'تعذّر تصدير CSV. تحقّق من الاتصال وأعد المحاولة.'
          : 'Impossible d’exporter le CSV. Vérifiez la connexion puis réessayez.',
      )
    } finally {
      setExporting(false)
    }
  }, [filters, isAr])

  return (
    <div className="space-y-4 p-1 sm:p-2" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-lg font-black text-slate-900">
              {isAr ? 'سجل التدقيق الميداني' : 'Journal d’audit terrain'}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              {isAr
                ? 'سجل العمليات، الحجوزات، الفواتير، وتعديلات البائعين مع المؤشرات الفورية.'
                : 'Opérations, ventes, paiements, clôtures et modifications vendeurs, avec indicateurs instantanés.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load(true)}
            disabled={refreshing}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {isAr ? 'تحديث' : 'Actualiser'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
          {error}
        </div>
      )}

      <AuditLogKpiCards summary={summary} isAr={isAr} />

      <AuditLogFilters
        filters={filters}
        agencies={agencies}
        sellers={sellersOptions}
        onChange={updateFilter}
        onExport={() => void handleExport()}
        onReset={resetFilters}
        isAr={isAr}
        exporting={exporting}
      />

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500">
            <WifiOff className="h-3.5 w-3.5 text-slate-400" />
            <span>
              {isAr ? 'سجل الأحداث' : 'Événements enregistrés'}
            </span>
            <span className="font-mono text-slate-700">
              {events.length} {isAr ? 'حدثاً معروضاً' : 'événements affichés'}
            </span>
          </div>
          <div className="text-[11px] text-slate-500">
            {meta.source ? (
              <>
                {isAr ? 'المصدر:' : 'Source:'} {meta.source} ·{' '}
              </>
            ) : null}
            {isAr ? 'آخر تحديث:' : 'MAJ:'} {formatDateTime(meta.fetchedAt, isAr)}
          </div>
        </div>

        {loading ? (
          <div className="px-4 py-12 text-center text-sm text-slate-500">
            {isAr ? 'جارٍ تحميل سجل التدقيق...' : 'Chargement du journal d’audit...'}
          </div>
        ) : (
          <AuditLogEventsTable events={events} onSelect={setSelectedEvent} isAr={isAr} />
        )}
      </div>

      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>
          {isAr
            ? `التصفيات الحالية: ${events.length} حدثاً. ${summary.offline} حدثاً أوفلاين.`
            : `Filtres actifs: ${events.length} événements. ${summary.offline} événement(s) hors ligne.`}
        </span>
        <button
          type="button"
          onClick={resetFilters}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 transition hover:bg-slate-50"
        >
          <RotateCcw className="h-3 w-3" />
          {isAr ? 'إعادة ضبط الفلاتر' : 'Réinitialiser les filtres'}
        </button>
      </div>

      <AuditLogDetailsModal
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        isAr={isAr}
      />
    </div>
  )
}