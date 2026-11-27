import { NextResponse } from 'next/server'
import { getConsolidatedYocomAndLivePosData } from '@/lib/yocom-history-service'

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const sectionParam = (searchParams.get('section') || 'all') as 'all' | 'stats' | 'clients' | 'bls'
    const section = ['all', 'stats', 'clients', 'bls'].includes(sectionParam) ? sectionParam : 'all'
    const forceRebuild = searchParams.get('rebuild') === 'true'

    const data = await getConsolidatedYocomAndLivePosData(section, forceRebuild)
    return NextResponse.json({
      success: true,
      ...data,
    })
  } catch (err: unknown) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : 'Erreur chargement historique YOCOM',
      },
      { status: 500 }
    )
  }
}
