/**
 * SALGES ERP - Référentiel Fournisseurs (Fournisseurs Master Table)
 * مطابق لجدول T04 Fournisseurs في MS Access
 * يوفر وصولاً متزامناً ومباشراً للبيانات في واجهات المستخدم مع التحديث اللحظي (Reactive).
 */

import { safeLocalStorageSetItem, safeLocalStorageGetItem } from '@/lib/safe-storage'

export interface SupplierRecord {
  id: string
  code: string
  name: string
  nom: string // مرادف لـ name للتوافق مع شاشات الشراء
  phone?: string
  address?: string
  email?: string
  ice?: string
  is_cash?: boolean
  active: boolean
  isAchat?: boolean // معتمد للمشتريات
  balance?: number
  created_at?: string
  updated_at?: string
}

export function normalizeSupplierRecord(item: any, idx = 0): SupplierRecord {
  const displayName = String(item?.nom || item?.name || 'Fournisseur inconnu').trim()
  const canonicalName = String(item?.name || item?.nom || displayName).trim()
  return {
    id: String(item?.id || `sup-${idx + 1}`),
    code: String(item?.code || '').trim(),
    name: canonicalName || displayName,
    nom: displayName || canonicalName,
    phone: item?.phone || item?.tel || '',
    address: item?.address || item?.adresse || '',
    email: item?.email || '',
    ice: item?.ice || '',
    is_cash: Boolean(item?.is_cash ?? item?.isComptant),
    active: item?.active !== false,
    isAchat: item?.isAchat !== false,
    balance: Number(item?.balance || 0),
    ...(item?.created_at ? { created_at: item.created_at } : {}),
    ...(item?.updated_at ? { updated_at: item.updated_at } : {}),
  }
}

export const DEFAULT_SUPPLIERS: SupplierRecord[] = [
  {
    id: 'sup-danone',
    code: 'Cen_Dan',
    name: 'CENTRALE DANONE S.A.',
    nom: 'Centrale laitière',
    phone: '0654051029',
    address: 'Mekness',
    email: 'contact@danone.ma',
    ice: '001524856000045',
    is_cash: false,
    active: true,
    isAchat: true,
    balance: 0,
  },
  {
    id: 'sup-danone-sa',
    code: 'DANONE_SA',
    name: 'CENTRALE DANONE S.A.',
    nom: 'CENTRALE DANONE S.A.',
    phone: '0522405060',
    address: 'Casablanca',
    email: 'contact@danone.ma',
    ice: '001524856000045',
    is_cash: false,
    active: true,
    isAchat: true,
    balance: 0,
  },
  {
    id: 'sup-bel',
    code: 'BEL',
    name: 'FROMAGERIES BEL',
    nom: 'FROMAGERIES BEL',
    phone: '0522668800',
    address: 'Casablanca',
    email: 'contact@groupe-bel.com',
    ice: '001600123000099',
    is_cash: false,
    active: true,
    isAchat: true,
    balance: 0,
  },
  {
    id: 'sup-copag',
    code: 'COPAG',
    name: 'COPAG JAOUDA',
    nom: 'COPAG JAOUDA',
    phone: '0528850011',
    address: 'Taroudant',
    email: 'contact@jaouda.ma',
    ice: '001689254000012',
    is_cash: false,
    active: true,
    isAchat: true,
    balance: 0,
  },
  {
    id: 'sup-safilait',
    code: 'JIBAL',
    name: 'SAFILAIT (JIBAL)',
    nom: 'SAFILAIT (JIBAL)',
    phone: '0522405060',
    address: 'Fkih Ben Salah',
    email: 'contact@jibal.ma',
    ice: '001745892000033',
    is_cash: false,
    active: true,
    isAchat: true,
    balance: 0,
  },
]

const STORAGE_KEY = 'salges_fournisseurs'

let hasAutoSyncedSuppliers = false
let isSuppliersClientHydrated = false

export function markClientSuppliersHydrated(): void {
  isSuppliersClientHydrated = true
}

export function initSuppliersAutoSync(): void {
  if (typeof window === 'undefined') return
  isSuppliersClientHydrated = true
  if (hasAutoSyncedSuppliers) return
  hasAutoSyncedSuppliers = true
  fetch('/api/sync-suppliers')
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data && data.success && Array.isArray(data.suppliers) && data.suppliers.length > 0) {
        const normalized = data.suppliers.map((item: any, idx: number) => normalizeSupplierRecord(item, idx))
        const currentSaved = safeLocalStorageGetItem(STORAGE_KEY)
        const newJson = JSON.stringify(normalized)
        if (currentSaved !== newJson) {
          safeLocalStorageSetItem(STORAGE_KEY, newJson)
          window.dispatchEvent(new CustomEvent('salges_fournisseurs_updated', { detail: normalized }))
          window.dispatchEvent(new CustomEvent('salges_suppliers_updated', { detail: normalized }))
          window.dispatchEvent(new Event('storage'))
        }
      }
    })
    .catch(() => {})
}

