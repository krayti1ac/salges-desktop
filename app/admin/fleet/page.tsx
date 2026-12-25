"use client"

import React, { useCallback, useEffect, useState } from "react"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { useLanguage } from "@/lib/context/LanguageContext"
import { getCurrentUserAgencies } from "@/lib/user-agencies"
import { MapPin, Radar, Truck, Settings } from "lucide-react"
import LiveReplayMap from "@/components/admin/fleet/LiveReplayMap"
import CoverageRadar from "@/components/admin/fleet/CoverageRadar"
import VehicleManager from "@/components/admin/fleet/VehicleManager"
import type { TrackingFeed } from "@/components/admin/fleet/types"

export default function AdminFleetDashboardPage() {
  const { language } = useLanguage()
  const isAr = language === 'ar'

  const agencies = getCurrentUserAgencies()
  const [activeAgency, setActiveAgency] = useState<string>("ALL")
  const [data, setData] = useState<TrackingFeed | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams()
      if (activeAgency && activeAgency !== "ALL") params.set("agencyCode", activeAgency)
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
          ? "تعذّر تحميل بيانات التتبع والخرائط."
          : "Impossible de charger les données de suivi et de cartographie."
      )
    } finally {
      setLoading(false)
    }
  }, [activeAgency, isAr])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="flex flex-col h-full overflow-y-auto bg-slate-50 p-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {isAr ? "لوحة تتبع المركبات والخرائط الحية" : "Tableau de Flotte & GPS Live"}
          </h1>
          <p className="text-xs text-slate-500">
            {isAr
              ? "متابعة الموقع المباشر، مسار اليوم ورادار التغطية بالقطاعات وإدارة المركبات"
              : "Suivi en direct, parcours journée, radar de couverture par secteurs & administration"}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={activeAgency}
            onChange={(e) => setActiveAgency(e.target.value)}
            className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm"
          >
            <option value="ALL">{isAr ? "جميع الوكالات" : "Toutes les agences"}</option>
            {agencies.map((agency) => (
              <option key={agency} value={agency}>
                {agency}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-slate-900 px-4 text-xs font-medium text-white shadow-sm"
          >
            {isAr ? "تحديث" : "Actualiser"}
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <Tabs defaultValue="map" className="flex flex-1 flex-col gap-4">
        <TabsList className="grid w-full max-w-md grid-cols-3 bg-slate-200 p-1">
          <TabsTrigger value="map" className="flex items-center gap-2 text-xs">
            <MapPin className="h-3.5 w-3.5" />
            {isAr ? "خريطة التتبع الحية" : "Live & Replay"}
          </TabsTrigger>
          <TabsTrigger value="coverage" className="flex items-center gap-2 text-xs">
            <Radar className="h-3.5 w-3.5" />
            {isAr ? "رادار التغطية" : "Couverture Secteurs"}
          </TabsTrigger>
          <TabsTrigger value="vehicles" className="flex items-center gap-2 text-xs">
            <Truck className="h-3.5 w-3.5" />
            {isAr ? "المركبات و Traccar" : "Parc & Traccar"}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="map" className="flex-1">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <LiveReplayMap
              routes={data?.routes ?? []}
              radiusM={data?.geofenceRadiusM ?? 250}
              isAr={isAr}
              loading={loading}
            />
          </div>
        </TabsContent>

        <TabsContent value="coverage" className="flex-1">
          <CoverageRadar
            isAr={isAr}
            agencies={agencies}
            activeAgency={activeAgency}
            onAgencyChange={setActiveAgency}
          />
        </TabsContent>

        <TabsContent value="vehicles" className="flex-1">
          <VehicleManager isAr={isAr} />
        </TabsContent>
      </Tabs>
    </div>
  )
}