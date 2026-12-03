/**
 * SALGES ERP - Référentiel Clients (Clients Master Table)
 * مطابق لجدول T07 Clients في MS Access
 * يوفر وصولاً متزامناً ومباشراً لزبناء الشركة مع التحديث اللحظي (Reactive).
 */

import { safeLocalStorageSetItem, safeLocalStorageGetItem } from '@/lib/safe-storage'
import { normalizeCanonicalClientRecord } from '@/lib/canonical-client-normalizer'

export interface ClientRecord {
  id: string
  code: string
  nom: string
  tel?: string
  adresse?: string
  ice?: string
  email?: string
  prixType?: string
  secteur?: string
  vendeur?: string
  agence?: string
  plafond?: number
  active?: boolean
  statutMagasin?: 'ACTIF' | 'FERME'
  motifFermeture?: string
  dateFermeture?: string
  soldeActuel?: number
}

function isClosedClientRaw(item: any): boolean {
  return (
    item?.statutMagasin === 'FERME' ||
    item?.shop_status === 'FERME' ||
    item?.active === false ||
    item?.is_active === false
  )
}

const STORAGE_KEY = 'salges_clients_data'

export const DEFAULT_CLIENTS: ClientRecord[] = [
  {
    id: 'c-1000',
    code: '1000',
    nom: 'RESTO norsal',
    tel: '0661260059',
    adresse: 'Centre Nador',
    prixType: 'BOUTIQUE',
    secteur: 'FAT - Fath / Quartiers Est',
    vendeur: '309:FATH ABDELKADER',
    agence: '309:FATH ABDELKADER',
    plafond: 5000,
    active: true,
  },
  {
    id: 'c-6119',
    code: '6119',
    nom: 'AL AMINE ALIMENTATION',
    tel: '0654821322',
    adresse: 'Beni Ensar',
    prixType: 'BOUTIQUE',
    secteur: 'S02 - Beni Ensar',
    vendeur: '027:ABDELAILAH BOUKATCHA',
    agence: '027:ABDELAILAH BOUKATCHA',
    plafond: 3000,
    active: true,
  },
  {
    id: 'c-2045',
    code: '2045',
    nom: 'SUPERETTE SELOUANE',
    tel: '0662889900',
    adresse: 'Avenue Hassan II, Selouane',
    prixType: 'BOUTIQUE',
    secteur: 'S03 - Selouane / Al Aroui',
    vendeur: '041:KAMAL FAYAD',
    agence: '041:KAMAL FAYAD',
    plafond: 8000,
    active: true,
  },
  {
    id: 'c-3088',
    code: '3088',
    nom: 'EPICERIE ZEGHANGHANE',
    tel: '0663445566',
    adresse: 'Zeghanghane',
    prixType: 'BOUTIQUE',
    secteur: 'S04 - Zeghanghane',
    vendeur: '105:SAID KENCHOUR',
    agence: '105:SAID KENCHOUR',
    plafond: 2500,
    active: true,
  },
]

let hasAutoSyncedClients = false
export function initClientsAutoSync(): void {
  if (typeof window === 'undefined' || hasAutoSyncedClients) return
  hasAutoSyncedClients = true
  fetch('/api/sync-clients')
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data && data.success && Array.isArray(data.clients) && data.clients.length > 0) {
        const currentSaved = safeLocalStorageGetItem(STORAGE_KEY)
        const newJson = JSON.stringify(data.clients)
        if (currentSaved !== newJson) {
          safeLocalStorageSetItem(STORAGE_KEY, newJson)
          safeLocalStorageSetItem('salges_clients_list', newJson)
          window.dispatchEvent(new CustomEvent('salges_clients_updated', { detail: data.clients }))
          window.dispatchEvent(new Event('storage'))
        }
      }
    })
    .catch(() => {})
}

if (typeof window !== 'undefined') {
  setTimeout(() => initClientsAutoSync(), 90)
}

