'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'

import { formatDate } from '@/lib/utils'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'
import { useLanguage } from '@/lib/context/LanguageContext'
import {
  getPurchaseAgencies,
  getOtherAgencies,
  resolveDisplayAgency,
  type AgenceRecord,
} from '@/lib/user-agencies'
import {
  getVisibleEmballages,
  getAllActivePackaging,
  type EmballageRecord,
} from '@/lib/user-emballages'
import {
  getPurchaseSuppliers,
  resolveDisplaySupplier,
  type SupplierRecord,
} from '@/lib/user-suppliers'
import {
  getReceptionChauffeurs,
  resolveDisplayChauffeur,
  type ChauffeurRecord,
} from '@/lib/user-chauffeurs'
import {
  formatNCommandeAfterUpdate,
  preparationEcran2,
  navigationEnregistrement,
  MSG_RECEPTION_DEJA_VALIDEE,
  MSG_NCOMMANDE_INVALIDE,
  type ModeMajType,
  type EtatPreparation,
  type NavigationDirection,
  type T32ReceptionDetail,
  type T32ReceptionEntete,
} from '@/lib/msAccessReceptionsEngine'
import { getSharedArticlesMap, type SharedArticleRecord } from '@/lib/actions/shared-articles'
import type {
  EmballageTracking,
  PurchaseDocumentRecord,
  PurchaseLineRecord,
} from '@/app/api/achats/route'
import {
  DEFAULT_DOC_PRIX_EMBALLAGE,
  EMPTY_EMBALLAGE,
  buildActiveEmballageColumns,
  buildAllAvailableCatalogItems,
  buildAllT32Receptions,
  buildFilteredAchatsExcelRows,
  buildT32DetailsFromPurchaseLines,
  buildT32EnteteFromState,
  calcLineMontant,
  calcLineQteTotal,
  computeConsignationTotal,
  computeEmballagesTrackingFromLines,
  computeFilteredRecordsTotals,
  computePurchaseLinesSummary,
  extractDocPrixEmballage,
  filterPurchaseRecords,
  formatRefCode,
  mapF32DetailsToPurchaseLines,
  resolveDisplayEmballageName,
  resolveDocTypeFromRoute,
  resolveLineRef,
  type AchatsReportType,
  type AchatsViewMode,
  type ConsignationType,
  type DocPrixEmballage,
  type RecapModalInitialType,
} from '@/lib/achats/achats-page-utils'

type RecordWithLegacyValidation = PurchaseDocumentRecord & {
  valider?: boolean
  valid?: boolean
}

