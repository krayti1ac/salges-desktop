import { NextResponse } from 'next/server'
import { getSharedFilePath, readJsonSafely, writeJsonAtomically } from '@/lib/shared-paths'
import { DEFAULT_EMBALLAGES } from '@/lib/user-emballages'

export async function GET() {
  try {
    const filePath = getSharedFilePath('shared-emballages.json')
    const current = await readJsonSafely<any[]>(filePath, DEFAULT_EMBALLAGES)
    return NextResponse.json({ success: true, emballages: current })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const { emballages } = await req.json()
    if (!Array.isArray(emballages)) {
      return NextResponse.json({ error: 'Array of emballages required' }, { status: 400 })
    }

    const filePath = getSharedFilePath('shared-emballages.json')
    await writeJsonAtomically(filePath, emballages)

    return NextResponse.json({ success: true, count: emballages.length })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed' }, { status: 500 })
  }
}

