/**
 * SALGES ERP - Référentiel Types de Clients & Catégories Tarifaires
 * Synchronisé avec shared-client-types.json + /api/sync-client-types + /admin/finance/types-clients
 */

import { safeLocalStorageSetItem, safeLocalStorageGetItem } from '@/lib/safe-storage'

export interface ClientTypeRecord {
  id: string
  code: string
  nom: string
  nomAr: string
  tarifTier: 'detail' | 'demi_gros' | 'gros'
  isModel?: boolean
  active: boolean
}

export const DEFAULT_CLIENT_TYPES: ClientTypeRecord[] = [
  { id: 'ct-detail', code: 'DETAIL', nom: 'Détail', nomAr: 'تقسيط', tarifTier: 'detail', isModel: false, active: true },
  { id: 'ct-demi-gros', code: 'DEMI_GROS', nom: 'Demi-Gros', nomAr: 'نصف جملة', tarifTier: 'demi_gros', isModel: true, active: true },
  { id: 'ct-gros', code: 'GROS', nom: 'Gros', nomAr: 'جملة', tarifTier: 'gros', isModel: true, active: true },
  { id: 'ct-superette', code: 'SUPERETTE', nom: 'Superette / GMS', nomAr: 'ميني ماركت / سوبرماركت', tarifTier: 'demi_gros', isModel: true, active: true },
  { id: 'ct-collectivite', code: 'COLLECTIVITE', nom: 'Collectivité', nomAr: 'مؤسسات وجماعات', tarifTier: 'gros', active: true },
  { id: 'ct-boutique', code: 'BOUTIQUE', nom: 'BOUTIQUE', nomAr: 'بقالة / حانوت', tarifTier: 'detail', active: true },
  { id: 'ct-grossiste', code: 'GROSSISTE', nom: 'GROSSISTE', nomAr: 'تاجر جملة', tarifTier: 'gros', isModel: true, active: true },
  { id: 'ct-laitier', code: 'LAITIER', nom: 'LAITIER', nomAr: 'محلبة', tarifTier: 'detail', active: true },
  { id: 'ct-cafe', code: 'CAFE', nom: 'CAFÉ', nomAr: 'مقهى / مطعم', tarifTier: 'detail', active: true },
  { id: 'ct-boucherie', code: 'BOUCHERIE', nom: 'BOUCHERIE', nomAr: 'مجزرة', tarifTier: 'detail', active: true },
  { id: 'ct-libre-service', code: 'LIBRE_SERVICE', nom: 'LIBRE SERVICE', nomAr: 'خدمة ذاتية', tarifTier: 'demi_gros', active: true },
  { id: 'ct-market', code: 'MARKET', nom: 'MARKET', nomAr: 'ماركت', tarifTier: 'demi_gros', active: true },
  { id: 'ct-patisserie', code: 'PATISSERIE', nom: 'PÂTISSERIE', nomAr: 'مخبزة وحلويات', tarifTier: 'demi_gros', active: true },
  { id: 'ct-mdf', code: 'MDF', nom: 'MDF (Frigo Danone)', nomAr: 'ثلاجة دانون', tarifTier: 'detail', active: true },
  { id: 'ct-kiosque', code: 'KIOSQUE', nom: 'KIOSQUE', nomAr: 'كشك', tarifTier: 'detail', active: true },
  { id: 'ct-saka', code: 'SAKA', nom: 'SAKA (Tabac)', nomAr: 'بائع التبغ', tarifTier: 'detail', active: true },
  { id: 'ct-station', code: 'STATION_GASOIL', nom: 'STATION GASOIL', nomAr: 'محطة وقود', tarifTier: 'demi_gros', active: true },
  { id: 'ct-camion', code: 'CAMION', nom: 'Clients Camion', nomAr: 'زبناء الشاحنة', tarifTier: 'detail', active: true },
  { id: 'ct-camion-plus', code: 'CAMION_PLUS', nom: 'Clients Camion +', nomAr: 'زبناء الشاحنة+', tarifTier: 'demi_gros', active: true },
  { id: 'ct-remise-1', code: 'REMISE_1', nom: 'REMISE 1%', nomAr: 'تخفيض 1%', tarifTier: 'demi_gros', active: true },
  { id: 'ct-remise-15', code: 'REMISE_1_5', nom: 'REMISE 1.5%', nomAr: 'تخفيض 1.5%', tarifTier: 'demi_gros', active: true },
  { id: 'ct-remise-2', code: 'REMISE_2', nom: 'REMISE 2%', nomAr: 'تخفيض 2%', tarifTier: 'gros', active: true },
]

