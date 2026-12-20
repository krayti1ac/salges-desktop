import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getSharedFilePath, readJsonSafely, updateJsonAtomically, writeJsonAtomically } from '@/lib/shared-paths'

function getSharedPaths() {
  return {
    clientsPath: getSharedFilePath('shared-clients-data.json'),
    affectationsPath: getSharedFilePath('shared-affectations.json'),
  }
}

function buildOwnerVariants(raw: string): string[] {
  const clean = String(raw || '').replace(/^dafouane\./i, '').trim()
  if (!clean) return []
  const codeOnly = clean.includes(':') ? clean.split(':')[0].trim() : clean
  const out = new Set<string>([clean, codeOnly])
  if (/^\d+$/.test(codeOnly)) {
    const stripped = codeOnly.replace(/^0+/, '') || '0'
    out.add(stripped)
    out.add(stripped.padStart(3, '0'))
  }
  return Array.from(out).filter(Boolean)
}

async function mirrorAffectationsToSupabase(ownerCode: string, map: Record<string, boolean>) {
  if (process.env.NODE_TEST_CONTEXT || !process.env.NEXT_PUBLIC_SUPABASE_URL) return
  try {
    const supabase = await createClient()
    await Promise.race([
      supabase.rpc('pos_sync_affectations', {
        p_view_type: 'clients',
        p_owner_code: ownerCode,
        p_map: map,
      }),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ])
  } catch {
    // Non-blocking fallback
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const ownerCode = searchParams.get('ownerCode')
    const { affectationsPath } = getSharedPaths()

    const affectations = await readJsonSafely<Record<string, Record<string, boolean>>>(affectationsPath, {})

    if (ownerCode) {
      const variants = buildOwnerVariants(ownerCode)
      let map: Record<string, boolean> | null = null
      for (const v of variants) {
        if (affectations[v]) {
          map = affectations[v]
          break
        }
      }
      return NextResponse.json({ success: true, ownerCode, affectedMap: map })
    }

    return NextResponse.json({ success: true, affectations })
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const { ownerCode, affectedMap, clients, targetOwnerCode, targetAffectedMap } = body

    if (!ownerCode && !clients) {
      return NextResponse.json({ error: 'ownerCode or clients required' }, { status: 400 })
    }

    const { affectationsPath, clientsPath } = getSharedPaths()

    // 1. Update shared-affectations.json atomically (with padded/unpadded code variants)
    if (ownerCode && affectedMap) {
      const clean = String(ownerCode).replace(/^dafouane\./i, '').trim()
      const targetClean = targetOwnerCode ? String(targetOwnerCode).replace(/^dafouane\./i, '').trim() : ''

      await updateJsonAtomically<Record<string, Record<string, boolean>>>(affectationsPath, {}, (current) => {
        const next = { ...(current && typeof current === 'object' ? current : {}) }
        for (const v of buildOwnerVariants(clean)) {
          next[v] = affectedMap
        }
        if (targetClean && targetAffectedMap) {
          for (const v of buildOwnerVariants(targetClean)) {
            next[v] = targetAffectedMap
          }
        }
        return next
      })

      await mirrorAffectationsToSupabase(clean, affectedMap)
      if (targetClean && targetAffectedMap) {
        await mirrorAffectationsToSupabase(targetClean, targetAffectedMap)
      }
    }

    // 2. Update shared-clients-data.json if updated clients provided
    if (Array.isArray(clients) && clients.length > 0) {
      await writeJsonAtomically(clientsPath, clients)
    }

    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed' }, { status: 500 })
  }
}
