"use client"

import React, { useCallback, useEffect, useState } from "react"
import { AlertCircle, CheckCircle2, Search, Filter } from "lucide-react"

type SectorCoverageRow = {
  sector: string
  totalClients: number
  visitedClients: number
  unvisitedClients: number
  percentage: number
  severity: "EMPTY" | "LOW" | "OK"
  isEmpty: boolean
  isLate: boolean
}

type Props = {
  isAr: boolean
  agencies: string[]
  activeAgency: string
  onAgencyChange: (agencyCode: string) => void
}

export default function CoverageRadar({ isAr, agencies, activeAgency, onAgencyChange }: Props) {
  const [sectors, setSectors] = useState<SectorCoverageRow[]>([])
  const [summary, setSummary] = useState({
    sectors: 0,
    emptySectors: 0,
    lateSectors: 0,
    totalClients: 0,
    visitedClients: 0,
    coveragePercentage: 0,
  })
  const [search, setSearch] = useState("")
  const [filterSeverity, setFilterSeverity] = useState<"ALL" | "EMPTY" | "LOW">("ALL")
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (activeAgency && activeAgency !== "ALL") params.set("agencyCode", activeAgency)
      const res = await fetch(`/api/admin/fleet/coverage?${params.toString()}`, { cache: "no-store" })
      const json = await res.json()
      if (json.success) {
        setSectors(json.sectors ?? [])
        setSummary(json.summary ?? { sectors: 0, emptySectors: 0, lateSectors: 0, totalClients: 0, visitedClients: 0, coveragePercentage: 0 })
      }
    } finally {
      setLoading(false)
    }
  }, [activeAgency])

  useEffect(() => {
    void load()
  }, [load])

  const filtered = sectors.filter((row) => {
    if (filterSeverity === "EMPTY" && !row.isEmpty) return false
    if (filterSeverity === "LOW" && !row.isLate) return false
    if (search.trim()) {
      return row.sector.toLowerCase().includes(search.trim().toLowerCase())
    }
    return true
  })

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">{isAr ? "إجمالي القطاعات" : "Secteurs Totaux"}</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{summary.sectors}</div>
          <div className="mt-1 text-xs text-slate-500">
            {summary.visitedClients} / {summary.totalClients} {isAr ? "زبون تمت زيارته" : "clients visités"}
          </div>
        </div>

        <div className="rounded-xl border border-red-200 bg-red-50/50 p-4 shadow-sm">
          <div className="text-xs font-medium text-red-700">{isAr ? "قطاعات فارغة (0%)" : "Secteurs Vides (0%)"}</div>
          <div className="mt-1 text-2xl font-bold text-red-700">{summary.emptySectors}</div>
          <div className="mt-1 text-xs text-red-600">{isAr ? "تتطلب توجيهاً فورياً" : "Intervention requise"}</div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 shadow-sm">
          <div className="text-xs font-medium text-amber-700">{isAr ? "قطاعات متأخرة (<50%)" : "Secteurs en Retard (<50%)"}</div>
          <div className="mt-1 text-2xl font-bold text-amber-700">{summary.lateSectors}</div>
          <div className="mt-1 text-xs text-amber-600">{isAr ? "تغطية جزئية" : "Couverture partielle"}</div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-sm">
          <div className="text-xs font-medium text-emerald-700">{isAr ? "نسبة التغطية الكلية" : "Taux de Couverture"}</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">{summary.coveragePercentage}%</div>
          <div className="mt-1 text-xs text-emerald-600">{isAr ? "إجمالي التوزيع الميداني" : "Performance globale"}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? "بحث عن قطاع…" : "Filtrer par secteur…"}
            className="h-9 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm focus:border-slate-500 focus:outline-none"
          />
        </div>

        <select
          value={activeAgency}
          onChange={(e) => onAgencyChange(e.target.value)}
          className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm"
        >
          <option value="ALL">{isAr ? "جميع الوكالات" : "Toutes les agences"}</option>
          {agencies.map((agency) => (
            <option key={agency} value={agency}>
              {agency}
            </option>
          ))}
        </select>

        <div className="inline-flex rounded-md border border-slate-300 bg-white p-0.5">
          <button
            type="button"
            onClick={() => setFilterSeverity("ALL")}
            className={`h-8 rounded-sm px-3 text-xs font-medium ${
              filterSeverity === "ALL" ? "bg-slate-900 text-white" : "text-slate-600"
            }`}
          >
            {isAr ? "الكل" : "Tous"}
          </button>
          <button
            type="button"
            onClick={() => setFilterSeverity("EMPTY")}
            className={`h-8 rounded-sm px-3 text-xs font-medium ${
              filterSeverity === "EMPTY" ? "bg-red-600 text-white" : "text-slate-600"
            }`}
          >
            {isAr ? "فارغة" : "Vides"}
          </button>
          <button
            type="button"
            onClick={() => setFilterSeverity("LOW")}
            className={`h-8 rounded-sm px-3 text-xs font-medium ${
              filterSeverity === "LOW" ? "bg-amber-600 text-white" : "text-slate-600"
            }`}
          >
            {isAr ? "متأخرة" : "En retard"}
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs text-slate-600 uppercase border-b border-slate-200">
            <tr>
              <th className="px-4 py-3">{isAr ? "القطاع" : "Secteur"}</th>
              <th className="px-4 py-3">{isAr ? "إجمالي الزبائن" : "Clients Totaux"}</th>
              <th className="px-4 py-3">{isAr ? "المزارون" : "Visités"}</th>
              <th className="px-4 py-3">{isAr ? "غير المزارين" : "Non Visités"}</th>
              <th className="px-4 py-3">{isAr ? "نسبة التغطية" : "Couverture"}</th>
              <th className="px-4 py-3">{isAr ? "الحالة" : "Statut"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  {isAr ? "جارٍ التحميل…" : "Chargement…"}
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  {isAr ? "لا توجد قطاعات مطابقة." : "Aucun secteur correspondant."}
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr
                  key={row.sector}
                  className={
                    row.isEmpty
                      ? "bg-red-50/40"
                      : row.isLate
                      ? "bg-amber-50/30"
                      : "hover:bg-slate-50"
                  }
                >
                  <td className="px-4 py-3 font-semibold text-slate-900">{row.sector}</td>
                  <td className="px-4 py-3 font-mono">{row.totalClients}</td>
                  <td className="px-4 py-3 font-mono text-emerald-700">{row.visitedClients}</td>
                  <td className="px-4 py-3 font-mono text-red-700">{row.unvisitedClients}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full ${
                            row.isEmpty ? "bg-red-500" : row.isLate ? "bg-amber-500" : "bg-emerald-500"
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, row.percentage))}%` }}
                        />
                      </div>
                      <span className="font-mono text-xs font-semibold">{row.percentage}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {row.isEmpty ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-red-100 px-2 py-1 text-xs font-medium text-red-700">
                        <AlertCircle className="h-3.5 w-3.5" />
                        {isAr ? "فارغ (0%)" : "Vide (0%)"}
                      </span>
                    ) : row.isLate ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-1 text-xs font-medium text-amber-800">
                        <Filter className="h-3.5 w-3.5" />
                        {isAr ? "متأخر (<50%)" : "Retard (<50%)"}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-1 text-xs font-medium text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {isAr ? "جيد" : "Couvert"}
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}