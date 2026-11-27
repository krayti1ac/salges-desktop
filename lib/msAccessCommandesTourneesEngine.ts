import {
  getTourneesFromAgencies,
  getSalesTourneeAgencies,
  resolveDisplayTournee,
  type TourneeItemFromAgency,
} from '@/lib/user-agencies'
// lib/msAccessCommandesTourneesEngine.ts
/**
 * Moteur MS Access officiel pour :
 * 1. Formulaire [F15 Commandes] ("COMMANDES TOURNEES")
 *    - Table En-tête : [T15 Commandes entetes]
 *    - Table Détails : [T15 Commandes Détails]
 * 2. État Officiel : [R15 Bon Chargement (1)] ("BON DE CHARGEMENT")
 *
 * Implémente intégralement les requêtes SQL et le code VBA MS Access :
 * - RecalculerTotaux() :
 *     QteTotal = Nz(QteCommandée, 0) * Nz(UniteEmballage, 1) + Nz(qtesupp, 0)
 *     TotRend  = Nz(RRecup, 0) + Nz(RComer, 0) + Nz(RTeche, 0)
 *     VTotRend = Nz(TotRend, 0) * Nz(PrixUnitaireR, 0)
 * - CodeArticle_AfterUpdate() :
 *     Sélection automatique du tarif selon TYPTRN ("G" = Grossiste, "S" = Spécial, sinon Normal)
 * - CodeArticle_BeforeUpdate() :
 *     Blocage si Article suspendu (CodeSusp = true)
 * - Form_Dirty() :
 *     Réinitialisation de QteEmballage1..7 à 0 dès modification d'une ligne avant "Calculer Emballage"
 * - Commande17_Click() / Commande67_Click() :
 *     Bascule entre le filtre "nz(QteCommandée)+nz(qtesupp) <> 0" et l'insertion de tous les articles actifs (affichcmd = Yes)
 * - Expression SQL QteCommandée1 :
 *     IIf([QteCommandée]=0 And [QteTotal]<>0, "---", [QteCommandée])
 */

export interface T01ArticleCommandeCatalogItem {
  ord: number
  codeArticle: string
  article: string
  codeFamille: string
  codeCategorie: string
  nomCategorie: string
  prixUnitaire: number           // Tarif normal (par unité)
  prixUnitaireG: number          // Tarif Grossiste ("G")
  prixUnitaireSpecial: number    // Tarif Spécial ("S") / PrixUnitaireNormal
  prixAchat: number
  prixUnitaireRendus: number
  prixUnitaireRendusG: number
  prixUnitaireRendusSpecial: number
  tauxResT: number
  codeEmballage: string          // ex: "CASIER 24", "Pack", "C.PLF2", "C. A LAIT", "Carton"
  uniteEmballage: number         // ex: 24, 6, 42, 40, 48, 52, 72, 96, 144, 120, 60, 4
  uniteVente: string
  unitePack: number              // Pour calcul PVN sur l'état Bon de Chargement ([PrixUnitaireSpecial]*[Unitepack])
  pvnDisplay: number             // Valeur PVN affichée sur l'état Bon de Chargement (ex: 3.70, 58.00, 32.00, 200.00...)
  pvnHighlighted?: boolean       // Fond gris foncé sur le PVN dans l'état imprimé (UHT, Beurre, CDL, Cremio)
  priceBlueInForm?: boolean      // Texte bleu dans le sous-formulaire F15
  affichcmd: boolean             // [T01 Articles].affichcmd = Yes
  codeSusp: boolean              // [T01 Articles].CodeSusp = No (si true => "Article suspendu")
  subArticles?: Array<{ code: string; label: string }> // Sous-références (parfums) imprimées sous l'article principal dans R15
}

export interface T05TourneeItem {
  codeTournee: string
  tournee: string
  typtrn: 'N' | 'G' | 'S'        // N = Normal, G = Grossiste, S = Spécial
  defaultChauffeurCode: string
  defaultVehicule: string
}

export interface T04ChauffeurItem {
  codeChauffeur: string
  nomChauffeur: string
  displayLabel: string           // ex: "174:MOUTIA MOHAMED"
  commission: number
  vehicule: string
}

export interface T15CommandeDetail {
  id: string
  nCommande: string
  ord: number
  codeArticle: string
  article: string
  codeFamille: string
  codeCategorie: string
  nomCategorie: string
  qteCommandee: number           // Qte en Emb (Caisses / Packs)
  qtesupp: number                // + / - (Unités en vrac ajoutées ou retranchées)
  qteTotal: number               // QteCommandée * UniteEmballage + qtesupp
  qteCommandee1: string          // IIf([QteCommandée]=0 And [QteTotal]<>0,"---",[QteCommandée])
  uniteEmballage: number
  codeEmballage: string
  prixUnitaireC: number          // Prix appliqué selon TYPTRN
  prixUnitaireNormal: number     // PrixUnitaireSpecial pour CHARGEMENTPVN
  prixUnitaireAchat: number
  prixUnitaireR: number
  tauxRes: number
  chargement: number             // (nz([QteTotal])*nz([PrixUnitaireC])) AS CHARGEMENT
  chargementPVN: number          // (nz([QteTotal])*nz([PrixUnitaireNormal])) AS CHARGEMENTPVN
  // Champs Retours du soir (T15 Commandes Détails)
  rRecup: number                 // R. RECU (Récupérés non vendus ce soir -> +Entrée stock demain ouvré)
  rTech: number                  // R.TECH (Retours techniques / avaries)
  rComer: number                 // .COMER. (Retours commerciaux)
  qteCaisse?: number             // صندوق (Nombre de caisses retournées)
  qteUnite?: number              // حبة (Nombre de pièces individuelles retournées)
  change?: number                // شونج (Quantité de périmés/avariés échangés)
  totRend: number                // RRecup + RComer + RTeche
  vTotRend: number               // TotRend * PrixUnitaireR
  recupVal: number               // (nz([RRecup])*nz([PrixUnitaireC])) AS recup
  modifie: boolean
  pvnDisplay: number
  pvnHighlighted?: boolean
  priceBlueInForm?: boolean
  subArticles?: Array<{ code: string; label: string }>
}

export interface T15CommandeEntete {
  nCommande: string              // ex: "26/0180931" ou "26/0180959"
  afacturer: boolean             // Facturé : Oui/Non (Si tournée 999998 Dégustation => false)
  dateCommande: string           // Format DD/MM/YYYY ex: "07/11/2026"
  heureEdition?: string          // ex: "07/11/2026 09:34:30"
  editePar?: string              // ex: "a"
  codeTournee: string            // ex: "N1001" ou "N1006"
  tourneeLabel: string           // ex: "AROUIT CENTRE" ou "N1006 : ROUTE 4 KASSITA / AKNOUL"
  typtrn: 'N' | 'G' | 'S'
  codeChauffeur: string          // ex: "174"
  vendeurLabel: string           // ex: "174:MOUTIA MOHAMED"
  codeVehicule: string           // ex: "06083-A-76"
  // 7 Slots d'Emballages Départ (QteEmballage1..7)
  codeEmballage1: string         // CASIER 24
  prixEmballage1: number
  qteEmballage1: number
  codeEmballage2: string         // D40 HAUT
  prixEmballage2: number
  qteEmballage2: number
  codeEmballage3: string         // C.PLF
  prixEmballage3: number
  qteEmballage3: number
  codeEmballage4: string         // Casier Tetra
  prixEmballage4: number
  qteEmballage4: number
  codeEmballage5: string         // PALETTE EN BOIS
  prixEmballage5: number
  qteEmballage5: number
  codeEmballage6: string         // C. A LAIT
  prixEmballage6: number
  qteEmballage6: number
  codeEmballage7: string         // Autre
  prixEmballage7: number
  qteEmballage7: number
  // 7 Slots d'Emballages Retour (QteEmballageR1..7)
  qteEmballageR1: number
  qteEmballageR2: number
  qteEmballageR3: number
  qteEmballageR4: number
  qteEmballageR5: number
  qteEmballageR6: number
  qteEmballageR7: number
  // Vide / Plein retournés (VBA pEmballageR1_AfterUpdate)
  vEmballageR1?: number
  vEmballageR2?: number
  vEmballageR3?: number
  vEmballageR4?: number
  vEmballageR5?: number
  vEmballageR6?: number
  vEmballageR7?: number
  pEmballageR1?: number
  pEmballageR2?: number
  pEmballageR3?: number
  pEmballageR4?: number
  pEmballageR5?: number
  pEmballageR6?: number
  pEmballageR7?: number
  // Montants de synthèse
  mntArt: number                 // Total CHARGEMENT (DH)
  mntArtPVN: number              // Total CHARGEMENTPVN (DH)
  mntEmb: number
  mntCred: number
  mntRegle: number
  valider: boolean
  // Extensions Décharge Vendeur Comptoir 2030 (Maison Danone Nador)
  flouss?: number                // A PAYé (Espèces remises par le vendeur)
  sortie?: number                // SORTIE (Marchandises offertes / sorties autorisées)
  gawoil?: number                // GASOIL (Carburant avec bon)
  farran?: number                // Remise Clients (Remises accordées)
  avance?: number                // AVANCE (Avance du matin pour carburant/route)
  avanceDetail?: string          // Motif de l'avance (ex: "police")
  factureNador?: number          // FACTURE NADOR (Chargement dépôt Nador)
  factureMeknes?: number         // FACTURE MEKNES (Chargement direct fournisseur)
  reste?: number                 // RESTE / الباقي (Écart/Déficit à déduire de la paie)
  pchangeAutorise?: number       // Seuil autorisé de change (par défaut 2.00%)
  tauxChangePct?: number         // Taux de change % calculé
  creditLimite?: number          // Seuil de crédit vendeur
  lignes: T15CommandeDetail[]
}


