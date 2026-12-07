'use client'

import React, { useState, useMemo, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  RotateCcw,
  MapPin,
  FileSpreadsheet,
  Check,
  Calendar,
  X,
  Search,
  ExternalLink,
  Navigation,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Users,
  Store,
  Filter,
} from 'lucide-react'
import { toast } from 'sonner'
import * as XLSX from 'xlsx'
import {
  evaluateClientVisitStatus,
  type VisitFrequencyCode,
  type DayOfWeek,
  DAY_NAMES_FR,
  DAY_NAMES_AR,
} from '@/lib/visit-scheduler'
import { useLiveVendeurs } from '@/lib/use-live-master-data'

interface VisiteRecord {
  id: string
  codeClient: string
  client: string
  remarque: string
  utilisateur: string
  date: string
  heure: string
  dureeMinutes: number
  agence: string
  lat?: number
  lng?: number
  hasSale: boolean
  outcome?: 'SALE' | 'NO_SALE'
}

interface DesktopClientVisitInfo {
  code: string
  nom: string
  secteur: string
  vendeur: string
  agence: string
  notes?: string
  lastVisitIso?: string
  visitFrequency?: VisitFrequencyCode
  customDays?: DayOfWeek[]
  lat?: number
  lng?: number
}

const SEED_SELLERS = [
  { code: 'Tous', name: 'Tous les vendeurs', restDay: 0 as DayOfWeek },
  { code: '027', name: '027: ABDELAILAH BOUKATCHA', restDay: 0 as DayOfWeek },
  { code: '041', name: '041: KAMAL FAYAD', restDay: 0 as DayOfWeek },
  { code: '082', name: '082: DAFOUNE ISSAM', restDay: 0 as DayOfWeek },
  { code: '105', name: '105: SAID KENCHOUR', restDay: 0 as DayOfWeek },
  { code: '235', name: '235: BACHAOU MOHAMED', restDay: 0 as DayOfWeek },
]

const SEED_VISITES: VisiteRecord[] = [
  {
    id: 'VIS-9901',
    codeClient: '1001',
    client: 'khalid Talhaoui',
    remarque: 'Vente réalisée — Facture BL #9934 (2 840 DH)',
    utilisateur: '105: SAID KENCHOUR',
    date: '30/10/2026',
    heure: '09:15',
    dureeMinutes: 12,
    agence: '105: SAID KENCHOUR',
    lat: 35.1740,
    lng: -2.9287,
    hasSale: true,
    outcome: 'SALE',
  },
  {
    id: 'VIS-9902',
    codeClient: '1002',
    client: '@ ABDELLAH MAHDI',
    remarque: 'Frigo en panne — Réclamation transmise au service technique',
    utilisateur: '105: SAID KENCHOUR',
    date: '16/10/2026',
    heure: '10:05',
    dureeMinutes: 8,
    agence: '105: SAID KENCHOUR',
    lat: 35.1685,
    lng: -2.9341,
    hasSale: false,
    outcome: 'NO_SALE',
  },
  {
    id: 'VIS-9903',
    codeClient: '1331',
    client: 'MOHAMED BOUYRIG',
    remarque: 'Magasin fermé lors de la tournée',
    utilisateur: '235: BACHAOU MOHAMED',
    date: '30/10/2026',
    heure: '11:20',
    dureeMinutes: 5,
    agence: '235: BACHAOU MOHAMED',
    lat: 35.1812,
    lng: -2.9190,
    hasSale: false,
    outcome: 'NO_SALE',
  },
  {
    id: 'VIS-9904',
    codeClient: '4456',
    client: 'MOURAD CHAALA',
    remarque: 'Stock suffisant — Pas de commande ce jour',
    utilisateur: '027: ABDELAILAH BOUKATCHA',
    date: '30/10/2026',
    heure: '12:45',
    dureeMinutes: 6,
    agence: '027: ABDELAILAH BOUKATCHA',
    lat: 35.1722,
    lng: -2.9255,
    hasSale: false,
    outcome: 'NO_SALE',
  },
]

