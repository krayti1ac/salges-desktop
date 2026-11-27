import { NextResponse } from 'next/server'
import { getSharedFilePath, readJsonSafely, writeJsonAtomically } from '@/lib/shared-paths'

export async function GET() {
  try {
    const filePath = getSharedFilePath('shared-suppliers.json')
    const current = await readJsonSafely<any[]>(filePath, [])
    return NextResponse.json({ success: true, suppliers: current })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const suppliers = Array.isArray(body) ? body : body.suppliers
    if (!Array.isArray(suppliers)) {
      return NextResponse.json({ error: 'Array of suppliers required' }, { status: 400 })
    }

    const filePath = getSharedFilePath('shared-suppliers.json')
    await writeJsonAtomically(filePath, suppliers)

    return NextResponse.json({ success: true, count: suppliers.length })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed' }, { status: 500 })
  }
}

