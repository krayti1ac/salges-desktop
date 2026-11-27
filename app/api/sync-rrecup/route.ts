import { NextResponse } from 'next/server'
import {
  normalizeSellerCode,
  RRECUP_CARRYOVER_FILE,
  sellerCodesMatch,
  type RRecupCarryoverRecord,
  type RRecupCarryoverStore,
} from '@/lib/operational-loop-service'
import { getCandidateFilePaths, getSharedFilePath, readJsonSafely, updateJsonAtomically } from '@/lib/shared-paths'
import { createClient } from '@/lib/supabase/server'

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const sellerCode = searchParams.get('sellerCode')
    const store = await readJsonSafely<RRecupCarryoverStore>(
      getCandidateFilePaths(RRECUP_CARRYOVER_FILE),
      { updatedAt: '', latest: null, bySeller: {} }
    )

    let carryover: RRecupCarryoverRecord | null = store.latest || null
    if (sellerCode) {
      const norm = normalizeSellerCode(sellerCode)
      const direct = store.bySeller?.[norm]
      if (direct) {
        carryover = direct
      } else {
        const matched = Object.values(store.bySeller || {}).find((r) =>
          sellerCodesMatch(r.vendeurCode, norm)
        )
        carryover = matched || null
      }
    }

    return NextResponse.json({
      success: true,
      carryover,
      bySeller: store.bySeller || {},
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Erreur lecture rRecup' },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const filePath = getSharedFilePath(RRECUP_CARRYOVER_FILE)

    if (body?.action === 'consume') {
      const norm = normalizeSellerCode(body?.sellerCode)
      const nCommande = String(body?.nCommande || '')
      const next = await updateJsonAtomically<RRecupCarryoverStore>(
        filePath,
        { updatedAt: new Date().toISOString(), latest: null, bySeller: {} },
        (current) => {
          const bySeller = { ...(current?.bySeller || {}) }
          if (norm && bySeller[norm]) {
            bySeller[norm] = { ...bySeller[norm], consumedByCommande: nCommande }
          }
          return {
            updatedAt: new Date().toISOString(),
            latest: current?.latest || null,
            bySeller,
          }
        }
      )
      return NextResponse.json({ success: true, bySeller: next.bySeller })
    }

    const record = (body?.carryover || body) as RRecupCarryoverRecord
    if (!record || !Array.isArray(record.articles)) {
      return NextResponse.json({ success: false, error: 'Payload carryover invalide' }, { status: 400 })
    }

    const sellerKey = normalizeSellerCode(record.vendeurCode || record.vendeurNom) || 'DEFAULT'
    const cleanRecord: RRecupCarryoverRecord = {
      ...record,
      vendeurCode: sellerKey,
      timestamp: record.timestamp || Date.now(),
    }

    const next = await updateJsonAtomically<RRecupCarryoverStore>(
      filePath,
      { updatedAt: new Date().toISOString(), latest: null, bySeller: {} },
      (current) => ({
        updatedAt: new Date().toISOString(),
        latest: cleanRecord,
        bySeller: {
          ...(current?.bySeller || {}),
          [sellerKey]: cleanRecord,
        },
      })
    )

    try {
      const supabase = await createClient()
      await supabase.from('rrecup_carryovers').upsert({
        seller_code: sellerKey,
        seller_name: cleanRecord.vendeurNom,
        date_cloture: cleanRecord.dateCloture,
        numero_commande: String(cleanRecord.numeroCommande),
        total_valeur_dh: cleanRecord.totalValeurDH,
        articles: cleanRecord.articles,
        updated_at: new Date().toISOString(),
      })
    } catch {
      // Offline fallback
    }

    return NextResponse.json({
      success: true,
      carryover: cleanRecord,
      bySeller: next.bySeller,
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Erreur sauvegarde rRecup' },
      { status: 500 }
    )
  }
}
