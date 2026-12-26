import { NextResponse } from "next/server"
import { randomUUID } from "node:crypto"
import { requireSellerSessionApi } from "@/lib/api/fleet-auth"

export const runtime = "nodejs"

const VEHICLE_TYPES = ["CAMION_FRIGO", "FOURGON", "MOTO", "AUTRE"] as const
const VEHICLE_STATUSES = ["ACTIVE", "MAINTENANCE", "INACTIVE"] as const
const DOCUMENT_DATE_FIELDS = [
  "assurance_expiry_date",
  "visite_technique_expiry_date",
  "vignette_expiry_date",
  "agrement_frigo_expiry_date",
  "vidange_next_date",
] as const
const DOCUMENT_ALL_FIELDS = [...DOCUMENT_DATE_FIELDS, "documents_notes"] as const

type VehicleType = (typeof VEHICLE_TYPES)[number]
type VehicleStatus = (typeof VEHICLE_STATUSES)[number]

const isVehicleType = (value: unknown): value is VehicleType =>
  typeof value === "string" && (VEHICLE_TYPES as readonly string[]).includes(value)

const isVehicleStatus = (value: unknown): value is VehicleStatus =>
  typeof value === "string" && (VEHICLE_STATUSES as readonly string[]).includes(value)

function readString(body: Record<string, unknown>, key: string, maxLength = 200): string {
  const raw = body[key]
  if (raw === undefined || raw === null) return ""
  return String(raw).trim().slice(0, maxLength)
}

function readIsoDateOrNull(body: Record<string, unknown>, key: string): {
  ok: true
  value: string | null
} | {
  ok: false
  error: string
} {
  const raw = body[key]
  if (raw === undefined || raw === null || String(raw).trim() === "") {
    return { ok: true, value: null }
  }
  const str = String(raw).trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return { ok: false, error: `${key} must be a valid YYYY-MM-DD date` }
  }
  return { ok: true, value: str }
}

function isMissingDocumentColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  const code = String(error.code || "")
  const msg = String(error.message || "")
  if (code === "42703" || code === "PGRST204") return true
  return (
    /does not exist|schema cache|could not find/i.test(msg) &&
    DOCUMENT_ALL_FIELDS.some((col) => msg.includes(col))
  )
}

function stripDocumentFields<T extends Record<string, unknown>>(payload: T): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...payload }
  for (const f of DOCUMENT_ALL_FIELDS) {
    delete copy[f]
  }
  return copy
}

function normalizeVehicleDocumentsRow(row: Record<string, unknown>): Record<string, unknown> {
  return {
    ...row,
    assurance_expiry_date: row.assurance_expiry_date ?? null,
    visite_technique_expiry_date: row.visite_technique_expiry_date ?? null,
    vignette_expiry_date: row.vignette_expiry_date ?? null,
    agrement_frigo_expiry_date: row.agrement_frigo_expiry_date ?? null,
    vidange_next_date: row.vidange_next_date ?? null,
    documents_notes: row.documents_notes ?? null,
  }
}

function readCapacity(body: Record<string, unknown>): number {
  const raw = body.capacity_casiers
  if (raw === undefined || raw === null || raw === "") return 0
  const value = Number(raw)
  if (!Number.isFinite(value) || value < 0) return 0
  return Math.floor(value)
}

function validateVehicleInput(input: {
  matricule?: string
  label?: string
  vehicle_type?: unknown
  status?: unknown
  capacity_casiers?: unknown
}) {
  if (!input.matricule) {
    return { ok: false as const, error: "matricule is required" }
  }
  if (!input.label) {
    return { ok: false as const, error: "label is required" }
  }
  if (input.vehicle_type !== undefined && !isVehicleType(input.vehicle_type)) {
    return { ok: false as const, error: `vehicle_type must be one of ${VEHICLE_TYPES.join(" | ")}` }
  }
  if (input.status !== undefined && !isVehicleStatus(input.status)) {
    return { ok: false as const, error: `status must be one of ${VEHICLE_STATUSES.join(" | ")}` }
  }
  if (input.capacity_casiers !== undefined) {
    const value = Number(input.capacity_casiers)
    if (!Number.isFinite(value) || value < 0) {
      return { ok: false as const, error: "capacity_casiers must be a non-negative number" }
    }
  }
  return { ok: true as const }
}

