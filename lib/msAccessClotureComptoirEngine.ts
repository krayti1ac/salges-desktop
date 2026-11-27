/**
 * ============================================================================
 * MOTEUR MS ACCESS : CLÔTURE TOURNÉE & DÉCHARGE VENDEUR [Comptoir_2030.mdb]
 * ============================================================================
 * Reproduction fidèle selon l'architecture REA (Resources - Events - Agents) :
 * 
 * 1. RESOURCES :
 *    - Articles & Emballages : Quantités en Caisses (صندوق) et Unités (حبة)
 *    - Périmés & Avaries : Quantités Change (شونج)
 *    - Espèces : A PAYé (flouss)
 *    - Carburant : GASOIL (gawoil)
 *    - Échantillons & Dons : SORTIE (sortie / Chargeventes)
 *    - Remises accordées : Remise Clients (farran / khadam)
 *    - Avances journalières : AVANCE (avance)
 *    - Marchandise chargée : FACTURE NADOR (facture) & FACTURE MEKNES (FACTUREMEKNES)
 *    - Solde / Manque vendeur : RESTE / الباقي (suspons / reste1)
 * 
 * 2. EVENTS :
 *    - Clôture Journalière (Commande retour soir)
 *    - Contrôle du taux de change (% change journalier vs pchange seuil vendeur)
 *    - Contrôle de la limite de crédit vendeur (suponsetot vs Credit)
 *    - Synthèse Périodique Vendeur (dialoge ventes periode -> E80 / R_Commandes)
 * 
 * 3. AGENTS :
 *    - Vendeur / Chauffeur (KAMAL FAYAD, ZIDAN MOHAMED, ABDELAILAH BOUKATCHA...)
 *    - Traité par / Caissier (AYOUB FACHROU...)
 *    - Superviseur / Override (Employé 16 / 17 / HICHAM SALTAN)
 * ============================================================================
 */

import { safeLocalStorageSetItem, safeLocalStorageGetItem } from '@/lib/safe-storage'
import { T01_ARTICLES_COMMANDE_CATALOG } from '@/lib/msAccessCommandesTourneesEngine'

export interface ClotureLigneDetail {
  id: string
  order: number
  refProduit: string
  nomProduit: string
  nomProduitAr?: string
  prixUnitaire: number // Prix unitaire en DH (ou centimes)
  unite: number        // Conditionnement : nombre de pièces/unités par caisse
  qteCaisse: number    // صندوق (Nombre de caisses / cartons retournés)
  qteUnite: number     // حبة (Nombre de pièces individuelles retournées)
  qteTotal: number     // عدد (Total pièces = (qteCaisse * unite) + qteUnite)
  change: number       // شونج (Nombre de pièces périmées/avariées échangées)
  remisePct: number    // Remise (%)
  prixTotal: number    // واجب (Valeur totale retournée saine = qteTotal * prixUnitaire)
  prixChange: number   // Valeur totale change = change * prixUnitaire
}

export interface ClotureCommandeEntete {
  numeroCommande: number      // N° comm. (ex: 73406, 73595)
  dateCommande: string        // Date comm. (ex: "28/10/2026")
  codeClient: string          // Code Vendeur (ex: "S01", "5", "12")
  destinataire: string        // Facturé à : Nom du vendeur (ex: "KAMAL FAYAD")
  codeChauf: string           // Code chauffeur
  traitePar: string           // Traité par : (ex: "AYOUB, FACHROU")
  imprimePar?: string         // Imprimé par : (ex: "HICHAM SALTAN")
  numeroEmploye: number       // N° employé connecté (ex: 16 pour superviseur)
  valide: boolean             // VALIDa (Oui/Non)

  // Volet Financier (Décharge Vendeur)
  flouss: number              // A PAYé : Espèces versées par le vendeur
  sousTotala: number          // RECUPERé : Valeur des invendus sains retournés
  tca: number                 // Change : Valeur des périmés échangés
  tauxChangePct: number       // % Taux de change = (tca / facture) * 100
  pchangeAutorise: number     // Seuil autorisé de change pour le vendeur (ex: 2.00%)
  
  sortie: number              // SORTIE : Marchandise offerte / échantillons autorisés
  gawoil: number              // GASOIL : Carburant avec bon
  farran: number              // Remise Clients : Remises accordées
  khadam?: number             // Frais divers / aides
  avance: number              // AVANCE : Avance accordée le matin (pour gasoil/route)
  avanceDetail?: string       // Motif avance (ex: "police", "frais")
  
  totalDecharge: number       // TOTAL : Total décharge = Recup + Change + A Payé + Sortie + Gasoil + Remise + Avance
  factureNador: number        // FACTURE NADOR : Valeur chargée au dépôt Nador
  factureMeknes: number       // FACTURE MEKNES : Valeur chargée directement usine/fournisseur
  reste: number               // RESTE / الباقي : Déficit/Écart = TOTAL - FACTURE NADOR - FACTURE MEKNES
  
