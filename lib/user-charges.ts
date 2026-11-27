/**
 * SALGES ERP - Référentiel Charges & Rubriques de Dépenses
 * Synchronisé avec shared-charges.json + /api/sync-charges + /admin/finance/charges
 */

import { safeLocalStorageSetItem, safeLocalStorageGetItem } from '@/lib/safe-storage'

export interface ChargeRecord {
  id: string
  nom: string
  compte: string
  isChargeAchat: boolean
  active: boolean
}

export const DEFAULT_CHARGES: ChargeRecord[] = [
  { id: 'ch-2', nom: 'LAVAGE', compte: '6002', isChargeAchat: true, active: true },
  { id: 'ch-3', nom: 'Gasoil & Carburant', compte: '60221', isChargeAchat: true, active: true },
  { id: 'ch-4', nom: 'Electricite Depot', compte: '61251', isChargeAchat: false, active: true },
  { id: 'ch-5', nom: 'Loyer Depots & Magasins', compte: '6131', isChargeAchat: false, active: true },
  { id: 'ch-6', nom: 'Reparation & Entretien Frigos', compte: '61335', isChargeAchat: true, active: true },
  { id: 'ch-7', nom: 'Assurance Flotte Camions', compte: '61341', isChargeAchat: true, active: true },
  { id: 'ch-8', nom: "Main d'oeuvre Manutention", compte: '6135', isChargeAchat: false, active: true },
  { id: 'ch-9', nom: 'Transport & Fret Usine', compte: '6142', isChargeAchat: false, active: true },
  { id: 'ch-10', nom: 'Internet & Connexions PDA', compte: '61451', isChargeAchat: true, active: true },
  { id: 'ch-11', nom: 'GSM Flotte Chauffeurs', compte: '61455', isChargeAchat: false, active: true },
  { id: 'ch-12', nom: 'Ligne Fixe Siege', compte: '614559', isChargeAchat: false, active: true },
  { id: 'ch-13', nom: 'Autres Charges Generales', compte: '61768', isChargeAchat: true, active: true },
]

const STORAGE_KEY_CHARGES = 'salges_quick_charges'

let hasAutoSyncedCharges = false
export function initChargesAutoSync(): void {
  if (typeof window === 'undefined' || hasAutoSyncedCharges) return
  hasAutoSyncedCharges = true
  fetch('/api/sync-charges')
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data && data.success && Array.isArray(data.charges)) {
        const currentSaved = safeLocalStorageGetItem(STORAGE_KEY_CHARGES)
        const newJson = JSON.stringify(data.charges)
        if (currentSaved !== newJson) {
          safeLocalStorageSetItem(STORAGE_KEY_CHARGES, newJson)
          window.dispatchEvent(new CustomEvent('salges_charges_updated', { detail: data.charges }))
          window.dispatchEvent(new Event('storage'))
        }
      }
    })
    .catch(() => {})
}

export function getChargesList(): ChargeRecord[] {
  if (typeof window === 'undefined') return DEFAULT_CHARGES
  if (!hasAutoSyncedCharges) initChargesAutoSync()
  try {
    const raw = safeLocalStorageGetItem(STORAGE_KEY_CHARGES)
    if (raw !== null) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed.map((item: any, idx: number) => ({
          id: String(item?.id || `ch-${idx + 1}`),
          nom: String(item?.nom || item?.name || 'Charge'),
          compte: String(item?.compte || ''),
          isChargeAchat: Boolean(item?.isChargeAchat),
          active: item?.active !== false,
        }))
      }
    }
  } catch (err) {
    console.error('Error reading charges:', err)
  }
  return DEFAULT_CHARGES
}

export function getActiveCharges(): ChargeRecord[] {
  return getChargesList().filter((c) => c.active !== false)
}

export async function saveChargesListAsync(list: ChargeRecord[]): Promise<boolean> {
  if (typeof window === 'undefined') return false
  try {
    safeLocalStorageSetItem(STORAGE_KEY_CHARGES, JSON.stringify(list))
    window.dispatchEvent(new CustomEvent('salges_charges_updated', { detail: list }))
    window.dispatchEvent(new Event('storage'))

    const res = await fetch('/api/sync-charges', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ charges: list }),
    })
    return res.ok
  } catch (err) {
    console.error('Error saving charges:', err)
    return false
  }
}
