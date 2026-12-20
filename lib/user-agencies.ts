import { safeLocalStorageSetItem, safeLocalStorageGetItem } from '@/lib/safe-storage'

export const ALL_SALGES_AGENCIES = [
  '027:ABDELAILAH BOUKATCHA',
  '041:KAMAL FAYAD',
  '082:DAFOUNE ISSAM',
  '105:SAID KENCHOUR',
  '110:EL KHERCHI MOHAMED',
  '115:ZIDAN MOHAMED',
  '117:DEHBI MAHAMED',
  '174:MOUTIA MOHAMED',
  '198:BERKANI ISSAM',
  '235:BACHAOU MOHAMED',
  '256:AGHDOUM MOHAMED AMINE',
  '262:ALI IDAHRI',
  '267:AGHDOUBE MOHAMED',
  '282:MOHAMED ACHTATOU',
  '309:FATH ABDELKADER',
  '315:RACHID EL GOUMRI',
  'AFKIR',
  'DAF',
  'DEPOT',
  'Selouane',
  'Gros Adim',
  'GROS Aarid',
  'GROS DAOUD',
  'GROS J,K',
  'Gros olad boutaib',
  'Gros zaio',
  'gros,wdn,jadar',
  'MDF',
  'NAJAH CHANGE',
]

export type AgenceRoleType = 'depot_achats' | 'depot_changes' | 'camion' | 'service'

export interface AgenceRecord {
  id: string
  nom: string
  ste: string
  minCommande: string
  active: boolean
  isDepot?: boolean
  isAchat?: boolean // ★ مخصصة ومعتمدة للشراء فقط (Achats Usine)
  agencyType?: AgenceRoleType
  description?: string
}

export function sortAlphabetically<T>(list: T[], keyFn?: (item: T) => string): T[] {
  return [...list].sort((a, b) => {
    const valA = keyFn ? keyFn(a) : String(a)
    const valB = keyFn ? keyFn(b) : String(b)
    return valA.localeCompare(valB, undefined, { numeric: true, sensitivity: 'base' })
  })
}

export function normalizeAgencyString(raw: string): string {
  return String(raw || '').trim().replace(/\s*:\s*/, ':')
}

export function resolveDisplayAgency(rawName: string | undefined): string {
  if (!rawName) {
    const defaultAg = getPurchaseAgencies()[0]
    return defaultAg ? defaultAg.nom : 'DEPOT_Boz'
  }
  const clean = normalizeAgencyString(rawName)
  const currentAgencies = getAgenciesTable()

  // 1. Exact match (case-insensitive)
  const exact = currentAgencies.find((a) => a.nom.toLowerCase() === clean.toLowerCase())
  if (exact) return exact.nom

  // 2. Generic "DEPOT" fallback when depot was renamed (e.g. to "DEPOT_Boz")
  if (clean.toLowerCase() === 'depot' || clean.toLowerCase() === 'dépôt') {
    const purchaseDepot = currentAgencies.find((a) => isAgencyForPurchases(a) && a.active !== false)
    if (purchaseDepot) return purchaseDepot.nom
  }

  return clean
}

export function resolveAgencyRole(ag: Partial<AgenceRecord>): AgenceRoleType {
  if (ag.agencyType) return ag.agencyType
  const lower = (ag.nom || '').toLowerCase()
  if (lower.includes('change') || lower.includes('périmé') || lower.includes('najah')) {
    return 'depot_changes'
  }
  if (ag.isAchat || ag.isDepot || lower.includes('depot') || lower.includes('dépôt') || lower.includes('selouane')) {
    return 'depot_achats'
  }
  if (lower === 'daf' || lower === 'mdf' || lower === 'afkir') {
    return 'service'
  }
  return 'camion'
}

export const DEFAULT_SYSTEM_AGENCES: AgenceRecord[] = [
  { id: 'ag-depot', nom: 'DEPOT', ste: 'SALGES', minCommande: '0', active: true, isDepot: true, isAchat: true, agencyType: 'depot_achats', description: 'Dépôt Central Réception Usine' },
  { id: 'ag-selouane', nom: 'Selouane', ste: 'SALGES', minCommande: '0', active: true, isDepot: true, isAchat: true, agencyType: 'depot_achats', description: 'Dépôt Réception Selouane' },
  { id: 'ag-najah-change', nom: 'NAJAH CHANGE', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'depot_changes', description: 'Réception Périmés & Retours Fournisseurs (Avaries)' },
  { id: 'ag-027', nom: '027:ABDELAILAH BOUKATCHA', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'camion' },
  { id: 'ag-041', nom: '041:KAMAL FAYAD', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'camion' },
  { id: 'ag-082', nom: '082:DAFOUNE ISSAM', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'camion' },
  { id: 'ag-105', nom: '105:SAID KENCHOUR', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'camion' },
  { id: 'ag-110', nom: '110:EL KHERCHI MOHAMED', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'camion' },
  { id: 'ag-115', nom: '115:ZIDAN MOHAMED', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'camion' },
  { id: 'ag-117', nom: '117:DEHBI MAHAMED', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'camion' },
  { id: 'ag-174', nom: '174:MOUTIA MOHAMED', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'camion' },
  { id: 'ag-198', nom: '198:BERKANI ISSAM', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, agencyType: 'camion' },
  { id: 'ag-235', nom: '235:BACHAOU MOHAMED', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'camion' },
  { id: 'ag-256', nom: '256:AGHDOUM MOHAMED AMINE', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'camion' },
  { id: 'ag-262', nom: '262:ALI IDAHRI', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'camion' },
  { id: 'ag-267', nom: '267:AGHDOUBE MOHAMED', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'camion' },
  { id: 'ag-282', nom: '282:MOHAMED ACHTATOU', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'camion' },
  { id: 'ag-309', nom: '309:FATH ABDELKADER', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'camion' },
  { id: 'ag-315', nom: '315:RACHID EL GOUMRI', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'camion' },
  { id: 'ag-afkir', nom: 'AFKIR', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'service', description: 'Comptabilité Afkir' },
  { id: 'ag-daf', nom: 'DAF', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'service', description: 'Direction Administrative & Financière' },
  { id: 'ag-mdf', nom: 'MDF', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'service', description: 'Matériel De Froid & SAV' },
  { id: 'ag-gros-adim', nom: 'Gros Adim', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'camion' },
  { id: 'ag-gros-aarid', nom: 'GROS Aarid', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'camion' },
  { id: 'ag-gros-daoud', nom: 'GROS DAOUD', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'camion' },
  { id: 'ag-gros-jk', nom: 'GROS J,K', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'camion' },
  { id: 'ag-gros-olad-boutaib', nom: 'Gros olad boutaib', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'camion' },
  { id: 'ag-gros-zaio', nom: 'Gros zaio', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'camion' },
  { id: 'ag-gros-wdn-jadar', nom: 'gros,wdn,jadar', ste: 'SALGES', minCommande: '0', active: true, isDepot: false, isAchat: false, agencyType: 'camion' },
]

let hasAutoSyncedAgencies = false
let isClientHydrated = false

