import { NextResponse } from 'next/server'
import { getSharedFilePath, readJsonSafely, writeJsonAtomically } from '@/lib/shared-paths'

export async function GET() {
  try {
    const filePath = getSharedFilePath('shared-banks.json')
    const current = await readJsonSafely<any[]>(filePath, [])
    return NextResponse.json({ success: true, banks: current })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const banks = Array.isArray(body) ? body : body.banks
    if (!Array.isArray(banks)) {
      return NextResponse.json({ error: 'Array of banks required' }, { status: 400 })
    }

    const filePath = getSharedFilePath('shared-banks.json')
    await writeJsonAtomically(filePath, banks)

    return NextResponse.json({ success: true, count: banks.length })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed' }, { status: 500 })
  }
}

