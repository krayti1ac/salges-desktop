import type {
  AchatPrixVenteSummary,
  ComparatifReceptionsSummary,
  EtatReceptionsMntSummary,
  JetesAgenceUsineRow,
  JetesAgenceUsineSummary,
  JournalAchatsRow,
  JournalAchatsSummary,
  MvtEmballagesChauffeurSummary,
  RecapArticleRow,
  RecapEmballagesSummary,
  RecapFamilleRow,
  RecapManquantsSummary,
  ReceptionParMoisRegroupement,
  ReceptionParMoisSummary,
} from '@/lib/msAccessRecapReceptionsEngine'
import { formatDate } from '@/lib/utils'

export type RecapReportType =
  | 'article'
  | 'famille'
  | 'gamme'
  | 'journal_achats'
  | 'etat_receptions'
  | 'comparatif'
  | 'jetes_agence_usine'
  | 'manquants'
  | 'achat_prix_vente'
  | 'reception_mois'
  | 'mvt_emballages'

export type ViewStateMode = 'split' | 'preview' | 'form'

export type PeriodPresetId = 'ref' | 'nov26' | 'oct26' | 'year26'

export interface F32ReportMetaBase {
  id: RecapReportType
  title: string
  printTitle: string
  shortLabel: string
  subtitle: string
  description: string
  codeBadge: string
  accentGradient: string
  activeCardClass: string
  activeBadgeClass: string
}

export interface F32TotalsArticle {
  commande: number
  rRecup: number
  rTech: number
  rComer: number
  totJetes: number
  vNet: number
  valeur: number
  vR: number
  manquants: number
}

export interface F32GammeSubtotal {
  rec: number
  rend: number
  pct: number
}

export interface F32AnomalieRendu {
  famille: string
  pct: number
  valeur: number
}

export interface MvtColAbbrMap {
  c24: string
  d40: string
  cplf: string
  tetra: string
  palette: string
  cLait: string
}

export const REPORT_CATEGORIES: { label: string; items: RecapReportType[] }[] = [
  {
    label: '1. Contrôle des Rendus & Réceptions',
    items: ['article', 'famille', 'etat_receptions', 'journal_achats'],
  },
  {
    label: '2. Marges, Comparatifs & 12 Mois',
    items: ['achat_prix_vente', 'reception_mois', 'comparatif'],
  },
  {
    label: '3. Écarts Usine & Emballages',
    items: ['jetes_agence_usine', 'mvt_emballages', 'manquants'],
  },
]

export const MONTH_NAMES = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
] as const

export const MONTH_SHORT_LABELS = [
  'Jan',
  'Fév',
  'Mar',
  'Avr',
  'Mai',
  'Juin',
  'Juil',
  'Août',
  'Sep',
  'Oct',
  'Nov',
  'Déc',
] as const

