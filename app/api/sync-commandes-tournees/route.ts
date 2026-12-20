import { NextResponse } from 'next/server'
import {
  applyTruckLoadFromBon,
  COMMANDES_TOURNEES_FILE,
  loadCommandesTournees,
  saveCommandesTournees,
} from '@/lib/operational-loop-service'
import { type T15CommandeEntete } from '@/lib/msAccessCommandesTourneesEngine'
import { getSharedFilePath, readJsonSafely, writeJsonAtomically } from '@/lib/shared-paths'

function dedupeBonsByNumero(list: T15CommandeEntete[]): T15CommandeEntete[] {
  const seen = new Set<string>()
  const out: T15CommandeEntete[] = []
  for (const b of list) {
    if (!b || !b.nCommande) continue
    const key = String(b.nCommande).trim().toUpperCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(b)
  }
  return out
}

export async function GET() {
  try {
    const rawBons = await loadCommandesTournees()
    const bons = dedupeBonsByNumero(rawBons)
    if (bons.length !== rawBons.length) {
      await saveCommandesTournees(bons).catch(() => {})
    }
    return NextResponse.json({
      success: true,
      bons,
      count: bons.length,
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Erreur chargement bons F15' },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      action?: 'save_all' | 'upsert_bon' | 'validate_bon'
      bon?: T15CommandeEntete
      bons?: T15CommandeEntete[]
    }

    let nextBons: T15CommandeEntete[] = []

    if (Array.isArray(body?.bons)) {
      nextBons = dedupeBonsByNumero(body.bons)
      await saveCommandesTournees(nextBons)
    } else if (body?.bon) {
      const current = await loadCommandesTournees()
      const idx = current.findIndex((b) => b.nCommande === body.bon!.nCommande)
      if (idx >= 0) {
        nextBons = [...current]
        nextBons[idx] = body.bon
      } else {
        nextBons = [body.bon, ...current]
      }
      await saveCommandesTournees(nextBons)
    } else {
      return NextResponse.json({ success: false, error: 'Payload invalide' }, { status: 400 })
    }

    let syncedLedger = null
    if (body?.action === 'validate_bon' && body?.bon) {
      syncedLedger = await applyTruckLoadFromBon({ ...body.bon, valider: true })
    } else if (body?.bon?.valider) {
      syncedLedger = await applyTruckLoadFromBon(body.bon)
    }

    // Ensure shared file path exists even on initial save
    await readJsonSafely(getSharedFilePath(COMMANDES_TOURNEES_FILE), nextBons).catch(async () => {
      await writeJsonAtomically(getSharedFilePath(COMMANDES_TOURNEES_FILE), nextBons)
    })

    return NextResponse.json({
      success: true,
      bons: nextBons,
      count: nextBons.length,
      syncedLedger,
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Erreur sauvegarde bons F15' },
      { status: 500 }
    )
  }
}
