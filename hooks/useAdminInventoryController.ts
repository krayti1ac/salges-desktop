'use client'

import { useState, useEffect, useMemo, useCallback, useRef, useDeferredValue } from 'react'
import { useSearchParams } from 'next/navigation'
import { toast } from 'sonner'

import {
  getSavedStockCalendarConfig,
  saveStockCalendarConfig,
  resolveWorkingStockCycle,
  type StockCalendarConfig,
} from '@/lib/msAccessSituationMatiereEngine'
import { useLiveArticles, mergeStringOptions } from '@/lib/use-live-master-data'

import type {
  UnifiedStockRow,
  InventoryCycleInfo,
  InventorySummaryStats,
  MInvRow,
  InventoryMode,
  DisplayUnitMode,
} from '@/lib/inventory/admin-inventory-types'
import { INVENTORY_LOCATIONS } from '@/lib/inventory/admin-inventory-types'
import {
  INITIAL_UNIFIED_STOCK,
  applyLiveFluxToRows,
  mergeMissingLiveFluxArticles,
  handleUpdateRowField,
  calculateRolloverItems,
  calculateAlignmentRedressement,
  computeInventorySummaryStats,
  filterInventoryItems,
} from '@/lib/inventory/admin-inventory-utils'

interface UseAdminInventoryControllerReturn {
  // Mode
  activeMode: InventoryMode
  setActiveMode: (mode: InventoryMode) => void

  // Location
  selectedLocation: string
  setSelectedLocation: (location: string) => void

  // Date & Calendar
  inventoryDate: string
  setInventoryDate: (date: string) => void
  calendarConfig: StockCalendarConfig
  handleUpdateCalendarConfig: (patch: Partial<StockCalendarConfig>) => void
  manualVeilleOverride: string
  setManualVeilleOverride: (date: string) => void
  cycleInfo: InventoryCycleInfo
  effectiveVeilleDateISO: string

  // Display
  displayUnitMode: DisplayUnitMode
  setDisplayUnitMode: (mode: DisplayUnitMode) => void

  // Data
  items: UnifiedStockRow[]
  filteredItems: UnifiedStockRow[]
  summaryStats: InventorySummaryStats
  stockHydratedDate: string
  setStockHydratedDate: (date: string) => void

  // Search & Filters
  searchTerm: string
  setSearchTerm: (term: string) => void
  selectedFamilleFilter: string
  setSelectedFamilleFilter: (famille: string) => void
  onlyDiscrepancies: boolean
  setOnlyDiscrepancies: (only: boolean) => void
  famillesList: string[]

  // MInventaire (Modifications Inventaire)
  savedInventories: Array<{ id: string; label: string }>
  selectedInvNumber: string
  setSelectedInvNumber: (id: string) => void
  invNumberInput: string
  setInvNumberInput: (input: string) => void
  mInvRows: MInvRow[]
  setMInvRows: (rows: MInvRow[] | ((prev: MInvRow[]) => MInvRow[])) => void
  newArticleSelect: string
  setNewArticleSelect: (id: string) => void
  mInvArticleOptions: Array<{ id: string; reference: string; designation: string }>
  handleAddMInvArticle: (articleId: string) => void

  // RecalculeStock
  recalcProgress: number
  setRecalcProgress: (progress: number) => void
  isRecalculating: boolean
  setIsRecalculating: (isRecalculating: boolean) => void
  handleStartRecalcule: () => Promise<void>

  // Actions
  handleUpdateRowField: (
    id: string,
    field: 'qteEmbPhysique' | 'qteUnitePhysique' | 'stockPhysique' | 'qteRecupNonVenduVeilleSoir' | 'qteRecupNonVenduCeSoir',
    val: number
  ) => void
  handleRolloverToNextWorkingDay: () => void
  handleAlignTheoriqueOnPhysique: () => Promise<void>

  // Live articles
  liveArticles: Array<{ ref: string; designation: string; category: string; packaging_qty: number; pu: number; code: string; ordre: number }>
  liveFamilies: string[]
}

