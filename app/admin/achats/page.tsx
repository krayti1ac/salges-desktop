'use client'

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { formatAmount, formatDate } from '@/lib/utils'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'
import { useLanguage } from '@/lib/context/LanguageContext'
import ModeSaisieListeToggle from '@/components/admin/ModeSaisieListeToggle'
import {
  ALL_SALGES_AGENCIES,
  getAllReceptionDepots,
  DEFAULT_RECEPTION_DEPOTS,
  getAgenciesTable,
  getReceptionAgencies,
  getPurchaseAgencies,
  isAgencyForPurchases,
  getOtherAgencies,
  getAllSystemAgencies,
  resolveDisplayAgency,
  type AgenceRecord,
} from '@/lib/user-agencies'
import {
  getVisibleEmballages,
  getAllActivePackaging,
  getEmballageAbbreviation,
  resolveEmballageDisplayAbbreviation,
  type EmballageRecord,
} from '@/lib/user-emballages'
import {
  getPurchaseSuppliers,
  getSuppliersList,
  resolveDisplaySupplier,
  type SupplierRecord,
} from '@/lib/user-suppliers'
import {
  getReceptionChauffeurs,
  getChauffeursList,
  resolveDisplayChauffeur,
  type ChauffeurRecord,
} from '@/lib/user-chauffeurs'
import { DANONE_SUPPLIER_CATALOG } from '@/lib/danone-supplier-catalog'
import {
  auditDanoneDiscrepancies,
  buildDanoneDiscrepancyTelegramPayload,
} from '@/lib/danoneDiscrepancyEngine'
import { triggerTelegramSmartAlert } from '@/lib/smart-alerts'
import {
  calculerEmballageAccess,
  formatNCommandeAfterUpdate,
  type T32ReceptionEntete,
  type T32ReceptionDetail,
  preparationEcran2,
  navigationEnregistrement,
  type ModeMajType,
  type EtatPreparation,
  type NavigationDirection,
  MSG_RECEPTION_DEJA_VALIDEE,
  MSG_NCOMMANDE_INVALIDE,
  rechDom,
} from '@/lib/msAccessReceptionsEngine'
import F32RendusAgenceView from '@/components/achats/F32RendusAgenceView'
import DanoneSuiviRapprochementView from '@/components/achats/DanoneSuiviRapprochementView'
import F32RecapReceptionsModal from '@/components/achats/F32RecapReceptionsModal'
import F32ReceptionParMoisModal from '@/components/achats/F32ReceptionParMoisModal'
import F32RecapRistournesAccessForm from '@/components/achats/F32RecapRistournesAccessForm'
import F70ComparatifObjAchatAgenceAccessForm from '@/components/admin/F70ComparatifObjAchatAgenceAccessForm'
import { downloadSalgesBackup } from '@/lib/master-dropdowns'
import {
  Filter,
  Plus,
  Trash2,
  Edit3,
  Save,
  X,
  Printer,
  ArrowLeft,
  BarChart3,
  ChevronDown,
  ChevronFirst,
  ChevronLeft,
  ChevronRight,
  ChevronLast,
  Calculator,
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertCircle,
  Search,
  Package,
  Truck,
  Calendar,
  Building2,
  User,
  Hash,
  ArrowUp,
  ArrowDown,
  Layers,
  Eye,
  Check,
  Scale,
  Boxes,
  RefreshCw,
  ArrowUpRight,
  Warehouse,
  FileBarChart2,
  TrendingDown,
  FileSpreadsheet,
  Snowflake,
  PackageX,
  Target,
  Clock,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { getSharedArticlesMap, type SharedArticleRecord } from '@/lib/actions/shared-articles'
import type {
  EmballageTracking,
  PurchaseDocumentRecord,
  PurchaseLineRecord,
} from '@/app/api/achats/route'

function formatRefCode(val?: string): string {
  if (!val) return ''
  const trimmed = val.trim()
  if (/^\d{4,5}$/.test(trimmed)) {
    return `C${trimmed}`
  }
  return trimmed
}

function resolveLineRef(
  line?: PurchaseLineRecord,
  sharedMap?: Record<string, SharedArticleRecord>
): string {
  if (!line) return ''
  const direct = line.ref?.trim() || line.codeFrns?.trim() || ''
  if (direct) return formatRefCode(direct)
  const found = DANONE_SUPPLIER_CATALOG.find(
    (item) => item.codeInterne === line.articleCode || item.designation === line.articleName
  )
  if (found?.refUsine) return formatRefCode(found.refUsine)
  if (sharedMap) {
    const s =
      sharedMap[line.articleCode] ||
      Object.values(sharedMap).find(
        (v) =>
          (line.articleName && v.designation?.trim().toLowerCase() === line.articleName.trim().toLowerCase()) ||
          (line.articleCode && v.code === line.articleCode)
      )
    if (s?.ref) return formatRefCode(s.ref)
    if (s?.codeFrns) return formatRefCode(s.codeFrns)
  }
  if (line.articleCode) {
    return formatRefCode(line.articleCode)
  }
  return ''
}

type ConsignationType = 'aucun' | 'consignation' | 'deconsignation'

const EMBALLAGE_COLUMNS = [
  {
    key: 'casier24' as const,
    slotIndex: 1,
    code: '100',
    label: (rechDom('Emballage', 'T02 Emballages', "[CodeEmballage]='100'") as string) || 'CASIER 24',
    recusField: 'QteEmballage1',
    manqueField: 'QteEmballageM1',
  },
  {
    key: 'd40Haut' as const,
    slotIndex: 2,
    code: '200',
    label: (rechDom('Emballage', 'T02 Emballages', "[CodeEmballage]='200'") as string) || 'D40 HAUT',
    recusField: 'QteEmballage2',
    manqueField: 'QteEmballageM2',
  },
  {
    key: 'cPlf' as const,
    slotIndex: 3,
    code: '250',
    label: (rechDom('Emballage', 'T02 Emballages', "[CodeEmballage]='250'") as string) || 'C.PLF',
    recusField: 'QteEmballage3',
    manqueField: 'QteEmballageM3',
  },
  {
    key: 'casierTetra' as const,
    slotIndex: 4,
    code: '251',
    label: (rechDom('Emballage', 'T02 Emballages', "[CodeEmballage]='251'") as string) || 'Casier Tetra',
    recusField: 'QteEmballage4',
    manqueField: 'QteEmballageM4',
  },
  {
    key: 'paletteBois' as const,
    slotIndex: 5,
    code: '252',
    label: (rechDom('Emballage', 'T02 Emballages', "[CodeEmballage]='252'") as string) || 'PALETTE EN BOIS',
    recusField: 'QteEmballage5',
    manqueField: 'QteEmballageM5',
  },
  {
    key: 'cALait' as const,
    slotIndex: 7,
    code: '335',
    label: (rechDom('Emballage', 'T02 Emballages', "[CodeEmballage]='335'") as string) || 'C. A LAIT',
    recusField: 'QteEmballage7',
    manqueField: 'QteEmballageM7',
  },
]

const EMPTY_EMBALLAGE: EmballageTracking = {
  casier24: 0,
  d40Haut: 0,
  cPlf: 0,
  casierTetra: 0,
  paletteBois: 22,
  cALait: 0,
}

function AchatsAccessContent() {
  const { isAr } = useLanguage()
  const router = useRouter()
  const searchParams = useSearchParams()
  const menuNodeId = searchParams.get('node') || searchParams.get('mode') || 'abl-rec-imp'
  const channelParam = searchParams.get('channel')
  const modeParam = searchParams.get('mode')
  const pdfInputRef = useRef<HTMLInputElement | null>(null)

  const [records, setRecords] = useState<PurchaseDocumentRecord[]>([])
  const [currentIndex, setCurrentIndex] = useState<number>(0)

  const [showListView, setShowListView] = useState<boolean>(menuNodeId.includes('cons'))

  // قوائم منسدلة وفلاتر لفرز المشتريات: Fournisseur - Année - Mois - Du ... Au ...
  const [selectedFournisseur, setSelectedFournisseur] = useState<string>('ALL')
  const [selectedYear, setSelectedYear] = useState<string>('ALL')
  const [selectedMonth, setSelectedMonth] = useState<string>('ALL')
  const [filterDateDebut, setFilterDateDebut] = useState<string>('')
  const [filterDateFin, setFilterDateFin] = useState<string>('')

  const [isEditing, setIsEditing] = useState<boolean>(false)
  const [modeMaj, setModeMaj] = useState<ModeMajType>('Affichage')
  const [filterOnlyOrdered, setFilterOnlyOrdered] = useState<boolean>(false)
  const [isSaving, setIsSaving] = useState<boolean>(false)
  const [isImportingPdf, setIsImportingPdf] = useState<boolean>(false)
  const [importProgress, setImportProgress] = useState<number>(0)
  const [importProgressDetail, setImportProgressDetail] = useState<string>('')
  const [activeRowIndex, setActiveRowIndex] = useState<number>(0)
  const [viewMode, setViewMode] = useState<'reception' | 'rendus' | 'rapprochement'>('reception')
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)
  const [showEmballageSection, setShowEmballageSection] = useState<boolean>(false)

  // حقول رأس الفاتورة (Master Form - كما في MS Access)
  const [docId, setDocId] = useState<string>('ACH-2026-001')
  const [docType, setDocType] = useState<PurchaseDocumentRecord['docType']>('RECEPTION_IMP')
  const [bonReception, setBonReception] = useState<string>('26/1584445')
  const [nFacture, setNFacture] = useState<string>('26/9256358')
  const [fournisseur, setFournisseur] = useState<string>('')
  const [chauffeur, setChauffeur] = useState<string>('NADOR .IHADDADENE')
  const [dateAchat, setDateAchat] = useState<string>('2026-10-30')
  const [dueDate, setDueDate] = useState<string | null>(null)
  // Hydration-safe: localStorage-backed referentials are loaded after mount.
  const [purchaseAgencies, setPurchaseAgencies] = useState<AgenceRecord[]>([])
  const [otherAgencies, setOtherAgencies] = useState<AgenceRecord[]>([])
  const [agency, setAgency] = useState<string>('')
  const [purchaseSuppliers, setPurchaseSuppliers] = useState<SupplierRecord[]>([])
  const [receptionChauffeurs, setReceptionChauffeurs] = useState<ChauffeurRecord[]>([])

  useEffect(() => {
    const handleAgenciesUpdate = () => {
      const pAg = getPurchaseAgencies()
      const oAg = getOtherAgencies()
      setPurchaseAgencies(pAg)
      setOtherAgencies(oAg)
      setAgency((current) => {
        if (current && pAg.some((a) => a.nom.trim().toLowerCase() === current.trim().toLowerCase())) return current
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

    // Fetch live from server disk file to guarantee persistence across browser cache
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

  const [dynamicEmballages, setDynamicEmballages] = useState<EmballageRecord[]>([])
  const [allPackagingList, setAllPackagingList] = useState<EmballageRecord[]>([])

  // الأسعار التاريخية للأغلفة المسجلة في الوثيقة الحالية (مطابق لحقول PrixEmballage1..7 في جدول T32 Receptions Entete)
  // مبدأ الحفاظ على الأسعار التاريخية: تعديل سعر الغلاف في المرجع لا يغير الوثائق القديمة ويطبق فقط عند الإضافة (Ajouter)
  const [docPrixEmballage, setDocPrixEmballage] = useState<{
    prix1: number
    prix2: number
    prix3: number
    prix4: number
    prix5: number
    prix6: number
    prix7: number
  }>({
    prix1: 24,
    prix2: 48,
    prix3: 32,
    prix4: 24,
    prix5: 200,
    prix6: 0,
    prix7: 27,
  })

  useEffect(() => {
    const handleEmballagesUpdate = () => {
      setDynamicEmballages(getVisibleEmballages())
      setAllPackagingList(getAllActivePackaging())
    }
    handleEmballagesUpdate()

    // Fetch live from server disk file to guarantee persistence across browser cache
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

  const resolveDisplayEmballage = (lineEmb: string | undefined): string => {
    if (!lineEmb) return 'Pack'
    const trimmed = lineEmb.trim()
    const exact = allPackagingList.find((p) => p.nom.toLowerCase() === trimmed.toLowerCase())
    if (exact) return exact.nom
    const trimmedUpper = trimmed.toUpperCase()
    if (trimmedUpper.startsWith('C.PLF') || trimmed === '250') {
      const p3 = allPackagingList.find((p) => p.slotIndex === 3 || p.code === '250')
      if (p3) return p3.nom
    }
    if (trimmedUpper === 'CASIER 24' || trimmed === '100') {
      const p1 = allPackagingList.find((p) => p.slotIndex === 1 || p.code === '100')
      if (p1) return p1.nom
    }
    if (trimmedUpper === 'D40 HAUT' || trimmed === '200' || trimmed === '600') {
      const p2 = allPackagingList.find((p) => p.slotIndex === 2 || p.code === '200')
      if (p2) return p2.nom
    }
    if (trimmedUpper === 'CASIER TETRA' || trimmed === '251') {
      const p4 = allPackagingList.find((p) => p.slotIndex === 4 || p.code === '251')
      if (p4) return p4.nom
    }
    if (trimmedUpper === 'PALETTE EN BOIS' || trimmed === '252') {
      const p5 = allPackagingList.find((p) => p.slotIndex === 5 || p.code === '252')
      if (p5) return p5.nom
    }
    if (trimmedUpper === 'C. A LAIT' || trimmed === '335') {
      const p7 = allPackagingList.find((p) => p.slotIndex === 7 || p.code === '335')
      if (p7) return p7.nom
    }
    return trimmed
  }

  const activeEmballageColumns = (() => {
    const slotMap: Record<number, keyof EmballageTracking> = {
      1: 'casier24',
      2: 'd40Haut',
      3: 'cPlf',
      4: 'casierTetra',
      5: 'paletteBois',
      7: 'cALait',
    }
    const sourceList = dynamicEmballages.length > 0 ? dynamicEmballages : getVisibleEmballages()
    if (sourceList.length > 0) {
      return sourceList
        .filter((e) => e.active !== false && slotMap[e.slotIndex])
        .map((e) => {
          const key = slotMap[e.slotIndex]!
          const slotPriceKey = `prix${e.slotIndex}` as keyof typeof docPrixEmballage
          const currentDocPrice = docPrixEmballage[slotPriceKey] ?? e.prix
          return {
            key,
            slotIndex: e.slotIndex,
            code: e.code,
            label: getEmballageAbbreviation(e),
            fullName: e.nom,
            prix: currentDocPrice,
            recusField: `QteEmballage${e.slotIndex}`,
            manqueField: `QteEmballageM${e.slotIndex}`,
          }
        })
    }
    return EMBALLAGE_COLUMNS.map((col) => {
      const slotPriceKey = `prix${col.slotIndex}` as keyof typeof docPrixEmballage
      return {
        ...col,
        label: resolveEmballageDisplayAbbreviation(col.code, dynamicEmballages, col.label),
        fullName: col.label,
        prix: docPrixEmballage[slotPriceKey] ?? (col as any).prix ?? 0,
      }
    })
  })()

  const [circuitUsine, setCircuitUsine] = useState<string>('RM10020')

  // حالة معاينة التقارير الملحقة للشراء والمخزون (MS Access DoCmd.OpenReport)
  const [showReportModal, setShowReportModal] = useState<boolean>(false)
  const [reportType, setReportType] = useState<'E32' | 'E34' | 'STOCK'>('E32')
  // نافذة التقارير الدورية الموحدة (Consolidated Period Reports Hub - F32)
  const [showReceptionParMoisModal, setShowReceptionParMoisModal] = useState<boolean>(false)
  const [showRistournesModal, setShowRistournesModal] = useState<boolean>(false)
  const [showF70Modal, setShowF70Modal] = useState<boolean>(false)
  const [showStatsDropdown, setShowStatsDropdown] = useState<boolean>(false)
  const achatsStatsRef = useRef<HTMLDivElement>(null)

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
  const [recapModalConfig, setRecapModalConfig] = useState<{
    isOpen: boolean
    initialType: 'article' | 'famille' | 'gamme' | 'etat_receptions' | 'comparatif' | 'manquants'
  }>({ isOpen: false, initialType: 'article' })

  useEffect(() => {
    // Support node & mode switching between F32 Réception, F32 Rendus & Rapprochement Danone
    if (menuNodeId === 'afact-rapprochement' || modeParam === 'rapprochement' || searchParams.get('tab') === 'rapprochement') {
      setViewMode('rapprochement')
    } else if (menuNodeId === 'afact-gen' || modeParam === 'rendus' || modeParam === 'facturation') {
      setViewMode('rendus')
    } else {
      setViewMode('reception')
    }

    const modalParam = searchParams.get('modal') || searchParams.get('view') || searchParams.get('type') || searchParams.get('tab')
    if (modalParam === 'situation_matiere' || modalParam === 'f45') {
      router.replace('/admin/inventory?mode=situation_matiere')
    } else if (modalParam === 'redressement' || modalParam === 'f47') {
      router.replace('/admin/inventory?mode=redressement')
    } else if (modalParam === 'frigo' || modalParam === 'h15') {
      router.replace('/admin/inventory?mode=frigo')
    } else if (modalParam === 'abimes' || modalParam === 'f46') {
      router.replace('/admin/inventory?mode=abimes')
    } else if (modalParam === 'ristournes' || searchParams.get('tab') === 'ristournes' || searchParams.get('report') === 'ristournes') {
      setShowRistournesModal(true)
    } else if (modalParam === 'f70' || modalParam === 'comparatif_obj' || searchParams.get('tab') === 'f70') {
      setShowF70Modal(true)
    }
  }, [searchParams, router])

  // سطور الفاتورة (Subform Items Table)
  const [lines, setLines] = useState<PurchaseLineRecord[]>([])

  // جدول الصناديق والطبليات (Reçus / Manque)
  const [embRecus, setEmbRecus] = useState<EmballageTracking>({
    ...EMPTY_EMBALLAGE,
    paletteBois: 22,
  })
  const [embManque, setEmbManque] = useState<EmballageTracking>({ ...EMPTY_EMBALLAGE })

  // تتبع عهدة التغليف per type
  const [consignationEmballage, setConsignationEmballage] = useState<Record<string, { qte: number; type: ConsignationType }>>({})

  // جدول الأصناف المشتركة لربط الأكواد والأسماء بدقة وتجنب إظهار Sélectionner Article
  const [sharedArticlesMap, setSharedArticlesMap] = useState<Record<string, SharedArticleRecord>>({})

  const loadRecordIntoForm = (rec: PurchaseDocumentRecord, sMap?: Record<string, SharedArticleRecord>) => {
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
    const validAgency =
      purchaseAgs.some((a) => a.nom.toLowerCase() === resolved.toLowerCase())
        ? resolved
        : (purchaseAgs[0]?.nom || resolved)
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

    // تحميل الأسعار التاريخية المثبتة في الوثيقة حصراً للحفاظ على استقرار الحسابات السابقة
    if (rec.prixEmballage) {
      setDocPrixEmballage({
        prix1: rec.prixEmballage.prix1 ?? 24,
        prix2: rec.prixEmballage.prix2 ?? 48,
        prix3: rec.prixEmballage.prix3 ?? 32,
        prix4: rec.prixEmballage.prix4 ?? 24,
        prix5: rec.prixEmballage.prix5 ?? 200,
        prix6: rec.prixEmballage.prix6 ?? 0,
        prix7: rec.prixEmballage.prix7 ?? 27,
      })
    } else {
      setDocPrixEmballage({
        prix1: (rec as any).PrixEmballage1 ?? 24,
        prix2: (rec as any).PrixEmballage2 ?? 48,
        prix3: (rec as any).PrixEmballage3 ?? 32,
        prix4: (rec as any).PrixEmballage4 ?? 24,
        prix5: (rec as any).PrixEmballage5 ?? 200,
        prix6: (rec as any).PrixEmballage6 ?? 0,
        prix7: (rec as any).PrixEmballage7 ?? 27,
      })
    }

    setCircuitUsine('RM10020')
    setActiveRowIndex(0)
  }

  useEffect(() => {
    Promise.all([
      fetch('/api/achats').then((r) => r.json()).catch(() => ({ records: [] })),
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
  }, [])

  // قائمة جميع المواد المتوفرة (الكتالوج الرسمي + المواد المشتركة المضافة من الـ PDF)
  const allAvailableCatalogItems = useMemo(() => {
    const map = new Map<
      string,
      {
        codeInterne: string
        refUsine: string
        designation: string
        puBrut: number
        emballageAccess: string
        codeEmballage?: string
        uniteEmb: number
      }
    >()

    // 1. إضافة كتالوج دانون الافتراضي
    for (const item of DANONE_SUPPLIER_CATALOG) {
      map.set(item.designation, {
        codeInterne: item.codeInterne,
        refUsine: item.refUsine,
        designation: item.designation,
        puBrut: item.puBrut,
        emballageAccess: item.emballageAccess,
        codeEmballage: item.codeEmballage,
        uniteEmb: item.uniteEmb,
      })
    }

    // 2. إضافة كافة الأصناف المشتركة (المحملة والمستخرجة من الـ PDF)
    for (const s of Object.values(sharedArticlesMap)) {
      if (!s.designation) continue
      const existing = map.get(s.designation)
      const refUsine = formatRefCode(s.ref || s.codeFrns || s.code || existing?.refUsine || '')
      map.set(s.designation, {
        codeInterne: s.code || existing?.codeInterne || '',
        refUsine,
        designation: s.designation,
        puBrut: s.pu || existing?.puBrut || 0,
        emballageAccess: existing?.emballageAccess || 'Pack',
        codeEmballage: existing?.codeEmballage,
        uniteEmb: s.packaging_qty || existing?.uniteEmb || 24,
      })
    }

    // 3. إضافة أي مواد موجودة في سطور الفواتير الحالية إن لم تكن مدرجة
    for (const r of records) {
      for (const l of r.lines || []) {
        if (l.articleName && !map.has(l.articleName)) {
          const refUsine = formatRefCode(l.ref || l.codeFrns || l.articleCode || '')
          map.set(l.articleName, {
            codeInterne: l.articleCode || '',
            refUsine,
            designation: l.articleName,
            puBrut: l.prixUnitaire || 0,
            emballageAccess: l.emballage || 'Pack',
            uniteEmb: l.uniteEmb || 24,
          })
        }
      }
    }

    return Array.from(map.values()).sort((a, b) => a.designation.localeCompare(b.designation))
  }, [sharedArticlesMap, records])

  // قوائم وخيارات الفرز المنسدلة: Fournisseur - Année - Mois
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

  const MONTH_NAMES: Record<string, string> = {
    '01': '01 - Janvier',
    '02': '02 - Février',
    '03': '03 - Mars',
    '04': '04 - Avril',
    '05': '05 - Mai',
    '06': '06 - Juin',
    '07': '07 - Juillet',
    '08': '08 - Août',
    '09': '09 - Septembre',
    '10': '10 - Octobre',
    '11': '11 - Novembre',
    '12': '12 - Décembre',
  }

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

  const filteredRecords = useMemo(() => {
    return records.filter((rec) => {
      // 1. فرز المورد Fournisseur
      if (selectedFournisseur !== 'ALL') {
        const frn = (rec.fournisseur || '').trim().toLowerCase()
        const target = selectedFournisseur.trim().toLowerCase()
        if (frn !== target && !frn.includes(target) && !target.includes(frn)) {
          return false
        }
      }
      // 2. فرز السنة Année
      if (selectedYear !== 'ALL') {
        const y = (rec.dateAchat || '').split('-')[0]
        if (y !== selectedYear) return false
      }
      // 3. فرز الشهر Mois
      if (selectedMonth !== 'ALL') {
        const m = (rec.dateAchat || '').split('-')[1]
        if (m !== selectedMonth) return false
      }
      // 4. فرز الفترة الزمنية (Du date Au date)
      if (filterDateDebut) {
        if ((rec.dateAchat || '') < filterDateDebut) return false
      }
      if (filterDateFin) {
        if ((rec.dateAchat || '') > filterDateFin) return false
      }
      return true
    })
  }, [records, selectedFournisseur, selectedYear, selectedMonth, filterDateDebut, filterDateFin])

  const filteredTotals = useMemo(() => {
    let totalQte = 0
    let totalRemise = 0
    let totalMontant = 0
    let totalBrut = 0
    for (const r of filteredRecords) {
      totalQte += r.totalQte || 0
      totalRemise += r.totalRemise || 0
      totalMontant += r.totalMontant || 0
      totalBrut += (r.totalMontant || 0) + (r.totalRemise || 0)
    }
    return { totalQte, totalRemise, totalMontant, totalBrut }
  }, [filteredRecords])

  const exportFilteredRecordsToExcel = () => {
    try {
      if (!filteredRecords || filteredRecords.length === 0) {
        toast.error('Aucun document à exporter pour les filtres actuels.')
        return
      }

      const rows: Array<Record<string, string | number>> = filteredRecords.map((rec) => {
        const montantBrut = (rec.totalMontant || 0) + (rec.totalRemise || 0)
        return {
          Type: String(rec.docType || 'RECEPTION'),
          'N Bon Reception': rec.bonReception || '',
          'N Facture': rec.nFacture || '',
          Fournisseur: resolveDisplaySupplier(rec.fournisseur),
          Chauffeur: resolveDisplayChauffeur(rec.chauffeur),
          Date: formatDate(rec.dateAchat),
          'Montant Brut (DH)': montantBrut,
          'Total Remise (DH)': rec.totalRemise || 0,
          'Montant Net (DH)': rec.totalMontant || 0,
        }
      })

      rows.push({
        Type: 'TOTAL',
        'N Bon Reception': `${filteredRecords.length} document(s)`,
        'N Facture': '',
        Fournisseur: '',
        Chauffeur: '',
        Date: '',
        'Montant Brut (DH)': filteredTotals.totalBrut,
        'Total Remise (DH)': filteredTotals.totalRemise,
        'Montant Net (DH)': filteredTotals.totalMontant,
      })

      const wb = XLSX.utils.book_new()
      const ws = XLSX.utils.json_to_sheet(rows)
      XLSX.utils.book_append_sheet(wb, ws, 'Receptions_Achats')

      const suffix = filterDateDebut && filterDateFin ? `_${filterDateDebut}_au_${filterDateFin}` : ''
      XLSX.writeFile(wb, `SALGES_Receptions_Filtrees${suffix}.xlsx`)
      toast.success(`${filteredRecords.length} document(s) exporté(s) sous Excel avec succès !`)
    } catch (err) {
      console.error('Erreur export Excel:', err)
      toast.error("Erreur lors de l'exportation Excel")
    }
  }

  useEffect(() => {
    if (menuNodeId.includes('cons') || modeParam === 'consultations') {
      setShowListView(true)
    } else {
      setShowListView(false)
    }
    if (menuNodeId.includes('mod') || modeParam === 'modifications') {
      setIsEditing(true)
      setModeMaj('Modification')
    }
    if (channelParam === 'avoirs' || menuNodeId.startsWith('aav-')) setDocType('AVOIR_FOURN')
    else if (menuNodeId.startsWith('afact-')) setDocType('FACTURE_ACHAT')
    else if (channelParam === 'commandes' || menuNodeId.startsWith('acmd-')) setDocType('BC_FOURN')
    else if (modeParam === 'importation' || menuNodeId.includes('imp')) setDocType('RECEPTION_IMP')
    else if (modeParam === 'reference') setDocType('BL_ACHAT')
    else setDocType('BL_ACHAT')
  }, [menuNodeId, channelParam, modeParam])

  const calcLineQteTotal = (line: PurchaseLineRecord) =>
    (Number(line.qteEmb) || 0) * (Number(line.uniteEmb) || 1) + (Number(line.manque) || 0)

  const calcLineMontant = (line: PurchaseLineRecord) =>
    calcLineQteTotal(line) * (Number(line.prixUnitaire) || 0) - (Number(line.remise) || 0)

  const summaryTotals = useMemo(() => {
    let qte = 0
    let remise = 0
    let montant = 0
    let manque = 0
    for (const l of lines) {
      qte += calcLineQteTotal(l)
      remise += Number(l.remise) || 0
      montant += calcLineMontant(l)
      manque += Number(l.manque) || 0
    }
    return { qte, remise, montant, manque }
  }, [lines])

  const consignationTotal = useMemo(() => {
    let total = 0
    const details: Array<{ label: string; qte: number; value: number; type: ConsignationType }> = []
    for (const [key, c] of Object.entries(consignationEmballage)) {
      const matchDynamic = dynamicEmballages.find(
        (e) => e.nom.trim().toUpperCase() === key.trim().toUpperCase() || e.code === key
      )
      let unitPrice = 0
      if (matchDynamic) {
        const slotKey = `prix${matchDynamic.slotIndex}` as keyof typeof docPrixEmballage
        unitPrice = docPrixEmballage[slotKey] ?? matchDynamic.prix
      } else {
        const item = DANONE_SUPPLIER_CATALOG.find((p) => p.emballageAccess === key)
        unitPrice = item?.consignationValue ?? 0
      }
      const value = c.qte * unitPrice
      total += value
      details.push({ label: key, qte: c.qte, value, type: c.type })
    }
    return { total, details }
  }, [consignationEmballage, docPrixEmballage, dynamicEmballages])

  const handleBonReceptionBlur = () => {
    if (bonReception) {
      const formatted = formatNCommandeAfterUpdate(bonReception)
      setBonReception(formatted)
    }
  }

  // زر Calculer Emballage: يطابق كود VBA الأصلي في MS Access بنسبة 100% (Calcul_Emb_Click مع PremierEnreg و sup)
  const handleCalculerEmballage = () => {
    setIsEditing(true)
    const resolveCode = (line: PurchaseLineRecord, cat?: any): string => {
      const emb = String(line.emballage || '').trim()
      const embUpper = emb.toUpperCase()
      // استبعاد صريح للأغلفة غير المسترجعة (Pack, Carton, Film, Sachet)
      if (
        embUpper === 'PACK' ||
        embUpper.startsWith('PACK') ||
        embUpper === 'CARTON' ||
        embUpper.startsWith('CARTON') ||
        embUpper === 'FILM' ||
        embUpper === 'SACHET' ||
        embUpper === 'PERDU' ||
        embUpper === 'NON'
      ) {
        return ''
      }

      // البحث في جدول الأغلفة الديناميكي (إذا تم تغيير C.PLF إلى C.PLF2 أو غيره)
      const dynamicMatch = dynamicEmballages.find(
        (e) =>
          e.nom.trim().toUpperCase() === embUpper ||
          e.code === emb ||
          (e.lookupCode && e.lookupCode === emb)
      )
      if (dynamicMatch) {
        if (dynamicMatch.typeEmballage === 'PERDU' || dynamicMatch.inclusCalcul === false) {
          return ''
        }
        return dynamicMatch.code
      }

      if (cat?.emballageAccess === 'Pack' || cat?.emballageAccess === 'Carton') {
        return ''
      }
      if (cat?.codeEmballage) return cat.codeEmballage
      if (embUpper === 'CASIER 24' || embUpper === '100') return '100'
      if (embUpper === 'D40 HAUT' || embUpper === '200' || embUpper === '600') return '200'
      if (embUpper.startsWith('C.PLF') || embUpper === '250') return '250'
      if (embUpper === 'CASIER TETRA' || embUpper === '251') return '251'
      if (embUpper === 'PALETTE EN BOIS' || embUpper === '252') return '252'
      if (embUpper === 'C. A LAIT' || embUpper === '335') return '335'
      return ''
    }

    const detailsForVba = lines.map((line) => {
      const cat = DANONE_SUPPLIER_CATALOG.find(
        (p) => p.designation === line.articleName || p.refUsine === line.articleCode
      )
      const qteTot = calcLineQteTotal(line)
      return {
        QteTotal: qteTot,
        QteCommandee: Number(line.qteEmb) || 0,
        UniteEmballage: Number(line.uniteEmb) || 1,
        CodeEmballage: resolveCode(line, cat),
      }
    })

    const vbaCounts = calculerEmballageAccess(detailsForVba)
    const updatedRecus: EmballageTracking = {
      casier24: vbaCounts.QteEmballage1,
      d40Haut: vbaCounts.QteEmballage2,
      cPlf: vbaCounts.QteEmballage3,
      casierTetra: vbaCounts.QteEmballage4,
      paletteBois: vbaCounts.QteEmballage5 > 0 ? vbaCounts.QteEmballage5 : (embRecus.paletteBois || 22),
      cALait: vbaCounts.QteEmballage7,
    }

    setEmbRecus(updatedRecus)
    setStatusBanner({
      type: 'success',
      text: 'Calcul des emballages effectué avec succès',
    })

    // حساب العهدة وتحديث الأغلفة المنقوصة
    const calculatedManque: EmballageTracking = {
      casier24: 0,
      d40Haut: 0,
      cPlf: 0,
      casierTetra: 0,
      paletteBois: embManque.paletteBois || 0,
      cALait: 0,
    }
    const consignation: Record<string, { qte: number; type: ConsignationType }> = {}

    for (const line of lines) {
      const qte = Number(line.qteEmb) || 0
      const m = Number(line.manque) || 0

      const embStr = String(line.emballage || '').trim()
      const matchDynamic = dynamicEmballages.find(
        (e) =>
          e.nom.trim().toUpperCase() === embStr.toUpperCase() ||
          e.code === embStr
      )
      const slot = matchDynamic
        ? matchDynamic.slotIndex
        : line.emballage === 'CASIER 24'
        ? 1
        : line.emballage === 'D40 HAUT'
        ? 2
        : String(line.emballage).startsWith('C.PLF')
        ? 3
        : line.emballage === 'Casier Tetra'
        ? 4
        : line.emballage === 'PALETTE EN BOIS'
        ? 5
        : line.emballage === 'C. A LAIT'
        ? 7
        : 0

      if (slot === 1 && m) calculatedManque.casier24 += m
      else if (slot === 2 && m) calculatedManque.d40Haut += m
      else if (slot === 3 && m) calculatedManque.cPlf += m
      else if (slot === 4 && m) calculatedManque.casierTetra += m
      else if (slot === 5 && m) calculatedManque.paletteBois += m
      else if (slot === 7 && m) calculatedManque.cALait += m

      const danoneItem = DANONE_SUPPLIER_CATALOG.find(
        (p) => p.designation === line.articleName || p.refUsine === line.articleCode
      )
      if (danoneItem && danoneItem.consignation !== 'aucun') {
        const key = matchDynamic?.nom || danoneItem.emballageAccess
        if (!consignation[key]) {
          consignation[key] = { qte: 0, type: danoneItem.consignation }
        }
        consignation[key].qte += qte
      }
    }
    setEmbManque(calculatedManque)
    setConsignationEmballage(consignation)
  }

  const handleUpdateLine = (
    idx: number,
    field: keyof PurchaseLineRecord,
    value: string | number
  ) => {
    const updated = [...lines]
    const currentLine = { ...updated[idx] }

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
              (e.slotIndex === 3 && (resolvedEmballageName.startsWith('C.PLF') || found.codeEmballage === '250')) ||
              (e.slotIndex === 1 && (resolvedEmballageName === 'CASIER 24' || found.codeEmballage === '100')) ||
              (e.slotIndex === 2 && (resolvedEmballageName === 'D40 HAUT' || found.codeEmballage === '200')) ||
              (e.slotIndex === 4 && (resolvedEmballageName === 'Casier Tetra' || found.codeEmballage === '251')) ||
              (e.slotIndex === 7 && (resolvedEmballageName === 'C. A LAIT' || found.codeEmballage === '335'))
          )
          if (matchDynamic) {
            resolvedEmballageName = matchDynamic.nom
          }
        }
        currentLine.emballage = resolvedEmballageName
        currentLine.uniteEmb = found.uniteEmb
      } else {
        if (field === 'ref') {
          const formatted = formatRefCode(valStr)
          currentLine.ref = formatted
          currentLine.codeFrns = formatted
        } else {
          ;(currentLine as any)[field] = value
        }
      }
    } else {
      ;(currentLine as any)[field] = value
    }

    currentLine.qteTotal = calcLineQteTotal(currentLine)
    currentLine.montant = Number(calcLineMontant(currentLine).toFixed(2))
    updated[idx] = currentLine
    setLines(updated)
  }

  const handleAddLine = () => {
    if (!isEditing) setIsEditing(true)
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
    setLines((prev) => [...prev, nextLine])
    setActiveRowIndex(lines.length)
  }

  const handleDeleteLine = (idx: number) => {
    // VBA: Supprimer_Ligne_Click (acCmdSelectRecord / acCmdDeleteRecord)
    if (!isEditing) return
    const updated = lines.filter((_, i) => i !== idx)
    setLines(updated)
    if (activeRowIndex >= updated.length) {
      setActiveRowIndex(Math.max(0, updated.length - 1))
    }
  }

  // VBA: Commande17_Click (Me.Filter = " nz(QteCommandée)+nz(qtesupp) <>0")
  // VBA: Commande67_Click (Me.Filter = "")
  const displayedLines = useMemo(() => {
    if (!filterOnlyOrdered) {
      return lines.map((line, originalIndex) => ({ line, originalIndex }))
    }
    return lines
      .map((line, originalIndex) => ({ line, originalIndex }))
      .filter(({ line }) => (Number(line.qteEmb) || 0) + (Number(line.manque) || 0) !== 0)
  }, [lines, filterOnlyOrdered])
  const handleMoveLine = (direction: 'up' | 'down') => {
    if (!isEditing || lines.length < 2) return
    const targetIdx = direction === 'up' ? activeRowIndex - 1 : activeRowIndex + 1
    if (targetIdx < 0 || targetIdx >= lines.length) return
    const copy = [...lines]
    const temp = copy[activeRowIndex]
    copy[activeRowIndex] = copy[targetIdx]
    copy[targetIdx] = temp
    setLines(copy)
    setActiveRowIndex(targetIdx)
  }

  const handleNewDocument = () => {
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

    // عند إنشاء وثيقة جديدة فقط: يتم أخذ أحدث أسعار الأغلفة من جدول الأغلفة النشط
    const liveEmbs = getVisibleEmballages()
    setDocPrixEmballage({
      prix1: liveEmbs.find((e) => e.slotIndex === 1)?.prix ?? 24,
      prix2: liveEmbs.find((e) => e.slotIndex === 2)?.prix ?? 48,
      prix3: liveEmbs.find((e) => e.slotIndex === 3)?.prix ?? 32,
      prix4: liveEmbs.find((e) => e.slotIndex === 4)?.prix ?? 24,
      prix5: liveEmbs.find((e) => e.slotIndex === 5)?.prix ?? 200,
      prix6: liveEmbs.find((e) => e.slotIndex === 6)?.prix ?? 0,
      prix7: liveEmbs.find((e) => e.slotIndex === 7)?.prix ?? 27,
    })
  }

  const handleValidateDocument = async () => {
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
  }

  const applyPreparationEcran2 = (etat: EtatPreparation) => {
    const result = preparationEcran2(etat, records.length, currentIndex)
    setModeMaj(result.modeMaj)
    setIsEditing(result.isEditing)

    if (result.warningMessage) {
      setStatusBanner({
        type: 'error',
        text: result.warningMessage,
      })
      toast.warning(result.warningMessage)
    }

    if (etat === 'Ajouter') {
      handleNewDocument()
    } else if (etat === 'Annuler') {
      if (records[currentIndex]) {
        loadRecordIntoForm(records[currentIndex])
      }
    }
  }

  // VBA Form_KeyDown: If KeyCode = vbKeyPageUp Or KeyCode = vbKeyPageDown Then KeyCode = 0
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'PageUp' || e.key === 'PageDown') {
        e.preventDefault()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const handleModifierClick = () => {
    // VBA: If [valid].Value = True Then MsgBox Msgreception1: Exit Sub
    const currentRec = records[currentIndex]
    if (currentRec && ((currentRec as any).valider === true || (currentRec as any).valid === true)) {
      toast.warning(MSG_RECEPTION_DEJA_VALIDEE)
      setStatusBanner({
        type: 'error',
        text: MSG_RECEPTION_DEJA_VALIDEE,
      })
      return
    }
    applyPreparationEcran2('Modifier')
  }

  const handleValiderClick = () => {
    // VBA: If IsNull([ncommande]) Then MsgBox "N° de Commande invalide !": Exit Sub
    if (!bonReception || String(bonReception).trim() === '') {
      toast.warning(MSG_NCOMMANDE_INVALIDE)
      setStatusBanner({
        type: 'error',
        text: MSG_NCOMMANDE_INVALIDE,
      })
      return
    }
    handleValidateDocument()
  }

  const handleNavigation = (direction: NavigationDirection) => {
    if (isEditing) return
    const newIdx = navigationEnregistrement(currentIndex, records.length, direction)
    navigateRecord(newIdx)
  }

  // اختصارات لوحة المفاتيح السريعة (Keyboard-First DESKTOP Controls)
  useEffect(() => {
    const handleGlobalShortcuts = (e: KeyboardEvent) => {
      // Ctrl+S أو F10 للحفظ المباشر
      if ((e.ctrlKey && e.key.toLowerCase() === 's') || e.key === 'F10') {
        e.preventDefault()
        if (isEditing) {
          applyPreparationEcran2('Valider')
        }
      }
      // Escape لإلغاء التعديل
      if (e.key === 'Escape' && isEditing) {
        e.preventDefault()
        applyPreparationEcran2('Annuler')
      }
    }
    window.addEventListener('keydown', handleGlobalShortcuts)
    return () => window.removeEventListener('keydown', handleGlobalShortcuts)
  }, [isEditing, currentIndex, records.length, lines.length])

  const handleDeleteDocument = async () => {
    // VBA Parity: ConfigurerSuppressions / Case "Supprimer"
    // "La suppression est désactivée par l'administration."
    applyPreparationEcran2('Supprimer')
  }

  const navigateRecord = (targetIdx: number) => {
    if (records.length === 0) return
    const clamped = Math.max(0, Math.min(records.length - 1, targetIdx))
    setCurrentIndex(clamped)
    setIsEditing(false)
    setModeMaj('Affichage')
    loadRecordIntoForm(records[clamped])
  }

  const accessButtonClass =
    'bg-[#d4d0c8] disabled:text-[#808080] disabled:opacity-60 text-black font-bold px-3 py-1 border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] active:border-t-[#404040] active:border-l-[#404040] active:border-r-white active:border-b-white text-xs select-none shadow-sm cursor-pointer disabled:cursor-not-allowed'

  const currentT32Entete: T32ReceptionEntete = useMemo(() => {
    return {
      NCommande: bonReception,
      TypeCommande: 'R',
      Codefournisseur: fournisseur,
      Datecommande: dateAchat,
      CodeChauffeur: chauffeur.includes('800') ? '800' : '1000',
      CodeVehicule: 'CAM1',
      CodeEmballage1: '100',
      PrixEmballage1: docPrixEmballage.prix1,
      QteEmballage1: embRecus.casier24 || 0,
      CodeEmballage2: '200',
      PrixEmballage2: docPrixEmballage.prix2,
      QteEmballage2: embRecus.d40Haut || 0,
      CodeEmballage3: '250',
      PrixEmballage3: docPrixEmballage.prix3,
      QteEmballage3: embRecus.cPlf || 0,
      CodeEmballage4: '251',
      PrixEmballage4: docPrixEmballage.prix4,
      QteEmballage4: embRecus.casierTetra || 0,
      CodeEmballage5: '252',
      PrixEmballage5: docPrixEmballage.prix5,
      QteEmballage5: embRecus.paletteBois || 22,
      CodeEmballage6: '253',
      PrixEmballage6: docPrixEmballage.prix6,
      QteEmballage6: 0,
      CodeEmballage7: '335',
      PrixEmballage7: docPrixEmballage.prix7,
      QteEmballage7: embRecus.cALait || 0,
      QteEmballageR1: 0,
      QteEmballageR2: 0,
      QteEmballageR3: 0,
      QteEmballageR4: 0,
      QteEmballageR5: 0,
      QteEmballageR6: 0,
      QteEmballageR7: 0,
      QteEmballageM1: embManque.casier24 || 0,
      QteEmballageM2: embManque.d40Haut || 0,
      QteEmballageM3: embManque.cPlf || 0,
      QteEmballageM4: embManque.casierTetra || 0,
      QteEmballageM5: embManque.paletteBois || 0,
      QteEmballageM6: 0,
      QteEmballageM7: embManque.cALait || 0,
      NFACTURE: nFacture,
      Mntfacture: summaryTotals.montant,
      Mntremise: summaryTotals.remise,
      TVAA: 0,
      TauxRemiseT: 0,
      TauxRemiseHT: 0,
      TauxRemiseTva: 0,
      Valider: true,
      TotalNet: Math.round(summaryTotals.montant * 100),
      Remise: Math.round(summaryTotals.remise * 100),
      TotalValeur: Math.round((summaryTotals.montant + summaryTotals.remise) * 100),
      PromosT: 0,
    }
  }, [bonReception, fournisseur, dateAchat, chauffeur, embRecus, embManque, nFacture, summaryTotals, docPrixEmballage])

  const currentT32Details: T32ReceptionDetail[] = useMemo(() => {
    return lines.map((l) => {
      const cat = DANONE_SUPPLIER_CATALOG.find(
        (c) => c.designation === l.articleName || c.codeInterne === l.articleCode
      )
      const qteTot = calcLineQteTotal(l)
      return {
        NCommande: bonReception,
        CodeArticle: l.articleCode,
        QteCommandee: Number(l.qteEmb) || 0,
        PrixUnitaireC: Number(l.prixUnitaire) || 0,
        TauxRemise: cat?.tauxRemiseUnitaire || 0,
        Tva: cat ? cat.tauxTva : 0.2,
        CodeEmballage: cat?.codeEmballage || '100',
        UniteEmballage: Number(l.uniteEmb) || 1,
        QteTotal: qteTot,
        qtesupp: Number(l.manque) || 0,
        RRecup: 0,
        RComer: 0,
        RTeche: 0,
        TotRend: 0,
        VTotRend: 0,
        PrixUnitaireVente: Number(l.prixUnitaire) * 1.15,
      }
    })
  }, [lines, bonReception])

  const allT32Receptions: T32ReceptionEntete[] = useMemo(() => {
    return records.map((r) => ({
      NCommande: r.bonReception,
      TypeCommande: 'R' as const,
      Codefournisseur: r.fournisseur,
      Datecommande: r.dateAchat,
      CodeChauffeur: (r.chauffeur || '').includes('800') ? '800' : '1000',
      CodeVehicule: 'CAM1',
      CodeEmballage1: '100',
      PrixEmballage1: r.prixEmballage?.prix1 ?? (r as any).PrixEmballage1 ?? 24,
      QteEmballage1: r.embRecus?.casier24 || 0,
      CodeEmballage2: '200',
      PrixEmballage2: r.prixEmballage?.prix2 ?? (r as any).PrixEmballage2 ?? 48,
      QteEmballage2: r.embRecus?.d40Haut || 0,
      CodeEmballage3: '250',
      PrixEmballage3: r.prixEmballage?.prix3 ?? (r as any).PrixEmballage3 ?? 32,
      QteEmballage3: r.embRecus?.cPlf || 0,
      CodeEmballage4: '251',
      PrixEmballage4: r.prixEmballage?.prix4 ?? (r as any).PrixEmballage4 ?? 24,
      QteEmballage4: r.embRecus?.casierTetra || 0,
      CodeEmballage5: '252',
      PrixEmballage5: r.prixEmballage?.prix5 ?? (r as any).PrixEmballage5 ?? 200,
      QteEmballage5: r.embRecus?.paletteBois || 22,
      CodeEmballage6: '253',
      PrixEmballage6: r.prixEmballage?.prix6 ?? (r as any).PrixEmballage6 ?? 0,
      QteEmballage6: 0,
      CodeEmballage7: '335',
      PrixEmballage7: r.prixEmballage?.prix7 ?? (r as any).PrixEmballage7 ?? 27,
      QteEmballage7: r.embRecus?.cALait || 0,
      QteEmballageR1: 0,
      QteEmballageR2: 0,
      QteEmballageR3: 0,
      QteEmballageR4: 0,
      QteEmballageR5: 0,
      QteEmballageR6: 0,
      QteEmballageR7: 0,
      QteEmballageM1: r.embManque?.casier24 || 0,
      QteEmballageM2: r.embManque?.d40Haut || 0,
      QteEmballageM3: r.embManque?.cPlf || 0,
      QteEmballageM4: r.embManque?.casierTetra || 0,
      QteEmballageM5: r.embManque?.paletteBois || 0,
      QteEmballageM6: 0,
      QteEmballageM7: r.embManque?.cALait || 0,
      NFACTURE: r.nFacture,
      Mntfacture: r.totalMontant,
      Mntremise: r.totalRemise,
      TVAA: 0,
      TauxRemiseT: 0,
      TauxRemiseHT: 0,
      TauxRemiseTva: 0,
      Valider: true,
      TotalNet: Math.round((r.totalMontant || 0) * 100),
      Remise: Math.round((r.totalRemise || 0) * 100),
      TotalValeur: Math.round(((r.totalMontant || 0) + (r.totalRemise || 0)) * 100),
      PromosT: 0,
    }))
  }, [records])

  const handlePdfImportChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files
    if (!fileList || fileList.length === 0) return

    setIsImportingPdf(true)
    setImportProgress(10)
    setImportProgressDetail(isAr ? 'تحليل ملفات PDF...' : 'Analyse des fichiers PDF...')
    setStatusBanner(null)

    // مؤشر زمني تصاعدي أثناء معالجة ملفات PDF في الخادم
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
          text: data.error || (isAr ? 'تعذر تحليل ملفات الـ PDF المرفقة' : "Impossible d'analyser les fichiers PDF joints"),
        })
      } else {
        const parsedList = Array.isArray(data.parsedList) && data.parsedList.length > 0
          ? data.parsedList
          : (data.parsed ? [data.parsed] : [])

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

        // حفظ وتحديث الفواتير والوصولات: تعديل أي وثيقة محملة مسبقاً بدلاً من تجاهلها
        let savedCount = 0
        let updatedCount = 0
        const batchTime = Date.now()

        for (let i = 0; i < parsedList.length; i++) {
          const currentPct = Math.min(95, Math.round(30 + ((i + 1) / parsedList.length) * 60))
          setImportProgress(currentPct)
          setImportProgressDetail(
            isAr ? `معالجة ${i + 1} من ${parsedList.length}` : `Traitement ${i + 1} sur ${parsedList.length}`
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
        setImportProgressDetail(isAr ? 'تحديث القوائم والمخزون...' : 'Mise à jour des listes et du stock...')

        // تحديث السجلات تلقائياً (Auto-Refresh)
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

        // التحويل تلقائياً لقائمة الفواتير المحدثة وتأكيد التثبيت (Validation)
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
        text: isAr ? 'حدث خطأ أثناء قراءة ملفات PDF المرفقة' : 'Erreur lors de la lecture des fichiers PDF joints',
      })
    } finally {
      setTimeout(() => {
        setIsImportingPdf(false)
        setImportProgress(0)
        setImportProgressDetail('')
      }, 1500)
      if (pdfInputRef.current) pdfInputRef.current.value = ''
    }
  }

  return (
    <div
      dir="ltr"
      className="bg-slate-50/70 dark:bg-slate-900 text-slate-800 dark:text-slate-100 flex flex-col font-sans p-2 sm:p-3 space-y-2.5"
      style={{ minHeight: '100%' }}
    >
      {/* مدخل ملفات PDF المخفي */}
      <input
        ref={pdfInputRef}
        type="file"
        accept=".pdf,application/pdf"
        multiple
        onChange={handlePdfImportChange}
        className="hidden"
      />

      {/* 1. الشريط العلوي العصري (Header Toolbar) */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 shadow-xs flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-indigo-500 flex items-center justify-center text-white shadow-sm">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                  Gestion des Achats &amp; Réceptions
                </h1>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                  SALGES DESKTOP
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Centrale Danone &amp; Réceptions Usine
              </p>
            </div>
          </div>

          <div className="h-7 w-px bg-slate-200 dark:bg-slate-700 hidden lg:block" />

          {/* نوع الوثيقة */}
          <div className="flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-slate-400 hidden sm:inline" />
            <select
              value={docType}
              onChange={(e) =>
                setDocType(e.target.value as PurchaseDocumentRecord['docType'])
              }
              className="bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all cursor-pointer"
            >
              <option value="RECEPTION_IMP">Réceptions (Importation Usine)</option>
              <option value="BL_ACHAT">Bons de Réception Achats</option>
              <option value="AVOIR_FOURN">Avoirs Fournisseurs</option>
              <option value="FACTURE_ACHAT">Facturation Achats</option>
              <option value="BC_FOURN">Bons de Commande Fournisseurs</option>
            </select>
          </div>

          {/* أزرار التبديل: Réception vs Rendus */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-900/80 p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setViewMode('reception')}
              className={`px-3 py-1 rounded-md transition-all ${
                viewMode === 'reception'
                  ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-400 font-bold shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Réceptions Achats
            </button>
            <button
              type="button"
              onClick={() => setViewMode('rendus')}
              className={`px-3 py-1 rounded-md transition-all ${
                viewMode === 'rendus'
                  ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-400 font-bold shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Rendus &amp; Facturation
            </button>
            <button
              type="button"
              onClick={() => setViewMode('rapprochement')}
              className={`px-3 py-1 rounded-md transition-all flex items-center gap-1.5 ${
                viewMode === 'rapprochement'
                  ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-400 font-bold shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>🏦 Rapprochement Danone</span>
              <span className="bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-300 text-[10px] px-1.5 py-0.2 rounded-full font-bold">
                BP (27)
              </span>
            </button>
          </div>

          {/* زر استيراد PDF العصري */}
          <button
            type="button"
            disabled={isImportingPdf}
            onClick={() => pdfInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            title={
              isAr
                ? 'ارفع ملفات فواتير أو وصولات استلام متعددة بصيغة PDF لاستيرادها دفعة واحدة'
                : 'Importer plusieurs factures ou bons de réception PDF en lot'
            }
          >
            <UploadCloud className="w-4 h-4" />
            <span>
              {isImportingPdf
                ? `Importation (${importProgress}%)`
                : 'Importer PDF Multiples'}
            </span>
          </button>

          {/* زر النسخ الاحتياطي الفوري (Sauvegarde Express) */}
          <button
            type="button"
            onClick={() => downloadSalgesBackup()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white shadow-xs transition-colors cursor-pointer"
            title="Télécharger une sauvegarde complète et instantanée de toutes les tables SALGES (Sauvegarde Express)"
          >
            <Save className="w-4 h-4" />
            <span>Sauvegarde Express</span>
          </button>

          {isImportingPdf && (
            <div
              dir="rtl"
              className="flex items-center gap-2 bg-slate-900 text-white px-2.5 py-1 rounded-lg border border-cyan-400/50 shadow-sm animate-pulse"
            >
              <div className="w-20 bg-slate-700 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-gradient-to-r from-emerald-400 to-teal-300 h-full transition-all duration-300"
                  style={{ width: `${importProgress}%` }}
                />
              </div>
              <span className="font-mono font-bold text-amber-300 text-xs">
                {importProgress}%
              </span>
            </div>
          )}
        </div>

        {/* عناصر التحكم اليمنى */}
        <div className="flex items-center gap-3">
          {isEditing ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
              <Edit3 className="w-3.5 h-3.5" />
              {modeMaj === 'Création' ? 'Mode Création' : 'Mode Modification'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300">
              <Eye className="w-3.5 h-3.5" />
              Consultation
            </span>
          )}

          <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-mono">
            Doc {records.length > 0 ? currentIndex + 1 : 1} / {Math.max(1, records.length)}
          </span>

          <ModeSaisieListeToggle
            isListMode={showListView}
            onToggle={() => setShowListView(!showListView)}
            saisieLabel="Mode Saisie"
            listLabel="Mode Liste"
            count={records.length}
          />
        </div>
      </div>

      {/* شريط الإشعارات والتنبيهات */}
      {statusBanner && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className={`p-3 rounded-xl font-medium text-xs flex items-center justify-between border shadow-xs transition-all ${
            statusBanner.type === 'error'
              ? 'bg-rose-50 text-rose-900 border-rose-200 dark:bg-rose-950/40 dark:text-rose-200 dark:border-rose-900/50'
              : 'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-900/50'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusBanner.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            )}
            <span>{statusBanner.text}</span>
          </div>
          <button
            onClick={() => setStatusBanner(null)}
            className="font-bold text-slate-400 hover:text-slate-700 px-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* 1.5 شريط تدقيق الفوارق المحاسبية الحية (Audit & Discrepancy Live Bar) */}
      {summaryTotals.manque > 0 && (
        <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs flex flex-wrap items-center justify-between gap-2 shadow-xs shrink-0">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {isAr ? (
                <>
                  <strong>تدقيق الاستلام (Audit Réception) :</strong> تم رصد فارق نقص بقيمة{' '}
                  <strong>{summaryTotals.manque}</strong> وحدة/صندوق في تفاصيل هذه الشحنة.
                </>
              ) : (
                <>
                  <strong>Audit Réception :</strong> Écart manquant détecté de{' '}
                  <strong>{summaryTotals.manque}</strong> unité(s)/caisse(s) dans ce chargement.
                </>
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setRecapModalConfig({ isOpen: true, initialType: 'manquants' })}
            className="text-[11px] font-bold text-amber-800 dark:text-amber-300 underline hover:text-amber-950 cursor-pointer"
          >
            {isAr ? 'عرض تقرير الفوارق ↗' : 'Voir rapport des écarts ↗'}
          </button>
        </div>
      )}

      {/* 2. شريط بيانات الوصل المدمج والأنيق (بدون حقول البحث الزائدة) */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 shadow-xs shrink-0">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 items-center text-xs">
          {/* N° Bon Réception */}
          <div className="col-span-1">
            <label className="block text-[10px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-tight mb-0.5 truncate flex items-center gap-1">
              <Hash className="w-3 h-3 text-indigo-500" />
              N° Bon Réception
            </label>
            <input
              type="text"
              disabled={!isEditing || modeMaj !== 'Création'}
              value={bonReception}
              onChange={(e) => setBonReception(e.target.value)}
              onBlur={handleBonReceptionBlur}
              placeholder="26/1584445"
              className="w-full bg-slate-50 dark:bg-slate-900 disabled:bg-slate-100 dark:disabled:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-2 py-0.5 text-[11px] font-mono font-bold text-indigo-700 dark:text-indigo-400 h-7 outline-none"
            />
          </div>

          {/* N° Facture */}
          <div className="col-span-1">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-tight mb-0.5 truncate">
              N° Facture
            </label>
            <input
              type="text"
              disabled={!isEditing}
              value={nFacture}
              onChange={(e) => setNFacture(e.target.value)}
              placeholder="26/9256358"
              className="w-full bg-slate-50 dark:bg-slate-900 disabled:bg-slate-100 dark:disabled:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-2 py-0.5 text-[11px] font-mono font-semibold h-7 outline-none"
            />
          </div>

          {/* Fournisseur - lié dynamiquement au référentiel T04 Fournisseurs */}
          <div className="col-span-1">
            <div className="flex items-center justify-between mb-0.5">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-tight truncate flex items-center gap-1">
                <Building2 className="w-3 h-3 text-slate-400" />
                Fournisseur
              </label>
              <Link
                href="/admin/fournisseurs"
                title="Gérer le référentiel des fournisseurs (table T04 Fournisseurs)"
                className="text-[9px] font-semibold text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 hover:underline flex items-center gap-0.5"
              >
                Gérer ↗
              </Link>
            </div>
            <select
              disabled={!isEditing}
              value={resolveDisplaySupplier(fournisseur)}
              onChange={(e) => setFournisseur(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 disabled:bg-slate-100 dark:disabled:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-1.5 py-0.5 text-[11px] font-semibold h-7 outline-none cursor-pointer focus:ring-1 focus:ring-indigo-500"
            >
              {(() => {
                const displayFournisseur = resolveDisplaySupplier(fournisseur)
                const existsInTable = purchaseSuppliers.some(
                  (s) =>
                    s.nom.trim().toLowerCase() === displayFournisseur.trim().toLowerCase() ||
                    s.name.trim().toLowerCase() === displayFournisseur.trim().toLowerCase()
                )
                return (
                  displayFournisseur &&
                  !existsInTable && (
                    <option value={displayFournisseur}>
                      ⚠️ {displayFournisseur} (Fournisseur historique)
                    </option>
                  )
                )
              })()}
              {purchaseSuppliers.map((s) => (
                <option key={s.id} value={s.nom || s.name}>
                  🏭 {s.nom || s.name} {s.code ? `[${s.code}]` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Chauffeur - lié dynamiquement au référentiel Conducteurs / Chauffeurs Usine */}
          <div className="col-span-1">
            <div className="flex items-center justify-between mb-0.5">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-tight truncate flex items-center gap-1">
                <User className="w-3 h-3 text-slate-400" />
                Vendeur
              </label>
            </div>
            <select
              disabled={!isEditing}
              value={resolveDisplayChauffeur(chauffeur)}
              onChange={(e) => setChauffeur(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 disabled:bg-slate-100 dark:disabled:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-1.5 py-0.5 text-[11px] font-semibold h-7 outline-none cursor-pointer focus:ring-1 focus:ring-indigo-500"
            >
              {chauffeur &&
                !receptionChauffeurs.some(
                  (c) => c.nom.trim().toLowerCase() === resolveDisplayChauffeur(chauffeur).trim().toLowerCase()
                ) && (
                  <option value={chauffeur}>
                    ⚠️ {chauffeur} (Vendeur historique)
                  </option>
                )}
              {receptionChauffeurs.map((c) => (
                <option key={c.id} value={c.nom}>
                  🚚 {c.nom} {c.code ? `(${c.code})` : ''}
                </option>
              ))}
            </select>
          </div>

              {/* Date */}
          <div className="col-span-1">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-tight mb-0.5 truncate flex items-center gap-1">
              <Calendar className="w-3 h-3 text-slate-400" />
              Date
            </label>
            <input
              type="date"
              disabled={!isEditing}
              value={dateAchat}
              onChange={(e) => setDateAchat(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 disabled:bg-slate-100 dark:disabled:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-1 py-0.5 text-[11px] font-mono font-semibold h-7 outline-none"
            />
          </div>

          {/* Due Date (تاريخ الاستحقاق) */}
          <div className="col-span-1">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-tight mb-0.5 truncate flex items-center gap-1">
              <Clock className="w-3 h-3 text-slate-400" />
              {isAr ? "تاريخ الاستحقاق" : "Date Échéance"}
            </label>
            <input
              type="date"
              disabled={!isEditing}
              value={dueDate || ""}
              onChange={(e) => setDueDate(e.target.value || null)}
              className="w-full bg-slate-50 dark:bg-slate-900 disabled:bg-slate-100 dark:disabled:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-1 py-0.5 text-[11px] font-mono font-semibold h-7 outline-none"
            />
          </div>

          {/* Agence / Dépôt de Réception (Achats Usine) - lié directement à la table agences */}
          <div className="col-span-1">
            <div className="flex items-center justify-between mb-0.5">
              <label className="text-[10px] font-bold text-slate-500 uppercase tracking-tight truncate flex items-center gap-1">
                <Warehouse className="w-3 h-3 text-indigo-500" />
                Agence / Dépôt
              </label>
              <Link
                href="/admin/finance/agences"
                title="Gérer le référentiel des agences et dépôts (table agences)"
                className="text-[9px] font-semibold text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 hover:underline flex items-center gap-0.5"
              >
                Gérer ↗
              </Link>
            </div>
            <select
              disabled={!isEditing}
              value={agency}
              onChange={(e) => setAgency(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 disabled:bg-slate-100 dark:disabled:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md px-1.5 py-0.5 text-[11px] font-semibold h-7 outline-none cursor-pointer focus:ring-1 focus:ring-indigo-500"
            >
              {agency &&
                !purchaseAgencies.some((a) => a.nom.trim().toLowerCase() === agency.trim().toLowerCase()) && (
                  <option value={agency}>
                    ⚠️ {agency} (Non répertoriée)
                  </option>
                )}

              {purchaseAgencies.length === 0 && !agency ? (
                <option value="">Chargement...</option>
              ) : null}

              {purchaseAgencies.map((ag) => (
                <option key={ag.id || ag.nom} value={ag.nom}>
                  🏬 {ag.nom} {ag.ste ? `(${ag.ste})` : ''}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {viewMode === 'rapprochement' ? (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-3 shadow-xs">
          <DanoneSuiviRapprochementView
            purchaseDocs={records}
            onOpenInvoiceInF32={(factureFormatee) => {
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
            }}
          />
        </div>
      ) : viewMode === 'rendus' ? (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-xs space-y-3">
          {(() => {
            const blAudit = auditDanoneDiscrepancies({
              receptions: [{ entete: currentT32Entete, details: currentT32Details }],
            })
            const s = blAudit.summary
            return (
              <div
                className={`rounded-lg border px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2 ${
                  s.overallStatus === 'CRITICAL'
                    ? 'bg-rose-50 border-rose-300 text-rose-900'
                    : s.overallStatus === 'WARNING'
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-extrabold">
                    {s.overallStatus === 'CRITICAL'
                      ? `🚨 Audit Écarts Danone (BL ${currentT32Entete.NCommande || '—'}) : ${s.criticalCount} écart(s) critique(s)`
                      : s.overallStatus === 'WARNING'
                        ? `⚠️ Audit Écarts Danone (BL ${currentT32Entete.NCommande || '—'}) : ${s.warningCount} alerte(s)`
                        : `✅ Audit Écarts Danone (BL ${currentT32Entete.NCommande || '—'}) : conforme (≤ 0,05 DH)`}
                  </span>
                  {s.totalDiscrepanciesCount > 0 && (
                    <span className="font-mono text-[11px] bg-white/80 border border-current/25 rounded px-2 py-0.5">
                      Impact net: {s.netImpactDH > 0 ? '+' : ''}
                      {s.netImpactDH.toFixed(2)} DH · Prix:{s.byCategory.UNIT_PRICE} · TVA:{s.byCategory.TVA} · Emb:{s.byCategory.EMBALLAGE}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('rapprochement')}
                    className="px-2.5 py-1 rounded bg-white border border-slate-300 text-slate-800 font-bold text-[11px] hover:bg-slate-100 cursor-pointer"
                  >
                    🛡️ Audit Global Danone
                  </button>
                  {s.totalDiscrepanciesCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const payload = buildDanoneDiscrepancyTelegramPayload(blAudit)
                        triggerTelegramSmartAlert({
                          type: 'ECART_STOCK',
                          severity: payload.severity,
                          title: payload.title,
                          message: payload.message,
                          agency: agency || 'NADOR',
                          user: 'F32 Facturation Danone',
                        })
                      }}
                      className="px-2.5 py-1 rounded bg-amber-400 text-slate-950 font-bold text-[11px] hover:bg-amber-300 cursor-pointer"
                    >
                      ✈️ Alerte Telegram
                    </button>
                  )}
                </div>
              </div>
            )
          })()}
          <F32RendusAgenceView
            entete={currentT32Entete}
            details={currentT32Details}
            allReceptions={allT32Receptions}
            onChangeEntete={(updated) => {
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
            }}
            onChangeDetails={(updated) => {
              setLines(
                updated.map((d) => ({
                  id: `L-${d.CodeArticle}`,
                  articleCode: d.CodeArticle,
                  articleName:
                    DANONE_SUPPLIER_CATALOG.find((c) => c.codeInterne === d.CodeArticle)
                      ?.designation || d.CodeArticle,
                  prixUnitaire: d.PrixUnitaireC,
                  emballage: (() => {
                    const pkg = dynamicEmballages.find((e) => e.code === d.CodeEmballage)
                    if (pkg) return pkg.nom
                    if (d.CodeEmballage === '200') return 'D40 HAUT'
                    if (d.CodeEmballage === '250') return 'C.PLF'
                    if (d.CodeEmballage === '251') return 'Casier Tetra'
                    if (d.CodeEmballage === '335') return 'C. A LAIT'
                    return 'CASIER 24'
                  })(),
                  qteEmb: d.QteCommandee,
                  manque: d.qtesupp || 0,
                  uniteEmb: d.UniteEmballage,
                  qteTotal: d.QteTotal,
                  remise: Number((d.TauxRemise * d.QteTotal).toFixed(2)),
                  montant: Number((d.PrixUnitaireC * d.QteTotal - d.TauxRemise * d.QteTotal).toFixed(2)),
                }))
              )
            }}
          />
        </div>
      ) : showListView ? (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-xs space-y-4">
          {/* شريط الفرز العصري */}
          <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200">
                <Filter className="w-4 h-4 text-indigo-600" />
                <span>Filtrer par :</span>
              </div>

              {/* Fournisseur */}
              <div className="flex items-center gap-1.5">
                <label className="font-semibold text-slate-600 dark:text-slate-400">Fournisseur :</label>
                <select
                  value={selectedFournisseur}
                  onChange={(e) => setSelectedFournisseur(e.target.value)}
                  className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 px-2.5 py-1 text-xs text-slate-900 dark:text-white font-semibold rounded-md outline-none cursor-pointer focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-xs"
                >
                  <option value="ALL">-- Tous les Fournisseurs ({availableFournisseurs.length}) --</option>
                  {availableFournisseurs.map((frn) => (
                    <option key={frn} value={frn}>
                      {frn}
                    </option>
                  ))}
                </select>
              </div>

              {/* Année */}
              <div className="flex items-center gap-1.5">
                <label className="font-semibold text-slate-600 dark:text-slate-400">Année :</label>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 px-2.5 py-1 text-xs text-slate-900 dark:text-white font-semibold rounded-md outline-none cursor-pointer focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-xs"
                >
                  <option value="ALL">-- Toutes les Années ({availableYears.length}) --</option>
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              {/* Mois */}
              <div className="flex items-center gap-1.5">
                <label className="font-semibold text-slate-600 dark:text-slate-400">Mois :</label>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 px-2.5 py-1 text-xs text-slate-900 dark:text-white font-semibold rounded-md outline-none cursor-pointer focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-xs"
                >
                  <option value="ALL">-- Tous les Mois ({availableMonths.length}) --</option>
                  {availableMonths.map((m) => (
                    <option key={m} value={m}>
                      {MONTH_NAMES[m] || m}
                    </option>
                  ))}
                </select>
              </div>

              {/* Filtre Période : Du ... Au ... */}
              <div className="flex items-center gap-1.5">
                <label className="font-semibold text-slate-600 dark:text-slate-400">Du :</label>
                <input
                  type="date"
                  value={filterDateDebut}
                  onChange={(e) => setFilterDateDebut(e.target.value)}
                  className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 px-2 py-0.5 text-xs text-slate-900 dark:text-white font-semibold rounded-md outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-xs"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <label className="font-semibold text-slate-600 dark:text-slate-400">Au :</label>
                <input
                  type="date"
                  value={filterDateFin}
                  onChange={(e) => setFilterDateFin(e.target.value)}
                  className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 px-2 py-0.5 text-xs text-slate-900 dark:text-white font-semibold rounded-md outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-xs"
                />
              </div>

              {/* Bouton Export Excel du tableau filtré (placé à droite du champ Au date) */}
              <button
                type="button"
                onClick={exportFilteredRecordsToExcel}
                className="bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold px-2.5 py-1 rounded-md text-xs flex items-center gap-1.5 shadow-xs cursor-pointer transition-all hover:shadow"
                title="Exporter la liste filtrée sous Excel"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export Excel</span>
              </button>

              {/* Reset */}
              {(selectedFournisseur !== 'ALL' || selectedYear !== 'ALL' || selectedMonth !== 'ALL' || filterDateDebut || filterDateFin) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFournisseur('ALL')
                    setSelectedYear('ALL')
                    setSelectedMonth('ALL')
                    setFilterDateDebut('')
                    setFilterDateFin('')
                  }}
                  className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold px-2.5 py-1 rounded-md text-[11px] flex items-center gap-1 transition-colors"
                >
                  ✕ Réinitialiser
                </button>
              )}
            </div>

            {/* إحصائيات */}
            <div className="flex items-center gap-3 font-mono font-bold text-[11px]">
              <span className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                Documents: <strong className="text-indigo-600 dark:text-indigo-400">{filteredRecords.length}</strong> / {records.length}
              </span>
              <span className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                Brut: {formatAmount(filteredTotals.totalBrut)} DH
              </span>
              <span className="px-2.5 py-1 rounded-md bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300">
                Total Net: {formatAmount(filteredTotals.totalMontant)} DH
              </span>
            </div>
          </div>

          {/* جدول القائمة */}
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
            <table className="w-full border-collapse text-xs text-left">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5">N° Bon Réception</th>
                  <th className="px-3 py-2.5">N° Facture</th>
                  <th className="px-3 py-2.5">Fournisseur</th>
                  <th className="px-3 py-2.5">Vendeur</th>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5 text-right">Montant Brut</th>
                  <th className="px-3 py-2.5 text-right">Total Remise</th>
                  <th className="px-3 py-2.5 text-right">Montant Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                {filteredRecords.map((rec) => {
                  const originalIdx = records.findIndex((r) => r.id === rec.id)
                  const montantBrut = (rec.totalMontant || 0) + (rec.totalRemise || 0)
                  return (
                    <tr
                      key={rec.id}
                      className="hover:bg-indigo-50/40 dark:hover:bg-slate-800/60 cursor-pointer transition-colors"
                      onClick={() => {
                        setCurrentIndex(originalIdx !== -1 ? originalIdx : 0)
                        loadRecordIntoForm(rec)
                        setShowListView(false)
                      }}
                    >
                      <td className="px-3 py-2 font-bold text-slate-700 dark:text-slate-300">
                        {rec.docType}
                      </td>
                      <td className="px-3 py-2 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        {rec.bonReception}
                      </td>
                      <td className="px-3 py-2 font-mono">{rec.nFacture}</td>
                      <td className="px-3 py-2 font-semibold text-slate-900 dark:text-white">
                        {resolveDisplaySupplier(rec.fournisseur)}
                      </td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-400">{resolveDisplayChauffeur(rec.chauffeur)}</td>
                      <td className="px-3 py-2 font-mono text-slate-600 dark:text-slate-400">{formatDate(rec.dateAchat)}</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold text-slate-800 dark:text-slate-200">
                        {formatAmount(montantBrut)} DH
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-500">
                        {formatAmount(rec.totalRemise)} DH
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-indigo-600 dark:text-indigo-400">
                        {formatAmount(rec.totalMontant)} DH
                      </td>
                    </tr>
                  )
                })}
                {filteredRecords.length === 0 && (
                  <tr>
                    <td colSpan={9} className="text-center py-8 text-slate-400 italic">
                      Aucun document trouvé pour les filtres sélectionnés.
                    </td>
                  </tr>
                )}
              </tbody>
              {filteredRecords.length > 0 && (
                <tfoot>
                  <tr className="bg-slate-50 dark:bg-slate-800/80 font-bold border-t border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white">
                    <td colSpan={6} className="px-3 py-2.5 text-right font-bold">
                      TOTAL ({filteredRecords.length} documents) :
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                      {formatAmount(filteredTotals.totalBrut)} DH
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-600 dark:text-slate-400">
                      {formatAmount(filteredTotals.totalRemise)} DH
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-indigo-600 dark:text-indigo-400">
                      {formatAmount(filteredTotals.totalMontant)} DH
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      ) : (
        <>
          {/* 3. جدول الأصناف العصري ذو المساحة القصوى (Maximized Table Card - 20+ Rows Visible) */}
          <div
            className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden flex flex-col flex-1"
            style={{ minHeight: '520px' }}
          >
            {/* Toolbar */}
            <div className="px-3 py-1.5 bg-slate-50/80 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-indigo-500" />
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Articles Réceptionnés
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70">
                  {lines.length} lignes
                </span>
              </div>

              <div className="flex items-center gap-2">
                {/* Filter Ordered */}
                <button
                  type="button"
                  onClick={() => setFilterOnlyOrdered(!filterOnlyOrdered)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg border transition-all ${
                    filterOnlyOrdered
                      ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                      : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:bg-slate-50'
                  }`}
                  title={filterOnlyOrdered ? 'Afficher tous les articles du catalogue (Cmd67)' : 'Filtrer: afficher uniquement les articles saisis (Cmd17)'}
                >
                  <Filter className="w-3 h-3" />
                  <span>{filterOnlyOrdered ? 'Tout le catalogue (Cmd67)' : 'Saisis uniquement (Cmd17)'}</span>
                </button>

                {/* Move buttons */}
                <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 p-0.5">
                  <button
                    type="button"
                    disabled={!isEditing || activeRowIndex <= 0}
                    onClick={() => handleMoveLine('up')}
                    className="p-1 hover:bg-slate-100 dark:hover:bg-slate-600 rounded text-slate-600 dark:text-slate-300 disabled:opacity-30"
                    title="Monter la ligne"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={!isEditing || activeRowIndex >= lines.length - 1}
                    onClick={() => handleMoveLine('down')}
                    className="p-1 hover:bg-slate-100 dark:hover:bg-slate-600 rounded text-slate-600 dark:text-slate-300 disabled:opacity-30"
                    title="Descendre la ligne"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Add Line */}
                <button
                  type="button"
                  onClick={handleAddLine}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ajouter Ligne</span>
                </button>
              </div>
            </div>

            {/* Table Scroll Area مع أقصى مساحة عمودية (Maximized Viewport) */}
            <div
              className="overflow-x-auto overflow-y-auto flex-1 border-b border-slate-200 dark:border-slate-700"
              style={{ minHeight: '450px', maxHeight: 'calc(100vh - 310px)' }}
            >
              <table className="w-full border-collapse text-xs text-left">
                <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-slate-800 backdrop-blur text-slate-700 dark:text-slate-200 font-bold text-[11px] border-b border-slate-200 dark:border-slate-700 shadow-xs">
                  <tr className="h-8">
                    <th className="w-8 py-1 px-1 text-center">#</th>
                    <th className="py-1 px-2 w-24">Réf Usine</th>
                    <th className="py-1 px-2.5 min-w-[280px]">Désignation Article</th>
                    <th className="py-1 px-2 text-right w-24">P.U Brut</th>
                    <th className="py-1 px-2 text-center w-28">Emballage</th>
                    <th className="py-1 px-2 text-right w-20">Qté Emb</th>
                    <th className="py-1 px-2 text-right w-20">Manque</th>
                    <th className="py-1 px-2 text-right w-16">Colisage</th>
                    <th className="py-1 px-2 text-right w-24 font-bold text-slate-900 dark:text-white">
                      Qté Totale
                    </th>
                    <th className="py-1 px-2 text-right w-24">Remise (DH)</th>
                    <th className="py-1 px-3 text-right w-32 font-bold text-slate-900 dark:text-white">
                      Montant Net
                    </th>
                    <th className="w-8 py-1 px-1 text-center"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                  {displayedLines.map(({ line, originalIndex }) => {
                    const qteTotal = calcLineQteTotal(line)
                    const montant = calcLineMontant(line)
                    const isSelected = originalIndex === activeRowIndex

                    return (
                      <tr
                        key={line.id}
                        onClick={() => setActiveRowIndex(originalIndex)}
                        className={`transition-colors cursor-pointer border-b border-slate-100 dark:border-slate-800/80 ${
                          isSelected
                            ? 'bg-indigo-50/70 dark:bg-indigo-950/40 font-medium'
                            : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/50'
                        }`}
                        style={{ height: '32px' }}
                      >
                        <td className="text-center py-0.5 px-1 font-mono text-[10px] text-slate-400">
                          {isSelected ? (
                            <span className="w-2 h-2 rounded-full bg-indigo-600 inline-block" />
                          ) : (
                            originalIndex + 1
                          )}
                        </td>

                        {/* Réf */}
                        <td className="py-0.5 px-1.5 font-mono text-xs font-bold text-indigo-700 dark:text-indigo-400">
                          <input
                            type="text"
                            disabled={!isEditing}
                            value={resolveLineRef(line, sharedArticlesMap)}
                            onChange={(e) =>
                              handleUpdateLine(originalIndex, 'ref', e.target.value)
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                if (originalIndex < lines.length - 1) setActiveRowIndex(originalIndex + 1)
                                else if (isEditing) handleAddLine()
                              }
                            }}
                            placeholder="C1003..."
                            className="w-full bg-transparent border-0 font-mono font-bold outline-none focus:ring-1 focus:ring-indigo-500 rounded px-1 h-6 text-xs"
                          />
                        </td>

                        {/* Désignation */}
                        <td className="py-0.5 px-2">
                          {!isEditing ? (
                            <div
                              className="font-semibold text-slate-900 dark:text-white truncate max-w-md text-xs leading-tight"
                              title={line.articleName || ''}
                            >
                              {line.articleName || '-- Sélectionner Article --'}
                            </div>
                          ) : (
                            <select
                              value={line.articleName || ''}
                              onChange={(e) =>
                                handleUpdateLine(originalIndex, 'articleName', e.target.value)
                              }
                              className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded px-1.5 h-6 text-xs font-medium text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-indigo-500"
                            >
                              <option value="">-- Sélectionner Article --</option>
                              {line.articleName &&
                                !allAvailableCatalogItems.some((a) => a.designation === line.articleName) && (
                                  <option value={line.articleName}>{line.articleName}</option>
                                )}
                              {allAvailableCatalogItems.map((art) => (
                                <option key={`${art.codeInterne}-${art.designation}`} value={art.designation}>
                                  {art.refUsine ? `[${art.refUsine}] ` : ''}{art.designation}
                                </option>
                              ))}
                            </select>
                          )}
                        </td>

                        {/* Prix Unitaire */}
                        <td className="py-0.5 px-1.5 text-right">
                          <input
                            type="number"
                            step="0.01"
                            disabled={!isEditing}
                            value={line.prixUnitaire}
                            onChange={(e) =>
                              handleUpdateLine(
                                originalIndex,
                                'prixUnitaire',
                                parseFloat(e.target.value) || 0
                              )
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                if (originalIndex < lines.length - 1) setActiveRowIndex(originalIndex + 1)
                                else if (isEditing) handleAddLine()
                              }
                            }}
                            className="w-full bg-transparent text-right font-mono font-semibold text-slate-800 dark:text-slate-200 outline-none focus:ring-1 focus:ring-indigo-500 rounded px-1 h-6 text-xs"
                          />
                        </td>

                        {/* Emballage */}
                        <td className="py-0.5 px-1.5 text-center">
                          <select
                            disabled={!isEditing}
                            value={resolveDisplayEmballage(line.emballage)}
                            onChange={(e) =>
                              handleUpdateLine(originalIndex, 'emballage', e.target.value)
                            }
                            className="w-full bg-transparent text-center text-[11px] font-medium text-slate-700 dark:text-slate-300 outline-none focus:ring-1 focus:ring-indigo-500 rounded px-1 h-6 cursor-pointer"
                          >
                            {allPackagingList.map((pkg) => (
                              <option key={pkg.id || pkg.code || pkg.nom} value={pkg.nom}>
                                {getEmballageAbbreviation(pkg)} ({pkg.nom}) {pkg.typeEmballage === 'PERDU' ? '• Non consigné' : ''}
                              </option>
                            ))}
                          </select>
                        </td>

                        {/* Qté Emb */}
                        <td className="py-0.5 px-1.5 text-right">
                          <input
                            type="number"
                            disabled={!isEditing}
                            value={line.qteEmb}
                            onChange={(e) =>
                              handleUpdateLine(
                                originalIndex,
                                'qteEmb',
                                parseInt(e.target.value) || 0
                              )
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                if (originalIndex < lines.length - 1) setActiveRowIndex(originalIndex + 1)
                                else if (isEditing) handleAddLine()
                              }
                            }}
                            className="w-full bg-transparent text-right font-mono font-bold text-slate-900 dark:text-white outline-none focus:ring-1 focus:ring-indigo-500 rounded px-1 h-6 text-xs"
                          />
                        </td>

                        {/* Manque */}
                        <td className="py-0.5 px-1.5 text-right">
                          <input
                            type="number"
                            disabled={!isEditing}
                            value={line.manque || ''}
                            onChange={(e) =>
                              handleUpdateLine(
                                originalIndex,
                                'manque',
                                parseInt(e.target.value) || 0
                              )
                            }
                            className="w-full bg-transparent text-right font-mono text-rose-600 dark:text-rose-400 outline-none focus:ring-1 focus:ring-indigo-500 rounded px-1 h-6 text-xs"
                          />
                        </td>

                        {/* Unité Emb */}
                        <td className="py-0.5 px-1.5 text-right font-mono text-slate-500">
                          <input
                            type="number"
                            disabled={!isEditing}
                            value={line.uniteEmb}
                            onChange={(e) =>
                              handleUpdateLine(
                                originalIndex,
                                'uniteEmb',
                                parseInt(e.target.value) || 1
                              )
                            }
                            className="w-full bg-transparent text-right font-mono text-slate-500 outline-none focus:ring-1 focus:ring-indigo-500 rounded px-1 h-6 text-xs"
                          />
                        </td>

                        {/* Qté Totale */}
                        <td className="py-0.5 px-1.5 text-right font-mono font-bold text-slate-900 dark:text-white text-xs">
                          {qteTotal}
                        </td>

                        {/* Remise */}
                        <td className="py-0.5 px-1.5 text-right">
                          <input
                            type="number"
                            step="0.01"
                            disabled={!isEditing}
                            value={line.remise}
                            onChange={(e) =>
                              handleUpdateLine(
                                originalIndex,
                                'remise',
                                parseFloat(e.target.value) || 0
                              )
                            }
                            className="w-full bg-transparent text-right font-mono text-slate-600 dark:text-slate-400 outline-none focus:ring-1 focus:ring-indigo-500 rounded px-1 h-6 text-xs"
                          />
                        </td>

                        {/* Montant Net */}
                        <td className="py-0.5 px-2 text-right font-mono font-bold text-indigo-700 dark:text-indigo-400 text-xs">
                          {formatAmount(montant)} DH
                        </td>

                        {/* Delete Button */}
                        <td className="py-0.5 px-1 text-center">
                          {isEditing && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleDeleteLine(originalIndex)
                              }}
                              title="Supprimer la ligne"
                              className="p-1 text-slate-400 hover:text-rose-600 transition-colors rounded"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  })}

                  {/* السطر الأخير لإضافة صنف جديد */}
                  <tr
                    onClick={handleAddLine}
                    className="bg-slate-50/50 hover:bg-indigo-50/40 dark:hover:bg-slate-800 transition-colors cursor-pointer h-7"
                  >
                    <td
                      colSpan={12}
                      className="py-1 px-4 text-center text-xs font-semibold text-indigo-600 dark:text-indigo-400"
                    >
                      + Cliquer ici pour ajouter une nouvelle ligne d&apos;article (*)
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* شريط الإجماليات والتنقل للأسطر فائق الأناقة والضغط */}
            <div className="px-3 py-1 bg-slate-50/90 dark:bg-slate-800/90 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
              <div className="flex items-center gap-1 font-medium text-slate-600 dark:text-slate-400">
                <span>Ligne :</span>
                <button
                  type="button"
                  onClick={() => setActiveRowIndex(0)}
                  className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded disabled:opacity-40"
                  title="Première"
                  disabled={lines.length === 0}
                >
                  <ChevronFirst className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveRowIndex((prev) => Math.max(0, prev - 1))}
                  className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded disabled:opacity-40"
                  title="Précédente"
                  disabled={lines.length === 0}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono font-bold text-slate-900 dark:text-white px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                  {lines.length > 0 ? activeRowIndex + 1 : 0}
                </span>
                <span>sur {lines.length}</span>
                <button
                  type="button"
                  onClick={() =>
                    setActiveRowIndex((prev) =>
                      Math.min(Math.max(0, lines.length - 1), prev + 1)
                    )
                  }
                  className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded disabled:opacity-40"
                  title="Suivante"
                  disabled={lines.length === 0}
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveRowIndex(Math.max(0, lines.length - 1))}
                  className="p-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded disabled:opacity-40"
                  title="Dernière"
                  disabled={lines.length === 0}
                >
                  <ChevronLast className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* شارات اختصارات لوحة المفاتيح السريعة */}
              <div className="hidden lg:flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-600 dark:text-slate-300">⌨️ Raccourcis :</span>
                <span className="inline-flex items-center gap-1"><kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 font-mono text-[10px]">Enter</kbd> Suivant</span>
                <span className="inline-flex items-center gap-1"><kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 font-mono text-[10px]">Ctrl+S</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 font-mono text-[10px]">F10</kbd> Enregistrer</span>
                <span className="inline-flex items-center gap-1"><kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 font-mono text-[10px]">Esc</kbd> Annuler</span>
              </div>

              <div className="flex items-center gap-3 font-semibold text-xs">
                <span className="text-slate-600 dark:text-slate-400">
                  Total Lignes : <strong className="text-slate-900 dark:text-white font-mono">{lines.length} articles</strong>
                </span>
                <span className="text-slate-600 dark:text-slate-400">
                  Remise : <strong className="text-slate-900 dark:text-white font-mono">{formatAmount(summaryTotals.remise)} DH</strong>
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-bold font-mono shadow-xs">
                  Total Net : {formatAmount(summaryTotals.montant)} DH
                </span>
              </div>
            </div>
          </div>

          {/* 4. شريط المطابقة السريع والعهد القابل للطي (Collapsible Emballage & Logistics Drawer) */}
          <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 shadow-xs shrink-0 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-3 font-medium">
                <span className="text-slate-500">
                  Circuit: <strong className="text-slate-900 dark:text-white font-mono">{circuitUsine}</strong>
                </span>
                <span className="text-slate-500">
                  Brut HT: <strong className="text-slate-900 dark:text-white font-mono">{formatAmount(summaryTotals.montant + summaryTotals.remise)} DH</strong>
                </span>
                <span className="text-rose-600">
                  Remise: <strong className="font-mono">-{formatAmount(summaryTotals.remise)} DH</strong>
                </span>
                {consignationTotal.details.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-200 font-mono font-bold">
                    Consignation: {formatAmount(consignationTotal.total)} DH
                  </span>
                )}
                <span className="px-2.5 py-0.5 rounded-lg bg-slate-900 dark:bg-slate-700 text-white font-bold font-mono">
                  Total TTC: {formatAmount(summaryTotals.montant + consignationTotal.total)} DH
                </span>
              </div>

              {/* Toggle Emballage Drawer Button */}
              <button
                type="button"
                onClick={() => setShowEmballageSection(!showEmballageSection)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200/70 transition-colors cursor-pointer"
                title="Afficher ou masquer la matrice de suivi des الصناديق و التغليف"
              >
                <Boxes className="w-3.5 h-3.5" />
                <span>{showEmballageSection ? 'Masquer Emballages ▲' : 'Suivi Emballages ▼'}</span>
              </button>
            </div>

            {/* الدرج المنبثق لتتبع الأغلفة (يظهر فقط عند النقر لتوفير أكبر مساحة ممكنة للأسطر) */}
            {showEmballageSection && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4 overflow-x-auto pb-1">
                  <div className="grid grid-cols-[60px_repeat(6,76px)] gap-2 items-center text-xs">
                    <div></div>
                    {activeEmballageColumns.map((col) => (
                      <div
                        key={`col-${col.key}`}
                        className="text-center font-bold text-[11px] text-slate-700 dark:text-slate-300 truncate"
                        title={`${(col as any).fullName || col.label} — Abrév: ${col.label} (${col.prix} DH) - Code: ${col.code}`}
                      >
                        <span className="truncate block">{col.label}</span>
                      </div>
                    ))}

                    {/* Reçus */}
                    <div className="font-semibold text-slate-600 dark:text-slate-400 text-right pr-1 text-[11px]">
                      Reçus:
                    </div>
                    {activeEmballageColumns.map((col) => (
                      <input
                        key={`recus-${col.key}`}
                        type="number"
                        disabled={!isEditing}
                        value={
                          embRecus[col.key] !== undefined && embRecus[col.key] !== 0
                            ? embRecus[col.key]
                            : col.key === 'paletteBois'
                            ? 22
                            : ''
                        }
                        onChange={(e) => {
                          if (!isEditing) setIsEditing(true)
                          setEmbRecus({
                            ...embRecus,
                            [col.key]: parseInt(e.target.value) || 0,
                          })
                        }}
                        className="bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md py-0.5 text-center font-mono font-bold text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all h-7"
                      />
                    ))}

                    {/* Manque */}
                    <div className="font-semibold text-slate-600 dark:text-slate-400 text-right pr-1 text-[11px]">
                      Manque:
                    </div>
                    {activeEmballageColumns.map((col) => (
                      <input
                        key={`manque-${col.key}`}
                        type="number"
                        disabled={!isEditing}
                        value={embManque[col.key] ? embManque[col.key] : ''}
                        onChange={(e) => {
                          if (!isEditing) setIsEditing(true)
                          setEmbManque({
                            ...embManque,
                            [col.key]: parseInt(e.target.value) || 0,
                          })
                        }}
                        className="bg-slate-50 dark:bg-slate-900 border border-rose-300 dark:border-rose-900/60 rounded-md py-0.5 text-center font-mono font-bold text-xs text-rose-600 dark:text-rose-400 outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all h-7"
                      />
                    ))}
                  </div>

                  <div className="flex flex-col items-center gap-1">
                    {/* زر Calculer Emballage العصري */}
                    <button
                      type="button"
                      onClick={handleCalculerEmballage}
                      className="inline-flex flex-col items-center justify-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 transition-colors shadow-xs h-[56px] cursor-pointer"
                      title="Calculer les الصناديق و التغليف تلقائياً"
                    >
                      <Calculator className="w-4 h-4" />
                      <span className="text-[10px] font-bold">Calculer Emballage</span>
                    </button>
                    <Link
                      href="/admin/finance/emballages"
                      title="المرجع الخاص بالصناديق و التغليف"
                      className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 hover:underline"
                    >
                      <span>Gérer Emballages</span>
                      <ArrowUpRight className="w-2.5 h-2.5" />
                    </Link>
                  </div>
                </div>

                {/* تفاصيل الصنف النشط (Achat, Vente POS, Stock) */}
                {lines[activeRowIndex] && (
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/40 border border-sky-200 text-sky-900 dark:text-sky-100">
                      <strong>🛒 Achat:</strong> {lines[activeRowIndex].prixUnitaire} DH/u
                    </div>
                    <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-emerald-900 dark:text-emerald-100">
                      <strong>🏷️ POS:</strong> {(lines[activeRowIndex].prixUnitaire * 1.15).toFixed(2)} DH
                    </div>
                    <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-amber-900 dark:text-amber-100">
                      <strong>📦 Stock:</strong> +{calcLineQteTotal(lines[activeRowIndex])} u
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {/* 5. شريط الأزرار والتنقل السفلي العصري (Sticky Bottom Toolbar) */}
      <div className="sticky bottom-2 z-30 bg-white/95 dark:bg-slate-800/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-lg flex flex-wrap items-center justify-between gap-3 mt-auto">
        {/* أزرار التنقل بين السجلات */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleNavigation('Premier')}
            disabled={isEditing || records.length === 0}
            className="p-2 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-slate-700/60 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 disabled:opacity-40 transition-colors cursor-pointer"
            title="Premier (|<)"
          >
            <ChevronFirst className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleNavigation('Precedent')}
            disabled={isEditing || records.length === 0}
            className="p-2 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-slate-700/60 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 disabled:opacity-40 transition-colors cursor-pointer"
            title="Précédent (<)"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-mono">
            {records.length > 0 ? currentIndex + 1 : 0} / {records.length}
          </span>
          <button
            type="button"
            onClick={() => handleNavigation('Suivant')}
            disabled={isEditing || records.length === 0}
            className="p-2 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-slate-700/60 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 disabled:opacity-40 transition-colors cursor-pointer"
            title="Suivant (>)"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handleNavigation('Dernier')}
            disabled={isEditing || records.length === 0}
            className="p-2 rounded-lg bg-slate-50 hover:bg-slate-100 dark:bg-slate-700/60 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 disabled:opacity-40 transition-colors cursor-pointer"
            title="Dernier (>|)"
          >
            <ChevronLast className="w-4 h-4" />
          </button>
        </div>

        {/* أزرار العمليات CRUD */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => applyPreparationEcran2('Ajouter')}
            disabled={isEditing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-emerald-600" />
            <span>Ajouter</span>
          </button>

          <button
            type="button"
            onClick={handleModifierClick}
            disabled={isEditing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Edit3 className="w-4 h-4 text-amber-600" />
            <span>Modifier</span>
          </button>

          <button
            type="button"
            onClick={() => applyPreparationEcran2('Supprimer')}
            disabled={isEditing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 text-rose-700 dark:text-rose-200 border border-rose-200 dark:border-rose-900 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Trash2 className="w-4 h-4 text-rose-600" />
            <span>Supprimer</span>
          </button>

          <button
            type="button"
            onClick={handleValiderClick}
            disabled={!isEditing || isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>{isSaving ? 'Enregistrement...' : 'Valider & Enregistrer'}</span>
          </button>

          <button
            type="button"
            onClick={() => applyPreparationEcran2('Annuler')}
            disabled={!isEditing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Annuler</span>
          </button>

          <button
            type="button"
            onClick={() => setShowReportModal(true)}
            disabled={isEditing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors disabled:opacity-50 cursor-pointer"
            title="Imprimer les états et rapports associés"
          >
            <Printer className="w-4 h-4 text-slate-600 dark:text-slate-300" />
            <span>Imprimer</span>
          </button>

          <div ref={achatsStatsRef} className="relative">
            <button
              type="button"
              onClick={() => setShowStatsDropdown(!showStatsDropdown)}
              disabled={isEditing}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-800 transition-colors disabled:opacity-50 cursor-pointer shadow-2xs"
              title="Hub des rapports et statistiques d'achats"
            >
              <BarChart3 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Rapports & Statistiques Achats</span>
              <ChevronDown className="w-3.5 h-3.5 text-indigo-500" />
            </button>

            {showStatsDropdown && (
              <div className="absolute right-0 top-full mt-1.5 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl p-1.5 z-50 text-xs flex flex-col gap-1 animate-in fade-in zoom-in-95 duration-100">
                <div className="px-2.5 py-1 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  Analyses & États Achats
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRecapModalConfig({ isOpen: true, initialType: 'article' })
                    setShowStatsDropdown(false)
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg flex items-center gap-2 hover:bg-indigo-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer transition-colors"
                >
                  <FileBarChart2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <div>
                    <div className="font-bold">Synthèse Périodique des Réceptions</div>
                    <div className="text-[10px] text-slate-400">Par Article, Famille & Écarts</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowReceptionParMoisModal(true)
                    setShowStatsDropdown(false)
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg flex items-center gap-2 hover:bg-emerald-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer transition-colors"
                >
                  <Calendar className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <div>
                    <div className="font-bold">Réceptions par Mois (12 Mois)</div>
                    <div className="text-[10px] text-slate-400">Matrice annuelle par famille</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowRistournesModal(true)
                    setShowStatsDropdown(false)
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg flex items-center gap-2 hover:bg-blue-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer transition-colors"
                >
                  <FileSpreadsheet className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <div>
                    <div className="font-bold">État des Ristournes par Gamme</div>
                    <div className="text-[10px] text-slate-400">Calcul des remises et marges</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowF70Modal(true)
                    setShowStatsDropdown(false)
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg flex items-center gap-2 hover:bg-cyan-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer transition-colors"
                >
                  <Target className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                  <div>
                    <div className="font-bold">Comparatif Objectifs vs Achats</div>
                    <div className="text-[10px] text-slate-400">Objectif agence Danone Nador</div>
                  </div>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => window.history.back()}
            disabled={isEditing}
            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Fermer</span>
          </button>
        </div>
      </div>

      {/* 6. نافذة معاينة وطباعة تقارير الشراء والمخزون الرسمية العصرية */}
      {showReportModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 max-w-4xl w-full p-6 text-slate-900 dark:text-white shadow-2xl max-h-[92vh] overflow-y-auto">
            {/* شريط اختيار التقرير والتحكم */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4 mb-4 print:hidden">
              <div className="flex items-center gap-2">
                <span className="font-bold text-xs text-slate-500 uppercase tracking-wider">État :</span>
                <button
                  type="button"
                  onClick={() => setReportType('E32')}
                  className={`px-3 py-1.5 font-bold text-xs rounded-lg transition-all ${
                    reportType === 'E32'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  📄 Bon de Réception
                </button>
                <button
                  type="button"
                  onClick={() => setReportType('E34')}
                  className={`px-3 py-1.5 font-bold text-xs rounded-lg transition-all ${
                    reportType === 'E34'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  📑 Facture Réception
                </button>
                <button
                  type="button"
                  onClick={() => setReportType('STOCK')}
                  className={`px-3 py-1.5 font-bold text-xs rounded-lg transition-all ${
                    reportType === 'STOCK'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  📦 Mouvements de Stock
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowReportModal(false)
                    setRecapModalConfig({ isOpen: true, initialType: 'article' })
                  }}
                  className="px-3 py-1.5 font-bold text-xs rounded-lg transition-all bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 border border-indigo-200 dark:border-indigo-800"
                >
                  📊 Hub États Périodiques
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-4 py-1.5 rounded-lg text-xs shadow-xs transition-colors"
                >
                  <Printer className="w-4 h-4" />
                  <span>Imprimer</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold px-4 py-1.5 rounded-lg text-xs transition-colors"
                >
                  Fermer
                </button>
              </div>
            </div>

            {/* محتوى التقرير الطباعي */}
            <div className="text-black bg-white p-2">
              {/* ترويسة التقرير الرسمية */}
              <div className="flex justify-between items-start border-b-2 border-slate-900 pb-3 mb-4">
                <div>
                  <h2 className="text-base font-black tracking-wide">
                    {reportType === 'E32' && 'ÉTAT : BON DE RÉCEPTION & COMMANDE'}
                    {reportType === 'E34' && 'ÉTAT : FACTURE RÉCEPTION & ACHAT'}
                    {reportType === 'STOCK' && 'ÉTAT : MOUVEMENTS DE STOCK & ENTRÉES DÉPÔT'}
                  </h2>
                  <p className="text-xs text-gray-800">
                    Société : <strong>SALGES</strong> | Agence : <strong>{agency}</strong>
                  </p>
                  <p className="text-xs text-gray-800">
                    Fournisseur : <strong>{fournisseur}</strong> | Vendeur : <strong>{chauffeur}</strong>
                  </p>
                </div>
                <div className="text-right text-xs">
                  <p className="font-bold">Bon Réception : {bonReception}</p>
                  <p className="font-bold">N° Facture : {nFacture}</p>
                  <p>Date : {formatDate(dateAchat)}</p>
                  <p className="text-[11px] text-gray-600">Circuit Usine : {circuitUsine}</p>
                </div>
              </div>

              {/* جدول تفاصيل المواد */}
              <table className="w-full border-collapse border border-black text-xs mb-4">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-black px-2 py-1 text-left w-20">Ref</th>
                    <th className="border border-black px-2 py-1 text-left">Désignation Article</th>
                    <th className="border border-black px-2 py-1 text-center w-20">Emballage</th>
                    <th className="border border-black px-2 py-1 text-right w-16">Qté Emb</th>
                    <th className="border border-black px-2 py-1 text-right w-16">Unité</th>
                    <th className="border border-black px-2 py-1 text-right w-20 font-bold">Qté Totale</th>
                    {reportType === 'STOCK' ? (
                      <>
                        <th className="border border-black px-2 py-1 text-right w-24">Type Mouvement</th>
                        <th className="border border-black px-2 py-1 text-right w-24 font-bold">Entrée Stock</th>
                      </>
                    ) : (
                      <>
                        <th className="border border-black px-2 py-1 text-right w-20">P.U HT</th>
                        <th className="border border-black px-2 py-1 text-right w-20">Remise</th>
                        <th className="border border-black px-2 py-1 text-right w-24 font-bold">Montant HT</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l) => {
                    const qteTotal = calcLineQteTotal(l)
                    const montant = calcLineMontant(l)
                    return (
                      <tr key={l.id} className="border-b border-gray-400">
                        <td className="border border-black px-2 py-1 font-mono font-bold text-sky-950">
                          {resolveLineRef(l, sharedArticlesMap) || l.articleCode || '-'}
                        </td>
                        <td className="border border-black px-2 py-1 font-bold">{l.articleName}</td>
                        <td className="border border-black px-2 py-1 text-center">{l.emballage}</td>
                        <td className="border border-black px-2 py-1 text-right">{l.qteEmb}</td>
                        <td className="border border-black px-2 py-1 text-right">{l.uniteEmb}</td>
                        <td className="border border-black px-2 py-1 text-right font-bold">{qteTotal}</td>
                        {reportType === 'STOCK' ? (
                          <>
                            <td className="border border-black px-2 py-1 text-right text-green-800 font-semibold">
                              ENTRÉE ACHAT
                            </td>
                            <td className="border border-black px-2 py-1 text-right font-bold text-green-900">
                              +{qteTotal}
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="border border-black px-2 py-1 text-right">
                              {formatAmount(l.prixUnitaire)}
                            </td>
                            <td className="border border-black px-2 py-1 text-right">
                              {formatAmount(l.remise)}
                            </td>
                            <td className="border border-black px-2 py-1 text-right font-bold">
                              {formatAmount(montant)}
                            </td>
                          </>
                        )}
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              {/* تفاصيل التغليف والصناديق */}
              {(reportType === 'E32' || reportType === 'STOCK') && (
                <div className="border border-black p-2.5 mb-4 bg-gray-50 text-xs">
                  <h4 className="font-bold text-[11px] uppercase mb-1.5 text-blue-950">
                    📦 Suivi Emballages &amp; Supports de Manutention
                  </h4>
                  <div className="grid grid-cols-6 gap-2 text-center border-t border-gray-400 pt-1.5">
                    {activeEmballageColumns.map((col) => (
                      <div key={`rpt-emb-${col.key}`} className="border border-gray-400 p-1 bg-white">
                        <p className="font-bold text-[10px] text-blue-900">{col.label}</p>
                        <p className="text-[11px]">
                          Reçus: <strong>{embRecus[col.key] || (col.key === 'paletteBois' ? 22 : 0)}</strong>
                        </p>
                        <p className="text-[11px] text-red-700">
                          Manque: <strong>{embManque[col.key] || 0}</strong>
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ملخص المبالغ */}
              <div className="grid grid-cols-2 gap-4 text-xs border-t-2 border-black pt-3">
                <div className="space-y-1">
                  <p>🚚 Circuit Usine : <strong>{circuitUsine}</strong></p>
                  <p>📋 Total Références : <strong>{lines.length} articles</strong></p>
                </div>
                <div className="text-right space-y-1">
                  <p>Total Remise HT : <strong>{formatAmount(summaryTotals.remise)} DH</strong></p>
                  <p className="text-sm font-bold bg-yellow-100 inline-block px-3 py-1 border border-black">
                    TOTAL NET HT : {formatAmount(summaryTotals.montant)} DH
                  </p>
                </div>
              </div>

              {/* توقيعات */}
              <div className="grid grid-cols-3 gap-4 text-xs mt-8 pt-4 border-t border-dashed border-gray-400 text-center">
                <div className="border border-gray-400 p-3 h-20">
                  <p className="font-bold underline">Visa Vendeur</p>
                </div>
                <div className="border border-gray-400 p-3 h-20">
                  <p className="font-bold underline">Visa Magasinier / Stock</p>
                </div>
                <div className="border border-gray-400 p-3 h-20">
                  <p className="font-bold underline">Visa Direction / Comptabilité</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* 7. نافذة التقارير الدورية الموحدة (Consolidated Period Reports Hub - F32) */}
      <F32RecapReceptionsModal
        isOpen={recapModalConfig.isOpen}
        onClose={() => setRecapModalConfig((prev) => ({ ...prev, isOpen: false }))}
        initialFournisseur={fournisseur}
        initialChauffeur={chauffeur}
        initialDateDebut={dateAchat}
        initialDateFin={dateAchat}
        initialReportType={recapModalConfig.initialType}
      />

      {/* 8. نافذة مصفوفة الاستلامات السنوية حسب الشهر والعائلة (F32 Réception Par Mois) */}
      <F32ReceptionParMoisModal
        isOpen={showReceptionParMoisModal}
        onClose={() => setShowReceptionParMoisModal(false)}
        initialFournisseur={fournisseur}
      />

      {/* 9. نافذة وحسابات تخفيضات الشراء حسب العائلة والنوع (F32 État des Ristournes Par Gamme) */}
      {showRistournesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4">
          <div className="w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-lg shadow-2xl bg-[#ece9d8]">
            <F32RecapRistournesAccessForm onClose={() => setShowRistournesModal(false)} />
          </div>
        </div>
      )}

      {/* 10. نافذة مقارنة أهداف الشراء ومشتريات الوكالة حسب العائلة (F70 Comparatif Obj / Achat Agence) */}
      {showF70Modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4">
          <div className="w-full max-w-5xl max-h-[94vh] overflow-y-auto rounded-lg shadow-2xl bg-[#ece9d8]">
            <F70ComparatifObjAchatAgenceAccessForm initialFluxMode={searchParams.get('flux') === 'vente' ? 'vente' : 'achat'} onClose={() => setShowF70Modal(false)} />
          </div>
        </div>
      )}
    </div>
  )
}

export default function AchatsAccessPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-full flex-1 flex items-center justify-center p-8 text-sm font-semibold text-slate-600">
          Chargement des achats et réceptions...
        </div>
      }
    >
      <AchatsAccessContent />
    </Suspense>
  )
}
