'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import {
  AlertCircle,
  AlertTriangle,
  ArrowRightLeft,
  Boxes,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ExternalLink,
  FileSpreadsheet,
  Filter,
  Info,
  Layers,
  ListPlus,
  Package,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Truck,
  Warehouse,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { formatAmount, formatDate } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useLanguage } from '@/lib/context/LanguageContext'
import {
  getEmballagesTable,
  getTourneesFromAgencies,
  getVendeursList,
  type EmballageRecord,
} from '@/lib/master-dropdowns'
import {
  type BonEmballageItem,
  type EmballageClientRef,
  type EmballageGeneralDocument,
  type EmballageKey,
  type EmballageResteGarageRow,
  EMBALLAGE_CAMIONS,
  EMBALLAGE_CLIENTS,
  EMBALLAGE_CONVOYEURS,
  SEED_BONS_EMBALLAGE,
  SEED_EMBALLAGE_DOCUMENTS,
  applyVeilleCarryover,
  calculateDailyBalance,
  calculateDailyValuation,
  compareAccessDates,
  computeGroupValuationDH,
  convertBonsToRetourRows,
  createNewEmballageDocument,
  findPreviousDocument,
  getNextWorkingEmballageDate,
  isVeilleCarryoverRow,
  loadSaisieFromSafeStorage,
  parseAccessDate,
  parseQuantityInput,
  publishNajahEmballageBridge,
  queryAuditAnomalies,
  resolveEmballagePrices,
  saveSaisieToSafeStorage,
  sumVidesPleinesTotals,
  syncDocumentRetoursWithBons,
  toAccessDateString,
  toIsoDateString,
} from '@/lib/msAccessEmballageRetourEngine'
import {
  BonsEmballageSubView,
  PrintEmballageModal,
  RapportsEmballageSubView,
  getColShortMap,
  getDynamicEmballageColDefs,
} from '@/components/admin/FGeneralEmballageSubViews'

export interface FGeneralEmballageSaisieFormProps {
  initialDate?: string
}

type ActiveSubTab = 'grossistes' | 'retours' | 'garage' | 'bons' | 'rapports'

interface SmartSumCellProps {
  value: number
  onCommit: (nextVal: number) => void
  grid: 'gro' | 'ret' | 'gar'
  rowPos: number
  colPos: number
  onNavigateKey: (
    e: React.KeyboardEvent<HTMLInputElement>,
    grid: 'gro' | 'ret' | 'gar',
    rowPos: number,
    colPos: number,
    commitCurrent?: () => void
  ) => void
  highlightNonZero?: boolean
  title?: string
  className?: string
}

function SmartSumCell({
  value,
  onCommit,
  grid,
  rowPos,
  colPos,
  onNavigateKey,
  highlightNonZero = false,
  title,
  className,
}: SmartSumCellProps) {
  const { isAr } = useLanguage()
  const [focused, setFocused] = useState(false)
  const [draft, setDraft] = useState(String(value))

  useEffect(() => {
    if (!focused) {
      setDraft(String(value))
    }
  }, [value, focused])

  const commitDraft = useCallback(() => {
    const parsed = parseQuantityInput(draft)
    if (parsed !== value) {
      onCommit(parsed)
    }
    setDraft(String(parsed))
  }, [draft, value, onCommit])

  return (
    <input
      type="text"
      inputMode="numeric"
      data-grid={grid}
      data-row={rowPos}
      data-col={colPos}
      title={title || (isAr ? 'مثال: 52 أو 40+12 (خاوية + بها سلع)' : 'Ex: 52 ou 40+12 (Vides + Avec Produits)')}
      className={`w-full text-center rounded border px-1.5 py-1 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 ${
        className
          ? className
          : highlightNonZero && value > 0
            ? 'border-blue-300 bg-blue-50/40 text-slate-900'
            : value > 0
              ? 'border-slate-300 bg-white text-slate-900'
              : 'border-slate-200 bg-white text-slate-400'
      }`}
      value={focused ? draft : String(value)}
      onFocus={(e) => {
        setFocused(true)
        setDraft(String(value))
        e.currentTarget.select()
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        setFocused(false)
        commitDraft()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          onNavigateKey(e, grid, rowPos, colPos, commitDraft)
        }
      }}
    />
  )
}

