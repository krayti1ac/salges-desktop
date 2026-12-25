import {
  DEFAULT_GEOFENCE_RADIUS_M,
  evaluateGeofence,
  haversineDistanceMeters,
} from "./fleet-tracking-engine"

export const SELLER_ROUTE_PALETTE = [
  "#2563eb", // blue
  "#10b981", // emerald
  "#8b5cf6", // violet
  "#f97316", // orange
  "#e11d48", // rose
  "#06b6d4", // cyan
  "#4f46e5", // indigo
  "#d97706", // amber
  "#14b8a6", // teal
  "#ec4899", // pink
] as const

export type ClientPresenceStatus = "VISITED_INSIDE" | "VISITED_OUTSIDE" | "UNVISITED"
export type SellerActivityStatus = "ONLINE" | "IDLE" | "OFFLINE"

export interface RawClientGeoInput {
  id?: string | number | null
  code?: string | number | null
  name?: string | null
  nom?: string | null
  sector?: string | null
  secteur?: string | null
  seller?: string | null
  vendeur?: string | null
  agency?: string | null
  agence?: string | null
  agency_code?: string | null
  phone?: string | null
  tel?: string | null
  address?: string | null
  adresse?: string | null
  latitude?: number | string | null
  longitude?: number | string | null
  lat?: number | string | null
  lng?: number | string | null
}

export interface TrackingPingLike {
  id: string
  seller_code: string
  seller_name: string | null
  vehicle_id: string | null
  agency_code: string | null
  event_type: string
  latitude: number
  longitude: number
  speed_kmh?: number | null
  accuracy_m?: number | null
  client_code?: string | null
  client_name?: string | null
  geofence_distance_m: number | null
  geofence_status: "INSIDE" | "OUTSIDE" | "UNKNOWN"
  source: "PDA" | "TRACCAR"
  is_offline: boolean
  recorded_at: string
}

export interface ClientPresencePoint {
  id: string
  code: string
  name: string
  sector: string
  seller: string
  agency: string
  phone: string
  address: string
  latitude: number
  longitude: number
  status: ClientPresenceStatus
  visitedAt: string | null
  visitedByCode: string | null
  visitedByName: string | null
  visitEventType: string | null
  distanceMeters: number | null
  nearestSellerCode: string | null
  nearestSellerName: string | null
  nearestSellerDistanceM: number | null
}

export interface ClientPresenceSummary {
  totalClients: number
  geolocatedClients: number
  missingGpsClients: number
  visitedInsideCount: number
  visitedOutsideCount: number
  unvisitedCount: number
  coverageRatePct: number
  geofenceCompliancePct: number
}

export function getSellerColor(sellerCode: string, fallbackIndex = 0): string {
  const clean = String(sellerCode || "").trim()
  if (!clean) {
    return SELLER_ROUTE_PALETTE[Math.abs(fallbackIndex) % SELLER_ROUTE_PALETTE.length]
  }
  let hash = 0
  for (let i = 0; i < clean.length; i++) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0
  }
  return SELLER_ROUTE_PALETTE[hash % SELLER_ROUTE_PALETTE.length]
}

export function classifySellerActivity(
  lastPingIso: string | null | undefined,
  nowMs: number = Date.now()
): { status: SellerActivityStatus; minutesAgo: number | null } {
  if (!lastPingIso) return { status: "OFFLINE", minutesAgo: null }
  const ts = Date.parse(lastPingIso)
  if (!Number.isFinite(ts)) return { status: "OFFLINE", minutesAgo: null }
  const diffMin = Math.max(0, Math.round((nowMs - ts) / 60000))
  if (diffMin <= 15) return { status: "ONLINE", minutesAgo: diffMin }
  if (diffMin <= 90) return { status: "IDLE", minutesAgo: diffMin }
  return { status: "OFFLINE", minutesAgo: diffMin }
}

export function extractLeadingCode(raw: string | null | undefined): string {
  const s = String(raw || "").trim()
  if (!s) return ""
  const match = /^([A-Za-z0-9_-]+)/.exec(s)
  return match ? match[1].toUpperCase() : s.toUpperCase()
}