const SEED_CLIENTS_POOL: DesktopClientVisitInfo[] = [
  {
    code: '1001',
    nom: 'khalid Talhaoui',
    secteur: 'ART.N: Av. Hassan II',
    vendeur: '105: SAID KENCHOUR',
    agence: '105: SAID KENCHOUR',
    notes: 'imad talhaoui possède un grand frigo',
    lastVisitIso: new Date().toISOString(), // Visité aujourd'hui (Vert)
    visitFrequency: 'THREE_DAYS_MWF',
    customDays: [1, 3, 5],
    lat: 35.1740,
    lng: -2.9287,
  },
  {
    code: '1002',
    nom: '@ ABDELLAH MAHDI',
    secteur: 'ART.N: Av. Hassan II (mar-jeu-sam)',
    vendeur: '105: SAID KENCHOUR',
    agence: '105: SAID KENCHOUR',
    notes: 'Non visité depuis 14 jours - Mdf_dmd',
    lastVisitIso: new Date(Date.now() - 14 * 86400000).toISOString(), // En retard (Rouge)
    visitFrequency: 'THREE_DAYS_TTS',
    customDays: [2, 4, 6],
    lat: 35.1685,
    lng: -2.9341,
  },
  {
    code: '1003',
    nom: '@ ABDELLAH ODIBI',
    secteur: 'MID: Tafersit (lun-mer-ven)',
    vendeur: '105: SAID KENCHOUR',
    agence: '105: SAID KENCHOUR',
    notes: "N'achète pas Salim",
    lastVisitIso: new Date(Date.now() - 2 * 86400000).toISOString(),
    visitFrequency: 'THREE_DAYS_MWF',
    customDays: [1, 3, 5],
    lat: 35.1712,
    lng: -2.9310,
  },
  {
    code: '1004',
    nom: '@ KARIM HAMDOUN',
    secteur: 'ART.N: Av. Hassan II',
    vendeur: '105: SAID KENCHOUR',
    agence: '105: SAID KENCHOUR',
    notes: 'GPS erroné',
    lastVisitIso: new Date(Date.now() - 1 * 86400000).toISOString(),
    visitFrequency: 'DAILY_EXCEPT_REST',
    customDays: [1, 2, 3, 4, 5, 6],
    lat: 35.1795,
    lng: -2.9205,
  },
  {
    code: '1005',
    nom: '@ Mohamed lamiri',
    secteur: '00.BENI ENSSAR.AIYT AARBI (Mercredi)',
    vendeur: '105: SAID KENCHOUR',
    agence: '105: SAID KENCHOUR',
    notes: 'Non visité depuis 9 jours',
    lastVisitIso: new Date(Date.now() - 9 * 86400000).toISOString(), // En retard (Rouge)
    visitFrequency: 'ONE_DAY_WEEKLY',
    customDays: [3],
    lat: 35.2510,
    lng: -2.9380,
  },
  {
    code: '1330',
    nom: 'ZAKARIA EL BARKANI',
    secteur: '00.ARRID (mar-jeu-sam)',
    vendeur: '235: BACHAOU MOHAMED',
    agence: '235: BACHAOU MOHAMED',
    notes: 'Frigo en panne',
    lastVisitIso: new Date(Date.now() - 12 * 86400000).toISOString(), // En retard (Rouge)
    visitFrequency: 'THREE_DAYS_TTS',
    customDays: [2, 4, 6],
    lat: 35.1685,
    lng: -2.9341,
  },
  {
    code: '1331',
    nom: 'MOHAMED BOUYRIG',
    secteur: 'BACH: Route Zeghanghane',
    vendeur: '235: BACHAOU MOHAMED',
    agence: '235: BACHAOU MOHAMED',
    notes: 'Magasin fermé',
    lastVisitIso: new Date().toISOString(), // Visité aujourd'hui (Vert)
    visitFrequency: 'THREE_DAYS_MWF',
    customDays: [1, 3, 5],
    lat: 35.1812,
    lng: -2.9190,
  },
  {
    code: '4456',
    nom: 'MOURAD CHAALA',
    secteur: '027: BENI ENSSAR B',
    vendeur: '027: ABDELAILAH BOUKATCHA',
    agence: '027: ABDELAILAH BOUKATCHA',
    notes: 'Stock suffisant',
    lastVisitIso: new Date().toISOString(), // Visité aujourd'hui (Vert)
    visitFrequency: 'DAILY_EXCEPT_REST',
    customDays: [1, 2, 3, 4, 5, 6],
    lat: 35.1722,
    lng: -2.9255,
  },
]

type ActiveTab = 'PROGRAMME_JOUR' | 'RETARDS' | 'JOURNAL'

function VisitesContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const viewParam = searchParams.get('view')

  // Filters State
  const [dateDebut, setDateDebut] = useState('2026-10-30')
  const [dateFin, setDateFin] = useState('2026-10-30')
  const [selectedSellerCode, setSelectedSellerCode] = useState('105: SAID KENCHOUR')
  const [sellerRestDay, setSellerRestDay] = useState<DayOfWeek>(0) // 0 = Dimanche
  const liveVendeurs = useLiveVendeurs()
  // Source exclusive : Table UTILISATEUR (type VENDEUR), fallback SEED_SELLERS uniquement si vide
  const sellerOptions = useMemo(() => {
    const normalize = (val: string) => val.replace(/\s*:\s*/g, ':').trim().toLowerCase()
    const list = [SEED_SELLERS[0]]
    const seen = new Set(list.map((s) => normalize(s.name)))
    const sourceVendeurs =
      liveVendeurs.length > 0
        ? liveVendeurs.map((v) => ({
            code: v.code || v.displayLabel,
            name: v.code && v.nom && !v.nom.startsWith(v.code) ? `${v.code}: ${v.nom}` : v.displayLabel,
          }))
        : SEED_SELLERS.slice(1)
    for (const v of sourceVendeurs) {
      if (v.name && !seen.has(normalize(v.name))) {
        seen.add(normalize(v.name))
        list.push({ code: v.code, name: v.name, restDay: 0 as DayOfWeek })
      }
    }
    if (
      selectedSellerCode &&
      selectedSellerCode !== 'Tous' &&
      !seen.has(normalize(selectedSellerCode))
    ) {
      list.push({ code: selectedSellerCode, name: selectedSellerCode, restDay: 0 as DayOfWeek })
    }
    return list
  }, [liveVendeurs, selectedSellerCode])
  const [activeTab, setActiveTab] = useState<ActiveTab>(viewParam === 'motifs' ? 'RETARDS' : 'PROGRAMME_JOUR')

  useEffect(() => {
    if (viewParam === 'motifs') {
      setActiveTab('RETARDS')
    } else if (viewParam === 'journal') {
      setActiveTab('JOURNAL')
    }
  }, [viewParam])
  const [searchClientQuery, setSearchClientQuery] = useState('')

  // Modals State
  const [visitesList, setVisitesList] = useState<VisiteRecord[]>(SEED_VISITES)
  const [clientsList, setClientsList] = useState<DesktopClientVisitInfo[]>(SEED_CLIENTS_POOL)
  const [showGpsModal, setShowGpsModal] = useState(false)
  const [showSecteursModal, setShowSecteursModal] = useState(false)

  // Synchronize live client visits and GPS updates from Mobile / shared server file
  useEffect(() => {
    fetch('/api/sync-clients')
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.clients) && data.clients.length > 0) {
          setClientsList((prev) => {
            const byCode = new Map<string, DesktopClientVisitInfo>()
            prev.forEach((c) => byCode.set(String(c.code), { ...c }))
            data.clients.forEach((raw: any) => {
              const code = String(raw.code || raw.id || '').trim()
              if (!code) return
              const existing = byCode.get(code)
              const lat = raw.latitude && !isNaN(Number(raw.latitude)) ? Number(raw.latitude) : existing?.lat
              const lng = raw.longitude && !isNaN(Number(raw.longitude)) ? Number(raw.longitude) : existing?.lng
              const lastVisitIso = raw.last_visit_at || existing?.lastVisitIso
              if (existing) {
                byCode.set(code, {
                  ...existing,
                  nom: raw.nom || raw.name || existing.nom,
                  secteur: raw.secteur || raw.sector?.name || existing.secteur,
                  notes: raw.notes || raw.remarques || existing.notes,
                  lastVisitIso,
                  lat,
                  lng,
                })
              } else if (raw.last_visit_at || (lat && lng)) {
                byCode.set(code, {
                  code,
                  nom: raw.nom || raw.name || `Client ${code}`,
                  secteur: raw.secteur || raw.sector?.name || 'Nador Centre',
                  vendeur: raw.commerciale || raw.agence || '105: SAID KENCHOUR',
                  agence: raw.agence || raw.commerciale || '105: SAID KENCHOUR',
                  notes: raw.notes || raw.remarques || '',
                  lastVisitIso,
                  visitFrequency: (raw.visit_frequency as VisitFrequencyCode) || 'THREE_DAYS_MWF',
                  customDays: Array.isArray(raw.visit_days) ? raw.visit_days : [1, 3, 5],
                  lat,
                  lng,
                })
              }
            })
            return Array.from(byCode.values())
          })
        }
      })
      .catch(() => {})
  }, [])

  // Filter clients for selected seller
  const sellerClients = useMemo(() => {
    return clientsList.filter((c) => {
      if (selectedSellerCode === 'Tous') return true
      return c.vendeur.includes(selectedSellerCode) || c.agence.includes(selectedSellerCode)
    })
  }, [clientsList, selectedSellerCode])

  // Evaluate scheduling and visit status for all clients of the selected seller
  const evaluatedClients = useMemo(() => {
    return sellerClients.map((client) => {
      const evaluation = evaluateClientVisitStatus({
        lastVisitIso: client.lastVisitIso,
        notesOrAddress: `${client.notes || ''} ${client.secteur || ''}`,
        sectorName: client.secteur,
        schedule: {
          frequency: client.visitFrequency,
          customDays: client.customDays,
          sellerRestDay: sellerRestDay,
        },
      })
      return { client, evaluation }
    })
  }, [sellerClients, sellerRestDay])

  // Top KPI Counters
  const kpis = useMemo(() => {
    let programmeJourTotal = 0
    let visitesAujourdhui = 0
    let enAttenteAujourdhui = 0
    let enRetard = 0

    evaluatedClients.forEach(({ evaluation: ev }) => {
      if (ev.isScheduledToday) {
        programmeJourTotal++
        if (ev.isVisitedToday) {
          visitesAujourdhui++
        } else {
          enAttenteAujourdhui++
        }
      }
      if (ev.isOverdue) {
        enRetard++
      }
    })

    const tauxCouverture = programmeJourTotal > 0
      ? Math.round((visitesAujourdhui / programmeJourTotal) * 100)
      : 100

    return {
      programmeJourTotal,
      visitesAujourdhui,
      enAttenteAujourdhui,
      enRetard,
      tauxCouverture,
      totalClients: evaluatedClients.length,
    }
  }, [evaluatedClients])

  // Clients scheduled for today (Programme du Jour)
  const programmeJourList = useMemo(() => {
    let list = evaluatedClients.filter((item) => item.evaluation.isScheduledToday)
    if (searchClientQuery.trim()) {
      const q = searchClientQuery.trim().toLowerCase()
      list = list.filter(
        (i) =>
          i.client.nom.toLowerCase().includes(q) ||
          i.client.code.includes(q) ||
          i.client.secteur.toLowerCase().includes(q)
      )
    }
    // Visited first or pending first
    return list.sort((a, b) => (a.evaluation.isVisitedToday ? -1 : 1))
  }, [evaluatedClients, searchClientQuery])

  // Overdue clients (Clients en Retard - Rouge)
  const retardsList = useMemo(() => {
    let list = evaluatedClients.filter((item) => item.evaluation.isOverdue)
    if (searchClientQuery.trim()) {
      const q = searchClientQuery.trim().toLowerCase()
      list = list.filter(
        (i) =>
          i.client.nom.toLowerCase().includes(q) ||
          i.client.code.includes(q) ||
          i.client.secteur.toLowerCase().includes(q)
      )
    }
    // Sort descending by days since last visit
    return list.sort((a, b) => (b.evaluation.daysSinceLastVisit || 0) - (a.evaluation.daysSinceLastVisit || 0))
  }, [evaluatedClients, searchClientQuery])

  // Full Visites Journal
  const filteredJournalVisites = useMemo(() => {
    return visitesList.filter((v) => {
      if (selectedSellerCode !== 'Tous' && !v.utilisateur.includes(selectedSellerCode) && !v.agence.includes(selectedSellerCode)) {
        return false
      }
      if (searchClientQuery.trim()) {
        const q = searchClientQuery.trim().toLowerCase()
        if (!v.client.toLowerCase().includes(q) && !v.codeClient.includes(q)) {
          return false
        }
      }
      return true
    })
  }, [visitesList, selectedSellerCode, searchClientQuery])

  const handleRefresh = () => {
    setVisitesList(SEED_VISITES)
    setClientsList(SEED_CLIENTS_POOL)
    toast.info('Données de tournées et visites actualisées')
  }

  const handleExportExcel = () => {
    try {
      const rows = evaluatedClients.map(({ client, evaluation }) => ({
        'Code Client': client.code,
        'Nom Client': client.nom,
        'Secteur': client.secteur,
        'Vendeur': client.vendeur,
        'Statut Visite': evaluation.statusLabelFr,
        'Statut (Arabe)': evaluation.statusLabelAr,
        'Prévu Aujourd’hui': evaluation.isScheduledToday ? 'OUI' : 'NON',
        'Visité Aujourd’hui': evaluation.isVisitedToday ? 'OUI' : 'NON',
        'En Retard': evaluation.isOverdue ? 'OUI' : 'NON',
        'Jours depuis dernière visite': evaluation.daysSinceLastVisit ?? 'Non renseigné',
        'Jours de retard': evaluation.overdueDays,
        'Dernière Visite': client.lastVisitIso ? new Date(client.lastVisitIso).toLocaleDateString() : 'Aucune',
        'Remarque / Note': client.notes || '',
      }))

      const worksheet = XLSX.utils.json_to_sheet(rows)
      const workbook = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Suivi Visites')
      XLSX.writeFile(workbook, `SALGES_Suivi_Visites_${selectedSellerCode.replace(/[^a-zA-Z0-9]/g, '_')}_${dateDebut}.xlsx`)
      toast.success('Fichier Excel exporté avec succès')
    } catch (err) {
      toast.error('Erreur lors de l’export Excel')
    }
  }

  return (
    <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none overflow-hidden">
      <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
        {/* Windows Title Bar */}
        <div data-legacy-window-bar="true" className="bg-white border-b border-slate-300 px-3 py-1 flex items-center justify-between select-none">
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-sky-800" />
            <span className="text-xs font-bold text-slate-800">
              SALGES DESKTOP — Suivi Intelligent des Visites & Détection des Retards (Smart Visit Scheduler)
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-100 flex items-center justify-center text-[10px]">_</button>
            <button type="button" className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-100 flex items-center justify-center text-[10px]">□</button>
            <button type="button" onClick={() => router.push('/admin')} className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[10px]">✕</button>
          </div>
        </div>

        <div className="p-3 flex flex-col flex-1 gap-2.5 overflow-auto">
          {/* Top Filter & Settings Toolbar */}
          <div className="bg-white/70 border border-[#7fa2c4] rounded-xs p-2.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
            <div className="flex flex-wrap items-center gap-4">
              {/* Vendeur / Agence Select */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-slate-800">Vendeur / Agence :</span>
                <select
                  value={selectedSellerCode}
                  onChange={(e) => setSelectedSellerCode(e.target.value)}
                  className="h-7 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold text-slate-900 min-w-[220px]"
                >
                  {sellerOptions.map((s) => (
                    <option key={s.code + s.name} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Seller Rest Day Selector */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-slate-800">Jour de Repos Vendeur :</span>
                <select
                  value={sellerRestDay}
                  onChange={(e) => setSellerRestDay(parseInt(e.target.value, 10) as DayOfWeek)}
                  className="h-7 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-medium text-slate-800"
                >
                  {([0, 1, 2, 3, 4, 5, 6] as DayOfWeek[]).map((d) => (
                    <option key={d} value={d}>
                      {DAY_NAMES_FR[d]} ({DAY_NAMES_AR[d]})
                    </option>
                  ))}
                </select>
              </div>

              {/* Date Filter */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium text-slate-800">Date :</span>
                <input
                  type="date"
                  value={dateDebut}
                  onChange={(e) => setDateDebut(e.target.value)}
                  className="h-7 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                />
              </div>
            </div>

            {/* Quick Refresh & Excel Action Buttons */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRefresh}
                className="h-7 px-3 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-xs font-semibold text-slate-800 shadow-2xs flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-sky-700" />
                <span>Actualiser</span>
              </button>

              <button
                type="button"
                onClick={() => setShowGpsModal(true)}
                className="h-7 px-3 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-xs font-semibold text-slate-800 shadow-2xs flex items-center gap-1 cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5 text-sky-700" />
                <span>Carte GPS</span>
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                className="h-7 px-3 bg-[#107c41] hover:bg-[#0e6b37] text-white rounded-xs text-xs font-bold shadow-2xs flex items-center gap-1 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
            </div>
          </div>

          {/* Barre de recherche client rapide indépendante */}
          <div className="bg-white/85 border border-[#7fa2c4] rounded-xs px-2.5 py-1.5 flex items-center justify-between gap-2 shadow-2xs">
            <div className="flex items-center gap-2 flex-1 max-w-md">
              <span className="text-[11px] font-bold text-slate-700 whitespace-nowrap">Recherche Client :</span>
              <div className="flex items-center gap-1.5 border border-[#7fa2c4] bg-white rounded-xs px-2 h-7 flex-1">
                <Search className="w-3.5 h-3.5 text-slate-500" />
                <input
                  type="text"
                  value={searchClientQuery}
                  onChange={(e) => setSearchClientQuery(e.target.value)}
                  placeholder="Filtrer client, secteur..."
                  className="w-full text-xs outline-none bg-transparent"
                />
              </div>
              {searchClientQuery && (
                <button
                  type="button"
                  onClick={() => setSearchClientQuery('')}
                  className="h-7 px-2 border border-slate-300 bg-white hover:bg-slate-100 rounded-xs text-xs text-slate-700 cursor-pointer"
                >
                  Effacer
                </button>
              )}
            </div>
            <span className="text-[11px] font-mono text-slate-600">
              {filteredJournalVisites.length} visite(s) / {programmeJourList.length} client(s) du jour
            </span>
          </div>

          {/* Top KPI Metric Cards Row (Green / Orange / Red / Blue) */}
          <div className="grid grid-cols-5 gap-2.5">
            {/* Card 1: Total clients */}
            <div className="bg-white border border-[#7fa2c4] rounded-xs p-2 flex flex-col justify-between shadow-2xs">
              <span className="text-[11px] font-semibold text-slate-600">Total Portefeuille</span>
              <div className="flex items-baseline justify-between mt-1">
                <span className="text-xl font-bold font-mono text-slate-900">{kpis.totalClients}</span>
                <span className="text-[10px] text-slate-500 font-medium">Clients</span>
              </div>
            </div>

            {/* Card 2: Tournée du jour */}
            <div className="bg-white border border-sky-400 rounded-xs p-2 flex flex-col justify-between shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-sky-900">📅 Tournée du Jour</span>
                <span className="text-[10px] bg-sky-100 text-sky-800 px-1 rounded font-bold">Aujourd’hui</span>
              </div>
              <div className="flex items-baseline justify-between mt-1">
                <span className="text-xl font-bold font-mono text-sky-700">{kpis.programmeJourTotal}</span>
                <span className="text-[10px] text-sky-800 font-semibold">{kpis.tauxCouverture}% couvert</span>
              </div>
            </div>

            {/* Card 3: Visités aujourd'hui (Green) */}
            <div className="bg-emerald-50 border-2 border-emerald-600 rounded-xs p-2 flex flex-col justify-between shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-emerald-900">✅ Visités Aujourd’hui</span>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
              </div>
              <div className="flex items-baseline justify-between mt-1">
                <span className="text-xl font-bold font-mono text-emerald-700">{kpis.visitesAujourdhui}</span>
                <span className="text-[10px] font-bold text-emerald-800">Effectués (Vert)</span>
              </div>
            </div>

            {/* Card 4: Restants à visiter (Orange) */}
            <div className="bg-amber-50 border border-amber-500 rounded-xs p-2 flex flex-col justify-between shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-amber-950">⏳ Restants du Jour</span>
                <Clock className="w-3.5 h-3.5 text-amber-700" />
              </div>
              <div className="flex items-baseline justify-between mt-1">
                <span className="text-xl font-bold font-mono text-amber-800">{kpis.enAttenteAujourdhui}</span>
                <span className="text-[10px] text-amber-900 font-medium">À visiter</span>
              </div>
            </div>

            {/* Card 5: Clients en Retard (Red) */}
            <div className="bg-red-50 border-2 border-red-600 rounded-xs p-2 flex flex-col justify-between shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-red-900">🚨 Clients en Retard</span>
                <AlertTriangle className="w-3.5 h-3.5 text-red-600 animate-pulse" />
              </div>
              <div className="flex items-baseline justify-between mt-1">
                <span className="text-xl font-bold font-mono text-red-700">{kpis.enRetard}</span>
                <span className="text-[10px] bg-red-600 text-white px-1.5 py-0.2 rounded font-bold animate-pulse">
                  Alerte ({kpis.enRetard})
                </span>
              </div>
            </div>
          </div>

          {/* Tab Navigation Strip */}
          <div className="flex items-center gap-1 border-b border-[#7fa2c4] pt-1">
            <button
              type="button"
              onClick={() => setActiveTab('PROGRAMME_JOUR')}
              className={`h-8 px-4 rounded-t-xs text-xs font-bold border-t border-x border-[#7fa2c4] flex items-center gap-2 cursor-pointer ${
                activeTab === 'PROGRAMME_JOUR'
                  ? 'bg-white text-sky-950 border-b-white -mb-px z-10'
                  : 'bg-[#d0deeb] text-slate-700 hover:bg-white/60'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-sky-700" />
              <span>1. Programme de la Tournée du Jour ({programmeJourList.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('RETARDS')}
              className={`h-8 px-4 rounded-t-xs text-xs font-bold border-t border-x border-[#7fa2c4] flex items-center gap-2 cursor-pointer ${
                activeTab === 'RETARDS'
                  ? 'bg-red-50 text-red-950 border-red-500 border-b-red-50 -mb-px z-10'
                  : 'bg-[#d0deeb] text-slate-700 hover:bg-red-100/50'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
              <span>2. Liste des Clients en Retard ({retardsList.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('JOURNAL')}
              className={`h-8 px-4 rounded-t-xs text-xs font-bold border-t border-x border-[#7fa2c4] flex items-center gap-2 cursor-pointer ${
                activeTab === 'JOURNAL'
                  ? 'bg-white text-slate-900 border-b-white -mb-px z-10'
                  : 'bg-[#d0deeb] text-slate-700 hover:bg-white/60'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-slate-700" />
              <span>3. Journal Complet des Visites ({filteredJournalVisites.length})</span>
            </button>
          </div>

          {/* TAB 1: Programme du Jour Table */}
          {activeTab === 'PROGRAMME_JOUR' && (
            <div className="flex-1 bg-white border border-[#7fa2c4] rounded-xs overflow-auto flex flex-col">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                  <tr>
                    <th className="p-1.5 border-r border-[#7fa2c4] w-20">Code</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] min-w-[200px]">Client</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] min-w-[200px]">Secteur</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] text-center w-36">État de Visite</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] min-w-[220px]">Dernière Visite / Remarque</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] text-center w-28">Jours Prévus</th>
                    <th className="p-1.5 text-center w-28">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-sans">
                  {programmeJourList.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-400 italic">
                        Aucun client prévu dans la tournée pour ce vendeur aujourd’hui.
                      </td>
                    </tr>
                  ) : (
                    programmeJourList.map(({ client, evaluation }) => (
                      <tr
                        key={client.code}
                        className={`hover:bg-sky-50/80 transition ${
                          evaluation.isVisitedToday
                            ? 'bg-emerald-50/40'
                            : 'bg-white'
                        }`}
                      >
                        <td className="p-1.5 border-r border-[#7fa2c4] font-mono font-bold text-slate-900">
                          {client.code}
                        </td>
                        <td className="p-1.5 border-r border-[#7fa2c4] font-semibold text-slate-900">
                          {client.nom}
                        </td>
                        <td className="p-1.5 border-r border-[#7fa2c4] text-slate-700 font-medium">
                          {client.secteur}
                        </td>
                        <td className="p-1.5 border-r border-[#7fa2c4] text-center">
                          {evaluation.isVisitedToday ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 text-white shadow-2xs">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{evaluation.statusLabelFr}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-slate-950 shadow-2xs">
                              <Clock className="w-3 h-3" />
                              <span>À visiter aujourd’hui</span>
                            </span>
                          )}
                        </td>
                        <td className="p-1.5 border-r border-[#7fa2c4] text-slate-600">
                          {client.lastVisitIso ? (
                            <span className="font-mono text-[10px]">
                              {new Date(client.lastVisitIso).toLocaleDateString()} {client.notes ? `— ${client.notes}` : ''}
                            </span>
                          ) : (
                            <span className="italic text-slate-400">Aucune visite enregistrée</span>
                          )}
                        </td>
                        <td className="p-1.5 border-r border-[#7fa2c4] text-center text-[10px] font-medium text-slate-700">
                          {evaluation.scheduledDaysLabelsFr.join(', ')}
                        </td>
                        <td className="p-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              toast.info(`Localisation GPS du client ${client.nom}: [${client.lat}, ${client.lng}]`)
                              setShowGpsModal(true)
                            }}
                            className="px-2 py-0.5 rounded border border-[#7fa2c4] hover:bg-slate-100 font-semibold text-[10px] text-sky-800"
                          >
                            Localiser
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 2: Clients en Retard (Rouge) Table */}
          {activeTab === 'RETARDS' && (
            <div className="flex-1 bg-red-50/20 border-2 border-red-500 rounded-xs overflow-auto flex flex-col">
              <div className="bg-red-600 text-white px-3 py-1.5 flex items-center justify-between font-bold text-xs">
                <span className="flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Alerte Rupture de Fréquence: {retardsList.length} clients ont dépassé leur délai normal de visite</span>
                </span>
                <span className="text-[11px] font-normal">Classés par ordre de retard décroissant</span>
              </div>

              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-red-100/70 border-b border-red-300 text-red-950 font-bold sticky top-0">
                  <tr>
                    <th className="p-1.5 border-r border-red-200 w-20">Code</th>
                    <th className="p-1.5 border-r border-red-200 min-w-[200px]">Client</th>
                    <th className="p-1.5 border-r border-red-200 min-w-[200px]">Secteur</th>
                    <th className="p-1.5 border-r border-red-200 text-center w-36">Jours de Retard</th>
                    <th className="p-1.5 border-r border-red-200 min-w-[160px]">Dernière Visite</th>
                    <th className="p-1.5 border-r border-red-200 min-w-[220px]">Note / Motif constatés</th>
                    <th className="p-1.5 text-center w-28">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-red-200 font-sans">
                  {retardsList.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-emerald-700 font-bold text-sm">
                        🎉 Félicitations! Aucun client en retard pour ce vendeur. La tournée est 100% à jour.
                      </td>
                    </tr>
                  ) : (
                    retardsList.map(({ client, evaluation }) => (
                      <tr key={client.code} className="hover:bg-red-100/50 bg-red-50/30 transition">
                        <td className="p-1.5 border-r border-red-200 font-mono font-bold text-red-950">
                          {client.code}
                        </td>
                        <td className="p-1.5 border-r border-red-200 font-bold text-red-900">
                          {client.nom}
                        </td>
                        <td className="p-1.5 border-r border-red-200 text-slate-800 font-medium">
                          {client.secteur}
                        </td>
                        <td className="p-1.5 border-r border-red-200 text-center">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-600 text-white shadow-xs animate-pulse">
                            ⚠️ {evaluation.statusLabelAr} ({evaluation.statusLabelFr})
                          </span>
                        </td>
                        <td className="p-1.5 border-r border-red-200 font-mono text-[10px] text-slate-700">
                          {client.lastVisitIso ? new Date(client.lastVisitIso).toLocaleDateString() : 'Inconnue'}
                        </td>
                        <td className="p-1.5 border-r border-red-200 text-slate-800 italic">
                          {client.notes || '—'}
                        </td>
                        <td className="p-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              toast.info(`Client ${client.nom}: Programmer une visite prioritaire`)
                            }}
                            className="px-2 py-0.5 rounded bg-red-600 text-white hover:bg-red-700 font-bold text-[10px] shadow-2xs"
                          >
                            Priorité
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 3: Journal Complet des Visites Table */}
          {activeTab === 'JOURNAL' && (
            <div className="flex-1 bg-white border border-[#7fa2c4] rounded-xs overflow-auto flex flex-col">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                  <tr>
                    <th className="p-1.5 border-r border-[#7fa2c4] w-20">Code</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] min-w-[200px]">Client</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] min-w-[240px]">Remarque / Motif</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] w-24">Id Visite</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] min-w-[160px]">Utilisateur / Vendeur</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] w-24">Date</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] text-center w-20">Heure</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] text-center w-28">Durée</th>
                    <th className="p-1.5 min-w-[180px]">Agence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono">
                  {filteredJournalVisites.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-slate-400 font-sans italic">
                        Aucune visite enregistrée pour ces filtres.
                      </td>
                    </tr>
                  ) : (
                    filteredJournalVisites.map((v) => (
                      <tr key={v.id} className="hover:bg-sky-50">
                        <td className="p-1 border-r border-[#7fa2c4] font-bold text-slate-800">{v.codeClient}</td>
                        <td className="p-1 border-r border-[#7fa2c4] font-sans font-semibold text-slate-800">{v.client}</td>
                        <td className="p-1 border-r border-[#7fa2c4] font-sans text-slate-700">{v.remarque}</td>
                        <td className="p-1 border-r border-[#7fa2c4] text-sky-800">{v.id}</td>
                        <td className="p-1 border-r border-[#7fa2c4] font-sans font-bold text-slate-700">{v.utilisateur}</td>
                        <td className="p-1 border-r border-[#7fa2c4] font-sans">{v.date}</td>
                        <td className="p-1 border-r border-[#7fa2c4] text-center font-sans">{v.heure}</td>
                        <td className="p-1 border-r border-[#7fa2c4] text-center font-bold text-emerald-800">{v.dureeMinutes} min</td>
                        <td className="p-1 font-sans text-slate-700">{v.agence}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Footer: Statistics & Sub-Modals */}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="font-sans text-xs text-slate-800 font-medium">Nombre de Visites Traitées :</span>
                <input
                  readOnly
                  value={`${kpis.visitesAujourdhui},00`}
                  className="h-6 w-20 text-center bg-white border border-[#7fa2c4] rounded-xs font-mono font-bold text-emerald-800"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="font-sans text-xs text-slate-800 font-medium">Nombre de Retards Actifs :</span>
                <input
                  readOnly
                  value={`${kpis.enRetard},00`}
                  className="h-6 w-20 text-center bg-white border border-red-400 rounded-xs font-mono font-bold text-red-700"
                />
              </div>
            </div>

            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setShowSecteursModal(true)}
                className="h-7 px-4 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-xs font-medium text-slate-800 flex items-center gap-1.5 shadow-2xs cursor-pointer"
              >
                <Check className="w-3.5 h-3.5 text-slate-700" />
                <span>Détails Secteurs</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* GPS Map Modal */}
      {showGpsModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-[#edf3f8] border border-slate-400 rounded-sm shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="bg-white border-b border-slate-300 px-3 py-1 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-sky-700" />
                <span>Carte GPS & Itinéraire de Tournée (Vendeur: {selectedSellerCode})</span>
              </span>
              <button
                type="button"
                onClick={() => setShowGpsModal(false)}
                className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[10px]"
              >
                ✕
              </button>
            </div>

            <div className="p-4 flex flex-col gap-3 overflow-auto">
              <div className="bg-slate-900 text-slate-100 rounded p-3 flex flex-col gap-2 relative overflow-hidden min-h-[340px]">
                <div className="absolute inset-0 bg-radial from-slate-800 to-slate-950 opacity-90" />
                <div className="relative z-10 flex items-center justify-between border-b border-slate-700 pb-2">
                  <span className="text-xs font-semibold text-sky-400">Points Géolocalisés de la Tournée</span>
                  <div className="flex items-center gap-3">
                    <span className="text-[11px] text-slate-400">Total: {evaluatedClients.length} clients</span>
                    <button
                      type="button"
                      onClick={() => {
                        const stops = evaluatedClients
                          .filter(({ client }) => client.lat != null && client.lng != null)
                          .slice(0, 9)
                          .map(({ client }) => `${client.lat},${client.lng}`)
                        if (stops.length === 0) return
                        const dest = stops[stops.length - 1]
                        const wp = stops.slice(0, -1).join('|')
                        const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}${wp ? `&waypoints=${encodeURIComponent(wp)}` : ''}&travelmode=driving`
                        window.open(url, '_blank')
                      }}
                      className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Navigation className="w-3 h-3" />
                      <span>Itinéraire Google Maps</span>
                    </button>
                  </div>
                </div>

                <div className="relative z-10 flex-1 grid grid-cols-2 gap-3 mt-2 overflow-y-auto max-h-[300px]">
                  {evaluatedClients.map(({ client, evaluation }, idx) => (
                    <div
                      key={client.code}
                      className={`border rounded p-2 flex items-start justify-between gap-2.5 ${
                        evaluation.isVisitedToday
                          ? 'bg-emerald-950/60 border-emerald-600'
                          : evaluation.isOverdue
                          ? 'bg-red-950/60 border-red-500'
                          : 'bg-slate-800/80 border-slate-700'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                            evaluation.isVisitedToday
                              ? 'bg-emerald-500 text-slate-950'
                              : evaluation.isOverdue
                              ? 'bg-red-500 text-white'
                              : 'bg-sky-500 text-slate-950'
                          }`}
                        >
                          {idx + 1}
                        </div>
                        <div className="flex flex-col gap-0.5 text-xs min-w-0">
                          <span className="font-bold text-white truncate">
                            {client.nom} <span className="text-slate-400 font-normal">({client.code})</span>
                          </span>
                          <span className="text-[10px] text-slate-300 truncate">Secteur: {client.secteur}</span>
                          <span
                            className={`text-[10px] font-bold ${
                              evaluation.isVisitedToday
                                ? 'text-emerald-400'
                                : evaluation.isOverdue
                                ? 'text-red-400 animate-pulse'
                                : 'text-amber-400'
                            }`}
                          >
                            {evaluation.statusLabelFr}
                          </span>
                          <span className="text-[9px] text-slate-400 font-mono">
                            GPS: [{client.lat || 35.17}, {client.lng || -2.93}]
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const lat = client.lat || 35.174
                          const lng = client.lng || -2.9287
                          window.open(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`, '_blank')
                        }}
                        className="shrink-0 px-2 py-1 rounded bg-slate-700 hover:bg-sky-600 text-white text-[10px] flex items-center gap-1 cursor-pointer"
                        title="Localiser sur Google Maps"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowGpsModal(false)}
                  className="px-6 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 rounded text-xs font-medium text-slate-800 cursor-pointer"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Details Secteurs Modal */}
      {showSecteursModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-[#edf3f8] border border-slate-400 rounded-sm shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
            <div className="bg-white border-b border-slate-300 px-3 py-1 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">Taux de Couverture par Secteur</span>
              <button
                type="button"
                onClick={() => setShowSecteursModal(false)}
                className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[10px]"
              >
                ✕
              </button>
            </div>

            <div className="p-4 flex flex-col gap-3 overflow-auto">
              <table className="w-full text-left border-collapse text-xs bg-white border border-slate-300">
                <thead className="bg-[#f0f4f8] border-b border-slate-300 text-slate-800 font-semibold">
                  <tr>
                    <th className="p-2 border-r border-slate-200">Secteur</th>
                    <th className="p-2 border-r border-slate-200 text-center">Clients Prévus</th>
                    <th className="p-2 border-r border-slate-200 text-center">Visités (Vert)</th>
                    <th className="p-2 border-r border-slate-200 text-center">En Retard (Rouge)</th>
                    <th className="p-2 text-right">Taux de Couverture</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {Array.from(
                    evaluatedClients.reduce((acc, { client, evaluation }) => {
                      const sec = client.secteur || 'Sans Secteur'
                      const cur = acc.get(sec) || { total: 0, visited: 0, overdue: 0 }
                      cur.total += 1
                      if (evaluation.isVisitedToday) cur.visited += 1
                      if (evaluation.isOverdue) cur.overdue += 1
                      acc.set(sec, cur)
                      return acc
                    }, new Map<string, { total: number; visited: number; overdue: number }>())
                  ).map(([secName, st]) => {
                    const rate = st.total > 0 ? ((st.visited / st.total) * 100).toFixed(1) : '0.0'
                    return (
                      <tr key={secName} className="hover:bg-sky-50">
                        <td className="p-2 border-r border-slate-200 font-medium">{secName}</td>
                        <td className="p-2 border-r border-slate-200 text-center">{st.total}</td>
                        <td className="p-2 border-r border-slate-200 text-center font-bold text-emerald-700">{st.visited}</td>
                        <td className="p-2 border-r border-slate-200 text-center font-bold text-red-600">{st.overdue}</td>
                        <td className={`p-2 text-right font-bold ${Number(rate) >= 70 ? 'text-emerald-700' : Number(rate) > 0 ? 'text-sky-800' : 'text-red-700'}`}>
                          {rate}%
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowSecteursModal(false)}
                  className="px-6 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 rounded text-xs font-medium text-slate-800 cursor-pointer"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function VisitesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-500 font-sans">Chargement des Visites...</div>}>
      <VisitesContent />
    </Suspense>
  )
}
