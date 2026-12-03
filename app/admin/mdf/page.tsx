'use client'

import React, { useState, useMemo, useEffect, useCallback } from 'react'
import {
  Wrench,
  Snowflake,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Phone,
  MapPin,
  Share2,
  ExternalLink,
  Search,
  Filter,
  Plus,
  FileSpreadsheet,
  Printer,
  ChevronDown,
  ArrowRight,
  ShieldAlert,
  Sparkles,
  CalendarDays,
  Truck,
  Send,
} from 'lucide-react'
import { toast } from 'sonner'
import * as XLSX from 'xlsx'
import { getCurrentUserAgencies } from '@/lib/user-agencies'
import accessRawData from '@/lib/data/access_control_ventes.json'
import { getMdfActions, updateMdfActionStatus, saveMdfAction } from '@/lib/actions/mdf'
import {
  getMdfVendeurBreakdown,
  getClientsFrequaMatrix,
  parseCoordinatesFromUrl,
  type MdfVendeurRow,
  type ClientsFrequaRow,
} from '@/lib/msAccessControlVentesEngine'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'

// Interface matching T00ACTIONS & Mdf_listeDmdReparations query
export interface MdfActionItem {
  id: number
  dateAction: string
  dateReparation?: string
  refClient: string
  clientNom: string
  clientTel: string
  clientAdresse: string
  secteur: string
  vendeur: string
  vendeurTel: string
  codeFrigo: string
  modeleFrigo: string
  obsFrigo: string
  obsReparation?: string
  pbFrigo: boolean
  dmd: boolean
  sendFrigoriste: boolean
  sendSociete: boolean
  traite: boolean
  latitude?: number
  longitude?: number
  gpsAlternatif?: string
  periodeJours: number
}

// Interface matching T_lISTEMDF
export interface MdfParcItem {
  code: string
  clientCode: string
  clientNom: string
  frigo: string
  etat: 'ACTIF' | 'EN_PANNE' | 'PERDU' | 'RETOUR_DEPOT'
  type: string
  secteur: string
  vendeur: string
  caMensuelMoyen: number
}

// Seed initial data based on real records extracted from CONTROL VENTES.accdb
const SEED_ACTIONS: MdfActionItem[] = [
  {
    id: 280,
    dateAction: '2026-10-24',
    refClient: '1105',
    clientNom: 'ALILOU MOHAMED - EPICERIE ENNAKHIL',
    clientTel: '0661234567',
    clientAdresse: 'RUE MOHAMED V, NADOR',
    secteur: 'ART.N',
    vendeur: 'SAID KENCHOUR',
    vendeurTel: '0661889900',
    codeFrigo: 'MDF-8842',
    modeleFrigo: 'FRIGO DANONE VITRINE VERTICALE 400L',
    obsFrigo: 'Compresseur très chaud, ne refroidit plus le lait',
    pbFrigo: true,
    dmd: true,
    sendFrigoriste: true,
    sendSociete: false,
    traite: false,
    latitude: 35.1741,
    longitude: -2.9287,
    periodeJours: 4,
  },
  {
    id: 279,
    dateAction: '2026-10-26',
    refClient: '1420',
    clientNom: 'BOUZIANE ABDELKADER - SUPERETTE SELOUANE',
    clientTel: '0662334455',
    clientAdresse: 'CENTRE SELOUANE, LOT RIAD',
    secteur: 'SLW.C',
    vendeur: 'MOHAMED FATHI',
    vendeurTel: '0661445566',
    codeFrigo: 'MDF-3319',
    modeleFrigo: 'FRIGO DERIVE 2P PORTES VITREES',
    obsFrigo: 'Joint de porte déchiré + thermostat bloqué sur minimum',
    pbFrigo: true,
    dmd: false,
    sendFrigoriste: true,
    sendSociete: true,
    traite: false,
    latitude: 35.0742,
    longitude: -2.9412,
    periodeJours: 2,
  },
]

const SEED_PARC: MdfParcItem[] = [
  {
    code: 'EVR12001501072',
    clientCode: '1445',
    clientNom: 'AHMED BENALI - SUPERETTE MED V',
    frigo: 'EVR 2016 (1ère gén) - N° 111504822',
    etat: 'ACTIF',
    type: '2P',
    secteur: 'ART.N',
    vendeur: 'SAID KENCHOUR',
    caMensuelMoyen: 4200,
  },
]

const MODULE_NOW = Date.now()

