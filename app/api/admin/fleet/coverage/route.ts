import { NextResponse } from "next/server"
import { requireSellerSessionApi } from "@/lib/api/fleet-auth"
import { computeSectorCoverage } from "@/lib/fleet/fleet-tracking-engine"
import {
  extractLeadingCode,
  matchesAgencyFilter,
  parseValidCoordinate,
  type RawClientGeoInput,
} from "@/lib/fleet/fleet-map-presenter"
import { getCandidateFilePaths, readJsonSafely } from "@/lib/shared-paths"

export const runtime = "nodejs"

type ClientRow = {
  id: string
  code: string
  name: string | null
  sector: string | null
  agency_code: string | null
}

function parseDateParam(raw: string | null): Date | null {
  if (!raw) return null
  const trimmed = raw.trim()
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed)
  if (!match) return null
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  return Number.isFinite(date.getTime()) ? date : null
}

function resolveRange(url: URL) {
  const date = parseDateParam(url.searchParams.get("date"))
  const period = (url.searchParams.get("period") || "day").toLowerCase()
  const anchor = date ?? new Date()

  if (period === "week") {
    const start = new Date(anchor.getTime())
    start.setUTCDate(start.getUTCDate() - (anchor.getUTCDay() === 0 ? 6 : anchor.getUTCDay() - 1))
    const end = new Date(start.getTime())
    end.setUTCDate(end.getUTCDate() + 6)
    end.setUTCHours(23, 59, 59, 999)
    return { start, end, period: "week" as const }
  }

  if (period === "month") {
    const start = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), 1))
    const end = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth() + 1, 0, 23, 59, 59, 999))
    return { start, end, period: "month" as const }
  }

  const day = new Date(Date.UTC(anchor.getUTCFullYear(), anchor.getUTCMonth(), anchor.getUTCDate()))
  return { start: day, end: new Date(day.getTime() + 86400000 - 1), period: "day" as const }
}

