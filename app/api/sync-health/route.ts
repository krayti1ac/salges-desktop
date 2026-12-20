import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getCandidateFilePaths, readJsonSafely } from '@/lib/shared-paths'
import {
  classifySyncHealthRow,
  computeSyncHealthSummary,
  resolveLatestPosVersionFromRows,
  sortEvaluatedSyncHealthRows,
  type PosSyncHealthRow,
} from '@/lib/sync-health-engine'

const SYNC_HEALTH_FILE = 'shared-sync-health.json'

interface StoredSyncHealthDoc {
  latestPosVersion?: string
  latestPosBuild?: number
  updatedAt?: string
  sellers?: Record<string, PosSyncHealthRow>
}

async function fetchRemotePosLatestVersion(): Promise<string | null> {
  const posBaseUrl = (
    process.env.NEXT_PUBLIC_POS_APP_URL ||
    process.env.POS_APP_URL ||
    ''
  )
    .trim()
    .replace(/\/$/, '')
  if (!posBaseUrl) return null

  try {
    const res = await fetch(`${posBaseUrl}/api/version`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    })
    if (!res.ok) return null
    const json = (await res.json()) as { version?: string }
    return typeof json?.version === 'string' && json.version.trim()
      ? json.version.trim()
      : null
  } catch {
    return null
  }
}

export async function GET() {
  try {
    const mergedBySeller = new Map<string, PosSyncHealthRow>()
    let hasSupabaseData = false
    let hasLocalData = false

    // 1. Primary cloud source: Supabase public.pos_sync_health
    try {
      const supabase = await createClient()
      const { data, error } = await supabase
        .from('pos_sync_health')
        .select('*')
        .order('last_heartbeat_at', { ascending: false })

      if (!error && Array.isArray(data)) {
        for (const raw of data as PosSyncHealthRow[]) {
          const code = String(raw?.seller_code || '').trim()
          if (!code) continue
          mergedBySeller.set(code, raw)
          hasSupabaseData = true
        }
      }
    } catch {
      // Fall back to local/Blob shared-sync-health.json
    }

    // 2. Local / shared bus fallback
    let localLatestVersion: string | null = null
    try {
      const localDoc = await readJsonSafely<StoredSyncHealthDoc>(
        getCandidateFilePaths(SYNC_HEALTH_FILE),
        { sellers: {} }
      )
      if (localDoc?.latestPosVersion) {
        localLatestVersion = String(localDoc.latestPosVersion).trim()
      }
      if (localDoc?.sellers && typeof localDoc.sellers === 'object') {
        for (const [key, raw] of Object.entries(localDoc.sellers)) {
          if (!raw || typeof raw !== 'object') continue
          const code = String(raw.seller_code || key || '').trim()
          if (!code) continue
          hasLocalData = true
          const existing = mergedBySeller.get(code)
          if (
            !existing ||
            String(raw.last_heartbeat_at || '') > String(existing.last_heartbeat_at || '')
          ) {
            mergedBySeller.set(code, { ...raw, seller_code: code })
          }
        }
      }
    } catch {
      // ignore local fallback read errors
    }

    const rawRows = Array.from(mergedBySeller.values())
    const envLatest =
      (process.env.NEXT_PUBLIC_POS_LATEST_VERSION || process.env.POS_LATEST_VERSION || '').trim() ||
      null
    const remoteLatest = envLatest ? null : await fetchRemotePosLatestVersion()
    const explicitLatest = envLatest || remoteLatest || localLatestVersion
    const latestVersion = resolveLatestPosVersionFromRows(rawRows, explicitLatest)

    const nowMs = Date.now()
    const evaluated = sortEvaluatedSyncHealthRows(
      rawRows.map((row) => classifySyncHealthRow(row, { latestVersion, nowMs }))
    )
    const summary = computeSyncHealthSummary(evaluated)

    const source =
      hasSupabaseData && hasLocalData
        ? 'hybrid'
        : hasSupabaseData
          ? 'supabase'
          : hasLocalData
            ? 'local'
            : 'empty'

    return NextResponse.json(
      {
        success: true,
        source,
        latestVersion,
        fetchedAt: new Date(nowMs).toISOString(),
        summary,
        devices: evaluated,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    )
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load sync health'
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
