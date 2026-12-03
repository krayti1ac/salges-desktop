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
  ShoppingCart,
  Users,
  MapPin,
  Filter,
  Check,
  ChevronRight,
  ArrowUpDown,
  Download,
  Percent,
  Layers,
  ShoppingBag,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import { getSectorsList, type SectorRecord } from '@/lib/user-sectors'
import {
  useLiveClients,
  useLiveArticles,
  useLiveVendeurs,
  useLiveClientTypes,
  mergeStringOptions,
} from '@/lib/use-live-master-data'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

// Saisie Vendeurs / Agences (Central Danone Agency Distribution)
const SELLERS = [
  { id: '027', name: '027:ABDELAILAH BOUKATCHA' },
  { id: '041', name: '041:KAMAL FAYAD' },
  { id: '082', name: '082:DAFOUNE ISSAM' },
  { id: '105', name: '105:SAID KENCHOUR' },
  { id: '110', name: '110:EL KHERCHI MOHAMED' },
  { id: '115', name: '115:ZIDAN MOHAMED' },
  { id: '117', name: '117:DEHBI MAHAMED' },
  { id: '174', name: '174:MOUTIA MOHAMED' },
]

const CLIENTS_SAMPLE = [
  { id: 'all', nom: '(Tous les clients)', type: 'tous' },
  { id: 'c-027', nom: '027: SUPERMARCHE RIF NADOR', type: 'gros' },
  { id: 'c-041', nom: '041: ALIMENTATION AL OUKHOA', type: 'normal' },
  { id: 'c-082', nom: '082: EPICERIE DU PORT', type: 'normal' },
  { id: 'c-110', nom: '110: SUP BARKANI', type: 'demi_gros' },
  { id: 'c-999', nom: '999: #clients divers', type: 'normal' },
  { id: 'c-abbasi', nom: '* MHAMED ABBASI', type: 'normal' },
  { id: 'c-ss', nom: 'SS', type: 'normal' },
]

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

// Sample Articles
const ARTICLES_SAMPLE = [
  { ref: '1010', name: 'LP SALIM ELO 47CL', famille: 'LAIT', pv: 3.50, pa: 3.00 },
  { ref: '1070', name: 'DANONE MAX 250G', famille: 'YAOURT', pv: 4.00, pa: 3.35 },
  { ref: '1141', name: 'ASSIRI 440G', famille: 'YAOURT', pv: 5.50, pa: 4.60 },
  { ref: '1160', name: 'JAMILA GRENADINE 165G', famille: 'YAOURT BOISSON', pv: 2.50, pa: 2.10 },
  { ref: '1191', name: 'ASSIL 110G', famille: 'YAOURT', pv: 2.00, pa: 1.65 },
  { ref: '1195', name: 'NATURE 110G', famille: 'YAOURT', pv: 2.00, pa: 1.68 },
  { ref: '1195.1', name: 'VELOUTE 110g', famille: 'YAOURT', pv: 2.20, pa: 1.80 },
  { ref: '1270', name: 'BEURRE CL 2,5 Kg', famille: 'BEURRE', pv: 185.00, pa: 160.00 },
  { ref: '1290', name: 'DANETTE CREME CHOC 80 G', famille: 'DESSERT', pv: 3.00, pa: 2.45 },
  { ref: '1300', name: 'DANETTE FLAN CARA 80G', famille: 'DESSERT', pv: 3.00, pa: 2.45 },
  { ref: '1340', name: 'DANINO FRAISE 40G', famille: 'ENFANTS', pv: 2.00, pa: 1.60 },
  { ref: '1350', name: 'DANINO FRAISE 80 G', famille: 'ENFANTS', pv: 3.50, pa: 2.85 },
  { ref: '1390', name: 'GERVAIS FROMAGE 80 GR', famille: 'FROMAGE', pv: 4.00, pa: 3.25 },
]

