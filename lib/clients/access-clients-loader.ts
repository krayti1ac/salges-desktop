import type { ClientRow } from '@/lib/clients/admin-clients-utils'

export type AccessClientsArchiveMode = 'full' | 'compact'

export interface AccessClientsArchiveMeta {
  secteurs: string[]
  commerciaux: string[]
}

const inFlightByMode = new Map<AccessClientsArchiveMode, Promise<ClientRow[]>>()
const resolvedByMode = new Map<AccessClientsArchiveMode, ClientRow[]>()

/**
 * Lazily fetches the MS Access clients archive from the server-only API route
 * `/api/clients/access-archive` using an in-memory singleton promise per mode.
 * Fail-open: returns `[]` on network/server failure without blocking the UI.
 */
export async function loadAccessClientsArchive(
  options: { mode?: AccessClientsArchiveMode; force?: boolean } = {}
): Promise<ClientRow[]> {
  const mode: AccessClientsArchiveMode = options.mode === 'compact' ? 'compact' : 'full'

  if (!options.force) {
    const cached = resolvedByMode.get(mode)
    if (cached) return cached

    // If full archive is already resolved in memory, compact callers can reuse it directly
    if (mode === 'compact') {
      const fullCached = resolvedByMode.get('full')
      if (fullCached) return fullCached
    }

    const existingPromise = inFlightByMode.get(mode)
    if (existingPromise) return existingPromise
  }

  const query = mode === 'compact' ? '?mode=compact' : ''
  const requestPromise = fetch(`/api/clients/access-archive${query}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  })
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const payload = (await res.json()) as { success?: boolean; clients?: ClientRow[] }
      const list = Array.isArray(payload?.clients) ? payload.clients : []
      if (list.length > 0) {
        resolvedByMode.set(mode, list)
      }
      return list
    })
    .catch(() => {
      return [] as ClientRow[]
    })
    .finally(() => {
      inFlightByMode.delete(mode)
    })

  inFlightByMode.set(mode, requestPromise)
  return requestPromise
}

/**
 * Looks up a single client from the server-side MS Access archive by code or id.
 * Fail-open: returns `null` if not found or on network error.
 */
export async function loadAccessClientByCode(code: string): Promise<ClientRow | null> {
  const trimmed = String(code || '').trim()
  if (!trimmed) return null

  const fullCached = resolvedByMode.get('full')
  if (fullCached) {
    const match = fullCached.find(
      (c) => String(c.code ?? '').trim() === trimmed || String(c.id ?? '').trim() === trimmed
    )
    if (match) return match
  }

  try {
    const res = await fetch(`/api/clients/access-archive?code=${encodeURIComponent(trimmed)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) return null
    const payload = (await res.json()) as { client?: ClientRow | null }
    return payload?.client ?? null
  } catch {
    return null
  }
}

/**
 * Extracts sorted unique sectors and commercial/vendor labels from any loaded client array.
 */
export function extractClientCatalogMeta(
  clients: Array<Pick<ClientRow, 'secteur' | 'commerciale' | 'vendeur'>>
): AccessClientsArchiveMeta {
  const secteursSet = new Set<string>()
  const commerciauxSet = new Set<string>()

  for (const c of clients) {
    if (typeof c.secteur === 'string' && c.secteur.trim()) {
      secteursSet.add(c.secteur.trim())
    }
    if (typeof c.commerciale === 'string' && c.commerciale.trim()) {
      commerciauxSet.add(c.commerciale.trim())
    }
    if (typeof c.vendeur === 'string' && c.vendeur.trim()) {
      commerciauxSet.add(c.vendeur.trim())
    }
  }

  const compare = (a: string, b: string) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })

  return {
    secteurs: Array.from(secteursSet).sort(compare),
    commerciaux: Array.from(commerciauxSet).sort(compare),
  }
}

/**
 * Clears in-memory caches (intended for tests or manual hard refresh).
 */
export function resetAccessClientsLoaderCache(): void {
  inFlightByMode.clear()
  resolvedByMode.clear()
}