export function markClientAgenciesHydrated(): void {
  isClientHydrated = true
}

function collectLocalUserAgenciesFromBrowser(): Record<string, Record<string, boolean>> {
  const result: Record<string, Record<string, boolean>> = {}
  if (typeof window === 'undefined') return result

  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i)
      if (!key) continue
      if (!key.startsWith('salges_user_agencies_')) continue
      if (key.startsWith('salges_user_agencies_ts_')) continue
      const uKey = key.slice('salges_user_agencies_'.length).trim()
      if (!uKey || uKey.startsWith('_') || uKey.toLowerCase() === 'admin') continue
      const raw = window.localStorage.getItem(key)
      if (!raw) continue
      try {
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          if (Object.values(parsed).some(Boolean)) {
            result[uKey] = parsed as Record<string, boolean>
          }
        }
      } catch {}
    }
  } catch {}

  try {
    const savedRaw = safeLocalStorageGetItem('salges_users_list')
    const localUsers: any[] = savedRaw ? JSON.parse(savedRaw) : []
    if (Array.isArray(localUsers)) {
      const existingVariants = new Set<string>()
      for (const k of Object.keys(result)) {
        for (const v of getUserIdentifierVariants(k)) {
          existingVariants.add(v.toLowerCase())
        }
      }
      for (const item of localUsers) {
        if (!item?.username || String(item.username).trim().toLowerCase() === 'admin') continue
        if (!Array.isArray(item.authorizedAgencies) || item.authorizedAgencies.length === 0) continue
        const uVariants = getUserIdentifierVariants(String(item.username))
        if (uVariants.some((v) => existingVariants.has(v.toLowerCase()))) continue
        const agMap: Record<string, boolean> = {}
        for (const ag of item.authorizedAgencies) {
          if (typeof ag !== 'string' || !ag.trim()) continue
          const cleanAg = normalizeAgencyString(ag)
          agMap[cleanAg] = true
          const code = cleanAg.split(':')[0]?.trim()
          if (code) agMap[code] = true
        }
        if (Object.values(agMap).some(Boolean)) {
          const cleanUser = String(item.username).trim()
          result[cleanUser] = agMap
          for (const v of uVariants) existingVariants.add(v.toLowerCase())
        }
      }
    }
  } catch {}

  return result
}

export function initAgenciesAutoSync(): void {
  if (typeof window === 'undefined') return
  isClientHydrated = true
  if (hasAutoSyncedAgencies) return
  hasAutoSyncedAgencies = true

  const agMigrated = Boolean(safeLocalStorageGetItem('salges_blob_ag_migrated_v1'))
  fetch('/api/sync-agencies')
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data && data.success && Array.isArray(data.agencies) && data.agencies.length > 0) {
        const serverAgencies = data.agencies as AgenceRecord[]
        const currentSaved = safeLocalStorageGetItem('salges_quick_agences')

        if (!agMigrated) {
          let localAgencies: AgenceRecord[] = []
          try {
            if (currentSaved) {
              const parsed = JSON.parse(currentSaved)
              if (Array.isArray(parsed) && parsed.length > 0) localAgencies = parsed
            }
          } catch {}

          const nowIso = new Date().toISOString()
          if (localAgencies.length > 0) {
            const byNormNom = new Map<string, AgenceRecord>()
            for (const ag of serverAgencies) {
              if (!ag?.nom) continue
              byNormNom.set(normalizeAgencyString(ag.nom).toLowerCase(), ag)
            }
            for (const ag of localAgencies) {
              if (!ag?.nom) continue
              byNormNom.set(normalizeAgencyString(ag.nom).toLowerCase(), ag)
            }
            const merged = Array.from(byNormNom.values())
            const mergedJson = JSON.stringify(merged)
            const serverJson = JSON.stringify(serverAgencies)
            if (currentSaved !== mergedJson) {
              safeLocalStorageSetItem('salges_quick_agences', mergedJson)
              window.dispatchEvent(new CustomEvent('salges_agences_updated', { detail: { agencies: merged, agences: merged } }))
              window.dispatchEvent(
                new CustomEvent('salges_depots_updated', {
                  detail: { depots: merged.filter((a: any) => a.isAchat || a.isDepot || a.agencyType === 'depot_achats').map((a: any) => a.nom) },
                })
              )
              window.dispatchEvent(new Event('storage'))
            }
            if (mergedJson !== serverJson) {
              fetch('/api/sync-agencies', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ agencies: merged }),
              })
                .then((r) => {
                  if (r.ok) safeLocalStorageSetItem('salges_blob_ag_migrated_v1', nowIso)
                })
                .catch(() => {})
            } else {
              safeLocalStorageSetItem('salges_blob_ag_migrated_v1', nowIso)
            }
            return
          } else {
            safeLocalStorageSetItem('salges_blob_ag_migrated_v1', nowIso)
          }
        }

        const newJson = JSON.stringify(serverAgencies)
        if (currentSaved !== newJson) {
          safeLocalStorageSetItem('salges_quick_agences', newJson)
          window.dispatchEvent(new CustomEvent('salges_agences_updated', { detail: { agencies: serverAgencies, agences: serverAgencies } }))
          window.dispatchEvent(
            new CustomEvent('salges_depots_updated', {
              detail: { depots: serverAgencies.filter((a: any) => a.isAchat || a.isDepot || a.agencyType === 'depot_achats').map((a: any) => a.nom) },
            })
          )
          window.dispatchEvent(new Event('storage'))
        }
      }
    })
    .catch(() => {})

  // Hydrate server-side users & user-agency authorizations across browsers (local-first migration on first load)
  const uaMigrated = Boolean(safeLocalStorageGetItem('salges_blob_ua_migrated_v1'))
  Promise.all([
    fetch('/api/sync-user-credentials').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch('/api/sync-user-agencies').then((r) => (r.ok ? r.json() : null)).catch(() => null),
  ])
    .then(([credJson, uaJson]) => {
      let changed = false
      const nowIso = new Date().toISOString()
      const serverMap: Record<string, Record<string, boolean>> =
        uaJson?.success && uaJson.userAgencies && typeof uaJson.userAgencies === 'object'
          ? uaJson.userAgencies
          : {}
      const serverMetaTs: Record<string, string> =
        uaJson?.metaTs && typeof uaJson.metaTs === 'object' ? uaJson.metaTs : {}

      if (!uaMigrated) {
        const localBulk = collectLocalUserAgenciesFromBrowser()
        const localVariantSet = new Set<string>()
        for (const k of Object.keys(localBulk)) {
          for (const v of getUserIdentifierVariants(k)) {
            localVariantSet.add(v)
            localVariantSet.add(v.toLowerCase())
          }
        }

        // Only hydrate server entries that do NOT have a local Desktop override
        for (const [uKey, agMap] of Object.entries(serverMap)) {
          if (!uKey || uKey.startsWith('_') || !agMap || typeof agMap !== 'object') continue
          if (localVariantSet.has(uKey) || localVariantSet.has(uKey.toLowerCase())) continue
          const serialized = JSON.stringify(agMap)
          if (safeLocalStorageGetItem('salges_user_agencies_' + uKey) !== serialized) {
            safeLocalStorageSetItem('salges_user_agencies_' + uKey, serialized)
            changed = true
          }
          if (serverMetaTs[uKey]) {
            safeLocalStorageSetItem('salges_user_agencies_ts_' + uKey, serverMetaTs[uKey])
          }
        }

        // Push local Desktop user-agency assignments to cloud store once
        if (Object.keys(localBulk).length > 0) {
          fetch('/api/sync-user-agencies', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ bulkUserAgencies: localBulk, updatedAt: nowIso }),
          })
            .then((r) => {
              if (r.ok) {
                safeLocalStorageSetItem('salges_blob_ua_migrated_v1', nowIso)
                for (const k of Object.keys(localBulk)) {
                  safeLocalStorageSetItem('salges_user_agencies_ts_' + k, nowIso)
                }
              }
            })
            .catch(() => {})
        } else {
          safeLocalStorageSetItem('salges_blob_ua_migrated_v1', nowIso)
        }
      } else {
        const staleOnServer: Record<string, Record<string, boolean>> = {}
        for (const [uKey, agMap] of Object.entries(serverMap)) {
          if (!uKey || uKey.startsWith('_') || !agMap || typeof agMap !== 'object') continue
          const serialized = JSON.stringify(agMap)
          const currentLocal = safeLocalStorageGetItem('salges_user_agencies_' + uKey)
          const localTs = safeLocalStorageGetItem('salges_user_agencies_ts_' + uKey) || ''
          const srvTs = serverMetaTs[uKey] || ''

          if (currentLocal && localTs && (!srvTs || localTs > srvTs) && currentLocal !== serialized) {
            try {
              const parsedLocal = JSON.parse(currentLocal)
              if (parsedLocal && typeof parsedLocal === 'object' && !Array.isArray(parsedLocal)) {
                staleOnServer[uKey] = parsedLocal as Record<string, boolean>
              }
            } catch {}
          } else if (currentLocal !== serialized) {
            safeLocalStorageSetItem('salges_user_agencies_' + uKey, serialized)
            if (srvTs) safeLocalStorageSetItem('salges_user_agencies_ts_' + uKey, srvTs)
            changed = true
          }
        }
        if (Object.keys(staleOnServer).length > 0) {
          fetch('/api/sync-user-agencies', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ bulkUserAgencies: staleOnServer }),
          }).catch(() => {})
        }
      }

      if (credJson?.success && credJson.users && typeof credJson.users === 'object') {
        const savedRaw = safeLocalStorageGetItem('salges_users_list')
        const localUsers: any[] = savedRaw ? JSON.parse(savedRaw) : []
        const byKey = new Map<string, any>()
        if (Array.isArray(localUsers)) {
          for (const u of localUsers) {
            if (u?.username) byKey.set(String(u.username).trim().toLowerCase(), u)
          }
        }
        let usersMerged = false
        for (const srv of Object.values(credJson.users) as any[]) {
          if (!srv?.username) continue
          const k = String(srv.username).trim().toLowerCase()
          const ex = byKey.get(k)
          const merged = {
            ...ex,
            username: srv.username,
            fullName: srv.fullName || ex?.fullName || srv.username,
            type: srv.type || ex?.type || (srv.role === 'admin' ? 'ADMIN' : srv.role === 'seller' ? 'VENDEUR' : 'OPERATEUR'),
            defaultAgency: srv.defaultAgency || ex?.defaultAgency || '',
            role: srv.role || ex?.role || 'seller',
            sellerCode: srv.sellerCode || ex?.sellerCode || srv.username,
            phone: srv.phone ?? ex?.phone ?? '',
            active: srv.active !== undefined ? Boolean(srv.active) : ex?.active !== false,
          }
          if (JSON.stringify(ex) !== JSON.stringify(merged)) {
            byKey.set(k, merged)
            usersMerged = true
          }
        }
        if (usersMerged) {
          const nextUsers = Array.from(byKey.values())
          safeLocalStorageSetItem('salges_users_list', JSON.stringify(nextUsers))
          window.dispatchEvent(new CustomEvent('salges_users_updated', { detail: nextUsers }))
          window.dispatchEvent(new CustomEvent('salges_vendeurs_updated', { detail: nextUsers }))
          window.dispatchEvent(new CustomEvent('salges_chauffeurs_updated', { detail: nextUsers }))
          changed = true
        }
      }
      if (changed) {
        window.dispatchEvent(new CustomEvent('salges_user_agencies_updated'))
        window.dispatchEvent(new Event('storage'))
      }
    })
    .catch(() => {})
}

