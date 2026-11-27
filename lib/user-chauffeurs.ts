/**
 * SALGES ERP - Référentiel Chauffeurs & Vendeurs (Table Utilisateur)
 * -----------------------------------------------------------------
 * قاعدة إلزامية:
 * "Les chauffeurs sont des vendeurs donc convertir chauffeurs en vendeur.
 *  La source des vendeurs dans les formulaires doit être SEULEMENT depuis la table utilisateur."
 *
 * Ce module fait le pont transparent et garantit que TOUS les anciens appels
 * lisent désormais EXCLUSIVEMENT depuis la table `utilisateur` via `user-vendeurs.ts`.
 */

import {
  getVendeursList,
  getReceptionVendeurs,
  resolveDisplayVendeur,
  saveVendeursListAsync,
  type VendeurRecord,
} from '@/lib/user-vendeurs'

export type ChauffeurRecord = VendeurRecord

export const DEFAULT_CHAUFFEURS: ChauffeurRecord[] = [
  {
    id: 'ch-nador',
    code: '1000',
    nom: 'NADOR .IHADDADENE',
    displayLabel: '1000:NADOR .IHADDADENE',
    telephone: '0661001122',
    type: 'usine_livreur',
    active: true,
    remarque: 'Chauffeur Ligne Usine Centrale Danone',
  },
  {
    id: 'ch-meknes',
    code: '800',
    nom: 'CHAUFFEUR USINE MEKNES',
    displayLabel: '800:AFKIR DRISS',
    telephone: '0662334455',
    type: 'usine_livreur',
    active: true,
    remarque: 'Navette Principale Usine Meknès',
  },
  {
    id: 'ch-boukatcha',
    code: '027',
    nom: 'ABDELAILAH BOUKATCHA',
    displayLabel: '027:ABDELAILAH BOUKATCHA',
    telephone: '0663456789',
    type: 'vendeur_tournee',
    active: true,
    remarque: 'Vendeur / Agence 027',
  },
]

export function initChauffeursAutoSync(): void {
  // Les données sont synchronisées de façon réactive avec table utilisateur
}

/**
 * Retourne la liste des vendeurs/chauffeurs issue STRICTEMENT de la table utilisateur.
 */
export function getChauffeursList(): ChauffeurRecord[] {
  return getVendeursList()
}

/**
 * Retourne les livreurs/vendeurs réceptions usines issus de la table utilisateur.
 */
export function getReceptionChauffeurs(): ChauffeurRecord[] {
  return getReceptionVendeurs()
}

/**
 * Résolution dynamique du libellé selon la table utilisateur.
 */
export function resolveDisplayChauffeur(rawName: string | undefined): string {
  return resolveDisplayVendeur(rawName)
}

export async function saveChauffeursListAsync(list: ChauffeurRecord[]): Promise<boolean> {
  return saveVendeursListAsync(list)
}

export function saveChauffeursList(list: ChauffeurRecord[]): void {
  saveVendeursListAsync(list).catch(() => {})
}

export {
  getVendeursList,
  getReceptionVendeurs,
  resolveDisplayVendeur,
  saveVendeursListAsync,
  type VendeurRecord,
}
