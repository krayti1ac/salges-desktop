import { NextResponse } from 'next/server'
import { getSharedFilePath, readJsonSafely, writeJsonAtomically } from '@/lib/shared-paths'

function getSharedPaths() {
  return {
    clientsPath: getSharedFilePath('shared-clients-data.json'),
    affectationsPath: getSharedFilePath('shared-affectations.json'),
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const ownerCode = searchParams.get('ownerCode')
    const { affectationsPath } = getSharedPaths()

    const affectations = await readJsonSafely<Record<string, Record<string, boolean>>>(affectationsPath, {})

    if (ownerCode) {
      const clean = ownerCode.replace(/^dafouane\./i, '').trim()
      const codeOnly = clean.includes(':') ? clean.split(':')[0].trim() : clean
      const map = affectations[clean] || affectations[codeOnly] || null
      return NextResponse.json({ success: true, ownerCode, affectedMap: map })
    }

    return NextResponse.json({ success: true, affectations })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed' }, { status: 500 })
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

    // 1. Update shared-affectations.json
    if (ownerCode && affectedMap) {
      const currentAff = await readJsonSafely<Record<string, Record<string, boolean>>>(affectationsPath, {})

      const clean = String(ownerCode).replace(/^dafouane\./i, '').trim()
      const codeOnly = clean.includes(':') ? clean.split(':')[0].trim() : clean

      currentAff[clean] = affectedMap
      if (codeOnly) {
        currentAff[codeOnly] = affectedMap
      }

      if (targetOwnerCode && targetAffectedMap) {
        const targetClean = String(targetOwnerCode).replace(/^dafouane\./i, '').trim()
        const targetCodeOnly = targetClean.includes(':') ? targetClean.split(':')[0].trim() : targetClean
        currentAff[targetClean] = targetAffectedMap
        if (targetCodeOnly) {
          currentAff[targetCodeOnly] = targetAffectedMap
        }
      }

      await writeJsonAtomically(affectationsPath, currentAff)
    }

    // 2. Update shared-clients-data.json if updated clients provided
    if (Array.isArray(clients) && clients.length > 0) {
      await writeJsonAtomically(clientsPath, clients)
    }

    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed' }, { status: 500 })
  }
}