export const REPORT_META_BASE: Record<RecapReportType, F32ReportMetaBase> = {
  article: {
    id: 'article',
    title: 'CONTRÔLE DES RENDUS',
    printTitle: 'CONTRÔLE DES RENDUS',
    shortLabel: 'Contrôle des Rendus Par Article',
    subtitle: 'Récapitulatif des réceptions usine, contrôle des retours et solde emballages',
    description: 'R.Récup, R.TECH, R.Comer., Tot. Jetés, V.net, Valeur, V.RENDUS, % et Emballages',
    codeBadge: 'F32 • RÉCAPITULATIF OFFICIEL',
    accentGradient: 'from-[#0f172a] via-[#172554] to-[#1e1b4b]',
    activeCardClass: 'bg-blue-50 border-blue-500 text-blue-950 shadow-xs ring-1 ring-blue-500/20',
    activeBadgeClass: 'bg-blue-600 text-white',
  },
  famille: {
    id: 'famille',
    title: 'CONTRÔLE DES RENDUS PAR FAMILLE',
    printTitle: 'CONTROLE DES RENDUS PAR FAMILLE',
    shortLabel: 'Contrôle des Rendus Par Famille',
    subtitle: 'Synthèse par famille de produits, taux de pertes et section dédiée Lait U.H.T',
    description: 'Cumul par famille : Réception, Rendus (DH) et % avec section distincte U.H.T',
    codeBadge: 'F32 • PAR FAMILLE',
    accentGradient: 'from-[#0f172a] via-[#172554] to-[#1e1b4b]',
    activeCardClass: 'bg-blue-50 border-blue-500 text-blue-950 shadow-xs ring-1 ring-blue-500/20',
    activeBadgeClass: 'bg-blue-600 text-white',
  },
  gamme: {
    id: 'gamme',
    title: 'CONTRÔLE DES RENDUS PAR FAMILLE',
    printTitle: 'CONTROLE DES RENDUS PAR FAMILLE',
    shortLabel: 'Contrôle des Rendus Par Famille',
    subtitle: 'Synthèse par famille de produits, taux de pertes et section dédiée Lait U.H.T',
    description: 'Cumul par famille : Réception, Rendus (DH) et % avec section distincte U.H.T',
    codeBadge: 'F32 • PAR FAMILLE',
    accentGradient: 'from-[#0f172a] via-[#172554] to-[#1e1b4b]',
    activeCardClass: 'bg-blue-50 border-blue-500 text-blue-950 shadow-xs ring-1 ring-blue-500/20',
    activeBadgeClass: 'bg-blue-600 text-white',
  },
  etat_receptions: {
    id: 'etat_receptions',
    title: 'ÉTAT DES RÉCEPTIONS & FACTURES',
    printTitle: 'ETAT DES RECEPTIONS',
    shortLabel: 'État des Réceptions (Factures)',
    subtitle: 'Édition récapitulative des montants bruts, remises usine et net facturé',
    description: 'N° Facture, Date Réception, Montant Brut, Remises Usine & Net à Payer',
    codeBadge: 'F32 • FACTURATION',
    accentGradient: 'from-[#0f172a] via-[#1e293b] to-[#172554]',
    activeCardClass: 'bg-indigo-50 border-indigo-500 text-indigo-950 shadow-xs ring-1 ring-indigo-500/20',
    activeBadgeClass: 'bg-indigo-600 text-white',
  },
  journal_achats: {
    id: 'journal_achats',
    title: 'LIVRE JOURNAL DES ACHATS',
    printTitle: 'LIVRE JOURNAL DES ACHATS (GRAND CUMULATIF)',
    shortLabel: 'Livre Journal des Achats (Cumulatif)',
    subtitle: 'Enregistrement chronologique cumulatif de toutes les factures d’achats',
    description: 'Toutes les factures chronologiques avec cumul progressif et ventilation fournisseur',
    codeBadge: 'F32 • GRAND CUMULATIF',
    accentGradient: 'from-[#0f172a] via-[#1e3a8a] to-[#312e81]',
    activeCardClass: 'bg-blue-50 border-blue-600 text-blue-950 shadow-xs ring-1 ring-blue-500/30',
    activeBadgeClass: 'bg-blue-700 text-white',
  },
  achat_prix_vente: {
    id: 'achat_prix_vente',
    title: 'ACHATS PAR PRIX DE VENTE',
    printTitle: 'ETAT DES ACHAT PAR PRIX DE VENTE',
    shortLabel: 'Achat Par Prix de Vente (F321)',
    subtitle: 'Valorisation comparative au coût d’achat vs prix de vente et marge brute',
    description: 'Commande, Valeur Achat, Valeur Vente, Marge Brute & % Contribution',
    codeBadge: 'F321 • MARGES',
    accentGradient: 'from-[#0f172a] via-[#064e3b] to-[#0f172a]',
    activeCardClass: 'bg-emerald-50 border-emerald-500 text-emerald-950 shadow-xs ring-1 ring-emerald-500/20',
    activeBadgeClass: 'bg-emerald-600 text-white',
  },
  reception_mois: {
    id: 'reception_mois',
    title: 'RÉCEPTIONS PAR MOIS (12 MOIS)',
    printTitle: 'RÉCEPTION PAR MOIS',
    shortLabel: 'Réception Par Mois (Matrice 12 Mois)',
    subtitle: 'Matrice annuelle sur 12 mois : Commandes, Ventes Qté/Valeur et Jetés',
    description: 'Synthèse 12 mois par Famille ou Article avec variation CA et comparatif N vs N-1',
    codeBadge: 'F32M • MATRICE 12 MOIS',
    accentGradient: 'from-[#0f172a] via-[#065f46] to-[#064e3b]',
    activeCardClass: 'bg-emerald-50 border-emerald-500 text-emerald-950 shadow-xs ring-1 ring-emerald-500/20',
    activeBadgeClass: 'bg-emerald-600 text-white',
  },
  comparatif: {
    id: 'comparatif',
    title: 'COMPARATIF RÉCEPTIONS PAR FAMILLE',
    printTitle: 'COMPARATIF DES RÉCEPTIONS PAR FAMILLE',
    shortLabel: 'Comparatif P1 vs P2 par Famille (F32C)',
    subtitle: 'Comparaison d’activité entre Période Cible (P1) et Période Référence (P2)',
    description: 'Achats (Volumes & Valeurs) ou Rendus (RC+RT) avec moyenne journalière',
    codeBadge: 'F32C • P1 VS P2',
    accentGradient: 'from-[#0f172a] via-[#134e4a] to-[#064e3b]',
    activeCardClass: 'bg-teal-50 border-teal-500 text-teal-950 shadow-xs ring-1 ring-teal-500/20',
    activeBadgeClass: 'bg-teal-600 text-white',
  },
  jetes_agence_usine: {
    id: 'jetes_agence_usine',
    title: 'JETÉS AGENCE VS JETÉS USINE',
    printTitle: "Comparatif Des Jetés Agence / Jetés Acceptés par L'usine",
    shortLabel: 'Comparatif Jetés Agence / Usine (R48)',
    subtitle: 'Rapprochement des jetés déclarés par l’agence et validés par l’usine',
    description: 'Écarts en quantité et valeur entre facturation agence et réception usine',
    codeBadge: 'R48 • ÉCARTS JETÉS',
    accentGradient: 'from-[#0f172a] via-[#881337] to-[#7f1d1d]',
    activeCardClass: 'bg-rose-50 border-rose-500 text-rose-950 shadow-xs ring-1 ring-rose-500/20',
    activeBadgeClass: 'bg-rose-600 text-white',
  },
  mvt_emballages: {
    id: 'mvt_emballages',
    title: 'CONTRÔLE MVT EMBALLAGES',
    printTitle: 'Etat de Controle Mvt Emballages Par vendeur',
    shortLabel: 'Contrôle Mvt Emballages Vendeur (f1000)',
    description: 'Suivi consignation & déconsignation (Départ vs Retour vs Écart) sur 6 catégories',
    subtitle: 'Suivi des casiers et palettes reçus pleins, restitués vides et soldes par vendeur',
    codeBadge: 'F1000 • EMBALLAGES',
    accentGradient: 'from-[#0f172a] via-[#78350f] to-[#7c2d12]',
    activeCardClass: 'bg-amber-50 border-amber-500 text-amber-950 shadow-xs ring-1 ring-amber-500/20',
    activeBadgeClass: 'bg-amber-600 text-white',
  },
  manquants: {
    id: 'manquants',
    title: 'RÉCAPITULATIF DES MANQUANTS',
    printTitle: 'CONTROLE DES MANQUANTS',
    shortLabel: 'Récapitulatif des Manquants Usine',
    subtitle: 'Écarts de livraison par vendeur : manquants (-) et excédents (+)',
    description: 'Suivi quantitatif et valorisé (MAD) des écarts de réception par vendeur',
    codeBadge: 'F32 • MANQUANTS USINE',
    accentGradient: 'from-[#0f172a] via-[#7f1d1d] to-[#991b1b]',
    activeCardClass: 'bg-rose-50 border-rose-500 text-rose-950 shadow-xs ring-1 ring-rose-500/20',
    activeBadgeClass: 'bg-rose-600 text-white',
  },
}

