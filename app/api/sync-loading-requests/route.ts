import { NextResponse } from 'next/server'
import { getCandidateFilePaths, readJsonSafely, writeJsonAtomically } from '@/lib/shared-paths'
import { createClient } from '@/lib/supabase/server'

function getLoadingRequestsPaths() {
  return getCandidateFilePaths('shared-loading-requests.json')
}

function getFreshnessTs(item: any): number {
  const raw = item?.updatedAt || item?.approvedAt || item?.createdAt || ''
  const ts = Date.parse(String(raw))
  return Number.isFinite(ts) ? ts : 0
}

function unwrapLoadingRequestFromRow(row: any): any | null {
  if (!row || typeof row !== 'object') return null
  const outer = row.payload && typeof row.payload === 'object' ? row.payload : row
  const inner =
    outer.payload && typeof outer.payload === 'object' && Array.isArray(outer.payload.items)
      ? outer.payload
      : Array.isArray(outer.items)
        ? outer
        : null
  if (!inner) return null
  return {
    ...inner,
    id: String(inner.id || row.id || ''),
    sellerCode: String(inner.sellerCode || row.seller_code || ''),
    createdAt: String(inner.createdAt || row.created_at || new Date().toISOString()),
  }
}

async function mirrorLoadingRequestToSupabase(reqItem: any): Promise<void> {
  if (process.env.NODE_TEST_CONTEXT || !reqItem || !reqItem.id) return
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return
  try {
    const supabase = await createClient()
    const opPayload = {
      id: String(reqItem.id),
      opType: 'LOADING_REQUEST',
      sellerCode: String(reqItem.sellerCode || ''),
      sellerId: reqItem.sellerId || null,
      sellerName: reqItem.sellerName || '',
      label: `Demande Chargement (${reqItem.targetDate || ''})`,
      amount: Number(reqItem.approvedTotalValueDH ?? reqItem.totalValueDH ?? 0),
      date: String(reqItem.targetDate || new Date().toISOString().slice(0, 10)),
      createdAt: reqItem.updatedAt || reqItem.approvedAt || reqItem.createdAt || new Date().toISOString(),
      status: reqItem.status || 'EN_ATTENTE_MAGASINIER',
      payload: reqItem,
    }

    const rpcRes = await Promise.race([
      supabase.rpc('pos_sync_operation', { p_op: opPayload }),
      new Promise<{ error: Error }>((resolve) =>
        setTimeout(() => resolve({ error: new Error('timeout') }), 2500)
      ),
    ])

    if (rpcRes && 'error' in rpcRes && rpcRes.error) {
      await Promise.race([
        supabase.from('pos_field_operations').upsert({
          id: String(reqItem.id),
          op_type: 'LOADING_REQUEST',
          seller_code: reqItem.sellerCode || null,
          seller_id: reqItem.sellerId || null,
          amount: Number(reqItem.approvedTotalValueDH ?? reqItem.totalValueDH ?? 0),
          payload: opPayload,
          created_at: opPayload.createdAt,
        }),
        new Promise((resolve) => setTimeout(resolve, 1500)),
      ])
    }
  } catch {
    // Graceful fallback when offline
  }
}

export async function GET() {
  try {
    const paths = getLoadingRequestsPaths()
    const fileRequests = await readJsonSafely<any[]>(paths, [])
    const byId = new Map<string, any>()

    for (const r of Array.isArray(fileRequests) ? fileRequests : []) {
      if (r && r.id) byId.set(String(r.id), r)
    }

    if (!process.env.NODE_TEST_CONTEXT && process.env.NEXT_PUBLIC_SUPABASE_URL) {
      try {
        const supabase = await createClient()
        const supaRes = await Promise.race([
          supabase
            .from('pos_field_operations')
            .select('id, op_type, seller_code, amount, payload, created_at')
            .eq('op_type', 'LOADING_REQUEST')
            .order('created_at', { ascending: false })
            .limit(200),
          new Promise<{ data: null; error: Error }>((resolve) =>
            setTimeout(() => resolve({ data: null, error: new Error('timeout') }), 2500)
          ),
        ])
        const rows = Array.isArray(supaRes?.data) ? supaRes.data : []
        for (const row of rows) {
          const unwrapped = unwrapLoadingRequestFromRow(row)
          if (!unwrapped || !unwrapped.id) continue
          const existing = byId.get(unwrapped.id)
          if (!existing || getFreshnessTs(unwrapped) >= getFreshnessTs(existing)) {
            byId.set(unwrapped.id, unwrapped)
          }
        }
      } catch {
        // Fallback gracefully to shared JSON
      }
    }

    const merged = Array.from(byId.values()).sort(
      (a, b) => getFreshnessTs(b) - getFreshnessTs(a)
    )

    return NextResponse.json({
      success: true,
      requests: merged,
      count: merged.length,
    })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to read loading requests' },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const targetItem = body?.requestItem || body?.request || (body?.id ? body : null)
    const { requests } = body || {}
    const paths = getLoadingRequestsPaths()

    let list: any[] = []
    if (Array.isArray(requests)) {
      list = requests
    } else if (targetItem && targetItem.id) {
      list = await readJsonSafely<any[]>(paths, [])
      const existingIdx = list.findIndex(
        (r) =>
          r.id === targetItem.id ||
          (r.sellerCode === targetItem.sellerCode &&
            r.targetDate === targetItem.targetDate &&
            r.status === 'EN_ATTENTE_MAGASINIER' &&
            targetItem.status === 'EN_ATTENTE_MAGASINIER')
      )
      if (existingIdx >= 0) {
        list[existingIdx] = targetItem
      } else {
        list.unshift(targetItem)
      }
      list = list.slice(0, 150)
    } else {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 })
    }

    for (const p of paths) {
      await writeJsonAtomically(p, list)
    }

    if (targetItem && targetItem.id) {
      await mirrorLoadingRequestToSupabase(targetItem)
    }

    return NextResponse.json({ success: true, count: list.length, requests: list })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to save loading request' },
      { status: 500 }
    )
  }
}
