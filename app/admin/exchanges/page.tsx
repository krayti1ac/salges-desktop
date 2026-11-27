'use client'

import React, { useState, useEffect, useMemo, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { Search, RotateCcw, FileSpreadsheet, Plus, Trash2, Printer, Check, X, Eye, Package } from 'lucide-react'
import { toast } from 'sonner'
import Link from 'next/link'
import { getAllSystemAgencies, getStaticSystemAgencies, ALL_SALGES_AGENCIES } from '@/lib/user-agencies'
import { useLiveAgencies, useLiveArticles, useLiveMotifsAvaries, mergeStringOptions } from '@/lib/use-live-master-data'
import { formatDate } from '@/lib/utils'
import * as XLSX from 'xlsx'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'

export type ExchangeViewMode = 'saisie' | 'consultation' | 'transfert' | 'trf_consultation'

export interface ChangeItemLine {
  id: string
  reference: string
  nom: string
  qt: number
  pmp: number
  total: number
  motif: string
  poidsKg: number
}

export interface ChangeRecord {
  ref: string
  date: string
  agence: string
  info: string
  valeur: string
  saisiePar: string
  modifierPar: string
  lines?: ChangeItemLine[]
}

export interface TransferChangeRecord {
  id: string
  nInterne: string
  agenceSource: string
  agenceDest: string
  nManuel: string
  date: string
  utilisateur: string
  poidsTotalKg: number
  valeurTotale: number
  lines?: ChangeItemLine[]
}

const CATALOG_DANONE = [
  { ref: '1061', nom: 'GERVAIS UHT DEMI-ECREME 1L', pmp: 3.80, poidsKg: 1.0 },
  { ref: '1001', nom: 'YOGHURT NATURE SUCRE 110G', pmp: 2.20, poidsKg: 0.11 },
  { ref: '1002', nom: 'RAIBI JAMILA FRAISE 170G', pmp: 2.50, poidsKg: 0.20 },
  { ref: '1003', nom: 'MOUFID FRAISE 200G', pmp: 2.20, poidsKg: 0.20 },
  { ref: '1004', nom: 'DANAO JUS DE LAIT PECHE 250ML', pmp: 3.50, poidsKg: 0.25 },
  { ref: '1005', nom: 'DANETTE CHOCOLAT 90G', pmp: 3.00, poidsKg: 0.09 },
  { ref: '1006', nom: 'ACTIVIA NATURE 110G', pmp: 3.20, poidsKg: 0.11 },
  { ref: '1007', nom: 'DANINO FRAISE 4X50G', pmp: 4.50, poidsKg: 0.22 },
  { ref: '1008', nom: 'YOP FRAISE BOUTEILLE 450G', pmp: 6.80, poidsKg: 0.45 },
]

const SEED_CCHANGES: ChangeRecord[] = [
  { ref: '80808', date: '10/10/2026', agence: '117:DEHBI MAHAMED', info: 'Périmés épicerie Nador', valeur: '11.00', saisiePar: '117', modifierPar: '' },
  { ref: '80815', date: '10/10/2026', agence: '309:FATH ABDELKADER', info: 'Opercule fuité yaourt', valeur: '25.90', saisiePar: '309', modifierPar: '' },
  { ref: '80816', date: '10/10/2026', agence: '117:DEHBI MAHAMED', info: 'Retour agence Selouane', valeur: '11.37', saisiePar: '117', modifierPar: '' },
  { ref: '80817', date: '10/10/2026', agence: '082:DAFOUNE ISSAM', info: 'Délai dépassé Raibi', valeur: '3.04', saisiePar: '082', modifierPar: '' },
  { ref: '80818', date: '10/10/2026', agence: '262:ALI IDAHRI', info: 'Échange boutique حانوت', valeur: '7.80', saisiePar: '262', modifierPar: '' },
  { ref: '80819', date: '10/10/2026', agence: '041:KAMAL FAYAD', info: 'Lait caillé transport', valeur: '14.00', saisiePar: '041', modifierPar: '' },
  { ref: '80820', date: '10/10/2026', agence: '110:EL KHERCHI MOHAMED', info: 'Casse manutention', valeur: '6.94', saisiePar: '110', modifierPar: '' },
  { ref: '80821', date: '10/10/2026', agence: '110:EL KHERCHI MOHAMED', info: 'Retour superette', valeur: '2.20', saisiePar: '110', modifierPar: '' },
  { ref: '80823', date: '10/10/2026', agence: '309:FATH ABDELKADER', info: 'Date courte échangée', valeur: '11.10', saisiePar: '309', modifierPar: '' },
  { ref: '80830', date: '10/10/2026', agence: '082:DAFOUNE ISSAM', info: 'Lot DLC 08/10', valeur: '7.40', saisiePar: '082', modifierPar: '' },
]

const SEED_TRANSFERTS: TransferChangeRecord[] = [
  {
    id: 'trf-1',
    nInterne: '7772',
    agenceSource: '256:AGHDOUM MOHAMED AMINE',
    agenceDest: 'NAJAH CHANGE (Quai Avariés)',
    nManuel: '0',
    date: '10/10/2026',
    utilisateur: 'ayoub',
    poidsTotalKg: 45.2,
    valeurTotale: 485.5,
  },
  {
    id: 'trf-2',
    nInterne: '7773',
    agenceSource: '309:FATH ABDELKADER',
    agenceDest: 'NAJAH CHANGE (Quai Avariés)',
    nManuel: '0',
    date: '11/10/2026',
    utilisateur: 'fath',
    poidsTotalKg: 28.6,
    valeurTotale: 312.0,
  },
]

const AGENCES_LIST = ALL_SALGES_AGENCIES

function ExchangesContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const typeParam = searchParams.get('type')
  const viewParam = searchParams.get('view')

  const currentView: ExchangeViewMode =
    typeParam === 'transfert'
      ? 'transfert'
      : typeParam === 'consultation'
        ? 'trf_consultation'
        : (viewParam as ExchangeViewMode) || 'consultation'

  // Master lists
  const [changes, setChanges] = useState<ChangeRecord[]>(SEED_CCHANGES)
  const [transferts, setTransferts] = useState<TransferChangeRecord[]>(SEED_TRANSFERTS)

  // Saisie Bon de Change States
  const [saisieAgence, setSaisieAgence] = useState('256:AGHDOUM MOHAMED AMINE')
  const [saisieDate, setSaisieDate] = useState('10/10/2026')
  const [saisieInfo, setSaisieInfo] = useState('')
  const [saisieLines, setSaisieLines] = useState<ChangeItemLine[]>([
    {
      id: 'l-1',
      reference: 'C1061',
      nom: 'GERVAIS UHT DEMI-ECREME 1L',
      qt: 2,
      pmp: 3.80,
      total: 7.60,
      motif: 'DLC expirée',
      poidsKg: 2.0,
    },
    {
      id: 'l-2',
      reference: 'C2001',
      nom: 'RAIBI JAMILA FRAISE 170G',
      qt: 4,
      pmp: 2.50,
      total: 10.00,
      motif: 'Opercule fuité',
      poidsKg: 0.8,
    },
  ])

  // Transfert Saisie States
  const [trfSource, setTrfSource] = useState('256:AGHDOUM MOHAMED AMINE')
  const [trfDest, setTrfDest] = useState('NAJAH CHANGE')
  const [trfDate, setTrfDate] = useState('10/10/2026')
  const [trfNumero, setTrfNumero] = useState('7777')
  const [trfNInterne, setTrfNInterne] = useState('')
  const [trfLines, setTrfLines] = useState<ChangeItemLine[]>([
    {
      id: 'tl-1',
      reference: 'C1061',
      nom: 'GERVAIS UHT DEMI-ECREME 1L',
      qt: 10,
      pmp: 3.80,
      total: 38.00,
      motif: 'Retour Avariés Quai',
      poidsKg: 10.0,
    },
    {
      id: 'tl-2',
      reference: 'C1001',
      nom: 'YOGHURT NATURE SUCRE 110G',
      qt: 24,
      pmp: 2.20,
      total: 52.80,
      motif: 'Périmés agence',
      poidsKg: 2.64,
    },
  ])

  const [agencesList, setAgencesList] = useState<string[]>(() => getStaticSystemAgencies())
  const liveAgencies = useLiveAgencies()
  const { articles: liveArticles } = useLiveArticles()
  const liveMotifs = useLiveMotifsAvaries()
  const motifAvarieOptions = useMemo(
    () =>
      mergeStringOptions(
        liveMotifs,
        ['DLC expirée', 'Opercule fuité', 'Emballage gonflé', 'Casse transport', 'Lait caillé']
      ),
    [liveMotifs]
  )

  useEffect(() => {
    const handleSync = () => {
      const list = getAllSystemAgencies()
      setAgencesList(list)
    }
    handleSync()
    window.addEventListener('salges_agences_updated', handleSync)
    window.addEventListener('storage', handleSync)
    return () => {
      window.removeEventListener('salges_agences_updated', handleSync)
      window.removeEventListener('storage', handleSync)
    }
  }, [])

  const effectiveAgencies = useMemo(
    () => mergeStringOptions(liveAgencies.allAgencies, agencesList),
    [liveAgencies.allAgencies, agencesList]
  )

  const articlesCatalog = useMemo(() => {
    const byRef = new Map<string, { ref: string; nom: string; pmp: number; poidsKg: number }>()
    CATALOG_DANONE.forEach((a) => byRef.set(a.ref, a))
    liveArticles.forEach((a) => {
      const existing = byRef.get(a.ref)
      byRef.set(a.ref, {
        ref: a.ref,
        nom: a.designation,
        pmp: a.pu || existing?.pmp || 0,
        poidsKg: existing?.poidsKg ?? 0.25,
      })
    })
    return Array.from(byRef.values())
  }, [liveArticles])

  // Filters
  const [selectedAgencies, setSelectedAgencies] = useState<string[]>(() => getStaticSystemAgencies())
  const [selectAllAgencies, setSelectAllAgencies] = useState(true)
  const [dateDebut, setDateDebut] = useState('10/10/2026')
  const [dateFin, setDateFin] = useState('10/10/2026')

  // Modals
  const [articleSelectorOpen, setArticleSelectorOpen] = useState(false)
  const [articleSelectorTarget, setArticleSelectorTarget] = useState<'saisie' | 'transfert'>('saisie')
  const [selectedArticleRef, setSelectedArticleRef] = useState('1061')
  const [articleQtyInput, setArticleQtyInput] = useState('1')
  const [articleMotifInput, setArticleMotifInput] = useState('DLC expirée')

  const [detailModalOpen, setDetailModalOpen] = useState(false)
  const [selectedChangeDetail, setSelectedChangeDetail] = useState<ChangeRecord | null>(null)

  const [trfDetailModalOpen, setTrfDetailModalOpen] = useState(false)
  const [selectedTrfDetail, setSelectedTrfDetail] = useState<TransferChangeRecord | null>(null)

  const syncPosExchanges = React.useCallback(async (showToast = false) => {
    try {
      const res = await fetch('/api/sync-pos-operations', { cache: 'no-store' })
      if (!res.ok) return
      const data = (await res.json()) as {
        operations?: Array<{
          id?: string
          opType?: string
          sellerCode?: string
          sellerName?: string
          clientName?: string
          label?: string
          amount?: number
          date?: string
          createdAt?: string
          items?: Array<Record<string, unknown>>
          payload?: {
            invoiceNumber?: string
            items?: Array<Record<string, unknown>>
          }
        }>
      }
      const ops = Array.isArray(data?.operations) ? data.operations : []
      const exchangeOps = ops.filter((op) => op?.opType === 'EXCHANGE')
      if (exchangeOps.length === 0) {
        if (showToast) toast.info(`Liste des changes actualisée (${changes.length} bons) !`)
        return
      }

      const mappedFromPos: ChangeRecord[] = exchangeOps.map((op) => {
        const sCode = String(op.sellerCode || '105')
        const matchedAgence =
          effectiveAgencies.find((ag) => ag.startsWith(`${sCode}:`)) ||
          `${sCode}:${op.sellerName || 'VENDEUR POS'}`
        const payloadItems = Array.isArray(op?.payload?.items) ? op.payload.items : null
        const opItems = Array.isArray(op.items) ? op.items : []
        const lines: ChangeItemLine[] = (payloadItems || opItems).map((it, idx) => {
          const qt = Number(it.quantity ?? it.qt ?? 0)
          const pmp = Number(it.unit_price ?? it.pmp ?? 0)
          const tot = Number(it.total ?? qt * pmp)
          return {
            id: String(it.id || `${op.id}-${idx}`),
            reference: String(it.ref || it.code || 'ART'),
            nom: String(it.designation || it.nom || it.code || 'Article'),
            qt,
            pmp,
            total: tot,
            motif: String(it.reason || it.motif || op.label || 'DLC / Périmé'),
            poidsKg: Math.round(qt * 0.25 * 100) / 100,
          }
        })
        const computedVal = Number(op.amount) || lines.reduce((s, l) => s + l.total, 0)
        const invNum = op?.payload?.invoiceNumber
        const dateRaw = String(op.date || op.createdAt || '').slice(0, 10)
        const dateFr = /^\d{4}-\d{2}-\d{2}$/.test(dateRaw)
          ? `${dateRaw.slice(8, 10)}/${dateRaw.slice(5, 7)}/${dateRaw.slice(0, 4)}`
          : dateRaw
        return {
          ref: String(op.id),
          date: dateFr,
          agence: matchedAgence,
          info: invNum
            ? `[Déduit Facture ${invNum}] ${op.clientName || ''} — ${op.label || 'Change'}`.trim()
            : String(op.label || 'Change POS Mobile'),
          valeur: computedVal.toFixed(2),
          saisiePar: `${sCode} (POS)`,
          modifierPar: '',
          lines,
        }
      })

      setChanges((prev) => {
        const byRef = new Map<string, ChangeRecord>()
        for (const r of mappedFromPos) byRef.set(r.ref, r)
        for (const r of prev) {
          if (!byRef.has(r.ref)) byRef.set(r.ref, r)
        }
        return Array.from(byRef.values())
      })
      if (showToast) {
        toast.success(`${mappedFromPos.length} opération(s) Change POS synchronisées !`)
      }
    } catch {
      if (showToast) toast.info(`Liste des changes actualisée (${changes.length} bons) !`)
    }
  }, [effectiveAgencies, changes.length])

  // Load from localStorage & synced POS operations on mount
  useEffect(() => {
    try {
      const storedChanges = localStorage.getItem('salges_changes_list')
      if (storedChanges) {
        const parsed = JSON.parse(storedChanges)
        if (Array.isArray(parsed) && parsed.length > 0) setChanges(parsed)
      }
      const storedTrfs = localStorage.getItem('salges_transferts_changes')
      if (storedTrfs) {
        const parsedTrf = JSON.parse(storedTrfs)
        if (Array.isArray(parsedTrf) && parsedTrf.length > 0) setTransferts(parsedTrf)
      }
    } catch {}
    void syncPosExchanges(false)
  }, [])

  const saveChanges = (updated: ChangeRecord[]) => {
    setChanges(updated)
    try {
      safeLocalStorageSetItem('salges_changes_list', JSON.stringify(updated))
    } catch {}
  }

  const saveTransferts = (updated: TransferChangeRecord[]) => {
    setTransferts(updated)
    try {
      safeLocalStorageSetItem('salges_transferts_changes', JSON.stringify(updated))
    } catch {}
  }

  const setView = (v: ExchangeViewMode) => {
    router.push(`/admin/exchanges?view=${v}`)
  }

  // Calculated Totals
  const totalSaisieValeur = useMemo(() => {
    return saisieLines.reduce((sum, l) => sum + (l.total || 0), 0)
  }, [saisieLines])

  const totalTrfPoids = useMemo(() => {
    return trfLines.reduce((sum, l) => sum + (l.poidsKg || 0), 0)
  }, [trfLines])

  const totalTrfValeur = useMemo(() => {
    return trfLines.reduce((sum, l) => sum + (l.total || 0), 0)
  }, [trfLines])

  // Add Article to Saisie or Transfert
  const handleAddArticleFromModal = () => {
    const art = articlesCatalog.find((a) => a.ref === selectedArticleRef)
    if (!art) return
    const qte = parseFloat(articleQtyInput) || 1
    const tot = qte * art.pmp
    const poidsTot = qte * art.poidsKg

    const newLine: ChangeItemLine = {
      id: `line-${Date.now()}`,
      reference: art.ref,
      nom: art.nom,
      qt: qte,
      pmp: art.pmp,
      total: tot,
      motif: articleMotifInput,
      poidsKg: poidsTot,
    }

    if (articleSelectorTarget === 'saisie') {
      setSaisieLines((prev) => [...prev, newLine])
      toast.success(`Article "${art.nom}" (${qte} unités) ajouté au bon de change !`)
    } else {
      setTrfLines((prev) => [...prev, newLine])
      toast.success(`Article "${art.nom}" (${qte} unités) ajouté au transfert !`)
    }
    setArticleSelectorOpen(false)
  }

  // Save Saisie Change
  const handleSaveSaisieChange = () => {
    if (saisieLines.length === 0) {
      toast.error('Veuillez ajouter au moins un article périmé ou avarié.')
      return
    }
    const newRef = String(80830 + changes.length + 1)
    const newRecord: ChangeRecord = {
      ref: newRef,
      date: saisieDate,
      agence: saisieAgence,
      info: saisieInfo || 'Retour marchandise avariée client',
      valeur: totalSaisieValeur.toFixed(2),
      saisiePar: saisieAgence.split(':')[0] || '105',
      modifierPar: '',
      lines: [...saisieLines],
    }
    const updated = [newRecord, ...changes]
    saveChanges(updated)
    setSaisieLines([])
    setSaisieInfo('')
    toast.success(`Bon de change #${newRef} enregistré avec succès (Valeur: ${totalSaisieValeur.toFixed(2)} DH) !`)
  }

  // Save Transfert Change
  const handleSaveTransfert = () => {
    if (trfLines.length === 0) {
      toast.error('Veuillez renseigner les articles à transférer au quai.')
      return
    }
    const newRecord: TransferChangeRecord = {
      id: `trf-${Date.now()}`,
      nInterne: trfNumero,
      agenceSource: trfSource,
      agenceDest: trfDest,
      nManuel: trfNInterne || '0',
      date: trfDate,
      utilisateur: 'Admin',
      poidsTotalKg: totalTrfPoids,
      valeurTotale: totalTrfValeur,
      lines: [...trfLines],
    }
    const updated = [newRecord, ...transferts]
    saveTransferts(updated)
    toast.success(`Transfert #${trfNumero} vers Quai Avariés enregistré (${totalTrfPoids.toFixed(2)} kg) !`)
  }

  // Reset Transfert Form
  const handleCancelTransfert = () => {
    setTrfLines([])
    setTrfNInterne('')
    toast.info('Formulaire de transfert réinitialisé.')
  }

  // Export Changes to Excel
  const handleExportChangesExcel = () => {
    const rows = filteredChanges.map((c) => ({
      Ref: c.ref,
      Date: c.date,
      Agence: c.agence,
      Info: c.info,
      ValeurDH: c.valeur,
      SaisiePar: c.saisiePar,
    }))
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Changes et Avariés')
    XLSX.writeFile(wb, `changes_avaries_${new Date().toISOString().slice(0, 10)}.xlsx`)
    toast.success(`${rows.length} lignes de changes exportées vers Excel !`)
  }

  // Filtered Changes List
  const filteredChanges =
    selectAllAgencies || selectedAgencies.length === 0
      ? changes
      : changes.filter((c) => selectedAgencies.includes(c.agence))

  return (
    <div className="flex flex-col h-full flex-1 min-h-0 bg-[#c9dbe9] p-1 select-none font-sans text-xs overflow-y-auto">
      {/* Top Switcher Bar with Unified Logistics Links */}
      <div className="bg-[#e2edf7] border border-[#8faec7] px-2 py-1 mb-1 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-black text-slate-800">SALGES — Hub Changes & Avariés :</span>
          {[
            { id: 'saisie', label: '📝 Saisie / Modif Change' },
            { id: 'consultation', label: '📊 Consultation Changes' },
            { id: 'transfert', label: '🚚 Transfert Stock Change' },
            { id: 'trf_consultation', label: '📑 Consult. Transferts Change' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setView(item.id as ExchangeViewMode)}
              className={`px-2.5 py-0.5 rounded-xs border cursor-pointer transition active:scale-95 ${
                currentView === item.id
                  ? 'bg-[#0284c7] text-white border-[#0284c7] font-bold shadow-xs'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => router.push('/admin/transfers?mode=damaged_hub')}
            className="px-2 py-0.5 rounded-xs border border-amber-300 bg-amber-50 text-amber-900 font-bold hover:bg-amber-100 cursor-pointer text-[10px]"
          >
            📋 Bon Retour Usine
          </button>
          <button
            type="button"
            onClick={() => router.push('/admin/transfers?mode=preparations')}
            className="px-2 py-0.5 rounded-xs border border-sky-300 bg-white text-sky-800 font-semibold hover:bg-sky-50 cursor-pointer text-[10px]"
          >
            📦 Transferts & Chargements
          </button>
          <button
            type="button"
            onClick={() => router.push('/admin/inventory')}
            className="px-2 py-0.5 rounded-xs border border-slate-300 bg-white text-slate-700 font-semibold hover:bg-slate-50 cursor-pointer text-[10px]"
          >
            📊 Inventaire
          </button>
        </div>
      </div>

      {/* ================= VIEW 1: SAISIE CHANGE (Bon de Change Client) ================= */}
      {currentView === 'saisie' && (
        <div className="bg-[#eef4f8] border border-[#7ba0bf] shadow-md flex-1 flex flex-col overflow-hidden">
          <div className="bg-white border-b border-[#a8c6df] px-3 py-1.5 flex items-center justify-between">
            <span className="font-semibold text-slate-800 text-sm">
              Saisie et Remplacement de Produits Périmés / Avariés (Bon de Change)
            </span>
            <span className="text-[11px] text-slate-500 font-mono">
              Prochain N° : #{80830 + changes.length + 1}
            </span>
          </div>

          <div className="p-4 flex-1 flex flex-col space-y-3">
            <div className="space-y-2 max-w-3xl bg-white p-3 border border-slate-300 rounded-xs">
              <div className="flex items-center gap-4">
                <span className="w-24 text-slate-700 font-medium">Agence / Vendeur :</span>
                <select
                  value={saisieAgence}
                  onChange={(e) => setSaisieAgence(e.target.value)}
                  className="w-96 h-7 px-2 border border-slate-300 bg-white rounded-xs"
                >
                  {agencesList.map((ag) => (
                    <option key={ag} value={ag}>
                      {ag}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-4">
                <span className="w-24 text-slate-700 font-medium">Date :</span>
                <input
                  type="text"
                  value={saisieDate}
                  onChange={(e) => setSaisieDate(e.target.value)}
                  className="w-40 h-7 px-2 border border-slate-300 bg-white rounded-xs font-mono"
                />
              </div>

              <div className="flex items-center gap-4">
                <span className="w-24 text-slate-700 font-medium">Motif / Info :</span>
                <input
                  type="text"
                  value={saisieInfo}
                  onChange={(e) => setSaisieInfo(e.target.value)}
                  placeholder="Ex: Échange produits périmés ou avariés épicerie Nador"
                  className="flex-1 h-7 px-2 border border-slate-300 bg-white rounded-xs"
                />
              </div>
            </div>

            {/* Articles Table + Quick Add Button */}
            <div className="flex-1 flex gap-3 overflow-hidden">
              <div className="flex-1 bg-white border border-slate-300 overflow-auto rounded-xs">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead className="bg-[#f1f5f9] border-b border-slate-300 text-slate-700 font-sans">
                    <tr>
                      <th className="w-10 border-r border-slate-300 p-1.5 text-center"></th>
                      <th className="w-28 border-r border-slate-300 p-1.5">Réf</th>
                      <th className="border-r border-slate-300 p-1.5">Désignation</th>
                      <th className="w-20 border-r border-slate-300 p-1.5 text-center">QT Périmée</th>
                      <th className="w-24 border-r border-slate-300 p-1.5 text-right">PMP</th>
                      <th className="w-24 border-r border-slate-300 p-1.5 text-right">Total DH</th>
                      <th className="w-36 border-r border-slate-300 p-1.5 font-sans">Motif Avarie</th>
                      <th className="w-12 p-1.5 text-center font-sans">Suppr</th>
                    </tr>
                  </thead>
                  <tbody>
                    {saisieLines.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="p-6 text-center text-slate-400 font-sans">
                          Aucun article ajouté. Cliquez sur la loupe verte pour sélectionner des produits avariés à remplacer.
                        </td>
                      </tr>
                    ) : (
                      saisieLines.map((line, idx) => (
                        <tr key={line.id} className="border-b border-slate-200 hover:bg-slate-50">
                          <td className="border-r border-slate-200 p-1 text-center text-[10px] text-sky-700">
                            ▶ {idx + 1}
                          </td>
                          <td className="border-r border-slate-200 px-2 py-1 font-bold text-sky-900">
                            {line.reference}
                          </td>
                          <td className="border-r border-slate-200 px-2 py-1 font-sans font-medium text-slate-800">
                            {line.nom}
                          </td>
                          <td className="border-r border-slate-200 px-2 py-1 text-center font-bold">
                            {line.qt}
                          </td>
                          <td className="border-r border-slate-200 px-2 py-1 text-right">
                            {line.pmp.toFixed(2)}
                          </td>
                          <td className="border-r border-slate-200 px-2 py-1 text-right font-bold text-rose-700">
                            {line.total.toFixed(2)}
                          </td>
                          <td className="border-r border-slate-200 px-2 py-1 font-sans text-slate-600">
                            {line.motif}
                          </td>
                          <td className="p-1 text-center">
                            <button
                              type="button"
                              onClick={() => setSaisieLines(saisieLines.filter((l) => l.id !== line.id))}
                              className="text-red-600 hover:text-red-800 p-0.5"
                              title="Retirer cet article"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Big Round Green Search / Add Button (Exact YCOM Style) */}
              <div className="w-16 pt-2 flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setArticleSelectorTarget('saisie')
                    setArticleSelectorOpen(true)
                  }}
                  className="w-12 h-12 rounded-full border-2 border-emerald-600 bg-white hover:bg-emerald-50 active:scale-95 flex items-center justify-center shadow-md cursor-pointer transition"
                  title="Sélectionner un article périmé / avarié à ajouter"
                >
                  <Search className="w-6 h-6 text-emerald-600" />
                </button>
                <span className="text-[10px] text-slate-600 font-bold text-center leading-tight">
                  Ajouter Article
                </span>
              </div>
            </div>

            {/* Total Valeur Banner */}
            <div className="bg-sky-50 border border-sky-200 p-2 text-center rounded-xs">
              <span className="text-xs text-slate-600 font-medium">Valeur Totale des Produits Avariés / Périmés : </span>
              <span className="font-bold text-slate-900 font-mono text-base ml-2">
                {totalSaisieValeur.toFixed(2)} DH
              </span>
            </div>

            <button
              onClick={handleSaveSaisieChange}
              className="w-full h-11 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs font-bold text-slate-900 shadow-xs active:scale-95 cursor-pointer transition text-sm flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4 text-emerald-600" />
              <span>Enregistrer le Bon de Change</span>
            </button>
          </div>
        </div>
      )}

      {/* ================= VIEW 2: CCHANGES (CONSULTATION) ================= */}
      {currentView === 'consultation' && (
        <div className="bg-[#eef4f8] border border-[#7ba0bf] shadow-md flex-1 flex flex-col overflow-hidden">
          <div className="bg-[#d0e1f2] border-b border-[#7ba0bf] px-3 py-1.5 flex items-center justify-between">
            <span className="font-semibold text-slate-800 text-sm">
              Consultation des Bons de Change (CChanges)
            </span>
            <span className="text-[11px] text-slate-600 font-mono font-medium">
              {filteredChanges.length} bons de change répertoriés
            </span>
          </div>

          <div className="p-3 flex-1 flex flex-col overflow-hidden space-y-2">
            {/* Top Controls */}
            <div className="flex items-start justify-between flex-wrap gap-2">
              <div className="space-y-1.5">
                <div className="flex items-center gap-4">
                  <span className="text-slate-700 font-medium">Début :</span>
                  <input
                    type="text"
                    value={dateDebut}
                    onChange={(e) => setDateDebut(e.target.value)}
                    className="w-32 h-7 px-2 border border-sky-600 bg-white rounded-xs font-mono"
                  />
                  <span className="text-slate-700 font-medium">Fin :</span>
                  <input
                    type="text"
                    value={dateFin}
                    onChange={(e) => setDateFin(e.target.value)}
                    className="w-32 h-7 px-2 border border-slate-300 bg-white rounded-xs font-mono"
                  />
                </div>

                {/* Agency Checklist */}
                <div className="flex items-center gap-2">
                  <label className="flex flex-col items-center gap-1 cursor-pointer">
                    <span className="[writing-mode:vertical-lr] rotate-180 text-[11px] font-bold text-slate-700">
                      S.TOUS
                    </span>
                    <input
                      type="checkbox"
                      checked={selectAllAgencies}
                      onChange={(e) => {
                        const checked = e.target.checked
                        setSelectAllAgencies(checked)
                        setSelectedAgencies(checked ? AGENCES_LIST : [])
                      }}
                      className="accent-sky-600"
                    />
                  </label>
                  <div className="w-80 h-28 bg-white border border-slate-300 overflow-y-auto p-1 space-y-0.5 font-bold text-[11px] rounded-xs">
                    {agencesList.map((ag) => (
                      <label key={ag} className="flex items-center gap-1.5 cursor-pointer hover:bg-slate-50 px-1">
                        <input
                          type="checkbox"
                          checked={selectedAgencies.includes(ag)}
                          onChange={(e) => {
                            if (e.target.checked) setSelectedAgencies([...selectedAgencies, ag])
                            else setSelectedAgencies(selectedAgencies.filter((x) => x !== ag))
                          }}
                          className="accent-sky-600"
                        />
                        <span>{ag}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-end justify-between h-36 gap-2">
                <button
                  onClick={() => void syncPosExchanges(true)}
                  className="w-56 h-14 bg-[#1d78bd] hover:bg-[#1565a3] text-white font-semibold rounded-xs flex items-center justify-center gap-2 shadow cursor-pointer active:scale-95 transition"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Actualiser</span>
                </button>
                <button
                  onClick={handleExportChangesExcel}
                  className="p-1 bg-white hover:bg-slate-100 border border-slate-300 rounded shadow-xs cursor-pointer active:scale-95"
                  title="Exporter la liste des changes vers Excel"
                >
                  <FileSpreadsheet className="w-7 h-7 text-emerald-600" />
                </button>
              </div>
            </div>

            {/* DataGrid */}
            <div className="flex-1 bg-white border border-slate-300 overflow-auto rounded-xs">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead className="bg-[#f1f5f9] border-b border-slate-300 text-slate-700 sticky top-0 font-sans">
                  <tr>
                    <th className="w-8 border-r border-slate-300 p-1"></th>
                    <th className="border-r border-slate-300 px-2 py-1 w-20 text-center">Détail</th>
                    <th className="border-r border-slate-300 px-2 py-1 w-20">Ref Bon</th>
                    <th className="border-r border-slate-300 px-2 py-1 w-24">Date</th>
                    <th className="border-r border-slate-300 px-2 py-1 w-56 font-sans">Agence</th>
                    <th className="border-r border-slate-300 px-2 py-1 w-48 font-sans">Info / Motif</th>
                    <th className="border-r border-slate-300 px-2 py-1 w-28 text-right">Valeur (DH)</th>
                    <th className="border-r border-slate-300 px-2 py-1 w-24">SaisiePar</th>
                    <th className="px-2 py-1 w-28">Imprimer</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredChanges.map((row, idx) => (
                    <tr key={row.ref} className="hover:bg-slate-50">
                      <td className="border-r border-slate-200 p-1 text-center text-[10px] text-sky-700">
                        {idx === 0 ? '▶' : ''}
                      </td>
                      <td className="border-r border-slate-200 p-1 text-center">
                        <button
                          onClick={() => {
                            setSelectedChangeDetail(row)
                            setDetailModalOpen(true)
                          }}
                          className="px-2 py-0.5 bg-white hover:bg-slate-100 border border-slate-300 rounded text-[11px] font-sans text-sky-800 cursor-pointer flex items-center justify-center gap-1 mx-auto"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Voir</span>
                        </button>
                      </td>
                      <td className="border-r border-slate-200 px-2 py-1 font-bold text-sky-900">{row.ref}</td>
                      <td className="border-r border-slate-200 px-2 py-1">{formatDate(row.date)}</td>
                      <td className="border-r border-slate-200 px-2 py-1 font-sans">{row.agence}</td>
                      <td className="border-r border-slate-200 px-2 py-1 font-sans text-slate-600">{row.info}</td>
                      <td className="border-r border-slate-200 px-2 py-1 text-right font-bold text-rose-700">
                        {parseFloat(row.valeur).toFixed(2)}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-1">{row.saisiePar}</td>
                      <td className="px-2 py-1 text-center">
                        <button
                          onClick={() => {
                            window.print()
                            toast.success(`Impression du bon de change #${row.ref} envoyée !`)
                          }}
                          className="px-2 py-0.5 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded text-[11px] font-sans text-slate-700 cursor-pointer"
                        >
                          <Printer className="w-3 h-3 inline mr-1" />
                          <span>Ticket</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================= VIEW 3: TRANSFERTS - CHANGE (Camion vers Quai Avariés) ================= */}
      {currentView === 'transfert' && (
        <div className="bg-[#cb5c4d] border border-[#a34235] shadow-md flex-1 flex flex-col overflow-hidden text-slate-900">
          <div className="bg-white border-b border-slate-300 px-3 py-1.5 flex items-center justify-between">
            <span className="font-semibold text-slate-800 text-sm">
              Transferts Produits Avariés / Périmés (Camion &gt;&gt; Quai Centrale Danone)
            </span>
            <span className="text-[11px] text-slate-500 font-mono">
              Total Poids : {totalTrfPoids.toFixed(2)} kg
            </span>
          </div>

          <div className="p-4 flex-1 flex flex-col space-y-3">
            {/* Top Row */}
            <div className="flex items-center justify-center gap-8 flex-wrap bg-white/90 p-2.5 rounded-xs border border-white/50">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-800">Date :</span>
                <input
                  type="text"
                  value={trfDate}
                  onChange={(e) => setTrfDate(e.target.value)}
                  className="w-40 h-7 px-2 bg-white border border-slate-300 rounded-xs font-mono"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-800">N° Transfert :</span>
                <input
                  type="text"
                  value={trfNumero}
                  onChange={(e) => setTrfNumero(e.target.value)}
                  className="w-28 h-7 px-2 bg-white border border-slate-300 rounded-xs font-mono font-bold"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-800">N° Interne :</span>
                <input
                  type="text"
                  value={trfNInterne}
                  onChange={(e) => setTrfNInterne(e.target.value)}
                  placeholder="Optionnel"
                  className="w-36 h-7 px-2 bg-white border border-slate-300 rounded-xs font-mono"
                />
              </div>
            </div>

            {/* Agence Source -> Destination */}
            <div className="flex items-center justify-center gap-4 bg-white/90 p-2.5 rounded-xs border border-white/50 flex-wrap">
              <span className="font-bold text-slate-800">Camion / Source :</span>
              <select
                value={trfSource}
                onChange={(e) => setTrfSource(e.target.value)}
                className="w-56 h-7 px-2 bg-white border border-slate-300 rounded-xs font-semibold"
              >
                {agencesList.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
              <span className="font-mono text-sm font-bold text-slate-600">&gt;&gt;&gt;&gt;&gt;&gt;</span>
              <span className="font-bold text-slate-800">Destination :</span>
              <select
                value={trfDest}
                onChange={(e) => setTrfDest(e.target.value)}
                className="w-56 h-7 px-2 bg-white border border-slate-300 rounded-xs font-semibold"
              >
                {mergeStringOptions(
                  [...effectiveAgencies, ...transferts.map((t) => t.agenceDest)],
                  ['NAJAH CHANGE', 'DEPOT RECYCLAGE', 'DEPOT'],
                  trfDest
                ).map((dest) => (
                  <option key={dest} value={dest}>
                    {dest}
                  </option>
                ))}
              </select>
            </div>

            {/* Articles Table in Transfert */}
            <div className="flex-1 bg-white border border-slate-300 overflow-auto rounded-xs">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead className="bg-[#f1f5f9] border-b border-slate-300 font-sans text-slate-700">
                  <tr>
                    <th className="w-8 border-r border-slate-300 p-1.5"></th>
                    <th className="w-24 border-r border-slate-300 p-1.5">Réf</th>
                    <th className="border-r border-slate-300 p-1.5">Désignation</th>
                    <th className="w-20 border-r border-slate-300 p-1.5 text-center">QT Colis</th>
                    <th className="w-24 border-r border-slate-300 p-1.5 text-right">Poids (kg)</th>
                    <th className="w-24 border-r border-slate-300 p-1.5 text-right">PMP</th>
                    <th className="w-24 border-r border-slate-300 p-1.5 text-right">Total DH</th>
                    <th className="w-12 p-1.5 text-center font-sans">Retirer</th>
                  </tr>
                </thead>
                <tbody>
                  {trfLines.map((line, idx) => (
                    <tr key={line.id} className="border-b border-slate-200 hover:bg-slate-50">
                      <td className="border-r border-slate-200 p-1 text-center text-[10px] text-sky-700">
                        ▶ {idx + 1}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-1 font-bold text-sky-900">{line.reference}</td>
                      <td className="border-r border-slate-200 px-2 py-1 font-sans">{line.nom}</td>
                      <td className="border-r border-slate-200 px-2 py-1 text-center font-bold">{line.qt}</td>
                      <td className="border-r border-slate-200 px-2 py-1 text-right">{line.poidsKg.toFixed(2)}</td>
                      <td className="border-r border-slate-200 px-2 py-1 text-right">{line.pmp.toFixed(2)}</td>
                      <td className="border-r border-slate-200 px-2 py-1 text-right font-bold text-rose-700">
                        {line.total.toFixed(2)}
                      </td>
                      <td className="p-1 text-center">
                        <button
                          type="button"
                          onClick={() => setTrfLines(trfLines.filter((l) => l.id !== line.id))}
                          className="text-red-600 hover:text-red-800"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Bottom Buttons: Total Poids, Enregistrer, Annuler */}
            <div className="flex items-center justify-between pt-1 flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  toast.info(
                    `Poids Total des Avariés à décharger : ${totalTrfPoids.toFixed(2)} kg (Valeur: ${totalTrfValeur.toFixed(2)} DH)`
                  )
                }}
                className="w-48 h-10 bg-white hover:bg-slate-100 rounded-xs font-bold text-slate-800 shadow-xs cursor-pointer active:scale-95 transition flex items-center justify-center gap-1.5"
              >
                <Package className="w-4 h-4 text-sky-700" />
                <span>Poids Total: {totalTrfPoids.toFixed(1)} kg</span>
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setArticleSelectorTarget('transfert')
                    setArticleSelectorOpen(true)
                  }}
                  className="px-4 h-11 bg-white hover:bg-slate-100 border border-slate-300 rounded-xs font-bold text-sky-800 shadow cursor-pointer active:scale-95"
                >
                  + Ajouter Article
                </button>
                <button
                  type="button"
                  onClick={handleSaveTransfert}
                  className="w-56 h-11 bg-white hover:bg-emerald-50 text-emerald-900 border border-emerald-400 rounded-xs font-bold shadow cursor-pointer active:scale-95 transition flex items-center justify-center gap-2"
                >
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>Enregistrer Transfert</span>
                </button>
                <button
                  type="button"
                  onClick={handleCancelTransfert}
                  className="w-36 h-11 bg-white hover:bg-rose-50 text-rose-800 border border-slate-300 rounded-xs font-bold shadow cursor-pointer active:scale-95 transition"
                >
                  Annuler
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= VIEW 4: CONSULTATIONS TRANSFERTS (CHANGES) ================= */}
      {currentView === 'trf_consultation' && (
        <div className="bg-[#eef4f8] border border-[#7ba0bf] shadow-md flex-1 flex flex-col overflow-hidden">
          <div className="bg-white border-b border-[#a8c6df] px-3 py-1.5 flex items-center justify-between">
            <span className="font-semibold text-slate-800 text-sm">
              Consultations des Transferts vers Quai Avariés
            </span>
            <span className="text-[11px] text-slate-500 font-mono">
              {transferts.length} transferts enregistrés
            </span>
          </div>

          <div className="p-3 flex-1 flex flex-col space-y-2">
            <div className="flex items-start justify-between flex-wrap gap-2">
              <div className="space-y-2">
                <div className="flex items-center gap-4">
                  <select className="w-52 h-7 px-2 border border-slate-300 bg-white rounded-xs font-medium">
                    <option value="">(Toutes les agences)</option>
                    {agencesList.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                  <span className="font-mono text-slate-600 font-bold">&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;&gt;</span>
                  <select className="w-52 h-7 px-2 border border-slate-300 bg-white rounded-xs font-medium">
                    <option value="">(Toutes destinations)</option>
                    {mergeStringOptions(
                      [...effectiveAgencies, ...transferts.map((t) => t.agenceDest)],
                      ['NAJAH CHANGE', 'DEPOT', 'DEPOT RECYCLAGE']
                    ).map((dest) => (
                      <option key={dest} value={dest}>
                        {dest}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-4">
                  <span className="font-medium text-slate-700">Début :</span>
                  <input
                    type="text"
                    defaultValue="10/10/2026"
                    className="w-32 h-7 px-2 border border-sky-600 bg-white rounded-xs font-mono"
                  />
                  <span className="font-medium text-slate-700">Fin :</span>
                  <input
                    type="text"
                    defaultValue="10/10/2026"
                    className="w-32 h-7 px-2 border border-slate-300 bg-white rounded-xs font-mono"
                  />
                </div>
              </div>

              <button
                onClick={() => toast.info(`Liste des transferts actualisée (${transferts.length} transferts) !`)}
                className="w-72 h-14 bg-[#1d78bd] hover:bg-[#1565a3] text-white font-semibold rounded-xs shadow cursor-pointer active:scale-95 transition flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Actualiser Transferts</span>
              </button>
            </div>

            <div className="flex-1 bg-white border border-slate-300 overflow-auto rounded-xs">
              <table className="w-full text-left border-collapse text-xs font-mono">
                <thead className="bg-[#f1f5f9] border-b border-slate-300 font-sans text-slate-700 sticky top-0">
                  <tr>
                    <th className="w-8 border-r border-slate-300 p-1.5"></th>
                    <th className="border-r border-slate-300 px-3 py-1.5 text-center">Affichage</th>
                    <th className="border-r border-slate-300 px-3 py-1.5">N° Transfert</th>
                    <th className="border-r border-slate-300 px-3 py-1.5 font-sans">Agence Source</th>
                    <th className="border-r border-slate-300 px-3 py-1.5 font-sans">Agence Destinataire</th>
                    <th className="border-r border-slate-300 px-3 py-1.5 text-right">Poids (kg)</th>
                    <th className="border-r border-slate-300 px-3 py-1.5 text-right">Valeur (DH)</th>
                    <th className="border-r border-slate-300 px-3 py-1.5">Date</th>
                    <th className="border-r border-slate-300 px-3 py-1.5 font-sans">Utilisateur</th>
                  </tr>
                </thead>
                <tbody>
                  {transferts.map((trf, idx) => (
                    <tr key={trf.id} className="border-b border-slate-200 hover:bg-slate-50">
                      <td className="border-r border-slate-200 p-1 text-center text-[10px] text-sky-700">
                        {idx === 0 ? '▶' : ''}
                      </td>
                      <td className="border-r border-slate-200 p-1 text-center">
                        <button
                          onClick={() => {
                            setSelectedTrfDetail(trf)
                            setTrfDetailModalOpen(true)
                          }}
                          className="px-3 py-0.5 bg-white hover:bg-slate-100 border border-slate-400 rounded font-sans text-sky-900 cursor-pointer text-[11px]"
                        >
                          Afficher
                        </button>
                      </td>
                      <td className="border-r border-slate-200 px-3 py-1 bg-[#dbeafe] font-mono font-bold text-sky-900">
                        {trf.nInterne}
                      </td>
                      <td className="border-r border-slate-200 px-3 py-1 font-sans">{trf.agenceSource}</td>
                      <td className="border-r border-slate-200 px-3 py-1 font-sans">{trf.agenceDest}</td>
                      <td className="border-r border-slate-200 px-3 py-1 text-right font-bold">
                        {trf.poidsTotalKg.toFixed(2)}
                      </td>
                      <td className="border-r border-slate-200 px-3 py-1 text-right font-bold text-rose-700">
                        {trf.valeurTotale.toFixed(2)}
                      </td>
                      <td className="border-r border-slate-200 px-3 py-1 font-mono">{formatDate(trf.date)}</td>
                      <td className="border-r border-slate-200 px-3 py-1 font-sans text-slate-600">{trf.utilisateur}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: ARTICLE PICKER (For Saisie or Transfert) ================= */}
      <Dialog open={articleSelectorOpen} onOpenChange={setArticleSelectorOpen}>
        <DialogContent className="max-w-md bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <Search className="w-4 h-4 text-emerald-600" />
              <span>Sélectionner un Article Périmé / Avarié</span>
            </DialogTitle>
          </DialogHeader>

          <div className="p-3 bg-white border border-slate-300 rounded space-y-3 text-xs">
            <div>
              <span className="text-slate-700 font-medium block mb-1">Produit Danone :</span>
              <select
                value={selectedArticleRef}
                onChange={(e) => setSelectedArticleRef(e.target.value)}
                className="w-full h-8 px-2 border border-slate-300 rounded bg-white text-xs font-semibold"
              >
                {articlesCatalog.map((a) => (
                  <option key={a.ref} value={a.ref}>
                    {a.ref} - {a.nom} ({a.pmp.toFixed(2)} DH)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-slate-700 font-medium block mb-1">Quantité (Unités / Colis) :</span>
                <input
                  type="number"
                  min="1"
                  value={articleQtyInput}
                  onChange={(e) => setArticleQtyInput(e.target.value)}
                  className="w-full h-7 px-2 border border-slate-300 rounded font-mono text-center font-bold"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-slate-700 font-medium">Motif Avarie :</span>
                  <Link href="/admin/finance/remarques-visites?tab=avaries" className="text-[10px] font-semibold text-sky-700 hover:underline">Gérer ↗</Link>
                </div>
                <select
                  value={articleMotifInput}
                  onChange={(e) => setArticleMotifInput(e.target.value)}
                  className="w-full h-7 px-1 border border-slate-300 rounded text-xs"
                >
                  {motifAvarieOptions.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                  {articleMotifInput && !motifAvarieOptions.includes(articleMotifInput) && (
                    <option value={articleMotifInput}>{articleMotifInput}</option>
                  )}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                type="button"
                onClick={handleAddArticleFromModal}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded shadow-xs"
              >
                Ajouter
              </button>
              <button
                type="button"
                onClick={() => setArticleSelectorOpen(false)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded"
              >
                Annuler
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ================= MODAL: DETAIL BON DE CHANGE ================= */}
      <Dialog open={detailModalOpen} onOpenChange={setDetailModalOpen}>
        <DialogContent className="max-w-xl bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center justify-between">
              <span>Bon de Change #{selectedChangeDetail?.ref}</span>
              <span className="text-xs font-mono font-normal text-slate-500">{selectedChangeDetail?.date}</span>
            </DialogTitle>
          </DialogHeader>

          <div className="p-3 bg-white border border-slate-300 rounded space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2 bg-slate-50 p-2 rounded">
              <div>
                <span className="text-slate-500 text-[11px] block">Agence / Vendeur :</span>
                <span className="font-bold text-slate-900">{selectedChangeDetail?.agence}</span>
              </div>
              <div>
                <span className="text-slate-500 text-[11px] block">Valeur Totale :</span>
                <span className="font-bold text-rose-700 font-mono text-sm">{selectedChangeDetail?.valeur} DH</span>
              </div>
              <div className="col-span-2">
                <span className="text-slate-500 text-[11px] block">Observation :</span>
                <span className="text-slate-700">{selectedChangeDetail?.info || 'Aucune observation.'}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                onClick={() => {
                  window.print()
                  toast.success(`Impression du bon de change #${selectedChangeDetail?.ref} envoyée !`)
                  setDetailModalOpen(false)
                }}
                className="px-4 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold rounded flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimer Bon de Change</span>
              </button>
              <button
                onClick={() => setDetailModalOpen(false)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded"
              >
                Fermer
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ================= MODAL: DETAIL TRANSFERT ================= */}
      <Dialog open={trfDetailModalOpen} onOpenChange={setTrfDetailModalOpen}>
        <DialogContent className="max-w-xl bg-[#f0f4f8] border border-[#7ba0bf]">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold text-slate-800 flex items-center justify-between">
              <span>Bordereau Transfert Avariés #{selectedTrfDetail?.nInterne}</span>
              <span className="text-xs font-mono font-normal text-slate-500">{selectedTrfDetail?.date}</span>
            </DialogTitle>
          </DialogHeader>

          <div className="p-3 bg-white border border-slate-300 rounded space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2 bg-slate-50 p-2 rounded">
              <div>
                <span className="text-slate-500 text-[11px] block">Provenance (Source) :</span>
                <span className="font-bold text-slate-900">{selectedTrfDetail?.agenceSource}</span>
              </div>
              <div>
                <span className="text-slate-500 text-[11px] block">Destination :</span>
                <span className="font-bold text-emerald-800">{selectedTrfDetail?.agenceDest}</span>
              </div>
              <div>
                <span className="text-slate-500 text-[11px] block">Poids Total :</span>
                <span className="font-bold text-slate-900 font-mono">{selectedTrfDetail?.poidsTotalKg.toFixed(2)} kg</span>
              </div>
              <div>
                <span className="text-slate-500 text-[11px] block">Valeur Totale :</span>
                <span className="font-bold text-rose-700 font-mono">{selectedTrfDetail?.valeurTotale.toFixed(2)} DH</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                onClick={() => {
                  window.print()
                  toast.success(`Impression du bordereau transfert #${selectedTrfDetail?.nInterne} envoyée !`)
                  setTrfDetailModalOpen(false)
                }}
                className="px-4 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold rounded flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimer Bordereau</span>
              </button>
              <button
                onClick={() => setTrfDetailModalOpen(false)}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded"
              >
                Fermer
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function AdminExchangesPage() {
  return (
    <Suspense fallback={<div className="p-4 text-xs font-sans">Chargement du module Changes & Avariés...</div>}>
      <ExchangesContent />
    </Suspense>
  )
}
