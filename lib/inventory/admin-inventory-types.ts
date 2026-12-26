/**
 * Unified stock row combining H15 Frigo physical inventory,
 * F45 Situation Matière movements, and Yocom perpetual stock.
 * All quantities in UNITÉS (base unit).
 */
export interface UnifiedStockRow {
  id: string
  ord: number
  reference: string
  barcode: string
  designation: string
  famille: string
  emballage: string
  uniteEmb: number

  // 1. Report de la Veille Ouvrée (ex: Jeudi pour Samedi)
  stockInitialVeille: number          // St.Veille = Inventaire Physique H15 de la veille ouvrée
  qteRecupNonVenduVeilleSoir: number  // + Entrée : Récupérés Non Vendus rentrés le soir de la veille

  // 2. Flux du Jour Actuel (J)
  qteReceptionNet: number             // + Réceptions Usine Nettes (Rec - Manq)
  qteSortiesVentes: number            // - Sorties Tournées Matin (Chargements/Ventes + Dégustation 999998 + Jetés)
  qteAbimesDepot: number              // - T46 Abîmés Dépôt
  qteRedressement: number             // -/+ T47 Redressement
  stockTheorique: number              // = St.Veille + Récup.VeilleSoir + RecNet - Sorties - Abimes - Redr

  // 3. Comptage Physique Frigo Aujourd'hui (H15 FRIGO après départ dernière tournée)
  qteEmbPhysique: number
  qteUnitePhysique: number
  stockPhysique: number               // = (qteEmbPhysique * uniteEmb) + qteUnitePhysique -> Deviendra St.Veille de Demain Ouvré !

  // 4. Récupérés Non Vendus Ce Soir (Retour des camions ce soir -> Deviendra +Entrée pour Demain Ouvré !)
  qteRecupNonVenduCeSoir: number

  // 5. Écarts & Valorisation
  ecartUnite: number                  // stockPhysique - stockTheorique
  prixAchatPMP: number
  prixVente: number
  valeurPhysiqueVente: number
  valeurPhysiqueAchat: number
  valeurEcartAchat: number
  valeurEcartVente: number
}

/**
 * Live flux data from sync-stock-daily API
 */
export interface LiveFluxData {
  recNetByRef?: Record<string, number>
  sortiesByRef?: Record<string, number>
  rrecupByRef?: Record<string, number>
  abimesByRef?: Record<string, number>
  redressementsByRef?: Record<string, number>
  frigoPhysiqueByRef?: Record<string, { qteEmb: number; qteUnite: number; qteTotal: number }>
  receptionsCount?: number
  validatedBonsCount?: number
  directSalesCount?: number
  abimesCount?: number
  redressementsCount?: number
}

/**
 * Decomposed stock in caisses and unités (MS Access formulas)
 * STOCKACT_uniteF: Ent(Somme([STOCKACT])/[UniteEmballage])
 * STOCKACT_qteF: Somme([STOCKACT])-([STOCKACT_uniteF]*[UniteEmballage])
 */
export interface DecomposedStock {
  uniteF: number          // Caisses complètes (entier)
  qteF: number            // Reste en unités (vrac)
  caissesDecimales: number // Valeur décimale totale en caisses
}

/**
 * Cycle info from resolveWorkingStockCycle
 */
export interface InventoryCycleInfo {
  jourActuelNom: string
  dateActuelleFR: string
  dateActuelleISO: string
  jourVeilleNom: string
  dateVeilleOuvreeFR: string
  dateVeilleOuvreeISO: string
  jourProchainNom: string
  dateProchainOuvreFR: string
  dateProchainOuvreISO: string
  joursReposSautesVeille: number
  joursReposSautesProchain: number
  motifsReposVeille: string[]
  motifsReposProchain: string[]
}

/**
 * Summary statistics for the filtered items
 */
export interface InventorySummaryStats {
  totalVeille: number
  totalVeilleCaisses: number
  totalRecupVeilleSoir: number
  totalRecupVeilleCaisses: number
  totalRecupCeSoir: number
  totalRecupCeSoirCaisses: number
  totalTheorique: number
  totalTheoriqueCaisses: number
  totalPhysique: number
  totalColis: number
  totalVrac: number
  totalEcartUnite: number
  totalEcartCaisses: number
  totalValPhysiqueVente: number
  totalValPhysiqueAchat: number
  totalValEcartAchat: number
  totalValEcartVente: number
  nbEcarts: number
}

/**
 * MInventaire row for modifications mode
 */
export interface MInvRow {
  id: string
  article: string
  reference: string
  codeBarre: string
  nom: string
  stock: string
  stockPhysique: string
}

/**
 * Available mode tabs
 */
export type InventoryMode =
  | 'reference'
  | 'radar'
  | 'frigo'
  | 'situation_matiere'
  | 'emballages'
  | 'redressement'
  | 'abimes'
  | 'comparaison'
  | 'recalcule'
  | 'modifications'
  | 'valorisation'

/**
 * Display unit mode for stock rendering
 */
export type DisplayUnitMode = 'caisses_qte' | 'caisses_only' | 'unites_only'

/**
 * Location options for inventory
 */
export const INVENTORY_LOCATIONS = [
  'Frigo Central Nador (Inventaire Après Agence)',
  'Dépôt Central (Situation Matière Théorique)',
  'Camion 105 - Said Kenchour (Agence)',
  'Camion 027 - Abdelailah Boukatcha (Agence)',
  'Camion 082 - Issam Dafoune (Agence)',
] as const

/**
 * Holiday presets for Aïd / jours fériés
 */
export const HOLIDAY_PRESETS = [
  { days: 0, label: '0 jour férié (Cycle hebdomadaire normal)' },
  { days: 1, label: '1 jour férié exceptionnel' },
  { days: 2, label: "2 jours de repos (Fête / Vacances)" },
  { days: 3, label: "3 jours de repos (Vacances de l'Aïd)" },
  { days: 4, label: "4 jours de repos (Vacances de l'Aïd)" },
  { days: 5, label: "5 jours de repos (Congé prolongé Aïd)" },
] as const

/**
 * Days of week options for weekly rest day
 */
export const DAYS_OF_WEEK_OPTIONS = [
  { value: 0, label: 'Dimanche' },
  { value: 1, label: 'Lundi' },
  { value: 2, label: 'Mardi' },
  { value: 3, label: 'Mercredi' },
  { value: 4, label: 'Jeudi' },
  { value: 5, label: 'Vendredi' },
  { value: 6, label: 'Samedi' },
] as const