import { getVendeursList, type VendeurRecord } from '@/lib/master-dropdowns'

export {
  getTourneesFromAgencies,
  getSalesTourneeAgencies,
  resolveDisplayTournee,
  type TourneeItemFromAgency,
}

export function getLiveVendeurs(): T04ChauffeurItem[] {
  try {
    const vList = getVendeursList()
    if (vList && vList.length > 0) {
      return vList.map((v) => ({
        codeChauffeur: v.code || '',
        nomChauffeur: v.nom,
        displayLabel: v.displayLabel,
        commission: 0.025,
        vehicule: '',
      }))
    }
  } catch {}
  return T04_CHAUFFEURS_CATALOG
}

export function getLiveTournees(): T05TourneeItem[] {
  try {
    const list = getTourneesFromAgencies()
    if (list && list.length > 0) {
      return list.map((t) => ({
        codeTournee: t.codeTournee,
        tournee: t.tournee,
        typtrn: t.typtrn,
        defaultChauffeurCode: t.defaultChauffeurCode,
        defaultVehicule: t.defaultVehicule,
      }))
    }
  } catch {}
  return T05_TOURNEES_CATALOG
}

export const T05_TOURNEES_CATALOG: T05TourneeItem[] = [
  {
    codeTournee: 'N1001',
    tournee: 'AROUIT CENTRE',
    typtrn: 'N',
    defaultChauffeurCode: '174',
    defaultVehicule: '06083-A-76',
  },
  {
    codeTournee: 'N1006',
    tournee: 'N1006 : ROUTE 4 KASSITA / AKNOUL',
    typtrn: 'N',
    defaultChauffeurCode: '105',
    defaultVehicule: '44821-A-50',
  },
  {
    codeTournee: 'N1007',
    tournee: 'IGONAF& Teraka3 Per & Imasouadan',
    typtrn: 'N',
    defaultChauffeurCode: '256',
    defaultVehicule: '70950B8',
  },
  {
    codeTournee: 'N1002',
    tournee: 'N1002 : NADOR VILLE & CORNICHE',
    typtrn: 'N',
    defaultChauffeurCode: '027',
    defaultVehicule: '19240-B-50',
  },
  {
    codeTournee: 'N1003',
    tournee: 'N1003 : ZAIO / BERKANE ROUTE',
    typtrn: 'N',
    defaultChauffeurCode: '082',
    defaultVehicule: '72110-A-50',
  },
  {
    codeTournee: 'N1004',
    tournee: 'N1004 : BENI ENSAR / FARKHANA',
    typtrn: 'G',
    defaultChauffeurCode: '112',
    defaultVehicule: '33410-A-50',
  },
  {
    codeTournee: 'N1005',
    tournee: 'N1005 : DRIOUCH / MIDAR / TAFERSIT',
    typtrn: 'N',
    defaultChauffeurCode: '149',
    defaultVehicule: '55109-A-50',
  },
  {
    codeTournee: '999998',
    tournee: '999998 : DEGUSTATION & PROMOTION DEPOT',
    typtrn: 'S',
    defaultChauffeurCode: '999',
    defaultVehicule: 'DEPOT-NADOR',
  },
]

export const T04_CHAUFFEURS_CATALOG: T04ChauffeurItem[] = [
  {
    codeChauffeur: '174',
    nomChauffeur: 'MOUTIA MOHAMED',
    displayLabel: '174:MOUTIA MOHAMED',
    commission: 0.025,
    vehicule: '06083-A-76',
  },
  {
    codeChauffeur: '105',
    nomChauffeur: 'SAID KENCHOUR',
    displayLabel: '105:SAID KENCHOUR',
    commission: 0.025,
    vehicule: '44821-A-50',
  },
  {
    codeChauffeur: '256',
    nomChauffeur: 'MOHAMED AMINE AGHDOUM',
    displayLabel: '256:MOHAMED AMINE AGHDOUM',
    commission: 0.017,
    vehicule: '70950B8',
  },
  {
    codeChauffeur: '027',
    nomChauffeur: 'ABDELAILAH BOUKATCHA',
    displayLabel: '027:ABDELAILAH BOUKATCHA',
    commission: 0.025,
    vehicule: '19240-B-50',
  },
  {
    codeChauffeur: '082',
    nomChauffeur: 'ISSAM DAFOUNE',
    displayLabel: '082:ISSAM DAFOUNE',
    commission: 0.025,
    vehicule: '72110-A-50',
  },
  {
    codeChauffeur: '112',
    nomChauffeur: ' RACHID EL AMRANI',
    displayLabel: '112:RACHID EL AMRANI',
    commission: 0.025,
    vehicule: '33410-A-50',
  },
  {
    codeChauffeur: '149',
    nomChauffeur: 'YOUSSEF BENALI',
    displayLabel: '149:YOUSSEF BENALI',
    commission: 0.025,
    vehicule: '55109-A-50',
  },
]

/**
 * Catalogue complet [T01 Articles] ordonné par [ord] avec les sous-articles (parfums)
 * exactement conforme aux captures d'écran MS Access (F15 Commandes & État R15 Bon Chargement)
 */