if (typeof window !== 'undefined') {
  setTimeout(() => {
    isClientHydrated = true
    initAgenciesAutoSync()
    try {
      window.dispatchEvent(new CustomEvent('salges_agences_updated'))
      window.dispatchEvent(new Event('storage'))
    } catch {}
  }, 0)
}

/**
 * Returns the current live master table of agencies (table `agences`).
 * Automatically seeds default agencies if localStorage is uninitialized.
 */
let serverAgenciesCache: AgenceRecord[] | null = null

function getServerAgenciesFallback(): AgenceRecord[] {
  if (serverAgenciesCache && serverAgenciesCache.length > 0) {
    return serverAgenciesCache
  }
  try {
    const fs = eval("require('fs')")
    const path = eval("require('path')")
    const cwd = process.cwd()
    const candidates = [
      path.join(cwd, 'shared-agencies.json'),
      path.resolve(cwd, '..', 'shared-agencies.json'),
    ]
    if (process.env.SALGES_ROOT_DIR) {
      candidates.unshift(path.join(process.env.SALGES_ROOT_DIR, 'shared-agencies.json'))
    }
    const found = candidates.find((p: string) => fs.existsSync(p))
    if (found) {
      const raw = fs.readFileSync(found, 'utf8')
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) {
        serverAgenciesCache = parsed.map((ag: any, idx: number) => {
          const role = resolveAgencyRole(ag)
          const isAchatExplicit =
            ag.isAchat !== undefined
              ? Boolean(ag.isAchat)
              : role === 'depot_achats' || ag.isDepot === true
          return {
            id: ag.id || `ag-${idx}-${ag.nom}`,
            nom: normalizeAgencyString(ag.nom),
            ste: ag.ste || 'SALGES',
            minCommande: ag.minCommande ?? '0',
            active: ag.active !== false,
            isDepot: isAchatExplicit,
            isAchat: isAchatExplicit,
            agencyType: role,
            description: ag.description || '',
          }
        })
        return serverAgenciesCache
      }
    }
  } catch {}
  return DEFAULT_SYSTEM_AGENCES
}