function mapItemToClientRecord(item: any, idx: number): ClientRecord {
  const norm = normalizeCanonicalClientRecord(item || {})
  const closed = isClosedClientRaw(norm)
  return {
    id: norm.id || `c-${idx + 1}`,
    code: String(norm.code || idx + 1).trim(),
    nom: norm.nom || norm.name || 'Client Inconnu',
    tel: norm.tel || norm.phone || '',
    adresse: norm.adresse || norm.address || '',
    ice: norm.ice || '',
    email: norm.email || '',
    prixType: norm.prixType || 'BOUTIQUE',
    secteur: norm.secteur || '',
    vendeur: norm.vendeur || norm.agence || '',
    agence: norm.agence || norm.vendeur || '',
    plafond: Number(norm.plafond || 0),
    active: !closed,
    statutMagasin: closed ? 'FERME' : 'ACTIF',
    motifFermeture: norm.motifFermeture || norm.closed_reason || '',
    dateFermeture: norm.dateFermeture || norm.closed_at || '',
    soldeActuel: Number(norm.soldeActuel ?? norm.balance ?? norm.solde ?? 0) || 0,
  }
}

let serverClientsCache: ClientRecord[] | null = null
let serverClientsCacheKey = ''

function getServerClientsFallback(): ClientRecord[] {
  const cwd = process.cwd()
  const rootKey = `${process.env.SALGES_ROOT_DIR || ''}|${cwd}`
  if (serverClientsCache && serverClientsCache.length > 0 && serverClientsCacheKey === rootKey) {
    return serverClientsCache
  }
  try {
    const fs = eval("require('fs')")
    const path = eval("require('path')")
    const candidates = [
      path.resolve(cwd, '..', 'shared-clients-data.json'),
      path.join(cwd, 'shared-clients-data.json'),
      path.resolve(cwd, 'lib/data/ms_access_clients.json'),
      path.resolve(cwd, 'SALGES_Desktop/lib/data/ms_access_clients.json'),
    ]
    if (process.env.SALGES_ROOT_DIR) {
      candidates.unshift(path.join(process.env.SALGES_ROOT_DIR, 'shared-clients-data.json'))
    }
    const found = candidates.find((p: string) => fs.existsSync(p))
    if (found) {
      const raw = fs.readFileSync(found, 'utf8')
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) {
        serverClientsCache = parsed.map(mapItemToClientRecord)
        serverClientsCacheKey = rootKey
        return serverClientsCache
      }
    }
  } catch {}
  return DEFAULT_CLIENTS
}

export function getClientsList(): ClientRecord[] {
  if (typeof window === 'undefined') return getServerClientsFallback()
  if (!hasAutoSyncedClients) initClientsAutoSync()
  try {
    const raw = safeLocalStorageGetItem(STORAGE_KEY) || safeLocalStorageGetItem('salges_clients_list')
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map(mapItemToClientRecord)
      }
    }
  } catch (err) {
    console.error('Error reading clients from storage:', err)
  }
  return getServerClientsFallback()
}

export async function saveClientsListAsync(list: ClientRecord[]): Promise<boolean> {
  if (typeof window === 'undefined') return false
  try {
    const serialized = JSON.stringify(list)
    safeLocalStorageSetItem(STORAGE_KEY, serialized)
    safeLocalStorageSetItem('salges_clients_list', serialized)
    window.dispatchEvent(new CustomEvent('salges_clients_updated', { detail: list }))
    window.dispatchEvent(new Event('storage'))

    const res = await fetch('/api/sync-clients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clients: list }),
    })
    return res.ok
  } catch (err) {
    console.error('Error saving clients to storage:', err)
    return false
  }
}

export function saveClientsList(list: ClientRecord[]): void {
  saveClientsListAsync(list).catch(() => {})
}

export function getActiveClients(): ClientRecord[] {
  return getClientsList().filter((c) => c.active !== false && c.statutMagasin !== 'FERME')
}

export function resolveDisplayClient(raw: string | undefined): string {
  if (!raw) return ''
  const clean = String(raw).trim()
  const list = getClientsList()

  // 1. Exact match by nom or code
  const exact = list.find(
    (c) =>
      c.nom.toLowerCase() === clean.toLowerCase() ||
      c.code.toLowerCase() === clean.toLowerCase()
  )
  if (exact) return exact.nom

  // 2. Contains match
  const matched = list.find(
    (c) =>
      c.nom.toLowerCase().includes(clean.toLowerCase()) ||
      clean.toLowerCase().includes(c.nom.toLowerCase())
  )
  if (matched) return matched.nom

  return clean
}