export function FGeneralEmballageSaisieForm({ initialDate }: FGeneralEmballageSaisieFormProps) {
  const { language } = useLanguage()
  const isAr = language === 'ar'

  const [documents, setDocuments] = useState<EmballageGeneralDocument[]>(() =>
    [...SEED_EMBALLAGE_DOCUMENTS].sort((a, b) => compareAccessDates(a.date, b.date))
  )
  const [bonsEmballage, setBonsEmballage] = useState<BonEmballageItem[]>(SEED_BONS_EMBALLAGE)
  const [currentIndex, setCurrentIndex] = useState<number>(() =>
    Math.max(0, SEED_EMBALLAGE_DOCUMENTS.length - 1)
  )
  const [activeSubTab, setActiveSubTab] = useState<ActiveSubTab>('grossistes')
  const [searchGrossiste, setSearchGrossiste] = useState<string>('')
  const [showOnlyNonZero, setShowOnlyNonZero] = useState<boolean>(false)
  const [showVidesPleines, setShowVidesPleines] = useState<boolean>(false)
  const [isSaving, setIsSaving] = useState<boolean>(false)
  const [showPrintModal, setShowPrintModal] = useState<boolean>(false)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null)

  const [emballagesRef, setEmballagesRef] = useState<EmballageRecord[]>([])
  const [tourneesRef, setTourneesRef] = useState<ReturnType<typeof getTourneesFromAgencies>>([])
  const [vendeursRef, setVendeursRef] = useState<ReturnType<typeof getVendeursList>>([])

  const refreshMasterDropdowns = useCallback(() => {
    try {
      setEmballagesRef(getEmballagesTable())
      setTourneesRef(getTourneesFromAgencies())
      setVendeursRef(getVendeursList())
    } catch {}
  }, [])

  useEffect(() => {
    refreshMasterDropdowns()
    const events = [
      'salges_emballages_updated',
      'salges_agences_updated',
      'salges_vendeurs_updated',
      'salges_users_updated',
      'storage',
    ]
    events.forEach((ev) => window.addEventListener(ev, refreshMasterDropdowns))
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, refreshMasterDropdowns))
    }
  }, [refreshMasterDropdowns])

  const isHydratedRef = useRef(false)

  useEffect(() => {
    const local = loadSaisieFromSafeStorage()
    const sortedLocal = [...local.documents].sort((a, b) => compareAccessDates(a.date, b.date))
    setDocuments(sortedLocal)
    setBonsEmballage(local.bonsEmballage)

    const pickTargetIndex = (list: EmballageGeneralDocument[]) => {
      if (initialDate) {
        const target = toAccessDateString(initialDate)
        const idx = list.findIndex((d) => toAccessDateString(d.date) === target)
        if (idx >= 0) return idx
      }
      return Math.max(0, list.length - 1)
    }

    setCurrentIndex(pickTargetIndex(sortedLocal))
    publishNajahEmballageBridge(sortedLocal, local.bonsEmballage)
    isHydratedRef.current = true

    let cancelled = false
    fetch('/api/sync-emballages-saisie')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json || !Array.isArray(json.documents) || json.documents.length === 0) return
        const serverHasTimestamp = typeof json.updatedAt === 'string' && json.updatedAt.length > 0
        const serverTs = serverHasTimestamp ? new Date(json.updatedAt).getTime() : 0
        const localTs = local.updatedAt ? new Date(local.updatedAt).getTime() : 0

        const shouldUseServer =
          json.documents.length > sortedLocal.length ||
          (serverHasTimestamp && (!local.updatedAt || serverTs >= localTs))

        if (shouldUseServer) {
          const sortedApi = [...json.documents].sort((a, b) => compareAccessDates(a.date, b.date))
          const bonsApi = Array.isArray(json.bonsEmballage) ? json.bonsEmballage : local.bonsEmballage
          setDocuments(sortedApi)
          setBonsEmballage(bonsApi)
          setCurrentIndex(pickTargetIndex(sortedApi))
          saveSaisieToSafeStorage(sortedApi, bonsApi, json.updatedAt || undefined)
        } else if (local.updatedAt && (!serverHasTimestamp || localTs > serverTs)) {
          setHasUnsavedChanges(true)
        }
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [initialDate])

  useEffect(() => {
    if (!isHydratedRef.current || !hasUnsavedChanges) return
    saveSaisieToSafeStorage(documents, bonsEmballage)
  }, [documents, bonsEmballage, hasUnsavedChanges])

  const handleSaveRef = useRef<() => void>(() => {})

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        handleSaveRef.current()
      } else if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault()
        setCurrentIndex((i) => Math.max(0, i - 1))
      } else if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault()
        setCurrentIndex((i) => Math.min(documents.length - 1, i + 1))
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [documents.length])

  const safeIndex = Math.min(Math.max(0, currentIndex), Math.max(0, documents.length - 1))
  const currentDoc = documents[safeIndex] || documents[0]
  const previousDoc = useMemo(
    () => (currentDoc ? findPreviousDocument(documents, currentDoc.date) : null),
    [documents, currentDoc]
  )

  const prices = useMemo(() => resolveEmballagePrices(emballagesRef), [emballagesRef])
  const emballageCols = useMemo(() => getDynamicEmballageColDefs(emballagesRef), [emballagesRef])
  const colShort = useMemo(() => getColShortMap(emballageCols), [emballageCols])

  const dailyBalance = useMemo(
    () =>
      currentDoc
        ? calculateDailyBalance(currentDoc)
        : calculateDailyBalance(SEED_EMBALLAGE_DOCUMENTS[0]),
    [currentDoc]
  )

  const dailyValuation = useMemo(
    () => calculateDailyValuation(dailyBalance, prices),
    [dailyBalance, prices]
  )

  const videsPleinesTotals = useMemo(
    () => sumVidesPleinesTotals(currentDoc?.grossistes || []),
    [currentDoc]
  )

  const dayBons = useMemo(
    () =>
      currentDoc
        ? bonsEmballage.filter(
            (b) => toAccessDateString(b.date) === toAccessDateString(currentDoc.date)
          )
        : [],
    [bonsEmballage, currentDoc]
  )

  const auditAnomalies = useMemo(
    () => queryAuditAnomalies(documents, bonsEmballage, prices),
    [documents, bonsEmballage, prices]
  )

  const mergedClients: EmballageClientRef[] = useMemo(() => {
    const map = new Map<string, EmballageClientRef>()
    for (const c of EMBALLAGE_CLIENTS) {
      const cleanNom = String(c.nom || '').trim()
      if (!cleanNom) continue
      map.set(cleanNom.toUpperCase(), { id: c.id, nom: cleanNom, type: c.type || 'GROSSISTE' })
    }
    let syntheticId = 9000
    for (const t of tourneesRef) {
      const label = String(t.displayLabel || t.tournee || '').trim()
      if (!label) continue
      const key = label.toUpperCase()
      if (!map.has(key)) {
        map.set(key, {
          id: syntheticId++,
          nom: label,
          type: t.typtrn === 'G' ? 'GROSSISSTE' : 'TOURNEE',
        })
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      if (a.id === 51) return -1
      if (b.id === 51) return 1
      return a.nom.localeCompare(b.nom)
    })
  }, [tourneesRef])

  const mergedConvoyeurs = useMemo(() => {
    const map = new Map<string, { id: number; nom: string; source: string }>()
    for (const c of EMBALLAGE_CONVOYEURS) {
      const clean = String(c.nom || '').trim()
      if (!clean) continue
      map.set(clean.toUpperCase(), { id: c.id, nom: clean, source: 'access' })
    }
    let idx = 5000
    for (const v of vendeursRef) {
      const clean = String(v.nom || v.displayLabel || '').trim()
      if (!clean) continue
      const key = clean.toUpperCase()
      if (!map.has(key)) {
        map.set(key, { id: idx++, nom: clean, source: 'salges' })
      }
    }
    return Array.from(map.values()).sort((a, b) => a.nom.localeCompare(b.nom))
  }, [vendeursRef])

  const activeCamions = useMemo(
    () => EMBALLAGE_CAMIONS.filter((c) => c.camion && c.camion.trim().length > 0),
    []
  )

  const handleSave = useCallback(async () => {
    setIsSaving(true)
    try {
      saveSaisieToSafeStorage(documents, bonsEmballage)
      const res = await fetch('/api/sync-emballages-saisie', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ documents, bonsEmballage }),
      })
      if (!res.ok) throw new Error('Sync serveur échouée')
      setHasUnsavedChanges(false)
      toast.success(
        isAr
          ? 'تم حفظ ومزامنة جرد الصناديق وسندات المصنع بنجاح ✓'
          : 'Saisie soir & bons usine sauvegardés et synchronisés ✓'
      )
    } catch {
      toast.warning(
        isAr
          ? 'تم الحفظ محلياً (SafeStorage) — الخادم غير متاح مؤقتاً'
          : 'Sauvegardé en local (SafeStorage) — API hors ligne'
      )
    } finally {
      setIsSaving(false)
    }
  }, [documents, bonsEmballage, isAr])

  handleSaveRef.current = handleSave

  const updateCurrentDoc = useCallback(
    (updater: (doc: EmballageGeneralDocument) => EmballageGeneralDocument) => {
      setDocuments((prev) =>
        prev.map((d, i) => (i === safeIndex ? updater(d) : d))
      )
      setHasUnsavedChanges(true)
      setConfirmDeleteId(null)
    },
    [safeIndex]
  )

  const handleCreateNewDay = () => {
    const maxId = documents.reduce((m, d) => Math.max(m, d.idGeneral), 6188)
    const todayDmy = toAccessDateString(new Date().toISOString().slice(0, 10))
    const latestDoc = documents[documents.length - 1] || null
    const existingDates = documents.map((d) => toAccessDateString(d.date))
    const todayAlreadyExists = existingDates.includes(todayDmy)
    const todayIsFriday = parseAccessDate(todayDmy)?.getDay() === 5
    const todayNotAfterLatest = Boolean(latestDoc && compareAccessDates(todayDmy, latestDoc.date) <= 0)

    const targetDmy =
      todayAlreadyExists || todayIsFriday || todayNotAfterLatest
        ? getNextWorkingEmballageDate(latestDoc?.date || todayDmy, existingDates)
        : todayDmy

    const newDoc = createNewEmballageDocument(maxId + 1, targetDmy, latestDoc)
    const nextDocs = [...documents, newDoc].sort((a, b) => compareAccessDates(a.date, b.date))
    const newIdx = nextDocs.findIndex((d) => d.idGeneral === newDoc.idGeneral)
    setDocuments(nextDocs)
    setCurrentIndex(Math.max(0, newIdx))
    setHasUnsavedChanges(true)
    toast.success(
      isAr
        ? `تم إنشاء جرد يوم العمل ${targetDmy} مع ترحيل رصيد الأمس تلقائياً`
        : `Nouvelle fiche ${targetDmy} créée avec report auto du Reste Garage veille`
    )
  }

  const handleDeleteCurrentDraft = () => {
    if (!currentDoc || currentDoc.valida || documents.length <= 1) return
    if (confirmDeleteId !== currentDoc.idGeneral) {
      setConfirmDeleteId(currentDoc.idGeneral)
      toast.warning(
        isAr
          ? 'انقر مرة ثانية لتأكيد حذف هذا السجل المؤقت'
          : 'Cliquez une 2ᵉ fois pour confirmer la suppression de ce brouillon'
      )
      return
    }
    const nextDocs = documents.filter((d) => d.idGeneral !== currentDoc.idGeneral)
    setDocuments(nextDocs)
    setCurrentIndex(Math.max(0, safeIndex - 1))
    setConfirmDeleteId(null)
    setHasUnsavedChanges(true)
    toast.success(isAr ? 'تم حذف المسودة بنجاح' : 'Brouillon supprimé')
  }

  const handleCarryoverVeille = () => {
    if (!previousDoc) {
      toast.warning(isAr ? 'لا يوجد يوم سابق لجلب رصيده' : 'Aucune journée précédente trouvée')
      return
    }
    updateCurrentDoc((doc) => ({
      ...doc,
      grossistes: applyVeilleCarryover(doc.grossistes, previousDoc),
    }))
    toast.success(
      isAr
        ? `تم جلب رصيد المرآب من يوم ${formatDate(previousDoc.date)} إلى السطر الأول`
        : `Reste Garage du ${formatDate(previousDoc.date)} reporté en Ligne 1 (Dépôt Bouzazar)`
    )
  }

  const handleAppendMissingRoutes = () => {
    const sourceRows = previousDoc?.grossistes || []
    if (sourceRows.length === 0) {
      toast.info(isAr ? 'لا توجد وكالات سابقة للاستيراد' : 'Aucune agence précédente disponible')
      return
    }
    updateCurrentDoc((doc) => {
      const existingNames = new Set(doc.grossistes.map((g) => g.clientNom.trim().toUpperCase()))
      const toAdd = sourceRows
        .filter((s, idx) => idx > 0 && !existingNames.has(s.clientNom.trim().toUpperCase()))
        .map((s, i) => ({
          id: `add-prev-${i}-${Date.now()}`,
          clientId: s.clientId,
          clientNom: s.clientNom,
          c32: 0,
          ter: 0,
          pa: 0,
          cPois: 0,
          tHaut: 0,
          cLait: 0,
        }))
      if (toAdd.length === 0) {
        toast.info(isAr ? 'جميع وكالات الأمس موجودة بالفعل' : 'Toutes les agences de la veille sont déjà présentes')
        return doc
      }
      toast.success(isAr ? `تمت إضافة ${toAdd.length} وكالة جديدة` : `${toAdd.length} agence(s) ajoutée(s)`)
      return {
        ...doc,
        grossistes: [...doc.grossistes, ...toAdd],
      }
    })
  }

  const handleSyncBonsToRetour = (bonsForDate: BonEmballageItem[]) => {
    if (!currentDoc) return
    if (bonsForDate.length === 0) {
      toast.info(isAr ? 'لا توجد سندات مصنع لهذا التاريخ' : 'Aucun bon usine trouvé pour cette date')
      return
    }
    const generated = convertBonsToRetourRows(bonsForDate, currentDoc.date)
    updateCurrentDoc((doc) => {
      const manualRows = doc.retours.filter((r) => !r.sourceBonNum)
      return {
        ...doc,
        retours: [...generated, ...manualRows],
      }
    })
    setActiveSubTab('retours')
    toast.success(
      isAr
        ? `تم استيراد ${generated.length} سند(ات) من المصنع إلى جدول المرجعات`
        : `${generated.length} bon(s) usine importé(s) dans [general_retour]`
    )
  }

  // Navigation clavier 4 directions (Entrée/Bas/Haut/Gauche/Droite)
  const handleGridNavigateKey = useCallback(
    (
      e: React.KeyboardEvent<HTMLInputElement>,
      grid: 'gro' | 'ret' | 'gar',
      rowPos: number,
      colPos: number,
      commitCurrent?: () => void
    ) => {
      let dRow = 0
      let dCol = 0
      if (e.key === 'Enter' || e.key === 'ArrowDown') dRow = 1
      else if (e.key === 'ArrowUp') dRow = -1
      else if (e.key === 'ArrowLeft') dCol = -1
      else if (e.key === 'ArrowRight') dCol = 1
      else return

      // Laisser ArrowLeft/ArrowRight naviguer dans le texte s'il contient du texte en édition libre, sauf Ctrl ou extrémités
      if (dCol !== 0) {
        const inp = e.currentTarget
        const atStart = inp.selectionStart === 0 && inp.selectionEnd === 0
        const atEnd = inp.selectionStart === inp.value.length && inp.selectionEnd === inp.value.length
        const fullSelected = inp.selectionStart === 0 && inp.selectionEnd === inp.value.length
        if (!fullSelected && ((dCol < 0 && !atStart) || (dCol > 0 && !atEnd))) {
          return
        }
      }

      e.preventDefault()
      commitCurrent?.()
      const selector = `input[data-grid="${grid}"][data-row="${rowPos + dRow}"][data-col="${colPos + dCol}"]`
      const nextEl = document.querySelector<HTMLInputElement>(selector)
      if (nextEl) {
        nextEl.focus()
        nextEl.select()
      }
    },
    []
  )

  const handleExportExcel = () => {
    if (!currentDoc) return
    const wb = XLSX.utils.book_new()

    const sumRowWithAbbr = (
      section: string,
      t: { c32: number; ter: number; pa: number; cPois: number; tHaut: number; cLait: number; totalG?: number; brute?: number },
      dh: number,
      totalOverride?: number
    ) => ({
      Section: section,
      [colShort.c32]: t.c32,
      [colShort.ter]: t.ter,
      [colShort.pa]: t.pa,
      [colShort.cPois]: t.cPois,
      [colShort.tHaut]: t.tHaut,
      [colShort.cLait]: t.cLait,
      Total: totalOverride ?? t.totalG ?? t.brute ?? 0,
      Valeur_DH: dh,
    })

    const summaryRows = [
      sumRowWithAbbr('Report Veille (Bouzazar)', dailyBalance.veilleTotals, dailyValuation.veilleDH),
      sumRowWithAbbr('Agences Retour Soir', dailyBalance.tourneesTotals, dailyValuation.tourneesDH),
      sumRowWithAbbr('Total Grossistes & Veille [Gro]', dailyBalance.grossisteTotals, dailyValuation.grossisteDH),
      sumRowWithAbbr('Envois Usine [Retour]', dailyBalance.retourTotals, dailyValuation.retourDH),
      sumRowWithAbbr('Reste Garage Soir [Gar]', dailyBalance.resteGarageTotals, dailyValuation.resteGarageDH),
      sumRowWithAbbr('SOLDE ÉQUILIBRE [total]', dailyBalance.balance, dailyValuation.balanceDH, dailyBalance.balance.brute),
    ]

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Equilibre_Jour')
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        currentDoc.grossistes.map((g, i) => ({
          Type: isVeilleCarryoverRow(g, i) ? 'REPORT VEILLE' : 'AGENCE/CLIENT',
          Client_Agence: g.clientNom,
          [colShort.c32]: g.c32,
          [colShort.ter]: g.ter,
          [colShort.pa]: g.pa,
          [colShort.cPois]: g.cPois,
          [colShort.tHaut]: g.tHaut,
          [colShort.cLait]: g.cLait,
          Valeur_DH: computeGroupValuationDH(g, prices),
        }))
      ),
      'Veille_Agences'
    )
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        currentDoc.retours.map((r) => ({
          Camion: r.camionNom || '',
          Detail: r.detail || '',
          [colShort.c32]: r.c32,
          [colShort.ter]: r.ter,
          [colShort.pa]: r.pa,
          [colShort.cPois]: r.cPois,
          [colShort.tHaut]: r.tHaut,
          [colShort.cLait]: r.cLait,
        }))
      ),
      'Envoi_Usine_Retour'
    )
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        currentDoc.resteGarage.map((g) => ({
          Detail: g.detail || '',
          [colShort.c32]: g.c32,
          [colShort.ter]: g.ter,
          [colShort.pa]: g.pa,
          [colShort.cPois]: g.cPois,
          [colShort.tHaut]: g.tHaut,
          [colShort.cLait]: g.cLait,
        }))
      ),
      'Reste_Garage'
    )
    if (dayBons.length > 0) {
      XLSX.utils.book_append_sheet(
        wb,
        XLSX.utils.json_to_sheet(
          dayBons.map((b) => ({
            Num_Bon: b.numBon,
            Date: b.date,
            Camion: b.camionNom,
            Convoyeur: b.convoyeurNom,
            [colShort.c32]: b.c32,
            [colShort.ter]: b.ter,
            [colShort.pa]: b.pa,
            [colShort.cPois]: b.cPois,
            [colShort.tHaut]: b.tHaut,
            [colShort.cLait]: b.cLait,
            Email_Envoye: b.emailFait ? 'Oui' : 'Non',
          }))
        ),
        'Bons_Usine_Jour'
      )
    }

    const cleanDate = formatDate(currentDoc.date).replace(/\//g, '-')
    XLSX.writeFile(wb, `SALGES_Emballages_Soir_${cleanDate}_ID${currentDoc.idGeneral}.xlsx`)
    toast.success(isAr ? 'تم تصدير ملف الإكسل الكامل' : 'Export Excel multi-feuilles téléchargé')
  }

  const visibleGrossisteRows = useMemo(() => {
    if (!currentDoc) return []
    const q = searchGrossiste.trim().toLowerCase()
    return currentDoc.grossistes
      .map((row, realIdx) => ({ row, realIdx }))
      .filter(({ row, realIdx }) => {
        const isFirst = isVeilleCarryoverRow(row, realIdx)
        if (q && !row.clientNom.toLowerCase().includes(q)) return false
        if (showOnlyNonZero && !isFirst) {
          const sum = row.c32 + row.ter + row.pa + row.cPois + row.tHaut + row.cLait
          if (sum === 0) return false
        }
        return true
      })
  }, [currentDoc, searchGrossiste, showOnlyNonZero])

  if (!currentDoc) return null

  const updateGrossisteBreakdown = (
    realIdx: number,
    colKey: EmballageKey,
    part: 'vides' | 'pleines',
    nextVal: number
  ) => {
    updateCurrentDoc((d) => ({
      ...d,
      grossistes: d.grossistes.map((item, idx) => {
        if (idx !== realIdx) return item
        const curVides = item.vides?.[colKey] ?? Number(item[colKey]) ?? 0
        const curPleines = item.pleines?.[colKey] ?? 0
        const videsVal = part === 'vides' ? nextVal : curVides
        const pleinesVal = part === 'pleines' ? nextVal : curPleines
        return {
          ...item,
          [colKey]: videsVal + pleinesVal,
          vides: { ...(item.vides || {}), [colKey]: videsVal },
          pleines: { ...(item.pleines || {}), [colKey]: pleinesVal },
        }
      }),
    }))
  }

  const pendingBonsNotImported = dayBons.length > 0 && currentDoc.retours.length === 0

  return (
    <div className="space-y-4">
      {/* En-tête de Contrôle & Navigateur */}
      <Card className="border-slate-200 shadow-sm bg-white">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-blue-600 text-white shadow-sm">
                <Boxes className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-900">
                    {isAr
                      ? 'جرد عودة الشاحنات والصناديق'
                      : 'Saisie Soir — Retour Emballages & Camions'}
                  </h2>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      currentDoc.valida
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : 'bg-amber-100 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {currentDoc.valida
                      ? isAr ? 'مُصادق عليه (Validé)' : 'Validé'
                      : isAr ? 'مسودة قيد الجرد' : 'Brouillon'}
                  </span>
                  {auditAnomalies.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveSubTab('rapports')}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-900 hover:bg-amber-200 border border-amber-300"
                    >
                      <AlertTriangle className="h-3 w-3" />
                      {isAr ? `${auditAnomalies.length} تنبيهات` : `${auditAnomalies.length} alerte(s)`}
                    </button>
                  )}
                  {hasUnsavedChanges && (
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-700">
                      {isAr ? 'تعديلات غير محفوظة' : 'Non enregistré'}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isAr
                    ? `تاريخ: ${formatDate(currentDoc.date)} • السجل #${currentDoc.idGeneral} (${safeIndex + 1}/${documents.length}) • ${dayBons.length} سند مصنع • Alt+←/→ للتنقل`
                    : `Journée du ${formatDate(currentDoc.date)} • Fiche #${currentDoc.idGeneral} (${safeIndex + 1}/${documents.length}) • ${dayBons.length} bon(s) usine • Alt+←/→`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" onClick={handleCreateNewDay}>
                <Plus className="h-4 w-4 mr-1" />
                {isAr ? 'يوم جديد' : 'Nouveau Jour'}
              </Button>
              {!currentDoc.valida && documents.length > 1 && (
                <Button
                  size="sm"
                  variant="ghost"
                  className={confirmDeleteId === currentDoc.idGeneral ? 'bg-red-100 text-red-800' : 'text-red-600 hover:bg-red-50'}
                  onClick={handleDeleteCurrentDraft}
                  title="Supprimer cette fiche brouillon"
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  {confirmDeleteId === currentDoc.idGeneral
                    ? isAr ? 'تأكيد الحذف' : 'Confirmer'
                    : isAr ? 'حذف المسودة' : 'Supprimer'}
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={() => updateCurrentDoc((d) => ({ ...d, valida: !d.valida }))}
              >
                <ShieldCheck className="h-4 w-4 mr-1 text-emerald-600" />
                {currentDoc.valida
                  ? isAr ? 'إلغاء المصادقة' : 'Dévalider'
                  : isAr ? 'مصادقة اليوم' : 'Valider'}
              </Button>
              <Button
                size="sm"
                onClick={handleSave}
                disabled={isSaving}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Save className="h-4 w-4 mr-1.5" />
                {isSaving
                  ? isAr ? 'جاري الحفظ...' : 'Enregistrement...'
                  : isAr ? 'حفظ (Ctrl+S)' : 'Enregistrer (Ctrl+S)'}
              </Button>
              <Button size="sm" variant="outline" onClick={handleExportExcel}>
                <FileSpreadsheet className="h-4 w-4 mr-1 text-emerald-600" />
                Excel
              </Button>
              <Button size="sm" variant="outline" onClick={() => setShowPrintModal(true)}>
                <Printer className="h-4 w-4 mr-1 text-slate-700" />
                {isAr ? 'طباعة A4' : 'Imprimer A4'}
              </Button>
            </div>
          </div>

          {/* Barre de Navigation Enregistrements */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="icon"
                variant="outline"
                className="h-8 w-8"
                onClick={() => setCurrentIndex(0)}
                disabled={safeIndex === 0}
                title="Premier enregistrement"
              >
                <ChevronsLeft className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="outline"
                className="h-8 w-8"
                onClick={() => setCurrentIndex(Math.max(0, safeIndex - 1))}
                disabled={safeIndex === 0}
                title="Jour précédent (Alt+←)"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>

              <select
                className="h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800"
                value={safeIndex}
                onChange={(e) => setCurrentIndex(Number(e.target.value))}
              >
                {documents.map((doc, idx) => {
                  const bal = calculateDailyBalance(doc)
                  return (
                    <option key={doc.idGeneral} value={idx}>
                      #{doc.idGeneral} — {formatDate(doc.date)} ({bal.balance.brute === 0 ? 'OK 0' : `Éc: ${bal.balance.brute}`})
                    </option>
                  )
                })}
              </select>

              <Button
                size="icon"
                variant="outline"
                className="h-8 w-8"
                onClick={() => setCurrentIndex(Math.min(documents.length - 1, safeIndex + 1))}
                disabled={safeIndex >= documents.length - 1}
                title="Jour suivant (Alt+→)"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="outline"
                className="h-8 w-8"
                onClick={() => setCurrentIndex(documents.length - 1)}
                disabled={safeIndex >= documents.length - 1}
                title="Dernier enregistrement"
              >
                <ChevronsRight className="h-4 w-4" />
              </Button>

              <div className="flex items-center gap-1.5 ml-2">
                <Calendar className="h-4 w-4 text-slate-400" />
                <input
                  type="date"
                  className="h-8 rounded-lg border border-slate-300 px-2 text-xs font-medium bg-white"
                  value={toIsoDateString(currentDoc.date)}
                  onChange={(e) =>
                    updateCurrentDoc((d) => ({
                      ...d,
                      date: toAccessDateString(e.target.value),
                    }))
                  }
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Link
                href="/admin/finance/emballages"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
              >
                {isAr ? 'تعريفة الصناديق ↗' : 'Tarifs Emballages ↗'}
                <ExternalLink className="h-3 w-3" />
              </Link>
              <Link
                href="/admin/clients"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
              >
                {isAr ? 'إدارة الزبناء والوكالات ↗' : 'Gérer Clients & Agences ↗'}
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Bannière Action Rapide : Bons Usine en attente d'importation */}
      {pendingBonsNotImported && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950 shadow-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
            <span>
              {isAr ? (
                <>
                  يوجد <strong>{dayBons.length} سند(ات) مصنع</strong> ليوم <strong>{formatDate(currentDoc.date)}</strong> (أرقام:{' '}
                  {dayBons.map((b) => `#${b.numBon}`).join('، ')}) غير مرحّلة بعد إلى جدول المرجعات للمصنع.
                </>
              ) : (
                <>
                  <strong>{dayBons.length} bon(s) usine</strong> détecté(s) le <strong>{formatDate(currentDoc.date)}</strong> (
                  {dayBons.map((b) => `#${b.numBon}`).join(', ')}) pas encore importé(s) dans [general_retour].
                </>
              )}
            </span>
          </div>
          <Button
            size="sm"
            onClick={() => handleSyncBonsToRetour(dayBons)}
            className="bg-amber-600 hover:bg-amber-700 text-white h-7 text-xs font-bold"
          >
            <ArrowRightLeft className="h-3.5 w-3.5 mr-1.5" />
            {isAr ? 'استيراد السندات الآن' : 'Importer vers Retours Usine'}
          </Button>
        </div>
      )}

      {/* 7 Cartes KPI Équilibre & Valorisation DH */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
        {emballageCols.map((col) => {
          const balVal = dailyBalance.balance[col.key]
          const groVal = dailyBalance.grossisteTotals[col.key]
          const retVal = dailyBalance.retourTotals[col.key]
          const garVal = dailyBalance.resteGarageTotals[col.key]
          const valDH = balVal * prices[col.key]
          const isZero = balVal === 0
          return (
            <div
              key={col.key}
              className={`rounded-xl border p-3 bg-white shadow-sm ${
                isZero
                  ? 'border-emerald-200 bg-emerald-50/30'
                  : balVal < 0
                    ? 'border-rose-200 bg-rose-50/40'
                    : 'border-amber-200 bg-amber-50/40'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
                <span>{col.short}</span>
                <span className="text-[10px] font-normal text-slate-400">{prices[col.key]} DH</span>
              </div>
              <div
                className={`text-xl font-black mt-0.5 ${
                  isZero ? 'text-emerald-700' : balVal < 0 ? 'text-rose-700' : 'text-amber-700'
                }`}
              >
                {balVal > 0 ? `+${balVal}` : balVal}
              </div>
              <div className="text-[10px] text-slate-500 mt-1 leading-tight">
                ({retVal}+{garVal}) - {groVal}
              </div>
              <div className="text-[11px] font-semibold text-slate-700 mt-0.5">
                {formatAmount(valDH)} DH
              </div>
            </div>
          )
        })}

        <div
          className={`rounded-xl border p-3 shadow-sm ${
            dailyBalance.balance.brute === 0
              ? 'border-emerald-400 bg-emerald-600 text-white'
              : dailyBalance.balance.brute < 0
                ? 'border-rose-400 bg-rose-600 text-white'
                : 'border-amber-400 bg-amber-600 text-white'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-bold opacity-90">
            <span>{isAr ? 'الصافي Brute' : 'Solde Brute'}</span>
            {dailyBalance.balance.brute === 0 ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5" />
            )}
          </div>
          <div className="text-xl font-black mt-0.5">
            {dailyBalance.balance.brute > 0
              ? `+${dailyBalance.balance.brute}`
              : dailyBalance.balance.brute}
          </div>
          <div className="text-[11px] font-bold mt-1 opacity-95">
            {formatAmount(dailyValuation.balanceDH)} DH
          </div>
          <div className="text-[10px] opacity-85">
            {dailyBalance.balance.brute === 0
              ? isAr ? 'متوازن 100%' : 'Équilibré 100%'
              : dailyBalance.balance.brute < 0
                ? isAr ? 'نقص / فرق' : 'Manquant'
                : isAr ? 'فائض' : 'Excédent'}
          </div>
        </div>
      </div>

      {/* Ruban Synthèse Financière */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 flex items-center justify-between">
          <span className="font-medium text-amber-900">
            {isAr ? 'ترحيل الأمس (بوزعرور):' : 'Report Veille (Bouzazar):'}
          </span>
          <span className="font-bold text-amber-900">
            {dailyBalance.veilleTotals.totalG} u. • {formatAmount(dailyValuation.veilleDH)} DH
          </span>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 flex items-center justify-between">
          <span className="font-medium text-slate-700">
            {isAr ? 'عودة الشاحنات والوكالات:' : 'Agences Retour Soir:'}
          </span>
          <span className="font-bold text-slate-900">
            {dailyBalance.tourneesTotals.totalG} u. • {formatAmount(dailyValuation.tourneesDH)} DH
          </span>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-xl px-3 py-2 flex items-center justify-between">
          <span className="font-medium text-blue-900">
            {isAr ? 'المرسل للمصنع [Retour]:' : 'Envois Usine [Retour]:'}
          </span>
          <span className="font-bold text-blue-900">
            {dailyBalance.retourTotals.totalG} u. • {formatAmount(dailyValuation.retourDH)} DH
          </span>
        </div>
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-2 flex items-center justify-between">
          <span className="font-medium text-indigo-900">
            {isAr ? 'الباقي في المرآب:' : 'Reste Garage Soir:'}
          </span>
          <span className="font-bold text-indigo-900">
            {dailyBalance.resteGarageTotals.totalG} u. • {formatAmount(dailyValuation.resteGarageDH)} DH
          </span>
        </div>
      </div>

      {/* Onglets Sous-Formulaires */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {(
          [
            {
              id: 'grossistes',
              icon: Package,
              label: isAr
                ? `1. عودة الشاحنات والأمس (${currentDoc.grossistes.length})`
                : `1. Retours Agences & Veille (${currentDoc.grossistes.length})`,
            },
            {
              id: 'retours',
              icon: Truck,
              label: isAr
                ? `2. المرسل للمصنع [Retour] (${currentDoc.retours.length})`
                : `2. Envois Usine [Retour] (${currentDoc.retours.length})`,
            },
            {
              id: 'garage',
              icon: Warehouse,
              label: isAr
                ? `3. الباقي في المرآب (${currentDoc.resteGarage.length})`
                : `3. Reste Garage (${currentDoc.resteGarage.length})`,
            },
            {
              id: 'bons',
              icon: Boxes,
              label: isAr
                ? `4. سندات المصنع بالباليتات (${dayBons.length})`
                : `4. Bons Palettes Usine (${dayBons.length})`,
            },
            {
              id: 'rapports',
              icon: FileSpreadsheet,
              label: isAr
                ? '5. التقارير الدورية والأسبوعية [total / teste]'
                : '5. Rapports & Audits Période [total / teste]',
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon
          const active = activeSubTab === tab.id
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
                active
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* CONTENU TAB 1: GROSSISTES & VEILLE */}
      {activeSubTab === 'grossistes' && (
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-4 space-y-3">
            <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-blue-900">
              <div className="flex items-start gap-2">
                <Info className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
                <div>
                  {isAr ? (
                    <>
                      <strong>السطر 1 (DEPOT BOUZAZAR)</strong> = رصيد البارحة الباقي في المستودع.{' '}
                      <strong>باقي الأسطر</strong> = جرد الصناديق (الخاوية + التي بها سلع) العائدة مع الشاحنات مساءً.
                      (يمكنك كتابة عملية جمع مثل <code className="bg-white px-1 rounded">40+12</code> أو تفعيل وضع التفصيل، والتنقل بالأسهم و <strong>Enter</strong>).
                    </>
                  ) : (
                    <>
                      <strong>Ligne 1 (DEPOT BOUZAZAR)</strong> = Report Veille.{' '}
                      <strong>Lignes suivantes</strong> = Caisses retournées le soir (Vides + Avec Produits).{' '}
                      <em>Astuce : tapez <code className="bg-white px-1 rounded">40+12</code> directement dans une case ou activez le mode « Vides / Pleines ».</em>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="h-4 w-4 text-slate-400 absolute left-2.5 top-2" />
                  <input
                    type="text"
                    placeholder={isAr ? 'بحث في الوكالات والزبناء...' : 'Rechercher agence / client...'}
                    className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white w-56"
                    value={searchGrossiste}
                    onChange={(e) => setSearchGrossiste(e.target.value)}
                  />
                </div>
                <Button
                  size="sm"
                  variant={showOnlyNonZero ? 'default' : 'outline'}
                  onClick={() => setShowOnlyNonZero((v) => !v)}
                >
                  <Filter className="h-3.5 w-3.5 mr-1.5" />
                  {showOnlyNonZero
                    ? isAr ? 'عرض كل الأسطر' : 'Tout afficher'
                    : isAr ? 'غير الصفرية فقط' : 'Non-zéro'}
                </Button>
                <Button
                  size="sm"
                  variant={showVidesPleines ? 'default' : 'outline'}
                  onClick={() => setShowVidesPleines((v) => !v)}
                  className={showVidesPleines ? 'bg-indigo-600 hover:bg-indigo-700 text-white' : ''}
                >
                  <Layers className="h-3.5 w-3.5 mr-1.5" />
                  {isAr ? 'تفصيل: خاوية + بها سلع' : 'Détail: Vides + Pleines'}
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleCarryoverVeille}
                  className="border-amber-300 text-amber-800 hover:bg-amber-50"
                >
                  <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                  {isAr ? 'جلب رصيد البارحة' : 'Report Veille (L1)'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleAppendMissingRoutes}
                  title="Compléter les agences présentes hier mais absentes aujourd'hui"
                >
                  <ListPlus className="h-3.5 w-3.5 mr-1.5" />
                  {isAr ? 'جلب الوكالات الناقصة' : 'Compléter agences veille'}
                </Button>
                <Button
                  size="sm"
                  onClick={() =>
                    updateCurrentDoc((d) => ({
                      ...d,
                      grossistes: [
                        ...d.grossistes,
                        {
                          id: `g-new-${Date.now()}`,
                          clientId: mergedClients[1]?.id || 51,
                          clientNom: mergedClients[1]?.nom || 'DEPOT BOUZAZAR',
                          c32: 0,
                          ter: 0,
                          pa: 0,
                          cPois: 0,
                          tHaut: 0,
                          cLait: 0,
                        },
                      ],
                    }))
                  }
                  className="bg-slate-900 hover:bg-slate-800 text-white"
                >
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  {isAr ? 'إضافة وكالة' : 'Ajouter Agence'}
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-[540px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-100 text-slate-700 sticky top-0 z-10 shadow-sm">
                  <tr>
                    <th className="p-2 text-left min-w-[220px]">
                      {isAr ? 'الوكالة / الديبو / الكليان' : 'Dépôt / Agence / Client'}
                    </th>
                    {emballageCols.map((col) => (
                      <th key={col.key} className={`p-2 text-center ${showVidesPleines ? 'min-w-[125px]' : 'w-24'}`}>
                        <div>{col.short}</div>
                        {showVidesPleines && (
                          <div className="text-[9px] font-normal text-slate-500">
                            {isAr ? 'خاوية | بها سلع' : 'Vides | Pleines'}
                          </div>
                        )}
                      </th>
                    ))}
                    <th className="p-2 text-right w-20">Total</th>
                    <th className="p-2 text-right w-28">Valeur DH</th>
                    <th className="p-2 w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleGrossisteRows.map(({ row, realIdx }, visualIdx) => {
                    const isFirst = isVeilleCarryoverRow(row, realIdx)
                    const rowSum = row.c32 + row.ter + row.pa + row.cPois + row.tHaut + row.cLait
                    const rowDH = computeGroupValuationDH(row, prices)
                    const hasClientInList = mergedClients.some(
                      (c) => c.nom.toUpperCase() === String(row.clientNom || '').trim().toUpperCase()
                    )

                    return (
                      <tr
                        key={row.id}
                        className={
                          isFirst
                            ? 'bg-amber-50/70 hover:bg-amber-50'
                            : rowSum > 0
                              ? 'bg-white hover:bg-blue-50/40'
                              : 'bg-slate-50/40 hover:bg-slate-100/60'
                        }
                      >
                        <td className="p-1.5">
                          <div className="flex items-center gap-1.5">
                            {isFirst && (
                              <span className="shrink-0 px-1.5 py-0.5 rounded bg-amber-200 text-amber-900 text-[10px] font-bold">
                                {isAr ? 'الأمس' : 'Veille'}
                              </span>
                            )}
                            <select
                              className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium"
                              value={row.clientNom}
                              onChange={(e) => {
                                const selected = mergedClients.find((c) => c.nom === e.target.value)
                                updateCurrentDoc((d) => ({
                                  ...d,
                                  grossistes: d.grossistes.map((item, idx) =>
                                    idx === realIdx
                                      ? {
                                          ...item,
                                          clientId: selected?.id || item.clientId,
                                          clientNom: e.target.value,
                                        }
                                      : item
                                  ),
                                }))
                              }}
                            >
                              {!hasClientInList && row.clientNom && (
                                <option value={row.clientNom}>{row.clientNom}</option>
                              )}
                              {mergedClients.map((c) => (
                                <option key={`${c.id}-${c.nom}`} value={c.nom}>
                                  {c.nom}
                                </option>
                              ))}
                            </select>
                          </div>
                        </td>

                        {emballageCols.map((col, colIdx) => {
                          if (showVidesPleines && !isFirst) {
                            const vVal = row.vides?.[col.key] ?? Number(row[col.key]) ?? 0
                            const pVal = row.pleines?.[col.key] ?? 0
                            return (
                              <td key={col.key} className="p-1">
                                <div className="flex items-center gap-1">
                                  <div className="w-1/2">
                                    <SmartSumCell
                                      value={vVal}
                                      grid="gro"
                                      rowPos={visualIdx}
                                      colPos={colIdx * 2}
                                      onNavigateKey={handleGridNavigateKey}
                                      highlightNonZero
                                      title={isAr ? 'فارغة (خاوية) — مثال 30+10' : 'Caisses vides (ex: 30+10)'}
                                      className="px-1 py-1 text-[11px] border-slate-300 bg-white text-slate-900"
                                      onCommit={(val) => updateGrossisteBreakdown(realIdx, col.key, 'vides', val)}
                                    />
                                  </div>
                                  <div className="w-1/2">
                                    <SmartSumCell
                                      value={pVal}
                                      grid="gro"
                                      rowPos={visualIdx}
                                      colPos={colIdx * 2 + 1}
                                      onNavigateKey={handleGridNavigateKey}
                                      title={isAr ? 'بها سلع (متبقية)' : 'Avec marchandise'}
                                      className="px-1 py-1 text-[11px] border-indigo-200 bg-indigo-50/40 text-indigo-900"
                                      onCommit={(val) => updateGrossisteBreakdown(realIdx, col.key, 'pleines', val)}
                                    />
                                  </div>
                                </div>
                              </td>
                            )
                          }

                          return (
                            <td key={col.key} className="p-1">
                              <SmartSumCell
                                value={Number(row[col.key]) || 0}
                                grid="gro"
                                rowPos={visualIdx}
                                colPos={colIdx}
                                onNavigateKey={handleGridNavigateKey}
                                highlightNonZero
                                onCommit={(val) =>
                                  updateCurrentDoc((d) => ({
                                    ...d,
                                    grossistes: d.grossistes.map((item, idx) =>
                                      idx === realIdx ? { ...item, [col.key]: val } : item
                                    ),
                                  }))
                                }
                              />
                            </td>
                          )
                        })}

                        <td className="p-1.5 text-right font-bold text-slate-800">{rowSum}</td>
                        <td className="p-1.5 text-right font-medium text-slate-600">
                          {formatAmount(rowDH)}
                        </td>
                        <td className="p-1.5 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              updateCurrentDoc((d) => ({
                                ...d,
                                grossistes: d.grossistes.filter((_, idx) => idx !== realIdx),
                              }))
                            }
                            className="p-1 text-slate-400 hover:text-red-600 rounded"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot className="bg-slate-900 text-white font-bold sticky bottom-0">
                  {videsPleinesTotals.hasBreakdown && (
                    <tr className="bg-indigo-950 text-indigo-200 text-[11px] font-semibold">
                      <td className="p-1.5">
                        {isAr ? '↳ منها خاوية / بها سلع:' : '↳ Dont Vides / Avec Produits:'}
                      </td>
                      {emballageCols.map((col) => (
                        <td key={col.key} className="p-1.5 text-center">
                          {videsPleinesTotals.vides[col.key]} / {videsPleinesTotals.pleines[col.key]}
                        </td>
                      ))}
                      <td className="p-1.5 text-right">
                        {videsPleinesTotals.vides.totalG}/{videsPleinesTotals.pleines.totalG}
                      </td>
                      <td colSpan={2} />
                    </tr>
                  )}
                  <tr>
                    <td className="p-2">
                      {isAr ? 'المجموع العام (الأمس + الوكالات):' : 'TOTAL GÉNÉRAL (Veille + Agences):'}
                    </td>
                    {emballageCols.map((col) => (
                      <td key={col.key} className="p-2 text-center">
                        {dailyBalance.grossisteTotals[col.key]}
                      </td>
                    ))}
                    <td className="p-2 text-right">{dailyBalance.grossisteTotals.totalG}</td>
                    <td className="p-2 text-right text-amber-300">
                      {formatAmount(dailyValuation.grossisteDH)} DH
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* CONTENU TAB 2: RETOUR USINE */}
      {activeSubTab === 'retours' && (
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-600">
                {isAr
                  ? 'الشحنات المرسلة إلى مصنع دانون (يتم تعبئتها تلقائياً من سندات المصنع أو يدوياً)'
                  : 'Expéditions d’emballages vides retournées vers l’Usine Danone [general_retour]'}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                  onClick={() => handleSyncBonsToRetour(dayBons)}
                >
                  <ArrowRightLeft className="h-3.5 w-3.5 mr-1.5" />
                  {isAr
                    ? `استيراد من سندات اليوم (${dayBons.length})`
                    : `Importer Bons Usine du jour (${dayBons.length})`}
                </Button>
                <Button
                  size="sm"
                  onClick={() =>
                    updateCurrentDoc((d) => ({
                      ...d,
                      retours: [
                        ...d.retours,
                        {
                          id: `ret-new-${Date.now()}`,
                          camionId: activeCamions[0]?.id || 362,
                          camionNom: activeCamions[0]?.camion || '62534-a-50',
                          c32: 0,
                          ter: 0,
                          pa: 0,
                          cPois: 0,
                          tHaut: 0,
                          cLait: 0,
                          detail: '',
                          dateRetour: d.date,
                        },
                      ],
                    }))
                  }
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  {isAr ? 'إضافة شحنة مصنع' : 'Ajouter Envoi Usine'}
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="p-2 text-left min-w-[150px]">{isAr ? 'الشاحنة' : 'Camion'}</th>
                    <th className="p-2 text-left min-w-[170px]">{isAr ? 'ملاحظات / السند' : 'Détail / Note'}</th>
                    {emballageCols.map((col) => (
                      <th key={col.key} className="p-2 text-center w-22">
                        {col.short}
                      </th>
                    ))}
                    <th className="p-2 text-right w-20">Total</th>
                    <th className="p-2 text-right w-28">Valeur DH</th>
                    <th className="p-2 w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {currentDoc.retours.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="p-8 text-center text-slate-500">
                        {isAr
                          ? 'لا توجد شحنات مسجلة في [general_retour] لهذا اليوم — يمكنك استيرادها من سندات المصنع أو إضافتها يدوياً'
                          : 'Aucun envoi usine saisi pour cette journée.'}
                      </td>
                    </tr>
                  ) : (
                    currentDoc.retours.map((row, rIdx) => {
                      const rowSum = row.c32 + row.ter + row.pa + row.cPois + row.tHaut + row.cLait
                      const rowDH = computeGroupValuationDH(row, prices)
                      const hasCamion = activeCamions.some((c) => c.id === row.camionId)

                      return (
                        <tr key={row.id} className="hover:bg-blue-50/40">
                          <td className="p-1.5">
                            <select
                              className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                              value={row.camionId}
                              onChange={(e) => {
                                const cid = Number(e.target.value)
                                const found = activeCamions.find((c) => c.id === cid)
                                updateCurrentDoc((d) => ({
                                  ...d,
                                  retours: d.retours.map((item, i) =>
                                    i === rIdx
                                      ? { ...item, camionId: cid, camionNom: found?.camion || '' }
                                      : item
                                  ),
                                }))
                              }}
                            >
                              <option value={0}>— Aucun / Global —</option>
                              {!hasCamion && row.camionId > 0 && (
                                <option value={row.camionId}>
                                  {row.camionNom || `Camion #${row.camionId}`}
                                </option>
                              )}
                              {activeCamions.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.camion}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                              placeholder="Bon N° / Vendeur..."
                              value={row.detail}
                              onChange={(e) =>
                                updateCurrentDoc((d) => ({
                                  ...d,
                                  retours: d.retours.map((item, i) =>
                                    i === rIdx ? { ...item, detail: e.target.value } : item
                                  ),
                                }))
                              }
                            />
                          </td>
                          {emballageCols.map((col, colIdx) => (
                            <td key={col.key} className="p-1">
                              <SmartSumCell
                                value={Number(row[col.key]) || 0}
                                grid="ret"
                                rowPos={rIdx}
                                colPos={colIdx}
                                onNavigateKey={handleGridNavigateKey}
                                onCommit={(val) =>
                                  updateCurrentDoc((d) => ({
                                    ...d,
                                    retours: d.retours.map((item, i) =>
                                      i === rIdx ? { ...item, [col.key]: val } : item
                                    ),
                                  }))
                                }
                              />
                            </td>
                          ))}
                          <td className="p-1.5 text-right font-bold">{rowSum}</td>
                          <td className="p-1.5 text-right font-medium text-blue-700">
                            {formatAmount(rowDH)}
                          </td>
                          <td className="p-1.5 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                updateCurrentDoc((d) => ({
                                  ...d,
                                  retours: d.retours.filter((_, i) => i !== rIdx),
                                }))
                              }
                              className="p-1 text-slate-400 hover:text-red-600 rounded"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
                <tfoot className="bg-slate-900 text-white font-bold">
                  <tr>
                    <td colSpan={2} className="p-2">
                      {isAr ? 'مجموع المرسل للمصنع:' : 'TOTAL ENVOI USINE:'}
                    </td>
                    {emballageCols.map((col) => (
                      <td key={col.key} className="p-2 text-center">
                        {dailyBalance.retourTotals[col.key]}
                      </td>
                    ))}
                    <td className="p-2 text-right">{dailyBalance.retourTotals.totalG}</td>
                    <td className="p-2 text-right text-emerald-300">
                      {formatAmount(dailyValuation.retourDH)} DH
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* CONTENU TAB 3: RESTE GARAGE */}
      {activeSubTab === 'garage' && (
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-indigo-50 border border-indigo-200 rounded-xl p-3 text-xs">
              <div className="text-indigo-900">
                <strong>{isAr ? 'الباقي الفعلي في المرآب [general_reste_garage]:' : 'Inventaire physique restant au dépôt Bouzazar:'}</strong>{' '}
                {isAr
                  ? `المفترض نظرياً (الأمس والوكالات - المصنع): ${colShort.c32}=${dailyBalance.grossisteTotals.c32 - dailyBalance.retourTotals.c32}, ${colShort.ter}=${dailyBalance.grossisteTotals.ter - dailyBalance.retourTotals.ter}, ${colShort.cPois}=${dailyBalance.grossisteTotals.cPois - dailyBalance.retourTotals.cPois}, ${colShort.cLait}=${dailyBalance.grossisteTotals.cLait - dailyBalance.retourTotals.cLait}`
                  : `Théorique attendu (Gro - Ret): ${colShort.c32}=${dailyBalance.grossisteTotals.c32 - dailyBalance.retourTotals.c32}, ${colShort.ter}=${dailyBalance.grossisteTotals.ter - dailyBalance.retourTotals.ter}, ${colShort.cPois}=${dailyBalance.grossisteTotals.cPois - dailyBalance.retourTotals.cPois}, ${colShort.cLait}=${dailyBalance.grossisteTotals.cLait - dailyBalance.retourTotals.cLait}`}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="border-indigo-300 text-indigo-800 hover:bg-indigo-100"
                  onClick={() => {
                    const theo: EmballageResteGarageRow = {
                      id: currentDoc.resteGarage[0]?.id || `rg-theo-${Date.now()}`,
                      c32: Math.max(0, dailyBalance.grossisteTotals.c32 - dailyBalance.retourTotals.c32),
                      ter: Math.max(0, dailyBalance.grossisteTotals.ter - dailyBalance.retourTotals.ter),
                      pa: Math.max(0, dailyBalance.grossisteTotals.pa - dailyBalance.retourTotals.pa),
                      cPois: Math.max(0, dailyBalance.grossisteTotals.cPois - dailyBalance.retourTotals.cPois),
                      tHaut: Math.max(0, dailyBalance.grossisteTotals.tHaut - dailyBalance.retourTotals.tHaut),
                      cLait: Math.max(0, dailyBalance.grossisteTotals.cLait - dailyBalance.retourTotals.cLait),
                      detail: currentDoc.resteGarage[0]?.detail || 'Stock physique vérifié',
                    }
                    updateCurrentDoc((d) => ({
                      ...d,
                      resteGarage: [theo],
                    }))
                    toast.success(isAr ? 'تم ملء القيم النظرية للمطابقة' : 'Reste Garage aligné sur le théorique')
                  }}
                >
                  {isAr ? '⚡ مطابقة مع النظري' : '⚡ Aligner sur théorique'}
                </Button>
                <Button
                  size="sm"
                  onClick={() =>
                    updateCurrentDoc((d) => ({
                      ...d,
                      resteGarage: [
                        ...d.resteGarage,
                        {
                          id: `rg-new-${Date.now()}`,
                          c32: 0,
                          ter: 0,
                          pa: 0,
                          cPois: 0,
                          tHaut: 0,
                          cLait: 0,
                          detail: '',
                        },
                      ],
                    }))
                  }
                  className="bg-indigo-600 hover:bg-indigo-700 text-white"
                >
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  {isAr ? 'إضافة سطر جرد مرآب' : 'Ajouter ligne Garage'}
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="p-2 text-left min-w-[200px]">{isAr ? 'الموقع / البيان' : 'Emplacement / Note'}</th>
                    {emballageCols.map((col) => (
                      <th key={col.key} className="p-2 text-center w-24">
                        {col.short}
                      </th>
                    ))}
                    <th className="p-2 text-right w-20">Total</th>
                    <th className="p-2 text-right w-28">Valeur DH</th>
                    <th className="p-2 w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {currentDoc.resteGarage.map((row, gIdx) => {
                    const rowSum = row.c32 + row.ter + row.pa + row.cPois + row.tHaut + row.cLait
                    const rowDH = computeGroupValuationDH(row, prices)
                    return (
                      <tr key={row.id} className="hover:bg-indigo-50/40">
                        <td className="p-1.5">
                          <input
                            type="text"
                            className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                            placeholder="DEPOT BOUZAZAR - Soir..."
                            value={row.detail}
                            onChange={(e) =>
                              updateCurrentDoc((d) => ({
                                ...d,
                                resteGarage: d.resteGarage.map((item, i) =>
                                  i === gIdx ? { ...item, detail: e.target.value } : item
                                ),
                              }))
                            }
                          />
                        </td>
                        {emballageCols.map((col, colIdx) => (
                          <td key={col.key} className="p-1">
                            <SmartSumCell
                              value={Number(row[col.key]) || 0}
                              grid="gar"
                              rowPos={gIdx}
                              colPos={colIdx}
                              onNavigateKey={handleGridNavigateKey}
                              onCommit={(val) =>
                                updateCurrentDoc((d) => ({
                                  ...d,
                                  resteGarage: d.resteGarage.map((item, i) =>
                                    i === gIdx ? { ...item, [col.key]: val } : item
                                  ),
                                }))
                              }
                            />
                          </td>
                        ))}
                        <td className="p-1.5 text-right font-bold">{rowSum}</td>
                        <td className="p-1.5 text-right font-medium text-indigo-700">
                          {formatAmount(rowDH)}
                        </td>
                        <td className="p-1.5 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              updateCurrentDoc((d) => ({
                                ...d,
                                resteGarage: d.resteGarage.filter((_, i) => i !== gIdx),
                              }))
                            }
                            className="p-1 text-slate-400 hover:text-red-600 rounded"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot className="bg-slate-900 text-white font-bold">
                  <tr>
                    <td className="p-2">{isAr ? 'مجموع الباقي بالمرآب:' : 'TOTAL RESTE GARAGE:'}</td>
                    {emballageCols.map((col) => (
                      <td key={col.key} className="p-2 text-center">
                        {dailyBalance.resteGarageTotals[col.key]}
                      </td>
                    ))}
                    <td className="p-2 text-right">{dailyBalance.resteGarageTotals.totalG}</td>
                    <td className="p-2 text-right text-indigo-300">
                      {formatAmount(dailyValuation.resteGarageDH)} DH
                    </td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* CONTENU TAB 4: BONS D'EMBALLAGE USINE */}
      {activeSubTab === 'bons' && (
        <BonsEmballageSubView
          currentDate={currentDoc.date}
          bons={bonsEmballage}
          camions={EMBALLAGE_CAMIONS}
          convoyeurs={mergedConvoyeurs}
          prices={prices}
          onUpdateBons={(next) => {
            setBonsEmballage(next)
            setDocuments((prev) => prev.map((d) => syncDocumentRetoursWithBons(d, next)))
            setHasUnsavedChanges(true)
          }}
          onSyncDateToRetour={handleSyncBonsToRetour}
          isAr={isAr}
        />
      )}

      {/* CONTENU TAB 5: RAPPORTS & AUDITS PÉRIODE */}
      {activeSubTab === 'rapports' && (
        <RapportsEmballageSubView
          documents={documents}
          bons={bonsEmballage}
          prices={prices}
          onJumpToDoc={(idGeneral) => {
            const idx = documents.findIndex((d) => d.idGeneral === idGeneral)
            if (idx >= 0) {
              setCurrentIndex(idx)
              setActiveSubTab('grossistes')
              toast.info(
                isAr ? `تم الانتقال إلى السجل #${idGeneral}` : `Ouverture de la fiche #${idGeneral}`
              )
            }
          }}
          isAr={isAr}
        />
      )}

      {/* MODAL IMPRESSION A4 */}
      {showPrintModal && (
        <PrintEmballageModal
          doc={currentDoc}
          bal={dailyBalance}
          val={dailyValuation}
          dayBons={dayBons}
          onClose={() => setShowPrintModal(false)}
          isAr={isAr}
        />
      )}
    </div>
  )
}