export function getAgenciesTable(): AgenceRecord[] {
  if (typeof window === 'undefined') {
    return getServerAgenciesFallback()
  }
  if (isClientHydrated) {
    if (!hasAutoSyncedAgencies) initAgenciesAutoSync()
    try {
      const saved = safeLocalStorageGetItem('salges_quick_agences')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((ag: any, idx: number) => {
            const role = resolveAgencyRole(ag)
            const isAchatExplicit =
              ag.isAchat !== undefined
                ? Boolean(ag.isAchat)
                : role === 'depot_achats' || ag.isDepot === true
            return {
              id: ag.id || `ag-${idx}-${ag.nom}`,
              nom: normalizeAgencyString(ag.nom),
              ste: ag.ste || 'SALGES',
              minCommande: ag.minCommande ?? '0',
              active: ag.active !== false,
              isDepot: isAchatExplicit,
              isAchat: isAchatExplicit,
              agencyType: role,
              description: ag.description || '',
            }
          })
        }
      }
      // First-time seed into localStorage
      safeLocalStorageSetItem('salges_quick_agences', JSON.stringify(DEFAULT_SYSTEM_AGENCES))
    } catch {}
  }
  return getServerAgenciesFallback()
}

/**
 * Saves the master table of agencies and broadcasts reactive update events.
 * Returns a Promise that resolves when the file is written on the server.
 */
export async function saveAgenciesTableAsync(agencies: AgenceRecord[]): Promise<boolean> {
  if (typeof window !== 'undefined') {
    try {
      safeLocalStorageSetItem('salges_quick_agences', JSON.stringify(agencies))
    } catch {}

    try {
      window.dispatchEvent(new CustomEvent('salges_agences_updated', { detail: { agencies, agences: agencies } }))
      window.dispatchEvent(
        new CustomEvent('salges_depots_updated', {
          detail: { depots: agencies.filter((a) => a.isAchat || a.isDepot || a.agencyType === 'depot_achats').map((a) => a.nom) },
        })
      )
      window.dispatchEvent(new Event('storage'))
    } catch {}

    try {
      const res = await fetch('/api/sync-agencies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agencies }),
      })
      return res.ok
    } catch {
      return false
    }
  }
  return false
}

export function saveAgenciesTable(agencies: AgenceRecord[]): void {
  saveAgenciesTableAsync(agencies).catch(() => {})
}

/**
 * فحص هل الوكالة مرتبطة ومخصصة لاستقبال المشتريات (Achats Usine)
 */
export function isAgencyForPurchases(ag: Partial<AgenceRecord>): boolean {
  if (ag.active === false) return false
  if (ag.isAchat !== undefined) return Boolean(ag.isAchat)
  if (ag.isDepot === true) return true
  const role = resolveAgencyRole(ag)
  return role === 'depot_achats'
}

/**
 * جلب جميع الوكالات والمستودعات المرتبطة بالشراء فقط (Achats)
 * مطابقة تامة لـ MS Access: القائمة المنسدلة في Achats تأتي حصراً من هذه الوكالات
 */
export function getPurchaseAgencies(): AgenceRecord[] {
  const table = getAgenciesTable()
  const purchaseAgs = table.filter(isAgencyForPurchases)
  if (purchaseAgs.length === 0) {
    return DEFAULT_SYSTEM_AGENCES.filter(isAgencyForPurchases)
  }
  return sortAlphabetically(purchaseAgs, (a) => a.nom)
}

/**
 * Returns active reception warehouses (DEPOT, Selouane, etc.) configured in table `agences`.
 */
export function getReceptionAgencies(): AgenceRecord[] {
  return getPurchaseAgencies()
}

/**
 * Returns all other active agencies from table `agences` (trucks, services, changes).
 */
export function getOtherAgencies(): AgenceRecord[] {
  const table = getAgenciesTable()
  const others = table.filter((a) => a.active !== false && !isAgencyForPurchases(a))
  return sortAlphabetically(others, (a) => a.nom)
}

/**
 * فحص هل الوكالة مخصصة لعمليات البيع والجولات (Tournées Camions Vendeurs)
 * جدول agences هو المصدر الوحيد والمعتمد لجميع جولات البيع في النظام.
 */
export function isAgencyForSales(ag: Partial<AgenceRecord>): boolean {
  if (ag.active === false) return false
  if (ag.isAchat || ag.isDepot) return false
  const role = resolveAgencyRole(ag)
  if (role === 'depot_achats' || role === 'depot_changes' || role === 'service') return false
  const lower = (ag.nom || '').trim().toLowerCase()
  if (!lower || lower === 'xxx' || lower === 's' || lower === 'daf' || lower === 'mdf' || lower === 'afkir') return false
  return true
}

/**
 * جلب جميع وكالات البيع المعتمدة والمخصصة للجولات (Tournées Camions) من جدول agences
 */
export function getSalesTourneeAgencies(): AgenceRecord[] {
  const table = getAgenciesTable()
  const sales = table.filter(isAgencyForSales)
  if (sales.length === 0) {
    return DEFAULT_SYSTEM_AGENCES.filter(isAgencyForSales)
  }
  return sortAlphabetically(sales, (a) => a.nom)
}

/**
 * جلب أسماء جميع وكالات البيع المخصصة للجولات
 */
export function getSalesTourneeAgencyNames(): string[] {
  return getSalesTourneeAgencies().map((a) => a.nom)
}

export interface TourneeItemFromAgency {
  id: string
  codeTournee: string
  tournee: string
  displayLabel: string
  typtrn: 'N' | 'G' | 'S'
  defaultChauffeurCode: string
  defaultChauffeurNom: string
  defaultVehicule: string
  active: boolean
}

/**
 * تحويل وكالات البيع من جدول agences إلى كائنات Tournée موحدة لكافة شاشات النظام
 */
export function getTourneesFromAgencies(): TourneeItemFromAgency[] {
  const ags = getSalesTourneeAgencies()
  return ags.map((ag) => {
    const raw = ag.nom.trim()
    const parts = raw.split(':')
    const code = parts[0]?.trim() || raw
    const nomPart = parts[1]?.trim() || raw
    const lower = raw.toLowerCase()

    let typtrn: 'N' | 'G' | 'S' = 'N'
    if (lower.includes('gros') || lower.startsWith('g.')) {
      typtrn = 'G'
    } else if (lower.includes('degustation') || lower.includes('special') || code === '999998') {
      typtrn = 'S'
    }

    return {
      id: ag.id,
      codeTournee: code,
      tournee: raw,
      displayLabel: raw,
      typtrn,
      defaultChauffeurCode: code,
      defaultChauffeurNom: nomPart,
      defaultVehicule: '',
      active: ag.active !== false,
    }
  })
}

/**
 * دالة المواءمة والتعرف الديناميكي على Tournée من جدول agences
 * تضمن عدم كسر أي وثائق سابقة والتعرف على الأكواد القديمة
 */
