/**
 * SALGES ERP - Référentiel Opérations Bancaires & Modes de Règlement
 * Synchronisé avec shared-operations-bancaires.json + /api/sync-operations-bancaires
 */

import { safeLocalStorageSetItem, safeLocalStorageGetItem } from '@/lib/safe-storage'

export const DEFAULT_OPS_BANQUE: string[] = [
  'VERSEMENT ESPECES',
  'RETRAIT ESPECES',
  'VIREMENT BANCAIRE',
  'CHEQUE ENCAISSEMENT',
  'EFFET COMMERCE',
  'AGIOS & FRAIS BANCAIRES',
  'REJET CHEQUE (IMPAYÉ)',
  'VIREMENT INTER-COMPTES',
]

export const DEFAULT_PAYMENT_MODES: string[] = [
  'ESPECE',
  'CHEQUE',
  'EFFET',
  'VIREMENT',
  'VERSEMENT BANCAIRE',
]

const STORAGE_KEY_OPS = 'salges_quick_ops_banque'
const STORAGE_KEY_MODES = 'salges_payment_modes'

let hasAutoSyncedOps = false
export function initOpsBanqueAutoSync(): void {
  if (typeof window === 'undefined' || hasAutoSyncedOps) return
  hasAutoSyncedOps = true
  fetch('/api/sync-operations-bancaires')
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (!data?.success) return
      if (Array.isArray(data.operations)) {
        const nextOps = JSON.stringify(data.operations)
        if (safeLocalStorageGetItem(STORAGE_KEY_OPS) !== nextOps) {
          safeLocalStorageSetItem(STORAGE_KEY_OPS, nextOps)
          window.dispatchEvent(new CustomEvent('salges_ops_banque_updated', { detail: data.operations }))
          window.dispatchEvent(new Event('storage'))
        }
      }
      if (Array.isArray(data.paymentModes)) {
        const nextModes = JSON.stringify(data.paymentModes)
        if (safeLocalStorageGetItem(STORAGE_KEY_MODES) !== nextModes) {
          safeLocalStorageSetItem(STORAGE_KEY_MODES, nextModes)
          window.dispatchEvent(new CustomEvent('salges_payment_modes_updated', { detail: data.paymentModes }))
          window.dispatchEvent(new Event('storage'))
        }
      }
    })
    .catch(() => {})
}

export function getOpsBanqueList(): string[] {
  if (typeof window === 'undefined') return DEFAULT_OPS_BANQUE
  if (!hasAutoSyncedOps) initOpsBanqueAutoSync()
  try {
    const raw = safeLocalStorageGetItem(STORAGE_KEY_OPS)
    if (raw !== null) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed.filter((o: unknown): o is string => typeof o === 'string' && o.trim() !== '')
      }
    }
  } catch {}
  return DEFAULT_OPS_BANQUE
}

export function getPaymentModesList(): string[] {
  if (typeof window === 'undefined') return DEFAULT_PAYMENT_MODES
  if (!hasAutoSyncedOps) initOpsBanqueAutoSync()
  try {
    const raw = safeLocalStorageGetItem(STORAGE_KEY_MODES)
    if (raw !== null) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return parsed.filter((m: unknown): m is string => typeof m === 'string' && m.trim() !== '')
      }
    }
  } catch {}
  return DEFAULT_PAYMENT_MODES
}

export async function saveOpsBanqueAndModesAsync(payload: {
  operations?: string[]
  paymentModes?: string[]
}): Promise<boolean> {
  if (typeof window === 'undefined') return false
  try {
    const operations = payload.operations ?? getOpsBanqueList()
    const paymentModes = payload.paymentModes ?? getPaymentModesList()

    safeLocalStorageSetItem(STORAGE_KEY_OPS, JSON.stringify(operations))
    safeLocalStorageSetItem(STORAGE_KEY_MODES, JSON.stringify(paymentModes))

    window.dispatchEvent(new CustomEvent('salges_ops_banque_updated', { detail: operations }))
    window.dispatchEvent(new CustomEvent('salges_payment_modes_updated', { detail: paymentModes }))
    window.dispatchEvent(new Event('storage'))

    const res = await fetch('/api/sync-operations-bancaires', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ operations, paymentModes }),
    })
    return res.ok
  } catch (err) {
    console.error('Error saving bank ops / payment modes:', err)
    return false
  }
}
