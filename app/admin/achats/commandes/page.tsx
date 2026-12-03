'use client'

import React, { useState, useMemo, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { salgesConfirm } from '@/lib/ui-dialogs'
import {
  Printer,
  FileSpreadsheet,
  Plus,
  Trash2,
  RotateCcw,
  Save,
  Search,
  Filter,
  Package,
  Layers,
  ArrowUpDown,
  Download,
  Calendar,
  Building,
  Truck,
  Check,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import { useLanguage } from '@/lib/context/LanguageContext'
import { ALL_SALGES_AGENCIES } from '@/lib/user-agencies'
import { getPurchaseSuppliers, resolveDisplaySupplier, type SupplierRecord } from '@/lib/user-suppliers'
import { DANONE_ORDER_TEMPLATE_ITEMS, type DanoneOrderItem } from '@/lib/danone-order-template-items'

export interface CmdTableLine {
  id: string
  rowNum: number
  famille: string
  typeProduit: string
  reference: string
  nom: string
  uvCasier: number
  casierPal: number
  totalUvPal: number
  pu: number
  qtCarton: number // Commande en caisses/packs
  qt: number       // Commande en pièces / unités
  palettes: number // Nbre de palettes
  ht: number
  total: number
}

export interface EmballageBesoin {
  tetraBas: number
  tetraHaut: number
  casierLait: number
  casierBleu: number
  caisseBleuCiel: number
  carton: number
  totalPalettes: number
}

export interface SavedOrder {
  id: string
  cmdNumber: string
  date: string
  dateLivraison: string
  depositaire: string
  fournisseur: string
  impDirect: boolean
  sPrix: boolean
  lines: CmdTableLine[]
  emballages: EmballageBesoin
  totalHt: number
  totalTtc: number
}

// Initial seed orders
const SEED_SAVED_ORDERS: SavedOrder[] = [
  {
    id: 'CMD-1',
    cmdNumber: '33-260001',
    date: '2026-11-02',
    dateLivraison: '2026-11-03',
    depositaire: 'NADOR',
    fournisseur: 'CENTRALE DANONE',
    impDirect: false,
    sPrix: false,
    emballages: {
      tetraBas: 2,
      tetraHaut: 5,
      casierLait: 1,
      casierBleu: 4,
      caisseBleuCiel: 0,
      carton: 0,
      totalPalettes: 35.6,
    },
    lines: [
      {
        id: '1',
        rowNum: 10,
        famille: 'Lait',
        typeProduit: 'Lait Frais',
        reference: 'C1035',
        nom: 'LP SALIM ELO 47CL',
        uvCasier: 24,
        casierPal: 80,
        totalUvPal: 1920,
        pu: 3.25,
        qtCarton: 490,
        qt: 11760,
        palettes: 6.13,
        ht: 38220.0,
        total: 38220.0,
      },
      {
        id: '2',
        rowNum: 11,
        famille: 'Lait',
        typeProduit: 'Lait Frais',
        reference: 'C8102',
        nom: 'LAIT DEMI-ECREME 200ML',
        uvCasier: 24,
        casierPal: 140,
        totalUvPal: 3360,
        pu: 2.25,
        qtCarton: 420,
        qt: 10080,
        palettes: 3.0,
        ht: 22680.0,
        total: 22680.0,
      },
      {
        id: '3',
        rowNum: 12,
        famille: 'Lait',
        typeProduit: 'UHT',
        reference: 'C1179',
        nom: 'CENTRALE JIBI CHOCO *24',
        uvCasier: 24,
        casierPal: 140,
        totalUvPal: 3360,
        pu: 3.5,
        qtCarton: 420,
        qt: 10080,
        palettes: 3.0,
        ht: 35280.0,
        total: 35280.0,
      },
      {
        id: '4',
        rowNum: 13,
        famille: 'Lait',
        typeProduit: 'UHT',
        reference: 'C1180',
        nom: 'CENTRALE JIBI VANILLE *24',
        uvCasier: 24,
        casierPal: 140,
        totalUvPal: 3360,
        pu: 8.9,
        qtCarton: 20,
        qt: 480,
        palettes: 0.14,
        ht: 4272.0,
        total: 4272.0,
      },
      {
        id: '5',
        rowNum: 14,
        famille: 'Lait',
        typeProduit: 'UHT',
        reference: 'C1183',
        nom: 'CENTRALE JIBI FRAISE *24',
        uvCasier: 24,
        casierPal: 140,
        totalUvPal: 3360,
        pu: 8.9,
        qtCarton: 60,
        qt: 1440,
        palettes: 0.43,
        ht: 12816.0,
        total: 12816.0,
      },
    ],
    totalHt: 113268.0,
    totalTtc: 113268.0,
  },
]

function CommandesContent() {
  const { isAr } = useLanguage()
  const router = useRouter()
  const searchParams = useSearchParams()
  const modeParam = searchParams.get('mode') || 'saisie'

  // State
  const [savedOrders, setSavedOrders] = useState<SavedOrder[]>(SEED_SAVED_ORDERS)

  useEffect(() => {
    fetch('/api/sync-achats-commandes', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (Array.isArray(json?.orders) && json.orders.length > 0) {
          setSavedOrders(json.orders)
        }
      })
      .catch(() => {})
  }, [])
  const [currentIdx, setCurrentIdx] = useState<number>(0)
  const [showConsultations, setShowConsultations] = useState<boolean>(modeParam === 'consultations')

  useEffect(() => {
    setShowConsultations(modeParam === 'consultations')
    if (modeParam === 'modifications' && savedOrders.length > 0) {
      setCurrentIdx(0)
    }
  }, [modeParam, savedOrders.length])
  const [isExporting, setIsExporting] = useState<boolean>(false)
  const [showPrintModal, setShowPrintModal] = useState<boolean>(false)
  const [activeRowIdx, setActiveRowIdx] = useState<number>(0)
  const [filterOnlyOrdered, setFilterOnlyOrdered] = useState<boolean>(false)
  const [searchTerm, setSearchTerm] = useState<string>('')

  // Form Fields
  const [cmdNumber, setCmdNumber] = useState('33-260001')
  const [date, setDate] = useState('2026-11-02')
  const [dateLivraison, setDateLivraison] = useState('2026-11-03')
  const [depositaire, setDepositaire] = useState('NADOR')
  const [fournisseur, setFournisseur] = useState('')
  const [impDirect, setImpDirect] = useState(false)
  const [sPrix, setSPrix] = useState(false)

  const [purchaseSuppliers, setPurchaseSuppliers] = useState<SupplierRecord[]>([])

  useEffect(() => {
    const handleSync = () => {
      const pSup = getPurchaseSuppliers()
      setPurchaseSuppliers(pSup)
      setFournisseur((curr) => curr || pSup[0]?.nom || pSup[0]?.name || '')
    }
    handleSync()

    window.addEventListener('salges_fournisseurs_updated', handleSync)
    window.addEventListener('salges_suppliers_updated', handleSync)
    window.addEventListener('storage', handleSync)
    return () => {
      window.removeEventListener('salges_fournisseurs_updated', handleSync)
      window.removeEventListener('salges_suppliers_updated', handleSync)
      window.removeEventListener('storage', handleSync)
    }
  }, [])

  // Emballages (Besoin en casier & palettes)
  const [emballages, setEmballages] = useState<EmballageBesoin>({
    tetraBas: 2,
    tetraHaut: 5,
    casierLait: 1,
    casierBleu: 4,
    caisseBleuCiel: 0,
    carton: 0,
    totalPalettes: 35.65,
  })

  // Lines: initialize with Danone catalog items
  const [lines, setLines] = useState<CmdTableLine[]>(() => {
    return DANONE_ORDER_TEMPLATE_ITEMS.map((item, idx) => {
      // Find if seed has it
      const seedLine = SEED_SAVED_ORDERS[0].lines.find((l) => l.reference === item.ref)
      const qtCarton = seedLine ? seedLine.qtCarton : item.cmdCaisse || 0
      const qt = qtCarton * (item.uvCasier || 24)
      const palettes = item.casierPal > 0 ? Number((qtCarton / item.casierPal).toFixed(2)) : 0
      const ht = Number((qt * item.pu).toFixed(2))
      return {
        id: `line-${idx + 1}-${item.ref}`,
        rowNum: item.row,
        famille: item.famille,
        typeProduit: item.typeProduit,
        reference: item.ref,
        nom: item.nom,
        uvCasier: item.uvCasier,
        casierPal: item.casierPal,
        totalUvPal: item.totalUvPal,
        pu: item.pu,
        qtCarton,
        qt,
        palettes,
        ht,
        total: ht,
      }
    })
  })

  // Load an order into the form
  const loadOrderIntoForm = (order: SavedOrder) => {
    setCmdNumber(order.cmdNumber)
    setDate(order.date)
    setDateLivraison(order.dateLivraison || '')
    setDepositaire(order.depositaire)
    setFournisseur(order.fournisseur)
    setImpDirect(order.impDirect)
    setSPrix(order.sPrix)
    setEmballages(order.emballages)

    // Reconstruct lines preserving catalog order
    const updated = DANONE_ORDER_TEMPLATE_ITEMS.map((item, idx) => {
      const match = order.lines.find((l) => l.reference === item.ref)
      const qtCarton = match ? match.qtCarton : 0
      const qt = qtCarton * (item.uvCasier || 24)
      const palettes = item.casierPal > 0 ? Number((qtCarton / item.casierPal).toFixed(2)) : 0
      const ht = Number((qt * item.pu).toFixed(2))
      return {
        id: `line-${idx + 1}-${item.ref}`,
        rowNum: item.row,
        famille: item.famille,
        typeProduit: item.typeProduit,
        reference: item.ref,
        nom: item.nom,
        uvCasier: item.uvCasier,
        casierPal: item.casierPal,
        totalUvPal: item.totalUvPal,
        pu: item.pu,
        qtCarton,
        qt,
        palettes,
        ht,
        total: ht,
      }
    })
    setLines(updated)
    setActiveRowIdx(0)
  }

  // Handle line carton change
  const handleUpdateLineCarton = (index: number, valStr: string) => {
    const val = Math.max(0, parseInt(valStr) || 0)
    setLines((prev) => {
      const next = [...prev]
      const target = { ...next[index] }
      target.qtCarton = val
      target.qt = val * (target.uvCasier || 24)
      target.palettes = target.casierPal > 0 ? Number((val / target.casierPal).toFixed(2)) : 0
      target.ht = Number((target.qt * target.pu).toFixed(2))
      target.total = target.ht
      next[index] = target
      return next
    })
  }

  // Handle line price change
  const handleUpdateLinePu = (index: number, valStr: string) => {
    const val = Math.max(0, parseFloat(valStr) || 0)
    setLines((prev) => {
      const next = [...prev]
      const target = { ...next[index] }
      target.pu = val
      target.ht = Number((target.qt * val).toFixed(2))
      target.total = target.ht
      next[index] = target
      return next
    })
  }

  // Filtered lines for display
  const displayedLines = useMemo(() => {
    return lines.filter((l) => {
      if (filterOnlyOrdered && l.qtCarton <= 0) return false
      if (searchTerm) {
        const q = searchTerm.toLowerCase()
        return (
          l.reference.toLowerCase().includes(q) ||
          l.nom.toLowerCase().includes(q) ||
          l.famille.toLowerCase().includes(q) ||
          l.typeProduit.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [lines, filterOnlyOrdered, searchTerm])

  // Computed Totals
  const totals = useMemo(() => {
    let totalCartons = 0
    let totalUnites = 0
    let totalPalettes = 0
    let totalHt = 0
    let totalTtc = 0

    lines.forEach((l) => {
      if (l.qtCarton > 0) {
        totalCartons += l.qtCarton
        totalUnites += l.qt
        totalPalettes += l.palettes
        totalHt += l.ht
        totalTtc += l.total
      }
    })

    return {
      totalCartons,
      totalUnites,
      totalPalettes: Number(totalPalettes.toFixed(2)),
      totalHt: Number(totalHt.toFixed(2)),
      totalTtc: Number(totalTtc.toFixed(2)),
      orderedCount: lines.filter((l) => l.qtCarton > 0).length,
    }
  }, [lines])

  // Automatically Calculate Emballages (Besoin en casier & palettes)
  const handleCalculerEmballages = () => {
    let tetraBasSum = 0
    let tetraHautSum = 0
    let casierLaitSum = 0
    let casierBleuSum = 0
    let cartonSum = 0
    let totalPalSum = 0

    lines.forEach((l) => {
      const q = l.qtCarton
      if (q > 0) {
        totalPalSum += l.casierPal > 0 ? q / l.casierPal : 0

        if (l.reference === 'C1035') {
          casierLaitSum += q
        } else if (l.reference === 'C8102' || l.reference === 'C1179') {
          tetraHautSum += q
        } else if (['C1180', 'C1183', 'C1005'].includes(l.reference)) {
          tetraBasSum += q
        } else if (l.nom.includes('SACHET') || l.nom.includes('LBEN') || l.nom.includes('RAYEB')) {
          casierLaitSum += q
        } else if (l.typeProduit.includes('Yaourt') || l.typeProduit.includes('Dessert') || l.typeProduit.includes('Fromage')) {
          casierBleuSum += q
        } else if (l.famille === 'Beurre' || l.typeProduit === 'Boisson') {
          cartonSum += q
        } else {
          casierBleuSum += q
        }
      }
    })

    const calcTetraBas = Math.ceil(tetraBasSum / 20) || 2
    const calcTetraHaut = Math.ceil(tetraHautSum / 84) || 5
    const calcCasierLait = Math.ceil(casierLaitSum / 80) || 1
    const calcCasierBleu = Math.ceil(casierBleuSum / 72) || 4
    const calcCarton = Math.ceil(cartonSum / 200) || 0
    const calcTotalPalettes = Number(totalPalSum.toFixed(2)) || totals.totalPalettes

    const calculated: EmballageBesoin = {
      tetraBas: calcTetraBas,
      tetraHaut: calcTetraHaut,
      casierLait: calcCasierLait,
      casierBleu: calcCasierBleu,
      caisseBleuCiel: 0,
      carton: calcCarton,
      totalPalettes: calcTotalPalettes,
    }

    setEmballages(calculated)
    toast.success(
      `Besoin en Casiers calculé : ${calcTotalPalettes} Palettes | Casiers: TetraBas=${calcTetraBas}, TetraHaut=${calcTetraHaut}, Lait=${calcCasierLait}, Bleu=${calcCasierBleu}`
    )
  }

  // Save current order
  const handleSaveOrder = () => {
    const existingIdx = savedOrders.findIndex((o) => o.cmdNumber === cmdNumber)
    const newOrder: SavedOrder = {
      id: existingIdx >= 0 ? savedOrders[existingIdx].id : `CMD-${Date.now()}`,
      cmdNumber,
      date,
      dateLivraison,
      depositaire,
      fournisseur,
      impDirect,
      sPrix,
      lines: lines.filter((l) => l.qtCarton > 0),
      emballages,
      totalHt: totals.totalHt,
      totalTtc: totals.totalTtc,
    }

    if (existingIdx >= 0) {
      const copy = [...savedOrders]
      copy[existingIdx] = newOrder
      setSavedOrders(copy)
      fetch('/api/sync-achats-commandes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orders: copy }),
      }).catch(() => {})
      toast.success(`Bon de Commande ${cmdNumber} mis à jour avec succès !`)
    } else {
      const next = [newOrder, ...savedOrders]
      setSavedOrders(next)
      fetch('/api/sync-achats-commandes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orders: next }),
      }).catch(() => {})
      toast.success(`Nouveau Bon de Commande ${cmdNumber} enregistré avec succès !`)
    }
  }

  // Create new order
  const handleNewOrder = () => {
    const nextNum = `33-${new Date().getFullYear().toString().slice(-2)}${String(savedOrders.length + 1).padStart(4, '0')}`
    setCmdNumber(nextNum)
    setDate(new Date().toISOString().split('T')[0])
    setDateLivraison('')
    setLines((prev) =>
      prev.map((l) => ({
        ...l,
        qtCarton: 0,
        qt: 0,
        palettes: 0,
        ht: 0,
        total: 0,
      }))
    )
    setEmballages({
      tetraBas: 0,
      tetraHaut: 0,
      casierLait: 0,
      casierBleu: 0,
      caisseBleuCiel: 0,
      carton: 0,
      totalPalettes: 0,
    })
    toast.info(`Nouveau formulaire de commande initialisé (${nextNum})`)
  }

  // Delete current order
  const handleDeleteOrder = async () => {
    const ok = await salgesConfirm(`Êtes-vous sûr de vouloir supprimer le Bon de Commande ${cmdNumber} ?`, {
      variant: 'danger',
    })
    if (ok) {
      const filtered = savedOrders.filter((o) => o.cmdNumber !== cmdNumber)
      setSavedOrders(filtered)
      fetch('/api/sync-achats-commandes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orders: filtered }),
      }).catch(() => {})
      if (filtered.length > 0) {
        loadOrderIntoForm(filtered[0])
      } else {
        handleNewOrder()
      }
      toast.warning(`Commande ${cmdNumber} supprimée`)
    }
  }

  // EXPORT TO EXCEL: Matches 'E:\SALGES\commande dépositaire   nador 11-2026.xlsx'
  const handleExportExcel = async () => {
    setIsExporting(true)
    const toastId = toast.loading('Génération du fichier Excel Dépositaire (Danone Nador)...')

    try {
      const payload = {
        cmdNumber,
        date,
        depositaire,
        fournisseur,
        lines: lines.map((l) => ({
          reference: l.reference,
          nom: l.nom,
          uvCasier: l.uvCasier,
          casierPal: l.casierPal,
          pu: l.pu,
          qtCarton: l.qtCarton,
          qt: l.qt,
        })),
        emballages,
      }

      const res = await fetch('/api/commandes/export-excel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}))
        throw new Error(errJson.details || errJson.error || `Erreur serveur: ${res.status}`)
      }

      const blob = await res.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `commande_depositaire_${depositaire.toLowerCase()}_${cmdNumber}_${date}.xlsx`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      a.remove()

      toast.success(
        `Fichier Excel généré avec succès : commande_depositaire_${depositaire.toLowerCase()}_${cmdNumber}_${date}.xlsx`,
        { id: toastId }
      )
    } catch (err: any) {
      console.error('Erreur export excel:', err)
      toast.error(`Échec du téléchargement Excel : ${err?.message || err}`, { id: toastId })
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="flex flex-col h-full bg-[#d4d0c8] text-black font-sans text-xs select-none p-1 overflow-hidden">
      {/* 1. ترويسة نافذة MS Access الكلاسيكية مع أزرار التحكم */}
      <div data-legacy-window-bar="true" className="bg-[#0000ff] text-white px-2 py-1 flex items-center justify-between font-bold text-xs shadow select-none">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
          <span>
            Commandes Fournisseurs — [
            {showConsultations ? 'Consultations CMDS Dépositaire' : `CMD Fournisseur : ${cmdNumber}`}]
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="w-4 h-4 bg-[#d4d0c8] text-black font-black text-[10px] flex items-center justify-center border border-white border-r-gray-700 border-b-gray-700 hover:bg-[#e4e4e4] active:bg-gray-400 cursor-pointer"
            title="Réduire"
          >
            _
          </button>
          <button
            type="button"
            className="w-4 h-4 bg-[#d4d0c8] text-black font-black text-[10px] flex items-center justify-center border border-white border-r-gray-700 border-b-gray-700 hover:bg-[#e4e4e4] active:bg-gray-400 cursor-pointer"
            title="Agrandir"
          >
            □
          </button>
          <button
            type="button"
            onClick={() => router.push('/admin')}
            className="w-4 h-4 bg-[#d4d0c8] text-black font-black text-[10px] flex items-center justify-center border border-white border-r-gray-700 border-b-gray-700 hover:bg-red-600 hover:text-white active:bg-red-800 cursor-pointer"
            title="Fermer"
          >
            ✕
          </button>
        </div>
      </div>

      {/* 2. شريط الأدوات الكلاسيكي بأزرار 3D Access مع زر التصدير لـ Excel */}
      <div className="bg-[#d4d0c8] border-b-2 border-white px-2 py-1.5 flex flex-wrap items-center justify-between gap-2 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Nouveau */}
          <button
            type="button"
            onClick={handleNewOrder}
            className="bg-[#d4d0c8] hover:bg-[#e4e4e4] active:bg-[#c0c0c0] border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] active:border-t-[#404040] active:border-l-[#404040] active:border-r-white active:border-b-white px-2.5 py-1 font-bold text-black text-xs text-center leading-tight shadow flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-emerald-800" />
            <span>Nouveau</span>
          </button>

          {/* Enregistrer */}
          <button
            type="button"
            onClick={handleSaveOrder}
            className="bg-[#d4d0c8] hover:bg-[#e4e4e4] active:bg-[#c0c0c0] border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] active:border-t-[#404040] active:border-l-[#404040] active:border-r-white active:border-b-white px-2.5 py-1 font-bold text-black text-xs text-center leading-tight shadow flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-blue-900" />
            <span>Enregistrer</span>
          </button>

          {/* Supprimer */}
          <button
            type="button"
            onClick={handleDeleteOrder}
            className="bg-[#d4d0c8] hover:bg-[#e4e4e4] active:bg-[#c0c0c0] border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] active:border-t-[#404040] active:border-l-[#404040] active:border-r-white active:border-b-white px-2.5 py-1 font-bold text-black text-xs text-center leading-tight shadow flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5 text-red-700" />
            <span>Supprimer</span>
          </button>

          {/* زر التصدير المميز لـ Excel Dépositaire Nador */}
          <button
            type="button"
            disabled={isExporting}
            onClick={handleExportExcel}
            className="bg-[#e8f5e9] hover:bg-[#c8e6c9] active:bg-[#a5d6a7] border-2 border-t-white border-l-white border-r-[#1b5e20] border-b-[#1b5e20] active:border-t-[#1b5e20] active:border-l-[#1b5e20] active:border-r-white active:border-b-white px-3 py-1 font-bold text-[#1b5e20] text-xs text-center leading-tight shadow flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            title={
              isAr
                ? 'تصدير بملف Excel مطابق لـ commande dépositaire nador 11-2026.xlsx مع الصناديق والطبليات'
                : 'Exporter au format Excel commande dépositaire avec casiers et palettes'
            }
          >
            <Download className="w-4 h-4 text-[#2e7d32]" />
            <span>{isExporting ? 'Génération...' : 'Exporter Excel (Dépositaire)'}</span>
          </button>

          {/* Imprimer Commande */}
          <button
            type="button"
            onClick={() => setShowPrintModal(true)}
            className="bg-[#d4d0c8] hover:bg-[#e4e4e4] active:bg-[#c0c0c0] border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] active:border-t-[#404040] active:border-l-[#404040] active:border-r-white active:border-b-white px-2.5 py-1 font-bold text-black text-xs text-center leading-tight shadow flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-gray-800" />
            <span>Imprimer Bon</span>
          </button>

          {/* Liste / Consultations Toggle */}
          <button
            type="button"
            onClick={() => setShowConsultations(!showConsultations)}
            className={`border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] active:border-t-[#404040] active:border-l-[#404040] active:border-r-white active:border-b-white px-2.5 py-1 font-bold text-xs text-center leading-tight shadow flex items-center gap-1.5 cursor-pointer ${
              showConsultations ? 'bg-amber-200 text-amber-950' : 'bg-[#d4d0c8] text-black hover:bg-[#e4e4e4]'
            }`}
          >
            <Filter className="w-3.5 h-3.5 text-blue-900" />
            <span>{showConsultations ? 'Mode Saisie CMD' : 'Liste / Consultations'}</span>
          </button>
        </div>
      </div>

      {/* 2.5 شريط البحث السريع المستقل عن الطلبية (Rechercher Commande) */}
      <div className="bg-[#c8c4bc] border-b border-gray-500 px-3 py-1 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
        <div className="flex items-center gap-2">
          <Search className="w-3.5 h-3.5 text-blue-900 shrink-0" />
          <label className="font-bold text-[11px] text-gray-900">Rechercher Commande :</label>
          <select
            value={cmdNumber}
            onChange={(e) => {
              const selected = savedOrders.find((o) => o.cmdNumber === e.target.value)
              if (selected) {
                loadOrderIntoForm(selected)
              } else {
                setCmdNumber(e.target.value)
              }
            }}
            className="bg-[#ffffcc] border border-black px-1.5 py-0.5 text-xs font-bold font-mono h-[24px] shadow-xs min-w-[260px]"
          >
            {savedOrders.map((o) => (
              <option key={o.id} value={o.cmdNumber}>
                {o.cmdNumber} ({o.date}) — {formatAmount(o.totalTtc)} DH
              </option>
            ))}
          </select>
        </div>

        <span className="px-2 py-0.5 bg-white border border-slate-400 text-[11px] font-mono font-bold text-sky-900">
          CMD : {cmdNumber}
        </span>
      </div>

      {/* 3. محتوى الشاشة الرئيسي: إما جدول الاستشارة أو نموذج الطلب MS Access */}
      {showConsultations ? (
        /* وضع قائمة الاستشارات الشاملة */
        <div className="p-3 bg-[#d4d0c8] min-h-[480px] flex-1 flex flex-col">
          <div className="bg-[#e4e4e4] border border-gray-600 px-3 py-2 mb-2 flex flex-wrap items-center justify-between gap-3 text-xs shadow-sm">
            <div className="flex items-center gap-3">
              <span className="font-bold text-gray-800">Fournisseur :</span>
              <select
                value={resolveDisplaySupplier(fournisseur)}
                onChange={(e) => setFournisseur(e.target.value)}
                className="bg-white border border-gray-500 px-2 py-0.5 text-xs font-semibold h-[24px]"
              >
                {(() => {
                  const displaySup = resolveDisplaySupplier(fournisseur)
                  const exists = purchaseSuppliers.some((s) => s.nom === displaySup || s.name === displaySup)
                  return displaySup && !exists ? <option value={displaySup}>⚠️ {displaySup}</option> : null
                })()}
                {purchaseSuppliers.map((s) => (
                  <option key={s.id} value={s.nom || s.name}>{s.nom || s.name}</option>
                ))}
              </select>
            </div>

            <div className="font-mono font-bold text-[11px] bg-white border border-gray-400 px-2.5 py-0.5">
              Total Bons de Commande : {savedOrders.length} | Montant Net :{' '}
              {formatAmount(savedOrders.reduce((s, r) => s + r.totalTtc, 0))} DH
            </div>
          </div>

          <div className="bg-white border-2 border-gray-600 overflow-x-auto flex-1 shadow-sm">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[#0000ff] text-white">
                  <th className="border border-gray-400 px-2 py-1 text-center w-24">Action</th>
                  <th className="border border-gray-400 px-2 py-1 text-left">N° Commande</th>
                  <th className="border border-gray-400 px-2 py-1 text-left">Date Commande</th>
                  <th className="border border-gray-400 px-2 py-1 text-left">Date Livraison</th>
                  <th className="border border-gray-400 px-2 py-1 text-left">Fournisseur</th>
                  <th className="border border-gray-400 px-2 py-1 text-left">Dépositaire</th>
                  <th className="border border-gray-400 px-2 py-1 text-right">Lignes</th>
                  <th className="border border-gray-400 px-2 py-1 text-right">Total HT</th>
                  <th className="border border-gray-400 px-2 py-1 text-right">Total TTC</th>
                </tr>
              </thead>
              <tbody>
                {savedOrders.map((ord, i) => (
                  <tr
                    key={ord.id}
                    onClick={() => {
                      setCurrentIdx(i)
                      loadOrderIntoForm(ord)
                      setShowConsultations(false)
                    }}
                    className="hover:bg-yellow-100 cursor-pointer border-b border-gray-300"
                  >
                    <td className="border border-gray-300 px-2 py-1 text-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          loadOrderIntoForm(ord)
                          setShowConsultations(false)
                        }}
                        className="bg-[#d4d0c8] hover:bg-white border border-black px-1.5 py-0.5 font-bold text-[10px]"
                      >
                        Ouvrir
                      </button>
                    </td>
                    <td className="border border-gray-300 px-2 py-1 font-bold bg-[#ffffcc] text-blue-950">
                      {ord.cmdNumber}
                    </td>
                    <td className="border border-gray-300 px-2 py-1">{ord.date}</td>
                    <td className="border border-gray-300 px-2 py-1">{ord.dateLivraison || '-'}</td>
                    <td className="border border-gray-300 px-2 py-1 font-bold">{ord.fournisseur}</td>
                    <td className="border border-gray-300 px-2 py-1">{ord.depositaire}</td>
                    <td className="border border-gray-300 px-2 py-1 text-right font-bold">
                      {ord.lines.length}
                    </td>
                    <td className="border border-gray-300 px-2 py-1 text-right">
                      {formatAmount(ord.totalHt)} DH
                    </td>
                    <td className="border border-gray-300 px-2 py-1 text-right font-bold text-blue-900">
                      {formatAmount(ord.totalTtc)} DH
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* نموذج MS Access الكلاسيكي (Master Details + Subform Table + Emballages Dépositaire) */
        <div className="flex-1 flex flex-col justify-between overflow-hidden">
          {/* أ. ترويسة النموذج Details */}
          <div className="p-2 bg-[#c0c0c0] border-b-2 border-white grid grid-cols-12 gap-2 items-center shrink-0">
            {/* العمود 1: المورد ورقم الطلب والتاريخ */}
            <div className="col-span-12 md:col-span-4 space-y-1.5 md:border-r-2 border-gray-500 pr-3">
              <div className="flex items-center justify-between">
                <label className="font-bold text-black">Fournisseurs :</label>
                <select
                  value={resolveDisplaySupplier(fournisseur)}
                  onChange={(e) => setFournisseur(e.target.value)}
                  className="bg-white border border-black h-[22px] px-1 font-bold text-xs w-[180px]"
                >
                  {(() => {
                    const displaySup = resolveDisplaySupplier(fournisseur)
                    const exists = purchaseSuppliers.some((s) => s.nom === displaySup || s.name === displaySup)
                    return displaySup && !exists ? <option value={displaySup}>⚠️ {displaySup}</option> : null
                  })()}
                  {purchaseSuppliers.map((s) => (
                    <option key={s.id} value={s.nom || s.name}>{s.nom || s.name}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between">
                <label className="font-bold text-black">N° Commande :</label>
                <input
                  type="text"
                  value={cmdNumber}
                  onChange={(e) => setCmdNumber(e.target.value)}
                  className="bg-[#ffffcc] border border-black h-[22px] px-1 font-bold font-mono text-black text-xs w-[180px]"
                />
              </div>
            </div>

            {/* العمود 2: التاريخ وتاريخ التسليم والوكالة / المستودع */}
            <div className="col-span-12 md:col-span-4 space-y-1.5 md:border-r-2 border-gray-500 pr-3">
              <div className="flex items-center justify-between">
                <label className="font-bold text-black">Date de Commande :</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="bg-white border border-black h-[22px] px-1 font-bold text-xs w-[170px]"
                />
              </div>

              <div className="flex items-center justify-between">
                <label className="font-bold text-black">Date de Livraison :</label>
                <input
                  type="date"
                  value={dateLivraison}
                  onChange={(e) => setDateLivraison(e.target.value)}
                  className="bg-white border border-black h-[22px] px-1 font-bold text-xs w-[170px]"
                />
              </div>
            </div>

            {/* العمود 3: Dépositaire وخيارات الطباعة والفلاتر */}
            <div className="col-span-12 md:col-span-4 space-y-1.5 pl-2">
              <div className="flex items-center justify-between">
                <label className="font-bold text-black">Dépositaire :</label>
                <input
                  type="text"
                  value={depositaire}
                  onChange={(e) => setDepositaire(e.target.value)}
                  className="bg-white border border-black h-[22px] px-1 font-bold text-xs w-[160px]"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1 font-bold text-black cursor-pointer text-[11px]">
                    <input
                      type="checkbox"
                      checked={impDirect}
                      onChange={(e) => setImpDirect(e.target.checked)}
                      className="border border-black"
                    />
                    <span>IMP Direct</span>
                  </label>

                  <label className="flex items-center gap-1 font-bold text-black cursor-pointer text-[11px]">
                    <input
                      type="checkbox"
                      checked={sPrix}
                      onChange={(e) => setSPrix(e.target.checked)}
                      className="border border-black"
                    />
                    <span>S.Prix</span>
                  </label>
                </div>

                {/* زر الفلترة السريعة: فقط السلع المطلوبة */}
                <button
                  type="button"
                  onClick={() => setFilterOnlyOrdered(!filterOnlyOrdered)}
                  className={`px-2 py-0.5 text-[10px] font-bold border border-black ${
                    filterOnlyOrdered ? 'bg-amber-300 text-black' : 'bg-white text-gray-700 hover:bg-gray-100'
                  }`}
                  title={
                    isAr
                      ? 'عرض فقط السلع ذات الكمية الأكبر من 0'
                      : 'Afficher uniquement les articles avec Qté > 0'
                  }
                >
                  Qté &gt; 0 ({totals.orderedCount})
                </button>
              </div>
            </div>
          </div>

          {/* ب. جدول السلع والمواد المطلوبة (Subform Table) - أقصى مساحة ممكنة */}
          <div className="flex-1 min-h-[360px] flex flex-col justify-between bg-white border-2 border-gray-600 mx-1 my-1 overflow-hidden shadow-xs">
            {/* شريط البحث الداخلي */}
            <div className="bg-[#e4e4e4] px-2 py-1 border-b border-gray-400 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2">
                <Search className="w-3.5 h-3.5 text-blue-900" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Rechercher un article par code ou désignation..."
                  className="bg-white border border-gray-500 px-2 py-0.5 text-xs font-semibold w-72 outline-none"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="text-gray-500 hover:text-black font-bold text-xs"
                  >
                    ✕
                  </button>
                )}
              </div>

              <div className="text-[11px] font-mono text-gray-700">
                Articles affichés : <span className="font-bold text-blue-950">{displayedLines.length}</span> sur{' '}
                {lines.length}
              </div>
            </div>

            {/* جسم الجدول القابل للتمرير بالكامل */}
            <div className="flex-1 overflow-y-auto overflow-x-auto">
              <table className="w-full border-collapse text-xs select-none">
                <thead className="bg-[#0000ff] text-white sticky top-0 z-10 font-bold">
                  <tr>
                    <th className="border border-gray-400 px-1 py-1 text-center w-8">*</th>
                    <th className="border border-gray-400 px-1.5 py-1 text-left w-24">Famille</th>
                    <th className="border border-gray-400 px-1.5 py-1 text-left w-28">Type Produit</th>
                    <th className="border border-gray-400 px-1.5 py-1 text-left w-20">Article (Ref)</th>
                    <th className="border border-gray-400 px-2 py-1 text-left">Désignation</th>
                    <th className="border border-gray-400 px-1 py-1 text-center w-20" title="Nombre Unités par Casier">
                      UV / Casier
                    </th>
                    <th className="border border-gray-400 px-1 py-1 text-center w-20" title="Nombre Casiers par Palette">
                      Casier / Pal
                    </th>
                    <th className="border border-gray-400 px-1.5 py-1 text-center w-28 bg-[#ffff00] text-black">
                      Qté Caisses/Packs
                    </th>
                    <th className="border border-gray-400 px-1.5 py-1 text-right w-24">Qté Unités</th>
                    <th className="border border-gray-400 px-1.5 py-1 text-right w-24">Palettes</th>
                    <th className="border border-gray-400 px-1.5 py-1 text-right w-20">P.U (DH)</th>
                    <th className="border border-gray-400 px-2 py-1 text-right w-24">Total HT</th>
                    <th className="border border-gray-400 px-2 py-1 text-right w-24">Total TTC</th>
                  </tr>
                </thead>
                <tbody>
                  {displayedLines.map((l, idx) => {
                    const originalIdx = lines.findIndex((orig) => orig.reference === l.reference)
                    const isActive = originalIdx === activeRowIdx
                    const hasQuantity = l.qtCarton > 0

                    return (
                      <tr
                        key={l.id}
                        onClick={() => setActiveRowIdx(originalIdx)}
                        className={`border-b border-gray-300 transition-colors ${
                          isActive
                            ? 'bg-sky-100 font-semibold'
                            : hasQuantity
                            ? 'bg-amber-50/70 hover:bg-yellow-100'
                            : 'hover:bg-gray-100'
                        }`}
                      >
                        {/* عمود مؤشر السجل الكلاسيكي */}
                        <td className="border border-gray-400 px-1 py-0.5 text-center bg-[#d4d0c8]">
                          {isActive ? (
                            <span className="text-black font-black text-xs">▶</span>
                          ) : (
                            <span className="text-gray-500 text-[10px]">{idx + 1}</span>
                          )}
                        </td>

                        {/* Famille */}
                        <td className="border border-gray-400 px-1.5 py-0.5 text-gray-700">{l.famille}</td>

                        {/* Type Produit */}
                        <td className="border border-gray-400 px-1.5 py-0.5 text-gray-700">{l.typeProduit}</td>

                        {/* Ref */}
                        <td className="border border-gray-400 px-1.5 py-0.5 font-bold font-mono text-sky-950 bg-[#f8fafc]">
                          {l.reference}
                        </td>

                        {/* Nom */}
                        <td className="border border-gray-400 px-2 py-0.5 font-bold text-black">{l.nom}</td>

                        {/* UV / Casier */}
                        <td className="border border-gray-400 px-1 py-0.5 text-center font-bold bg-[#f1f5f9]">
                          {l.uvCasier}
                        </td>

                        {/* Casier / Palette */}
                        <td className="border border-gray-400 px-1 py-0.5 text-center font-bold bg-[#f1f5f9]">
                          {l.casierPal}
                        </td>

                        {/* كمية الكراتين المطلوبة (خلية إدخال صفراء كلاسيكية) */}
                        <td className="border border-gray-400 p-0 bg-yellow-100">
                          <input
                            type="number"
                            min="0"
                            value={l.qtCarton || ''}
                            onChange={(e) => handleUpdateLineCarton(originalIdx, e.target.value)}
                            placeholder="0"
                            className="w-full text-center font-bold px-1 py-0.5 bg-[#ffff00] text-black outline-none font-mono text-xs focus:ring-1 focus:ring-blue-800"
                          />
                        </td>

                        {/* كمية الوحدات المحسوبة */}
                        <td className="border border-gray-400 px-1.5 py-0.5 text-right font-mono font-bold text-blue-900">
                          {l.qt > 0 ? l.qt.toLocaleString() : '-'}
                        </td>

                        {/* عدد الطبليات */}
                        <td className="border border-gray-400 px-1.5 py-0.5 text-right font-mono font-bold text-amber-900">
                          {l.palettes > 0 ? l.palettes.toFixed(2) : '-'}
                        </td>

                        {/* سعر الوحدة */}
                        <td className="border border-gray-400 p-0">
                          <input
                            type="number"
                            step="0.01"
                            value={l.pu || ''}
                            onChange={(e) => handleUpdateLinePu(originalIdx, e.target.value)}
                            className="w-full text-right font-bold px-1 py-0.5 bg-transparent text-black outline-none font-mono text-xs"
                          />
                        </td>

                        {/* Total HT */}
                        <td className="border border-gray-400 px-2 py-0.5 text-right font-mono">
                          {l.ht > 0 ? formatAmount(l.ht) : '-'}
                        </td>

                        {/* Total TTC */}
                        <td className="border border-gray-400 px-2 py-0.5 text-right font-mono font-bold text-blue-950">
                          {l.total > 0 ? formatAmount(l.total) : '-'}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* شريط التنقل الكلاسيكي أسفل الجدول ومجاميع السجلات */}
            <div className="bg-[#c0c0c0] border-t-2 border-white px-2 py-1 flex flex-wrap items-center justify-between text-xs font-bold select-none shrink-0">
              <div className="flex items-center gap-1 text-[11px]">
                <span className="font-bold text-black">Enr :</span>
                <button
                  type="button"
                  onClick={() => setActiveRowIdx(0)}
                  className="border border-gray-600 bg-[#d4d0c8] hover:bg-white active:bg-gray-300 px-1.5 py-0.5 text-[10px] font-bold"
                  title="Premier"
                >
                  |&lt;
                </button>
                <button
                  type="button"
                  onClick={() => setActiveRowIdx((prev) => Math.max(0, prev - 1))}
                  className="border border-gray-600 bg-[#d4d0c8] hover:bg-white active:bg-gray-300 px-1.5 py-0.5 text-[10px] font-bold"
                  title="Précédent"
                >
                  &lt;
                </button>
                <input
                  type="text"
                  readOnly
                  value={lines.length > 0 ? activeRowIdx + 1 : 0}
                  className="w-10 text-center px-0.5 border border-gray-600 bg-white font-bold h-5 text-xs text-black"
                />
                <button
                  type="button"
                  onClick={() => setActiveRowIdx((prev) => Math.min(lines.length - 1, prev + 1))}
                  className="border border-gray-600 bg-[#d4d0c8] hover:bg-white active:bg-gray-300 px-1.5 py-0.5 text-[10px] font-bold"
                  title="Suivant"
                >
                  &gt;
                </button>
                <button
                  type="button"
                  onClick={() => setActiveRowIdx(Math.max(0, lines.length - 1))}
                  className="border border-gray-600 bg-[#d4d0c8] hover:bg-white active:bg-gray-300 px-1.5 py-0.5 text-[10px] font-bold"
                  title="Dernier"
                >
                  &gt;|
                </button>
                <span className="ml-1 text-black font-normal">sur {lines.length} articles</span>
              </div>

              {/* مجاميع السلع بالصناديق والقطع والمبالغ */}
              <div className="flex items-center gap-3 font-bold text-black text-xs">
                <span>Total Caisses : <span className="font-mono text-blue-900">{totals.totalCartons}</span></span>
                <span>|</span>
                <span>Total Palettes : <span className="font-mono text-amber-800">{totals.totalPalettes}</span></span>
                <span>|</span>
                <span>Total HT : {formatAmount(totals.totalHt)} DH</span>
                <div className="bg-[#ffffcc] border border-black px-2 py-0.5 font-bold text-blue-950 shadow-sm">
                  Total TTC : {formatAmount(totals.totalTtc)} DH
                </div>
              </div>
            </div>
          </div>

          {/* ج. قسم تتبع الصناديق والطبليات (Besoin en Casiers & Palettes - لا تنسى الصناديق) */}
          <div className="mx-1 mt-1 bg-[#d4d0c8] border-2 border-white border-r-gray-700 border-b-gray-700 px-3 py-1.5 flex flex-wrap items-center justify-between gap-3 select-none shadow-xs shrink-0">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5 font-bold text-[#000080]">
                <Package className="w-4 h-4 text-amber-800" />
                <span className="text-xs">
                  {isAr
                    ? 'تتبع الصناديق والطبليات (Besoin en Casiers & Palettes) :'
                    : 'Suivi des Casiers & Palettes :'}
                </span>
              </div>

              {/* شبكة الصناديق الكلاسيكية المطابقة لقالب إكسل دانون الرسمي */}
              <div className="inline-grid grid-cols-[68px_68px_72px_76px_76px_60px_84px] items-center gap-x-2 gap-y-1">
                {/* أسماء الصناديق */}
                <div className="text-center text-[10px] font-bold text-[#000080]" title="Code 272819">Tetra Bas</div>
                <div className="text-center text-[10px] font-bold text-[#000080]" title="Code 293311">Tetra Haut</div>
                <div className="text-center text-[10px] font-bold text-[#000080]" title="Code 293335">Casier Lait</div>
                <div className="text-center text-[10px] font-bold text-[#000080]" title="Code 293320">Casier Bleu</div>
                <div className="text-center text-[10px] font-bold text-[#000080]" title="Code 293330">Caisse Bleu</div>
                <div className="text-center text-[10px] font-bold text-[#000080]">Carton</div>
                <div className="text-center text-[10px] font-bold text-emerald-900">Total Palettes</div>

                {/* حقول الإدخال الصفراء الكلاسيكية */}
                <div className="flex justify-center">
                  <input
                    type="number"
                    min="0"
                    value={emballages.tetraBas || ''}
                    onChange={(e) => setEmballages({ ...emballages, tetraBas: parseInt(e.target.value) || 0 })}
                    className="bg-[#ffff00] border border-black h-[22px] w-[50px] text-center font-bold text-black text-xs outline-none"
                    placeholder="0"
                  />
                </div>
                <div className="flex justify-center">
                  <input
                    type="number"
                    min="0"
                    value={emballages.tetraHaut || ''}
                    onChange={(e) => setEmballages({ ...emballages, tetraHaut: parseInt(e.target.value) || 0 })}
                    className="bg-[#ffff00] border border-black h-[22px] w-[50px] text-center font-bold text-black text-xs outline-none"
                    placeholder="0"
                  />
                </div>
                <div className="flex justify-center">
                  <input
                    type="number"
                    min="0"
                    value={emballages.casierLait || ''}
                    onChange={(e) => setEmballages({ ...emballages, casierLait: parseInt(e.target.value) || 0 })}
                    className="bg-[#ffff00] border border-black h-[22px] w-[50px] text-center font-bold text-black text-xs outline-none"
                    placeholder="0"
                  />
                </div>
                <div className="flex justify-center">
                  <input
                    type="number"
                    min="0"
                    value={emballages.casierBleu || ''}
                    onChange={(e) => setEmballages({ ...emballages, casierBleu: parseInt(e.target.value) || 0 })}
                    className="bg-[#ffff00] border border-black h-[22px] w-[50px] text-center font-bold text-black text-xs outline-none"
                    placeholder="0"
                  />
                </div>
                <div className="flex justify-center">
                  <input
                    type="number"
                    min="0"
                    value={emballages.caisseBleuCiel || ''}
                    onChange={(e) => setEmballages({ ...emballages, caisseBleuCiel: parseInt(e.target.value) || 0 })}
                    className="bg-[#ffff00] border border-black h-[22px] w-[50px] text-center font-bold text-black text-xs outline-none"
                    placeholder="0"
                  />
                </div>
                <div className="flex justify-center">
                  <input
                    type="number"
                    min="0"
                    value={emballages.carton || ''}
                    onChange={(e) => setEmballages({ ...emballages, carton: parseInt(e.target.value) || 0 })}
                    className="bg-[#ffff00] border border-black h-[22px] w-[50px] text-center font-bold text-black text-xs outline-none"
                    placeholder="0"
                  />
                </div>
                <div className="flex justify-center">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={emballages.totalPalettes || ''}
                    onChange={(e) => setEmballages({ ...emballages, totalPalettes: parseFloat(e.target.value) || 0 })}
                    className="bg-emerald-100 border border-black h-[22px] w-[60px] text-center font-bold text-emerald-950 text-xs outline-none"
                    placeholder="0"
                  />
                </div>
              </div>
            </div>

            {/* زر الحساب التلقائي للصناديق وإجمالي الطلب */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleCalculerEmballages}
                className="bg-[#d4d0c8] hover:bg-[#e4e4e4] active:bg-[#c0c0c0] border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] active:border-t-[#404040] active:border-l-[#404040] active:border-r-white active:border-b-white px-3 py-1 font-bold text-black text-[11px] text-center leading-tight shadow flex items-center gap-1.5 cursor-pointer"
                title={
                  isAr
                    ? 'احتساب عدد الصناديق والطبليات المطلوبة آلياً من جدول المواد'
                    : 'Calculer automatiquement les casiers et palettes depuis le tableau des articles'
                }
              >
                <Layers className="w-4 h-4 text-blue-900" />
                <span>Calculer Emballage</span>
              </button>

              <div className="bg-white border border-gray-600 px-3 py-1 font-bold text-xs flex items-center gap-2">
                <span className="text-gray-700">Total Palettes :</span>
                <span className="text-amber-900 font-mono text-sm">{emballages.totalPalettes || totals.totalPalettes}</span>
                <span className="text-gray-400">|</span>
                <span className="text-emerald-800 font-mono">
                  {totals.totalCartons} Caisses ({totals.orderedCount} réf)
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. نافذة معاينة تقرير MS Access للطباعة (Report Preview Modal) */}
      {showPrintModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 select-none">
          <div className="w-full max-w-4xl max-h-[92vh] bg-white rounded shadow-2xl border-2 border-gray-700 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* عنوان التقرير */}
            <div className="bg-[#0000ff] text-white px-3 py-2 flex items-center justify-between font-bold text-xs">
              <div className="flex items-center gap-2">
                <Printer className="w-4 h-4 text-amber-300" />
                <span>État de Commande : Bon de Commande Dépositaire ({cmdNumber})</span>
              </div>
              <button
                type="button"
                onClick={() => setShowPrintModal(false)}
                className="w-4 h-4 bg-[#d4d0c8] text-black font-black text-xs flex items-center justify-center border border-white hover:bg-red-600 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* صفحة التقرير A4 الكلاسيكية */}
            <div className="p-6 overflow-y-auto flex-1 font-sans text-xs bg-gray-50">
              <div className="bg-white p-6 border border-gray-300 shadow-md">
                {/* Header */}
                <div className="border-b-2 border-black pb-3 mb-4 flex items-center justify-between">
                  <div>
                    <h1 className="text-xl font-black text-blue-950 tracking-wider">SALGES DISTRIBUTION</h1>
                    <p className="text-gray-600 text-[11px] font-semibold">
                      Dépositaire Agréé : <span className="font-bold text-black">{depositaire}</span>
                    </p>
                    <p className="text-gray-600 text-[11px]">
                      Fournisseur : <span className="font-bold text-black">{fournisseur}</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="border-2 border-black px-3 py-1 bg-yellow-50 inline-block text-center">
                      <span className="text-[10px] uppercase font-bold text-gray-700 block">Bon de Commande N°</span>
                      <span className="text-lg font-black font-mono text-blue-950">{cmdNumber}</span>
                    </div>
                    <p className="text-gray-700 font-bold mt-1 text-[11px]">Date : {date}</p>
                    {dateLivraison && (
                      <p className="text-gray-700 font-semibold text-[11px]">Livraison prévue : {dateLivraison}</p>
                    )}
                  </div>
                </div>

                {/* Articles Table */}
                <table className="w-full border-collapse border border-black text-xs mb-4">
                  <thead className="bg-[#0000ff] text-white font-bold">
                    <tr>
                      <th className="border border-black p-1 text-center w-8">#</th>
                      <th className="border border-black p-1 text-left w-20">Ref</th>
                      <th className="border border-black p-1 text-left">Désignation</th>
                      <th className="border border-black p-1 text-center w-16">UV/Casier</th>
                      <th className="border border-black p-1 text-center w-20">Qté Caisses</th>
                      <th className="border border-black p-1 text-right w-20">Qté Unités</th>
                      <th className="border border-black p-1 text-right w-16">Palettes</th>
                      <th className="border border-black p-1 text-right w-20">P.U (DH)</th>
                      <th className="border border-black p-1 text-right w-24">Total TTC</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines
                      .filter((l) => l.qtCarton > 0)
                      .map((l, i) => (
                        <tr key={l.id} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                          <td className="border border-gray-400 p-1 text-center font-mono">{i + 1}</td>
                          <td className="border border-gray-400 p-1 font-bold font-mono">{l.reference}</td>
                          <td className="border border-gray-400 p-1 font-semibold">{l.nom}</td>
                          <td className="border border-gray-400 p-1 text-center">{l.uvCasier}</td>
                          <td className="border border-gray-400 p-1 text-center font-bold bg-yellow-50">
                            {l.qtCarton}
                          </td>
                          <td className="border border-gray-400 p-1 text-right font-mono font-bold">
                            {l.qt.toLocaleString()}
                          </td>
                          <td className="border border-gray-400 p-1 text-right font-mono">
                            {l.palettes.toFixed(2)}
                          </td>
                          <td className="border border-gray-400 p-1 text-right font-mono">
                            {formatAmount(l.pu)}
                          </td>
                          <td className="border border-gray-400 p-1 text-right font-bold font-mono text-blue-900">
                            {formatAmount(l.total)} DH
                          </td>
                        </tr>
                      ))}
                  </tbody>
                  <tfoot className="bg-gray-100 font-bold border-t-2 border-black">
                    <tr>
                      <td colSpan={4} className="border border-black p-1.5 text-right font-black">
                        TOTAUX :
                      </td>
                      <td className="border border-black p-1.5 text-center font-mono text-blue-900 font-black">
                        {totals.totalCartons}
                      </td>
                      <td className="border border-black p-1.5 text-center font-mono text-gray-400">
                        -
                      </td>
                      <td className="border border-black p-1.5 text-right font-mono font-black text-amber-900">
                        {totals.totalPalettes}
                      </td>
                      <td className="border border-black p-1.5 text-right">-</td>
                      <td className="border border-black p-1.5 text-right font-black font-mono text-blue-950 text-sm">
                        {formatAmount(totals.totalTtc)} DH
                      </td>
                    </tr>
                  </tfoot>
                </table>

                {/* Emballage Summary */}
                <div className="border border-black p-3 bg-yellow-50/60 mb-6">
                  <h4 className="font-bold text-xs mb-2 text-blue-900 uppercase">
                    Besoin en Casiers et Palettes (Dépositaire Nador) :
                  </h4>
                  <div className="grid grid-cols-6 gap-2 text-center text-xs font-bold">
                    <div className="bg-white border border-gray-400 p-1.5">
                      <span className="text-[10px] text-gray-600 block">Tetra Bas</span>
                      <span className="text-sm font-mono text-blue-950">{emballages.tetraBas}</span>
                    </div>
                    <div className="bg-white border border-gray-400 p-1.5">
                      <span className="text-[10px] text-gray-600 block">Tetra Haut</span>
                      <span className="text-sm font-mono text-blue-950">{emballages.tetraHaut}</span>
                    </div>
                    <div className="bg-white border border-gray-400 p-1.5">
                      <span className="text-[10px] text-gray-600 block">Casier à Lait</span>
                      <span className="text-sm font-mono text-blue-950">{emballages.casierLait}</span>
                    </div>
                    <div className="bg-white border border-gray-400 p-1.5">
                      <span className="text-[10px] text-gray-600 block">Casier Bleu</span>
                      <span className="text-sm font-mono text-blue-950">{emballages.casierBleu}</span>
                    </div>
                    <div className="bg-white border border-gray-400 p-1.5">
                      <span className="text-[10px] text-gray-600 block">Cartons / Packs</span>
                      <span className="text-sm font-mono text-blue-950">{emballages.carton}</span>
                    </div>
                    <div className="bg-white border-2 border-emerald-700 p-1.5">
                      <span className="text-[10px] text-emerald-800 block">Total Palettes</span>
                      <span className="text-sm font-mono text-emerald-950 font-black">
                        {emballages.totalPalettes || totals.totalPalettes}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Dual Signatures */}
                <div className="grid grid-cols-2 gap-8 pt-4 border-t border-gray-400">
                  <div className="border border-gray-400 p-3 h-28 flex flex-col justify-between">
                    <span className="font-bold text-gray-700 text-xs">Signature Responsable Dépôt :</span>
                    <span className="text-[10px] text-gray-400 italic">Cachet & Signature</span>
                  </div>
                  <div className="border border-gray-400 p-3 h-28 flex flex-col justify-between">
                    <span className="font-bold text-gray-700 text-xs">Visa Commercial / Vendeur Usine :</span>
                    <span className="text-[10px] text-gray-400 italic">Signature & Date de Réception</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Bottom Actions */}
            <div className="bg-[#d4d0c8] border-t-2 border-white px-4 py-2 flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => window.print()}
                className="bg-[#d4d0c8] hover:bg-[#e4e4e4] border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] px-4 py-1.5 font-bold text-black text-xs flex items-center gap-1.5 shadow"
              >
                <Printer className="w-4 h-4 text-gray-800" />
                <span>Imprimer</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPrintModal(false)}
                className="bg-[#d4d0c8] hover:bg-[#e4e4e4] border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] px-4 py-1.5 font-bold text-black text-xs shadow"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function CommandesPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-center text-black font-sans bg-[#d4d0c8] h-full flex items-center justify-center">
          <div className="bg-white border-2 border-black p-4 shadow-lg font-bold">
            Chargement de la commande fournisseur...
          </div>
        </div>
      }
    >
      <CommandesContent />
    </Suspense>
  )
}
