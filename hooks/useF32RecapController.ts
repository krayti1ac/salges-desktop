'use client'

import { useState, useMemo, useEffect, useCallback } from 'react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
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
import {
  buildPackAuditExportSheets,
  buildSingleReportExportSheet,
  computeArticleRecapTotals,
  computeBestReceptionMonth,
  computeFamilleRecapGroups,
  computeRendusAnomalies,
  detectActivePeriodPreset,
  filterJetesAgenceUsineRows,
  filterJournalAchatsRows,
  filterRecapArticles,
  filterRecapFamilles,
  resolvePeriodShortcutDates,
  toDateInputFormat,
  type MvtColAbbrMap,
  type PeriodPresetId,
  type RecapReportType,
  type ViewStateMode,
} from '@/lib/achats/f32-recap-utils'

export interface F32RecapReceptionsModalProps {
  isOpen: boolean
  onClose: () => void
  isEmbedded?: boolean
  initialDateDebut?: string
  initialDateFin?: string
  initialFournisseur?: string
  initialChauffeur?: string
  initialReportType?: RecapReportType
}

export function useF32RecapController({
  isOpen,
  onClose,
  isEmbedded = false,
  initialDateDebut,
  initialDateFin,
  initialFournisseur = 'Centrale laitiére',
  initialChauffeur = '',
  initialReportType = 'article',
}: F32RecapReceptionsModalProps) {
  const [dateDebut, setDateDebut] = useState<string>(() =>
    toDateInputFormat(initialDateDebut || '2026-11-01')
  )
  const [dateFin, setDateFin] = useState<string>(() =>
    toDateInputFormat(initialDateFin || '2026-11-04')
  )
  const [p2DateDebut, setP2DateDebut] = useState<string>('2025-11-01')
  const [p2DateFin, setP2DateFin] = useState<string>('2025-11-04')
  const [enMoyenneJournaliere, setEnMoyenneJournaliere] = useState<boolean>(false)
  const [comparatifMode, setComparatifMode] = useState<'achats' | 'rendus'>('achats')
  const [prixVenteRegroupement, setPrixVenteRegroupement] = useState<'famille' | 'article'>('famille')
  const [anneeParMois, setAnneeParMois] = useState<number>(2026)
  const [choixParMois, setChoixParMois] = useState<ReceptionParMoisChoix>('commande')
  const [regroupementParMois, setRegroupementParMois] =
    useState<ReceptionParMoisRegroupement>('famille')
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

  const mvtColAbbr: MvtColAbbrMap = useMemo(() => {
    const slotAbbr = (slot: number, code: string, fallback: string) => {
      const fromSlot = consigneSlots.find((s) => s.t02Slot === slot || s.code === code)
      if (fromSlot?.abreviation) return fromSlot.abreviation
      const rec =
        findEmballageRecord(slot, liveEmballages) || findEmballageRecord(code, liveEmballages)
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

  const resolveEmbPanelLabel = useCallback(
    (code: string, fallback: string) => {
      const rec = findEmballageRecord(code, liveEmballages)
      return rec
        ? getEmballageAbbreviation(rec, fallback)
        : resolveEmballageDisplayAbbreviation(fallback, liveEmballages, fallback)
    },
    [liveEmballages]
  )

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

  const filteredArticlesData = useMemo(
    () => filterRecapArticles(articlesData, searchFilter, onlyWithRendus),
    [articlesData, searchFilter, onlyWithRendus]
  )

  const famillesData = useMemo(
    () => executeRecapParFamilleQuery(dbEntetes, dbDetails, filterParams),
    [dbEntetes, dbDetails, filterParams]
  )

  const filteredFamillesData = useMemo(
    () => filterRecapFamilles(famillesData, searchFilter, onlyWithRendus),
    [famillesData, searchFilter, onlyWithRendus]
  )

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
        codeFournisseur:
          journalSupplierFilter || (choixRapport === 'journal_achats' ? '' : fournisseur),
      }),
    [dbEntetes, dateDebut, dateFin, journalSupplierFilter, choixRapport, fournisseur]
  )

  const filteredJournalRows = useMemo(
    () => filterJournalAchatsRows(journalAchatsData.rows, journalSearch),
    [journalAchatsData.rows, journalSearch]
  )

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
    [
      dbEntetes,
      dbDetails,
      dateDebut,
      dateFin,
      p2DateDebut,
      p2DateFin,
      fournisseur,
      onlyNonZeroJetesEcarts,
    ]
  )

  const filteredJetesRows = useMemo(
    () => filterJetesAgenceUsineRows(jetesAgenceUsineData.rows, jetesSearch),
    [jetesAgenceUsineData.rows, jetesSearch]
  )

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
    [
      dateDebut,
      dateFin,
      p2DateDebut,
      p2DateFin,
      fournisseur,
      enMoyenneJournaliere,
      comparatifMode,
    ]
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

  const { totals: totalsArticle, globalArticlePercent } = useMemo(
    () => computeArticleRecapTotals(filteredArticlesData),
    [filteredArticlesData]
  )

  const {
    mainGammes,
    uhtGammes,
    subtotalMainGamme,
    subtotalUhtGamme,
    totalGlobalGamme,
  } = useMemo(() => computeFamilleRecapGroups(filteredFamillesData), [filteredFamillesData])

  const anomaliesRendus = useMemo(
    () =>
      computeRendusAnomalies({
        choixRapport,
        comparatifMode,
        mainGammes,
        articlesData,
        comparatifData,
        seuilAlerteRendus,
      }),
    [choixRapport, comparatifMode, mainGammes, articlesData, comparatifData, seuilAlerteRendus]
  )

  const bestMonthInfo = useMemo(
    () => computeBestReceptionMonth(receptionParMoisData.totauxMois),
    [receptionParMoisData]
  )

  const isChauffeurReport = choixRapport === 'manquants' || choixRapport === 'mvt_emballages'
  const usesStandardDates =
    choixRapport !== 'comparatif' &&
    choixRapport !== 'jetes_agence_usine' &&
    choixRapport !== 'reception_mois'

  const getReportCountBadge = useCallback(
    (id: RecapReportType): string => {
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
    },
    [
      articlesData.length,
      famillesData.length,
      etatReceptionsData.rows.length,
      anneeParMois,
      jetesAgenceUsineData.rows.length,
      mvtEmballagesData.rows.length,
      manquantsData.rows.length,
    ]
  )

  const applyPeriodShortcut = useCallback((preset: PeriodPresetId) => {
    const dates = resolvePeriodShortcutDates(preset)
    setDateDebut(dates.dateDebut)
    setDateFin(dates.dateFin)
    if (dates.p2DateDebut) setP2DateDebut(dates.p2DateDebut)
    if (dates.p2DateFin) setP2DateFin(dates.p2DateFin)
    if (dates.anneeParMois !== undefined) setAnneeParMois(dates.anneeParMois)
  }, [])

  const activePreset = detectActivePeriodPreset(dateDebut, dateFin)

  const exportPackAuditComplet = useCallback(() => {
    try {
      const wb = XLSX.utils.book_new()
      const sheets = buildPackAuditExportSheets({
        anneeParMois,
        seuilAlerteRendus,
        etatReceptionsData,
        receptionParMoisData,
        achatPrixVenteData,
        mainGammes,
        emballagesSummary,
        jetesAgenceUsineData,
      })
      for (const sheet of sheets) {
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheet.rows), sheet.sheetName)
      }
      XLSX.writeFile(
        wb,
        `SALGES_PACK_AUDIT_ACHATS_${anneeParMois}_${fournisseur.replace(/\s+/g, '_')}.xlsx`
      )
      toast.success("Pack d'Audit Complet (6 Feuilles) exporté avec succès sous Excel !")
    } catch {
      toast.error("Erreur lors de l'exportation du Pack d'Audit")
    }
  }, [
    anneeParMois,
    seuilAlerteRendus,
    etatReceptionsData,
    receptionParMoisData,
    achatPrixVenteData,
    mainGammes,
    emballagesSummary,
    jetesAgenceUsineData,
    fournisseur,
  ])

  const exportToExcel = useCallback(() => {
    try {
      const wb = XLSX.utils.book_new()
      const sheet = buildSingleReportExportSheet({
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
      })
      if (sheet) {
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheet.rows), sheet.sheetName)
      }
      XLSX.writeFile(wb, `SALGES_Controle_Rendus_${choixRapport}_${dateDebut}_au_${dateFin}.xlsx`)
      toast.success('Rapport exporté sous Excel avec succès')
    } catch {
      toast.error("Erreur lors de l'exportation Excel")
    }
  }, [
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
    dateDebut,
    dateFin,
  ])

  const handlePrint = useCallback(() => {
    if (viewState === 'form') setViewState('preview')
    setTimeout(() => window.print(), 60)
  }, [viewState])

  return {
    isOpen,
    onClose,
    isEmbedded,
    dateDebut,
    setDateDebut,
    dateFin,
    setDateFin,
    p2DateDebut,
    setP2DateDebut,
    p2DateFin,
    setP2DateFin,
    enMoyenneJournaliere,
    setEnMoyenneJournaliere,
    comparatifMode,
    setComparatifMode,
    prixVenteRegroupement,
    setPrixVenteRegroupement,
    anneeParMois,
    setAnneeParMois,
    choixParMois,
    setChoixParMois,
    regroupementParMois,
    setRegroupementParMois,
    seuilAlerteRendus,
    setSeuilAlerteRendus,
    compareWithNMinusOne,
    setCompareWithNMinusOne,
    searchFilter,
    setSearchFilter,
    onlyWithRendus,
    setOnlyWithRendus,
    journalSearch,
    setJournalSearch,
    journalSupplierFilter,
    setJournalSupplierFilter,
    showFournisseurSummary,
    setShowFournisseurSummary,
    onlyNonZeroJetesEcarts,
    setOnlyNonZeroJetesEcarts,
    jetesSearch,
    setJetesSearch,
    fournisseur,
    setFournisseur,
    chauffeur,
    setChauffeur,
    choixRapport,
    setChoixRapport,
    viewState,
    setViewState,
    loading,
    suppliersList,
    chauffeursList,
    mvtColAbbr,
    resolveEmbPanelLabel,
    articlesData,
    filteredArticlesData,
    famillesData,
    filteredFamillesData,
    emballagesSummary,
    manquantsData,
    etatReceptionsData,
    journalAchatsData,
    filteredJournalRows,
    jetesAgenceUsineData,
    filteredJetesRows,
    mvtEmballagesData,
    receptionParMoisData,
    achatPrixVenteData,
    comparatifData,
    totalsArticle,
    globalArticlePercent,
    mainGammes,
    uhtGammes,
    subtotalMainGamme,
    subtotalUhtGamme,
    totalGlobalGamme,
    anomaliesRendus,
    bestMonthInfo,
    isChauffeurReport,
    usesStandardDates,
    getReportCountBadge,
    applyPeriodShortcut,
    activePreset,
    exportPackAuditComplet,
    exportToExcel,
    handlePrint,
  }
}

export type F32RecapController = ReturnType<typeof useF32RecapController>
