import { NextResponse } from 'next/server'
import {
  computeLiveDailyWarehouseFlux,
  normalizeDateToISO,
  STOCK_DAILY_FILE,
  type DailyStockSnapshot,
} from '@/lib/operational-loop-service'
import { getCandidateFilePaths, getSharedFilePath, readJsonSafely, updateJsonAtomically } from '@/lib/shared-paths'
import { createClient } from '@/lib/supabase/server'

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const dateISO = normalizeDateToISO(searchParams.get('date'))

    const [snapshotsMap, liveFlux] = await Promise.all([
      readJsonSafely<Record<string, DailyStockSnapshot>>(
        getCandidateFilePaths(STOCK_DAILY_FILE),
        {}
      ),
      computeLiveDailyWarehouseFlux(dateISO),
    ])

    const snapshot = snapshotsMap?.[dateISO] || null
    return NextResponse.json({
      success: true,
      dateISO,
      snapshot,
      liveFlux,
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Erreur lecture stock journalier' },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Partial<DailyStockSnapshot>
    const dateISO = normalizeDateToISO(body?.dateISO)
    if (!Array.isArray(body?.items)) {
      return NextResponse.json({ success: false, error: 'items array required' }, { status: 400 })
    }

    const nextSnapshot: DailyStockSnapshot = {
      dateISO,
      veilleDateISO: normalizeDateToISO(body.veilleDateISO || dateISO),
      location: body.location || 'Frigo Central Nador',
      items: body.items,
      updatedAt: new Date().toISOString(),
    }

    await updateJsonAtomically<Record<string, DailyStockSnapshot>>(
      getSharedFilePath(STOCK_DAILY_FILE),
      {},
      (current) => ({
        ...(current && typeof current === 'object' ? current : {}),
        [dateISO]: nextSnapshot,
      })
    )

    // Best-effort Supabase mirror
    try {
      const supabase = await createClient()
      await supabase.from('h15_daily_stock_situations').upsert({
        date_iso: dateISO,
        location: nextSnapshot.location,
        veille_date_iso: nextSnapshot.veilleDateISO,
        items: nextSnapshot.items,
        updated_at: nextSnapshot.updatedAt,
      })
    } catch {
      // Offline fallback active
    }

    return NextResponse.json({
      success: true,
      snapshot: nextSnapshot,
    })
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Erreur sauvegarde stock journalier' },
      { status: 500 }
    )
  }
}
