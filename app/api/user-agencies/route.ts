import { NextResponse } from 'next/server'
import { getAgenciesForAdmin } from '@/lib/actions/admin'
import { getCandidateFilePaths, readJsonSafely } from '@/lib/shared-paths'
import { findUserCredentialRecord, getUserLookupVariants } from '@/lib/user-credentials-store'

export const dynamic = 'force-dynamic'

function parseSynthesizedAgency(rawLabel: string): { id: string; code: string; name: string; active: boolean } | null {
  const clean = rawLabel.trim()
  if (!clean) return null
  const code = clean.includes(':') ? clean.split(':')[0].trim() : clean
  if (!code) return null
  let name = clean.includes(':') ? clean.split(':').slice(1).join(':').trim() : clean
  if (name.toLowerCase().startsWith(code.toLowerCase() + ':')) {
    name = name.slice(code.length + 1).trim() || code
  }
  return { id: code, code, name: name || code, active: true }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const rawUsername = searchParams.get('username')?.trim()

    if (!rawUsername) {
      return NextResponse.json(
        { error: 'Username parameter required' },
        { status: 400 }
      )
    }

    const username = rawUsername.replace(/^dafouane\./i, '').trim()
    const isAdmin = username.toLowerCase() === 'admin'
    const allAgencies = await getAgenciesForAdmin()

    if (isAdmin) {
      return NextResponse.json({
        success: true,
        username,
        authorizedAgencies: allAgencies.map((a) => ({
          id: a.id,
          code: a.code,
          name: a.name,
          active: a.active !== false,
        })),
        isAdmin: true,
      })
    }

    const sharedRaw = await readJsonSafely<Record<string, unknown>>(
      getCandidateFilePaths('shared-user-agencies.json'),
      {}
    )
    const variants = getUserLookupVariants(username)
    let userAgMap: Record<string, boolean> | null = null

    if (sharedRaw && typeof sharedRaw === 'object') {
      const merged: Record<string, boolean> = {}
      let foundAny = false
      for (const v of variants) {
        if (v.startsWith('_')) continue
        const entry = sharedRaw[v]
        if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
          for (const [k, val] of Object.entries(entry as Record<string, unknown>)) {
            if (!k.startsWith('_') && Boolean(val)) {
              merged[k] = true
              foundAny = true
            }
          }
        }
      }
      if (foundAny) userAgMap = merged
    }

    if (!userAgMap) {
      const cred = await findUserCredentialRecord(username)
      if (cred?.authorizedAgencies && typeof cred.authorizedAgencies === 'object') {
        userAgMap = cred.authorizedAgencies
      }
    }

    const authorizedAgencies: Array<{ id: string; code: string; name: string; active: boolean }> = []
    if (userAgMap) {
      const trueParsed = Object.entries(userAgMap)
        .filter(([k, val]) => !k.startsWith('_') && Boolean(val))
        .map(([k]) => {
          const trimmed = k.trim()
          const normFull = trimmed.replace(/\s*:\s*/, ':').toLowerCase()
          const codeLower = (trimmed.includes(':') ? trimmed.split(':')[0] : trimmed).trim().toLowerCase()
          return { raw: trimmed, normFull, codeLower }
        })
        .filter((item) => Boolean(item.codeLower))

      const matchedCodes = new Set<string>()
      for (const ag of allAgencies) {
        const agCodeLower = ag.code.toLowerCase()
        const agNameLower = ag.name.toLowerCase()
        const agFullLower = `${ag.code}:${ag.name}`.toLowerCase()
        const hit = trueParsed.some(
          (tk) => tk.codeLower === agCodeLower || tk.normFull === agNameLower || tk.normFull === agFullLower
        )
        if (hit) {
          authorizedAgencies.push({ id: ag.id, code: ag.code, name: ag.name, active: ag.active !== false })
          matchedCodes.add(agCodeLower)
        }
      }

      // Synthesize any authorized agency missing from catalog
      const unmatchedByCode = new Map<string, string>()
      for (const tk of trueParsed) {
        if (matchedCodes.has(tk.codeLower)) continue
        const existing = unmatchedByCode.get(tk.codeLower)
        if (!existing || (!existing.includes(':') && tk.raw.includes(':'))) {
          unmatchedByCode.set(tk.codeLower, tk.raw)
        }
      }
      for (const rawLabel of unmatchedByCode.values()) {
        const synth = parseSynthesizedAgency(rawLabel)
        if (synth) authorizedAgencies.push(synth)
      }
    }

    authorizedAgencies.sort((a, b) =>
      a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: 'base' })
    )

    return NextResponse.json({
      success: true,
      username,
      authorizedAgencies,
      isAdmin: false,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed'
    return NextResponse.json(
      { error: message },
      { status: 500 }
    )
  }
}