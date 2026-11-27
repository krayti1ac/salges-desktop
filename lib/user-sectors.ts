/**
 * SALGES ERP - Référentiel Secteurs (Sectors Master Table)
 * مطابق لجدول T08 Secteurs في MS Access
 * يوفر وصولاً متزامناً ومباشراً لقطاعات التوزيع مع التحديث اللحظي (Reactive).
 */

import { safeLocalStorageSetItem, safeLocalStorageGetItem } from '@/lib/safe-storage'

export interface SectorRecord {
  id: string
  code: string
  nom: string
  active: boolean
  description?: string
}

export const DEFAULT_SECTORS: SectorRecord[] = [
  { id: 'sec-01', code: 'S01', nom: 'S01 - Nador Centre', active: true, description: 'Centre-ville Nador' },
  { id: 'sec-02', code: 'S02', nom: 'S02 - Beni Ensar', active: true, description: 'Zone Beni Ensar & Port' },
  { id: 'sec-03', code: 'S03', nom: 'S03 - Selouane / Al Aroui', active: true, description: 'Selouane et Al Aroui' },
  { id: 'sec-04', code: 'S04', nom: 'S04 - Zeghanghane', active: true, description: 'Zeghanghane et périphérie' },
  { id: 'sec-05', code: 'FAT', nom: 'FAT - Fath / Quartiers Est', active: true, description: 'Quartier Al Fath' },
  { id: 'sec-06', code: 'MID', nom: 'MID - Midar / Driouch', active: true, description: 'Province Driouch / Midar' },
  { id: 'sec-07', code: 'BER', nom: 'BER - Berkane / Saïdia', active: true, description: 'Zone Berkane' },
]

const STORAGE_KEY = 'salges_sectors'

let hasAutoSyncedSectors = false
export function initSectorsAutoSync(): void {
  if (typeof window === 'undefined' || hasAutoSyncedSectors) return
  hasAutoSyncedSectors = true
  fetch('/api/sync-sectors')
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data && data.success && Array.isArray(data.allSectors) && data.allSectors.length > 0) {
        const currentSaved = safeLocalStorageGetItem(STORAGE_KEY)
        const newJson = JSON.stringify(data.allSectors)
        if (currentSaved !== newJson) {
          safeLocalStorageSetItem(STORAGE_KEY, newJson)
          window.dispatchEvent(new CustomEvent('salges_sectors_updated', { detail: data.allSectors }))
          window.dispatchEvent(new Event('storage'))
        }
      }
    })
    .catch(() => {})
}

if (typeof window !== 'undefined') {
  setTimeout(() => initSectorsAutoSync(), 110)
}

let serverSectorsCache: SectorRecord[] | null = null

function getServerSectorsFallback(): SectorRecord[] {
  if (serverSectorsCache && serverSectorsCache.length > 0) return serverSectorsCache
  try {
    const fs = eval("require('fs')")
    const path = eval("require('path')")
    const cwd = process.cwd()
    const candidates = [
      path.join(cwd, 'shared-sectors.json'),
      path.resolve(cwd, '..', 'shared-sectors.json'),
    ]
    if (process.env.SALGES_ROOT_DIR) candidates.unshift(path.join(process.env.SALGES_ROOT_DIR, 'shared-sectors.json'))
    const found = candidates.find((p: string) => fs.existsSync(p))
    if (found) {
      const parsed = JSON.parse(fs.readFileSync(found, 'utf8'))
      const list = Array.isArray(parsed) ? parsed : (parsed.allSectors || [])
      if (Array.isArray(list) && list.length > 0) {
        serverSectorsCache = list.map((item: any, idx: number) => ({
          id: item.id || `sec-${idx + 1}`,
          code: item.code || '',
          nom: item.name || item.nom || `Secteur ${item.code}`,
          active: item.active !== false,
          description: item.description || '',
        }))
        return serverSectorsCache
      }
    }
  } catch {}
  return DEFAULT_SECTORS
}

export function getSectorsList(): SectorRecord[] {
  if (typeof window === 'undefined') return getServerSectorsFallback()
  if (!hasAutoSyncedSectors) initSectorsAutoSync()
  try {
    const raw = safeLocalStorageGetItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item: any, idx: number) => ({
          id: item.id || `sec-${idx + 1}`,
          code: item.code || '',
          nom: item.nom || item.name || `Secteur ${item.code}`,
          active: item.active !== false,
          description: item.description || '',
        }))
      }
    }
  } catch (err) {
    console.error('Error reading sectors from storage:', err)
  }
  return DEFAULT_SECTORS
}

export async function saveSectorsListAsync(list: SectorRecord[]): Promise<boolean> {
  if (typeof window === 'undefined') return false
  try {
    safeLocalStorageSetItem(STORAGE_KEY, JSON.stringify(list))
    window.dispatchEvent(new CustomEvent('salges_sectors_updated', { detail: list }))
    window.dispatchEvent(new Event('storage'))

    const res = await fetch('/api/sync-sectors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ allSectors: list }),
    })
    return res.ok
  } catch (err) {
    console.error('Error saving sectors to storage:', err)
    return false
  }
}

export function saveSectorsList(list: SectorRecord[]): void {
  saveSectorsListAsync(list).catch(() => {})
}

export function getActiveSectors(): SectorRecord[] {
  return getSectorsList().filter((s) => s.active)
}

export function resolveDisplaySector(rawName: string | undefined): string {
  if (!rawName) return getActiveSectors()[0]?.nom || 'S01 - Nador Centre'
  const clean = String(rawName).trim()
  const list = getSectorsList()

  // 1. Exact match by nom or code
  const exact = list.find(
    (s) =>
      s.nom.toLowerCase() === clean.toLowerCase() ||
      s.code.toLowerCase() === clean.toLowerCase()
  )
  if (exact) return exact.nom

  // 2. Prefix / code match (e.g. "S01", "FAT")
  const cleanUpper = clean.toUpperCase()
  const matched = list.find(
    (s) =>
      cleanUpper.startsWith(s.code.toUpperCase()) ||
      s.nom.toUpperCase().startsWith(cleanUpper)
  )
  if (matched) return matched.nom

  return clean
}

