'use client'

import React, { useState, useMemo, useEffect, useCallback, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Search, Printer, FileSpreadsheet, RotateCcw, Check, ArrowRight, CheckCircle2, ChevronRight, ChevronLeft, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { getAllSystemAgencies } from '@/lib/user-agencies'
import { getSuppliersList, type SupplierRecord } from '@/lib/user-suppliers'
import { getClientsList, type ClientRecord } from '@/lib/user-clients'
import { getChequesPortfolio, updateChequeStatus } from '@/lib/actions/admin'
import { formatDate } from '@/lib/utils'
import { loadDanoneAccountingState } from '@/lib/danoneAccountingBridge'
import { useLiveSystemUsers, mergeStringOptions } from '@/lib/use-live-master-data'

interface ChequeClientItem {
  id: string
  dateOp: string
  mvm: string
  type: 'CHEQUE' | 'EFFET'
  nemuro: string
  source: string
  echeance: string
  montant: number
  joursDeRetard: number
  valide: boolean
  saisiePar: string
  modifierPar: string
  statut?: string
  banque?: string
}

interface ChequeFournisseurItem {
  id: string
  dateOp: string
  mvm: string
  type: 'CHEQUE' | 'EFFET'
  nemuro: string
  destination: string
  echeance: string
  montant: number
  joursDeRetard: number
  utilisateur: string
}

interface ImpayeHistoriqueItem {
  id: string
  type: 'CHEQUE' | 'EFFET'
  libele: string
  valeur: number
  date: string
  dateEcheance: string
  source: string
  regler: boolean
}

interface TrfsChequeItem {
  transactId: string
  agSource: string
  agDest: string
  date: string
  user1: string
  chequesCount: number
  total: number
}

const SEED_CLIENTS_CHEQUES: ChequeClientItem[] = [
  {
    id: '1',
    dateOp: '08/10/2026',
    mvm: 'MVM-2026-0041',
    type: 'CHEQUE',
    nemuro: '9840125',
    source: '027: SUPERMARCHE RIF',
    echeance: '15/10/2026',
    montant: 5400.00,
    joursDeRetard: 0,
    valide: true,
    saisiePar: '027',
    modifierPar: '',
    banque: 'Attijariwafa Bank',
  },
  {
    id: '2',
    dateOp: '08/10/2026',
    mvm: 'MVM-2026-0042',
    type: 'CHEQUE',
    nemuro: '4491028',
    source: '041: ALIMENTATION AL OUKHOA',
    echeance: '20/10/2026',
    montant: 3200.00,
    joursDeRetard: 0,
    valide: false,
    saisiePar: '105',
    modifierPar: '',
    banque: 'Banque Populaire',
  },
  {
    id: '3',
    dateOp: '07/10/2026',
    mvm: 'MVM-2026-0038',
    type: 'EFFET',
    nemuro: 'EF-88910',
    source: '082: EPICERIE DU PORT',
    echeance: '30/10/2026',
    montant: 7800.00,
    joursDeRetard: 0,
    valide: true,
    saisiePar: '082',
    modifierPar: '',
    banque: 'BMCE Bank of Africa',
  },
  {
    id: '4',
    dateOp: '01/10/2026',
    mvm: 'MVM-2026-0019',
    type: 'CHEQUE',
    nemuro: '1288490',
    source: '110: SUP BARKANI',
    echeance: '05/10/2026',
    montant: 2150.00,
    joursDeRetard: 3,
    valide: true,
    saisiePar: '105',
    modifierPar: '',
    banque: 'CIH Bank',
  },
]

const SEED_FOURNISSEURS_CHEQUES: ChequeFournisseurItem[] = [
  {
    id: 'f1',
    dateOp: '08/10/2026',
    mvm: 'MVM-2026-0035',
    type: 'CHEQUE',
    nemuro: 'CHQ-F-9901',
    destination: 'CENTRALE DANONE SA',
    echeance: '15/10/2026',
    montant: 45000.00,
    joursDeRetard: 0,
    utilisateur: 'admin',
  },
  {
    id: 'f2',
    dateOp: '06/10/2026',
    mvm: 'MVM-2026-0028',
    type: 'EFFET',
    nemuro: 'EFT-F-0044',
    destination: 'TOTAL ENERGIES MAROC',
    echeance: '30/10/2026',
    montant: 12000.00,
    joursDeRetard: 0,
    utilisateur: '105',
  },
]

const SEED_IMPAYES: ImpayeHistoriqueItem[] = [
  {
    id: 'imp1',
    type: 'CHEQUE',
    libele: 'Impayé provision insuffisante - 027',
    valeur: 5400.00,
    date: '02/10/2026',
    dateEcheance: '02/10/2026',
    source: '027: SUPERMARCHE RIF',
    regler: false,
  },
  {
    id: 'imp2',
    type: 'CHEQUE',
    libele: 'Signature non conforme - 041',
    valeur: 3200.00,
    date: '05/10/2026',
    dateEcheance: '05/10/2026',
    source: '041: ALIMENTATION AL OUKHOA',
    regler: false,
  },
]

const SEED_TRFS: TrfsChequeItem[] = [
  {
    transactId: 'TRF-CHQ-2026-001',
    agSource: '105: Nador Centrale',
    agDest: '027: Dépositaire Rif',
    date: '06/10/2026',
    user1: '105',
    chequesCount: 3,
    total: 16400.00,
  },
]

const AGENCIES: string[] = new Proxy([] as string[], {
  get(target, prop) {
    const live = getAllSystemAgencies()
    if (prop === 'length') return live.length
    if (prop === Symbol.iterator) return live[Symbol.iterator].bind(live)
    if (typeof prop === 'string' && !isNaN(Number(prop))) return live[Number(prop)]
    const val = (live as any)[prop]
    return typeof val === 'function' ? val.bind(live) : val
  },
})
const CLIENTS_LIST = ['Tous', '027: SUPERMARCHE RIF', '041: ALIMENTATION AL OUKHOA', '082: EPICERIE DU PORT', '110: SUP BARKANI']

function ChequesPortfolioContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const modeParam = searchParams.get('mode') || 'portfolio'

  // Main window type: Portfolio (CEffetAndCheque) vs Transfer (TransfertCHEQUEetEFFET)
  const [viewMode, setViewMode] = useState<'portfolio' | 'transfert'>(
    modeParam === 'transfert' ? 'transfert' : 'portfolio'
  )

  // CEffetAndCheque Active Tab (1 to 7)
  const [activeTab, setActiveTab] = useState<
    'Clients' | 'Fournisseurs' | 'Historique des impayés' | 'Client/Impaye' | 'Cheque Utilisateur' | 'Historique Cheque Agence' | 'Historique TRFS Cheques'
  >('Clients')

  // Common Header Filters
  const [dateDebut, setDateDebut] = useState('2026-10-08')
  const [dateFin, setDateFin] = useState('2026-10-08')
  const [dateEcheanceChecked, setDateEcheanceChecked] = useState(false)
  const [afficherToutesAgences, setAfficherToutesAgences] = useState(false)
  const [selectedClient, setSelectedClient] = useState('Tous')
  const [selectedFournisseur, setSelectedFournisseur] = useState('Tous')
  const [searchField, setSearchField] = useState('DateOP')
  const [searchValue, setSearchValue] = useState('')

  // Tab 5 Cheque Utilisateur state
  const [tab5User, setTab5User] = useState('105')
  const [chequeNonValide, setChequeNonValide] = useState(true)
  const liveUsers = useLiveSystemUsers()

  // Tab 6 Historique Cheque Agence state
  const [selectedYear, setSelectedYear] = useState('2026')

  const [agenciesList, setAgenciesList] = useState<string[]>([])
  const [clientsList, setClientsList] = useState<ClientRecord[]>([])
  const [suppliersList, setSuppliersList] = useState<SupplierRecord[]>([])

  useEffect(() => {
    const handleSync = () => {
      setAgenciesList(getAllSystemAgencies())
      setClientsList(getClientsList())
      setSuppliersList(getSuppliersList())
    }
    handleSync()
    window.addEventListener('salges_agences_updated', handleSync)
    window.addEventListener('salges_clients_updated', handleSync)
    window.addEventListener('salges_fournisseurs_updated', handleSync)
    window.addEventListener('salges_suppliers_updated', handleSync)
    window.addEventListener('storage', handleSync)
    return () => {
      window.removeEventListener('salges_agences_updated', handleSync)
      window.removeEventListener('salges_clients_updated', handleSync)
      window.removeEventListener('salges_fournisseurs_updated', handleSync)
      window.removeEventListener('salges_suppliers_updated', handleSync)
      window.removeEventListener('storage', handleSync)
    }
  }, [])

  // TransfertCHEQUEetEFFET state
  const [agDestinatrice, setAgDestinatrice] = useState('DEPOT')
  const [trfTypeFilter, setTrfTypeFilter] = useState('Tous')
  const [trfSearch, setTrfSearch] = useState('')
  const [transferCheckboxes, setTransferCheckboxes] = useState<Record<string, boolean>>({ '1': false, '2': false, '3': false })

  // Data lists
  const [clientsCheques, setClientsCheques] = useState<ChequeClientItem[]>(SEED_CLIENTS_CHEQUES)
  const danoneAccounting = useMemo(() => loadDanoneAccountingState(), [])
  const danoneSupplierCheques: ChequeFournisseurItem[] = useMemo(() => {
    return danoneAccounting.reglements.map((r) => ({
      id: `bp-${r.id}`,
      dateOp: r.dateOperation,
      mvm: `REG-BP-${r.codeLettrage || r.id}`,
      type: 'CHEQUE' as const,
      nemuro: r.refPaiement,
      destination: 'CENTRALE DANONE SA',
      echeance: r.dateOperation,
      montant: r.montantReglement,
      joursDeRetard: 0,
      utilisateur: 'AAJJA~4358 (Nador)',
    }))
  }, [danoneAccounting])

  const [fournisseursCheques, setFournisseursCheques] = useState<ChequeFournisseurItem[]>(SEED_FOURNISSEURS_CHEQUES)

  useEffect(() => {
    setFournisseursCheques([...danoneSupplierCheques, ...SEED_FOURNISSEURS_CHEQUES])
  }, [danoneSupplierCheques])
  const [impayesList, setImpayesList] = useState<ImpayeHistoriqueItem[]>(SEED_IMPAYES)
  const [loadingDb, setLoadingDb] = useState(false)

  // Charger les vrais chèques de la base de données
  const fetchCheques = useCallback(async () => {
    try {
      setLoadingDb(true)
      const port = await getChequesPortfolio()
      if (port && port.length > 0) {
        const mapped: ChequeClientItem[] = port.map((p, idx) => ({
          id: p.id,
          dateOp: p.received_date ? new Date(p.received_date).toLocaleDateString('fr-FR') : '',
          mvm: `MVM-CHQ-${idx + 1}`,
          type: 'CHEQUE',
          nemuro: p.check_number || `CHQ-${p.id.slice(0, 6)}`,
          source: `${p.client_code}: ${p.client_name}`,
          echeance: p.due_date ? new Date(p.due_date).toLocaleDateString('fr-FR') : '-',
          montant: p.amount,
          joursDeRetard: 0,
          valide: p.status === 'encashed',
          saisiePar: p.seller_code || 'ADMIN',
          modifierPar: '',
          banque: p.bank_name || undefined,
          statut: p.status,
        }))
        setClientsCheques(mapped)
      }
    } catch (err) {
      console.error('Error fetching cheques portfolio:', err)
    } finally {
      setLoadingDb(false)
    }
  }, [])

  useEffect(() => {
    fetchCheques()
  }, [fetchCheques])

  const handleUpdateStatus = async (chequeId: string, status: 'deposited' | 'encashed' | 'bounced' | 'in_portfolio') => {
    try {
      const res = await updateChequeStatus(chequeId, status)
      if (res.success) {
        toast.success(`Statut du chèque mis à jour : ${status}`)
        fetchCheques()
      } else {
        toast.error(res.error || 'Erreur lors de la mise à jour')
      }
    } catch {
      toast.error('Erreur inattendue')
    }
  }

  // Calculations for Clients Tab
  const filteredClientsCheques = useMemo(() => {
    return clientsCheques.filter(c => {
      if (selectedClient !== 'Tous' && c.source !== selectedClient) return false
      if (searchValue) {
        if (searchField === 'DateOP' && !c.dateOp.includes(searchValue)) return false
        if (searchField === 'Nemuro' && !c.nemuro.includes(searchValue)) return false
        if (searchField === 'Source' && !c.source.toLowerCase().includes(searchValue.toLowerCase())) return false
      }
      return true
    })
  }, [clientsCheques, selectedClient, searchField, searchValue])

  const totalClientsAmount = useMemo(() => {
    return filteredClientsCheques.reduce((sum, c) => sum + c.montant, 0)
  }, [filteredClientsCheques])

  const countCheques = useMemo(() => {
    return filteredClientsCheques.filter(c => c.type === 'CHEQUE').length
  }, [filteredClientsCheques])

  const countEffets = useMemo(() => {
    return filteredClientsCheques.filter(c => c.type === 'EFFET').length
  }, [filteredClientsCheques])

  // Calculations for Fournisseurs Tab
  const filteredFournisseursCheques = useMemo(() => {
    return fournisseursCheques.filter(c => {
      if (selectedFournisseur !== 'Tous' && c.destination !== selectedFournisseur) return false
      return true
    })
  }, [fournisseursCheques, selectedFournisseur])

  const totalFournisseursAmount = useMemo(() => {
    return filteredFournisseursCheques.reduce((sum, c) => sum + c.montant, 0)
  }, [filteredFournisseursCheques])

  // Calculations for Cheque Utilisateur Tab
  const tab5Cheques = useMemo(() => {
    return clientsCheques.filter(c => {
      if (chequeNonValide && c.valide) return false
      if (tab5User && c.saisiePar !== tab5User) return false
      return true
    })
  }, [clientsCheques, chequeNonValide, tab5User])

  const handleValidateTab5 = () => {
    setClientsCheques(prev => prev.map(c => c.saisiePar === tab5User ? { ...c, valide: true } : c))
    toast.success(`Tous les chèques de l'utilisateur ${tab5User} ont été validés !`)
  }

  const handleComptabiliserTransfert = () => {
    const selectedIds = Object.keys(transferCheckboxes).filter(k => transferCheckboxes[k])
    if (selectedIds.length === 0) {
      toast.warning('Veuillez sélectionner au moins un chèque à transférer.')
      return
    }
    toast.success(`${selectedIds.length} chèque(s) transféré(s) vers ${agDestinatrice} avec succès !`)
  }

  // Windows Title Bar Subcomponent with Unified Banques & Portefeuille Chèques Switcher
  const WindowTitleBar = ({ title }: { title: string }) => (
    <div className="bg-white border-b border-slate-300 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 select-none">
      <div className="flex items-center gap-2 flex-wrap">
        <span data-legacy-window-bar="true" className="text-xs font-black text-slate-800">
          SALGES — Banques & Portefeuille ({title})
        </span>
        {/* Toggle Mode */}
        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded border border-slate-300 flex-wrap">
          <button
            type="button"
            onClick={() => setViewMode('portfolio')}
            className={`px-2 py-0.5 text-[10px] rounded cursor-pointer ${viewMode === 'portfolio' ? 'bg-[#0284c7] text-white font-bold shadow-2xs' : 'text-slate-600 hover:bg-white font-medium'}`}
          >
            📂 Portefeuille Chèques/Effets
          </button>
          <button
            type="button"
            onClick={() => setViewMode('transfert')}
            className={`px-2 py-0.5 text-[10px] rounded cursor-pointer ${viewMode === 'transfert' ? 'bg-[#0284c7] text-white font-bold shadow-2xs' : 'text-slate-600 hover:bg-white font-medium'}`}
          >
            ↔️ Transfert Chèques
          </button>
          <button
            type="button"
            onClick={() => router.push('/admin/comptabilite/banques?mode=remise-cheque')}
            className="px-2 py-0.5 text-[10px] rounded text-slate-600 hover:bg-white font-medium cursor-pointer"
          >
            📥 Remise en Banque
          </button>
          <button
            type="button"
            onClick={() => router.push('/admin/comptabilite/banques?mode=impaye')}
            className="px-2 py-0.5 text-[10px] rounded text-slate-600 hover:bg-white font-medium cursor-pointer"
          >
            🚨 Impayés & Date Valeur
          </button>
          <button
            type="button"
            onClick={() => router.push('/admin/comptabilite/banques?mode=versement')}
            className="px-2 py-0.5 text-[10px] rounded text-slate-600 hover:bg-white font-medium cursor-pointer"
          >
            🏦 Versement / Retrait
          </button>
          <button
            type="button"
            onClick={() => router.push('/admin/comptabilite/banques?mode=operations')}
            className="px-2 py-0.5 text-[10px] rounded text-slate-600 hover:bg-white font-medium cursor-pointer"
          >
            ⚙️ Opérations Banc.
          </button>
        </div>
      </div>
      <div data-legacy-window-bar="true" className="flex items-center gap-1">
        <button type="button" onClick={() => toast.info('Fenêtre réduite')} className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-100 flex items-center justify-center text-[10px] cursor-pointer">_</button>
        <button type="button" onClick={() => toast.info('Affichage plein écran')} className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-100 flex items-center justify-center text-[10px] cursor-pointer">□</button>
        <button type="button" onClick={() => router.push('/admin')} className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[10px]">✕</button>
      </div>
    </div>
  )

  const tabsList: Array<'Clients' | 'Fournisseurs' | 'Historique des impayés' | 'Client/Impaye' | 'Cheque Utilisateur' | 'Historique Cheque Agence' | 'Historique TRFS Cheques'> = [
    'Clients',
    'Fournisseurs',
    'Historique des impayés',
    'Client/Impaye',
    'Cheque Utilisateur',
    'Historique Cheque Agence',
    'Historique TRFS Cheques',
  ]

  return (
    <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none overflow-hidden">
      {viewMode === 'portfolio' ? (
        /* ================= CEffetAndCheque ================= */
        <div className="bg-[#e4ebf2] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
          <WindowTitleBar title="CEffetAndCheque" />

          {/* Top Filter Bar (Screenshots 3 to 8) */}
          <div className="p-2.5 bg-[#e4ebf2] border-b border-[#7fa2c4] flex flex-col gap-2">
            {/* Row 1: Debut, Fin, Date Echeance, Rechercher, Afficher Tous Les Agences */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-700">Debut :</span>
                  <input
                    type="date"
                    value={dateDebut}
                    onChange={e => setDateDebut(e.target.value)}
                    className="h-6 w-32 px-1.5 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-700">Fin :</span>
                  <input
                    type="date"
                    value={dateFin}
                    onChange={e => setDateFin(e.target.value)}
                    className="h-6 w-32 px-1.5 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                  />
                </div>
                <label className="flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dateEcheanceChecked}
                    onChange={e => setDateEcheanceChecked(e.target.checked)}
                    className="w-3.5 h-3.5 text-sky-600 rounded-xs border-slate-300"
                  />
                  <span className="text-xs text-slate-700">Date Echeance</span>
                </label>
              </div>

              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => toast.info('Recherche en cours...')}
                  className="h-7 px-4 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs flex items-center gap-1 text-slate-700 font-semibold shadow-xs"
                >
                  <Search className="w-3.5 h-3.5 text-slate-600" />
                  <span>Rechercher</span>
                </button>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={afficherToutesAgences}
                    onChange={e => setAfficherToutesAgences(e.target.checked)}
                    className="w-3.5 h-3.5 text-sky-600 rounded-xs border-slate-300"
                  />
                  <span className="text-xs text-slate-700">Afficher Tous Les Agences</span>
                </label>
              </div>
            </div>

            {/* Row 2: Clients, Fournisseur */}
            <div className="flex items-center gap-8">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-700 w-16">Clients :</span>
                <select
                  value={selectedClient}
                  onChange={e => setSelectedClient(e.target.value)}
                  className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                >
                  <option value="Tous">Tous les clients</option>
                  {clientsList.map(c => (
                    <option key={c.id || c.code} value={c.nom}>{c.code}: {c.nom}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-700 w-20">Fournisseur :</span>
                <select
                  value={selectedFournisseur}
                  onChange={e => setSelectedFournisseur(e.target.value)}
                  className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                >
                  <option value="Tous">Tous les fournisseurs</option>
                  {suppliersList.map(f => (
                    <option key={f.id || f.code} value={f.nom || f.name}>{f.nom || f.name}</option>
                  ))}
                  {selectedFournisseur &&
                    selectedFournisseur !== 'Tous' &&
                    !suppliersList.some(f => (f.nom || f.name) === selectedFournisseur) && (
                      <option value={selectedFournisseur}>{selectedFournisseur} (Archivé)</option>
                    )}
                </select>
              </div>
            </div>

            {/* Row 3: Barre de recherche rapide indépendante (Champ >>>>> Input Effacer) */}
            <div className="bg-white/75 border border-[#7fa2c4] rounded-xs px-2.5 py-1.5 flex items-center gap-3">
              <span className="text-[11px] font-bold text-slate-700">Recherche rapide :</span>
              <select
                value={searchField}
                onChange={e => setSearchField(e.target.value)}
                className="h-6 w-36 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold"
              >
                <option value="DateOP">DateOP</option>
                <option value="Nemuro">Nemuro</option>
                <option value="Source">Source</option>
                <option value="Montant">Montant</option>
              </select>
              <span className="text-slate-500 font-bold">&gt;&gt;&gt;&gt;&gt;</span>
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-1.5 top-1.5 text-slate-400" />
                <input
                  type="text"
                  value={searchValue}
                  onChange={e => setSearchValue(e.target.value)}
                  placeholder="Valeur..."
                  className="h-6 w-48 pl-6 pr-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => setSearchValue('')}
                className="h-6 px-3 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs text-slate-700 font-medium shadow-xs cursor-pointer"
              >
                Effacer
              </button>
            </div>
          </div>

          {/* Windows Tabs Header */}
          <div className="flex items-center justify-between bg-[#b4cbe0] border-b border-[#7fa2c4] px-1 pt-1 select-none">
            <div className="flex items-center gap-1 overflow-x-auto">
              {tabsList.map(tab => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`px-3 py-1 text-xs border-t border-l border-r rounded-t-xs whitespace-nowrap cursor-pointer ${
                    activeTab === tab
                      ? 'bg-white border-[#7fa2c4] font-bold text-sky-800 -mb-px z-10 shadow-xs'
                      : 'bg-[#b4cbe0] border-transparent text-slate-700 hover:bg-[#c5d8e8]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            {/* Tab navigation arrows like Windows Forms */}
            <div className="flex items-center gap-0.5 pb-1 pr-1">
              <button
                type="button"
                onClick={() => {
                  const idx = tabsList.indexOf(activeTab)
                  if (idx > 0) setActiveTab(tabsList[idx - 1])
                }}
                className="w-4 h-4 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-xs flex items-center justify-center text-[9px] text-slate-600"
              >
                ◀
              </button>
              <button
                type="button"
                onClick={() => {
                  const idx = tabsList.indexOf(activeTab)
                  if (idx < tabsList.length - 1) setActiveTab(tabsList[idx + 1])
                }}
                className="w-4 h-4 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-xs flex items-center justify-center text-[9px] text-slate-600"
              >
                ▶
              </button>
            </div>
          </div>

          {/* Tab Content Area */}
          <div className="flex-1 bg-white p-2 flex flex-col overflow-auto">
            {/* ================= TAB 1: Clients ================= */}
            {activeTab === 'Clients' && (
              <div className="flex flex-col flex-1 gap-2">
                <div className="flex-1 border border-[#7fa2c4] overflow-auto min-h-[260px]">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                      <tr>
                        <th className="p-1 border-r border-[#7fa2c4] w-24">DateOP</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-32">MVM</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-20">Type</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-28">Nemuro</th>
                        <th className="p-1 border-r border-[#7fa2c4] min-w-[200px]">Source</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-24">Echeance</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-24 text-right">Montant</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-24 text-center">JoursDeRetard</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-16 text-center">Valide</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-20">SaisiePar</th>
                        <th className="p-1 w-20">ModifierPar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-mono">
                      {filteredClientsCheques.map(c => (
                        <tr key={c.id} className="hover:bg-sky-50">
                          <td className="p-1 border-r border-[#7fa2c4]">{formatDate(c.dateOp)}</td>
                          <td className="p-1 border-r border-[#7fa2c4] text-sky-800 font-bold">{c.mvm}</td>
                          <td className="p-1 border-r border-[#7fa2c4] font-semibold">{c.type}</td>
                          <td className="p-1 border-r border-[#7fa2c4]">{c.nemuro}</td>
                          <td className="p-1 border-r border-[#7fa2c4] font-sans text-slate-800">{c.source}</td>
                          <td className="p-1 border-r border-[#7fa2c4]">{formatDate(c.echeance)}</td>
                          <td className="p-1 border-r border-[#7fa2c4] text-right font-bold text-slate-900">{c.montant.toFixed(2)}</td>
                          <td className="p-1 border-r border-[#7fa2c4] text-center">{c.joursDeRetard}</td>
                          <td className="p-1 border-r border-[#7fa2c4] text-center">
                            <input type="checkbox" checked={c.valide} readOnly className="w-3 h-3 text-sky-600 rounded-xs" />
                          </td>
                          <td className="p-1 border-r border-[#7fa2c4]">{c.saisiePar}</td>
                          <td className="p-1">{c.modifierPar}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Bottom Summary Bar (Screenshot 3) */}
                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-6">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-700">Total Clients (Cheque+EFFET):</span>
                      <input
                        type="text"
                        readOnly
                        value={totalClientsAmount.toFixed(2)}
                        className="h-6 w-28 px-2 border border-[#7fa2c4] rounded-xs bg-[#f4f7f9] text-xs font-mono font-bold text-slate-900"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-700">Nombre de chèques :</span>
                      <input
                        type="text"
                        readOnly
                        value={countCheques}
                        className="h-6 w-20 px-2 border border-[#7fa2c4] rounded-xs bg-[#f4f7f9] text-xs font-mono font-bold text-slate-900 text-center"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-700">Nombre des EFFETS :</span>
                      <input
                        type="text"
                        readOnly
                        value={countEffets}
                        className="h-6 w-20 px-2 border border-[#7fa2c4] rounded-xs bg-[#f4f7f9] text-xs font-mono font-bold text-slate-900 text-center"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => toast.info('Impression en cours...')}
                      className="p-1 border border-slate-300 rounded-xs bg-slate-50 hover:bg-slate-100 text-sky-700"
                      title="Imprimer"
                    >
                      <Printer className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toast.success('Exportation Excel réussie !')}
                      className="p-1 border border-emerald-400 rounded-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                      title="Exporter vers Excel"
                    >
                      <FileSpreadsheet className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ================= TAB 2: Fournisseurs ================= */}
            {activeTab === 'Fournisseurs' && (
              <div className="flex flex-col flex-1 gap-2">
                <div className="flex-1 border border-[#7fa2c4] overflow-auto min-h-[260px]">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                      <tr>
                        <th className="p-1 border-r border-[#7fa2c4] w-24">DateOP</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-32">MVM</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-20">Type</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-28">Nemuro</th>
                        <th className="p-1 border-r border-[#7fa2c4] min-w-[200px]">Destination</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-24">Echeance</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-24 text-right">Montant</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-24 text-center">JoursDeRetard</th>
                        <th className="p-1 w-24">Utilisateur</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-mono">
                      {filteredFournisseursCheques.map(f => (
                        <tr key={f.id} className="hover:bg-sky-50">
                          <td className="p-1 border-r border-[#7fa2c4]">{formatDate(f.dateOp)}</td>
                          <td className="p-1 border-r border-[#7fa2c4] text-sky-800 font-bold">{f.mvm}</td>
                          <td className="p-1 border-r border-[#7fa2c4] font-semibold">{f.type}</td>
                          <td className="p-1 border-r border-[#7fa2c4]">{f.nemuro}</td>
                          <td className="p-1 border-r border-[#7fa2c4] font-sans text-slate-800">{f.destination}</td>
                          <td className="p-1 border-r border-[#7fa2c4]">{formatDate(f.echeance)}</td>
                          <td className="p-1 border-r border-[#7fa2c4] text-right font-bold text-slate-900">{f.montant.toFixed(2)}</td>
                          <td className="p-1 border-r border-[#7fa2c4] text-center">{f.joursDeRetard}</td>
                          <td className="p-1">{f.utilisateur}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-700">Total Fournisseurs:</span>
                    <input
                      type="text"
                      readOnly
                      value={totalFournisseursAmount.toFixed(2)}
                      className="h-6 w-32 px-2 border border-[#7fa2c4] rounded-xs bg-[#f4f7f9] text-xs font-mono font-bold text-slate-900"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => toast.success('Exportation Excel réussie !')}
                    className="p-1 border border-emerald-400 rounded-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                  >
                    <FileSpreadsheet className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}

            {/* ================= TAB 3: Historique des impayés ================= */}
            {activeTab === 'Historique des impayés' && (
              <div className="flex flex-col flex-1 gap-2">
                {/* Top Table */}
                <div className="h-44 border border-[#7fa2c4] overflow-auto">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                      <tr>
                        <th className="p-1 border-r border-[#7fa2c4] w-20">Type</th>
                        <th className="p-1 border-r border-[#7fa2c4] min-w-[200px]">Libele</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-24 text-right">Valeur</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-24">Date</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-24">DateEcheance</th>
                        <th className="p-1 border-r border-[#7fa2c4] min-w-[150px]">Source</th>
                        <th className="p-1 text-center w-16">Regler</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-mono">
                      {impayesList.map(item => (
                        <tr key={item.id} className="hover:bg-sky-50">
                          <td className="p-1 border-r border-[#7fa2c4]">{item.type}</td>
                          <td className="p-1 border-r border-[#7fa2c4] font-sans">{item.libele}</td>
                          <td className="p-1 border-r border-[#7fa2c4] text-right font-bold text-red-600">{item.valeur.toFixed(2)}</td>
                          <td className="p-1 border-r border-[#7fa2c4]">{formatDate(item.date)}</td>
                          <td className="p-1 border-r border-[#7fa2c4]">{formatDate(item.dateEcheance)}</td>
                          <td className="p-1 border-r border-[#7fa2c4] font-sans">{item.source}</td>
                          <td className="p-1 text-center">
                            <input
                              type="checkbox"
                              checked={item.regler}
                              onChange={e => {
                                setImpayesList(prev => prev.map(p => p.id === item.id ? { ...p, regler: e.target.checked } : p))
                              }}
                              className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-center py-1">
                  <span className="text-slate-500 font-bold">&gt;&gt;&gt;&gt;</span>
                </div>

                {/* Bottom Table: Settled history */}
                <div className="flex-1 border border-[#7fa2c4] overflow-auto min-h-[120px] bg-slate-50">
                  <div className="p-3 text-center text-slate-400 italic">
                    Détails des règlements associés et historique des régularisations.
                  </div>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => toast.success('Exportation Excel réussie !')}
                    className="p-1 border border-emerald-400 rounded-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                  >
                    <FileSpreadsheet className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}

            {/* ================= TAB 4: Client/Impaye ================= */}
            {activeTab === 'Client/Impaye' && (
              <div className="flex flex-col flex-1 gap-2">
                <div className="p-2 bg-slate-50 border border-[#7fa2c4] rounded-xs flex items-center gap-4">
                  <span className="font-semibold text-slate-700">Client :</span>
                  <select
                    value={selectedClient}
                    onChange={e => setSelectedClient(e.target.value)}
                    className="h-6 w-64 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                  >
                    {clientsList.map(c => (
                      <option key={c.id || c.code} value={c.nom}>{c.code}: {c.nom}</option>
                    ))}
                  </select>
                </div>
                <div className="flex-1 border border-[#7fa2c4] overflow-auto min-h-[220px]">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700">
                      <tr>
                        <th className="p-1 border-r border-[#7fa2c4]">Date</th>
                        <th className="p-1 border-r border-[#7fa2c4]">Chèque N°</th>
                        <th className="p-1 border-r border-[#7fa2c4]">Motif</th>
                        <th className="p-1 border-r border-[#7fa2c4] text-right">Montant</th>
                        <th className="p-1 text-center">Statut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {impayesList.map(imp => (
                        <tr key={imp.id}>
                          <td className="p-1 border-r border-[#7fa2c4]">{formatDate(imp.date)}</td>
                          <td className="p-1 border-r border-[#7fa2c4] font-mono font-bold text-sky-800">CHQ-9840125</td>
                          <td className="p-1 border-r border-[#7fa2c4]">{imp.libele}</td>
                          <td className="p-1 border-r border-[#7fa2c4] text-right font-mono font-bold text-red-600">{imp.valeur.toFixed(2)}</td>
                          <td className="p-1 text-center text-amber-700 font-semibold">{imp.regler ? 'Régularisé' : 'Non Réglé'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ================= TAB 5: Cheque Utilisateur ================= */}
            {activeTab === 'Cheque Utilisateur' && (
              <div className="flex flex-col flex-1 gap-2">
                <div className="flex items-center gap-6 p-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-sky-600 font-semibold">Utilisateur :</span>
                    <select
                      value={tab5User}
                      onChange={e => setTab5User(e.target.value)}
                      className="h-6 w-36 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-semibold"
                    >
                      {mergeStringOptions(
                        [
                          ...liveUsers.map(u => u.username || u.sellerCode || u.fullName),
                          ...clientsCheques.map(c => c.saisiePar),
                        ],
                        ['admin', '027', '082', '105', '267'],
                        tab5User
                      ).map(u => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                  </div>

                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={chequeNonValide}
                      onChange={e => setChequeNonValide(e.target.checked)}
                      className="w-3.5 h-3.5 text-sky-600 rounded-xs border-slate-300"
                    />
                    <span className="text-xs text-slate-700 font-medium">ChequeNonValide</span>
                  </label>

                  {/* Red/Salmon Search Button (Screenshot 6) */}
                  <button
                    type="button"
                    onClick={() => toast.info('Filtrage des chèques par utilisateur...')}
                    className="w-36 h-7 bg-[#f87171] hover:bg-[#ef4444] rounded-xs flex items-center justify-center text-white shadow-xs"
                  >
                    <Search className="w-4 h-4 text-slate-800" />
                  </button>
                </div>

                <div className="flex-1 border border-[#7fa2c4] overflow-auto min-h-[220px]">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700">
                      <tr>
                        <th className="p-1 border-r border-[#7fa2c4] w-24">DateOP</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-28">Nemuro</th>
                        <th className="p-1 border-r border-[#7fa2c4] min-w-[200px]">Source</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-24 text-right">Montant</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-20 text-center">Valide</th>
                        <th className="p-1 w-20">Utilisateur</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-mono">
                      {tab5Cheques.map(c => (
                        <tr key={c.id}>
                          <td className="p-1 border-r border-[#7fa2c4]">{formatDate(c.dateOp)}</td>
                          <td className="p-1 border-r border-[#7fa2c4]">{c.nemuro}</td>
                          <td className="p-1 border-r border-[#7fa2c4] font-sans">{c.source}</td>
                          <td className="p-1 border-r border-[#7fa2c4] text-right font-bold">{c.montant.toFixed(2)}</td>
                          <td className="p-1 border-r border-[#7fa2c4] text-center">{c.valide ? 'Oui' : 'Non'}</td>
                          <td className="p-1">{c.saisiePar}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={handleValidateTab5}
                    className="w-80 h-7 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-700 shadow-xs"
                  >
                    Validé
                  </button>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-6">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-700">Total Cheques :</span>
                      <input
                        type="text"
                        readOnly
                        value={tab5Cheques.length}
                        className="h-6 w-24 px-2 border border-[#7fa2c4] rounded-xs bg-[#f4f7f9] text-xs font-mono font-bold text-center"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-700">Total MTS Cheques :</span>
                      <input
                        type="text"
                        readOnly
                        value={tab5Cheques.reduce((s, c) => s + c.montant, 0).toFixed(2)}
                        className="h-6 w-28 px-2 border border-[#7fa2c4] rounded-xs bg-[#f4f7f9] text-xs font-mono font-bold text-right"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toast.success('Exportation Excel réussie !')}
                    className="p-1 border border-emerald-400 rounded-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                  >
                    <FileSpreadsheet className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}

            {/* ================= TAB 6: Historique Cheque Agence ================= */}
            {activeTab === 'Historique Cheque Agence' && (
              <div className="flex flex-col flex-1 gap-2">
                <div className="flex items-center justify-center gap-3 p-1">
                  <select
                    value={selectedYear}
                    onChange={e => setSelectedYear(e.target.value)}
                    className="h-6 w-36 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-bold text-center"
                  >
                    {mergeStringOptions(
                      [
                        String(new Date().getFullYear()),
                        ...[
                          ...clientsCheques.map(c => c.dateOp.slice(-4)),
                          ...fournisseursCheques.map(f => f.dateOp.slice(-4)),
                          ...impayesList.map(i => i.date.slice(-4)),
                        ].filter(y => /^\d{4}$/.test(y)),
                      ],
                      ['2026', '2025', '2024'],
                      selectedYear
                    ).map(y => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => toast.info(`Historique année ${selectedYear} chargé.`)}
                    className="h-6 px-4 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-700 shadow-xs"
                  >
                    Rechercher
                  </button>
                </div>

                <div className="flex-1 border border-[#7fa2c4] overflow-auto min-h-[260px]">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700">
                      <tr>
                        <th className="p-1 border-r border-[#7fa2c4]">Mois</th>
                        <th className="p-1 border-r border-[#7fa2c4]">Total Chèques</th>
                        <th className="p-1 border-r border-[#7fa2c4]">Encaissés</th>
                        <th className="p-1 border-r border-[#7fa2c4]">Impayés</th>
                        <th className="p-1 text-right">Montant Global</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-mono">
                      <tr>
                        <td className="p-1 border-r border-[#7fa2c4] font-sans">Octobre 2026</td>
                        <td className="p-1 border-r border-[#7fa2c4]">142</td>
                        <td className="p-1 border-r border-[#7fa2c4] text-emerald-700 font-semibold">138</td>
                        <td className="p-1 border-r border-[#7fa2c4] text-red-600 font-semibold">4</td>
                        <td className="p-1 text-right font-bold">542,800.00</td>
                      </tr>
                      <tr>
                        <td className="p-1 border-r border-[#7fa2c4] font-sans">Septembre 2026</td>
                        <td className="p-1 border-r border-[#7fa2c4]">188</td>
                        <td className="p-1 border-r border-[#7fa2c4] text-emerald-700 font-semibold">185</td>
                        <td className="p-1 border-r border-[#7fa2c4] text-red-600 font-semibold">3</td>
                        <td className="p-1 text-right font-bold">710,450.00</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-700">Total Montant :</span>
                    <input
                      type="text"
                      readOnly
                      value="1 253 250.00"
                      className="h-6 w-36 px-2 border border-[#7fa2c4] rounded-xs bg-[#f4f7f9] text-xs font-mono font-bold text-slate-900"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => toast.success('Exportation Excel réussie !')}
                    className="p-1 border border-emerald-400 rounded-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                  >
                    <FileSpreadsheet className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}

            {/* ================= TAB 7: Historique TRFS Cheques ================= */}
            {activeTab === 'Historique TRFS Cheques' && (
              <div className="flex flex-col flex-1 gap-2">
                <div className="h-44 border border-[#7fa2c4] overflow-auto">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700">
                      <tr>
                        <th className="p-1 border-r border-[#7fa2c4] w-36">TransactId</th>
                        <th className="p-1 border-r border-[#7fa2c4] min-w-[150px]">AGSource</th>
                        <th className="p-1 border-r border-[#7fa2c4] min-w-[150px]">AGDEST</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-28">Date</th>
                        <th className="p-1 w-20">User1</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-mono">
                      {SEED_TRFS.map(t => (
                        <tr key={t.transactId} className="hover:bg-sky-50">
                          <td className="p-1 border-r border-[#7fa2c4] font-bold text-sky-800">{t.transactId}</td>
                          <td className="p-1 border-r border-[#7fa2c4] font-sans">{t.agSource}</td>
                          <td className="p-1 border-r border-[#7fa2c4] font-sans">{t.agDest}</td>
                          <td className="p-1 border-r border-[#7fa2c4]">{formatDate(t.date)}</td>
                          <td className="p-1">{t.user1}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex-1 border border-[#7fa2c4] overflow-auto min-h-[140px] bg-white">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                      <tr>
                        <th className="p-1 border-r border-[#7fa2c4] w-24">Type</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-32">Nemuro</th>
                        <th className="p-1 border-r border-[#7fa2c4] min-w-[200px]">Source</th>
                        <th className="p-1 border-r border-[#7fa2c4] w-28">Echeance</th>
                        <th className="p-1 w-28 text-right">Montant</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-mono">
                      <tr className="hover:bg-sky-50">
                        <td className="p-1 border-r border-[#7fa2c4] font-semibold">CHEQUE</td>
                        <td className="p-1 border-r border-[#7fa2c4] font-bold text-sky-800">9840125</td>
                        <td className="p-1 border-r border-[#7fa2c4] font-sans">027: SUPERMARCHE RIF</td>
                        <td className="p-1 border-r border-[#7fa2c4]">15/10/2026</td>
                        <td className="p-1 text-right font-bold text-slate-900">5 400.00</td>
                      </tr>
                      <tr className="hover:bg-sky-50">
                        <td className="p-1 border-r border-[#7fa2c4] font-semibold">CHEQUE</td>
                        <td className="p-1 border-r border-[#7fa2c4] font-bold text-sky-800">4491028</td>
                        <td className="p-1 border-r border-[#7fa2c4] font-sans">041: ALIMENTATION AL OUKHOA</td>
                        <td className="p-1 border-r border-[#7fa2c4]">20/10/2026</td>
                        <td className="p-1 text-right font-bold text-slate-900">3 200.00</td>
                      </tr>
                      <tr className="hover:bg-sky-50">
                        <td className="p-1 border-r border-[#7fa2c4] font-semibold">EFFET</td>
                        <td className="p-1 border-r border-[#7fa2c4] font-bold text-sky-800">EF-88910</td>
                        <td className="p-1 border-r border-[#7fa2c4] font-sans">082: EPICERIE DU PORT</td>
                        <td className="p-1 border-r border-[#7fa2c4]">30/10/2026</td>
                        <td className="p-1 text-right font-bold text-slate-900">7 800.00</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => toast.success('Exportation Excel réussie !')}
                    className="p-1 border border-emerald-400 rounded-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                  >
                    <FileSpreadsheet className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ================= SCREENSHOT 2: TransfertCHEQUEetEFFET ================= */
        <div className="bg-[#e4ebf2] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
          <WindowTitleBar title="TransfertCHEQUEetEFFET" />

          <div className="p-3 bg-[#e4ebf2] border-b border-[#7fa2c4] flex flex-col gap-3">
            {/* Top row: Agence Destinatrice + Big Blue Comptabiliser button */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-700 font-medium">Agence Destinatrice :</span>
                <select
                  value={agDestinatrice}
                  onChange={e => setAgDestinatrice(e.target.value)}
                  className="h-6 w-60 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold"
                >
                  {agenciesList.map(ag => (
                    <option key={ag} value={ag}>{ag}</option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleComptabiliserTransfert}
                className="w-36 h-9 bg-[#1976d2] hover:bg-[#1565c0] text-white font-bold text-xs rounded-xs flex items-center justify-center shadow-xs cursor-pointer"
              >
                Comptabiliser
              </button>
            </div>

            {/* Barre de recherche rapide indépendante: Type [ v ] >>>>> [🔍] [ ] [ Effacer ] */}
            <div className="bg-white/75 border border-[#7fa2c4] rounded-xs px-2.5 py-1.5 flex items-center gap-3">
              <span className="text-[11px] font-bold text-slate-700">Recherche rapide :</span>
              <select
                value={trfTypeFilter}
                onChange={e => setTrfTypeFilter(e.target.value)}
                className="h-6 w-36 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold"
              >
                <option value="Tous">Type</option>
                <option value="CHEQUE">CHEQUE</option>
                <option value="EFFET">EFFET</option>
              </select>
              <span className="text-slate-500 font-bold">&gt;&gt;&gt;&gt;&gt;</span>
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-1.5 top-1.5 text-slate-400" />
                <input
                  type="text"
                  value={trfSearch}
                  onChange={e => setTrfSearch(e.target.value)}
                  placeholder="Rechercher N°, source..."
                  className="h-6 w-44 pl-6 pr-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => setTrfSearch('')}
                className="h-6 px-3 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs text-slate-700 font-medium shadow-xs cursor-pointer"
              >
                Effacer
              </button>
            </div>
          </div>

          {/* Transfer Datagrid Table */}
          <div className="flex-1 bg-white p-2 flex flex-col overflow-auto">
            <div className="flex-1 border border-[#7fa2c4] overflow-auto min-h-[300px]">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                  <tr>
                    <th className="p-1 border-r border-[#7fa2c4] w-8 text-center">*</th>
                    <th className="p-1 border-r border-[#7fa2c4] w-24">Type</th>
                    <th className="p-1 border-r border-[#7fa2c4] min-w-[200px]">Source</th>
                    <th className="p-1 border-r border-[#7fa2c4] w-28">Echeance</th>
                    <th className="p-1 border-r border-[#7fa2c4] w-28">Nemuro</th>
                    <th className="p-1 border-r border-[#7fa2c4] w-28 text-right">Montant</th>
                    <th className="p-1 w-24 text-center">transférer</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono">
                  {clientsCheques.map(item => (
                    <tr key={item.id} className="hover:bg-sky-50">
                      <td className="p-1 border-r border-[#7fa2c4] text-center font-bold text-slate-400">*</td>
                      <td className="p-1 border-r border-[#7fa2c4] font-semibold">{item.type}</td>
                      <td className="p-1 border-r border-[#7fa2c4] font-sans">{item.source}</td>
                      <td className="p-1 border-r border-[#7fa2c4]">{item.echeance}</td>
                      <td className="p-1 border-r border-[#7fa2c4]">{item.nemuro}</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right font-bold">{item.montant.toFixed(2)}</td>
                      <td className="p-1 text-center">
                        <input
                          type="checkbox"
                          checked={!!transferCheckboxes[item.id]}
                          onChange={e => setTransferCheckboxes(prev => ({ ...prev, [item.id]: e.target.checked }))}
                          className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Bottom Total Bar */}
            <div className="flex items-center justify-center gap-3 pt-2">
              <span className="text-xs text-slate-700 font-medium">Total :</span>
              <input
                type="text"
                readOnly
                value={clientsCheques
                  .filter(c => transferCheckboxes[c.id])
                  .reduce((sum, c) => sum + c.montant, 0)
                  .toFixed(2)}
                className="h-6 w-44 px-2 border border-[#7fa2c4] rounded-xs bg-[#f4f7f9] text-xs font-mono font-bold text-slate-900 text-right"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function AdminChequesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-500 font-sans">Chargement du portefeuille chèques...</div>}>
      <ChequesPortfolioContent />
    </Suspense>
  )
}
