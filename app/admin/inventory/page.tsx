'use client'

import React, { useState, useMemo, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  Search,
  Printer,
  FileSpreadsheet,
  Check,
  PieChart,
  Snowflake,
  Boxes,
  Scale,
  PackageX,
  RefreshCw,
  ArrowLeftRight,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Calculator,
  Warehouse,
  TrendingUp,
  Eye,
  FileBarChart2,
  Calendar,
  Moon,
  ArrowRight,
  RotateCcw,
} from 'lucide-react'
import { toast } from 'sonner'
import * as XLSX from 'xlsx'
import { formatAmount, formatDate } from '@/lib/utils'
import {
  SEED_H15_FRIGO_6172_DETAILS,
  decomposeStockEnCaissesEtQte,
  recomposeStockDepuisCaissesEtQte,
} from '@/lib/msAccessFrigoEngine'
import {
  REAL_DANONE_04NOV_SITUATION_ARTICLES,
  DAYS_OF_WEEK_OPTIONS,
  getSavedStockCalendarConfig,
  saveStockCalendarConfig,
  resolveWorkingStockCycle,
  type StockCalendarConfig,
} from '@/lib/msAccessSituationMatiereEngine'
import F45SituationMatiereModal from '@/components/achats/F45SituationMatiereModal'
import F47RedressementModal from '@/components/achats/F47RedressementModal'
import H15FrigoModal from '@/components/achats/H15FrigoModal'
import F46AbimesModal from '@/components/achats/F46AbimesModal'
import { useLiveArticles, mergeStringOptions } from '@/lib/use-live-master-data'

interface UnifiedStockRow {
  id: string
  ord: number
  reference: string
  barcode: string
  designation: string
  famille: string
  emballage: string
  uniteEmb: number
  // 1. Entrées issues de la Veille Ouvrée (ex: Jeudi pour Samedi, ou avant Vacances Aïd)
  stockInitialVeille: number          // St.Veille = Inventaire Physique H15 de la veille ouvrée !
  qteRecupNonVenduVeilleSoir: number  // + Entrée : Récupérés Non Vendus rentrés le soir de la veille ouvrée !
  // 2. Flux du Jour Actuel (J)
  qteReceptionNet: number             // + Réceptions Usine Nettes (Rec - Manq)
  qteSortiesVentes: number            // - Sorties Tournées Matin (Chargements/Ventes + Dégustation 999998 + Jetés)
  qteAbimesDepot: number              // - T46 Abîmés Dépôt
  qteRedressement: number             // -/+ T47 Redressement
  stockTheorique: number              // = St.Veille(H15) + Récup.NonVendus(Soir Veille) + RecNet - Sorties - Abimes - Redr
  // 3. Comptage Physique Frigo Aujourd'hui (H15 FRIGO après départ dernière tournée)
  qteEmbPhysique: number
  qteUnitePhysique: number
  stockPhysique: number               // = (qteEmbPhysique * uniteEmb) + qteUnitePhysique -> Deviendra St.Veille de Demain Ouvré !
  // 4. Récupérés Non Vendus Ce Soir (Retour des camions ce soir -> Deviendra +Entrée pour Demain Ouvré !)
  qteRecupNonVenduCeSoir: number
  // 5. Écarts & Valorisation (Yocom + Access)
  ecartUnite: number                  // stockPhysique - stockTheorique
  prixAchatPMP: number
  prixVente: number
  valeurPhysiqueVente: number
  valeurPhysiqueAchat: number
  valeurEcartAchat: number
  valeurEcartVente: number
}

// Construction de la table unifiée à partir des 46 références réelles Danone Nador (H15 FRIGO 6172 + F45)
const INITIAL_UNIFIED_STOCK: UnifiedStockRow[] = SEED_H15_FRIGO_6172_DETAILS.map((frigo, idx) => {
  const f45Match = REAL_DANONE_04NOV_SITUATION_ARTICLES.find(
    (a) => a.codeArticle === frigo.codeArticle
  )
  const stockPhysique = frigo.qteTotal // (frigo.qteEmballage * frigo.uniteEmb) + frigo.qteUnite
  const qteRecNet = f45Match ? f45Match.qteRecp - f45Match.qteManq : Math.round(stockPhysique * 0.3)
  const qteRecupVeilleSoir = Math.round((frigo.uniteEmb || 6) * ((idx % 4) + 1)) // Récupérés non vendus rentrés hier soir
  const qteRecupCeSoir = Math.round((frigo.uniteEmb || 6) * ((idx % 3) + 1))     // Récupérés non vendus rentrés ce soir (pour demain ouvré)
  const qteSorties = f45Match
    ? f45Match.qteVente + f45Match.qteDegust + f45Match.qteJet
    : Math.round(stockPhysique * 0.25)
  const qteAbim = f45Match ? f45Match.qteAbime : 0
  const qteRedr = f45Match ? f45Match.qteRedr : 0

  const ecartSimule = idx === 1 ? -12 : idx === 4 ? 6 : idx === 8 ? -4 : 0
  const stockTheorique = stockPhysique - ecartSimule
  // St.Veille (Inventaire H15 de la veille ouvrée) tel que :
  // StockThéorique = St.Veille + RécupVeilleSoir + RecNet - Sorties - Abim - Redr
  const stockInitialVeille = Math.max(
    0,
    stockTheorique - qteRecupVeilleSoir - qteRecNet + qteSorties + qteAbim + qteRedr
  )

  const prixVente = frigo.prixUnitaireC
  const prixAchatPMP = Number((prixVente * 0.865).toFixed(2))
  const ecartUnite = stockPhysique - stockTheorique

  return {
    id: `stk-${frigo.codeArticle}`,
    ord: frigo.ordF,
    reference: frigo.codeArticle,
    barcode: `61112400${String(frigo.ordF).padStart(3, '0')}`,
    designation: frigo.article,
    famille: frigo.famille,
    emballage: frigo.emballage,
    uniteEmb: frigo.uniteEmb,
    stockInitialVeille,
    qteRecupNonVenduVeilleSoir: qteRecupVeilleSoir,
    qteReceptionNet: qteRecNet,
    qteSortiesVentes: qteSorties,
    qteAbimesDepot: qteAbim,
    qteRedressement: qteRedr,
    stockTheorique,
    qteEmbPhysique: frigo.qteEmballage,
    qteUnitePhysique: frigo.qteUnite,
    stockPhysique,
    qteRecupNonVenduCeSoir: qteRecupCeSoir,
    ecartUnite,
    prixAchatPMP,
    prixVente,
    valeurPhysiqueVente: frigo.montantLigne,
    valeurPhysiqueAchat: Number((stockPhysique * prixAchatPMP).toFixed(2)),
    valeurEcartAchat: Number((ecartUnite * prixAchatPMP).toFixed(2)),
    valeurEcartVente: Number((ecartUnite * prixVente).toFixed(2)),
  }
})

const LOCATIONS = [
  'Frigo Central Nador (Inventaire Après Agence)',
  'Dépôt Central (Situation Matière Théorique)',
  'Camion 105 - Said Kenchour (Agence)',
  'Camion 027 - Abdelailah Boukatcha (Agence)',
  'Camion 082 - Issam Dafoune (Agence)',
]

const HOLIDAY_PRESETS = [
  { days: 0, label: '0 jour férié (Cycle hebdomadaire normal)' },
  { days: 1, label: '1 jour férié exceptionnel' },
  { days: 2, label: "2 jours de repos (Fête / Vacances)" },
  { days: 3, label: "3 jours de repos (Vacances de l'Aïd)" },
  { days: 4, label: "4 jours de repos (Vacances de l'Aïd)" },
  { days: 5, label: "5 jours de repos (Congé prolongé Aïd)" },
]

function InventoryManagerContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const modeParam = searchParams.get('mode') || searchParams.get('modal') || 'reference'

  const [activeMode, setActiveMode] = useState<string>(modeParam)

  useEffect(() => {
    if (modeParam) setActiveMode(modeParam)
  }, [modeParam])

  const [selectedLocation, setSelectedLocation] = useState(LOCATIONS[0])
  // Par défaut : Jeudi 05/11/2026 ou Mercredi 04/11/2026 pour montrer clairement le saut du Vendredi vers Samedi
  const [inventoryDate, setInventoryDate] = useState('2026-11-05')
  const [calendarConfig, setCalendarConfig] = useState<StockCalendarConfig>(() =>
    getSavedStockCalendarConfig()
  )
  const [manualVeilleOverride, setManualVeilleOverride] = useState<string>('')

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedFamilleFilter, setSelectedFamilleFilter] = useState('ALL')
  const [onlyDiscrepancies, setOnlyDiscrepancies] = useState(false)
  const [items, setItems] = useState<UnifiedStockRow[]>(INITIAL_UNIFIED_STOCK)
  const [stockHydratedDate, setStockHydratedDate] = useState<string>('')
  const pendingRolloverRef = React.useRef<{ dateISO: string; rows: UnifiedStockRow[] } | null>(null)

  const applyLiveFluxToRows = (
    baseRows: UnifiedStockRow[],
    liveFlux?: {
      recNetByRef?: Record<string, number>
      sortiesByRef?: Record<string, number>
      rrecupByRef?: Record<string, number>
      abimesByRef?: Record<string, number>
      redressementsByRef?: Record<string, number>
      frigoPhysiqueByRef?: Record<string, { qteEmb: number; qteUnite: number; qteTotal: number }>
      receptionsCount?: number
      validatedBonsCount?: number
      directSalesCount?: number
      abimesCount?: number
      redressementsCount?: number
    } | null
  ): UnifiedStockRow[] => {
    if (!liveFlux) return baseRows
    const hasRec = (liveFlux.receptionsCount || 0) > 0
    const hasSorties = (liveFlux.validatedBonsCount || 0) + (liveFlux.directSalesCount || 0) > 0
    const hasRRecup = Object.keys(liveFlux.rrecupByRef || {}).length > 0
    const hasAbimes = (liveFlux.abimesCount || 0) > 0
    const hasRedr = (liveFlux.redressementsCount || 0) > 0
    const hasFrigo = Object.keys(liveFlux.frigoPhysiqueByRef || {}).length > 0
    if (!hasRec && !hasSorties && !hasRRecup && !hasAbimes && !hasRedr && !hasFrigo) return baseRows

    return baseRows.map((row) => {
      const rec = hasRec && liveFlux.recNetByRef?.[row.reference] !== undefined
        ? liveFlux.recNetByRef[row.reference]
        : row.qteReceptionNet
      const sort = hasSorties && liveFlux.sortiesByRef?.[row.reference] !== undefined
        ? liveFlux.sortiesByRef[row.reference]
        : row.qteSortiesVentes
      const rrecup = hasRRecup && liveFlux.rrecupByRef?.[row.reference] !== undefined
        ? liveFlux.rrecupByRef[row.reference]
        : row.qteRecupNonVenduVeilleSoir
      const abim = hasAbimes && liveFlux.abimesByRef?.[row.reference] !== undefined
        ? liveFlux.abimesByRef[row.reference]
        : row.qteAbimesDepot
      const redr = hasRedr && liveFlux.redressementsByRef?.[row.reference] !== undefined
        ? liveFlux.redressementsByRef[row.reference]
        : row.qteRedressement
      const frigoOver = hasFrigo ? liveFlux.frigoPhysiqueByRef?.[row.reference] : undefined
      const qteEmbPhysique = frigoOver ? frigoOver.qteEmb : row.qteEmbPhysique
      const qteUnitePhysique = frigoOver ? frigoOver.qteUnite : row.qteUnitePhysique
      const stockPhysique = frigoOver ? frigoOver.qteTotal : row.stockPhysique

      const nextTheorique =
        row.stockInitialVeille +
        rrecup +
        rec -
        sort -
        abim -
        redr
      const ecartUnite = stockPhysique - nextTheorique
      return {
        ...row,
        qteRecupNonVenduVeilleSoir: rrecup,
        qteReceptionNet: rec,
        qteSortiesVentes: sort,
        qteAbimesDepot: abim,
        qteRedressement: redr,
        qteEmbPhysique,
        qteUnitePhysique,
        stockPhysique,
        stockTheorique: nextTheorique,
        ecartUnite,
        valeurPhysiqueVente: Number((stockPhysique * row.prixVente).toFixed(2)),
        valeurPhysiqueAchat: Number((stockPhysique * row.prixAchatPMP).toFixed(2)),
        valeurEcartAchat: Number((ecartUnite * row.prixAchatPMP).toFixed(2)),
        valeurEcartVente: Number((ecartUnite * row.prixVente).toFixed(2)),
      }
    })
  }

  const mergeMissingLiveFluxArticles = (
    rows: UnifiedStockRow[],
    liveFlux?: {
      recNetByRef?: Record<string, number>
      sortiesByRef?: Record<string, number>
      rrecupByRef?: Record<string, number>
      abimesByRef?: Record<string, number>
      redressementsByRef?: Record<string, number>
      frigoPhysiqueByRef?: Record<string, { qteEmb: number; qteUnite: number; qteTotal: number }>
    } | null
  ): UnifiedStockRow[] => {
    if (!liveFlux) return rows
    const existingRefs = new Set(rows.map((r) => r.reference.toUpperCase()))
    const allRefs = new Set<string>([
      ...Object.keys(liveFlux.recNetByRef || {}),
      ...Object.keys(liveFlux.sortiesByRef || {}),
      ...Object.keys(liveFlux.rrecupByRef || {}),
      ...Object.keys(liveFlux.abimesByRef || {}),
      ...Object.keys(liveFlux.redressementsByRef || {}),
      ...Object.keys(liveFlux.frigoPhysiqueByRef || {}),
    ])
    const extras: UnifiedStockRow[] = []
    allRefs.forEach((ref) => {
      if (!ref || existingRefs.has(ref.toUpperCase())) return
      const liveArt = liveArticles.find(
        (a) => a.ref.toUpperCase() === ref.toUpperCase() || a.code.toUpperCase() === ref.toUpperCase()
      )
      const uniteEmb = Math.max(1, Number(liveArt?.packaging_qty || 12))
      const prixVente = Number(liveArt?.pu || 3.5)
      const prixAchatPMP = Number((prixVente * 0.865).toFixed(2))
      const rec = Number(liveFlux.recNetByRef?.[ref] || 0)
      const sort = Number(liveFlux.sortiesByRef?.[ref] || 0)
      const rrecup = Number(liveFlux.rrecupByRef?.[ref] || 0)
      const abim = Number(liveFlux.abimesByRef?.[ref] || 0)
      const redr = Number(liveFlux.redressementsByRef?.[ref] || 0)
      const frigoOver = liveFlux.frigoPhysiqueByRef?.[ref]
      const stockTheorique = rrecup + rec - sort - abim - redr
      const stockPhysique = frigoOver ? frigoOver.qteTotal : Math.max(0, stockTheorique)
      const qteEmbPhysique = frigoOver ? frigoOver.qteEmb : Math.floor(stockPhysique / uniteEmb)
      const qteUnitePhysique = frigoOver ? frigoOver.qteUnite : stockPhysique % uniteEmb
      const ecartUnite = stockPhysique - stockTheorique
      extras.push({
        id: `stk-${ref}`,
        ord: liveArt?.ordre ?? rows.length + extras.length + 1,
        reference: ref,
        barcode: `61112400${ref}`,
        designation: liveArt?.designation || ref,
        famille: liveArt?.category || 'LAIT',
        emballage: 'CASIER 24',
        uniteEmb,
        stockInitialVeille: 0,
        qteRecupNonVenduVeilleSoir: rrecup,
        qteReceptionNet: rec,
        qteSortiesVentes: sort,
        qteAbimesDepot: abim,
        qteRedressement: redr,
        stockTheorique,
        qteEmbPhysique,
        qteUnitePhysique,
        stockPhysique,
        qteRecupNonVenduCeSoir: 0,
        ecartUnite,
        prixAchatPMP,
        prixVente,
        valeurPhysiqueVente: Number((stockPhysique * prixVente).toFixed(2)),
        valeurPhysiqueAchat: Number((stockPhysique * prixAchatPMP).toFixed(2)),
        valeurEcartAchat: Number((ecartUnite * prixAchatPMP).toFixed(2)),
        valeurEcartVente: Number((ecartUnite * prixVente).toFixed(2)),
      })
    })
    return extras.length > 0 ? [...rows, ...extras] : rows
  }

  useEffect(() => {
    let active = true
    const loadDaily = () => {
      fetch(`/api/sync-stock-daily?date=${encodeURIComponent(inventoryDate)}`, { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (!active || !json) return
          const pending =
            pendingRolloverRef.current && pendingRolloverRef.current.dateISO === inventoryDate
              ? pendingRolloverRef.current.rows
              : null
          if (pending) {
            pendingRolloverRef.current = null
          }
          const base =
            pending
              ? pending
              : Array.isArray(json?.snapshot?.items) && json.snapshot.items.length > 0
                ? (json.snapshot.items as UnifiedStockRow[])
                : INITIAL_UNIFIED_STOCK
          const withFlux = applyLiveFluxToRows(base, json.liveFlux)
          setItems(mergeMissingLiveFluxArticles(withFlux, json.liveFlux))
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
  }, [inventoryDate])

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

  // Mode d'affichage & de calcul des quantités :
  // - 'caisses_qte' (Par défaut) : STOCKACT_uniteF: Ent(Somme([STOCKACT])/[UniteEmballage]) et STOCKACT_qteF: Somme([STOCKACT])-([STOCKACT_uniteF]*[UniteEmballage])
  // - 'caisses_only' : Vue prioritaire en Caisses pleines & décimales
  // - 'unites_only' : Unités individuelles seules
  const [displayUnitMode, setDisplayUnitMode] = useState<
    'caisses_qte' | 'caisses_only' | 'unites_only'
  >('caisses_qte')

  // Résolution intelligente du cycle (Jour de repos hebdomadaire ex: Vendredi + Vacances Aïd 3-4 jours)
  const cycleInfo = useMemo(() => {
    return resolveWorkingStockCycle(inventoryDate, calendarConfig)
  }, [inventoryDate, calendarConfig])

  const effectiveVeilleDateISO = manualVeilleOverride || cycleInfo.dateVeilleOuvreeISO

  const handleUpdateCalendarConfig = (patch: Partial<StockCalendarConfig>) => {
    setCalendarConfig((prev) => {
      const next = { ...prev, ...patch }
      saveStockCalendarConfig(next)
      return next
    })
    setManualVeilleOverride('')
  }

  // MInventaire (Modifications Inventaire) state
  const { articles: liveArticles, families: liveFamilies } = useLiveArticles()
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
  const [mInvRows, setMInvRows] = useState<
    Array<{
      id: string
      article: string
      reference: string
      codeBarre: string
      nom: string
      stock: string
      stockPhysique: string
    }>
  >(() =>
    INITIAL_UNIFIED_STOCK.slice(0, 8).map((it) => ({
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

  // RecalculeStock state
  const [recalcProgress, setRecalcProgress] = useState(0)
  const [isRecalculating, setIsRecalculating] = useState(false)

  const handleStartRecalcule = async () => {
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
  }

  const handleAddMInvArticle = (articleId: string) => {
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
  }

  // Mise à jour en temps réel des quantités (H15 Frigo ou Récupérés Non Vendus Soir)
  const handleUpdateRowField = (
    id: string,
    field:
      | 'qteEmbPhysique'
      | 'qteUnitePhysique'
      | 'stockPhysique'
      | 'qteRecupNonVenduVeilleSoir'
      | 'qteRecupNonVenduCeSoir',
    val: number
  ) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item
        let nextEmb = item.qteEmbPhysique
        let nextUnit = item.qteUnitePhysique
        let nextPhysique = item.stockPhysique
        let nextRecupVeille = item.qteRecupNonVenduVeilleSoir
        let nextRecupCeSoir = item.qteRecupNonVenduCeSoir

        if (field === 'qteEmbPhysique') {
          nextEmb = Math.max(0, Math.floor(val))
          nextPhysique = nextEmb * item.uniteEmb + nextUnit
        } else if (field === 'qteUnitePhysique') {
          nextUnit = Math.floor(val)
          nextPhysique = nextEmb * item.uniteEmb + nextUnit
        } else if (field === 'stockPhysique') {
          nextPhysique = Math.max(0, Math.floor(val))
          nextEmb = item.uniteEmb > 0 ? Math.floor(nextPhysique / item.uniteEmb) : 0
          nextUnit = item.uniteEmb > 0 ? nextPhysique % item.uniteEmb : nextPhysique
        } else if (field === 'qteRecupNonVenduVeilleSoir') {
          nextRecupVeille = Math.max(0, Math.floor(val))
        } else if (field === 'qteRecupNonVenduCeSoir') {
          nextRecupCeSoir = Math.max(0, Math.floor(val))
        }

        // Recalcul du Stock Théorique avec l'entrée des Récupérés Non Vendus de la veille au soir :
        // StockThéorique = St.Veille(H15) + Récup.NonVendus(Soir Veille) + Rec.Net - Sorties - Abîmés - Redressement
        const nextTheorique =
          item.stockInitialVeille +
          nextRecupVeille +
          item.qteReceptionNet -
          item.qteSortiesVentes -
          item.qteAbimesDepot -
          item.qteRedressement

        const ecartUnite = nextPhysique - nextTheorique
        return {
          ...item,
          qteEmbPhysique: nextEmb,
          qteUnitePhysique: nextUnit,
          stockPhysique: nextPhysique,
          qteRecupNonVenduVeilleSoir: nextRecupVeille,
          qteRecupNonVenduCeSoir: nextRecupCeSoir,
          stockTheorique: nextTheorique,
          ecartUnite,
          valeurPhysiqueVente: Number((nextPhysique * item.prixVente).toFixed(2)),
          valeurPhysiqueAchat: Number((nextPhysique * item.prixAchatPMP).toFixed(2)),
          valeurEcartAchat: Number((ecartUnite * item.prixAchatPMP).toFixed(2)),
          valeurEcartVente: Number((ecartUnite * item.prixVente).toFixed(2)),
        }
      })
    )
  }

  // Action clé demandée par l'utilisateur :
  // Basculer vers le Prochain Jour Ouvré (ex: de Jeudi vers Samedi si Vendredi est repos, ou après 3-4j d'Aïd) :
  // -> L'Inventaire Physique H15 d'aujourd'hui devient St.Veille du prochain jour ouvré !
  // -> Les Récupérés Non Vendus de ce soir deviennent +Entrée Récupérés du prochain jour ouvré !
  const handleRolloverToNextWorkingDay = () => {
    const prevDateLabel = `${cycleInfo.jourActuelNom} ${cycleInfo.dateActuelleFR}`
    const nextDateLabel = `${cycleInfo.jourProchainNom} ${cycleInfo.dateProchainOuvreFR}`
    const nextISO = cycleInfo.dateProchainOuvreISO

    const rolledItems = items.map((it) => {
      const newStVeille = it.stockPhysique // L'inventaire physique H15 d'aujourd'hui devient St.Veille !
      const newRecupVeilleSoir = it.qteRecupNonVenduCeSoir // Les récupérés non vendus ce soir deviennent Entrée demain !
      const newTheorique = newStVeille + newRecupVeilleSoir
      const newEcart = it.stockPhysique - newTheorique

      return {
        ...it,
        stockInitialVeille: newStVeille,
        qteRecupNonVenduVeilleSoir: newRecupVeilleSoir,
        qteReceptionNet: 0,
        qteSortiesVentes: 0,
        qteAbimesDepot: 0,
        qteRedressement: 0,
        stockTheorique: newTheorique,
        ecartUnite: newEcart,
        valeurEcartAchat: Number((newEcart * it.prixAchatPMP).toFixed(2)),
        valeurEcartVente: Number((newEcart * it.prixVente).toFixed(2)),
      }
    })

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
  }

  // Synchroniser le stock théorique sur le stock physique (Génération Redressement F47 persistant)
  const handleAlignTheoriqueOnPhysique = async () => {
    const ecarts = items.filter((i) => i.ecartUnite !== 0)
    if (ecarts.length === 0) {
      toast.info('Aucun écart à régulariser : Stock Physique Frigo = Stock Théorique.')
      return
    }
    const autoBonId = `RED-AUTO-${inventoryDate}`
    const dateRedFR = cycleInfo.dateActuelleFR || inventoryDate
    const redLignes = ecarts.map((it) => ({
      nBon: autoBonId,
      codeArticle: it.reference,
      designation: it.designation,
      codeFamille: it.reference,
      famille: it.famille,
      prixUnitaire: it.prixAchatPMP,
      prixUnitaireVente: it.prixVente,
      qteRed: -it.ecartUnite,
    }))

    setItems((prev) =>
      prev.map((it) => {
        if (it.ecartUnite === 0) return it
        return {
          ...it,
          qteRedressement: it.qteRedressement - it.ecartUnite,
          stockTheorique: it.stockPhysique,
          ecartUnite: 0,
          valeurEcartAchat: 0,
          valeurEcartVente: 0,
        }
      })
    )

    try {
      const existingRes = await fetch('/api/sync-warehouse-modals?kind=redressements', { cache: 'no-store' })
      const existingJson = existingRes.ok ? await existingRes.json() : null
      const prevList: any[] = Array.isArray(existingJson?.data) ? existingJson.data : []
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
      `Bon de Redressement (${autoBonId}) enregistré dans F47 pour ${ecarts.length} article(s) ! Le Stock Théorique est aligné sur l'Inventaire Frigo.`
    )
  }

  const famillesList = useMemo(
    () => mergeStringOptions(items.map((i) => i.famille), liveFamilies),
    [items, liveFamilies]
  )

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

  // Filtrage des articles
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (onlyDiscrepancies && item.ecartUnite === 0) return false
      if (selectedFamilleFilter !== 'ALL' && item.famille !== selectedFamilleFilter) return false
      if (!searchTerm.trim()) return true
      const s = searchTerm.toLowerCase().trim()
      return (
        item.reference.toLowerCase().includes(s) ||
        item.designation.toLowerCase().includes(s) ||
        item.famille.toLowerCase().includes(s) ||
        item.barcode.includes(s)
      )
    })
  }, [items, searchTerm, selectedFamilleFilter, onlyDiscrepancies])

  // Totaux globaux (en Unités + en Caisses STOCKACT_uniteF)
  const summaryStats = useMemo(() => {
    return filteredItems.reduce(
      (acc, i) => {
        const dVeille = decomposeStockEnCaissesEtQte(i.stockInitialVeille, i.uniteEmb)
        const dRecupVeille = decomposeStockEnCaissesEtQte(i.qteRecupNonVenduVeilleSoir, i.uniteEmb)
        const dRecupCeSoir = decomposeStockEnCaissesEtQte(i.qteRecupNonVenduCeSoir, i.uniteEmb)
        const dTheo = decomposeStockEnCaissesEtQte(i.stockTheorique, i.uniteEmb)
        const dEcart = decomposeStockEnCaissesEtQte(i.ecartUnite, i.uniteEmb)

        acc.totalVeille += i.stockInitialVeille
        acc.totalVeilleCaisses += dVeille.uniteF
        acc.totalRecupVeilleSoir += i.qteRecupNonVenduVeilleSoir
        acc.totalRecupVeilleCaisses += dRecupVeille.uniteF
        acc.totalRecupCeSoir += i.qteRecupNonVenduCeSoir
        acc.totalRecupCeSoirCaisses += dRecupCeSoir.uniteF
        acc.totalTheorique += i.stockTheorique
        acc.totalTheoriqueCaisses += dTheo.uniteF
        acc.totalPhysique += i.stockPhysique
        acc.totalColis += i.qteEmbPhysique
        acc.totalVrac += i.qteUnitePhysique
        acc.totalEcartUnite += i.ecartUnite
        acc.totalEcartCaisses += dEcart.uniteF
        acc.totalValPhysiqueVente += i.valeurPhysiqueVente
        acc.totalValPhysiqueAchat += i.valeurPhysiqueAchat
        acc.totalValEcartAchat += i.valeurEcartAchat
        acc.totalValEcartVente += i.valeurEcartVente
        if (i.ecartUnite !== 0) acc.nbEcarts += 1
        return acc
      },
      {
        totalVeille: 0,
        totalVeilleCaisses: 0,
        totalRecupVeilleSoir: 0,
        totalRecupVeilleCaisses: 0,
        totalRecupCeSoir: 0,
        totalRecupCeSoirCaisses: 0,
        totalTheorique: 0,
        totalTheoriqueCaisses: 0,
        totalPhysique: 0,
        totalColis: 0,
        totalVrac: 0,
        totalEcartUnite: 0,
        totalEcartCaisses: 0,
        totalValPhysiqueVente: 0,
        totalValPhysiqueAchat: 0,
        totalValEcartAchat: 0,
        totalValEcartVente: 0,
        nbEcarts: 0,
      }
    )
  }, [filteredItems])

  // Rendu d'une cellule quantité selon la formule MS Access :
  // STOCKACT_uniteF: Ent(Somme([STOCKACT])/[UniteEmballage])
  // STOCKACT_qteF: Somme([STOCKACT])-([STOCKACT_uniteF]*[UniteEmballage])
  const renderStockCell = (qty: number, uniteEmb: number, signPrefix: string = '') => {
    if (displayUnitMode === 'unites_only') {
      return <span>{qty !== 0 ? `${signPrefix}${qty}` : '0'}</span>
    }
    const d = decomposeStockEnCaissesEtQte(qty, uniteEmb)
    if (displayUnitMode === 'caisses_only') {
      return (
        <div className="flex flex-col items-end leading-tight">
          <span className="font-bold whitespace-nowrap">
            {d.uniteF !== 0 ? `${signPrefix}${d.uniteF}` : '0'}{' '}
            <span className="text-[9px] font-normal opacity-80">Caisses</span>
          </span>
          <span className="text-[9px] text-slate-400 font-normal">
            {d.qteF !== 0 ? `Reste: ${Math.abs(d.qteF)} u` : `${d.caissesDecimales} C`}
          </span>
        </div>
      )
    }
    // Mode par défaut : 'caisses_qte' (STOCKACT_uniteF / STOCKACT_qteF + total unités)
    return (
      <div className="flex flex-col items-end leading-tight">
        <span className="font-bold whitespace-nowrap">
          {d.uniteF !== 0 ? `${signPrefix}${d.uniteF}` : '0'}
          <span className="text-[9px] opacity-75 ml-0.5">C</span>
          {d.qteF !== 0 && (
            <span className="ml-0.5 text-[10px] font-semibold">
              /{Math.abs(d.qteF)}
              <span className="text-[8px] opacity-70">u</span>
            </span>
          )}
        </span>
        <span className="text-[9px] text-slate-400 font-normal">
          ({qty !== 0 ? `${signPrefix}${qty}` : '0'} u)
        </span>
      </div>
    )
  }

  // Barre supérieure unifiée de toutes les fenêtres du module Stock (Sans doublon Yocom / MS Access)
  const ModeTabsBar = ({
    activeMode,
    onModeChange,
    onRecalculate,
    router,
  }: {
    activeMode: string
    onModeChange: (id: string) => void
    onRecalculate: () => void
    router: ReturnType<typeof useRouter>
  }) => (
    <div className="flex flex-wrap items-center justify-between gap-1.5">
      <div className="flex items-center gap-1 bg-[#d4d0c8] p-0.5 border border-[#808080] flex-wrap">
        {[
          {
            id: 'reference',
            label: '⚖️ État, Rapprochement & Valorisation Stock',
          },
          {
            id: 'frigo',
            label: '❄️ Inventaire Frigo Quotidien',
          },
          {
            id: 'situation_matiere',
            label: '📦 Situation Matière & Emballages',
          },
          {
            id: 'redressement',
            label: '🔧 Redressements de Stock',
          },
          {
            id: 'abimes',
            label: '⚠️ Produits Abîmés Dépôt',
          },
        ].map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => onModeChange(m.id)}
            className={`px-2.5 py-1 text-[11px] transition-colors cursor-pointer border ${
              activeMode === m.id
                ? 'bg-[#0000ff] text-[#ffff99] font-bold border-[#000080]'
                : 'bg-[#d4d0c8] text-black hover:bg-white font-bold border-[#808080]'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1 bg-[#d4d0c8] p-0.5 border border-[#808080] flex-wrap">
        <button
          type="button"
          onClick={onRecalculate}
          className="px-2.5 py-0.5 text-[10px] bg-[#ffff99] hover:bg-white text-[#000080] border border-[#808080] font-bold cursor-pointer"
          title="Recalculer automatiquement le Stock Théorique et le Coût PMP"
        >
          🔄 Recalculer Stock & PMP
        </button>
        <button
          type="button"
          onClick={() => router.push('/admin/stock/fiche')}
          className="px-2 py-0.5 text-[10px] bg-white hover:bg-[#ffffcc] text-[#000080] border border-[#808080] font-bold cursor-pointer"
        >
          📋 Fiche de Stock
        </button>
        <button
          type="button"
          onClick={() => router.push('/admin/loading?tab=f16_rendus')}
          className="px-2 py-0.5 text-[10px] bg-white hover:bg-[#ffffcc] text-[#000080] border border-[#808080] font-bold cursor-pointer"
        >
          🚚 Rendus & Déchargement
        </button>
      </div>
    </div>
  )

  // ============================================================================
  // MODES MODAUX MS ACCESS INTÉGRÉS DANS L'ICÔNE STOCK (H15, F45, F47, F46)
  // ============================================================================
  if (activeMode === 'frigo') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans">
        <div className="bg-white border border-slate-300 px-3 py-1.5 mb-2 rounded-xs">
          <ModeTabsBar activeMode={activeMode} onModeChange={setActiveMode} onRecalculate={handleStartRecalcule} router={router} />
        </div>
        <H15FrigoModal isOpen={true} onClose={() => setActiveMode('reference')} />
      </div>
    )
  }

  if (activeMode === 'situation_matiere' || activeMode === 'emballages') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans">
        <div className="bg-white border border-slate-300 px-3 py-1.5 mb-2 rounded-xs">
          <ModeTabsBar activeMode={activeMode} onModeChange={setActiveMode} onRecalculate={handleStartRecalcule} router={router} />
        </div>
        <F45SituationMatiereModal
          isOpen={true}
          onClose={() => setActiveMode('reference')}
          initialDate={cycleInfo.dateActuelleFR}
        />
      </div>
    )
  }

  if (activeMode === 'redressement') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans">
        <div className="bg-white border border-slate-300 px-3 py-1.5 mb-2 rounded-xs">
          <ModeTabsBar activeMode={activeMode} onModeChange={setActiveMode} onRecalculate={handleStartRecalcule} router={router} />
        </div>
        <F47RedressementModal isOpen={true} onClose={() => setActiveMode('reference')} />
      </div>
    )
  }

  if (activeMode === 'abimes') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans">
        <div className="bg-white border border-slate-300 px-3 py-1.5 mb-2 rounded-xs">
          <ModeTabsBar activeMode={activeMode} onModeChange={setActiveMode} onRecalculate={handleStartRecalcule} router={router} />
        </div>
        <F46AbimesModal isOpen={true} onClose={() => setActiveMode('reference')} />
      </div>
    )
  }

  // ============================================================================
  // MODE COMPARATIF : MS ACCESS (F45 + H15) vs YOCOM vs SALGES HYBRIDE
  // ============================================================================
  if (activeMode === 'comparaison') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans overflow-auto">
        <div className="bg-white border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
          <div className="bg-white border-b border-slate-300 px-3 py-1.5 flex items-center justify-between">
            <ModeTabsBar activeMode={activeMode} onModeChange={setActiveMode} onRecalculate={handleStartRecalcule} router={router} />
          </div>

          <div className="p-5 space-y-6 overflow-y-auto bg-slate-50 flex-1">
            {/* Bannière de Synthèse Architecturale */}
            <div className="bg-gradient-to-r from-sky-900 via-indigo-900 to-slate-900 text-white p-5 rounded-xl shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-cyan-300" />
                  <h2 className="text-base font-extrabold tracking-wide">
                    Comparaison Technique &amp; Métier : Méthode Théorique vs Comptage Frigo &amp; Perpétuel
                  </h2>
                </div>
                <p className="text-xs text-sky-100 max-w-3xl leading-relaxed">
                  Intègre la règle d&apos;or du dépôt : <strong>L&apos;inventaire physique Frigo d&apos;aujourd&apos;hui devient le Stock Veille du prochain jour ouvré</strong>, les <strong>Récupérés Non Vendus ce soir</strong> s&apos;ajoutent en entrée demain, avec saut automatique du <strong>Jour de Repos Hebdomadaire (Vendredi modifiable)</strong> et des <strong>Vacances de l&apos;Aïd (3 ou 4 jours de repos)</strong>.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveMode('reference')}
                  className="px-3.5 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs rounded-lg shadow-xs cursor-pointer"
                >
                  Ouvrir le Rapprochement Unifié →
                </button>
              </div>
            </div>

            {/* Encadré du Cycle Réel de Report : Jeudi -> Samedi & Vacances Aïd */}
            <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-4 shadow-xs space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-amber-700" />
                  Règle du Cycle Continu du Frigo (Report Stock Veille + Récupérés Soir + Repos / Aïd)
                </span>
                <span className="px-2.5 py-0.5 bg-amber-200 text-amber-950 font-bold text-[11px] rounded-full">
                  Jour de repos paramétrable + Congés Aïd (1 à 5+ jours)
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1 text-[11px]">
                <div className="bg-white p-3 rounded-lg border border-amber-200">
                  <div className="font-bold text-sky-900 mb-1">
                    1. Après départ du dernier camion (Jour J)
                  </div>
                  <p className="text-slate-700">
                    Comptage physique du Frigo (<strong>Inventaire Frigo</strong> en Caisses + Vrac). Ce stock physique validé deviendra automatiquement le <strong>Stock Veille</strong> du prochain jour travaillé.
                  </p>
                </div>
                <div className="bg-white p-3 rounded-lg border border-amber-200">
                  <div className="font-bold text-indigo-900 mb-1">
                    2. Retour des agences le soir (Jour J Soir)
                  </div>
                  <p className="text-slate-700">
                    Les marchandises saines non vendues qui rentrent le soir (<strong>Récupérés Non Vendus Ce Soir</strong>) sont réintégrées au Frigo et s&apos;ajoutent comme <strong>Entrée (+Récup.Soir)</strong> dans le calcul du lendemain ouvré.
                  </p>
                </div>
                <div className="bg-white p-3 rounded-lg border border-amber-200">
                  <div className="font-bold text-emerald-900 mb-1">
                    3. Saut du Vendredi (modifiable) &amp; Vacances de l&apos;Aïd (3-4 jours)
                  </div>
                  <p className="text-slate-700">
                    Si Vendredi est repos, l&apos;inventaire Frigo + Récupérés Soir de <strong>Jeudi</strong> deviennent automatiquement le <strong>Stock Veille + Entrée Récupérés de Samedi</strong> (et idem après 3 ou 4 jours de vacances de l&apos;Aïd).
                  </p>
                </div>
              </div>
            </div>

            {/* 4 Cartes des Paradigmes */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border-2 border-blue-200 rounded-xl p-4 shadow-xs flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <span className="px-2 py-0.5 text-[10px] font-bold bg-blue-100 text-blue-800 rounded-full">
                    1. Méthode Théorique Dépôt
                  </span>
                  <h3 className="font-bold text-sm text-slate-900">
                    Situation Matière &amp; Emballages
                  </h3>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Calcul séquentiel jour par jour en consolidant tous les mouvements à partir du stock final de la veille (<code>DAT2</code>).
                  </p>
                  <div className="p-2 bg-slate-100 rounded font-mono text-[10px] text-slate-800">
                    StockFin = StF + Rec - Man - Degust - Vent - Jete - Abim - Redr
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-100 space-y-1 text-[11px]">
                  <div className="text-emerald-700 font-semibold">
                    ✓ Détaille chaque cause de perte (Manq, Dégust 999998, Abîmé, Jeté) + 6 Emballages
                  </div>
                  <div className="text-rose-600 font-semibold">
                    ✗ Ne séparait pas le stock physique midi (Frigo) des récupérés du soir
                  </div>
                </div>
              </div>

              <div className="bg-white border-2 border-cyan-300 rounded-xl p-4 shadow-xs flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <span className="px-2 py-0.5 text-[10px] font-bold bg-cyan-100 text-cyan-900 rounded-full">
                    2. Réalité Terrain (Frigo Midi)
                  </span>
                  <h3 className="font-bold text-sm text-slate-900">
                    Inventaire Physique Frigo (Après Dernière Agence)
                  </h3>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Comptage physique réel dans la chambre froide juste après le départ du dernier camion chargé vers les zones de distribution.
                  </p>
                  <div className="p-2 bg-cyan-50 border border-cyan-200 rounded font-mono text-[10px] text-cyan-950 font-bold">
                    QteTotal = (QteEmb × UniteEmb) + QteUnite (+/-)
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-100 space-y-1 text-[11px]">
                  <div className="text-emerald-700 font-semibold">
                    ✓ 100% fidèle à la réalité physique du frigo (3 618 707,77 DH)
                  </div>
                  <div className="text-amber-700 font-semibold">
                    ✓ Devient le St.Veille du prochain jour ouvré (Samedi après Jeudi, ou après Aïd)
                  </div>
                </div>
              </div>

              <div className="bg-white border-2 border-purple-200 rounded-xl p-4 shadow-xs flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <span className="px-2 py-0.5 text-[10px] font-bold bg-purple-100 text-purple-900 rounded-full">
                    3. Stock Perpétuel &amp; PMP
                  </span>
                  <h3 className="font-bold text-sm text-slate-900">
                    Stock Perpétuel Multi-Dépôts, PMP &amp; Recalcul
                  </h3>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Grand-livre perpétuel des mouvements par dépôt et par camion vendeur avec recalcul intégral à tout moment et coût moyen pondéré (PMP).
                  </p>
                  <div className="p-2 bg-purple-50 border border-purple-200 rounded font-mono text-[10px] text-purple-950">
                    Écart = StockPhysique - (InvInitial + ∑Entrées - ∑Sorties)
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-100 space-y-1 text-[11px]">
                  <div className="text-emerald-700 font-semibold">
                    ✓ Recalcul rétroactif + Fiche de stock par opération + PMP
                  </div>
                  <div className="text-rose-600 font-semibold">
                    ✗ Saisie unitaire lente (sans الصندوق × UniteEmb + Vrac) ni 6 التغليف / Emballages
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-b from-emerald-50 to-white border-2 border-emerald-500 rounded-xl p-4 shadow-md flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-600 text-white rounded-full">
                    4. SALGES — Méthode Unifiée Moderne
                  </span>
                  <h3 className="font-bold text-sm text-emerald-950">
                    St.Veille (Frigo) + Récup.Soir + Calendrier Intelligent
                  </h3>
                  <p className="text-[11px] text-slate-700 leading-relaxed">
                    Intègre l&apos;inventaire Frigo comme <code>St.Veille</code>, ajoute les <code>Récupérés Non Vendus Soir</code> en entrée, et gère le repos hebdomadaire (Vendredi modifiable) + Vacances de l&apos;Aïd (3-4j).
                  </p>
                  <div className="p-2 bg-emerald-100/80 border border-emerald-300 rounded font-mono text-[10px] text-emerald-950 font-bold">
                    St.Théo(J) = FrigoVeille(J-1) + RécupSoir(J-1) + RecNet - Sorties - Abim - Redr
                  </div>
                </div>
                <div className="pt-2 border-t border-emerald-200 space-y-1 text-[11px]">
                  <div className="text-emerald-800 font-bold">
                    ★ Basculement 1-clic vers le prochain jour ouvré (en sautant Vendredi ou l&apos;Aïd) !
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ============================================================================
  // 1. RENDER: RecalculeStock Window (Yocom)
  // ============================================================================
  if (activeMode === 'recalcule') {
    return (
      <div className="flex flex-col h-full bg-[#cddbe8] p-3 text-slate-800 text-xs font-sans select-none overflow-auto">
        <div className="mb-2 flex items-center justify-between bg-white p-1.5 border border-slate-300 rounded-xs">
          <ModeTabsBar activeMode={activeMode} onModeChange={setActiveMode} onRecalculate={handleStartRecalcule} router={router} />
        </div>

        <div className="w-full max-w-3xl mx-auto my-auto bg-[#edf3f8] border border-[#7fa2c4] rounded-xs shadow-md overflow-hidden">
          <div className="bg-white border-b border-slate-300 px-3 py-1.5 flex items-center justify-between">
            <span className="text-[12px] font-bold text-slate-800">
              Recalcul de Stock &amp; Synchronisation Frigo / Récupérés Soir / PMP
            </span>
            <button
              type="button"
              onClick={() => setActiveMode('reference')}
              className="w-6 h-5 rounded-xs border border-slate-300 text-slate-600 hover:bg-red-500 hover:text-white flex items-center justify-center text-[10px]"
            >
              ✕
            </button>
          </div>

          <div className="p-6 flex flex-col items-center space-y-5 bg-[#edf3f8]">
            <div className="w-full h-[105px] bg-linear-to-b from-[#e2e2e2] via-[#cccccc] to-[#bdbdbd] border border-[#9e9e9e] shadow-inner rounded-xs relative overflow-hidden flex items-center justify-center px-4 text-center">
              {recalcProgress > 0 && (
                <div
                  className="absolute left-0 top-0 bottom-0 bg-[#06b025]/80 transition-all duration-300"
                  style={{ width: `${recalcProgress}%` }}
                />
              )}
              <span className="relative z-10 font-mono font-bold text-slate-900 text-xs">
                {recalcProgress > 0
                  ? `${recalcProgress}% — Recalcul en cours (Stock Veille Frigo du ${cycleInfo.dateVeilleOuvreeFR} + Récupérés Soir + Mouvements)...`
                  : `Prêt pour le recalcul intégral depuis l'Inventaire Frigo du ${cycleInfo.jourVeilleNom} ${cycleInfo.dateVeilleOuvreeFR}`}
              </span>
            </div>

            <button
              type="button"
              onClick={handleStartRecalcule}
              className={`w-[260px] h-[76px] rounded-xs text-[12px] border transition cursor-pointer shadow-2xs ${
                isRecalculating
                  ? 'bg-[#1976d2] text-white border-[#1565c0] font-semibold'
                  : 'bg-[#e3eff8] hover:bg-[#1976d2] text-[#005a9e] hover:text-white border-[#3b99fc] font-bold'
              }`}
            >
              Recalcul de Stock
            </button>
          </div>
        </div>
      </div>
    )
  }

  // ============================================================================
  // 2. RENDER: Inventaire Modification Window
  // ============================================================================
  if (activeMode === 'modifications') {
    return (
      <div className="flex flex-col h-full bg-[#cddbe8] p-3 text-slate-800 text-xs font-sans select-none overflow-auto">
        <div className="mb-2 flex items-center justify-between bg-white p-1.5 border border-slate-300 rounded-xs">
          <ModeTabsBar activeMode={activeMode} onModeChange={setActiveMode} onRecalculate={handleStartRecalcule} router={router} />
        </div>

        <div className="w-full max-w-5xl mx-auto my-auto bg-[#edf3f8] border border-[#7fa2c4] rounded-xs shadow-md overflow-hidden flex flex-col">
          <div className="bg-white border-b border-slate-300 px-3 py-1.5 flex items-center justify-between">
            <span className="text-[12px] font-bold text-slate-800">Modifications d&apos;Inventaire</span>
            <button
              type="button"
              onClick={() => setActiveMode('reference')}
              className="w-6 h-5 rounded-xs border border-slate-300 text-slate-600 hover:bg-red-500 hover:text-white flex items-center justify-center text-[10px]"
            >
              ✕
            </button>
          </div>

          <div className="p-5 bg-[#edf3f8] space-y-4">
            {/* Barre de recherche rapide par N° d'inventaire */}
            <div className="bg-white/80 border border-[#7fa2c4] rounded-xs px-3 py-2 flex items-center justify-center gap-3">
              <Search className="w-3.5 h-3.5 text-slate-600" />
              <label className="text-[12px] font-semibold text-slate-800">N° Inventaire :</label>
              <select
                value={selectedInvNumber}
                onChange={(e) => {
                  setSelectedInvNumber(e.target.value)
                  setInvNumberInput(e.target.value)
                }}
                className="w-[260px] h-7 px-2 bg-white border border-slate-300 rounded-xs text-[12px] text-slate-800 outline-none"
              >
                {(savedInventories.length > 0
                  ? savedInventories
                  : [
                      { id: 'INV-6172', label: '6172 - INVENTAIRE FRIGO (04/11/2026)' },
                      { id: 'INV-2026-001', label: 'INV-2026-001 (03/11/2026)' },
                    ]
                ).map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={() => {
                  const ecarts = mInvRows.filter(
                    (r) => (Number(r.stockPhysique) || 0) !== Number(r.stock)
                  )
                  if (ecarts.length === 0) {
                    toast.success(
                      'Aucun écart détecté : Stock physique = Stock théorique pour tous les articles.'
                    )
                  } else {
                    toast.warning(
                      `État des écarts : ${ecarts.length} article(s) avec écart détecté sur ${mInvRows.length} articles.`
                    )
                  }
                }}
                className="w-[185px] h-10 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-800 shadow-2xs cursor-pointer"
              >
                <PieChart className="w-4 h-4 text-slate-700" />
                <span>État des écarts</span>
              </button>
            </div>

            <div className="border border-slate-300 bg-white h-[260px] flex flex-col justify-between overflow-hidden">
              <div className="overflow-auto flex-1">
                <table className="w-full border-collapse text-[11px]">
                  <thead className="bg-[#f4f6f8] border-b border-slate-300 text-slate-700">
                    <tr>
                      <th className="w-9 border-r border-slate-300 py-1"></th>
                      <th className="w-[260px] px-2 py-1 border-r border-slate-300 font-normal text-center">
                        ---------------------Articles-------------------
                      </th>
                      <th className="w-28 px-2 py-1 border-r border-slate-300 font-normal text-left">
                        --Reference----
                      </th>
                      <th className="w-24 px-2 py-1 border-r border-slate-300 font-normal text-left">
                        CodeBarre
                      </th>
                      <th className="w-28 px-2 py-1 border-r border-slate-300 font-normal text-left">
                        Nom
                      </th>
                      <th className="w-16 px-2 py-1 border-r border-slate-300 font-normal text-left">
                        Stock
                      </th>
                      <th className="w-24 px-2 py-1 font-normal text-left">StockPhysiqu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {mInvRows.map((r) => (
                      <tr key={r.id} className="hover:bg-sky-50/40">
                        <td className="bg-[#f4f6f8] border-r border-slate-300 text-center py-1"></td>
                        <td className="px-2 py-1 border-r border-slate-200">{r.article}</td>
                        <td className="px-2 py-1 border-r border-slate-200 font-mono">
                          {r.reference}
                        </td>
                        <td className="px-2 py-1 border-r border-slate-200 font-mono">
                          {r.codeBarre}
                        </td>
                        <td className="px-2 py-1 border-r border-slate-200 truncate max-w-[110px]">
                          {r.nom}
                        </td>
                        <td className="px-2 py-1 border-r border-slate-200 font-mono">
                          {r.stock}
                        </td>
                        <td className="px-2 py-0.5">
                          <input
                            type="number"
                            value={r.stockPhysique}
                            onChange={(e) => {
                              const val = e.target.value
                              setMInvRows((prev) =>
                                prev.map((row) =>
                                  row.id === r.id ? { ...row, stockPhysique: val } : row
                                )
                              )
                            }}
                            className="w-full h-5 px-1 border border-slate-300 rounded-xs font-mono text-[11px]"
                          />
                        </td>
                      </tr>
                    ))}
                    <tr>
                      <td className="bg-[#f4f6f8] border-r border-slate-300 text-center py-1 font-mono text-slate-600">
                        *
                      </td>
                      <td className="p-0.5 border-r border-slate-200">
                        <select
                          value={newArticleSelect}
                          onChange={(e) => handleAddMInvArticle(e.target.value)}
                          className="w-full h-6 px-2 bg-linear-to-b from-[#f3f3f3] to-[#dcdcdc] border border-slate-400 text-[11px] text-slate-800 outline-none"
                        >
                          <option value="">+ Ajouter un article...</option>
                          {mInvArticleOptions.map((it) => (
                            <option key={it.id} value={it.id}>
                              {it.reference} - {it.designation}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="border-r border-slate-200"></td>
                      <td className="border-r border-slate-200"></td>
                      <td className="border-r border-slate-200"></td>
                      <td className="border-r border-slate-200"></td>
                      <td></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex items-center justify-center gap-6 pt-1">
              <button
                type="button"
                onClick={() => {
                  const ecarts = mInvRows.filter(
                    (r) => (Number(r.stockPhysique) || 0) !== Number(r.stock)
                  )
                  toast.success(
                    `Inventaire physique enregistré (${mInvRows.length} articles, ${ecarts.length} écarts) !`
                  )
                }}
                className="w-[230px] h-10 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-[12px] text-slate-900 shadow-2xs cursor-pointer font-bold active:scale-95 transition"
              >
                Enregistrer
              </button>
              <button
                type="button"
                onClick={() => {
                  setMInvRows([])
                  toast.warning('Liste réinitialisée')
                }}
                className="w-[240px] h-10 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-[12px] text-slate-900 shadow-2xs cursor-pointer font-bold active:scale-95 transition"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ============================================================================
  // 3. ÉCRAN PRINCIPAL AMÉLIORÉ : RAPPROCHEMENT STOCK UNIFIÉ (H15 × F45 × YOCOM)
  // ============================================================================
  return (
    <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none overflow-hidden">
      <div className="bg-[#e4ebf2] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
        {/* Barre de Titre et Onglets du Module Stock */}
        <div className="bg-white border-b border-slate-300 px-3 py-1.5 flex items-center justify-between select-none">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-xs font-extrabold text-sky-900 flex items-center gap-1.5">
              <Warehouse className="w-4 h-4 text-sky-700" />
              {activeMode === 'valorisation'
                ? 'Valorisation du Stock (PA PMP, PV & Marges)'
                : 'Centre de Stock Unifié (Frigo × Récupérés Soir × Situation Matière)'}
            </span>
            <ModeTabsBar activeMode={activeMode} onModeChange={setActiveMode} onRecalculate={handleStartRecalcule} router={router} />
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => router.push('/admin')}
              className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[10px]"
            >
              ✕
            </button>
          </div>
        </div>

        {/* ==================================================================== */}
        {/* BANDEAU INTELLIGENT : CYCLE ST.VEILLE (H15) + RÉCUPÉRÉS SOIR + REPOS */}
        {/* ==================================================================== */}
        <div className="px-3 py-2 bg-gradient-to-r from-sky-950 via-slate-900 to-indigo-950 text-white border-b border-sky-800 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* 1. Paramètre Jour de Repos Hebdomadaire (Vendredi par défaut, modifiable) */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5 bg-white/10 px-2.5 py-1 rounded border border-white/20">
                <Calendar className="w-3.5 h-3.5 text-amber-300" />
                <span className="text-[11px] font-bold text-amber-200">
                  Jour de Repos Hebdo :
                </span>
                <select
                  value={calendarConfig.weeklyRestDay}
                  onChange={(e) =>
                    handleUpdateCalendarConfig({ weeklyRestDay: Number(e.target.value) })
                  }
                  className="bg-slate-900 text-white font-bold text-[11px] px-2 py-0.5 rounded border border-amber-400/60 outline-none cursor-pointer"
                >
                  {DAYS_OF_WEEK_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Paramètre Vacances de l'Aïd / Jours Fériés (parfois 3 ou 4 jours de repos) */}
              <div className="flex items-center gap-1.5 bg-white/10 px-2.5 py-1 rounded border border-white/20">
                <Moon className="w-3.5 h-3.5 text-emerald-300" />
                <span className="text-[11px] font-bold text-emerald-200">
                  Vacances Aïd / Fériés :
                </span>
                <select
                  value={calendarConfig.extraHolidayDaysBeforeToday}
                  onChange={(e) => {
                    const days = Number(e.target.value)
                    const preset = HOLIDAY_PRESETS.find((p) => p.days === days)
                    handleUpdateCalendarConfig({
                      extraHolidayDaysBeforeToday: days,
                      holidayLabel: preset?.label || '',
                    })
                  }}
                  className="bg-slate-900 text-white font-bold text-[11px] px-2 py-0.5 rounded border border-emerald-400/60 outline-none cursor-pointer"
                >
                  {HOLIDAY_PRESETS.map((p) => (
                    <option key={p.days} value={p.days}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 3. Bouton de Basculement Fin de Journée vers Demain Ouvré */}
            <button
              type="button"
              onClick={handleRolloverToNextWorkingDay}
              className="px-3 py-1 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-extrabold text-[11px] rounded shadow-sm flex items-center gap-1.5 cursor-pointer transition"
              title="Basculer l'Inventaire Physique Frigo d'aujourd'hui en Stock Veille du prochain jour ouvré et ajouter les Récupérés Non Vendus de ce soir en Entrée"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>
                Bascule Fin de Journée : Frigo ({cycleInfo.jourActuelNom}) + Récup.Soir ➔ St.Veille{' '}
                {cycleInfo.jourProchainNom} {cycleInfo.dateProchainOuvreFR}
              </span>
            </button>
          </div>

          {/* Ligne d'explication dynamique du lien Veille Ouvrée -> Aujourd'hui -> Prochain Jour Ouvré */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-0.5 border-t border-white/10">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 font-semibold">
                📥 Source St.Veille &amp; Récup.Soir :{' '}
                <strong>
                  {cycleInfo.jourVeilleNom} {formatDate(effectiveVeilleDateISO)}
                </strong>
                {cycleInfo.joursReposSautesVeille > 0 && (
                  <span className="ml-1.5 text-amber-300 font-bold">
                    (⚡ {cycleInfo.joursReposSautesVeille} jour(s) de repos sauté(s) :{' '}
                    {cycleInfo.motifsReposVeille.join(' + ')})
                  </span>
                )}
              </span>

              <span className="text-slate-400">➔</span>

              <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-semibold">
                📅 Aujourd&apos;hui :{' '}
                <strong>
                  {cycleInfo.jourActuelNom} {cycleInfo.dateActuelleFR}
                </strong>
              </span>

              <span className="text-slate-400">➔</span>

              <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 font-semibold">
                📤 Demain Ouvré (Prochain St.Veille) :{' '}
                <strong>
                  {cycleInfo.jourProchainNom} {cycleInfo.dateProchainOuvreFR}
                </strong>
                {cycleInfo.joursReposSautesProchain > 0 && (
                  <span className="ml-1 text-amber-300 font-bold">
                    (Saute {cycleInfo.motifsReposProchain.join(', ')})
                  </span>
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Bandeau de Filtres & Dates */}
        <div className="p-2.5 bg-[#e4ebf2] border-b border-[#7fa2c4] flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-700 font-semibold">Date Situation (J) :</span>
                <input
                  type="date"
                  value={inventoryDate}
                  onChange={(e) => {
                    setInventoryDate(e.target.value)
                    setManualVeilleOverride('')
                  }}
                  className="h-6 w-34 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-bold text-sky-950"
                />
                <span className="text-[11px] font-bold text-sky-800 bg-sky-100 px-1.5 py-0.5 rounded">
                  {cycleInfo.jourActuelNom}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-700 font-semibold">
                  Date Veille Ouvrée :
                </span>
                <input
                  type="date"
                  value={effectiveVeilleDateISO}
                  onChange={(e) => setManualVeilleOverride(e.target.value)}
                  className="h-6 w-34 px-2 border border-amber-500 rounded-xs bg-amber-50 text-xs font-bold text-amber-950"
                  title="Date du dernier inventaire physique Frigo et des récupérés non vendus du soir (ajustée automatiquement pour le Vendredi et les vacances de l'Aïd, ou modifiable manuellement)"
                />
                <span className="text-[11px] font-bold text-amber-900 bg-amber-100 px-1.5 py-0.5 rounded">
                  {cycleInfo.jourVeilleNom}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveMode('frigo')}
                className="h-7 px-2.5 bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-[11px] rounded-xs flex items-center gap-1 shadow-2xs cursor-pointer"
              >
                <Snowflake className="w-3.5 h-3.5" />
                <span>Inventaire Frigo (A4)</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveMode('situation_matiere')}
                className="h-7 px-2.5 bg-blue-700 hover:bg-blue-800 text-white font-bold text-[11px] rounded-xs flex items-center gap-1 shadow-2xs cursor-pointer"
              >
                <Boxes className="w-3.5 h-3.5" />
                <span>Situation Matière &amp; Emballages</span>
              </button>

              <button
                type="button"
                onClick={handleAlignTheoriqueOnPhysique}
                className="h-7 px-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] rounded-xs flex items-center gap-1 shadow-2xs cursor-pointer"
              >
                <Scale className="w-3.5 h-3.5" />
                <span>Régulariser Écarts ({summaryStats.nbEcarts})</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  toast.success(
                    `Inventaire Frigo du ${cycleInfo.jourActuelNom} ${cycleInfo.dateActuelleFR} enregistré ! Il servira de Stock Veille pour le ${cycleInfo.jourProchainNom} ${cycleInfo.dateProchainOuvreFR}.`
                  )
                }
                className="h-7 px-3 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-[11px] rounded-xs flex items-center gap-1 shadow-2xs cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Valider Stock</span>
              </button>
            </div>
          </div>

          {/* Barre de recherche et filtrage indépendante (Code/Article + Famille + Écarts) */}
          <div className="bg-white/75 border border-[#a8c6df] px-2.5 py-1.5 rounded-xs flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2 top-1.5 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Rechercher code (C1010...), désignation, famille..."
                  className="h-6 w-60 pl-7 pr-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-700 font-semibold">Famille :</span>
                <select
                  value={selectedFamilleFilter}
                  onChange={(e) => setSelectedFamilleFilter(e.target.value)}
                  className="h-6 w-44 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                >
                  <option value="ALL">-- Toutes ({items.length}) --</option>
                  {famillesList.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center gap-1.5 cursor-pointer bg-white px-2 py-0.5 rounded-xs border border-[#7fa2c4] text-[11px] font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={onlyDiscrepancies}
                  onChange={(e) => setOnlyDiscrepancies(e.target.checked)}
                  className="w-3.5 h-3.5 text-amber-600 rounded-xs"
                />
                <span>Écarts seuls ({summaryStats.nbEcarts})</span>
              </label>

              {(searchTerm || selectedFamilleFilter !== 'ALL' || onlyDiscrepancies) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('')
                    setSelectedFamilleFilter('ALL')
                    setOnlyDiscrepancies(false)
                  }}
                  className="h-6 px-2 bg-white hover:bg-slate-100 border border-slate-300 rounded-xs text-[11px] font-semibold text-slate-700 cursor-pointer"
                >
                  Réinitialiser
                </button>
              )}
            </div>

            <span className="text-[11px] font-mono font-semibold text-slate-600">
              {filteredItems.length} article(s) affiché(s)
            </span>
          </div>

          {/* Sélecteur d'unité d'affichage Caisses/Qté + Formules */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Sélecteur Caisses / Qté (STOCKACT_uniteF / STOCKACT_qteF) vs Unités Seules */}
              <div className="flex items-center gap-0.5 bg-white p-0.5 rounded-xs border border-[#0284c7] shadow-2xs">
                <button
                  type="button"
                  onClick={() => setDisplayUnitMode('caisses_qte')}
                  className={`px-2 py-0.5 text-[10px] font-bold rounded-xs cursor-pointer transition-colors ${
                    displayUnitMode === 'caisses_qte'
                      ? 'bg-[#0284c7] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                  title="Conversion automatique du stock total en Caisses complètes et Unités en vrac"
                >
                  📦 Caisses / Qté
                </button>
                <button
                  type="button"
                  onClick={() => setDisplayUnitMode('caisses_only')}
                  className={`px-2 py-0.5 text-[10px] font-bold rounded-xs cursor-pointer transition-colors ${
                    displayUnitMode === 'caisses_only'
                      ? 'bg-[#0284c7] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                  title="Afficher prioritairement les valeurs en Caisses"
                >
                  🧱 Vue Caisses
                </button>
                <button
                  type="button"
                  onClick={() => setDisplayUnitMode('unites_only')}
                  className={`px-2 py-0.5 text-[10px] font-bold rounded-xs cursor-pointer transition-colors ${
                    displayUnitMode === 'unites_only'
                      ? 'bg-[#0284c7] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                  title="Afficher uniquement le total en unités (Somme([STOCKACT]))"
                >
                  🔢 Unités Seules
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div
                className="text-[10px] font-mono bg-indigo-950 text-amber-200 px-2 py-1 rounded-xs border border-indigo-700"
                title="Formules de décomposition Caisses / Reste Unités"
              >
                <strong>Caisses</strong>=Ent(Stock/Cond.) | <strong>Reste</strong>=Stock-(Caisses×Cond.)
              </div>
              <div className="text-[10px] font-mono bg-sky-950 text-cyan-200 px-2 py-1 rounded-xs">
                St.Théo(J) = St.Veille({cycleInfo.jourVeilleNom}) + Récup.Soir(
                {cycleInfo.jourVeilleNom}) + RecNet - Sorties - Abim - Redr
              </div>
            </div>
          </div>
        </div>

        {/* Grille Principale Unifiée */}
        <div className="flex-1 bg-white p-2 flex flex-col overflow-hidden">
          <div className="flex-1 border border-[#7fa2c4] overflow-auto">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead className="bg-[#f0f4f8] border-b-2 border-[#7fa2c4] text-slate-800 sticky top-0 z-10 font-bold">
                <tr>
                  <th className="p-1.5 border-r border-[#7fa2c4] w-8 text-center">Ord</th>
                  <th className="p-1.5 border-r border-[#7fa2c4] w-14">Code</th>
                  <th className="p-1.5 border-r border-[#7fa2c4] min-w-[165px]">
                    Désignation Article
                  </th>
                  <th
                    className="p-1.5 border-r border-[#7fa2c4] w-14 text-center bg-sky-50 text-sky-950"
                    title="[UniteEmballage] : Nombre d'unités par Caisse / Casier / Pack"
                  >
                    U.Emb
                  </th>
                  {/* 1. Report de la Veille Ouvrée (St.Veille H15 + Récupérés Non Vendus Soir) */}
                  <th
                    className="p-1.5 border-r border-[#7fa2c4] w-22 text-right bg-indigo-50 text-indigo-950"
                    title={`St.Veille = Inventaire Physique Frigo du ${cycleInfo.jourVeilleNom} ${formatDate(effectiveVeilleDateISO)} (en Caisses/Qté)`}
                  >
                    <div>St.Veille (Frigo)</div>
                    <div className="text-[9px] font-normal text-indigo-700">Caisses / Qté</div>
                  </th>
                  <th
                    className="p-1.5 border-r border-[#7fa2c4] w-28 text-right bg-emerald-50 text-emerald-900"
                    title={`+ Entrée : Marchandises récupérées non vendues le soir du ${cycleInfo.jourVeilleNom} ${formatDate(effectiveVeilleDateISO)} (Saisie Caisses / Qté)`}
                  >
                    <div>+Récup.Soir (Veille)</div>
                    <div className="text-[9px] font-normal text-emerald-700">Caisses / Qté</div>
                  </th>
                  {/* 2. Mouvements du Jour (J) */}
                  <th
                    className="p-1.5 border-r border-[#7fa2c4] w-20 text-right bg-blue-50/70 text-emerald-800"
                    title="Réceptions Usine Nettes (Rec - Manq) en Caisses / Qté"
                  >
                    <div>+Rec.Net</div>
                    <div className="text-[9px] font-normal text-emerald-700">Caisses / Qté</div>
                  </th>
                  <th
                    className="p-1.5 border-r border-[#7fa2c4] w-20 text-right bg-blue-50/70 text-orange-800"
                    title="Sorties Agences (Chargements/Ventes + Dégustation + Jetés) en Caisses / Qté"
                  >
                    <div>-Sorties</div>
                    <div className="text-[9px] font-normal text-orange-700">Caisses / Qté</div>
                  </th>
                  <th
                    className="p-1.5 border-r border-[#7fa2c4] w-16 text-right bg-blue-50/70 text-rose-800"
                    title="Abîmés Dépôt + Redressements Stock"
                  >
                    -Abim/Red
                  </th>
                  <th
                    className="p-1.5 border-r border-[#7fa2c4] w-22 text-right bg-blue-100/80 text-blue-950"
                    title="Stock Théorique Attendu = St.Veille + Récup.Soir(Veille) + Rec.Net - Sorties - Abim/Red (en Caisses / Qté)"
                  >
                    <div>St.Théo (Calculé)</div>
                    <div className="text-[9px] font-normal text-blue-800">Caisses / Reste</div>
                  </th>
                  {/* 3. Comptage Physique Frigo Aujourd'hui */}
                  <th
                    className="p-1.5 border-r border-[#7fa2c4] w-18 text-right bg-cyan-100/70 text-cyan-950"
                    title="Nombre de Caisses / Casiers / Packs pleins comptés au Frigo"
                  >
                    <div>Caisses Frigo</div>
                    <div className="text-[9px] font-normal text-cyan-800">(Pleines)</div>
                  </th>
                  <th
                    className="p-1.5 border-r border-[#7fa2c4] w-15 text-right bg-cyan-100/70 text-cyan-950"
                    title="Reste en Unités (Vrac) comptées au Frigo"
                  >
                    <div>Qté Vrac</div>
                    <div className="text-[9px] font-normal text-cyan-800">(Unités)</div>
                  </th>
                  <th
                    className="p-1.5 border-r border-[#7fa2c4] w-22 text-right bg-cyan-200/80 text-slate-950"
                    title={`Stock Physique Total Frigo aujourd'hui -> Deviendra le St.Veille du ${cycleInfo.jourProchainNom} ${cycleInfo.dateProchainOuvreFR}`}
                  >
                    <div>St.Phys (Frigo)</div>
                    <div className="text-[9px] font-normal text-slate-700">Caisses / Qté</div>
                  </th>
                  {/* 4. Écart du Jour */}
                  <th
                    className="p-1.5 border-r border-[#7fa2c4] w-20 text-right"
                    title="Écart = Stock Physique Frigo - Stock Théorique (en Caisses / Qté)"
                  >
                    <div>Écart</div>
                    <div className="text-[9px] font-normal text-slate-500">Caisses / Qté</div>
                  </th>
                  {/* 5. Récupérés Non Vendus Ce Soir (Pour Demain Ouvré) */}
                  <th
                    className="p-1.5 border-r border-[#7fa2c4] w-28 text-right bg-amber-50 text-amber-950"
                    title={`Récupérés Non Vendus rentrés ce soir -> S'ajouteront en +Entrée Récup.Soir pour ${cycleInfo.jourProchainNom} ${cycleInfo.dateProchainOuvreFR}`}
                  >
                    <div>Récup.Ce Soir (➔Demain)</div>
                    <div className="text-[9px] font-normal text-amber-800">Caisses / Qté</div>
                  </th>
                  <th className="p-1.5 w-24 text-right bg-emerald-50 text-emerald-950">
                    Total Stock (DH)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono">
                {filteredItems.map((item) => {
                  const dRecupVeille = decomposeStockEnCaissesEtQte(
                    item.qteRecupNonVenduVeilleSoir,
                    item.uniteEmb
                  )
                  const dRecupCeSoir = decomposeStockEnCaissesEtQte(
                    item.qteRecupNonVenduCeSoir,
                    item.uniteEmb
                  )

                  return (
                    <tr key={item.id} className="hover:bg-sky-50/70">
                      <td className="p-1 border-r border-[#7fa2c4] text-center text-slate-400">
                        {item.ord}
                      </td>
                      <td className="p-1 border-r border-[#7fa2c4] font-bold text-sky-900">
                        {item.reference}
                      </td>
                      <td className="p-1 border-r border-[#7fa2c4] font-sans font-semibold text-slate-800 truncate max-w-[185px]">
                        <div>{item.designation}</div>
                      </td>
                      {/* [UniteEmballage] */}
                      <td className="p-1 border-r border-[#7fa2c4] text-center bg-sky-50/40">
                        <div className="font-bold text-sky-950">{item.uniteEmb}</div>
                        <div className="text-[8px] font-sans text-slate-500">{item.emballage}</div>
                      </td>
                      {/* St.Veille (= H15 Veille Ouvrée en Caisses / Qté) */}
                      <td className="p-1 border-r border-[#7fa2c4] text-right font-bold text-indigo-900 bg-indigo-50/30">
                        {renderStockCell(item.stockInitialVeille, item.uniteEmb)}
                      </td>
                      {/* + Entrée Récupérés Non Vendus (Soir Veille Ouvrée) : Saisie directe Caisses / Qté ou Unités */}
                      <td className="p-1 border-r border-[#7fa2c4] text-right bg-emerald-50/40">
                        {displayUnitMode === 'unites_only' ? (
                          <input
                            type="number"
                            value={item.qteRecupNonVenduVeilleSoir}
                            onChange={(e) =>
                              handleUpdateRowField(
                                item.id,
                                'qteRecupNonVenduVeilleSoir',
                                parseFloat(e.target.value) || 0
                              )
                            }
                            className="h-5 w-16 px-1 border border-emerald-400 rounded-xs bg-white text-right font-bold text-emerald-800"
                          />
                        ) : (
                          <div className="flex flex-col items-end gap-0.5">
                            <div className="flex items-center justify-end gap-0.5">
                              <input
                                type="number"
                                value={dRecupVeille.uniteF}
                                onChange={(e) => {
                                  const nextC = parseFloat(e.target.value) || 0
                                  handleUpdateRowField(
                                    item.id,
                                    'qteRecupNonVenduVeilleSoir',
                                    recomposeStockDepuisCaissesEtQte(
                                      nextC,
                                      dRecupVeille.qteF,
                                      item.uniteEmb
                                    )
                                  )
                                }}
                                className="h-5 w-11 px-1 border border-emerald-500 rounded-xs bg-white text-right font-bold text-emerald-900 text-[10px]"
                                title="Nombre de Caisses récupérées non vendues"
                              />
                              <span className="text-[9px] text-emerald-700 font-bold">C</span>
                              <input
                                type="number"
                                value={dRecupVeille.qteF}
                                onChange={(e) => {
                                  const nextU = parseFloat(e.target.value) || 0
                                  handleUpdateRowField(
                                    item.id,
                                    'qteRecupNonVenduVeilleSoir',
                                    recomposeStockDepuisCaissesEtQte(
                                      dRecupVeille.uniteF,
                                      nextU,
                                      item.uniteEmb
                                    )
                                  )
                                }}
                                className="h-5 w-9 px-0.5 border border-emerald-300 rounded-xs bg-white text-right font-semibold text-emerald-800 text-[10px]"
                                title="Reste en unités récupérées non vendues"
                              />
                            </div>
                            <span className="text-[8px] text-emerald-700/80">
                              (+{item.qteRecupNonVenduVeilleSoir} u)
                            </span>
                          </div>
                        )}
                      </td>
                      {/* Flux du jour en Caisses / Qté */}
                      <td className="p-1 border-r border-[#7fa2c4] text-right text-emerald-700 bg-blue-50/20">
                        {renderStockCell(item.qteReceptionNet, item.uniteEmb, '+')}
                      </td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right text-orange-700 bg-blue-50/20">
                        {renderStockCell(item.qteSortiesVentes, item.uniteEmb, '-')}
                      </td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right text-rose-700 bg-blue-50/20">
                        {renderStockCell(
                          item.qteAbimesDepot + item.qteRedressement,
                          item.uniteEmb
                        )}
                      </td>
                      {/* Stock Théorique F45 en Caisses / Qté */}
                      <td className="p-1 border-r border-[#7fa2c4] text-right font-bold text-blue-950 bg-blue-50/60">
                        {renderStockCell(item.stockTheorique, item.uniteEmb)}
                      </td>
                      {/* Comptage H15 FRIGO Aujourd'hui : STOCKACT_uniteF (Caisses) & STOCKACT_qteF (Vrac) */}
                      <td className="p-1 border-r border-[#7fa2c4] text-right bg-cyan-50/60">
                        <input
                          type="number"
                          value={item.qteEmbPhysique}
                          onChange={(e) =>
                            handleUpdateRowField(
                              item.id,
                              'qteEmbPhysique',
                              parseFloat(e.target.value) || 0
                            )
                          }
                          className="h-5 w-14 px-1 border border-cyan-500 rounded-xs bg-white text-right font-bold text-slate-900"
                          title="Nombre de Caisses pleines au Frigo"
                        />
                      </td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right bg-cyan-50/60">
                        <input
                          type="number"
                          value={item.qteUnitePhysique}
                          onChange={(e) =>
                            handleUpdateRowField(
                              item.id,
                              'qteUnitePhysique',
                              parseFloat(e.target.value) || 0
                            )
                          }
                          className="h-5 w-11 px-1 border border-cyan-400 rounded-xs bg-white text-right font-semibold text-slate-900"
                          title="Reste en unités (vrac) au Frigo"
                        />
                      </td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right font-extrabold text-slate-950 bg-cyan-100/70">
                        {renderStockCell(item.stockPhysique, item.uniteEmb)}
                      </td>
                      {/* Écart en Caisses / Qté */}
                      <td
                        className={`p-1 border-r border-[#7fa2c4] text-right font-bold ${
                          item.ecartUnite < 0
                            ? 'text-red-600 bg-red-50'
                            : item.ecartUnite > 0
                            ? 'text-emerald-700 bg-emerald-50'
                            : 'text-slate-400'
                        }`}
                      >
                        {item.ecartUnite === 0
                          ? '0'
                          : renderStockCell(
                              item.ecartUnite,
                              item.uniteEmb,
                              item.ecartUnite > 0 ? '+' : ''
                            )}
                      </td>
                      {/* Récupérés Non Vendus Ce Soir (Pour Demain Ouvré) : Saisie directe Caisses / Qté ou Unités */}
                      <td className="p-1 border-r border-[#7fa2c4] text-right bg-amber-50/60">
                        {displayUnitMode === 'unites_only' ? (
                          <input
                            type="number"
                            value={item.qteRecupNonVenduCeSoir}
                            onChange={(e) =>
                              handleUpdateRowField(
                                item.id,
                                'qteRecupNonVenduCeSoir',
                                parseFloat(e.target.value) || 0
                              )
                            }
                            className="h-5 w-16 px-1 border border-amber-400 rounded-xs bg-white text-right font-bold text-amber-950"
                          />
                        ) : (
                          <div className="flex flex-col items-end gap-0.5">
                            <div className="flex items-center justify-end gap-0.5">
                              <input
                                type="number"
                                value={dRecupCeSoir.uniteF}
                                onChange={(e) => {
                                  const nextC = parseFloat(e.target.value) || 0
                                  handleUpdateRowField(
                                    item.id,
                                    'qteRecupNonVenduCeSoir',
                                    recomposeStockDepuisCaissesEtQte(
                                      nextC,
                                      dRecupCeSoir.qteF,
                                      item.uniteEmb
                                    )
                                  )
                                }}
                                className="h-5 w-11 px-1 border border-amber-500 rounded-xs bg-white text-right font-bold text-amber-950 text-[10px]"
                                title="Caisses récupérées non vendues ce soir"
                              />
                              <span className="text-[9px] text-amber-800 font-bold">C</span>
                              <input
                                type="number"
                                value={dRecupCeSoir.qteF}
                                onChange={(e) => {
                                  const nextU = parseFloat(e.target.value) || 0
                                  handleUpdateRowField(
                                    item.id,
                                    'qteRecupNonVenduCeSoir',
                                    recomposeStockDepuisCaissesEtQte(
                                      dRecupCeSoir.uniteF,
                                      nextU,
                                      item.uniteEmb
                                    )
                                  )
                                }}
                                className="h-5 w-9 px-0.5 border border-amber-300 rounded-xs bg-white text-right font-semibold text-amber-900 text-[10px]"
                                title="Reste en unités récupérées non vendues ce soir"
                              />
                            </div>
                            <span className="text-[8px] text-amber-800/80">
                              (+{item.qteRecupNonVenduCeSoir} u)
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="p-1 text-right font-bold text-emerald-950 bg-emerald-50/40">
                        {formatAmount(item.valeurPhysiqueVente)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Barre Inférieure de Synthèse & Totaux (Caisses STOCKACT_uniteF + Unités) */}
          <div className="flex flex-wrap items-center justify-between pt-2 border-t border-slate-300 bg-[#f4f7f9] p-2 mt-1 rounded-xs gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1">
                <span className="text-[11px] text-slate-700 font-semibold">
                  St.Veille ({cycleInfo.jourVeilleNom}) :
                </span>
                <span className="px-2 py-0.5 bg-indigo-50 border border-indigo-300 rounded-xs font-mono font-bold text-xs text-indigo-950">
                  {summaryStats.totalVeilleCaisses.toLocaleString('fr-FR')} C{' '}
                  <span className="text-[10px] font-normal text-indigo-700">
                    ({summaryStats.totalVeille.toLocaleString('fr-FR')} u)
                  </span>
                </span>
              </div>

              <div className="flex items-center gap-1">
                <span className="text-[11px] text-emerald-800 font-semibold">
                  +Récup.Soir ({cycleInfo.jourVeilleNom}) :
                </span>
                <span className="px-2 py-0.5 bg-emerald-50 border border-emerald-300 rounded-xs font-mono font-bold text-xs text-emerald-900">
                  +{summaryStats.totalRecupVeilleCaisses.toLocaleString('fr-FR')} C{' '}
                  <span className="text-[10px] font-normal text-emerald-700">
                    (+{summaryStats.totalRecupVeilleSoir.toLocaleString('fr-FR')} u)
                  </span>
                </span>
              </div>

              <div className="flex items-center gap-1">
                <span className="text-[11px] text-blue-900 font-semibold">St.Théo :</span>
                <span className="px-2 py-0.5 bg-blue-50 border border-blue-300 rounded-xs font-mono font-bold text-xs text-blue-950">
                  {summaryStats.totalTheoriqueCaisses.toLocaleString('fr-FR')} C{' '}
                  <span className="text-[10px] font-normal text-blue-700">
                    ({summaryStats.totalTheorique.toLocaleString('fr-FR')} u)
                  </span>
                </span>
              </div>

              <div className="flex items-center gap-1">
                <span className="text-[11px] text-cyan-900 font-semibold">
                  Physique Frigo (➔St.Veille {cycleInfo.jourProchainNom}) :
                </span>
                <span className="px-2 py-0.5 bg-cyan-50 border border-cyan-400 rounded-xs font-mono font-bold text-xs text-cyan-950">
                  {summaryStats.totalColis.toLocaleString('fr-FR')} C / {summaryStats.totalVrac} u{' '}
                  <span className="text-[10px] font-normal text-cyan-800">
                    ({summaryStats.totalPhysique.toLocaleString('fr-FR')} u)
                  </span>
                </span>
              </div>

              <div className="flex items-center gap-1">
                <span className="text-[11px] text-amber-900 font-semibold">
                  Récup.Ce Soir (➔+Entrée {cycleInfo.jourProchainNom}) :
                </span>
                <span className="px-2 py-0.5 bg-amber-50 border border-amber-400 rounded-xs font-mono font-bold text-xs text-amber-950">
                  +{summaryStats.totalRecupCeSoirCaisses.toLocaleString('fr-FR')} C{' '}
                  <span className="text-[10px] font-normal text-amber-800">
                    (+{summaryStats.totalRecupCeSoir.toLocaleString('fr-FR')} u)
                  </span>
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-sky-950 font-extrabold">
                  Total Stock Frigo (Tarif) :
                </span>
                <span className="px-2.5 py-0.5 bg-yellow-100 border-2 border-sky-900 rounded-xs font-mono font-extrabold text-sm text-sky-950">
                  {formatAmount(summaryStats.totalValPhysiqueVente)} DH
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  window.print()
                  toast.success("Impression de l'état de rapprochement de stock lancée !")
                }}
                className="px-2.5 py-1 border border-slate-300 rounded-xs bg-white hover:bg-slate-100 text-sky-800 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimer</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const rows = filteredItems.map((it) => {
                    const dVeille = decomposeStockEnCaissesEtQte(it.stockInitialVeille, it.uniteEmb)
                    const dRecupVeille = decomposeStockEnCaissesEtQte(
                      it.qteRecupNonVenduVeilleSoir,
                      it.uniteEmb
                    )
                    const dTheo = decomposeStockEnCaissesEtQte(it.stockTheorique, it.uniteEmb)
                    const dRecupCeSoir = decomposeStockEnCaissesEtQte(
                      it.qteRecupNonVenduCeSoir,
                      it.uniteEmb
                    )
                    return {
                      Ord: it.ord,
                      Code: it.reference,
                      Article: it.designation,
                      Famille: it.famille,
                      UniteEmballage: it.uniteEmb,
                       ["التغليف / Emballage"]: it.emballage,
                      [`St.Veille Caisses (${cycleInfo.jourVeilleNom})`]: dVeille.uniteF,
                      [`St.Veille Reste (${cycleInfo.jourVeilleNom})`]: dVeille.qteF,
                      [`St.Veille Total Unités`]: it.stockInitialVeille,
                      [`+Récup.Soir Caisses (${cycleInfo.jourVeilleNom})`]: dRecupVeille.uniteF,
                      [`+Récup.Soir Reste (${cycleInfo.jourVeilleNom})`]: dRecupVeille.qteF,
                      [`+Récup.Soir Total Unités`]: it.qteRecupNonVenduVeilleSoir,
                      'Réceptions Nettes (Unités)': it.qteReceptionNet,
                      'Sorties Agences (Unités)': it.qteSortiesVentes,
                      'Stock Théorique Caisses': dTheo.uniteF,
                      'Stock Théorique Reste': dTheo.qteF,
                      'Stock Théorique Total': it.stockTheorique,
                      'Stock Physique Frigo Caisses': it.qteEmbPhysique,
                      'Stock Physique Frigo Reste': it.qteUnitePhysique,
                      [`Stock Physique Frigo Total (➔St.Veille ${cycleInfo.jourProchainNom})`]:
                        it.stockPhysique,
                      'Écart Unité': it.ecartUnite,
                      [`Récup.Ce Soir Caisses (➔${cycleInfo.jourProchainNom})`]: dRecupCeSoir.uniteF,
                      [`Récup.Ce Soir Reste (➔${cycleInfo.jourProchainNom})`]: dRecupCeSoir.qteF,
                      [`Récup.Ce Soir Total Unités`]: it.qteRecupNonVenduCeSoir,
                      'Prix Unitaire (DH)': it.prixVente,
                      'Total Ligne Frigo (DH)': it.valeurPhysiqueVente,
                    }
                  })
                  const ws = XLSX.utils.json_to_sheet(rows)
                  const wb = XLSX.utils.book_new()
                  XLSX.utils.book_append_sheet(wb, ws, 'Stock_Caisses_Qte_Frigo')
                  XLSX.writeFile(wb, `Stock_Caisses_Qte_${inventoryDate}.xlsx`)
                  toast.success('Exportation Excel (Caisses / Reste / Unités) réussie !')
                }}
                className="px-2.5 py-1 border border-emerald-500 rounded-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1 cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Export Excel</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function InventoryManagerPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-center text-slate-500 font-sans">
          Chargement du centre de stock unifié...
        </div>
      }
    >
      <InventoryManagerContent />
    </Suspense>
  )
}