export function resolveDisplayTournee(rawCodeOrName: string | undefined): {
  codeTournee: string
  tourneeLabel: string
  typtrn: 'N' | 'G' | 'S'
  chauffeurCode: string
  chauffeurNom: string
} {
  const clean = String(rawCodeOrName || '').trim()
  const list = getTourneesFromAgencies()

  if (!clean) {
    const first = list[0]
    return {
      codeTournee: first?.codeTournee || '027',
      tourneeLabel: first?.tournee || '027:ABDELAILAH BOUKATCHA',
      typtrn: first?.typtrn || 'N',
      chauffeurCode: first?.defaultChauffeurCode || '027',
      chauffeurNom: first?.defaultChauffeurNom || 'ABDELAILAH BOUKATCHA',
    }
  }

  // 1. Exact match on codeTournee or full tournee name
  const exact = list.find(
    (t) =>
      t.codeTournee.toLowerCase() === clean.toLowerCase() ||
      t.tournee.toLowerCase() === clean.toLowerCase()
  )
  if (exact) {
    return {
      codeTournee: exact.codeTournee,
      tourneeLabel: exact.tournee,
      typtrn: exact.typtrn,
      chauffeurCode: exact.defaultChauffeurCode,
      chauffeurNom: exact.defaultChauffeurNom,
    }
  }

  // 2. Match by prefix code (e.g. '027' in '027:ABDELAILAH BOUKATCHA')
  const cleanCode = clean.split(':')[0]?.trim().toLowerCase()
  const byCode = list.find((t) => t.codeTournee.toLowerCase() === cleanCode)
  if (byCode) {
    return {
      codeTournee: byCode.codeTournee,
      tourneeLabel: byCode.tournee,
      typtrn: byCode.typtrn,
      chauffeurCode: byCode.defaultChauffeurCode,
      chauffeurNom: byCode.defaultChauffeurNom,
    }
  }

  // 3. Match historical Access codes
  const historicalMap: Record<string, string> = {
    'N1001': '174:MOUTIA MOHAMED',
    'N1002': '027:ABDELAILAH BOUKATCHA',
    'N1003': '082:DAFOUNE ISSAM',
    'N1004': 'Gros Adim',
    'N1005': '110:EL KHERCHI MOHAMED',
    'N1006': '105:SAID KENCHOUR',
    'N1007': '117:DEHBI MAHAMED',
    'M1013': '115:ZIDAN MOHAMED',
    'N1010': '309:FATH ABDELKADER',
    'N1014': '267:AGHDOUBE MOHAMED',
    'N1015': '315:RACHID EL GOUMRI',
    'N1016': '105:SAID KENCHOUR',
    'N1017': '282:MOHAMED ACHTATOU',
    'N1018': '041:KAMAL FAYAD',
    'N1019': '198:BERKANI ISSAM',
  };
  const mapped = historicalMap[clean.toUpperCase()];
  if (mapped) {
    const found = list.find((t) => t.tournee.toLowerCase() === mapped.toLowerCase());
    if (found) {
      return {
        codeTournee: found.codeTournee,
        tourneeLabel: found.tournee,
        typtrn: found.typtrn,
        chauffeurCode: found.defaultChauffeurCode,
        chauffeurNom: found.defaultChauffeurNom,
      };
    }
  }

  return {
    codeTournee: clean,
    tourneeLabel: clean,
    typtrn: 'N',
    chauffeurCode: cleanCode || clean,
    chauffeurNom: clean.split(':')[1]?.trim() || clean,
  };
}


/**
 * Dépôts physiques de réception (Achats Usine & Entrepôts centraux de stockage)
 * DEPOT = Dépôt Central Principal
 * Selouane = Dépôt Selouane
 */
export const DEFAULT_RECEPTION_DEPOTS = ['DEPOT', 'Selouane']

/**
 * Returns all reception warehouses/depots for factory purchases (Achats).
 * Strictly bound to table `agences` (only agencies configured as reception depots: DEPOT, Selouane...).
 * A Dépôt is ALWAYS an Agence (dépot مرتبط بـ agences و ليس حر).
 */
export function getAllReceptionDepots(): string[] {
  const ags = getReceptionAgencies()
  if (ags.length > 0) {
    return Array.from(new Set(ags.map((a) => a.nom)))
  }
  return [...DEFAULT_RECEPTION_DEPOTS]
}

/**
 * Adds a new reception depot dynamically by registering it directly as an Agence in table `agences`.
 */
export function addReceptionDepot(depotName: string): string[] {
  const clean = normalizeAgencyString(depotName)
  if (!clean) return getAllReceptionDepots()

  const current = getAgenciesTable()
  const existing = current.find((a) => normalizeAgencyString(a.nom).toLowerCase() === clean.toLowerCase())
  if (existing) {
    existing.isDepot = true
    existing.agencyType = 'depot_achats'
    existing.active = true
  } else {
    current.push({
      id: `ag-${Date.now()}`,
      nom: clean,
      ste: 'SALGES',
      minCommande: '0',
      active: true,
      isDepot: true,
      agencyType: 'depot_achats',
      description: 'Dépôt Réception Usine',
    })
  }
  saveAgenciesTable(current)
  return getAllReceptionDepots()
}

/**
 * Dépôts dédiés aux retours avaries / périmés (Changes collectés auprès des épiceries pour retour au fournisseur).
 * NAJAH CHANGE = Quai et Dépôt de réception des périmés pour renvoi aux fournisseurs.
 */
export const DEFAULT_CHANGE_DEPOTS = ['NAJAH CHANGE']

export function getAllChangeDepots(): string[] {
  const table = getAgenciesTable()
  const changes = table.filter((a) => a.active !== false && a.agencyType === 'depot_changes')
  if (changes.length > 0) {
    return Array.from(new Set(changes.map((a) => a.nom)))
  }
  return DEFAULT_CHANGE_DEPOTS
}

export function isChangeDepot(agencyName: string): boolean {
  if (!agencyName) return false
  const clean = agencyName.trim().toLowerCase()
  return clean.includes('change') || clean.includes('périmé') || clean === 'najah change'
}

/**
 * Checks whether an agency is a physical warehouse / reception depot (DEPOT, Selouane...)
 * vs a mobile truck / seller tournée (027, 041, 105...).
 */
export function isReceptionDepot(agencyName: string): boolean {
  if (!agencyName) return false
  const clean = agencyName.trim().toLowerCase()
  const depots = getAllReceptionDepots().map((d) => d.toLowerCase())
  return depots.includes(clean) || clean === 'depot' || clean === 'dépôt' || clean === 'selouane'
}

/**
 * Returns truck/vendeur agencies only (excluding central physical depots and return quays).
 */
export function getTruckAgencies(): string[] {
  const all = getAllSystemAgencies()
  const depots = getAllReceptionDepots().map((d) => d.toLowerCase())
  return all.filter((ag) => {
    const lower = ag.toLowerCase()
    if (depots.includes(lower)) return false
    if (isChangeDepot(ag)) return false
    if (lower === 'daf' || lower === 'mdf') return false
    return true
  })
}

export interface SystemUser {
  username: string
  fullName: string
  type: string
  defaultAgency: string
  role: 'admin' | 'seller' | 'operator'
  sellerCode?: string
  phone?: string
  active?: boolean
}

