/**
 * SALGES ERP - Backup & Restore Service
 * يوفر خدمة النسخ الاحتياطي الفوري بضغطة زر وتصدير/استيراد كافة الجداول المرجعية.
 */

import { toast } from 'sonner'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'

export async function downloadSalgesBackup(): Promise<void> {
  const toastId = toast.loading('Génération de la sauvegarde SALGES en cours...')
  try {
    const res = await fetch('/api/backup')
    if (!res.ok) throw new Error('Échec du téléchargement')
    const data = await res.json()

    if (!data.success || !data.backup) {
      throw new Error(data.error || 'Données corrompues')
    }

    const jsonStr = JSON.stringify(data.backup, null, 2)
    const blob = new Blob([jsonStr], { type: 'application/json' })
    const url = URL.createObjectURL(blob)

    const dateStr = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    const a = document.createElement('a')
    a.href = url
    a.download = `SALGES_Sauvegarde_Complete_${dateStr}.json`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)

    toast.success('Sauvegarde SALGES exportée avec succès ✓', { id: toastId })
  } catch (err: any) {
    toast.error(`Erreur lors de la sauvegarde : ${err?.message || 'Inconnue'}`, { id: toastId })
  }
}

export async function restoreSalgesBackup(file: File): Promise<boolean> {
  const toastId = toast.loading('Restauration de la sauvegarde en cours...')
  try {
    const text = await file.text()
    const backupJson = JSON.parse(text)

    if (!backupJson.tables || typeof backupJson.tables !== 'object') {
      throw new Error('Fichier de sauvegarde non reconnu ou invalide.')
    }

    const res = await fetch('/api/backup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ backup: backupJson }),
    })

    const result = await res.json()
    if (!res.ok || !result.success) {
      throw new Error(result.error || 'Échec de la restauration serveur.')
    }

    // Synchroniser le LocalStorage pour chaque table
    const tableStorageKeys: Record<string, string> = {
      agencies: 'salges_quick_agences',
      suppliers: 'salges_fournisseurs',
      chauffeurs: 'salges_chauffeurs',
      sectors: 'salges_sectors',
      emballages: 'salges_quick_emballages',
      caisses: 'salges_quick_caisses',
      banques: 'salges_banks',
      clients: 'salges_clients_data',
      charges: 'salges_quick_charges',
      clientTypes: 'salges_client_types',
    }

    if (backupJson.tables.systemSettings) {
      const paramsPayload =
        backupJson.tables.systemSettings?.params && typeof backupJson.tables.systemSettings.params === 'object'
          ? backupJson.tables.systemSettings.params
          : backupJson.tables.systemSettings
      safeLocalStorageSetItem('salges_system_parametres_v2', JSON.stringify(paramsPayload))
    }

    for (const [tableKey, storageKey] of Object.entries(tableStorageKeys)) {
      if (backupJson.tables[tableKey]) {
        safeLocalStorageSetItem(storageKey, JSON.stringify(backupJson.tables[tableKey]))
      }
    }
    if (Array.isArray(backupJson.tables.clients)) {
      safeLocalStorageSetItem('salges_clients_list', JSON.stringify(backupJson.tables.clients))
    }
    if (backupJson.tables.operationsBancaires && !Array.isArray(backupJson.tables.operationsBancaires)) {
      const opsObj = backupJson.tables.operationsBancaires as { operations?: unknown; paymentModes?: unknown }
      if (Array.isArray(opsObj.operations)) {
        safeLocalStorageSetItem('salges_quick_ops_banque', JSON.stringify(opsObj.operations))
      }
      if (Array.isArray(opsObj.paymentModes)) {
        safeLocalStorageSetItem('salges_payment_modes', JSON.stringify(opsObj.paymentModes))
      }
    } else if (Array.isArray(backupJson.tables.operationsBancaires)) {
      safeLocalStorageSetItem('salges_quick_ops_banque', JSON.stringify(backupJson.tables.operationsBancaires))
    }
    if (backupJson.tables.remarquesVisites && !Array.isArray(backupJson.tables.remarquesVisites)) {
      const remObj = backupJson.tables.remarquesVisites as { visiteRemarques?: unknown; motifsAvaries?: unknown }
      if (Array.isArray(remObj.visiteRemarques)) {
        safeLocalStorageSetItem('salges_quick_remarques', JSON.stringify(remObj.visiteRemarques))
      }
      if (Array.isArray(remObj.motifsAvaries)) {
        safeLocalStorageSetItem('salges_motifs_avaries', JSON.stringify(remObj.motifsAvaries))
      }
    } else if (Array.isArray(backupJson.tables.remarquesVisites)) {
      safeLocalStorageSetItem('salges_quick_remarques', JSON.stringify(backupJson.tables.remarquesVisites))
    }

    // Émettre les événements de rafraîchissement
    window.dispatchEvent(new Event('storage'))
    window.dispatchEvent(new CustomEvent('salges_agences_updated'))
    window.dispatchEvent(new CustomEvent('salges_fournisseurs_updated'))
    window.dispatchEvent(new CustomEvent('salges_suppliers_updated'))
    window.dispatchEvent(new CustomEvent('salges_chauffeurs_updated'))
    window.dispatchEvent(new CustomEvent('salges_sectors_updated'))
    window.dispatchEvent(new CustomEvent('salges_emballages_updated'))
    window.dispatchEvent(new CustomEvent('salges_caisses_updated'))
    window.dispatchEvent(new CustomEvent('salges_banks_updated'))
    window.dispatchEvent(new CustomEvent('salges_clients_updated'))
    window.dispatchEvent(new CustomEvent('salges_charges_updated'))
    window.dispatchEvent(new CustomEvent('salges_ops_banque_updated'))
    window.dispatchEvent(new CustomEvent('salges_payment_modes_updated'))
    window.dispatchEvent(new CustomEvent('salges_remarques_updated'))
    window.dispatchEvent(new CustomEvent('salges_motifs_avaries_updated'))
    window.dispatchEvent(new CustomEvent('salges_client_types_updated'))
    window.dispatchEvent(new CustomEvent('salges_articles_updated'))
    window.dispatchEvent(new CustomEvent('salges_familles_updated'))
    window.dispatchEvent(new CustomEvent('salges_users_updated'))
    window.dispatchEvent(new CustomEvent('salges_vendeurs_updated'))
    window.dispatchEvent(new CustomEvent('salges_system_params_updated'))
    window.dispatchEvent(new CustomEvent('salges_commandes_tournees_updated'))
    window.dispatchEvent(new CustomEvent('salges_truck_inventory_updated'))
    window.dispatchEvent(new CustomEvent('salges_stock_daily_updated'))
    window.dispatchEvent(new CustomEvent('salges_clotures_updated'))
    window.dispatchEvent(new CustomEvent('salges_rrecup_updated'))

    toast.success('Restauration réussie ! Toutes les tables sont à jour ✓', { id: toastId })
    return true
  } catch (err: any) {
    toast.error(`Erreur restauration : ${err?.message || 'Fichier invalide'}`, { id: toastId })
    return false
  }
}

