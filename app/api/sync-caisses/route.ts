import { NextResponse } from 'next/server'
import { getSharedFilePath, readJsonSafely, writeJsonAtomically } from '@/lib/shared-paths'
import { DEFAULT_CAISSES_LIST } from '@/lib/user-caisses'

export async function GET() {
  try {
    const filePath = getSharedFilePath('shared-caisses.json')
    const current = await readJsonSafely<any[]>(filePath, DEFAULT_CAISSES_LIST)
    return NextResponse.json({ success: true, caisses: current })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const { caisses } = await req.json()
    if (!Array.isArray(caisses)) {
      return NextResponse.json({ error: 'Array of caisses required' }, { status: 400 })
    }

    const filePath = getSharedFilePath('shared-caisses.json')
    await writeJsonAtomically(filePath, caisses)

    return NextResponse.json({ success: true, count: caisses.length })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed' }, { status: 500 })
  }
}

