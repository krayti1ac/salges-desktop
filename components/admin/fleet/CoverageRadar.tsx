"use client"

import React, { useCallback, useEffect, useState } from "react"
import {
  AlertCircle,
  CheckCircle2,
  Search,
  Filter,
  ChevronDown,
  ChevronRight,
  MapPin,
  Phone,
} from "lucide-react"

type UnvisitedClientSample = {
  code: string
  name: string
  phone: string
  hasGps: boolean
  latitude: number | null
  longitude: number | null
}

type SectorCoverageRow = {
  sector: string
  totalClients: number
  visitedClients: number
  unvisitedClients: number
  geolocatedClients?: number
  unvisitedSamples?: UnvisitedClientSample[]
  percentage: number
  severity: "EMPTY" | "LOW" | "OK"
  isEmpty: boolean
  isLate: boolean
}

type Props = {
  isAr: boolean
  agencies: string[]
  activeAgency: string
  date?: string
  period?: "day" | "week" | "month"
  onAgencyChange: (agencyCode: string) => void
  onInspectSectorOnMap?: (
    sector: string,
    coords?: { lat: number; lng: number; label?: string }
  ) => void
}

export default function CoverageRadar({
  isAr,
  agencies,
  activeAgency,
  date,
  period = "day",
  onAgencyChange,
  onInspectSectorOnMap,
}: Props) {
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
  const [expandedSector, setExpandedSector] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (activeAgency && activeAgency !== "ALL") params.set("agencyCode", activeAgency)
      if (date) params.set("date", date)
      if (period) params.set("period", period)
      const res = await fetch(`/api/admin/fleet/coverage?${params.toString()}`, { cache: "no-store" })
      const json = await res.json()
      if (json.success) {
        setSectors(json.sectors ?? [])
        setSummary(
          json.summary ?? {
            sectors: 0,
            emptySectors: 0,
            lateSectors: 0,
            totalClients: 0,
            visitedClients: 0,
            coveragePercentage: 0,
          }
        )
      }
    } finally {
      setLoading(false)
    }
  }, [activeAgency, date, period])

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
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <div className="text-xs font-medium text-slate-500">
            {isAr ? "إجمالي القطاعات" : "Secteurs Totaux"}
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{summary.sectors}</div>
          <div className="mt-1 text-xs text-slate-500">
            {summary.visitedClients} / {summary.totalClients}{" "}
            {isAr ? "زبون تمت زيارته" : "clients visités"}
          </div>
        </div>

        <div className="rounded-xl border border-red-200 bg-red-50/50 p-3.5 shadow-sm">
          <div className="text-xs font-medium text-red-700">
            {isAr ? "قطاعات فارغة (0%)" : "Secteurs Vides (0%)"}
          </div>
          <div className="mt-1 text-2xl font-bold text-red-700">{summary.emptySectors}</div>
          <div className="mt-1 text-xs text-red-600">
            {isAr ? "تتطلب توجيهاً فورياً" : "Intervention requise"}
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 shadow-sm">
          <div className="text-xs font-medium text-amber-700">
            {isAr ? "قطاعات متأخرة (<50%)" : "Secteurs en Retard (<50%)"}
          </div>
          <div className="mt-1 text-2xl font-bold text-amber-700">{summary.lateSectors}</div>
          <div className="mt-1 text-xs text-amber-600">
            {isAr ? "تغطية جزئية" : "Couverture partielle"}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 shadow-sm">
          <div className="text-xs font-medium text-emerald-700">
            {isAr ? "نسبة التغطية الكلية" : "Taux de Couverture"}
          </div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">{summary.coveragePercentage}%</div>
          <div className="mt-1 text-xs text-emerald-600">
            {isAr ? "إجمالي التوزيع الميداني" : "Performance globale"}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search
            className={`absolute ${isAr ? "right-3" : "left-3"} top-2.5 h-4 w-4 text-slate-400`}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? "بحث عن قطاع…" : "Filtrer par secteur…"}
            className={`h-9 w-full rounded-lg border border-slate-300 bg-white ${
              isAr ? "pr-9 pl-3" : "pl-9 pr-3"
            } text-xs sm:text-sm focus:border-slate-500 focus:outline-none`}
          />
        </div>

        <select
          value={activeAgency}
          onChange={(e) => onAgencyChange(e.target.value)}
          className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs sm:text-sm"
        >
          <option value="ALL">{isAr ? "جميع الوكالات" : "Toutes les agences"}</option>
          {agencies.map((agency) => (
            <option key={agency} value={agency}>
              {agency}
            </option>
          ))}
        </select>

        <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
          <button
            type="button"
            onClick={() => setFilterSeverity("ALL")}
            className={`h-8 rounded-md px-3 text-xs font-medium cursor-pointer ${
              filterSeverity === "ALL" ? "bg-slate-900 text-white" : "text-slate-600"
            }`}
          >
            {isAr ? "الكل" : "Tous"}
          </button>
          <button
            type="button"
            onClick={() => setFilterSeverity("EMPTY")}
            className={`h-8 rounded-md px-3 text-xs font-medium cursor-pointer ${
              filterSeverity === "EMPTY" ? "bg-red-600 text-white" : "text-slate-600"
            }`}
          >
            {isAr ? "فارغة" : "Vides"}
          </button>
          <button
            type="button"
            onClick={() => setFilterSeverity("LOW")}
            className={`h-8 rounded-md px-3 text-xs font-medium cursor-pointer ${
              filterSeverity === "LOW" ? "bg-amber-600 text-white" : "text-slate-600"
            }`}
          >
            {isAr ? "متأخرة" : "En retard"}
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-[700px] w-full text-start text-xs sm:text-sm">
          <thead className="bg-slate-50 text-xs text-slate-600 uppercase border-b border-slate-200">
            <tr>
              <th className="px-3 py-3">{isAr ? "القطاع" : "Secteur"}</th>
              <th className="px-3 py-3">{isAr ? "الزبائن (GPS)" : "Clients (GPS)"}</th>
              <th className="px-3 py-3">{isAr ? "المزارون" : "Visités"}</th>
              <th className="px-3 py-3">{isAr ? "غير المزارين" : "Non Visités"}</th>
              <th className="px-3 py-3">{isAr ? "نسبة التغطية" : "Couverture"}</th>
              <th className="px-3 py-3">{isAr ? "الحالة" : "Statut"}</th>
              <th className="px-3 py-3 text-end">{isAr ? "إجراء" : "Action"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  {isAr ? "جارٍ التحميل…" : "Chargement…"}
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  {isAr ? "لا توجد قطاعات مطابقة." : "Aucun secteur correspondant."}
                </td>
              </tr>
            ) : (
              filtered.map((row) => {
                const isExpanded = expandedSector === row.sector
                const samples = row.unvisitedSamples ?? []
                return (
                  <React.Fragment key={row.sector}>
                    <tr
                      onClick={() => setExpandedSector(isExpanded ? null : row.sector)}
                      className={`cursor-pointer transition ${
                        row.isEmpty
                          ? "bg-red-50/40 hover:bg-red-50/70"
                          : row.isLate
                          ? "bg-amber-50/30 hover:bg-amber-50/60"
                          : "hover:bg-slate-50"
                      }`}
                    >
                      <td className="px-3 py-2.5 font-semibold text-slate-900">
                        <div className="flex items-center gap-1.5">
                          {isExpanded ? (
                            <ChevronDown className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                          ) : (
                            <ChevronRight
                              className={`h-3.5 w-3.5 text-slate-400 shrink-0 ${isAr ? "rotate-180" : ""}`}
                            />
                          )}
                          <span>{row.sector}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-mono">
                        {row.totalClients}{" "}
                        {typeof row.geolocatedClients === "number" && (
                          <span className="text-[11px] text-slate-400">({row.geolocatedClients} GPS)</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-emerald-700 font-bold">
                        {row.visitedClients}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-red-700 font-bold">
                        {row.unvisitedClients}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full ${
                                row.isEmpty
                                  ? "bg-red-500"
                                  : row.isLate
                                  ? "bg-amber-500"
                                  : "bg-emerald-500"
                              }`}
                              style={{ width: `${Math.min(100, Math.max(0, row.percentage))}%` }}
                            />
                          </div>
                          <span className="font-mono text-xs font-semibold">{row.percentage}%</span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        {row.isEmpty ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                            <AlertCircle className="h-3.5 w-3.5" />
                            {isAr ? "فارغ (0%)" : "Vide (0%)"}
                          </span>
                        ) : row.isLate ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                            <Filter className="h-3.5 w-3.5" />
                            {isAr ? "متأخر (<50%)" : "Retard (<50%)"}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {isAr ? "جيد" : "Couvert"}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-end">
                        {onInspectSectorOnMap && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              onInspectSectorOnMap(row.sector)
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 px-2.5 py-1 text-[11px] font-bold text-sky-800 cursor-pointer"
                          >
                            <MapPin className="h-3 w-3" />
                            <span>{isAr ? "على الخريطة" : "Sur la carte"}</span>
                          </button>
                        )}
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="bg-slate-50/80">
                        <td colSpan={7} className="px-4 py-3">
                          <div className="text-xs font-bold text-slate-700 mb-2">
                            {isAr
                              ? `الزبائن غير المزارين في قطاع "${row.sector}" (${samples.length} من ${row.unvisitedClients})`
                              : `Clients non visités dans « ${row.sector} » (${samples.length} sur ${row.unvisitedClients})`}
                          </div>
                          {samples.length === 0 ? (
                            <div className="text-xs text-emerald-700 font-semibold">
                              {isAr
                                ? "تمت زيارة جميع الزبائن في هذا القطاع."
                                : "Tous les clients de ce secteur ont été visités."}
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                              {samples.map((c) => (
                                <div
                                  key={c.code}
                                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
                                >
                                  <div className="min-w-0">
                                    <div className="font-bold text-slate-900 truncate">{c.name}</div>
                                    <div className="text-[10px] font-mono text-slate-500">
                                      #{c.code} · {c.hasGps ? "GPS ✓" : isAr ? "بدون GPS" : "Sans GPS"}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    {c.phone && (
                                      <a
                                        href={`tel:${c.phone}`}
                                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                        title={c.phone}
                                      >
                                        <Phone className="h-3.5 w-3.5" />
                                      </a>
                                    )}
                                    {c.hasGps &&
                                      c.latitude !== null &&
                                      c.longitude !== null &&
                                      onInspectSectorOnMap && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onInspectSectorOnMap(row.sector, {
                                              lat: c.latitude!,
                                              lng: c.longitude!,
                                              label: c.name,
                                            })
                                          }
                                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
                                          title={isAr ? "تحديد على الخريطة" : "Localiser sur la carte"}
                                        >
                                          <MapPin className="h-3.5 w-3.5" />
                                        </button>
                                      )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