export const T01_ARTICLES_COMMANDE_CATALOG: T01ArticleCommandeCatalogItem[] = [
  {
    ord: 1,
    codeArticle: 'C103',
    article: 'LP SALIM ELO 47CL',
    codeFamille: 'C103',
    codeCategorie: 'LAIT',
    nomCategorie: 'LAIT FRAIS & UHT',
    prixUnitaire: 3.70,
    prixUnitaireG: 3.65,
    prixUnitaireSpecial: 3.70,
    prixAchat: 3.40,
    prixUnitaireRendus: 3.70,
    prixUnitaireRendusG: 3.65,
    prixUnitaireRendusSpecial: 3.70,
    tauxResT: 0,
    codeEmballage: 'CASIER 24',
    uniteEmballage: 24,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 3.70,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 2,
    codeArticle: 'C110',
    article: 'LAIT DEMI-ECREME 200ML',
    codeFamille: 'C110',
    codeCategorie: 'LAIT',
    nomCategorie: 'LAIT FRAIS & UHT',
    prixUnitaire: 2.00,
    prixUnitaireG: 1.95,
    prixUnitaireSpecial: 2.00,
    prixAchat: 1.80,
    prixUnitaireRendus: 2.00,
    prixUnitaireRendusG: 1.95,
    prixUnitaireRendusSpecial: 2.00,
    tauxResT: 0,
    codeEmballage: 'Pack',
    uniteEmballage: 27,
    uniteVente: 'Pack',
    unitePack: 27,
    pvnDisplay: 54.00,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 3,
    codeArticle: 'C118',
    article: 'CENTRALE JIBI *24 VANILLE',
    codeFamille: 'C118',
    codeCategorie: 'LAIT',
    nomCategorie: 'LAIT AROMATISE',
    prixUnitaire: 3.55,
    prixUnitaireG: 3.50,
    prixUnitaireSpecial: 3.55,
    prixAchat: 3.25,
    prixUnitaireRendus: 3.55,
    prixUnitaireRendusG: 3.50,
    prixUnitaireRendusSpecial: 3.55,
    tauxResT: 0,
    codeEmballage: 'Pack',
    uniteEmballage: 24,
    uniteVente: 'Pack',
    unitePack: 24,
    pvnDisplay: 85.20,
    affichcmd: true,
    codeSusp: false,
    subArticles: [
      { code: 'C1179', label: 'CENTRALE JIBI *24 CHOCO' },
      { code: 'C1183', label: 'CENTRALE JIBI *24 FRAISE' },
    ],
  },
  {
    ord: 4,
    codeArticle: 'C100',
    article: 'LAIT DE CROISSANCE 500ML',
    codeFamille: 'C1010',
    codeCategorie: 'LAIT',
    nomCategorie: 'LAIT DE CROISSANCE',
    prixUnitaire: 8.3573,
    prixUnitaireG: 8.30,
    prixUnitaireSpecial: 8.3573,
    prixAchat: 7.80,
    prixUnitaireRendus: 8.36,
    prixUnitaireRendusG: 8.30,
    prixUnitaireRendusSpecial: 8.36,
    tauxResT: 0,
    codeEmballage: 'Pack',
    uniteEmballage: 6,
    uniteVente: 'Pack',
    unitePack: 6,
    pvnDisplay: 50.14,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 5,
    codeArticle: 'C1187',
    article: 'LAIT UHT ENTIER SALIM 1L',
    codeFamille: 'C1187',
    codeCategorie: 'LAIT',
    nomCategorie: 'LAIT UHT',
    prixUnitaire: 9.6667,
    prixUnitaireG: 9.50,
    prixUnitaireSpecial: 9.6667,
    prixAchat: 9.10,
    prixUnitaireRendus: 9.67,
    prixUnitaireRendusG: 9.50,
    prixUnitaireRendusSpecial: 9.67,
    tauxResT: 0,
    codeEmballage: 'Pack',
    uniteEmballage: 6,
    uniteVente: 'Pack',
    unitePack: 6,
    pvnDisplay: 58.00,
    pvnHighlighted: true,
    priceBlueInForm: true,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 6,
    codeArticle: 'C1192',
    article: 'LAIT UHT ENTIER SALIM 1L SQUAR',
    codeFamille: 'C1192',
    codeCategorie: 'LAIT',
    nomCategorie: 'LAIT UHT',
    prixUnitaire: 10.10,
    prixUnitaireG: 9.67,
    prixUnitaireSpecial: 9.6667,
    prixAchat: 9.10,
    prixUnitaireRendus: 9.67,
    prixUnitaireRendusG: 9.67,
    prixUnitaireRendusSpecial: 9.67,
    tauxResT: 0,
    codeEmballage: 'Pack',
    uniteEmballage: 6,
    uniteVente: 'Pack',
    unitePack: 6,
    pvnDisplay: 58.00,
    pvnHighlighted: true,
    priceBlueInForm: true,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 7,
    codeArticle: 'C1189',
    article: 'LAIT UHT ENTIER SALIM 1/2L',
    codeFamille: 'C1189',
    codeCategorie: 'LAIT',
    nomCategorie: 'LAIT UHT',
    prixUnitaire: 5.50,
    prixUnitaireG: 5.33,
    prixUnitaireSpecial: 5.3333,
    prixAchat: 4.95,
    prixUnitaireRendus: 5.33,
    prixUnitaireRendusG: 5.33,
    prixUnitaireRendusSpecial: 5.33,
    tauxResT: 0,
    codeEmballage: 'Pack',
    uniteEmballage: 6,
    uniteVente: 'Pack',
    unitePack: 6,
    pvnDisplay: 32.00,
    pvnHighlighted: true,
    priceBlueInForm: true,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 8,
    codeArticle: 'C1267',
    article: 'DANONE MAX FRUITS ROUGES 250G',
    codeFamille: 'C1267',
    codeCategorie: 'UF',
    nomCategorie: 'ULTRA FRAIS',
    prixUnitaire: 4.3374,
    prixUnitaireG: 4.30,
    prixUnitaireSpecial: 4.3374,
    prixAchat: 3.95,
    prixUnitaireRendus: 4.34,
    prixUnitaireRendusG: 4.30,
    prixUnitaireRendusSpecial: 4.34,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 42,
    uniteVente: 'Pack 6',
    unitePack: 6,
    pvnDisplay: 26.02,
    affichcmd: true,
    codeSusp: false,
    subArticles: [
      { code: 'C1268', label: 'DANONE MAX VANILLE 250G' },
      { code: 'C1284', label: 'DANONE MAX PECHE 250G' },
      { code: 'C1269', label: 'DANONE MAX ANANAS 250G' },
      { code: 'C1285', label: 'DANONE MAX ANANAS 440G' },
    ],
  },
  {
    ord: 9,
    codeArticle: 'C1286',
    article: 'DANONE MAX Péche 440G',
    codeFamille: 'C1286',
    codeCategorie: 'UF',
    nomCategorie: 'ULTRA FRAIS',
    prixUnitaire: 5.196,
    prixUnitaireG: 5.15,
    prixUnitaireSpecial: 5.196,
    prixAchat: 4.75,
    prixUnitaireRendus: 5.20,
    prixUnitaireRendusG: 5.15,
    prixUnitaireRendusSpecial: 5.20,
    tauxResT: 0,
    codeEmballage: 'CASIER 24',
    uniteEmballage: 24,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 5.20,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 10,
    codeArticle: 'C1229',
    article: 'DANUP BUBBLES BLUBERRRY VANILLE',
    codeFamille: 'C1229',
    codeCategorie: 'UF',
    nomCategorie: 'YAOURT A BOIRE',
    prixUnitaire: 6.936,
    prixUnitaireG: 6.85,
    prixUnitaireSpecial: 6.936,
    prixAchat: 6.20,
    prixUnitaireRendus: 6.94,
    prixUnitaireRendusG: 6.85,
    prixUnitaireRendusSpecial: 6.94,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 40,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 6.94,
    affichcmd: true,
    codeSusp: false,
    subArticles: [
      { code: 'C1232', label: 'DANUP BUBBELES RASPBEERRY LEMO' },
    ],
  },
  {
    ord: 11,
    codeArticle: 'C1303',
    article: 'DANONE A BOIRE VANILLE 170G',
    codeFamille: 'C1303',
    codeCategorie: 'UF',
    nomCategorie: 'YAOURT A BOIRE',
    prixUnitaire: 3.4858,
    prixUnitaireG: 3.45,
    prixUnitaireSpecial: 3.4858,
    prixAchat: 3.10,
    prixUnitaireRendus: 3.49,
    prixUnitaireRendusG: 3.45,
    prixUnitaireRendusSpecial: 3.49,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 48,
    uniteVente: 'Pack 8',
    unitePack: 8,
    pvnDisplay: 27.89,
    affichcmd: true,
    codeSusp: false,
    subArticles: [
      { code: 'C1224', label: 'DANONE A BOIRE FRAISE 170G' },
      { code: 'C1228', label: 'DANONE A BOIRE PECHE ABRI 170G' },
      { code: 'C1290', label: 'DANUP TROPICAL' },
    ],
  },
  {
    ord: 12,
    codeArticle: 'C1244',
    article: "P'TIT DANUP FRAISE 130G",
    codeFamille: 'C1244',
    codeCategorie: 'UF',
    nomCategorie: 'YAOURT A BOIRE',
    prixUnitaire: 2.64,
    prixUnitaireG: 2.60,
    prixUnitaireSpecial: 2.64,
    prixAchat: 2.35,
    prixUnitaireRendus: 2.64,
    prixUnitaireRendusG: 2.60,
    prixUnitaireRendusSpecial: 2.64,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 48,
    uniteVente: 'Pack 8',
    unitePack: 8,
    pvnDisplay: 21.12,
    affichcmd: true,
    codeSusp: false,
    subArticles: [
      { code: 'C1250', label: 'PETIT DANUP 130G VANILLE' },
    ],
  },
  {
    ord: 13,
    codeArticle: 'C1280',
    article: 'ACTIMEL PROTECT FRAISE',
    codeFamille: 'C1280',
    codeCategorie: 'UF',
    nomCategorie: 'SANTE ACTIMEL',
    prixUnitaire: 3.0333,
    prixUnitaireG: 3.00,
    prixUnitaireSpecial: 3.0333,
    prixAchat: 2.70,
    prixUnitaireRendus: 3.03,
    prixUnitaireRendusG: 3.00,
    prixUnitaireRendusSpecial: 3.03,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 108,
    uniteVente: 'Pack 6',
    unitePack: 6,
    pvnDisplay: 18.20,
    affichcmd: true,
    codeSusp: false,
    subArticles: [
      { code: 'C1281', label: 'ACTIMEL PROTECT GING-CITR 100G' },
    ],
  },
  {
    ord: 14,
    codeArticle: 'C1362',
    article: 'DANAO PECHE ABRICOT 240ML /C24',
    codeFamille: 'C1362',
    codeCategorie: 'UF',
    nomCategorie: 'JUS & NECTARS',
    prixUnitaire: 3.4857,
    prixUnitaireG: 3.45,
    prixUnitaireSpecial: 3.4857,
    prixAchat: 3.12,
    prixUnitaireRendus: 3.49,
    prixUnitaireRendusG: 3.45,
    prixUnitaireRendusSpecial: 3.49,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 42,
    uniteVente: 'Pack 6',
    unitePack: 6,
    pvnDisplay: 20.91,
    affichcmd: true,
    codeSusp: false,
    subArticles: [
      { code: 'C1371', label: 'DANAO FRAISE ORANGE 240ML' },
    ],
  },
  {
    ord: 15,
    codeArticle: 'C1247',
    article: 'DANONE SACHET FRAISE 200G',
    codeFamille: 'C1247',
    codeCategorie: 'UF',
    nomCategorie: 'ASSIRI SACHET',
    prixUnitaire: 2.20,
    prixUnitaireG: 2.15,
    prixUnitaireSpecial: 2.20,
    prixAchat: 1.96,
    prixUnitaireRendus: 2.20,
    prixUnitaireRendusG: 2.15,
    prixUnitaireRendusSpecial: 2.20,
    tauxResT: 0,
    codeEmballage: 'C. A LAIT',
    uniteEmballage: 52,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 2.20,
    affichcmd: true,
    codeSusp: false,
    subArticles: [
      { code: 'C1248', label: 'DANONE SACHET PANACHE 200G' },
      { code: 'C1249', label: 'ASSIRI SACHET 200G MANG BANANE' },
      { code: 'C1253', label: 'ASSIRI SACHET 200G FRUI DRAGON' },
    ],
  },
  {
    ord: 16,
    codeArticle: 'C1401',
    article: 'DANONE ASSIRI FRAISE 440G',
    codeFamille: 'C1401',
    codeCategorie: 'UF',
    nomCategorie: 'ASSIRI TETRA',
    prixUnitaire: 5.196,
    prixUnitaireG: 5.15,
    prixUnitaireSpecial: 5.196,
    prixAchat: 4.70,
    prixUnitaireRendus: 5.20,
    prixUnitaireRendusG: 5.15,
    prixUnitaireRendusSpecial: 5.20,
    tauxResT: 0,
    codeEmballage: 'CASIER 24',
    uniteEmballage: 24,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 5.20,
    affichcmd: true,
    codeSusp: false,
    subArticles: [
      { code: 'C1475', label: 'ASSIRI AVOCAT AMANDE 440G' },
      { code: 'C1464', label: 'DAN,ASSIRI PANACHE 440G' },
      { code: 'C1478', label: 'ASSIRI MANGUE BANANE' },
      { code: 'C1481', label: 'ASSIRI FRUIT DU DRAG FRAMB 440G' },
    ],
  },
  {
    ord: 17,
    codeArticle: 'C8019',
    article: 'SALIM RAIBI A BOIRE VANILLE 440G',
    codeFamille: 'C8019',
    codeCategorie: 'UF',
    nomCategorie: 'RAIBI SALIM',
    prixUnitaire: 5.30,
    prixUnitaireG: 5.20,
    prixUnitaireSpecial: 5.30,
    prixAchat: 4.80,
    prixUnitaireRendus: 5.30,
    prixUnitaireRendusG: 5.20,
    prixUnitaireRendusSpecial: 5.30,
    tauxResT: 0,
    codeEmballage: 'CASIER 24',
    uniteEmballage: 24,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 5.30,
    affichcmd: true,
    codeSusp: false,
    subArticles: [
      { code: 'C8021', label: 'SALIM RAIBI A BOIRE BANANE 440G' },
    ],
  },
  {
    ord: 18,
    codeArticle: 'C2001',
    article: 'JAMILA GRENADINE',
    codeFamille: 'C2001',
    codeCategorie: 'UF',
    nomCategorie: 'JAMILA',
    prixUnitaire: 2.20,
    prixUnitaireG: 2.15,
    prixUnitaireSpecial: 2.20,
    prixAchat: 1.95,
    prixUnitaireRendus: 2.20,
    prixUnitaireRendusG: 2.15,
    prixUnitaireRendusSpecial: 2.20,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 72,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 2.20,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 19,
    codeArticle: 'C2041',
    article: 'JAMILA ELOPAK 440G',
    codeFamille: 'C2041',
    codeCategorie: 'UF',
    nomCategorie: 'JAMILA',
    prixUnitaire: 5.196,
    prixUnitaireG: 5.15,
    prixUnitaireSpecial: 5.196,
    prixAchat: 4.70,
    prixUnitaireRendus: 5.20,
    prixUnitaireRendusG: 5.15,
    prixUnitaireRendusSpecial: 5.20,
    tauxResT: 0,
    codeEmballage: 'CASIER 24',
    uniteEmballage: 24,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 5.20,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 20,
    codeArticle: 'C2042',
    article: 'JAMILA CUP 220G',
    codeFamille: 'C2042',
    codeCategorie: 'UF',
    nomCategorie: 'JAMILA',
    prixUnitaire: 4.335,
    prixUnitaireG: 4.30,
    prixUnitaireSpecial: 4.335,
    prixAchat: 3.90,
    prixUnitaireRendus: 4.34,
    prixUnitaireRendusG: 4.30,
    prixUnitaireRendusSpecial: 4.34,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 40,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 4.34,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 21,
    codeArticle: 'C2043',
    article: 'JAMILA MINI 75G',
    codeFamille: 'C2043',
    codeCategorie: 'UF',
    nomCategorie: 'JAMILA',
    prixUnitaire: 1.30,
    prixUnitaireG: 1.25,
    prixUnitaireSpecial: 1.30,
    prixAchat: 1.15,
    prixUnitaireRendus: 1.30,
    prixUnitaireRendusG: 1.25,
    prixUnitaireRendusSpecial: 1.30,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 96,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 1.30,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 22,
    codeArticle: 'C3000',
    article: 'DANONE ASSIL BANANE 110G',
    codeFamille: 'C3000',
    codeCategorie: 'UF',
    nomCategorie: 'YAOURT FERME & BRASSE',
    prixUnitaire: 2.20,
    prixUnitaireG: 2.15,
    prixUnitaireSpecial: 2.20,
    prixAchat: 1.96,
    prixUnitaireRendus: 2.20,
    prixUnitaireRendusG: 2.15,
    prixUnitaireRendusSpecial: 2.20,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 96,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 2.20,
    affichcmd: true,
    codeSusp: false,
    subArticles: [
      { code: 'C3403', label: 'DANONE ASSIL VANILLE 110G' },
      { code: 'C3499', label: 'DANONE ASSIL PECHE 110G' },
      { code: 'C3442', label: 'DANONE CEREALES 110G' },
      { code: 'C3509', label: 'DANONE ASSIL ANANAS 110G' },
    ],
  },
  {
    ord: 23,
    codeArticle: 'C3001',
    article: 'DANONE VELOUTE NATURE 110G',
    codeFamille: 'C3001',
    codeCategorie: 'UF',
    nomCategorie: 'YAOURT FERME & BRASSE',
    prixUnitaire: 2.20,
    prixUnitaireG: 2.15,
    prixUnitaireSpecial: 2.20,
    prixAchat: 1.96,
    prixUnitaireRendus: 2.20,
    prixUnitaireRendusG: 2.15,
    prixUnitaireRendusSpecial: 2.20,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 96,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 2.20,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 24,
    codeArticle: 'C3410',
    article: 'DANONE VELOUTE FRAISE 110G',
    codeFamille: 'C3410',
    codeCategorie: 'UF',
    nomCategorie: 'YAOURT FERME & BRASSE',
    prixUnitaire: 2.20,
    prixUnitaireG: 2.15,
    prixUnitaireSpecial: 2.20,
    prixAchat: 1.96,
    prixUnitaireRendus: 2.20,
    prixUnitaireRendusG: 2.15,
    prixUnitaireRendusSpecial: 2.20,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 96,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 2.20,
    affichcmd: true,
    codeSusp: false,
    subArticles: [
      { code: 'C3411', label: 'DANONE VELOUTE VANILLE 110G' },
      { code: 'C3360', label: 'DAN VELOUTE FRUITS EXOTIQ 110G' },
      { code: 'C3414', label: 'DANONE VELOUTE PISTACHE 110G' },
      { code: 'C3511', label: 'DANONE VELOUTE MELON PECH 110G' },
    ],
  },
  {
    ord: 25,
    codeArticle: 'C3493',
    article: 'DANONE 000% CERISE',
    codeFamille: 'C3493',
    codeCategorie: 'UF',
    nomCategorie: 'DANONE 0%',
    prixUnitaire: 2.60,
    prixUnitaireG: 2.55,
    prixUnitaireSpecial: 2.60,
    prixAchat: 2.30,
    prixUnitaireRendus: 2.60,
    prixUnitaireRendusG: 2.55,
    prixUnitaireRendusSpecial: 2.60,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 96,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 2.60,
    affichcmd: true,
    codeSusp: false,
    subArticles: [
      { code: 'C3494', label: 'DANONE 000% ANANAS-COCO' },
      { code: 'C3507', label: 'DANONE 000% céréales' },
    ],
  },
  {
    ord: 26,
    codeArticle: 'C1479',
    article: 'DANONE 000% POMME-KIWI',
    codeFamille: 'C1479',
    codeCategorie: 'UF',
    nomCategorie: 'DANONE 0%',
    prixUnitaire: 5.16,
    prixUnitaireG: 5.10,
    prixUnitaireSpecial: 5.16,
    prixAchat: 4.65,
    prixUnitaireRendus: 5.16,
    prixUnitaireRendusG: 5.10,
    prixUnitaireRendusSpecial: 5.16,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 42,
    uniteVente: 'Pack 6',
    unitePack: 6,
    pvnDisplay: 30.96,
    affichcmd: true,
    codeSusp: false,
    subArticles: [
      { code: 'C1480', label: 'DANONE 000% MANGUE ANANAS' },
    ],
  },
  {
    ord: 27,
    codeArticle: 'C3102',
    article: 'MOUFID VIT VANILLE 50G',
    codeFamille: 'C3102',
    codeCategorie: 'UF',
    nomCategorie: 'MOUFID',
    prixUnitaire: 0.90,
    prixUnitaireG: 0.88,
    prixUnitaireSpecial: 0.90,
    prixAchat: 0.79,
    prixUnitaireRendus: 0.90,
    prixUnitaireRendusG: 0.88,
    prixUnitaireRendusSpecial: 0.90,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 144,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 0.90,
    affichcmd: true,
    codeSusp: false,
    subArticles: [
      { code: 'C3103', label: 'MOUFID VIT FRAISE 50G' },
      { code: 'C3104', label: 'MOUFID PECHE ABRICOT 50G' },
    ],
  },
  {
    ord: 28,
    codeArticle: 'C3330',
    article: 'ACTIVIA BRASSE CEREALE 110G',
    codeFamille: 'C3330',
    codeCategorie: 'UF',
    nomCategorie: 'ACTIVIA',
    prixUnitaire: 2.60,
    prixUnitaireG: 2.55,
    prixUnitaireSpecial: 2.60,
    prixAchat: 2.30,
    prixUnitaireRendus: 2.60,
    prixUnitaireRendusG: 2.55,
    prixUnitaireRendusSpecial: 2.60,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 96,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 2.60,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 29,
    codeArticle: 'C3371',
    article: 'ACTIVIA SELECTI ANANAS PASSION',
    codeFamille: 'C3371',
    codeCategorie: 'UF',
    nomCategorie: 'ACTIVIA',
    prixUnitaire: 2.60,
    prixUnitaireG: 2.55,
    prixUnitaireSpecial: 2.60,
    prixAchat: 2.30,
    prixUnitaireRendus: 2.60,
    prixUnitaireRendusG: 2.55,
    prixUnitaireRendusSpecial: 2.60,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 120,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 2.60,
    affichcmd: true,
    codeSusp: false,
    subArticles: [
      { code: 'C3372', label: 'ACTIVIA SELECTI GRENADE FRAMBO' },
    ],
  },
  {
    ord: 30,
    codeArticle: 'C3366',
    article: 'ACTIVIA A BOIRE 240G NATU SUCR',
    codeFamille: 'C3366',
    codeCategorie: 'UF',
    nomCategorie: 'ACTIVIA',
    prixUnitaire: 5.16,
    prixUnitaireG: 5.10,
    prixUnitaireSpecial: 5.16,
    prixAchat: 4.65,
    prixUnitaireRendus: 5.16,
    prixUnitaireRendusG: 5.10,
    prixUnitaireRendusSpecial: 5.16,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 42,
    uniteVente: 'Pack 6',
    unitePack: 6,
    pvnDisplay: 30.96,
    affichcmd: true,
    codeSusp: false,
    subArticles: [
      { code: 'C3367', label: 'ACTIVIA A BOIRE 240G ANA FRAIS' },
      { code: 'C3373B', label: 'FRUIT DE NON PAYS ABRICOT' },
    ],
  },
  {
    ord: 31,
    codeArticle: 'C3373',
    article: 'FRUIT DE MON PAYS FRAISE',
    codeFamille: 'C3373',
    codeCategorie: 'UF',
    nomCategorie: 'FRUIT DE MON PAYS',
    prixUnitaire: 4.30,
    prixUnitaireG: 4.25,
    prixUnitaireSpecial: 4.30,
    prixAchat: 3.85,
    prixUnitaireRendus: 4.30,
    prixUnitaireRendusG: 4.25,
    prixUnitaireRendusSpecial: 4.30,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 60,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 4.30,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 32,
    codeArticle: 'C5000',
    article: 'BEURRE CL 2,5 Kg',
    codeFamille: 'C5000',
    codeCategorie: 'BEURRE',
    nomCategorie: 'BEURRE & CREME',
    prixUnitaire: 245.00,
    prixUnitaireG: 200.00,
    prixUnitaireSpecial: 200.00,
    prixAchat: 185.00,
    prixUnitaireRendus: 200.00,
    prixUnitaireRendusG: 200.00,
    prixUnitaireRendusSpecial: 200.00,
    tauxResT: 0,
    codeEmballage: 'Carton',
    uniteEmballage: 4,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 200.00,
    pvnHighlighted: true,
    priceBlueInForm: true,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 33,
    codeArticle: 'C5003',
    article: 'BEURRE CL 1 Kg',
    codeFamille: 'C5003',
    codeCategorie: 'BEURRE',
    nomCategorie: 'BEURRE & CREME',
    prixUnitaire: 82.00,
    prixUnitaireG: 80.00,
    prixUnitaireSpecial: 82.00,
    prixAchat: 74.00,
    prixUnitaireRendus: 82.00,
    prixUnitaireRendusG: 80.00,
    prixUnitaireRendusSpecial: 82.00,
    tauxResT: 0,
    codeEmballage: 'Pack',
    uniteEmballage: 10,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 82.00,
    pvnHighlighted: true,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 34,
    codeArticle: 'C6505',
    article: 'DANETTE CREME CHOCOLAT 80 G',
    codeFamille: 'C6505',
    codeCategorie: 'DESSERT',
    nomCategorie: 'DANETTE',
    prixUnitaire: 2.20,
    prixUnitaireG: 2.15,
    prixUnitaireSpecial: 2.20,
    prixAchat: 1.96,
    prixUnitaireRendus: 2.20,
    prixUnitaireRendusG: 2.15,
    prixUnitaireRendusSpecial: 2.20,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 108,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 2.20,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 35,
    codeArticle: 'C6528',
    article: 'DANETTE FLAN N,CARAMEL 80G',
    codeFamille: 'C6528',
    codeCategorie: 'DESSERT',
    nomCategorie: 'DANETTE',
    prixUnitaire: 2.20,
    prixUnitaireG: 2.15,
    prixUnitaireSpecial: 2.20,
    prixAchat: 1.96,
    prixUnitaireRendus: 2.20,
    prixUnitaireRendusG: 2.15,
    prixUnitaireRendusSpecial: 2.20,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 108,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 2.20,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 36,
    codeArticle: 'C6536',
    article: 'DANETTE CREME DESSERT CARAMEL',
    codeFamille: 'C6536',
    codeCategorie: 'DESSERT',
    nomCategorie: 'DANETTE',
    prixUnitaire: 2.20,
    prixUnitaireG: 2.15,
    prixUnitaireSpecial: 2.20,
    prixAchat: 1.96,
    prixUnitaireRendus: 2.20,
    prixUnitaireRendusG: 2.15,
    prixUnitaireRendusSpecial: 2.20,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 108,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 2.20,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 37,
    codeArticle: 'C6539',
    article: 'DANETTE FLAN MHALABYA',
    codeFamille: 'C6539',
    codeCategorie: 'DESSERT',
    nomCategorie: 'DANETTE',
    prixUnitaire: 2.20,
    prixUnitaireG: 2.15,
    prixUnitaireSpecial: 2.20,
    prixAchat: 1.96,
    prixUnitaireRendus: 2.20,
    prixUnitaireRendusG: 2.15,
    prixUnitaireRendusSpecial: 2.20,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 108,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 2.20,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 38,
    codeArticle: 'C6563',
    article: 'DANETTE PANACOTTA',
    codeFamille: 'C6563',
    codeCategorie: 'DESSERT',
    nomCategorie: 'DANETTE',
    prixUnitaire: 2.20,
    prixUnitaireG: 2.15,
    prixUnitaireSpecial: 2.20,
    prixAchat: 1.96,
    prixUnitaireRendus: 2.20,
    prixUnitaireRendusG: 2.15,
    prixUnitaireRendusSpecial: 2.20,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 108,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 2.20,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 39,
    codeArticle: 'C6546',
    article: 'DANETTE TIRAMISU 80G',
    codeFamille: 'C6546',
    codeCategorie: 'DESSERT',
    nomCategorie: 'DANETTE',
    prixUnitaire: 2.20,
    prixUnitaireG: 2.15,
    prixUnitaireSpecial: 2.20,
    prixAchat: 1.96,
    prixUnitaireRendus: 2.20,
    prixUnitaireRendusG: 2.15,
    prixUnitaireRendusSpecial: 2.20,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 108,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 2.20,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 40,
    codeArticle: 'C7032',
    article: 'DANINO NATURE SUCRE 40G',
    codeFamille: 'C7032',
    codeCategorie: 'ENFANT',
    nomCategorie: 'DANINO',
    prixUnitaire: 1.33,
    prixUnitaireG: 1.30,
    prixUnitaireSpecial: 1.33,
    prixAchat: 1.18,
    prixUnitaireRendus: 1.33,
    prixUnitaireRendusG: 1.30,
    prixUnitaireRendusSpecial: 1.33,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 240,
    uniteVente: 'Pack 6',
    unitePack: 6,
    pvnDisplay: 7.98,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 41,
    codeArticle: 'C7033',
    article: 'DANINO FRAISE 40G',
    codeFamille: 'C7033',
    codeCategorie: 'ENFANT',
    nomCategorie: 'DANINO',
    prixUnitaire: 1.33,
    prixUnitaireG: 1.30,
    prixUnitaireSpecial: 1.33,
    prixAchat: 1.18,
    prixUnitaireRendus: 1.33,
    prixUnitaireRendusG: 1.30,
    prixUnitaireRendusSpecial: 1.33,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 240,
    uniteVente: 'Pack 6',
    unitePack: 6,
    pvnDisplay: 7.98,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 42,
    codeArticle: 'C7043',
    article: 'DANINO FRAISE 80 G',
    codeFamille: 'C7043',
    codeCategorie: 'ENFANT',
    nomCategorie: 'DANINO',
    prixUnitaire: 3.04,
    prixUnitaireG: 3.00,
    prixUnitaireSpecial: 3.04,
    prixAchat: 2.70,
    prixUnitaireRendus: 3.04,
    prixUnitaireRendusG: 3.00,
    prixUnitaireRendusSpecial: 3.04,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 120,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 3.04,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 43,
    codeArticle: 'C7074',
    article: 'DANINO A BOIRE 130G',
    codeFamille: 'C7074',
    codeCategorie: 'ENFANT',
    nomCategorie: 'DANINO',
    prixUnitaire: 2.60,
    prixUnitaireG: 2.55,
    prixUnitaireSpecial: 2.60,
    prixAchat: 2.30,
    prixUnitaireRendus: 2.60,
    prixUnitaireRendusG: 2.55,
    prixUnitaireRendusSpecial: 2.60,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 48,
    uniteVente: 'Pack 8',
    unitePack: 8,
    pvnDisplay: 20.80,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 44,
    codeArticle: 'C8017',
    article: 'SALIM LBEN ELO',
    codeFamille: 'C8017',
    codeCategorie: 'LBEN',
    nomCategorie: 'LBEN SALIM',
    prixUnitaire: 4.50,
    prixUnitaireG: 4.40,
    prixUnitaireSpecial: 4.50,
    prixAchat: 4.05,
    prixUnitaireRendus: 4.50,
    prixUnitaireRendusG: 4.40,
    prixUnitaireRendusSpecial: 4.50,
    tauxResT: 0,
    codeEmballage: 'CASIER 24',
    uniteEmballage: 24,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 4.50,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 45,
    codeArticle: 'C8018',
    article: 'SALIM LBEN SACHET 440G',
    codeFamille: 'C8018',
    codeCategorie: 'LBEN',
    nomCategorie: 'LBEN SALIM',
    prixUnitaire: 3.50,
    prixUnitaireG: 3.40,
    prixUnitaireSpecial: 3.50,
    prixAchat: 3.12,
    prixUnitaireRendus: 3.50,
    prixUnitaireRendusG: 3.40,
    prixUnitaireRendusSpecial: 3.50,
    tauxResT: 0,
    codeEmballage: 'CASIER 24',
    uniteEmballage: 24,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 3.50,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 46,
    codeArticle: 'C3448',
    article: 'FROMAGE FRAIS GERVAIS 80 GR',
    codeFamille: 'C3448',
    codeCategorie: 'FROMAGE',
    nomCategorie: 'FROMAGE FRAIS',
    prixUnitaire: 3.04,
    prixUnitaireG: 2.98,
    prixUnitaireSpecial: 3.04,
    prixAchat: 2.70,
    prixUnitaireRendus: 3.04,
    prixUnitaireRendusG: 2.98,
    prixUnitaireRendusSpecial: 3.04,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 120,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 3.04,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 47,
    codeArticle: 'F9013',
    article: 'CDL 96P',
    codeFamille: 'F9013',
    codeCategorie: 'FROMAGE',
    nomCategorie: 'FROMAGE FONDU',
    prixUnitaire: 57.00,
    prixUnitaireG: 56.00,
    prixUnitaireSpecial: 57.00,
    prixAchat: 51.50,
    prixUnitaireRendus: 57.00,
    prixUnitaireRendusG: 56.00,
    prixUnitaireRendusSpecial: 57.00,
    tauxResT: 0,
    codeEmballage: 'Pack',
    uniteEmballage: 6,
    uniteVente: 'Boîte',
    unitePack: 1,
    pvnDisplay: 57.00,
    pvnHighlighted: true,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 48,
    codeArticle: 'F9039',
    article: 'CREMIO 96P',
    codeFamille: 'F9039',
    codeCategorie: 'FROMAGE',
    nomCategorie: 'FROMAGE FONDU',
    prixUnitaire: 48.00,
    prixUnitaireG: 47.00,
    prixUnitaireSpecial: 48.00,
    prixAchat: 43.00,
    prixUnitaireRendus: 48.00,
    prixUnitaireRendusG: 47.00,
    prixUnitaireRendusSpecial: 48.00,
    tauxResT: 0,
    codeEmballage: 'Pack',
    uniteEmballage: 6,
    uniteVente: 'Boîte',
    unitePack: 1,
    pvnDisplay: 48.00,
    pvnHighlighted: true,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 49,
    codeArticle: 'F9058',
    article: 'CREMIO CARRE 40P',
    codeFamille: 'F9058',
    codeCategorie: 'FROMAGE',
    nomCategorie: 'FROMAGE FONDU',
    prixUnitaire: 32.00,
    prixUnitaireG: 31.50,
    prixUnitaireSpecial: 32.00,
    prixAchat: 28.50,
    prixUnitaireRendus: 32.00,
    prixUnitaireRendusG: 31.50,
    prixUnitaireRendusSpecial: 32.00,
    tauxResT: 0,
    codeEmballage: 'Pack',
    uniteEmballage: 16,
    uniteVente: 'Boîte',
    unitePack: 1,
    pvnDisplay: 32.00,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 50,
    codeArticle: 'F9300',
    article: 'JEBLI',
    codeFamille: 'F9300',
    codeCategorie: 'FROMAGE',
    nomCategorie: 'JEBLI',
    prixUnitaire: 13.00,
    prixUnitaireG: 12.75,
    prixUnitaireSpecial: 13.00,
    prixAchat: 11.40,
    prixUnitaireRendus: 13.00,
    prixUnitaireRendusG: 12.75,
    prixUnitaireRendusSpecial: 13.00,
    tauxResT: 0,
    codeEmballage: 'Pack',
    uniteEmballage: 12,
    uniteVente: 'Pot',
    unitePack: 1,
    pvnDisplay: 13.00,
    affichcmd: true,
    codeSusp: false,
  },
  {
    ord: 51,
    codeArticle: 'F9221',
    article: 'JEBLI MINI ORIGINAL 120G',
    codeFamille: 'F9300',
    codeCategorie: 'FROMAGE',
    nomCategorie: 'JEBLI',
    prixUnitaire: 9.00,
    prixUnitaireG: 8.80,
    prixUnitaireSpecial: 9.00,
    prixAchat: 7.90,
    prixUnitaireRendus: 9.00,
    prixUnitaireRendusG: 8.80,
    prixUnitaireRendusSpecial: 9.00,
    tauxResT: 0,
    codeEmballage: 'Pack',
    uniteEmballage: 12,
    uniteVente: 'Pot',
    unitePack: 1,
    pvnDisplay: 9.00,
    affichcmd: true,
    codeSusp: false,
    subArticles: [
      { code: 'F9053', label: 'GERVAIS CARRE CREME 8P' },
    ],
  },
  {
    ord: 99,
    codeArticle: 'C9999',
    article: 'ANCIEN PRODUIT SUSPENDU (TEST VBA)',
    codeFamille: 'C9999',
    codeCategorie: 'SUSP',
    nomCategorie: 'SUSPENDU',
    prixUnitaire: 2.00,
    prixUnitaireG: 2.00,
    prixUnitaireSpecial: 2.00,
    prixAchat: 1.80,
    prixUnitaireRendus: 2.00,
    prixUnitaireRendusG: 2.00,
    prixUnitaireRendusSpecial: 2.00,
    tauxResT: 0,
    codeEmballage: 'C.PLF2',
    uniteEmballage: 48,
    uniteVente: 'Unité',
    unitePack: 1,
    pvnDisplay: 2.00,
    affichcmd: false,
    codeSusp: true, // Déclenche MsgBox "Article suspendu" dans CodeArticle_BeforeUpdate
  },
]

