/**
 * SALGES ERP - Référentiel Vendeurs (Table Utilisateur - Source Unique des Vendeurs)
 * ---------------------------------------------------------------------------------
 * قاعدة إلزامية ومباشرة:
 * "Les chauffeurs sont des vendeurs donc convertir chauffeurs en vendeur.
 *  La source des vendeurs dans les formulaires doit être SEULEMENT depuis la table utilisateur."
 *
 * Toutes les données des vendeurs sont extraites EXCLUSIVEMENT de la table `utilisateur`
 * via getAllSystemUsers().
 */

import { getAllSystemUsers, type SystemUser } from '@/lib/user-agencies'
import { safeLocalStorageGetItem, safeLocalStorageSetItem } from '@/lib/safe-storage'

export interface VendeurRecord {
  id: string
  code?: string
  nom: string
  displayLabel: string
  telephone?: string
  cin?: string
  type: 'vendeur_tournee' | 'usine_livreur' | 'tous'
  active: boolean
  remarque?: string
  defaultAgency?: string
}

/**
 * Retourne la liste des vendeurs extraite EXCLUSIVEMENT depuis la table utilisateur.
 */
export function getVendeursList(): VendeurRecord[] {
  const users = getAllSystemUsers()

  const list: VendeurRecord[] = users
    .filter((u: SystemUser) => {
      if (!u.username || u.username.toLowerCase() === 'admin') return false
      if (u.active === false) return false
      const upperType = (u.type || '').trim().toUpperCase()
      // Uniquement les utilisateurs de type VENDEUR (ou rôle seller) dans la table UTILISATEUR
      if (upperType && upperType !== 'VENDEUR') return false
      return upperType === 'VENDEUR' || u.role === 'seller'
    })
    .map((u: SystemUser, idx: number) => {
      const code = String(u.sellerCode || u.username).trim()
      const nom = String(u.fullName || u.username).trim()
      const displayLabel =
        code && nom && !nom.startsWith(code) ? `${code}:${nom}` : nom

      const isUsineLivreur =
        code === '1000' ||
        code === '800' ||
        code === '1002' ||
        nom.toLowerCase().includes('usine') ||
        nom.toLowerCase().includes('livreur')

      return {
        id: `vnd-${code.toLowerCase().replace(/[^a-z0-9]/g, '-') || idx}`,
        code,
        nom,
        displayLabel,
        telephone: u.phone || '',
        cin: '',
        type: isUsineLivreur ? ('usine_livreur' as const) : ('vendeur_tournee' as const),
        active: true,
        remarque: `Vendeur / Agence ${code}`,
        defaultAgency: u.defaultAgency || '',
      }
    })

  // Tri strictement naturel (027, 041, 082, 088, 105, 110...)
  return list.sort((a, b) =>
    (a.code || '').localeCompare(b.code || '', undefined, { numeric: true, sensitivity: 'base' })
  )
}

/**
 * Retourne les vendeurs/livreurs habilités aux réceptions et usines.
 * Issus de la table utilisateur.
 */
export function getReceptionVendeurs(): VendeurRecord[] {
  const all = getVendeursList()
  const usine = all.filter((v) => v.type === 'usine_livreur' || v.type === 'tous')
  return usine.length > 0 ? usine : all
}

/**
 * Résolution dynamique du libellé affiché pour un vendeur à partir de la table utilisateur.
 * Préserve les archives historiques et garantit l'affichage propre (ex: "027:ABDELAILAH BOUKATCHA").
 */
