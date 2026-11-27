import { NextResponse } from 'next/server'
import { getCandidateFilePaths, getSharedFilePath, readJsonSafely, writeJsonAtomically } from '@/lib/shared-paths'
import { DEFAULT_MOTIFS_AVARIES, DEFAULT_REMARQUES_VISITES } from '@/lib/user-remarques'

interface RemarquesStore {
  visiteRemarques: string[]
  motifsAvaries: string[]
}

function normalizeStore(raw: unknown): RemarquesStore {
  if (Array.isArray(raw)) {
    return {
      visiteRemarques: raw.filter((v): v is string => typeof v === 'string' && v.trim() !== ''),
      motifsAvaries: DEFAULT_MOTIFS_AVARIES,
    }
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>
    return {
      visiteRemarques: Array.isArray(obj.visiteRemarques)
        ? obj.visiteRemarques.filter((v): v is string => typeof v === 'string' && v.trim() !== '')
        : DEFAULT_REMARQUES_VISITES,
      motifsAvaries: Array.isArray(obj.motifsAvaries)
        ? obj.motifsAvaries.filter((v): v is string => typeof v === 'string' && v.trim() !== '')
        : DEFAULT_MOTIFS_AVARIES,
    }
  }
  return {
    visiteRemarques: DEFAULT_REMARQUES_VISITES,
    motifsAvaries: DEFAULT_MOTIFS_AVARIES,
  }
}

export async function GET() {
  try {
    const raw = await readJsonSafely<unknown>(
      getCandidateFilePaths('shared-remarques-visites.json'),
      null
    )
    const store = normalizeStore(raw)
    return NextResponse.json({
      success: true,
      visiteRemarques: store.visiteRemarques,
      motifsAvaries: store.motifsAvaries,
    })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to load remarques' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const filePath = getSharedFilePath('shared-remarques-visites.json')
    const currentRaw = await readJsonSafely<unknown>(filePath, null)
    const current = normalizeStore(currentRaw)

    const next: RemarquesStore = {
      visiteRemarques: Array.isArray(body?.visiteRemarques)
        ? body.visiteRemarques.filter((v: unknown): v is string => typeof v === 'string' && v.trim() !== '')
        : current.visiteRemarques,
      motifsAvaries: Array.isArray(body?.motifsAvaries)
        ? body.motifsAvaries.filter((v: unknown): v is string => typeof v === 'string' && v.trim() !== '')
        : current.motifsAvaries,
    }

    await writeJsonAtomically(filePath, next)
    return NextResponse.json({
      success: true,
      visiteRemarques: next.visiteRemarques,
      motifsAvaries: next.motifsAvaries,
    })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to save remarques' }, { status: 500 })
  }
}