/**
 * Implémentation exacte de la procédure VBA RecalculerTotaux() et des colonnes SQL :
 * - QteTotal = Nz(QteCommandée, 0) * Nz(UniteEmballage, 1) + Nz(qtesupp, 0)
 * - CHARGEMENT = Nz(QteTotal) * Nz(PrixUnitaireC)
 * - CHARGEMENTPVN = Nz(QteTotal) * Nz(PrixUnitaireNormal)
 * - TotRend = Nz(RRecup, 0) + Nz(RComer, 0) + Nz(RTeche, 0)
 * - VTotRend = Nz(TotRend, 0) * Nz(PrixUnitaireR, 0)
 * - QteCommandée1 = IIf([QteCommandée]=0 And [QteTotal]<>0, "---", [QteCommandée])
 */
export function recalculerTotauxDetail(
  detail: Omit<
    T15CommandeDetail,
    'qteTotal' | 'qteCommandee1' | 'chargement' | 'chargementPVN' | 'totRend' | 'vTotRend' | 'recupVal'
  >
): T15CommandeDetail {
  const qteCmd = Number(detail.qteCommandee) || 0
  const uEmb = Number(detail.uniteEmballage) || 1
  const supp = Number(detail.qtesupp) || 0
  const qteTotal = qteCmd * uEmb + supp

  const qteCommandee1 =
    qteCmd === 0 && qteTotal !== 0 ? '---' : qteCmd !== 0 ? String(qteCmd) : ''

  const chargement = Number((qteTotal * (Number(detail.prixUnitaireC) || 0)).toFixed(2))
  const chargementPVN = Number((qteTotal * (Number(detail.prixUnitaireNormal) || 0)).toFixed(2))

  const rRecup = Number(detail.rRecup) || 0
  const rTech = Number(detail.rTech) || 0
  const rComer = Number(detail.rComer) || 0
  const totRend = rRecup + rTech + rComer
  const vTotRend = Number((totRend * (Number(detail.prixUnitaireR) || 0)).toFixed(2))
  const recupVal = Number((rRecup * (Number(detail.prixUnitaireC) || 0)).toFixed(2))

  return {
    ...detail,
    qteCommandee: qteCmd,
    qtesupp: supp,
    qteTotal,
    qteCommandee1,
    chargement,
    chargementPVN,
    rRecup,
    rTech,
    rComer,
    totRend,
    vTotRend,
    recupVal,
  }
}

