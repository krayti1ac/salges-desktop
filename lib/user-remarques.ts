/**
 * SALGES ERP - Référentiel Remarques de Visites & Motifs d'Avaries/Retours
 * Synchronisé avec shared-remarques-visites.json + /api/sync-remarques
 */

import { safeLocalStorageSetItem, safeLocalStorageGetItem } from '@/lib/safe-storage'

export const DEFAULT_REMARQUES_VISITES: string[] = [
  'Fermé définitivement',
  'Refuse achat produit',
  'Frigo en panne (SAV)',
  'Frigo hors service',
  'Frigo : besoin entretien',
  'Frigo : non fonctionnel',
  'Réclamation Change (Avaries / Périmés)',
  'Pas de commande aujourd’hui',
  'Client absent lors du passage',
  'Règlement en attente de signature',
  'Changement de propriétaire',
]

export const DEFAULT_MOTIFS_AVARIES: string[] = [
  'DLC dépassée / Produit périmé',
  'Opercule fuité',
  'Emballage gonflé',
  'Casse transport',
  'Lait caillé / Chaîne de froid',
  'Erreur livraison / Manque',
  'Ajustement tarifaire',
  'Déconsignation emballage',
]

const STORAGE_KEY_REMARQUES = 'salges_quick_remarques'
const STORAGE_KEY_MOTIFS = 'salges_motifs_avaries'

let hasAutoSyncedRemarques = false
export function initRemarquesAutoSync(): void {
  if (typeof window === 'undefined' || hasAutoSyncedRemarques) return
  hasAutoSyncedRemarques = true
  fetch('/api/sync-remarques')
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (!data?.success) return
      if (Array.isArray(data.visiteRemarques)) {
        const nextRem = JSON.stringify(data.visiteRemarques)
        if (safeLocalStorageGetItem(STORAGE_KEY_REMARQUES) !== nextRem) {
          safeLocalStorageSetItem(STORAGE_KEY_REMARQUES, nextRem)
          window.dispatchEvent(new CustomEvent('salges_remarques_updated', { detail: data.visiteRemarques }))
          window.dispatchEvent(new Event('storage'))
        }
      }
      if (Array.isArray(data.motifsAvaries)) {
        const nextMotifs = JSON.stringify(data.motifsAvaries)
        if (safeLocalStorageGetItem(STORAGE_KEY_MOTIFS) !== nextMotifs) {
          safeLocalStorageSetItem(STORAGE_KEY_MOTIFS, nextMotifs)
          window.dispatchEvent(new CustomEvent('salges_motifs_avaries_updated', { detail: data.motifsAvaries }))
          window.dispatchEvent(new Event('storage'))
        }
      }
    })
    .catch(() => {})
}

export function getRemarquesList(): string[] {
  if (typeof window === 'undefined') return DEFAULT_REMARQUES_VISITES
  if (!hasAutoSyncedRemarques) initRemarquesAutoSync()
  try {
    const raw = safeLocalStorageGetItem(STORAGE_KEY_REMARQUES)
    if (raw !== null) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed.filter((r: unknown): r is string => typeof r === 'string' && r.trim() !== '')
      }
    }
  } catch {}
  return DEFAULT_REMARQUES_VISITES
}

export function getMotifsAvariesList(): string[] {
  if (typeof window === 'undefined') return DEFAULT_MOTIFS_AVARIES
  if (!hasAutoSyncedRemarques) initRemarquesAutoSync()
  try {
    const raw = safeLocalStorageGetItem(STORAGE_KEY_MOTIFS)
    if (raw !== null) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed.filter((m: unknown): m is string => typeof m === 'string' && m.trim() !== '')
      }
    }
  } catch {}
  return DEFAULT_MOTIFS_AVARIES
}

export async function saveRemarquesAndAvariesAsync(payload: {
  visiteRemarques?: string[]
  motifsAvaries?: string[]
}): Promise<boolean> {
  if (typeof window === 'undefined') return false
  try {
    const visiteRemarques = payload.visiteRemarques ?? getRemarquesList()
    const motifsAvaries = payload.motifsAvaries ?? getMotifsAvariesList()

    safeLocalStorageSetItem(STORAGE_KEY_REMARQUES, JSON.stringify(visiteRemarques))
    safeLocalStorageSetItem(STORAGE_KEY_MOTIFS, JSON.stringify(motifsAvaries))

    window.dispatchEvent(new CustomEvent('salges_remarques_updated', { detail: visiteRemarques }))
    window.dispatchEvent(new CustomEvent('salges_motifs_avaries_updated', { detail: motifsAvaries }))
    window.dispatchEvent(new Event('storage'))

    const res = await fetch('/api/sync-remarques', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visiteRemarques, motifsAvaries }),
    })
    return res.ok
  } catch (err) {
    console.error('Error saving remarques/motifs:', err)
    return false
  }
}
