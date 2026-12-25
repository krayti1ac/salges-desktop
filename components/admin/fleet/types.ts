export type TrackingPing = {
  id: string
  seller_code: string
  seller_name: string | null
  vehicle_id: string | null
  agency_code: string | null
  event_type: string
  latitude: number
  longitude: number
  geofence_distance_m: number | null
  geofence_status: "INSIDE" | "OUTSIDE" | "UNKNOWN"
  source: "PDA" | "TRACCAR"
  is_offline: boolean
  recorded_at: string
}

export type TrackingRoute = {
  key: string
  sellerCode: string
  sellerName: string
  vehicleId: string | null
  agencyCode: string | null
  eventCount: number
  geofenceEvents: number
  totalDistanceKm: number
  numStops: number
  geofenceCrossings: number
  firstPing: string
  lastPing: string
  route: TrackingPing[]
}

export type TrackingSummary = {
  totalDistanceKm: number
  numStops: number
  geofenceCrossings: number
  firstPing: string
  lastPing: string
  geofenceStatusCounts: Record<string, number>
  sellers: number
  agencies: number
  pings: number
  offlinePings: number
  traccarPings: number
  depotStartDistanceKm: number
}

export type TrackingFeed = {
  success: boolean
  source?: string
  fetchedAt?: string
  range: { start: string; end: string; period: string; date: string }
  filters: Record<string, string>
  summary: TrackingSummary
  routes: TrackingRoute[]
  latestPositions: Record<string, TrackingPing>
  traccar: {
    enabled: boolean
    status: "disabled" | "connected" | "unavailable"
    devices: Array<Record<string, unknown>>
  }
  geofenceRadiusM: number
  error?: string
}