/**
 * Crée une ligne [T15 Commandes Détails] à partir d'un article de [T01 Articles]
 * selon la logique VBA CodeArticle_AfterUpdate() et la requête INSERT INTO [T15 Commandes Détails]
 */
export function buildDetailFromCatalogArticle(
  art: T01ArticleCommandeCatalogItem,
  nCommande: string,
  typtrn: 'N' | 'G' | 'S' = 'N',
  qteCommandee: number = 0,
  qtesupp: number = 0,
  modifie: boolean = false,
  customPrixC?: number
): T15CommandeDetail {
  let prixUnitaireC = art.prixUnitaire
  let prixUnitaireR = art.prixUnitaireRendus
  if (typtrn === 'G') {
    prixUnitaireC = art.prixUnitaireG
    prixUnitaireR = art.prixUnitaireRendusG
  } else if (typtrn === 'S') {
    prixUnitaireC = art.prixUnitaireSpecial
    prixUnitaireR = art.prixUnitaireRendusSpecial
  }
  if (typeof customPrixC === 'number') {
    prixUnitaireC = customPrixC
  }

  return recalculerTotauxDetail({
    id: `${nCommande}-${art.codeArticle}`,
    nCommande,
    ord: art.ord,
    codeArticle: art.codeArticle,
    article: art.article,
    codeFamille: art.codeFamille,
    codeCategorie: art.codeCategorie,
    nomCategorie: art.nomCategorie,
    qteCommandee,
    qtesupp,
    uniteEmballage: art.uniteEmballage,
    codeEmballage: art.codeEmballage,
    prixUnitaireC,
    prixUnitaireNormal: art.prixUnitaireSpecial,
    prixUnitaireAchat: art.prixAchat,
    prixUnitaireR,
    tauxRes: art.tauxResT,
    rRecup: 0,
    rTech: 0,
    rComer: 0,
    modifie,
    pvnDisplay: art.pvnDisplay,
    pvnHighlighted: art.pvnHighlighted,
    priceBlueInForm: art.priceBlueInForm,
    subArticles: art.subArticles,
  })
}

