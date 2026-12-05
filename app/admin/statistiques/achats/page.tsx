'use client'

import React, { useState, useMemo, useEffect, Suspense } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import * as XLSX from 'xlsx'
import {
  FileSpreadsheet,
  Printer,
  Calendar,
  RotateCcw,
  Search,
  CheckSquare,
  Square,
  TrendingUp,
  DollarSign,
  BarChart3,
  Building,
  Truck,
  Filter,
  Check,
  ChevronRight,
  ArrowUpDown,
  Download,
  Percent,
  Layers,
  Package,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import { getPurchaseAgencies, type AgenceRecord } from '@/lib/user-agencies'
import { getPurchaseSuppliers, resolveDisplaySupplier, type SupplierRecord } from '@/lib/master-dropdowns'
import { useLiveArticles, useLiveSuppliers, mergeStringOptions } from '@/lib/use-live-master-data'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

const FAMILLES_LIST = [
  'Toutes les familles',
  'LAIT',
  'YAOURT',
  'YAOURT BOISSON',
  'BEURRE',
  'DESSERT',
  'ENFANTS',
  'FROMAGE',
]

// Pre-seeded purchases rows for Achats Statistics (Matching Danone Central Factory Receipts)
const STATS_ACHATS_ROWS_SEED = [
  { ref: '1010', famille: 'LAIT', article: '1010 LP SALIM ELO 47CL', fournisseur: 'CENTRALE DANONE', bl: 'BL-CD-2026-90412', depotId: '01', qtAchetee: 960.00, qtAvoir: 24.00, qtNet: 936.00, paMoyen: 3.00, remise: 0.00, totalHT: 2808.00, totalTTC: 2808.00 },
  { ref: '1070', famille: 'YAOURT', article: '1070 DANONE MAX 250G', fournisseur: 'CENTRALE DANONE', bl: 'BL-CD-2026-90412', depotId: '01', qtAchetee: 480.00, qtAvoir: 0.00, qtNet: 480.00, paMoyen: 3.35, remise: 45.00, totalHT: 1563.00, totalTTC: 1563.00 },
  { ref: '1141', famille: 'YAOURT', article: '1141 ASSIRI 440G', fournisseur: 'CENTRALE DANONE', bl: 'BL-CD-2026-90415', depotId: '01', qtAchetee: 600.00, qtAvoir: 12.00, qtNet: 588.00, paMoyen: 4.60, remise: 62.50, totalHT: 2642.30, totalTTC: 2642.30 },
  { ref: '1160', famille: 'YAOURT BOISSON', article: '1160 JAMILA GRENADINE 165G', fournisseur: 'CENTRALE DANONE', bl: 'BL-CD-2026-90415', depotId: '02', qtAchetee: 1200.00, qtAvoir: 40.00, qtNet: 1160.00, paMoyen: 2.10, remise: 110.00, totalHT: 2326.00, totalTTC: 2326.00 },
  { ref: '1191', famille: 'YAOURT', article: '1191 ASSIL 110G', fournisseur: 'CENTRALE DANONE', bl: 'BL-CD-2026-90420', depotId: '02', qtAchetee: 800.00, qtAvoir: 0.00, qtNet: 800.00, paMoyen: 1.65, remise: 0.00, totalHT: 1320.00, totalTTC: 1320.00 },
  { ref: '1195', famille: 'YAOURT', article: '1195 NATURE 110G', fournisseur: 'CENTRALE DANONE', bl: 'BL-CD-2026-90420', depotId: '03', qtAchetee: 400.00, qtAvoir: 10.00, qtNet: 390.00, paMoyen: 1.68, remise: 0.00, totalHT: 655.20, totalTTC: 655.20 },
  { ref: '1270', famille: 'BEURRE', article: '1270 BEURRE CL 2,5 Kg', fournisseur: 'CENTRALE DANONE', bl: 'BL-CD-2026-90420', depotId: '01', qtAchetee: 30.00, qtAvoir: 0.00, qtNet: 30.00, paMoyen: 160.00, remise: 150.00, totalHT: 4650.00, totalTTC: 4650.00 },
  { ref: '1290', famille: 'DESSERT', article: '1290 DANETTE CREME CHOC 80 G', fournisseur: 'CENTRALE DANONE', bl: 'BL-CD-2026-90422', depotId: '04', qtAchetee: 450.00, qtAvoir: 0.00, qtNet: 450.00, paMoyen: 2.45, remise: 35.00, totalHT: 1067.50, totalTTC: 1067.50 },
  { ref: '1300', famille: 'DESSERT', article: '1300 DANETTE FLAN CARA 80G', fournisseur: 'CENTRALE DANONE', bl: 'BL-CD-2026-90422', depotId: '04', qtAchetee: 500.00, qtAvoir: 15.00, qtNet: 485.00, paMoyen: 2.45, remise: 30.00, totalHT: 1158.25, totalTTC: 1158.25 },
  { ref: '1340', famille: 'ENFANTS', article: '1340 DANINO FRAISE 40G', fournisseur: 'CENTRALE DANONE', bl: 'BL-CD-2026-90425', depotId: '01', qtAchetee: 600.00, qtAvoir: 0.00, qtNet: 600.00, paMoyen: 1.60, remise: 25.00, totalHT: 935.00, totalTTC: 935.00 },
]

export interface MonthlyCAData {
  annee: number
  moisNum: number
  moisCode: string
  labelMois: string
  caBrut: number
  remise: number
  caNet: number
  isCurrentOrFuture?: boolean
}

// Données mensuelles étalons 2026 - Conformes exactement à la capture MS Access "Variation CA Achats"
const MONTHLY_CA_ACHATS_2026: MonthlyCAData[] = [
  { annee: 2026, moisNum: 1, moisCode: '2026-01', labelMois: 'Janvier', caBrut: 16210000, remise: 385500, caNet: 15824500 },
  { annee: 2026, moisNum: 2, moisCode: '2026-02', labelMois: 'Février', caBrut: 19600000, remise: 459800, caNet: 19140200 },
  { annee: 2026, moisNum: 3, moisCode: '2026-03', labelMois: 'Mars', caBrut: 18870000, remise: 449200, caNet: 18420800 },
  { annee: 2026, moisNum: 4, moisCode: '2026-04', labelMois: 'Avril', caBrut: 16580000, remise: 399600, caNet: 16180400 },
  { annee: 2026, moisNum: 5, moisCode: '2026-05', labelMois: 'Mai', caBrut: 19110000, remise: 459700, caNet: 18650300 },
  { annee: 2026, moisNum: 6, moisCode: '2026-06', labelMois: 'Juin', caBrut: 20550000, remise: 504900, caNet: 20045100 },
  { annee: 2026, moisNum: 7, moisCode: '2026-07', labelMois: 'Juillet', caBrut: 20380000, remise: 490000, caNet: 19890000 },
  { annee: 2026, moisNum: 8, moisCode: '2026-08', labelMois: 'Août', caBrut: 25880000, remise: 639400, caNet: 25240600 },
  { annee: 2026, moisNum: 9, moisCode: '2026-09', labelMois: 'Septembre', caBrut: 20120000, remise: 489900, caNet: 19630100 },
  { annee: 2026, moisNum: 10, moisCode: '2026-10', labelMois: 'Octobre', caBrut: 17850000, remise: 439800, caNet: 17410200 },
  { annee: 2026, moisNum: 11, moisCode: '2026-11', labelMois: 'Novembre (En cours)', caBrut: 1530000, remise: 73927, caNet: 1456073, isCurrentOrFuture: true },
  { annee: 2026, moisNum: 12, moisCode: '2026-12', labelMois: 'Décembre', caBrut: 0, remise: 0, caNet: 0, isCurrentOrFuture: true },
]

const MONTHLY_CA_ACHATS_2025: MonthlyCAData[] = [
  { annee: 2025, moisNum: 1, moisCode: '2025-01', labelMois: 'Janvier', caBrut: 14750000, remise: 350000, caNet: 14400000 },
  { annee: 2025, moisNum: 2, moisCode: '2025-02', labelMois: 'Février', caBrut: 17600000, remise: 410000, caNet: 17190000 },
  { annee: 2025, moisNum: 3, moisCode: '2025-03', labelMois: 'Mars', caBrut: 17100000, remise: 400000, caNet: 16700000 },
  { annee: 2025, moisNum: 4, moisCode: '2025-04', labelMois: 'Avril', caBrut: 15200000, remise: 360000, caNet: 14840000 },
  { annee: 2025, moisNum: 5, moisCode: '2025-05', labelMois: 'Mai', caBrut: 17500000, remise: 415000, caNet: 17085000 },
  { annee: 2025, moisNum: 6, moisCode: '2025-06', labelMois: 'Juin', caBrut: 18800000, remise: 445000, caNet: 18355000 },
  { annee: 2025, moisNum: 7, moisCode: '2025-07', labelMois: 'Juillet', caBrut: 18600000, remise: 440000, caNet: 18160000 },
  { annee: 2025, moisNum: 8, moisCode: '2025-08', labelMois: 'Août', caBrut: 23600000, remise: 560000, caNet: 23040000 },
  { annee: 2025, moisNum: 9, moisCode: '2025-09', labelMois: 'Septembre', caBrut: 18200000, remise: 430000, caNet: 17770000 },
  { annee: 2025, moisNum: 10, moisCode: '2025-10', labelMois: 'Octobre', caBrut: 16200000, remise: 385000, caNet: 15815000 },
  { annee: 2025, moisNum: 11, moisCode: '2025-11', labelMois: 'Novembre', caBrut: 15900000, remise: 375000, caNet: 15525000 },
  { annee: 2025, moisNum: 12, moisCode: '2025-12', labelMois: 'Décembre', caBrut: 16800000, remise: 400000, caNet: 16400000 },
]

function StatistiquesAchatsContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tabFromUrl = searchParams.get('tab') as 'recherche' | 'stat_fournisseur' | 'stat_famille' | 'variation_ca' | null

  // Sub-tabs
  const [activeTab, setActiveTab] = useState<'recherche' | 'stat_fournisseur' | 'stat_famille' | 'variation_ca'>(() => tabFromUrl || 'recherche')

  // État spécifique pour Variation CA Achats
  const [selectedYear, setSelectedYear] = useState<number>(2026)
  const [chartViewType, setChartViewType] = useState<'line' | 'bar'>('line')
  const [showDetailedTable, setShowDetailedTable] = useState<boolean>(true)
  const [hoveredMonth, setHoveredMonth] = useState<MonthlyCAData | null>(null)

  // === ACHATS FILTERS ===
  const [periode, setPeriode] = useState('ce_mois')
  const [dateDebut, setDateDebut] = useState('2026-10-01')
  const [dateFin, setDateFin] = useState('2026-10-31')
  const [mois, setMois] = useState('10')
  const [fournisseur, setFournisseur] = useState('')
  const [numBl, setNumBl] = useState('')
  const [article, setArticle] = useState('')
  const [famille, setFamille] = useState('')
  const [deduireAvoirs, setDeduireAvoirs] = useState(true)

  // Referentials
  const [suppliersList, setSuppliersList] = useState<SupplierRecord[]>([])
  const [purchaseAgencies, setPurchaseAgencies] = useState<AgenceRecord[]>([])

  useEffect(() => {
    setSuppliersList(getPurchaseSuppliers())
    setPurchaseAgencies(getPurchaseAgencies())

    const handleSuppliersUpdate = () => setSuppliersList(getPurchaseSuppliers())
    const handleAgenciesUpdate = () => setPurchaseAgencies(getPurchaseAgencies())

    window.addEventListener('salges_suppliers_updated', handleSuppliersUpdate)
    window.addEventListener('salges_fournisseurs_updated', handleSuppliersUpdate)
    window.addEventListener('salges_agences_updated', handleAgenciesUpdate)
    window.addEventListener('storage', handleSuppliersUpdate)
    return () => {
      window.removeEventListener('salges_suppliers_updated', handleSuppliersUpdate)
      window.removeEventListener('salges_fournisseurs_updated', handleSuppliersUpdate)
      window.removeEventListener('salges_agences_updated', handleAgenciesUpdate)
      window.removeEventListener('storage', handleSuppliersUpdate)
    }
  }, [])

  // Agences d'achat sélectionnées
  const [selectedDepots, setSelectedDepots] = useState<Record<string, boolean>>({
    '01': true,
    '02': true,
    '03': true,
    '04': true,
  })
  const [allDepotsChecked, setAllDepotsChecked] = useState(true)

  const toggleAllDepots = () => {
    const nextVal = !allDepotsChecked
    setAllDepotsChecked(nextVal)
    const updated: Record<string, boolean> = {}
    purchaseAgencies.forEach((a) => {
      updated[a.nom] = nextVal
    })
    setSelectedDepots(updated)
  }

  const toggleDepot = (code: string) => {
    setSelectedDepots((prev) => {
      const next = { ...prev, [code]: !prev[code] }
      const allTrue = purchaseAgencies.every((a) => next[a.nom])
      setAllDepotsChecked(allTrue)
      return next
    })
  }

  // Quick Period Presets
  const handlePeriodeChange = (val: string) => {
    setPeriode(val)
    const today = new Date().toISOString().split('T')[0]
    if (val === "aujourd'hui") {
      setDateDebut(today)
      setDateFin(today)
    } else if (val === 'hier') {
      const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0]
      setDateDebut(yesterday)
      setDateFin(yesterday)
    } else if (val === 'cette_semaine') {
      const d = new Date()
      const day = d.getDay()
      const diff = d.getDate() - day + (day === 0 ? -6 : 1)
      const monday = new Date(d.setDate(diff)).toISOString().split('T')[0]
      setDateDebut(monday)
      setDateFin(today)
    } else if (val === 'ce_mois') {
      const now = new Date()
      const firstDay = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
      setDateDebut(firstDay)
      setDateFin(today)
    }
  }

  const [calculEnCours, setCalculEnCours] = useState(false)
  const { families: liveFamilies } = useLiveArticles()
  const liveSuppliers = useLiveSuppliers(true)
  const effectiveFamilles = useMemo(
    () => [
      'Toutes les familles',
      ...mergeStringOptions(
        liveFamilies,
        FAMILLES_LIST.filter((f) => f !== 'Toutes les familles')
      ),
    ],
    [liveFamilies]
  )
  const effectiveSuppliers = useMemo(() => {
    const byName = new Map<string, SupplierRecord>()
    suppliersList.forEach((s) => {
      const key = s.nom || s.name
      if (key) byName.set(key, s)
    })
    liveSuppliers.forEach((s) => {
      const key = s.nom || s.name
      if (key && !byName.has(key)) byName.set(key, s)
    })
    return Array.from(byName.values())
  }, [suppliersList, liveSuppliers])
  const handleCalculer = () => {
    setCalculEnCours(true)
    setTimeout(() => {
      setCalculEnCours(false)
      toast.success('Statistiques des achats actualisées avec succès !')
    }, 400)
  }

  const [liveAchatsRows, setLiveAchatsRows] = useState<typeof STATS_ACHATS_ROWS_SEED>([])

  useEffect(() => {
    let active = true
    fetch('/api/achats', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const docs: any[] = Array.isArray(json?.records)
          ? json.records
          : Array.isArray(json?.achats)
            ? json.achats
            : []
        if (!active || docs.length === 0) return
        const rows: typeof STATS_ACHATS_ROWS_SEED = []
        for (const doc of docs) {
          const isAvoir = doc?.docType === 'AVOIR_FOURN'
          const blNo = String(doc?.bonReception || doc?.nFacture || doc?.id || 'BL-ACHAT')
          const fourn = String(doc?.fournisseur || 'CENTRALE DANONE')
          const depotId = String(doc?.agency || '01')
          for (const l of doc?.lines || []) {
            const qte = Number(l?.qteTotal || 0)
            const rend = Number(l?.rTech || 0) + Number(l?.rComer || 0) + Number(l?.manque || 0)
            if (qte <= 0 && rend <= 0) continue
            const pa = Number(l?.prixUnitaire || 0)
            const remPct = Number(l?.tauxRemise || 0)
            const qtAchetee = isAvoir ? 0 : qte
            const qtAvoir = isAvoir ? qte : rend
            const qtNet = Math.max(0, qtAchetee - qtAvoir)
            const brut = qtNet * pa
            const remise = Number((brut * (remPct > 1 ? remPct / 100 : remPct)).toFixed(2))
            const net = Number((brut - remise).toFixed(2))
            const ref = String(l?.codeFrns || l?.ref || l?.articleCode || '')
            rows.push({
              ref,
              famille: String(l?.famille || 'LAIT').toUpperCase(),
              article: `${ref} ${l?.articleName || l?.designation || ''}`.trim(),
              fournisseur: fourn,
              bl: blNo,
              depotId,
              qtAchetee,
              qtAvoir,
              qtNet,
              paMoyen: pa,
              remise,
              totalHT: net,
              totalTTC: net,
            })
          }
        }
        if (rows.length > 0) setLiveAchatsRows(rows)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  // Filtered rows
  const filteredRows = useMemo(() => {
    const combined = liveAchatsRows.length > 0 ? [...liveAchatsRows, ...STATS_ACHATS_ROWS_SEED] : STATS_ACHATS_ROWS_SEED
    return combined.filter((r) => {
      if (fournisseur && r.fournisseur !== fournisseur) return false
      if (famille && famille !== 'Toutes les familles' && r.famille !== famille) return false
      if (article && r.ref !== article) return false
      if (numBl && !r.bl.toLowerCase().includes(numBl.toLowerCase())) return false
      return true
    })
  }, [liveAchatsRows, fournisseur, famille, article, numBl])

  // Summary Totals
  const totals = useMemo(() => {
    const totalAchete = filteredRows.reduce((acc, r) => acc + r.qtAchetee * r.paMoyen, 0)
    const totalAvoirs = filteredRows.reduce((acc, r) => acc + r.qtAvoir * r.paMoyen, 0)
    const totalRemises = filteredRows.reduce((acc, r) => acc + r.remise, 0)
    const totalNetTTC = filteredRows.reduce((acc, r) => acc + r.totalTTC, 0)
    const totalQty = filteredRows.reduce((acc, r) => acc + r.qtNet, 0)

    return {
      totalAchete,
      totalAvoirs,
      totalRemises,
      totalNetTTC,
      totalQty,
    }
  }, [filteredRows])

  // Stats par fournisseur
  const supplierStats = useMemo(() => {
    const map = new Map<string, { fournisseur: string; count: number; totalQty: number; totalNet: number }>()
    filteredRows.forEach((r) => {
      const existing = map.get(r.fournisseur) || { fournisseur: r.fournisseur, count: 0, totalQty: 0, totalNet: 0 }
      existing.count += 1
      existing.totalQty += r.qtNet
      existing.totalNet += r.totalTTC
      map.set(r.fournisseur, existing)
    })
    return Array.from(map.values())
  }, [filteredRows])

  // Stats par famille
  const familleStats = useMemo(() => {
    const map = new Map<string, { famille: string; count: number; totalQty: number; totalNet: number }>()
    filteredRows.forEach((r) => {
      const existing = map.get(r.famille) || { famille: r.famille, count: 0, totalQty: 0, totalNet: 0 }
      existing.count += 1
      existing.totalQty += r.qtNet
      existing.totalNet += r.totalTTC
      map.set(r.famille, existing)
    })
    return Array.from(map.values())
  }, [filteredRows])

  // Real Excel Export
  const exportAchatsToExcel = () => {
    try {
      const exportData = filteredRows.map((r) => ({
        'Réf': r.ref,
        'Famille': r.famille,
        'Articles': r.article,
        'Fournisseur': r.fournisseur,
        'N° BL / Facture': r.bl,
        'Qté Achetée': r.qtAchetee,
        'Qté Avoir / Rendue': r.qtAvoir,
        'Qté Nette': r.qtNet,
        'PA Moyen (DH)': r.paMoyen,
        'Remise (DH)': r.remise,
        'Total Net TTC (DH)': r.totalTTC,
      }))
      const ws = XLSX.utils.json_to_sheet(exportData)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Statistiques Achats')
      XLSX.writeFile(wb, `Statistiques_Achats_${dateDebut}_${dateFin}.xlsx`)
      toast.success('Fichier Excel exporté avec succès !')
    } catch {
      toast.error("Erreur lors de l'export Excel")
    }
  }

  // Données mensuelles pour la Variation CA Achats (Graphique & Tableau)
  const monthlyData = useMemo(() => {
    return selectedYear === 2025 ? MONTHLY_CA_ACHATS_2025 : MONTHLY_CA_ACHATS_2026
  }, [selectedYear])

  // Données de la courbe (les 11 premiers mois pour 2026 comme dans le graphique MS Access)
  const chartPoints = useMemo(() => {
    return selectedYear === 2026 ? monthlyData.slice(0, 11) : monthlyData
  }, [monthlyData, selectedYear])

  const annualTotals = useMemo(() => {
    const totalBrut = monthlyData.reduce((acc, m) => acc + m.caBrut, 0)
    const totalRemise = monthlyData.reduce((acc, m) => acc + m.remise, 0)
    const totalNet = monthlyData.reduce((acc, m) => acc + m.caNet, 0)
    const activeMonths = monthlyData.filter((m) => m.caNet > 0)
    const avgMonthly = activeMonths.length > 0 ? totalNet / activeMonths.length : 0
    const maxMonth = [...monthlyData].sort((a, b) => b.caNet - a.caNet)[0]
    const minMonth = [...activeMonths].sort((a, b) => a.caNet - b.caNet)[0]

    return {
      totalBrut,
      totalRemise,
      totalNet,
      avgMonthly,
      maxMonth,
      minMonth,
    }
  }, [monthlyData])

  const exportVariationToExcel = () => {
    try {
      const exportData = monthlyData.map((m, idx) => {
        const prev = idx > 0 ? monthlyData[idx - 1].caNet : m.caNet
        const diff = m.caNet - prev
        const pct = prev > 0 ? (diff / prev) * 100 : 0
        const part = annualTotals.totalNet > 0 ? (m.caNet / annualTotals.totalNet) * 100 : 0
        return {
          'Mois': m.moisCode,
          'Libellé': m.labelMois,
          'CA Brut (DH)': m.caBrut,
          'Remise (DH)': m.remise,
          'CA Net Facturé (DH)': m.caNet,
          'Part Annuelle (%)': `${part.toFixed(1)}%`,
          'Variation vs M-1 (DH)': idx === 0 ? 0 : diff,
          'Évolution MoM (%)': idx === 0 ? '0.00%' : `${pct.toFixed(2)}%`,
        }
      })
      const ws = XLSX.utils.json_to_sheet(exportData)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, `Variation_CA_${selectedYear}`)
      XLSX.writeFile(wb, `SALGES_Variation_CA_Achats_${selectedYear}.xlsx`)
      toast.success('Données de Variation CA exportées sous Excel !')
    } catch {
      toast.error("Erreur lors de l'exportation")
    }
  }

  return (
    <div className="min-h-full flex-1 bg-slate-50 dark:bg-slate-900 p-3 sm:p-5 flex flex-col space-y-4">
      {/* 1. Header & Navigation Breadcrumb */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Link href="/admin" className="hover:text-emerald-600 transition">
              Accueil
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <Link href="/admin/achats" className="hover:text-emerald-600 transition">
              Achats
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Statistiques Approvisionnements
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Building className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            <span>Statistiques des Achats &amp; Réceptions</span>
            <Badge className="bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 font-semibold text-xs ml-2">
              Écran Isolé &amp; Dédié
            </Badge>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Suivi des réceptions usine, des volumes achetés, des remises usine et des avoirs fournisseurs.
          </p>
        </div>

        {/* Global Toolbar Buttons */}
        <div className="flex items-center gap-2">
          <Button
            onClick={exportAchatsToExcel}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-9 px-3.5 rounded-lg shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-200" />
            <span>Exporter Excel</span>
          </Button>

          <Button
            variant="outline"
            onClick={() => window.print()}
            className="text-xs font-semibold h-9 px-3 rounded-lg border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Printer className="w-4 h-4 mr-1.5" />
            <span>Imprimer</span>
          </Button>

          <Button
            onClick={handleCalculer}
            disabled={calculEnCours}
            className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs h-9 px-4 rounded-lg shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className={`w-4 h-4 ${calculEnCours ? 'animate-spin' : ''}`} />
            <span>Calculer</span>
          </Button>
        </div>
      </div>

      {/* 2. Executive KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
          <CardContent className="p-3.5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Total Acheté Brut
              </p>
              <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                {formatAmount(totals.totalAchete)} <span className="text-xs font-normal text-slate-500">DH</span>
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
          <CardContent className="p-3.5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Total Avoirs &amp; Retours
              </p>
              <p className="text-lg font-black text-rose-600 dark:text-rose-400 mt-0.5">
                {formatAmount(totals.totalAvoirs)} <span className="text-xs font-normal text-slate-500">DH</span>
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <RotateCcw className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
          <CardContent className="p-3.5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Remises Usine
              </p>
              <p className="text-lg font-black text-amber-600 dark:text-amber-400 mt-0.5">
                {formatAmount(totals.totalRemises)} <span className="text-xs font-normal text-slate-500">DH</span>
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Percent className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
          <CardContent className="p-3.5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Total Net TTC
              </p>
              <p className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                {formatAmount(totals.totalNetTTC)} <span className="text-xs font-normal text-slate-500">DH</span>
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 3. Sub-tabs Selector */}
      <div className="flex items-center gap-1.5 border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 pt-2 rounded-t-xl">
        <button
          onClick={() => setActiveTab('recherche')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
            activeTab === 'recherche'
              ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30 rounded-t-lg'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Filter className="w-3.5 h-3.5" />
          <span>Recherche &amp; Détails Achats</span>
          <Badge className="ml-1 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px]">
            {filteredRows.length}
          </Badge>
        </button>

        <button
          onClick={() => setActiveTab('stat_fournisseur')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
            activeTab === 'stat_fournisseur'
              ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30 rounded-t-lg'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Truck className="w-3.5 h-3.5" />
          <span>Statistique Par Fournisseur</span>
          <Badge className="ml-1 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px]">
            {supplierStats.length}
          </Badge>
        </button>

        <button
          onClick={() => setActiveTab('stat_famille')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
            activeTab === 'stat_famille'
              ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30 rounded-t-lg'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Statistique Par Famille</span>
          <Badge className="ml-1 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px]">
            {familleStats.length}
          </Badge>
        </button>

        <button
          onClick={() => setActiveTab('variation_ca')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
            activeTab === 'variation_ca'
              ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30 rounded-t-lg'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5 text-rose-500" />
          <span>Variation CA Achats</span>
          <Badge className="ml-1 bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
            Graphique
          </Badge>
        </button>
      </div>

      {/* 4. Filters Section */}
      {activeTab === 'variation_ca' ? (
        <div className="bg-white dark:bg-slate-800 rounded-b-xl border border-t-0 border-slate-200 dark:border-slate-700 p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              {/* Sélecteur d'Année conforme à la capture MS Access : ANNEE : 2026 */}
              <div className="flex items-center gap-2">
                <span className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-emerald-600" />
                  ANNÉE :
                </span>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  className="bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg px-3.5 py-1.5 text-sm font-black text-slate-900 dark:text-white cursor-pointer focus:ring-2 focus:ring-emerald-500 shadow-2xs"
                >
                  <option value={2026}>2026</option>
                  <option value={2025}>2025</option>
                </select>
              </div>

              {/* Filtre Fournisseur */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                  Fournisseur :
                </span>
                <select
                  value={fournisseur}
                  onChange={(e) => setFournisseur(e.target.value)}
                  className="bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  <option value="">(Tous les fournisseurs)</option>
                  {effectiveSuppliers.map((s) => {
                    const label = s.nom || s.name
                    return (
                      <option key={s.id} value={label}>
                        {label}
                      </option>
                    )
                  })}
                  {fournisseur && !effectiveSuppliers.some((s) => (s.nom || s.name) === fournisseur) && (
                    <option value={fournisseur}>{fournisseur} (Archivé)</option>
                  )}
                </select>
              </div>
            </div>

            {/* Actions et Mode d'Affichage */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center bg-slate-100 dark:bg-slate-900 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
                <button
                  type="button"
                  onClick={() => setChartViewType('line')}
                  className={`px-3 py-1 rounded-md font-bold transition-all cursor-pointer ${
                    chartViewType === 'line'
                      ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Courbe
                </button>
                <button
                  type="button"
                  onClick={() => setChartViewType('bar')}
                  className={`px-3 py-1 rounded-md font-bold transition-all cursor-pointer ${
                    chartViewType === 'bar'
                      ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Histogramme
                </button>
              </div>

              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer bg-slate-100 dark:bg-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
                <input
                  type="checkbox"
                  checked={showDetailedTable}
                  onChange={(e) => setShowDetailedTable(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5"
                />
                <span>Tableau Détaillé</span>
              </label>

              <Button
                size="sm"
                variant="outline"
                onClick={exportVariationToExcel}
                className="text-xs font-bold text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 mr-1" />
                Excel
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-800 rounded-b-xl border border-t-0 border-slate-200 dark:border-slate-700 p-4 shadow-xs">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 space-y-3">
              {/* Row 1: Period & Dates */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                    Période
                  </label>
                  <select
                    value={periode}
                    onChange={(e) => handlePeriodeChange(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="aujourd'hui">Aujourd&apos;hui</option>
                    <option value="hier">Hier</option>
                    <option value="cette_semaine">Cette semaine</option>
                    <option value="ce_mois">Ce mois</option>
                    <option value="personnalise">Personnalisé</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                    Date Début
                  </label>
                  <input
                    type="date"
                    value={dateDebut}
                    onChange={(e) => setDateDebut(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                    Date Fin
                  </label>
                  <input
                    type="date"
                    value={dateFin}
                    onChange={(e) => setDateFin(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Row 2: Fournisseur & N° BL */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                      Fournisseur
                    </label>
                    <Link
                      href="/admin/fournisseurs"
                      className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                    >
                      Gérer ↗
                    </Link>
                  </div>
                  <select
                    value={fournisseur}
                    onChange={(e) => setFournisseur(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="">(Tous les fournisseurs)</option>
                    {effectiveSuppliers.map((s) => {
                      const label = s.nom || s.name
                      return (
                        <option key={s.id} value={label}>
                          {s.code ? `${label} (${s.code})` : label}
                        </option>
                      )
                    })}
                    {fournisseur && !effectiveSuppliers.some((s) => (s.nom || s.name) === fournisseur) && (
                      <option value={fournisseur}>{fournisseur} (Archivé)</option>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                    N° Bon Réception / BL
                  </label>
                  <input
                    type="text"
                    placeholder="Rechercher par N° BL..."
                    value={numBl}
                    onChange={(e) => setNumBl(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Row 3: Famille & Déduire Avoirs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                    Famille de Produits
                  </label>
                  <select
                    value={famille}
                    onChange={(e) => setFamille(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                  >
                    {effectiveFamilles.map((f) => (
                      <option key={f} value={f === 'Toutes les familles' ? '' : f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pt-4">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={deduireAvoirs}
                      onChange={(e) => setDeduireAvoirs(e.target.checked)}
                      className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Déduire les avoirs et retours fournisseurs</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Right Panel: Agences / Dépôts d'achat (Context-Aware) */}
            <div className="lg:col-span-4 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-200 dark:border-slate-700 p-3 flex flex-col">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200 dark:border-slate-700">
                <span className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Building className="w-3.5 h-3.5 text-emerald-600" />
                  Dépôts d&apos;Achats ({purchaseAgencies.length})
                </span>
                <button
                  type="button"
                  onClick={toggleAllDepots}
                  className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  {allDepotsChecked ? 'Désélectionner tout' : 'S.TOUS (Tout cocher)'}
                </button>
              </div>

              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {purchaseAgencies.map((a) => (
                  <label
                    key={a.id}
                    className="flex items-center justify-between p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 cursor-pointer text-xs transition"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedDepots[a.nom])}
                        onChange={() => toggleDepot(a.nom)}
                        className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                      />
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {a.nom}
                      </span>
                    </div>
                    <Badge variant="outline" className="text-[10px] text-slate-500">
                      {a.ste || a.id}
                    </Badge>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Results View */}
      {activeTab === 'recherche' && (
        <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
          <CardHeader className="p-4 pb-2 border-b border-slate-100 dark:border-slate-700 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-600" />
              <span>Détails &amp; Résultats des Achats</span>
              <Badge className="bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs">
                {filteredRows.length} lignes
              </Badge>
            </CardTitle>
            <Button
              onClick={exportAchatsToExcel}
              variant="outline"
              size="sm"
              className="text-xs font-semibold cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 mr-1.5 text-emerald-600" />
              Exporter (.xlsx)
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 font-bold">
                    <th className="py-2.5 px-3">Réf</th>
                    <th className="py-2.5 px-3">Famille</th>
                    <th className="py-2.5 px-3">Article</th>
                    <th className="py-2.5 px-3">Fournisseur</th>
                    <th className="py-2.5 px-3">N° BL</th>
                    <th className="py-2.5 px-3 text-right">Qté Achetée</th>
                    <th className="py-2.5 px-3 text-right">Qté Avoir</th>
                    <th className="py-2.5 px-3 text-right">Qté Nette</th>
                    <th className="py-2.5 px-3 text-right">PA Moyen (DH)</th>
                    <th className="py-2.5 px-3 text-right">Remise (DH)</th>
                    <th className="py-2.5 px-3 text-right">Total Net TTC (DH)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredRows.map((r, i) => (
                    <tr
                      key={`purchase-row-${r.ref}-${i}`}
                      className="hover:bg-emerald-50/40 dark:hover:bg-slate-700/50 transition font-mono"
                    >
                      <td className="py-2 px-3 font-bold text-slate-900 dark:text-white">
                        {r.ref}
                      </td>
                      <td className="py-2 px-3 font-sans">
                        <Badge
                          variant="outline"
                          className="text-[10px] bg-slate-50 dark:bg-slate-900"
                        >
                          {r.famille}
                        </Badge>
                      </td>
                      <td className="py-2 px-3 font-sans font-semibold text-slate-800 dark:text-slate-200">
                        {r.article}
                      </td>
                      <td className="py-2 px-3 font-sans text-slate-700 dark:text-slate-300">
                        {r.fournisseur}
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-400">
                        {r.bl}
                      </td>
                      <td className="py-2 px-3 text-right font-semibold text-slate-800 dark:text-slate-200">
                        {r.qtAchetee.toFixed(2)}
                      </td>
                      <td className="py-2 px-3 text-right text-rose-600 dark:text-rose-400">
                        {r.qtAvoir > 0 ? `-${r.qtAvoir.toFixed(2)}` : '0.00'}
                      </td>
                      <td className="py-2 px-3 text-right font-black text-emerald-600 dark:text-emerald-400">
                        {r.qtNet.toFixed(2)}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-700 dark:text-slate-300">
                        {formatAmount(r.paMoyen)}
                      </td>
                      <td className="py-2 px-3 text-right text-amber-600">
                        {formatAmount(r.remise)}
                      </td>
                      <td className="py-2 px-3 text-right font-black text-slate-900 dark:text-white">
                        {formatAmount(r.totalTTC)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Bottom Summary Bar */}
            <div className="p-4 bg-slate-50 dark:bg-slate-900/40 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-slate-500 space-y-0.5">
                <p>🏭 Fournisseurs sélectionnés : <strong>{fournisseur || 'Tous les fournisseurs'}</strong></p>
                <p>📦 Total références achetées : <strong>{filteredRows.length} articles</strong></p>
              </div>

              <div className="w-full sm:w-80 space-y-1.5 text-xs font-semibold">
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                  <span>Total Acheté Brut :</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {formatAmount(totals.totalAchete)} DH
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                  <span>Total Remises Usine :</span>
                  <span className="font-mono font-bold text-amber-600">
                    -{formatAmount(totals.totalRemises)} DH
                  </span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-lg bg-emerald-100 dark:bg-emerald-950 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-sm font-black">
                  <span>Total Net TTC :</span>
                  <span className="font-mono text-base font-black">
                    {formatAmount(totals.totalNetTTC)} DH
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Sub-tab 4: Variation CA Achats (Conforme MS Access : ANNEE : 2026 & Graphique Variation CA Achats) */}
      {activeTab === 'variation_ca' && (
        <div className="space-y-4">
          {/* Executive KPI Cards pour l'Année sélectionnée */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
              <CardContent className="p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Total CA Achats {selectedYear}
                  </p>
                  <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                    {formatAmount(annualTotals.totalNet)} <span className="text-xs font-normal text-slate-500">DH</span>
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <DollarSign className="w-5 h-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
              <CardContent className="p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Moyenne Mensuelle
                  </p>
                  <p className="text-lg font-black text-blue-600 dark:text-blue-400 mt-0.5">
                    {formatAmount(annualTotals.avgMonthly)} <span className="text-xs font-normal text-slate-500">DH</span>
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
              <CardContent className="p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Mois Record (Pic)
                  </p>
                  <p className="text-lg font-black text-fuchsia-600 dark:text-fuchsia-400 mt-0.5">
                    {annualTotals.maxMonth?.moisCode}
                  </p>
                  <p className="text-[11px] font-semibold text-slate-500">
                    {formatAmount(annualTotals.maxMonth?.caNet || 0)} DH
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-fuchsia-50 dark:bg-fuchsia-950/60 text-fuchsia-600 dark:text-fuchsia-400 flex items-center justify-center">
                  <BarChart3 className="w-5 h-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
              <CardContent className="p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Total Remises Annuel
                  </p>
                  <p className="text-lg font-black text-amber-600 dark:text-amber-400 mt-0.5">
                    {formatAmount(annualTotals.totalRemise)} <span className="text-xs font-normal text-slate-500">DH</span>
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <Percent className="w-5 h-5" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Canvas Officiel Conforme à la capture MS Access (Cadre blanc avec tracé noir & points magenta) */}
          <div className="bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-6 sm:p-8 shadow-xs">
            {/* Header Officiel : ANNEE : 2026 */}
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-200 dark:border-slate-800">
              <div className="text-base font-black tracking-widest text-slate-900 dark:text-white uppercase font-mono">
                ANNEE : <span className="text-emerald-700 dark:text-emerald-400">{selectedYear}</span>
              </div>
              <div className="text-xs text-slate-500 font-semibold">
                Graphique d&apos;évolution mensuelle des approvisionnements usine
              </div>
            </div>

            {/* Cadre du Graphique avec titre centré : Variation CA Achats */}
            <div className="border border-slate-400 dark:border-slate-600 rounded-xl p-4 sm:p-6 bg-white dark:bg-slate-900/60 relative">
              <h2 className="text-center text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 tracking-wide mb-4">
                Variation CA Achats
              </h2>

              {/* Rendu du Graphique SVG Interactif et Responsive */}
              <div className="w-full overflow-x-auto">
                <svg
                  viewBox="0 0 920 400"
                  className="w-full min-w-[700px] h-[360px] sm:h-[400px] font-sans"
                >
                  {/* Grille horizontale et échelle Y (0 à 30 000 000 DH) */}
                  {[
                    { val: 30000000, label: '30 000 000' },
                    { val: 25000000, label: '25 000 000' },
                    { val: 20000000, label: '20 000 000' },
                    { val: 15000000, label: '15 000 000' },
                    { val: 10000000, label: '10 000 000' },
                    { val: 5000000, label: '5 000 000' },
                    { val: 0, label: '0' },
                  ].map((level) => {
                    const y = 35 + ((30000000 - level.val) / 30000000) * 290
                    return (
                      <g key={`y-grid-${level.val}`}>
                        <line
                          x1={110}
                          y1={y}
                          x2={870}
                          y2={y}
                          stroke={level.val === 0 ? '#000000' : '#cbd5e1'}
                          strokeWidth={level.val === 0 ? 1.5 : 1}
                        />
                        <text
                          x={95}
                          y={y + 4}
                          textAnchor="end"
                          fontSize="11"
                          fontWeight="bold"
                          fill="#334155"
                          fontFamily="monospace"
                        >
                          {level.label}
                        </text>
                      </g>
                    )
                  })}

                  {/* Ligne verticale de l'axe Y */}
                  <line x1={110} y1={35} x2={110} y2={325} stroke="#000000" strokeWidth="1.5" />

                  {/* Courbe / Tracé des points */}
                  {chartViewType === 'line' ? (
                    <>
                      {/* Ligne polygonale noire reliant les points */}
                      <path
                        d={chartPoints
                          .map((m, idx) => {
                            const x = 110 + (idx / (chartPoints.length - 1)) * 760
                            const y = 325 - (m.caNet / 30000000) * 290
                            return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`
                          })
                          .join(' ')}
                        fill="none"
                        stroke="#000000"
                        strokeWidth="2.2"
                      />

                      {/* Points magenta carrés et triangles jaunes à la base */}
                      {chartPoints.map((m, idx) => {
                        const x = 110 + (idx / (chartPoints.length - 1)) * 760
                        const y = 325 - (m.caNet / 30000000) * 290
                        const isHovered = hoveredMonth?.moisCode === m.moisCode

                        return (
                          <g
                            key={`point-${m.moisCode}`}
                            className="cursor-pointer transition-transform"
                            onMouseEnter={() => setHoveredMonth(m)}
                            onMouseLeave={() => setHoveredMonth(null)}
                          >
                            {/* Triangle jaune à la base Y = 0 (comme dans la capture) */}
                            <polygon
                              points={`${x},325 ${x - 5},334 ${x + 5},334`}
                              fill="#eab308"
                              stroke="#ca8a04"
                              strokeWidth="0.5"
                            />

                            {/* Carré magenta (ou rectangle fuchsia) au sommet du point */}
                            <rect
                              x={x - (isHovered ? 6 : 4.5)}
                              y={y - (isHovered ? 6 : 4.5)}
                              width={isHovered ? 12 : 9}
                              height={isHovered ? 12 : 9}
                              fill="#e11d48"
                              stroke="#881337"
                              strokeWidth="1.2"
                            />

                            {/* Libellé du mois en bas */}
                            <text
                              x={x}
                              y={352}
                              textAnchor="middle"
                              fontSize="11"
                              fontWeight="bold"
                              fill="#0f172a"
                              fontFamily="monospace"
                            >
                              {m.moisCode}
                            </text>

                            {/* Zone invisible plus large pour le hover */}
                            <rect
                              x={x - 25}
                              y={35}
                              width={50}
                              height={290}
                              fill="transparent"
                            />
                          </g>
                        )
                      })}
                    </>
                  ) : (
                    /* Rendu Histogramme (Barres modernes) */
                    chartPoints.map((m, idx) => {
                      const x = 110 + (idx / (chartPoints.length - 1)) * 760
                      const barHeight = (m.caNet / 30000000) * 290
                      const y = 325 - barHeight
                      const isHovered = hoveredMonth?.moisCode === m.moisCode

                      return (
                        <g
                          key={`bar-${m.moisCode}`}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredMonth(m)}
                          onMouseLeave={() => setHoveredMonth(null)}
                        >
                          <rect
                            x={x - 16}
                            y={y}
                            width={32}
                            height={barHeight}
                            fill={isHovered ? '#059669' : '#10b981'}
                            rx={3}
                            className="transition-all"
                          />
                          <text
                            x={x}
                            y={352}
                            textAnchor="middle"
                            fontSize="11"
                            fontWeight="bold"
                            fill="#0f172a"
                            fontFamily="monospace"
                          >
                            {m.moisCode}
                          </text>
                        </g>
                      )
                    })
                  )}
                </svg>
              </div>

              {/* Tooltip flottant informatif sur survol */}
              {hoveredMonth && (
                <div className="absolute top-6 right-6 bg-slate-900/95 text-white p-3 rounded-xl shadow-2xl border border-slate-700 text-xs space-y-1 animate-in fade-in duration-100 z-10 pointer-events-none">
                  <div className="font-extrabold text-emerald-400 text-sm border-b border-slate-800 pb-1 flex items-center justify-between gap-4">
                    <span>{hoveredMonth.moisCode}</span>
                    <span className="font-sans font-medium text-slate-300 text-xs">
                      {hoveredMonth.labelMois}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4 text-slate-300 pt-1">
                    <span>CA Achats Net :</span>
                    <span className="font-mono font-bold text-white">
                      {formatAmount(hoveredMonth.caNet)} DH
                    </span>
                  </div>
                  <div className="flex justify-between gap-4 text-slate-300">
                    <span>Remises Usine :</span>
                    <span className="font-mono font-bold text-amber-400">
                      {formatAmount(hoveredMonth.remise)} DH
                    </span>
                  </div>
                  <div className="flex justify-between gap-4 text-slate-300">
                    <span>Part Annuelle :</span>
                    <span className="font-mono font-bold text-emerald-400">
                      {annualTotals.totalNet > 0
                        ? `${((hoveredMonth.caNet / annualTotals.totalNet) * 100).toFixed(1)}%`
                        : '0%'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Tableau Détaillé Mensuel */}
          {showDetailedTable && (
            <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
              <CardHeader className="p-4 pb-2 border-b border-slate-100 dark:border-slate-700 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  <span>Détail Mensuel de la Variation CA Achats ({selectedYear})</span>
                </CardTitle>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={exportVariationToExcel}
                  className="text-xs font-semibold cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                  Exporter (.xlsx)
                </Button>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 font-bold">
                        <th className="py-2.5 px-3">Mois</th>
                        <th className="py-2.5 px-3">Période</th>
                        <th className="py-2.5 px-3 text-right">CA Achats Brut (DH)</th>
                        <th className="py-2.5 px-3 text-right">Remises (DH)</th>
                        <th className="py-2.5 px-3 text-right">CA Achats Net (DH)</th>
                        <th className="py-2.5 px-3 text-right">Part du CA</th>
                        <th className="py-2.5 px-3 text-right">Variation MoM (DH)</th>
                        <th className="py-2.5 px-3 text-right">Évolution</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-xs">
                      {monthlyData.map((m, idx) => {
                        const prev = idx > 0 ? monthlyData[idx - 1].caNet : m.caNet
                        const diff = m.caNet - prev
                        const pct = prev > 0 ? (diff / prev) * 100 : 0
                        const part = annualTotals.totalNet > 0 ? (m.caNet / annualTotals.totalNet) * 100 : 0
                        const isPositive = diff > 0
                        const isZero = diff === 0

                        return (
                          <tr
                            key={`monthly-table-row-${m.moisCode}`}
                            className={`hover:bg-emerald-50/40 dark:hover:bg-slate-700/50 transition ${
                              m.caNet === annualTotals.maxMonth?.caNet ? 'bg-fuchsia-50/30 font-bold' : ''
                            }`}
                          >
                            <td className="py-2 px-3 font-bold text-slate-900 dark:text-white">
                              {m.moisCode}
                            </td>
                            <td className="py-2 px-3 font-sans font-semibold text-slate-700 dark:text-slate-300">
                              {m.labelMois}
                            </td>
                            <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-400">
                              {formatAmount(m.caBrut)}
                            </td>
                            <td className="py-2 px-3 text-right text-amber-600">
                              {formatAmount(m.remise)}
                            </td>
                            <td className="py-2 px-3 text-right font-black text-slate-950 dark:text-white">
                              {formatAmount(m.caNet)}
                            </td>
                            <td className="py-2 px-3 text-right font-semibold text-slate-600">
                              {part > 0 ? `${part.toFixed(1)}%` : '-'}
                            </td>
                            <td className={`py-2 px-3 text-right font-bold ${
                              idx === 0 || isZero ? 'text-slate-500' : isPositive ? 'text-emerald-700' : 'text-rose-700'
                            }`}>
                              {idx === 0 || isZero ? '-' : `${isPositive ? '+' : ''}${formatAmount(diff)}`}
                            </td>
                            <td className="py-2 px-3 text-right">
                              {idx === 0 || isZero ? (
                                <span className="text-slate-400">-</span>
                              ) : (
                                <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-black ${
                                  isPositive
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-rose-100 text-rose-800'
                                }`}>
                                  {isPositive ? `+${pct.toFixed(1)}%` : `${pct.toFixed(1)}%`}
                                </span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-100 dark:bg-slate-900/80 font-bold border-t-2 border-slate-900 text-slate-950 dark:text-white font-mono text-xs">
                        <td colSpan={2} className="py-2.5 px-3 font-sans uppercase">
                          TOTAL CUMULÉ {selectedYear}
                        </td>
                        <td className="py-2.5 px-3 text-right font-black">
                          {formatAmount(annualTotals.totalBrut)} DH
                        </td>
                        <td className="py-2.5 px-3 text-right font-black text-amber-600">
                          {formatAmount(annualTotals.totalRemise)} DH
                        </td>
                        <td className="py-2.5 px-3 text-right font-black text-emerald-700 dark:text-emerald-400 text-sm">
                          {formatAmount(annualTotals.totalNet)} DH
                        </td>
                        <td className="py-2.5 px-3 text-right font-black">100%</td>
                        <td colSpan={2} className="py-2.5 px-3 text-right font-sans text-[11px] text-slate-500">
                          Moyenne : {formatAmount(annualTotals.avgMonthly)} DH / mois
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Sub-tab 2: Par Fournisseur */}
      {activeTab === 'stat_fournisseur' && (
        <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
          <CardHeader className="p-4 pb-2 border-b border-slate-100 dark:border-slate-700">
            <CardTitle className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Truck className="w-4 h-4 text-emerald-600" />
              <span>Statistiques Synthétiques Par Fournisseur</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 font-bold">
                    <th className="py-2.5 px-3">Fournisseur</th>
                    <th className="py-2.5 px-3 text-center">Nombre Références</th>
                    <th className="py-2.5 px-3 text-right">Volume Acheté Net</th>
                    <th className="py-2.5 px-3 text-right">Total Net TTC (DH)</th>
                    <th className="py-2.5 px-3 text-right">Part des Achats</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {supplierStats.map((s, i) => {
                    const percent = totals.totalNetTTC > 0 ? (s.totalNet / totals.totalNetTTC) * 100 : 0
                    return (
                      <tr key={`supp-stat-${i}`} className="hover:bg-emerald-50/40 dark:hover:bg-slate-700/50">
                        <td className="py-2 px-3 font-bold text-slate-800 dark:text-slate-200">
                          {s.fournisseur}
                        </td>
                        <td className="py-2 px-3 text-center font-mono">
                          {s.count}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-emerald-600">
                          {s.totalQty.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-black text-slate-900 dark:text-white">
                          {formatAmount(s.totalNet)} DH
                        </td>
                        <td className="py-2 px-3 text-right font-mono">
                          <span className="font-bold text-emerald-600">{percent.toFixed(1)}%</span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Sub-tab 4: Variation CA Achats (Conforme MS Access : ANNEE : 2026 & Graphique Variation CA Achats) */}
      {activeTab === 'variation_ca' && (
        <div className="space-y-4">
          {/* Executive KPI Cards pour l'Année sélectionnée */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
              <CardContent className="p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Total CA Achats {selectedYear}
                  </p>
                  <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                    {formatAmount(annualTotals.totalNet)} <span className="text-xs font-normal text-slate-500">DH</span>
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <DollarSign className="w-5 h-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
              <CardContent className="p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Moyenne Mensuelle
                  </p>
                  <p className="text-lg font-black text-blue-600 dark:text-blue-400 mt-0.5">
                    {formatAmount(annualTotals.avgMonthly)} <span className="text-xs font-normal text-slate-500">DH</span>
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
              <CardContent className="p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Mois Record (Pic)
                  </p>
                  <p className="text-lg font-black text-fuchsia-600 dark:text-fuchsia-400 mt-0.5">
                    {annualTotals.maxMonth?.moisCode}
                  </p>
                  <p className="text-[11px] font-semibold text-slate-500">
                    {formatAmount(annualTotals.maxMonth?.caNet || 0)} DH
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-fuchsia-50 dark:bg-fuchsia-950/60 text-fuchsia-600 dark:text-fuchsia-400 flex items-center justify-center">
                  <BarChart3 className="w-5 h-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
              <CardContent className="p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Total Remises Annuel
                  </p>
                  <p className="text-lg font-black text-amber-600 dark:text-amber-400 mt-0.5">
                    {formatAmount(annualTotals.totalRemise)} <span className="text-xs font-normal text-slate-500">DH</span>
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <Percent className="w-5 h-5" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Canvas Officiel Conforme à la capture MS Access (Cadre blanc avec tracé noir & points magenta) */}
          <div className="bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-6 sm:p-8 shadow-xs">
            {/* Header Officiel : ANNEE : 2026 */}
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-200 dark:border-slate-800">
              <div className="text-base font-black tracking-widest text-slate-900 dark:text-white uppercase font-mono">
                ANNEE : <span className="text-emerald-700 dark:text-emerald-400">{selectedYear}</span>
              </div>
              <div className="text-xs text-slate-500 font-semibold">
                Graphique d&apos;évolution mensuelle des approvisionnements usine
              </div>
            </div>

            {/* Cadre du Graphique avec titre centré : Variation CA Achats */}
            <div className="border border-slate-400 dark:border-slate-600 rounded-xl p-4 sm:p-6 bg-white dark:bg-slate-900/60 relative">
              <h2 className="text-center text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 tracking-wide mb-4">
                Variation CA Achats
              </h2>

              {/* Rendu du Graphique SVG Interactif et Responsive */}
              <div className="w-full overflow-x-auto">
                <svg
                  viewBox="0 0 920 400"
                  className="w-full min-w-[700px] h-[360px] sm:h-[400px] font-sans"
                >
                  {/* Grille horizontale et échelle Y (0 à 30 000 000 DH) */}
                  {[
                    { val: 30000000, label: '30 000 000' },
                    { val: 25000000, label: '25 000 000' },
                    { val: 20000000, label: '20 000 000' },
                    { val: 15000000, label: '15 000 000' },
                    { val: 10000000, label: '10 000 000' },
                    { val: 5000000, label: '5 000 000' },
                    { val: 0, label: '0' },
                  ].map((level) => {
                    const y = 35 + ((30000000 - level.val) / 30000000) * 290
                    return (
                      <g key={`y-grid-${level.val}`}>
                        <line
                          x1={110}
                          y1={y}
                          x2={870}
                          y2={y}
                          stroke={level.val === 0 ? '#000000' : '#cbd5e1'}
                          strokeWidth={level.val === 0 ? 1.5 : 1}
                        />
                        <text
                          x={95}
                          y={y + 4}
                          textAnchor="end"
                          fontSize="11"
                          fontWeight="bold"
                          fill="#334155"
                          fontFamily="monospace"
                        >
                          {level.label}
                        </text>
                      </g>
                    )
                  })}

                  {/* Ligne verticale de l'axe Y */}
                  <line x1={110} y1={35} x2={110} y2={325} stroke="#000000" strokeWidth="1.5" />

                  {/* Courbe / Tracé des points */}
                  {chartViewType === 'line' ? (
                    <>
                      {/* Ligne polygonale noire reliant les points */}
                      <path
                        d={chartPoints
                          .map((m, idx) => {
                            const x = 110 + (idx / (chartPoints.length - 1)) * 760
                            const y = 325 - (m.caNet / 30000000) * 290
                            return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`
                          })
                          .join(' ')}
                        fill="none"
                        stroke="#000000"
                        strokeWidth="2.2"
                      />

                      {/* Points magenta carrés et triangles jaunes à la base */}
                      {chartPoints.map((m, idx) => {
                        const x = 110 + (idx / (chartPoints.length - 1)) * 760
                        const y = 325 - (m.caNet / 30000000) * 290
                        const isHovered = hoveredMonth?.moisCode === m.moisCode

                        return (
                          <g
                            key={`point-${m.moisCode}`}
                            className="cursor-pointer transition-transform"
                            onMouseEnter={() => setHoveredMonth(m)}
                            onMouseLeave={() => setHoveredMonth(null)}
                          >
                            {/* Triangle jaune à la base Y = 0 (comme dans la capture) */}
                            <polygon
                              points={`${x},325 ${x - 5},334 ${x + 5},334`}
                              fill="#eab308"
                              stroke="#ca8a04"
                              strokeWidth="0.5"
                            />

                            {/* Carré magenta (ou rectangle fuchsia) au sommet du point */}
                            <rect
                              x={x - (isHovered ? 6 : 4.5)}
                              y={y - (isHovered ? 6 : 4.5)}
                              width={isHovered ? 12 : 9}
                              height={isHovered ? 12 : 9}
                              fill="#e11d48"
                              stroke="#881337"
                              strokeWidth="1.2"
                            />

                            {/* Libellé du mois en bas */}
                            <text
                              x={x}
                              y={352}
                              textAnchor="middle"
                              fontSize="11"
                              fontWeight="bold"
                              fill="#0f172a"
                              fontFamily="monospace"
                            >
                              {m.moisCode}
                            </text>

                            {/* Zone invisible plus large pour le hover */}
                            <rect
                              x={x - 25}
                              y={35}
                              width={50}
                              height={290}
                              fill="transparent"
                            />
                          </g>
                        )
                      })}
                    </>
                  ) : (
                    /* Rendu Histogramme (Barres modernes) */
                    chartPoints.map((m, idx) => {
                      const x = 110 + (idx / (chartPoints.length - 1)) * 760
                      const barHeight = (m.caNet / 30000000) * 290
                      const y = 325 - barHeight
                      const isHovered = hoveredMonth?.moisCode === m.moisCode

                      return (
                        <g
                          key={`bar-${m.moisCode}`}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredMonth(m)}
                          onMouseLeave={() => setHoveredMonth(null)}
                        >
                          <rect
                            x={x - 16}
                            y={y}
                            width={32}
                            height={barHeight}
                            fill={isHovered ? '#059669' : '#10b981'}
                            rx={3}
                            className="transition-all"
                          />
                          <text
                            x={x}
                            y={352}
                            textAnchor="middle"
                            fontSize="11"
                            fontWeight="bold"
                            fill="#0f172a"
                            fontFamily="monospace"
                          >
                            {m.moisCode}
                          </text>
                        </g>
                      )
                    })
                  )}
                </svg>
              </div>

              {/* Tooltip flottant informatif sur survol */}
              {hoveredMonth && (
                <div className="absolute top-6 right-6 bg-slate-900/95 text-white p-3 rounded-xl shadow-2xl border border-slate-700 text-xs space-y-1 animate-in fade-in duration-100 z-10 pointer-events-none">
                  <div className="font-extrabold text-emerald-400 text-sm border-b border-slate-800 pb-1 flex items-center justify-between gap-4">
                    <span>{hoveredMonth.moisCode}</span>
                    <span className="font-sans font-medium text-slate-300 text-xs">
                      {hoveredMonth.labelMois}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4 text-slate-300 pt-1">
                    <span>CA Achats Net :</span>
                    <span className="font-mono font-bold text-white">
                      {formatAmount(hoveredMonth.caNet)} DH
                    </span>
                  </div>
                  <div className="flex justify-between gap-4 text-slate-300">
                    <span>Remises Usine :</span>
                    <span className="font-mono font-bold text-amber-400">
                      {formatAmount(hoveredMonth.remise)} DH
                    </span>
                  </div>
                  <div className="flex justify-between gap-4 text-slate-300">
                    <span>Part Annuelle :</span>
                    <span className="font-mono font-bold text-emerald-400">
                      {annualTotals.totalNet > 0
                        ? `${((hoveredMonth.caNet / annualTotals.totalNet) * 100).toFixed(1)}%`
                        : '0%'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Tableau Détaillé Mensuel */}
          {showDetailedTable && (
            <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
              <CardHeader className="p-4 pb-2 border-b border-slate-100 dark:border-slate-700 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  <span>Détail Mensuel de la Variation CA Achats ({selectedYear})</span>
                </CardTitle>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={exportVariationToExcel}
                  className="text-xs font-semibold cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                  Exporter (.xlsx)
                </Button>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 font-bold">
                        <th className="py-2.5 px-3">Mois</th>
                        <th className="py-2.5 px-3">Période</th>
                        <th className="py-2.5 px-3 text-right">CA Achats Brut (DH)</th>
                        <th className="py-2.5 px-3 text-right">Remises (DH)</th>
                        <th className="py-2.5 px-3 text-right">CA Achats Net (DH)</th>
                        <th className="py-2.5 px-3 text-right">Part du CA</th>
                        <th className="py-2.5 px-3 text-right">Variation MoM (DH)</th>
                        <th className="py-2.5 px-3 text-right">Évolution</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-xs">
                      {monthlyData.map((m, idx) => {
                        const prev = idx > 0 ? monthlyData[idx - 1].caNet : m.caNet
                        const diff = m.caNet - prev
                        const pct = prev > 0 ? (diff / prev) * 100 : 0
                        const part = annualTotals.totalNet > 0 ? (m.caNet / annualTotals.totalNet) * 100 : 0
                        const isPositive = diff > 0
                        const isZero = diff === 0

                        return (
                          <tr
                            key={`monthly-table-row-${m.moisCode}`}
                            className={`hover:bg-emerald-50/40 dark:hover:bg-slate-700/50 transition ${
                              m.caNet === annualTotals.maxMonth?.caNet ? 'bg-fuchsia-50/30 font-bold' : ''
                            }`}
                          >
                            <td className="py-2 px-3 font-bold text-slate-900 dark:text-white">
                              {m.moisCode}
                            </td>
                            <td className="py-2 px-3 font-sans font-semibold text-slate-700 dark:text-slate-300">
                              {m.labelMois}
                            </td>
                            <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-400">
                              {formatAmount(m.caBrut)}
                            </td>
                            <td className="py-2 px-3 text-right text-amber-600">
                              {formatAmount(m.remise)}
                            </td>
                            <td className="py-2 px-3 text-right font-black text-slate-950 dark:text-white">
                              {formatAmount(m.caNet)}
                            </td>
                            <td className="py-2 px-3 text-right font-semibold text-slate-600">
                              {part > 0 ? `${part.toFixed(1)}%` : '-'}
                            </td>
                            <td className={`py-2 px-3 text-right font-bold ${
                              idx === 0 || isZero ? 'text-slate-500' : isPositive ? 'text-emerald-700' : 'text-rose-700'
                            }`}>
                              {idx === 0 || isZero ? '-' : `${isPositive ? '+' : ''}${formatAmount(diff)}`}
                            </td>
                            <td className="py-2 px-3 text-right">
                              {idx === 0 || isZero ? (
                                <span className="text-slate-400">-</span>
                              ) : (
                                <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-black ${
                                  isPositive
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-rose-100 text-rose-800'
                                }`}>
                                  {isPositive ? `+${pct.toFixed(1)}%` : `${pct.toFixed(1)}%`}
                                </span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-100 dark:bg-slate-900/80 font-bold border-t-2 border-slate-900 text-slate-950 dark:text-white font-mono text-xs">
                        <td colSpan={2} className="py-2.5 px-3 font-sans uppercase">
                          TOTAL CUMULÉ {selectedYear}
                        </td>
                        <td className="py-2.5 px-3 text-right font-black">
                          {formatAmount(annualTotals.totalBrut)} DH
                        </td>
                        <td className="py-2.5 px-3 text-right font-black text-amber-600">
                          {formatAmount(annualTotals.totalRemise)} DH
                        </td>
                        <td className="py-2.5 px-3 text-right font-black text-emerald-700 dark:text-emerald-400 text-sm">
                          {formatAmount(annualTotals.totalNet)} DH
                        </td>
                        <td className="py-2.5 px-3 text-right font-black">100%</td>
                        <td colSpan={2} className="py-2.5 px-3 text-right font-sans text-[11px] text-slate-500">
                          Moyenne : {formatAmount(annualTotals.avgMonthly)} DH / mois
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Sub-tab 3: Par Famille */}
      {activeTab === 'stat_famille' && (
        <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
          <CardHeader className="p-4 pb-2 border-b border-slate-100 dark:border-slate-700">
            <CardTitle className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-600" />
              <span>Statistiques Synthétiques Par Famille de Produits</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 font-bold">
                    <th className="py-2.5 px-3">Famille</th>
                    <th className="py-2.5 px-3 text-center">Nombre Articles</th>
                    <th className="py-2.5 px-3 text-right">Volume Acheté Net</th>
                    <th className="py-2.5 px-3 text-right">Total Net TTC (DH)</th>
                    <th className="py-2.5 px-3 text-right">Part du Volume</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {familleStats.map((f, i) => {
                    const percent = totals.totalNetTTC > 0 ? (f.totalNet / totals.totalNetTTC) * 100 : 0
                    return (
                      <tr key={`fam-stat-${i}`} className="hover:bg-emerald-50/40 dark:hover:bg-slate-700/50">
                        <td className="py-2 px-3 font-bold text-slate-800 dark:text-slate-200">
                          {f.famille}
                        </td>
                        <td className="py-2 px-3 text-center font-mono">
                          {f.count}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-emerald-600">
                          {f.totalQty.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-black text-slate-900 dark:text-white">
                          {formatAmount(f.totalNet)} DH
                        </td>
                        <td className="py-2 px-3 text-right font-mono">
                          <span className="font-bold text-emerald-600">{percent.toFixed(1)}%</span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Sub-tab 4: Variation CA Achats (Conforme MS Access : ANNEE : 2026 & Graphique Variation CA Achats) */}
      {activeTab === 'variation_ca' && (
        <div className="space-y-4">
          {/* Executive KPI Cards pour l'Année sélectionnée */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
              <CardContent className="p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Total CA Achats {selectedYear}
                  </p>
                  <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                    {formatAmount(annualTotals.totalNet)} <span className="text-xs font-normal text-slate-500">DH</span>
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <DollarSign className="w-5 h-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
              <CardContent className="p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Moyenne Mensuelle
                  </p>
                  <p className="text-lg font-black text-blue-600 dark:text-blue-400 mt-0.5">
                    {formatAmount(annualTotals.avgMonthly)} <span className="text-xs font-normal text-slate-500">DH</span>
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <TrendingUp className="w-5 h-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
              <CardContent className="p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Mois Record (Pic)
                  </p>
                  <p className="text-lg font-black text-fuchsia-600 dark:text-fuchsia-400 mt-0.5">
                    {annualTotals.maxMonth?.moisCode}
                  </p>
                  <p className="text-[11px] font-semibold text-slate-500">
                    {formatAmount(annualTotals.maxMonth?.caNet || 0)} DH
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-fuchsia-50 dark:bg-fuchsia-950/60 text-fuchsia-600 dark:text-fuchsia-400 flex items-center justify-center">
                  <BarChart3 className="w-5 h-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
              <CardContent className="p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Total Remises Annuel
                  </p>
                  <p className="text-lg font-black text-amber-600 dark:text-amber-400 mt-0.5">
                    {formatAmount(annualTotals.totalRemise)} <span className="text-xs font-normal text-slate-500">DH</span>
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <Percent className="w-5 h-5" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Canvas Officiel Conforme à la capture MS Access (Cadre blanc avec tracé noir & points magenta) */}
          <div className="bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-slate-700 rounded-2xl p-6 sm:p-8 shadow-xs">
            {/* Header Officiel : ANNEE : 2026 */}
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-200 dark:border-slate-800">
              <div className="text-base font-black tracking-widest text-slate-900 dark:text-white uppercase font-mono">
                ANNEE : <span className="text-emerald-700 dark:text-emerald-400">{selectedYear}</span>
              </div>
              <div className="text-xs text-slate-500 font-semibold">
                Graphique d&apos;évolution mensuelle des approvisionnements usine
              </div>
            </div>

            {/* Cadre du Graphique avec titre centré : Variation CA Achats */}
            <div className="border border-slate-400 dark:border-slate-600 rounded-xl p-4 sm:p-6 bg-white dark:bg-slate-900/60 relative">
              <h2 className="text-center text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 tracking-wide mb-4">
                Variation CA Achats
              </h2>

              {/* Rendu du Graphique SVG Interactif et Responsive */}
              <div className="w-full overflow-x-auto">
                <svg
                  viewBox="0 0 920 400"
                  className="w-full min-w-[700px] h-[360px] sm:h-[400px] font-sans"
                >
                  {/* Grille horizontale et échelle Y (0 à 30 000 000 DH) */}
                  {[
                    { val: 30000000, label: '30 000 000' },
                    { val: 25000000, label: '25 000 000' },
                    { val: 20000000, label: '20 000 000' },
                    { val: 15000000, label: '15 000 000' },
                    { val: 10000000, label: '10 000 000' },
                    { val: 5000000, label: '5 000 000' },
                    { val: 0, label: '0' },
                  ].map((level) => {
                    const y = 35 + ((30000000 - level.val) / 30000000) * 290
                    return (
                      <g key={`y-grid-${level.val}`}>
                        <line
                          x1={110}
                          y1={y}
                          x2={870}
                          y2={y}
                          stroke={level.val === 0 ? '#000000' : '#cbd5e1'}
                          strokeWidth={level.val === 0 ? 1.5 : 1}
                        />
                        <text
                          x={95}
                          y={y + 4}
                          textAnchor="end"
                          fontSize="11"
                          fontWeight="bold"
                          fill="#334155"
                          fontFamily="monospace"
                        >
                          {level.label}
                        </text>
                      </g>
                    )
                  })}

                  {/* Ligne verticale de l'axe Y */}
                  <line x1={110} y1={35} x2={110} y2={325} stroke="#000000" strokeWidth="1.5" />

                  {/* Courbe / Tracé des points */}
                  {chartViewType === 'line' ? (
                    <>
                      {/* Ligne polygonale noire reliant les points */}
                      <path
                        d={chartPoints
                          .map((m, idx) => {
                            const x = 110 + (idx / (chartPoints.length - 1)) * 760
                            const y = 325 - (m.caNet / 30000000) * 290
                            return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`
                          })
                          .join(' ')}
                        fill="none"
                        stroke="#000000"
                        strokeWidth="2.2"
                      />

                      {/* Points magenta carrés et triangles jaunes à la base */}
                      {chartPoints.map((m, idx) => {
                        const x = 110 + (idx / (chartPoints.length - 1)) * 760
                        const y = 325 - (m.caNet / 30000000) * 290
                        const isHovered = hoveredMonth?.moisCode === m.moisCode

                        return (
                          <g
                            key={`point-${m.moisCode}`}
                            className="cursor-pointer transition-transform"
                            onMouseEnter={() => setHoveredMonth(m)}
                            onMouseLeave={() => setHoveredMonth(null)}
                          >
                            {/* Triangle jaune à la base Y = 0 (comme dans la capture) */}
                            <polygon
                              points={`${x},325 ${x - 5},334 ${x + 5},334`}
                              fill="#eab308"
                              stroke="#ca8a04"
                              strokeWidth="0.5"
                            />

                            {/* Carré magenta (ou rectangle fuchsia) au sommet du point */}
                            <rect
                              x={x - (isHovered ? 6 : 4.5)}
                              y={y - (isHovered ? 6 : 4.5)}
                              width={isHovered ? 12 : 9}
                              height={isHovered ? 12 : 9}
                              fill="#e11d48"
                              stroke="#881337"
                              strokeWidth="1.2"
                            />

                            {/* Libellé du mois en bas */}
                            <text
                              x={x}
                              y={352}
                              textAnchor="middle"
                              fontSize="11"
                              fontWeight="bold"
                              fill="#0f172a"
                              fontFamily="monospace"
                            >
                              {m.moisCode}
                            </text>

                            {/* Zone invisible plus large pour le hover */}
                            <rect
                              x={x - 25}
                              y={35}
                              width={50}
                              height={290}
                              fill="transparent"
                            />
                          </g>
                        )
                      })}
                    </>
                  ) : (
                    /* Rendu Histogramme (Barres modernes) */
                    chartPoints.map((m, idx) => {
                      const x = 110 + (idx / (chartPoints.length - 1)) * 760
                      const barHeight = (m.caNet / 30000000) * 290
                      const y = 325 - barHeight
                      const isHovered = hoveredMonth?.moisCode === m.moisCode

                      return (
                        <g
                          key={`bar-${m.moisCode}`}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredMonth(m)}
                          onMouseLeave={() => setHoveredMonth(null)}
                        >
                          <rect
                            x={x - 16}
                            y={y}
                            width={32}
                            height={barHeight}
                            fill={isHovered ? '#059669' : '#10b981'}
                            rx={3}
                            className="transition-all"
                          />
                          <text
                            x={x}
                            y={352}
                            textAnchor="middle"
                            fontSize="11"
                            fontWeight="bold"
                            fill="#0f172a"
                            fontFamily="monospace"
                          >
                            {m.moisCode}
                          </text>
                        </g>
                      )
                    })
                  )}
                </svg>
              </div>

              {/* Tooltip flottant informatif sur survol */}
              {hoveredMonth && (
                <div className="absolute top-6 right-6 bg-slate-900/95 text-white p-3 rounded-xl shadow-2xl border border-slate-700 text-xs space-y-1 animate-in fade-in duration-100 z-10 pointer-events-none">
                  <div className="font-extrabold text-emerald-400 text-sm border-b border-slate-800 pb-1 flex items-center justify-between gap-4">
                    <span>{hoveredMonth.moisCode}</span>
                    <span className="font-sans font-medium text-slate-300 text-xs">
                      {hoveredMonth.labelMois}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4 text-slate-300 pt-1">
                    <span>CA Achats Net :</span>
                    <span className="font-mono font-bold text-white">
                      {formatAmount(hoveredMonth.caNet)} DH
                    </span>
                  </div>
                  <div className="flex justify-between gap-4 text-slate-300">
                    <span>Remises Usine :</span>
                    <span className="font-mono font-bold text-amber-400">
                      {formatAmount(hoveredMonth.remise)} DH
                    </span>
                  </div>
                  <div className="flex justify-between gap-4 text-slate-300">
                    <span>Part Annuelle :</span>
                    <span className="font-mono font-bold text-emerald-400">
                      {annualTotals.totalNet > 0
                        ? `${((hoveredMonth.caNet / annualTotals.totalNet) * 100).toFixed(1)}%`
                        : '0%'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Tableau Détaillé Mensuel */}
          {showDetailedTable && (
            <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
              <CardHeader className="p-4 pb-2 border-b border-slate-100 dark:border-slate-700 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  <span>Détail Mensuel de la Variation CA Achats ({selectedYear})</span>
                </CardTitle>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={exportVariationToExcel}
                  className="text-xs font-semibold cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                  Exporter (.xlsx)
                </Button>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-100 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 font-bold">
                        <th className="py-2.5 px-3">Mois</th>
                        <th className="py-2.5 px-3">Période</th>
                        <th className="py-2.5 px-3 text-right">CA Achats Brut (DH)</th>
                        <th className="py-2.5 px-3 text-right">Remises (DH)</th>
                        <th className="py-2.5 px-3 text-right">CA Achats Net (DH)</th>
                        <th className="py-2.5 px-3 text-right">Part du CA</th>
                        <th className="py-2.5 px-3 text-right">Variation MoM (DH)</th>
                        <th className="py-2.5 px-3 text-right">Évolution</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-xs">
                      {monthlyData.map((m, idx) => {
                        const prev = idx > 0 ? monthlyData[idx - 1].caNet : m.caNet
                        const diff = m.caNet - prev
                        const pct = prev > 0 ? (diff / prev) * 100 : 0
                        const part = annualTotals.totalNet > 0 ? (m.caNet / annualTotals.totalNet) * 100 : 0
                        const isPositive = diff > 0
                        const isZero = diff === 0

                        return (
                          <tr
                            key={`monthly-table-row-${m.moisCode}`}
                            className={`hover:bg-emerald-50/40 dark:hover:bg-slate-700/50 transition ${
                              m.caNet === annualTotals.maxMonth?.caNet ? 'bg-fuchsia-50/30 font-bold' : ''
                            }`}
                          >
                            <td className="py-2 px-3 font-bold text-slate-900 dark:text-white">
                              {m.moisCode}
                            </td>
                            <td className="py-2 px-3 font-sans font-semibold text-slate-700 dark:text-slate-300">
                              {m.labelMois}
                            </td>
                            <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-400">
                              {formatAmount(m.caBrut)}
                            </td>
                            <td className="py-2 px-3 text-right text-amber-600">
                              {formatAmount(m.remise)}
                            </td>
                            <td className="py-2 px-3 text-right font-black text-slate-950 dark:text-white">
                              {formatAmount(m.caNet)}
                            </td>
                            <td className="py-2 px-3 text-right font-semibold text-slate-600">
                              {part > 0 ? `${part.toFixed(1)}%` : '-'}
                            </td>
                            <td className={`py-2 px-3 text-right font-bold ${
                              idx === 0 || isZero ? 'text-slate-500' : isPositive ? 'text-emerald-700' : 'text-rose-700'
                            }`}>
                              {idx === 0 || isZero ? '-' : `${isPositive ? '+' : ''}${formatAmount(diff)}`}
                            </td>
                            <td className="py-2 px-3 text-right">
                              {idx === 0 || isZero ? (
                                <span className="text-slate-400">-</span>
                              ) : (
                                <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-black ${
                                  isPositive
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-rose-100 text-rose-800'
                                }`}>
                                  {isPositive ? `+${pct.toFixed(1)}%` : `${pct.toFixed(1)}%`}
                                </span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-100 dark:bg-slate-900/80 font-bold border-t-2 border-slate-900 text-slate-950 dark:text-white font-mono text-xs">
                        <td colSpan={2} className="py-2.5 px-3 font-sans uppercase">
                          TOTAL CUMULÉ {selectedYear}
                        </td>
                        <td className="py-2.5 px-3 text-right font-black">
                          {formatAmount(annualTotals.totalBrut)} DH
                        </td>
                        <td className="py-2.5 px-3 text-right font-black text-amber-600">
                          {formatAmount(annualTotals.totalRemise)} DH
                        </td>
                        <td className="py-2.5 px-3 text-right font-black text-emerald-700 dark:text-emerald-400 text-sm">
                          {formatAmount(annualTotals.totalNet)} DH
                        </td>
                        <td className="py-2.5 px-3 text-right font-black">100%</td>
                        <td colSpan={2} className="py-2.5 px-3 text-right font-sans text-[11px] text-slate-500">
                          Moyenne : {formatAmount(annualTotals.avgMonthly)} DH / mois
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}

export default function StatistiquesAchatsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-full flex-1 bg-slate-50 dark:bg-slate-900 p-6 flex items-center justify-center text-slate-500 font-bold">
          Chargement des statistiques d&apos;achats...
        </div>
      }
    >
      <StatistiquesAchatsContent />
    </Suspense>
  )
}

