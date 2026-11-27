import { NextResponse } from 'next/server'
import { getSharedFilePath, readJsonSafely, writeJsonAtomically } from '@/lib/shared-paths'

export async function GET() {
  try {
    const filePath = getSharedFilePath('shared-agencies.json')
    const current = await readJsonSafely<any[]>(filePath, [])
    return NextResponse.json({ success: true, agencies: current })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const { agencies } = await req.json()
    if (!Array.isArray(agencies)) {
      return NextResponse.json({ error: 'Array of agencies required' }, { status: 400 })
    }

    const filePath = getSharedFilePath('shared-agencies.json')
    await writeJsonAtomically(filePath, agencies)

    return NextResponse.json({ success: true, count: agencies.length })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed' }, { status: 500 })
  }
}