/**
 * Bouton "Calculer Emballage" du formulaire F15 Commandes :
 * Calcule automatiquement les quantités d'emballages Départ (CASIER 24, D40 HAUT, C.PLF, Casier Tetra, PALETTE EN BOIS, C. A LAIT)
 * à partir de la somme des QteCommandée par type d'emballage.
 */
export function calculerEmballagesCommande(lignes: T15CommandeDetail[]) {
  let casier24 = 0     // Slot 1 : CASIER 24
  let d40Haut = 0      // Slot 2 : D40 HAUT (regroupe C.PLF2 dans Danone Nador)
  let cPlf = 0         // Slot 3 : C.PLF
  let casierTetra = 0  // Slot 4 : Casier Tetra
  let paletteBois = 0  // Slot 5 : PALETTE EN BOIS
  let cALait = 0       // Slot 6 : C. A LAIT

  for (const l of lignes) {
    const q = Math.max(0, Number(l.qteCommandee) || 0)
    if (q === 0) continue
    const emb = (l.codeEmballage || '').toUpperCase().trim()
    if (emb === 'CASIER 24') {
      casier24 += q
    } else if (emb === 'C.PLF2' || emb === 'D40 HAUT') {
      d40Haut += q
    } else if (emb === 'C.PLF') {
      cPlf += q
    } else if (emb === 'CASIER TETRA') {
      casierTetra += q
    } else if (emb === 'PALETTE EN BOIS') {
      paletteBois += q
    } else if (emb === 'C. A LAIT') {
      cALait += q
    }
  }

  const totalDepart = casier24 + d40Haut + cPlf + casierTetra + paletteBois + cALait
  return {
    qteEmballage1: casier24,
    qteEmballage2: d40Haut,
    qteEmballage3: cPlf,
    qteEmballage4: casierTetra,
    qteEmballage5: paletteBois,
    qteEmballage6: cALait,
    qteEmballage7: 0,
    totalDepart,
  }
}

