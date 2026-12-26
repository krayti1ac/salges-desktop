'use client'

import React, { useState, useEffect, useMemo, useCallback } from 'react'
import Link from 'next/link'
import {
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Download,
  RefreshCw,
  Calendar,
  Truck,
  MapPin,
  Users,
  Wallet,
  Building2,
  Percent,
  CheckCircle2,
  ShieldAlert,
  Filter,
  Package,
  Layers,
  Receipt,
  Clock,
  Search,
  Flame,
} from 'lucide-react'
import { toast } from 'sonner'
import { useLanguage } from '@/lib/context/LanguageContext'
import { getCurrentUserAgencies } from '@/lib/user-agencies'
import { useLiveVendeurs } from '@/lib/use-live-master-data'
import {
  exportProfitabilityToCsv,
  type AnyProfitabilityRow,
  type FamilyProfitabilityRow,
  type HourProfitabilityRow,
  type InvoiceProfitabilityRow,
  type ProductProfitabilityRow,
  type ProductProfitabilityStatus,
  type ProfitabilityCsvDimension,
  type ProfitabilityStatus,
  type TourneeProfitabilityReport,
} from '@/lib/finance/tournee-profitability-engine'

type PeriodPreset = 'today' | 'week' | 'month' | 'custom'
type DimensionTab = ProfitabilityCsvDimension

function formatDH(value: number): string {
  const safe = Number.isFinite(value) ? value : 0
  return `${safe.toLocaleString('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} DH`
}

function formatPct(value: number): string {
  const safe = Number.isFinite(value) ? value : 0
  return `${safe.toLocaleString('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`
}

function getDefaultDates(): { today: string; monthStart: string } {
  const now = new Date()
  const today = now.toISOString().slice(0, 10)
  return { today, monthStart: `${today.slice(0, 7)}-01` }
}

function StatusBadge({
  status,
  isAr,
}: {
  status: ProfitabilityStatus | ProductProfitabilityStatus
  isAr: boolean
}) {
  if (status === 'MISSING_COST') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 text-slate-700 border border-slate-300 px-2 py-0.5 text-[10px] font-extrabold">
        <AlertTriangle className="h-3 w-3 text-amber-600" />
        {isAr ? 'بدون سعر شراء' : 'MISSING_COST'}
      </span>
    )
  }
  if (status === 'LOSS') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 text-rose-800 border border-rose-300 px-2 py-0.5 text-[10px] font-extrabold">
        <TrendingDown className="h-3 w-3" />
        {isAr ? 'خاسرة' : 'LOSS'}
      </span>
    )
  }
  if (status === 'LOW_MARGIN') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 border border-amber-300 px-2 py-0.5 text-[10px] font-extrabold">
        <AlertTriangle className="h-3 w-3" />
        {isAr ? 'هامش منخفض' : 'LOW_MARGIN'}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 px-2 py-0.5 text-[10px] font-extrabold">
      <CheckCircle2 className="h-3 w-3" />
      {isAr ? 'مربحة' : 'HEALTHY'}
    </span>
  )
}