export function useAchatsController() {
  const { isAr } = useLanguage()
  const router = useRouter()
  const searchParams = useSearchParams()
  const menuNodeId = searchParams.get('node') || searchParams.get('mode') || 'abl-rec-imp'
  const channelParam = searchParams.get('channel')
  const modeParam = searchParams.get('mode')
  const fluxParam = searchParams.get('flux')
  const pdfInputRef = useRef<HTMLInputElement | null>(null)
  const achatsStatsRef = useRef<HTMLDivElement>(null)

  const [records, setRecords] = useState<PurchaseDocumentRecord[]>([])
  const [currentIndex, setCurrentIndex] = useState<number>(0)
  const [showListView, setShowListView] = useState<boolean>(menuNodeId.includes('cons'))

  // List filters
  const [selectedFournisseur, setSelectedFournisseur] = useState<string>('ALL')
  const [selectedYear, setSelectedYear] = useState<string>('ALL')
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL')
  const [filterDateDebut, setFilterDateDebut] = useState<string>('')
  const [filterDateFin, setFilterDateFin] = useState<string>('')

  // Editor & UI mode state
  const [isEditing, setIsEditing] = useState<boolean>(false)
  const [modeMaj, setModeMaj] = useState<ModeMajType>('Affichage')
  const [filterOnlyOrdered, setFilterOnlyOrdered] = useState<boolean>(false)
  const [isSaving, setIsSaving] = useState<boolean>(false)
  const [isImportingPdf, setIsImportingPdf] = useState<boolean>(false)
  const [importProgress, setImportProgress] = useState<number>(0)
  const [importProgressDetail, setImportProgressDetail] = useState<string>('')
  const [activeRowIndex, setActiveRowIndex] = useState<number>(0)
  const [viewMode, setViewMode] = useState<AchatsViewMode>('reception')
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)
  const [showEmballageSection, setShowEmballageSection] = useState<boolean>(false)

  // Master document fields
  const [docId, setDocId] = useState<string>('ACH-2026-001')
  const [docType, setDocType] = useState<PurchaseDocumentRecord['docType']>('RECEPTION_IMP')
  const [bonReception, setBonReception] = useState<string>('26/1584445')
  const [nFacture, setNFacture] = useState<string>('26/9256358')
  const [fournisseur, setFournisseur] = useState<string>('')
  const [chauffeur, setChauffeur] = useState<string>('NADOR .IHADDADENE')
  const [dateAchat, setDateAchat] = useState<string>('2026-10-30')
  const [dueDate, setDueDate] = useState<string | null>(null)
  const [circuitUsine, setCircuitUsine] = useState<string>('RM10020')

  // Hydration-safe referentials
  const [purchaseAgencies, setPurchaseAgencies] = useState<AgenceRecord[]>([])
  const [otherAgencies, setOtherAgencies] = useState<AgenceRecord[]>([])
  const [agency, setAgency] = useState<string>('')
  const [purchaseSuppliers, setPurchaseSuppliers] = useState<SupplierRecord[]>([])
  const [receptionChauffeurs, setReceptionChauffeurs] = useState<ChauffeurRecord[]>([])
  const [dynamicEmballages, setDynamicEmballages] = useState<EmballageRecord[]>([])
  const [allPackagingList, setAllPackagingList] = useState<EmballageRecord[]>([])
  const [sharedArticlesMap, setSharedArticlesMap] = useState<Record<string, SharedArticleRecord>>(
    {}
  )

  // Historical packaging prices preserved per document
  const [docPrixEmballage, setDocPrixEmballage] = useState<DocPrixEmballage>({
    ...DEFAULT_DOC_PRIX_EMBALLAGE,
  })

  // Subform lines & packaging tracking
  const [lines, setLines] = useState<PurchaseLineRecord[]>([])
  const [embRecus, setEmbRecus] = useState<EmballageTracking>({
    ...EMPTY_EMBALLAGE,
    paletteBois: 22,
  })
  const [embManque, setEmbManque] = useState<EmballageTracking>({ ...EMPTY_EMBALLAGE })
  const [consignationEmballage, setConsignationEmballage] = useState<
    Record<string, { qte: number; type: ConsignationType }>
  >({})

  // Modals & report hub state
  const [showReportModal, setShowReportModal] = useState<boolean>(false)
  const [reportType, setReportType] = useState<AchatsReportType>('E32')
  const [showReceptionParMoisModal, setShowReceptionParMoisModal] = useState<boolean>(false)
  const [showRistournesModal, setShowRistournesModal] = useState<boolean>(false)
  const [showF70Modal, setShowF70Modal] = useState<boolean>(false)
  const [showStatsDropdown, setShowStatsDropdown] = useState<boolean>(false)
  const [recapModalConfig, setRecapModalConfig] = useState<{
    isOpen: boolean
    initialType: RecapModalInitialType
  }>({ isOpen: false, initialType: 'article' })

  // Hydrate agencies, suppliers, chauffeurs
  useEffect(() => {
    const handleAgenciesUpdate = () => {
      const pAg = getPurchaseAgencies()
      const oAg = getOtherAgencies()
      setPurchaseAgencies(pAg)
      setOtherAgencies(oAg)
      setAgency((current) => {
        if (
          current &&
          pAg.some((a) => a.nom.trim().toLowerCase() === current.trim().toLowerCase())
        ) {
          return current
        }
        return pAg[0]?.nom || ''
      })
    }
    const handleSuppliersUpdate = () => {
      const pSup = getPurchaseSuppliers()
      setPurchaseSuppliers(pSup)
      setFournisseur((current) => current || pSup[0]?.nom || pSup[0]?.name || '')
    }
    const handleChauffeursUpdate = () => {
      setReceptionChauffeurs(getReceptionChauffeurs())
    }

    handleAgenciesUpdate()
    handleSuppliersUpdate()
    handleChauffeursUpdate()

    fetch('/api/sync-agencies')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.success && Array.isArray(data.agencies) && data.agencies.length > 0) {
          try {
            safeLocalStorageSetItem('salges_quick_agences', JSON.stringify(data.agencies))
          } catch {}
          handleAgenciesUpdate()
        }
      })
      .catch(() => {})

    window.addEventListener('salges_agences_updated', handleAgenciesUpdate)
    window.addEventListener('salges_depots_updated', handleAgenciesUpdate)
    window.addEventListener('salges_fournisseurs_updated', handleSuppliersUpdate)
    window.addEventListener('salges_suppliers_updated', handleSuppliersUpdate)
    window.addEventListener('salges_chauffeurs_updated', handleChauffeursUpdate)
    window.addEventListener('salges_vendeurs_updated', handleChauffeursUpdate)
    window.addEventListener('salges_users_updated', handleChauffeursUpdate)
    window.addEventListener('storage', handleAgenciesUpdate)
    window.addEventListener('storage', handleSuppliersUpdate)
    window.addEventListener('storage', handleChauffeursUpdate)
    return () => {
      window.removeEventListener('salges_agences_updated', handleAgenciesUpdate)
      window.removeEventListener('salges_depots_updated', handleAgenciesUpdate)
      window.removeEventListener('salges_fournisseurs_updated', handleSuppliersUpdate)
      window.removeEventListener('salges_suppliers_updated', handleSuppliersUpdate)
      window.removeEventListener('salges_chauffeurs_updated', handleChauffeursUpdate)
      window.removeEventListener('salges_vendeurs_updated', handleChauffeursUpdate)
      window.removeEventListener('salges_users_updated', handleChauffeursUpdate)
      window.removeEventListener('storage', handleAgenciesUpdate)
      window.removeEventListener('storage', handleSuppliersUpdate)
      window.removeEventListener('storage', handleChauffeursUpdate)
    }
  }, [])

  // Hydrate emballages
  useEffect(() => {
    const handleEmballagesUpdate = () => {
      setDynamicEmballages(getVisibleEmballages())
      setAllPackagingList(getAllActivePackaging())
    }
    handleEmballagesUpdate()

    fetch('/api/sync-emballages')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.success && Array.isArray(data.emballages) && data.emballages.length > 0) {
          try {
            safeLocalStorageSetItem('salges_quick_emballages', JSON.stringify(data.emballages))
          } catch {}
          handleEmballagesUpdate()
        }
      })
      .catch(() => {})

    window.addEventListener('salges_emballages_updated', handleEmballagesUpdate)
    window.addEventListener('storage', handleEmballagesUpdate)
    return () => {
      window.removeEventListener('salges_emballages_updated', handleEmballagesUpdate)
      window.removeEventListener('storage', handleEmballagesUpdate)
    }
  }, [])

  // Close stats dropdown on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (achatsStatsRef.current && !achatsStatsRef.current.contains(e.target as Node)) {
        setShowStatsDropdown(false)
      }
    }
    if (showStatsDropdown) {
      document.addEventListener('mousedown', handleOutside)
      return () => document.removeEventListener('mousedown', handleOutside)
    }
  }, [showStatsDropdown])

  // Route & query parameter mode synchronization
  useEffect(() => {
    if (
      menuNodeId === 'afact-rapprochement' ||
      modeParam === 'rapprochement' ||
      searchParams.get('tab') === 'rapprochement'
    ) {
      setViewMode('rapprochement')
    } else if (menuNodeId === 'afact-gen' || modeParam === 'rendus' || modeParam === 'facturation') {
      setViewMode('rendus')
    } else {
      setViewMode('reception')
    }

    const modalParam =
      searchParams.get('modal') ||
      searchParams.get('view') ||
      searchParams.get('type') ||
      searchParams.get('tab')
    if (modalParam === 'situation_matiere' || modalParam === 'f45') {
      router.replace('/admin/inventory?mode=situation_matiere')
    } else if (modalParam === 'redressement' || modalParam === 'f47') {
      router.replace('/admin/inventory?mode=redressement')
    } else if (modalParam === 'frigo' || modalParam === 'h15') {
      router.replace('/admin/inventory?mode=frigo')
    } else if (modalParam === 'abimes' || modalParam === 'f46') {
      router.replace('/admin/inventory?mode=abimes')
    } else if (
      modalParam === 'ristournes' ||
      searchParams.get('tab') === 'ristournes' ||
      searchParams.get('report') === 'ristournes'
    ) {
      setShowRistournesModal(true)
    } else if (
      modalParam === 'f70' ||
      modalParam === 'comparatif_obj' ||
      searchParams.get('tab') === 'f70'
    ) {
      setShowF70Modal(true)
    }
  }, [searchParams, router, menuNodeId, modeParam])

  useEffect(() => {
    setShowListView(menuNodeId.includes('cons') || modeParam === 'consultations')
    if (menuNodeId.includes('mod') || modeParam === 'modifications') {
      setIsEditing(true)
      setModeMaj('Modification')
    }
    setDocType(resolveDocTypeFromRoute(menuNodeId, channelParam, modeParam))
  }, [menuNodeId, channelParam, modeParam])

  // Load a record into the editor form
  const loadRecordIntoForm = useCallback(
    (rec: PurchaseDocumentRecord, sMap?: Record<string, SharedArticleRecord>) => {
      const map = sMap || sharedArticlesMap
      setDocId(rec.id)
      setDocType(rec.docType)
      setBonReception(rec.bonReception)
      setNFacture(rec.nFacture)
      setFournisseur(resolveDisplaySupplier(rec.fournisseur))
      setChauffeur(resolveDisplayChauffeur(rec.chauffeur))
      setDateAchat(rec.dateAchat)
      setDueDate(rec.due_date || null)

      const purchaseAgs = getPurchaseAgencies()
      const resolved = resolveDisplayAgency(rec.agency)
      const validAgency = purchaseAgs.some((a) => a.nom.toLowerCase() === resolved.toLowerCase())
        ? resolved
        : purchaseAgs[0]?.nom || resolved
      setAgency(validAgency)

      const hydratedLines = (rec.lines || []).map((l) => {
        const r = resolveLineRef(l, map)
        return { ...l, ref: r, codeFrns: r }
      })
      setLines(hydratedLines)
      setEmbRecus(
        rec.embRecus
          ? { ...rec.embRecus, paletteBois: rec.embRecus.paletteBois ?? 22 }
          : { ...EMPTY_EMBALLAGE }
      )
      setEmbManque(rec.embManque || { ...EMPTY_EMBALLAGE })
      setDocPrixEmballage(extractDocPrixEmballage(rec))
      setCircuitUsine('RM10020')
      setActiveRowIndex(0)
    },
    [sharedArticlesMap]
  )

  // Initial load of /api/achats and shared articles catalog
  useEffect(() => {
    Promise.all([
      fetch('/api/achats')
        .then((r) => r.json())
        .catch(() => ({ records: [] })),
      getSharedArticlesMap().catch(() => ({})),
    ])
      .then(([data, sharedMap]) => {
        if (sharedMap && Object.keys(sharedMap).length > 0) {
          setSharedArticlesMap(sharedMap)
        }
        if (Array.isArray(data.records) && data.records.length > 0) {
          const hydratedRecords = data.records.map((r: PurchaseDocumentRecord) => ({
            ...r,
            lines: (r.lines || []).map((l) => {
              const ref = resolveLineRef(l, sharedMap)
              return { ...l, ref, codeFrns: ref }
            }),
          }))
          setRecords(hydratedRecords)
          setCurrentIndex(0)
          loadRecordIntoForm(hydratedRecords[0], sharedMap)
        }
      })
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Derived memos
  const resolveDisplayEmballage = useCallback(
    (lineEmb: string | undefined) => resolveDisplayEmballageName(lineEmb, allPackagingList),
    [allPackagingList]
  )

  const activeEmballageColumns = useMemo(() => {
    const sourceList = dynamicEmballages.length > 0 ? dynamicEmballages : getVisibleEmballages()
    return buildActiveEmballageColumns(sourceList, docPrixEmballage)
  }, [dynamicEmballages, docPrixEmballage])

  const allAvailableCatalogItems = useMemo(
    () => buildAllAvailableCatalogItems(sharedArticlesMap, records),
    [sharedArticlesMap, records]
  )

  const availableFournisseurs = useMemo(() => {
    const set = new Set<string>()
    for (const s of purchaseSuppliers) {
      const name = (s.nom || s.name || '').trim()
      if (name) set.add(name)
    }
    for (const r of records) {
      if (r.fournisseur && r.fournisseur.trim()) {
        set.add(resolveDisplaySupplier(r.fournisseur.trim()))
      }
    }
    return Array.from(set).sort()
  }, [purchaseSuppliers, records])

  const availableYears = useMemo(() => {
    const set = new Set<string>()
    for (const r of records) {
      if (r.dateAchat) {
        const y = r.dateAchat.split('-')[0]
        if (y && y.length === 4) set.add(y)
      }
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a))
  }, [records])

  const availableMonths = useMemo(() => {
    const set = new Set<string>()
    for (const r of records) {
      if (r.dateAchat) {
        const parts = r.dateAchat.split('-')
        if (parts[1]) set.add(parts[1])
      }
    }
    return Array.from(set).sort()
  }, [records])

  const filteredRecords = useMemo(
    () =>
      filterPurchaseRecords(records, {
        selectedFournisseur,
        selectedYear,
        selectedMonth,
        filterDateDebut,
        filterDateFin,
      }),
    [records, selectedFournisseur, selectedYear, selectedMonth, filterDateDebut, filterDateFin]
  )

  const filteredTotals = useMemo(
    () => computeFilteredRecordsTotals(filteredRecords),
    [filteredRecords]
  )

  const summaryTotals = useMemo(() => computePurchaseLinesSummary(lines), [lines])

  const consignationTotal = useMemo(
    () => computeConsignationTotal(consignationEmballage, docPrixEmballage, dynamicEmballages),
    [consignationEmballage, docPrixEmballage, dynamicEmballages]
  )

  const displayedLines = useMemo(() => {
    if (!filterOnlyOrdered) {
      return lines.map((line, originalIndex) => ({ line, originalIndex }))
    }
    return lines
      .map((line, originalIndex) => ({ line, originalIndex }))
      .filter(({ line }) => (Number(line.qteEmb) || 0) + (Number(line.manque) || 0) !== 0)
  }, [lines, filterOnlyOrdered])

  const currentT32Entete = useMemo(
    () =>
      buildT32EnteteFromState({
        bonReception,
        fournisseur,
        dateAchat,
        chauffeur,
        nFacture,
        embRecus,
        embManque,
        summaryTotals,
        docPrixEmballage,
      }),
    [
      bonReception,
      fournisseur,
      dateAchat,
      chauffeur,
      nFacture,
      embRecus,
      embManque,
      summaryTotals,
      docPrixEmballage,
    ]
  )

  const currentT32Details = useMemo(
    () => buildT32DetailsFromPurchaseLines(lines, bonReception),
    [lines, bonReception]
  )

  const allT32Receptions = useMemo(() => buildAllT32Receptions(records), [records])

  // ================= HANDLERS =================
  const handleResetFilters = useCallback(() => {
    setSelectedFournisseur('ALL')
    setSelectedYear('ALL')
    setSelectedMonth('ALL')
    setFilterDateDebut('')
    setFilterDateFin('')
  }, [])

  const exportFilteredRecordsToExcel = useCallback(() => {
    try {
      if (!filteredRecords || filteredRecords.length === 0) {
        toast.error('Aucun document à exporter pour les filtres actuels.')
        return
      }
      const rows = buildFilteredAchatsExcelRows(
        filteredRecords,
        filteredTotals,
        resolveDisplaySupplier,
        resolveDisplayChauffeur,
        formatDate
      )
      const wb = XLSX.utils.book_new()
      const ws = XLSX.utils.json_to_sheet(rows)
      XLSX.utils.book_append_sheet(wb, ws, 'Receptions_Achats')
      const suffix =
        filterDateDebut && filterDateFin ? `_${filterDateDebut}_au_${filterDateFin}` : ''
      XLSX.writeFile(wb, `SALGES_Receptions_Filtrees${suffix}.xlsx`)
      toast.success(`${filteredRecords.length} document(s) exporté(s) sous Excel avec succès !`)
    } catch (err) {
      console.error('Erreur export Excel:', err)
      toast.error("Erreur lors de l'exportation Excel")
    }
  }, [filteredRecords, filteredTotals, filterDateDebut, filterDateFin])

  const handleBonReceptionBlur = useCallback(() => {
    if (bonReception) {
      setBonReception(formatNCommandeAfterUpdate(bonReception))
    }
  }, [bonReception])

  const handleCalculerEmballage = useCallback(() => {
    setIsEditing(true)
    const computed = computeEmballagesTrackingFromLines(
      lines,
      dynamicEmballages,
      embRecus,
      embManque
    )
    setEmbRecus(computed.embRecus)
    setEmbManque(computed.embManque)
    setConsignationEmballage(computed.consignationEmballage)
    setStatusBanner({
      type: 'success',
      text: 'Calcul des emballages effectué avec succès',
    })
  }, [lines, dynamicEmballages, embRecus, embManque])

  const handleUpdateLine = useCallback(
    (idx: number, field: keyof PurchaseLineRecord, value: string | number) => {
      setLines((prev) => {
        const updated = [...prev]
        const currentLine: PurchaseLineRecord = { ...updated[idx] }

        if (field === 'articleName' || field === 'articleCode' || field === 'ref') {
          const valStr = String(value || '').trim()
          const found = allAvailableCatalogItems.find((item) =>
            field === 'articleName'
              ? item.designation === value
              : (item.refUsine && item.refUsine.toLowerCase() === valStr.toLowerCase()) ||
                item.codeInterne === valStr ||
                item.designation.toLowerCase() === valStr.toLowerCase()
          )
          if (found) {
            currentLine.articleCode = found.codeInterne
            currentLine.ref = formatRefCode(found.refUsine)
            currentLine.codeFrns = currentLine.ref
            currentLine.articleName = found.designation
            if (found.puBrut) currentLine.prixUnitaire = found.puBrut

            let resolvedEmballageName: string = found.emballageAccess || 'Pack'
            if (resolvedEmballageName === 'PALETTE EN BOIS') {
              resolvedEmballageName = 'Pack'
            } else {
              const matchDynamic = dynamicEmballages.find(
                (e) =>
                  e.code === found.codeEmballage ||
                  e.nom.trim().toUpperCase() === resolvedEmballageName.toUpperCase() ||
                  (e.slotIndex === 3 &&
                    (resolvedEmballageName.startsWith('C.PLF') || found.codeEmballage === '250')) ||
                  (e.slotIndex === 1 &&
                    (resolvedEmballageName === 'CASIER 24' || found.codeEmballage === '100')) ||
                  (e.slotIndex === 2 &&
                    (resolvedEmballageName === 'D40 HAUT' || found.codeEmballage === '200')) ||
                  (e.slotIndex === 4 &&
                    (resolvedEmballageName === 'Casier Tetra' || found.codeEmballage === '251')) ||
                  (e.slotIndex === 7 &&
                    (resolvedEmballageName === 'C. A LAIT' || found.codeEmballage === '335'))
              )
              if (matchDynamic) {
                resolvedEmballageName = matchDynamic.nom
              }
            }
            currentLine.emballage = resolvedEmballageName
            currentLine.uniteEmb = found.uniteEmb
          } else if (field === 'ref') {
            const formatted = formatRefCode(valStr)
            currentLine.ref = formatted
            currentLine.codeFrns = formatted
          } else if (field === 'articleName') {
            currentLine.articleName = String(value)
          } else if (field === 'articleCode') {
            currentLine.articleCode = String(value)
          }
        } else if (field === 'emballage') {
          currentLine.emballage = String(value)
        } else if (field === 'prixUnitaire') {
          currentLine.prixUnitaire = Number(value) || 0
        } else if (field === 'qteEmb') {
          currentLine.qteEmb = Number(value) || 0
        } else if (field === 'manque') {
          currentLine.manque = Number(value) || 0
        } else if (field === 'uniteEmb') {
          currentLine.uniteEmb = Number(value) || 1
        } else if (field === 'remise') {
          currentLine.remise = Number(value) || 0
        }

        currentLine.qteTotal = calcLineQteTotal(currentLine)
        currentLine.montant = Number(calcLineMontant(currentLine).toFixed(2))
        updated[idx] = currentLine
        return updated
      })
    },
    [allAvailableCatalogItems, dynamicEmballages]
  )

  const handleAddLine = useCallback(() => {
    setIsEditing(true)
    const nextLine: PurchaseLineRecord = {
      id: `L-${Date.now()}`,
      articleCode: '',
      ref: '',
      codeFrns: '',
      articleName: '',
      prixUnitaire: 0,
      emballage: 'Pack',
      qteEmb: 0,
      manque: 0,
      uniteEmb: 1,
      qteTotal: 0,
      remise: 0,
      montant: 0,
    }
    setLines((prev) => {
      setActiveRowIndex(prev.length)
      return [...prev, nextLine]
    })
  }, [])

  const handleDeleteLine = useCallback(
    (idx: number) => {
      if (!isEditing) return
      setLines((prev) => {
        const updated = prev.filter((_, i) => i !== idx)
        setActiveRowIndex((cur) => (cur >= updated.length ? Math.max(0, updated.length - 1) : cur))
        return updated
      })
    },
    [isEditing]
  )

  const handleMoveLine = useCallback(
    (direction: 'up' | 'down') => {
      if (!isEditing || lines.length < 2) return
      const targetIdx = direction === 'up' ? activeRowIndex - 1 : activeRowIndex + 1
      if (targetIdx < 0 || targetIdx >= lines.length) return
      setLines((prev) => {
        const copy = [...prev]
        const temp = copy[activeRowIndex]
        copy[activeRowIndex] = copy[targetIdx]
        copy[targetIdx] = temp
        return copy
      })
      setActiveRowIndex(targetIdx)
    },
    [isEditing, lines.length, activeRowIndex]
  )

  const handleRowEnterKey = useCallback(
    (originalIndex: number) => {
      if (originalIndex < lines.length - 1) {
        setActiveRowIndex(originalIndex + 1)
      } else if (isEditing) {
        handleAddLine()
      }
    },
    [lines.length, isEditing, handleAddLine]
  )

  const handleNewDocument = useCallback(() => {
    setIsEditing(true)
    setStatusBanner(null)
    setDocId(`ACH-${Date.now()}`)
    setBonReception(`26/${Math.floor(1000000 + Math.random() * 9000000)}`)
    setNFacture('')
    setDateAchat(new Date().toISOString().split('T')[0])
    setLines([
      {
        id: `L-${Date.now()}`,
        articleCode: '1040',
        ref: 'C1192',
        codeFrns: 'C1192',
        articleName: 'LAIT UHT ENTIER SALIM 1L SQUAR',
        prixUnitaire: 10.1,
        emballage: 'Pack',
        qteEmb: 0,
        manque: 0,
        uniteEmb: 6,
        qteTotal: 0,
        remise: 0,
        montant: 0,
      },
    ])
    setEmbRecus({ ...EMPTY_EMBALLAGE })
    setEmbManque({ ...EMPTY_EMBALLAGE })

    // Only on new document creation: snapshot current live packaging reference prices
    const liveEmbs = getVisibleEmballages()
    setDocPrixEmballage({
      prix1: liveEmbs.find((e) => e.slotIndex === 1)?.prix ?? DEFAULT_DOC_PRIX_EMBALLAGE.prix1,
      prix2: liveEmbs.find((e) => e.slotIndex === 2)?.prix ?? DEFAULT_DOC_PRIX_EMBALLAGE.prix2,
      prix3: liveEmbs.find((e) => e.slotIndex === 3)?.prix ?? DEFAULT_DOC_PRIX_EMBALLAGE.prix3,
      prix4: liveEmbs.find((e) => e.slotIndex === 4)?.prix ?? DEFAULT_DOC_PRIX_EMBALLAGE.prix4,
      prix5: liveEmbs.find((e) => e.slotIndex === 5)?.prix ?? DEFAULT_DOC_PRIX_EMBALLAGE.prix5,
      prix6: liveEmbs.find((e) => e.slotIndex === 6)?.prix ?? DEFAULT_DOC_PRIX_EMBALLAGE.prix6,
      prix7: liveEmbs.find((e) => e.slotIndex === 7)?.prix ?? DEFAULT_DOC_PRIX_EMBALLAGE.prix7,
    })
  }, [])

  const handleValidateDocument = useCallback(async () => {
    setIsSaving(true)
    setStatusBanner(null)
    try {
      const response = await fetch('/api/achats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: docId,
          docType,
          bonReception,
          nFacture,
          fournisseur,
          chauffeur,
          dateAchat,
          dueDate,
          agency,
          lines,
          embRecus,
          embManque,
          prixEmballage: docPrixEmballage,
        }),
      })
      const data = await response.json()
      if (!response.ok) {
        setStatusBanner({
          type: 'error',
          text: data.error || (isAr ? 'تعذر حفظ الوثيقة' : "Impossible d'enregistrer le document"),
        })
      } else {
        const updatedList = data.records || []
        setRecords(updatedList)
        const activeIdx = Math.min(currentIndex, Math.max(0, updatedList.length - 1))
        setCurrentIndex(activeIdx)
        if (updatedList[activeIdx]) {
          loadRecordIntoForm(updatedList[activeIdx])
        }
        setIsEditing(false)
        setModeMaj('Affichage')
        setStatusBanner({
          type: 'success',
          text: isAr
            ? `تم حفظ وتثبيت وصل الشراء رقم ${bonReception} (فاتورة ${nFacture}) وتحديث مخزون المستودع بنجاح ✓`
            : `Bon d'achat N° ${bonReception} (Facture ${nFacture}) enregistré et stock entrepôt mis à jour ✓`,
        })
      }
    } catch {
      setStatusBanner({
        type: 'error',
        text: isAr ? 'خطأ في الاتصال بالخادم' : 'Erreur de connexion au serveur',
      })
    } finally {
      setIsSaving(false)
    }
  }, [
    docId,
    docType,
    bonReception,
    nFacture,
    fournisseur,
    chauffeur,
    dateAchat,
    dueDate,
    agency,
    lines,
    embRecus,
    embManque,
    docPrixEmballage,
    isAr,
    currentIndex,
    loadRecordIntoForm,
  ])

  const applyPreparationEcran2 = useCallback(
    (etat: EtatPreparation) => {
      const result = preparationEcran2(etat, records.length, currentIndex)
      setModeMaj(result.modeMaj)
      setIsEditing(result.isEditing)

      if (result.warningMessage) {
        setStatusBanner({ type: 'error', text: result.warningMessage })
        toast.warning(result.warningMessage)
      }

      if (etat === 'Ajouter') {
        handleNewDocument()
      } else if (etat === 'Annuler') {
        if (records[currentIndex]) {
          loadRecordIntoForm(records[currentIndex])
        }
      }
    },
    [records, currentIndex, handleNewDocument, loadRecordIntoForm]
  )

  // VBA PageUp/PageDown disable
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'PageUp' || e.key === 'PageDown') {
        e.preventDefault()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // Keyboard shortcuts: Ctrl+S / F10 save, Escape cancel
  useEffect(() => {
    const handleGlobalShortcuts = (e: KeyboardEvent) => {
      if ((e.ctrlKey && e.key.toLowerCase() === 's') || e.key === 'F10') {
        e.preventDefault()
        if (isEditing) {
          applyPreparationEcran2('Valider')
        }
      }
      if (e.key === 'Escape' && isEditing) {
        e.preventDefault()
        applyPreparationEcran2('Annuler')
      }
    }
    window.addEventListener('keydown', handleGlobalShortcuts)
    return () => window.removeEventListener('keydown', handleGlobalShortcuts)
  }, [isEditing, applyPreparationEcran2])

  const handleModifierClick = useCallback(() => {
    const currentRec = records[currentIndex] as RecordWithLegacyValidation | undefined
    if (currentRec && (currentRec.valider === true || currentRec.valid === true)) {
      toast.warning(MSG_RECEPTION_DEJA_VALIDEE)
      setStatusBanner({ type: 'error', text: MSG_RECEPTION_DEJA_VALIDEE })
      return
    }
    applyPreparationEcran2('Modifier')
  }, [records, currentIndex, applyPreparationEcran2])

  const handleValiderClick = useCallback(() => {
    if (!bonReception || String(bonReception).trim() === '') {
      toast.warning(MSG_NCOMMANDE_INVALIDE)
      setStatusBanner({ type: 'error', text: MSG_NCOMMANDE_INVALIDE })
      return
    }
    void handleValidateDocument()
  }, [bonReception, handleValidateDocument])

  const navigateRecord = useCallback(
    (targetIdx: number) => {
      if (records.length === 0) return
      const clamped = Math.max(0, Math.min(records.length - 1, targetIdx))
      setCurrentIndex(clamped)
      setIsEditing(false)
      setModeMaj('Affichage')
      loadRecordIntoForm(records[clamped])
    },
    [records, loadRecordIntoForm]
  )

  const handleNavigation = useCallback(
    (direction: NavigationDirection) => {
      if (isEditing) return
      const newIdx = navigationEnregistrement(currentIndex, records.length, direction)
      navigateRecord(newIdx)
    },
    [isEditing, currentIndex, records.length, navigateRecord]
  )

  const handleOpenRecordFromList = useCallback(
    (rec: PurchaseDocumentRecord) => {
      const originalIdx = records.findIndex((r) => r.id === rec.id)
      setCurrentIndex(originalIdx !== -1 ? originalIdx : 0)
      loadRecordIntoForm(rec)
      setShowListView(false)
    },
    [records, loadRecordIntoForm]
  )

  const handleOpenInvoiceInF32 = useCallback(
    (factureFormatee: string) => {
      const found = allT32Receptions.find(
        (r) => r.NFACTURE.includes(factureFormatee) || r.NCommande === factureFormatee
      )
      if (found) {
        setDocId(found.NCommande)
        setBonReception(found.NCommande)
        setNFacture(found.NFACTURE)
        setDateAchat(found.Datecommande)
        setFournisseur(found.Codefournisseur)
      } else {
        setNFacture(factureFormatee)
      }
      setViewMode('rendus')
      toast.info(`Facture ${factureFormatee} ouverte dans Rendus & Facturation`)
    },
    [allT32Receptions]
  )

  const handleChangeRendusEntete = useCallback((updated: T32ReceptionEntete) => {
    setBonReception(updated.NCommande)
    setNFacture(updated.NFACTURE)
    setFournisseur(updated.Codefournisseur)
    setDateAchat(updated.Datecommande)
    setEmbRecus({
      casier24: updated.QteEmballage1,
      d40Haut: updated.QteEmballage2,
      cPlf: updated.QteEmballage3,
      casierTetra: updated.QteEmballage4,
      paletteBois: updated.QteEmballage5,
      cALait: updated.QteEmballage7,
    })
  }, [])

  const handleChangeRendusDetails = useCallback(
    (updated: T32ReceptionDetail[]) => {
      setLines(mapF32DetailsToPurchaseLines(updated, dynamicEmballages))
    },
    [dynamicEmballages]
  )

  const handlePdfImportChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const fileList = e.target.files
      if (!fileList || fileList.length === 0) return

      setIsImportingPdf(true)
      setImportProgress(10)
      setImportProgressDetail(isAr ? 'تحليل ملفات PDF...' : 'Analyse des fichiers PDF...')
      setStatusBanner(null)

      const progressTimer = setInterval(() => {
        setImportProgress((prev) => (prev < 30 ? prev + 5 : prev))
      }, 250)

      try {
        const formData = new FormData()
        Array.from(fileList).forEach((file) => {
          formData.append('files', file)
        })

        const res = await fetch('/api/achats/parse-pdf', {
          method: 'POST',
          body: formData,
        })
        const data = await res.json()
        clearInterval(progressTimer)

        if (!res.ok || (!data.parsed && (!data.parsedList || data.parsedList.length === 0))) {
          setImportProgress(0)
          setImportProgressDetail('')
          setStatusBanner({
            type: 'error',
            text:
              data.error ||
              (isAr
                ? 'تعذر تحليل ملفات الـ PDF المرفقة'
                : "Impossible d'analyser les fichiers PDF joints"),
          })
        } else {
          const parsedList =
            Array.isArray(data.parsedList) && data.parsedList.length > 0
              ? data.parsedList
              : data.parsed
              ? [data.parsed]
              : []

          if (parsedList.length === 0) {
            setImportProgress(0)
            setImportProgressDetail('')
            setStatusBanner({
              type: 'error',
              text: isAr
                ? 'لم يتم العثور على أي بيانات فواتير صالحة في ملفات PDF المحددة'
                : 'Aucune donnée de facture valide trouvée dans les PDF sélectionnés',
            })
            return
          }

          let savedCount = 0
          let updatedCount = 0
          const batchTime = Date.now()

          for (let i = 0; i < parsedList.length; i++) {
            const currentPct = Math.min(95, Math.round(30 + ((i + 1) / parsedList.length) * 60))
            setImportProgress(currentPct)
            setImportProgressDetail(
              isAr
                ? `معالجة ${i + 1} من ${parsedList.length}`
                : `Traitement ${i + 1} sur ${parsedList.length}`
            )

            const p = parsedList[i]
            try {
              const postRes = await fetch('/api/achats', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  id: `ACH-${batchTime}-${i}-${Math.random().toString(36).substring(2, 6)}`,
                  docType: 'RECEPTION_IMP',
                  bonReception: p.bonReception,
                  nFacture: p.nFacture,
                  fournisseur: p.fournisseur || resolveDisplaySupplier('') || '',
                  chauffeur: p.chauffeur || 'NADOR .IHADDADENE',
                  dateAchat: p.dateAchat || new Date().toISOString().split('T')[0],
                  agency: 'DEPOT',
                  lines: p.lines || [],
                  embRecus: p.embRecus || { ...EMPTY_EMBALLAGE, paletteBois: 22 },
                  embManque: p.embManque || { ...EMPTY_EMBALLAGE },
                }),
              })
              const postData = await postRes.json()
              if (postData.updated) {
                updatedCount++
              } else if (postRes.ok) {
                savedCount++
              }
            } catch (err) {
              console.error('Error importing purchase invoice:', err)
            }
          }

          setImportProgress(98)
          setImportProgressDetail(
            isAr ? 'تحديث القوائم والمخزون...' : 'Mise à jour des listes et du stock...'
          )

          const refetchRes = await fetch('/api/achats')
          const refetchData = await refetchRes.json()
          if (Array.isArray(refetchData.records)) {
            setRecords(refetchData.records)
            setCurrentIndex(0)
            if (refetchData.records.length > 0) {
              loadRecordIntoForm(refetchData.records[0])
            }
          }

          setImportProgress(100)
          setImportProgressDetail(isAr ? 'اكتمل 100%' : 'Terminé 100%')
          setShowListView(true)
          setIsEditing(false)

          if (savedCount > 0 && updatedCount > 0) {
            setStatusBanner({
              type: 'success',
              text: isAr
                ? `تم استيراد ${savedCount} سجل جديد وتعديل/تحديث ${updatedCount} سجل محمل مسبقاً بنجاح ✓ مع إدراج الأصناف الجديدة تلقائياً في جدول المواد!`
                : `${savedCount} nouveau(x) document(s) importé(s) et ${updatedCount} document(s) mis à jour ✓ avec ajout automatique des nouveaux articles !`,
            })
          } else if (updatedCount > 0) {
            setStatusBanner({
              type: 'success',
              text: isAr
                ? `تم تعديل وتحديث ${updatedCount} فاتورة/وصل محمل مسبقاً بنجاح ✓ وفق بيانات الـ PDF وإدراج أي مواد جديدة.`
                : `${updatedCount} facture(s)/bon(s) mis à jour avec succès ✓ selon les données PDF.`,
            })
          } else if (savedCount > 0) {
            setStatusBanner({
              type: 'success',
              text: isAr
                ? `تم استيراد وتثبيت ${savedCount} فاتورة/وصل شراء بنجاح ✓ وتم تحديث المخزون وقائمة السجلات تلقائياً.`
                : `${savedCount} facture(s)/bon(s) importé(s) et validé(s) ✓ Stock et liste mis à jour.`,
            })
          } else {
            setStatusBanner({
              type: 'error',
              text: isAr
                ? 'تعذر حفظ أو تعديل السجلات من ملفات PDF المحددة.'
                : "Impossible d'enregistrer ou modifier les documents depuis les PDF sélectionnés.",
            })
          }
        }
      } catch {
        clearInterval(progressTimer)
        setImportProgress(0)
        setImportProgressDetail('')
        setStatusBanner({
          type: 'error',
          text: isAr
            ? 'حدث خطأ أثناء قراءة ملفات PDF المرفقة'
            : 'Erreur lors de la lecture des fichiers PDF joints',
        })
      } finally {
        setTimeout(() => {
          setIsImportingPdf(false)
          setImportProgress(0)
          setImportProgressDetail('')
        }, 1500)
        if (pdfInputRef.current) pdfInputRef.current.value = ''
      }
    },
    [isAr, loadRecordIntoForm]
  )

  return {
    isAr,
    fluxParam,
    pdfInputRef,
    achatsStatsRef,
    // Records & mode
    records,
    currentIndex,
    showListView,
    setShowListView,
    isEditing,
    setIsEditing,
    modeMaj,
    filterOnlyOrdered,
    setFilterOnlyOrdered,
    isSaving,
    isImportingPdf,
    importProgress,
    importProgressDetail,
    activeRowIndex,
    setActiveRowIndex,
    viewMode,
    setViewMode,
    statusBanner,
    setStatusBanner,
    showEmballageSection,
    setShowEmballageSection,
    // Filters
    selectedFournisseur,
    setSelectedFournisseur,
    selectedYear,
    setSelectedYear,
    selectedMonth,
    setSelectedMonth,
    filterDateDebut,
    setFilterDateDebut,
    filterDateFin,
    setFilterDateFin,
    availableFournisseurs,
    availableYears,
    availableMonths,
    filteredRecords,
    filteredTotals,
    handleResetFilters,
    exportFilteredRecordsToExcel,
    // Master document fields
    docId,
    docType,
    setDocType,
    bonReception,
    setBonReception,
    nFacture,
    setNFacture,
    fournisseur,
    setFournisseur,
    chauffeur,
    setChauffeur,
    dateAchat,
    setDateAchat,
    dueDate,
    setDueDate,
    agency,
    setAgency,
    circuitUsine,
    // Referentials
    purchaseAgencies,
    otherAgencies,
    purchaseSuppliers,
    receptionChauffeurs,
    dynamicEmballages,
    allPackagingList,
    sharedArticlesMap,
    allAvailableCatalogItems,
    activeEmballageColumns,
    resolveDisplayEmballage,
    // Lines & packaging
    lines,
    displayedLines,
    embRecus,
    setEmbRecus,
    embManque,
    setEmbManque,
    summaryTotals,
    consignationTotal,
    currentT32Entete,
    currentT32Details,
    allT32Receptions,
    // Modals
    showReportModal,
    setShowReportModal,
    reportType,
    setReportType,
    showReceptionParMoisModal,
    setShowReceptionParMoisModal,
    showRistournesModal,
    setShowRistournesModal,
    showF70Modal,
    setShowF70Modal,
    showStatsDropdown,
    setShowStatsDropdown,
    recapModalConfig,
    setRecapModalConfig,
    // Handlers
    handleBonReceptionBlur,
    handleCalculerEmballage,
    handleUpdateLine,
    handleAddLine,
    handleDeleteLine,
    handleMoveLine,
    handleRowEnterKey,
    applyPreparationEcran2,
    handleModifierClick,
    handleValiderClick,
    handleNavigation,
    handleOpenRecordFromList,
    handleOpenInvoiceInF32,
    handleChangeRendusEntete,
    handleChangeRendusDetails,
    handlePdfImportChange,
  }
}
