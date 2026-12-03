import { createSharedCollectionHandlers } from '@/lib/shared-json-route'
import { POS_OPERATIONS_FILE, type PosOperationRecord } from '@/lib/operational-loop-service'
import { createClient } from '@/lib/supabase/server'

const baseHandlers = createSharedCollectionHandlers<PosOperationRecord>({
  filename: POS_OPERATIONS_FILE,
  collectionKey: 'operations',
  maxItems: 2000,
  idField: 'id',
})

export const GET = baseHandlers.GET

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