const STORAGE_KEY_CLIENT_TYPES = 'salges_client_types'

let hasAutoSyncedClientTypes = false
export function initClientTypesAutoSync(): void {
  if (typeof window === 'undefined' || hasAutoSyncedClientTypes) return
  hasAutoSyncedClientTypes = true
  fetch('/api/sync-client-types')
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data && data.success && Array.isArray(data.clientTypes)) {
        const nextJson = JSON.stringify(data.clientTypes)
        if (safeLocalStorageGetItem(STORAGE_KEY_CLIENT_TYPES) !== nextJson) {
          safeLocalStorageSetItem(STORAGE_KEY_CLIENT_TYPES, nextJson)
          window.dispatchEvent(new CustomEvent('salges_client_types_updated', { detail: data.clientTypes }))
          window.dispatchEvent(new Event('storage'))
        }
      }
    })
    .catch(() => {})
}

export function getClientTypesList(): ClientTypeRecord[] {
  if (typeof window === 'undefined') return DEFAULT_CLIENT_TYPES
  if (!hasAutoSyncedClientTypes) initClientTypesAutoSync()
  try {
    const raw = safeLocalStorageGetItem(STORAGE_KEY_CLIENT_TYPES)
    if (raw !== null) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed.map((item: any, idx: number) => ({
          id: String(item?.id || `ct-${idx + 1}`),
          code: String(item?.code || `CT${idx + 1}`),
          nom: String(item?.nom || item?.name || 'Détail'),
          nomAr: String(item?.nomAr || item?.nom || ''),
          tarifTier: (item?.tarifTier === 'gros' || item?.tarifTier === 'demi_gros' ? item.tarifTier : 'detail'),
          isModel: Boolean(item?.isModel),
          active: item?.active !== false,
        }))
      }
    }
  } catch (err) {
    console.error('Error reading client types:', err)
  }
  return DEFAULT_CLIENT_TYPES
}

export function getActiveClientTypes(): ClientTypeRecord[] {
  return getClientTypesList().filter((ct) => ct.active !== false)
}

export async function saveClientTypesListAsync(list: ClientTypeRecord[]): Promise<boolean> {
  if (typeof window === 'undefined') return false
  try {
    safeLocalStorageSetItem(STORAGE_KEY_CLIENT_TYPES, JSON.stringify(list))
    window.dispatchEvent(new CustomEvent('salges_client_types_updated', { detail: list }))
    window.dispatchEvent(new Event('storage'))

    const res = await fetch('/api/sync-client-types', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientTypes: list }),
    })
    return res.ok
  } catch (err) {
    console.error('Error saving client types:', err)
    return false
  }
}

export function resolveDisplayClientType(raw: string | undefined): string {
  if (!raw) return getActiveClientTypes()[0]?.nom || 'Détail'
  const clean = String(raw).trim()
  const list = getClientTypesList()
  const matched = list.find(
    (ct) =>
      ct.nom.toLowerCase() === clean.toLowerCase() ||
      ct.code.toLowerCase() === clean.toLowerCase() ||
      ct.nomAr.toLowerCase() === clean.toLowerCase()
  )
  return matched ? matched.nom : clean
}