export function useAdminInventoryController(): UseAdminInventoryControllerReturn {
  const searchParams = useSearchParams()
  const modeParam = searchParams.get('mode') || searchParams.get('modal') || 'reference'

  const [activeMode, setActiveMode] = useState<InventoryMode>(modeParam as InventoryMode)

  useEffect(() => {
    if (modeParam) setActiveMode(modeParam as InventoryMode)
  }, [modeParam])

  const [selectedLocation, setSelectedLocation] = useState<string>(INVENTORY_LOCATIONS[0])
  const [inventoryDate, setInventoryDate] = useState('2026-11-05')
  const [calendarConfig, setCalendarConfig] = useState<StockCalendarConfig>(() => getSavedStockCalendarConfig())
  const [manualVeilleOverride, setManualVeilleOverride] = useState<string>('')

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedFamilleFilter, setSelectedFamilleFilter] = useState('ALL')
  const [onlyDiscrepancies, setOnlyDiscrepancies] = useState(false)
  const [items, setItems] = useState<UnifiedStockRow[]>(INITIAL_UNIFIED_STOCK)
  const [stockHydratedDate, setStockHydratedDate] = useState<string>('')
  const pendingRolloverRef = useRef<{ dateISO: string; rows: UnifiedStockRow[] } | null>(null)

  const [displayUnitMode, setDisplayUnitMode] = useState<DisplayUnitMode>('caisses_qte')

  const { articles: liveArticles, families: liveFamilies } = useLiveArticles()

  const cycleInfo = useMemo(() => {
    return resolveWorkingStockCycle(inventoryDate, calendarConfig)
  }, [inventoryDate, calendarConfig])

  const effectiveVeilleDateISO = manualVeilleOverride || cycleInfo.dateVeilleOuvreeISO

  const handleUpdateCalendarConfig = useCallback((patch: Partial<StockCalendarConfig>) => {
    setCalendarConfig((prev) => {
      const next = { ...prev, ...patch }
      saveStockCalendarConfig(next)
      return next
    })
    setManualVeilleOverride('')
  }, [])

  // Load daily stock data
  useEffect(() => {
    let active = true
    const loadDaily = () => {
      fetch(`/api/sync-stock-daily?date=${encodeURIComponent(inventoryDate)}`, { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (!active || !json) return
          const pending = pendingRolloverRef.current && pendingRolloverRef.current.dateISO === inventoryDate
            ? pendingRolloverRef.current.rows
            : null
          if (pending) {
            pendingRolloverRef.current = null
          }
          const base = pending
            ? pending
            : Array.isArray(json?.snapshot?.items) && json.snapshot.items.length > 0
              ? (json.snapshot.items as UnifiedStockRow[])
              : INITIAL_UNIFIED_STOCK
          const withFlux = applyLiveFluxToRows(base, json.liveFlux)
          setItems(mergeMissingLiveFluxArticles(withFlux, json.liveFlux, liveArticles))
          setStockHydratedDate(inventoryDate)
        })
        .catch(() => {
          if (active) setStockHydratedDate(inventoryDate)
        })
    }
    loadDaily()
    window.addEventListener('salges_stock_daily_updated', loadDaily)
    return () => {
      active = false
      window.removeEventListener('salges_stock_daily_updated', loadDaily)
    }
  }, [inventoryDate, liveArticles])

  // Auto-save
  useEffect(() => {
    if (!stockHydratedDate || stockHydratedDate !== inventoryDate) return
    const timer = setTimeout(() => {
      void fetch('/api/sync-stock-daily', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dateISO: inventoryDate,
          veilleDateISO: manualVeilleOverride || inventoryDate,
          location: selectedLocation,
          items,
        }),
      }).catch(() => {})
    }, 500)
    return () => clearTimeout(timer)
  }, [items, inventoryDate, stockHydratedDate, selectedLocation, manualVeilleOverride])

  // MInventaire state
  const [savedInventories, setSavedInventories] = useState<Array<{ id: string; label: string }>>([])

  useEffect(() => {
    const syncInventories = () => {
      try {
        const collected: Array<{ id: string; label: string }> = []
        const seen = new Set<string>()
        const pushEntry = (id: string, label: string) => {
          const clean = String(id || '').trim()
          if (!clean || seen.has(clean)) return
          seen.add(clean)
          collected.push({ id: clean, label: label || clean })
        }
        pushEntry('INV-6172', '6172 - INVENTAIRE FRIGO (04/11/2026)')
        pushEntry('INV-2026-001', 'INV-2026-001 (03/11/2026)')
        for (const key of ['salges_h15_inventaires', 'salges_inventaires', 'salges_inventories']) {
          const raw = window.localStorage.getItem(key)
          if (!raw) continue
          const parsed = JSON.parse(raw)
          if (Array.isArray(parsed)) {
            parsed.forEach((entry: Record<string, unknown>) => {
              const id = String(entry?.id || entry?.num || entry?.numero || entry?.code || '')
              const date = String(entry?.date || '')
              const lib = String(entry?.libelle || entry?.label || (date ? `${id} (${date})` : id))
              if (id) pushEntry(id, lib)
            })
          }
        }
        setSavedInventories(collected)
      } catch {
        setSavedInventories([
          { id: 'INV-6172', label: '6172 - INVENTAIRE FRIGO (04/11/2026)' },
          { id: 'INV-2026-001', label: 'INV-2026-001 (03/11/2026)' },
        ])
      }
    }
    syncInventories()
    window.addEventListener('storage', syncInventories)
    return () => window.removeEventListener('storage', syncInventories)
  }, [])

  const [selectedInvNumber, setSelectedInvNumber] = useState('INV-6172')
  const [invNumberInput, setInvNumberInput] = useState('6172')
  const [mInvRows, setMInvRows] = useState<MInvRow[]>(() =>
    INITIAL_UNIFIED_STOCK.slice(0, 8).map((it: UnifiedStockRow) => ({
      id: `minv-${it.reference}`,
      article: `${it.reference} - ${it.designation}`,
      reference: it.reference,
      codeBarre: it.barcode,
      nom: it.designation,
      stock: String(it.stockTheorique),
      stockPhysique: String(it.stockPhysique),
    }))
  )
  const [newArticleSelect, setNewArticleSelect] = useState('')

  const mInvArticleOptions = useMemo(() => {
    const seen = new Set(items.map((i) => i.reference))
    const base = items.map((it) => ({
      id: it.id,
      reference: it.reference,
      designation: it.designation,
    }))
    liveArticles.forEach((a) => {
      if (!seen.has(a.ref)) {
        seen.add(a.ref)
        base.push({
          id: `art-${a.ref}`,
          reference: a.ref,
          designation: a.designation,
        })
      }
    })
    return base
  }, [items, liveArticles])

  const handleAddMInvArticle = useCallback((articleId: string) => {
    setNewArticleSelect(articleId)
    const found = items.find((i) => i.id === articleId)
    if (found) {
      setMInvRows((prev) => [
        ...prev,
        {
          id: `minv-${Date.now()}`,
          article: `${found.reference} - ${found.designation}`,
          reference: found.reference,
          codeBarre: found.barcode,
          nom: found.designation,
          stock: String(found.stockTheorique),
          stockPhysique: String(found.stockPhysique),
        },
      ])
      return
    }
    const live = liveArticles.find((a) => `art-${a.ref}` === articleId)
    if (!live) return
    setMInvRows((prev) => [
      ...prev,
      {
        id: `minv-${Date.now()}`,
        article: `${live.ref} - ${live.designation}`,
        reference: live.ref,
        codeBarre: live.code || live.ref,
        nom: live.designation,
        stock: '0',
        stockPhysique: '0',
      },
    ])
  }, [items, liveArticles])

  // RecalculeStock state
  const [recalcProgress, setRecalcProgress] = useState(0)
  const [isRecalculating, setIsRecalculating] = useState(false)

  const handleStartRecalcule = useCallback(async () => {
    setIsRecalculating(true)
    setRecalcProgress(30)
    try {
      const res = await fetch(`/api/sync-stock-daily?date=${encodeURIComponent(inventoryDate)}`, {
        cache: 'no-store',
      })
      setRecalcProgress(75)
      if (res.ok) {
        const json = await res.json()
        setItems((prev) => applyLiveFluxToRows(prev, json?.liveFlux))
      }
      setRecalcProgress(100)
      toast.success(
        'Recalcul de Stock & PMP (Stock Veille Frigo + Récupérés Non Vendus Soir + Réceptions Achats - Chargements F15) terminé avec succès !'
      )
    } catch {
      toast.error('Impossible de recalculer le stock depuis le serveur')
    } finally {
      setIsRecalculating(false)
    }
  }, [inventoryDate])

  // Actions
  const handleUpdateRowFieldAction = useCallback((
    id: string,
    field: 'qteEmbPhysique' | 'qteUnitePhysique' | 'stockPhysique' | 'qteRecupNonVenduVeilleSoir' | 'qteRecupNonVenduCeSoir',
    val: number
  ) => {
    setItems((prev) => handleUpdateRowField(prev, id, field, val))
  }, [])

  const handleRolloverToNextWorkingDay = useCallback(() => {
    const prevDateLabel = `${cycleInfo.jourActuelNom} ${cycleInfo.dateActuelleFR}`
    const nextDateLabel = `${cycleInfo.jourProchainNom} ${cycleInfo.dateProchainOuvreFR}`
    const nextISO = cycleInfo.dateProchainOuvreISO

    const rolledItems = calculateRolloverItems(items, cycleInfo)

    pendingRolloverRef.current = { dateISO: nextISO, rows: rolledItems }
    setItems(rolledItems)
    setStockHydratedDate(nextISO)
    setInventoryDate(nextISO)
    setManualVeilleOverride(cycleInfo.dateActuelleISO)

    void fetch('/api/sync-stock-daily', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dateISO: nextISO,
        veilleDateISO: cycleInfo.dateActuelleISO,
        location: selectedLocation,
        items: rolledItems,
      }),
    }).catch(() => {})

    toast.success(
      `Basculement réussi : ${prevDateLabel} ➔ ${nextDateLabel} !`,
      {
        description:
          cycleInfo.joursReposSautesProchain > 0
            ? `Jour(s) de repos sauté(s) (${cycleInfo.motifsReposProchain.join(', ')}). L'inventaire Frigo du ${cycleInfo.dateActuelleFR} est devenu le Stock Veille du ${cycleInfo.dateProchainOuvreFR} et les Récupérés Non Vendus du soir ont été ajoutés en Entrée (+Récup.Soir).`
            : `L'inventaire Frigo du ${cycleInfo.dateActuelleFR} est devenu le Stock Veille du ${cycleInfo.dateProchainOuvreFR} et les Récupérés Non Vendus du soir ont été ajoutés en Entrée (+Récup.Soir).`,
      }
    )
  }, [cycleInfo, items, selectedLocation])

  const handleAlignTheoriqueOnPhysique = useCallback(async () => {
    const { updatedItems, redLignes } = calculateAlignmentRedressement(items, inventoryDate, cycleInfo)
    if (redLignes.length === 0) {
      toast.info('Aucun écart à régulariser : Stock Physique Frigo = Stock Théorique.')
      return
    }
    const autoBonId = `RED-AUTO-${inventoryDate}`
    const dateRedFR = cycleInfo.dateActuelleFR || inventoryDate

    setItems(updatedItems)

    try {
      const existingRes = await fetch('/api/sync-warehouse-modals?kind=redressements', { cache: 'no-store' })
      const existingJson = existingRes.ok ? await existingRes.json() : null
      const prevList: Array<{ nBon?: string }> = Array.isArray(existingJson?.data)
        ? existingJson.data
        : []
      const newBon = {
        nBon: autoBonId,
        dateRed: dateRedFR,
        codePersonnel: 'AUTO-F45',
        nomControleur: 'Alignement Automatique H15/F45',
        corbielle: 0,
        caisier: 0,
        casier32: 0,
        casierTetra: 0,
        casierSquarer: 0,
        autreCasier: 0,
        valider: true,
        lignes: redLignes,
      }
      const nextRedList = [newBon, ...prevList.filter((b) => b?.nBon !== autoBonId)]
      await fetch('/api/sync-warehouse-modals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'redressements', data: nextRedList }),
      })
    } catch {}

    toast.success(
      `Bon de Redressement (${autoBonId}) enregistré dans F47 pour ${redLignes.length} article(s) ! Le Stock Théorique est aligné sur l'Inventaire Frigo.`
    )
  }, [items, inventoryDate, cycleInfo])

  // Computed (with deferred search to avoid input lag)
  const deferredSearchTerm = useDeferredValue(searchTerm)

  const famillesList = useMemo(
    () => mergeStringOptions(items.map((i) => i.famille), liveFamilies),
    [items, liveFamilies]
  )

  const filteredItems = useMemo(
    () =>
      filterInventoryItems(items, deferredSearchTerm, selectedFamilleFilter, onlyDiscrepancies),
    [items, deferredSearchTerm, selectedFamilleFilter, onlyDiscrepancies]
  )

  const summaryStats = useMemo(() => computeInventorySummaryStats(filteredItems), [filteredItems])

  return {
    // Mode
    activeMode,
    setActiveMode,

    // Location
    selectedLocation,
    setSelectedLocation,

    // Date & Calendar
    inventoryDate,
    setInventoryDate,
    calendarConfig,
    handleUpdateCalendarConfig,
    manualVeilleOverride,
    setManualVeilleOverride,
    cycleInfo,
    effectiveVeilleDateISO,

    // Display
    displayUnitMode,
    setDisplayUnitMode,

    // Data
    items,
    filteredItems,
    summaryStats,
    stockHydratedDate,
    setStockHydratedDate,

    // Search & Filters
    searchTerm,
    setSearchTerm,
    selectedFamilleFilter,
    setSelectedFamilleFilter,
    onlyDiscrepancies,
    setOnlyDiscrepancies,
    famillesList,

    // MInventaire
    savedInventories,
    selectedInvNumber,
    setSelectedInvNumber,
    invNumberInput,
    setInvNumberInput,
    mInvRows,
    setMInvRows,
    newArticleSelect,
    setNewArticleSelect,
    mInvArticleOptions,
    handleAddMInvArticle,

    // RecalculeStock
    recalcProgress,
    setRecalcProgress,
    isRecalculating,
    setIsRecalculating,
    handleStartRecalcule,

    // Actions
    handleUpdateRowField: handleUpdateRowFieldAction,
    handleRolloverToNextWorkingDay,
    handleAlignTheoriqueOnPhysique,

    // Live
    liveArticles,
    liveFamilies,
  }
}

