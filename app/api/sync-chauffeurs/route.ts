import { NextResponse } from 'next/server'
import { getSharedFilePath, readJsonSafely, writeJsonAtomically } from '@/lib/shared-paths'

export async function GET() {
  try {
    const filePath = getSharedFilePath('shared-chauffeurs.json')
    const current = await readJsonSafely<any[]>(filePath, [])
    return NextResponse.json({ success: true, chauffeurs: current })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const chauffeurs = Array.isArray(body) ? body : body.chauffeurs
    if (!Array.isArray(chauffeurs)) {
      return NextResponse.json({ error: 'Array of chauffeurs required' }, { status: 400 })
    }

    const filePath = getSharedFilePath('shared-chauffeurs.json')
    await writeJsonAtomically(filePath, chauffeurs)

    return NextResponse.json({ success: true, count: chauffeurs.length })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed' }, { status: 500 })
  }
}