/**
 * Requête SQL d'insertion automatique des articles actifs (Bouton flèche verte Commande67_Click) :
 * INSERT INTO [T15 Commandes Détails] ... FROM [T01 Articles] WHERE CodeSusp=No AND affichcmd=Yes ORDER BY ord
 */
export function mergeAllActiveArticlesIntoCommande(
  nCommande: string,
  typtrn: 'N' | 'G' | 'S',
  existingLines: T15CommandeDetail[]
): T15CommandeDetail[] {
  const existingMap = new Map<string, T15CommandeDetail>()
  existingLines.forEach((l) => existingMap.set(l.codeArticle, l))

  return T01_ARTICLES_COMMANDE_CATALOG.filter((a) => !a.codeSusp && a.affichcmd)
    .sort((a, b) => a.ord - b.ord)
    .map((art) => {
      const found = existingMap.get(art.codeArticle)
      if (found) return found
      return buildDetailFromCatalogArticle(art, nCommande, typtrn, 0, 0, false)
    })
}

// ============================================================================
// BON N° 1 : 26/0180931 du 07/11/2026 (Tournée AROUIT CENTRE - Vendeur 174:MOUTIA MOHAMED)
// Fidèle à la Capture 1 (Formulaire COMMANDES TOURNEES : 45 843,72 DH / 47 035,71 DH, Emballages 40 / 99 / 6 = 145)
// ============================================================================
const SEED_26_0180931_QUANTITIES: Record<
  string,
  { qteEmb: number; qtesupp?: number; modifie?: boolean; customPrixC?: number }
> = {
  C103: { qteEmb: 17 },
  C118: { qteEmb: 10 },
  C100: { qteEmb: 5, modifie: true },
  C1192: { qteEmb: 240, customPrixC: 10.10 }, // 1440 * 10.10 = 14 544,00 DH
  C1189: { qteEmb: 100, customPrixC: 5.50 },  // 600 * 5.50 = 3 300,00 DH
  C1267: { qteEmb: 1 },
  C1286: { qteEmb: 2 },
  C1229: { qteEmb: 1 },
  C1303: { qteEmb: 5 },
  C1244: { qteEmb: 5 },
  C1362: { qteEmb: 1 },
  C1247: { qteEmb: 5 },
  C1401: { qteEmb: 18 },
  C8019: { qteEmb: 1 },
  C2001: { qteEmb: 30 },
  C2041: { qteEmb: 2 },
  C2042: { qteEmb: 2 },
  C3000: { qteEmb: 18 },
  C3001: { qteEmb: 2 },
  C3410: { qteEmb: 6 },
  C3493: { qteEmb: 1 },
  C1479: { qteEmb: 1 },
  C3102: { qteEmb: 4 },
  C3330: { qteEmb: 3 },
  C3371: { qteEmb: 1, modifie: true },
  C3366: { qteEmb: 1 },
  C3373: { qteEmb: 1 },
  C5000: { qteEmb: 1, customPrixC: 245.00 }, // 4 * 245 = 980,00 DH
}

// ============================================================================
// BON N° 2 : 26/0180959 du 07/11/2026 (N1006 : ROUTE 4 KASSITA / AKNOUL)
// Fidèle aux Captures 2 & 3 (État Officiel BON DE CHARGEMENT : Emballages 12 / 13 / 2 = 27)
// ============================================================================
const SEED_26_0180959_QUANTITIES: Record<
  string,
  { qteEmb: number; qtesupp?: number; modifie?: boolean }
> = {
  C103: { qteEmb: 6, qtesupp: 21 },    // Qte To = 165
  C1192: { qteEmb: 50, qtesupp: 0 },   // Qte To = 300
  C1189: { qteEmb: 10, qtesupp: 0 },   // Qte To = 60
  C1401: { qteEmb: 2, qtesupp: 0 },    // Qte To = 48
  C2001: { qteEmb: 10, qtesupp: 0 },   // Qte To = 720
  C3000: { qteEmb: 2, qtesupp: 0 },    // Qte To = 192
  C3001: { qteEmb: 0, qtesupp: 40 },   // Quantité = --- , +/- = 40 , Qte To = 40
  C3102: { qteEmb: 0, qtesupp: 50 },   // +/- = 50 , Qte To = 50
  C5000: { qteEmb: 2, qtesupp: 0 },    // Qte To = 8
  C8017: { qteEmb: 2, qtesupp: 12 },   // Qte To = 60
  C8018: { qteEmb: 2, qtesupp: 0 },    // Qte To = 48
  C3448: { qteEmb: 0, qtesupp: 80 },   // Quantité = --- , +/- = 80 , Qte To = 80
  F9300: { qteEmb: 1, qtesupp: 0 },    // Qte To = 12
}

// ============================================================================
// BON N° 3 : 26/0180970 du 08/11/2026 (IGONAF& Teraka3 Per & Imasouadan)
// Fidèle à la Capture MS Access F16 Rendus Et Facturation (Chauffeur 256:MOHAMED AMINE AGHDOUM)
// Emballages Départ : 41 / 62 / 0 / 0 / 0 / 8 = 111 (Mnt emballage: 4 440,00 DH)
// ============================================================================
const SEED_26_0180970_QUANTITIES: Record<
  string,
  { qteEmb: number; qtesupp?: number; modifie?: boolean; customPrixC?: number }
> = {
  C103: { qteEmb: 26 },                      // LP SALIM ELO 47CL (26 * 24 = 624, 3.70)
  C1192: { qteEmb: 60, customPrixC: 9.67 },  // LAIT UHT ENTIER SALIM 1L SQUAR (60 * 6 = 360, 9.67)
  C1189: { qteEmb: 40, customPrixC: 5.33 },  // LAIT UHT ENTIER SALIM 1/2L (40 * 6 = 240, 5.33)
  C1267: { qteEmb: 2, customPrixC: 4.34 },   // DANONE MAX FRUITS ROUGES 250G (2 * 42 = 84, 4.34)
  C1286: { qteEmb: 1 },                      // DANONE MAX Pêche 440G (1 * 24 = 24, 5.20)
  C1303: { qteEmb: 1 },                      // DANONE A BOIRE VANILLE 170G (1 * 48 = 48, 3.49)
  C1244: { qteEmb: 3 },                      // P'TIT DANUP FRAISE 130G (3 * 48 = 144, 2.64)
  C1362: { qteEmb: 1 },                      // DANAO PECHE ABRICOT 240ML /C24 (1 * 42 = 42, 3.49)
  C1247: { qteEmb: 6 },                      // DANONE SACHET FRAISE 200G (6 * 52 = 312, 2.20)
  C1401: { qteEmb: 10 },                     // DANONE ASSIRI FRAISE 440G (10 * 24 = 240, 5.20)
  C8019: { qteEmb: 2 },                      // SALIM RAIBI A BOIRE VANILLE 440G (2 * 24 = 48, 5.30)
  C2001: { qteEmb: 18 },                     // JAMILA GRENADINE (18 * 72 = 1296, 2.20)
  C2041: { qteEmb: 2 },                      // JAMILA ELOPAK 440G (2 * 24 = 48, 5.20)
  C2042: { qteEmb: 1 },                      // JAMILA CUP 220G (1 * 40 = 40, 4.34)
  C2043: { qteEmb: 1 },                      // JAMILA MINI 75G (1 * 96 = 96, 1.30)
  C3000: { qteEmb: 10 },                     // DANONE ASSIL BANANE 110G (10 * 96 = 960, 2.20)
  C3001: { qteEmb: 2 },                      // DANONE VELOUTE NATURE 110G (2 * 96 = 192, 2.20)
  C3410: { qteEmb: 5 },                      // DANONE VELOUTE FRAISE 110G (5 * 96 = 480, 2.20)
  C3493: { qteEmb: 1 },                      // DANONE 000% CERISE (1 * 96 = 96, 2.60)
  C3102: { qteEmb: 3 },                      // MOUFID VIT VANILLE 50G (3 * 144 = 432, 0.90)
  C3330: { qteEmb: 2 },                      // ACTIVIA BRASSE CEREALE 110G (2 * 96 = 192, 2.60)
  C3366: { qteEmb: 1, customPrixC: 5.16 },   // ACTIVIA A BOIRE 240G NATU SUCR (1 * 42 = 42, 5.16)
  C3373: { qteEmb: 1 },                      // FRUIT DE MON PAYS FRAISE (1 * 60 = 60, 4.30)
  C6505: { qteEmb: 9 },                      // DANETTE CREME CHOCOLAT (9 * 24 = 216, 2.20)
  C6528: { qteEmb: 9 },                      // DANETTE FLAN N,CARAMEL 80G (9 * 24 = 216, 2.20)
}