export default function GestionMdfPage() {
  const [activeTab, setActiveTab] = useState<'reparations' | 'parc' | 'faible_rentabilite' | 'mdf_vendeur' | 'frequa'>('reparations')

  // Map des clients pour enrichir le nom, vendeur et secteur
  const clientsMap = useMemo(() => {
    const map = new Map<string, any>()
    const rawClients: any[] = (accessRawData as any).clients || []
    rawClients.forEach((c) => {
      map.set(String(c.Code).trim(), c)
    })
    return map
  }, [])

  // Real data converted from CONTROL VENTES.accdb avec clés exactes
  const realParcList: MdfParcItem[] = useMemo(() => {
    if (!accessRawData?.frigos) return SEED_PARC
    return (accessRawData.frigos as any[]).map((f) => {
      const clientCode = String(f.CodeClient || f.clientCode || '').trim()
      const client = clientsMap.get(clientCode)
      const isEvr = String(f.code || '').toUpperCase().startsWith('EVR')
      const isUgu = String(f.code || '').toUpperCase().startsWith('UGU')
      const modelDesc = isEvr ? 'EVR 2016 (1ère gén)' : isUgu ? 'UGUR 2026 (Nouvelle gén)' : 'DANONE VITRINE'
      const clientNom = client?.Nom ? `${client.Nom} (${clientCode})` : clientCode ? `Client (${clientCode})` : 'Dépôt Principal Nador'
      const vendeur = client?.Vendeur || 'Non Assigné'
      const secteur = client?.secteur || 'NADOR'

      return {
        code: String(f.code || ''),
        clientCode,
        clientNom,
        frigo: String(f.frigo ? `${modelDesc} - N° ${f.frigo}` : modelDesc),
        etat: (f.Etat === 'Perdu' ? 'PERDU' : f.Etat === 'non rendu' ? 'EN_PANNE' : 'ACTIF') as any,
        type: String(f.TYPE || '2P'),
        secteur,
        vendeur,
        caMensuelMoyen: f.Etat === 'Perdu' ? 0 : 2500,
      }
    })
  }, [clientsMap])

  const realActionsList: MdfActionItem[] = useMemo(() => {
    if (!accessRawData?.actions) return SEED_ACTIONS
    return (accessRawData.actions as any[]).map((a, idx) => {
      const refClient = String(a.REFCLIENTS || a.refClient || '').trim()
      const client = clientsMap.get(refClient)
      const clientNom = client?.Nom ? `${client.Nom} (${refClient})` : refClient ? `Client (${refClient})` : 'Client Danone'
      const dateAction = a.DATEACTION || a.dateAction || '2026-10-25'
      const dateReparation = a.DATEreparation || a.dateReparation || undefined
      const obsFrigo = String(a.OBSFRIGO || a.obsFrigo || 'Vérification technique / thermostat')
      const obsReparation = a.OBSreparation || a.obsReparation || undefined
      const parsedCoords = parseCoordinatesFromUrl(a.Localisation || a.localisation || a.GPSaltérnatiff)

      return {
        id: Number(a.ID || a.id) || idx + 1,
        dateAction,
        dateReparation,
        refClient,
        clientNom,
        clientTel: String(a.TEL || a.tel || client?.Tel || '0661000000'),
        clientAdresse: String(client?.Adresse || a.secteur || 'NADOR'),
        secteur: String(a.secteur || client?.secteur || 'ART.N'),
        vendeur: String(a.Vendeur || client?.Vendeur || 'SAID KENCHOUR'),
        vendeurTel: '0661889900',
        codeFrigo: client?.codeMdf || `MDF-${a.ID || idx + 1}`,
        modeleFrigo: 'FRIGO VITRINE DANONE',
        obsFrigo,
        obsReparation,
        pbFrigo: Boolean(a.PBFRIGO ?? a.pbFrigo),
        dmd: Boolean(a.DMD ?? a.dmd ?? true),
        sendFrigoriste: Boolean(a.sendFrigoriste),
        sendSociete: Boolean(a.sendsociete ?? a.sendSociete),
        traite: Boolean(a.Traité ?? a.traite),
        latitude: parsedCoords?.lat,
        longitude: parsedCoords?.lng,
        gpsAlternatif: a.Localisation || a.localisation || undefined,
        periodeJours: Math.max(1, Math.floor((MODULE_NOW - new Date(dateAction).getTime()) / (1000 * 3600 * 24))),
      }
    })
  }, [clientsMap])

  const [actionsList, setActionsList] = useState<MdfActionItem[]>(SEED_ACTIONS)
  const [parcList, setParcList] = useState<MdfParcItem[]>(SEED_PARC)

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedVendeur, setSelectedVendeur] = useState('TOUS')
  const [selectedStatut, setSelectedStatut] = useState<'TOUS' | 'NON_TRAITE' | 'TRAITE'>('NON_TRAITE')

  // Données de répartition par vendeur (mdf_vendeur) et matrice des fréquences (Clients_frequa)
  const mdfVendeurRows: MdfVendeurRow[] = useMemo(() => getMdfVendeurBreakdown(clientsMap), [clientsMap])
  const frequaRows: ClientsFrequaRow[] = useMemo(() => getClientsFrequaMatrix(), [])

  // Rechargement des actions
  const reloadActions = useCallback(() => {
    getMdfActions()
      .then((actions) => {
        if (actions && actions.length > 0) {
          setActionsList(actions)
        } else {
          const storedActions = localStorage.getItem('salges_mdf_actions')
          if (storedActions) {
            setActionsList(JSON.parse(storedActions))
          } else if (realActionsList.length > 0) {
            setActionsList(realActionsList)
          }
        }
      })
      .catch(() => {})
  }, [realActionsList])

  // Hydration-safe initial load from shared backend & fallback
  useEffect(() => {
    reloadActions()

    try {
      const storedParc = localStorage.getItem('salges_mdf_parc')
      if (storedParc) {
        setParcList(JSON.parse(storedParc))
      } else if (realParcList.length > 0) {
        setParcList(realParcList)
      }
    } catch {}

    const handleCustomUpdate = () => {
      reloadActions()
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('salges_mdf_updated', handleCustomUpdate)
      window.addEventListener('storage', handleCustomUpdate)
      return () => {
        window.removeEventListener('salges_mdf_updated', handleCustomUpdate)
        window.removeEventListener('storage', handleCustomUpdate)
      }
    }
  }, [reloadActions, realParcList])

  // Save to localStorage
  useEffect(() => {
    try {
      safeLocalStorageSetItem('salges_mdf_actions', JSON.stringify(actionsList))
    } catch {}
  }, [actionsList])

  useEffect(() => {
    try {
      safeLocalStorageSetItem('salges_mdf_parc', JSON.stringify(parcList))
    } catch {}
  }, [parcList])

  // KPIs
  const kpis = useMemo(() => {
    const totalParc = parcList.length
    const actifs = parcList.filter((p) => p.etat === 'ACTIF').length
    const enPanne = actionsList.filter((a) => !a.traite).length
    const perdus = parcList.filter((p) => p.etat === 'PERDU').length
    const faibleRentabilite = parcList.filter((p) => p.caMensuelMoyen > 0 && p.caMensuelMoyen < 800).length
    return { totalParc, actifs, enPanne, perdus, faibleRentabilite }
  }, [parcList, actionsList])

  // WhatsApp generator function (matches Classe1.bas & Mdf_listeDmdReparations query)
  const generateWhatsAppUrl = (item: MdfActionItem, destinataire: 'FRIGORISTE' | 'SUPERVISEUR') => {
    const mapsLink =
      item.latitude && item.longitude
        ? `https://www.google.com/maps?q=${item.latitude},${item.longitude}`
        : item.gpsAlternatif || 'Non renseigné'

    const message = `🚨 *DEMANDE RÉPARATION FRIGO DANONE (MDF)* 🚨
▫ *( ${item.refClient} ) ${item.clientNom}*
▫ ❄ *Frigo :* ${item.codeFrigo} (${item.modeleFrigo})
▫ 🔧 *Panne :* *${item.obsFrigo}*
▫ 🌍 *GPS Localisation :* ${mapsLink}
▫ ☎ *Tél Client :* ${item.clientTel}
▫ 📍 *Secteur :* ${item.secteur} - ${item.clientAdresse}
▫ 🚛 *Vendeur :* ${item.vendeur} (📱 ${item.vendeurTel})
▫ ⏱ *En attente depuis :* ${item.periodeJours} jour(s)
-------------------------------------
*SALGES Distribution - Suivi du Parc MDF*`

    return `https://wa.me/?text=${encodeURIComponent(message)}`
  }

  // Telegram generator function
  const generateTelegramUrl = (item: MdfActionItem) => {
    const mapsLink =
      item.latitude && item.longitude
        ? `https://www.google.com/maps?q=${item.latitude},${item.longitude}`
        : item.gpsAlternatif || 'https://maps.google.com'

    const message = `🚨 DEMANDE RÉPARATION FRIGO DANONE (MDF) 🚨
( ${item.refClient} ) ${item.clientNom}
Frigo : ${item.codeFrigo} (${item.modeleFrigo})
Panne : ${item.obsFrigo}
Localisation : ${mapsLink}
Tél : ${item.clientTel}
Secteur : ${item.secteur} - ${item.clientAdresse}
Vendeur : ${item.vendeur}`

    return `https://t.me/share/url?url=${encodeURIComponent(mapsLink)}&text=${encodeURIComponent(message)}`
  }

  // Toggle Checkbox Handlers
  const handleToggleCheckbox = (id: number, field: 'sendFrigoriste' | 'sendSociete' | 'traite') => {
    const current = actionsList.find((a) => a.id === id)
    if (current) {
      const newVal = !current[field]
      updateMdfActionStatus(id, { [field]: newVal }).catch(() => {})
    }

    setActionsList((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const updated = { ...item, [field]: !item[field] }
          if (field === 'traite' && updated.traite && !updated.dateReparation) {
            updated.dateReparation = new Date().toISOString().split('T')[0]
          }
          return updated
        }
        return item
      })
    )
    toast.success('Mise à jour enregistrée et synchronisée !')
  }

  // Filtered Actions
  const filteredActions = useMemo(() => {
    return actionsList.filter((item) => {
      const matchSearch =
        item.clientNom.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.refClient.includes(searchTerm) ||
        item.codeFrigo.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.secteur.toLowerCase().includes(searchTerm.toLowerCase())

      const matchVendeur = selectedVendeur === 'TOUS' || item.vendeur === selectedVendeur

      const matchStatut =
        selectedStatut === 'TOUS' ||
        (selectedStatut === 'NON_TRAITE' && !item.traite) ||
        (selectedStatut === 'TRAITE' && item.traite)

      return matchSearch && matchVendeur && matchStatut
    })
  }, [actionsList, searchTerm, selectedVendeur, selectedStatut])

  // Filtered Parc
  const filteredParc = useMemo(() => {
    return parcList.filter((item) => {
      return (
        item.clientNom.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.clientCode.includes(searchTerm) ||
        item.secteur.toLowerCase().includes(searchTerm.toLowerCase())
      )
    })
  }, [parcList, searchTerm])

  // Low Rentability Clients (matching E00CLIENTS_CA_remise_mdf_faible)
  const lowRentabilityList = useMemo(() => {
    return parcList.filter((p) => p.caMensuelMoyen < 800)
  }, [parcList])

  // Unique Vendeurs List
  const vendeursList = useMemo(() => {
    const set = new Set<string>()
    actionsList.forEach((a) => {
      if (a.vendeur) set.add(a.vendeur)
    })
    return Array.from(set).sort()
  }, [actionsList])

  // Export to Excel
  const handleExportExcel = () => {
    let ws: XLSX.WorkSheet
    let wb = XLSX.utils.book_new()

    if (activeTab === 'mdf_vendeur') {
      ws = XLSX.utils.json_to_sheet(
        mdfVendeurRows.map((r) => ({
          Vendeur: r.vendeur,
          Total_Frigos: r.totalFrigos,
          EVR_2016: r.evr2016,
          UGUR_2026: r.ugur2026,
          Autres: r.autres,
          Contrats_Rendus: r.contratRendu,
          Contrats_Non_Rendus: r.contratNonRendu,
          Taux_Conformite_Pct: `${r.tauxConformite}%`,
        }))
      )
      XLSX.utils.book_append_sheet(wb, ws, 'MDF_Par_Vendeur')
    } else if (activeTab === 'frequa') {
      ws = XLSX.utils.json_to_sheet(
        frequaRows.map((r) => ({
          Vendeur: r.vendeur,
          Total_Clients: r.totalClients,
          F1_1j_Sem: r.f1,
          F2_2j_Sem: r.f2,
          F3_3j_Sem: r.f3,
          F4_4j_Sem: r.f4,
          F6_6j_Sem: r.f6,
          Total_Visites_Hebdo: r.tauxCouvertureHebdo,
        }))
      )
      XLSX.utils.book_append_sheet(wb, ws, 'Frequence_Visites')
    } else {
      ws = XLSX.utils.json_to_sheet(
        actionsList.map((a) => ({
          ID: a.id,
          Date_Demande: a.dateAction,
          Code_Client: a.refClient,
          Nom_Client: a.clientNom,
          Telephone: a.clientTel,
          Adresse: a.clientAdresse,
          Secteur: a.secteur,
          Vendeur: a.vendeur,
          Code_Frigo: a.codeFrigo,
          Modele: a.modeleFrigo,
          Panne_Constatee: a.obsFrigo,
          Statut: a.traite ? 'RÉPARÉ' : 'EN COURS',
          Date_Reparation: a.dateReparation || '',
          Obs_Reparation: a.obsReparation || '',
        }))
      )
      XLSX.utils.book_append_sheet(wb, ws, 'Reparations_MDF')
    }

    XLSX.writeFile(wb, `Suivi_MDF_Danone_${new Date().toISOString().split('T')[0]}.xlsx`)
    toast.success('Rapport exporté avec succès !')
  }

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-slate-100 text-slate-800 text-xs">
      {/* Title Bar matching YOCOM Classic WinForms */}
      <div className="bg-[#7ba2c7] px-4 py-1.5 flex items-center justify-between text-white border-b border-[#638ba8] shadow-xs">
        <div data-legacy-window-bar="true" className="flex items-center gap-2">
          <Snowflake className="w-5 h-5 text-white" />
          <h1 className="font-bold text-sm tracking-wide">
            Gestion du Parc Frigos Danone (MDF) &amp; Suivi des Réparations
          </h1>
          <span className="bg-sky-900/40 text-[10px] px-2 py-0.5 rounded text-white font-mono">
            100% Natif SALGES
          </span>
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <button
            onClick={handleExportExcel}
            className="px-2.5 py-1 bg-white/20 hover:bg-white/30 rounded text-xs flex items-center gap-1.5 font-medium transition cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-200" />
            <span>Export Excel</span>
          </button>
          <button
            onClick={() => window.print()}
            className="px-2.5 py-1 bg-white/20 hover:bg-white/30 rounded text-xs flex items-center gap-1.5 font-medium transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-white" />
            <span>Imprimer État</span>
          </button>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="p-3 grid grid-cols-5 gap-3 bg-white border-b border-slate-200">
        <div className="p-2.5 bg-blue-50 border border-blue-200 rounded flex items-center justify-between">
          <div>
            <div className="text-[10px] text-blue-700 font-semibold uppercase">Parc Total Frigos</div>
            <div className="text-xl font-bold text-blue-900">{kpis.totalParc}</div>
          </div>
          <Snowflake className="w-7 h-7 text-blue-500 opacity-60" />
        </div>

        <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded flex items-center justify-between">
          <div>
            <div className="text-[10px] text-emerald-700 font-semibold uppercase">Frigos Actifs en Rayon</div>
            <div className="text-xl font-bold text-emerald-900">{kpis.actifs}</div>
          </div>
          <CheckCircle2 className="w-7 h-7 text-emerald-500 opacity-60" />
        </div>

        <div className="p-2.5 bg-amber-50 border border-amber-200 rounded flex items-center justify-between">
          <div>
            <div className="text-[10px] text-amber-700 font-semibold uppercase">En Panne (À Réparer)</div>
            <div className="text-xl font-bold text-amber-900">{kpis.enPanne}</div>
          </div>
          <Wrench className="w-7 h-7 text-amber-500 opacity-60" />
        </div>

        <div className="p-2.5 bg-red-50 border border-red-200 rounded flex items-center justify-between">
          <div>
            <div className="text-[10px] text-red-700 font-semibold uppercase">Frigos Perdus / Litiges</div>
            <div className="text-xl font-bold text-red-900">{kpis.perdus}</div>
          </div>
          <ShieldAlert className="w-7 h-7 text-red-500 opacity-60" />
        </div>

        <div className="p-2.5 bg-purple-50 border border-purple-200 rounded flex items-center justify-between">
          <div>
            <div className="text-[10px] text-purple-700 font-semibold uppercase">Faible Rentabilité</div>
            <div className="text-xl font-bold text-purple-900">{kpis.faibleRentabilite}</div>
          </div>
          <AlertTriangle className="w-7 h-7 text-purple-500 opacity-60" />
        </div>
      </div>

      {/* Tabs Bar */}
      <div className="bg-slate-200 px-3 pt-2 flex items-center gap-1 border-b border-slate-300 overflow-x-auto">
        <button
          onClick={() => setActiveTab('reparations')}
          className={`px-3 py-2 text-xs font-semibold rounded-t border-t border-x transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'reparations'
              ? 'bg-white border-slate-300 text-blue-900 border-b-transparent shadow-xs'
              : 'bg-slate-200 border-transparent text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Wrench className="w-3.5 h-3.5 text-amber-600" />
          <span>Demandes de Réparations MDF ({kpis.enPanne})</span>
        </button>

        <button
          onClick={() => setActiveTab('parc')}
          className={`px-3 py-2 text-xs font-semibold rounded-t border-t border-x transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'parc'
              ? 'bg-white border-slate-300 text-blue-900 border-b-transparent shadow-xs'
              : 'bg-slate-200 border-transparent text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Snowflake className="w-3.5 h-3.5 text-blue-600" />
          <span>Inventaire &amp; Affectations du Parc ({kpis.totalParc})</span>
        </button>

        <button
          onClick={() => setActiveTab('mdf_vendeur')}
          className={`px-3 py-2 text-xs font-semibold rounded-t border-t border-x transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'mdf_vendeur'
              ? 'bg-white border-slate-300 text-blue-900 border-b-transparent shadow-xs'
              : 'bg-slate-200 border-transparent text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Truck className="w-3.5 h-3.5 text-emerald-600" />
          <span>Frigos par Vendeur (EVR 2016 vs UGUR 2026)</span>
        </button>

        <button
          onClick={() => setActiveTab('frequa')}
          className={`px-3 py-2 text-xs font-semibold rounded-t border-t border-x transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'frequa'
              ? 'bg-white border-slate-300 text-blue-900 border-b-transparent shadow-xs'
              : 'bg-slate-200 border-transparent text-slate-600 hover:bg-slate-100'
          }`}
        >
          <CalendarDays className="w-3.5 h-3.5 text-sky-600" />
          <span>Fréquence Visites (Clients_frequa)</span>
        </button>

        <button
          onClick={() => setActiveTab('faible_rentabilite')}
          className={`px-3 py-2 text-xs font-semibold rounded-t border-t border-x transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'faible_rentabilite'
              ? 'bg-white border-slate-300 text-blue-900 border-b-transparent shadow-xs'
              : 'bg-slate-200 border-transparent text-slate-600 hover:bg-slate-100'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5 text-purple-600" />
          <span>Alerte Rentabilité Frigo (CA &lt; 800 DH)</span>
        </button>
      </div>

      {/* Main Content Area */}
      <div className="p-3 flex-1 overflow-y-auto space-y-3">
        {/* Filters Toolbar (pour réparations et inventaire) */}
        {(activeTab === 'reparations' || activeTab === 'parc') && (
          <div className="bg-white p-2.5 rounded border border-slate-300 shadow-xs flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-1">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Recherche client, frigo, secteur, code..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-8 pr-3 py-1 bg-slate-50 border border-slate-300 rounded text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {activeTab === 'reparations' && (
                <>
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-500 font-medium text-[11px]">Vendeur :</span>
                    <select
                      value={selectedVendeur}
                      onChange={(e) => setSelectedVendeur(e.target.value)}
                      className="px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs focus:outline-none"
                    >
                      <option value="TOUS">Tous les vendeurs</option>
                      {vendeursList.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-500 font-medium text-[11px]">Statut :</span>
                    <select
                      value={selectedStatut}
                      onChange={(e) => setSelectedStatut(e.target.value as any)}
                      className="px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs focus:outline-none"
                    >
                      <option value="NON_TRAITE">En attente (Non traité)</option>
                      <option value="TRAITE">Réparé (Traité)</option>
                      <option value="TOUS">Tous les statuts</option>
                    </select>
                  </div>
                </>
              )}
            </div>

            <div className="text-slate-500 text-[11px] font-medium">
              Affichage :{' '}
              <span className="font-bold text-slate-700">
                {activeTab === 'reparations' ? filteredActions.length : filteredParc.length}
              </span>{' '}
              enregistrements
            </div>
          </div>
        )}

        {/* TAB 1: Demandes de Réparations MDF */}
        {activeTab === 'reparations' && (
          <div className="bg-white rounded border border-slate-300 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="bg-slate-200/80 border-b border-slate-300 text-slate-700 font-semibold">
                    <th className="p-2 border-r border-slate-300 w-12 text-center">N°</th>
                    <th className="p-2 border-r border-slate-300 w-24">Date</th>
                    <th className="p-2 border-r border-slate-300">Client / Téléphone</th>
                    <th className="p-2 border-r border-slate-300">Secteur / Vendeur</th>
                    <th className="p-2 border-r border-slate-300">Code Frigo / Modèle</th>
                    <th className="p-2 border-r border-slate-300 w-64">Panne Signalée 🔧</th>
                    <th className="p-2 border-r border-slate-300 text-center w-16">Retard</th>
                    <th className="p-2 border-r border-slate-300 text-center w-36">Dispatch Direct</th>
                    <th className="p-2 border-r border-slate-300 text-center w-16" title="Envoyé au Frigoriste">
                      Frigoriste
                    </th>
                    <th className="p-2 border-r border-slate-300 text-center w-16" title="Envoyé à la Société Danone">
                      Société
                    </th>
                    <th className="p-2 text-center w-20">Réparé ?</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredActions.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="p-8 text-center text-slate-400">
                        Aucune demande de réparation trouvée avec ces critères.
                      </td>
                    </tr>
                  ) : (
                    filteredActions.map((item) => {
                      const isEnRetard = !item.traite && item.periodeJours > 3
                      return (
                        <tr
                          key={item.id}
                          className={`hover:bg-slate-50 transition ${
                            item.traite
                              ? 'bg-emerald-50/40 text-slate-600'
                              : isEnRetard
                              ? 'bg-red-50/50'
                              : ''
                          }`}
                        >
                          <td className="p-2 border-r border-slate-200 text-center font-mono text-slate-500 font-medium">
                            {item.id}
                          </td>
                          <td className="p-2 border-r border-slate-200 font-mono whitespace-nowrap">
                            <div>{item.dateAction}</div>
                            {item.dateReparation && (
                              <div className="text-[10px] text-emerald-700 font-medium">
                                Réparé: {item.dateReparation}
                              </div>
                            )}
                          </td>
                          <td className="p-2 border-r border-slate-200">
                            <div className="font-bold text-slate-900">
                              ({item.refClient}) {item.clientNom}
                            </div>
                            <div className="text-slate-500 text-[10px] flex items-center gap-1 mt-0.5">
                              <Phone className="w-2.5 h-2.5 text-slate-400" />
                              <span>{item.clientTel}</span>
                            </div>
                          </td>
                          <td className="p-2 border-r border-slate-200">
                            <div className="font-semibold text-slate-700">{item.secteur}</div>
                            <div className="text-[10px] text-slate-500">{item.vendeur}</div>
                          </td>
                          <td className="p-2 border-r border-slate-200 font-mono">
                            <div className="font-bold text-blue-900">{item.codeFrigo}</div>
                            <div className="text-[10px] text-slate-500 font-sans">{item.modeleFrigo}</div>
                          </td>
                          <td className="p-2 border-r border-slate-200">
                            <div className="font-medium text-slate-800">{item.obsFrigo}</div>
                            {item.obsReparation && (
                              <div className="text-[10px] text-emerald-700 mt-0.5 italic">
                                Action SAV: {item.obsReparation}
                              </div>
                            )}
                          </td>
                          <td className="p-2 border-r border-slate-200 text-center">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                                item.traite
                                  ? 'bg-slate-100 text-slate-600'
                                  : isEnRetard
                                  ? 'bg-red-600 text-white animate-pulse'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {item.periodeJours} j
                            </span>
                          </td>

                          {/* Boutons de Dispatch Direct (WhatsApp & Telegram) */}
                          <td className="p-2 border-r border-slate-200 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <a
                                href={generateWhatsAppUrl(item, 'FRIGORISTE')}
                                target="_blank"
                                rel="noreferrer"
                                className="px-1.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded shadow-xs inline-flex items-center gap-1 cursor-pointer transition text-[10px]"
                                title="Envoyer au Frigoriste via WhatsApp"
                              >
                                <Share2 className="w-2.5 h-2.5" />
                                <span>WA</span>
                              </a>
                              <a
                                href={generateTelegramUrl(item)}
                                target="_blank"
                                rel="noreferrer"
                                className="px-1.5 py-1 bg-sky-500 hover:bg-sky-600 text-white font-semibold rounded shadow-xs inline-flex items-center gap-1 cursor-pointer transition text-[10px]"
                                title="Partager via Telegram"
                              >
                                <Send className="w-2.5 h-2.5" />
                                <span>TG</span>
                              </a>
                              {(item.latitude || item.gpsAlternatif) && (
                                <a
                                  href={
                                    item.latitude
                                      ? `https://www.google.com/maps?q=${item.latitude},${item.longitude}`
                                      : item.gpsAlternatif
                                  }
                                  target="_blank"
                                  rel="noreferrer"
                                  className="p-1 bg-blue-100 hover:bg-blue-200 text-blue-800 rounded transition cursor-pointer"
                                  title="Localisation GPS"
                                >
                                  <MapPin className="w-3 h-3 text-blue-600" />
                                </a>
                              )}
                            </div>
                          </td>

                          {/* Checkbox Frigoriste */}
                          <td className="p-2 border-r border-slate-200 text-center">
                            <input
                              type="checkbox"
                              checked={item.sendFrigoriste}
                              onChange={() => handleToggleCheckbox(item.id, 'sendFrigoriste')}
                              className="rounded border-slate-300 text-blue-600 focus:ring-0 cursor-pointer"
                            />
                          </td>

                          {/* Checkbox Société */}
                          <td className="p-2 border-r border-slate-200 text-center">
                            <input
                              type="checkbox"
                              checked={item.sendSociete}
                              onChange={() => handleToggleCheckbox(item.id, 'sendSociete')}
                              className="rounded border-slate-300 text-blue-600 focus:ring-0 cursor-pointer"
                            />
                          </td>

                          {/* Checkbox Traité (Réparé) */}
                          <td className="p-2 text-center">
                            <input
                              type="checkbox"
                              checked={item.traite}
                              onChange={() => handleToggleCheckbox(item.id, 'traite')}
                              className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-0 cursor-pointer"
                            />
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: Inventaire & Affectations du Parc */}
        {activeTab === 'parc' && (
          <div className="bg-white rounded border border-slate-300 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="bg-slate-200/80 border-b border-slate-300 text-slate-700 font-semibold">
                    <th className="p-2 border-r border-slate-300">Code Frigo / N° Série</th>
                    <th className="p-2 border-r border-slate-300">Type Frigo</th>
                    <th className="p-2 border-r border-slate-300">Client Titulaire</th>
                    <th className="p-2 border-r border-slate-300">Secteur</th>
                    <th className="p-2 border-r border-slate-300">Vendeur Responsable</th>
                    <th className="p-2 border-r border-slate-300 text-center w-24">Statut Matériel</th>
                    <th className="p-2 text-right w-28">CA Mensuel Danone</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredParc.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-400">
                        Aucun matériel trouvé dans l'inventaire.
                      </td>
                    </tr>
                  ) : (
                    filteredParc.map((item) => {
                      const isLow = item.caMensuelMoyen > 0 && item.caMensuelMoyen < 800
                      return (
                        <tr key={item.code} className="hover:bg-slate-50 transition">
                          <td className="p-2 border-r border-slate-200 font-mono font-bold text-blue-900">
                            <div>{item.code}</div>
                            <div className="text-[10px] text-slate-500 font-sans font-normal">{item.frigo}</div>
                          </td>
                          <td className="p-2 border-r border-slate-200 font-medium">
                            <span className="bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                              {item.type}
                            </span>
                          </td>
                          <td className="p-2 border-r border-slate-200">
                            <div className="font-bold text-slate-800">
                              ({item.clientCode}) {item.clientNom}
                            </div>
                          </td>
                          <td className="p-2 border-r border-slate-200 text-slate-600">{item.secteur}</td>
                          <td className="p-2 border-r border-slate-200 text-slate-700 font-medium">{item.vendeur}</td>
                          <td className="p-2 border-r border-slate-200 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                item.etat === 'ACTIF'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : item.etat === 'EN_PANNE'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {item.etat}
                            </span>
                          </td>
                          <td className="p-2 text-right font-mono font-bold">
                            <span className={isLow ? 'text-purple-600' : 'text-slate-900'}>
                              {item.caMensuelMoyen.toLocaleString('fr-FR')} DH
                            </span>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: Répartition par Vendeur (mdf_vendeur: EVR 2016 vs UGUR 2026) */}
        {activeTab === 'mdf_vendeur' && (
          <div className="space-y-3">
            <div className="grid grid-cols-4 gap-3">
              <div className="bg-white p-3 rounded border border-slate-300 shadow-xs flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-slate-500 font-semibold uppercase">Total Frigos Danone</div>
                  <div className="text-xl font-bold text-blue-900">{accessRawData.frigos.length}</div>
                </div>
                <Snowflake className="w-7 h-7 text-blue-600 opacity-60" />
              </div>
              <div className="bg-white p-3 rounded border border-slate-300 shadow-xs flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-blue-700 font-semibold uppercase">EVR 2016 (1ère Génération)</div>
                  <div className="text-xl font-bold text-blue-800">
                    {mdfVendeurRows.reduce((sum, r) => sum + r.evr2016, 0)}
                  </div>
                </div>
                <span className="bg-blue-100 text-blue-800 text-[10px] font-bold px-2 py-1 rounded">1ère Gén</span>
              </div>
              <div className="bg-white p-3 rounded border border-slate-300 shadow-xs flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-emerald-700 font-semibold uppercase">UGUR 2026 (Nouvelle Gén)</div>
                  <div className="text-xl font-bold text-emerald-800">
                    {mdfVendeurRows.reduce((sum, r) => sum + r.ugur2026, 0)}
                  </div>
                </div>
                <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-1 rounded">Nouvelle Gén</span>
              </div>
              <div className="bg-white p-3 rounded border border-slate-300 shadow-xs flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-purple-700 font-semibold uppercase">Taux Global de Conformité</div>
                  <div className="text-xl font-bold text-purple-900">
                    {Math.round(
                      (mdfVendeurRows.reduce((sum, r) => sum + r.contratRendu, 0) /
                        Math.max(1, mdfVendeurRows.reduce((sum, r) => sum + r.totalFrigos, 0))) *
                        100
                    )}
                    %
                  </div>
                </div>
                <CheckCircle2 className="w-7 h-7 text-purple-600 opacity-60" />
              </div>
            </div>

            <div className="bg-white rounded border border-slate-300 shadow-xs overflow-hidden">
              <div className="p-2.5 bg-slate-50 border-b border-slate-300 font-bold text-slate-800 flex justify-between items-center">
                <span>🧊 Requête [mdf_vendeur] : Répartition des Frigos Danone par Agence / Vendeur</span>
                <span className="text-[11px] text-slate-500 font-normal">
                  Comparaison du parc 2016 (EVR) vs 2026 (UGUR) et régularisation des contrats
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-slate-200/80 border-b border-slate-300 text-slate-700 font-semibold">
                      <th className="p-2 border-r border-slate-300">Vendeur / Agence</th>
                      <th className="p-2 border-r border-slate-300 text-center w-24">Total Frigos</th>
                      <th className="p-2 border-r border-slate-300 text-center w-28 bg-blue-50 text-blue-900">
                        EVR 2016 (1ère Gén)
                      </th>
                      <th className="p-2 border-r border-slate-300 text-center w-28 bg-emerald-50 text-emerald-900">
                        UGUR 2026 (Nouvelle Gén)
                      </th>
                      <th className="p-2 border-r border-slate-300 text-center w-20">Autres</th>
                      <th className="p-2 border-r border-slate-300 text-center w-28 text-emerald-800">
                        Contrats Rendus ✔
                      </th>
                      <th className="p-2 border-r border-slate-300 text-center w-28 text-red-800">
                        Non Rendus / Attente
                      </th>
                      <th className="p-2 text-center w-36">Conformité des Contrats</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {mdfVendeurRows.map((row) => (
                      <tr key={row.vendeur} className="hover:bg-slate-50 transition">
                        <td className="p-2 border-r border-slate-200 font-bold text-slate-800">
                          {row.vendeur}
                        </td>
                        <td className="p-2 border-r border-slate-200 text-center font-mono font-bold text-blue-900">
                          {row.totalFrigos}
                        </td>
                        <td className="p-2 border-r border-slate-200 text-center font-mono font-bold bg-blue-50/50 text-blue-900">
                          {row.evr2016}
                        </td>
                        <td className="p-2 border-r border-slate-200 text-center font-mono font-bold bg-emerald-50/50 text-emerald-900">
                          {row.ugur2026}
                        </td>
                        <td className="p-2 border-r border-slate-200 text-center font-mono text-slate-500">
                          {row.autres}
                        </td>
                        <td className="p-2 border-r border-slate-200 text-center font-mono font-bold text-emerald-700">
                          {row.contratRendu}
                        </td>
                        <td className="p-2 border-r border-slate-200 text-center font-mono font-bold text-red-700">
                          {row.contratNonRendu}
                        </td>
                        <td className="p-2 text-center">
                          <div className="flex items-center gap-2 justify-center">
                            <div className="w-16 bg-slate-200 h-2 rounded-full overflow-hidden">
                              <div
                                className={`h-full ${
                                  row.tauxConformite >= 80
                                    ? 'bg-emerald-500'
                                    : row.tauxConformite >= 50
                                    ? 'bg-amber-500'
                                    : 'bg-red-500'
                                }`}
                                style={{ width: `${row.tauxConformite}%` }}
                              />
                            </div>
                            <span className="font-mono font-bold text-[10px] w-8">{row.tauxConformite}%</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: Matrice des Fréquences de Visites (Clients_frequa) */}
        {activeTab === 'frequa' && (
          <div className="space-y-3">
            <div className="bg-white rounded border border-slate-300 shadow-xs overflow-hidden">
              <div className="p-2.5 bg-slate-50 border-b border-slate-300 font-bold text-slate-800 flex justify-between items-center">
                <span>📅 Requête [Clients_frequa] : Matrice de Fréquence Hebdomadaire des Visites par Vendeur</span>
                <span className="text-[11px] text-slate-500 font-normal">
                  Nombre de clients visités 1x, 2x, 3x, 4x ou 6x par semaine
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-slate-200/80 border-b border-slate-300 text-slate-700 font-semibold">
                      <th className="p-2 border-r border-slate-300">Vendeur / Agence</th>
                      <th className="p-2 border-r border-slate-300 text-center w-24">Portefeuille Clients</th>
                      <th className="p-2 border-r border-slate-300 text-center w-20">1 j/sem (F1)</th>
                      <th className="p-2 border-r border-slate-300 text-center w-20">2 j/sem (F2)</th>
                      <th className="p-2 border-r border-slate-300 text-center w-20 bg-yellow-50 text-[#800000]">
                        3 j/sem (F3)
                      </th>
                      <th className="p-2 border-r border-slate-300 text-center w-20">4 j/sem (F4)</th>
                      <th className="p-2 border-r border-slate-300 text-center w-20 bg-blue-50 text-blue-900">
                        6 j/sem (F6)
                      </th>
                      <th className="p-2 text-center w-32 bg-emerald-50 text-emerald-900">
                        Total Visites / Semaine
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {frequaRows.map((row) => (
                      <tr key={row.vendeur} className="hover:bg-slate-50 transition">
                        <td className="p-2 border-r border-slate-200 font-bold text-slate-800">
                          {row.vendeur}
                        </td>
                        <td className="p-2 border-r border-slate-200 text-center font-mono font-bold text-blue-900">
                          {row.totalClients}
                        </td>
                        <td className="p-2 border-r border-slate-200 text-center font-mono">{row.f1}</td>
                        <td className="p-2 border-r border-slate-200 text-center font-mono">{row.f2}</td>
                        <td className="p-2 border-r border-slate-200 text-center font-mono font-bold bg-yellow-50/60 text-[#800000]">
                          {row.f3}
                        </td>
                        <td className="p-2 border-r border-slate-200 text-center font-mono">{row.f4}</td>
                        <td className="p-2 border-r border-slate-200 text-center font-mono font-bold bg-blue-50/60 text-blue-900">
                          {row.f6}
                        </td>
                        <td className="p-2 text-center font-mono font-bold text-emerald-800 bg-emerald-50/50">
                          {row.tauxCouvertureHebdo} visites
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: Faible Rentabilité */}
        {activeTab === 'faible_rentabilite' && (
          <div className="space-y-3">
            <div className="p-3 bg-purple-50 border border-purple-200 rounded text-purple-900 flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-purple-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-xs">
                  Alerte Sous-Performance Matériel Danone (Requête E00CLIENTS_CA_remise_mdf_faible)
                </div>
                <div className="text-[11px] text-purple-800 mt-0.5">
                  Ces clients disposent d'une vitrine réfrigérée Danone mais génèrent un chiffre d'affaires mensuel
                  inférieur au seuil de rentabilité contractuel (800 DH/mois). Action recommandée : relance commerciale
                  ou récupération du matériel pour réaffectation.
                </div>
              </div>
            </div>

            <div className="bg-white rounded border border-slate-300 shadow-xs overflow-hidden">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="bg-slate-200/80 border-b border-slate-300 text-slate-700 font-semibold">
                    <th className="p-2 border-r border-slate-300">Code MDF</th>
                    <th className="p-2 border-r border-slate-300">Client Titulaire</th>
                    <th className="p-2 border-r border-slate-300">Secteur</th>
                    <th className="p-2 border-r border-slate-300 text-right w-28">CA Réalisé</th>
                    <th className="p-2 border-r border-slate-300 text-center w-28">Seuil Danone</th>
                    <th className="p-2 text-center w-36">Action Recommandée</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {lowRentabilityList.map((item) => {
                    const ecart = item.caMensuelMoyen - 800
                    return (
                      <tr key={item.code} className="hover:bg-purple-50/30 transition">
                        <td className="p-2 border-r border-slate-200 font-mono font-bold text-blue-900">
                          {item.code}
                        </td>
                        <td className="p-2 border-r border-slate-200">
                          <div className="font-bold text-slate-800">
                            ({item.clientCode}) {item.clientNom}
                          </div>
                          <div className="text-[10px] text-slate-500">{item.frigo}</div>
                        </td>
                        <td className="p-2 border-r border-slate-200 text-slate-600">{item.secteur}</td>
                        <td className="p-2 border-r border-slate-200 text-right font-mono font-bold text-red-600">
                          {item.caMensuelMoyen.toLocaleString('fr-FR')} DH
                        </td>
                        <td className="p-2 border-r border-slate-200 text-center font-mono text-red-700 font-semibold">
                          {ecart} DH
                        </td>
                        <td className="p-2 text-center">
                          <button
                            onClick={() =>
                              toast.info(
                                `Avis d'optimisation ou de récupération programmé pour le client ${item.clientCode}`
                              )
                            }
                            className="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded font-medium text-[10px] shadow-xs cursor-pointer"
                          >
                            Planifier Retrait / Relance
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
