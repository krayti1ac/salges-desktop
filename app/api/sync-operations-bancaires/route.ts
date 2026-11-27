import { NextResponse } from 'next/server'
import { getCandidateFilePaths, getSharedFilePath, readJsonSafely, writeJsonAtomically } from '@/lib/shared-paths'
import { DEFAULT_OPS_BANQUE, DEFAULT_PAYMENT_MODES } from '@/lib/user-ops-banque'

interface OpsBanqueStore {
  operations: string[]
  paymentModes: string[]
}

function normalizeStore(raw: unknown): OpsBanqueStore {
  if (Array.isArray(raw)) {
    return {
      operations: raw.filter((v): v is string => typeof v === 'string' && v.trim() !== ''),
      paymentModes: DEFAULT_PAYMENT_MODES,
    }
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>
    return {
      operations: Array.isArray(obj.operations)
        ? obj.operations.filter((v): v is string => typeof v === 'string' && v.trim() !== '')
        : DEFAULT_OPS_BANQUE,
      paymentModes: Array.isArray(obj.paymentModes)
        ? obj.paymentModes.filter((v): v is string => typeof v === 'string' && v.trim() !== '')
        : DEFAULT_PAYMENT_MODES,
    }
  }
  return {
    operations: DEFAULT_OPS_BANQUE,
    paymentModes: DEFAULT_PAYMENT_MODES,
  }
}

export async function GET() {
  try {
    const raw = await readJsonSafely<unknown>(
      getCandidateFilePaths('shared-operations-bancaires.json'),
      null
    )
    const store = normalizeStore(raw)
    return NextResponse.json({
      success: true,
      operations: store.operations,
      paymentModes: store.paymentModes,
    })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to load bank operations' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const filePath = getSharedFilePath('shared-operations-bancaires.json')
    const currentRaw = await readJsonSafely<unknown>(filePath, null)
    const current = normalizeStore(currentRaw)

    const next: OpsBanqueStore = {
      operations: Array.isArray(body?.operations)
        ? body.operations.filter((v: unknown): v is string => typeof v === 'string' && v.trim() !== '')
        : current.operations,
      paymentModes: Array.isArray(body?.paymentModes)
        ? body.paymentModes.filter((v: unknown): v is string => typeof v === 'string' && v.trim() !== '')
        : current.paymentModes,
    }

    await writeJsonAtomically(filePath, next)
    return NextResponse.json({
      success: true,
      operations: next.operations,
      paymentModes: next.paymentModes,
    })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to save bank operations' }, { status: 500 })
  }
}