function buildSeedCommandeEntete(
  nCommande: string,
  dateCommande: string,
  tournee: T05TourneeItem,
  chauffeur: T04ChauffeurItem,
  vehicule: string,
  qtyMap: Record<string, { qteEmb: number; qtesupp?: number; modifie?: boolean; customPrixC?: number }>,
  overrideTotals?: { mntArt: number; mntArtPVN: number; emb1: number; emb2: number; emb6: number }
): T15CommandeEntete {
  const lignes = T01_ARTICLES_COMMANDE_CATALOG.filter((a) => !a.codeSusp && a.affichcmd)
    .sort((a, b) => a.ord - b.ord)
    .map((art) => {
      const q = qtyMap[art.codeArticle]
      return buildDetailFromCatalogArticle(
        art,
        nCommande,
        tournee.typtrn,
        q?.qteEmb || 0,
        q?.qtesupp || 0,
        Boolean(q?.modifie),
        q?.customPrixC
      )
    })

  const embCalc = calculerEmballagesCommande(lignes)
  const calcMntArt = Number(lignes.reduce((acc, l) => acc + l.chargement, 0).toFixed(2))
  const calcMntPVN = Number(lignes.reduce((acc, l) => acc + l.chargementPVN, 0).toFixed(2))

  return {
    nCommande,
    afacturer: false,
    dateCommande,
    heureEdition: `${dateCommande} 09:34:30`,
    editePar: 'a',
    codeTournee: tournee.codeTournee,
    tourneeLabel: tournee.tournee,
    typtrn: tournee.typtrn,
    codeChauffeur: chauffeur.codeChauffeur,
    vendeurLabel: chauffeur.displayLabel,
    codeVehicule: vehicule,
    codeEmballage1: 'CASIER 24',
    prixEmballage1: 50,
    qteEmballage1: overrideTotals ? overrideTotals.emb1 : embCalc.qteEmballage1,
    codeEmballage2: 'D40 HAUT',
    prixEmballage2: 50,
    qteEmballage2: overrideTotals ? overrideTotals.emb2 : embCalc.qteEmballage2,
    codeEmballage3: 'C.PLF',
    prixEmballage3: 30,
    qteEmballage3: embCalc.qteEmballage3,
    codeEmballage4: 'Casier Tetra',
    prixEmballage4: 50,
    qteEmballage4: embCalc.qteEmballage4,
    codeEmballage5: 'PALETTE EN BOIS',
    prixEmballage5: 150,
    qteEmballage5: embCalc.qteEmballage5,
    codeEmballage6: 'C. A LAIT',
    prixEmballage6: 50,
    qteEmballage6: overrideTotals ? overrideTotals.emb6 : embCalc.qteEmballage6,
    codeEmballage7: 'AUTRE',
    prixEmballage7: 0,
    qteEmballage7: 0,
    qteEmballageR1: 0,
    qteEmballageR2: 0,
    qteEmballageR3: 0,
    qteEmballageR4: 0,
    qteEmballageR5: 0,
    qteEmballageR6: 0,
    qteEmballageR7: 0,
    mntArt: overrideTotals ? overrideTotals.mntArt : calcMntArt,
    mntArtPVN: overrideTotals ? overrideTotals.mntArtPVN : calcMntPVN,
    mntEmb: 0,
    mntCred: 0,
    mntRegle: 0,
    valider: true,
    lignes,
  }
}

export const SEED_T15_COMMANDES_ENTETES: T15CommandeEntete[] = [
  buildSeedCommandeEntete(
    '26/0180970',
    '08/11/2026',
    T05_TOURNEES_CATALOG.find((t) => t.codeTournee === 'N1007') || T05_TOURNEES_CATALOG[0], // IGONAF& Teraka3 Per & Imasouadan
    T04_CHAUFFEURS_CATALOG.find((c) => c.codeChauffeur === '256') || T04_CHAUFFEURS_CATALOG[0], // 256:MOHAMED AMINE AGHDOUM
    '70950B8',
    SEED_26_0180970_QUANTITIES,
    {
      mntArt: 19993.94,
      mntArtPVN: 19993.94,
      emb1: 41,
      emb2: 62,
      emb6: 8,
    }
  ),
  buildSeedCommandeEntete(
    '26/0180931',
    '07/11/2026',
    T05_TOURNEES_CATALOG[0], // AROUIT CENTRE
    T04_CHAUFFEURS_CATALOG[0], // 174:MOUTIA MOHAMED
    '06083-A-76',
    SEED_26_0180931_QUANTITIES,
    {
      mntArt: 45843.72,
      mntArtPVN: 47035.71,
      emb1: 40,
      emb2: 99,
      emb6: 6,
    }
  ),
  buildSeedCommandeEntete(
    '26/0180959',
    '07/11/2026',
    T05_TOURNEES_CATALOG[1], // N1006 : ROUTE 4 KASSITA / AKNOUL
    T04_CHAUFFEURS_CATALOG[1], // 105:SAID KENCHOUR
    '44821-A-50',
    SEED_26_0180959_QUANTITIES,
    {
      mntArt: 6996.30,
      mntArtPVN: 7180.50,
      emb1: 12,
      emb2: 13,
      emb6: 2,
    }
  ),
]

export interface RendusSynthese {
  ecart1: number
  ecart2: number
  ecart3: number
  ecart4: number
  ecart5: number
  ecart6: number
  ecart7: number
  ecatT: number
  ecatv: number
  totalChargement: number
  totalVTotRend: number
  totalRecupVal: number
  montantArticle: number
  montantCredit: number
  netAPayer: number
}

/**
 * Calcul exact des synthèses financières et d'emballages pour le formulaire [F16 Rendus]
 * Fidèle à la requête SQL MS Access :
 * - nz([QteEmballage1])-nz([QteEmballageR1]) AS Ecat1..7
 * - [Ecat1]+[Ecat2]+[Ecat3]+[Ecat4]+[Ecat5]+[Ecat7] AS EcatT
 * - 40 * [EcatT] AS Ecatv
 */
export function calculerRendusSynthese(bon: T15CommandeEntete): RendusSynthese {
  const r1 = (bon.vEmballageR1 ?? 0) + (bon.pEmballageR1 ?? 0) || bon.qteEmballageR1 || 0
  const r2 = (bon.vEmballageR2 ?? 0) + (bon.pEmballageR2 ?? 0) || bon.qteEmballageR2 || 0
  const r3 = (bon.vEmballageR3 ?? 0) + (bon.pEmballageR3 ?? 0) || bon.qteEmballageR3 || 0
  const r4 = (bon.vEmballageR4 ?? 0) + (bon.pEmballageR4 ?? 0) || bon.qteEmballageR4 || 0
  const r5 = (bon.vEmballageR5 ?? 0) + (bon.pEmballageR5 ?? 0) || bon.qteEmballageR5 || 0
  const r6 = (bon.vEmballageR6 ?? 0) + (bon.pEmballageR6 ?? 0) || bon.qteEmballageR6 || 0
  const r7 = (bon.vEmballageR7 ?? 0) + (bon.pEmballageR7 ?? 0) || bon.qteEmballageR7 || 0

  const ecart1 = Math.max(0, (bon.qteEmballage1 || 0) - r1)
  const ecart2 = Math.max(0, (bon.qteEmballage2 || 0) - r2)
  const ecart3 = Math.max(0, (bon.qteEmballage3 || 0) - r3)
  const ecart4 = Math.max(0, (bon.qteEmballage4 || 0) - r4)
  const ecart5 = Math.max(0, (bon.qteEmballage5 || 0) - r5)
  const ecart6 = Math.max(0, (bon.qteEmballage6 || 0) - r6)
  const ecart7 = Math.max(0, (bon.qteEmballage7 || 0) - r7)

  const ecatT = ecart1 + ecart2 + ecart3 + ecart4 + ecart5 + ecart6 + ecart7
  const ecatv = 40 * ecatT

  const totalChargement = Number(
    (bon.lignes || []).reduce((sum, l) => sum + (l.chargement || 0), 0).toFixed(2)
  )
  const totalVTotRend = Number(
    (bon.lignes || []).reduce((sum, l) => sum + (l.vTotRend || 0), 0).toFixed(2)
  )
  const totalRecupVal = Number(
    (bon.lignes || []).reduce((sum, l) => sum + (l.recupVal || 0), 0).toFixed(2)
  )

  const montantArticle = Number((totalChargement - totalVTotRend).toFixed(2))
  const montantCredit = Number((bon.mntCred || 0).toFixed(2))
  const netAPayer = Number((montantArticle + ecatv - montantCredit - (bon.mntRegle || 0)).toFixed(2))

  return {
    ecart1,
    ecart2,
    ecart3,
    ecart4,
    ecart5,
    ecart6,
    ecart7,
    ecatT,
    ecatv,
    totalChargement,
    totalVTotRend,
    totalRecupVal,
    montantArticle,
    montantCredit,
    netAPayer,
  }
}

