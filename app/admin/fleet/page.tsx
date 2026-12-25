"use client"

import React, { useCallback, useEffect, useMemo, useState } from "react"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { useLanguage } from "@/lib/context/LanguageContext"
import { getCurrentUserAgencies } from "@/lib/user-agencies"
import {
  MapPin,
  Radar,
  Truck,
  RefreshCw,
  Radio,
  Users,
  Route,
  ShieldCheck,
  AlertTriangle,
  Calendar,
  Compass,
} from "lucide-react"
import LiveReplayMap from "@/components/admin/fleet/LiveReplayMap"
import CoverageRadar from "@/components/admin/fleet/CoverageRadar"
import VehicleManager from "@/components/admin/fleet/VehicleManager"
import { classifySellerActivity } from "@/lib/fleet/fleet-map-presenter"
import type { TrackingFeed } from "@/components/admin/fleet/types"

type PeriodMode = "day" | "week" | "month"

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10)
}

export default function AdminFleetDashboardPage() {
  const { language } = useLanguage()
  const isAr = language === "ar"

  const agencies = getCurrentUserAgencies()
  const [activeTab, setActiveTab] = useState<string>("map")
  const [activeAgency, setActiveAgency] = useState<string>("ALL")
  const [activeSector, setActiveSector] = useState<string>("ALL")
  const [selectedDate, setSelectedDate] = useState<string>(() => todayIsoDate())
  const [period, setPeriod] = useState<PeriodMode>("day")
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true)
  const [data, setData] = useState<TrackingFeed | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [focusCoords, setFocusCoords] = useState<{ lat: number; lng: number; label?: string } | null>(null)

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true)
      setError(null)
      try {
        const params = new URLSearchParams()
        if (activeAgency && activeAgency !== "ALL") params.set("agencyCode", activeAgency)
        if (activeSector && activeSector !== "ALL") params.set("sector", activeSector)
        if (selectedDate) params.set("date", selectedDate)
        params.set("period", period)
        params.set("limit", "5000")

        const res = await fetch(`/api/admin/fleet/tracking?${params.toString()}`, { cache: "no-store" })
        const json = (await res.json()) as TrackingFeed
        if (!res.ok || !json.success) {
          throw new Error(json.error || "Failed to load tracking data")
        }
        setData(json)
      } catch {
        setError(
          isAr
            ? "تعذّر تحميل بيانات تتبع البائعين وتواجد الزبائن."
            : "Impossible de charger les données de suivi vendeurs et présence clients."
        )
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [activeAgency, activeSector, selectedDate, period, isAr]
  )

  useEffect(() => {
    void load(false)
  }, [load])

  useEffect(() => {
    if (!autoRefresh) return undefined
    const timer = window.setInterval(() => {
      void load(true)
    }, 15000)
    return () => window.clearInterval(timer)
  }, [autoRefresh, load])

  const onlineSellersCount = useMemo(() => {
    const routes = data?.routes ?? []
    const now = Date.now()
    return routes.filter((r) => classifySellerActivity(r.lastPing, now).status === "ONLINE").length
  }, [data])

  const presence = data?.clientPresenceSummary
  const sectors = data?.sectors ?? []

  const handleInspectSectorOnMap = useCallback(
    (sector: string, coords?: { lat: number; lng: number; label?: string }) => {
      setActiveSector(sector)
      setActiveTab("map")
      if (coords) {
        setFocusCoords({ ...coords })
      }
    },
    []
  )

  return (
    <div className="flex flex-col h-full overflow-y-auto bg-slate-50 p-2.5 sm:p-4 md:p-5 space-y-3 sm:space-y-4">
      {/* Header & Live Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:p-4 shadow-xs">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base sm:text-xl font-extrabold text-slate-900">
              {isAr
                ? "متابعة تحركات البائعين وتواجد الزبائن — الخريطة الحية"
                : "Suivi Déplacements Vendeurs & Présence Clients — Carte Live"}
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
              <Radio className={`h-3 w-3 ${autoRefresh ? "animate-pulse" : ""}`} />
              {isAr ? `${onlineSellersCount} متصل الآن` : `${onlineSellersCount} en ligne`}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {isAr
              ? "رصد مباشر لمسار الشاحنات والبائعين، مواقع الزبائن المزارين وغير المزارين، ودقة التواجد داخل النطاق الجغرافي"
              : "Suivi temps réel des tournées vendeurs, géolocalisation clients visités/non visités et contrôle geofencing"}
          </p>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Period Switcher */}
          <div className="inline-flex rounded-lg border border-slate-300 bg-slate-50 p-0.5 text-xs font-bold">
            {(
              [
                { id: "day", label: isAr ? "اليوم" : "Jour" },
                { id: "week", label: isAr ? "الأسبوع" : "Semaine" },
                { id: "month", label: isAr ? "الشهر" : "Mois" },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`rounded-md px-2.5 py-1 transition cursor-pointer ${
                  period === p.id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-white"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Date Picker */}
          <div className="relative flex items-center">
            <Calendar className="pointer-events-none absolute start-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white ps-8 pe-2.5 text-xs font-semibold text-slate-800"
            />
          </div>

          {/* Agency Filter */}
          <select
            value={activeAgency}
            onChange={(e) => {
              setActiveAgency(e.target.value)
              setActiveSector("ALL")
            }}
            className="h-9 min-w-[130px] flex-1 sm:flex-initial rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800"
          >
            <option value="ALL">{isAr ? "جميع الوكالات" : "Toutes les agences"}</option>
            {agencies.map((agency) => (
              <option key={agency} value={agency}>
                {agency}
              </option>
            ))}
          </select>

          {/* Sector Filter */}
          <select
            value={activeSector}
            onChange={(e) => setActiveSector(e.target.value)}
            className="h-9 min-w-[130px] flex-1 sm:flex-initial rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800"
          >
            <option value="ALL">
              {isAr ? `جميع القطاعات (${sectors.length})` : `Tous secteurs (${sectors.length})`}
            </option>
            {sectors.map((sec) => (
              <option key={sec} value={sec}>
                {sec}
              </option>
            ))}
          </select>

          {/* Auto-Refresh Toggle */}
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition cursor-pointer ${
              autoRefresh
                ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                : "border-slate-300 bg-white text-slate-600"
            }`}
            title={isAr ? "تحديث تلقائي كل 15 ثانية" : "Actualisation automatique toutes les 15s"}
          >
            <Radio className={`h-3.5 w-3.5 ${autoRefresh ? "animate-pulse text-emerald-600" : ""}`} />
            <span>{isAr ? "مباشر 15ث" : "Live 15s"}</span>
          </button>

          {/* Manual Refresh */}
          <button
            type="button"
            onClick={() => void load(false)}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 px-3 text-xs font-bold text-white shadow-xs cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>{isAr ? "تحديث" : "Actualiser"}</span>
          </button>
        </div>
      </div>

      {/* Operational KPI Strip (Sellers + Clients Presence) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>{isAr ? "البائعون النشطون" : "Vendeurs actifs"}</span>
            <Truck className="h-3.5 w-3.5 text-sky-600" />
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-extrabold text-slate-900">{data?.summary.sellers ?? 0}</span>
            <span className="text-[10px] font-bold text-emerald-700">
              ({onlineSellersCount} {isAr ? "مباشر" : "live"})
            </span>
          </div>
          <div className="text-[10px] text-slate-400">
            {data?.summary.pings ?? 0} {isAr ? "إشارة GPS" : "pings GPS"}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span>{isAr ? "المسافة والتوقفات" : "Distance & Arrêts"}</span>
            <Route className="h-3.5 w-3.5 text-indigo-600" />
          </div>
          <div className="mt-1 text-xl font-extrabold text-slate-900 font-mono">
            {data?.summary.totalDistanceKm ?? 0} <span className="text-xs font-sans font-semibold">km</span>
          </div>
          <div className="text-[10px] text-slate-400">
            {data?.summary.numStops ?? 0} {isAr ? "توقف مسجل" : "arrêts détectés"}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-800">
            <span>{isAr ? "زبائن تمت زيارتهم" : "Clients visités"}</span>
            <Users className="h-3.5 w-3.5 text-emerald-600" />
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-extrabold text-emerald-800">
              {(presence?.visitedInsideCount ?? 0) + (presence?.visitedOutsideCount ?? 0)}
            </span>
            <span className="text-xs font-bold text-emerald-700">({presence?.coverageRatePct ?? 0}%)</span>
          </div>
          <div className="text-[10px] text-emerald-700/80">
            {isAr ? "داخل النطاق:" : "Dans zone :"} {presence?.visitedInsideCount ?? 0}
          </div>
        </div>

        <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-semibold text-rose-800">
            <span>{isAr ? "زبائن غير مزارين" : "Clients non visités"}</span>
            <MapPin className="h-3.5 w-3.5 text-rose-600" />
          </div>
          <div className="mt-1 text-xl font-extrabold text-rose-800">
            {presence?.unvisitedCount ?? 0}
          </div>
          <div className="text-[10px] text-rose-700/80">
            {isAr ? "محددو الموقع GPS" : "géolocalisés à couvrir"}
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-semibold text-amber-800">
            <span>{isAr ? "دقة التواجد GPS" : "Conformité Geofence"}</span>
            {(presence?.visitedOutsideCount ?? 0) > 0 ? (
              <AlertTriangle className="h-3.5 w-3.5 text-orange-600" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            )}
          </div>
          <div className="mt-1 text-xl font-extrabold text-amber-900">
            {presence?.geofenceCompliancePct ?? 100}%
          </div>
          <div className="text-[10px] text-amber-800/80">
            {presence?.visitedOutsideCount ?? 0} {isAr ? "زيارة خارج النطاق" : "hors zone (>250m)"}
          </div>
        </div>

        <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-3 shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-semibold text-sky-800">
            <span>{isAr ? "خريطة الزبائن" : "Base GPS Clients"}</span>
            <Compass className="h-3.5 w-3.5 text-sky-600" />
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="text-xl font-extrabold text-sky-900">
              {presence?.geolocatedClients ?? 0}
            </span>
            <span className="text-xs text-sky-700">/ {presence?.totalClients ?? 0}</span>
          </div>
          <div className="text-[10px] text-sky-700/80">
            {presence?.missingGpsClients ?? 0} {isAr ? "بدون إحداثيات" : "sans GPS"}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs sm:text-sm text-red-700">
          {error}
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-1 flex-col gap-3">
        <TabsList className="flex w-full sm:grid sm:max-w-lg sm:grid-cols-3 bg-slate-200 p-1 overflow-x-auto no-scrollbar">
          <TabsTrigger value="map" className="flex items-center gap-1.5 sm:gap-2 text-xs shrink-0">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            {isAr ? "الخريطة الحية والمسار" : "Carte Live & Replay"}
          </TabsTrigger>
          <TabsTrigger value="coverage" className="flex items-center gap-1.5 sm:gap-2 text-xs shrink-0">
            <Radar className="h-3.5 w-3.5 shrink-0" />
            {isAr ? "رادار تغطية القطاعات" : "Radar Couverture"}
          </TabsTrigger>
          <TabsTrigger value="vehicles" className="flex items-center gap-1.5 sm:gap-2 text-xs shrink-0">
            <Truck className="h-3.5 w-3.5 shrink-0" />
            {isAr ? "المركبات و Traccar" : "Parc & Traccar"}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="map" className="flex-1 mt-0">
          <div className="rounded-xl border border-slate-200 bg-white p-2.5 sm:p-4 shadow-sm">
            <LiveReplayMap
              routes={data?.routes ?? []}
              clients={data?.clients ?? []}
              radiusM={data?.geofenceRadiusM ?? 250}
              isAr={isAr}
              loading={loading}
              focusClientCoords={focusCoords}
            />
          </div>
        </TabsContent>

        <TabsContent value="coverage" className="flex-1 mt-0">
          <CoverageRadar
            isAr={isAr}
            agencies={agencies}
            activeAgency={activeAgency}
            date={selectedDate}
            period={period}
            onAgencyChange={setActiveAgency}
            onInspectSectorOnMap={handleInspectSectorOnMap}
          />
        </TabsContent>

        <TabsContent value="vehicles" className="flex-1 mt-0">
          <VehicleManager isAr={isAr} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