  creditLimite: number        // Seuil limite de crédit autorisé pour le vendeur
  totalDettes: number         // Cumul des dettes précédentes

  lignes: ClotureLigneDetail[]
}

export const CLOTURE_COMPTOIR_STORAGE_KEY = 'salges_cloture_comptoir_2030_records'

/**
 * Calcul dynamique des totaux d'une ligne de détail
 */
export function recalculerLigneCloture(ligne: ClotureLigneDetail): ClotureLigneDetail {
  const unite = Math.max(1, Number(ligne.unite) || 1)
  const qteCaisse = Math.max(0, Number(ligne.qteCaisse) || 0)
  const qteUnite = Math.max(0, Number(ligne.qteUnite) || 0)
  const change = Math.max(0, Number(ligne.change) || 0)
  const prix = Math.max(0, Number(ligne.prixUnitaire) || 0)
  const remise = Math.max(0, Number(ligne.remisePct) || 0)

  // Formule officielle MS Access :
  // quantitétotal = nz([Quantité]) + nz([Quantité_unité]*[unité])
  // Note : en Access "Quantité" = caisses, "Quantité_unité" = pièces ou inversement selon les bases
  // Dans notre standard REA clair : Total pièces = (Caisses * Unités_par_caisse) + Unités
  const qteTotal = qteCaisse * unite + qteUnite

  // PrixTotal = CCur([Prix unitaire] * [quantitétotal] * (1 - [Remise])/100)
  const brutSain = qteTotal * prix * (1 - remise / 100)
  const prixTotal = Math.round(brutSain)

  // PrixChange = CCur(nz([change] * [Prix unitaire]))
  const prixChange = Math.round(change * prix)

  return {
    ...ligne,
    qteTotal,
    prixTotal,
    prixChange,
  }
}

/**
 * Calcul dynamique des totaux de l'entête (CalcTot_Click officiel)
 */
export function recalculerEnteteCloture(entete: ClotureCommandeEntete): ClotureCommandeEntete {
  const lignesCalculees = entete.lignes.map(recalculerLigneCloture)

  // RenduT = Sum(PrixTotal)
  const sousTotala = lignesCalculees.reduce((acc, l) => acc + (l.prixTotal || 0), 0)

  // changeT = Sum(PrixChange)
  const tca = lignesCalculees.reduce((acc, l) => acc + (l.prixChange || 0), 0)

  const flouss = Number(entete.flouss) || 0
  const sortie = Number(entete.sortie) || 0
  const gawoil = Number(entete.gawoil) || 0
  const farran = Number(entete.farran) || 0
  const khadam = Number(entete.khadam) || 0
  const avance = Number(entete.avance) || 0
  const factureNador = Number(entete.factureNador) || 0
  const factureMeknes = Number(entete.factureMeknes) || 0

  // TOTAL = RenduT + changeT + flouss + khadam + sortie + gawoil + farran + AVANCE
  const totalDecharge = sousTotala + tca + flouss + khadam + sortie + gawoil + farran + avance

  // RESTE (suspons) = TOTAL - facture - FACTUREMEKNES
  const reste = totalDecharge - factureNador - factureMeknes

  // Taux de change %
  const tauxChangePct =
    factureNador > 0 ? Number(((tca / factureNador) * 100).toFixed(2)) : 0

  return {
    ...entete,
    lignes: lignesCalculees,
    sousTotala,
    tca,
    tauxChangePct,
    totalDecharge,
    reste,
  }
}

/**
 * Données réelles de démonstration (Issues des captures d'écran fournies)
 */