export function resolveDisplayVendeur(raw: string | undefined): string {
  if (!raw) {
    const list = getVendeursList()
    return list[0]?.displayLabel || '027:ABDELAILAH BOUKATCHA'
  }

  const clean = String(raw).trim()
  const list = getVendeursList()

  // 1. Correspondance exacte sur displayLabel (case-insensitive)
  const exactLabel = list.find((v) => v.displayLabel.toLowerCase() === clean.toLowerCase())
  if (exactLabel) return exactLabel.displayLabel

  // 2. Correspondance sur code
  const cleanCode = clean.split(':')[0]?.trim() || clean
  const exactCode = list.find((v) => v.code && v.code.toLowerCase() === cleanCode.toLowerCase())
  if (exactCode) return exactCode.displayLabel

  // 3. Correspondance sur nom
  const exactNom = list.find((v) => v.nom.toLowerCase() === clean.toLowerCase())
  if (exactNom) return exactNom.displayLabel

  // 4. Sous-chaîne partielle pour cas fréquents
  const cleanUpper = clean.toUpperCase()
  if (cleanUpper.includes('BOUKATCHA')) {
    const b = list.find((v) => v.displayLabel.toUpperCase().includes('BOUKATCHA'))
    if (b) return b.displayLabel
  }
  if (cleanUpper.includes('FAYAD')) {
    const f = list.find((v) => v.displayLabel.toUpperCase().includes('FAYAD'))
    if (f) return f.displayLabel
  }
  if (cleanUpper.includes('IHADDADENE') || cleanUpper.includes('NADOR')) {
    const n = list.find((v) => v.displayLabel.toUpperCase().includes('IHADDADENE'))
    if (n) return n.displayLabel
  }
  if (cleanUpper.includes('MEKNES')) {
    const m = list.find((v) => v.displayLabel.toUpperCase().includes('MEKNES'))
    if (m) return m.displayLabel
  }

  return clean
}

/**
 * Sauvegarde la mise à jour d'un vendeur dans la table utilisateur (salges_users_list)
 * et déclenche la réactivité globale.
 */
export async function saveVendeursListAsync(list: VendeurRecord[]): Promise<boolean> {
  if (typeof window === 'undefined') return false
  try {
    const saved = safeLocalStorageGetItem('salges_users_list')
    let usersList = saved ? JSON.parse(saved) : []
    if (!Array.isArray(usersList)) usersList = []

    for (const v of list) {
      const vCode = v.code || v.id
      const idx = usersList.findIndex(
        (u: any) =>
          (u.username && u.username.toLowerCase() === vCode.toLowerCase()) ||
          (u.sellerCode && u.sellerCode.toLowerCase() === vCode.toLowerCase())
      )
      if (idx !== -1) {
        usersList[idx].fullName = v.nom
        usersList[idx].phone = v.telephone || usersList[idx].phone
        if (v.defaultAgency) usersList[idx].defaultAgency = v.defaultAgency
      } else {
        usersList.push({
          username: vCode,
          fullName: v.nom,
          type: 'VENDEUR',
          defaultAgency: v.defaultAgency || v.displayLabel,
          role: 'seller',
          sellerCode: vCode,
          phone: v.telephone || '',
        })
      }
    }

    safeLocalStorageSetItem('salges_users_list', JSON.stringify(usersList))
    window.dispatchEvent(new CustomEvent('salges_vendeurs_updated', { detail: list }))
    window.dispatchEvent(new CustomEvent('salges_chauffeurs_updated', { detail: list }))
    window.dispatchEvent(new CustomEvent('salges_users_updated', { detail: usersList }))
    window.dispatchEvent(new Event('storage'))

    // Persist to shared server/Blob stores so other browsers & SALGES_pos receive updates
    void fetch('/api/sync-chauffeurs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chauffeurs: list }),
    }).catch(() => {})

    for (const v of list) {
      const vCode = String(v.code || v.id || '').trim()
      if (!vCode) continue
      void fetch('/api/sync-user-credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: vCode,
          fullName: v.nom,
          sellerCode: vCode,
          role: 'seller',
          type: 'VENDEUR',
          defaultAgency: v.defaultAgency || v.displayLabel,
          phone: v.telephone || '',
          active: v.active !== false,
          updatedBy: 'vendeurs-sync',
        }),
      }).catch(() => {})
    }
    return true
  } catch (err) {
    console.error('Error saving vendeurs to table utilisateur:', err)
    return false
  }
}
