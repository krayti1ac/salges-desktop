'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { TrendingUp, TrendingDown, AlertTriangle, ArrowRight } from 'lucide-react'
import type { TourneeProfitabilitySummary } from '@/lib/finance/tournee-profitability-engine'

interface CockpitProfitabilityResponse {
  success: boolean
  today?: { dateFrom: string; dateTo: string; summary: TourneeProfitabilitySummary }
  month?: { dateFrom: string; dateTo: string; summary: TourneeProfitabilitySummary }
}

function formatCompactDH(val: number): string {
  const safe = Number.isFinite(val) ? val : 0
  return `${safe.toLocaleString('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} DH`
}

export default function CockpitProfitabilityWidget({ isAr = false }: { isAr?: boolean }) {
  const [data, setData] = useState<CockpitProfitabilityResponse | null>(null)
  const [loading, setLoading] = useState<boolean>(true)

  useEffect(() => {
    let active = true
    const load = () => {
      fetch('/api/finance/tournee-profitability?mode=cockpit', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((json: CockpitProfitabilityResponse | null) => {
          if (active && json?.success) setData(json)
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoading(false)
        })
    }

    load()
    window.addEventListener('salges_pos_sales_updated', load)
    window.addEventListener('salges_clotures_updated', load)
    return () => {
      active = false
      window.removeEventListener('salges_pos_sales_updated', load)
      window.removeEventListener('salges_clotures_updated', load)
    }
  }, [])

  const todaySummary = data?.today?.summary
  const monthSummary = data?.month?.summary
  const primaryNet = monthSummary?.beneficeNet ?? 0
  const isLoss = primaryNet < 0
  const missingCount = monthSummary?.missingCostItemsCount ?? 0

  return (
    <Link
      href="/admin/finance/profitability"
      className={`rounded-xl border px-4 py-3 transition shadow-2xs flex flex-wrap items-center justify-between gap-3 group ${
        isLoss
          ? 'border-rose-300 bg-gradient-to-r from-rose-50 via-white to-amber-50/40 hover:border-rose-400'
          : 'border-emerald-200 bg-gradient-to-r from-emerald-50/80 via-white to-sky-50/60 hover:border-emerald-400'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 text-white shadow-xs ${
            isLoss ? 'bg-rose-600' : 'bg-emerald-600'
          }`}
        >
          {isLoss ? <TrendingDown className="h-5 w-5" /> : <TrendingUp className="h-5 w-5" />}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
              {isAr ? 'الربح الصافي للجولات — SALGES' : 'Rentabilité & Bénéfice Net — SALGES'}
            </span>
            {missingCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2 py-0.2 text-[10px] font-bold text-amber-800">
                <AlertTriangle className="h-2.5 w-2.5" />
                {missingCount} {isAr ? 'بدون سعر شراء' : "sans prix d'achat"}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 mt-0.5">
            <div className="text-sm font-black text-slate-900 font-mono">
              {isAr ? 'اليوم:' : "Aujourd'hui :"}{' '}
              <span className={(todaySummary?.beneficeNet ?? 0) < 0 ? 'text-rose-700' : 'text-emerald-700'}>
                {loading ? '...' : formatCompactDH(todaySummary?.beneficeNet ?? 0)}
              </span>
            </div>
            <div className="text-sm font-black text-slate-900 font-mono">
              {isAr ? 'هذا الشهر:' : 'Ce mois :'}{' '}
              <span className={isLoss ? 'text-rose-700' : 'text-emerald-700'}>
                {loading ? '...' : formatCompactDH(primaryNet)}
              </span>
              {!loading && monthSummary && (
                <span className="ml-1.5 text-[11px] font-bold text-slate-500">
                  ({monthSummary.tauxMargeNettePct.toFixed(1)}%)
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700 group-hover:translate-x-0.5 transition shrink-0">
        <span>{isAr ? 'التقرير التفصيلي للأرباح' : 'Rapport Rentabilité Détaillé'}</span>
        <ArrowRight className="h-4 w-4" />
      </div>
    </Link>
  )
}