export const SEED_CLOTURE_RECORDS: ClotureCommandeEntete[] = [
  // 1. Bon 73406 (Capture 1 : KAMAL FAYAD)
  recalculerEnteteCloture({
    numeroCommande: 73406,
    dateCommande: '28/10/2026',
    codeClient: 'S01',
    destinataire: 'KAMAL FAYAD',
    codeChauf: 'CH01',
    traitePar: 'AYOUB, FACHROU',
    imprimePar: 'HICHAM SALTAN',
    numeroEmploye: 16,
    valide: true,
    flouss: 2972000,
    sousTotala: 714238,
    tca: 40815,
    tauxChangePct: 1.36,
    pchangeAutorise: 2.0,
    sortie: 0,
    gawoil: 0,
    farran: 3350,
    avance: 0,
    totalDecharge: 3730402,
    factureNador: 3748604,
    factureMeknes: 0,
    reste: -18202,
    creditLimite: 50000,
    totalDettes: 18202,
    lignes: [
      {
        id: 'L01',
        order: 1,
        refProduit: 'C1031',
        nomProduit: 'LP SALIM ELO 47CL',
        nomProduitAr: 'حليب طري',
        prixUnitaire: 370,
        unite: 20,
        qteCaisse: 0,
        qteUnite: 0,
        qteTotal: 0,
        change: 3,
        remisePct: 0,
        prixTotal: 0,
        prixChange: 1110,
      },
      {
        id: 'L02',
        order: 2,
        refProduit: 'C1032',
        nomProduit: 'SALIM UHT ENTIER 1L',
        nomProduitAr: 'سليم كبير',
        prixUnitaire: 967,
        unite: 12,
        qteCaisse: 38,
        qteUnite: 2,
        qteTotal: 458,
        change: 2,
        remisePct: 0,
        prixTotal: 220400,
        prixChange: 1934,
      },
      {
        id: 'L03',
        order: 3,
        refProduit: 'C1033',
        nomProduit: 'SALIM UHT ENTIER 1/2L',
        nomProduitAr: 'سليم صغير',
        prixUnitaire: 533,
        unite: 24,
        qteCaisse: 0,
        qteUnite: 0,
        qteTotal: 0,
        change: 6,
        remisePct: 0,
        prixTotal: 0,
        prixChange: 3198,
      },
      {
        id: 'L04',
        order: 4,
        refProduit: 'C1040',
        nomProduit: 'DANONE MAX 250G',
        nomProduitAr: 'ماكس',
        prixUnitaire: 434,
        unite: 16,
        qteCaisse: 0,
        qteUnite: 0,
        qteTotal: 0,
        change: 5,
        remisePct: 0,
        prixTotal: 0,
        prixChange: 2170,
      },
      {
        id: 'L05',
        order: 5,
        refProduit: 'C1041',
        nomProduit: 'DANONE MAX 440G',
        nomProduitAr: 'دانون ماكس',
        prixUnitaire: 520,
        unite: 24,
        qteCaisse: 1,
        qteUnite: 16,
        qteTotal: 40,
        change: 0,
        remisePct: 0,
        prixTotal: 20784,
        prixChange: 0,
      },
      {
        id: 'L06',
        order: 6,
        refProduit: 'C1042',
        nomProduit: 'DANUP BUBBLES',
        nomProduitAr: 'دانون بوبلز',
        prixUnitaire: 694,
        unite: 12,
        qteCaisse: 0,
        qteUnite: 9,
        qteTotal: 9,
        change: 0,
        remisePct: 0,
        prixTotal: 6242,
        prixChange: 0,
      },
      {
        id: 'L07',
        order: 7,
        refProduit: 'C1043',
        nomProduit: "DAN'UP 170g",
        nomProduitAr: 'دان يوب',
        prixUnitaire: 349,
        unite: 24,
        qteCaisse: 0,
        qteUnite: 16,
        qteTotal: 16,
        change: 1,
        remisePct: 0,
        prixTotal: 5577,
        prixChange: 349,
      },
      {
        id: 'L08',
        order: 8,
        refProduit: 'C1044',
        nomProduit: 'ACTIMEL 100G',
        nomProduitAr: 'اكتيميل',
        prixUnitaire: 303,
        unite: 24,
        qteCaisse: 0,
        qteUnite: 29,
        qteTotal: 29,
        change: 1,
        remisePct: 0,
        prixTotal: 8797,
        prixChange: 303,
      },
      {
        id: 'L09',
        order: 9,
        refProduit: 'C1045',
        nomProduit: 'DANAO 240 ml',
        nomProduitAr: 'داناو كبير',
        prixUnitaire: 349,
        unite: 24,
        qteCaisse: 0,
        qteUnite: 0,
        qteTotal: 0,
        change: 2,
        remisePct: 0,
        prixTotal: 0,
        prixChange: 698,
      },
      {
        id: 'L10',
        order: 10,
        refProduit: 'C1046',
        nomProduit: 'ASSIRI SACHET 200G',
        nomProduitAr: 'عصيري ساشي',
        prixUnitaire: 220,
        unite: 30,
        qteCaisse: 0,
        qteUnite: 0,
        qteTotal: 0,
        change: 2,
        remisePct: 0,
        prixTotal: 0,
        prixChange: 440,
      },
      {
        id: 'L11',
        order: 11,
        refProduit: 'C1047',
        nomProduit: 'ASSIRI TERTA 440G',
        nomProduitAr: 'عصيري تيترا',
        prixUnitaire: 520,
        unite: 24,
        qteCaisse: 4,
        qteUnite: 19,
        qteTotal: 115,
        change: 4,
        remisePct: 0,
        prixTotal: 59754,
        prixChange: 2080,
      },
      {
        id: 'L12',
        order: 12,
        refProduit: 'C1048',
        nomProduit: 'JAMILA GRENADINE',
        nomProduitAr: 'جميلة رمان',
        prixUnitaire: 220,
        unite: 72,
        qteCaisse: 1,
        qteUnite: 66,
        qteTotal: 138,
        change: 7,
        remisePct: 0,
        prixTotal: 30360,
        prixChange: 1540,
      },
      {
        id: 'L13',
        order: 13,
        refProduit: 'C1049',
        nomProduit: 'DANONE ASSIL 110G',
        nomProduitAr: 'دانون أصيل',
        prixUnitaire: 220,
        unite: 96,
        qteCaisse: 4,
        qteUnite: 4,
        qteTotal: 388,
        change: 42,
        remisePct: 0,
        prixTotal: 85360,
        prixChange: 9240,
      },
      {
        id: 'L14',
        order: 14,
        refProduit: 'C1050',
        nomProduit: 'DANONE VELOUTE 110G',
        nomProduitAr: 'دانون فيلوتي',
        prixUnitaire: 220,
        unite: 96,
        qteCaisse: 2,
        qteUnite: 3,
        qteTotal: 195,
        change: 0,
        remisePct: 0,
        prixTotal: 42900,
        prixChange: 0,
      },
      {
        id: 'L15',
        order: 15,
        refProduit: 'C1051',
        nomProduit: 'DANONE 00% 105G',
        nomProduitAr: 'دانون خالي الدسم',
        prixUnitaire: 260,
        unite: 40,
        qteCaisse: 0,
        qteUnite: 40,
        qteTotal: 40,
        change: 0,
        remisePct: 0,
        prixTotal: 10400,
        prixChange: 0,
      },
      {
        id: 'L16',
        order: 16,
        refProduit: 'C1052',
        nomProduit: 'MOUFID VIT 50G',
        nomProduitAr: 'مفيد',
        prixUnitaire: 90,
        unite: 144,
        qteCaisse: 1,
        qteUnite: 132,
        qteTotal: 276,
        change: 3,
        remisePct: 0,
        prixTotal: 24840,
        prixChange: 270,
      },
      {
        id: 'L17',
        order: 17,
        refProduit: 'C1053',
        nomProduit: 'FRUIT DE MON PAYS',
        nomProduitAr: 'فواكه بلادي',
        prixUnitaire: 430,
        unite: 24,
        qteCaisse: 0,
        qteUnite: 48,
        qteTotal: 48,
        change: 2,
        remisePct: 0,
        prixTotal: 20640,
        prixChange: 860,
      },
    ],
  }),

  // 2. Bon 73595 (Capture 2 : ZIDAN MOHAMED)
  recalculerEnteteCloture({
    numeroCommande: 73595,
    dateCommande: '11/11/2026',
    codeClient: 'S02',
    destinataire: 'ZIDAN MOHAMED',
    codeChauf: 'CH02',
    traitePar: 'FACHROU AYOUB',
    imprimePar: 'HICHAM SALTAN',
    numeroEmploye: 16,
    valide: true,
    flouss: 3013048,
    sousTotala: 475686,
    tca: 59839,
    tauxChangePct: 1.99,
    pchangeAutorise: 2.0,
    sortie: 0,
    gawoil: 0,
    farran: 0,
    avance: 0,
    totalDecharge: 3538725,
    factureNador: 3548573,
    factureMeknes: 0,
    reste: -9848,
    creditLimite: 40000,
    totalDettes: 9848,
    lignes: [
      {
        id: 'LZ01',
        order: 1,
        refProduit: 'C1031',
        nomProduit: 'LP SALIM ELO 47CL',
        nomProduitAr: 'حليب طري',
        prixUnitaire: 370,
        unite: 20,
        qteCaisse: 0,
        qteUnite: 5,
        qteTotal: 5,
        change: 0,
        remisePct: 0,
        prixTotal: 1850,
        prixChange: 0,
      },
      {
        id: 'LZ02',
        order: 2,
        refProduit: 'C1040',
        nomProduit: 'DANONE MAX 250G',
        nomProduitAr: 'ماكس 250',
        prixUnitaire: 434,
        unite: 42,
        qteCaisse: 1,
        qteUnite: 6,
        qteTotal: 48,
        change: 0,
        remisePct: 0,
        prixTotal: 20820,
        prixChange: 0,
      },
      {
        id: 'LZ03',
        order: 3,
        refProduit: 'C1041',
        nomProduit: 'DANONE MAX 440G',
        nomProduitAr: 'ماكس 440',
        prixUnitaire: 520,
        unite: 24,
        qteCaisse: 1,
        qteUnite: 0,
        qteTotal: 24,
        change: 0,
        remisePct: 0,
        prixTotal: 12470,
        prixChange: 0,
      },
      {
        id: 'LZ04',
        order: 4,
        refProduit: 'C1044',
        nomProduit: 'ACTIMEL 100G',
        nomProduitAr: 'اكتيميل',
        prixUnitaire: 303,
        unite: 24,
        qteCaisse: 1,
        qteUnite: 0,
        qteTotal: 24,
        change: 0,
        remisePct: 0,
        prixTotal: 32760,
        prixChange: 0,
      },
      {
        id: 'LZ05',
        order: 5,
        refProduit: 'C1045',
        nomProduit: 'DANAO 240 ml',
        nomProduitAr: 'داناو كبير',
        prixUnitaire: 349,
        unite: 12,
        qteCaisse: 0,
        qteUnite: 12,
        qteTotal: 12,
        change: 6,
        remisePct: 0,
        prixTotal: 4183,
        prixChange: 2094,
      },
      {
        id: 'LZ06',
        order: 6,
        refProduit: 'C1047',
        nomProduit: 'ASSIRI TERTA 440G',
        nomProduitAr: 'عصيري تيترا',
        prixUnitaire: 520,
        unite: 24,
        qteCaisse: 3,
        qteUnite: 14,
        qteTotal: 86,
        change: 9,
        remisePct: 0,
        prixTotal: 44686,
        prixChange: 4680,
      },
      {
        id: 'LZ07',
        order: 7,
        refProduit: 'C1048',
        nomProduit: 'JAMILA GRENADINE',
        nomProduitAr: 'جميلة رمان',
        prixUnitaire: 220,
        unite: 72,
        qteCaisse: 4,
        qteUnite: 9,
        qteTotal: 297,
        change: 6,
        remisePct: 0,
        prixTotal: 65340,
        prixChange: 1320,
      },
      {
        id: 'LZ08',
        order: 8,
        refProduit: 'C1049',
        nomProduit: 'DANONE ASSIL 110G',
        nomProduitAr: 'دانون أصيل',
        prixUnitaire: 220,
        unite: 96,
        qteCaisse: 2,
        qteUnite: 28,
        qteTotal: 220,
        change: 0,
        remisePct: 0,
        prixTotal: 48400,
        prixChange: 0,
      },
      {
        id: 'LZ09',
        order: 9,
        refProduit: 'C1052',
        nomProduit: 'MOUFID VIT 50G',
        nomProduitAr: 'مفيد',
        prixUnitaire: 90,
        unite: 144,
        qteCaisse: 0,
        qteUnite: 74,
        qteTotal: 74,
        change: 42,
        remisePct: 0,
        prixTotal: 6660,
        prixChange: 3780,
      },
      {
        id: 'LZ10',
        order: 10,
        refProduit: 'C1054',
        nomProduit: 'DANETTE CREME CH',
        nomProduitAr: 'دانيت كرام شوكولا',
        prixUnitaire: 220,
        unite: 24,
        qteCaisse: 0,
        qteUnite: 24,
        qteTotal: 24,
        change: 8,
        remisePct: 0,
        prixTotal: 5280,
        prixChange: 1760,
      },
      {
        id: 'LZ11',
        order: 11,
        refProduit: 'C1055',
        nomProduit: 'JEBLI',
        nomProduitAr: 'جبلي',
        prixUnitaire: 1300,
        unite: 12,
        qteCaisse: 0,
        qteUnite: 5,
        qteTotal: 5,
        change: 15,
        remisePct: 0,
        prixTotal: 6500,
        prixChange: 19500,
      },
    ],
  }),

  // 3. Série historique pour ABDELAILAH BOUKATCHA (Capture 4 : Du 01/11/2026 au 11/11/2026)
  recalculerEnteteCloture({
    numeroCommande: 73440,
    dateCommande: '01/11/2026',
    codeClient: 'S03',
    destinataire: 'ABDELAILAH BOUKATCHA',
    codeChauf: 'CH03',
    traitePar: 'AYOUB, FACHROU',
    imprimePar: 'HICHAM SALTAN',
    numeroEmploye: 16,
    valide: true,
    flouss: 3100000,
    sousTotala: 420000,
    tca: 30100,
    tauxChangePct: 0.86,
    pchangeAutorise: 2.0,
    sortie: 0,
    gawoil: 0,
    farran: 0,
    avance: 0,
    totalDecharge: 3550100,
    factureNador: 3533773,
    factureMeknes: 0,
    reste: 16327, // Écart positif
    creditLimite: 50000,
    totalDettes: 0,
    lignes: [],
  }),

  recalculerEnteteCloture({
    numeroCommande: 73456,
    dateCommande: '02/11/2026',
    codeClient: 'S03',
    destinataire: 'ABDELAILAH BOUKATCHA',
    codeChauf: 'CH03',
    traitePar: 'AYOUB, FACHROU',
    imprimePar: 'HICHAM SALTAN',
    numeroEmploye: 16,
    valide: true,
    flouss: 2890000,
    sousTotala: 540000,
    tca: 45200,
    tauxChangePct: 1.32,
    pchangeAutorise: 2.0,
    sortie: 0,
    gawoil: 0,
    farran: 0,
    avance: 0,
    totalDecharge: 3475200,
    factureNador: 3482581,
    factureMeknes: 0,
    reste: -7381, // Écart négatif
    creditLimite: 50000,
    totalDettes: 7381,
    lignes: [],
  }),

  recalculerEnteteCloture({
    numeroCommande: 73471,
    dateCommande: '03/11/2026',
    codeClient: 'S03',
    destinataire: 'ABDELAILAH BOUKATCHA',
    codeChauf: 'CH03',
    traitePar: 'AYOUB, FACHROU',
    imprimePar: 'HICHAM SALTAN',
    numeroEmploye: 16,
    valide: true,
    flouss: 2950000,
    sousTotala: 480000,
    tca: 29800,
    tauxChangePct: 0.87,
    pchangeAutorise: 2.0,
    sortie: 0,
    gawoil: 110000, // Mazot
    farran: 0,
    avance: 0,
    totalDecharge: 3569800,
    factureNador: 3566536,
    factureMeknes: 0,
    reste: 3264,
    creditLimite: 50000,
    totalDettes: 0,
    lignes: [],
  }),

  recalculerEnteteCloture({
    numeroCommande: 73487,
    dateCommande: '04/11/2026',
    codeClient: 'S03',
    destinataire: 'ABDELAILAH BOUKATCHA',
    codeChauf: 'CH03',
    traitePar: 'AYOUB, FACHROU',
    imprimePar: 'HICHAM SALTAN',
    numeroEmploye: 16,
    valide: true,
    flouss: 3050000,
    sousTotala: 410000,
    tca: 58400,
    tauxChangePct: 1.69,
    pchangeAutorise: 2.0,
    sortie: 2500, // الخروج
    gawoil: 0,
    farran: 0,
    avance: 0,
    avanceDetail: 'police',
    totalDecharge: 3520900,
    factureNador: 3513402,
    factureMeknes: 0,
    reste: 7498,
    creditLimite: 50000,
    totalDettes: 0,
    lignes: [],
  }),

  recalculerEnteteCloture({
    numeroCommande: 73504,
    dateCommande: '05/11/2026',
    codeClient: 'S03',
    destinataire: 'ABDELAILAH BOUKATCHA',
    codeChauf: 'CH03',
    traitePar: 'AYOUB, FACHROU',
    imprimePar: 'HICHAM SALTAN',
    numeroEmploye: 16,
    valide: true,
    flouss: 2850000,
    sousTotala: 590000,
    tca: 36900,
    tauxChangePct: 1.07,
    pchangeAutorise: 2.0,
    sortie: 0,
    gawoil: 0,
    farran: 2780, // روميز الكليان
    avance: 0,
    totalDecharge: 3479680,
    factureNador: 3494441,
    factureMeknes: 0,
    reste: -14761,
    creditLimite: 50000,
    totalDettes: 14761,
    lignes: [],
  }),

  recalculerEnteteCloture({
    numeroCommande: 73524,
    dateCommande: '07/11/2026',
    codeClient: 'S03',
    destinataire: 'ABDELAILAH BOUKATCHA',
    codeChauf: 'CH03',
    traitePar: 'AYOUB, FACHROU',
    imprimePar: 'HICHAM SALTAN',
    numeroEmploye: 16,
    valide: true,
    flouss: 3200000,
    sousTotala: 380000,
    tca: 38900,
    tauxChangePct: 1.09,
    pchangeAutorise: 2.0,
    sortie: 0,
    gawoil: 0,
    farran: 0,
    avance: 0,
    totalDecharge: 3618900,
    factureNador: 3596764,
    factureMeknes: 0,
    reste: 22136,
    creditLimite: 50000,
    totalDettes: 0,
    lignes: [],
  }),

  recalculerEnteteCloture({
    numeroCommande: 73535,
    dateCommande: '08/11/2026',
    codeClient: 'S03',
    destinataire: 'ABDELAILAH BOUKATCHA',
    codeChauf: 'CH03',
    traitePar: 'AYOUB, FACHROU',
    imprimePar: 'HICHAM SALTAN',
    numeroEmploye: 16,
    valide: true,
    flouss: 2920000,
    sousTotala: 510000,
    tca: 41200,
    tauxChangePct: 1.19,
    pchangeAutorise: 2.0,
    sortie: 0,
    gawoil: 0,
    farran: 1990,
    avance: 0,
    totalDecharge: 3473190,
    factureNador: 3485748,
    factureMeknes: 0,
    reste: -12558,
    creditLimite: 50000,
    totalDettes: 12558,
    lignes: [],
  }),

  recalculerEnteteCloture({
    numeroCommande: 73552,
    dateCommande: '09/11/2026',
    codeClient: 'S03',
    destinataire: 'ABDELAILAH BOUKATCHA',
    codeChauf: 'CH03',
    traitePar: 'AYOUB, FACHROU',
    imprimePar: 'HICHAM SALTAN',
    numeroEmploye: 16,
    valide: true,
    flouss: 3010000,
    sousTotala: 470000,
    tca: 42900,
    tauxChangePct: 1.23,
    pchangeAutorise: 2.0,
    sortie: 0,
    gawoil: 0,
    farran: 0,
    avance: 0,
    totalDecharge: 3522900,
    factureNador: 3516760,
    factureMeknes: 0,
    reste: 6140,
    creditLimite: 50000,
    totalDettes: 0,
    lignes: [],
  }),

  recalculerEnteteCloture({
    numeroCommande: 73568,
    dateCommande: '10/11/2026',
    codeClient: 'S03',
    destinataire: 'ABDELAILAH BOUKATCHA',
    codeChauf: 'CH03',
    traitePar: 'AYOUB, FACHROU',
    imprimePar: 'HICHAM SALTAN',
    numeroEmploye: 16,
    valide: true,
    flouss: 2880000,
    sousTotala: 530000,
    tca: 44100,
    tauxChangePct: 1.27,
    pchangeAutorise: 2.0,
    sortie: 2500,
    gawoil: 0,
    farran: 0,
    avance: 0,
    totalDecharge: 3456600,
    factureNador: 3466262,
    factureMeknes: 0,
    reste: -9662,
    creditLimite: 50000,
    totalDettes: 9662,
    lignes: [],
  }),

  recalculerEnteteCloture({
    numeroCommande: 73582,
    dateCommande: '11/11/2026',
    codeClient: 'S03',
    destinataire: 'ABDELAILAH BOUKATCHA',
    codeChauf: 'CH03',
    traitePar: 'AYOUB, FACHROU',
    imprimePar: 'HICHAM SALTAN',
    numeroEmploye: 16,
    valide: true,
    flouss: 2990000,
    sousTotala: 460000,
    tca: 57900,
    tauxChangePct: 1.67,
    pchangeAutorise: 2.0,
    sortie: 0,
    gawoil: 0,
    farran: 0,
    avance: 0,
    totalDecharge: 3507900,
    factureNador: 3511199,
    factureMeknes: 0,
    reste: -3299,
    creditLimite: 50000,
    totalDettes: 3299,
    lignes: [],
  }),
]

