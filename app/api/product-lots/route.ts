import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import {
  getCandidateFilePaths,
  getSharedFilePath,
  readJsonSafely,
  updateJsonAtomically,
} from '@/lib/shared-paths'
import {
  buildNearestExpiryByProduct,
  normalizeProductLotCode,
  summarizeExpiryMap,
  toIsoDateOnly,
  type ProductExpiryLot,
} from '@/lib/fefo-engine'

const PRODUCT_LOTS_FILE = 'shared-product-lots.json'

interface StoredProductLotsDoc {
  updatedAt?: string
  lots: ProductExpiryLot[]
}

const DEFAULT_DOC: StoredProductLotsDoc = {
  lots: [],
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

function sanitizeLotInput(raw: Record<string, unknown>): ProductExpiryLot | null {
  const productCode = normalizeProductLotCode(String(raw.product_code ?? raw.productCode ?? ''))
  const dlcDate = toIsoDateOnly(String(raw.dlc_date ?? raw.dlcDate ?? ''))
  if (!productCode || !dlcDate) return null

  const rawId = String(raw.id ?? '').trim()
  const id = isUuid(rawId) ? rawId : crypto.randomUUID()
  const qty = Math.max(0, Math.floor(Number(raw.quantity_units ?? raw.quantityUnits ?? 0) || 0))
  const rawLoc = String(raw.location_type ?? raw.locationType ?? 'FRIGO')
    .trim()
    .toUpperCase()
  const locationType: 'FRIGO' | 'TRUCK' = rawLoc === 'TRUCK' ? 'TRUCK' : 'FRIGO'

  const rawStatus = String(raw.status ?? 'ACTIVE')
    .trim()
    .toUpperCase()
  const status: 'ACTIVE' | 'DEPLETED' | 'EXPIRED' =
    qty <= 0
      ? 'DEPLETED'
      : rawStatus === 'DEPLETED' || rawStatus === 'EXPIRED'
        ? rawStatus
        : 'ACTIVE'

  return {
    id,
    product_code: productCode,
    product_name: String(raw.product_name ?? raw.productName ?? '').trim().slice(0, 180),
    family_code: String(raw.family_code ?? raw.familyCode ?? '').trim().slice(0, 80),
    lot_number: String(raw.lot_number ?? raw.lotNumber ?? '').trim().slice(0, 80),
    dlc_date: dlcDate,
    quantity_units: qty,
    agency_code: String(raw.agency_code ?? raw.agencyCode ?? '105').trim().slice(0, 40) || '105',
    location_type: locationType,
    seller_code: String(raw.seller_code ?? raw.sellerCode ?? '').trim().slice(0, 40),
    status,
    updated_at: new Date().toISOString(),
  }
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const locationFilter = (url.searchParams.get('location') || '').trim().toUpperCase()
    const agencyFilter = (url.searchParams.get('agency') || '').trim()
    const productCodeFilter = normalizeProductLotCode(url.searchParams.get('productCode'))

    const mergedById = new Map<string, ProductExpiryLot>()
    let hasSupabase = false
    let hasLocal = false

    // 1. Primary cloud store: Supabase public.product_expiry_lots
    try {
      const supabase = await createClient()
      let query = supabase
        .from('product_expiry_lots')
        .select('*')
        .order('dlc_date', { ascending: true })

      if (locationFilter === 'FRIGO' || locationFilter === 'TRUCK') {
        query = query.eq('location_type', locationFilter)
      }
      if (agencyFilter) {
        query = query.eq('agency_code', agencyFilter)
      }
      if (productCodeFilter) {
        query = query.eq('product_code', productCodeFilter)
      }

      const { data, error } = await query
      if (!error && Array.isArray(data)) {
        for (const row of data as ProductExpiryLot[]) {
          if (!row?.id) continue
          mergedById.set(row.id, {
            ...row,
            product_code: normalizeProductLotCode(row.product_code),
          })
          hasSupabase = true
        }
      }
    } catch {
      // Fallback to shared JSON
    }

    // 2. Local / Vercel Blob shared fallback
    try {
      const localDoc = await readJsonSafely<StoredProductLotsDoc>(
        getCandidateFilePaths(PRODUCT_LOTS_FILE),
        DEFAULT_DOC
      )
      if (Array.isArray(localDoc?.lots)) {
        for (const raw of localDoc.lots) {
          if (!raw?.id) continue
          const loc = String(raw.location_type || 'FRIGO').toUpperCase()
          if (
            (locationFilter === 'FRIGO' || locationFilter === 'TRUCK') &&
            loc !== locationFilter
          ) {
            continue
          }
          if (agencyFilter && String(raw.agency_code || '') !== agencyFilter) continue
          const normCode = normalizeProductLotCode(raw.product_code)
          if (productCodeFilter && normCode !== productCodeFilter) continue

          hasLocal = true
          const existing = mergedById.get(raw.id)
          if (
            !existing ||
            String(raw.updated_at || '') > String(existing.updated_at || '')
          ) {
            mergedById.set(raw.id, { ...raw, product_code: normCode })
          }
        }
      }
    } catch {
      // ignore local read errors
    }

    const lots = Array.from(mergedById.values()).sort((a, b) =>
      String(a.dlc_date || '').localeCompare(String(b.dlc_date || ''))
    )
    const nearestByProduct = buildNearestExpiryByProduct(lots)
    const summary = summarizeExpiryMap(nearestByProduct)

    const source =
      hasSupabase && hasLocal
        ? 'hybrid'
        : hasSupabase
          ? 'supabase'
          : hasLocal
            ? 'local'
            : 'empty'

    return NextResponse.json(
      {
        success: true,
        source,
        fetchedAt: new Date().toISOString(),
        lots,
        nearestByProduct,
        summary,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load product lots'
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>
    const rawList = Array.isArray(body?.lots)
      ? (body.lots as Record<string, unknown>[])
      : [body]

    const sanitized: ProductExpiryLot[] = []
    for (const item of rawList) {
      if (!item || typeof item !== 'object') continue
      const lot = sanitizeLotInput(item)
      if (lot) sanitized.push(lot)
    }

    if (sanitized.length === 0) {
      return NextResponse.json(
        { success: false, error: 'product_code and valid dlc_date (YYYY-MM-DD) are required' },
        { status: 400 }
      )
    }

    let persistedSupabase = false
    let persistedLocal = false

    // 1. Primary Supabase upsert
    try {
      const supabase = await createClient()
      const { error } = await supabase
        .from('product_expiry_lots')
        .upsert(sanitized, { onConflict: 'id' })
      if (!error) {
        persistedSupabase = true
      }
    } catch {
      // Fallback to local JSON
    }

    // 2. Mirror atomically to shared-product-lots.json
    try {
      await updateJsonAtomically<StoredProductLotsDoc>(
        getSharedFilePath(PRODUCT_LOTS_FILE),
        DEFAULT_DOC,
        (current) => {
          const map = new Map<string, ProductExpiryLot>()
          for (const existing of current?.lots || []) {
            if (existing?.id) map.set(existing.id, existing)
          }
          for (const lot of sanitized) {
            map.set(lot.id, lot)
          }
          return {
            updatedAt: new Date().toISOString(),
            lots: Array.from(map.values()),
          }
        }
      )
      persistedLocal = true
    } catch {
      // ignore local fallback error if Supabase succeeded
    }

    return NextResponse.json({
      success: persistedSupabase || persistedLocal,
      persistedSupabase,
      persistedLocal,
      count: sanitized.length,
      lots: sanitized,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save product lots'
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}

export async function DELETE(req: Request) {
  try {
    const url = new URL(req.url)
    let id = (url.searchParams.get('id') || '').trim()
    if (!id) {
      try {
        const body = (await req.json()) as { id?: string }
        id = String(body?.id || '').trim()
      } catch {
        // no body
      }
    }

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Lot id is required' },
        { status: 400 }
      )
    }

    let deletedSupabase = false
    let deletedLocal = false

    try {
      const supabase = await createClient()
      const { error } = await supabase
        .from('product_expiry_lots')
        .delete()
        .eq('id', id)
      if (!error) deletedSupabase = true
    } catch {
      // Fallback
    }

    try {
      await updateJsonAtomically<StoredProductLotsDoc>(
        getSharedFilePath(PRODUCT_LOTS_FILE),
        DEFAULT_DOC,
        (current) => ({
          updatedAt: new Date().toISOString(),
          lots: (current?.lots || []).filter((l) => l.id !== id),
        })
      )
      deletedLocal = true
    } catch {
      // ignore
    }

    return NextResponse.json({
      success: deletedSupabase || deletedLocal,
      deletedSupabase,
      deletedLocal,
      id,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete product lot'
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
