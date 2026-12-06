import { NextResponse } from 'next/server'
import { getCandidateFilePaths, readJsonSafely, writeJsonAtomically } from '@/lib/shared-paths'

function getChargementPrepPaths() {
  return getCandidateFilePaths('shared-chargement-prep.json')
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const requestId = searchParams.get('requestId')
    if (!requestId) {
      return NextResponse.json({ error: 'requestId required' }, { status: 400 })
    }
    const paths = getChargementPrepPaths()
    const data = await readJsonSafely<Record<string, any[]>>(paths, {})
    return NextResponse.json({
      success: true,
      preparation: data[requestId] || null,
    })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to read chargement prep' },
      { status: 500 }
    )
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const { requestId, preparation } = body
    if (!requestId || !Array.isArray(preparation)) {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 })
    }
    const paths = getChargementPrepPaths()
    const existing = await readJsonSafely<Record<string, any[]>>(paths, {})
    existing[requestId] = preparation
    for (const p of paths) {
      await writeJsonAtomically(p, existing)
    }
    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to save chargement prep' },
      { status: 500 }
    )
  }
}