/**
 * Chargement et sauvegarde dans localStorage
 */
export function loadClotureRecordsFromStorage(): ClotureCommandeEntete[] {
  if (typeof window === 'undefined') return SEED_CLOTURE_RECORDS
  const stored = safeLocalStorageGetItem(CLOTURE_COMPTOIR_STORAGE_KEY)
  if (!stored) {
    saveClotureRecordsToStorage(SEED_CLOTURE_RECORDS)
    return SEED_CLOTURE_RECORDS
  }
  try {
    const parsed = JSON.parse(stored)
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEED_CLOTURE_RECORDS
  } catch {
    return SEED_CLOTURE_RECORDS
  }
}

export function saveClotureRecordsToStorage(records: ClotureCommandeEntete[]): void {
  if (typeof window === 'undefined') return
  safeLocalStorageSetItem(CLOTURE_COMPTOIR_STORAGE_KEY, JSON.stringify(records))
}

/**
 * ============================================================================
 * EXÉCUTION DU RAPPORT PÉRIODIQUE DES DÉCHARGES & MANQUES VENDEURS (CAPTURE 4)
 * ============================================================================
 */
export interface SyntheseVendeurLigne {
  numeroCommande: number
  dateCommande: string
  jourSemaine: string // "dim", "lun", "mar", "mer", "jeu", "sam"
  dateAffichee: string // "dim 01/11"
  semaine: number // DatePart("ww", [Date], 7)
  porChange: number // % Change
  gazoil: number // مازوط
  reste: number // الباقي (reste1)
  sortie: number // الخروج
  remiseClients: number // روميز الكليان
  afkir: number
  afkirNagass: number
  autre: number
  detailAvance: string
}

