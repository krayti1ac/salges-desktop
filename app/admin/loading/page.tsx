'use client'
import { getTourneesFromAgencies, resolveDisplayTournee, type TourneeItemFromAgency } from '@/lib/user-agencies'

import React, { useState, useMemo, useRef, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  Printer,
  FileSpreadsheet,
  ArrowDown,
  Filter,
  Plus,
  Search,
  Trash2,
  Check,
  RotateCcw,
  Calculator,
  Warehouse,
  Eye,
  FileText,
  Truck,
  BarChart3,
  TrendingUp,
  Package,
  Target,
  ChevronDown,
  Calendar,
  Building2,
  AlertTriangle,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import {
  F16ClotureVendeurAccessForm,
  getRRecupCarryover,
  type RRecupCarryoverPayload,
} from '@/components/admin/F16ClotureVendeurAccessForm'
import { F16RendusAccessForm } from '@/components/admin/F16RendusAccessForm'
import { HistoriqueDesCommandesAccessForm } from '@/components/admin/HistoriqueDesCommandesAccessForm'
import { F15FeuilleDeChargementDialog } from '@/components/admin/F15FeuilleDeChargementDialog'
import { F18JournalDesVentesAccessForm } from '@/components/admin/F18JournalDesVentesAccessForm'
import { F18RecapDesVentesAccessForm } from '@/components/admin/F18RecapDesVentesAccessForm'
import { F49VentesParGammesAccessForm } from '@/components/admin/F49VentesParGammesAccessForm'
import { F181JournalDesRendusAccessForm } from '@/components/admin/F181JournalDesRendusAccessForm'
import { F182AnalyseRendusAccessForm } from '@/components/admin/F182AnalyseRendusAccessForm'
import { F20VenteParTourneeAccessForm } from '@/components/admin/F20VenteParTourneeAccessForm'
import { F201VentesTourneeParMoisAccessForm } from '@/components/admin/F201VentesTourneeParMoisAccessForm'
import { F202CATourneeMoisAccessForm } from '@/components/admin/F202CATourneeMoisAccessForm'
import { F05TourneesAccessForm } from '@/components/admin/F05TourneesAccessForm'
import { F203VentesGrossisteMargeAccessForm } from '@/components/admin/F203VentesGrossisteMargeAccessForm'
import { F33EtatControleEmballagesVidesAccessForm } from '@/components/admin/F33EtatControleEmballagesVidesAccessForm'
import { F19VenteParChauffeurAccessForm } from '@/components/admin/F19VenteParChauffeurAccessForm'
import { F19CommissionChauffeursAccessForm } from '@/components/admin/F19CommissionChauffeursAccessForm'
import { F32DComparatifDesVentesAccessForm } from '@/components/admin/F32DComparatifDesVentesAccessForm'
import { F50ComparatifDesVentesAccessForm } from '@/components/admin/F50ComparatifDesVentesAccessForm'
import { F51ComparatifDesVentesTrnAccessForm } from '@/components/admin/F51ComparatifDesVentesTrnAccessForm'
import { F70ComparatifObjAchatAgenceAccessForm } from '@/components/admin/F70ComparatifObjAchatAgenceAccessForm'
import { F70ObjectifAgenceAccessForm } from '@/components/admin/F70ObjectifAgenceAccessForm'
import { F70EditionObjectifAgenceDialog } from '@/components/admin/F70EditionObjectifAgenceDialog'
import { F80ObjectifTourneeAccessForm } from '@/components/admin/F80ObjectifTourneeAccessForm'
import { F80EditionObjectifTourneeDialog } from '@/components/admin/F80EditionObjectifTourneeDialog'
import { F80ValidationObjectifTourneeModal } from '@/components/admin/F80ValidationObjectifTourneeModal'
import { F80ComparatifObjVenteTourneeAccessForm } from '@/components/admin/F80ComparatifObjVenteTourneeAccessForm'
import { F81GenerationObjectifTourneeForm } from '@/components/admin/F81GenerationObjectifTourneeForm'
import { F16SyntheseVentesPeriodeDialog } from '@/components/admin/F16SyntheseVentesPeriodeDialog'
import { AccessRecordNavigator } from '@/components/admin/AccessRecordNavigator'
import {
  SEED_T15_COMMANDES_ENTETES,
  T01_ARTICLES_COMMANDE_CATALOG,
  T05_TOURNEES_CATALOG,
  T04_CHAUFFEURS_CATALOG,
  getLiveVendeurs,
  recalculerTotauxDetail,
  buildDetailFromCatalogArticle,
  calculerEmballagesCommande,
  mergeAllActiveArticlesIntoCommande,
  type T15CommandeEntete,
  type T15CommandeDetail,
  type T04ChauffeurItem,
  type T01ArticleCommandeCatalogItem,
} from '@/lib/msAccessCommandesTourneesEngine'
import {
  useLiveArticles,
  useLiveEmballages,
  useLiveConsigneSlots,
  mergeStringOptions,
} from '@/lib/use-live-master-data'
import { resolveEmballageDisplayAbbreviation } from '@/lib/user-emballages'
import {
  formatExpiryBadgeLabel,
  lookupNearestExpiry,
  summarizeExpiryMap,
  type NearestExpirySummary,
} from '@/lib/fefo-engine'
import { useLanguage } from '@/lib/context/LanguageContext'

const accessBtnClass =
  'bg-[#e0dfe3] hover:bg-[#ecebe9] active:bg-[#c8c7cb] border border-t-white border-l-white border-r-[#555] border-b-[#555] px-3 py-1 font-bold text-black text-xs shadow-2xs select-none cursor-pointer disabled:opacity-50'

function CommandesTourneesLoadingContent() {
  const { isAr } = useLanguage()
  const [tourneesList, setTourneesList] = useState<TourneeItemFromAgency[]>(() => getTourneesFromAgencies())
  const [frigoExpiryMap, setFrigoExpiryMap] = useState<Record<string, NearestExpirySummary>>({})

  useEffect(() => {
    let active = true
    fetch('/api/product-lots?location=FRIGO', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.nearestByProduct && typeof json.nearestByProduct === 'object') {
          setFrigoExpiryMap(json.nearestByProduct)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const frigoExpirySummary = useMemo(
    () => summarizeExpiryMap(frigoExpiryMap),
    [frigoExpiryMap]
  )
  const [liveVendeurs, setLiveVendeurs] = useState<T04ChauffeurItem[]>(() => getLiveVendeurs())
  const [availableCarryover, setAvailableCarryover] = useState<RRecupCarryoverPayload | null>(() => getRRecupCarryover())
  const { articles: liveArticles } = useLiveArticles()
  const liveEmballages = useLiveEmballages(false)
  const consigneSlots = useLiveConsigneSlots()

  const articlesCommandeCatalog = useMemo<T01ArticleCommandeCatalogItem[]>(() => {
    const byCode = new Map<string, T01ArticleCommandeCatalogItem>()
    T01_ARTICLES_COMMANDE_CATALOG.forEach((a) => byCode.set(a.codeArticle, a))
    liveArticles.forEach((a, idx) => {
      if (!byCode.has(a.ref)) {
        const unite = Math.max(1, Number(a.packaging_qty) || 24)
        byCode.set(a.ref, {
          ord: T01_ARTICLES_COMMANDE_CATALOG.length + idx + 1,
          codeArticle: a.ref,
          article: `${a.ref} ${a.designation}`.trim(),
          codeFamille: a.category || 'LAIT',
          codeCategorie: a.category || 'LAIT',
          nomCategorie: a.category || 'LAIT',
          prixUnitaire: a.pu,
          prixUnitaireG: a.pu,
          prixUnitaireSpecial: a.pu,
          prixAchat: a.pu,
          prixUnitaireRendus: a.pu,
          prixUnitaireRendusG: a.pu,
          prixUnitaireRendusSpecial: a.pu,
          tauxResT: 0,
          codeEmballage: 'CASIER 24',
          uniteEmballage: unite,
          uniteVente: 'U',
          unitePack: unite,
          pvnDisplay: a.pu,
          affichcmd: true,
          codeSusp: false,
        })
      }
    })
    return Array.from(byCode.values())
  }, [liveArticles])

  const vehiculeOptions = useMemo(
    () =>
      mergeStringOptions(
        [
          ...liveVendeurs.map((v) => v.vehicule),
          ...tourneesList.map((t) => t.defaultVehicule),
        ],
        ['06083-A-76', '44821-A-50', '19240-B-50', '72110-A-50', '33410-A-50', '55109-A-50']
      ),
    [liveVendeurs, tourneesList]
  )

  useEffect(() => {
    const syncTournees = () => {
      setTourneesList(getTourneesFromAgencies())
    }
    const syncVendeurs = () => {
      setLiveVendeurs(getLiveVendeurs())
    }
    const syncCarryover = () => {
      setAvailableCarryover(getRRecupCarryover())
    }
    const handleStorageSync = () => {
      syncTournees()
      syncVendeurs()
      syncCarryover()
    }
    syncTournees()
    syncVendeurs()
    syncCarryover()
    window.addEventListener('salges_agences_updated', syncTournees)
    window.addEventListener('salges_users_updated', syncVendeurs)
    window.addEventListener('salges_vendeurs_updated', syncVendeurs)
    window.addEventListener('salges_chauffeurs_updated', syncVendeurs)
    window.addEventListener('salges_rrecup_updated', syncCarryover)
    window.addEventListener('storage', handleStorageSync)
    return () => {
      window.removeEventListener('salges_agences_updated', syncTournees)
      window.removeEventListener('salges_users_updated', syncVendeurs)
      window.removeEventListener('salges_vendeurs_updated', syncVendeurs)
      window.removeEventListener('salges_chauffeurs_updated', syncVendeurs)
      window.removeEventListener('salges_rrecup_updated', syncCarryover)
      window.removeEventListener('storage', handleStorageSync)
    }
  }, [])

  const router = useRouter()
  const searchParams = useSearchParams()
  const initialOp = searchParams.get('op')
  const initialTab = searchParams.get('tab')

  // Liste des bons [T15 Commandes entetes] (hydratée depuis /api/sync-commandes-tournees)
  const [bonsList, setBonsList] = useState<T15CommandeEntete[]>(SEED_T15_COMMANDES_ENTETES)
  const [currentBonIndex, setCurrentBonIndex] = useState<number>(0)
  const [bonsHydrated, setBonsHydrated] = useState<boolean>(false)

  useEffect(() => {
    let active = true
    fetch('/api/sync-commandes-tournees', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active) return
        if (Array.isArray(json?.bons) && json.bons.length > 0) {
          const seen = new Set<string>()
          const uniqueBons = (json.bons as T15CommandeEntete[]).filter((b) => {
            if (!b?.nCommande) return false
            const k = String(b.nCommande).trim().toUpperCase()
            if (seen.has(k)) return false
            seen.add(k)
            return true
          })
          setBonsList(uniqueBons)
        }
        setBonsHydrated(true)
      })
      .catch(() => {
        if (active) setBonsHydrated(true)
      })

    fetch('/api/sync-rrecup', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!active) return
        if (json?.carryover) {
          setAvailableCarryover(json.carryover)
        }
      })
      .catch(() => {})

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!bonsHydrated) return
    const timer = setTimeout(() => {
      void fetch('/api/sync-commandes-tournees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_all', bons: bonsList }),
      }).catch(() => {})
    }, 450)
    return () => clearTimeout(timer)
  }, [bonsList, bonsHydrated])

  // Onglet actif :
  // - 'f15_saisie' : Écran MS Access "COMMANDES TOURNEES" (Formulaire F15)
  // - 'dechargement_soir' : Écran MS Access "Rendus Et Facturation" (Formulaire F16)
  // - 'historique' : Écran MS Access "[historique des commande]"
  // - 'feuille_chargement' : Écran MS Access "Edition Feuille de chargement" ([F15 Feuille])
  // - 'journal_ventes' : Écran MS Access "Journal des ventes par article" ([F18 Journal])
  // - 'recap_ventes' : Écran MS Access "RECAPITULATIF DES VENTES" ([F18 Recap])
  // - 'ventes_gammes' : Écran MS Access "Ventes par Games (Prix Achat)" ([F49 Ventes Gammes])
  // - 'journal_rendus' : Écran MS Access "Edition Journal des Rendus par article" ([F181 Journal Rendus])
  // - 'analyse_rendus' : Écran MS Access "Analyse Rendus Tournées ou Chauffeur" ([F182 Rendus Tournée])
  // - 'vente_tournee_f20' : Écran MS Access "VENTES TOURNEE PAR PERIODE" ([F20 Vente Par Tournée])
  // - 'r15_etat'   : État officiel A4 "BON DE CHARGEMENT" (R15)
  const [viewTab, setViewTab] = useState<
    | 'f15_saisie'
    | 'r15_etat'
    | 'pos_requests'
    | 'dechargement_soir'
    | 'historique'
    | 'feuille_chargement'
    | 'journal_ventes'
    | 'recap_ventes'
    | 'ventes_gammes'
    | 'journal_rendus'
    | 'analyse_rendus'
    | 'vente_tournee_f20'
    | 'ventes_tournee_mois'
    | 'variation_ca_tournee'
    | 'f05_tournees'
    | 'ventes_grossiste_f203'
    | 'controle_emballages_f33'
    | 'vente_chauffeur_f19'
    | 'commission_chauffeurs_f19'
    | 'comparatif_ventes_f32d'
    | 'comparatif_ventes_f50'
    | 'comparatif_ventes_f51'
    | 'comparatif_obj_achat_f70'
    | 'objectif_agence_f70'
    | 'edition_objectif_f70'
    | 'f80_objectif_tournee'
    | 'edition_objectif_tournee_e80'
    | 'validation_objectif_tournee_f80'
    | 'comparatif_obj_vente_tournee_f80'
    | 'f81_generation_obj_tournee'
    | 'cloture_vendeur_comptoir'
    | 'synthese_ventes_periode'
  >(
    initialOp === 'dechargement' || initialTab === 'f16_rendus'
      ? 'dechargement_soir'
      : initialTab === 'historique'
      ? 'historique'
      : initialTab === 'feuille_chargement'
      ? 'feuille_chargement'
      : initialTab === 'journal_ventes' || initialTab === 'f18'
      ? 'journal_ventes'
      : initialTab === 'recap_ventes' || initialTab === 'recap'
      ? 'recap_ventes'
      : initialTab === 'ventes_gammes' || initialTab === 'f49'
      ? 'ventes_gammes'
      : initialTab === 'journal_rendus' || initialTab === 'f181'
      ? 'journal_rendus'
      : initialTab === 'analyse_rendus' || initialTab === 'f182'
      ? 'analyse_rendus'
      : initialTab === 'vente_tournee_f20' || initialTab === 'f20'
      ? 'vente_tournee_f20'
      : initialTab === 'ventes_tournee_mois' || initialTab === 'f201'
      ? 'ventes_tournee_mois'
      : initialTab === 'variation_ca_tournee' || initialTab === 'f202'
      ? 'variation_ca_tournee'
      : initialTab === 'f05_tournees' || initialTab === 'f05' || initialTab === 'tournees'
      ? 'f05_tournees'
      : initialTab === 'ventes_grossiste' || initialTab === 'f203'
      ? 'ventes_grossiste_f203'
      : initialTab === 'controle_emballages' || initialTab === 'f33' || initialTab === 'emballages'
      ? 'controle_emballages_f33'
      : initialTab === 'vente_chauffeur' || initialTab === 'f19' || initialTab === 'chauffeur'
      ? 'vente_chauffeur_f19'
      : initialTab === 'commission_chauffeurs' || initialTab === 'f19_comm' || initialTab === 'commission'
      ? 'commission_chauffeurs_f19'
      : initialTab === 'comparatif_ventes' || initialTab === 'f32d' || initialTab === 'comparatif'
      ? 'comparatif_ventes_f32d'
      : initialTab === 'f50' || initialTab === 'comparatif_f50' || initialTab === 'comparatif_global'
      ? 'comparatif_ventes_f50'
      : initialTab === 'f51' || initialTab === 'comparatif_trn' || initialTab === 'comparatif_f51'
      ? 'comparatif_ventes_f51'
      : initialTab === 'f70' || initialTab === 'comparatif_obj' || initialTab === 'comparatif_obj_achat_f70'
      ? 'comparatif_obj_achat_f70'
      : initialTab === 'f70_obj' || initialTab === 'objectif_agence' || initialTab === 'f70_saisie'
      ? 'objectif_agence_f70'
      : initialTab === 'edition_objectif' || initialTab === 'f70_edition' || initialTab === 'e70'
      ? 'edition_objectif_f70'
      : initialTab === 'f80' || initialTab === 'f80_maj' || initialTab === 'maj_obj_tournee' || initialTab === 'f80_objectif_tournee'
      ? 'f80_objectif_tournee'
      : initialTab === 'edition_tournee' || initialTab === 'e80' || initialTab === 'edition_objectif_tournee_e80'
      ? 'edition_objectif_tournee_e80'
      : initialTab === 'validation_tournee' || initialTab === 'val_tournee' || initialTab === 'validation_objectif_tournee_f80'
      ? 'validation_objectif_tournee_f80'
      : initialTab === 'comparatif_tournee' || initialTab === 'comparatif_obj_tournee' || initialTab === 'comparatif_obj_vente_tournee_f80' || initialTab === 'f80_comp'
      ? 'comparatif_obj_vente_tournee_f80'
      : initialTab === 'f81' || initialTab === 'f81_generation_obj_tournee' || initialTab === 'objectif_tournee' || initialTab === 'tournees_obj'
      ? 'f81_generation_obj_tournee'
      : initialTab === 'cloture_vendeur' || initialTab === 'cloture_comptoir' || initialTab === 'cloture'
      ? 'cloture_vendeur_comptoir'
      : initialTab === 'synthese_periode' || initialTab === 'ventes_periode' || initialTab === 'manques_vendeurs'
      ? 'synthese_ventes_periode'
      : initialTab === 'demandes_pos' || initialTab === 'pos_requests'
      ? 'pos_requests'
      : 'f15_saisie'
  )

  useEffect(() => {
    if (initialOp === 'dechargement' || initialTab === 'f16_rendus') setViewTab('dechargement_soir')
    else if (initialTab === 'historique') setViewTab('historique')
    else if (initialTab === 'feuille_chargement') setViewTab('feuille_chargement')
    else if (initialTab === 'journal_ventes' || initialTab === 'f18') setViewTab('journal_ventes')
    else if (initialTab === 'recap_ventes' || initialTab === 'recap') setViewTab('recap_ventes')
    else if (initialTab === 'ventes_gammes' || initialTab === 'f49') setViewTab('ventes_gammes')
    else if (initialTab === 'journal_rendus' || initialTab === 'f181') setViewTab('journal_rendus')
    else if (initialTab === 'analyse_rendus' || initialTab === 'f182') setViewTab('analyse_rendus')
    else if (initialTab === 'vente_tournee_f20' || initialTab === 'f20') setViewTab('vente_tournee_f20')
    else if (initialTab === 'ventes_tournee_mois' || initialTab === 'f201') setViewTab('ventes_tournee_mois')
    else if (initialTab === 'variation_ca_tournee' || initialTab === 'f202') setViewTab('variation_ca_tournee')
    else if (initialTab === 'f05_tournees' || initialTab === 'f05' || initialTab === 'tournees') setViewTab('f05_tournees')
    else if (initialTab === 'ventes_grossiste' || initialTab === 'f203') setViewTab('ventes_grossiste_f203')
    else if (initialTab === 'controle_emballages' || initialTab === 'f33' || initialTab === 'emballages') setViewTab('controle_emballages_f33')
    else if (initialTab === 'vente_chauffeur' || initialTab === 'f19' || initialTab === 'chauffeur') setViewTab('vente_chauffeur_f19')
    else if (initialTab === 'commission_chauffeurs' || initialTab === 'f19_comm' || initialTab === 'commission') setViewTab('commission_chauffeurs_f19')
    else if (initialTab === 'comparatif_ventes' || initialTab === 'f32d' || initialTab === 'comparatif') setViewTab('comparatif_ventes_f32d')
    else if (initialTab === 'f50' || initialTab === 'comparatif_f50' || initialTab === 'comparatif_global') setViewTab('comparatif_ventes_f50')
    else if (initialTab === 'f51' || initialTab === 'comparatif_trn' || initialTab === 'comparatif_f51') setViewTab('comparatif_ventes_f51')
    else if (initialTab === 'f70' || initialTab === 'comparatif_obj' || initialTab === 'comparatif_obj_achat_f70') setViewTab('comparatif_obj_achat_f70')
    else if (initialTab === 'f70_obj' || initialTab === 'objectif_agence' || initialTab === 'f70_saisie') setViewTab('objectif_agence_f70')
    else if (initialTab === 'edition_objectif' || initialTab === 'f70_edition' || initialTab === 'e70') setViewTab('edition_objectif_f70')
    else if (initialTab === 'f80' || initialTab === 'f80_maj' || initialTab === 'maj_obj_tournee' || initialTab === 'f80_objectif_tournee') setViewTab('f80_objectif_tournee')
    else if (initialTab === 'edition_tournee' || initialTab === 'e80' || initialTab === 'edition_objectif_tournee_e80') setViewTab('edition_objectif_tournee_e80')
    else if (initialTab === 'validation_tournee' || initialTab === 'val_tournee' || initialTab === 'validation_objectif_tournee_f80') setViewTab('validation_objectif_tournee_f80')
    else if (initialTab === 'comparatif_tournee' || initialTab === 'comparatif_obj_tournee' || initialTab === 'comparatif_obj_vente_tournee_f80' || initialTab === 'f80_comp') setViewTab('comparatif_obj_vente_tournee_f80')
    else if (initialTab === 'f81' || initialTab === 'f81_generation_obj_tournee' || initialTab === 'objectif_tournee' || initialTab === 'tournees_obj') setViewTab('f81_generation_obj_tournee')
    else if (initialTab === 'cloture_vendeur' || initialTab === 'cloture_comptoir' || initialTab === 'cloture') setViewTab('cloture_vendeur_comptoir')
    else if (initialTab === 'synthese_periode' || initialTab === 'ventes_periode' || initialTab === 'manques_vendeurs') setViewTab('synthese_ventes_periode')
    else if (initialTab === 'demandes_pos' || initialTab === 'pos_requests') setViewTab('pos_requests')
    else if (initialTab === 'f15') setViewTab('f15_saisie')
  }, [initialOp, initialTab])

  // ModeMàJ VBA ("Consultation" | "Modification" | "Ajout")
    // État du menu déroulant actif dans la barre d'outils
  const [openDropdown, setOpenDropdown] = useState<
    'ventes' | 'comparatifs' | 'rendus' | 'objectifs' | 'tournees' | null
  >(null)
  const navDropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (navDropdownRef.current && !navDropdownRef.current.contains(event.target as Node)) {
        setOpenDropdown(null)
      }
    }
    if (openDropdown) {
      document.addEventListener('mousedown', handleOutsideClick)
      return () => document.removeEventListener('mousedown', handleOutsideClick)
    }
  }, [openDropdown])

  const [modeMaj, setModeMaj] = useState<'Consultation' | 'Modification' | 'Ajout'>('Modification')

  // Filtre VBA Commande17_Click / Commande67_Click :
  // true  => Filtre "nz(QteCommandée)+nz(qtesupp) <> 0" (affiche uniquement les lignes commandées, comme sur Capture 1)
  // false => Affiche les 51 articles actifs (INSERT INTO [T15 Commandes Détails] ... WHERE CodeSusp=No AND affichcmd=Yes)
  const [filterOnlyNonZero, setFilterOnlyNonZero] = useState<boolean>(true)

  // Ligne sélectionnée dans le sous-formulaire (Me![idselect] = Me![CodeArticle].Value)
  const [selectedRowIndex, setSelectedRowIndex] = useState<number>(7) // C1229 sélectionné comme sur Capture 1
  const [retourEmballageInput, setRetourEmballageInput] = useState<number>(0)

  const currentBon = bonsList[currentBonIndex] || bonsList[0]

  interface PosLoadingRequestLine {
    productId?: string
    code: string
    designation: string
    pu: number
    packagingQty: number
    requestedCasiers?: number
    requestedUnits?: number
    approvedCasiers?: number
    approvedUnits?: number
    casiers: number
    units: number
    totalValue: number
  }
  interface PosLoadingRequestItem {
    id: string
    sellerId?: string
    sellerCode: string
    sellerName: string
    agencyCode: string
    agencyName?: string
    targetDate: string
    requestedTotalCasiers?: number
    requestedTotalValueDH?: number
    approvedTotalCasiers?: number
    approvedTotalValueDH?: number
    totalCasiers: number
    totalValueDH: number
    items: PosLoadingRequestLine[]
    status: 'EN_ATTENTE_MAGASINIER' | 'PREPAREE_DEPOT' | 'CHARGEE' | 'REFUSEE'
    notes?: string
    adminNote?: string
    approvedAt?: string
    approvedBy?: string
    createdAt: string
    updatedAt?: string
  }

  const [posRequests, setPosRequests] = useState<PosLoadingRequestItem[]>([])
  const [loadingPosRequests, setLoadingPosRequests] = useState<boolean>(false)
  const [depotStockByCode, setDepotStockByCode] = useState<Record<string, number>>({})
  const [posEditsById, setPosEditsById] = useState<
    Record<string, Record<string, { casiers: number; units: number }>>
  >({})
  const [posAdminNotes, setPosAdminNotes] = useState<Record<string, string>>({})

  const initDraftsFromRequests = (list: PosLoadingRequestItem[]) => {
    setPosEditsById((prev) => {
      const next = { ...prev }
      for (const req of list) {
        if (!next[req.id]) {
          const lineMap: Record<string, { casiers: number; units: number }> = {}
          for (const ln of req.items || []) {
            const pack = Number(ln.packagingQty) > 1 ? Number(ln.packagingQty) : 1
            lineMap[ln.code] = {
              casiers: Number(ln.approvedCasiers ?? ln.casiers ?? 0),
              units: Number(ln.approvedUnits ?? (pack > 1 ? 0 : ln.units) ?? 0),
            }
          }
          next[req.id] = lineMap
        }
      }
      return next
    })
    setPosAdminNotes((prev) => {
      const next = { ...prev }
      for (const req of list) {
        if (next[req.id] === undefined && req.adminNote) {
          next[req.id] = req.adminNote
        }
      }
      return next
    })
  }

  const fetchPosLoadingRequests = async () => {
    setLoadingPosRequests(true)
    try {
      const [res, stockRes, prodRes] = await Promise.all([
        fetch('/api/sync-loading-requests', { cache: 'no-store' }),
        fetch('/api/sync-stock-daily', { cache: 'no-store' }).catch(() => null),
        fetch('/api/products', { cache: 'no-store' }).catch(() => null),
      ])
      if (res.ok) {
        const json = await res.json()
        const list = Array.isArray(json?.requests) ? json.requests : Array.isArray(json) ? json : []
        setPosRequests(list)
        initDraftsFromRequests(list)
      }

      const stockMap: Record<string, number> = {}
      if (prodRes && prodRes.ok) {
        const pj = await prodRes.json().catch(() => null)
        const prods = Array.isArray(pj?.products) ? pj.products : Array.isArray(pj) ? pj : []
        prods.forEach((p: any) => {
          const code = String(p?.code || p?.ref || '').trim().toUpperCase()
          if (code && Number.isFinite(Number(p?.stock))) {
            stockMap[code] = Number(p.stock)
          }
        })
      }
      if (stockRes && stockRes.ok) {
        const sj = await stockRes.json().catch(() => null)
        const frigo = sj?.liveFlux?.frigoPhysiqueByRef
        if (frigo && typeof frigo === 'object') {
          Object.entries(frigo).forEach(([k, v]: [string, any]) => {
            if (v && Number.isFinite(Number(v.qteTotal))) {
              stockMap[String(k).trim().toUpperCase()] = Number(v.qteTotal)
            }
          })
        }
        const snapItems = sj?.snapshot?.items
        if (Array.isArray(snapItems)) {
          snapItems.forEach((it: any) => {
            const code = String(it?.codeArticle || it?.code || it?.ref || '').trim().toUpperCase()
            const q = Number(it?.stockFinal ?? it?.stockActuel ?? it?.qteTotal ?? NaN)
            if (code && Number.isFinite(q)) stockMap[code] = q
          })
        }
      }
      setDepotStockByCode(stockMap)
    } catch {
      // silent fallback
    } finally {
      setLoadingPosRequests(false)
    }
  }

  useEffect(() => {
    void fetchPosLoadingRequests()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const setPosLineDraftQty = (
    reqId: string,
    code: string,
    field: 'casiers' | 'units',
    val: number,
    pack: number
  ) => {
    const clean = Math.max(0, Math.floor(val || 0))
    setPosEditsById((prev) => {
      const curReq = prev[reqId] || {}
      const curLn = curReq[code] || { casiers: 0, units: 0 }
      return {
        ...prev,
        [reqId]: {
          ...curReq,
          [code]: {
            casiers: field === 'casiers' ? clean : curLn.casiers,
            units:
              field === 'units'
                ? pack > 1
                  ? Math.min(pack - 1, clean)
                  : clean
                : curLn.units,
          },
        },
      }
    })
  }

  const handleCapPosRequestToDepotStock = (reqItem: PosLoadingRequestItem) => {
    const nextLines: Record<string, { casiers: number; units: number }> = {}
    for (const ln of reqItem.items || []) {
      const pack = Number(ln.packagingQty) > 1 ? Number(ln.packagingQty) : 1
      const reqCas = Number(ln.requestedCasiers ?? ln.casiers ?? 0)
      const reqUn = Number(ln.requestedUnits ?? (pack > 1 ? 0 : ln.units) ?? 0)
      const reqTotalU = pack > 1 ? reqCas * pack + reqUn : reqUn || reqCas
      const stockU = depotStockByCode[String(ln.code).trim().toUpperCase()]
      if (stockU !== undefined) {
        const allowedU = Math.max(0, Math.min(reqTotalU, stockU))
        nextLines[ln.code] = {
          casiers: pack > 1 ? Math.floor(allowedU / pack) : 0,
          units: pack > 1 ? allowedU % pack : allowedU,
        }
      } else {
        nextLines[ln.code] = { casiers: reqCas, units: reqUn }
      }
    }
    setPosEditsById((prev) => ({ ...prev, [reqItem.id]: nextLines }))
    toast.info(
      isAr
        ? 'تم تعديل الكميات تلقائياً بما لا يتجاوز الستوك المتوفر في المستودع'
        : 'Quantités ajustées selon le stock disponible au dépôt'
    )
  }

  const handleResetPosRequestToRequested = (reqItem: PosLoadingRequestItem) => {
    const nextLines: Record<string, { casiers: number; units: number }> = {}
    for (const ln of reqItem.items || []) {
      const pack = Number(ln.packagingQty) > 1 ? Number(ln.packagingQty) : 1
      nextLines[ln.code] = {
        casiers: Number(ln.requestedCasiers ?? ln.casiers ?? 0),
        units: Number(ln.requestedUnits ?? (pack > 1 ? 0 : ln.units) ?? 0),
      }
    }
    setPosEditsById((prev) => ({ ...prev, [reqItem.id]: nextLines }))
  }

  const buildAdjustedPosRequest = (
    reqItem: PosLoadingRequestItem,
    nextStatus: PosLoadingRequestItem['status']
  ): PosLoadingRequestItem => {
    const nowIso = new Date().toISOString()
    const draftMap = posEditsById[reqItem.id] || {}
    const isRefused = nextStatus === 'REFUSEE'
    let reqTotalCas = 0
    let reqTotalVal = 0
    let appTotalCas = 0
    let appTotalVal = 0

    const nextItems: PosLoadingRequestLine[] = (reqItem.items || []).map((ln) => {
      const pack = Number(ln.packagingQty) > 1 ? Number(ln.packagingQty) : 1
      const requestedCasiers = Number(ln.requestedCasiers ?? ln.casiers ?? 0)
      const requestedUnits = Number(
        ln.requestedUnits ?? (pack > 1 ? 0 : ln.units) ?? 0
      )
      const reqUnitsTotal =
        pack > 1 ? requestedCasiers * pack + requestedUnits : requestedUnits || requestedCasiers
      reqTotalCas += requestedCasiers
      reqTotalVal += reqUnitsTotal * Number(ln.pu || 0)

      const edited = draftMap[ln.code]
      const approvedCasiers = isRefused
        ? 0
        : Number(edited?.casiers ?? ln.approvedCasiers ?? ln.casiers ?? 0)
      const approvedUnits = isRefused
        ? 0
        : Number(
            edited?.units ?? ln.approvedUnits ?? (pack > 1 ? 0 : ln.units) ?? 0
          )
      const appUnitsTotal =
        pack > 1 ? approvedCasiers * pack + approvedUnits : approvedUnits || approvedCasiers
      const lineValue = Number((appUnitsTotal * Number(ln.pu || 0)).toFixed(2))
      appTotalCas += approvedCasiers
      appTotalVal += lineValue

      return {
        ...ln,
        packagingQty: pack,
        requestedCasiers,
        requestedUnits,
        approvedCasiers,
        approvedUnits,
        casiers: approvedCasiers,
        units: pack > 1 ? approvedUnits : appUnitsTotal,
        totalValue: lineValue,
      }
    })

    const noteText = (posAdminNotes[reqItem.id] ?? reqItem.adminNote ?? '').trim()

    return {
      ...reqItem,
      requestedTotalCasiers: reqItem.requestedTotalCasiers ?? reqTotalCas,
      requestedTotalValueDH: Number(
        (reqItem.requestedTotalValueDH ?? reqTotalVal).toFixed(2)
      ),
      approvedTotalCasiers: appTotalCas,
      approvedTotalValueDH: Number(appTotalVal.toFixed(2)),
      totalCasiers: appTotalCas,
      totalValueDH: Number(appTotalVal.toFixed(2)),
      items: nextItems,
      status: nextStatus,
      adminNote: noteText || undefined,
      approvedAt:
        nextStatus === 'PREPAREE_DEPOT' || nextStatus === 'CHARGEE'
          ? reqItem.approvedAt || nowIso
          : reqItem.approvedAt,
      updatedAt: nowIso,
    }
  }

  const updatePosRequestStatus = async (
    reqItem: PosLoadingRequestItem,
    nextStatus: PosLoadingRequestItem['status']
  ): Promise<PosLoadingRequestItem> => {
    const updatedItem = buildAdjustedPosRequest(reqItem, nextStatus)
    setPosRequests((prev) => prev.map((r) => (r.id === reqItem.id ? updatedItem : r)))
    try {
      await fetch('/api/sync-loading-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request: updatedItem, requestItem: updatedItem }),
      })
      toast.success(
        isAr
          ? `تم حفظ واعتماد الكميات وإرسالها لهاتف البائع (${updatedItem.approvedTotalCasiers} صندوق) ✓`
          : `Demande ${reqItem.id} validée et synchronisée vers le POS (${updatedItem.approvedTotalCasiers} cas.) ✓`
      )
    } catch {
      toast.error(
        isAr
          ? 'تعذر مزامنة القبول مع تطبيق الهاتف'
          : 'Impossible de synchroniser le statut vers le POS'
      )
    }
    return updatedItem
  }

  const handleConvertPosRequestToBon = async (reqItem: PosLoadingRequestItem) => {
    const approvedItem = await updatePosRequestStatus(reqItem, 'PREPAREE_DEPOT')
    const baseTemplate = bonsList[0] || currentBon
    const byCode = new Map<string, PosLoadingRequestLine>()
    for (const line of approvedItem.items || []) {
      byCode.set(String(line.code).trim().toUpperCase(), line)
    }

    const matchedChauffeur = (liveVendeurs.length > 0 ? liveVendeurs : T04_CHAUFFEURS_CATALOG).find(
      (c) =>
        c.codeChauffeur === approvedItem.sellerCode ||
        c.displayLabel.toLowerCase().includes((approvedItem.sellerName || '').toLowerCase())
    )
    const matchedTournee =
      tourneesList.find((t) =>
        t.tournee.toLowerCase().includes((approvedItem.agencyName || approvedItem.sellerName || '').toLowerCase())
      ) || baseTemplate.codeTournee

    const nextLines = baseTemplate.lignes.map((tplLine) => {
      const match = byCode.get(String(tplLine.codeArticle).trim().toUpperCase())
      if (!match) {
        return recalculerTotauxDetail({
          ...tplLine,
          qteCommandee: 0,
          qtesupp: 0,
          modifie: false,
        })
      }
      byCode.delete(String(tplLine.codeArticle).trim().toUpperCase())
      const pack = Math.max(1, Number(match.packagingQty) || 1)
      const qteCas = Number(match.approvedCasiers ?? match.casiers ?? 0)
      const qteSupp = Number(match.approvedUnits ?? (pack > 1 ? match.units : 0) ?? 0)
      return recalculerTotauxDetail({
        ...tplLine,
        qteCommandee: pack > 1 ? qteCas : 0,
        qtesupp: pack > 1 ? qteSupp : qteSupp || qteCas,
        modifie: true,
      })
    })

    // Append any custom POS articles not present in base template
    let ordCounter = nextLines.length + 1
    byCode.forEach((extra) => {
      const unite = Math.max(1, Number(extra.packagingQty) || 12)
      const casiers = Number(extra.approvedCasiers ?? extra.casiers ?? 0)
      const suppUnits = Number(extra.approvedUnits ?? (unite > 1 ? extra.units : 0) ?? 0)
      nextLines.push(
        recalculerTotauxDetail({
          id: `POS-${approvedItem.sellerCode}-${extra.code}`,
          ord: ordCounter++,
          codeArticle: extra.code,
          article: extra.designation,
          prixU: Number(extra.pu) || 0,
          prixUPVN: Number(extra.pu) || 0,
          unite,
          qteCommandee: unite > 1 ? casiers : 0,
          qtesupp: unite > 1 ? suppUnits : suppUnits || casiers,
          chargement: 0,
          chargementPVN: 0,
          qteTotal: unite > 1 ? casiers * unite + suppUnits : suppUnits || casiers,
          rRecup: 0,
          rTech: 0,
          rComer: 0,
          totRend: 0,
          vTotRend: 0,
          recupVal: 0,
          modifie: true,
          gamme: 'POS',
          emballageType: 'CASIER 24',
        } as any)
      )
    })

    const embCalc = calculerEmballagesCommande(nextLines)
    const nCommande = `POS-${approvedItem.sellerCode}-${approvedItem.targetDate.replace(/-/g, '').slice(2)}`
    const newBon: T15CommandeEntete = {
      ...baseTemplate,
      nCommande,
      dateCommande: approvedItem.targetDate,
      codeTournee: typeof matchedTournee === 'string' ? matchedTournee : matchedTournee.codeTournee,
      codeChauffeur: matchedChauffeur?.codeChauffeur || baseTemplate.codeChauffeur,
      valider: false,
      lignes: nextLines,
      qteEmballage1: embCalc.qteEmballage1,
      qteEmballage2: embCalc.qteEmballage2,
      qteEmballage3: embCalc.qteEmballage3,
      qteEmballage4: embCalc.qteEmballage4,
      qteEmballage5: embCalc.qteEmballage5,
      qteEmballage6: embCalc.qteEmballage6,
      mntArt: Number(nextLines.reduce((a, c) => a + c.chargement, 0).toFixed(2)),
      mntArtPVN: Number(nextLines.reduce((a, c) => a + c.chargementPVN, 0).toFixed(2)),
    }

    setBonsList((prev) => [
      newBon,
      ...prev.filter(
        (b) => String(b.nCommande).trim().toUpperCase() !== String(newBon.nCommande).trim().toUpperCase()
      ),
    ])
    setCurrentBonIndex(0)
    setModeMaj('Modification')
    setViewTab('f15_saisie')
    toast.success(
      isAr
        ? `تم توليد وصل الشحن ${nCommande} بالكميات المعدلة للبائع ${approvedItem.sellerName}`
        : `Bon ${nCommande} généré avec les quantités validées pour ${approvedItem.sellerName} !`
    )
  }

  const pendingPosRequestsCount = posRequests.filter(
    (r) => r.status === 'EN_ATTENTE_MAGASINIER'
  ).length

  // Lignes affichées selon l'état du filtre Commande17 / Commande67
  const displayedLines = useMemo(() => {
    const sorted = [...currentBon.lignes].sort((a, b) => a.ord - b.ord)
    if (filterOnlyNonZero && viewTab !== 'r15_etat') {
      return sorted.filter((l) => (Number(l.qteCommandee) || 0) + (Number(l.qtesupp) || 0) !== 0)
    }
    return sorted
  }, [currentBon.lignes, filterOnlyNonZero, viewTab])

  const selectedLine =
    displayedLines[selectedRowIndex] || displayedLines[0] || currentBon.lignes[0]

  // Totaux dynamiques du sous-formulaire (CHARGEMENT, CHARGEMENTPVN, TotRend, VTotRend, recup)
  const subformTotals = useMemo(() => {
    return currentBon.lignes.reduce(
      (acc, l) => {
        acc.totalChargement += l.chargement
        acc.totalChargementPVN += l.chargementPVN
        acc.totalQteEmb += l.qteCommandee
        acc.totalQteUnites += l.qteTotal
        acc.totalRRecup += l.rRecup
        acc.totalRTech += l.rTech
        acc.totalRComer += l.rComer
        acc.totalTotRend += l.totRend
        acc.totalVTotRend += l.vTotRend
        acc.totalRecupVal += l.recupVal
        return acc
      },
      {
        totalChargement: 0,
        totalChargementPVN: 0,
        totalQteEmb: 0,
        totalQteUnites: 0,
        totalRRecup: 0,
        totalRTech: 0,
        totalRComer: 0,
        totalTotRend: 0,
        totalVTotRend: 0,
        totalRecupVal: 0,
      }
    )
  }, [currentBon.lignes])

  const totalEmballagesDepart =
    (Number(currentBon.qteEmballage1) || 0) +
    (Number(currentBon.qteEmballage2) || 0) +
    (Number(currentBon.qteEmballage3) || 0) +
    (Number(currentBon.qteEmballage4) || 0) +
    (Number(currentBon.qteEmballage5) || 0) +
    (Number(currentBon.qteEmballage6) || 0)

  const ecartEmballages = retourEmballageInput - totalEmballagesDepart

  // Mise à jour d'un champ de l'en-tête [T15 Commandes entetes]
  const updateHeaderField = <K extends keyof T15CommandeEntete>(
    field: K,
    value: T15CommandeEntete[K]
  ) => {
    setBonsList((prev) =>
      prev.map((b, idx) => {
        if (idx !== currentBonIndex) return b
        const updated = { ...b, [field]: value }

        // Si changement de Tournée -> mise à jour automatique depuis AGENCE (TYPTRN et recalcul des tarifs)
        if (field === 'codeTournee') {
          const trn =
            tourneesList.find((t) => t.codeTournee === value) ||
            T05_TOURNEES_CATALOG.find((t) => t.codeTournee === value)
          if (trn) {
            updated.tourneeLabel = trn.tournee
            updated.typtrn = trn.typtrn
            if (trn.codeTournee === '999998') {
              updated.afacturer = false // Tournée dégustation non facturée
            }
            updated.lignes = updated.lignes.map((l) => {
              const catArt = articlesCommandeCatalog.find(
                (a) => a.codeArticle === l.codeArticle
              )
              if (!catArt) return l
              const prixUnitaireC =
                trn.typtrn === 'G'
                  ? catArt.prixUnitaireG
                  : trn.typtrn === 'S'
                  ? catArt.prixUnitaireSpecial
                  : catArt.prixUnitaire
              const prixUnitaireR =
                trn.typtrn === 'G'
                  ? catArt.prixUnitaireRendusG
                  : trn.typtrn === 'S'
                  ? catArt.prixUnitaireRendusSpecial
                  : catArt.prixUnitaireRendus
              return recalculerTotauxDetail({
                ...l,
                prixUnitaireC,
                prixUnitaireR,
              })
            })
          }
        }

        if (field === 'codeChauffeur') {
          const ch = liveVendeurs.find((c) => c.codeChauffeur === value) || T04_CHAUFFEURS_CATALOG.find((c) => c.codeChauffeur === value)
          if (ch) {
            updated.vendeurLabel = ch.displayLabel
            if (ch.vehicule) {
              updated.codeVehicule = ch.vehicule
            }
          }
        }

        return updated
      })
    )
  }

  // Mise à jour d'une ligne [T15 Commandes Détails] (exécute RecalculerTotaux() VBA)
  const handleUpdateDetailLine = (
    detailId: string,
    field:
      | 'codeArticle'
      | 'qteCommandee'
      | 'qtesupp'
      | 'prixUnitaireC'
      | 'rRecup'
      | 'rTech'
      | 'rComer',
    rawValue: string | number
  ) => {
    setBonsList((prev) =>
      prev.map((bon, idx) => {
        if (idx !== currentBonIndex) return bon

        const nextLines = bon.lignes.map((line) => {
          if (line.id !== detailId) return line

          // Changement d'article : exécute CodeArticle_BeforeUpdate & CodeArticle_AfterUpdate VBA
          if (field === 'codeArticle') {
            const newCode = String(rawValue)
            const targetArt = articlesCommandeCatalog.find(
              (a) => a.codeArticle === newCode
            )
            if (!targetArt) return line

            // VBA : If Me.CodeArticle.Column(15) = -1 Then MsgBox "Article suspendu" : Cancel = True
            if (targetArt.codeSusp) {
              toast.error('Attention ! Article suspendu', {
                description: `L'article ${targetArt.codeArticle} (${targetArt.article}) est suspendu dans le catalogue articles. Sélection annulée.`,
              })
              return line
            }

            return buildDetailFromCatalogArticle(
              targetArt,
              bon.nCommande,
              bon.typtrn,
              line.qteCommandee,
              line.qtesupp,
              true
            )
          }

          const numVal = Number(rawValue) || 0
          const updatedDraft = {
            ...line,
            [field]: numVal,
            modifie:
              field === 'qteCommandee' || field === 'qtesupp' ? true : line.modifie,
          }
          return recalculerTotauxDetail(updatedDraft)
        })

        const newMntArt = Number(
          nextLines.reduce((acc, l) => acc + l.chargement, 0).toFixed(2)
        )
        const newMntPVN = Number(
          nextLines.reduce((acc, l) => acc + l.chargementPVN, 0).toFixed(2)
        )

        return {
          ...bon,
          lignes: nextLines,
          mntArt: newMntArt,
          mntArtPVN: newMntPVN,
        }
      })
    )
  }

  // Bouton VBA Commande17_Click / Commande67_Click (Flèche verte en haut à gauche du sous-formulaire)
  const handleToggleFilterOrInsertArticles = () => {
    if (filterOnlyNonZero) {
      // Commande67_Click : Désactive le filtre et lance add_produits_commandes (INSERT INTO T15 Commandes Détails)
      setBonsList((prev) =>
        prev.map((bon, idx) => {
          if (idx !== currentBonIndex) return bon
          return {
            ...bon,
            lignes: mergeAllActiveArticlesIntoCommande(
              bon.nCommande,
              bon.typtrn,
              bon.lignes
            ),
          }
        })
      )
      setFilterOnlyNonZero(false)
      toast.info(
        'Tous les articles actifs (affichcmd = Oui) sont affichés pour saisie rapide.'
      )
    } else {
      // Commande17_Click : Me.Filter = "nz(QteCommandée)+nz(qtesupp) <> 0"
      setFilterOnlyNonZero(true)
      setSelectedRowIndex(0)
      toast.info('Filtre actif : seules les lignes avec QteCommandée + qtesupp ≠ 0 sont affichées.')
    }
  }

  // Bouton "Calculer Emballage" du formulaire F15
  const handleCalculerEmballage = () => {
    const calc = calculerEmballagesCommande(currentBon.lignes)
    setBonsList((prev) =>
      prev.map((bon, idx) => {
        if (idx !== currentBonIndex) return bon
        return {
          ...bon,
          qteEmballage1: calc.qteEmballage1,
          qteEmballage2: calc.qteEmballage2,
          qteEmballage3: calc.qteEmballage3,
          qteEmballage4: calc.qteEmballage4,
          qteEmballage5: calc.qteEmballage5,
          qteEmballage6: calc.qteEmballage6,
        }
      })
    )
    toast.success(
      `Emballages calculés : ${consigneSlots[0]?.abreviation || 'C24'} = ${calc.qteEmballage1}, ${consigneSlots[1]?.abreviation || 'D40'} = ${calc.qteEmballage2}, ${consigneSlots[5]?.abreviation || 'CAL'} = ${calc.qteEmballage6} (Total Départ = ${calc.totalDepart})`
    )
  }

  // Bouton Supprimer_Ligne_Click VBA
  const handleDeleteSelectedLine = () => {
    if (!selectedLine) return
    setBonsList((prev) =>
      prev.map((bon, idx) => {
        if (idx !== currentBonIndex) return bon
        const nextLines = bon.lignes.map((l) =>
          l.id === selectedLine.id
            ? recalculerTotauxDetail({ ...l, qteCommandee: 0, qtesupp: 0, modifie: false })
            : l
        )
        return {
          ...bon,
          lignes: nextLines,
          mntArt: Number(nextLines.reduce((a, c) => a + c.chargement, 0).toFixed(2)),
          mntArtPVN: Number(nextLines.reduce((a, c) => a + c.chargementPVN, 0).toFixed(2)),
        }
      })
    )
    toast.success(`Ligne ${selectedLine.codeArticle} (${selectedLine.article}) remise à zéro.`)
  }

  // Créer un nouveau Bon de Chargement (Bouton Ajouter)
  const handleCreateNewBon = () => {
    const nextNum = `26/0180${Math.floor(960 + Math.random() * 39)}`
    const todayFR = new Date().toLocaleDateString('fr-FR')
    const liveTournees = getTourneesFromAgencies()
    const defaultTrn = liveTournees[0] || { codeTournee: "027", tournee: "027:ABDELAILAH BOUKATCHA", typtrn: "N" as const }
    const defaultCh = (liveVendeurs && liveVendeurs[0]) || T04_CHAUFFEURS_CATALOG[0]
    const carry = getRRecupCarryover()
    const emptyLines = articlesCommandeCatalog.filter(
      (a) => !a.codeSusp && a.affichcmd
    ).map((art) => {
      const line = buildDetailFromCatalogArticle(art, nextNum, defaultTrn.typtrn, 0, 0, false)
      if (carry && carry.articles) {
        const match = carry.articles.find(
          (c) => c.codeProduit === art.codeArticle || art.article.includes(c.codeProduit)
        )
        if (match && match.qteTotal > 0) {
          return recalculerTotauxDetail({
            ...line,
            rRecup: match.qteTotal,
          })
        }
      }
      return line
    })

    if (carry && carry.articles && carry.articles.some((a) => a.qteTotal > 0)) {
      toast.info(
        isAr
          ? `📦 تم إدراج المرتجع الصالح من إغلاق الأمس (${carry.totalValeurDH.toLocaleString('fr-FR')} DH) تلقائياً في خانة R.Récup لهذا البون!`
          : `📦 Le retour sain de la clôture d'hier (${carry.totalValeurDH.toLocaleString('fr-FR')} DH) a été reporté automatiquement dans R.Récup !`
      )
    }

    const newBon: T15CommandeEntete = {
      nCommande: nextNum,
      afacturer: false,
      dateCommande: todayFR,
      heureEdition: `${todayFR} ${new Date().toLocaleTimeString('fr-FR')}`,
      editePar: 'a',
      codeTournee: defaultTrn.codeTournee,
      tourneeLabel: defaultTrn.tournee,
      typtrn: defaultTrn.typtrn,
      codeChauffeur: defaultCh.codeChauffeur,
      vendeurLabel: defaultCh.displayLabel,
      codeVehicule: defaultCh.vehicule,
      codeEmballage1: 'CASIER 24',
      prixEmballage1: 50,
      qteEmballage1: 0,
      codeEmballage2: 'D40 HAUT',
      prixEmballage2: 50,
      qteEmballage2: 0,
      codeEmballage3: 'C.PLF',
      prixEmballage3: 30,
      qteEmballage3: 0,
      codeEmballage4: 'Casier Tetra',
      prixEmballage4: 50,
      qteEmballage4: 0,
      codeEmballage5: 'PALETTE EN BOIS',
      prixEmballage5: 150,
      qteEmballage5: 0,
      codeEmballage6: 'C. A LAIT',
      prixEmballage6: 50,
      qteEmballage6: 0,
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
      mntArt: 0,
      mntArtPVN: 0,
      mntEmb: 0,
      mntCred: 0,
      mntRegle: 0,
      valider: false,
      lignes: emptyLines,
    }

    setBonsList((prev) => [
      newBon,
      ...prev.filter(
        (b) => String(b.nCommande).trim().toUpperCase() !== String(newBon.nCommande).trim().toUpperCase()
      ),
    ])
    setCurrentBonIndex(0)
    setFilterOnlyNonZero(false)
    setModeMaj('Ajout')
    toast.success(`Nouveau Bon de Commande Agence N° ${nextNum} créé !`)
  }

  // Reporter les retours sains de la clôture de la veille (rRecup / sousTotala)
  const handleApplyCarryoverToCurrentBon = () => {
    const carry = getRRecupCarryover()
    if (!carry || !carry.articles || carry.articles.length === 0) {
      toast.info('Aucun retour marchandise saine (rRecup) disponible en mémoire.')
      return
    }
    setBonsList((prev) =>
      prev.map((bon, bIdx) => {
        if (bIdx !== currentBonIndex) return bon
        const updatedLines = bon.lignes.map((line) => {
          const match = carry.articles.find(
            (a) => a.codeProduit === line.codeArticle || line.article.includes(a.codeProduit)
          )
          if (match && match.qteTotal > 0) {
            return recalculerTotauxDetail({
              ...line,
              rRecup: match.qteTotal,
            })
          }
          return line
        })
        const mntArt = Number(updatedLines.reduce((s, l) => s + l.chargement, 0).toFixed(2))
        const mntArtPVN = Number(updatedLines.reduce((s, l) => s + l.chargementPVN, 0).toFixed(2))
        return {
          ...bon,
          lignes: updatedLines,
          mntArt,
          mntArtPVN,
        }
      })
    )
    toast.success(
      `📦 Stock sain reporté (${carry.totalValeurDH.toLocaleString('fr-FR')} DH) injecté dans le bon courant en R.Récup !`
    )
  }

  // Export Excel du Bon de Chargement
  const handleExportExcel = () => {
    const rows = displayedLines.map((l) => ({
      Ord: l.ord,
      CodeArticle: l.codeArticle,
      Article: l.article,
      'Qte en Emb (QteCommandée)': l.qteCommandee,
      '+/- (qtesupp)': l.qtesupp,
      QteTotal: l.qteTotal,
      'Chargement (DH)': l.chargement,
      'Chargement PVN (DH)': l.chargementPVN,
      'Unite Casier': l.uniteEmballage,
      'Prix Unitaire': l.prixUnitaireC,
      Casier: resolveEmballageDisplayAbbreviation(l.codeEmballage, liveEmballages),
      'R.RECU': l.rRecup,
      'R.TECH': l.rTech,
      'R.COMER': l.rComer,
      'TotRend': l.totRend,
    }))
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Bon_Chargement_T15')
    XLSX.writeFile(
      wb,
      `Bon_Chargement_${currentBon.nCommande.replace(/\//g, '-')}.xlsx`
    )
    toast.success(`Bon N° ${currentBon.nCommande} exporté vers Excel !`)
  }

  return (
    <div className="min-h-full flex-1 bg-[#b8c4d8] font-sans text-xs text-black select-none flex flex-col">
      {/* ======================= BARRE SUPÉRIEURE DE SÉLECTION DU BON & MODE ======================= */}
      <div className="bg-slate-900 text-white px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <div ref={navDropdownRef} className="flex flex-wrap items-center gap-1.5 bg-slate-800/90 p-1 rounded-lg border border-slate-700">
            {/* Opérations principales directes (Accès rapide permanent) */}
            <button
              type="button"
              onClick={() => { setViewTab('f15_saisie'); setOpenDropdown(null); }}
              className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                viewTab === 'f15_saisie'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
              }`}
            >
              📋 Chargement Agences
            </button>
            <button
              type="button"
              onClick={() => { setViewTab('dechargement_soir'); setOpenDropdown(null); }}
              className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                viewTab === 'dechargement_soir'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
              }`}
            >
              🔄 Déchargement & Retours
            </button>
            <button
              type="button"
              onClick={() => { setViewTab('cloture_vendeur_comptoir'); setOpenDropdown(null); }}
              className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                viewTab === 'cloture_vendeur_comptoir'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-amber-300 hover:text-white hover:bg-slate-700/60'
              }`}
              title="Clôture Quotidienne & Décharge Vendeur"
            >
              💼 Clôture Vendeur Express
            </button>
            <button
              type="button"
              onClick={() => { setViewTab('synthese_ventes_periode'); setOpenDropdown(null); }}
              className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                viewTab === 'synthese_ventes_periode'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-indigo-300 hover:text-white hover:bg-slate-700/60'
              }`}
              title="Synthèse Périodique des Manques & Frais Vendeurs"
            >
              📅 Manques & Frais Période
            </button>
            <button
              type="button"
              onClick={() => { setViewTab('feuille_chargement'); setOpenDropdown(null); }}
              className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                viewTab === 'feuille_chargement'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
              }`}
            >
              📄 Feuille de Chargement
            </button>
            <button
              type="button"
              onClick={() => { setViewTab('r15_etat'); setOpenDropdown(null); }}
              className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                viewTab === 'r15_etat'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
              }`}
            >
              🖨️ Bon A4
            </button>

            <div className="h-4 w-px bg-slate-700 mx-0.5" />

            {/* Menu 1 : 📊 Statistiques Ventes */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === 'ventes' ? null : 'ventes')}
                className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors flex items-center gap-1.5 ${
                  ['journal_ventes', 'recap_ventes', 'ventes_gammes', 'vente_tournee_f20', 'ventes_tournee_mois', 'vente_chauffeur_f19'].includes(viewTab)
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-300 hover:text-white bg-slate-700/40 hover:bg-slate-700'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5 text-sky-400" />
                <span>Statistiques Ventes</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>
              {openDropdown === 'ventes' && (
                <div className="absolute left-0 top-full mt-1.5 w-56 bg-slate-900 border border-slate-700 rounded-lg shadow-2xl p-1 z-50 text-xs flex flex-col gap-0.5 animate-in fade-in zoom-in-95 duration-100">
                  <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Journaux & Synthèses</div>
                  <button
                    type="button"
                    onClick={() => { setViewTab('journal_ventes'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'journal_ventes' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>📊 Journal des Ventes</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setViewTab('recap_ventes'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'recap_ventes' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>📑 Récapitulatif Ventes</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setViewTab('ventes_gammes'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'ventes_gammes' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>📦 Ventes par Famille</span>
                  </button>
                  <div className="border-t border-slate-800 my-1" />
                  <div className="px-2 py-0.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Périodes & Vendeurs</div>
                  <button
                    type="button"
                    onClick={() => { setViewTab('vente_tournee_f20'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'vente_tournee_f20' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>📈 Ventes par Période</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setViewTab('ventes_tournee_mois'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'ventes_tournee_mois' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>📅 Ventes par Mois</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setViewTab('vente_chauffeur_f19'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'vente_chauffeur_f19' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>👤 Ventes par Vendeur</span>
                  </button>
                </div>
              )}
            </div>

            {/* Menu 2 : 📈 Comparatifs & Grossistes */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === 'comparatifs' ? null : 'comparatifs')}
                className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors flex items-center gap-1.5 ${
                  ['comparatif_ventes_f50', 'comparatif_ventes_f32d', 'comparatif_ventes_f51', 'ventes_grossiste_f203', 'variation_ca_tournee'].includes(viewTab)
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-300 hover:text-white bg-slate-700/40 hover:bg-slate-700'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                <span>Comparatifs & Analyses</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>
              {openDropdown === 'comparatifs' && (
                <div className="absolute left-0 top-full mt-1.5 w-60 bg-slate-900 border border-slate-700 rounded-lg shadow-2xl p-1 z-50 text-xs flex flex-col gap-0.5 animate-in fade-in zoom-in-95 duration-100">
                  <button
                    type="button"
                    onClick={() => { setViewTab('comparatif_ventes_f50'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'comparatif_ventes_f50' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>📈 Comparatif Global Ventes</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setViewTab('comparatif_ventes_f32d'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'comparatif_ventes_f32d' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>📊 Comparatif par Agence</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setViewTab('comparatif_ventes_f51'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'comparatif_ventes_f51' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>📋 Comparatif par Catégorie</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setViewTab('ventes_grossiste_f203'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'ventes_grossiste_f203' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>🏪 Ventes Grossistes & Marges</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setViewTab('variation_ca_tournee'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'variation_ca_tournee' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>📊 Variation Chiffre d'Affaires</span>
                  </button>
                </div>
              )}
            </div>

            {/* Menu 3 : 🔄 Rendus & Casiers */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === 'rendus' ? null : 'rendus')}
                className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors flex items-center gap-1.5 ${
                  ['journal_rendus', 'analyse_rendus', 'controle_emballages_f33'].includes(viewTab)
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-300 hover:text-white bg-slate-700/40 hover:bg-slate-700'
                }`}
              >
                <Package className="w-3.5 h-3.5 text-amber-400" />
                <span>Rendus & Casiers</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>
              {openDropdown === 'rendus' && (
                <div className="absolute left-0 top-full mt-1.5 w-56 bg-slate-900 border border-slate-700 rounded-lg shadow-2xl p-1 z-50 text-xs flex flex-col gap-0.5 animate-in fade-in zoom-in-95 duration-100">
                  <button
                    type="button"
                    onClick={() => { setViewTab('journal_rendus'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'journal_rendus' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>📋 Journal des Rendus</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setViewTab('analyse_rendus'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'analyse_rendus' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>🔍 Analyse des Rendus</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setViewTab('controle_emballages_f33'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'controle_emballages_f33' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>📦 Contrôle des Casiers</span>
                  </button>
                </div>
              )}
            </div>

            {/* Menu 4 : 🎯 Objectifs & Commissions */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === 'objectifs' ? null : 'objectifs')}
                className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors flex items-center gap-1.5 ${
                  ['comparatif_obj_achat_f70', 'objectif_agence_f70', 'edition_objectif_f70', 'f80_objectif_tournee', 'edition_objectif_tournee_e80', 'validation_objectif_tournee_f80', 'comparatif_obj_vente_tournee_f80', 'f81_generation_obj_tournee', 'commission_chauffeurs_f19'].includes(viewTab)
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-300 hover:text-white bg-slate-700/40 hover:bg-slate-700'
                }`}
              >
                <Target className="w-3.5 h-3.5 text-rose-400" />
                <span>Objectifs & Commissions</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>
              {openDropdown === 'objectifs' && (
                <div className="absolute left-0 top-full mt-1.5 w-64 bg-slate-900 border border-slate-700 rounded-lg shadow-2xl p-1 z-50 text-xs flex flex-col gap-0.5 animate-in fade-in zoom-in-95 duration-100">
                  <button
                    type="button"
                    onClick={() => { setViewTab('comparatif_obj_achat_f70'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'comparatif_obj_achat_f70' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>🎯 Comparatif Objectifs / Achats</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setViewTab('objectif_agence_f70'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'objectif_agence_f70' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>🎯 Saisie Objectifs Agence</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setViewTab('edition_objectif_f70'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'edition_objectif_f70' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>📄 Édition Rapport Objectif</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setViewTab('f80_objectif_tournee'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'f80_objectif_tournee' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>📝 Saisie & MàJ Objectifs Agences</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setViewTab('edition_objectif_tournee_e80'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'edition_objectif_tournee_e80' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>📄 Édition Rapport Objectif Agence</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setViewTab('validation_objectif_tournee_f80'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'validation_objectif_tournee_f80' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>🔒 Validation Objectifs Agences</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setViewTab('comparatif_obj_vente_tournee_f80'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'comparatif_obj_vente_tournee_f80' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>📊 Comparatif Objectif / Vente Agence</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setViewTab('f81_generation_obj_tournee'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'f81_generation_obj_tournee' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>🚛 Génération Objectifs Agences</span>
                  </button>
                  <div className="border-t border-slate-800 my-1" />
                  <button
                    type="button"
                    onClick={() => { setViewTab('commission_chauffeurs_f19'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'commission_chauffeurs_f19' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>💰 Commissions des Vendeurs</span>
                  </button>
                </div>
              )}
            </div>

            {/* Menu 5 : 🚚 Tournées & Historique */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === 'tournees' ? null : 'tournees')}
                className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors flex items-center gap-1.5 ${
                  ['historique', 'f05_tournees'].includes(viewTab)
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-300 hover:text-white bg-slate-700/40 hover:bg-slate-700'
                }`}
              >
                <Truck className="w-3.5 h-3.5 text-slate-300" />
                <span>Agences & Historique</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>
              {openDropdown === 'tournees' && (
                <div className="absolute right-0 top-full mt-1.5 w-56 bg-slate-900 border border-slate-700 rounded-lg shadow-2xl p-1 z-50 text-xs flex flex-col gap-0.5 animate-in fade-in zoom-in-95 duration-100">
                  <button
                    type="button"
                    onClick={() => { setViewTab('historique'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'historique' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>📅 Historique des Commandes</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setViewTab('f05_tournees'); setOpenDropdown(null); }}
                    className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer transition-colors ${viewTab === 'f05_tournees' ? 'bg-blue-600 text-white font-bold' : 'text-slate-200 hover:bg-slate-800'}`}
                  >
                    <span>🚚 Répertoire Agences & Secteurs</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {availableCarryover && (
            <button
              type="button"
              onClick={handleApplyCarryoverToCurrentBon}
              className="px-2.5 py-1 bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] rounded flex items-center gap-1 cursor-pointer shadow-xs animate-pulse"
              title={`Reporter le retour sain (${availableCarryover.vendeurNom || availableCarryover.vendeurCode} - ${availableCarryover.totalValeurDH.toLocaleString('fr-FR')} DH)`}
            >
              <Truck className="w-3.5 h-3.5" />
              <span>
                {isAr
                  ? `دمج مرتجع الأمس (${availableCarryover.totalValeurDH.toLocaleString('fr-FR')} DH)`
                  : `Importer retour veille (${availableCarryover.totalValeurDH.toLocaleString('fr-FR')} DH)`}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-[11px] rounded flex items-center gap-1 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setViewTab('r15_etat')
              setTimeout(() => window.print(), 150)
            }}
            className="px-3 py-1 bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-[11px] rounded flex items-center gap-1 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimer Bon A4</span>
          </button>
        </div>
      </div>

      {/* ======================================================================================== */}
      {/* 0.5 BARRE DE RECHERCHE RAPIDE INDÉPENDANTE (N° BON DE CHARGEMENT)                       */}
      {/* ======================================================================================== */}
      <div className="bg-slate-800 border-b border-slate-700 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0 print:hidden">
        <div className="flex items-center gap-2">
          <Search className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="text-[11px] text-amber-300 font-bold">
            Recherche Bon — N° Bon de Chargement :
          </span>
          <select
            value={currentBonIndex}
            onChange={(e) => {
              setCurrentBonIndex(Number(e.target.value))
              setSelectedRowIndex(0)
            }}
            className="bg-yellow-100 text-slate-950 font-bold text-xs px-2 py-0.5 rounded border border-amber-400 cursor-pointer min-w-[320px]"
          >
            {bonsList.map((b, i) => (
              <option key={`${b.nCommande}-${i}`} value={i}>
                N° {b.nCommande} — {b.tourneeLabel} ({b.vendeurLabel}) [{b.dateCommande}]
              </option>
            ))}
          </select>
        </div>
        <span className="text-[11px] text-slate-300 font-mono">
          {bonsList.length} bon(s) disponible(s)
        </span>
      </div>

      {/* ======================================================================================== */}
      {/* VUE 1 : FORMULAIRE MS ACCESS "COMMANDES TOURNEES" (F15 Commandes - Capture 1 Exacte)      */}
      {/* ======================================================================================== */}
      {viewTab === 'f15_saisie' && (
        <div className="flex-1 flex flex-col bg-[#c0c0c0] border-2 border-white shadow-lg">
          {/* Barre de titre bleue MS Access : COMMANDES TOURNEES | Affichage */}
          <div className="bg-[#5b6ee1] text-white px-3 py-1 flex items-center justify-between border-b border-[#3b4cca]">
            <div className="flex items-center gap-8">
              <span className="text-base font-extrabold tracking-wide uppercase">
                COMMANDES AGENCES
              </span>
              <button
                type="button"
                onClick={() => setViewTab('r15_etat')}
                className="text-xs font-semibold text-white/95 hover:underline cursor-pointer"
              >
                Affichage
              </button>
              <button
                type="button"
                onClick={() => setViewTab('pos_requests')}
                className="inline-flex items-center gap-1.5 rounded bg-amber-400 hover:bg-amber-300 text-black px-2.5 py-0.5 text-xs font-extrabold shadow-2xs cursor-pointer"
              >
                <span>
                  {isAr ? 'طلبات تحضير الشحن (الهاتف)' : 'Demandes Chargement POS'}
                </span>
                {pendingPosRequestsCount > 0 && (
                  <span className="rounded-full bg-rose-600 text-white px-1.5 py-0 text-[10px] font-black">
                    {pendingPosRequestsCount}
                  </span>
                )}
              </button>
            </div>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="bg-white/20 px-2 py-0.5 rounded font-mono">
                TYPTRN: {currentBon.typtrn} (
                {currentBon.typtrn === 'G'
                  ? 'Grossiste'
                  : currentBon.typtrn === 'S'
                  ? 'Spécial'
                  : 'Normal'}
                )
              </span>
              <span className="bg-amber-400 text-black font-bold px-2 py-0.5 rounded">
                Mode : {modeMaj}
              </span>
            </div>
          </div>

          {/* En-tête du Formulaire Maître [T15 Commandes entetes] (Gris Access #c0c0c0) */}
          <div className="bg-[#c0c0c0] px-4 py-2 border-b border-gray-500 grid grid-cols-12 gap-4 items-center">
            {/* Colonne Gauche : N° Commande & Date */}
            <div className="col-span-12 md:col-span-3 space-y-1.5">
              <div className="flex items-center justify-between max-w-[240px]">
                <label className="font-bold text-black text-xs">N° Commande:</label>
                <input
                  type="text"
                  value={currentBon.nCommande}
                  onChange={(e) => updateHeaderField('nCommande', e.target.value)}
                  className="bg-[#dcdcdc] border border-gray-600 px-2 py-0.5 w-32 font-bold text-[#a52a2a] text-center shadow-inner"
                />
              </div>
              <div className="flex items-center justify-between max-w-[240px]">
                <label className="font-bold text-black text-xs pl-8">Date :</label>
                <input
                  type="text"
                  value={currentBon.dateCommande}
                  onChange={(e) => updateHeaderField('dateCommande', e.target.value)}
                  className="bg-[#ffff99] border border-gray-600 px-2 py-0.5 w-32 font-bold text-black text-center shadow-inner"
                />
              </div>
            </div>

            {/* Colonne Centrale : Tournee & Vendeur */}
            <div className="col-span-12 md:col-span-5 space-y-1.5">
              <div className="flex items-center gap-2">
                <label className="font-bold text-black text-xs w-20 text-right">
                  Agence:
                </label>
                <select
                  value={currentBon.codeTournee}
                  onChange={(e) => updateHeaderField('codeTournee', e.target.value)}
                  className="bg-[#ffffcc] border border-gray-600 px-2 py-0.5 flex-1 font-bold text-black h-6 shadow-inner cursor-pointer"
                >
                  {currentBon.codeTournee &&
                    !tourneesList.some((t) => t.codeTournee === currentBon.codeTournee) && (
                      <option value={currentBon.codeTournee}>
                        {currentBon.tourneeLabel || currentBon.codeTournee}
                      </option>
                    )}
                  {tourneesList.map((t) => (
                    <option key={t.codeTournee} value={t.codeTournee}>
                      {t.tournee}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <label className="font-bold text-black text-xs w-20 text-right">
                  Vendeur:
                </label>
                <select
                  value={currentBon.codeChauffeur}
                  onChange={(e) => updateHeaderField('codeChauffeur', e.target.value)}
                  className="bg-[#ffffcc] border border-gray-600 px-2 py-0.5 flex-1 font-bold text-black h-6 shadow-inner cursor-pointer"
                >
                  {(() => {
                    const vendeurOptions = liveVendeurs.length > 0 ? liveVendeurs : T04_CHAUFFEURS_CATALOG
                    const hasCurrent =
                      !currentBon.codeChauffeur ||
                      vendeurOptions.some((c) => c.codeChauffeur === currentBon.codeChauffeur)
                    return (
                      <>
                        {!hasCurrent && (
                          <option value={currentBon.codeChauffeur}>
                            {currentBon.vendeurLabel || currentBon.codeChauffeur}
                          </option>
                        )}
                        {vendeurOptions.map((c) => (
                          <option key={c.codeChauffeur} value={c.codeChauffeur}>
                            {c.displayLabel}
                          </option>
                        ))}
                      </>
                    )
                  })()}
                </select>
              </div>
            </div>

            {/* Colonne Droite : Véhicule & Facturé */}
            <div className="col-span-12 md:col-span-4 space-y-1.5">
              <div className="flex items-center gap-2">
                <label className="font-bold text-black text-xs w-20 text-right">
                  Véhicule:
                </label>
                <select
                  value={currentBon.codeVehicule}
                  onChange={(e) => updateHeaderField('codeVehicule', e.target.value)}
                  className="bg-[#ffffcc] border border-gray-600 px-2 py-0.5 w-44 font-bold text-black h-6 shadow-inner cursor-pointer"
                >
                  {vehiculeOptions.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <label className="font-bold text-black text-xs w-20 text-right">
                  Facturé :
                </label>
                <input
                  type="checkbox"
                  checked={currentBon.afacturer}
                  onChange={(e) => updateHeaderField('afacturer', e.target.checked)}
                  className="w-4 h-4 border border-gray-700 bg-white cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* ======================= BANDEAU ALERTE FEFO (H15 FRIGO) ======================= */}
          {frigoExpirySummary.urgentCount > 0 && (
            <div className="bg-amber-50 border-t border-amber-300 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-amber-950">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  {isAr
                    ? `تنبيه FEFO (غرفة التبريد H15): ${frigoExpirySummary.expiredCount} منتهي · ${frigoExpirySummary.criticalCount} حرج · ${frigoExpirySummary.warningCount} قريب الانتهاء — يُرجى تحميل الأقدم صلاحية أولاً.`
                    : `Priorité FEFO (H15 FRIGO) : ${frigoExpirySummary.expiredCount} expiré(s) · ${frigoExpirySummary.criticalCount} critique(s) · ${frigoExpirySummary.warningCount} proche(s) DLC — Charger les lots les plus anciens en premier.`}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {frigoExpirySummary.urgentItems.slice(0, 4).map((it) => (
                  <span
                    key={`${it.productCode}-${it.nearestDlcDate}`}
                    className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold border ${
                      it.status === 'EXPIRED'
                        ? 'bg-rose-600 text-white border-rose-700'
                        : it.status === 'CRITICAL'
                          ? 'bg-red-100 text-red-800 border-red-300'
                          : 'bg-amber-100 text-amber-900 border-amber-300'
                    }`}
                  >
                    {it.productCode} {formatExpiryBadgeLabel(it, isAr)}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* ======================= SOUS-FORMULAIRE [T15 Commandes Détails] ======================= */}
          <div className="flex-1 flex flex-col bg-[#c0c0c0] overflow-hidden">
            <div className="flex-1 overflow-y-auto border-t border-b border-gray-600 bg-[#c0c0c0]">
              <table className="w-full border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-[#5b6ee1] text-white border-b border-gray-700">
                  <tr>
                    <th className="w-6 border-r border-[#4a5cd0] p-0.5 text-center"></th>
                    <th className="border-r border-[#4a5cd0] px-2 py-1 text-left min-w-[260px]">
                      <div className="flex items-center justify-between gap-2">
                        {/* Bouton Flèche Verte VBA Commande17_Click / Commande67_Click */}
                        <button
                          type="button"
                          onClick={handleToggleFilterOrInsertArticles}
                          className="bg-white hover:bg-emerald-50 text-emerald-700 border border-gray-600 px-1.5 py-0.5 rounded-2xs flex items-center gap-1 font-bold text-[10px] shadow-2xs cursor-pointer"
                          title={
                            filterOnlyNonZero
                              ? 'Cliquer pour afficher tous les articles actifs (Commande67_Click : add_produits_commandes)'
                              : 'Cliquer pour filtrer uniquement les articles commandés (Commande17_Click : nz(QteCommandée)+nz(qtesupp) <> 0)'
                          }
                        >
                          <ArrowDown className="w-3.5 h-3.5 text-emerald-600 stroke-[3]" />
                        </button>
                        <span className="font-semibold text-gray-100">Article</span>
                        {/* Zone Me![idselect] = Me![CodeArticle].Value (ex: C1229 sur Capture 1) */}
                        <input
                          type="text"
                          readOnly
                          value={selectedLine?.codeArticle || ''}
                          className="bg-white text-black font-bold text-xs px-1.5 py-0.5 w-16 border border-gray-600 text-center"
                          title="Me![idselect] = Me![CodeArticle].Value"
                        />
                      </div>
                    </th>
                    <th className="border-r border-[#4a5cd0] px-2 py-1 text-center w-24 font-semibold">
                      Qte en Emb
                    </th>
                    <th className="border-r border-[#4a5cd0] px-2 py-1 text-center w-16 font-semibold">
                      + / -
                    </th>
                    <th className="border-r border-[#4a5cd0] px-2 py-1 text-right w-24 font-semibold">
                      QteTotal
                    </th>
                    <th className="border-r border-[#4a5cd0] px-2 py-1 text-right w-32 font-semibold">
                      Chargement
                    </th>
                    <th className="border-r border-[#4a5cd0] px-2 py-1 text-right w-20 font-semibold">
                      Unite Emb.
                    </th>
                    <th className="border-r border-[#4a5cd0] px-2 py-1 text-right w-24 font-semibold">
                      Prix Unitaire
                    </th>
                    <th className="px-2 py-1 text-left w-28 font-semibold">
                      Casier
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {displayedLines.map((line, idx) => {
                    const isSelected = idx === selectedRowIndex
                    const rowExpiry = lookupNearestExpiry(frigoExpiryMap, line.codeArticle)
                    const showRowFefo =
                      rowExpiry &&
                      (rowExpiry.status === 'EXPIRED' ||
                        rowExpiry.status === 'CRITICAL' ||
                        rowExpiry.status === 'WARNING')
                    return (
                      <tr
                        key={line.id}
                        onClick={() => setSelectedRowIndex(idx)}
                        className="border-b border-gray-500 hover:bg-gray-200/60"
                      >
                        {/* Sélecteur d'enregistrement Access ► */}
                        <td className="bg-[#c0c0c0] border-r border-gray-500 text-center font-black text-black w-6 p-0">
                          {isSelected ? '►' : ''}
                        </td>

                        {/* Article (Liste déroulante R00 Articles Par Code) + Badge FEFO H15 FRIGO */}
                        <td className="bg-[#c0c0c0] border-r border-gray-500 p-0">
                          <div className="flex items-center gap-1 pr-1">
                            <select
                              value={line.codeArticle}
                              onChange={(e) =>
                                handleUpdateDetailLine(line.id, 'codeArticle', e.target.value)
                              }
                              className="flex-1 min-w-0 bg-[#c0c0c0] text-black font-semibold px-1.5 py-0.5 outline-none cursor-pointer"
                            >
                              {articlesCommandeCatalog.map((art) => (
                                <option key={art.codeArticle} value={art.codeArticle}>
                                  {art.article}
                                  {art.codeSusp ? ' [SUSPENDU]' : ''}
                                </option>
                              ))}
                            </select>
                            {showRowFefo && (
                              <span
                                title={`FEFO H15 FRIGO — DLC: ${rowExpiry.nearestDlcDate}${rowExpiry.lotNumber ? ` · Lot: ${rowExpiry.lotNumber}` : ''} (${rowExpiry.totalActiveUnits} u)`}
                                className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border ${
                                  rowExpiry.status === 'EXPIRED'
                                    ? 'bg-rose-600 text-white border-rose-700'
                                    : rowExpiry.status === 'CRITICAL'
                                      ? 'bg-red-100 text-red-800 border-red-400'
                                      : 'bg-amber-100 text-amber-900 border-amber-400'
                                }`}
                              >
                                {formatExpiryBadgeLabel(rowExpiry, isAr)}
                                {rowExpiry.lotNumber ? ` · ${rowExpiry.lotNumber}` : ''}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Qte en Emb (QteCommandée - Fond orangé #ffae88 et texte rouge gras si modifie=true, comme Capture 1) */}
                        <td
                          className={`border-r border-gray-500 p-0 ${
                            line.modifie ? 'bg-[#ffae88]' : 'bg-white'
                          }`}
                        >
                          <input
                            type="number"
                            value={line.qteCommandee === 0 ? '' : line.qteCommandee}
                            placeholder="0"
                            onChange={(e) =>
                              handleUpdateDetailLine(
                                line.id,
                                'qteCommandee',
                                e.target.value
                              )
                            }
                            className={`w-full px-2 py-0.5 text-right outline-none ${
                              line.modifie
                                ? 'bg-[#ffae88] text-red-700 font-extrabold'
                                : 'bg-white text-black font-semibold'
                            }`}
                          />
                        </td>

                        {/* + / - (qtesupp) */}
                        <td className="bg-white border-r border-gray-500 p-0">
                          <input
                            type="number"
                            value={line.qtesupp === 0 ? '' : line.qtesupp}
                            onChange={(e) =>
                              handleUpdateDetailLine(line.id, 'qtesupp', e.target.value)
                            }
                            className="w-full bg-white text-black font-semibold px-1.5 py-0.5 text-right outline-none"
                          />
                        </td>

                        {/* QteTotal = Nz(QteCommandée,0)*Nz(UniteEmballage,1)+Nz(qtesupp,0) */}
                        <td className="bg-[#c0c0c0] border-r border-gray-500 px-2 py-0.5 text-right font-bold text-black">
                          {line.qteTotal}
                        </td>

                        {/* Chargement = (nz([QteTotal])*nz([PrixUnitaireC])) AS CHARGEMENT */}
                        <td
                          className={`bg-[#c0c0c0] border-r border-gray-500 px-2 py-0.5 text-right font-bold ${
                            line.priceBlueInForm ? 'text-[#0000ee]' : 'text-black'
                          }`}
                        >
                          {formatAmount(line.chargement)} DH
                        </td>

                        {/* Unite Emb. */}
                        <td className="bg-[#c0c0c0] border-r border-gray-500 px-2 py-0.5 text-right font-bold text-black">
                          {line.uniteEmballage}
                        </td>

                        {/* Prix Unitaire */}
                        <td
                          className={`bg-[#c0c0c0] border-r border-gray-500 px-2 py-0.5 text-right font-bold ${
                            line.priceBlueInForm ? 'text-[#0000ee]' : 'text-black'
                          }`}
                        >
                          {formatAmount(line.prixUnitaireC)}
                        </td>

                        {/* Emballage */}
                        <td
                          title={line.codeEmballage}
                          className="bg-[#c0c0c0] px-2 py-0.5 text-left font-bold text-black truncate"
                        >
                          {resolveEmballageDisplayAbbreviation(line.codeEmballage, liveEmballages)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Barre Bleue de Pied de Sous-formulaire : Stock : / | 45 843,72 DH | Chargement : 47 035,71 DH */}
            <div className="bg-[#5b6ee1] text-white px-4 py-1 flex flex-wrap items-center justify-between border-t border-white">
              <div className="font-bold text-xs">Stock : /</div>
              <div className="flex items-center gap-12 font-bold text-xs">
                <span>{formatAmount(currentBon.mntArt)} DH</span>
                <div className="flex items-center gap-3">
                  <span className="text-[#00ff00]">Chargement :</span>
                  <span className="text-[#00ff00] font-extrabold">
                    {formatAmount(currentBon.mntArtPVN)} DH
                  </span>
                </div>
              </div>
              <div className="w-24"></div>
            </div>

            {/* Navigateur d'enregistrements MS Access du sous-formulaire lignes */}
            <div className="bg-[#e0dfe3] border-t border-gray-400 px-2 py-0.5 flex items-center justify-between text-[11px]">
              <AccessRecordNavigator
                currentIndex={selectedRowIndex}
                totalRecords={displayedLines.length}
                onNavigate={(newIdx) => setSelectedRowIndex(newIdx)}
                onAddNew={() => {
                  setFilterOnlyNonZero(false)
                  setSelectedRowIndex(displayedLines.length - 1)
                  toast.info('Catalogue complet affiché pour ajout de ligne.')
                }}
                labelPrefix="Ligne :"
                isFiltered={filterOnlyNonZero}
              />
              <span className="text-[10px] text-slate-600 font-bold">
                Article sélectionné : <span className="text-blue-900">{selectedLine?.codeArticle} - {selectedLine?.article}</span>
              </span>
            </div>
          </div>

          {/* ======================= PIED DE FORMULAIRE BLEU ROYAL (Emballages + Actions) ======================= */}
          <div className="bg-[#5b6ee1] text-white px-3 py-2 border-t-2 border-white flex flex-col gap-2">
            {/* Ligne des 6 Slots d'Emballages Départ + Calculer Emballage + Imprimer */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-end gap-2">
                <div className="pb-2 font-bold text-xs text-white pr-1">Départ</div>

                {consigneSlots.map((slot) => {
                  const field = `qteEmballage${slot.accessSlot}` as
                    | 'qteEmballage1'
                    | 'qteEmballage2'
                    | 'qteEmballage3'
                    | 'qteEmballage4'
                    | 'qteEmballage5'
                    | 'qteEmballage6'
                  return (
                    <div key={`load-emb-${slot.key}`} className="flex flex-col items-center">
                      <span
                        title={`${slot.nom} (${slot.code})`}
                        className="text-[10px] font-bold text-white mb-0.5 truncate max-w-[68px] text-center"
                      >
                        {slot.abreviation}
                      </span>
                      <input
                        type="number"
                        value={currentBon[field] || ''}
                        onChange={(e) =>
                          updateHeaderField(field, parseInt(e.target.value) || 0)
                        }
                        className="w-16 h-8 bg-[#ffff99] border border-gray-700 text-center font-extrabold text-black text-base shadow-inner"
                      />
                    </div>
                  )
                })}

                {/* Compteur Total Emballages Départ / Retour (145 / - [ ] / -145) */}
                <div className="flex flex-col items-end ml-6 text-black font-bold">
                  <span className="text-xs text-black">{totalEmballagesDepart}</span>
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-black">-</span>
                    <input
                      type="number"
                      value={retourEmballageInput || ''}
                      onChange={(e) =>
                        setRetourEmballageInput(parseInt(e.target.value) || 0)
                      }
                      className="w-16 h-5 bg-white border border-gray-600 text-right px-1 text-xs font-bold text-black"
                    />
                  </div>
                  <span className="text-xs text-black">{ecartEmballages}</span>
                </div>

                {/* Bouton Calculer Emballage */}
                <button
                  type="button"
                  onClick={handleCalculerEmballage}
                  className={`${accessBtnClass} h-11 w-24 flex flex-col items-center justify-center text-gray-700 ml-3`}
                >
                  <span>Calculer</span>
                  <span>Casier</span>
                </button>
              </div>

              {/* Grand Bouton Imprimer */}
              <button
                type="button"
                onClick={() => setViewTab('r15_etat')}
                className={`${accessBtnClass} h-16 w-28 text-sm font-extrabold flex items-center justify-center mr-4`}
              >
                Imprimer
              </button>
            </div>

            {/* Barre d'actions inférieure : Ajouter | Modifier | Supprimer | Valider | Annuler | stock */}
            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCreateNewBon}
                  className={`${accessBtnClass} w-20 h-8`}
                >
                  <u>A</u>jouter
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModeMaj('Modification')
                    toast.info('Mode Modification activé.')
                  }}
                  className={`${accessBtnClass} w-20 h-8`}
                >
                  <u>M</u>odifier
                </button>
                <button
                  type="button"
                  onClick={handleDeleteSelectedLine}
                  className={`${accessBtnClass} w-22 h-8`}
                >
                  <u>S</u>upprimer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const validatedBon: T15CommandeEntete = { ...currentBon, valider: true }
                    const nextBons = bonsList.map((b, idx) =>
                      idx === currentBonIndex ? validatedBon : b
                    )
                    setBonsList(nextBons)
                    setModeMaj('Consultation')
                    void fetch('/api/sync-commandes-tournees', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        action: 'validate_bon',
                        bon: validatedBon,
                        bons: nextBons,
                      }),
                    })
                      .then((res) => (res.ok ? res.json() : null))
                      .then((json) => {
                        const syncedSeller = json?.syncedLedger?.sellerCode || validatedBon.codeTournee
                        const syncedCount = json?.syncedLedger?.items?.length || 0
                        toast.success(
                          `Bon de Chargement N° ${validatedBon.nCommande} validé et synchronisé !`,
                          {
                            description: `${syncedCount} article(s) injectés dans le stock camion du vendeur ${syncedSeller} (SALGES POS).`,
                          }
                        )
                      })
                      .catch(() => {
                        toast.success(
                          `Bon de Chargement N° ${validatedBon.nCommande} validé avec succès !`
                        )
                      })
                  }}
                  className={`${accessBtnClass} w-20 h-8 text-gray-700`}
                >
                  <u>V</u>alider
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBonsList(SEED_T15_COMMANDES_ENTETES)
                    toast.info('Modifications annulées.')
                  }}
                  className={`${accessBtnClass} w-20 h-8 text-gray-700`}
                >
                  A<u>n</u>nuler
                </button>
              </div>

              <button
                type="button"
                onClick={() => router.push('/admin/inventory')}
                className={`${accessBtnClass} w-24 h-8 text-sm font-extrabold`}
              >
                stock
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================================== */}
      {/* VUE POS : DEMANDES DE CHARGEMENT J+1 REÇUES DEPUIS SALGES_POS */}
      {/* ======================================================================================== */}
      {viewTab === 'pos_requests' && (
        <div dir={isAr ? 'rtl' : 'ltr'} className="flex-1 bg-slate-100 p-4 overflow-y-auto">
          <div className="max-w-6xl mx-auto space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[#0f4c81] px-4 py-3 text-white shadow-sm">
              <div>
                <h2 className="text-sm font-extrabold uppercase tracking-wide">
                  {isAr
                    ? 'طلبات تحضير الشحن المقبل الواردة من هواتف البائعين (Chargement POS)'
                    : 'Demandes de Chargement Prochain (Terminaux Vendeurs POS)'}
                </h2>
                <p className="text-[11px] text-sky-100">
                  {isAr
                    ? 'افحص الكميات المطلوبة من كل بائع وعدّلها حسب الستوك المتوفر والتوزيع المناسب، ثم اعتمدها ليظهر للبائع ما تم قبول شحنه وتاريخ قبوله.'
                    : 'Examinez les quantités demandées, ajustez-les selon le stock dépôt et la répartition, puis validez pour notifier le vendeur.'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void fetchPosLoadingRequests()}
                  className="rounded bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  {loadingPosRequests
                    ? isAr
                      ? 'جاري التحديث...'
                      : 'Actualisation...'
                    : isAr
                      ? 'تحديث الطلبات'
                      : 'Actualiser'}
                </button>
                <button
                  type="button"
                  onClick={() => setViewTab('f15_saisie')}
                  className="rounded bg-amber-400 hover:bg-amber-300 px-3 py-1.5 text-xs font-extrabold text-black cursor-pointer"
                >
                  {isAr ? '← العودة لوصولات الشحن F15' : '← Retour Saisie Bons F15'}
                </button>
              </div>
            </div>

            {posRequests.length === 0 ? (
              <div className="rounded-lg border border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
                {isAr
                  ? 'لا توجد طلبات تحضير شحن واردة من هواتف البائعين حالياً.'
                  : 'Aucune demande de chargement reçue depuis le POS pour le moment.'}
              </div>
            ) : (
              <div className="space-y-4">
                {posRequests.map((reqItem) => {
                  const reqDraft = posEditsById[reqItem.id] || {}
                  let sumReqCas = 0
                  let sumReqVal = 0
                  let sumAppCas = 0
                  let sumAppVal = 0

                  ;(reqItem.items || []).forEach((ln) => {
                    const pack = Number(ln.packagingQty) > 1 ? Number(ln.packagingQty) : 1
                    const rCas = Number(ln.requestedCasiers ?? ln.casiers ?? 0)
                    const rUn = Number(ln.requestedUnits ?? (pack > 1 ? 0 : ln.units) ?? 0)
                    const rTotU = pack > 1 ? rCas * pack + rUn : rUn || rCas
                    sumReqCas += rCas
                    sumReqVal += rTotU * Number(ln.pu || 0)

                    const ed = reqDraft[ln.code]
                    const aCas = Number(ed?.casiers ?? ln.approvedCasiers ?? ln.casiers ?? 0)
                    const aUn = Number(
                      ed?.units ?? ln.approvedUnits ?? (pack > 1 ? 0 : ln.units) ?? 0
                    )
                    const aTotU = pack > 1 ? aCas * pack + aUn : aUn || aCas
                    sumAppCas += aCas
                    sumAppVal += aTotU * Number(ln.pu || 0)
                  })

                  return (
                    <div
                      key={reqItem.id}
                      className="rounded-xl border border-slate-300 bg-white p-4 shadow-xs space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-black text-sky-800 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded">
                              {reqItem.id}
                            </span>
                            <span className="text-sm font-extrabold text-slate-900">
                              {reqItem.sellerName} ({reqItem.sellerCode})
                            </span>
                            <span className="text-xs font-semibold text-slate-600">
                              {isAr
                                ? `الوكالة ${reqItem.agencyName || reqItem.agencyCode} · لتاريخ الشحن ${reqItem.targetDate}`
                                : `Agence ${reqItem.agencyName || reqItem.agencyCode} · Pour le ${reqItem.targetDate}`}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                            <span>
                              {isAr ? 'أُرسل الطلب:' : 'Envoyé le:'}{' '}
                              <b className="font-mono">
                                {new Date(reqItem.createdAt).toLocaleString(
                                  isAr ? 'ar-MA' : 'fr-FR'
                                )}
                              </b>
                            </span>
                            {reqItem.approvedAt && (
                              <span className="text-emerald-700 font-bold">
                                {isAr ? 'تم قبول الشحن بتاريخ:' : 'Accepté le:'}{' '}
                                <b className="font-mono">
                                  {new Date(reqItem.approvedAt).toLocaleString(
                                    isAr ? 'ar-MA' : 'fr-FR'
                                  )}
                                </b>
                              </span>
                            )}
                            {reqItem.notes && (
                              <span className="text-indigo-700 font-semibold">
                                {isAr ? `ملاحظة البائع: ${reqItem.notes}` : `Note vendeur: ${reqItem.notes}`}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                              reqItem.status === 'EN_ATTENTE_MAGASINIER'
                                ? 'bg-amber-100 text-amber-800'
                                : reqItem.status === 'PREPAREE_DEPOT'
                                  ? 'bg-sky-100 text-sky-800'
                                  : reqItem.status === 'CHARGEE'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {reqItem.status === 'EN_ATTENTE_MAGASINIER'
                              ? isAr
                                ? 'بانتظار الاعتماد'
                                : 'En attente'
                              : reqItem.status === 'PREPAREE_DEPOT'
                                ? isAr
                                  ? 'مقبول ومجهز بالمستودع ✓'
                                  : 'Acceptée & Préparée ✓'
                                : reqItem.status === 'CHARGEE'
                                  ? isAr
                                    ? 'تم الشحن الفعلي ✓'
                                    : 'Chargée ✓'
                                  : isAr
                                    ? 'مرفوض'
                                    : 'Refusée'}
                          </span>
                          <span className="rounded bg-indigo-50 border border-indigo-200 px-2 py-0.5 font-mono text-xs font-bold text-indigo-900">
                            {isAr ? 'المطلوب:' : 'Demandé:'} {sumReqCas}C ({sumReqVal.toFixed(2)} DH)
                          </span>
                          <span className="rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-mono text-xs font-extrabold text-emerald-900">
                            {isAr ? 'المعتمد:' : 'Accordé:'} {sumAppCas}C ({sumAppVal.toFixed(2)} DH)
                          </span>
                        </div>
                      </div>

                      {/* Quick Stock / Distribution Helpers */}
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 rounded-lg px-3 py-2 border border-slate-200">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleCapPosRequestToDepotStock(reqItem)}
                            className="rounded bg-white hover:bg-sky-50 border border-sky-300 px-2.5 py-1 text-[11px] font-bold text-sky-900 cursor-pointer"
                          >
                            {isAr
                              ? 'تعديل تلقائي حسب الستوك المتاح بالمستودع'
                              : 'Plafonner au stock dépôt disponible'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResetPosRequestToRequested(reqItem)}
                            className="rounded bg-white hover:bg-slate-100 border border-slate-300 px-2.5 py-1 text-[11px] font-bold text-slate-700 cursor-pointer"
                          >
                            {isAr ? 'إعادة للكمية المطلوبة' : 'Réinitialiser au demandé'}
                          </button>
                        </div>

                        <div className="flex items-center gap-2 flex-1 min-w-[240px] max-w-md">
                          <label className="text-[11px] font-bold text-slate-700 shrink-0">
                            {isAr ? 'ملاحظة التوزيع للبائع:' : 'Note répartition POS:'}
                          </label>
                          <input
                            type="text"
                            value={posAdminNotes[reqItem.id] ?? reqItem.adminNote ?? ''}
                            onChange={(e) =>
                              setPosAdminNotes((prev) => ({
                                ...prev,
                                [reqItem.id]: e.target.value,
                              }))
                            }
                            placeholder={
                              isAr
                                ? 'سبب التعديل أو التوزيع (يظهر بهاتف البائع)...'
                                : 'Motif ajustement / répartition...'
                            }
                            className="w-full rounded border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 outline-none"
                          />
                        </div>
                      </div>

                      {/* Editable Review & Adjustment Table */}
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-100 text-slate-700">
                              <th className="text-start px-2 py-1.5 border border-slate-200">
                                {isAr ? 'الرمز' : 'Code'}
                              </th>
                              <th className="text-start px-2 py-1.5 border border-slate-200">
                                {isAr ? 'المنتج' : 'Article'}
                              </th>
                              <th className="text-center px-2 py-1.5 border border-slate-200">
                                {isAr ? 'ستوك المستودع' : 'Stock Dépôt'}
                              </th>
                              <th className="text-center px-2 py-1.5 border border-slate-200 bg-indigo-50/70 text-indigo-900">
                                {isAr ? 'الكمية المطلوبة (البائع)' : 'Qté Demandée (POS)'}
                              </th>
                              <th className="text-center px-2 py-1.5 border border-slate-200 bg-emerald-50/70 text-emerald-900">
                                {isAr
                                  ? 'الصناديق المقبولة (تعديل)'
                                  : 'Casiers Accordés (Modif.)'}
                              </th>
                              <th className="text-center px-2 py-1.5 border border-slate-200 bg-emerald-50/70 text-emerald-900">
                                {isAr ? 'الوحدات المقبولة' : 'Unités Accordées'}
                              </th>
                              <th className="text-center px-2 py-1.5 border border-slate-200">
                                {isAr ? 'الفرق' : 'Écart'}
                              </th>
                              <th className="text-end px-2 py-1.5 border border-slate-200">
                                {isAr ? 'القيمة المعتمدة' : 'Valeur Accordée'}
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {(reqItem.items || []).map((ln, idx) => {
                              const pack = Number(ln.packagingQty) > 1 ? Number(ln.packagingQty) : 1
                              const rCas = Number(ln.requestedCasiers ?? ln.casiers ?? 0)
                              const rUn = Number(
                                ln.requestedUnits ?? (pack > 1 ? 0 : ln.units) ?? 0
                              )
                              const rTotU = pack > 1 ? rCas * pack + rUn : rUn || rCas

                              const ed = reqDraft[ln.code]
                              const aCas = Number(
                                ed?.casiers ?? ln.approvedCasiers ?? ln.casiers ?? 0
                              )
                              const aUn = Number(
                                ed?.units ?? ln.approvedUnits ?? (pack > 1 ? 0 : ln.units) ?? 0
                              )
                              const aTotU = pack > 1 ? aCas * pack + aUn : aUn || aCas
                              const diffU = aTotU - rTotU
                              const diffCas = aCas - rCas
                              const lineVal = aTotU * Number(ln.pu || 0)

                              const depotU =
                                depotStockByCode[String(ln.code).trim().toUpperCase()]
                              const depotCas =
                                depotU !== undefined && pack > 1
                                  ? Math.floor(depotU / pack)
                                  : null
                              const overStock = depotU !== undefined && aTotU > depotU

                              return (
                                <tr
                                  key={`${reqItem.id}-${ln.code}-${idx}`}
                                  className={
                                    diffU !== 0
                                      ? 'bg-amber-50/40 hover:bg-amber-50/70'
                                      : 'hover:bg-slate-50'
                                  }
                                >
                                  <td className="px-2 py-1.5 border border-slate-200 font-mono font-bold text-sky-900">
                                    {ln.code}
                                  </td>
                                  <td className="px-2 py-1.5 border border-slate-200 font-semibold">
                                    <span>{ln.designation}</span>
                                    <span className="ml-1.5 text-[10px] font-mono text-slate-400">
                                      (×{pack}U · {Number(ln.pu || 0).toFixed(2)})
                                    </span>
                                  </td>
                                  <td
                                    className={`px-2 py-1.5 border border-slate-200 text-center font-mono ${
                                      overStock
                                        ? 'text-rose-700 font-extrabold bg-rose-50'
                                        : 'text-slate-700'
                                    }`}
                                  >
                                    {depotU !== undefined
                                      ? pack > 1
                                        ? `${depotCas}C (${depotU}U)`
                                        : `${depotU}U`
                                      : '—'}
                                  </td>
                                  <td className="px-2 py-1.5 border border-slate-200 text-center font-mono font-bold text-indigo-900 bg-indigo-50/30">
                                    {pack > 1
                                      ? `${rCas}C${rUn > 0 ? ` + ${rUn}U` : ''}`
                                      : `${rTotU}U`}
                                  </td>
                                  <td className="px-2 py-1.5 border border-slate-200 text-center bg-emerald-50/30">
                                    {pack > 1 ? (
                                      <div className="inline-flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setPosLineDraftQty(
                                              reqItem.id,
                                              ln.code,
                                              'casiers',
                                              aCas - 1,
                                              pack
                                            )
                                          }
                                          className="w-6 h-6 rounded border border-slate-300 bg-white font-bold hover:bg-slate-100 cursor-pointer"
                                        >
                                          -
                                        </button>
                                        <input
                                          type="number"
                                          min={0}
                                          value={aCas}
                                          onChange={(e) =>
                                            setPosLineDraftQty(
                                              reqItem.id,
                                              ln.code,
                                              'casiers',
                                              parseInt(e.target.value || '0', 10) || 0,
                                              pack
                                            )
                                          }
                                          className="w-16 rounded border border-emerald-500 bg-white py-0.5 text-center font-mono font-extrabold text-slate-900"
                                        />
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setPosLineDraftQty(
                                              reqItem.id,
                                              ln.code,
                                              'casiers',
                                              aCas + 1,
                                              pack
                                            )
                                          }
                                          className="w-6 h-6 rounded border border-slate-300 bg-white font-bold hover:bg-slate-100 cursor-pointer"
                                        >
                                          +
                                        </button>
                                      </div>
                                    ) : (
                                      <span className="text-slate-400">—</span>
                                    )}
                                  </td>
                                  <td className="px-2 py-1.5 border border-slate-200 text-center bg-emerald-50/30">
                                    <input
                                      type="number"
                                      min={0}
                                      value={aUn}
                                      onChange={(e) =>
                                        setPosLineDraftQty(
                                          reqItem.id,
                                          ln.code,
                                          'units',
                                          parseInt(e.target.value || '0', 10) || 0,
                                          pack
                                        )
                                      }
                                      className="w-16 rounded border border-emerald-400 bg-white py-0.5 text-center font-mono font-bold text-slate-900"
                                    />
                                  </td>
                                  <td className="px-2 py-1.5 border border-slate-200 text-center font-mono font-bold">
                                    {diffU === 0 ? (
                                      <span className="text-emerald-700">
                                        {isAr ? 'مطابق' : '0'}
                                      </span>
                                    ) : (
                                      <span className="text-amber-800">
                                        {pack > 1
                                          ? `${diffCas > 0 ? '+' : ''}${diffCas}C`
                                          : `${diffU > 0 ? '+' : ''}${diffU}U`}
                                      </span>
                                    )}
                                  </td>
                                  <td className="px-2 py-1.5 border border-slate-200 text-end font-mono font-bold text-slate-900">
                                    {lineVal.toFixed(2)}
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void updatePosRequestStatus(reqItem, 'PREPAREE_DEPOT')}
                          className="rounded bg-sky-700 hover:bg-sky-800 px-3.5 py-1.5 text-xs font-extrabold text-white cursor-pointer"
                        >
                          {isAr
                            ? 'قبول واعتماد الكميات المعدلة (إشعار البائع)'
                            : 'Accepter & Valider Quantités (Notifier POS)'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleConvertPosRequestToBon(reqItem)}
                          className="rounded bg-[#0f4c81] hover:bg-[#0c3c66] px-3.5 py-1.5 text-xs font-extrabold text-white cursor-pointer"
                        >
                          {isAr
                            ? 'اعتماد وتوليد وصل الشحن F15'
                            : 'Valider & Générer Bon de Chargement F15'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void updatePosRequestStatus(reqItem, 'CHARGEE')}
                          className="rounded bg-emerald-600 hover:bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                        >
                          {isAr ? 'تأكيد إتمام الشحن (CHARGEE)' : 'Marquer Chargée (CHARGEE)'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void updatePosRequestStatus(reqItem, 'REFUSEE')}
                          className="rounded bg-rose-600 hover:bg-rose-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                        >
                          {isAr ? 'رفض الطلب' : 'Refuser'}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================================================== */}
      {/* VUE 2 : ÉTAT OFFICIEL A4 "BON DE CHARGEMENT" ([R15 Bon Chargement (1)] - Captures 2 & 3) */}
      {/* ======================================================================================== */}
      {viewTab === 'r15_etat' && (
        <div className="flex-1 bg-slate-300 p-4 overflow-y-auto print:bg-white print:p-0">
          <div className="max-w-4xl mx-auto bg-white shadow-xl border border-slate-400 p-6 text-black font-sans print:shadow-none print:border-none print:p-2">
            {/* Barre d'action rapide en haut de l'aperçu (masquée à l'impression) */}
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-300 print:hidden">
              <button
                type="button"
                onClick={() => setViewTab('f15_saisie')}
                className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded cursor-pointer"
              >
                ← Retour aux Commandes Agences
              </button>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-600 font-semibold">
                  Changer de Bon pour voir l&apos;aperçu :
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentBonIndex(0)}
                  className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
                    currentBonIndex === 0
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-200 text-slate-800'
                  }`}
                >
                  Bon 26/0180931 (AROUIT CENTRE)
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentBonIndex(1)}
                  className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
                    currentBonIndex === 1
                      ? 'bg-blue-700 text-white'
                      : 'bg-slate-200 text-slate-800'
                  }`}
                >
                  Bon 26/0180959 (N1006 KASSITA / AKNOUL)
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimer</span>
                </button>
              </div>
            </div>

            {/* ======================= EN-TÊTE OFFICIEL R15 BON CHARGEMENT ======================= */}
            <div className="grid grid-cols-12 items-start mb-2">
              {/* Gauche : CodeTournee : Tournee & Datecommande */}
              <div className="col-span-5">
                <div className="text-sm font-black uppercase tracking-tight text-black">
                  {currentBon.tourneeLabel}
                </div>
                <div className="text-xs font-bold text-black pl-20 mt-0.5">
                  {currentBon.dateCommande}
                </div>
              </div>

              {/* Centre : BON DE CHARGEMENT N°: ... | Editer le: ... | Par: a */}
              <div className="col-span-4 text-xs">
                <div className="flex items-baseline gap-1">
                  <span className="font-normal text-[11px]">BON DE CHARGEMENT N°:</span>
                  <span className="font-black text-xs">{currentBon.nCommande}</span>
                </div>
                <div className="flex items-baseline gap-3 text-[10px] mt-0.5">
                  <span>Editer le: {currentBon.heureEdition || `${currentBon.dateCommande} 09:34:30`}</span>
                  <span className="font-bold text-xs">Par: {currentBon.editePar || 'a'}</span>
                </div>
              </div>

              {/* Droite : Dépositaire Danone Nador en rouge gras */}
              <div className="col-span-3 text-right pr-2">
                <div className="text-red-600 font-bold font-mono text-xs leading-tight">
                  Dépositaire
                  <br />
                  Danone Nador
                </div>
              </div>
            </div>

            {/* ======================= TABLEAU R15 BON DE CHARGEMENT ======================= */}
            <table className="w-full border-collapse text-[11px]">
              <thead>
                <tr className="border-b border-dashed border-gray-500 text-black font-bold font-mono">
                  <th className="py-1 text-left w-[38%] pl-4">Article</th>
                  <th className="py-1 text-right w-[10%] pr-2 border-l border-dashed border-red-400">
                    PVN
                  </th>
                  <th className="py-1 text-center w-[8%]">Quantité</th>
                  <th className="py-1 text-center w-[7%] border-l border-dashed border-red-400">
                    + / -
                  </th>
                  <th className="py-1 text-center w-[8%] border-l border-dashed border-red-400">
                    Qte To
                  </th>
                  <th className="py-1 text-center w-[8%] border-l border-dashed border-red-400">
                    R. RECU
                  </th>
                  <th className="py-1 text-center w-[7%]">R.TECH</th>
                  <th className="py-1 text-center w-[7%]">.COMER.</th>
                  <th className="py-1 text-right w-[7%] pr-1">Total</th>
                </tr>
              </thead>
              <tbody>
                {currentBon.lignes
                  .slice()
                  .sort((a, b) => a.ord - b.ord)
                  .map((line) => {
                    const hasQty = line.qteTotal !== 0
                    const qteCmdDisplay =
                      line.qteCommandee === 0 && line.qteTotal !== 0
                        ? '---'
                        : line.qteCommandee !== 0
                        ? String(line.qteCommandee)
                        : ''
                    const qteSuppDisplay =
                      line.qtesupp !== 0 ? String(line.qtesupp) : ''
                    const qteToDisplay =
                      line.qteTotal !== 0 ? String(line.qteTotal) : ''

                    return (
                      <React.Fragment key={line.id}>
                        <tr className="border-t border-dashed border-gray-400 align-top">
                          {/* Code + Désignation Article */}
                          <td className="py-0.5 pr-1">
                            <div className="flex items-baseline gap-2 font-bold text-black text-[11px]">
                              <span className="w-10 shrink-0 font-semibold">
                                {line.codeArticle}
                              </span>
                              <span className="uppercase">{line.article}</span>
                            </div>
                          </td>

                          {/* PVN (avec badge gris foncé #777777 texte blanc sur UHT/Beurre/CDL/Cremio) */}
                          <td className="py-0.5 text-right pr-2 font-semibold">
                            {line.pvnHighlighted ? (
                              <span className="inline-block bg-[#777777] text-white font-bold px-1.5 py-0.2 text-[10px]">
                                {formatAmount(line.pvnDisplay)} Dh
                              </span>
                            ) : (
                              <span className="text-[10px] text-black">
                                {formatAmount(line.pvnDisplay)} Dh
                              </span>
                            )}
                          </td>

                          {/* Quantité (QteCommandée1 : IIf([QteCommandée]=0 And [QteTotal]<>0,"---",[QteCommandée])) */}
                          <td className="py-0.5 text-center font-bold text-black">
                            {qteCmdDisplay}
                          </td>

                          {/* + / - (qtesupp) */}
                          <td className="py-0.5 text-center font-bold text-black">
                            {qteSuppDisplay}
                          </td>

                          {/* Qte To (QteTotal) */}
                          <td className="py-0.5 text-center font-bold text-black">
                            {qteToDisplay}
                          </td>

                          {/* R. RECU */}
                          <td className="py-0.5 text-center font-mono text-emerald-800">
                            {line.rRecup !== 0 ? line.rRecup : ''}
                          </td>

                          {/* R.TECH */}
                          <td className="py-0.5 text-center font-mono text-red-700">
                            {line.rTech !== 0 ? line.rTech : ''}
                          </td>

                          {/* .COMER. */}
                          <td className="py-0.5 text-center font-mono text-amber-800">
                            {line.rComer !== 0 ? line.rComer : ''}
                          </td>

                          {/* Total Vendu Net (si retours saisis) */}
                          <td className="py-0.5 text-right pr-1 font-mono font-bold">
                            {line.totRend > 0 && hasQty
                              ? line.qteTotal - line.totRend
                              : ''}
                          </td>
                        </tr>

                        {/* Sous-articles (parfums de la famille) imprimés en police fine sous l'article principal */}
                        {line.subArticles &&
                          line.subArticles.map((sub) => (
                            <tr key={`${line.id}-${sub.code}`} className="text-[9px] text-gray-800">
                              <td colSpan={9} className="py-0.2 pl-0">
                                <div className="flex items-baseline gap-3">
                                  <span className="w-10 shrink-0">{sub.code}</span>
                                  <span className="uppercase">{sub.label}</span>
                                </div>
                              </td>
                            </tr>
                          ))}
                      </React.Fragment>
                    )
                  })}
              </tbody>
            </table>

            {/* ======================= GRILLE INFÉRIEURE DES EMBALLAGES (En Rouge Pointillé - Capture 3) ======================= */}
            <div className="mt-6 pt-3 border-t border-dashed border-gray-400 flex flex-wrap items-start justify-between gap-6">
              {/* Cadre Gauche : DEPART | 27 / RETOUR | / = | */}
              <table className="border-collapse border border-dashed border-gray-500 text-xs font-bold text-red-600">
                <tbody>
                  <tr>
                    <td className="border border-dashed border-gray-500 px-3 py-1.5 w-20 text-center">
                      DEPART
                    </td>
                    <td className="border border-dashed border-gray-500 px-3 py-1.5 w-16 text-left text-sm font-extrabold">
                      {totalEmballagesDepart || ''}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-dashed border-gray-500 px-3 py-1.5 text-center">
                      RETOUR
                    </td>
                    <td className="border border-dashed border-gray-500 px-3 py-1.5">
                      {retourEmballageInput || ''}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-dashed border-gray-500 px-3 py-1.5 text-center">
                      =
                    </td>
                    <td className="border border-dashed border-gray-500 px-3 py-1.5">
                      {retourEmballageInput ? ecartEmballages : ''}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Cadre Droit : Grille des 6 catégories d'Emballages en rouge */}
              <table className="border-collapse border border-dashed border-gray-500 text-[10px] font-bold text-red-600 flex-1 max-w-2xl">
                <thead>
                  <tr>
                    <th className="border border-dashed border-gray-500 px-2 py-1 w-20 text-left">
                      DEPART
                    </th>
                    <th className="border border-dashed border-gray-500 px-2 py-1 w-24 text-left">
                      {currentBon.qteEmballage1 ? (consigneSlots[0]?.abreviation || 'C24') : ''}
                    </th>
                    <th className="border border-dashed border-gray-500 px-2 py-1 w-24 text-left">
                      {currentBon.qteEmballage2 ? (consigneSlots[1]?.abreviation || 'D40') : ''}
                    </th>
                    <th className="border border-dashed border-gray-500 px-2 py-1 w-24 text-left">
                      {currentBon.qteEmballage3 ? (consigneSlots[2]?.abreviation || 'C.PLF') : ''}
                    </th>
                    <th className="border border-dashed border-gray-500 px-2 py-1 w-24 text-left">
                      {currentBon.qteEmballage4 ? (consigneSlots[3]?.abreviation || 'TETRA') : ''}
                    </th>
                    <th className="border border-dashed border-gray-500 px-2 py-1 w-24 text-left">
                      {currentBon.qteEmballage6 ? (consigneSlots[5]?.abreviation || 'CAL') : ''}
                    </th>
                    <th className="border border-dashed border-gray-500 px-2 py-1 w-20 text-left">
                      {currentBon.qteEmballage5 ? (consigneSlots[4]?.abreviation || 'PA') : ''}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="h-7 text-xs font-extrabold">
                    <td className="border border-dashed border-gray-500 px-2 py-1"></td>
                    <td className="border border-dashed border-gray-500 px-2 py-1">
                      {currentBon.qteEmballage1 || ''}
                    </td>
                    <td className="border border-dashed border-gray-500 px-2 py-1">
                      {currentBon.qteEmballage2 || ''}
                    </td>
                    <td className="border border-dashed border-gray-500 px-2 py-1">
                      {currentBon.qteEmballage3 || ''}
                    </td>
                    <td className="border border-dashed border-gray-500 px-2 py-1">
                      {currentBon.qteEmballage4 || ''}
                    </td>
                    <td className="border border-dashed border-gray-500 px-2 py-1">
                      {currentBon.qteEmballage6 || ''}
                    </td>
                    <td className="border border-dashed border-gray-500 px-2 py-1">
                      {currentBon.qteEmballage5 || ''}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Barre de navigation d'enregistrement MS Access officielle (Bons de Chargement [T15]) */}
          <div className="bg-[#ece9d8] border-t-2 border-[#ffffff] px-3 py-1 flex items-center justify-between text-xs select-none">
            <AccessRecordNavigator
              currentIndex={currentBonIndex}
              totalRecords={bonsList.length}
              onNavigate={(newIdx) => {
                setCurrentBonIndex(newIdx)
                setSelectedRowIndex(0)
              }}
              onAddNew={handleCreateNewBon}
              labelPrefix="Enregistrement Bon :"
            />
            <div className="flex items-center gap-3 text-[11px] text-slate-700">
              <span>N° Commande : <strong className="text-blue-900">{currentBon.nCommande}</strong></span>
              <span>Agence : <strong className="text-black">{currentBon.tourneeLabel}</strong></span>
              <span>Vendeur : <strong className="text-slate-900">{currentBon.vendeurLabel}</strong></span>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================================================== */}
      {/* VUE 3 : FORMULAIRE OFFICIEL MS ACCESS "Rendus Et Facturation" ([F16 Rendus] - Capture 4)  */}
      {/* ======================================================================================== */}
      {viewTab === 'dechargement_soir' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F16RendusAccessForm
            bonsList={bonsList}
            currentBonIndex={currentBonIndex}
            onSelectBonIndex={(idx) => setCurrentBonIndex(idx)}
            onUpdateBon={(updated) => {
              setBonsList((prev) =>
                prev.map((b, idx) => (idx === currentBonIndex ? updated : b))
              )
            }}
            onOpenF15Commandes={() => setViewTab('f15_saisie')}
            onPrintFacture={() => {
              setViewTab('r15_etat')
              setTimeout(() => window.print(), 200)
            }}
          />
        </div>
      )}

      {/* ======================================================================================== */}
      {/* VUE 4 : FORMULAIRE OFFICIEL MS ACCESS "[historique des commande]"                        */}
      {/* ======================================================================================== */}
      {viewTab === 'historique' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <HistoriqueDesCommandesAccessForm
            initialDate={currentBon.dateCommande || '08/11/2026'}
            onClose={() => setViewTab('f15_saisie')}
            onOpenCommande={(nCmd) => {
              const foundIdx = bonsList.findIndex((b) => b.nCommande === nCmd)
              if (foundIdx !== -1) {
                setCurrentBonIndex(foundIdx)
              }
              setViewTab('f15_saisie')
            }}
            onOpenRendus={(nCmd) => {
              const foundIdx = bonsList.findIndex((b) => b.nCommande === nCmd)
              if (foundIdx !== -1) {
                setCurrentBonIndex(foundIdx)
              }
              setViewTab('dechargement_soir')
            }}
          />
        </div>
      )}

      {/* ======================================================================================== */}
      {/* VUE 5 : FORMULAIRE OFFICIEL MS ACCESS "Edition Feuille de chargement" ([F15 Feuille])      */}
      {/* ======================================================================================== */}
      {viewTab === 'feuille_chargement' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F15FeuilleDeChargementDialog
            initialDate={currentBon.dateCommande || '08/11/2026'}
            bonsList={bonsList}
            onClose={() => setViewTab('f15_saisie')}
          />
        </div>
      )}

      {/* ======================================================================================== */}
      {/* VUE 6 : FORMULAIRE OFFICIEL MS ACCESS "Journal des ventes par article" ([F18 Journal])    */}
      {/* ======================================================================================== */}
      {viewTab === 'journal_ventes' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F18JournalDesVentesAccessForm onClose={() => setViewTab('f15_saisie')} />
        </div>
      )}

      {/* ======================================================================================== */}
      {/* VUE 7 : FORMULAIRE OFFICIEL MS ACCESS "RECAPITULATIF DES VENTES" ([F18 Recap])           */}
      {/* ======================================================================================== */}
      {viewTab === 'recap_ventes' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F18RecapDesVentesAccessForm onClose={() => setViewTab('f15_saisie')} />
        </div>
      )}

      {/* ======================================================================================== */}
      {/* VUE 8 : FORMULAIRE OFFICIEL MS ACCESS "Ventes par Games (Prix Achat)" ([F49 Ventes Gammes])*/}
      {/* ======================================================================================== */}
      {viewTab === 'ventes_gammes' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F49VentesParGammesAccessForm onClose={() => setViewTab('f15_saisie')} />
        </div>
      )}

      {/* ======================================================================================== */}
      {/* VUE 9 : FORMULAIRE OFFICIEL MS ACCESS "Journal des Rendus" ([F181 Journal Rendus])       */}
      {/* ======================================================================================== */}
      {viewTab === 'journal_rendus' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F181JournalDesRendusAccessForm onClose={() => setViewTab('f15_saisie')} />
        </div>
      )}

      {/* ======================================================================================== */}
      {/* VUE 10 : FORMULAIRE OFFICIEL MS ACCESS "Analyse Rendus Tournées" ([F182 Rendus Tournée])   */}
      {/* ======================================================================================== */}
      {viewTab === 'analyse_rendus' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F182AnalyseRendusAccessForm onClose={() => setViewTab('f15_saisie')} />
        </div>
      )}

      {/* ======================================================================================== */}
      {/* VUE 11 : FORMULAIRE OFFICIEL MS ACCESS "Ventes Tournée par Période" ([F20 Vente Tournée])  */}
      {/* ======================================================================================== */}
      {viewTab === 'vente_tournee_f20' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F20VenteParTourneeAccessForm onClose={() => setViewTab('f15_saisie')} />
        </div>
      )}

      {/* ======================================================================================== */}
      {/* VUE 12 : FORMULAIRE OFFICIEL MS ACCESS "Ventes Tournée par Mois" ([F201 Vente Tournée Mois]) */}
      {/* ======================================================================================== */}
      {viewTab === 'ventes_tournee_mois' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F201VentesTourneeParMoisAccessForm onClose={() => setViewTab('f15_saisie')} />
        </div>
      )}

      {/* ======================================================================================== */}
      {/* VUE 13 : FORMULAIRE OFFICIEL MS ACCESS "Variation CA Tournée" ([F202 CA Tournée (Mois)])    */}
      {/* ======================================================================================== */}
      {viewTab === 'variation_ca_tournee' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F202CATourneeMoisAccessForm onClose={() => setViewTab('f15_saisie')} />
        </div>
      )}

      {/* ======================================================================================== */}
      {/* VUE 14 : FORMULAIRE OFFICIEL MS ACCESS "Tournées" ([F05 Tournées] - Captures 1, 2 et 3)    */}
      {/* ======================================================================================== */}
      {viewTab === 'f05_tournees' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F05TourneesAccessForm onClose={() => setViewTab('f15_saisie')} />
        </div>
      )}

      {/* ======================================================================================== */}
      {/* VUE 15 : FORMULAIRE OFFICIEL MS ACCESS "Ventes Grossiste" ([F203 Ventes Tournée Marge])    */}
      {/* ======================================================================================== */}
      {viewTab === 'ventes_grossiste_f203' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F203VentesGrossisteMargeAccessForm onClose={() => setViewTab('f15_saisie')} />
        </div>
      )}

      {/* ======================================================================================== */}
      {/* VUE 16 : FORMULAIRE OFFICIEL MS ACCESS "Contrôle Emballages Vides" ([F33 Etat Controle])   */}
      {/* ======================================================================================== */}
      {viewTab === 'controle_emballages_f33' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F33EtatControleEmballagesVidesAccessForm onClose={() => setViewTab('f15_saisie')} />
        </div>
      )}

      {/* ======================================================================================== */}
      {/* VUE 17 : FORMULAIRE OFFICIEL MS ACCESS "Ventes par Chauffeur" ([F19 Vente Par Chauffeur]) */}
      {/* ======================================================================================== */}
      {viewTab === 'vente_chauffeur_f19' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F19VenteParChauffeurAccessForm onClose={() => setViewTab('f15_saisie')} />
        </div>
      )}

      {/* ======================================================================================== */}
      {/* VUE 18 : FORMULAIRE OFFICIEL MS ACCESS "Commission Chauffeurs" ([F19 Commission])         */}
      {/* ======================================================================================== */}
      {viewTab === 'commission_chauffeurs_f19' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F19CommissionChauffeursAccessForm onClose={() => setViewTab('f15_saisie')} />
        </div>
      )}

      {/* ======================================================================================== */}
      {/* VUE 19 : FORMULAIRE OFFICIEL MS ACCESS "Comparatif des ventes" ([F32D Comparatif])        */}
      {/* ======================================================================================== */}
      {viewTab === 'comparatif_ventes_f32d' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F32DComparatifDesVentesAccessForm onClose={() => setViewTab('f15_saisie')} />
        </div>
      )}

      {/* ======================================================================================== */}
      {/* VUE 20 : FORMULAIRE OFFICIEL MS ACCESS "Comparatif Des Ventes Global" ([F50 Comparatif])  */}
      {/* ======================================================================================== */}
      {viewTab === 'comparatif_ventes_f50' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F50ComparatifDesVentesAccessForm onClose={() => setViewTab('f15_saisie')} />
        </div>
      )}

      {/* ======================================================================================== */}
      {/* VUE 21 : FORMULAIRE OFFICIEL MS ACCESS "Comparatif Ventes Trn" ([F51 Comparatif])         */}
      {/* ======================================================================================== */}
      {viewTab === 'comparatif_ventes_f51' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F51ComparatifDesVentesTrnAccessForm onClose={() => setViewTab('f15_saisie')} />
        </div>
      )}

      {/* ======================================================================================== */}
      {/* VUE 22 : FORMULAIRE OFFICIEL MS ACCESS "Comparatif Obj / Achat Agence" ([F70])            */}
      {/* ======================================================================================== */}
      {viewTab === 'comparatif_obj_achat_f70' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F70ComparatifObjAchatAgenceAccessForm initialFluxMode={searchParams.get('flux') === 'vente' ? 'vente' : 'achat'} onClose={() => setViewTab('f15_saisie')} />
        </div>
      )}

      {/* VUE 23 : FORMULAIRE OFFICIEL MS ACCESS "Saisie Objectifs Agence" ([F70]) */}
      {viewTab === 'objectif_agence_f70' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F70ObjectifAgenceAccessForm onClose={() => setViewTab('f15_saisie')} />
        </div>
      )}

      {/* VUE 24 : DIALOGUE & RAPPORT OFFICIEL MS ACCESS "Edition Objectif Agence" ([F70 / E70]) */}
      {viewTab === 'edition_objectif_f70' && (
        <F70EditionObjectifAgenceDialog onClose={() => setViewTab('f15_saisie')} />
      )}

      {/* VUE 25 : FORMULAIRE OFFICIEL MS ACCESS "Saisie & MàJ Objectif Tournée" ([F80]) */}
      {viewTab === 'f80_objectif_tournee' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F80ObjectifTourneeAccessForm onClose={() => setViewTab('f15_saisie')} />
        </div>
      )}

      {/* VUE 26 : DIALOGUE & RAPPORT OFFICIEL MS ACCESS "Edition Objectif Tournée" ([F80 / E80]) */}
      {viewTab === 'edition_objectif_tournee_e80' && (
        <F80EditionObjectifTourneeDialog onClose={() => setViewTab('f15_saisie')} />
      )}

      {/* VUE 27 : DIALOGUE OFFICIEL MS ACCESS "Validation Objectif Tournée" ([F80 Validation]) */}
      {viewTab === 'validation_objectif_tournee_f80' && (
        <F80ValidationObjectifTourneeModal onClose={() => setViewTab('f15_saisie')} />
      )}

      {/* VUE 28 : FORMULAIRE & RAPPORT OFFICIEL MS ACCESS "Comparatif Objectif / Vente Tournée" ([F80 / E80]) */}
      {viewTab === 'comparatif_obj_vente_tournee_f80' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F80ComparatifObjVenteTourneeAccessForm onClose={() => setViewTab('f15_saisie')} />
        </div>
      )}

      {/* VUE 29 : FORMULAIRE OFFICIEL MS ACCESS "Génération Objectif Tournées" ([F81]) */}
      {viewTab === 'f81_generation_obj_tournee' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F81GenerationObjectifTourneeForm onClose={() => setViewTab('f15_saisie')} />
        </div>
      )}

      {/* VUE 30 : FORMULAIRE OFFICIEL MS ACCESS "Clôture Vendeur & Décharge" ([Comptoir 2030]) */}
      {viewTab === 'cloture_vendeur_comptoir' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F16RendusAccessForm
            bonsList={bonsList}
            currentBonIndex={currentBonIndex}
            onSelectBonIndex={(idx) => setCurrentBonIndex(idx)}
            onUpdateBon={(updated) => {
              setBonsList((prev) =>
                prev.map((b, idx) => (idx === currentBonIndex ? updated : b))
              )
            }}
            onOpenF15Commandes={() => setViewTab('f15_saisie')}
            initialDisplayMode="comptoir_express"
          />
        </div>
      )}

      {/* VUE 31 : DIALOGUE & RAPPORT OFFICIEL MS ACCESS "Synthèse Manques & Frais Période" ([dialoge ventes periode]) */}
      {viewTab === 'synthese_ventes_periode' && (
        <div className="flex-1 bg-[#c0c0c0] p-2 flex flex-col overflow-auto">
          <F16SyntheseVentesPeriodeDialog onClose={() => setViewTab('f15_saisie')} />
        </div>
      )}
    </div>
  )
}

export default function AdminLoadingPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-center text-slate-600 font-sans">
          Chargement des Commandes Agences...
        </div>
      }
    >
      <CommandesTourneesLoadingContent />
    </Suspense>
  )
}
