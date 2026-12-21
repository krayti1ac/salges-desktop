import {
  EMPTY_CONTROL_VENTES_ARCHIVE,
  getControlVentesArchiveCache,
  setControlVentesArchiveCache,
  type ControlVentesArchiveData,
} from '@/lib/msAccessControlVentesEngine'

export type ControlVentesSectionName = keyof ControlVentesArchiveData

let inFlightFull: Promise<ControlVentesArchiveData> | null = null
let resolvedFull: ControlVentesArchiveData | null = null

const inFlightBySection = new Map<ControlVentesSectionName, Promise<any[]>>()
const resolvedBySection = new Map<ControlVentesSectionName, any[]>()

function normalizeArchivePayload(raw: unknown): ControlVentesArchiveData {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<ControlVentesArchiveData>
  return {
    frigos: Array.isArray(obj.frigos) ? obj.frigos : [],
    vendeurs: Array.isArray(obj.vendeurs) ? obj.vendeurs : [],
    actions: Array.isArray(obj.actions) ? obj.actions : [],
    clients: Array.isArray(obj.clients) ? obj.clients : [],
  }
}

/**
 * Returns whatever portion of the CONTROL VENTES archive is currently hydrated in memory.
 */
export function getCachedControlVentesArchive(): ControlVentesArchiveData {
  return resolvedFull ?? getControlVentesArchiveCache()
}

/**
 * Lazily fetches the full MS Access CONTROL VENTES archive (`frigos`, `vendeurs`, `actions`, `clients`)
 * from the server-only API route `/api/control-ventes/archive` using an in-memory singleton promise.
 * Fail-open: returns empty arrays on error and clears the in-flight promise so retries succeed.
 */
export async function loadControlVentesArchive(
  options: { force?: boolean } = {}
): Promise<ControlVentesArchiveData> {
  if (!options.force) {
    if (resolvedFull) return resolvedFull
    if (inFlightFull) return inFlightFull
  }

  const requestPromise = fetch('/api/control-ventes/archive?mode=full', {
    method: 'GET',
    headers: { Accept: 'application/json' },
  })
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const payload = (await res.json()) as {
        success?: boolean
        data?: Partial<ControlVentesArchiveData>
      }
      const normalized = normalizeArchivePayload(payload?.data)
      resolvedFull = normalized
      resolvedBySection.set('frigos', normalized.frigos)
      resolvedBySection.set('vendeurs', normalized.vendeurs)
      resolvedBySection.set('actions', normalized.actions)
      resolvedBySection.set('clients', normalized.clients)
      setControlVentesArchiveCache(normalized)
      return normalized
    })
    .catch(() => {
      return EMPTY_CONTROL_VENTES_ARCHIVE
    })
    .finally(() => {
      inFlightFull = null
    })

  inFlightFull = requestPromise
  return requestPromise
}

/**
 * Lazily fetches a single section (`frigos` | `vendeurs` | `actions` | `clients`) from
 * `/api/control-ventes/archive?section=...`, reusing the full archive cache if already loaded.
 * Fail-open: returns `[]` on error and allows subsequent retries.
 */
export async function loadControlVentesSection<K extends ControlVentesSectionName>(
  section: K,
  options: { force?: boolean } = {}
): Promise<ControlVentesArchiveData[K]> {
  if (!options.force) {
    if (resolvedFull) return resolvedFull[section]
    const cached = resolvedBySection.get(section)
    if (cached) return cached as ControlVentesArchiveData[K]
    const existing = inFlightBySection.get(section)
    if (existing) return existing as Promise<ControlVentesArchiveData[K]>
  }

  const requestPromise = fetch(
    `/api/control-ventes/archive?section=${encodeURIComponent(section)}`,
    {
      method: 'GET',
      headers: { Accept: 'application/json' },
    }
  )
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const payload = (await res.json()) as { success?: boolean; items?: any[] }
      const items = Array.isArray(payload?.items) ? payload.items : []
      resolvedBySection.set(section, items)
      setControlVentesArchiveCache({ [section]: items })
      return items
    })
    .catch(() => {
      return [] as any[]
    })
    .finally(() => {
      inFlightBySection.delete(section)
    })

  inFlightBySection.set(section, requestPromise)
  return requestPromise as Promise<ControlVentesArchiveData[K]>
}

/**
 * Clears all in-memory loader and engine archive caches (intended for tests or hard refresh).
 */
export function resetControlVentesArchiveLoaderCache(): void {
  inFlightFull = null
  resolvedFull = null
  inFlightBySection.clear()
  resolvedBySection.clear()
  setControlVentesArchiveCache(EMPTY_CONTROL_VENTES_ARCHIVE)
}
