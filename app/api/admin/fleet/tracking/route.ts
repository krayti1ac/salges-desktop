import { NextResponse } from "next/server"
import { requireSellerSessionApi } from "@/lib/api/fleet-auth"
import {
  computeDailyTrackStats,
  evaluateGeofence,
  haversineDistanceMeters,
  NADOR_DEPOT_COORDS,
  DEFAULT_GEOFENCE_RADIUS_M,
} from "@/lib/fleet/fleet-tracking-engine"
import {
  extractLeadingCode,
  matchClientsWithTracking,
  parseValidCoordinate,
  type RawClientGeoInput,
} from "@/lib/fleet/fleet-map-presenter"
import { getCandidateFilePaths, readJsonSafely } from "@/lib/shared-paths"

export const runtime = "nodejs"

type Ping = {
  id: string
  seller_code: string
  seller_name: string | null
  vehicle_id: string | null
  agency_code: string | null
  event_type: string
  latitude: number
  longitude: number
  accuracy_m?: number | null
  speed_kmh?: number | null
  client_code?: string | null
  client_name?: string | null
  geofence_distance_m: number | null
  geofence_status: "INSIDE" | "OUTSIDE" | "UNKNOWN"
  source: "PDA" | "TRACCAR"
  is_offline: boolean
  recorded_at: string
}

type Aggregates = {
  totalDistanceKm: number
  numStops: number
  geofenceCrossings: number
  firstPing: string
  lastPing: string
}

const GEOFENCE_EVENTS = new Set(["SALE", "VISIT", "PAYMENT", "CLIENT_POINTAGE"])

function startOfDay(value: Date): Date {
  const d = new Date(value.getTime())
  d.setUTCHours(0, 0, 0, 0)
  return d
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
  const anchor = date ?? startOfDay(new Date())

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

  return { start: anchor, end: new Date(anchor.getTime() + 86400000 - 1), period: "day" as const }
}

function computeRouteStats(pings: Ping[]): Aggregates {
  if (pings.length === 0) {
    return {
      totalDistanceKm: 0,
      numStops: 0,
      geofenceCrossings: 0,
      firstPing: "",
      lastPing: "",
    }
  }

  const sorted = [...pings].sort((a, b) => a.recorded_at.localeCompare(b.recorded_at))
  const { totalDistanceKm, numStops } = computeDailyTrackStats(
    sorted.map((ping) => ({
      latitude: ping.latitude,
      longitude: ping.longitude,
      recorded_at: ping.recorded_at,
    }))
  )

  let geofenceCrossings = 0
  let previousStatus: "INSIDE" | "OUTSIDE" | "UNKNOWN" = "UNKNOWN"
  for (const ping of sorted) {
    const status = ping.geofence_status ?? "UNKNOWN"
    if (previousStatus !== "UNKNOWN" && previousStatus !== status) {
      geofenceCrossings++
    }
    previousStatus = status
  }

  return {
    totalDistanceKm,
    numStops,
    geofenceCrossings,
    firstPing: sorted[0].recorded_at,
    lastPing: sorted[sorted.length - 1].recorded_at,
  }
}

function latestPositionPerSeller(pings: Ping[]): Record<string, Ping> {
  const latest: Record<string, Ping> = {}
  for (const ping of pings) {
    const key = `${ping.seller_code}||${ping.vehicle_id ?? "none"}`
    const existing = latest[key]
    if (!existing || ping.recorded_at.localeCompare(existing.recorded_at) > 0) {
      latest[key] = ping
    }
  }
  return latest
}

function buildRoutes(pings: Ping[]): Array<Record<string, unknown>> {
  const grouped = new Map<string, Ping[]>()
  for (const ping of pings) {
    const key = `${ping.seller_code}||${ping.vehicle_id ?? "none"}`
    if (!grouped.has(key)) grouped.set(key, [])
    grouped.get(key)!.push(ping)
  }

  return [...grouped.entries()]
    .map(([key, routePings]) => {
      const ordered = [...routePings].sort((a, b) => a.recorded_at.localeCompare(b.recorded_at))
      const first = ordered[0]
      return {
        key,
        sellerCode: first.seller_code,
        sellerName: first.seller_name ?? "",
        vehicleId: first.vehicle_id,
        agencyCode: first.agency_code,
        eventCount: ordered.length,
        geofenceEvents: ordered.filter((ping) => GEOFENCE_EVENTS.has(ping.event_type)).length,
        ...computeRouteStats(ordered),
        route: ordered,
      }
    })
    .sort((a, b) => String(b.lastPing || "").localeCompare(String(a.lastPing || "")))
}