export function matchesAgencyFilter(
  candidateAgency: string | null | undefined,
  filterAgency: string | null | undefined
): boolean {
  const target = String(filterAgency || "").trim()
  if (!target || target.toUpperCase() === "ALL") return true
  const cand = String(candidateAgency || "").trim()
  if (!cand) return false
  if (cand.toLowerCase() === target.toLowerCase()) return true
  const targetCode = extractLeadingCode(target)
  const candCode = extractLeadingCode(cand)
  if (targetCode && candCode && targetCode === candCode) return true
  return cand.toLowerCase().includes(target.toLowerCase())
}

export function parseValidCoordinate(
  latRaw: unknown,
  lngRaw: unknown
): { lat: number; lng: number } | null {
  const lat = typeof latRaw === "number" ? latRaw : Number(String(latRaw ?? "").replace(",", "."))
  const lng = typeof lngRaw === "number" ? lngRaw : Number(String(lngRaw ?? "").replace(",", "."))
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null
  if (lat === 0 && lng === 0) return null
  return { lat, lng }
}

const VISIT_EVENT_TYPES = new Set(["SALE", "VISIT", "PAYMENT", "CLIENT_POINTAGE"])

export function matchClientsWithTracking(params: {
  rawClients: RawClientGeoInput[]
  pings: TrackingPingLike[]
  latestPositions: Record<string, TrackingPingLike>
  agencyFilter?: string
  sellerFilter?: string
  sectorFilter?: string
  geofenceRadiusM?: number
  maxGeolocatedPoints?: number
}): {
  clients: ClientPresencePoint[]
  summary: ClientPresenceSummary
  sectors: string[]
} {
  const radiusM = params.geofenceRadiusM ?? DEFAULT_GEOFENCE_RADIUS_M
  const maxPoints = params.maxGeolocatedPoints ?? 2500

  // Index latest visit/sale/payment/pointage ping per client_code
  const bestVisitByClientCode = new Map<string, TrackingPingLike>()
  const proximityPings: TrackingPingLike[] = []

  for (const ping of params.pings) {
    if (VISIT_EVENT_TYPES.has(ping.event_type)) {
      proximityPings.push(ping)
    }
    const code = String(ping.client_code ?? "").trim().toUpperCase()
    if (!code) continue
    const existing = bestVisitByClientCode.get(code)
    if (!existing) {
      bestVisitByClientCode.set(code, ping)
      continue
    }
    // Prefer INSIDE over OUTSIDE, or latest timestamp if same status
    const existingInside = existing.geofence_status === "INSIDE"
    const incomingInside = ping.geofence_status === "INSIDE"
    if (incomingInside && !existingInside) {
      bestVisitByClientCode.set(code, ping)
    } else if (
      incomingInside === existingInside &&
      ping.recorded_at.localeCompare(existing.recorded_at) > 0
    ) {
      bestVisitByClientCode.set(code, ping)
    }
  }

  const latestList = Object.values(params.latestPositions)

  // Deduplicate clients by normalized code
  const seenCodes = new Set<string>()
  const sectorsSet = new Set<string>()
  let totalClients = 0
  let geolocatedClients = 0
  let missingGpsClients = 0
  let visitedInsideCount = 0
  let visitedOutsideCount = 0
  let unvisitedCount = 0

  const presenceList: ClientPresencePoint[] = []

  for (const raw of params.rawClients) {
    const code = String(raw.code ?? "").trim()
    if (!code) continue
    const codeKey = code.toUpperCase()
    if (seenCodes.has(codeKey)) continue

    const agency = String(raw.agency_code ?? raw.agence ?? raw.agency ?? raw.vendeur ?? "").trim()
    const seller = String(raw.vendeur ?? raw.seller ?? agency).trim()
    const sector = String(raw.sector ?? raw.secteur ?? "").trim()

    if (params.agencyFilter && !matchesAgencyFilter(agency || seller, params.agencyFilter)) {
      continue
    }
    if (params.sellerFilter && !matchesAgencyFilter(seller || agency, params.sellerFilter)) {
      continue
    }
    if (sector) sectorsSet.add(sector)
    if (
      params.sectorFilter &&
      params.sectorFilter !== "ALL" &&
      sector.toLowerCase() !== params.sectorFilter.trim().toLowerCase()
    ) {
      continue
    }

    seenCodes.add(codeKey)
    totalClients++

    const coords = parseValidCoordinate(raw.latitude ?? raw.lat, raw.longitude ?? raw.lng)
    if (!coords) {
      missingGpsClients++
      continue
    }

    geolocatedClients++

    // 1. Check direct visit match by client_code
    let matchedPing = bestVisitByClientCode.get(codeKey) ?? null
    let status: ClientPresenceStatus = "UNVISITED"
    let distanceMeters: number | null = null

    if (matchedPing) {
      const geo = evaluateGeofence(
        matchedPing.latitude,
        matchedPing.longitude,
        coords.lat,
        coords.lng,
        radiusM
      )
      distanceMeters = Math.round(geo.distanceMeters)
      const effectiveStatus =
        matchedPing.geofence_status && matchedPing.geofence_status !== "UNKNOWN"
          ? matchedPing.geofence_status
          : geo.status
      status = effectiveStatus === "INSIDE" ? "VISITED_INSIDE" : "VISITED_OUTSIDE"
    } else if (proximityPings.length > 0) {
      // 2. Proximity fallback: did a seller record a SALE/VISIT within radiusM of this client?
      let closestPing: TrackingPingLike | null = null
      let closestDist = Infinity
      for (const p of proximityPings) {
        // Fast bounding-box pre-filter (~0.005 deg ~= 550m)
        if (Math.abs(p.latitude - coords.lat) > 0.005 || Math.abs(p.longitude - coords.lng) > 0.006) {
          continue
        }
        const d = haversineDistanceMeters(p.latitude, p.longitude, coords.lat, coords.lng).meters
        if (d <= radiusM && d < closestDist) {
          closestDist = d
          closestPing = p
        }
      }
      if (closestPing) {
        matchedPing = closestPing
        distanceMeters = Math.round(closestDist)
        status = "VISITED_INSIDE"
      }
    }

    if (status === "VISITED_INSIDE") visitedInsideCount++
    else if (status === "VISITED_OUTSIDE") visitedOutsideCount++
    else unvisitedCount++

    // Find nearest currently active seller to this client
    let nearestSellerCode: string | null = null
    let nearestSellerName: string | null = null
    let nearestSellerDistanceM: number | null = null
    for (const lp of latestList) {
      const d = haversineDistanceMeters(lp.latitude, lp.longitude, coords.lat, coords.lng).meters
      if (nearestSellerDistanceM === null || d < nearestSellerDistanceM) {
        nearestSellerDistanceM = Math.round(d)
        nearestSellerCode = lp.seller_code
        nearestSellerName = lp.seller_name || lp.seller_code
      }
    }

    if (presenceList.length < maxPoints) {
      presenceList.push({
        id: String(raw.id ?? code),
        code,
        name: String(raw.name ?? raw.nom ?? code).trim(),
        sector: sector || "SANS SECTEUR",
        seller,
        agency,
        phone: String(raw.phone ?? raw.tel ?? "").trim(),
        address: String(raw.address ?? raw.adresse ?? "").trim(),
        latitude: coords.lat,
        longitude: coords.lng,
        status,
        visitedAt: matchedPing?.recorded_at ?? null,
        visitedByCode: matchedPing?.seller_code ?? null,
        visitedByName: matchedPing?.seller_name || matchedPing?.seller_code || null,
        visitEventType: matchedPing?.event_type ?? null,
        distanceMeters,
        nearestSellerCode,
        nearestSellerName,
        nearestSellerDistanceM,
      })
    }
  }

  const totalVisited = visitedInsideCount + visitedOutsideCount
  const coverageRatePct =
    geolocatedClients > 0 ? Math.round((totalVisited / geolocatedClients) * 100) : 0
  const geofenceCompliancePct =
    totalVisited > 0 ? Math.round((visitedInsideCount / totalVisited) * 100) : 100

  return {
    clients: presenceList,
    summary: {
      totalClients,
      geolocatedClients,
      missingGpsClients,
      visitedInsideCount,
      visitedOutsideCount,
      unvisitedCount,
      coverageRatePct,
      geofenceCompliancePct,
    },
    sectors: Array.from(sectorsSet).sort((a, b) => a.localeCompare(b)),
  }
}