export const BASE_SYSTEM_USERS: SystemUser[] = [
  { username: 'admin', fullName: 'Administrateur', type: 'ADMIN', defaultAgency: '027:ABDELAILAH BOUKATCHA', role: 'admin' },
  { username: '027', fullName: 'ABDELAILAH BOUKATCHA', type: 'VENDEUR', defaultAgency: '027:ABDELAILAH BOUKATCHA', role: 'seller', sellerCode: '027', phone: '0663456789' },
  { username: '041', fullName: 'KAMAL FAYAD', type: 'VENDEUR', defaultAgency: '041:KAMAL FAYAD', role: 'seller', sellerCode: '041', phone: '0661122334' },
  { username: '082', fullName: 'DAFOUNE ISSAM', type: 'VENDEUR', defaultAgency: '082:DAFOUNE ISSAM', role: 'seller', sellerCode: '082', phone: '0662233445' },
  { username: '088', fullName: 'Utilisateur 088', type: 'VENDEUR', defaultAgency: '027:ABDELAILAH BOUKATCHA', role: 'seller', sellerCode: '088', phone: '0663344556' },
  { username: '105', fullName: 'SAID KENCHOUR', type: 'VENDEUR', defaultAgency: '105:SAID KENCHOUR', role: 'seller', sellerCode: '105', phone: '0668806400' },
  { username: '110', fullName: 'EL KHERCHI MOHAMED', type: 'VENDEUR', defaultAgency: '110:EL KHERCHI MOHAMED', role: 'seller', sellerCode: '110', phone: '0664455667' },
  { username: '115', fullName: 'ZIDAN MOHAMED', type: 'VENDEUR', defaultAgency: '115:ZIDAN MOHAMED', role: 'seller', sellerCode: '115', phone: '0665566778' },
  { username: '117', fullName: 'DEHBI MAHAMED', type: 'VENDEUR', defaultAgency: '117:DEHBI MAHAMED', role: 'seller', sellerCode: '117', phone: '0661234567' },
  { username: '174', fullName: 'MOUTIA MOHAMED', type: 'VENDEUR', defaultAgency: '174:MOUTIA MOHAMED', role: 'seller', sellerCode: '174', phone: '0662345678' },
  { username: '198', fullName: 'BERKANI ISSAM', type: 'VENDEUR', defaultAgency: '198:BERKANI ISSAM', role: 'seller', sellerCode: '198', phone: '0666677889' },
  { username: '235', fullName: 'BACHAOU MOHAMED', type: 'VENDEUR', defaultAgency: '235:BACHAOU MOHAMED', role: 'seller', sellerCode: '235', phone: '0667788990' },
  { username: '256', fullName: 'AGHDOUM MOHAMED AMINE', type: 'VENDEUR', defaultAgency: '256:AGHDOUM MOHAMED AMINE', role: 'seller', sellerCode: '256', phone: '0668899001' },
  { username: '262', fullName: 'ALI IDAHRI', type: 'VENDEUR', defaultAgency: '262:ALI IDAHRI', role: 'seller', sellerCode: '262', phone: '0669900112' },
  { username: '267', fullName: 'AGHDOUBE MOHAMED', type: 'VENDEUR', defaultAgency: '267:AGHDOUBE MOHAMED', role: 'seller', sellerCode: '267', phone: '0660011223' },
  { username: '282', fullName: 'MOHAMED ACHTATOU', type: 'VENDEUR', defaultAgency: '282:MOHAMED ACHTATOU', role: 'seller', sellerCode: '282', phone: '0661122335' },
  { username: '309', fullName: 'FATH ABDELKADER', type: 'VENDEUR', defaultAgency: '309:FATH ABDELKADER', role: 'seller', sellerCode: '309', phone: '0662233446' },
  { username: '315', fullName: 'RACHID EL GOUMRI', type: 'VENDEUR', defaultAgency: '315:RACHID EL GOUMRI', role: 'seller', sellerCode: '315', phone: '0663344557' },
  { username: '800', fullName: 'CHAUFFEUR USINE MEKNES', type: 'VENDEUR', defaultAgency: '800:AFKIR DRISS', role: 'seller', sellerCode: '800', phone: '0662334455' },
  { username: '1000', fullName: 'NADOR .IHADDADENE', type: 'VENDEUR', defaultAgency: '1000:NADOR .IHADDADENE', role: 'seller', sellerCode: '1000', phone: '0661001122' },
  { username: '1002', fullName: 'LIVREUR DEPOT SELOUANE', type: 'VENDEUR', defaultAgency: 'Selouane', role: 'seller', sellerCode: '1002', phone: '0665990011' },
  { username: 'D01', fullName: 'EL OUAKILI MOHAMED', type: 'VENDEUR', defaultAgency: 'D01:EL OUAKILI MOHAMED', role: 'seller', sellerCode: 'D01', phone: '0661112233' },
  { username: 'D04', fullName: 'MIMOUN EL KADOURI', type: 'VENDEUR', defaultAgency: 'D04:MIMOUN EL KADOURI', role: 'seller', sellerCode: 'D04', phone: '0662223344' },
  { username: 'D08', fullName: 'HASSAN ELOUIADNI', type: 'VENDEUR', defaultAgency: 'D08:HASSAN ELOUIADNI', role: 'seller', sellerCode: 'D08', phone: '0663334455' },
  { username: 'D17', fullName: 'KARIM BOUYAFAR', type: 'VENDEUR', defaultAgency: 'D17:KARIM BOUYAFAR', role: 'seller', sellerCode: 'D17', phone: '0664445566' },
  { username: 'AFKIR', fullName: 'Afkir Comptabilité', type: 'OPERATEUR', defaultAgency: 'AFKIR', role: 'operator' },
  { username: 'DAF', fullName: 'DAF Direction', type: 'OPERATEUR', defaultAgency: 'DAF', role: 'operator' },
  { username: 'DEPOT', fullName: 'Dépôt Central Principal', type: 'MAGASINIER', defaultAgency: 'DEPOT', role: 'operator' },
  { username: 'Selouane', fullName: 'Dépôt Selouane', type: 'MAGASINIER', defaultAgency: 'Selouane', role: 'operator' },
  { username: 'Gros Adim', fullName: 'Vente Gros Adim', type: 'VENDEUR', defaultAgency: 'Gros Adim', role: 'seller' },
  { username: 'GROS Aarid', fullName: 'Vente Gros Aarid', type: 'VENDEUR', defaultAgency: 'GROS Aarid', role: 'seller' },
  { username: 'GROS DAOUD', fullName: 'Vente Gros Daoud', type: 'VENDEUR', defaultAgency: 'GROS DAOUD', role: 'seller' },
  { username: 'GROS J,K', fullName: 'Vente Gros J,K', type: 'VENDEUR', defaultAgency: 'GROS J,K', role: 'seller' },
  { username: 'Gros olad boutaib', fullName: 'Vente Gros Olad Boutaib', type: 'VENDEUR', defaultAgency: 'Gros olad boutaib', role: 'seller' },
  { username: 'Gros zaio', fullName: 'Vente Gros Zaio', type: 'VENDEUR', defaultAgency: 'Gros zaio', role: 'seller' },
  { username: 'gros,wdn,jadar', fullName: 'Vente Gros Wdn Jadar', type: 'VENDEUR', defaultAgency: 'gros,wdn,jadar', role: 'seller' },
  { username: 'MDF', fullName: 'Magasin Des Factures', type: 'OPERATEUR', defaultAgency: 'MDF', role: 'operator' },
  { username: 'NAJAH CHANGE', fullName: 'Najah Change', type: 'COMPTABLE', defaultAgency: 'NAJAH CHANGE', role: 'operator' },
]