async function fetchTraccarPositions(vehicleIds: string[]): Promise<{
  enabled: boolean
  status: "disabled" | "connected" | "unavailable"
  devices: Array<Record<string, unknown>>
}> {
  const baseUrl = (process.env.TRACCAR_SERVER_URL || "").trim().replace(/\/+$/, "")
  const token = (process.env.TRACCAR_API_TOKEN || "").trim()
  const ids = vehicleIds.filter(Boolean)
  if (!baseUrl || !token || ids.length === 0) {
    return { enabled: false, status: "disabled", devices: [] }
  }

  const apiRoot = baseUrl.endsWith("/api") ? baseUrl : `${baseUrl}/api`

  try {
    const headers = { Authorization: `Token ${token}` }
    const devices: Array<Record<string, unknown>> = []

    for (const deviceId of ids.slice(0, 200)) {
      const response = await fetch(`${apiRoot}/devices/${encodeURIComponent(deviceId)}/positions?limit=1`, {
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      })
      if (!response.ok) continue
      const positions = (await response.json()) as Array<Record<string, unknown>>
      if (!Array.isArray(positions) || positions.length === 0) continue
      const getFixTime = (pos: Record<string, unknown>) =>
        String(((pos.attributes ?? {}) as Record<string, unknown>).fixTime ?? "")
      const latest = [...positions].sort((a, b) =>
        getFixTime(b).localeCompare(getFixTime(a))
      )[0]
      const latestAttrs = (latest.attributes ?? {}) as Record<string, unknown>
      devices.push({
        deviceId,
        latitude: Number(latitudeOf(latest)),
        longitude: Number(longitudeOf(latest)),
        fixTime: latestAttrs.fixTime ?? null,
        speed: latestAttrs.speed ?? null,
        accuracy: latestAttrs.accuracy ?? null,
      })
    }

    return {
      enabled: true,
      status: devices.length > 0 ? "connected" : "connected",
      devices,
    }
  } catch {
    return { enabled: true, status: "unavailable", devices: [] }
  }
}

function latitudeOf(position: Record<string, unknown>): number {
  const attributes = (position.attributes ?? {}) as Record<string, unknown>
  return Number(attributes.latitude ?? position.latitude ?? 0)
}

function longitudeOf(position: Record<string, unknown>): number {
  const attributes = (position.attributes ?? {}) as Record<string, unknown>
  return Number(attributes.longitude ?? position.longitude ?? 0)
}

