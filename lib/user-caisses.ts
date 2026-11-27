/**
 * SALGES ERP - Référentiel Caisses (Cash Master Table)
 * مطابق لجداول Caisses & Trésorerie في MS Access
 * يوفر وصولاً متزامناً ومباشراً لصناديق الخزينة مع التحديث اللحظي (Reactive).
 */

import { safeLocalStorageSetItem, safeLocalStorageGetItem } from '@/lib/safe-storage'

export interface CaisseRecord {
  id: string
  codeCompte: string
  nom: string
  isDefault: boolean
  soldeInitial: number
  active: boolean
}

export const DEFAULT_CAISSES_LIST: CaisseRecord[] = [
  { id: 'c-1', codeCompte: '5161C01', nom: 'Caisse Principale (Siège)', isDefault: true, soldeInitial: 15000, active: true },
  { id: 'c-2', codeCompte: '5161C02', nom: 'Caisse Dépôt Central', isDefault: false, soldeInitial: 5000, active: true },
  { id: 'c-3', codeCompte: '5161C03', nom: 'Caisse Dépôt Selouane', isDefault: false, soldeInitial: 3500, active: true },
  { id: 'c-4', codeCompte: '5161C35', nom: 'Caisse Ventes Comptoir', isDefault: false, soldeInitial: 2000, active: true },
  { id: 'c-5', codeCompte: '5161C99', nom: 'Caisse Menues Dépenses', isDefault: false, soldeInitial: 1000, active: true },
]

const STORAGE_KEY = 'salges_quick_caisses'

let hasAutoSyncedCaisses = false
export function initCaissesAutoSync(): void {
  if (typeof window === 'undefined' || hasAutoSyncedCaisses) return
  hasAutoSyncedCaisses = true
  fetch('/api/sync-caisses')
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data && data.success && Array.isArray(data.caisses) && data.caisses.length > 0) {
        const currentSaved = safeLocalStorageGetItem(STORAGE_KEY)
        const newJson = JSON.stringify(data.caisses)
        if (currentSaved !== newJson) {
          safeLocalStorageSetItem(STORAGE_KEY, newJson)
          window.dispatchEvent(new CustomEvent('salges_caisses_updated', { detail: data.caisses }))
          window.dispatchEvent(new Event('storage'))
        }
      }
    })
    .catch(() => {})
}

if (typeof window !== 'undefined') {
  setTimeout(() => initCaissesAutoSync(), 90)
}

let serverCaissesCache: CaisseRecord[] | null = null

function getServerCaissesFallback(): CaisseRecord[] {
  if (serverCaissesCache && serverCaissesCache.length > 0) return serverCaissesCache
  try {
    const fs = eval("require('fs')")
    const path = eval("require('path')")
    const cwd = process.cwd()
    const candidates = [
      path.join(cwd, 'shared-caisses.json'),
      path.resolve(cwd, '..', 'shared-caisses.json'),
    ]
    if (process.env.SALGES_ROOT_DIR) candidates.unshift(path.join(process.env.SALGES_ROOT_DIR, 'shared-caisses.json'))
    const found = candidates.find((p: string) => fs.existsSync(p))
    if (found) {
      const parsed = JSON.parse(fs.readFileSync(found, 'utf8'))
      if (Array.isArray(parsed) && parsed.length > 0) {
        serverCaissesCache = parsed.map((item: any, idx: number) => ({
          id: item.id || `c-${idx + 1}`,
          codeCompte: item.codeCompte || `5161C0${idx + 1}`,
          nom: item.nom || `Caisse ${idx + 1}`,
          isDefault: Boolean(item.isDefault),
          soldeInitial: Number(item.soldeInitial || 0),
          active: item.active !== false,
        }))
        return serverCaissesCache
      }
    }
  } catch {}
  return DEFAULT_CAISSES_LIST
}

export function getCaissesList(): CaisseRecord[] {
  if (typeof window === 'undefined') return getServerCaissesFallback()
  if (!hasAutoSyncedCaisses) initCaissesAutoSync()
  try {
    const raw = safeLocalStorageGetItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item: any, idx: number) => ({
          id: item.id || `c-${idx + 1}`,
          codeCompte: item.codeCompte || `5161C0${idx + 1}`,
          nom: item.nom || `Caisse ${idx + 1}`,
          isDefault: Boolean(item.isDefault),
          soldeInitial: Number(item.soldeInitial || 0),
          active: item.active !== false,
        }))
      }
    }
  } catch (err) {
    console.error('Error reading caisses from storage:', err)
  }
  return DEFAULT_CAISSES_LIST
}

export async function saveCaissesListAsync(list: CaisseRecord[]): Promise<boolean> {
  if (typeof window === 'undefined') return false
  try {
    safeLocalStorageSetItem(STORAGE_KEY, JSON.stringify(list))
    window.dispatchEvent(new CustomEvent('salges_caisses_updated', { detail: list }))
    window.dispatchEvent(new Event('storage'))

    const res = await fetch('/api/sync-caisses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ caisses: list }),
    })
    return res.ok
  } catch (err) {
    console.error('Error saving caisses to storage:', err)
    return false
  }
}

export function saveCaissesList(list: CaisseRecord[]): void {
  saveCaissesListAsync(list).catch(() => {})
}

export function getActiveCaisses(): CaisseRecord[] {
  return getCaissesList().filter((c) => c.active)
}

export function resolveDisplayCaisse(raw: string | undefined): string {
  if (!raw) return getActiveCaisses()[0]?.nom || 'Caisse Principale (Siège)'
  const clean = String(raw).trim()
  const list = getCaissesList()

  // 1. Exact match by nom or codeCompte
  const exact = list.find(
    (c) =>
      c.nom.toLowerCase() === clean.toLowerCase() ||
      c.codeCompte.toLowerCase() === clean.toLowerCase()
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

