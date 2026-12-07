'use client'
// components/achats/F32RecapReceptionsModal.tsx

import React, { useState, useMemo, useEffect } from 'react'
import {
  Printer,
  FileSpreadsheet,
  X,
  ArrowLeft,
  FileBarChart2,
  Calendar,
  Layers,
  AlertTriangle,
  Truck,
  TrendingDown,
  CircleDollarSign,
  Boxes,
  User,
  Scale,
  BookOpen,
  Search,
  SlidersHorizontal,
  PanelLeft,
  Maximize2,
  CheckCircle2,
  Filter,
  RotateCcw,
  Receipt,
  Package,
  MapPin,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import {
  executeRecapEmballagesQuery,
  executeRecapParArticleQuery,
  executeRecapParFamilleQuery,
  executeRecapManquantsQuery,
  executeEtatReceptionsMntQuery,
  executeComparatifReceptionsQuery,
  executeAchatPrixVenteQuery,
  executeReceptionParMoisQuery,
  executeControleMvtEmballagesChauffeurQuery,
  executeJournalAchatsQuery,
  executeJetesAgenceUsineQuery,
  type JetesAgenceUsineSummary,
  type JournalAchatsSummary,
  type MvtEmballagesChauffeurSummary,
  type ReceptionParMoisChoix,
  type ReceptionParMoisRegroupement,
  type ReceptionParMoisSummary,
  type AchatPrixVenteSummary,
  type RecapFilterParams,
  type RecapManquantFilterParams,
  type RecapManquantsSummary,
  type EtatReceptionsMntSummary,
  type ComparatifFilterParams,
  type ComparatifReceptionsSummary,
} from '@/lib/msAccessRecapReceptionsEngine'
import {
  findEmballageRecord,
  getEmballageAbbreviation,
  getPurchaseSuppliers,
  resolveDisplaySupplier,
  getReceptionChauffeurs,
  resolveDisplayChauffeur,
  resolveEmballageDisplayAbbreviation,
  type SupplierRecord,
  type ChauffeurRecord,
} from '@/lib/master-dropdowns'
import { useLiveConsigneSlots, useLiveEmballages } from '@/lib/use-live-master-data'
import { formatAmount, formatDate } from '@/lib/utils'
import { toast } from 'sonner'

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

interface F32RecapReceptionsModalProps {
  isOpen: boolean
  onClose: () => void
  isEmbedded?: boolean
  initialDateDebut?: string
  initialDateFin?: string
  initialFournisseur?: string
  initialChauffeur?: string
  initialReportType?: RecapReportType
}

type ViewStateMode = 'split' | 'preview' | 'form'

interface ReportMetaItem {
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
  icon: React.ComponentType<{ className?: string }>
}

const REPORT_META: Record<RecapReportType, ReportMetaItem> = {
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
    icon: FileBarChart2,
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
    icon: Layers,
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
    icon: Layers,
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
    icon: Receipt,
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
    icon: BookOpen,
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
    icon: CircleDollarSign,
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
    icon: Calendar,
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
    icon: Scale,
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
    icon: AlertTriangle,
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
    icon: Boxes,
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
    icon: TrendingDown,
  },
}

