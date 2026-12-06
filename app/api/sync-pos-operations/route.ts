import { NextResponse } from 'next/server'
import { createSharedCollectionHandlers } from '@/lib/shared-json-route'
import { POS_OPERATIONS_FILE, type PosOperationRecord } from '@/lib/operational-loop-service'
import { createClient } from '@/lib/supabase/server'

const baseHandlers = createSharedCollectionHandlers<PosOperationRecord>({
  filename: POS_OPERATIONS_FILE,
  collectionKey: 'operations',
  maxItems: 2000,
  idField: 'id',
})

export async function GET(req: Request) {
  const baseRes = await (baseHandlers.GET as (r?: Request) => Promise<Response>)(req)
  const payload = await baseRes.json().catch(() => ({ success: true, operations: [] }))
  const blobOps: PosOperationRecord[] = Array.isArray(payload?.operations) ? payload.operations : []

  if (process.env.NODE_TEST_CONTEXT) {
    return NextResponse.json({ ...payload, operations: blobOps, count: blobOps.length })
  }

  try {
    const supabase = await createClient()
    const supaRes = await Promise.race([
      supabase
        .from('pos_field_operations')
        .select('id, op_type, seller_code, seller_id, client_code, amount, payload, created_at')
        .order('created_at', { ascending: false })
        .limit(500),
      new Promise<{ data: null; error: Error }>((resolve) =>
        setTimeout(() => resolve({ data: null, error: new Error('timeout') }), 1500)
      ),
    ])

    const rows = Array.isArray(supaRes?.data) ? supaRes.data : []
    if (rows.length > 0) {
      const byId = new Map<string, PosOperationRecord>()
      for (const op of blobOps) {
        if (op?.id) byId.set(String(op.id), op)
      }
      for (const r of rows) {
        const id = String(r.id || '')
        if (!id || byId.has(id)) continue
        const p = (r.payload && typeof r.payload === 'object' ? r.payload : {}) as Record<string, any>
        byId.set(id, {
          ...p,
          id,
          opType: (p.opType || r.op_type || 'EXPENSE') as PosOperationRecord['opType'],
          sellerCode: String(p.sellerCode ?? r.seller_code ?? ''),
          sellerId: p.sellerId ?? r.seller_id ?? undefined,
          clientCode: p.clientCode ?? r.client_code ?? undefined,
          amount: Number(p.amount ?? r.amount ?? 0),
          date: String(p.date || r.created_at || new Date().toISOString()).slice(0, 10),
          createdAt: String(p.createdAt || r.created_at || new Date().toISOString()),
          status: p.status || 'approved',
        })
      }
      const merged = Array.from(byId.values()).sort((a, b) =>
        String(b.createdAt || b.date || '').localeCompare(String(a.createdAt || a.date || ''))
      )
      return NextResponse.json({ success: true, operations: merged, count: merged.length })
    }
  } catch {
    // Fallback gracefully to blob/shared operations only
  }

  return NextResponse.json({ ...payload, operations: blobOps, count: blobOps.length })
}

function extractOperationsToMirror(payload: any): PosOperationRecord[] {
  if (!payload || typeof payload !== 'object') return []
  if (payload.action === 'delete') return []
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload.operations)) return payload.operations
  if (Array.isArray(payload.items)) return payload.items
  if (payload.item && typeof payload.item === 'object' && payload.item.id) return [payload.item]
  if (payload.id !== undefined) return [payload as PosOperationRecord]
  return []
}

async function mirrorPosOperationsToSupabase(operations: PosOperationRecord[]): Promise<void> {
  if (process.env.NODE_TEST_CONTEXT || operations.length === 0) return
  try {
    const supabase = await createClient()
    const rows = operations
      .filter((op) => op && op.id && op.opType)
      .slice(0, 200)
      .map((op) => ({
        id: String(op.id),
        op_type: String(op.opType),
        seller_code: op.sellerCode ?? null,
        seller_id: op.sellerId ?? null,
        client_code: op.clientCode ?? null,
        amount: Number(op.amount || 0),
        payload: op,
        created_at: op.createdAt || new Date().toISOString(),
      }))
    if (rows.length === 0) return
    await Promise.race([
      supabase.from('pos_field_operations').upsert(rows),
      new Promise((resolve) => setTimeout(resolve, 800)),
    ])
  } catch {
    // Offline fallback active
  }
}

export async function POST(req: Request) {
  const payload = await req.clone().json().catch(() => null)
  const res = await baseHandlers.POST(req)
  if (res.ok && payload) {
    const ops = extractOperationsToMirror(payload)
    await mirrorPosOperationsToSupabase(ops)
  }
  return res
}
