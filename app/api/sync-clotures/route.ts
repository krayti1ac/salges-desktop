import { NextResponse } from 'next/server'
import {
  CLOTURES_VENDEURS_FILE,
  computeSellerClotureLiveSnapshot,
  normalizeSellerCode,
  RRECUP_CARRYOVER_FILE,
  type CloturesStore,
  type RRecupCarryoverRecord,
  type RRecupCarryoverStore,
  type SavedClotureEntry,
} from '@/lib/operational-loop-service'
import { getCandidateFilePaths, getSharedFilePath, readJsonSafely, updateJsonAtomically } from '@/lib/shared-paths'
import { createClient } from '@/lib/supabase/server'

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const seller = searchParams.get('seller') || '105'
    const date = searchParams.get('date') || undefined

    const [liveSnapshot, store] = await Promise.all([
      computeSellerClotureLiveSnapshot(seller, date),
      readJsonSafely<CloturesStore>(getCandidateFilePaths(CLOTURES_VENDEURS_FILE), {
        updatedAt: '',
        guichetClosures: [],
        comptoirRecords: [],
      }),
    ])

    return NextResponse.json({
      success: true,
      liveSnapshot,
      savedClotures: store.guichetClosures || [],
      comptoirRecords: store.comptoirRecords || [],
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Erreur lecture clôtures' },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      closure?: SavedClotureEntry
      comptoirRecords?: Array<Record<string, any>>
      carryover?: RRecupCarryoverRecord
      auditLog?: Array<Record<string, any>>
      overrideReason?: string
    }

    // Duplicate-prevention: if a closure with status 'CLOTUREE' already exists
    // for the same (sellerCode + dateCloture), require an explicit overrideReason.
    if (body?.closure) {
      const existingStore = await readJsonSafely<CloturesStore>(
        getCandidateFilePaths(CLOTURES_VENDEURS_FILE),
        { updatedAt: '', guichetClosures: [], comptoirRecords: [] }
      )
      const existing = (existingStore?.guichetClosures || []).find(
        (c) => c.sellerCode === body.closure!.sellerCode && c.dateCloture === body.closure!.dateCloture
      )
      if (existing?.status === 'CLOTUREE' && !body?.overrideReason) {
        return NextResponse.json(
          {
            success: false,
            error: 'Clôture déjà validée (CLOTUREE) — overrideReason requis pour ré-approbation.',
            alreadyClosed: true,
          },
          { status: 409 }
        )
      }
    }

    const nextStore = await updateJsonAtomically<CloturesStore>(
      getSharedFilePath(CLOTURES_VENDEURS_FILE),
      { updatedAt: new Date().toISOString(), guichetClosures: [], comptoirRecords: [] },
      (current) => {
        const guichetClosures = [...(current?.guichetClosures || [])]
        let comptoirRecords = current?.comptoirRecords || []

        if (body?.closure) {
          const closure = { ...body.closure } as any
          if (!closure.status) closure.status = 'CLOTUREE'
          if (Array.isArray(body?.auditLog)) {
            closure.auditLog = [...(closure.auditLog || []), ...body.auditLog]
          }
          const idx = guichetClosures.findIndex((c) => c.id === closure.id)
          if (idx >= 0) {
            guichetClosures[idx] = closure
          } else {
            guichetClosures.unshift(closure)
          }
        }

        if (Array.isArray(body?.comptoirRecords)) {
          comptoirRecords = body.comptoirRecords
        }

        return {
          updatedAt: new Date().toISOString(),
          guichetClosures: guichetClosures.slice(0, 500),
          comptoirRecords: comptoirRecords.slice(0, 500),
        }
      }
    )

    if (body?.carryover && Array.isArray(body.carryover.articles)) {
      const sellerKey = normalizeSellerCode(body.carryover.vendeurCode || body.carryover.vendeurNom) || 'DEFAULT'
      const cleanCarryover: RRecupCarryoverRecord = {
        ...body.carryover,
        vendeurCode: sellerKey,
        timestamp: body.carryover.timestamp || Date.now(),
      }
      await updateJsonAtomically<RRecupCarryoverStore>(
        getSharedFilePath(RRECUP_CARRYOVER_FILE),
        { updatedAt: new Date().toISOString(), latest: null, bySeller: {} },
        (current) => ({
          updatedAt: new Date().toISOString(),
          latest: cleanCarryover,
          bySeller: {
            ...(current?.bySeller || {}),
            [sellerKey]: cleanCarryover,
          },
        })
      )
    }

    if (body?.closure) {
      try {
        const supabase = await createClient()
        await supabase.from('f16_clotures_vendeurs').upsert({
          id: body.closure.id,
          seller_code: body.closure.sellerCode,
          seller_name: body.closure.sellerName,
          date_cloture: body.closure.dateCloture,
          mode: body.closure.mode,
          expected_cash: body.closure.expectedCash,
          actual_cash: body.closure.actualCash,
          cheques_total: body.closure.chequesTotal,
          credit_total: body.closure.creditTotal,
          expenses_total: body.closure.expensesTotal,
          ecart_caisse: body.closure.ecartCaisse,
          ecart_stock_units: body.closure.ecartStockUnits,
          payload: body.closure.payload,
          created_at: body.closure.createdAt,
        })
      } catch {
        // Offline fallback
      }
    }

    return NextResponse.json({
      success: true,
      savedClotures: nextStore.guichetClosures,
      comptoirRecords: nextStore.comptoirRecords,
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Erreur sauvegarde clôture' },
      { status: 500 }
    )
  }
}