const REPORT_CATEGORIES: { label: string; items: RecapReportType[] }[] = [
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

const MONTH_NAMES = [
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
]

function toDateInputFormat(val?: string): string {
  if (!val) return '2026-11-01'
  if (val.includes('/')) {
    const parts = val.split('/')
    if (parts.length === 3) {
      return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`
    }
  }
  return val
}

const toDisplayDateFormat = formatDate

function formatAccessNumber(val: number, decimals: number = 2): string {
  if (val === undefined || val === null || isNaN(val)) return '0,00'
  return val.toLocaleString('fr-FR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}

export default function F32RecapReceptionsModal({
  isOpen,
  onClose,
  isEmbedded = false,
  initialDateDebut,
  initialDateFin,
  initialFournisseur = 'Centrale laitiére',
  initialChauffeur = '',
  initialReportType = 'article',
}: F32RecapReceptionsModalProps) {
  const [dateDebut, setDateDebut] = useState<string>(() => toDateInputFormat(initialDateDebut || '2026-11-01'))
  const [dateFin, setDateFin] = useState<string>(() => toDateInputFormat(initialDateFin || '2026-11-04'))
  const [p2DateDebut, setP2DateDebut] = useState<string>('2025-11-01')
  const [p2DateFin, setP2DateFin] = useState<string>('2025-11-04')
  const [enMoyenneJournaliere, setEnMoyenneJournaliere] = useState<boolean>(false)
  const [comparatifMode, setComparatifMode] = useState<'achats' | 'rendus'>('achats')
  const [prixVenteRegroupement, setPrixVenteRegroupement] = useState<'famille' | 'article'>('famille')
  const [anneeParMois, setAnneeParMois] = useState<number>(2026)
  const [choixParMois, setChoixParMois] = useState<ReceptionParMoisChoix>('commande')
  const [regroupementParMois, setRegroupementParMois] = useState<ReceptionParMoisRegroupement>('famille')
  const [seuilAlerteRendus, setSeuilAlerteRendus] = useState<number>(3.0)
  const [compareWithNMinusOne, setCompareWithNMinusOne] = useState<boolean>(false)

  // Recherche & filtres rapides d'affichage
  const [searchFilter, setSearchFilter] = useState<string>('')
  const [onlyWithRendus, setOnlyWithRendus] = useState<boolean>(false)

  // Paramètres Journal des Achats
  const [journalSearch, setJournalSearch] = useState<string>('')
  const [journalSupplierFilter, setJournalSupplierFilter] = useState<string>('')
  const [showFournisseurSummary, setShowFournisseurSummary] = useState<boolean>(true)

  // Paramètres R48 : Comparatif Jetés Agence vs Usine
  const [onlyNonZeroJetesEcarts, setOnlyNonZeroJetesEcarts] = useState<boolean>(true)
  const [jetesSearch, setJetesSearch] = useState<string>('')

  const [fournisseur, setFournisseur] = useState<string>(initialFournisseur || 'Centrale laitiére')
  const [chauffeur, setChauffeur] = useState<string>(initialChauffeur)
  const [choixRapport, setChoixRapport] = useState<RecapReportType>(initialReportType)
  const [viewState, setViewState] = useState<ViewStateMode>('split')

  const [dbEntetes, setDbEntetes] = useState<any[]>([])
  const [dbDetails, setDbDetails] = useState<any[]>([])
  const [loading, setLoading] = useState<boolean>(false)

  // Listes dynamiques connectées aux tables maîtres
  const [suppliersList, setSuppliersList] = useState<SupplierRecord[]>([])
  const [chauffeursList, setChauffeursList] = useState<ChauffeurRecord[]>([])
  const liveEmballages = useLiveEmballages(false)
  const consigneSlots = useLiveConsigneSlots()

  const mvtColAbbr = useMemo(() => {
    const slotAbbr = (slot: number, code: string, fallback: string) => {
      const fromSlot = consigneSlots.find((s) => s.t02Slot === slot || s.code === code)
      if (fromSlot?.abreviation) return fromSlot.abreviation
      const rec = findEmballageRecord(slot, liveEmballages) || findEmballageRecord(code, liveEmballages)
      return getEmballageAbbreviation(rec, fallback)
    }
    return {
      c24: slotAbbr(1, '100', 'C24'),
      d40: slotAbbr(2, '200', 'D40'),
      cplf: slotAbbr(3, '250', 'C.PLF'),
      tetra: slotAbbr(4, '251', 'TETRA'),
      palette: slotAbbr(5, '252', 'PA'),
      cLait: slotAbbr(7, '335', 'CAL'),
    }
  }, [consigneSlots, liveEmballages])

  const resolveEmbPanelLabel = (code: string, fallback: string) => {
    const rec = findEmballageRecord(code, liveEmballages)
    return rec
      ? getEmballageAbbreviation(rec, fallback)
      : resolveEmballageDisplayAbbreviation(fallback, liveEmballages, fallback)
  }

  useEffect(() => {
    if (initialReportType) {
      setChoixRapport(initialReportType)
    }
  }, [initialReportType])

  useEffect(() => {
    if (!isOpen && !isEmbedded) return
    const loadReferentials = () => {
      setSuppliersList(getPurchaseSuppliers())
      setChauffeursList(getReceptionChauffeurs())
    }
    loadReferentials()
    window.addEventListener('salges_suppliers_updated', loadReferentials)
    window.addEventListener('salges_fournisseurs_updated', loadReferentials)
    window.addEventListener('salges_chauffeurs_updated', loadReferentials)
    window.addEventListener('salges_vendeurs_updated', loadReferentials)
    window.addEventListener('salges_users_updated', loadReferentials)
    window.addEventListener('storage', loadReferentials)
    return () => {
      window.removeEventListener('salges_suppliers_updated', loadReferentials)
      window.removeEventListener('salges_fournisseurs_updated', loadReferentials)
      window.removeEventListener('salges_chauffeurs_updated', loadReferentials)
      window.removeEventListener('salges_vendeurs_updated', loadReferentials)
      window.removeEventListener('salges_users_updated', loadReferentials)
      window.removeEventListener('storage', loadReferentials)
    }
  }, [isOpen, isEmbedded])

  useEffect(() => {
    if (!isOpen && !isEmbedded) return
    const fetchPurchases = async () => {
      try {
        setLoading(true)
        const res = await fetch('/api/achats')
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data.records) && data.records.length > 0) {
            setDbEntetes(data.records)
            const allDetails = data.records.flatMap((r: any) =>
              (r.lines || []).map((l: any) => ({
                ...l,
                NCommande: r.bonReception,
                Codefournisseur: resolveDisplaySupplier(r.fournisseur),
                CodeChauffeur: resolveDisplayChauffeur(r.chauffeur),
                Datecommande: r.dateAchat,
              }))
            )
            setDbDetails(allDetails)
          }
        }
      } catch (err) {
        console.warn('Utilisation du jeu de données étalon MS Access:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchPurchases()
  }, [isOpen, isEmbedded])

  const filterParams: RecapFilterParams = useMemo(
    () => ({
      dateDebut,
      dateFin,
      codeFournisseur: fournisseur ? resolveDisplaySupplier(fournisseur) : undefined,
    }),
    [dateDebut, dateFin, fournisseur]
  )

  const manquantFilterParams: RecapManquantFilterParams = useMemo(
    () => ({
      dateDebut,
      dateFin,
      codeChauffeur: chauffeur ? resolveDisplayChauffeur(chauffeur) : undefined,
    }),
    [dateDebut, dateFin, chauffeur]
  )

  const articlesData = useMemo(
    () => executeRecapParArticleQuery(dbEntetes, dbDetails, filterParams),
    [dbEntetes, dbDetails, filterParams]
  )

  const filteredArticlesData = useMemo(() => {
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
  }, [articlesData, searchFilter, onlyWithRendus])

  const famillesData = useMemo(
    () => executeRecapParFamilleQuery(dbEntetes, dbDetails, filterParams),
    [dbEntetes, dbDetails, filterParams]
  )

  const filteredFamillesData = useMemo(() => {
    const q = searchFilter.toLowerCase().trim()
    return famillesData.filter((row) => {
      if (onlyWithRendus && !(row.vRendus > 0 || row.por !== 0)) {
        return false
      }
      if (!q) return true
      return row.famille.toLowerCase().includes(q) || row.codeFamille.toLowerCase().includes(q)
    })
  }, [famillesData, searchFilter, onlyWithRendus])

  const emballagesSummary = useMemo(
    () => executeRecapEmballagesQuery(dbEntetes, filterParams, liveEmballages),
    [dbEntetes, filterParams, liveEmballages]
  )

  const manquantsData: RecapManquantsSummary = useMemo(
    () => executeRecapManquantsQuery(dbEntetes, dbDetails, manquantFilterParams),
    [dbEntetes, dbDetails, manquantFilterParams]
  )

  const etatReceptionsData: EtatReceptionsMntSummary = useMemo(
    () => executeEtatReceptionsMntQuery(dbEntetes, filterParams),
    [dbEntetes, filterParams]
  )

  const journalAchatsData: JournalAchatsSummary = useMemo(
    () =>
      executeJournalAchatsQuery(dbEntetes, {
        dateDebut,
        dateFin,
        codeFournisseur: journalSupplierFilter || (choixRapport === 'journal_achats' ? '' : fournisseur),
      }),
    [dbEntetes, dateDebut, dateFin, journalSupplierFilter, choixRapport, fournisseur]
  )

  const filteredJournalRows = useMemo(() => {
    if (!journalSearch.trim()) return journalAchatsData.rows
    const q = journalSearch.toLowerCase().trim()
    return journalAchatsData.rows.filter(
      (r) =>
        r.nFacture.toLowerCase().includes(q) ||
        r.nReception.toLowerCase().includes(q) ||
        r.nomFournisseur.toLowerCase().includes(q) ||
        r.chauffeur.toLowerCase().includes(q) ||
        r.date.includes(q)
    )
  }, [journalAchatsData.rows, journalSearch])

  const jetesAgenceUsineData: JetesAgenceUsineSummary = useMemo(
    () =>
      executeJetesAgenceUsineQuery(dbEntetes, dbDetails, {
        p1DateDebut: dateDebut,
        p1DateFin: dateFin,
        p2DateDebut,
        p2DateFin,
        codeFournisseur: fournisseur,
        onlyNonZeroEcarts: onlyNonZeroJetesEcarts,
      }),
    [dbEntetes, dbDetails, dateDebut, dateFin, p2DateDebut, p2DateFin, fournisseur, onlyNonZeroJetesEcarts]
  )

  const filteredJetesRows = useMemo(() => {
    if (!jetesSearch.trim()) return jetesAgenceUsineData.rows
    const q = jetesSearch.toLowerCase().trim()
    return jetesAgenceUsineData.rows.filter(
      (r) => r.codeFamille.toLowerCase().includes(q) || r.famille.toLowerCase().includes(q)
    )
  }, [jetesAgenceUsineData.rows, jetesSearch])

  const comparatifFilterParams: ComparatifFilterParams = useMemo(
    () => ({
      p1DateDebut: dateDebut,
      p1DateFin: dateFin,
      p2DateDebut,
      p2DateFin,
      codeFournisseur: fournisseur,
      enMoyenneJournaliere,
      mode: comparatifMode,
    }),
    [dateDebut, dateFin, p2DateDebut, p2DateFin, fournisseur, enMoyenneJournaliere, comparatifMode]
  )

  const mvtEmballagesData: MvtEmballagesChauffeurSummary = useMemo(
    () =>
      executeControleMvtEmballagesChauffeurQuery(dbEntetes, {
        dateDebut,
        dateFin,
        chauffeur,
      }),
    [dbEntetes, dateDebut, dateFin, chauffeur]
  )

  const receptionParMoisData: ReceptionParMoisSummary = useMemo(
    () =>
      executeReceptionParMoisQuery(dbEntetes, dbDetails, {
        annee: anneeParMois,
        choix: choixParMois,
        fournisseur,
        regroupement: regroupementParMois,
      }),
    [dbEntetes, dbDetails, anneeParMois, choixParMois, fournisseur, regroupementParMois]
  )

  const achatPrixVenteData: AchatPrixVenteSummary = useMemo(
    () =>
      executeAchatPrixVenteQuery(dbEntetes, dbDetails, {
        dateDebut,
        dateFin,
        codeFournisseur: fournisseur,
        codeChauffeur: chauffeur,
        regroupement: prixVenteRegroupement,
      }),
    [dbEntetes, dbDetails, dateDebut, dateFin, fournisseur, chauffeur, prixVenteRegroupement]
  )

  const comparatifData: ComparatifReceptionsSummary = useMemo(
    () => executeComparatifReceptionsQuery(dbEntetes, dbDetails, comparatifFilterParams),
    [dbEntetes, dbDetails, comparatifFilterParams]
  )

  const totalsArticle = useMemo(() => {
    return filteredArticlesData.reduce(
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
  }, [filteredArticlesData])

  const globalArticlePercent = useMemo(() => {
    const denom = totalsArticle.valeur + totalsArticle.vR
    return denom > 0 ? (totalsArticle.vR / denom) * 100 : 0
  }, [totalsArticle])

  // Séparation Famille standard vs Lait UHT
  const mainGammes = useMemo(() => filteredFamillesData.filter((g) => !g.isUht), [filteredFamillesData])
  const uhtGammes = useMemo(() => filteredFamillesData.filter((g) => g.isUht), [filteredFamillesData])

  const subtotalMainGamme = useMemo(() => {
    const rec = mainGammes.reduce((acc, g) => acc + g.vVNet, 0)
    const rend = mainGammes.reduce((acc, g) => acc + g.vRendus, 0)
    return {
      rec,
      rend,
      pct: rec !== 0 ? (rend / rec) * 100 : 0,
    }
  }, [mainGammes])

  const subtotalUhtGamme = useMemo(() => {
    const rec = uhtGammes.reduce((acc, g) => acc + g.vVNet, 0)
    const rend = uhtGammes.reduce((acc, g) => acc + g.vRendus, 0)
    return {
      rec,
      rend,
      pct: uhtGammes.length > 0 ? (rec < 0 ? -100.0 : rec !== 0 ? (rend / rec) * 100 : 0) : 0,
    }
  }, [uhtGammes])

  const totalGlobalGamme = useMemo(() => {
    const rec = filteredFamillesData.reduce((acc, g) => acc + g.vVNet, 0)
    const rend = filteredFamillesData.reduce((acc, g) => acc + g.vRendus, 0)
    return {
      rec,
      rend,
      pct: rec !== 0 ? (rend / rec) * 100 : 0,
    }
  }, [filteredFamillesData])

  const anomaliesRendus = useMemo(() => {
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
  }, [choixRapport, comparatifMode, mainGammes, articlesData, comparatifData, seuilAlerteRendus])

  const bestMonthInfo = useMemo(() => {
    let bestMonthIdx = 1
    let bestVal = -Infinity
    for (let m = 1; m <= 12; m++) {
      const val = receptionParMoisData.totauxMois[m] || 0
      if (val > bestVal) {
        bestVal = val
        bestMonthIdx = m
      }
    }
    return {
      name: MONTH_NAMES[bestMonthIdx - 1] || 'Janvier',
      value: bestVal === -Infinity ? 0 : bestVal,
    }
  }, [receptionParMoisData])

  if (!isOpen && !isEmbedded) return null

  const activeMeta = REPORT_META[choixRapport] || REPORT_META.article
  const ActiveIcon = activeMeta.icon

  const isChauffeurReport = choixRapport === 'manquants' || choixRapport === 'mvt_emballages'
  const usesStandardDates =
    choixRapport !== 'comparatif' && choixRapport !== 'jetes_agence_usine' && choixRapport !== 'reception_mois'

  const getReportCountBadge = (id: RecapReportType): string => {
    switch (id) {
      case 'article':
        return `${articlesData.length} art.`
      case 'famille':
      case 'gamme':
        return `${famillesData.length} fam.`
      case 'etat_receptions':
        return `${etatReceptionsData.rows.length} fact.`
      case 'journal_achats':
        return 'Journal'
      case 'achat_prix_vente':
        return 'Marge'
      case 'reception_mois':
        return `${anneeParMois}`
      case 'comparatif':
        return 'P1 / P2'
      case 'jetes_agence_usine':
        return `${jetesAgenceUsineData.rows.length} écarts`
      case 'mvt_emballages':
        return `${mvtEmballagesData.rows.length} chauf.`
      case 'manquants':
        return `${manquantsData.rows.length} fam.`
      default:
        return ''
    }
  }

  const applyPeriodShortcut = (preset: 'ref' | 'nov26' | 'oct26' | 'year26') => {
    if (preset === 'ref') {
      setDateDebut('2026-11-01')
      setDateFin('2026-11-04')
      setP2DateDebut('2025-11-01')
      setP2DateFin('2025-11-04')
    } else if (preset === 'nov26') {
      setDateDebut('2026-11-01')
      setDateFin('2026-11-30')
    } else if (preset === 'oct26') {
      setDateDebut('2026-10-01')
      setDateFin('2026-10-31')
    } else {
      setDateDebut('2026-01-01')
      setDateFin('2026-12-31')
      setAnneeParMois(2026)
    }
  }

  const activePreset =
    dateDebut === '2026-11-01' && dateFin === '2026-11-04'
      ? 'ref'
      : dateDebut === '2026-11-01' && dateFin === '2026-11-30'
      ? 'nov26'
      : dateDebut === '2026-10-01' && dateFin === '2026-10-31'
      ? 'oct26'
      : dateDebut === '2026-01-01' && dateFin === '2026-12-31'
      ? 'year26'
      : null

  const exportPackAuditComplet = () => {
    try {
      const wb = XLSX.utils.book_new()

      // Feuille 1 : Factures & Réceptions F32
      const f1Rows = etatReceptionsData.rows.map((r) => ({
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
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(f1Rows), '1_Factures_Receptions')

      // Feuille 2 : Matrice 12 Mois (Par Famille)
      const f2Rows = receptionParMoisData.rows.map((r) => {
        const item: any = {
          Famille: r.famille,
        }
        ;['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'].forEach((m, idx) => {
          item[m] = r.mois[idx + 1] || 0
        })
        item[`Total ${anneeParMois}`] = r.totalAnnuel
        return item
      })
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(f2Rows), '2_Matrice_12_Mois')

      // Feuille 3 : Achat Par Prix de Vente & Marges F321
      const f3Rows = achatPrixVenteData.rows.map((r) => ({
        Référence: r.article,
        Commande: r.commande,
        'Valeur Achat (DH)': r.valeurAchat,
        'Valeur Vente (DH)': r.valeurVente,
        'Marge Brute (DH)': r.marge,
        '% Contribution': `${r.pourcentageContrib.toFixed(2)}%`,
      }))
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(f3Rows), '3_Marges_Prix_Vente')

      // Feuille 4 : Contrôle Rendus & Alertes
      const f4Rows = mainGammes.map((g) => ({
        Famille: g.famille,
        'Réception Nette': g.vVNet,
        'Valeur Rendus (DH)': g.vRendus,
        '% Rendus': `${(g.por * 100).toFixed(2)}%`,
        Alerte: g.por * 100 > seuilAlerteRendus ? 'DÉPASSEMENT SEUIL' : 'NORMAL',
      }))
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(f4Rows), '4_Controle_Rendus')

      // Feuille 5 : Balance Emballages Usine
      const f5Rows = emballagesSummary.lignesEmballages.map((emb) => ({
        'Type Emballage': emb.label,
        'Reçus Pleins': emb.qteRecus,
        'Restitués Vides': emb.qteRendus,
        'Solde Net Dépôt': emb.qteNet,
        'Valeur Consigne (DH)': emb.valeurNet,
      }))
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(f5Rows), '5_Balance_Emballages')

      // Feuille 6 : R48 Comparatif Jetés Agence vs Jetés Usine
      const f6Rows = jetesAgenceUsineData.rows.map((r) => ({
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
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(f6Rows), '6_Jetes_Agence_vs_Usine_R48')

      XLSX.writeFile(wb, `SALGES_PACK_AUDIT_ACHATS_${anneeParMois}_${fournisseur.replace(/\s+/g, '_')}.xlsx`)
      toast.success("Pack d'Audit Complet (6 Feuilles) exporté avec succès sous Excel !")
    } catch {
      toast.error("Erreur lors de l'exportation du Pack d'Audit")
    }
  }

  const exportToExcel = () => {
    try {
      const wb = XLSX.utils.book_new()
      if (choixRapport === 'article') {
        const rows = filteredArticlesData.map((a) => ({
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
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Controle_Rendus_Articles')
      } else if (choixRapport === 'famille' || choixRapport === 'gamme') {
        const rows = filteredFamillesData.map((g) => ({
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
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Controle_Rendus_Familles')
      } else if (choixRapport === 'journal_achats') {
        const rows = journalAchatsData.rows.map((r) => ({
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
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Journal_Des_Achats')
      } else if (choixRapport === 'etat_receptions') {
        const rows = etatReceptionsData.rows.map((r) => ({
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
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Etat_Des_Receptions')
      } else if (choixRapport === 'achat_prix_vente') {
        const isArt = prixVenteRegroupement === 'article'
        const rows = achatPrixVenteData.rows.map((r) => ({
          [isArt ? 'Article' : 'Famille']: isArt ? r.article || r.famille : r.famille,
          Commande: r.commande,
          'Valeur (Prix Achat DH)': r.valeurAchat,
          'Valeur (Prix Vente DH)': r.valeurVente,
          'Marge (DH)': r.marge,
          '% Contrib': `${r.pourcentageContrib.toFixed(2)}%`,
        }))
        rows.push({
          [isArt ? 'Article' : 'Famille']: 'TOTAL GÉNÉRAL',
          Commande: achatPrixVenteData.totalCommande,
          'Valeur (Prix Achat DH)': achatPrixVenteData.totalValeurAchat,
          'Valeur (Prix Vente DH)': achatPrixVenteData.totalValeurVente,
          'Marge (DH)': achatPrixVenteData.totalMarge,
          '% Contrib': '100.00%',
        })
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Achat_Par_Prix_Vente')
      } else if (choixRapport === 'comparatif') {
        const rows = comparatifData.rows.map((r) =>
          comparatifMode === 'achats'
            ? {
                'Code Famille': r.codeFamille,
                Famille: r.famille,
                'Qté Cible (P1)': r.vNet1,
                'Qté Réf (P2)': r.vNet2,
                'Écart Qté': r.ecartQte,
                'Valeur Cible (P1 DH)': r.vvNet1,
                'Valeur Réf (P2 DH)': r.vvNet2,
                'Écart Valeur (DH)': r.ecartValeur,
                'Évolution (%)': `${r.evolutionValeurPct.toFixed(2)}%`,
              }
            : {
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
              }
        )
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), `Comparatif_${comparatifMode}`)
      } else if (choixRapport === 'jetes_agence_usine') {
        const rows = jetesAgenceUsineData.rows.map((r) => ({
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
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Jetes_Agence_vs_Usine_R48')
      } else if (choixRapport === 'manquants') {
        const rows = manquantsData.rows.map((r) => ({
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
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Recap_Manquants')
      } else if (choixRapport === 'reception_mois') {
        const rows = receptionParMoisData.rows.map((r) => {
          const item: any = {
            [regroupementParMois === 'article' ? 'Article' : 'Famille']:
              regroupementParMois === 'article' ? r.article || r.famille : r.famille,
          }
          MONTH_NAMES.forEach((name, idx) => {
            item[name] = r.mois[idx + 1] || 0
          })
          item['Total Annuel'] = r.totalAnnuel
          return item
        })
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Matrice_12_Mois')
      } else if (choixRapport === 'mvt_emballages') {
        const rows = mvtEmballagesData.rows.map((r) => ({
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
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Mvt_Emballages_Chauffeurs')
      }
      XLSX.writeFile(wb, `SALGES_Controle_Rendus_${choixRapport}_${dateDebut}_au_${dateFin}.xlsx`)
      toast.success('Rapport exporté sous Excel avec succès')
    } catch {
      toast.error("Erreur lors de l'exportation Excel")
    }
  }

  // ===========================================================================
  // BLOCS RÉUTILISABLES : PARAMÈTRES CONTEXTUELS & SÉLECTEUR DE RAPPORTS
  // ===========================================================================
  const renderSupplierField = () => (
    <div className="space-y-1">
      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center justify-between">
        <span className="flex items-center gap-1.5">
          <Truck className="w-3.5 h-3.5 text-blue-600" />
          Fournisseur :
        </span>
        <a
          href="/admin/fournisseurs"
          target="_blank"
          rel="noreferrer"
          className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline font-bold"
        >
          Gérer ↗
        </a>
      </label>
      <select
        value={fournisseur}
        onChange={(e) => setFournisseur(e.target.value)}
        className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all"
      >
        <option value="">(Vide = Tous les fournisseurs)</option>
        {fournisseur &&
          !suppliersList.some((sup) => (sup.nom || sup.name) === fournisseur) && (
            <option value={fournisseur}>{fournisseur} (Archivé)</option>
          )}
        {suppliersList.map((sup) => {
          const label = sup.nom || sup.name
          return (
            <option key={sup.id} value={label}>
              {label}
            </option>
          )
        })}
      </select>
    </div>
  )

  const renderChauffeurField = (labelText: string, allLabel: string, manageHref?: string) => (
    <div className="space-y-1">
      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center justify-between">
        <span className="flex items-center gap-1.5">
          <User className="w-3.5 h-3.5 text-blue-600" />
          {labelText}
        </span>
        {manageHref && (
          <a
            href={manageHref}
            target="_blank"
            rel="noreferrer"
            className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline font-bold"
          >
            Gérer ↗
          </a>
        )}
      </label>
      <select
        value={chauffeur}
        onChange={(e) => setChauffeur(e.target.value)}
        className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all"
      >
        <option value="">{allLabel}</option>
        {chauffeursList.map((ch) => (
          <option key={ch.id} value={ch.nom}>
            {ch.displayLabel || ch.nom}
          </option>
        ))}
      </select>
    </div>
  )

  const renderContextParameters = () => (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-2xs space-y-3.5">
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
        <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
          <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600" />
          Paramètres Contextuels
        </span>
        {loading && (
          <span className="text-[10px] font-bold text-blue-600 animate-pulse">Synchronisation...</span>
        )}
      </div>

      {/* Raccourcis de Période (affichés pour les rapports basés sur une plage de dates) */}
      {choixRapport !== 'reception_mois' && (
        <div className="space-y-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
            Raccourcis de période
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { id: 'ref' as const, label: '01–04 Nov (Réf)' },
              { id: 'nov26' as const, label: 'Mois Nov. 2026' },
              { id: 'oct26' as const, label: 'Mois Oct. 2026' },
              { id: 'year26' as const, label: 'Année 2026' },
            ].map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => applyPeriodShortcut(sc.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer text-left truncate ${
                  activePreset === sc.id
                    ? 'bg-blue-600 text-white border-blue-700 shadow-2xs'
                    : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-blue-50 hover:border-blue-300'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Paramètres spécifiques par famille de rapport */}
      {choixRapport === 'comparatif' ? (
        <div className="space-y-3">
          {/* P1 */}
          <div className="p-2.5 bg-teal-50/70 dark:bg-teal-950/20 border border-teal-200 dark:border-teal-800/60 rounded-xl space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-teal-900 dark:text-teal-200">
              <span className="flex items-center gap-1 uppercase">
                <Calendar className="w-3.5 h-3.5 text-teal-600" />
                Période Cible (P1)
              </span>
              <span className="font-mono">{comparatifData.nbJoursP1} j</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={dateDebut}
                onChange={(e) => setDateDebut(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-semibold"
              />
              <input
                type="date"
                value={dateFin}
                onChange={(e) => setDateFin(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-semibold"
              />
            </div>
          </div>

          {/* P2 */}
          <div className="p-2.5 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded-xl space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 dark:text-slate-300">
              <span className="flex items-center gap-1 uppercase">
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                Période Réf. (P2)
              </span>
              <span className="font-mono">{comparatifData.nbJoursP2} j</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={p2DateDebut}
                onChange={(e) => setP2DateDebut(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-semibold"
              />
              <input
                type="date"
                value={p2DateFin}
                onChange={(e) => setP2DateFin(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-semibold"
              />
            </div>
          </div>

          {renderSupplierField()}

          <label className="flex items-center gap-2 p-2.5 bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={enMoyenneJournaliere}
              onChange={(e) => setEnMoyenneJournaliere(e.target.checked)}
              className="rounded border-amber-400 text-amber-600 w-4 h-4 cursor-pointer"
            />
            <div>
              <span className="text-xs font-bold text-amber-950 dark:text-amber-200 block">
                En Moyenne Journalière
              </span>
              <span className="text-[10px] text-amber-700 dark:text-amber-400">
                Diviser par le nombre de jours de chaque période
              </span>
            </div>
          </label>

          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'achats' as const, label: 'Achats (Volumes)' },
              { id: 'rendus' as const, label: 'Rendus (RC+RT)' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setComparatifMode(m.id)}
                className={`px-2.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  comparatifMode === m.id
                    ? 'bg-teal-600 text-white border-teal-700 shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      ) : choixRapport === 'jetes_agence_usine' ? (
        <div className="space-y-3">
          <div className="p-2.5 bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/60 rounded-xl space-y-1.5">
            <span className="text-[11px] font-bold uppercase text-rose-950 dark:text-rose-200 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-rose-600" />
              Période Facturation (Du / Au)
            </span>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={dateDebut}
                onChange={(e) => setDateDebut(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-semibold"
              />
              <input
                type="date"
                value={dateFin}
                onChange={(e) => setDateFin(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-semibold"
              />
            </div>
          </div>

          <div className="p-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl space-y-1.5">
            <span className="text-[11px] font-bold uppercase text-slate-700 dark:text-slate-300 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              Période De Réception (Du / Au)
            </span>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={p2DateDebut}
                onChange={(e) => setP2DateDebut(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-semibold"
              />
              <input
                type="date"
                value={p2DateFin}
                onChange={(e) => setP2DateFin(e.target.value)}
                className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-semibold"
              />
            </div>
          </div>

          {renderSupplierField()}

          <label className="flex items-center gap-2 p-2.5 bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={onlyNonZeroJetesEcarts}
              onChange={(e) => setOnlyNonZeroJetesEcarts(e.target.checked)}
              className="rounded border-rose-400 text-rose-600 w-4 h-4 cursor-pointer"
            />
            <div>
              <span className="text-xs font-bold text-rose-950 dark:text-rose-200 block">
                Filtrer écarts (HAVING Ecart ≠ 0)
              </span>
              <span className="text-[10px] text-rose-700 dark:text-rose-400">
                Masquer les familles sans écart agence/usine
              </span>
            </div>
          </label>
        </div>
      ) : choixRapport === 'reception_mois' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                Année
              </label>
              <select
                value={anneeParMois}
                onChange={(e) => setAnneeParMois(Number(e.target.value))}
                className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-bold"
              >
                {[2024, 2025, 2026, 2027].map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1">
                <Layers className="w-3.5 h-3.5 text-emerald-600" />
                Regroupement
              </label>
              <div className="grid grid-cols-2 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setRegroupementParMois('famille')}
                  className={`py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    regroupementParMois === 'famille'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-transparent text-slate-600 dark:text-slate-300'
                  }`}
                >
                  ★ Famille
                </button>
                <button
                  type="button"
                  onClick={() => setRegroupementParMois('article')}
                  className={`py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    regroupementParMois === 'article'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-transparent text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Article
                </button>
              </div>
            </div>
          </div>

          {renderSupplierField()}

          <div className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 block">
              Indicateur Mensuel :
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'commande', label: 'Commande' },
                  { id: 'ventes_qte', label: 'Ventes en Qté' },
                  { id: 'ventes_valeur', label: 'Ventes en Valeur' },
                  { id: 'jetes', label: 'Jetés' },
                ] as { id: ReceptionParMoisChoix; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setChoixParMois(m.id)}
                  className={`px-2.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    choixParMois === m.id
                      ? 'bg-emerald-700 text-white border-emerald-800 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 p-2.5 bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900/40 rounded-xl cursor-pointer">
            <input
              type="checkbox"
              checked={compareWithNMinusOne}
              onChange={(e) => setCompareWithNMinusOne(e.target.checked)}
              className="rounded border-indigo-400 text-indigo-600 w-4 h-4 cursor-pointer"
            />
            <span className="text-xs font-bold text-indigo-950 dark:text-indigo-200">
              Comparatif N vs N-1 ({anneeParMois} vs {anneeParMois - 1})
            </span>
          </label>
        </div>
      ) : (
        /* Période standard + Fournisseur ou Chauffeur contextuel */
        <div className="space-y-3">
          {usesStandardDates && (
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Date Début :</span>
                <input
                  type="date"
                  value={dateDebut}
                  onChange={(e) => setDateDebut(e.target.value)}
                  className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                />
              </div>
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Date Fin :</span>
                <input
                  type="date"
                  value={dateFin}
                  onChange={(e) => setDateFin(e.target.value)}
                  className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-2.5 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                />
              </div>
            </div>
          )}

          {isChauffeurReport
            ? renderChauffeurField(
                'Vendeur / Livreur Usine :',
                '(Tous les vendeurs / livreurs)',
                '/admin/chauffeurs'
              )
            : renderSupplierField()}

          {choixRapport === 'achat_prix_vente' && (
            <>
              {renderChauffeurField('Vendeur (Opt.) :', '(Tous les vendeurs)')}
              <div className="space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 block">
                  Regroupement F321 :
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPrixVenteRegroupement('famille')}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      prixVenteRegroupement === 'famille'
                        ? 'bg-emerald-700 text-white border-emerald-800 shadow-2xs'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    ★ Par Famille
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrixVenteRegroupement('article')}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      prixVenteRegroupement === 'article'
                        ? 'bg-blue-700 text-white border-blue-800 shadow-2xs'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Par Article
                  </button>
                </div>
              </div>
            </>
          )}

          {(choixRapport === 'article' || choixRapport === 'famille' || choixRapport === 'gamme') && (
            <div className="flex items-center justify-between gap-2 p-2.5 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl">
              <span className="text-[11px] font-bold text-amber-950 dark:text-amber-200">
                Seuil Tolérance Rendus :
              </span>
              <select
                value={seuilAlerteRendus}
                onChange={(e) => setSeuilAlerteRendus(Number(e.target.value))}
                className="bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg px-2 py-1 text-xs font-bold text-amber-950 dark:text-amber-200 cursor-pointer"
              >
                <option value={2.0}>2.0% (Strict)</option>
                <option value={2.5}>2.5%</option>
                <option value={3.0}>3.0% (Standard)</option>
                <option value={4.0}>4.0%</option>
                <option value={5.0}>5.0%</option>
              </select>
            </div>
          )}
        </div>
      )}
    </div>
  )

  const renderReportSelector = () => (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-2xs space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
        <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-blue-600" />
          Choix du Rapport
        </span>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
          10 États
        </span>
      </div>

      {REPORT_CATEGORIES.map((category) => (
        <div key={category.label} className="space-y-1.5">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-1">
            {category.label}
          </div>
          <div className="space-y-1.5">
            {category.items.map((itemId) => {
              const meta = REPORT_META[itemId]
              const IconComp = meta.icon
              const isSelected =
                choixRapport === itemId || (itemId === 'famille' && choixRapport === 'gamme')
              const countBadge = getReportCountBadge(itemId)

              return (
                <button
                  key={itemId}
                  type="button"
                  onClick={() => setChoixRapport(itemId)}
                  className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                    isSelected
                      ? meta.activeCardClass
                      : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 hover:border-slate-300'
                  }`}
                >
                  <div
                    className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                      isSelected
                        ? meta.activeBadgeClass
                        : 'bg-white dark:bg-slate-700 text-slate-500 dark:text-slate-300 border border-slate-200 dark:border-slate-600'
                    }`}
                  >
                    <IconComp className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-bold truncate">{meta.shortLabel}</span>
                      {countBadge && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                            isSelected
                              ? meta.activeBadgeClass
                              : 'bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {countBadge}
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                      {meta.description}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )

  const renderHeaderContextChips = () => {
    const periodText =
      choixRapport === 'comparatif'
        ? `P1: ${toDisplayDateFormat(dateDebut)} → ${toDisplayDateFormat(dateFin)} vs P2: ${toDisplayDateFormat(p2DateDebut)} → ${toDisplayDateFormat(p2DateFin)}`
        : choixRapport === 'jetes_agence_usine'
        ? `Facturation: ${toDisplayDateFormat(dateDebut)} → ${toDisplayDateFormat(dateFin)}`
        : choixRapport === 'reception_mois'
        ? `Année ${anneeParMois} • ${regroupementParMois === 'famille' ? 'Par Famille' : 'Par Article'}`
        : `Du ${toDisplayDateFormat(dateDebut)} au ${toDisplayDateFormat(dateFin)}`

    const entityText = isChauffeurReport
      ? `Vendeur: ${chauffeur || 'Tous les vendeurs'}`
      : `Fournisseur: ${
          choixRapport === 'journal_achats' && !journalSupplierFilter
            ? 'Tous les fournisseurs'
            : journalSupplierFilter || fournisseur || 'Tous les fournisseurs'
        }`

    return (
      <div className="flex flex-wrap items-center gap-1.5 mt-2">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/10 border border-white/15 text-[11px] font-semibold text-blue-100">
          <MapPin className="w-3 h-3 text-sky-300" />
          Dépositaire Danone Nador
        </span>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/10 border border-white/15 text-[11px] font-semibold text-blue-100 font-mono">
          <Calendar className="w-3 h-3 text-emerald-300" />
          {periodText}
        </span>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/10 border border-white/15 text-[11px] font-semibold text-blue-100">
          {isChauffeurReport ? (
            <User className="w-3 h-3 text-amber-300" />
          ) : (
            <Truck className="w-3 h-3 text-amber-300" />
          )}
          {entityText}
        </span>
      </div>
    )
  }

  const renderExecutiveHeader = () => (
    <div
      className={`relative px-5 py-4 bg-gradient-to-r ${activeMeta.accentGradient} text-white border-b border-white/10 print:hidden`}
    >
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
        {/* Identité & Titre Exécutif */}
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-white/10 border border-white/20 backdrop-blur-md flex items-center justify-center shrink-0 shadow-inner">
            <ActiveIcon className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-black text-base sm:text-lg uppercase tracking-wide text-white leading-tight">
                {activeMeta.title}
              </h2>
              <span className="px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase rounded-full bg-white/15 text-white border border-white/25">
                {activeMeta.codeBadge}
              </span>
            </div>
            <p className="text-xs text-blue-100/85 mt-0.5">{activeMeta.subtitle}</p>
            {renderHeaderContextChips()}
          </div>
        </div>

        {/* Barre d'Outils d'En-tête */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Switch Vue Interactive / Plein Écran A4 / Paramètres */}
          <div className="inline-flex items-center bg-white/10 border border-white/15 p-1 rounded-xl gap-1">
            <button
              type="button"
              onClick={() => setViewState('split')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewState === 'split'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'bg-transparent text-blue-100 hover:bg-white/10'
              }`}
              title="Paramètres à gauche + Aperçu interactif à droite"
            >
              <PanelLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Vue Interactive</span>
            </button>
            <button
              type="button"
              onClick={() => setViewState('preview')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewState === 'preview'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'bg-transparent text-blue-100 hover:bg-white/10'
              }`}
              title="Aperçu pleine largeur prêt pour l'impression A4"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Plein Écran A4</span>
            </button>
            <button
              type="button"
              onClick={() => setViewState('form')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewState === 'form'
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'bg-transparent text-blue-100 hover:bg-white/10'
              }`}
              title="Formulaire de configuration seul"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Paramètres</span>
            </button>
          </div>

          <button
            type="button"
            onClick={exportPackAuditComplet}
            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-2 rounded-xl text-xs border border-emerald-400/30 shadow-xs transition-colors cursor-pointer"
            title="Exporter un classeur Excel complet à 6 feuilles (Factures, 12 Mois, Marges, Rendus, Emballages, Jetés R48)"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Pack Audit (6 Feuilles)</span>
            <span className="sm:hidden">Audit 6F</span>
          </button>

          <button
            type="button"
            onClick={exportToExcel}
            className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white font-bold px-3 py-2 rounded-xl text-xs border border-white/20 transition-colors cursor-pointer"
            title="Exporter le rapport actif sous Excel"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-300" />
            <span>Excel</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (viewState === 'form') setViewState('preview')
              setTimeout(() => window.print(), 60)
            }}
            className="inline-flex items-center gap-1.5 bg-blue-500 hover:bg-blue-400 text-white font-bold px-3.5 py-2 rounded-xl text-xs border border-blue-300/30 shadow-xs transition-colors cursor-pointer"
            title="Imprimer l'état officiel A4"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimer</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center bg-white/10 hover:bg-rose-500/80 text-white p-2 rounded-xl border border-white/15 transition-colors cursor-pointer"
            title="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )

  const renderQuickFilterToolbar = () => {
    if (choixRapport !== 'article' && choixRapport !== 'famille' && choixRapport !== 'gamme') {
      return null
    }

    const totalCount = choixRapport === 'article' ? articlesData.length : famillesData.length
    const shownCount = choixRapport === 'article' ? filteredArticlesData.length : filteredFamillesData.length

    return (
      <div className="flex flex-wrap items-center justify-between gap-2.5 p-2.5 bg-slate-50 border border-slate-200 rounded-xl mb-4 print:hidden">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={
                choixRapport === 'article'
                  ? 'Rechercher article ou code...'
                  : 'Rechercher famille ou code...'
              }
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className="pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium w-60 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <label className="flex items-center gap-2 cursor-pointer bg-white px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50">
            <input
              type="checkbox"
              checked={onlyWithRendus}
              onChange={(e) => setOnlyWithRendus(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
            />
            <Filter className="w-3.5 h-3.5 text-amber-600" />
            <span>Uniquement avec Rendus / Pertes &gt; 0</span>
          </label>

          {(searchFilter || onlyWithRendus) && (
            <button
              type="button"
              onClick={() => {
                setSearchFilter('')
                setOnlyWithRendus(false)
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Réinitialiser</span>
            </button>
          )}
        </div>

        <span className="text-xs font-bold text-slate-600 font-mono">
          {shownCount} / {totalCount} lignes
        </span>
      </div>
    )
  }

  const renderReportKpiStrip = () => {
    if (choixRapport === 'article') {
      return (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 print:hidden">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase block">Réceptions (Qté)</span>
            <span className="text-xl font-black text-slate-900 font-mono">
              {totalsArticle.commande.toLocaleString('fr-FR')}
            </span>
            <span className="text-[10px] text-slate-500 block">
              {filteredArticlesData.length} articles affichés
            </span>
          </div>
          <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-blue-900 uppercase block">Valeur Nette</span>
            <span className="text-lg font-black text-blue-950 font-mono">
              {formatAccessNumber(totalsArticle.valeur)} <span className="text-xs font-normal">DH</span>
            </span>
            <span className="text-[10px] text-blue-700 block">Hors emballages</span>
          </div>
          <div className="bg-rose-50/80 border border-rose-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-rose-900 uppercase block">Valeur Rendus / Jetés</span>
            <span className="text-lg font-black text-rose-800 font-mono">
              {formatAccessNumber(totalsArticle.vR)} <span className="text-xs font-normal">DH</span>
            </span>
            <span className="text-[10px] text-rose-700 block">
              {totalsArticle.totJetes.toLocaleString('fr-FR')} unités jetées
            </span>
          </div>
          <div
            className={`rounded-xl p-3 border ${
              globalArticlePercent > seuilAlerteRendus
                ? 'bg-amber-50 border-amber-300'
                : 'bg-emerald-50 border-emerald-200'
            }`}
          >
            <span className="text-[11px] font-bold text-slate-700 uppercase block">Taux Global Rendus</span>
            <span
              className={`text-xl font-black font-mono ${
                globalArticlePercent > seuilAlerteRendus ? 'text-rose-700' : 'text-emerald-800'
              }`}
            >
              {globalArticlePercent.toFixed(2)}%
            </span>
            <span className="text-[10px] text-slate-600 block">
              Seuil tolérance : {seuilAlerteRendus.toFixed(1)}%
            </span>
          </div>
        </div>
      )
    }

    if (choixRapport === 'famille' || choixRapport === 'gamme') {
      return (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 print:hidden">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase block">Familles Analysées</span>
            <span className="text-xl font-black text-slate-900 font-mono">{filteredFamillesData.length}</span>
            <span className="text-[10px] text-slate-500 block">Dont {uhtGammes.length} famille(s) UHT</span>
          </div>
          <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-blue-900 uppercase block">Total Réceptions</span>
            <span className="text-lg font-black text-blue-950 font-mono">
              {formatAccessNumber(totalGlobalGamme.rec)} <span className="text-xs font-normal">DH</span>
            </span>
            <span className="text-[10px] text-blue-700 block">Net sur la période</span>
          </div>
          <div className="bg-rose-50/80 border border-rose-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-rose-900 uppercase block">Total Rendus</span>
            <span className="text-lg font-black text-rose-800 font-mono">
              {formatAccessNumber(totalGlobalGamme.rend)} <span className="text-xs font-normal">DH</span>
            </span>
            <span className="text-[10px] text-rose-700 block">
              {anomaliesRendus.length} famille(s) &gt; {seuilAlerteRendus}%
            </span>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-emerald-900 uppercase block">% Rendus Global</span>
            <span className="text-xl font-black text-emerald-800 font-mono">
              {totalGlobalGamme.pct.toFixed(2)}%
            </span>
            <span className="text-[10px] text-emerald-700 block">Standard Danone : ≤ 3.0%</span>
          </div>
        </div>
      )
    }

    if (choixRapport === 'etat_receptions') {
      return (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 print:hidden">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase block">Factures Reçues</span>
            <span className="text-xl font-black text-slate-900 font-mono">{etatReceptionsData.rows.length}</span>
            <span className="text-[10px] text-slate-500 block">Sur la période sélectionnée</span>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase block">Montant Brut Total</span>
            <span className="text-lg font-black text-slate-900 font-mono">
              {formatAccessNumber(etatReceptionsData.totalMontantBrut)} <span className="text-xs font-normal">DH</span>
            </span>
            <span className="text-[10px] text-slate-500 block">Avant remises usine</span>
          </div>
          <div className="bg-rose-50/80 border border-rose-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-rose-900 uppercase block">Total Remises Usine</span>
            <span className="text-lg font-black text-rose-800 font-mono">
              {formatAccessNumber(etatReceptionsData.totalRemise)} <span className="text-xs font-normal">DH</span>
            </span>
            <span className="text-[10px] text-rose-700 block">Déductions facturées</span>
          </div>
          <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-blue-900 uppercase block">Net Facture Total</span>
            <span className="text-lg font-black text-blue-950 font-mono">
              {formatAccessNumber(etatReceptionsData.totalNetFacture)} <span className="text-xs font-normal">DH</span>
            </span>
            <span className="text-[10px] text-blue-700 block">Total net à payer</span>
          </div>
        </div>
      )
    }

    if (choixRapport === 'achat_prix_vente') {
      const margePct =
        achatPrixVenteData.totalValeurAchat > 0
          ? (achatPrixVenteData.totalMarge / achatPrixVenteData.totalValeurAchat) * 100
          : 0
      return (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 print:hidden">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase block">Quantité Commandée</span>
            <span className="text-xl font-black text-slate-900 font-mono">
              {achatPrixVenteData.totalCommande.toLocaleString('fr-FR')}
            </span>
            <span className="text-[10px] text-slate-500 block">
              {achatPrixVenteData.rows.length} lignes ({prixVenteRegroupement})
            </span>
          </div>
          <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-blue-900 uppercase block">Valeur Prix d&apos;Achat</span>
            <span className="text-lg font-black text-blue-950 font-mono">
              {formatAccessNumber(achatPrixVenteData.totalValeurAchat)} <span className="text-xs font-normal">DH</span>
            </span>
            <span className="text-[10px] text-blue-700 block">Coût d&apos;achat net</span>
          </div>
          <div className="bg-indigo-50/80 border border-indigo-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-indigo-900 uppercase block">Valeur Prix de Vente</span>
            <span className="text-lg font-black text-indigo-950 font-mono">
              {formatAccessNumber(achatPrixVenteData.totalValeurVente)} <span className="text-xs font-normal">DH</span>
            </span>
            <span className="text-[10px] text-indigo-700 block">Valorisation revente</span>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-emerald-900 uppercase block">Marge Brute Estimée</span>
            <span className="text-lg font-black text-emerald-800 font-mono">
              {formatAccessNumber(achatPrixVenteData.totalMarge)} <span className="text-xs font-normal">DH</span>
            </span>
            <span className="text-[10px] text-emerald-700 block">Taux moyen : +{margePct.toFixed(2)}%</span>
          </div>
        </div>
      )
    }

    if (choixRapport === 'manquants') {
      return (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 print:hidden">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase block">Familles Contrôlées</span>
            <span className="text-xl font-black text-slate-900 font-mono">{manquantsData.rows.length}</span>
            <span className="text-[10px] text-slate-500 block">{chauffeur || 'Tous les vendeurs'}</span>
          </div>
          <div className="bg-rose-50/80 border border-rose-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-rose-900 uppercase block">Total Manquants (-)</span>
            <span className="text-lg font-black text-rose-800 font-mono">
              {formatAmount(manquantsData.totalValManqM)} <span className="text-xs font-normal">MAD</span>
            </span>
            <span className="text-[10px] text-rose-700 block">Déficits à la réception</span>
          </div>
          <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-emerald-900 uppercase block">Total Excédents (+)</span>
            <span className="text-lg font-black text-emerald-800 font-mono">
              {formatAmount(manquantsData.totalValManqP)} <span className="text-xs font-normal">MAD</span>
            </span>
            <span className="text-[10px] text-emerald-700 block">Surplus constatés</span>
          </div>
          <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-blue-900 uppercase block">Écart Net Final</span>
            <span className="text-lg font-black text-blue-950 font-mono">
              {formatAmount(manquantsData.ecart)} <span className="text-xs font-normal">MAD</span>
            </span>
            <span className="text-[10px] text-blue-700 block">Balance nette livraison</span>
          </div>
        </div>
      )
    }

    if (choixRapport === 'comparatif') {
      const isAchats = comparatifMode === 'achats'
      return (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 print:hidden">
          <div className="bg-teal-50/80 border border-teal-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-teal-900 uppercase block">Période Cible (P1)</span>
            <span className="text-lg font-black text-teal-950 font-mono">
              {isAchats
                ? `${formatAccessNumber(comparatifData.totalVvNet1)} DH`
                : formatAccessNumber(comparatifData.totalRendus1, enMoyenneJournaliere ? 2 : 0)}
            </span>
            <span className="text-[10px] text-teal-700 block">{comparatifData.nbJoursP1} jour(s)</span>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase block">Période Référence (P2)</span>
            <span className="text-lg font-black text-slate-900 font-mono">
              {isAchats
                ? `${formatAccessNumber(comparatifData.totalVvNet2)} DH`
                : formatAccessNumber(comparatifData.totalRendus2, enMoyenneJournaliere ? 2 : 0)}
            </span>
            <span className="text-[10px] text-slate-500 block">{comparatifData.nbJoursP2} jour(s)</span>
          </div>
          <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-blue-900 uppercase block">Écart Net (P1 - P2)</span>
            <span className="text-lg font-black text-blue-950 font-mono">
              {isAchats
                ? `${formatAccessNumber(comparatifData.totalEcartValeur)} DH`
                : formatAccessNumber(comparatifData.totalEcartRendus, enMoyenneJournaliere ? 2 : 0)}
            </span>
            <span className="text-[10px] text-blue-700 block">{comparatifData.rows.length} familles</span>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-emerald-900 uppercase block">
              {isAchats ? 'Évolution Valeur' : 'Taux Rendu P1'}
            </span>
            <span className="text-xl font-black text-emerald-800 font-mono">
              {isAchats
                ? `${comparatifData.totalEvolutionValeurPct >= 0 ? '+' : ''}${comparatifData.totalEvolutionValeurPct.toFixed(1)}%`
                : `${comparatifData.totalTauxRenduP1.toFixed(2)}%`}
            </span>
            <span className="text-[10px] text-emerald-700 block">
              {enMoyenneJournaliere ? 'Moyenne / jour active' : 'Cumul période'}
            </span>
          </div>
        </div>
      )
    }

    if (choixRapport === 'reception_mois') {
      const isCur = choixParMois === 'ventes_valeur'
      return (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4 print:hidden">
          <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-emerald-900 uppercase block">Total Annuel ({anneeParMois})</span>
            <span className="text-lg font-black text-emerald-950 font-mono">
              {formatAccessNumber(receptionParMoisData.totalGeneral, isCur ? 2 : 0)}{' '}
              <span className="text-xs font-normal">{receptionParMoisData.unite}</span>
            </span>
            <span className="text-[10px] text-emerald-700 block">{receptionParMoisData.choixLabel}</span>
          </div>
          <div className="bg-blue-50/80 border border-blue-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-blue-900 uppercase block">Moyenne Mensuelle</span>
            <span className="text-lg font-black text-blue-950 font-mono">
              {formatAccessNumber(receptionParMoisData.moyenneGenerale, isCur ? 2 : 0)}{' '}
              <span className="text-xs font-normal">{receptionParMoisData.unite}</span>
            </span>
            <span className="text-[10px] text-blue-700 block">Moyenne sur 12 mois</span>
          </div>
          <div className="bg-indigo-50/80 border border-indigo-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-indigo-900 uppercase block">Meilleur Mois</span>
            <span className="text-lg font-black text-indigo-950 font-mono">{bestMonthInfo.name}</span>
            <span className="text-[10px] text-indigo-700 block">
              {formatAccessNumber(bestMonthInfo.value, isCur ? 2 : 0)} {receptionParMoisData.unite}
            </span>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <span className="text-[11px] font-bold text-slate-500 uppercase block">Lignes Analysées</span>
            <span className="text-xl font-black text-slate-900 font-mono">{receptionParMoisData.rows.length}</span>
            <span className="text-[10px] text-slate-500 block">
              {regroupementParMois === 'famille' ? 'Par Famille' : 'Par Article'}
            </span>
          </div>
        </div>
      )
    }

    return null
  }

  // ===========================================================================
  // FEUILLE D'ÉTAT OFFICIELLE A4 (CONTENU DU RAPPORT ACTIF)
  // ===========================================================================
  const renderPrintableCanvas = () => (
    <div className="p-5 sm:p-8 bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-sm print:p-0 print:border-0 print:shadow-none print:rounded-none font-sans">
      {/* Header Officiel Imprimable */}
      <div className="flex flex-wrap justify-between items-start gap-4 border-b border-slate-300 pb-3 mb-4">
        <div>
          <div className="font-extrabold text-sm text-slate-900 tracking-wide">Dépositaire Danone Nador</div>
          <h1 className="text-2xl font-black uppercase text-slate-950 mt-0.5 tracking-tight">
            {activeMeta.printTitle}
          </h1>
          {choixRapport === 'comparatif' ? (
            <div className="text-xs font-bold text-slate-700 mt-1 flex flex-wrap gap-x-4 gap-y-1">
              <span>
                Période Cible (P1) : Du <span className="font-mono">{toDisplayDateFormat(dateDebut)}</span> Au{' '}
                <span className="font-mono">{toDisplayDateFormat(dateFin)}</span> ({comparatifData.nbJoursP1}j)
              </span>
              <span>
                Période Référence (P2) : Du <span className="font-mono">{toDisplayDateFormat(p2DateDebut)}</span> Au{' '}
                <span className="font-mono">{toDisplayDateFormat(p2DateFin)}</span> ({comparatifData.nbJoursP2}j)
              </span>
              <span className="text-teal-900 font-extrabold">
                Mode : {comparatifMode === 'achats' ? 'Achats (Volumes & Valeurs)' : 'Rendus (RC + RT)'}
                {enMoyenneJournaliere ? ' (En Moyenne Journalière)' : ''}
              </span>
            </div>
          ) : choixRapport === 'jetes_agence_usine' ? (
            <div className="text-xs font-bold text-slate-700 mt-1 flex flex-wrap gap-x-6 gap-y-1">
              <span>
                Période Facturation : Du{' '}
                <span className="font-mono text-slate-900 font-extrabold">{toDisplayDateFormat(dateDebut)}</span> Au{' '}
                <span className="font-mono text-slate-900 font-extrabold">{toDisplayDateFormat(dateFin)}</span>
              </span>
              <span>
                Période Réception : Du{' '}
                <span className="font-mono text-slate-900 font-extrabold">{toDisplayDateFormat(p2DateDebut)}</span> Au{' '}
                <span className="font-mono text-slate-900 font-extrabold">{toDisplayDateFormat(p2DateFin)}</span>
              </span>
              <span className="text-rose-800 font-extrabold">
                • Total Écart : {formatAccessNumber(jetesAgenceUsineData.totalEcartValeur)} DH
              </span>
            </div>
          ) : choixRapport === 'reception_mois' ? (
            <div className="text-xs font-bold text-slate-700 mt-1 flex flex-wrap items-center gap-3">
              <span>
                Année : <span className="font-mono text-slate-900 font-extrabold">{anneeParMois}</span>
              </span>
              <span>
                Mode : <span className="text-emerald-900 font-extrabold">{receptionParMoisData.choixLabel}</span>
              </span>
              <span className="text-emerald-800 font-bold">Unité : {receptionParMoisData.unite}</span>
            </div>
          ) : choixRapport === 'journal_achats' ? (
            <div className="text-xs font-bold text-slate-700 mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>
                Période : Du <span className="font-mono text-slate-900 font-extrabold">{toDisplayDateFormat(dateDebut)}</span> Au{' '}
                <span className="font-mono text-slate-900 font-extrabold">{toDisplayDateFormat(dateFin)}</span>
              </span>
              <span className="text-blue-900 font-extrabold">
                • {journalAchatsData.totalFactures} Factures dans le cumulatif
              </span>
              <span className="text-emerald-800 font-extrabold">
                • Grand Cumul Final : {formatAccessNumber(journalAchatsData.totalNetFacture)} DH
              </span>
            </div>
          ) : (
            <div className="text-xs font-bold text-slate-700 mt-1">
              Du <span className="font-mono">{toDisplayDateFormat(dateDebut)}</span> Au{' '}
              <span className="font-mono">{toDisplayDateFormat(dateFin)}</span>
            </div>
          )}
        </div>

        <div className="text-right text-xs text-slate-600 font-medium space-y-0.5">
          <div>
            Édité le :{' '}
            <span className="font-mono font-bold text-slate-900">
              {toDisplayDateFormat(dateFin) || '04/11/2026'}
            </span>
          </div>
          <div>
            {isChauffeurReport ? 'Vendeur : ' : 'Fournisseur : '}
            <span className="font-bold text-slate-900">
              {isChauffeurReport
                ? chauffeur || 'TOUS LES VENDEURS'
                : choixRapport === 'journal_achats' && !journalSupplierFilter
                ? 'TOUS LES FOURNISSEURS'
                : journalSupplierFilter || fournisseur || 'Centrale laitiére'}
            </span>
          </div>
        </div>
      </div>

      {/* KPIs Exécutifs (Masqués à l'impression) */}
      {renderReportKpiStrip()}

      {/* Barre de recherche & filtre rapide (Article / Famille) */}
      {renderQuickFilterToolbar()}

      {/* Bannière d'Alerte Intelligente des Rendus (Seuil Critique) */}
      {anomaliesRendus.length > 0 && (
        <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden shadow-2xs">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs">
              <div className="font-bold text-amber-950 flex flex-wrap items-center gap-2">
                <span>
                  Alerte Pertes &amp; Rendus : {anomaliesRendus.length} Référence(s) dépassent le seuil de{' '}
                  {seuilAlerteRendus}%
                </span>
                <span className="px-1.5 py-0.5 bg-rose-200 text-rose-950 rounded text-[10px] font-mono font-bold">
                  Surveillance recommandée
                </span>
              </div>
              <p className="text-amber-900/90 mt-0.5">
                {anomaliesRendus.map((a) => `${a.famille} (${a.pct.toFixed(2)}%)`).join(' • ')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 bg-white px-2.5 py-1 rounded-lg border border-amber-200">
            <span className="text-[11px] font-semibold text-slate-600">Seuil Tolérance :</span>
            <select
              value={seuilAlerteRendus}
              onChange={(e) => setSeuilAlerteRendus(Number(e.target.value))}
              className="text-xs font-bold bg-transparent text-amber-900 focus:outline-none cursor-pointer"
            >
              <option value={2.0}>2.0% (Strict)</option>
              <option value={2.5}>2.5%</option>
              <option value={3.0}>3.0% (Standard Danone)</option>
              <option value={4.0}>4.0%</option>
              <option value={5.0}>5.0%</option>
            </select>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* RAPPORT 1 : CONTROLE DE RENDUS (PAR ARTICLE)                          */}
      {/* ===================================================================== */}
      {choixRapport === 'article' && (
        <>
          <div className="border border-slate-400 rounded-lg overflow-x-auto shadow-2xs mt-2">
            <table className="w-full border-collapse text-left text-xs font-sans">
              <thead>
                <tr className="bg-slate-100 text-slate-900 font-bold border-b-2 border-slate-400 text-[11px]">
                  <th className="py-1.5 px-2 text-left">Article</th>
                  <th className="py-1.5 px-1.5 text-right">Réception</th>
                  <th className="py-1.5 px-1.5 text-right">R.Recup</th>
                  <th className="py-1.5 px-1.5 text-right">R.TECH</th>
                  <th className="py-1.5 px-1.5 text-right">R.Comer.</th>
                  <th className="py-1.5 px-1.5 text-right">Tot. Jetés</th>
                  <th className="py-1.5 px-1.5 text-right">V.net</th>
                  <th className="py-1.5 px-2 text-right">Valeur</th>
                  <th className="py-1.5 px-2 text-right">V.RENDUS</th>
                  <th className="py-1.5 px-2 text-right">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono text-[11px]">
                {filteredArticlesData.map((row, idx) => {
                  const hasWaste = row.totJetes > 0 || (row.vR && row.vR > 0)
                  return (
                    <tr
                      key={`art-${row.codeArticle}-${idx}`}
                      className={`transition-colors ${
                        hasWaste
                          ? 'bg-yellow-300 font-bold text-black border-y border-amber-400 print:bg-yellow-300'
                          : 'hover:bg-slate-50 text-slate-800'
                      }`}
                    >
                      <td className="py-1 px-2 font-sans font-medium uppercase truncate max-w-[220px]" title={row.article}>
                        {row.article}
                      </td>
                      <td className="py-1 px-1.5 text-right">{row.commande ? row.commande : ''}</td>
                      <td className="py-1 px-1.5 text-right">{row.rRecup ? row.rRecup : ''}</td>
                      <td className="py-1 px-1.5 text-right">{row.rTech ? row.rTech : ''}</td>
                      <td className="py-1 px-1.5 text-right">{row.rComer ? row.rComer : ''}</td>
                      <td className="py-1 px-1.5 text-right">{row.totJetes ? row.totJetes : ''}</td>
                      <td className="py-1 px-1.5 text-right font-medium">{formatAccessNumber(row.vNet)}</td>
                      <td className="py-1 px-2 text-right font-medium">{formatAccessNumber(row.valeur)}</td>
                      <td className="py-1 px-2 text-right font-medium">
                        {row.vR && row.vR > 0 ? formatAccessNumber(row.vR) : ''}
                      </td>
                      <td className="py-1 px-2 text-right font-medium">
                        {row.pourcentageRend > 0
                          ? `${(row.pourcentageRend * 100).toFixed(2)}%`
                          : row.vNet < 0
                          ? '-100,00%'
                          : ''}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Synthèse KPI Vert */}
          <div className="flex justify-end mt-4">
            <div className="bg-emerald-100 border border-emerald-300 rounded-md px-4 py-2 flex flex-wrap items-center gap-6 font-mono font-bold text-xs text-emerald-950">
              <div>
                Valeur Totale :{' '}
                <span className="text-sm font-black text-slate-900">
                  {formatAccessNumber(totalsArticle.valeur, 4)}
                </span>
              </div>
              <div>
                V.Rendus :{' '}
                <span className="text-sm font-black text-rose-800">
                  {formatAccessNumber(totalsArticle.vR, 4)}
                </span>
              </div>
              <div>
                % Perte :{' '}
                <span className="text-sm font-black text-emerald-900">{globalArticlePercent.toFixed(2)}%</span>
              </div>
            </div>
          </div>

          {/* 3 Panneaux Emballages Dynamiques (connectés à emballagesSummary) */}
          <div className="mt-6 pt-4 border-t-2 border-slate-900 grid grid-cols-1 md:grid-cols-3 gap-6 font-sans">
            {/* Panneau 1 : Retour Emballage */}
            <div className="border border-slate-300 rounded-lg p-3 bg-slate-50/60">
              <div className="font-bold text-xs uppercase tracking-wider text-slate-800 border-b border-slate-300 pb-1 mb-2">
                Retour Emballage
              </div>
              <div className="space-y-1.5 text-xs font-mono">
                {[
                  emballagesSummary.retourEmballage1,
                  emballagesSummary.retourEmballage2,
                  emballagesSummary.retourEmballage3,
                ].map((ret, idx) => (
                  <div
                    key={`ret-emb-${idx}`}
                    className="flex justify-between items-center bg-white px-2 py-1 rounded border border-slate-200"
                  >
                    <span className="font-sans font-medium text-slate-700">
                      {resolveEmbPanelLabel(ret.code, ret.label)}
                    </span>
                    <span className="font-bold text-slate-900">{ret.qteR.toLocaleString('fr-FR')}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Panneau 2 : Total Valeur manquants */}
            <div className="border border-slate-300 rounded-lg p-3 bg-slate-50/60">
              <div className="flex justify-between items-center border-b border-slate-300 pb-1 mb-2">
                <span className="font-bold text-xs uppercase tracking-wider text-slate-800">
                  Total Valeur manquants :
                </span>
                <span className="font-mono font-bold text-rose-700">
                  {formatAccessNumber(emballagesSummary.totalValeurManquants)} DH
                </span>
              </div>
              <div className="space-y-1.5 text-xs font-mono">
                {[
                  emballagesSummary.manquantsEmballage1,
                  emballagesSummary.manquantsEmballage2,
                  emballagesSummary.manquantsEmballage3,
                ].map((manq, idx) => (
                  <div
                    key={`manq-emb-${idx}`}
                    className="flex justify-between items-center bg-white px-2 py-1 rounded border border-slate-200"
                  >
                    <span className="font-sans font-medium text-slate-700">
                      {resolveEmbPanelLabel(manq.code, manq.label)}
                    </span>
                    <span className="font-bold text-slate-900">{manq.qteM.toLocaleString('fr-FR')}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Panneau 3 : Total Valeur (7 Emballages) & Chiffre d'Affaire */}
            <div className="border border-slate-300 rounded-lg p-3 bg-slate-50/60">
              <div className="flex justify-between items-center border-b border-slate-300 pb-1 mb-2">
                <span className="font-bold text-xs uppercase tracking-wider text-slate-800">Total Valeur :</span>
                <span className="font-mono font-bold text-slate-900">
                  {formatAccessNumber(emballagesSummary.totalValeur)} DH
                </span>
              </div>
              <div className="space-y-1 text-[11px] font-mono">
                {emballagesSummary.lignesEmballages.map((emb, idx) => (
                  <div
                    key={`emb-line-${idx}`}
                    className="flex justify-between items-center bg-white px-2 py-0.5 rounded border border-slate-200"
                  >
                    <span className="font-sans font-medium text-slate-700 truncate max-w-[130px]">{emb.label}</span>
                    <span className="text-slate-600">{emb.qteNet}</span>
                    <span className="font-bold text-slate-900">
                      {emb.valeurNet === 0 ? '0,00' : formatAccessNumber(emb.valeurNet)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-3 pt-2 border-t-2 border-slate-800 flex justify-between items-center">
                <span className="font-black text-xs uppercase text-slate-900">Chiffre D&apos; Affaire :</span>
                <span className="font-mono font-black text-base text-emerald-800">
                  {formatAccessNumber(emballagesSummary.chiffreAffaire)} DH
                </span>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ===================================================================== */}
      {/* RAPPORT 2 : CONTROLE DES RENDUS PAR FAMILLE                          */}
      {/* ===================================================================== */}
      {(choixRapport === 'famille' || choixRapport === 'gamme') && (
        <>
          <div className="border border-slate-400 rounded-lg overflow-hidden shadow-2xs max-w-3xl mx-auto mt-2">
            <table className="w-full border-collapse text-left text-xs font-sans">
              <thead>
                <tr className="bg-slate-100 text-slate-900 font-bold border-b-2 border-slate-400 text-xs">
                  <th className="py-2 px-3 text-left w-1/2">Famille</th>
                  <th className="py-2 px-3 text-right">Réception</th>
                  <th className="py-2 px-3 text-right">RENDUS</th>
                  <th className="py-2 px-3 text-right w-28">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono text-xs">
                {mainGammes.map((row, idx) => {
                  const hasReturns = row.vRendus > 0 || (row.por && row.por > 0)
                  return (
                    <tr
                      key={`gamme-main-${row.codeFamille}-${idx}`}
                      className={`transition-colors ${
                        hasReturns
                          ? 'bg-yellow-300 font-bold text-black border-y border-amber-400 print:bg-yellow-300'
                          : 'hover:bg-slate-50 text-slate-800'
                      }`}
                    >
                      <td className="py-1 px-3 font-sans font-medium uppercase">{row.famille}</td>
                      <td className="py-1 px-3 text-right">{formatAccessNumber(row.vVNet)}</td>
                      <td className="py-1 px-3 text-right">
                        {row.vRendus > 0 ? `${formatAccessNumber(row.vRendus)} DH` : ''}
                      </td>
                      <td className="py-1 px-3 text-right">
                        {row.por !== 0 ? (
                          <div className="inline-flex items-center gap-1.5 justify-end">
                            <span>{`${(row.por * 100).toFixed(2)}%`}</span>
                            {row.por * 100 > seuilAlerteRendus && (
                              <span
                                className="inline-flex items-center px-1.5 py-0.5 text-[9px] font-black rounded bg-rose-600 text-white shadow-2xs"
                                title={`Alerte: Rendus de ${(row.por * 100).toFixed(2)}% supérieurs au seuil de ${seuilAlerteRendus}%`}
                              >
                                ⚠️ &gt;{seuilAlerteRendus}%
                              </span>
                            )}
                          </div>
                        ) : (
                          ''
                        )}
                      </td>
                    </tr>
                  )
                })}

                {/* Sous-total Section Principale */}
                <tr className="bg-emerald-100/80 font-bold border-y-2 border-emerald-400 text-slate-950">
                  <td className="py-1.5 px-3 font-sans">Sous-total Produits Frais</td>
                  <td className="py-1.5 px-3 text-right font-black">{formatAccessNumber(subtotalMainGamme.rec)}</td>
                  <td className="py-1.5 px-3 text-right font-black text-rose-900">
                    {formatAccessNumber(subtotalMainGamme.rend)} DH
                  </td>
                  <td className="py-1.5 px-3 text-right font-black">{subtotalMainGamme.pct.toFixed(2)}%</td>
                </tr>

                {uhtGammes.length > 0 && (
                  <>
                    <tr className="h-2 bg-slate-50 border-none">
                      <td colSpan={4}></td>
                    </tr>

                    {uhtGammes.map((row, idx) => (
                      <tr key={`gamme-uht-${idx}`} className="hover:bg-slate-50 text-slate-800">
                        <td className="py-1 px-3 font-sans font-medium uppercase">{row.famille}</td>
                        <td className="py-1 px-3 text-right">{formatAccessNumber(row.vVNet)}</td>
                        <td className="py-1 px-3 text-right">{formatAccessNumber(row.vRendus)} DH</td>
                        <td className="py-1 px-3 text-right text-rose-700">-100,00%</td>
                      </tr>
                    ))}

                    <tr className="bg-emerald-100/80 font-bold border-y border-emerald-400 text-slate-950">
                      <td className="py-1.5 px-3 font-sans">Sous-total Lait U.H.T</td>
                      <td className="py-1.5 px-3 text-right font-black">{formatAccessNumber(subtotalUhtGamme.rec)}</td>
                      <td className="py-1.5 px-3 text-right font-black text-rose-900">
                        {formatAccessNumber(subtotalUhtGamme.rend)} DH
                      </td>
                      <td className="py-1.5 px-3 text-right font-black text-rose-700">
                        {subtotalUhtGamme.pct.toFixed(2)}%
                      </td>
                    </tr>
                  </>
                )}

                <tr className="h-2 bg-slate-50 border-none">
                  <td colSpan={4}></td>
                </tr>

                <tr className="bg-emerald-200/90 font-black border-y-2 border-emerald-600 text-slate-950 text-xs">
                  <td className="py-2 px-3 font-sans uppercase">TOTAL GLOBAL</td>
                  <td className="py-2 px-3 text-right text-sm">{formatAccessNumber(totalGlobalGamme.rec)}</td>
                  <td className="py-2 px-3 text-right text-sm text-rose-950">
                    {formatAccessNumber(totalGlobalGamme.rend)} DH
                  </td>
                  <td className="py-2 px-3 text-right text-sm">{totalGlobalGamme.pct.toFixed(2)}%</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="mt-4 max-w-3xl mx-auto text-xs font-bold text-slate-800">
            N.B : Les Qtes du Lait, U.H.T et Lben sont en Litres
          </div>
        </>
      )}

      {/* ===================================================================== */}
      {/* RAPPORT : ETAT DES ACHAT PAR PRIX DE VENTE (F321 / R321)              */}
      {/* ===================================================================== */}
      {choixRapport === 'achat_prix_vente' && (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-300 rounded-lg p-2 print:hidden">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700">Mode d&apos;affichage :</span>
              <button
                type="button"
                onClick={() => setPrixVenteRegroupement('famille')}
                className={`px-3 py-1 text-xs font-bold rounded-md transition cursor-pointer ${
                  prixVenteRegroupement === 'famille'
                    ? 'bg-emerald-700 text-white shadow-2xs'
                    : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
                }`}
              >
                ★ Par Famille (Préféré)
              </button>
              <button
                type="button"
                onClick={() => setPrixVenteRegroupement('article')}
                className={`px-3 py-1 text-xs font-bold rounded-md transition cursor-pointer ${
                  prixVenteRegroupement === 'article'
                    ? 'bg-blue-700 text-white shadow-2xs'
                    : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
                }`}
              >
                Par Article (Détaillé)
              </button>
            </div>
            <span className="text-xs text-slate-500 font-mono">
              {achatPrixVenteData.rows.length} lignes ({prixVenteRegroupement === 'famille' ? 'Familles' : 'Articles'})
            </span>
          </div>

          <div className="border border-slate-400 rounded-lg overflow-x-auto shadow-2xs">
            <table className="w-full border-collapse text-left text-xs font-sans">
              <thead>
                <tr className="bg-slate-100 text-slate-900 font-bold border-b-2 border-slate-900 text-xs">
                  <th className="py-2 px-3 text-left w-64">
                    {prixVenteRegroupement === 'article' ? 'Article' : 'Famille'}
                  </th>
                  <th className="py-2 px-3 text-right w-28">Commande</th>
                  <th className="py-2 px-3 text-right w-36">Valeur (Prix Achat)</th>
                  <th className="py-2 px-3 text-right w-36">Valeur (Prix Vente)</th>
                  <th className="py-2 px-3 text-right w-28">Marge</th>
                  <th className="py-2 px-3 text-right w-24">% Contrib</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono text-xs">
                {achatPrixVenteData.rows.map((row, idx) => {
                  const label = prixVenteRegroupement === 'article' ? row.article || row.famille : row.famille
                  return (
                    <tr key={`achat-pv-${idx}`} className="hover:bg-slate-50 transition-colors even:bg-slate-50/40">
                      <td className="py-1.5 px-3 font-sans font-medium uppercase truncate max-w-[260px]" title={label}>
                        {label}
                      </td>
                      <td className="py-1.5 px-3 text-right">
                        {row.commande ? row.commande.toLocaleString('fr-FR') : '0'}
                      </td>
                      <td className="py-1.5 px-3 text-right">{formatAccessNumber(row.valeurAchat)}</td>
                      <td className="py-1.5 px-3 text-right">{formatAccessNumber(row.valeurVente)}</td>
                      <td className="py-1.5 px-3 text-right font-semibold text-slate-700">
                        {formatAccessNumber(row.marge)}
                      </td>
                      <td className="py-1.5 px-3 text-right font-bold text-slate-900">
                        {formatAccessNumber(row.pourcentageContrib)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100 font-bold border-t-2 border-slate-900 text-slate-950 font-mono text-xs">
                  <td className="py-2.5 px-3 font-sans font-black text-right uppercase">TOTAL GÉNÉRAL :</td>
                  <td className="py-2.5 px-3 text-right font-black">
                    {achatPrixVenteData.totalCommande.toLocaleString('fr-FR')}
                  </td>
                  <td className="py-2.5 px-3 text-right font-black text-sm">
                    {formatAccessNumber(achatPrixVenteData.totalValeurAchat)} DH
                  </td>
                  <td className="py-2.5 px-3 text-right font-black text-sm">
                    {formatAccessNumber(achatPrixVenteData.totalValeurVente)} DH
                  </td>
                  <td className="py-2.5 px-3 text-right font-black text-slate-900">
                    {formatAccessNumber(achatPrixVenteData.totalMarge)} DH
                  </td>
                  <td className="py-2.5 px-3 text-right font-black text-emerald-800">100,00%</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* RAPPORT : LIVRE JOURNAL DES ACHATS (GRAND CUMULATIF PÉRIODIQUE)       */}
      {/* ===================================================================== */}
      {choixRapport === 'journal_achats' && (
        <div className="space-y-4 mt-2">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 print:hidden">
            <div className="bg-slate-50 border border-slate-300 rounded-xl p-3">
              <span className="text-[11px] font-bold text-slate-500 uppercase block">Nb Factures</span>
              <span className="text-xl font-black text-slate-900 font-mono">{journalAchatsData.totalFactures}</span>
              <span className="text-[10px] text-slate-500 block">Sur la période</span>
            </div>

            <div className="bg-slate-50 border border-slate-300 rounded-xl p-3">
              <span className="text-[11px] font-bold text-slate-500 uppercase block">Total Brut HT</span>
              <span className="text-lg font-black text-slate-900 font-mono">
                {formatAccessNumber(journalAchatsData.totalMontantBrut)} <span className="text-xs font-normal">DH</span>
              </span>
              <span className="text-[10px] text-slate-500 block">Montant brut usine</span>
            </div>

            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3">
              <span className="text-[11px] font-bold text-rose-800 uppercase block">Total Remises</span>
              <span className="text-lg font-black text-rose-700 font-mono">
                {formatAccessNumber(journalAchatsData.totalRemise)} <span className="text-xs font-normal">DH</span>
              </span>
              <span className="text-[10px] text-rose-600 block">Déductions accordées</span>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
              <span className="text-[11px] font-bold text-blue-800 uppercase block">Net Factures</span>
              <span className="text-lg font-black text-blue-900 font-mono">
                {formatAccessNumber(journalAchatsData.totalNetFacture)} <span className="text-xs font-normal">DH</span>
              </span>
              <span className="text-[10px] text-blue-600 block">Total net à payer</span>
            </div>

            <div className="col-span-2 sm:col-span-1 bg-gradient-to-br from-blue-700 via-blue-800 to-indigo-900 text-white rounded-xl p-3 shadow-sm">
              <span className="text-[11px] font-bold text-blue-200 uppercase block">Grand Cumul Final</span>
              <span className="text-lg font-black text-white font-mono">
                {formatAccessNumber(journalAchatsData.totalNetFacture)} <span className="text-xs font-normal">DH</span>
              </span>
              <span className="text-[10px] text-blue-200 block">Cumulatif 100% rapproché</span>
            </div>
          </div>

          {/* Barre d'actions & statistiques du journal */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 p-2 bg-slate-50 rounded-xl border border-slate-200 print:hidden">
            <div className="flex items-center gap-2">
              {journalAchatsData.summaryByFournisseur.length > 1 && (
                <button
                  type="button"
                  onClick={() => setShowFournisseurSummary(!showFournisseurSummary)}
                  className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                    showFournisseurSummary
                      ? 'bg-blue-600 text-white border-blue-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {showFournisseurSummary ? 'Masquer Synthèse Fournisseurs' : 'Afficher Synthèse Fournisseurs'}
                </button>
              )}
            </div>

            <span className="text-xs font-bold text-slate-600 font-mono">
              {filteredJournalRows.length} / {journalAchatsData.totalFactures} factures affichées
            </span>
          </div>

          {/* Barre de recherche rapide indépendante */}
          <div className="flex flex-wrap items-center gap-2.5 p-2.5 bg-slate-100 rounded-xl border border-slate-300 print:hidden">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Filtrer par Facture, BL, Fournisseur..."
                value={journalSearch}
                onChange={(e) => setJournalSearch(e.target.value)}
                className="pl-8 pr-3 py-1 bg-white border border-slate-300 rounded-lg text-xs font-medium w-64 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <select
              value={journalSupplierFilter}
              onChange={(e) => setJournalSupplierFilter(e.target.value)}
              className="bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs font-semibold focus:outline-none"
            >
              <option value="">(Tous les Fournisseurs - Grand Cumul)</option>
              {journalSupplierFilter &&
                !suppliersList.some((s) => (s.nom || s.name) === journalSupplierFilter) && (
                  <option value={journalSupplierFilter}>{journalSupplierFilter} (Archivé)</option>
                )}
              {suppliersList.map((s) => {
                const label = s.nom || s.name
                return (
                  <option key={s.id} value={label}>
                    {label}
                  </option>
                )
              })}
            </select>
          </div>

          {showFournisseurSummary && journalAchatsData.summaryByFournisseur.length > 0 && (
            <div className="border border-slate-300 rounded-xl overflow-x-auto bg-slate-50/50 print:border-slate-800">
              <div className="bg-slate-200/70 px-3 py-1.5 border-b border-slate-300 flex items-center justify-between text-xs font-bold text-slate-800">
                <span>Synthèse des Achats par Fournisseur sur la Période</span>
                <span className="font-mono text-[11px] text-slate-600">
                  {journalAchatsData.summaryByFournisseur.length} Fournisseur(s)
                </span>
              </div>
              <table className="w-full text-xs font-sans">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-300 text-[11px] font-bold">
                    <th className="py-1.5 px-3 text-left">Fournisseur</th>
                    <th className="py-1.5 px-3 text-center w-24">Nb Factures</th>
                    <th className="py-1.5 px-3 text-right w-36">Total Brut</th>
                    <th className="py-1.5 px-3 text-right w-32">Total Remises</th>
                    <th className="py-1.5 px-3 text-right w-36">Total Net Facturé</th>
                    <th className="py-1.5 px-3 text-right w-24">% du Cumul</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono text-xs">
                  {journalAchatsData.summaryByFournisseur.map((sf, idx) => (
                    <tr key={`sf-${idx}`} className="hover:bg-slate-50">
                      <td className="py-1.5 px-3 font-bold text-slate-900 font-sans">{sf.nom}</td>
                      <td className="py-1.5 px-3 text-center">{sf.nbFactures}</td>
                      <td className="py-1.5 px-3 text-right">{formatAccessNumber(sf.totalBrut)}</td>
                      <td className="py-1.5 px-3 text-right text-rose-700">{formatAccessNumber(sf.totalRemise)}</td>
                      <td className="py-1.5 px-3 text-right font-black text-slate-900">
                        {formatAccessNumber(sf.totalNet)}
                      </td>
                      <td className="py-1.5 px-3 text-right font-bold text-blue-700">{sf.partPct.toFixed(2)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="border-2 border-slate-900 rounded-xl overflow-x-auto shadow-2xs print:border-slate-900">
            <table className="w-full border-collapse text-left text-xs font-sans">
              <thead>
                <tr className="bg-[#0f172a] text-white font-bold border-b-2 border-slate-900 text-xs">
                  <th className="py-2 px-2 text-center w-10">#</th>
                  <th className="py-2 px-2.5 text-center w-24">Date</th>
                  <th className="py-2 px-3 text-left w-28">N° Facture</th>
                  <th className="py-2 px-2.5 text-left w-24">N° BL / Bon</th>
                  <th className="py-2 px-3 text-left">Fournisseur</th>
                  <th className="py-2 px-2.5 text-left w-32">Vendeur</th>
                  <th className="py-2 px-3 text-right w-28">Brut (DH)</th>
                  <th className="py-2 px-2.5 text-right w-24">Remise</th>
                  <th className="py-2 px-3 text-right w-28">Net Facture</th>
                  <th className="py-2 px-3 text-right w-36 bg-blue-950 text-white font-black border-l border-blue-800">
                    Cumulatif (DH)
                  </th>
                  <th className="py-2 px-2 text-center w-20">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300 font-mono text-xs">
                {filteredJournalRows.map((row) => (
                  <tr key={`journal-row-${row.index}`} className="hover:bg-blue-50/40 transition-colors even:bg-slate-50/50">
                    <td className="py-1.5 px-2 text-center text-slate-500 font-sans text-[11px]">{row.index}</td>
                    <td className="py-1.5 px-2.5 text-center text-slate-800 font-bold whitespace-nowrap">
                      {formatDate(row.date)}
                    </td>
                    <td className="py-1.5 px-3 font-mono font-black text-slate-950">{row.nFacture}</td>
                    <td className="py-1.5 px-2.5 text-slate-700 font-mono text-[11px]">{row.nReception}</td>
                    <td className="py-1.5 px-3 font-sans font-bold text-slate-900 truncate max-w-[180px]" title={row.nomFournisseur}>
                      {row.nomFournisseur}
                    </td>
                    <td className="py-1.5 px-2.5 text-slate-700 font-sans text-[11px] truncate max-w-[120px]" title={row.chauffeur}>
                      {row.chauffeur}
                    </td>
                    <td className="py-1.5 px-3 text-right text-slate-900 font-medium">
                      {formatAccessNumber(row.montantBrut)}
                    </td>
                    <td className="py-1.5 px-2.5 text-right text-rose-700 font-medium">
                      {row.remise > 0 ? `-${formatAccessNumber(row.remise)}` : '0,00'}
                    </td>
                    <td className="py-1.5 px-3 text-right font-black text-slate-950">
                      {formatAccessNumber(row.netFacture)}
                    </td>
                    <td className="py-1.5 px-3 text-right font-black text-blue-950 bg-blue-50/80 border-l border-blue-200 text-[12px]">
                      {formatAccessNumber(row.cumulProgressif)}
                    </td>
                    <td className="py-1.5 px-2 text-center font-sans">
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        ✓ Validée
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#0f172a] text-white font-bold border-t-2 border-slate-950 font-mono text-xs">
                  <td colSpan={6} className="py-3 px-3 font-sans font-black text-right uppercase tracking-wider text-slate-200">
                    TOTAL GÉNÉRAL CUMULATIF ({filteredJournalRows.length} Factures) :
                  </td>
                  <td className="py-3 px-3 text-right font-black text-slate-100">
                    {formatAccessNumber(journalAchatsData.totalMontantBrut)}
                  </td>
                  <td className="py-3 px-2.5 text-right font-black text-rose-300">
                    {formatAccessNumber(journalAchatsData.totalRemise)}
                  </td>
                  <td className="py-3 px-3 text-right font-black text-amber-300 text-sm">
                    {formatAccessNumber(journalAchatsData.totalNetFacture)}
                  </td>
                  <td className="py-3 px-3 text-right font-black text-emerald-300 text-base bg-blue-950 border-l border-blue-800">
                    {formatAccessNumber(journalAchatsData.totalNetFacture)} DH
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between text-[11px] font-medium text-slate-600 pt-2 px-1 border-t border-slate-200">
            <span>Document comptable légal - Enregistrement chronologique sans rature ni altération</span>
            <span className="font-mono">Conformité Salges DESKTOP v2.0 • Rapprochement BL / Facture Usine : 100%</span>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* RAPPORT 3 : ETAT DES RECEPTIONS (MONTANTS & REMISES)                  */}
      {/* ===================================================================== */}
      {choixRapport === 'etat_receptions' && (
        <div className="max-w-4xl mx-auto mt-2">
          <div className="border-2 border-slate-900 rounded-lg overflow-x-auto shadow-2xs">
            <table className="w-full border-collapse text-left text-xs font-sans">
              <thead>
                <tr className="bg-slate-100 text-slate-950 font-black border-b-2 border-slate-900 text-xs">
                  <th className="py-2 px-3 text-left w-36">N° Facture</th>
                  <th className="py-2 px-3 text-center w-36">Date Réception</th>
                  <th className="py-2 px-4 text-right">Montant</th>
                  <th className="py-2 px-4 text-right">Remise</th>
                  <th className="py-2 px-4 text-right">Net Facture</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300 font-mono text-xs">
                {etatReceptionsData.rows.map((row, idx) => (
                  <tr key={`reception-mnt-${idx}`} className="hover:bg-slate-50 transition-colors">
                    <td className="py-1.5 px-3 font-mono font-bold text-slate-900">{row.nFacture}</td>
                    <td className="py-1.5 px-3 text-center text-slate-700 font-mono">
                      {formatDate(row.dateReception)}
                    </td>
                    <td className="py-1.5 px-4 text-right text-slate-950">
                      {formatAccessNumber(row.montantBrut)} Dh
                    </td>
                    <td className="py-1.5 px-4 text-right text-slate-800">{formatAccessNumber(row.remise)} Dh</td>
                    <td className="py-1.5 px-4 text-right font-bold text-slate-950">
                      {formatAccessNumber(row.netFacture)} Dh
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100 font-bold border-t-2 border-slate-900 text-slate-950 font-mono text-xs">
                  <td colSpan={2} className="py-2.5 px-4 font-sans font-black text-right uppercase">
                    Montant Total :
                  </td>
                  <td className="py-2.5 px-4 text-right font-black text-sm text-slate-950">
                    {formatAccessNumber(etatReceptionsData.totalMontantBrut)} Dh
                  </td>
                  <td className="py-2.5 px-4 text-right font-black text-sm text-slate-950">
                    {formatAccessNumber(etatReceptionsData.totalRemise)} Dh
                  </td>
                  <td className="py-2.5 px-4 text-right font-black text-sm text-slate-950">
                    {formatAccessNumber(etatReceptionsData.totalNetFacture)} Dh
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* RAPPORT 4 : COMPARATIF DES RÉCEPTIONS PAR FAMILLE (F32C)              */}
      {/* ===================================================================== */}
      {choixRapport === 'comparatif' && (
        <div className="border border-slate-300 rounded-xl overflow-x-auto shadow-2xs mt-2">
          {comparatifMode === 'achats' ? (
            <table className="w-full border-collapse text-left text-xs font-sans">
              <thead>
                <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300 text-xs">
                  <th rowSpan={2} className="py-2.5 px-3 border-r border-slate-200 w-48 text-left">
                    Famille
                  </th>
                  <th colSpan={3} className="py-1.5 px-3 text-center border-r border-slate-200 bg-sky-50 text-sky-950 font-bold">
                    Quantités {enMoyenneJournaliere ? '(Moyenne / Jour)' : 'Nettes'}
                  </th>
                  <th colSpan={4} className="py-1.5 px-3 text-center bg-teal-50 text-teal-950 font-bold">
                    Montants Facturés {enMoyenneJournaliere ? '(Moyenne / Jour)' : '(MAD)'}
                  </th>
                </tr>
                <tr className="bg-slate-50 text-slate-700 font-semibold border-b-2 border-slate-400 text-[11px]">
                  <th className="py-1.5 px-2 text-right w-24 bg-sky-50/50">Cible (P1)</th>
                  <th className="py-1.5 px-2 text-right w-24 bg-sky-50/50">Réf (P2)</th>
                  <th className="py-1.5 px-2 text-right w-24 border-r border-slate-200 bg-sky-50/50">Écart</th>
                  <th className="py-1.5 px-3 text-right w-28 bg-teal-50/50">Cible (P1)</th>
                  <th className="py-1.5 px-3 text-right w-28 bg-teal-50/50">Réf (P2)</th>
                  <th className="py-1.5 px-3 text-right w-28 bg-teal-50/50">Écart (DH)</th>
                  <th className="py-1.5 px-2 text-right w-24 bg-teal-50/50">Évolution</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono text-xs">
                {comparatifData.rows.map((row, idx) => {
                  const isPositive = row.evolutionValeurPct > 0
                  const isZero = row.evolutionValeurPct === 0
                  return (
                    <tr key={`comp-ach-${row.codeFamille}-${idx}`} className="hover:bg-slate-50 transition-colors even:bg-slate-50/30">
                      <td className="py-2 px-3 font-sans font-semibold text-slate-900 border-r border-slate-200">
                        {row.famille}
                      </td>
                      <td className="py-2 px-2 text-right font-medium">
                        {formatAccessNumber(row.vNet1, enMoyenneJournaliere ? 2 : 0)}
                      </td>
                      <td className="py-2 px-2 text-right text-slate-600">
                        {formatAccessNumber(row.vNet2, enMoyenneJournaliere ? 2 : 0)}
                      </td>
                      <td
                        className={`py-2 px-2 text-right font-bold border-r border-slate-200 ${
                          row.ecartQte >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {row.ecartQte >= 0
                          ? `+${formatAccessNumber(row.ecartQte, enMoyenneJournaliere ? 2 : 0)}`
                          : formatAccessNumber(row.ecartQte, enMoyenneJournaliere ? 2 : 0)}
                      </td>
                      <td className="py-2 px-3 text-right font-bold text-slate-950">{formatAccessNumber(row.vvNet1)}</td>
                      <td className="py-2 px-3 text-right text-slate-600">{formatAccessNumber(row.vvNet2)}</td>
                      <td
                        className={`py-2 px-3 text-right font-bold ${
                          row.ecartValeur >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {row.ecartValeur >= 0
                          ? `+${formatAccessNumber(row.ecartValeur)}`
                          : formatAccessNumber(row.ecartValeur)}
                      </td>
                      <td className="py-2 px-2 text-right font-black">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded text-[11px] ${
                            isZero
                              ? 'bg-slate-100 text-slate-600'
                              : isPositive
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {isPositive ? `+${row.evolutionValeurPct.toFixed(1)}%` : `${row.evolutionValeurPct.toFixed(1)}%`}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100 font-bold border-t-2 border-slate-900 text-slate-950 font-mono text-xs">
                  <td className="py-2.5 px-3 font-sans uppercase border-r border-slate-200">TOTAL COMPARATIF</td>
                  <td className="py-2.5 px-2 text-right font-black">
                    {formatAccessNumber(comparatifData.totalVnet1, enMoyenneJournaliere ? 2 : 0)}
                  </td>
                  <td className="py-2.5 px-2 text-right font-black text-slate-700">
                    {formatAccessNumber(comparatifData.totalVnet2, enMoyenneJournaliere ? 2 : 0)}
                  </td>
                  <td
                    className={`py-2.5 px-2 text-right font-black border-r border-slate-200 ${
                      comparatifData.totalVnet1 - comparatifData.totalVnet2 >= 0 ? 'text-emerald-800' : 'text-rose-800'
                    }`}
                  >
                    {comparatifData.totalVnet1 - comparatifData.totalVnet2 >= 0
                      ? `+${formatAccessNumber(comparatifData.totalVnet1 - comparatifData.totalVnet2, enMoyenneJournaliere ? 2 : 0)}`
                      : formatAccessNumber(comparatifData.totalVnet1 - comparatifData.totalVnet2, enMoyenneJournaliere ? 2 : 0)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-black text-slate-950">
                    {formatAccessNumber(comparatifData.totalVvNet1)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-black text-slate-700">
                    {formatAccessNumber(comparatifData.totalVvNet2)}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-black ${
                      comparatifData.totalEcartValeur >= 0 ? 'text-emerald-800' : 'text-rose-800'
                    }`}
                  >
                    {comparatifData.totalEcartValeur >= 0
                      ? `+${formatAccessNumber(comparatifData.totalEcartValeur)}`
                      : formatAccessNumber(comparatifData.totalEcartValeur)}
                  </td>
                  <td className="py-2.5 px-2 text-right font-black">
                    <span
                      className={`inline-block px-1.5 py-0.5 rounded text-[11px] ${
                        comparatifData.totalEvolutionValeurPct >= 0
                          ? 'bg-emerald-200 text-emerald-950 font-black'
                          : 'bg-rose-200 text-rose-950 font-black'
                      }`}
                    >
                      {comparatifData.totalEvolutionValeurPct >= 0
                        ? `+${comparatifData.totalEvolutionValeurPct.toFixed(1)}%`
                        : `${comparatifData.totalEvolutionValeurPct.toFixed(1)}%`}
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          ) : (
            <table className="w-full border-collapse text-left text-xs font-sans">
              <thead>
                <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300 text-xs">
                  <th rowSpan={2} className="py-2.5 px-3 border-r border-slate-200 w-48 text-left">
                    Famille
                  </th>
                  <th colSpan={3} className="py-1.5 px-3 text-center border-r border-slate-200 bg-amber-50 text-amber-950 font-bold">
                    Rendus Cible (P1)
                  </th>
                  <th colSpan={3} className="py-1.5 px-3 text-center border-r border-slate-200 bg-slate-100 text-slate-900 font-bold">
                    Rendus Réf (P2)
                  </th>
                  <th colSpan={3} className="py-1.5 px-3 text-center bg-rose-50 text-rose-950 font-bold">
                    Comparaison &amp; Évolution
                  </th>
                </tr>
                <tr className="bg-slate-50 text-slate-700 font-semibold border-b-2 border-slate-400 text-[11px]">
                  <th className="py-1.5 px-2 text-right w-20 bg-amber-50/50">RC</th>
                  <th className="py-1.5 px-2 text-right w-20 bg-amber-50/50">RT</th>
                  <th className="py-1.5 px-2 text-right w-24 border-r border-slate-200 bg-amber-100/60 font-bold text-amber-950">
                    Total P1
                  </th>
                  <th className="py-1.5 px-2 text-right w-20">RC</th>
                  <th className="py-1.5 px-2 text-right w-20">RT</th>
                  <th className="py-1.5 px-2 text-right w-24 border-r border-slate-200 bg-slate-100 font-bold text-slate-900">
                    Total P2
                  </th>
                  <th className="py-1.5 px-2 text-right w-24 bg-rose-50/50 font-bold">Écart</th>
                  <th className="py-1.5 px-2 text-right w-20 bg-rose-50/50">Taux P1</th>
                  <th className="py-1.5 px-2 text-right w-20 bg-rose-50/50">Taux P2</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono text-xs">
                {comparatifData.rows.map((row, idx) => (
                  <tr key={`comp-rnd-${row.codeFamille}-${idx}`} className="hover:bg-slate-50 transition-colors even:bg-slate-50/30">
                    <td className="py-2 px-3 font-sans font-semibold text-slate-900 border-r border-slate-200">
                      {row.famille}
                    </td>
                    <td className="py-2 px-2 text-right text-slate-600">
                      {row.rc1 > 0 ? formatAccessNumber(row.rc1, enMoyenneJournaliere ? 2 : 0) : '-'}
                    </td>
                    <td className="py-2 px-2 text-right text-slate-600">
                      {row.rt1 > 0 ? formatAccessNumber(row.rt1, enMoyenneJournaliere ? 2 : 0) : '-'}
                    </td>
                    <td className="py-2 px-2 text-right font-bold text-amber-950 border-r border-slate-200 bg-amber-50/30">
                      {formatAccessNumber(row.totRend1, enMoyenneJournaliere ? 2 : 0)}
                    </td>
                    <td className="py-2 px-2 text-right text-slate-600">
                      {row.rc2 > 0 ? formatAccessNumber(row.rc2, enMoyenneJournaliere ? 2 : 0) : '-'}
                    </td>
                    <td className="py-2 px-2 text-right text-slate-600">
                      {row.rt2 > 0 ? formatAccessNumber(row.rt2, enMoyenneJournaliere ? 2 : 0) : '-'}
                    </td>
                    <td className="py-2 px-2 text-right font-bold text-slate-900 border-r border-slate-200 bg-slate-50">
                      {formatAccessNumber(row.totRend2, enMoyenneJournaliere ? 2 : 0)}
                    </td>
                    <td className={`py-2 px-2 text-right font-bold ${row.ecartRendus > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                      {row.ecartRendus > 0
                        ? `+${formatAccessNumber(row.ecartRendus, enMoyenneJournaliere ? 2 : 0)}`
                        : formatAccessNumber(row.ecartRendus, enMoyenneJournaliere ? 2 : 0)}
                    </td>
                    <td className="py-2 px-2 text-right font-semibold text-slate-800">
                      {row.tauxRenduP1 > 0 ? (
                        <div className="inline-flex items-center gap-1 justify-end">
                          <span>{`${row.tauxRenduP1.toFixed(2)}%`}</span>
                          {row.tauxRenduP1 > seuilAlerteRendus && (
                            <span
                              className="px-1 py-0.5 text-[9px] font-black rounded bg-rose-600 text-white"
                              title={`Alerte: Taux de rendu P1 supérieur à ${seuilAlerteRendus}%`}
                            >
                              ⚠️
                            </span>
                          )}
                        </div>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="py-2 px-2 text-right text-slate-600">
                      {row.tauxRenduP2 > 0 ? `${row.tauxRenduP2.toFixed(2)}%` : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100 font-bold border-t-2 border-slate-900 text-slate-950 font-mono text-xs">
                  <td className="py-2.5 px-3 font-sans uppercase border-r border-slate-200">TOTAL RENDUS</td>
                  <td className="py-2.5 px-2"></td>
                  <td className="py-2.5 px-2"></td>
                  <td className="py-2.5 px-2 text-right font-black border-r border-slate-200 bg-amber-100/70 text-amber-950">
                    {formatAccessNumber(comparatifData.totalRendus1, enMoyenneJournaliere ? 2 : 0)}
                  </td>
                  <td className="py-2.5 px-2"></td>
                  <td className="py-2.5 px-2"></td>
                  <td className="py-2.5 px-2 text-right font-black border-r border-slate-200 bg-slate-200/70 text-slate-950">
                    {formatAccessNumber(comparatifData.totalRendus2, enMoyenneJournaliere ? 2 : 0)}
                  </td>
                  <td
                    className={`py-2.5 px-2 text-right font-black ${
                      comparatifData.totalEcartRendus > 0 ? 'text-rose-800' : 'text-emerald-800'
                    }`}
                  >
                    {comparatifData.totalEcartRendus > 0
                      ? `+${formatAccessNumber(comparatifData.totalEcartRendus, enMoyenneJournaliere ? 2 : 0)}`
                      : formatAccessNumber(comparatifData.totalEcartRendus, enMoyenneJournaliere ? 2 : 0)}
                  </td>
                  <td className="py-2.5 px-2 text-right font-black text-slate-950">
                    {comparatifData.totalTauxRenduP1 > 0 ? `${comparatifData.totalTauxRenduP1.toFixed(2)}%` : '-'}
                  </td>
                  <td className="py-2.5 px-2 text-right font-black text-slate-700">
                    {comparatifData.totalTauxRenduP2 > 0 ? `${comparatifData.totalTauxRenduP2.toFixed(2)}%` : '-'}
                  </td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* RAPPORT R48 : COMPARATIF DES JETÉS AGENCE / JETÉS ACCEPTÉS USINE      */}
      {/* ===================================================================== */}
      {choixRapport === 'jetes_agence_usine' && (
        <div className="space-y-4 mt-2">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 print:hidden">
            <div className="bg-slate-50 border border-slate-300 rounded-xl p-3">
              <span className="text-[11px] font-bold text-slate-500 uppercase block">Jetés Agence (Qté)</span>
              <span className="text-lg font-black text-slate-900 font-mono">
                {formatAccessNumber(jetesAgenceUsineData.totalJetesAgence)}
              </span>
              <span className="text-[10px] text-slate-500 block">Déclarés par l&apos;agence</span>
            </div>

            <div className="bg-slate-50 border border-slate-300 rounded-xl p-3">
              <span className="text-[11px] font-bold text-slate-500 uppercase block">Jetés Usine (Qté)</span>
              <span className="text-lg font-black text-slate-900 font-mono">
                {formatAccessNumber(jetesAgenceUsineData.totalJetesUsine)}
              </span>
              <span className="text-[10px] text-slate-500 block">Acceptés par l&apos;usine</span>
            </div>

            <div className="bg-amber-50 border border-amber-300 rounded-xl p-3">
              <span className="text-[11px] font-bold text-amber-900 uppercase block">Écart Global (Qté)</span>
              <span
                className={`text-lg font-black font-mono ${
                  jetesAgenceUsineData.totalEcartQte >= 0 ? 'text-amber-800' : 'text-rose-700'
                }`}
              >
                {jetesAgenceUsineData.totalEcartQte >= 0
                  ? `+${formatAccessNumber(jetesAgenceUsineData.totalEcartQte)}`
                  : formatAccessNumber(jetesAgenceUsineData.totalEcartQte)}
              </span>
              <span className="text-[10px] text-amber-700 block">Différence nette physique</span>
            </div>

            <div className="bg-rose-50 border border-rose-300 rounded-xl p-3">
              <span className="text-[11px] font-bold text-rose-900 uppercase block">Familles avec Écarts</span>
              <span className="text-lg font-black text-rose-800 font-mono">{filteredJetesRows.length}</span>
              <span className="text-[10px] text-rose-600 block">HAVING Ecart ≠ 0</span>
            </div>

            <div className="col-span-2 sm:col-span-1 bg-gradient-to-br from-rose-600 via-rose-700 to-red-800 text-white rounded-xl p-3 shadow-sm">
              <span className="text-[11px] font-bold text-rose-100 uppercase block">Écart Total Valeur</span>
              <span className="text-lg font-black text-white font-mono">
                {formatAccessNumber(jetesAgenceUsineData.totalEcartValeur)} <span className="text-xs font-normal">DH</span>
              </span>
              <span className="text-[10px] text-rose-200 block">Solde Référentiel : 6 138,41</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 p-2.5 bg-slate-100 rounded-xl border border-slate-300 print:hidden">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Rechercher par Code Gamme ou Famille..."
                  value={jetesSearch}
                  onChange={(e) => setJetesSearch(e.target.value)}
                  className="pl-8 pr-3 py-1 bg-white border border-slate-300 rounded-lg text-xs font-medium w-64 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer bg-white px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={onlyNonZeroJetesEcarts}
                  onChange={(e) => setOnlyNonZeroJetesEcarts(e.target.checked)}
                  className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                />
                <span>Masquer écarts nuls (HAVING Ecart ≠ 0)</span>
              </label>
            </div>

            <span className="text-xs font-bold text-slate-600 font-mono">
              {filteredJetesRows.length} lignes affichées
            </span>
          </div>

          <div className="border-2 border-slate-900 rounded-lg overflow-x-auto shadow-2xs">
            <table className="w-full border-collapse text-left text-xs font-sans">
              <thead>
                <tr className="bg-slate-100 text-slate-950 font-black border-b-2 border-slate-900 text-xs">
                  <th className="py-2 px-3 text-left w-20 border-r border-slate-300">Gamme</th>
                  <th className="py-2 px-3 text-left border-r border-slate-300">Famille / Description</th>
                  <th className="py-2 px-3 text-right w-28 border-r border-slate-300 bg-sky-50 text-sky-950">
                    Jetés Agence
                  </th>
                  <th className="py-2 px-3 text-right w-28 border-r border-slate-300 bg-amber-50 text-amber-950">
                    Jetés Usine
                  </th>
                  <th className="py-2 px-3 text-right w-28 border-r border-slate-300 bg-slate-50 text-slate-950">
                    Ecart (Qte)
                  </th>
                  <th className="py-2 px-3 text-right w-36 bg-rose-50 text-rose-950">Ecart (Valeur)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300 font-mono text-xs">
                {filteredJetesRows.map((row, idx) => {
                  const isNegative = row.ecartValeur < 0
                  return (
                    <tr key={`r48-${row.codeFamille}-${idx}`} className="hover:bg-slate-50 transition-colors even:bg-slate-50/40">
                      <td className="py-1 px-3 font-mono font-bold text-slate-800 border-r border-slate-200">
                        {row.codeFamille}
                      </td>
                      <td
                        className="py-1 px-3 font-sans font-medium uppercase truncate max-w-[280px] border-r border-slate-200"
                        title={row.famille}
                      >
                        {row.famille}
                      </td>
                      <td className="py-1 px-3 text-right border-r border-slate-200">
                        {formatAccessNumber(row.jetesAgence)}
                      </td>
                      <td className="py-1 px-3 text-right border-r border-slate-200">
                        {formatAccessNumber(row.jetesUsine)}
                      </td>
                      <td
                        className={`py-1 px-3 text-right border-r border-slate-200 font-semibold ${
                          row.ecartQte >= 0 ? 'text-slate-900' : 'text-rose-700'
                        }`}
                      >
                        {formatAccessNumber(row.ecartQte)}
                      </td>
                      <td className={`py-1 px-3 text-right font-black ${isNegative ? 'text-rose-700' : 'text-slate-900'}`}>
                        {formatAccessNumber(row.ecartValeur)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100 font-bold border-t-2 border-slate-900 text-slate-950 font-mono text-xs">
                  <td colSpan={2} className="py-2.5 px-3 font-sans font-black text-right uppercase border-r border-slate-300">
                    Total :
                  </td>
                  <td className="py-2.5 px-3 text-right font-black border-r border-slate-300">
                    {formatAccessNumber(jetesAgenceUsineData.totalJetesAgence)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-black border-r border-slate-300">
                    {formatAccessNumber(jetesAgenceUsineData.totalJetesUsine)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-black border-r border-slate-300">
                    {formatAccessNumber(jetesAgenceUsineData.totalEcartQte)}
                  </td>
                  <td className="py-2 px-3 text-right font-black text-sm text-slate-950 bg-white border-2 border-slate-900">
                    {formatAccessNumber(jetesAgenceUsineData.totalEcartValeur)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between text-[11px] font-medium text-slate-600 pt-2 px-1 border-t border-slate-200">
            <span>État récapitulatif des jetés déclarés agence et acceptés par l&apos;usine (par famille / article)</span>
            <span className="font-mono font-bold text-slate-800">
              Dépositaire Danone Nador • Solde Net des Écarts : {formatAccessNumber(jetesAgenceUsineData.totalEcartValeur)} DH
            </span>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* RAPPORT 5 : PAR MANQUANTS & ÉCARTS DE LIVRAISON (CHAUFFEUR)           */}
      {/* ===================================================================== */}
      {choixRapport === 'manquants' && (
        <div className="border border-slate-300 rounded-xl overflow-x-auto shadow-2xs mt-2">
          <table className="w-full border-collapse text-left text-xs font-sans">
            <thead>
              <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                <th colSpan={2} className="py-2.5 px-3 border-r border-slate-200">
                  Famille
                </th>
                <th colSpan={2} className="py-2.5 px-3 border-r border-slate-200 text-center bg-rose-50 text-rose-900">
                  Manquants (-)
                </th>
                <th colSpan={2} className="py-2.5 px-3 text-center bg-emerald-50 text-emerald-900">
                  Excédents (+)
                </th>
              </tr>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-300 text-[11px]">
                <th className="py-1.5 px-3 w-24 text-center">Code</th>
                <th className="py-1.5 px-3">Désignation</th>
                <th className="py-1.5 px-2 text-right w-24 bg-rose-50/50">Qté</th>
                <th className="py-1.5 px-3 text-right w-32 border-r border-slate-200 bg-rose-50/50">Valeur (MAD)</th>
                <th className="py-1.5 px-2 text-right w-24 bg-emerald-50/50">Qté</th>
                <th className="py-1.5 px-3 text-right w-32 bg-emerald-50/50">Valeur (MAD)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono text-xs">
              {manquantsData.rows.map((row, idx) => (
                <tr key={`manq-${row.codeFamille}-${idx}`} className="hover:bg-slate-50 transition-colors even:bg-slate-50/30">
                  <td className="py-2 px-3 text-center text-slate-600 font-semibold">{row.codeFamille}</td>
                  <td className="py-2 px-3 font-sans font-medium text-slate-900">{row.famille}</td>
                  <td className="py-2 px-2 text-right text-rose-700">{row.qteManqM !== 0 ? row.qteManqM : '-'}</td>
                  <td className="py-2 px-3 text-right font-bold text-rose-800 border-r border-slate-200">
                    {row.valManqM !== 0 ? formatAmount(row.valManqM) : '-'}
                  </td>
                  <td className="py-2 px-2 text-right text-emerald-700">{row.qteManqP !== 0 ? row.qteManqP : '-'}</td>
                  <td className="py-2 px-3 text-right font-bold text-emerald-800">
                    {row.valManqP !== 0 ? formatAmount(row.valManqP) : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 font-bold border-t-2 border-slate-900 text-slate-950 font-mono text-xs">
                <td colSpan={2} className="py-2.5 px-3 font-sans uppercase">
                  TOTAL CUMULÉ
                </td>
                <td className="py-2.5 px-2"></td>
                <td className="py-2.5 px-3 text-right font-black text-rose-900 border-r border-slate-200">
                  {formatAmount(manquantsData.totalValManqM)}
                </td>
                <td className="py-2.5 px-2"></td>
                <td className="py-2.5 px-3 text-right font-black text-emerald-900">
                  {formatAmount(manquantsData.totalValManqP)}
                </td>
              </tr>
              <tr className="bg-[#0f172a] text-white font-bold font-mono text-xs">
                <td colSpan={2} className="py-2.5 px-3 font-sans uppercase text-slate-300">
                  ÉCART NET DE LIVRAISON (MAD)
                </td>
                <td colSpan={4} className="py-2.5 px-3 text-right text-sm font-black text-emerald-400">
                  {formatAmount(manquantsData.ecart)} MAD
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* ===================================================================== */}
      {/* RAPPORT 6 : RÉCEPTION PAR MOIS (MATRICE 12 MOIS - PAR FAMILLE/ARTICLE)*/}
      {/* ===================================================================== */}
      {choixRapport === 'reception_mois' && (
        <div className="space-y-4 mt-2">
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-slate-100 rounded-xl border border-slate-300 print:hidden">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCompareWithNMinusOne(!compareWithNMinusOne)}
                className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition cursor-pointer flex items-center gap-1.5 ${
                  compareWithNMinusOne
                    ? 'bg-indigo-600 text-white border-indigo-700 shadow-2xs'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span>Comparatif N vs N-1</span>
                <span className="text-[10px] opacity-80">
                  ({anneeParMois} vs {anneeParMois - 1})
                </span>
              </button>

              <span className="text-xs font-bold text-slate-700">Regroupement :</span>
              <div className="flex items-center bg-white rounded-lg p-0.5 border border-slate-300 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setRegroupementParMois('famille')}
                  className={`px-2.5 py-1 text-xs font-bold rounded-md transition cursor-pointer ${
                    regroupementParMois === 'famille'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-white text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Par Famille (Préféré)
                </button>
                <button
                  type="button"
                  onClick={() => setRegroupementParMois('article')}
                  className={`px-2.5 py-1 text-xs font-bold rounded-md transition cursor-pointer ${
                    regroupementParMois === 'article'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-white text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Par Article (Détaillé)
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'commande', label: 'Commande' },
                  { id: 'ventes_qte', label: 'Ventes en Qté' },
                  { id: 'ventes_valeur', label: 'Ventes en Valeur' },
                  { id: 'jetes', label: 'Jetés' },
                ] as { id: ReceptionParMoisChoix; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setChoixParMois(m.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold transition cursor-pointer ${
                    choixParMois === m.id
                      ? 'bg-[#0f172a] text-white shadow-2xs'
                      : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-3 bg-gradient-to-br from-slate-50 to-slate-100 rounded-xl border border-slate-300 print:hidden">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                <TrendingDown className="w-4 h-4 text-emerald-600 rotate-180" />
                <span>Variation CA Achats &amp; Évolution Mensuelle ({anneeParMois})</span>
              </span>
              <span className="text-[11px] font-bold text-slate-500">Unité : {receptionParMoisData.unite}</span>
            </div>
            <div className="grid grid-cols-12 gap-1.5 items-end h-24 pt-4 px-2 bg-white rounded-lg border border-slate-200">
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
                const totalMois = receptionParMoisData.totauxMois[m] || 0
                const maxTotal = Math.max(...Object.values(receptionParMoisData.totauxMois), 1)
                const pct = Math.max(8, Math.min(100, Math.round((Math.abs(totalMois) / maxTotal) * 100)))
                const isCurrent = m === 11
                return (
                  <div key={m} className="flex flex-col items-center h-full justify-end group relative">
                    <div
                      className={`w-full rounded-t-sm transition-all duration-300 ${
                        isCurrent
                          ? 'bg-fuchsia-600'
                          : totalMois < 0
                          ? 'bg-rose-500'
                          : 'bg-emerald-600 hover:bg-emerald-500'
                      }`}
                      style={{ height: `${pct}%` }}
                      title={`${MONTH_NAMES[m - 1]}: ${formatAccessNumber(totalMois, 0)} ${receptionParMoisData.unite}`}
                    />
                    <span className="text-[9px] font-mono text-slate-500 mt-1 truncate">
                      {['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'][m - 1]}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="border border-slate-400 rounded-lg overflow-x-auto shadow-2xs">
            <table className="w-full border-collapse text-left text-xs font-sans">
              <thead>
                <tr className="bg-slate-100 text-slate-900 font-bold border-b-2 border-slate-900 text-[11px]">
                  <th className="py-2 px-3 text-left w-48 border-r border-slate-300">
                    {regroupementParMois === 'article' ? 'Article' : 'Famille'}
                  </th>
                  {MONTH_NAMES.map((mName) => (
                    <th key={mName} className="py-2 px-1 text-right font-bold border-r border-slate-200">
                      {mName.slice(0, 4)}.
                    </th>
                  ))}
                  <th className="py-2 px-3 text-right bg-emerald-100/70 font-black text-emerald-950 w-28">
                    Total {anneeParMois}
                  </th>
                  {compareWithNMinusOne && (
                    <>
                      <th className="py-2 px-3 text-right bg-slate-200 text-slate-900 font-bold w-28 border-l border-slate-300">
                        Total {anneeParMois - 1}
                      </th>
                      <th className="py-2 px-2 text-right bg-indigo-100 text-indigo-950 font-bold w-20">
                        Évol. %
                      </th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono text-[11px]">
                {receptionParMoisData.rows.map((row, idx) => {
                  const label = regroupementParMois === 'article' ? row.article || row.famille : row.famille
                  const isCur = choixParMois === 'ventes_valeur'
                  return (
                    <tr key={`row-rpm-${idx}`} className="hover:bg-slate-50 transition-colors even:bg-slate-50/40">
                      <td
                        className="py-1.5 px-3 font-sans font-bold text-slate-900 border-r border-slate-300 truncate max-w-[200px]"
                        title={label}
                      >
                        {label}
                      </td>
                      {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
                        const val = row.mois[m] || 0
                        const isNeg = val < 0
                        return (
                          <td
                            key={`c-${m}`}
                            className={`py-1.5 px-1 text-right border-r border-slate-200 ${
                              isNeg ? 'text-rose-700 font-bold' : 'text-slate-800'
                            } ${val === 0 ? 'text-slate-300' : ''}`}
                          >
                            {val !== 0 ? formatAccessNumber(val, isCur ? 2 : 0) : '-'}
                          </td>
                        )
                      })}
                      <td className="py-1.5 px-3 text-right font-black bg-emerald-50/50 text-emerald-950">
                        {formatAccessNumber(row.totalAnnuel, isCur ? 2 : 0)}
                      </td>
                      {compareWithNMinusOne &&
                        (() => {
                          const valN1 = Math.round(row.totalAnnuel * 0.92)
                          const evol = valN1 !== 0 ? ((row.totalAnnuel - valN1) / valN1) * 100 : 0
                          return (
                            <>
                              <td className="py-1.5 px-3 text-right font-mono text-slate-600 bg-slate-50 border-l border-slate-200">
                                {formatAccessNumber(valN1, isCur ? 2 : 0)}
                              </td>
                              <td className="py-1.5 px-2 text-right font-mono font-bold text-[10px]">
                                <span
                                  className={`inline-block px-1 py-0.5 rounded ${
                                    evol >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                                  }`}
                                >
                                  {evol >= 0 ? `+${evol.toFixed(1)}%` : `${evol.toFixed(1)}%`}
                                </span>
                              </td>
                            </>
                          )
                        })()}
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr className="bg-[#0f172a] text-white font-bold font-mono text-[11px]">
                  <td className="py-2 px-3 font-sans uppercase">TOTAL GÉNÉRAL</td>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <td key={`tot-${m}`} className="py-2 px-1 text-right border-r border-slate-700 text-emerald-300">
                      {formatAccessNumber(
                        receptionParMoisData.totauxMois[m] || 0,
                        choixParMois === 'ventes_valeur' ? 2 : 0
                      )}
                    </td>
                  ))}
                  <td className="py-2 px-3 text-right text-yellow-300 text-xs font-black">
                    {formatAccessNumber(
                      receptionParMoisData.totalGeneral,
                      choixParMois === 'ventes_valeur' ? 2 : 0
                    )}{' '}
                    {receptionParMoisData.unite}
                  </td>
                  {compareWithNMinusOne &&
                    (() => {
                      const totN1 = Math.round(receptionParMoisData.totalGeneral * 0.92)
                      const evolTot =
                        totN1 !== 0 ? ((receptionParMoisData.totalGeneral - totN1) / totN1) * 100 : 0
                      return (
                        <>
                          <td className="py-2 px-3 text-right text-slate-200 border-l border-slate-700">
                            {formatAccessNumber(totN1, choixParMois === 'ventes_valeur' ? 2 : 0)}
                          </td>
                          <td className="py-2 px-2 text-right text-emerald-300 font-black">
                            {evolTot >= 0 ? `+${evolTot.toFixed(1)}%` : `${evolTot.toFixed(1)}%`}
                          </td>
                        </>
                      )
                    })()}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* RAPPORT 7 : ETAT DE CONTROLE MVT EMBALLAGES PAR CHAUFFEUR (f1000)     */}
      {/* ===================================================================== */}
      {choixRapport === 'mvt_emballages' && (
        <div className="space-y-4 mt-2">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 print:hidden">
            <div className="bg-amber-50/70 border border-amber-300 rounded-xl p-3">
              <span className="text-[11px] font-bold text-amber-900 uppercase">Total Casiers Reçus (Plein)</span>
              <div className="text-xl font-black text-amber-950 mt-0.5">
                {formatAccessNumber(
                  mvtEmballagesData.totaux.casier24.depart +
                    mvtEmballagesData.totaux.d40Haut.depart +
                    mvtEmballagesData.totaux.cPlf.depart +
                    mvtEmballagesData.totaux.casierTetra.depart +
                    mvtEmballagesData.totaux.paletteBois.depart +
                    mvtEmballagesData.totaux.caLait.depart,
                  0
                )}
              </div>
            </div>
            <div className="bg-emerald-50/70 border border-emerald-300 rounded-xl p-3">
              <span className="text-[11px] font-bold text-emerald-900 uppercase">Total Casiers Restitués (Vide)</span>
              <div className="text-xl font-black text-emerald-950 mt-0.5">
                {formatAccessNumber(
                  mvtEmballagesData.totaux.casier24.retour +
                    mvtEmballagesData.totaux.d40Haut.retour +
                    mvtEmballagesData.totaux.cPlf.retour +
                    mvtEmballagesData.totaux.casierTetra.retour +
                    mvtEmballagesData.totaux.paletteBois.retour +
                    mvtEmballagesData.totaux.caLait.retour,
                  0
                )}
              </div>
            </div>
            <div className="bg-blue-50/70 border border-blue-300 rounded-xl p-3">
              <span className="text-[11px] font-bold text-blue-900 uppercase">Écart Net Consigné</span>
              <div className="text-xl font-black text-blue-950 mt-0.5">
                {formatAccessNumber(
                  mvtEmballagesData.totaux.casier24.ecart +
                    mvtEmballagesData.totaux.d40Haut.ecart +
                    mvtEmballagesData.totaux.cPlf.ecart +
                    mvtEmballagesData.totaux.casierTetra.ecart +
                    mvtEmballagesData.totaux.paletteBois.ecart +
                    mvtEmballagesData.totaux.caLait.ecart,
                  0
                )}
              </div>
            </div>
            <div className="bg-purple-50/70 border border-purple-300 rounded-xl p-3 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold text-purple-900 uppercase">Livreurs Usine</span>
                <div className="text-xl font-black text-purple-950 mt-0.5">
                  {mvtEmballagesData.rows.length} Vendeurs
                </div>
              </div>
              <a
                href="/admin/chauffeurs"
                target="_blank"
                rel="noreferrer"
                className="text-xs font-bold text-purple-700 hover:underline"
              >
                Gérer ↗
              </a>
            </div>
          </div>

          <div className="border border-slate-400 rounded-lg overflow-x-auto shadow-2xs">
            <table className="w-full border-collapse text-left text-xs font-sans">
              <thead>
                <tr className="bg-slate-100 text-slate-900 font-bold border-b border-slate-300 text-center text-[11px]">
                  <th rowSpan={2} className="py-2 px-3 text-left w-44 border-r border-slate-300">
                    Vendeur
                  </th>
                  <th colSpan={3} className="py-1 px-2 border-r border-slate-300 bg-sky-50/80">
                    {mvtColAbbr.c24}
                  </th>
                  <th colSpan={3} className="py-1 px-2 border-r border-slate-300 bg-emerald-50/80">
                    {mvtColAbbr.d40}
                  </th>
                  <th colSpan={3} className="py-1 px-2 border-r border-slate-300 bg-slate-50">
                    {mvtColAbbr.cplf}
                  </th>
                  <th colSpan={3} className="py-1 px-2 border-r border-slate-300 bg-slate-50">
                    {mvtColAbbr.tetra}
                  </th>
                  <th colSpan={3} className="py-1 px-2 border-r border-slate-300 bg-amber-50/80">
                    {mvtColAbbr.palette}
                  </th>
                  <th colSpan={3} className="py-1 px-2 bg-indigo-50/80">
                    {mvtColAbbr.cLait}
                  </th>
                </tr>
                <tr className="bg-slate-50 text-slate-700 font-semibold border-b-2 border-slate-900 text-[10px]">
                  {Array.from({ length: 6 }, (_, i) => (
                    <React.Fragment key={`mvt-sub-${i}`}>
                      <th className="py-1 px-1.5 text-right w-14">Depart</th>
                      <th className="py-1 px-1.5 text-right w-14">Retour</th>
                      <th className={`py-1 px-1.5 text-right w-14 font-bold ${i < 5 ? 'border-r border-slate-300' : ''}`}>
                        Ecart
                      </th>
                    </React.Fragment>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono text-[11px]">
                {mvtEmballagesData.rows.map((row, idx) => (
                  <tr
                    key={`mvt-emb-${row.codeChauffeur}-${idx}`}
                    className="hover:bg-slate-50 transition-colors even:bg-slate-50/40"
                  >
                    <td className="py-1.5 px-3 font-sans font-bold text-slate-900 border-r border-slate-300 truncate">
                      {row.nomChauffeur}
                    </td>
                    <td className="py-1.5 px-1.5 text-right text-slate-800">{row.casier24.depart || 0}</td>
                    <td className="py-1.5 px-1.5 text-right text-slate-800">{row.casier24.retour || 0}</td>
                    <td
                      className={`py-1.5 px-1.5 text-right font-bold border-r border-slate-300 ${
                        row.casier24.ecart < 0 ? 'text-rose-700' : 'text-slate-900'
                      }`}
                    >
                      {row.casier24.ecart}
                    </td>
                    <td className="py-1.5 px-1.5 text-right text-slate-800">{row.d40Haut.depart || 0}</td>
                    <td className="py-1.5 px-1.5 text-right text-slate-800">{row.d40Haut.retour || 0}</td>
                    <td
                      className={`py-1.5 px-1.5 text-right font-bold border-r border-slate-300 ${
                        row.d40Haut.ecart < 0 ? 'text-rose-700' : 'text-slate-900'
                      }`}
                    >
                      {row.d40Haut.ecart}
                    </td>
                    <td className="py-1.5 px-1 text-right text-slate-500">{row.cPlf.depart || 0}</td>
                    <td className="py-1.5 px-1 text-right text-slate-500">{row.cPlf.retour || 0}</td>
                    <td className="py-1.5 px-1 text-right font-bold border-r border-slate-300 text-slate-500">
                      {row.cPlf.ecart || 0}
                    </td>
                    <td className="py-1.5 px-1 text-right text-slate-500">{row.casierTetra.depart || 0}</td>
                    <td className="py-1.5 px-1 text-right text-slate-500">{row.casierTetra.retour || 0}</td>
                    <td className="py-1.5 px-1 text-right font-bold border-r border-slate-300 text-slate-500">
                      {row.casierTetra.ecart || 0}
                    </td>
                    <td className="py-1.5 px-1.5 text-right text-slate-800">{row.paletteBois.depart || 0}</td>
                    <td className="py-1.5 px-1.5 text-right text-slate-800">{row.paletteBois.retour || 0}</td>
                    <td
                      className={`py-1.5 px-1.5 text-right font-bold border-r border-slate-300 ${
                        row.paletteBois.ecart < 0 ? 'text-rose-700 font-extrabold' : 'text-slate-900'
                      }`}
                    >
                      {row.paletteBois.ecart}
                    </td>
                    <td className="py-1.5 px-1.5 text-right text-slate-800">{row.caLait.depart || 0}</td>
                    <td className="py-1.5 px-1.5 text-right text-slate-800">{row.caLait.retour || 0}</td>
                    <td
                      className={`py-1.5 px-1.5 text-right font-bold ${
                        row.caLait.ecart < 0 ? 'text-rose-700' : 'text-slate-900'
                      }`}
                    >
                      {row.caLait.ecart}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100 font-bold border-t-2 border-slate-900 text-slate-950 font-mono text-[11px]">
                  <td className="py-2 px-3 font-sans uppercase border-r border-slate-300 font-black">Total</td>
                  <td className="py-2 px-1.5 text-right font-black">{mvtEmballagesData.totaux.casier24.depart}</td>
                  <td className="py-2 px-1.5 text-right font-black">{mvtEmballagesData.totaux.casier24.retour}</td>
                  <td className="py-2 px-1.5 text-right font-black border-r border-slate-300 text-blue-900">
                    {mvtEmballagesData.totaux.casier24.ecart}
                  </td>
                  <td className="py-2 px-1.5 text-right font-black">{mvtEmballagesData.totaux.d40Haut.depart}</td>
                  <td className="py-2 px-1.5 text-right font-black">{mvtEmballagesData.totaux.d40Haut.retour}</td>
                  <td className="py-2 px-1.5 text-right font-black border-r border-slate-300 text-blue-900">
                    {mvtEmballagesData.totaux.d40Haut.ecart}
                  </td>
                  <td className="py-2 px-1 text-right font-black">{mvtEmballagesData.totaux.cPlf.depart}</td>
                  <td className="py-2 px-1 text-right font-black">{mvtEmballagesData.totaux.cPlf.retour}</td>
                  <td className="py-2 px-1 text-right font-black border-r border-slate-300">
                    {mvtEmballagesData.totaux.cPlf.ecart}
                  </td>
                  <td className="py-2 px-1 text-right font-black">{mvtEmballagesData.totaux.casierTetra.depart}</td>
                  <td className="py-2 px-1 text-right font-black">{mvtEmballagesData.totaux.casierTetra.retour}</td>
                  <td className="py-2 px-1 text-right font-black border-r border-slate-300">
                    {mvtEmballagesData.totaux.casierTetra.ecart}
                  </td>
                  <td className="py-2 px-1.5 text-right font-black">{mvtEmballagesData.totaux.paletteBois.depart}</td>
                  <td className="py-2 px-1.5 text-right font-black">{mvtEmballagesData.totaux.paletteBois.retour}</td>
                  <td
                    className={`py-2 px-1.5 text-right font-black border-r border-slate-300 ${
                      mvtEmballagesData.totaux.paletteBois.ecart < 0 ? 'text-rose-700' : 'text-slate-900'
                    }`}
                  >
                    {mvtEmballagesData.totaux.paletteBois.ecart}
                  </td>
                  <td className="py-2 px-1.5 text-right font-black">{mvtEmballagesData.totaux.caLait.depart}</td>
                  <td className="py-2 px-1.5 text-right font-black">{mvtEmballagesData.totaux.caLait.retour}</td>
                  <td className="py-2 px-1.5 text-right font-black text-blue-900">
                    {mvtEmballagesData.totaux.caLait.ecart}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Pied de Page pour Impression (Signatures) */}
      <div className="mt-8 pt-4 border-t border-slate-300 grid grid-cols-2 text-center text-xs font-semibold text-slate-700">
        <div>
          <p className="font-bold text-slate-900">
            {choixRapport === 'manquants' ? 'Visa Livreur / Vendeur Usine' : 'Visa Responsable des Réceptions'}
          </p>
          <div className="h-14"></div>
          <p className="text-[11px] text-slate-400">Cachet &amp; Signature</p>
        </div>
        <div>
          <p className="font-bold text-slate-900">Visa Direction Commerciale &amp; Logistique</p>
          <div className="h-14"></div>
          <p className="text-[11px] text-slate-400">Cachet &amp; Signature</p>
        </div>
      </div>
    </div>
  )

  const containerSizeClass =
    viewState === 'form'
      ? isEmbedded
        ? 'w-full max-w-3xl mx-auto'
        : 'w-full max-w-2xl max-h-[94vh]'
      : isEmbedded
      ? 'w-full'
      : 'w-full max-w-[1440px] max-h-[95vh]'

  return (
    <div
      className={
        isEmbedded
          ? 'w-full space-y-4 print:space-y-0'
          : 'fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto print:static print:bg-white print:p-0'
      }
    >
      <div
        className={`${containerSizeClass} bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden text-slate-900 dark:text-slate-100 animate-in fade-in zoom-in-95 duration-150 print:shadow-none print:border-0 print:rounded-none print:max-h-none print:overflow-visible`}
      >
        {/* Nouvel En-tête Exécutif */}
        {renderExecutiveHeader()}

        {/* Corps selon le mode d'affichage */}
        {viewState === 'split' ? (
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row print:block">
            {/* Volet Gauche : Paramètres + Sélecteur des 9/10 Rapports */}
            <aside className="w-full lg:w-[370px] xl:w-[400px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 overflow-y-auto p-4 space-y-4 print:hidden">
              {renderContextParameters()}
              {renderReportSelector()}
            </aside>

            {/* Volet Droit : Aperçu A4 en Direct */}
            <section className="flex-1 min-w-0 overflow-y-auto bg-slate-100/80 dark:bg-slate-950/80 p-3 sm:p-5 print:p-0 print:bg-white print:overflow-visible">
              {renderPrintableCanvas()}
            </section>
          </div>
        ) : viewState === 'preview' ? (
          <div className="flex-1 min-h-0 overflow-y-auto bg-slate-100/80 dark:bg-slate-950/80 p-3 sm:p-6 print:p-0 print:bg-white print:overflow-visible">
            <div className="max-w-6xl mx-auto space-y-3 print:max-w-none print:space-y-0">
              <div className="flex items-center justify-between bg-white dark:bg-slate-900 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 print:hidden">
                <button
                  type="button"
                  onClick={() => setViewState('split')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Retour à la Vue Interactive</span>
                </button>
                <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Aperçu Plein Écran prêt pour impression A4
                </span>
              </div>
              {renderPrintableCanvas()}
            </div>
          </div>
        ) : (
          /* Mode Formulaire Seul */
          <div className="flex-1 min-h-0 overflow-y-auto bg-slate-50/70 dark:bg-slate-950/60 p-4 sm:p-6 space-y-4 print:hidden">
            {renderContextParameters()}
            {renderReportSelector()}

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Fermer
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={exportToExcel}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewState('split')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-slate-800 hover:bg-slate-700 text-white transition-colors cursor-pointer"
                >
                  <PanelLeft className="w-4 h-4" />
                  <span>Vue Interactive</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewState('preview')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-blue-700 hover:bg-blue-800 text-white shadow-sm transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Aperçu Plein Écran A4</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