export const ALL_USERS = BASE_SYSTEM_USERS

/**
 * Returns all system users combined with dynamically added agencies and saved users from localStorage.
 * Always sorted alphabetically/numerically by username/code.
 */
/**
 * Returns all system users strictly from the UTILISATEUR table
 * (BASE_SYSTEM_USERS merged with saved users from localStorage 'salges_users_list').
 * Always sorted alphabetically/numerically by username/code.
 */
export function getAllSystemUsers(): SystemUser[] {
  const map = new Map<string, SystemUser>()
  for (const u of BASE_SYSTEM_USERS) {
    map.set(u.username.toLowerCase(), { ...u })
  }

  if (typeof window !== 'undefined' && isClientHydrated) {
    try {
      // Merge saved users from localStorage (salges_users_list) — Table UTILISATEUR uniquement
      const saved = localStorage.getItem('salges_users_list')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (item && item.username) {
              const cleanUsername = String(item.username).trim()
              const key = cleanUsername.toLowerCase()
              const existing = map.get(key)
              const rawType =
                item.type ||
                existing?.type ||
                (item.role === 'admin'
                  ? 'ADMIN'
                  : item.role === 'seller'
                    ? 'VENDEUR'
                    : item.role
                      ? 'OPERATEUR'
                      : 'VENDEUR')
              const normalizedType = String(rawType).trim().toUpperCase()
              const resolvedRole: 'admin' | 'seller' | 'operator' =
                item.role ||
                (normalizedType === 'ADMIN'
                  ? 'admin'
                  : normalizedType === 'VENDEUR'
                    ? 'seller'
                    : existing?.role || 'operator')
              const resolvedSellerCode =
                item.sellerCode ||
                item.seller_code ||
                (resolvedRole === 'seller' || normalizedType === 'VENDEUR'
                  ? existing?.sellerCode || cleanUsername
                  : undefined)
              const isActive =
                item.active !== undefined
                  ? Boolean(item.active)
                  : item.is_active !== undefined
                    ? Boolean(item.is_active)
                    : existing?.active !== false

              map.set(key, {
                username: cleanUsername,
                fullName: item.fullName || item.full_name || existing?.fullName || cleanUsername,
                type: normalizedType,
                defaultAgency: item.defaultAgency || item.agency_name || existing?.defaultAgency || '',
                role: resolvedRole,
                sellerCode: resolvedSellerCode,
                phone: item.phone ?? existing?.phone ?? '',
                active: isActive,
              })
            }
          }
        }
      }
    } catch {}
  }

  // Always return sorted: 'admin' at the top, then strictly sorted by username/code
  return Array.from(map.values()).sort((a, b) => {
    if (a.username.toLowerCase() === 'admin') return -1
    if (b.username.toLowerCase() === 'admin') return 1
    return a.username.localeCompare(b.username, undefined, { numeric: true, sensitivity: 'base' })
  })
}

/**
 * Returns the currently logged in username from localStorage, defaulting to 'admin'
 */
export function getCurrentUsername(): string {
  if (typeof window !== 'undefined' && isClientHydrated) {
    try {
      const active =
        safeLocalStorageGetItem('salges_active_user') ||
        safeLocalStorageGetItem('salges_logged_user')
      if (active && active.trim() !== '') return active.trim()
    } catch {}
  }
  return 'admin'
}

export function getStaticSystemAgencies(): string[] {
  return [...ALL_SALGES_AGENCIES].sort((a, b) => a.localeCompare(b, 'fr', { numeric: true, sensitivity: 'base' }))
}

export function getAllSystemAgencies(): string[] {
  if (typeof window !== 'undefined' && isClientHydrated) {
    try {
      const saved = safeLocalStorageGetItem('salges_quick_agences')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) {
          const names = parsed
            .filter((ag: any) => ag.active !== false && ag.nom && ag.nom.trim() !== '' && ag.nom.toLowerCase() !== 'xxx' && ag.nom.toLowerCase() !== 's')
            .map((ag: any) => normalizeAgencyString(ag.nom))
          if (names.length > 0) {
            return Array.from(new Set(names)).sort((a, b) => a.localeCompare(b, 'fr', { numeric: true, sensitivity: 'base' }))
          }
        }
      }
    } catch {}
  }
  return getStaticSystemAgencies()
}

// Generate default map for admin where every agency is true
const makeAdminDefaultAgencies = (): Record<string, boolean> => {
  const map: Record<string, boolean> = {}
  ALL_SALGES_AGENCIES.forEach((ag) => {
    map[ag] = true
  })
  return map
}

const buildDefaultUserAgencies = (): Record<string, Record<string, boolean>> => {
  const map: Record<string, Record<string, boolean>> = {
    admin: makeAdminDefaultAgencies(),
  }
  for (const u of BASE_SYSTEM_USERS) {
    if (u.username !== 'admin') {
      map[u.username] = { [u.defaultAgency]: true }
      const clean = u.username.replace(/^0+/, '')
      if (clean && clean !== u.username) {
        map[clean] = { [u.defaultAgency]: true }
      }
    }
  }
  return map
}

export const DEFAULT_USER_AGENCIES: Record<string, Record<string, boolean>> = buildDefaultUserAgencies()

/**
 * Generates all potential identifier variants for a user (e.g. '088', '88', lowercases, stripped prefixes).
 */
export function getUserIdentifierVariants(username: string): string[] {
  if (!username) return ['']
  const raw = username.trim()
  const lower = raw.toLowerCase()
  const cleanCode = raw.replace(/^dafouane\./i, '').replace(/^usr-sys-/i, '').trim()
  const noZeros = cleanCode.replace(/^0+/, '')
  const padded3 = noZeros ? noZeros.padStart(3, '0') : ''

  const set = new Set<string>()
  ;[raw, lower, cleanCode, cleanCode.toLowerCase(), noZeros, noZeros.toLowerCase(), padded3, padded3.toLowerCase()].forEach((v) => {
    if (v) set.add(v)
  })
  return Array.from(set)
}

/**
 * Normalizes agency check to match both full format '027:ABDELAILAH BOUKATCHA' and code '027'
 */
function isAgencyMatch(agItem: string, queryAg: string): boolean {
  if (!agItem || !queryAg) return false
  if (agItem === queryAg) return true
  const codeA = agItem.split(':')[0]?.trim() || agItem
  const codeB = queryAg.split(':')[0]?.trim() || queryAg
  return codeA === codeB
}