export async function GET(request: Request) {
  try {
    const guard = await requireSellerSessionApi()
    if ("error" in guard) return guard.error
    const { supabase } = guard

    const url = new URL(request.url)
    const { start, end, period } = resolveRange(url)

    const sellerCode = url.searchParams.get("sellerCode")?.trim() || ""
    const agencyCode = url.searchParams.get("agencyCode")?.trim() || ""
    const agencyPrefix = extractLeadingCode(agencyCode)
    const sectorFilter = url.searchParams.get("sector")?.trim() || ""
    const geofenceStatus = url.searchParams.get("geofenceStatus")?.trim() || ""
    const vehicleId = url.searchParams.get("vehicleId")?.trim() || ""
    const limit = Math.min(20000, Math.max(1, Number(url.searchParams.get("limit") || 5000) || 5000))

    let query = supabase
      .from("vehicle_gps_pings")
      .select("*")
      .gte("recorded_at", start.toISOString())
      .lte("recorded_at", end.toISOString())
      .order("recorded_at", { ascending: true })

    if (sellerCode) query = query.eq("seller_code", sellerCode)
    if (agencyCode) {
      if (agencyPrefix && agencyPrefix !== agencyCode.toUpperCase()) {
        query = query.or(`agency_code.eq.${agencyCode},agency_code.eq.${agencyPrefix}`)
      } else {
        query = query.eq("agency_code", agencyCode)
      }
    }
    if (geofenceStatus) query = query.eq("geofence_status", geofenceStatus)
    if (vehicleId) query = query.eq("vehicle_id", vehicleId)

    const [pingsResult, supabaseClientsResult, localCatalogClients] = await Promise.all([
      query.limit(limit),
      supabase
        .from("clients")
        .select("*")
        .limit(10000)
        .then(
          (res) => (res.error ? [] : (res.data ?? [])),
          () => []
        ),
      readJsonSafely<RawClientGeoInput[]>(
        getCandidateFilePaths("shared-clients-data.json", "lib/data/ms_access_clients.json"),
        []
      ),
    ])

    const { data, error } = pingsResult
    if (error) {
      return NextResponse.json(
        { success: false, error: "Unable to load fleet tracking data" },
        { status: 500 }
      )
    }

    // Merge Supabase clients with shared SALGES catalog so GPS coordinates,
    // sectors, phones, and addresses are always richly populated.
    const mergedClientsByCode = new Map<string, RawClientGeoInput>()
    for (const local of Array.isArray(localCatalogClients) ? localCatalogClients : []) {
      const codeKey = String(local?.code ?? "").trim().toUpperCase()
      if (!codeKey) continue
      mergedClientsByCode.set(codeKey, local)
    }
    for (const remote of Array.isArray(supabaseClientsResult) ? (supabaseClientsResult as RawClientGeoInput[]) : []) {
      const codeKey = String(remote?.code ?? "").trim().toUpperCase()
      if (!codeKey) continue
      const existing = mergedClientsByCode.get(codeKey)
      mergedClientsByCode.set(codeKey, {
        ...(existing ?? {}),
        ...remote,
        latitude: remote.latitude ?? remote.lat ?? existing?.latitude ?? existing?.lat ?? null,
        longitude: remote.longitude ?? remote.lng ?? existing?.longitude ?? existing?.lng ?? null,
        sector: remote.sector ?? remote.secteur ?? existing?.sector ?? existing?.secteur ?? null,
        phone: remote.phone ?? remote.tel ?? existing?.phone ?? existing?.tel ?? null,
        address: remote.address ?? remote.adresse ?? existing?.address ?? existing?.adresse ?? null,
        agency_code: remote.agency_code ?? remote.agence ?? existing?.agency_code ?? existing?.agence ?? existing?.vendeur ?? null,
        vendeur: remote.vendeur ?? remote.seller ?? existing?.vendeur ?? existing?.seller ?? null,
      })
    }
    const mergedClients = Array.from(mergedClientsByCode.values())

    const clientCoordsByCode = new Map<string, { lat: number; lng: number }>()
    for (const c of mergedClients) {
      const codeKey = String(c.code ?? "").trim().toUpperCase()
      const coords = parseValidCoordinate(c.latitude ?? c.lat, c.longitude ?? c.lng)
      if (codeKey && coords) clientCoordsByCode.set(codeKey, coords)
    }

    const pings = (data ?? []) as Ping[]

    // Enrich pings whose geofence_status is UNKNOWN when they reference a geolocated client.
    const enriched = pings.map((ping) => {
      if (ping.geofence_status && ping.geofence_status !== "UNKNOWN") return ping
      const cCode = String(ping.client_code ?? "").trim().toUpperCase()
      const clientCoords = cCode ? clientCoordsByCode.get(cCode) : undefined
      if (!clientCoords) return ping
      const geo = evaluateGeofence(
        ping.latitude,
        ping.longitude,
        clientCoords.lat,
        clientCoords.lng,
        DEFAULT_GEOFENCE_RADIUS_M
      )
      return {
        ...ping,
        geofence_distance_m: Math.round(geo.distanceMeters),
        geofence_status: geo.status,
      }
    })

    const latestBySeller = latestPositionPerSeller(enriched)
    const routes = buildRoutes(enriched)
    const totals = computeRouteStats(enriched)

    const clientPresence = matchClientsWithTracking({
      rawClients: mergedClients,
      pings: enriched,
      latestPositions: latestBySeller,
      agencyFilter: agencyCode || undefined,
      sellerFilter: sellerCode || undefined,
      sectorFilter: sectorFilter || undefined,
      geofenceRadiusM: DEFAULT_GEOFENCE_RADIUS_M,
    })

    const sellers = Array.from(new Set(enriched.map((ping) => ping.seller_code))).sort()
    const agencies = Array.from(new Set(enriched.map((ping) => ping.agency_code).filter(Boolean))) as string[]

    const geofenceSummary = enriched.reduce(
      (acc, ping) => {
        const status = ping.geofence_status ?? "UNKNOWN"
        acc[status] = (acc[status] ?? 0) + 1
        return acc
      },
      {} as Record<string, number>
    )

    const vehiclesWithTraccar = Array.from(new Set(enriched.map((ping) => ping.vehicle_id).filter(Boolean))) as string[]

    const traccar = await fetchTraccarPositions(vehiclesWithTraccar)

    const depotDistanceFromCenter = enriched.length
      ? haversineDistanceMeters(
          enriched[0].latitude,
          enriched[0].longitude,
          NADOR_DEPOT_COORDS.lat,
          NADOR_DEPOT_COORDS.lng
        ).km
      : 0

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
      filters: { sellerCode, agencyCode, sector: sectorFilter, geofenceStatus, vehicleId },
      summary: {
        ...totals,
        geofenceStatusCounts: geofenceSummary,
        sellers: sellers.length,
        agencies: agencies.length,
        pings: enriched.length,
        offlinePings: enriched.filter((ping) => ping.is_offline).length,
        traccarPings: enriched.filter((ping) => ping.source === "TRACCAR").length,
        depotStartDistanceKm: Math.round(depotDistanceFromCenter * 100) / 100,
      },
      routes,
      latestPositions: latestBySeller,
      clients: clientPresence.clients,
      clientPresenceSummary: clientPresence.summary,
      sectors: clientPresence.sectors,
      traccar,
      geofenceRadiusM: DEFAULT_GEOFENCE_RADIUS_M,
    })
  } catch {
    return NextResponse.json(
      { success: false, error: "Unable to load fleet tracking data" },
      { status: 500 }
    )
  }
}