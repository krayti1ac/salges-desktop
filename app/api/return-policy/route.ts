import { NextResponse } from 'next/server'
import {
  computeReturnMetricsContext,
  readReturnPolicy,
  saveReturnPolicy,
  setGlobalReturnOverride,
  validateReturnAgainstPolicy,
} from '@/lib/return-policy-server'
import { isGlobalOverrideActive } from '@/lib/return-policy'

export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const clientId = url.searchParams.get('clientId')
    const clientCode = url.searchParams.get('clientCode')
    const sellerId = url.searchParams.get('sellerId')
    const sellerCode = url.searchParams.get('sellerCode')
    const referenceDate = url.searchParams.get('date') || undefined

    const policy = await readReturnPolicy()
    const globalOverrideActive = isGlobalOverrideActive(policy)

    if (clientId || clientCode || sellerId || sellerCode) {
      const context = await computeReturnMetricsContext({
        clientId,
        clientCode,
        sellerId,
        sellerCode,
        referenceDate,
      })
      return NextResponse.json({
        success: true,
        policy,
        globalOverrideActive,
        context,
      })
    }

    return NextResponse.json({
      success: true,
      policy,
      globalOverrideActive,
    })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Erreur lors du chargement de la politique retours' },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()

    // Dry-run validation mode
    if (body?.action === 'validate') {
      const { policy, evaluation } = await validateReturnAgainstPolicy({
        clientId: body.clientId,
        clientCode: body.clientCode,
        sellerId: body.sellerId,
        sellerCode: body.sellerCode,
        pendingReturnAmountDH: Number(body.pendingReturnAmountDH || 0),
        items: Array.isArray(body.items) ? body.items : [],
        referenceDate: body.referenceDate,
      })
      return NextResponse.json({
        success: true,
        policy,
        evaluation,
      })
    }

    const incoming = body?.policy && typeof body.policy === 'object' ? body.policy : body
    const saved = await saveReturnPolicy(incoming, body?.updatedBy)

    return NextResponse.json({
      success: true,
      policy: saved,
      globalOverrideActive: isGlobalOverrideActive(saved),
    })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Erreur lors de la sauvegarde de la politique retours' },
      { status: 500 }
    )
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json()
    const saved = await setGlobalReturnOverride({
      enabled: Boolean(body?.enabled),
      expiresAt: body?.expiresAt ?? null,
      reason: body?.reason,
      activatedBy: body?.activatedBy || 'admin',
    })
    return NextResponse.json({
      success: true,
      policy: saved,
      globalOverrideActive: isGlobalOverrideActive(saved),
    })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Erreur lors de la mise à jour de la dérogation globale' },
      { status: 500 }
    )
  }
}
