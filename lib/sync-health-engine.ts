export const STALE_HEARTBEAT_CRITICAL_MS = 4 * 60 * 60 * 1000 // 4 hours

export type SyncHealthStatus = 'healthy' | 'warning' | 'critical' | 'outdated'

export interface PosSyncHealthRow {
  seller_code: string
  seller_name: string
  agency_code: string
  app_version: string
  app_build_number?: number
  pending_sales_count: number
  syncing_sales_count: number
  failed_sales_count: number
  last_sync_at: string | null
  last_heartbeat_at: string
  last_error: string | null
  is_online: boolean
  device_info: string | null
  updated_at: string
}

export interface EvaluatedSyncHealthRow extends PosSyncHealthRow {
  status: SyncHealthStatus
  minutesSinceHeartbeat: number
  isStale: boolean
  isOutdated: boolean
  isActiveToday: boolean
  hasFailed: boolean
  hasPending: boolean
}

export interface SyncHealthKpiSummary {
  totalDevices: number
  activeTodayCount: number
  totalPendingSales: number
  totalFailedSales: number
  outdatedDevicesCount: number
  criticalDevicesCount: number
  warningDevicesCount: number
  healthyDevicesCount: number
}

function parseSemverParts(version: string | null | undefined): [number, number, number] | null {
  if (!version || typeof version !== 'string') return null
  const match = version.trim().replace(/^v/i, '').match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?/)
  if (!match) return null
  return [
    Number(match[1] || 0),
    Number(match[2] || 0),
    Number(match[3] || 0),
  ]
}

export function compareSemverVersions(
  a: string | null | undefined,
  b: string | null | undefined
): number {
  const pa = parseSemverParts(a)
  const pb = parseSemverParts(b)
  if (!pa && !pb) return 0
  if (!pa) return -1
  if (!pb) return 1
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1
  }
  return 0
}

export function isOutdatedPosVersion(
  deviceVersion: string | null | undefined,
  latestVersion: string | null | undefined
): boolean {
  const cleanLatest = String(latestVersion || '').trim()
  if (!cleanLatest) return false
  const cleanDevice = String(deviceVersion || '').trim()
  if (!cleanDevice) return true
  return compareSemverVersions(cleanDevice, cleanLatest) < 0
}

export function resolveLatestPosVersionFromRows(
  rows: Array<{ app_version?: string | null }>,
  explicitLatest?: string | null
): string | null {
  let best: string | null =
    explicitLatest && parseSemverParts(explicitLatest) ? explicitLatest.trim() : null
  for (const row of rows) {
    const v = String(row?.app_version || '').trim()
    if (!v || !parseSemverParts(v)) continue
    if (!best || compareSemverVersions(v, best) > 0) {
      best = v
    }
  }
  return best
}

function isSameCalendarDay(tsMs: number, nowMs: number): boolean {
  if (!Number.isFinite(tsMs)) return false
  const a = new Date(tsMs)
  const b = new Date(nowMs)
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

export function classifySyncHealthRow(
  row: PosSyncHealthRow,
  options: { latestVersion?: string | null; nowMs?: number } = {}
): EvaluatedSyncHealthRow {
  const nowMs = options.nowMs ?? Date.now()
  const hbMs = Date.parse(row.last_heartbeat_at || row.updated_at || '')
  const elapsedMs = Number.isFinite(hbMs) ? Math.max(0, nowMs - hbMs) : STALE_HEARTBEAT_CRITICAL_MS + 1
  const minutesSinceHeartbeat = Math.floor(elapsedMs / 60_000)

  const pending = Math.max(0, Number(row.pending_sales_count || 0))
  const syncing = Math.max(0, Number(row.syncing_sales_count || 0))
  const failed = Math.max(0, Number(row.failed_sales_count || 0))

  const hasFailed = failed > 0
  const hasPending = pending > 0 || syncing > 0
  const isStale = elapsedMs > STALE_HEARTBEAT_CRITICAL_MS
  const isOutdated = isOutdatedPosVersion(row.app_version, options.latestVersion)
  const isActiveToday = Number.isFinite(hbMs) && isSameCalendarDay(hbMs, nowMs)

  let status: SyncHealthStatus = 'healthy'
  if (hasFailed || isStale) {
    status = 'critical'
  } else if (hasPending || row.is_online === false) {
    status = 'warning'
  } else if (isOutdated) {
    status = 'outdated'
  }

  return {
    ...row,
    pending_sales_count: pending,
    syncing_sales_count: syncing,
    failed_sales_count: failed,
    status,
    minutesSinceHeartbeat,
    isStale,
    isOutdated,
    isActiveToday,
    hasFailed,
    hasPending,
  }
}

const STATUS_SEVERITY_ORDER: Record<SyncHealthStatus, number> = {
  critical: 0,
  warning: 1,
  outdated: 2,
  healthy: 3,
}

export function sortEvaluatedSyncHealthRows(
  rows: EvaluatedSyncHealthRow[]
): EvaluatedSyncHealthRow[] {
  return [...rows].sort((a, b) => {
    const sevDiff = STATUS_SEVERITY_ORDER[a.status] - STATUS_SEVERITY_ORDER[b.status]
    if (sevDiff !== 0) return sevDiff
    if (b.failed_sales_count !== a.failed_sales_count) {
      return b.failed_sales_count - a.failed_sales_count
    }
    if (b.pending_sales_count !== a.pending_sales_count) {
      return b.pending_sales_count - a.pending_sales_count
    }
    return String(b.last_heartbeat_at || '').localeCompare(String(a.last_heartbeat_at || ''))
  })
}

export function computeSyncHealthSummary(
  rows: EvaluatedSyncHealthRow[]
): SyncHealthKpiSummary {
  let activeTodayCount = 0
  let totalPendingSales = 0
  let totalFailedSales = 0
  let outdatedDevicesCount = 0
  let criticalDevicesCount = 0
  let warningDevicesCount = 0
  let healthyDevicesCount = 0

  for (const row of rows) {
    if (row.isActiveToday) activeTodayCount += 1
    totalPendingSales += row.pending_sales_count + row.syncing_sales_count
    totalFailedSales += row.failed_sales_count
    if (row.isOutdated) outdatedDevicesCount += 1
    if (row.status === 'critical') criticalDevicesCount += 1
    else if (row.status === 'warning') warningDevicesCount += 1
    else if (row.status === 'healthy') healthyDevicesCount += 1
  }

  return {
    totalDevices: rows.length,
    activeTodayCount,
    totalPendingSales,
    totalFailedSales,
    outdatedDevicesCount,
    criticalDevicesCount,
    warningDevicesCount,
    healthyDevicesCount,
  }
}