export function getUserAuthorizedAgenciesMap(username: string): Record<string, boolean> {
  const allAgencies = getAllSystemAgencies()
  if (!username || !username.trim()) {
    return {}
  }

  const clean = username.trim()
  const isUserAdmin = clean.toLowerCase() === 'admin'

  // If user is admin: authorized for ALL active agencies!
  if (isUserAdmin) {
    const adminMap: Record<string, boolean> = {}
    allAgencies.forEach((ag) => {
      adminMap[ag] = true
    })

    if (typeof window !== 'undefined' && isClientHydrated) {
      try {
        const variants = getUserIdentifierVariants(clean || 'admin')
        for (const v of variants) {
          const saved = localStorage.getItem('salges_user_agencies_' + v)
          if (saved) {
            const parsed = JSON.parse(saved)
            Object.assign(adminMap, parsed)
            break
          }
        }
      } catch {}
    }
    return adminMap
  }

  // Non-admin user: check localStorage for any variant of the username
  if (typeof window !== 'undefined' && isClientHydrated) {
    try {
      const variants = getUserIdentifierVariants(clean)
      const mergedMap: Record<string, boolean> = {}
      let foundAny = false
      for (const v of variants) {
        const saved = localStorage.getItem('salges_user_agencies_' + v)
        if (saved) {
          const parsed = JSON.parse(saved)
          if (parsed && typeof parsed === 'object') {
            allAgencies.forEach((ag) => {
              const code = ag.split(':')[0]?.trim()
              let isAuth = Boolean(parsed[ag])
              if (!isAuth && code && parsed[code] !== undefined) {
                isAuth = Boolean(parsed[code])
              }
              if (!isAuth) {
                const matchedKey = Object.keys(parsed).find((k) => isAgencyMatch(k, ag))
                if (matchedKey) isAuth = Boolean(parsed[matchedKey])
              }
              if (isAuth) {
                mergedMap[ag] = true
                foundAny = true
              }
            })
          }
        }
      }
      if (foundAny) {
        return mergedMap
      }
    } catch {}
  }

  // Check DEFAULT_USER_AGENCIES for any variant
  const variants = getUserIdentifierVariants(clean)
  for (const v of variants) {
    if (DEFAULT_USER_AGENCIES[v]) {
      const res: Record<string, boolean> = {}
      allAgencies.forEach((ag) => {
        const code = ag.split(':')[0]?.trim()
        let isAuth = Boolean(DEFAULT_USER_AGENCIES[v][ag])
        if (!isAuth && code && DEFAULT_USER_AGENCIES[v][code] !== undefined) {
          isAuth = Boolean(DEFAULT_USER_AGENCIES[v][code])
        }
        res[ag] = isAuth
      })
      if (Object.values(res).some(Boolean)) {
        return res
      }
    }
  }

  // Check matching by prefix or substring
  for (const v of variants) {
    const matching = allAgencies.find((ag) => ag.startsWith(v + ':') || ag === v)
    if (matching) {
      const res: Record<string, boolean> = {}
      allAgencies.forEach((ag) => {
        res[ag] = ag === matching
      })
      return res
    }
  }

  return {}
}

export function getUserAuthorizedAgenciesList(username: string): string[] {
  if (!username || !username.trim()) {
    return []
  }

  const clean = username.trim()
  const allAgencies = getAllSystemAgencies()
  const isUserAdmin = clean.toLowerCase() === 'admin'

  // Admin has access to all active agencies, or custom saved permissions
  if (isUserAdmin) {
    if (typeof window !== 'undefined' && isClientHydrated) {
      try {
        const variants = getUserIdentifierVariants(clean || 'admin')
        for (const v of variants) {
          const saved = localStorage.getItem('salges_user_agencies_' + v)
          if (saved) {
            const parsed = JSON.parse(saved)
            const authorized = allAgencies.filter((ag) => parsed[ag] !== false)
            if (authorized.length > 0) return authorized
          }
        }
      } catch {}
    }
    return allAgencies
  }

  const map = getUserAuthorizedAgenciesMap(clean)
  return allAgencies.filter((ag) => Boolean(map[ag]))
}

/**
 * Saves authorized agencies for a user to all identifier variants in localStorage,
 * synchronizes salges_users_list, and dispatches global update events.
 */
export function saveUserAuthorizedAgencies(username: string, agenciesMap: Record<string, boolean>): void {
  if (typeof window === 'undefined') return

  const variants = getUserIdentifierVariants(username)
  const jsonStr = JSON.stringify(agenciesMap)
  const nowIso = new Date().toISOString()

  // 1. Write to all variants (salges_user_agencies_088, salges_user_agencies_88, etc.)
  variants.forEach((v) => {
    try {
      safeLocalStorageSetItem('salges_user_agencies_' + v, jsonStr)
      safeLocalStorageSetItem('salges_user_agencies_ts_' + v, nowIso)
    } catch {}
  })

  // 2. Identify primary agency and full authorized agency list
  const authorizedNames = Object.keys(agenciesMap).filter((ag) => Boolean(agenciesMap[ag]))
  const primaryAgency = authorizedNames[0] || '027:ABDELAILAH BOUKATCHA'

  // 3. Synchronize with salges_users_list
  try {
    const saved = localStorage.getItem('salges_users_list')
    let usersList = saved ? JSON.parse(saved) : []
    if (!Array.isArray(usersList)) usersList = []

    let updated = false
    usersList = usersList.map((u: any) => {
      const uVariants = getUserIdentifierVariants(u.username || u.sellerCode || '')
      if (uVariants.some((uv) => variants.includes(uv))) {
        updated = true
        return {
          ...u,
          defaultAgency: primaryAgency,
          authorizedAgencies: authorizedNames,
        }
      }
      return u
    })

    if (!updated) {
      const baseUser = BASE_SYSTEM_USERS.find((bu) => variants.includes(bu.username.toLowerCase()))
      if (baseUser) {
        usersList.push({
          username: baseUser.username,
          fullName: baseUser.fullName,
          type: baseUser.type,
          defaultAgency: primaryAgency,
          role: baseUser.role,
          sellerCode: baseUser.sellerCode,
          phone: baseUser.phone || '',
          authorizedAgencies: authorizedNames,
        })
      }
    }

    safeLocalStorageSetItem('salges_users_list', JSON.stringify(usersList))
  } catch {}

  // 4. Update in-memory DEFAULT_USER_AGENCIES for instant reactivity
  variants.forEach((v) => {
    DEFAULT_USER_AGENCIES[v] = { ...agenciesMap }
  })

  // 5. Dispatch real-time events & synchronize shared disk configuration
  try {
    fetch('/api/sync-user-agencies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, agenciesMap, updatedAt: nowIso }),
    }).catch(() => {})
  } catch {}

  try {
    window.dispatchEvent(new CustomEvent('salges_user_agencies_updated', { detail: { username, agenciesMap } }))
    window.dispatchEvent(new Event('storage'))
  } catch {}
}

/**
 * Returns the list of authorized agencies for the currently active user
 */
export function getCurrentUserAgencies(): string[] {
  return getUserAuthorizedAgenciesList(getCurrentUsername())
}
