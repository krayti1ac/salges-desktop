/**
 * SALGES ERP - Référentiel Banques & Comptes de Trésorerie
 * مطابق لجداول T06 Banques و Comptes Trésorerie في MS Access
 * يوفر وصولاً متزامناً ومباشراً للحسابات البنكية مع التحديث اللحظي (Reactive).
 */

import { safeLocalStorageSetItem, safeLocalStorageGetItem } from '@/lib/safe-storage'

export interface BankRecord {
  id: string
  code: string
  nom: string
  active: boolean
  rib?: string
  codeCompte?: string
  soldeInitial?: number
}

export const DEFAULT_BANKS: BankRecord[] = [
  { id: 'b-atw', code: 'ATTIJARI', nom: 'Attijariwafa Bank (ATW)', active: true },
  { id: 'b-bp', code: 'BP', nom: 'Banque Populaire (BP)', active: true },
  { id: 'b-bmce', code: 'BMCE', nom: 'BMCE Bank of Africa', active: true },
  { id: 'b-cih', code: 'CIH', nom: 'CIH Bank', active: true },
  { id: 'b-cam', code: 'CAM', nom: 'Crédit Agricole du Maroc (CAM)', active: true },
  { id: 'b-cdm', code: 'CDM', nom: 'Crédit du Maroc (CDM)', active: true },
  { id: 'b-sgmb', code: 'SGMB', nom: 'Société Générale (SGMB)', active: true },
  { id: 'b-abb', code: 'ABB', nom: 'Al Barid Bank (ABB)', active: true },
]

export const DEFAULT_CAISSES: string[] = [
  'Caisse Centrale (Espèces)',
  'Caisse Dépôt Selouane',
  'Caisse Recettes Nador',
]

const STORAGE_KEY_BANKS = 'salges_banks'

let hasAutoSyncedBanks = false
export function initBanksAutoSync(): void {
  if (typeof window === 'undefined' || hasAutoSyncedBanks) return
  hasAutoSyncedBanks = true
  fetch('/api/sync-banks')
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data && data.success && Array.isArray(data.banks) && data.banks.length > 0) {
        const currentSaved = safeLocalStorageGetItem(STORAGE_KEY_BANKS)
        const newJson = JSON.stringify(data.banks)
        if (currentSaved !== newJson) {
          safeLocalStorageSetItem(STORAGE_KEY_BANKS, newJson)
          window.dispatchEvent(new CustomEvent('salges_banks_updated', { detail: data.banks }))
          window.dispatchEvent(new Event('storage'))
        }
      }
    })
    .catch(() => {})
}

if (typeof window !== 'undefined') {
  setTimeout(() => initBanksAutoSync(), 80)
}

let serverBanksCache: BankRecord[] | null = null

function getServerBanksFallback(): BankRecord[] {
  if (serverBanksCache && serverBanksCache.length > 0) return serverBanksCache
  try {
    const fs = eval("require('fs')")
    const path = eval("require('path')")
    const cwd = process.cwd()
    const candidates = [
      path.join(cwd, 'shared-banks.json'),
      path.resolve(cwd, '..', 'shared-banks.json'),
    ]
    if (process.env.SALGES_ROOT_DIR) candidates.unshift(path.join(process.env.SALGES_ROOT_DIR, 'shared-banks.json'))
    const found = candidates.find((p: string) => fs.existsSync(p))
    if (found) {
      const parsed = JSON.parse(fs.readFileSync(found, 'utf8'))
      if (Array.isArray(parsed) && parsed.length > 0) {
        serverBanksCache = parsed.map((item: any, idx: number) => ({
          id: item.id || `b-${idx + 1}`,
          code: item.code || '',
          codeCompte: item.codeCompte || `5141B0${idx + 1}`,
          nom: item.nom || item.name || 'Banque inconnue',
          active: item.active !== false,
          rib: item.rib || '',
          soldeInitial: Number(item.soldeInitial || 0),
        }))
        return serverBanksCache
      }
    }
  } catch {}
  return DEFAULT_BANKS
}

export function getBanksList(): BankRecord[] {
  if (typeof window === 'undefined') return getServerBanksFallback()
  if (!hasAutoSyncedBanks) initBanksAutoSync()
  try {
    const raw = safeLocalStorageGetItem(STORAGE_KEY_BANKS)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item: any, idx: number) => ({
          id: item.id || `b-${idx + 1}`,
          code: item.code || '',
          codeCompte: item.codeCompte || `5141B0${idx + 1}`,
          nom: item.nom || item.name || 'Banque inconnue',
          active: item.active !== false,
          rib: item.rib || '',
          soldeInitial: Number(item.soldeInitial || 0),
        }))
      }
    }
  } catch (err) {
    console.error('Error reading banks from storage:', err)
  }
  return DEFAULT_BANKS
}

export async function saveBanksListAsync(list: BankRecord[]): Promise<boolean> {
  if (typeof window === 'undefined') return false
  try {
    safeLocalStorageSetItem(STORAGE_KEY_BANKS, JSON.stringify(list))
    window.dispatchEvent(new CustomEvent('salges_banks_updated', { detail: list }))
    window.dispatchEvent(new Event('storage'))

    const res = await fetch('/api/sync-banks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ banks: list }),
    })
    return res.ok
  } catch (err) {
    console.error('Error saving banks to storage:', err)
    return false
  }
}

export function saveBanksList(list: BankRecord[]): void {
  saveBanksListAsync(list).catch(() => {})
}

export function getActiveBanks(): BankRecord[] {
  return getBanksList().filter((b) => b.active)
}

export function resolveDisplayBank(raw: string | undefined): string {
  if (!raw) return getActiveBanks()[0]?.nom || 'Attijariwafa Bank (ATW)'
  const clean = String(raw).trim()
  const list = getBanksList()

  // 1. Exact match by nom or code
  const exact = list.find(
    (b) =>
      b.nom.toLowerCase() === clean.toLowerCase() ||
      b.code.toLowerCase() === clean.toLowerCase()
  )
  if (exact) return exact.nom

  // 2. Contains match
  const matched = list.find(
    (b) =>
      b.nom.toLowerCase().includes(clean.toLowerCase()) ||
      clean.toLowerCase().includes(b.nom.toLowerCase())
  )
  if (matched) return matched.nom

  return clean
}

