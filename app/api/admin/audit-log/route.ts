import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import {
  MAX_AUDIT_LOG_LIMIT,
  normalizeAuditLogDateRange,
  parseAuditLogSearchParams,
} from "@/lib/audit/field-audit-dashboard"
import type { FieldAuditEvent } from "@/lib/audit/field-audit-engine"

export const runtime = "nodejs"

type AuditFilters = ReturnType<typeof parseAuditLogSearchParams>

function applyFilters(query: any, filters: AuditFilters) {
  let result = query

  if (filters.dateFrom) result = result.gte("occurred_at", filters.dateFrom)
  if (filters.dateTo) result = result.lte("occurred_at", filters.dateTo)
  if (filters.sellerCode) result = result.eq("seller_code", filters.sellerCode)
  if (filters.agencyCode) result = result.eq("agency_code", filters.agencyCode)
  if (filters.actionType) result = result.eq("action_type", filters.actionType)
  if (filters.severity) result = result.eq("severity", filters.severity)

  const search = filters.search?.trim()
  if (search) {
    const safe = search.replace(/[%_,]/g, " ")
    result = result.or(
      `summary.ilike.%${safe}%,seller_name.ilike.%${safe}%,agency_code.ilike.%${safe}%,entity_id.ilike.%${safe}%`
    )
  }

  return result
}

function buildCountQuery(supabase: any, filters: AuditFilters) {
  return applyFilters(
    supabase.from("pos_field_audit_log").select("id", { count: "exact", head: true }),
    filters
  )
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url)
    const parsed = parseAuditLogSearchParams(Object.fromEntries(url.searchParams))
    const filters = normalizeAuditLogDateRange(parsed)
    const limit = Math.min(
      MAX_AUDIT_LOG_LIMIT,
      Math.max(1, filters.limit ?? 200)
    )

    const supabase = await createClient()

    const pageQuery = applyFilters(
      supabase.from("pos_field_audit_log").select("*").order("occurred_at", {
        ascending: false,
      }),
      filters
    ).limit(limit)

    const { data, error } = await pageQuery
    if (error) {
      return NextResponse.json(
        { success: false, error: "Unable to load audit log" },
        { status: 500 }
      )
    }

    const events = (data ?? []) as FieldAuditEvent[]

    const countWith = async (overrides: Partial<AuditFilters> = {}, offlineOnly = false) => {
      let query = buildCountQuery(supabase, { ...filters, ...overrides })
      if (offlineOnly) query = query.eq("is_offline", true)
      const { count, error: countError } = await query
      if (countError) throw countError
      return count ?? 0
    }

    try {
      const [total, critical, warning, info, offline, cartCleared] =
        await Promise.all([
          countWith(),
          countWith({ severity: "CRITICAL" }),
          countWith({ severity: "WARNING" }),
          countWith({ severity: "INFO" }),
          countWith({}, true),
          countWith({ actionType: "CART_CLEARED" }),
        ])

      return NextResponse.json({
        success: true,
        source: "supabase",
        fetchedAt: new Date().toISOString(),
        filters,
        summary: {
          total,
          critical,
          warning,
          offline,
          cartCleared,
          info,
        },
        events,
      })
    } catch {
      return NextResponse.json({
        success: true,
        source: "supabase",
        fetchedAt: new Date().toISOString(),
        filters,
        summary: {
          total: events.length,
          critical: events.filter((event) => event.severity === "CRITICAL").length,
          warning: events.filter((event) => event.severity === "WARNING").length,
          offline: events.filter((event) => event.is_offline).length,
          cartCleared: events.filter(
            (event) => event.action_type === "CART_CLEARED"
          ).length,
          info: events.filter((event) => event.severity === "INFO").length,
        },
        summarySource: "page",
        events,
      })
    }
  } catch {
    return NextResponse.json(
      { success: false, error: "Unable to load audit log" },
      { status: 500 }
    )
  }
}