export function toDateInputFormat(val?: string): string {
  if (!val) return '2026-11-01'
  if (val.includes('/')) {
    const parts = val.split('/')
    if (parts.length === 3) {
      return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`
    }
  }
  return val
}

export const toDisplayDateFormat = formatDate

export function formatAccessNumber(val: number, decimals: number = 2): string {
  if (val === undefined || val === null || isNaN(val)) return '0,00'
  return val.toLocaleString('fr-FR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

export function resolvePeriodShortcutDates(preset: PeriodPresetId): {
  dateDebut: string
  dateFin: string
  p2DateDebut?: string
  p2DateFin?: string
  anneeParMois?: number
} {
  if (preset === 'ref') {
    return {
      dateDebut: '2026-11-01',
      dateFin: '2026-11-04',
      p2DateDebut: '2025-11-01',
      p2DateFin: '2025-11-04',
    }
  }
  if (preset === 'nov26') {
    return { dateDebut: '2026-11-01', dateFin: '2026-11-30' }
  }
  if (preset === 'oct26') {
    return { dateDebut: '2026-10-01', dateFin: '2026-10-31' }
  }
  return { dateDebut: '2026-01-01', dateFin: '2026-12-31', anneeParMois: 2026 }
}

export function detectActivePeriodPreset(dateDebut: string, dateFin: string): PeriodPresetId | null {
  if (dateDebut === '2026-11-01' && dateFin === '2026-11-04') return 'ref'
  if (dateDebut === '2026-11-01' && dateFin === '2026-11-30') return 'nov26'
  if (dateDebut === '2026-10-01' && dateFin === '2026-10-31') return 'oct26'
  if (dateDebut === '2026-01-01' && dateFin === '2026-12-31') return 'year26'
  return null
}

// =============================================================================
// PURE VIEW FILTERS & DISPLAY AGGREGATIONS (NO ENGINE FORMULA DUPLICATION)
// =============================================================================

export function filterRecapArticles(
  articlesData: RecapArticleRow[],
  searchFilter: string,
  onlyWithRendus: boolean
): RecapArticleRow[] {
  const q = searchFilter.toLowerCase().trim()
  return articlesData.filter((row) => {
    if (
      onlyWithRendus &&
      !(row.totJetes > 0 || row.vR > 0 || row.rRecup > 0 || row.rTech > 0 || row.rComer > 0)
    ) {
      return false
    }
    if (!q) return true
    return (
      row.article.toLowerCase().includes(q) ||
      row.codeArticle.toLowerCase().includes(q) ||
      row.codeFamille.toLowerCase().includes(q)
    )
  })
}

export function filterRecapFamilles(
  famillesData: RecapFamilleRow[],
  searchFilter: string,
  onlyWithRendus: boolean
): RecapFamilleRow[] {
  const q = searchFilter.toLowerCase().trim()
  return famillesData.filter((row) => {
    if (onlyWithRendus && !(row.vRendus > 0 || row.por !== 0)) {
      return false
    }
    if (!q) return true
    return row.famille.toLowerCase().includes(q) || row.codeFamille.toLowerCase().includes(q)
  })
}

export function filterJournalAchatsRows(
  rows: JournalAchatsRow[],
  journalSearch: string
): JournalAchatsRow[] {
  const q = journalSearch.toLowerCase().trim()
  if (!q) return rows
  return rows.filter(
    (r) =>
      r.nFacture.toLowerCase().includes(q) ||
      r.nReception.toLowerCase().includes(q) ||
      r.nomFournisseur.toLowerCase().includes(q) ||
      r.chauffeur.toLowerCase().includes(q) ||
      r.date.includes(q)
  )
}

export function filterJetesAgenceUsineRows(
  rows: JetesAgenceUsineRow[],
  jetesSearch: string
): JetesAgenceUsineRow[] {
  const q = jetesSearch.toLowerCase().trim()
  if (!q) return rows
  return rows.filter(
    (r) => r.codeFamille.toLowerCase().includes(q) || r.famille.toLowerCase().includes(q)
  )
}

export function computeArticleRecapTotals(rows: RecapArticleRow[]): {
  totals: F32TotalsArticle
  globalArticlePercent: number
} {
  const totals = rows.reduce<F32TotalsArticle>(
    (acc, row) => ({
      commande: acc.commande + (row.commande || 0),
      rRecup: acc.rRecup + (row.rRecup || 0),
      rTech: acc.rTech + (row.rTech || 0),
      rComer: acc.rComer + (row.rComer || 0),
      totJetes: acc.totJetes + (row.totJetes || 0),
      vNet: acc.vNet + (row.vNet || 0),
      valeur: acc.valeur + (row.valeur || 0),
      vR: acc.vR + (row.vR || 0),
      manquants: acc.manquants + (row.manquants || 0),
    }),
    { commande: 0, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, vNet: 0, valeur: 0, vR: 0, manquants: 0 }
  )
  const denom = totals.valeur + totals.vR
  const globalArticlePercent = denom > 0 ? (totals.vR / denom) * 100 : 0
  return { totals, globalArticlePercent }
}

export function computeFamilleRecapGroups(rows: RecapFamilleRow[]): {
  mainGammes: RecapFamilleRow[]
  uhtGammes: RecapFamilleRow[]
  subtotalMainGamme: F32GammeSubtotal
  subtotalUhtGamme: F32GammeSubtotal
  totalGlobalGamme: F32GammeSubtotal
} {
  const mainGammes = rows.filter((g) => !g.isUht)
  const uhtGammes = rows.filter((g) => g.isUht)

  const mainRec = mainGammes.reduce((acc, g) => acc + g.vVNet, 0)
  const mainRend = mainGammes.reduce((acc, g) => acc + g.vRendus, 0)
  const subtotalMainGamme: F32GammeSubtotal = {
    rec: mainRec,
    rend: mainRend,
    pct: mainRec !== 0 ? (mainRend / mainRec) * 100 : 0,
  }

  const uhtRec = uhtGammes.reduce((acc, g) => acc + g.vVNet, 0)
  const uhtRend = uhtGammes.reduce((acc, g) => acc + g.vRendus, 0)
  const subtotalUhtGamme: F32GammeSubtotal = {
    rec: uhtRec,
    rend: uhtRend,
    pct: uhtGammes.length > 0 ? (uhtRec < 0 ? -100.0 : uhtRec !== 0 ? (uhtRend / uhtRec) * 100 : 0) : 0,
  }

  const totalRec = rows.reduce((acc, g) => acc + g.vVNet, 0)
  const totalRend = rows.reduce((acc, g) => acc + g.vRendus, 0)
  const totalGlobalGamme: F32GammeSubtotal = {
    rec: totalRec,
    rend: totalRend,
    pct: totalRec !== 0 ? (totalRend / totalRec) * 100 : 0,
  }

  return {
    mainGammes,
    uhtGammes,
    subtotalMainGamme,
    subtotalUhtGamme,
    totalGlobalGamme,
  }
}

export function computeRendusAnomalies(params: {
  choixRapport: RecapReportType
  comparatifMode: 'achats' | 'rendus'
  mainGammes: RecapFamilleRow[]
  articlesData: RecapArticleRow[]
  comparatifData: ComparatifReceptionsSummary
  seuilAlerteRendus: number
}): F32AnomalieRendu[] {
  const { choixRapport, comparatifMode, mainGammes, articlesData, comparatifData, seuilAlerteRendus } = params
  if (choixRapport === 'famille' || choixRapport === 'gamme') {
    return mainGammes
      .filter((g) => (g.por || 0) * 100 > seuilAlerteRendus)
      .map((g) => ({
        famille: g.famille,
        pct: (g.por || 0) * 100,
        valeur: g.vRendus,
      }))
  }
  if (choixRapport === 'article') {
    return articlesData
      .filter((a) => (a.pourcentageRend || 0) * 100 > seuilAlerteRendus)
      .map((a) => ({
        famille: a.article,
        pct: (a.pourcentageRend || 0) * 100,
        valeur: a.vR,
      }))
  }
  if (choixRapport === 'comparatif' && comparatifMode === 'rendus') {
    return comparatifData.rows
      .filter((r) => (r.tauxRenduP1 || 0) > seuilAlerteRendus)
      .map((r) => ({
        famille: r.famille,
        pct: r.tauxRenduP1,
        valeur: r.totRend1,
      }))
  }
  return []
}

export function computeBestReceptionMonth(totauxMois: Record<number, number>): {
  name: string
  value: number
} {
  let bestMonthIdx = 1
  let bestVal = -Infinity
  for (let m = 1; m <= 12; m++) {
    const val = totauxMois[m] || 0
    if (val > bestVal) {
      bestVal = val
      bestMonthIdx = m
    }
  }
  return {
    name: MONTH_NAMES[bestMonthIdx - 1] || 'Janvier',
    value: bestVal === -Infinity ? 0 : bestVal,
  }
}

// =============================================================================
// PURE EXPORT SHEET BUILDERS & UTF-8 CSV SERIALIZER
// =============================================================================

export interface ExportSheetSpec {
  sheetName: string
  rows: Record<string, string | number>[]
}

export function buildPackAuditExportSheets(params: {
  anneeParMois: number
  seuilAlerteRendus: number
  etatReceptionsData: EtatReceptionsMntSummary
  receptionParMoisData: ReceptionParMoisSummary
  achatPrixVenteData: AchatPrixVenteSummary
  mainGammes: RecapFamilleRow[]
  emballagesSummary: RecapEmballagesSummary
  jetesAgenceUsineData: JetesAgenceUsineSummary
}): ExportSheetSpec[] {
  const {
    anneeParMois,
    seuilAlerteRendus,
    etatReceptionsData,
    receptionParMoisData,
    achatPrixVenteData,
    mainGammes,
    emballagesSummary,
    jetesAgenceUsineData,
  } = params

  const f1Rows: Record<string, string | number>[] = etatReceptionsData.rows.map((r) => ({
    'N° Facture': r.nCommande,
    'Date Réception': toDisplayDateFormat(r.dateReception),
    'Montant Brut (DH)': r.montantBrut,
    'Remise Usine (DH)': r.remise,
    'Net Facture (DH)': r.netFacture,
  }))
  f1Rows.push({
    'N° Facture': 'MONTANT TOTAL',
    'Date Réception': '',
    'Montant Brut (DH)': etatReceptionsData.totalMontantBrut,
    'Remise Usine (DH)': etatReceptionsData.totalRemise,
    'Net Facture (DH)': etatReceptionsData.totalNetFacture,
  })

  const f2Rows: Record<string, string | number>[] = receptionParMoisData.rows.map((r) => {
    const item: Record<string, string | number> = { Famille: r.famille }
    MONTH_SHORT_LABELS.forEach((m, idx) => {
      item[m] = r.mois[idx + 1] || 0
    })
    item[`Total ${anneeParMois}`] = r.totalAnnuel
    return item
  })

  const f3Rows: Record<string, string | number>[] = achatPrixVenteData.rows.map((r) => ({
    Référence: r.article,
    Commande: r.commande,
    'Valeur Achat (DH)': r.valeurAchat,
    'Valeur Vente (DH)': r.valeurVente,
    'Marge Brute (DH)': r.marge,
    '% Contribution': `${r.pourcentageContrib.toFixed(2)}%`,
  }))

  const f4Rows: Record<string, string | number>[] = mainGammes.map((g) => ({
    Famille: g.famille,
    'Réception Nette': g.vVNet,
    'Valeur Rendus (DH)': g.vRendus,
    '% Rendus': `${(g.por * 100).toFixed(2)}%`,
    Alerte: g.por * 100 > seuilAlerteRendus ? 'DÉPASSEMENT SEUIL' : 'NORMAL',
  }))

  const f5Rows: Record<string, string | number>[] = emballagesSummary.lignesEmballages.map((emb) => ({
    'Type Emballage': emb.label,
    'Reçus Pleins': emb.qteRecus,
    'Restitués Vides': emb.qteRendus,
    'Solde Net Dépôt': emb.qteNet,
    'Valeur Consigne (DH)': emb.valeurNet,
  }))

  const f6Rows: Record<string, string | number>[] = jetesAgenceUsineData.rows.map((r) => ({
    Gamme: r.codeFamille,
    Famille: r.famille,
    'Jetés Agence': r.jetesAgence,
    'Jetés Usine': r.jetesUsine,
    'Écart (Qté)': r.ecartQte,
    'Écart (Valeur DH)': r.ecartValeur,
  }))
  f6Rows.push({
    Gamme: 'TOTAL',
    Famille: `${jetesAgenceUsineData.rows.length} familles`,
    'Jetés Agence': jetesAgenceUsineData.totalJetesAgence,
    'Jetés Usine': jetesAgenceUsineData.totalJetesUsine,
    'Écart (Qté)': jetesAgenceUsineData.totalEcartQte,
    'Écart (Valeur DH)': jetesAgenceUsineData.totalEcartValeur,
  })

  return [
    { sheetName: '1_Factures_Receptions', rows: f1Rows },
    { sheetName: '2_Matrice_12_Mois', rows: f2Rows },
    { sheetName: '3_Marges_Prix_Vente', rows: f3Rows },
    { sheetName: '4_Controle_Rendus', rows: f4Rows },
    { sheetName: '5_Balance_Emballages', rows: f5Rows },
    { sheetName: '6_Jetes_Agence_vs_Usine_R48', rows: f6Rows },
  ]
}

export function buildSingleReportExportSheet(params: {
  choixRapport: RecapReportType
  filteredArticlesData: RecapArticleRow[]
  totalsArticle: F32TotalsArticle
  globalArticlePercent: number
  filteredFamillesData: RecapFamilleRow[]
  totalGlobalGamme: F32GammeSubtotal
  journalAchatsData: JournalAchatsSummary
  etatReceptionsData: EtatReceptionsMntSummary
  prixVenteRegroupement: 'famille' | 'article'
  achatPrixVenteData: AchatPrixVenteSummary
  comparatifMode: 'achats' | 'rendus'
  comparatifData: ComparatifReceptionsSummary
  jetesAgenceUsineData: JetesAgenceUsineSummary
  manquantsData: RecapManquantsSummary
  regroupementParMois: ReceptionParMoisRegroupement
  receptionParMoisData: ReceptionParMoisSummary
  mvtEmballagesData: MvtEmballagesChauffeurSummary
  mvtColAbbr: MvtColAbbrMap
}): ExportSheetSpec | null {
  const {
    choixRapport,
    filteredArticlesData,
    totalsArticle,
    globalArticlePercent,
    filteredFamillesData,
    totalGlobalGamme,
    journalAchatsData,
    etatReceptionsData,
    prixVenteRegroupement,
    achatPrixVenteData,
    comparatifMode,
    comparatifData,
    jetesAgenceUsineData,
    manquantsData,
    regroupementParMois,
    receptionParMoisData,
    mvtEmballagesData,
    mvtColAbbr,
  } = params

  if (choixRapport === 'article') {
    const rows: Record<string, string | number>[] = filteredArticlesData.map((a) => ({
      Article: a.article,
      'Réception (Qté)': a.commande || '',
      'R.Récup': a.rRecup || '',
      'R.TECH': a.rTech || '',
      'R.Comer.': a.rComer || '',
      'Tot. Jetés': a.totJetes || '',
      'V.net': a.vNet,
      'Valeur (DH)': a.valeur,
      'V.RENDUS (DH)': a.vR || '',
      '% Rendus': a.pourcentageRend > 0 ? `${(a.pourcentageRend * 100).toFixed(2)}%` : '',
    }))
    rows.push({
      Article: 'TOTAL GÉNÉRAL',
      'Réception (Qté)': totalsArticle.commande,
      'R.Récup': totalsArticle.rRecup || '',
      'R.TECH': totalsArticle.rTech || '',
      'R.Comer.': totalsArticle.rComer || '',
      'Tot. Jetés': totalsArticle.totJetes || '',
      'V.net': totalsArticle.vNet,
      'Valeur (DH)': totalsArticle.valeur,
      'V.RENDUS (DH)': totalsArticle.vR,
      '% Rendus': `${globalArticlePercent.toFixed(2)}%`,
    })
    return { sheetName: 'Controle_Rendus_Articles', rows }
  }

  if (choixRapport === 'famille' || choixRapport === 'gamme') {
    const rows: Record<string, string | number>[] = filteredFamillesData.map((g) => ({
      Famille: g.famille,
      'Réception (DH / L)': g.vVNet,
      'RENDUS (DH)': g.vRendus || '',
      '%': g.por !== 0 ? `${(g.por * 100).toFixed(2)}%` : '',
    }))
    rows.push({
      Famille: 'TOTAL GLOBAL',
      'Réception (DH / L)': totalGlobalGamme.rec,
      'RENDUS (DH)': totalGlobalGamme.rend,
      '%': `${totalGlobalGamme.pct.toFixed(2)}%`,
    })
    return { sheetName: 'Controle_Rendus_Familles', rows }
  }

  if (choixRapport === 'journal_achats') {
    const rows: Record<string, string | number>[] = journalAchatsData.rows.map((r) => ({
      '#': r.index,
      'Date Facture': formatDate(r.date),
      'N° Facture': r.nFacture,
      'N° Réception (BL)': r.nReception,
      Fournisseur: r.nomFournisseur,
      'Chauffeur / Livreur': r.chauffeur,
      'Montant Brut (DH)': r.montantBrut,
      'Remise (DH)': r.remise,
      'Net Hors Taxe (DH)': r.netHorsTaxe,
      'Emballages (DH)': r.emballages,
      'Net Facture (DH)': r.netFacture,
      'Cumul Progressif (DH)': r.cumulProgressif,
      Statut: r.valide ? 'Validée' : 'En attente',
    }))
    rows.push({
      '#': 0,
      'Date Facture': 'TOTAL GÉNÉRAL',
      'N° Facture': `${journalAchatsData.totalFactures} Factures`,
      'N° Réception (BL)': '',
      Fournisseur: '',
      'Chauffeur / Livreur': '',
      'Montant Brut (DH)': journalAchatsData.totalMontantBrut,
      'Remise (DH)': journalAchatsData.totalRemise,
      'Net Hors Taxe (DH)': journalAchatsData.totalNetHorsTaxe,
      'Emballages (DH)': journalAchatsData.totalEmballages,
      'Net Facture (DH)': journalAchatsData.totalNetFacture,
      'Cumul Progressif (DH)': journalAchatsData.totalNetFacture,
      Statut: '',
    })
    return { sheetName: 'Journal_Des_Achats', rows }
  }

  if (choixRapport === 'etat_receptions') {
    const rows: Record<string, string | number>[] = etatReceptionsData.rows.map((r) => ({
      'N° Facture': r.nFacture,
      'Date Réception': formatDate(r.dateReception),
      'Montant Brut (DH)': r.montantBrut,
      'Remise (DH)': r.remise,
      'Net Facture (DH)': r.netFacture,
    }))
    rows.push({
      'N° Facture': 'MONTANT TOTAL',
      'Date Réception': '',
      'Montant Brut (DH)': etatReceptionsData.totalMontantBrut,
      'Remise (DH)': etatReceptionsData.totalRemise,
      'Net Facture (DH)': etatReceptionsData.totalNetFacture,
    })
    return { sheetName: 'Etat_Des_Receptions', rows }
  }

  if (choixRapport === 'achat_prix_vente') {
    const isArt = prixVenteRegroupement === 'article'
    const keyLabel = isArt ? 'Article' : 'Famille'
    const rows: Record<string, string | number>[] = achatPrixVenteData.rows.map((r) => ({
      [keyLabel]: isArt ? r.article || r.famille : r.famille,
      Commande: r.commande,
      'Valeur (Prix Achat DH)': r.valeurAchat,
      'Valeur (Prix Vente DH)': r.valeurVente,
      'Marge (DH)': r.marge,
      '% Contrib': `${r.pourcentageContrib.toFixed(2)}%`,
    }))
    rows.push({
      [keyLabel]: 'TOTAL GÉNÉRAL',
      Commande: achatPrixVenteData.totalCommande,
      'Valeur (Prix Achat DH)': achatPrixVenteData.totalValeurAchat,
      'Valeur (Prix Vente DH)': achatPrixVenteData.totalValeurVente,
      'Marge (DH)': achatPrixVenteData.totalMarge,
      '% Contrib': '100.00%',
    })
    return { sheetName: 'Achat_Par_Prix_Vente', rows }
  }

  if (choixRapport === 'comparatif') {
    const rows: Record<string, string | number>[] =
      comparatifMode === 'achats'
        ? comparatifData.rows.map((r) => ({
            'Code Famille': r.codeFamille,
            Famille: r.famille,
            'Qté Cible (P1)': r.vNet1,
            'Qté Réf (P2)': r.vNet2,
            'Écart Qté': r.ecartQte,
            'Valeur Cible (P1 DH)': r.vvNet1,
            'Valeur Réf (P2 DH)': r.vvNet2,
            'Écart Valeur (DH)': r.ecartValeur,
            'Évolution (%)': `${r.evolutionValeurPct.toFixed(2)}%`,
          }))
        : comparatifData.rows.map((r) => ({
            'Code Famille': r.codeFamille,
            Famille: r.famille,
            'RC (P1)': r.rc1,
            'RT (P1)': r.rt1,
            'Total Rendus (P1)': r.totRend1,
            'RC (P2)': r.rc2,
            'RT (P2)': r.rt2,
            'Total Rendus (P2)': r.totRend2,
            'Écart Rendus': r.ecartRendus,
            'Taux Rendus P1 (%)': `${r.tauxRenduP1.toFixed(2)}%`,
            'Taux Rendus P2 (%)': `${r.tauxRenduP2.toFixed(2)}%`,
            'Évolution (%)': `${r.evolutionRendusPct.toFixed(2)}%`,
          }))
    return { sheetName: `Comparatif_${comparatifMode}`, rows }
  }

  if (choixRapport === 'jetes_agence_usine') {
    const rows: Record<string, string | number>[] = jetesAgenceUsineData.rows.map((r) => ({
      Gamme: r.codeFamille,
      Famille: r.famille,
      'Jetés Agence': r.jetesAgence,
      'Jetés Usine': r.jetesUsine,
      'Écart (Qté)': r.ecartQte,
      'Écart (Valeur DH)': r.ecartValeur,
    }))
    rows.push({
      Gamme: 'TOTAL',
      Famille: `${jetesAgenceUsineData.rows.length} familles`,
      'Jetés Agence': jetesAgenceUsineData.totalJetesAgence,
      'Jetés Usine': jetesAgenceUsineData.totalJetesUsine,
      'Écart (Qté)': jetesAgenceUsineData.totalEcartQte,
      'Écart (Valeur DH)': jetesAgenceUsineData.totalEcartValeur,
    })
    return { sheetName: 'Jetes_Agence_vs_Usine_R48', rows }
  }

  if (choixRapport === 'manquants') {
    const rows: Record<string, string | number>[] = manquantsData.rows.map((r) => ({
      'Code Famille': r.codeFamille,
      Famille: r.famille,
      'Manquant (Qté)': r.qteManqM,
      'Manquant (Valeur MAD)': r.valManqM,
      'Plus (Qté)': r.qteManqP,
      'Plus (Valeur MAD)': r.valManqP,
    }))
    rows.push({
      'Code Famille': '',
      Famille: 'TOTAL',
      'Manquant (Qté)': 0,
      'Manquant (Valeur MAD)': manquantsData.totalValManqM,
      'Plus (Qté)': 0,
      'Plus (Valeur MAD)': manquantsData.totalValManqP,
    })
    rows.push({
      'Code Famille': '',
      Famille: 'ÉCART NET',
      'Manquant (Qté)': 0,
      'Manquant (Valeur MAD)': manquantsData.ecart,
      'Plus (Qté)': 0,
      'Plus (Valeur MAD)': 0,
    })
    return { sheetName: 'Recap_Manquants', rows }
  }

  if (choixRapport === 'reception_mois') {
    const keyLabel = regroupementParMois === 'article' ? 'Article' : 'Famille'
    const rows: Record<string, string | number>[] = receptionParMoisData.rows.map((r) => {
      const item: Record<string, string | number> = {
        [keyLabel]: regroupementParMois === 'article' ? r.article || r.famille : r.famille,
      }
      MONTH_NAMES.forEach((name, idx) => {
        item[name] = r.mois[idx + 1] || 0
      })
      item['Total Annuel'] = r.totalAnnuel
      return item
    })
    return { sheetName: 'Matrice_12_Mois', rows }
  }

  if (choixRapport === 'mvt_emballages') {
    const rows: Record<string, string | number>[] = mvtEmballagesData.rows.map((r) => ({
      Chauffeur: r.nomChauffeur,
      [`${mvtColAbbr.c24} (Départ)`]: r.casier24.depart,
      [`${mvtColAbbr.c24} (Retour)`]: r.casier24.retour,
      [`${mvtColAbbr.c24} (Écart)`]: r.casier24.ecart,
      [`${mvtColAbbr.d40} (Départ)`]: r.d40Haut.depart,
      [`${mvtColAbbr.d40} (Retour)`]: r.d40Haut.retour,
      [`${mvtColAbbr.d40} (Écart)`]: r.d40Haut.ecart,
      [`${mvtColAbbr.cplf} (Départ)`]: r.cPlf.depart,
      [`${mvtColAbbr.cplf} (Retour)`]: r.cPlf.retour,
      [`${mvtColAbbr.cplf} (Écart)`]: r.cPlf.ecart,
      [`${mvtColAbbr.tetra} (Départ)`]: r.casierTetra.depart,
      [`${mvtColAbbr.tetra} (Retour)`]: r.casierTetra.retour,
      [`${mvtColAbbr.tetra} (Écart)`]: r.casierTetra.ecart,
      [`${mvtColAbbr.palette} (Départ)`]: r.paletteBois.depart,
      [`${mvtColAbbr.palette} (Retour)`]: r.paletteBois.retour,
      [`${mvtColAbbr.palette} (Écart)`]: r.paletteBois.ecart,
      [`${mvtColAbbr.cLait} (Départ)`]: r.caLait.depart,
      [`${mvtColAbbr.cLait} (Retour)`]: r.caLait.retour,
      [`${mvtColAbbr.cLait} (Écart)`]: r.caLait.ecart,
    }))
    return { sheetName: 'Mvt_Emballages_Chauffeurs', rows }
  }

  return null
}

/**
 * Pure UTF-8 (BOM + RFC-4180 escaping) CSV serializer for tabular F32 recap exports.
 */
export function serializeRowsToUtf8Csv(
  rows: Record<string, string | number | null | undefined>[],
  delimiter = ';'
): string {
  if (!Array.isArray(rows) || rows.length === 0) return '\uFEFF'
  const headers = Object.keys(rows[0])
  const escapeCell = (val: unknown): string => {
    const str = val === null || val === undefined ? '' : String(val)
    if (str.includes('"') || str.includes(delimiter) || str.includes('\n') || str.includes('\r')) {
      return `"${str.replace(/"/g, '""')}"`
    }
    return str
  }
  const lines = [
    headers.map(escapeCell).join(delimiter),
    ...rows.map((row) => headers.map((h) => escapeCell(row[h])).join(delimiter)),
  ]
  return `\uFEFF${lines.join('\r\n')}`
}
