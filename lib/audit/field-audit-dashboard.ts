import type { FieldAuditEvent } from "./field-audit-engine"

export type AuditLogFilter = {
  dateFrom?: string
  dateTo?: string
  sellerCode?: string
  agencyCode?: string
  actionType?: string
  severity?: string
  search?: string
  limit?: number
}

export type AuditLogKpiSummary = {
  total: number
  critical: number
  warning: number
  offline: number
  cartCleared: number
  info: number
}

export const DEFAULT_AUDIT_LOG_LIMIT = 200
export const MAX_AUDIT_LOG_LIMIT = 1000

const CSV_HEADERS = [
  "ID",
  "Seller Code",
  "Seller Name",
  "Agency Code",
  "Action Type",
  "Severity",
  "Entity Type",
  "Entity ID",
  "Amount",
  "Summary",
  "Is Offline",
  "Occurred At",
  "Synced At",
  "Metadata",
]

const SENSITIVE_KEY_PATTERN =
  /password|passwd|token|secret|authorization|cookie|api[-_]?key|private[-_]?key|cvv|pin/i

function parseDateOnlyEnd(value: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T23:59:59.999Z` : value
}

function parseDateOnlyStart(value: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00.000Z` : value
}

function toTime(value: string | null | undefined): number | null {
  if (!value) return null
  const ms = Date.parse(value)
  return Number.isFinite(ms) ? ms : null
}

export function normalizeAuditLogDateRange(
  filters: AuditLogFilter
): AuditLogFilter {
  return {
    ...filters,
    dateFrom: filters.dateFrom ? parseDateOnlyStart(filters.dateFrom) : undefined,
    dateTo: filters.dateTo ? parseDateOnlyEnd(filters.dateTo) : undefined,
  }
}

export function filterAuditEvents(
  events: FieldAuditEvent[],
  filters: AuditLogFilter = {}
): FieldAuditEvent[] {
  const range = normalizeAuditLogDateRange(filters)
  const dateFrom = toTime(range.dateFrom)
  const dateTo = toTime(range.dateTo)
  const sellerCode = filters.sellerCode?.trim() || ""
  const agencyCode = filters.agencyCode?.trim() || ""
  const actionType = filters.actionType?.trim() || ""
  const severity = filters.severity?.trim() || ""
  const search = filters.search?.trim().toLowerCase() || ""

  const filtered = events.filter((event) => {
    const occurredAt = toTime(event.occurred_at) ?? 0

    if (dateFrom !== null && occurredAt < dateFrom) return false
    if (dateTo !== null && occurredAt > dateTo) return false
    if (sellerCode && event.seller_code !== sellerCode) return false
    if (agencyCode && (event.agency_code || "") !== agencyCode) return false
    if (actionType && event.action_type !== actionType) return false
    if (severity && event.severity !== severity) return false

    if (!search) return true

    return [
      event.summary,
      event.seller_code,
      event.seller_name || "",
      event.agency_code || "",
      event.entity_id || "",
      event.action_type,
    ].some((value) => value.toLowerCase().includes(search))
  })

  if (filters.limit !== undefined && Number.isFinite(filters.limit)) {
    return filtered.slice(0, Math.max(0, Math.floor(filters.limit)))
  }

  return filtered
}

export function computeAuditLogSummary(
  events: FieldAuditEvent[]
): AuditLogKpiSummary {
  const summary: AuditLogKpiSummary = {
    total: events.length,
    critical: 0,
    warning: 0,
    offline: 0,
    cartCleared: 0,
    info: 0,
  }

  for (const event of events) {
    if (event.severity === "CRITICAL") summary.critical += 1
    else if (event.severity === "WARNING") summary.warning += 1
    else summary.info += 1

    if (event.is_offline) summary.offline += 1
    if (event.action_type === "CART_CLEARED") summary.cartCleared += 1
  }

  return summary
}

function csvEscape(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value)
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

export function buildAuditLogCsv(
  events: FieldAuditEvent[],
  options: { bom?: boolean } = {}
): string {
  const bom = options.bom === false ? "" : "\uFEFF"
  const lines = [CSV_HEADERS.map(csvEscape).join(",")]

  for (const event of events) {
    lines.push(
      [
        event.id,
        event.seller_code,
        event.seller_name ?? "",
        event.agency_code ?? "",
        event.action_type,
        event.severity,
        event.entity_type ?? "",
        event.entity_id ?? "",
        event.amount ?? "",
        event.summary,
        event.is_offline ? "true" : "false",
        event.occurred_at,
        event.synced_at ?? "",
        JSON.stringify(event.metadata ?? {}),
      ]
        .map(csvEscape)
        .join(",")
    )
  }

  return `${bom}${lines.join("\r\n")}\r\n`
}

export function formatAuditMetadata(
  metadata: Record<string, unknown> | null | undefined
): Array<{ key: string; value: string }> {
  if (!metadata || typeof metadata !== "object") return []

  return Object.entries(metadata).map(([key, value]) => {
    if (SENSITIVE_KEY_PATTERN.test(key)) return { key, value: "[REDACTED]" }

    if (
      value !== null &&
      typeof value === "object" &&
      !(value instanceof Date)
    ) {
      return { key, value: JSON.stringify(value) }
    }

    if (value === null || value === undefined) return { key, value: "" }
    if (typeof value === "boolean") return { key, value: value ? "true" : "false" }
    return { key, value: String(value) }
  })
}

function firstString(value: unknown): string {
  if (Array.isArray(value)) return String(value[0] ?? "")
  if (value === null || value === undefined) return ""
  return String(value)
}

export function parseAuditLogSearchParams(
  params: URLSearchParams | Record<string, string | string[] | undefined>
): AuditLogFilter {
  const read = (key: string): string =>
    params instanceof URLSearchParams
      ? params.get(key) ?? ""
      : firstString((params as Record<string, string | string[] | undefined>)[key])

  const rawLimit = Number(read("limit"))

  return {
    dateFrom: read("dateFrom") || undefined,
    dateTo: read("dateTo") || undefined,
    sellerCode: read("sellerCode") || undefined,
    agencyCode: read("agencyCode") || undefined,
    actionType: read("actionType") || undefined,
    severity: read("severity") || undefined,
    search: read("search") || undefined,
    limit:
      Number.isFinite(rawLimit) && rawLimit > 0
        ? Math.min(MAX_AUDIT_LOG_LIMIT, Math.floor(rawLimit))
        : DEFAULT_AUDIT_LOG_LIMIT,
  }
}