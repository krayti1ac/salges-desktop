import { NextResponse } from 'next/server'
import { getCandidateFilePaths, getSharedFilePath, readJsonSafely, writeJsonAtomically } from '@/lib/shared-paths'

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const username = searchParams.get('username')?.trim()
    const current = await readJsonSafely<Record<string, Record<string, boolean>>>(
      getCandidateFilePaths('shared-user-agencies.json'),
      {}
    )
    if (username) {
      const clean = username.replace(/^dafouane\./i, '').trim()
      const noZeros = clean.replace(/^0+/, '')
      const padded3 = noZeros ? noZeros.padStart(3, '0') : ''
      const agenciesMap =
        current[clean] ||
        current[clean.toLowerCase()] ||
        (noZeros ? current[noZeros] : undefined) ||
        (padded3 ? current[padded3] : undefined) ||
        null
      return NextResponse.json({ success: true, username: clean, agenciesMap, userAgencies: current })
    }
    return NextResponse.json({ success: true, userAgencies: current })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const { username, agenciesMap } = await req.json()
    if (!username) return NextResponse.json({ error: 'Username required' }, { status: 400 })

    const filePath = getSharedFilePath('shared-user-agencies.json')
    const current = await readJsonSafely<Record<string, Record<string, boolean>>>(filePath, {})

    const clean = String(username).replace(/^dafouane\./i, '').trim()
    current[clean] = agenciesMap
    const noZeros = clean.replace(/^0+/, '')
    if (noZeros) {
      current[noZeros] = agenciesMap
      current[noZeros.padStart(3, '0')] = agenciesMap
    }
    await writeJsonAtomically(filePath, current)

    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed' }, { status: 500 })
  }
}