export async function GET(request: Request) {
  try {
    const guard = await requireSellerSessionApi()
    if ("error" in guard) return guard.error
    const { supabase } = guard

    const url = new URL(request.url)
    const agencyCode = url.searchParams.get("agencyCode")?.trim() || ""
    const status = url.searchParams.get("status")?.trim() || ""
    const vehicleType = url.searchParams.get("vehicle_type")?.trim() || ""

    let query = supabase
      .from("fleet_vehicles")
      .select("*")
      .order("matricule", { ascending: true })

    if (agencyCode) query = query.eq("agency_code", agencyCode)
    if (status) query = query.eq("status", status)
    if (vehicleType) query = query.eq("vehicle_type", vehicleType)

    const { data, error } = await query
    if (error) {
      return NextResponse.json({ success: false, error: "Unable to list fleet vehicles" }, { status: 500 })
    }

    const vehicles = (data ?? []).map((v) =>
      normalizeVehicleDocumentsRow(v as Record<string, unknown>)
    )
    const byStatus: Record<string, number> = {}
    const byType: Record<string, number> = {}
    for (const vehicle of vehicles) {
      const st = String(vehicle.status ?? "")
      const vt = String(vehicle.vehicle_type ?? "")
      byStatus[st] = (byStatus[st] ?? 0) + 1
      byType[vt] = (byType[vt] ?? 0) + 1
    }

    return NextResponse.json({
      success: true,
      source: "supabase",
      vehicles,
      summary: {
        total: vehicles.length,
        active: vehicles.filter((v) => v.status === "ACTIVE").length,
        maintenance: vehicles.filter((v) => v.status === "MAINTENANCE").length,
        inactive: vehicles.filter((v) => v.status === "INACTIVE").length,
        byStatus,
        byType,
        withTraccarDevice: vehicles.filter((v) => Boolean(v.traccar_device_id)).length,
      },
    })
  } catch {
    return NextResponse.json(
      { success: false, error: "Unable to list fleet vehicles" },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const guard = await requireSellerSessionApi()
    if ("error" in guard) return guard.error
    const { supabase } = guard

    let body: Record<string, unknown>
    try {
      body = (await request.json()) as Record<string, unknown>
    } catch {
      return NextResponse.json({ success: false, error: "Invalid JSON body" }, { status: 400 })
    }

    const matricule = readString(body, "matricule", 64)
    const label = readString(body, "label", 200)
    const vehicleType = readString(body, "vehicle_type", 32) || "CAMION_FRIGO"
    const status = readString(body, "status", 32) || "ACTIVE"
    const sellerCode = readString(body, "seller_code", 64)
    const sellerName = readString(body, "seller_name", 200)
    const agencyCode = readString(body, "agency_code", 64)
    const traccarDeviceId = readString(body, "traccar_device_id", 128)
    const notes = readString(body, "notes", 2000)
    const documentsNotes = readString(body, "documents_notes", 2000)

    const docDates: Record<string, string | null> = {}
    for (const dateField of DOCUMENT_DATE_FIELDS) {
      const parsed = readIsoDateOrNull(body, dateField)
      if (!parsed.ok) {
        return NextResponse.json({ success: false, error: parsed.error }, { status: 400 })
      }
      docDates[dateField] = parsed.value
    }

    const validation = validateVehicleInput({
      matricule,
      label,
      vehicle_type: vehicleType,
      status,
      capacity_casiers: readCapacity(body),
    })
    if (!validation.ok) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 })
    }

    const id = randomUUID()
    const insertPayload: Record<string, unknown> = {
      id,
      matricule,
      label,
      vehicle_type: vehicleType,
      status,
      seller_code: sellerCode || null,
      seller_name: sellerName || null,
      agency_code: agencyCode || null,
      capacity_casiers: readCapacity(body),
      traccar_device_id: traccarDeviceId || null,
      notes: notes || null,
      ...docDates,
      documents_notes: documentsNotes || null,
    }

    let { data, error } = await supabase
      .from("fleet_vehicles")
      .insert(insertPayload)
      .select()
      .single()

    let documentsColumnsPending = false
    if (error && isMissingDocumentColumnError(error)) {
      documentsColumnsPending = true
      const fallbackRes = await supabase
        .from("fleet_vehicles")
        .insert(stripDocumentFields(insertPayload))
        .select()
        .single()
      data = fallbackRes.data
      error = fallbackRes.error
    }

    if (error) {
      if (/duplicate key/i.test(error.message)) {
        return NextResponse.json(
          { success: false, error: `Matricule ${matricule} already exists` },
          { status: 409 }
        )
      }
      return NextResponse.json({ success: false, error: "Unable to create vehicle" }, { status: 500 })
    }

    return NextResponse.json(
      {
        success: true,
        vehicle: normalizeVehicleDocumentsRow((data ?? {}) as Record<string, unknown>),
        ...(documentsColumnsPending
          ? { documentsWarning: "Document expiry columns pending SQL migration" }
          : {}),
      },
      { status: 201 }
    )
  } catch {
    return NextResponse.json({ success: false, error: "Unable to create vehicle" }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const guard = await requireSellerSessionApi()
    if ("error" in guard) return guard.error
    const { supabase } = guard

    let body: Record<string, unknown>
    try {
      body = (await request.json()) as Record<string, unknown>
    } catch {
      return NextResponse.json({ success: false, error: "Invalid JSON body" }, { status: 400 })
    }

    const id = readString(body, "id", 128)
    if (!id) {
      return NextResponse.json({ success: false, error: "id is required" }, { status: 400 })
    }

    const updates: Record<string, unknown> = {}
    const allowedFields = [
      "matricule",
      "label",
      "vehicle_type",
      "status",
      "seller_code",
      "seller_name",
      "agency_code",
      "capacity_casiers",
      "traccar_device_id",
      "notes",
      "assurance_expiry_date",
      "visite_technique_expiry_date",
      "vignette_expiry_date",
      "agrement_frigo_expiry_date",
      "vidange_next_date",
      "documents_notes",
    ] as const

    for (const field of allowedFields) {
      if (!(field in body)) continue
      if (field === "capacity_casiers") {
        updates[field] = readCapacity(body)
        continue
      }
      if ((DOCUMENT_DATE_FIELDS as readonly string[]).includes(field)) {
        const parsed = readIsoDateOrNull(body, field)
        if (!parsed.ok) {
          return NextResponse.json({ success: false, error: parsed.error }, { status: 400 })
        }
        updates[field] = parsed.value
        continue
      }
      if (
        field === "traccar_device_id" ||
        field === "notes" ||
        field === "documents_notes" ||
        field === "seller_code" ||
        field === "seller_name" ||
        field === "agency_code"
      ) {
        const value = readString(
          body,
          field,
          field === "traccar_device_id"
            ? 128
            : field === "notes" || field === "documents_notes"
              ? 2000
              : 64
        )
        updates[field] = value || null
        continue
      }
      updates[field] = String(body[field]).trim().slice(0, field === "matricule" ? 64 : 200)
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ success: false, error: "No updatable fields provided" }, { status: 400 })
    }

    if ("vehicle_type" in updates && !isVehicleType(updates.vehicle_type)) {
      return NextResponse.json(
        { success: false, error: `vehicle_type must be one of ${VEHICLE_TYPES.join(" | ")}` },
        { status: 400 }
      )
    }
    if ("status" in updates && !isVehicleStatus(updates.status)) {
      return NextResponse.json(
        { success: false, error: `status must be one of ${VEHICLE_STATUSES.join(" | ")}` },
        { status: 400 }
      )
    }

    let { data, error } = await supabase
      .from("fleet_vehicles")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select()
      .single()

    let documentsColumnsPending = false
    if (error && isMissingDocumentColumnError(error)) {
      documentsColumnsPending = true
      const baseUpdates = stripDocumentFields(updates)
      if (Object.keys(baseUpdates).length > 0) {
        const fallbackRes = await supabase
          .from("fleet_vehicles")
          .update({ ...baseUpdates, updated_at: new Date().toISOString() })
          .eq("id", id)
          .select()
          .single()
        data = fallbackRes.data
        error = fallbackRes.error
      } else {
        const currentRes = await supabase
          .from("fleet_vehicles")
          .select("*")
          .eq("id", id)
          .single()
        data = currentRes.data
        error = currentRes.error
      }
    }

    if (error) {
      if (/duplicate key/i.test(error.message)) {
        return NextResponse.json(
          { success: false, error: "Matricule already exists on another vehicle" },
          { status: 409 }
        )
      }
      return NextResponse.json({ success: false, error: "Unable to update vehicle" }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      vehicle: normalizeVehicleDocumentsRow((data ?? {}) as Record<string, unknown>),
      ...(documentsColumnsPending
        ? { documentsWarning: "Document expiry columns pending SQL migration" }
        : {}),
    })
  } catch {
    return NextResponse.json({ success: false, error: "Unable to update vehicle" }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const guard = await requireSellerSessionApi()
    if ("error" in guard) return guard.error
    const { supabase } = guard

    let body: Record<string, unknown> = {}
    try {
      body = (await request.json()) as Record<string, unknown>
    } catch {
      body = {}
    }

    const id =
      readString(body, "id", 128) ||
      new URL(request.url).searchParams.get("id")?.trim() ||
      ""

    if (!id) {
      return NextResponse.json({ success: false, error: "id is required" }, { status: 400 })
    }

    // Historical pings keep their own snapshot fields (seller_code/vehicle_id is
    // nullable and ON DELETE SET NULL), so removing a vehicle never deletes
    // the GPS trail it produced.
    const { data, error } = await supabase
      .from("fleet_vehicles")
      .delete()
      .eq("id", id)
      .select("id")

    if (error) {
      return NextResponse.json({ success: false, error: "Unable to delete vehicle" }, { status: 500 })
    }

    if (!data || data.length === 0) {
      return NextResponse.json({ success: false, error: "Vehicle not found" }, { status: 404 })
    }

    return NextResponse.json({ success: true, deleted: data[0] })
  } catch {
    return NextResponse.json({ success: false, error: "Unable to delete vehicle" }, { status: 500 })
  }
}