export interface SyntheseVendeurPeriodeResult {
  vendeurCode: string
  vendeurNom: string
  pchangeSeuil: number // ex: 2.00%
  dateDebut: string
  dateFin: string
  lignes: SyntheseVendeurLigne[]
  groupesSemaines: {
    semaine: number
    lignes: SyntheseVendeurLigne[]
  }[]
  totaux: {
    nombreCommandes: number
    totalGazoil: number
    moyenGazoil: number
    totalReste: number
    moyenReste: number
    totalSortie: number
    moyenSortie: number
    totalRemise: number
    moyenRemise: number
    totalAfkir: number
    moyenAfkir: number
    totalAfkirNagass: number
    moyenAfkirNagass: number
    totalAutre: number
    moyenAutre: number
  }
}

function parseDateFR(dStr: string): Date {
  if (!dStr) return new Date()
  const clean = dStr.replace(/-/g, '/')
  const parts = clean.split('/')
  if (parts.length === 3) {
    return new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10))
  }
  return new Date(dStr)
}

function getWeekNumber(d: Date): number {
  const date = new Date(d.getTime())
  date.setHours(0, 0, 0, 0)
  date.setDate(date.getDate() + 3 - ((date.getDay() + 6) % 7))
  const week1 = new Date(date.getFullYear(), 0, 4)
  return 1 + Math.round(((date.getTime() - week1.getTime()) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7)
}

const JOURS_COURTS = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam']

/**
 * Exécute la requête officielle de synthèse périodique d'un vendeur
 */
export function executeSyntheseVendeurPeriodeQuery(params: {
  codeVendeur?: string
  dateDebut: string // ex: "01-11-2026" ou "01/11/2026"
  dateFin: string   // ex: "12-11-2026" ou "12/11/2026"
}): SyntheseVendeurPeriodeResult {
  const records = loadClotureRecordsFromStorage()
  const dStart = parseDateFR(params.dateDebut)
  const dEnd = parseDateFR(params.dateFin)

  // Filtrer les enregistrements par date et par vendeur (si précisé)
  const filtered = records.filter((rec) => {
    if (params.codeVendeur && params.codeVendeur !== 'TOUS') {
      if (rec.codeClient !== params.codeVendeur && rec.destinataire !== params.codeVendeur) {
        return false
      }
    }
    const dRec = parseDateFR(rec.dateCommande)
    return dRec >= dStart && dRec <= dEnd
  })

  // Trier par date croissante
  filtered.sort((a, b) => parseDateFR(a.dateCommande).getTime() - parseDateFR(b.dateCommande).getTime())

  const vendeurNom =
    filtered[0]?.destinataire || (params.codeVendeur ? `Vendeur ${params.codeVendeur}` : 'TOUS LES VENDEURS')
  const pchangeSeuil = filtered[0]?.pchangeAutorise || 2.0

  const lignes: SyntheseVendeurLigne[] = filtered.map((rec) => {
    const dObj = parseDateFR(rec.dateCommande)
    const jNom = JOURS_COURTS[dObj.getDay()]
    const jj = String(dObj.getDate()).padStart(2, '0')
    const mm = String(dObj.getMonth() + 1).padStart(2, '0')
    const semaine = getWeekNumber(dObj)

    const isAfkir = rec.codeClient === '5'
    const isSpecial9 = rec.codeClient === '9'

    return {
      numeroCommande: rec.numeroCommande,
      dateCommande: rec.dateCommande,
      jourSemaine: jNom,
      dateAffichee: `${jNom} ${jj}/${mm}`,
      semaine,
      porChange: rec.tauxChangePct,
      gazoil: rec.gawoil,
      reste: rec.reste,
      sortie: rec.sortie,
      remiseClients: rec.farran,
      afkir: isAfkir ? rec.avance : 0,
      afkirNagass: isAfkir ? Math.trunc(rec.reste) : 0,
      autre: !isAfkir ? rec.avance : 0,
      detailAvance: rec.avanceDetail || '',
    }
  })

  // Regroupement par semaine (comme dans la capture Access)
  const groupesMap = new Map<number, SyntheseVendeurLigne[]>()
  lignes.forEach((l) => {
    if (!groupesMap.has(l.semaine)) {
      groupesMap.set(l.semaine, [])
    }
    groupesMap.get(l.semaine)!.push(l)
  })

  const groupesSemaines = Array.from(groupesMap.entries()).map(([semaine, lgs]) => ({
    semaine,
    lignes: lgs,
  }))

  const n = Math.max(1, lignes.length)
  const totalGazoil = lignes.reduce((s, l) => s + l.gazoil, 0)
  const totalReste = lignes.reduce((s, l) => s + l.reste, 0)
  const totalSortie = lignes.reduce((s, l) => s + l.sortie, 0)
  const totalRemise = lignes.reduce((s, l) => s + l.remiseClients, 0)
  const totalAfkir = lignes.reduce((s, l) => s + l.afkir, 0)
  const totalAfkirNagass = lignes.reduce((s, l) => s + l.afkirNagass, 0)
  const totalAutre = lignes.reduce((s, l) => s + l.autre, 0)

  return {
    vendeurCode: params.codeVendeur || 'TOUS',
    vendeurNom,
    pchangeSeuil,
    dateDebut: params.dateDebut,
    dateFin: params.dateFin,
    lignes,
    groupesSemaines,
    totaux: {
      nombreCommandes: lignes.length,
      totalGazoil,
      moyenGazoil: Math.round(totalGazoil / n),
      totalReste,
      moyenReste: Math.round(totalReste / n),
      totalSortie,
      moyenSortie: Math.round(totalSortie / n),
      totalRemise,
      moyenRemise: Math.round(totalRemise / n),
      totalAfkir,
      moyenAfkir: Math.round(totalAfkir / n),
      totalAfkirNagass,
      moyenAfkirNagass: Math.round(totalAfkirNagass / n),
      totalAutre,
      moyenAutre: Math.round(totalAutre / n),
    },
  }
}

/**
 * Fonctions de conversion monétaire :
 * La base Access originale Comptoir_2030.mdb et SEED_CLOTURE_RECORDS stockent les montants en CENTIMES.
 * Ces utilitaires permettent la conversion directe avec le système SALGES moderne qui opère en DIRHAMS (DH).
 */
export function centimesToDH(centimes: number): number {
  if (!centimes || isNaN(centimes)) return 0
  return Number((centimes / 100).toFixed(2))
}

export function dhToCentimes(dh: number): number {
  if (!dh || isNaN(dh)) return 0
  return Math.round(dh * 100)
}