export async function GET(request: Request) {
  try {
    const guard = await requireSellerSessionApi()
    if ("error" in guard) return guard.error
    const { supabase } = guard

    const url = new URL(request.url)
    const { start, end, period } = resolveRange(url)

    const agencyCode = url.searchParams.get("agencyCode")?.trim() || ""
    const agencyPrefix = extractLeadingCode(agencyCode)
    const maxSectors = Math.min(200, Math.max(1, Number(url.searchParams.get("maxSectors") || 200) || 200))

    let pingsQuery = supabase
      .from("vehicle_gps_pings")
      .select("client_code,recorded_at")
      .gte("recorded_at", start.toISOString())
      .lte("recorded_at", end.toISOString())
    if (agencyCode) {
      if (agencyPrefix && agencyPrefix !== agencyCode.toUpperCase()) {
        pingsQuery = pingsQuery.or(`agency_code.eq.${agencyCode},agency_code.eq.${agencyPrefix}`)
      } else {
        pingsQuery = pingsQuery.eq("agency_code", agencyCode)
      }
    }

    const [supabaseClientsRes, localCatalogClients, pingsRes] = await Promise.all([
      supabase
        .from("clients")
        .select("*")
        .limit(20000)
        .then(
          (res) => (res.error ? [] : (res.data ?? [])),
          () => []
        ),
      readJsonSafely<RawClientGeoInput[]>(
        getCandidateFilePaths("shared-clients-data.json", "lib/data/ms_access_clients.json"),
        []
      ),
      pingsQuery.limit(50000),
    ])

    const { data: pingRows, error: pingsError } = pingsRes
    if (pingsError) {
      return NextResponse.json(
        { success: false, error: "Unable to load GPS pings for coverage radar" },
        { status: 500 }
      )
    }

    const mergedByCode = new Map<
      string,
      ClientRow & { phone: string; latitude: number | null; longitude: number | null }
    >()
    const upsertRaw = (raw: RawClientGeoInput) => {
      const code = String(raw?.code ?? "").trim()
      if (!code) return
      const key = code.toUpperCase()
      const agency = String(raw.agency_code ?? raw.agence ?? raw.agency ?? raw.vendeur ?? "").trim()
      if (agencyCode && !matchesAgencyFilter(agency, agencyCode)) return
      const existing = mergedByCode.get(key)
      const coords = parseValidCoordinate(raw.latitude ?? raw.lat, raw.longitude ?? raw.lng)
      mergedByCode.set(key, {
        id: String(raw.id ?? existing?.id ?? code),
        code,
        name: String(raw.name ?? raw.nom ?? existing?.name ?? code).trim(),
        sector: String(raw.sector ?? raw.secteur ?? existing?.sector ?? "").trim() || null,
        agency_code: agency || existing?.agency_code || null,
        phone: String(raw.phone ?? raw.tel ?? existing?.phone ?? "").trim(),
        latitude: coords?.lat ?? existing?.latitude ?? null,
        longitude: coords?.lng ?? existing?.longitude ?? null,
      })
    }

    for (const local of Array.isArray(localCatalogClients) ? localCatalogClients : []) {
      upsertRaw(local)
    }
    for (const remote of Array.isArray(supabaseClientsRes) ? (supabaseClientsRes as RawClientGeoInput[]) : []) {
      upsertRaw(remote)
    }

    const clients = Array.from(mergedByCode.values())
    const visitedCodes = new Set<string>()
    for (const row of pingRows ?? []) {
      const code = row?.client_code
      if (typeof code === "string" && code.trim() !== "") {
        visitedCodes.add(code.trim())
        visitedCodes.add(code.trim().toUpperCase())
      }
    }

    const clientsForCoverage = clients.map((client) => ({
      code: String(client.code ?? ""),
      name: String(client.name ?? ""),
      sector: client.sector || "SANS SECTEUR",
    }))

    const computed = computeSectorCoverage(clientsForCoverage, visitedCodes)

    // Group unvisited client samples & GPS counts per sector
    const sectorMeta = new Map<
      string,
      {
        geolocated: number
        unvisitedSamples: Array<{
          code: string
          name: string
          phone: string
          hasGps: boolean
          latitude: number | null
          longitude: number | null
        }>
      }
    >()
    for (const c of clients) {
      const sec = c.sector || "SANS SECTEUR"
      let meta = sectorMeta.get(sec)
      if (!meta) {
        meta = { geolocated: 0, unvisitedSamples: [] }
        sectorMeta.set(sec, meta)
      }
      const hasGps = c.latitude !== null && c.longitude !== null
      if (hasGps) meta.geolocated++
      const isVisited = visitedCodes.has(c.code) || visitedCodes.has(c.code.toUpperCase())
      if (!isVisited && meta.unvisitedSamples.length < 40) {
        meta.unvisitedSamples.push({
          code: c.code,
          name: c.name || c.code,
          phone: c.phone,
          hasGps,
          latitude: c.latitude,
          longitude: c.longitude,
        })
      }
    }

    const sectors = Object.entries(computed.sectorCoverage)
      .map(([sector, value]) => {
        const percentage = value.percentage
        const severity = value.visitedClients === 0 ? "EMPTY" : percentage < 50 ? "LOW" : "OK"
        const meta = sectorMeta.get(sector)
        return {
          sector: sector || "SANS SECTEUR",
          totalClients: value.totalClients,
          visitedClients: value.visitedClients,
          unvisitedClients: Math.max(0, value.totalClients - value.visitedClients),
          geolocatedClients: meta?.geolocated ?? 0,
          unvisitedSamples: meta?.unvisitedSamples ?? [],
          percentage,
          severity,
          isEmpty: value.visitedClients === 0,
          isLate: value.visitedClients > 0 && percentage < 50,
        }
      })
      .sort((a, b) => {
        if (a.isEmpty !== b.isEmpty) return a.isEmpty ? -1 : 1
        if (a.isLate !== b.isLate) return a.isLate ? -1 : 1
        return a.percentage - b.percentage
      })
      .slice(0, maxSectors)

    const totalClients = clients.length
    const visitedClientsTotal = new Set(
      clients
        .filter((client) => visitedCodes.has(String(client.code)) || visitedCodes.has(String(client.code).toUpperCase()))
        .map((client) => String(client.code))
    ).size

    return NextResponse.json({
      success: true,
      source: "supabase",
      fetchedAt: new Date().toISOString(),
      range: {
        start: start.toISOString(),
        end: end.toISOString(),
        period,
        date: url.searchParams.get("date") || start.toISOString().slice(0, 10),
      },
      filters: { agencyCode },
      summary: {
        sectors: sectors.length,
        emptySectors: sectors.filter((sector) => sector.isEmpty).length,
        lateSectors: sectors.filter((sector) => sector.isLate).length,
        totalClients,
        visitedClients: visitedClientsTotal,
        coveragePercentage:
          totalClients > 0 ? Math.round((visitedClientsTotal / totalClients) * 100) : 0,
      },
      sectors,
      generatedAt: new Date().toISOString(),
    })
  } catch {
    return NextResponse.json(
      { success: false, error: "Unable to compute sector coverage" },
      { status: 500 }
    )
  }
}