const ProductProfitabilityTable = React.memo(function ProductProfitabilityTable({
  rows,
  isAr,
}: {
  rows: ProductProfitabilityRow[]
  isAr: boolean
}) {
  return (
    <table className="w-full text-xs border-collapse">
      <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
        <tr>
          <th className="px-3 py-2.5 text-left font-bold">{isAr ? 'الصنف' : 'Produit / SKU'}</th>
          <th className="px-3 py-2.5 text-left font-bold">{isAr ? 'العائلة' : 'Famille'}</th>
          <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'الكمية' : 'Qté'}</th>
          <th className="px-3 py-2.5 text-right font-bold">CA Net</th>
          <th className="px-3 py-2.5 text-right font-bold">COGS</th>
          <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'الربح الإجمالي' : 'Marge Brute'}</th>
          <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'الهامش %' : 'Marge %'}</th>
          <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'متوسط البيع' : 'PV Moy.'}</th>
          <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'متوسط الشراء' : 'PA Moy.'}</th>
          <th className="px-3 py-2.5 text-center font-bold">{isAr ? 'الحالة' : 'Statut'}</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {rows.length === 0 ? (
          <tr>
            <td colSpan={10} className="px-4 py-10 text-center text-slate-400">
              {isAr ? 'لا توجد أصناف مطابقة للفلتر.' : 'Aucun produit correspondant sur cette période.'}
            </td>
          </tr>
        ) : (
          rows.map((row) => (
            <tr
              key={row.productCode}
              className={
                row.status === 'LOSS'
                  ? 'bg-rose-50/70 hover:bg-rose-50'
                  : row.status === 'LOW_MARGIN' || row.status === 'MISSING_COST'
                    ? 'bg-amber-50/50 hover:bg-amber-50'
                    : 'hover:bg-slate-50'
              }
            >
              <td className="px-3 py-2.5">
                <div className="font-bold text-slate-900">{row.designation}</div>
                <div className="text-[10px] font-mono text-slate-500">{row.productCode}</div>
              </td>
              <td className="px-3 py-2.5">
                <span className="inline-flex items-center rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                  {row.family}
                </span>
              </td>
              <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                {row.qtySold.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}
              </td>
              <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-800">
                {formatDH(row.caNet)}
              </td>
              <td className="px-3 py-2.5 text-right font-mono text-slate-600">
                {formatDH(row.cogs)}
              </td>
              <td
                className={`px-3 py-2.5 text-right font-mono font-black ${
                  row.grossProfit < 0
                    ? 'text-rose-700'
                    : row.status === 'LOW_MARGIN'
                      ? 'text-amber-800'
                      : 'text-emerald-700'
                }`}
              >
                {formatDH(row.grossProfit)}
              </td>
              <td className="px-3 py-2.5 text-right font-mono font-bold">
                {formatPct(row.marginPct)}
              </td>
              <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                {formatDH(row.avgSalePrice)}
              </td>
              <td className="px-3 py-2.5 text-right font-mono text-slate-500">
                {row.avgCostPrice > 0 ? formatDH(row.avgCostPrice) : '—'}
              </td>
              <td className="px-3 py-2.5 text-center">
                <StatusBadge status={row.status} isAr={isAr} />
              </td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  )
})

const FamilyProfitabilityTable = React.memo(function FamilyProfitabilityTable({
  rows,
  isAr,
}: {
  rows: FamilyProfitabilityRow[]
  isAr: boolean
}) {
  return (
    <table className="w-full text-xs border-collapse">
      <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
        <tr>
          <th className="px-3 py-2.5 text-left font-bold">{isAr ? 'العائلة / المجموعة' : 'Famille / Gamme'}</th>
          <th className="px-3 py-2.5 text-center font-bold">{isAr ? 'عدد الأصناف' : 'Produits'}</th>
          <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'الكمية المباعة' : 'Qté Vendue'}</th>
          <th className="px-3 py-2.5 text-right font-bold">CA Net</th>
          <th className="px-3 py-2.5 text-right font-bold">COGS</th>
          <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'الربح الإجمالي' : 'Marge Brute'}</th>
          <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'الهامش %' : 'Marge %'}</th>
          <th className="px-3 py-2.5 text-left font-bold min-w-[180px]">
            {isAr ? 'المساهمة في الربح %' : 'Contribution au Profit %'}
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {rows.length === 0 ? (
          <tr>
            <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
              {isAr ? 'لا توجد عائلات مسجلة في هذه الفترة.' : 'Aucune famille enregistrée sur cette période.'}
            </td>
          </tr>
        ) : (
          rows.map((row) => {
            const barWidth = Math.min(100, Math.max(0, Math.abs(row.shareOfProfitPct)))
            const isNegative = row.grossProfit < 0
            return (
              <tr key={row.family} className={isNegative ? 'bg-rose-50/60' : 'hover:bg-slate-50'}>
                <td className="px-3 py-2.5 font-extrabold text-slate-900">{row.family}</td>
                <td className="px-3 py-2.5 text-center font-mono text-slate-600">
                  {row.productsCount}
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                  {row.qtySold.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}
                </td>
                <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-800">
                  {formatDH(row.caNet)}
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-slate-600">
                  {formatDH(row.cogs)}
                </td>
                <td
                  className={`px-3 py-2.5 text-right font-mono font-black ${
                    isNegative ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {formatDH(row.grossProfit)}
                </td>
                <td className="px-3 py-2.5 text-right font-mono font-bold text-indigo-800">
                  {formatPct(row.marginPct)}
                </td>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden border border-slate-200/70">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isNegative ? 'bg-rose-500' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                    <span
                      className={`w-14 text-right font-mono text-[11px] font-bold ${
                        isNegative ? 'text-rose-700' : 'text-slate-700'
                      }`}
                    >
                      {formatPct(row.shareOfProfitPct)}
                    </span>
                  </div>
                </td>
              </tr>
            )
          })
        )}
      </tbody>
    </table>
  )
})

const InvoiceProfitabilityTable = React.memo(function InvoiceProfitabilityTable({
  rows,
  isAr,
}: {
  rows: InvoiceProfitabilityRow[]
  isAr: boolean
}) {
  return (
    <table className="w-full text-xs border-collapse">
      <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
        <tr>
          <th className="px-3 py-2.5 text-left font-bold">{isAr ? 'رقم الفاتورة / BL' : 'Réf. Facture / BL'}</th>
          <th className="px-3 py-2.5 text-left font-bold">{isAr ? 'التاريخ والوقت' : 'Date & Heure'}</th>
          <th className="px-3 py-2.5 text-left font-bold">{isAr ? 'البائع' : 'Vendeur'}</th>
          <th className="px-3 py-2.5 text-left font-bold">{isAr ? 'الزبون' : 'Client'}</th>
          <th className="px-3 py-2.5 text-center font-bold">{isAr ? 'النوع' : 'Type'}</th>
          <th className="px-3 py-2.5 text-right font-bold">CA Net</th>
          <th className="px-3 py-2.5 text-right font-bold">COGS</th>
          <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'الربح الإجمالي' : 'Marge Brute'}</th>
          <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'الهامش %' : 'Marge %'}</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {rows.length === 0 ? (
          <tr>
            <td colSpan={9} className="px-4 py-10 text-center text-slate-400">
              {isAr ? 'لا توجد فواتير أو مرتجعات في هذه الفترة.' : 'Aucune facture ni retour sur cette période.'}
            </td>
          </tr>
        ) : (
          rows.map((row, idx) => {
            const isReturn = row.type === 'RETURN'
            const isLoss = row.grossProfit < 0
            return (
              <tr
                key={`${row.type}-${row.invoiceRef}-${idx}`}
                className={
                  isReturn
                    ? 'bg-rose-50/80 hover:bg-rose-100/70'
                    : isLoss
                      ? 'bg-amber-50/50 hover:bg-amber-50'
                      : 'hover:bg-slate-50'
                }
              >
                <td className="px-3 py-2.5 font-mono font-bold text-slate-900">
                  {row.invoiceRef}
                </td>
                <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600">
                  <span>{row.date || '—'}</span>
                  <span className="ml-1.5 text-slate-400">{row.time}</span>
                </td>
                <td className="px-3 py-2.5 font-semibold text-slate-800">{row.sellerCode}</td>
                <td className="px-3 py-2.5 text-slate-700">{row.clientName}</td>
                <td className="px-3 py-2.5 text-center">
                  {isReturn ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 text-rose-800 border border-rose-300 px-2 py-0.5 text-[10px] font-extrabold">
                      {isAr ? 'مرتجع / أفر' : 'RETOUR'}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 text-sky-800 border border-sky-200 px-2 py-0.5 text-[10px] font-extrabold">
                      {isAr ? 'بيع' : 'VENTE'}
                    </span>
                  )}
                </td>
                <td
                  className={`px-3 py-2.5 text-right font-mono font-semibold ${
                    isReturn ? 'text-rose-700' : 'text-slate-800'
                  }`}
                >
                  {formatDH(row.caNet)}
                </td>
                <td
                  className={`px-3 py-2.5 text-right font-mono ${
                    row.cogs < 0 ? 'text-rose-600' : 'text-slate-600'
                  }`}
                >
                  {formatDH(row.cogs)}
                </td>
                <td
                  className={`px-3 py-2.5 text-right font-mono font-black ${
                    isReturn || isLoss ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {formatDH(row.grossProfit)}
                </td>
                <td
                  className={`px-3 py-2.5 text-right font-mono font-bold ${
                    row.marginPct < 0 ? 'text-rose-700' : 'text-slate-700'
                  }`}
                >
                  {formatPct(row.marginPct)}
                </td>
              </tr>
            )
          })
        )}
      </tbody>
    </table>
  )
})