if (typeof window !== 'undefined') {
  setTimeout(() => {
    isSuppliersClientHydrated = true
    initSuppliersAutoSync()
    try {
      window.dispatchEvent(new CustomEvent('salges_fournisseurs_updated'))
      window.dispatchEvent(new CustomEvent('salges_suppliers_updated'))
      window.dispatchEvent(new Event('storage'))
    } catch {}
  }, 0)
}

let serverSuppliersCache: SupplierRecord[] | null = null

function getServerSuppliersFallback(): SupplierRecord[] {
  if (serverSuppliersCache && serverSuppliersCache.length > 0) return serverSuppliersCache
  try {
    const fs = eval("require('fs')")
    const path = eval("require('path')")
    const cwd = process.cwd()
    const candidates = [
      path.join(cwd, 'shared-suppliers.json'),
      path.resolve(cwd, '..', 'shared-suppliers.json'),
    ]
    if (process.env.SALGES_ROOT_DIR) candidates.unshift(path.join(process.env.SALGES_ROOT_DIR, 'shared-suppliers.json'))
    const found = candidates.find((p: string) => fs.existsSync(p))
    if (found) {
      const parsed = JSON.parse(fs.readFileSync(found, 'utf8'))
      if (Array.isArray(parsed) && parsed.length > 0) {
        serverSuppliersCache = parsed.map((item: any, idx: number) => normalizeSupplierRecord(item, idx))
        return serverSuppliersCache
      }
    }
  } catch {}
  return DEFAULT_SUPPLIERS
}

export function getSuppliersList(): SupplierRecord[] {
  if (typeof window === 'undefined') return getServerSuppliersFallback()
  if (!isSuppliersClientHydrated) return getServerSuppliersFallback()
  try {
    const raw = safeLocalStorageGetItem(STORAGE_KEY)
    if (raw !== null) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed.map((item: any, idx: number) => normalizeSupplierRecord(item, idx))
      }
    }
  } catch (err) {
    console.error('Error reading suppliers from storage:', err)
  }
  return getServerSuppliersFallback()
}

export async function saveSuppliersListAsync(list: SupplierRecord[]): Promise<boolean> {
  if (typeof window === 'undefined') return false
  try {
    const normalized = list.map((item, idx) => normalizeSupplierRecord(item, idx))
    safeLocalStorageSetItem(STORAGE_KEY, JSON.stringify(normalized))
    window.dispatchEvent(new CustomEvent('salges_fournisseurs_updated', { detail: normalized }))
    window.dispatchEvent(new CustomEvent('salges_suppliers_updated', { detail: normalized }))
    window.dispatchEvent(new Event('storage'))

    const res = await fetch('/api/sync-suppliers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ suppliers: normalized }),
    })
    return res.ok
  } catch (err) {
    console.error('Error saving suppliers to storage:', err)
    return false
  }
}

export function saveSuppliersList(list: SupplierRecord[]): void {
  saveSuppliersListAsync(list).catch(() => {})
}

export function getPurchaseSuppliers(): SupplierRecord[] {
  return getSuppliersList().filter((s) => s.active && s.isAchat !== false)
}

export function resolveDisplaySupplier(rawName: string | undefined): string {
  const list = getSuppliersList()
  if (!rawName) {
    const defaultSup = getPurchaseSuppliers()[0] || list[0]
    return defaultSup ? (defaultSup.nom || defaultSup.name) : ''
  }
  let clean = String(rawName).trim()
  clean = clean.replace(/laitiÃ©re|laiti\ufffdre|laitire/gi, 'laitière')

  // 1. Exact match by nom, name, code or id
  const exact = list.find(
    (s) =>
      s.nom.toLowerCase() === clean.toLowerCase() ||
      s.name.toLowerCase() === clean.toLowerCase() ||
      (s.code && s.code.toLowerCase() === clean.toLowerCase()) ||
      s.id.toLowerCase() === clean.toLowerCase()
  )
  if (exact) return exact.nom || exact.name

  // 2. Danone variant aliases (only resolves if such supplier still exists in the unified table)
  const cleanUpper = clean.toUpperCase()
  if (cleanUpper.includes('DANONE') || cleanUpper.includes('CENTRALE') || cleanUpper.includes('LAITI')) {
    const danone = list.find(
      (s) =>
        s.nom.toUpperCase().includes('DANONE') ||
        s.name.toUpperCase().includes('DANONE') ||
        s.nom.toUpperCase().includes('CENTRALE')
    )
    if (danone) return danone.nom || danone.name
  }

  return clean
}

