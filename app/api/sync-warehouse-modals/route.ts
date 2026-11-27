import { NextResponse } from 'next/server'
import {
  ABIMES_T46_FILE,
  FRIGO_H15_FILE,
  REDRESSEMENTS_T47_FILE,
} from '@/lib/operational-loop-service'
import { SEED_ABIMES_RECORDS } from '@/lib/msAccessAbimesEngine'
import { SEED_H15_FRIGO_6172_ENTETE } from '@/lib/msAccessFrigoEngine'
import { SEED_REDRESSEMENTS_ENTETES } from '@/lib/msAccessRedressementEngine'
import { getCandidateFilePaths, getSharedFilePath, readJsonSafely, writeJsonAtomically } from '@/lib/shared-paths'

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const kind = searchParams.get('kind')

    if (kind === 'frigo') {
      const frigo = await readJsonSafely(
        getCandidateFilePaths(FRIGO_H15_FILE),
        SEED_H15_FRIGO_6172_ENTETE
      )
      return NextResponse.json({ success: true, data: frigo })
    }

    if (kind === 'abimes') {
      const abimes = await readJsonSafely(
        getCandidateFilePaths(ABIMES_T46_FILE),
        SEED_ABIMES_RECORDS
      )
      return NextResponse.json({ success: true, data: abimes })
    }

    if (kind === 'redressements') {
      const redressements = await readJsonSafely(
        getCandidateFilePaths(REDRESSEMENTS_T47_FILE),
        SEED_REDRESSEMENTS_ENTETES
      )
      return NextResponse.json({ success: true, data: redressements })
    }

    const [frigo, abimes, redressements] = await Promise.all([
      readJsonSafely(getCandidateFilePaths(FRIGO_H15_FILE), SEED_H15_FRIGO_6172_ENTETE),
      readJsonSafely(getCandidateFilePaths(ABIMES_T46_FILE), SEED_ABIMES_RECORDS),
      readJsonSafely(getCandidateFilePaths(REDRESSEMENTS_T47_FILE), SEED_REDRESSEMENTS_ENTETES),
    ])
    return NextResponse.json({ success: true, frigo, abimes, redressements })
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Erreur lecture entrepôt' },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      kind?: 'frigo' | 'abimes' | 'redressements'
      data?: unknown
    }
    if (!body?.kind || body.data === undefined) {
      return NextResponse.json({ success: false, error: 'kind and data required' }, { status: 400 })
    }

    const filenameMap = {
      frigo: FRIGO_H15_FILE,
      abimes: ABIMES_T46_FILE,
      redressements: REDRESSEMENTS_T47_FILE,
    } as const

    const filename = filenameMap[body.kind]
    if (!filename) {
      return NextResponse.json({ success: false, error: 'Invalid kind' }, { status: 400 })
    }

    const payload =
      body.kind === 'frigo' && body.data && typeof body.data === 'object' && !Array.isArray(body.data)
        ? { ...(body.data as Record<string, unknown>), savedAt: new Date().toISOString() }
        : body.data

    await writeJsonAtomically(getSharedFilePath(filename), payload)
    return NextResponse.json({ success: true, kind: body.kind, data: payload })
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Erreur sauvegarde entrepôt' },
      { status: 500 }
    )
  }
}
