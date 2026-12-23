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
import {
  mapCloudRowToSavedCloture,
  mapSavedClotureToCloudRow,
  mergeClotureEntries,
} from '@/lib/comptabilite/cloture-cloud-mapper'

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const seller = searchParams.get('seller') || '105'
    const date = searchParams.get('date') || undefined

    const [liveSnapshot] = await Promise.all([computeSellerClotureLiveSnapshot(seller, date)])

    let cloudEntries: SavedClotureEntry[] = []
    try {
      const supabase = await createClient()
      const { data } = await supabase
        .from('pos_cloud_clotures')
        .select('*')
        .order('created_at', { ascending: false })
      if (Array.isArray(data)) {
        cloudEntries = data.map((r) => mapCloudRowToSavedCloture(r))
      }
    } catch {
      cloudEntries = []
    }

    let localEntries: SavedClotureEntry[] = []
    try {
      const store = await readJsonSafely<CloturesStore>(getCandidateFilePaths(CLOTURES_VENDEURS_FILE), {
        updatedAt: '',
        guichetClosures: [],
        comptoirRecords: [],
      })
      localEntries = store?.guichetClosures || []
    } catch {
      localEntries = []
    }

    const merged = mergeClotureEntries(cloudEntries, localEntries)

    return NextResponse.json({
      success: true,
      liveSnapshot,
      savedClotures: merged,
      guichetClosures: merged,
      comptoirRecords: [],
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Erreur lecture clÃ´tures' },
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

    if (body?.closure) {
      // Cloud duplicate check first
      let alreadyClosed = false
      try {
        const supabase = await createClient()
        const { data } = await supabase
          .from('pos_cloud_clotures')
          .select('id,status')
          .eq('seller_code', body.closure.sellerCode)
          .eq('date_cloture', body.closure.dateCloture)
          .eq('status', 'CLOTUREE')
        if (Array.isArray(data) && data.length > 0 && !(body?.overrideReason && body.overrideReason.trim())) {
          alreadyClosed = true
        }
      } catch {
        alreadyClosed = false
      }
      if (alreadyClosed) {
        return NextResponse.json(
          {
            success: false,
            error: 'ClÃ´ture dÃ©jÃ  validÃ©e (CLOTUREE) â€” overrideReason requis pour rÃ©-approbation.',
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

    let syncedToCloud = false
    let cloudEntry: SavedClotureEntry | null = null
    if (body?.closure) {
      const closure = { ...body.closure } as any
      if (!closure.status) closure.status = 'CLOTUREE'
      if (Array.isArray(body?.auditLog)) {
        closure.auditLog = [...(closure.auditLog || []), ...body.auditLog]
      }
      cloudEntry = closure as SavedClotureEntry
      try {
        const supabase = await createClient()
        const payload = mapSavedClotureToCloudRow(cloudEntry as any)
        const { error } = await supabase.from('pos_cloud_clotures').upsert(payload, { onConflict: 'id' })
        if (!error) syncedToCloud = true
      } catch {
        syncedToCloud = false
      }
    }

    // EROFS-safe local fallback already done above (updateJsonAtomically may throw on read-only fs)
    // but wrap any remaining local writes defensively (already wrapped).

    return NextResponse.json({
      success: true,
      savedClotures: nextStore.guichetClosures,
      comptoirRecords: nextStore.comptoirRecords,
      guichetClosures: nextStore.guichetClosures,
      entry: cloudEntry,
      syncedToCloud,
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Erreur sauvegarde clÃ´ture' },
      { status: 500 }
    )
  }
}