const HourProfitabilityChart = React.memo(function HourProfitabilityChart({
  rows,
  isAr,
}: {
  rows: HourProfitabilityRow[]
  isAr: boolean
}) {
  const maxCa = useMemo(
    () => rows.reduce((m, r) => (r.caNet > m ? r.caNet : m), 0),
    [rows]
  )
  const activeHours = useMemo(
    () => rows.filter((r) => r.invoicesCount > 0 || r.caNet !== 0),
    [rows]
  )
  const peakRow = useMemo(() => rows.find((r) => r.isPeakHour) || null, [rows])

  if (activeHours.length === 0) {
    return (
      <div className="px-4 py-10 text-center text-xs text-slate-400">
        {isAr
          ? 'لا توجد بيانات توقيت بالساعات للفواتير المسجلة في هذه الفترة.'
          : 'Aucune donnée horaire disponible pour les factures de cette période.'}
      </div>
    )
  }

  return (
    <div className="p-4 space-y-3">
      {peakRow && (
        <div className="rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50/60 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-extrabold text-amber-900">
            <Flame className="h-4 w-4 text-orange-500" />
            <span>
              {isAr ? 'ساعة الذروة:' : 'Heure de pointe :'} {peakRow.hourLabel}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono text-[11px] text-amber-950">
            <span>
              {peakRow.invoicesCount} {isAr ? 'فاتورة' : 'factures'}
            </span>
            <span className="font-bold">CA: {formatDH(peakRow.caNet)}</span>
            <span className="font-bold text-emerald-700">
              {isAr ? 'ربح:' : 'Marge:'} {formatDH(peakRow.grossProfit)}
            </span>
            <span>
              {isAr ? 'متوسط الفاتورة:' : 'Ticket moy.:'} {formatDH(peakRow.avgTicket)}
            </span>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {rows.map((row) => {
          const pct = maxCa > 0 ? Math.max(0, Math.min(100, (row.caNet / maxCa) * 100)) : 0
          const isEmpty = row.invoicesCount === 0 && row.caNet === 0
          return (
            <div
              key={row.hourLabel}
              className={`rounded-lg border px-3 py-2 flex flex-wrap sm:flex-nowrap items-center gap-3 text-xs transition ${
                row.isPeakHour
                  ? 'border-orange-300 bg-orange-50/70'
                  : isEmpty
                    ? 'border-slate-100 bg-slate-50/40 opacity-55'
                    : 'border-slate-200/80 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="w-28 shrink-0 font-mono font-bold text-slate-800 flex items-center gap-1.5">
                <span>{row.hourLabel}</span>
                {row.isPeakHour && (
                  <Flame className="h-3.5 w-3.5 text-orange-500 shrink-0" />
                )}
              </div>

              <div className="flex-1 min-w-[140px]">
                <div className="h-4 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200/60">
                  <div
                    className={`h-full rounded-full transition-all ${
                      row.isPeakHour
                        ? 'bg-gradient-to-r from-orange-500 to-amber-500'
                        : row.caNet < 0
                          ? 'bg-rose-500'
                          : 'bg-sky-600'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 sm:gap-4 shrink-0 font-mono text-[11px]">
                <span className="w-16 text-right text-slate-600">
                  {row.invoicesCount} {isAr ? 'فات.' : 'BL'}
                </span>
                <span className="w-28 text-right font-bold text-slate-900">
                  {formatDH(row.caNet)}
                </span>
                <span
                  className={`w-28 text-right font-bold ${
                    row.grossProfit < 0 ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {formatDH(row.grossProfit)}
                </span>
                <span className="w-28 text-right text-slate-500">
                  {isAr ? 'متوسط:' : 'Moy:'} {formatDH(row.avgTicket)}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
})

export interface TourneeProfitabilityPanelProps {
  compact?: boolean
}

export default function TourneeProfitabilityPanel({
  compact = false,
}: TourneeProfitabilityPanelProps) {
  const { language } = useLanguage()
  const isAr = language === 'ar'
  const liveVendeurs = useLiveVendeurs()

  const defaults = useMemo(() => getDefaultDates(), [])
  const [period, setPeriod] = useState<PeriodPreset>('month')
  const [dateFrom, setDateFrom] = useState<string>(defaults.monthStart)
  const [dateTo, setDateTo] = useState<string>(defaults.today)
  const [selectedAgency, setSelectedAgency] = useState<string>('ALL')
  const [selectedSeller, setSelectedSeller] = useState<string>('ALL')
  const [activeTab, setActiveTab] = useState<DimensionTab>('seller')
  const [onlyErosionClients, setOnlyErosionClients] = useState<boolean>(false)
  const [productSearch, setProductSearch] = useState<string>('')
  const [onlyRiskyProducts, setOnlyRiskyProducts] = useState<boolean>(false)
  const [invoiceTypeFilter, setInvoiceTypeFilter] = useState<'ALL' | 'SALE' | 'RETURN'>('ALL')

  const [authorizedAgencies, setAuthorizedAgencies] = useState<string[]>([])
  const [report, setReport] = useState<TourneeProfitabilityReport | null>(null)
  const [metaRange, setMetaRange] = useState<{ dateFrom: string; dateTo: string }>({
    dateFrom: defaults.monthStart,
    dateTo: defaults.today,
  })
  const [loading, setLoading] = useState<boolean>(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Hydrate agencies dynamically from getCurrentUserAgencies() — zero hardcoded list
  useEffect(() => {
    const syncAgencies = () => {
      try {
        const list = getCurrentUserAgencies()
        setAuthorizedAgencies(Array.isArray(list) ? list : [])
      } catch {
        setAuthorizedAgencies([])
      }
    }
    syncAgencies()
    window.addEventListener('salges_agences_updated', syncAgencies)
    window.addEventListener('salges_user_agencies_updated', syncAgencies)
    window.addEventListener('storage', syncAgencies)
    return () => {
      window.removeEventListener('salges_agences_updated', syncAgencies)
      window.removeEventListener('salges_user_agencies_updated', syncAgencies)
      window.removeEventListener('storage', syncAgencies)
    }
  }, [])

  const fetchProfitability = useCallback(async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const qs = new URLSearchParams()
      qs.set('period', period)
      if (period === 'custom') {
        if (dateFrom) qs.set('dateFrom', dateFrom)
        if (dateTo) qs.set('dateTo', dateTo)
      }
      if (selectedAgency && selectedAgency !== 'ALL') {
        qs.set('agency', selectedAgency)
      }
      if (selectedSeller && selectedSeller !== 'ALL') {
        qs.set('seller', selectedSeller)
      }

      const res = await fetch(`/api/finance/tournee-profitability?${qs.toString()}`, {
        cache: 'no-store',
      })
      const json = await res.json()
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'Erreur chargement rentabilité')
      }
      setReport(json.report as TourneeProfitabilityReport)
      if (json.meta?.dateFrom && json.meta?.dateTo) {
        setMetaRange({ dateFrom: json.meta.dateFrom, dateTo: json.meta.dateTo })
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erreur chargement rapport'
      setErrorMsg(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }, [period, dateFrom, dateTo, selectedAgency, selectedSeller])

  useEffect(() => {
    fetchProfitability()
  }, [fetchProfitability])

  const sellerOptions = useMemo(() => {
    const byCode = new Map<string, string>()
    for (const v of liveVendeurs) {
      const code = String(v.code || '').trim()
      if (!code) continue
      byCode.set(code.toUpperCase(), v.displayLabel || `${code}:${v.nom}`)
    }
    for (const s of report?.bySeller || []) {
      const key = s.sellerCode.toUpperCase()
      if (!byCode.has(key)) {
        byCode.set(key, s.label)
      }
    }
    return Array.from(byCode.entries())
      .map(([code, label]) => ({ code, label }))
      .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))
  }, [liveVendeurs, report])

  const activeClientRows = useMemo(() => {
    const list = report?.byClient || []
    return onlyErosionClients ? list.filter((c) => c.marginErosionAlert) : list
  }, [report, onlyErosionClients])

  const activeProductRows = useMemo(() => {
    const list = report?.byProduct || []
    const q = productSearch.trim().toLowerCase()
    return list.filter((p) => {
      if (onlyRiskyProducts && p.status === 'HEALTHY') return false
      if (!q) return true
      return (
        p.productCode.toLowerCase().includes(q) ||
        p.designation.toLowerCase().includes(q) ||
        p.family.toLowerCase().includes(q)
      )
    })
  }, [report, productSearch, onlyRiskyProducts])

  const activeInvoiceRows = useMemo(() => {
    const list = report?.byInvoice || []
    if (invoiceTypeFilter === 'ALL') return list
    return list.filter((inv) => inv.type === invoiceTypeFilter)
  }, [report, invoiceTypeFilter])

  const handleExportCsv = () => {
    if (!report) return
    const rowsByTab: Record<DimensionTab, AnyProfitabilityRow[]> = {
      seller: report.bySeller || [],
      sector: report.bySector || [],
      client: activeClientRows,
      product: activeProductRows,
      family: report.byFamily || [],
      invoice: activeInvoiceRows,
      hour: report.byHour || [],
    }
    const suffixByTab: Record<DimensionTab, string> = {
      seller: 'vendeurs',
      sector: 'secteurs',
      client: 'clients',
      product: 'produits',
      family: 'familles',
      invoice: 'factures',
      hour: 'heures',
    }
    const rows = rowsByTab[activeTab]
    if (!rows.length) {
      toast.warning(isAr ? 'لا توجد بيانات للتصدير' : 'Aucune donnée à exporter')
      return
    }
    const csv = exportProfitabilityToCsv(rows, { dimension: activeTab })
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `SALGES_Rentabilite_${suffixByTab[activeTab]}_${metaRange.dateFrom}_${metaRange.dateTo}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    toast.success(
      isAr
        ? 'تم تصدير تقرير الربحية بصيغة CSV (Excel UTF-8 BOM)'
        : 'Export CSV (UTF-8 BOM pour Excel) téléchargé avec succès'
    )
  }

  const summary = report?.summary

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-4 font-sans text-slate-800">
      {/* Header Banner */}
      {!compact && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-emerald-600 to-sky-700 text-white flex items-center justify-center shadow-sm">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                  {isAr
                    ? 'تقرير الربح الصافي والربحية حسب الشاحنة والجولة والزبون'
                    : 'Rapport Rentabilité & Bénéfice Net par Tournée'}
                </h1>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  SALGES FINANCE
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {isAr
                  ? `تحليل حقيقي للربح الصافي: CA Net − كلفة الشراء − الشونج − مصاريف الجولة − العمولات (${metaRange.dateFrom} ← ${metaRange.dateTo})`
                  : `Bénéfice Net réel : CA Net − COGS − Change Net − Dépenses Route − Commissions (${metaRange.dateFrom} → ${metaRange.dateTo})`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchProfitability}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{isAr ? 'تحديث' : 'Actualiser'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{isAr ? 'تصدير CSV / Excel' : 'Exporter CSV / Excel'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        {/* Period Presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 mr-1">
            <Calendar className="h-3.5 w-3.5 text-sky-600" />
            {isAr ? 'الفترة:' : 'Période :'}
          </span>
          {(
            [
              { id: 'today', fr: "Aujourd'hui", ar: 'اليوم' },
              { id: 'week', fr: 'Semaine', ar: 'الأسبوع' },
              { id: 'month', fr: 'Mois', ar: 'الشهر' },
              { id: 'custom', fr: 'Personnalisée', ar: 'مخصصة' },
            ] as Array<{ id: PeriodPreset; fr: string; ar: string }>
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer border ${
                period === p.id
                  ? 'bg-[#0284c7] text-white border-[#0284c7] shadow-2xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {isAr ? p.ar : p.fr}
            </button>
          ))}

          {period === 'custom' && (
            <div className="flex items-center gap-1.5 ml-1">
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="h-7 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-800"
              />
              <span className="text-xs text-slate-400">→</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="h-7 rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-800"
              />
            </div>
          )}
        </div>

        {/* Agency & Seller Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5 text-slate-500" />
            <select
              aria-label={isAr ? 'الوكالة' : 'Agence'}
              value={selectedAgency}
              onChange={(e) => setSelectedAgency(e.target.value)}
              className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 max-w-[200px]"
            >
              <option value="ALL">
                {isAr ? 'كل الوكالات المصرح بها' : 'Toutes mes agences autorisées'}
              </option>
              {authorizedAgencies.map((ag) => (
                <option key={ag} value={ag}>
                  {ag}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <Truck className="h-3.5 w-3.5 text-slate-500" />
            <select
              aria-label={isAr ? 'البائع' : 'Vendeur'}
              value={selectedSeller}
              onChange={(e) => setSelectedSeller(e.target.value)}
              className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 max-w-[200px]"
            >
              <option value="ALL">{isAr ? 'كل البائعين / الشاحنات' : 'Tous les vendeurs / camions'}</option>
              {sellerOptions.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          {compact && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white transition cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* Missing Purchase Cost Alert Banner */}
      {summary && summary.missingCostItemsCount > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-950">
              <div className="font-extrabold flex items-center gap-2">
                <span>
                  {isAr
                    ? `تنبيه: ${summary.missingCostItemsCount} سطر بيع بدون سعر شراء مرجعي`
                    : `Alerte COGS : ${summary.missingCostItemsCount} ligne(s) sans prix d'achat de référence`}
                </span>
                <span className="rounded-full bg-amber-200/80 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-900">
                  {formatDH(summary.missingCostRevenue)} {isAr ? 'محايدة' : 'neutralisés'}
                </span>
              </div>
              <p className="text-[11px] text-amber-800 mt-0.5">
                {isAr
                  ? `تم تحييد رقم معاملات الأصناف الناقصة (${summary.missingCostSkus.slice(0, 6).join(', ')}) من الهامش الإجمالي حتى لا يُحسب ربح 100% بالخطأ.`
                  : `Le CA de ces articles (${summary.missingCostSkus.slice(0, 6).join(', ')}) est neutralisé dans la marge brute afin d'éviter un gonflement fictif du bénéfice à 100%.`}
              </p>
            </div>
          </div>
          <Link
            href="/admin/products/achats-stock"
            className="rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 text-[11px] font-bold transition shrink-0"
          >
            {isAr ? 'استكمال أسعار الشراء ←' : "Compléter les prix d'achat →"}
          </Link>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Top 5 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {/* 1. CA Net */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase">
            <span>{isAr ? 'رقم المعاملات الصافي' : 'CA Net'}</span>
            <Wallet className="h-4 w-4 text-sky-600" />
          </div>
          <div className="text-lg font-black text-slate-900 mt-1.5 font-mono">
            {formatDH(summary?.caNet ?? 0)}
          </div>
          <div className="text-[10px] text-slate-500 mt-1 space-x-1">
            <span>{isAr ? 'خام:' : 'Brut:'} {formatDH(summary?.venteBrute ?? 0)}</span>
            <span>·</span>
            <span className="text-rose-600">
              {isAr ? 'خصم/إرجاع:' : 'Rem/Av:'} -{formatDH((summary?.remises ?? 0) + (summary?.avoirs ?? 0))}
            </span>
          </div>
        </div>

        {/* 2. Marge Brute */}
        <div className="rounded-xl border border-indigo-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold text-indigo-700 uppercase">
            <span>{isAr ? 'الهامش الإجمالي' : 'Marge Brute'}</span>
            <TrendingUp className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="text-lg font-black text-indigo-950 mt-1.5 font-mono">
            {formatDH(summary?.margeBrute ?? 0)}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">
            COGS: <strong className="font-mono">{formatDH(summary?.cogs ?? 0)}</strong> ·{' '}
            <strong className="text-indigo-700">{formatPct(summary?.tauxMargeBrutePct ?? 0)}</strong>
          </div>
        </div>

        {/* 3. Coûts Opérationnels Terrain */}
        <div className="rounded-xl border border-amber-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold text-amber-800 uppercase">
            <span>{isAr ? 'التكاليف الميدانية' : 'Dépenses + Change + Comm.'}</span>
            <ShieldAlert className="h-4 w-4 text-amber-600" />
          </div>
          <div className="text-lg font-black text-amber-950 mt-1.5 font-mono">
            -{formatDH(summary?.totalCoutsOperationnels ?? 0)}
          </div>
          <div className="text-[10px] text-slate-500 mt-1 flex flex-wrap gap-x-2">
            <span>Chg: {formatDH(summary?.coutChangeNet ?? 0)}</span>
            <span>Rte: {formatDH(summary?.depensesRoute ?? 0)}</span>
            <span>Com: {formatDH(summary?.commissionsVendeur ?? 0)}</span>
          </div>
        </div>

        {/* 4. Bénéfice Net */}
        <div
          className={`rounded-xl border p-4 shadow-2xs ${
            (summary?.beneficeNet ?? 0) < 0
              ? 'border-rose-300 bg-rose-50/70'
              : (summary?.status ?? 'HEALTHY') === 'LOW_MARGIN'
                ? 'border-amber-300 bg-amber-50/70'
                : 'border-emerald-300 bg-emerald-50/70'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-700">
            <span>{isAr ? 'الربح الصافي' : 'Bénéfice Net'}</span>
            {(summary?.beneficeNet ?? 0) < 0 ? (
              <TrendingDown className="h-4 w-4 text-rose-600" />
            ) : (
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            )}
          </div>
          <div
            className={`text-lg font-black mt-1.5 font-mono ${
              (summary?.beneficeNet ?? 0) < 0
                ? 'text-rose-700'
                : (summary?.status ?? 'HEALTHY') === 'LOW_MARGIN'
                  ? 'text-amber-800'
                  : 'text-emerald-700'
            }`}
          >
            {formatDH(summary?.beneficeNet ?? 0)}
          </div>
          <div className="mt-1 flex items-center justify-between text-[10px]">
            <span className="text-slate-600">
              {summary?.salesCount ?? 0} {isAr ? 'فاتورة' : 'ventes'}
            </span>
            {summary && <StatusBadge status={summary.status} isAr={isAr} />}
          </div>
        </div>

        {/* 5. Taux Marge Nette % */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase">
            <span>{isAr ? 'نسبة الهامش الصافي' : 'Taux Marge Nette'}</span>
            <Percent className="h-4 w-4 text-sky-600" />
          </div>
          <div
            className={`text-lg font-black mt-1.5 font-mono ${
              (summary?.tauxMargeNettePct ?? 0) < 0
                ? 'text-rose-700'
                : (summary?.tauxMargeNettePct ?? 0) < 5
                  ? 'text-amber-700'
                  : 'text-emerald-700'
            }`}
          >
            {formatPct(summary?.tauxMargeNettePct ?? 0)}
          </div>
          <div className="text-[10px] text-slate-500 mt-1">
            {isAr
              ? `جولات خاسرة: ${summary?.lossSellersCount ?? 0} · هامش ضعيف: ${summary?.lowMarginSellersCount ?? 0}`
              : `Pert. : ${summary?.lossSellersCount ?? 0} · Faible : ${summary?.lowMarginSellersCount ?? 0} · Saines : ${summary?.healthySellersCount ?? 0}`}
          </div>
        </div>
      </div>

      {/* Dimension Tabs + Table Container */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                {
                  id: 'seller',
                  icon: Truck,
                  fr: `Par Vendeur / Camion (${report?.bySeller.length ?? 0})`,
                  ar: `حسب البائع / الشاحنة (${report?.bySeller.length ?? 0})`,
                },
                {
                  id: 'sector',
                  icon: MapPin,
                  fr: `Par Secteur (${report?.bySector.length ?? 0})`,
                  ar: `حسب القطاع / الجولة (${report?.bySector.length ?? 0})`,
                },
                {
                  id: 'client',
                  icon: Users,
                  fr: `Par Client (${report?.byClient.length ?? 0})`,
                  ar: `حسب الزبون (${report?.byClient.length ?? 0})`,
                },
                {
                  id: 'product',
                  icon: Package,
                  fr: `Par Produit (${report?.byProduct?.length ?? 0})`,
                  ar: `بالأصناف (${report?.byProduct?.length ?? 0})`,
                },
                {
                  id: 'family',
                  icon: Layers,
                  fr: `Par Famille (${report?.byFamily?.length ?? 0})`,
                  ar: `بالعائلات (${report?.byFamily?.length ?? 0})`,
                },
                {
                  id: 'invoice',
                  icon: Receipt,
                  fr: `Par Facture (${report?.byInvoice?.length ?? 0})`,
                  ar: `بالفواتير (${report?.byInvoice?.length ?? 0})`,
                },
                {
                  id: 'hour',
                  icon: Clock,
                  fr: 'Par Heure',
                  ar: 'ذروة الساعات',
                },
              ] as Array<{
                id: DimensionTab
                icon: React.ComponentType<{ className?: string }>
                fr: string
                ar: string
              }>
            ).map((tab) => {
              const Icon = tab.icon
              const active = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{isAr ? tab.ar : tab.fr}</span>
                </button>
              )
            })}
          </div>

          {activeTab === 'client' && (
            <button
              type="button"
              onClick={() => setOnlyErosionClients((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                onlyErosionClients
                  ? 'bg-rose-600 text-white border-rose-600'
                  : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
              }`}
            >
              <Filter className="h-3 w-3" />
              <span>
                {isAr
                  ? `زبائن تآكل الهامش فقط (${report?.marginErosionClients.length ?? 0})`
                  : `Alertes Érosion Marge / Change (${report?.marginErosionClients.length ?? 0})`}
              </span>
            </button>
          )}

          {activeTab === 'product' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder={isAr ? 'بحث بالكود أو الاسم أو العائلة...' : 'Rechercher code, nom, famille...'}
                  className="h-7 rounded-lg border border-slate-300 bg-white pl-8 pr-2.5 text-xs text-slate-800 w-52"
                />
              </div>
              <button
                type="button"
                onClick={() => setOnlyRiskyProducts((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                  onlyRiskyProducts
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
                }`}
              >
                <Filter className="h-3 w-3" />
                <span>
                  {isAr ? 'الخاسرة / هامش منخفض' : 'Perte / Faible Marge'}
                </span>
              </button>
            </div>
          )}

          {activeTab === 'invoice' && (
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'ALL', fr: 'Toutes', ar: 'الكل' },
                  { id: 'SALE', fr: 'Ventes', ar: 'المبيعات' },
                  { id: 'RETURN', fr: 'Retours / Avoirs', ar: 'المرتجعات' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setInvoiceTypeFilter(f.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border transition cursor-pointer ${
                    invoiceTypeFilter === f.id
                      ? f.id === 'RETURN'
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {isAr ? f.ar : f.fr}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Loading / Empty / Tables */}
        {loading ? (
          <div className="p-10 text-center text-xs text-slate-500">
            {isAr ? 'جاري احتساب الربح الصافي من المعطيات الحية...' : 'Calcul de la rentabilité nette en cours...'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            {activeTab === 'seller' && (
              <table className="w-full text-xs border-collapse">
                <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5 text-left font-bold">{isAr ? 'البائع / الشاحنة' : 'Vendeur / Camion'}</th>
                    <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'CA Net' : 'CA Net'}</th>
                    <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'كلفة الشراء' : 'COGS'}</th>
                    <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'الهامش الإجمالي' : 'Marge Brute'}</th>
                    <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'الشونج' : 'Change Net'}</th>
                    <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'مصاريف الجولة' : 'Dép. Route'}</th>
                    <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'العمولات' : 'Commissions'}</th>
                    <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'الربح الصافي' : 'Bénéfice Net'}</th>
                    <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'الهامش %' : 'Marge %'}</th>
                    <th className="px-3 py-2.5 text-center font-bold">{isAr ? 'الحالة' : 'Statut'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(report?.bySeller || []).length === 0 ? (
                    <tr>
                      <td colSpan={10} className="px-4 py-10 text-center text-slate-400">
                        {isAr
                          ? 'لا توجد مبيعات أو حركات مسجلة في الفترة المختارة.'
                          : 'Aucune vente ou tournée enregistrée sur la période sélectionnée.'}
                      </td>
                    </tr>
                  ) : (
                    (report?.bySeller || []).map((row) => (
                      <tr
                        key={row.key}
                        className={`transition ${
                          row.status === 'LOSS'
                            ? 'bg-rose-50/70 hover:bg-rose-50'
                            : row.status === 'LOW_MARGIN'
                              ? 'bg-amber-50/50 hover:bg-amber-50'
                              : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="px-3 py-2.5">
                          <div className="font-bold text-slate-900 flex items-center gap-1.5">
                            <span>{row.label}</span>
                            {row.missingCostItemsCount > 0 && (
                              <span
                                title={`${row.missingCostItemsCount} article(s) sans prix d'achat`}
                                className="inline-flex items-center gap-0.5 rounded bg-amber-100 border border-amber-300 px-1.5 py-0.2 text-[10px] font-bold text-amber-800"
                              >
                                <AlertTriangle className="h-2.5 w-2.5" />
                                {row.missingCostItemsCount}
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {row.salesCount} BL · {row.clientsCount} clients
                            {row.sectors.length > 0 ? ` · ${row.sectors.slice(0, 2).join(', ')}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-800">
                          {formatDH(row.caNet)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-600">
                          {formatDH(row.cogs)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold text-indigo-800">
                          {formatDH(row.margeBrute)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-rose-700">
                          {row.coutChangeNet > 0 ? `-${formatDH(row.coutChangeNet)}` : '0,00 DH'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-amber-800">
                          {row.depensesRoute > 0 ? `-${formatDH(row.depensesRoute)}` : '0,00 DH'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                          {row.commissionsVendeur > 0 ? `-${formatDH(row.commissionsVendeur)}` : '0,00 DH'}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-mono font-black ${
                            row.beneficeNet < 0
                              ? 'text-rose-700'
                              : row.status === 'LOW_MARGIN'
                                ? 'text-amber-800'
                                : 'text-emerald-700'
                          }`}
                        >
                          {formatDH(row.beneficeNet)}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-mono font-bold ${
                            row.tauxMargeNettePct < 0
                              ? 'text-rose-700'
                              : row.tauxMargeNettePct < 5
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }`}
                        >
                          {formatPct(row.tauxMargeNettePct)}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <StatusBadge status={row.status} isAr={isAr} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {activeTab === 'sector' && (
              <table className="w-full text-xs border-collapse">
                <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5 text-left font-bold">{isAr ? 'القطاع / الجولة' : 'Secteur / Tournée'}</th>
                    <th className="px-3 py-2.5 text-center font-bold">{isAr ? 'البائعون / الزبائن' : 'Vendeurs / Clients'}</th>
                    <th className="px-3 py-2.5 text-right font-bold">CA Net</th>
                    <th className="px-3 py-2.5 text-right font-bold">COGS</th>
                    <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'الهامش الإجمالي' : 'Marge Brute'}</th>
                    <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'التكاليف الميدانية' : 'Coûts Terrain'}</th>
                    <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'الربح الصافي' : 'Bénéfice Net'}</th>
                    <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'الهامش %' : 'Marge %'}</th>
                    <th className="px-3 py-2.5 text-center font-bold">{isAr ? 'الحالة' : 'Statut'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(report?.bySector || []).length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-10 text-center text-slate-400">
                        {isAr ? 'لا توجد قطاعات مسجلة في هذه الفترة.' : 'Aucun secteur sur la période sélectionnée.'}
                      </td>
                    </tr>
                  ) : (
                    (report?.bySector || []).map((row) => (
                      <tr
                        key={row.key}
                        className={
                          row.status === 'LOSS'
                            ? 'bg-rose-50/70'
                            : row.status === 'LOW_MARGIN'
                              ? 'bg-amber-50/50'
                              : 'hover:bg-slate-50'
                        }
                      >
                        <td className="px-3 py-2.5 font-bold text-slate-900">
                          {row.label}
                          {row.missingCostItemsCount > 0 && (
                            <span className="ml-1.5 inline-flex items-center gap-0.5 rounded bg-amber-100 border border-amber-300 px-1.5 py-0.2 text-[10px] font-bold text-amber-800">
                              <AlertTriangle className="h-2.5 w-2.5" />
                              {row.missingCostItemsCount}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono text-slate-600">
                          {row.sellersCount} / {row.clientsCount}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold">{formatDH(row.caNet)}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-600">{formatDH(row.cogs)}</td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold text-indigo-800">
                          {formatDH(row.margeBrute)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-amber-800">
                          -{formatDH(row.totalCoutsOperationnels)}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-mono font-black ${
                            row.beneficeNet < 0 ? 'text-rose-700' : 'text-emerald-700'
                          }`}
                        >
                          {formatDH(row.beneficeNet)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold">
                          {formatPct(row.tauxMargeNettePct)}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <StatusBadge status={row.status} isAr={isAr} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {activeTab === 'client' && (
              <table className="w-full text-xs border-collapse">
                <thead className="bg-slate-100 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5 text-left font-bold">{isAr ? 'الزبون' : 'Client'}</th>
                    <th className="px-3 py-2.5 text-left font-bold">{isAr ? 'البائع / القطاع' : 'Vendeur / Secteur'}</th>
                    <th className="px-3 py-2.5 text-right font-bold">CA Net</th>
                    <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'الخصومات %' : 'Remises'}</th>
                    <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'الشونج %' : 'Change Net'}</th>
                    <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'الهامش الإجمالي' : 'Marge Brute'}</th>
                    <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'الربح الصافي' : 'Bénéfice Net'}</th>
                    <th className="px-3 py-2.5 text-right font-bold">{isAr ? 'الهامش %' : 'Marge %'}</th>
                    <th className="px-3 py-2.5 text-center font-bold">{isAr ? 'التقييم' : 'Alerte / Statut'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeClientRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-10 text-center text-slate-400">
                        {isAr ? 'لا توجد معطيات زبائن مطابقة.' : 'Aucun client correspondant sur cette période.'}
                      </td>
                    </tr>
                  ) : (
                    activeClientRows.map((row) => (
                      <tr
                        key={row.key}
                        className={
                          row.status === 'LOSS'
                            ? 'bg-rose-50/70'
                            : row.marginErosionAlert
                              ? 'bg-amber-50/60'
                              : 'hover:bg-slate-50'
                        }
                      >
                        <td className="px-3 py-2.5">
                          <div className="font-bold text-slate-900">{row.label}</div>
                          {row.erosionReasons.length > 0 && (
                            <div className="text-[10px] font-semibold text-rose-700 mt-0.5">
                              ⚠ {row.erosionReasons.join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-[11px] text-slate-600">
                          <div className="font-semibold text-slate-800">{row.sellerCode}</div>
                          <div className="text-[10px] text-slate-500">{row.sectorName}</div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold">{formatDH(row.caNet)}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                          <div>{formatDH(row.remises)}</div>
                          <div className="text-[10px] text-slate-400">{formatPct(row.remiseRatioPct)}</div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-rose-700">
                          <div>{formatDH(row.coutChangeNet)}</div>
                          <div className="text-[10px] text-rose-500">{formatPct(row.changeRatioPct)}</div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-indigo-800 font-semibold">
                          {formatDH(row.margeBrute)}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right font-mono font-black ${
                            row.beneficeNet < 0 ? 'text-rose-700' : 'text-emerald-700'
                          }`}
                        >
                          {formatDH(row.beneficeNet)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold">
                          {formatPct(row.tauxMargeNettePct)}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <StatusBadge status={row.status} isAr={isAr} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {activeTab === 'product' && (
              <ProductProfitabilityTable rows={activeProductRows} isAr={isAr} />
            )}

            {activeTab === 'family' && (
              <FamilyProfitabilityTable rows={report?.byFamily || []} isAr={isAr} />
            )}

            {activeTab === 'invoice' && (
              <InvoiceProfitabilityTable rows={activeInvoiceRows} isAr={isAr} />
            )}

            {activeTab === 'hour' && (
              <HourProfitabilityChart rows={report?.byHour || []} isAr={isAr} />
            )}
          </div>
        )}
      </div>
    </div>
  )
}