// Pre-seeded sales rows matching Screenshot (media_1793781333707_469fa470.jpg)
const STATS_ROWS_SEED = [
  { ref: '1010', famille: 'LAIT', article: '1010 LP SALIM ELO 47CL', client: '* MHAMED ABBASI', clientType: 'normal', secteur: 'S01', vendeurId: '027', qtVendu: 24.00, qtAvoir: 0.00, qtNet: 24.00, pvMoyen: 3.50, total: 84.00 },
  { ref: '1070', famille: 'YAOURT', article: '1070 DANONE MAX 250G', client: '* MHAMED ABBASI', clientType: 'normal', secteur: 'S01', vendeurId: '027', qtVendu: 12.00, qtAvoir: 0.00, qtNet: 12.00, pvMoyen: 4.00, total: 48.00 },
  { ref: '1141', famille: 'YAOURT', article: '1141 ASSIRI 440G', client: '* MHAMED ABBASI', clientType: 'normal', secteur: 'S01', vendeurId: '041', qtVendu: 16.00, qtAvoir: 0.00, qtNet: 16.00, pvMoyen: 5.50, total: 88.00 },
  { ref: '1160', famille: 'YAOURT BOISSON', article: '1160 JAMILA GRENADINE 165G', client: '* MHAMED ABBASI', clientType: 'normal', secteur: 'S02', vendeurId: '041', qtVendu: 80.00, qtAvoir: 0.00, qtNet: 80.00, pvMoyen: 2.50, total: 200.00 },
  { ref: '1191', famille: 'YAOURT', article: '1191 ASSIL 110G', client: '* MHAMED ABBASI', clientType: 'normal', secteur: 'S02', vendeurId: '082', qtVendu: 48.00, qtAvoir: 0.00, qtNet: 48.00, pvMoyen: 2.00, total: 96.00 },
  { ref: '1195', famille: 'YAOURT', article: '1195 NATURE 110G', client: '* MHAMED ABBASI', clientType: 'normal', secteur: 'S03', vendeurId: '082', qtVendu: 16.00, qtAvoir: 0.00, qtNet: 16.00, pvMoyen: 2.00, total: 32.00 },
  { ref: '1195.1', famille: 'YAOURT', article: '1195.1 VELOUTE 110g', client: '* MHAMED ABBASI', clientType: 'normal', secteur: 'S03', vendeurId: '105', qtVendu: 16.00, qtAvoir: 0.00, qtNet: 16.00, pvMoyen: 2.20, total: 35.20 },
  { ref: '1270', famille: 'BEURRE', article: '1270 BEURRE CL 2,5 Kg', client: '* MHAMED ABBASI', clientType: 'normal', secteur: 'S01', vendeurId: '105', qtVendu: 2.00, qtAvoir: 0.00, qtNet: 2.00, pvMoyen: 185.00, total: 370.00 },
  { ref: '1290', famille: 'DESSERT', article: '1290 DANETTE CREME CHOC 80 G', client: '* MHAMED ABBASI', clientType: 'normal', secteur: 'S04', vendeurId: '027', qtVendu: 18.00, qtAvoir: 0.00, qtNet: 18.00, pvMoyen: 3.00, total: 54.00 },
  { ref: '1300', famille: 'DESSERT', article: '1300 DANETTE FLAN CARA 80G', client: '* MHAMED ABBASI', clientType: 'normal', secteur: 'S04', vendeurId: '041', qtVendu: 24.00, qtAvoir: 0.00, qtNet: 24.00, pvMoyen: 3.00, total: 72.00 },
  { ref: '1340', famille: 'ENFANTS', article: '1340 DANINO FRAISE 40G', client: '* MHAMED ABBASI', clientType: 'normal', secteur: 'S01', vendeurId: '082', qtVendu: 24.00, qtAvoir: 0.00, qtNet: 24.00, pvMoyen: 2.00, total: 48.00 },
  { ref: '1350', famille: 'ENFANTS', article: '1350 DANINO FRAISE 80 G', client: '* MHAMED ABBASI', clientType: 'normal', secteur: 'S02', vendeurId: '105', qtVendu: 24.00, qtAvoir: 0.00, qtNet: 24.00, pvMoyen: 3.50, total: 84.00 },
  { ref: '1390', famille: 'FROMAGE', article: '1390 GERVAIS FROMAGE 80 GR', client: '* MHAMED ABBASI', clientType: 'normal', secteur: 'S03', vendeurId: '027', qtVendu: 24.00, qtAvoir: 0.00, qtNet: 24.00, pvMoyen: 4.00, total: 96.00 },
]

function StatistiquesVentesContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const viewParam = searchParams.get('view')

  // Sub-tabs
  const [activeTab, setActiveTab] = useState<'recherche' | 'stat_client' | 'stat_marche'>(
    viewParam === 'pos_vente'
      ? 'stat_client'
      : viewParam === 'pos_stats'
        ? 'stat_marche'
        : 'recherche'
  )

  useEffect(() => {
    if (viewParam === 'pos_vente') {
      setActiveTab('stat_client')
    } else if (viewParam === 'pos_stats') {
      setActiveTab('stat_marche')
    } else if (viewParam === 'resultat') {
      setActiveTab('recherche')
    }
  }, [viewParam])

  // === VENTES FILTERS ===
  const [periode, setPeriode] = useState('historique_consolide')
  const [dateDebut, setDateDebut] = useState('2026-09-01')
  const [dateFin, setDateFin] = useState('2026-09-30')
  const [mois, setMois] = useState('')
  const [clientSearch, setClientSearch] = useState('(Tous les clients)')
  const [clientType, setClientType] = useState('')
  const [article, setArticle] = useState('')
  const [famille, setFamille] = useState('')
  const [secteur, setSecteur] = useState('')
  const [prevendeur, setPrevendeur] = useState('')
  const [statClient, setStatClient] = useState(true)
  const [statMarche, setStatMarche] = useState(true)

  const [consolidatedRows, setConsolidatedRows] = useState<Array<{
    date?: string
    month?: string
    ref: string
    famille: string
    article: string
    client: string
    clientType: string
    secteur: string
    vendeurId: string
    qtVendu: number
    qtAvoir: number
    qtNet: number
    pvMoyen: number
    total: number
  }>>([])
  const [yocomMeta, setYocomMeta] = useState<{
    available: boolean
    totalLines: number
    totalCANetTTC: number
    minDate: string
    maxDate: string
    latestMonth: string
    bySeller: Array<{ sellerId: string; sellerLabel: string; linesCount: number; totalQty: number; totalTTC: number }>
  } | null>(null)

  const loadConsolidatedStats = React.useCallback(async () => {
    try {
      const res = await fetch('/api/ventes/yocom-history?section=stats', { cache: 'no-store' })
      if (!res.ok) return
      const json = await res.json()
      if (json?.success) {
        if (Array.isArray(json.statsRows) && json.statsRows.length > 0) {
          setConsolidatedRows(json.statsRows)
        }
        setYocomMeta({
          available: Boolean(json.available),
          totalLines: Number(json.totalLines || 0),
          totalCANetTTC: Number(json.totalCANetTTC || 0),
          minDate: String(json.minDate || ''),
          maxDate: String(json.maxDate || ''),
          latestMonth: String(json.latestMonth || ''),
          bySeller: Array.isArray(json.bySeller) ? json.bySeller : [],
        })
      }
    } catch {
      // Offline / fallback to seed
    }
  }, [])

  useEffect(() => {
    loadConsolidatedStats()
    window.addEventListener('salges_pos_sales_updated', loadConsolidatedStats)
    window.addEventListener('storage', loadConsolidatedStats)
    return () => {
      window.removeEventListener('salges_pos_sales_updated', loadConsolidatedStats)
      window.removeEventListener('storage', loadConsolidatedStats)
    }
  }, [loadConsolidatedStats])

  // Dynamic live master tables
  const liveClients = useLiveClients(true)
  const { articles: liveArticles, families: liveFamilies } = useLiveArticles()
  const liveVendeurs = useLiveVendeurs()
  const liveClientTypes = useLiveClientTypes(true)
  const clientTypeOptions = useMemo(
    () =>
      mergeStringOptions(
        liveClientTypes.map((ct) => ct.nom),
        ['Détail', 'Demi-Gros', 'Gros', 'Superette / GMS', 'Collectivité']
      ),
    [liveClientTypes]
  )

  const clientsOptions = useMemo(() => {
    const byNom = new Map<string, { id: string; nom: string; type: string }>()
    CLIENTS_SAMPLE.forEach((c) => byNom.set(c.nom, c))
    liveClients.forEach((c) => {
      if (!byNom.has(c.nom)) {
        byNom.set(c.nom, { id: c.id, nom: c.nom, type: c.prixType || 'normal' })
      }
    })
    return Array.from(byNom.values())
  }, [liveClients])

  const articlesOptions = useMemo(() => {
    const byRef = new Map<string, { ref: string; name: string; famille: string; pv: number; pa: number }>()
    ARTICLES_SAMPLE.forEach((a) => byRef.set(a.ref, a))
    liveArticles.forEach((a) => {
      if (!byRef.has(a.ref)) {
        byRef.set(a.ref, {
          ref: a.ref,
          name: a.designation,
          famille: a.category,
          pv: a.pu,
          pa: a.pu,
        })
      }
    })
    return Array.from(byRef.values())
  }, [liveArticles])

  const famillesOptions = useMemo(
    () => [
      'Toutes les familles',
      ...mergeStringOptions(
        liveFamilies,
        FAMILLES_LIST.filter((f) => f !== 'Toutes les familles')
      ),
    ],
    [liveFamilies]
  )

  // Source exclusive : Table UTILISATEUR (type VENDEUR / seller) + vendeurs YOCOM/POS
  const sellersOptions = useMemo(() => {
    const byId = new Map<string, { id: string; name: string }>()
    if (liveVendeurs.length === 0) {
      SELLERS.forEach((s) => byId.set(s.id, s))
    } else {
      liveVendeurs.forEach((v) => {
        const code = String(v.code || v.id || '').trim()
        if (code && !byId.has(code)) {
          byId.set(code, { id: code, name: v.displayLabel || `${code}:${v.nom}` })
        }
      })
    }
    ;(yocomMeta?.bySeller || []).forEach((ys) => {
      const code = String(ys.sellerId || '').trim()
      if (code && !byId.has(code)) {
        byId.set(code, { id: code, name: ys.sellerLabel || code })
      }
    })
    return Array.from(byId.values())
  }, [liveVendeurs, yocomMeta])

  // Dynamic sectors from user-sectors.ts
  const [sectorsList, setSectorsList] = useState<SectorRecord[]>([])

  useEffect(() => {
    const list = getSectorsList()
    setSectorsList(list)
    const handleSectorsUpdate = () => setSectorsList(getSectorsList())
    window.addEventListener('salges_sectors_updated', handleSectorsUpdate)
    return () => window.removeEventListener('salges_sectors_updated', handleSectorsUpdate)
  }, [])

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

  // Sellers selection (Agences / Vendeurs)
  const [allSellersChecked, setAllSellersChecked] = useState(true)
  const [selectedSellers, setSelectedSellers] = useState<Record<string, boolean>>({
    '027': true,
    '041': true,
    '082': true,
    '105': true,
    '110': true,
    '115': false,
    '117': false,
    '174': false,
  })

  const toggleAllSellers = () => {
    const nextVal = !allSellersChecked
    setAllSellersChecked(nextVal)
    const updated: Record<string, boolean> = {}
    sellersOptions.forEach((s) => {
      updated[s.id] = nextVal
    })
    setSelectedSellers(updated)
  }

  const toggleSeller = (id: string) => {
    setSelectedSellers((prev) => {
      const next = { ...prev, [id]: !prev[id] }
      const allTrue = sellersOptions.every((s) => next[s.id])
      setAllSellersChecked(allTrue)
      return next
    })
  }

  // Filtered rows
  const [calculEnCours, setCalculEnCours] = useState(false)

  const handleCalculer = async () => {
    setCalculEnCours(true)
    await loadConsolidatedStats()
    setCalculEnCours(false)
    toast.success('Statistiques des ventes actualisées avec succès !')
  }

  const filteredRows = useMemo(() => {
    const sourceRows: Array<{
      date?: string
      month?: string
      ref: string
      famille: string
      article: string
      client: string
      clientType: string
      secteur: string
      vendeurId: string
      qtVendu: number
      qtAvoir: number
      qtNet: number
      pvMoyen: number
      total: number
    }> = consolidatedRows.length > 0 ? consolidatedRows : STATS_ROWS_SEED

    return sourceRows.filter((r) => {
      if (periode !== 'historique_consolide' && r.date) {
        if (dateDebut && r.date < dateDebut) return false
        if (dateFin && r.date > dateFin) return false
      }
      if (prevendeur && r.vendeurId !== prevendeur) return false
      if (!allSellersChecked && r.vendeurId && !selectedSellers[r.vendeurId]) return false
      if (famille && famille !== 'Toutes les familles' && r.famille !== famille) return false
      if (article && r.ref !== article) return false
      if (clientType && r.clientType !== clientType) return false
      if (secteur && r.secteur !== secteur) return false
      if (
        clientSearch &&
        clientSearch !== '(Tous les clients)' &&
        clientSearch !== 'all' &&
        clientSearch !== 'SS' &&
        !r.client.toLowerCase().includes(clientSearch.toLowerCase())
      ) {
        return false
      }
      return true
    })
  }, [consolidatedRows, periode, dateDebut, dateFin, prevendeur, allSellersChecked, selectedSellers, famille, article, clientType, secteur, clientSearch])

  // Summary totals
  const totals = useMemo(() => {
    const totalBrut = filteredRows.reduce((acc, r) => acc + r.total, 0)
    const totalAvoirs = filteredRows.reduce((acc, r) => acc + r.qtAvoir * r.pvMoyen, 0)
    const remise = 0.00
    const totalNet = totalBrut - totalAvoirs - remise
    const totalQty = filteredRows.reduce((acc, r) => acc + r.qtNet, 0)
    return {
      brutMoinsAvoirs: totalBrut - totalAvoirs,
      totalAvoirs,
      remise,
      totalNet,
      totalQty,
    }
  }, [filteredRows])

  // Grouped by client for "Statistique Par Client" tab
  const clientStats = useMemo(() => {
    const map = new Map<string, { client: string; count: number; totalQty: number; totalNet: number }>()
    filteredRows.forEach((r) => {
      const existing = map.get(r.client) || { client: r.client, count: 0, totalQty: 0, totalNet: 0 }
      existing.count += 1
      existing.totalQty += r.qtNet
      existing.totalNet += r.total
      map.set(r.client, existing)
    })
    return Array.from(map.values())
  }, [filteredRows])

  // Grouped by sector for "Statistique Marché" tab
  const sectorStats = useMemo(() => {
    const map = new Map<string, { secteurCode: string; secteurNom: string; count: number; totalNet: number }>()
    filteredRows.forEach((r) => {
      const secObj = sectorsList.find((s) => s.code === r.secteur)
      const secNom = secObj ? secObj.nom : `Secteur ${r.secteur}`
      const existing = map.get(r.secteur) || { secteurCode: r.secteur, secteurNom: secNom, count: 0, totalNet: 0 }
      existing.count += 1
      existing.totalNet += r.total
      map.set(r.secteur, existing)
    })
    return Array.from(map.values())
  }, [filteredRows, sectorsList])

  // Real Excel Export
  const exportVentesToExcel = () => {
    try {
      const exportData = filteredRows.map((r) => ({
        'Réf': r.ref,
        'Famille': r.famille,
        'Articles': r.article,
        'Clients': r.client,
        'Qté Vendu': r.qtVendu,
        'Qté Avoir': r.qtAvoir,
        'Qté Nette': r.qtNet,
        'PV Moyen (DH)': r.pvMoyen,
        'Total TTC (DH)': r.total,
      }))
      const ws = XLSX.utils.json_to_sheet(exportData)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Statistiques Ventes')
      XLSX.writeFile(wb, `Statistiques_Ventes_${dateDebut}_${dateFin}.xlsx`)
      toast.success('Fichier Excel exporté avec succès !')
    } catch {
      toast.error("Erreur lors de l'export Excel")
    }
  }

  return (
    <div className="min-h-full flex-1 bg-slate-50 dark:bg-slate-900 p-3 sm:p-5 flex flex-col space-y-4">
      {/* 1. Header & Navigation Breadcrumb */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Link href="/admin" className="hover:text-blue-600 transition">
              Accueil
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <Link href="/admin/ventes" className="hover:text-blue-600 transition">
              Ventes
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Statistiques Commerciales
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
            <ShoppingCart className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            <span>Statistiques des Ventes</span>
            <Badge className="bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 font-semibold text-xs ml-2">
              Écran Isolé &amp; Dédié
            </Badge>
            {yocomMeta?.available && (
              <Badge className="bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 font-semibold text-xs">
                {yocomMeta.totalLines.toLocaleString('fr-FR')} lignes YOCOM + POS consolidées
              </Badge>
            )}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Analyse détaillée des volumes commercialisés, chiffres d&apos;affaires, avoirs et pénétration par client et secteur.
          </p>
        </div>

        {/* Global Toolbar Buttons */}
        <div className="flex items-center gap-2">
          <Button
            onClick={exportVentesToExcel}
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
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs h-9 px-4 rounded-lg shadow-xs flex items-center gap-1.5 cursor-pointer"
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
                CA Brut - Avoirs
              </p>
              <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                {formatAmount(totals.brutMoinsAvoirs)} <span className="text-xs font-normal text-slate-500">DH</span>
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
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
                Chiffre d&apos;Affaires Net
              </p>
              <p className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                {formatAmount(totals.totalNet)} <span className="text-xs font-normal text-slate-500">DH</span>
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
          <CardContent className="p-3.5 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Volume Net Vendu
              </p>
              <p className="text-lg font-black text-indigo-600 dark:text-indigo-400 mt-0.5">
                {totals.totalQty.toFixed(2)} <span className="text-xs font-normal text-slate-500">unités</span>
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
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
              ? 'border-blue-600 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/30 rounded-t-lg'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Filter className="w-3.5 h-3.5" />
          <span>Recherche &amp; Détail Articles</span>
          <Badge className="ml-1 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px]">
            {filteredRows.length}
          </Badge>
        </button>

        <button
          onClick={() => setActiveTab('stat_client')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
            activeTab === 'stat_client'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/30 rounded-t-lg'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Statistique Par Client</span>
          <Badge className="ml-1 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px]">
            {clientStats.length}
          </Badge>
        </button>

        <button
          onClick={() => setActiveTab('stat_marche')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
            activeTab === 'stat_marche'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/30 rounded-t-lg'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <MapPin className="w-3.5 h-3.5" />
          <span>Statistique Marché &amp; Secteurs</span>
          <Badge className="ml-1 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px]">
            {sectorStats.length}
          </Badge>
        </button>
      </div>

      {/* 4. Filters Section (Critéres de recherche) */}
      <div className="bg-white dark:bg-slate-800 rounded-b-xl border border-t-0 border-slate-200 dark:border-slate-700 p-4 shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Main Filter Parameters (8 cols) */}
          <div className="lg:col-span-8 space-y-3">
            {/* Row 1: Period Preset & Dates */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  Période
                </label>
                <select
                  value={periode}
                  onChange={(e) => handlePeriodeChange(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                >
                  <option value="historique_consolide">Dernier Mois Consolidé (YOCOM + Live POS)</option>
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
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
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
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Row 2: Clients & Type Client */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  Client
                </label>
                <select
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                >
                  {clientsOptions.map((c) => (
                    <option key={c.id} value={c.nom}>
                      {c.nom}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  Type Client
                </label>
                <select
                  value={clientType}
                  onChange={(e) => setClientType(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">(Tous les types)</option>
                  {clientTypeOptions.map((ct) => (
                    <option key={ct} value={ct}>{ct}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Row 3: Articles & Famille */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  Article
                </label>
                <select
                  value={article}
                  onChange={(e) => setArticle(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">(Tous les articles)</option>
                  {articlesOptions.map((a) => (
                    <option key={a.ref} value={a.ref}>
                      {a.ref} — {a.name} ({a.famille})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  Famille de Produits
                </label>
                <select
                  value={famille}
                  onChange={(e) => setFamille(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                >
                  {famillesOptions.map((f) => (
                    <option key={f} value={f === 'Toutes les familles' ? '' : f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Row 4: Secteur (user-sectors) & Prévendeur */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400">
                    Secteur Géographique
                  </label>
                  <Link
                    href="/admin/sectors"
                    className="text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Gérer ↗
                  </Link>
                </div>
                <select
                  value={secteur}
                  onChange={(e) => setSecteur(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">(Tous les secteurs)</option>
                  {sectorsList.map((s) => (
                    <option key={s.id} value={s.code}>
                      {s.nom} ({s.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  Prévendeur / Vendeur
                </label>
                <select
                  value={prevendeur}
                  onChange={(e) => setPrevendeur(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-600 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">(Tous les prévendeurs)</option>
                  {sellersOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Checkboxes row */}
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={statClient}
                  onChange={(e) => setStatClient(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                />
                <span>Inclure Statistique Par Client</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={statMarche}
                  onChange={(e) => setStatMarche(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                />
                <span>Inclure Statistique Marché</span>
              </label>
            </div>
          </div>

          {/* Right Panel: Agence / Vendeurs Checklist (4 cols) */}
          <div className="lg:col-span-4 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-200 dark:border-slate-700 p-3 flex flex-col">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-200 dark:border-slate-700">
              <span className="text-xs font-black text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-blue-600" />
                Vendeurs &amp; Agences ({sellersOptions.length})
              </span>
              <button
                type="button"
                onClick={toggleAllSellers}
                className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                {allSellersChecked ? 'Désélectionner tout' : 'S.TOUS (Tout cocher)'}
              </button>
            </div>

            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {sellersOptions.map((s) => (
                <label
                  key={s.id}
                  className="flex items-center justify-between p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 cursor-pointer text-xs transition"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedSellers[s.id])}
                      onChange={() => toggleSeller(s.id)}
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      {s.name}
                    </span>
                  </div>
                  <Badge variant="outline" className="text-[10px] text-slate-500">
                    {s.id}
                  </Badge>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 5. Main Results View depending on active sub-tab */}
      {activeTab === 'recherche' && (
        <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
          <CardHeader className="p-4 pb-2 border-b border-slate-100 dark:border-slate-700 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-blue-600" />
              <span>Détails &amp; Résultats des Ventes</span>
              <Badge className="bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs">
                {filteredRows.length} lignes
              </Badge>
            </CardTitle>
            <Button
              onClick={exportVentesToExcel}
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
                    <th className="py-2.5 px-3">Articles</th>
                    <th className="py-2.5 px-3">Clients</th>
                    <th className="py-2.5 px-3 text-right">Qté Vendu</th>
                    <th className="py-2.5 px-3 text-right">Qté Avoir</th>
                    <th className="py-2.5 px-3 text-right">Qté Nette</th>
                    <th className="py-2.5 px-3 text-right">PV Moyen (DH)</th>
                    <th className="py-2.5 px-3 text-right">Total TTC (DH)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredRows.map((r, i) => (
                    <tr
                      key={`sale-row-${r.ref}-${i}`}
                      className="hover:bg-blue-50/50 dark:hover:bg-slate-700/50 transition font-mono"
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
                        {r.client}
                      </td>
                      <td className="py-2 px-3 text-right font-semibold text-slate-800 dark:text-slate-200">
                        {r.qtVendu.toFixed(2)}
                      </td>
                      <td className="py-2 px-3 text-right text-rose-600 dark:text-rose-400">
                        {r.qtAvoir > 0 ? `-${r.qtAvoir.toFixed(2)}` : '0.00'}
                      </td>
                      <td className="py-2 px-3 text-right font-black text-blue-600 dark:text-blue-400">
                        {r.qtNet.toFixed(2)}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-700 dark:text-slate-300">
                        {formatAmount(r.pvMoyen)}
                      </td>
                      <td className="py-2 px-3 text-right font-black text-slate-900 dark:text-white">
                        {formatAmount(r.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Bottom Summary Bar matching screenshot */}
            <div className="p-4 bg-slate-50 dark:bg-slate-900/40 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-slate-500 space-y-0.5">
                <p>🚚 Vendeurs sélectionnés : <strong>{Object.values(selectedSellers).filter(Boolean).length} / {sellersOptions.length}</strong></p>
                <p>📦 Total références vendues : <strong>{filteredRows.length} articles</strong></p>
              </div>

              <div className="w-full sm:w-80 space-y-1.5 text-xs font-semibold">
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                  <span>Chiffre d&apos;affaire brut - Avoirs :</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {formatAmount(totals.brutMoinsAvoirs)} DH
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-600 dark:text-slate-400">
                  <span>Remise :</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {formatAmount(totals.remise)} DH
                  </span>
                </div>
                <div className="flex items-center justify-between p-2 rounded-lg bg-blue-100 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200 text-sm font-black">
                  <span>Chiffre d&apos;affaire Net :</span>
                  <span className="font-mono text-base font-black">
                    {formatAmount(totals.totalNet)} DH
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Sub-tab 2: Statistique Par Client */}
      {activeTab === 'stat_client' && (
        <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
          <CardHeader className="p-4 pb-2 border-b border-slate-100 dark:border-slate-700">
            <CardTitle className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" />
              <span>Statistiques Synthétiques Par Client</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 font-bold">
                    <th className="py-2.5 px-3">Client</th>
                    <th className="py-2.5 px-3 text-center">Articles Commandés</th>
                    <th className="py-2.5 px-3 text-right">Volume Net (Unités)</th>
                    <th className="py-2.5 px-3 text-right">Chiffre d&apos;Affaires Net (DH)</th>
                    <th className="py-2.5 px-3 text-right">Part du Chiffre d&apos;Affaires</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {clientStats.map((c, i) => {
                    const percent = totals.totalNet > 0 ? (c.totalNet / totals.totalNet) * 100 : 0
                    return (
                      <tr key={`client-stat-${i}`} className="hover:bg-blue-50/50 dark:hover:bg-slate-700/50">
                        <td className="py-2 px-3 font-bold text-slate-800 dark:text-slate-200">
                          {c.client}
                        </td>
                        <td className="py-2 px-3 text-center font-mono">
                          {c.count} références
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-blue-600">
                          {c.totalQty.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-black text-slate-900 dark:text-white">
                          {formatAmount(c.totalNet)} DH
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

      {/* Sub-tab 3: Statistique Marché & Secteurs */}
      {activeTab === 'stat_marche' && (
        <Card className="border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-xs">
          <CardHeader className="p-4 pb-2 border-b border-slate-100 dark:border-slate-700">
            <CardTitle className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
              <MapPin className="w-4 h-4 text-blue-600" />
              <span>Statistiques de Pénétration de Marché par Secteur</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 font-bold">
                    <th className="py-2.5 px-3">Code Secteur</th>
                    <th className="py-2.5 px-3">Désignation du Secteur</th>
                    <th className="py-2.5 px-3 text-center">Lignes Commandées</th>
                    <th className="py-2.5 px-3 text-right">Chiffre d&apos;Affaires Net (DH)</th>
                    <th className="py-2.5 px-3 text-right">Couverture</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {sectorStats.map((s, i) => {
                    const percent = totals.totalNet > 0 ? (s.totalNet / totals.totalNet) * 100 : 0
                    return (
                      <tr key={`sec-stat-${i}`} className="hover:bg-blue-50/50 dark:hover:bg-slate-700/50">
                        <td className="py-2 px-3 font-mono font-bold text-blue-600">
                          {s.secteurCode}
                        </td>
                        <td className="py-2 px-3 font-semibold text-slate-800 dark:text-slate-200">
                          {s.secteurNom}
                        </td>
                        <td className="py-2 px-3 text-center font-mono">
                          {s.count}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-black text-slate-900 dark:text-white">
                          {formatAmount(s.totalNet)} DH
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-emerald-600">
                          {percent.toFixed(1)}%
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
    </div>
  )
}

export default function StatistiquesVentesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-full flex-1 bg-slate-50 dark:bg-slate-900 p-6 flex items-center justify-center text-slate-500 font-bold">
          Chargement des statistiques de ventes...
        </div>
      }
    >
      <StatistiquesVentesContent />
    </Suspense>
  )
}

