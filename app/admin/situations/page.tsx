'use client'

import React, { useState, useMemo, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Search, Eye, Printer, FileSpreadsheet, XCircle, RotateCcw, Calendar, CheckSquare, Square, Check, X } from 'lucide-react'
import { toast } from 'sonner'
import { getCurrentUserAgencies } from '@/lib/user-agencies'
import {
  useLiveAgencies,
  useLiveCaisses,
  useLiveClients,
  useLiveSuppliers,
  useLiveVendeurs,
  mergeStringOptions,
} from '@/lib/use-live-master-data'
import { formatDate } from '@/lib/utils'
import F45SituationMatiereModal from '@/components/achats/F45SituationMatiereModal'
import F47RedressementModal from '@/components/achats/F47RedressementModal'
import H15FrigoModal from '@/components/achats/H15FrigoModal'
import F46AbimesModal from '@/components/achats/F46AbimesModal'
import { loadDanoneAccountingState } from '@/lib/danoneAccountingBridge'

// Seed Accounts & Clients
const TYPES_TIERS = ['Clients', 'Fournisseurs', 'Salariés', 'Divers']

const COMPTES_CLIENTS = [
  '027: SUPERMARCHE RIF NADOR',
  '041: ALIMENTATION AL OUKHOA',
  '082: EPICERIE DU PORT',
  '110: SUP BARKANI',
  '256: AGHDOUM MOHAMED AMINE',
]
const SOUS_CLIENTS = [
  'Tous les sous-clients',
  'Dépôt Principal',
  'Point de Vente 1 - Nador Centre',
  'Point de Vente 2 - Beni Ensar',
]

const CAISSES_LIST = [
  '5161C01 Caisse Principale (Siège)',
  '5161C02 Caisse Dépôt Central',
  '5161C03 Caisse Dépôt Selouane',
  '5161C35 Caisse Ventes Comptoir',
  '5161C99 Caisse Menues Dépenses',
  '5161C29 256:AGHDOUM MOHAMED AMINE',
]

const SELLERS_STOCK = [
  { id: '027', name: '027:ABDELAILAH BOUKATCHA' },
  { id: '041', name: '041:KAMAL FAYAD' },
  { id: '082', name: '082:DAFOUNE ISSAM' },
  { id: '105', name: '105:SAID KENCHOUR' },
  { id: '110', name: '110:EL KHERCHI MOHAMED' },
  { id: '115', name: '115:ZIDAN MOHAMED' },
  { id: '117', name: '117:DEHBI MAHAMED' },
  { id: '174', name: '174:MOUTIA MOHAMED' },
]

interface StatementRow {
  date: string
  pieceNo: string
  libelle: string
  debit: number
  credit: number
  solde: number
}

const SEED_STATEMENT: StatementRow[] = [
  { date: '01/10/2026', pieceNo: 'REP-SOLDE', libelle: 'Report à nouveau / Solde initial', debit: 4500.00, credit: 0.00, solde: 4500.00 },
  { date: '02/10/2026', pieceNo: 'BL-105-004812', libelle: 'Facture Vente Produits Frais', debit: 1840.50, credit: 0.00, solde: 6340.50 },
  { date: '04/10/2026', pieceNo: 'REG-CS-105-0091', libelle: 'Règlement Espèces - Caisse 105', debit: 0.00, credit: 2000.00, solde: 4340.50 },
  { date: '06/10/2026', pieceNo: 'CHQ-AWB-88391', libelle: 'Chèque AWB n° 88391 en portefeuille', debit: 0.00, credit: 1840.50, solde: 2500.00 },
  { date: '08/10/2026', pieceNo: 'BL-105-005001', libelle: 'Facture Vente Lait UHT & Yaourt', debit: 3410.00, credit: 0.00, solde: 5910.00 },
]

// Windows Title Bar Subcomponent with Unified Situations & Statistiques BI Switcher
const WindowTitleBar = ({
  title,
  activeWindow,
  setActiveWindow,
  setShowResults,
  router,
}: {
  title: string
  activeWindow: string
  setActiveWindow: (id: string) => void
  setShowResults: (val: boolean) => void
  router: ReturnType<typeof useRouter>
}) => (
  <div className="bg-white border-b border-slate-300 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 select-none">
    <div className="flex items-center gap-2 flex-wrap">
      <span data-legacy-window-bar="true" className="text-xs font-black text-slate-800">SALGES BI ({title})</span>
      {/* Switcher between all SALGES Situations & Statistiques windows */}
      <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded border border-slate-300 flex-wrap">
        {[
          { id: 'globale', label: '📊 Tiers Globale' },
          { id: 'tiere', label: '👤 Situation Tiers' },
          { id: 'situation_matiere', label: '📦 Situation Matière' },
          { id: 'redressement', label: '⚖️ Redressements' },
          { id: 'frigo', label: '❄️ Inventaire Frigo' },
          { id: 'abimes', label: '⚠️ Abîmés Dépôt' },
          { id: 'caisses', label: '💵 Caisses' },
          { id: 'etat_stock', label: '📦 État Stock' },
          { id: 'fiche_stock', label: '📋 Fiche Stock' },
          { id: 'valeur_stock', label: '💰 Valeur Stock' },
          { id: 'livraisons', label: '🚚 Livraisons' },
          { id: 'commission', label: '🎯 Commissions' },
          { id: 'ca_clients', label: '📈 CA Clients' },
          { id: 'encours', label: '⏳ Encours' },
        ].map(w => (
          <button
            key={w.id}
            type="button"
            onClick={() => { setActiveWindow(w.id); setShowResults(false); }}
            className={`px-2 py-0.5 text-[10px] rounded whitespace-nowrap cursor-pointer ${
              activeWindow === w.id ? 'bg-[#0284c7] text-white font-bold shadow-2xs' : 'text-slate-600 hover:bg-white font-medium'
            }`}
          >
            {w.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => router.push('/admin/statistiques?view=resultat')}
          className="px-2 py-0.5 text-[10px] rounded whitespace-nowrap bg-indigo-50 text-indigo-700 font-bold hover:bg-indigo-100 cursor-pointer"
        >
          📊 Statistiques & Résultat →
        </button>
      </div>
    </div>
    <div data-legacy-window-bar="true" className="flex items-center gap-1">
      <button type="button" className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-100 flex items-center justify-center text-[10px]">_</button>
      <button type="button" className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-100 flex items-center justify-center text-[10px]">□</button>
      <button type="button" onClick={() => router.push('/admin')} className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[10px]">✕</button>
    </div>
  </div>
)

function SituationsManagerContent() {
  const danoneAccountingState = useMemo(() => loadDanoneAccountingState(), [])
  const router = useRouter()
  const searchParams = useSearchParams()
  const viewParam = searchParams.get('view') || 'globale'

  // Current Active Window
  const liveClients = useLiveClients(true)
  const liveSuppliers = useLiveSuppliers(true)
  const liveCaisses = useLiveCaisses()
  const liveVendeurs = useLiveVendeurs()
  const liveAgencies = useLiveAgencies()

  const clientsCompteOptions = useMemo(
    () => mergeStringOptions(liveClients.map((c) => c.nom), COMPTES_CLIENTS),
    [liveClients]
  )
  const fournisseursCompteOptions = useMemo(
    () => mergeStringOptions(liveSuppliers.map((s) => s.nom || s.name)),
    [liveSuppliers]
  )
  const caissesOptions = useMemo(
    () => mergeStringOptions(liveCaisses.map((c) => c.nom || c.codeCompte), CAISSES_LIST),
    [liveCaisses]
  )
  const sellersStockOptions = useMemo(() => {
    const byId = new Map<string, { id: string; name: string }>()
    SELLERS_STOCK.forEach((s) => byId.set(s.id, s))
    liveVendeurs.forEach((v) => {
      const code = String(v.code || v.id || '').trim()
      if (code && !byId.has(code)) {
        byId.set(code, { id: code, name: v.displayLabel || `${code}:${v.nom}` })
      }
    })
    return Array.from(byId.values())
  }, [liveVendeurs])
  const comAgenciesOptions = useMemo(
    () => mergeStringOptions(liveAgencies.allAgencies, getCurrentUserAgencies()),
    [liveAgencies.allAgencies]
  )

  const [activeWindow, setActiveWindow] = useState<
    'globale' | 'tiere' | 'situation_matiere' | 'redressement' | 'frigo' | 'abimes' | 'caisses' | 'livraisons' | 'fiche_stock' | 'valeur_stock' | 'globale_lettrage' | 'encours' | 'lettrage_reg' | 'etat_stock' | 'commission' | 'ca_clients'
  >(
    viewParam === 'situation_matiere' || viewParam === 'f45' ? 'situation_matiere'
    : viewParam === 'redressement' || viewParam === 'f47' ? 'redressement'
    : viewParam === 'frigo' || viewParam === 'h15' ? 'frigo'
    : viewParam === 'abimes' || viewParam === 'f46' ? 'abimes'
    : viewParam === 'tiere' ? 'tiere'
    : viewParam === 'caisses' ? 'caisses'
    : viewParam === 'livraisons' ? 'livraisons'
    : viewParam === 'fiche_stock' ? 'fiche_stock'
    : viewParam === 'valeur_stock' ? 'valeur_stock'
    : viewParam === 'globale_lettrage' ? 'globale_lettrage'
    : viewParam === 'encours' ? 'encours'
    : viewParam === 'lettrage_reg' ? 'lettrage_reg'
    : viewParam === 'etat_stock' ? 'etat_stock'
    : viewParam === 'commission' ? 'commission'
    : viewParam === 'ca_clients' ? 'ca_clients'
    : 'globale'
  )

  // SituationTiereGlobale Tab: 'Comptes' | 'SousCompte' (Screenshots 1 & 2)
  const [globaleTab, setGlobaleTab] = useState<'Comptes' | 'SousCompte'>('Comptes')

  // Common Form States
  const [typeTier, setTypeTier] = useState(TYPES_TIERS[0])
  const [selectedCompte, setSelectedCompte] = useState(COMPTES_CLIENTS[0])
  const [selectedClient, setSelectedClient] = useState(COMPTES_CLIENTS[0])
  const [selectedSousClient, setSelectedSousClient] = useState(SOUS_CLIENTS[0])
  const [soldeInterieur, setSoldeInterieur] = useState<'Avec' | 'sans'>('Avec')
  const [periodePredef, setPeriodePredef] = useState("aujourd'hui")
  const [dateDebut, setDateDebut] = useState('2026-10-10')
  const [dateFin, setDateFin] = useState('2026-10-10')

  // Caisse State (Screenshot 3)
  const [selectedCaisse, setSelectedCaisse] = useState(CAISSES_LIST[0])
  const [caisseOps, setCaisseOps] = useState({
    depense: true,
    especes: true,
    transfer: true,
  })

  // Livraisons State (Screenshot 5)
  const [nomRefLivraison, setNomRefLivraison] = useState('')
  const [cetteAgenceChecked, setCetteAgenceChecked] = useState(false)
  const [dateLivraisonDebut, setDateLivraisonDebut] = useState('2026-01-01')
  const [dateLivraisonFin, setDateLivraisonFin] = useState('2026-12-31')

  // Fiche de Stock State (Image 1: media_1791623390035_13d014ee.png)
  const [stockNom, setStockNom] = useState('')
  const [stockBarcode, setStockBarcode] = useState('')
  const [stockRef, setStockRef] = useState('')
  const [ficheStockMode, setFicheStockMode] = useState<'standard' | 'avance'>('standard')
  const [stockDateDebut, setStockDateDebut] = useState('2025-10-10')
  const [stockDateFin, setStockDateFin] = useState('2026-10-10')
  const [stockClient, setStockClient] = useState(COMPTES_CLIENTS[0])
  const [stockFilters, setStockFilters] = useState({
    ventes: true,
    achats: true,
    transferts: true,
    inventaires: true,
    productions: true,
    changes: true,
  })

  // Valeur de Stock State (Image 2: media_1791623399286_3e47da24.png)
  const [valeurDate, setValeurDate] = useState('2026-10-10')
  const [paChecked, setPaChecked] = useState(true)
  const [paType, setPaType] = useState<'HT' | 'TTC'>('TTC')
  const [pvChecked, setPvChecked] = useState(false)
  const [afficherTousArticles, setAfficherTousArticles] = useState(false)
  const [recalculePMP, setRecalculePMP] = useState(true)
  const [selectedSellers, setSelectedSellers] = useState<Record<string, boolean>>({})
  const [allSellersChecked, setAllSellersChecked] = useState(false)

  // SituationTiereGlobale Lettrage State (Image 3: media_1791623412350_b04fcb9c.png)
  const [factureLettrageFilter, setFactureLettrageFilter] = useState<'lettree' | 'non_lettree'>('lettree')

  // S.Encours State (Image 4: media_1791623424027_bc4841cb.png)
  const [clientsAgenceChecked, setClientsAgenceChecked] = useState(false)
  const [comValue, setComValue] = useState('')
  const [vendeurSelected, setVendeurSelected] = useState('105: SAID KENCHOUR')
  const [rechercheNom, setRechercheNom] = useState('')

  // Etat de Stock State (media_1791623581694_4c080746.png & media_1791623600564_a58d73f2.png)
  const [etatStockDateChecked, setEtatStockDateChecked] = useState(false)
  const [etatStockDate, setEtatStockDate] = useState('2026-10-10')
  const [etatStockTousArticles, setEtatStockTousArticles] = useState(false)
  const [etatStockChange, setEtatStockChange] = useState(false)
  const [etatStockModeRapide, setEtatStockModeRapide] = useState(false)
  const [showEtatStockPreview, setShowEtatStockPreview] = useState(false)

  // SituationCommission State (media_1791623775954_a1467b0a.png)
  const [commUser, setCommUser] = useState('027')
  const [commCom, setCommCom] = useState('S')
  const [commPrevente, setCommPrevente] = useState(false)
  const [commDateDebut, setCommDateDebut] = useState('2026-10-01')
  const [commDateFin, setCommDateFin] = useState('2026-12-31')
  const [commEtatVente, setCommEtatVente] = useState(false)

  // CA Clients State (media_1791623786463_07985285.png)
  const [caDateDebut, setCaDateDebut] = useState('2026-10-01')
  const [caDateFin, setCaDateFin] = useState('2026-10-10')
  const [caArticleOptionnel, setCaArticleOptionnel] = useState('')
  const [caShowGrid, setCaShowGrid] = useState(false)

  // Results State
  const [showResults, setShowResults] = useState(false)

  const handlePeriodChange = (val: string) => {
    setPeriodePredef(val)
    if (val === "aujourd'hui") {
      setDateDebut('2026-10-10')
      setDateFin('2026-10-10')
    } else if (val === 'hier') {
      setDateDebut('2026-10-09')
      setDateFin('2026-10-09')
    } else if (val === 'ce_mois') {
      setDateDebut('2026-10-01')
      setDateFin('2026-10-31')
    } else if (val === 'cette_annee') {
      setDateDebut('2026-01-01')
      setDateFin('2026-12-31')
    }
  }

  const handleAfficher = () => {
    setShowResults(true)
    toast.info('Génération de la situation...')
  }

  return (
    <div className="flex flex-col h-full flex-1 min-h-0 bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none overflow-y-auto">
      {/* ================= 0. Situation Matière (F45 Traitement & Édition) ================= */}
      {activeWindow === 'situation_matiere' && (
        <F45SituationMatiereModal
          isOpen={true}
          onClose={() => setActiveWindow('globale')}
        />
      )}

      {/* ================= 0.1. Redressements de Stock (F47 Bons & État Récapitulatif) ================= */}
      {activeWindow === 'redressement' && (
        <F47RedressementModal
          isOpen={true}
          onClose={() => setActiveWindow('globale')}
        />
      )}

      {/* ================= 0.2. Inventaire Frigo Journalier (H15 FRIGO) ================= */}
      {activeWindow === 'frigo' && (
        <H15FrigoModal
          isOpen={true}
          onClose={() => setActiveWindow('globale')}
        />
      )}

      {/* ================= 0.3. Produits Abîmés (F46 Déclaration & Récapitulatif) ================= */}
      {activeWindow === 'abimes' && (
        <F46AbimesModal
          isOpen={true}
          onClose={() => setActiveWindow('globale')}
        />
      )}

      {/* ================= 1. SituationTiereGlobale (Screenshots 1 & 2) ================= */}
      {activeWindow === 'globale' && (
        <div className="bg-[#e4ebf2] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-6xl mx-auto my-auto">
          <WindowTitleBar activeWindow={activeWindow} setActiveWindow={(id: string) => setActiveWindow(id as typeof activeWindow)} setShowResults={setShowResults} router={router} title="Situation Globale des Tiers" />

          <div className="p-4 flex flex-col gap-4">
            {/* Top TabControl: Comptes vs SousCompte */}
            <div className="border border-[#7fa2c4] bg-white rounded-xs">
              <div className="flex border-b border-[#7fa2c4] bg-[#f0f4f8]">
                <button
                  type="button"
                  onClick={() => setGlobaleTab('Comptes')}
                  className={`flex-1 py-1.5 text-xs font-semibold text-center border-b-2 cursor-pointer ${
                    globaleTab === 'Comptes' ? 'border-sky-600 bg-white text-sky-800 font-bold' : 'border-transparent text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Comptes
                </button>
                <button
                  type="button"
                  onClick={() => setGlobaleTab('SousCompte')}
                  className={`flex-1 py-1.5 text-xs font-semibold text-center border-b-2 cursor-pointer ${
                    globaleTab === 'SousCompte' ? 'border-sky-600 bg-white text-sky-800 font-bold' : 'border-transparent text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  SousCompte
                </button>
              </div>

              {globaleTab === 'Comptes' ? (
                <div className="p-4 flex flex-col gap-3">
                  <div className="flex items-center">
                    <span className="text-xs text-slate-700 w-24">Type :</span>
                    <select
                      value={typeTier}
                      onChange={e => {
                        const nextType = e.target.value
                        setTypeTier(nextType)
                        if (nextType === 'Fournisseurs') {
                          setSelectedCompte(fournisseursCompteOptions[0] || '')
                        } else if (nextType === 'Clients') {
                          setSelectedCompte(clientsCompteOptions[0] || '')
                        }
                      }}
                      className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                    >
                      {TYPES_TIERS.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-700 w-24">Compte :</span>
                    <select
                      value={selectedCompte}
                      onChange={e => setSelectedCompte(e.target.value)}
                      className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold"
                    >
                      {(typeTier === 'Fournisseurs' ? fournisseursCompteOptions : clientsCompteOptions).map(c => <option key={c} value={c}>{c}</option>)}
                      {selectedCompte && !(typeTier === 'Fournisseurs' ? fournisseursCompteOptions : clientsCompteOptions).includes(selectedCompte) && (
                        <option value={selectedCompte}>{selectedCompte} (Archivé)</option>
                      )}
                    </select>
                    <button
                      type="button"
                      onClick={() => toast.info('Recherche de compte...')}
                      className="p-1 border border-slate-300 rounded-xs bg-slate-50 hover:bg-slate-100 text-slate-600"
                    >
                      <Search className="w-4 h-4 text-slate-700" />
                    </button>
                  </div>

                  <div className="flex items-start">
                    <span className="text-xs text-slate-700 w-24 pt-1">Type OP :</span>
                    <div className="flex-1 h-20 border border-[#7fa2c4] rounded-xs bg-white p-1 overflow-y-auto text-[11px] text-slate-700">
                      <div className="hover:bg-sky-50 px-1">Toutes les opérations</div>
                      <div className="hover:bg-sky-50 px-1">Factures / Ventes</div>
                      <div className="hover:bg-sky-50 px-1">Règlements (Espèces / Chèques)</div>
                      <div className="hover:bg-sky-50 px-1">Avoirs & Retours</div>
                      <div className="hover:bg-sky-50 px-1">Remises Exceptionnelles</div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 flex flex-col gap-3">
                  <div className="flex items-center">
                    <span className="text-xs text-slate-700 w-24">Clients :</span>
                    <select
                      value={selectedClient}
                      onChange={e => setSelectedClient(e.target.value)}
                      className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                    >
                      {clientsCompteOptions.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>

                  <div className="flex items-center">
                    <span className="text-xs text-slate-700 w-24">SousClient :</span>
                    <select
                      value={selectedSousClient}
                      onChange={e => setSelectedSousClient(e.target.value)}
                      className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                    >
                      {mergeStringOptions(['Tous les sous-clients', ...liveAgencies.allAgencies], SOUS_CLIENTS, selectedSousClient).map(sc => <option key={sc} value={sc}>{sc}</option>)}
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* Fieldset / Groupbox: Options */}
            <fieldset className="border border-slate-300 rounded-sm p-3 pt-2">
              <legend className="px-1 text-xs font-semibold text-slate-700">Options</legend>
              <div className="flex flex-col gap-3">
                <fieldset className="border border-slate-200 rounded-xs p-2 pt-1">
                  <legend className="px-1 text-[11px] text-slate-600 font-medium">Solde Interieur</legend>
                  <div className="flex items-center justify-center gap-12">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="soldeInterieur"
                        checked={soldeInterieur === 'Avec'}
                        onChange={() => setSoldeInterieur('Avec')}
                        className="text-sky-600"
                      />
                      <span className="text-xs text-slate-700">Avec</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="soldeInterieur"
                        checked={soldeInterieur === 'sans'}
                        onChange={() => setSoldeInterieur('sans')}
                        className="text-sky-600"
                      />
                      <span className="text-xs text-slate-700">sans</span>
                    </label>
                  </div>
                </fieldset>

                <div className="flex justify-center">
                  <select
                    value={periodePredef}
                    onChange={e => handlePeriodChange(e.target.value)}
                    className="h-6 w-52 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs text-center font-medium"
                  >
                    <option value="aujourd'hui">aujourd'hui</option>
                    <option value="hier">hier</option>
                    <option value="ce_mois">ce mois</option>
                    <option value="cette_annee">cette année</option>
                  </select>
                </div>

                <div className="flex items-center justify-center gap-4">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-slate-700">De :</span>
                    <input
                      type="date"
                      value={dateDebut}
                      onChange={e => setDateDebut(e.target.value)}
                      className="h-6 w-32 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-slate-700">jusqu'à:</span>
                    <input
                      type="date"
                      value={dateFin}
                      onChange={e => setDateFin(e.target.value)}
                      className="h-6 w-32 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                    />
                  </div>
                </div>
              </div>
            </fieldset>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleAfficher}
                className="w-36 h-8 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-700 shadow-xs cursor-pointer active:translate-y-px"
              >
                Afficher
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= 2. Fiche de Stock (media_1791623613095_8ebdbe49.png & media_1791623390035_13d014ee.png) ================= */}
      {activeWindow === 'fiche_stock' && (
        <div className="bg-[#e4ebf2] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-5xl mx-auto my-auto">
          <WindowTitleBar activeWindow={activeWindow} setActiveWindow={(id: string) => setActiveWindow(id as typeof activeWindow)} setShowResults={setShowResults} router={router} title="Fiche de Stock" />

          {/* Mode Switcher */}
          <div className="bg-[#dbe7f2] px-3 py-1 border-b border-[#a0c0dc] flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setFicheStockMode('standard')}
                className={`px-2.5 py-0.5 rounded-xs font-semibold ${
                  ficheStockMode === 'standard' ? 'bg-white text-sky-800 shadow-xs' : 'text-slate-600 hover:bg-white/60'
                }`}
              >
                Vue Consultation (Image 5)
              </button>
              <button
                type="button"
                onClick={() => setFicheStockMode('avance')}
                className={`px-2.5 py-0.5 rounded-xs font-semibold ${
                  ficheStockMode === 'avance' ? 'bg-white text-sky-800 shadow-xs' : 'text-slate-600 hover:bg-white/60'
                }`}
              >
                Vue Avancée (Filtres & Mouvements)
              </button>
            </div>
          </div>

          {ficheStockMode === 'standard' ? (
            /* Exact replica of Screenshot 5 (media_1791623613095_8ebdbe49.png) */
            <div className="p-4 flex flex-col gap-3">
              <div className="flex flex-col gap-2">
                <div className="flex items-center">
                  <span className="text-xs text-slate-700 w-28 font-medium">Nom:</span>
                  <input
                    type="text"
                    value={stockNom}
                    onChange={e => setStockNom(e.target.value)}
                    className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold"
                  />
                </div>

                <div className="flex items-center">
                  <span className="text-xs text-slate-700 w-28 font-medium">Code a Barre:</span>
                  <input
                    type="text"
                    value={stockBarcode}
                    onChange={e => setStockBarcode(e.target.value)}
                    className="h-6 w-80 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
                  />
                </div>

                <div className="flex items-center">
                  <span className="text-xs text-slate-700 w-28 font-medium">REF:</span>
                  <input
                    type="text"
                    value={stockRef}
                    onChange={e => setStockRef(e.target.value)}
                    className="h-6 w-52 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold text-sky-800"
                  />
                </div>
              </div>

              {/* Large Empty / DataGrid Canvas with etched border */}
              <div className="h-64 border border-[#7fa2c4] rounded-xs bg-white p-2 overflow-auto">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                    <tr>
                      <th className="p-1 border-r border-[#7fa2c4] w-24">Date</th>
                      <th className="p-1 border-r border-[#7fa2c4] w-32">N° Pièce</th>
                      <th className="p-1 border-r border-[#7fa2c4] w-28">Type OP</th>
                      <th className="p-1 border-r border-[#7fa2c4] min-w-[160px]">Client / Tiers</th>
                      <th className="p-1 border-r border-[#7fa2c4] w-20 text-right">Entrées</th>
                      <th className="p-1 border-r border-[#7fa2c4] w-20 text-right">Sorties</th>
                      <th className="p-1 w-24 text-right font-bold">Stock</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    <tr>
                      <td className="p-1 border-r border-[#7fa2c4] font-sans">01/10/2026</td>
                      <td className="p-1 border-r border-[#7fa2c4] font-bold text-sky-800">REP-001</td>
                      <td className="p-1 border-r border-[#7fa2c4]">INVENTAIRE</td>
                      <td className="p-1 border-r border-[#7fa2c4] font-sans">Dépôt Central Nador</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right font-bold text-emerald-700">500</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right text-slate-400">-</td>
                      <td className="p-1 text-right font-bold">500</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Exact Large Blue Button from Screenshot 5 */}
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={handleAfficher}
                  className="w-52 h-9 bg-[#1976d2] hover:bg-[#1565c0] text-white rounded-xs text-xs font-semibold shadow-xs cursor-pointer active:translate-y-px transition flex items-center justify-center"
                >
                  Afficher
                </button>
              </div>
            </div>
          ) : (
            <div className="p-3 flex flex-col flex-1 gap-2 overflow-auto">
              {/* Top Product Inputs: Nom, Code a Barre, REF */}
              <div className="flex flex-col gap-2 bg-[#e4ebf2] p-2 border-b border-[#7fa2c4]">
                <div className="flex items-center">
                  <span className="text-xs text-slate-700 w-28">Nom :</span>
                  <input
                    type="text"
                    value={stockNom}
                    onChange={e => setStockNom(e.target.value)}
                    placeholder="Lait Pasteurise Frais 500ml"
                    className="h-6 w-96 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold"
                  />
                </div>

                <div className="flex items-center">
                  <span className="text-xs text-slate-700 w-28">Code a Barre :</span>
                  <input
                    type="text"
                    value={stockBarcode}
                    onChange={e => setStockBarcode(e.target.value)}
                    placeholder="6111001001"
                    className="h-6 w-72 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
                  />
                </div>

                <div className="flex items-center">
                  <span className="text-xs text-slate-700 w-28">REF :</span>
                  <input
                    type="text"
                    value={stockRef}
                    onChange={e => setStockRef(e.target.value)}
                    placeholder="DAN-001"
                    className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold text-sky-800"
                  />
                </div>
              </div>

              {/* Middle DataGrid: Stock Movements */}
              <div className="flex-1 bg-white border border-[#7fa2c4] overflow-auto min-h-[160px]">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                  <tr>
                    <th className="p-1 border-r border-[#7fa2c4] w-24">Date</th>
                    <th className="p-1 border-r border-[#7fa2c4] w-32">N° Pièce</th>
                    <th className="p-1 border-r border-[#7fa2c4] w-28">Type OP</th>
                    <th className="p-1 border-r border-[#7fa2c4] min-w-[200px]">Client / Tiers</th>
                    <th className="p-1 border-r border-[#7fa2c4] w-24 text-right">Entrées (+)</th>
                    <th className="p-1 border-r border-[#7fa2c4] w-24 text-right">Sorties (-)</th>
                    <th className="p-1 w-28 text-right font-bold">Stock Final</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono">
                  <tr>
                    <td className="p-1 border-r border-[#7fa2c4] font-sans">01/10/2026</td>
                    <td className="p-1 border-r border-[#7fa2c4] font-bold text-sky-800">REP-001</td>
                    <td className="p-1 border-r border-[#7fa2c4] text-slate-600">INVENTAIRE</td>
                    <td className="p-1 border-r border-[#7fa2c4] font-sans">Dépôt Central Nador</td>
                    <td className="p-1 border-r border-[#7fa2c4] text-right font-bold text-emerald-700">500</td>
                    <td className="p-1 border-r border-[#7fa2c4] text-right text-slate-400">-</td>
                    <td className="p-1 text-right font-bold text-slate-900">500</td>
                  </tr>
                  <tr>
                    <td className="p-1 border-r border-[#7fa2c4] font-sans">02/10/2026</td>
                    <td className="p-1 border-r border-[#7fa2c4] font-bold text-sky-800">BL-105-004812</td>
                    <td className="p-1 border-r border-[#7fa2c4] text-slate-600">VENTE</td>
                    <td className="p-1 border-r border-[#7fa2c4] font-sans">027: SUPERMARCHE RIF</td>
                    <td className="p-1 border-r border-[#7fa2c4] text-right text-slate-400">-</td>
                    <td className="p-1 border-r border-[#7fa2c4] text-right font-bold text-red-600">120</td>
                    <td className="p-1 text-right font-bold text-slate-900">380</td>
                  </tr>
                  <tr>
                    <td className="p-1 border-r border-[#7fa2c4] font-sans">05/10/2026</td>
                    <td className="p-1 border-r border-[#7fa2c4] font-bold text-sky-800">TRF-105-0044</td>
                    <td className="p-1 border-r border-[#7fa2c4] text-slate-600">TRANSFERT</td>
                    <td className="p-1 border-r border-[#7fa2c4] font-sans">Camion 105: SAID KENCHOUR</td>
                    <td className="p-1 border-r border-[#7fa2c4] text-right text-slate-400">-</td>
                    <td className="p-1 border-r border-[#7fa2c4] text-right font-bold text-red-600">60</td>
                    <td className="p-1 text-right font-bold text-slate-900">320</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Total QT + Excel Icon */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-700 font-medium">Total QT :</span>
                <input
                  type="text"
                  readOnly
                  value="320"
                  className="h-6 w-36 px-2 border border-[#7fa2c4] rounded-xs bg-[#e4ebf2] text-xs font-mono font-bold text-slate-900 text-center"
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

            {/* Groupbox Options */}
            <fieldset className="border border-slate-300 rounded-sm p-3 pt-2">
              <legend className="px-1 text-xs font-semibold text-slate-700">Options</legend>
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center gap-6">
                  <select
                    value={periodePredef}
                    onChange={e => handlePeriodChange(e.target.value)}
                    className="h-6 w-52 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-medium"
                  >
                    <option value="aujourd'hui">aujourd'hui</option>
                    <option value="ce_mois">ce mois</option>
                    <option value="cette_annee">cette année</option>
                  </select>

                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-slate-700">De :</span>
                    <input
                      type="date"
                      value={stockDateDebut}
                      onChange={e => setStockDateDebut(e.target.value)}
                      className="h-6 w-32 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold text-sky-800"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-slate-700">jusqu'à:</span>
                    <input
                      type="date"
                      value={stockDateFin}
                      onChange={e => setStockDateFin(e.target.value)}
                      className="h-6 w-32 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-700 w-16">Clients :</span>
                  <select
                    value={stockClient}
                    onChange={e => setStockClient(e.target.value)}
                    className="h-6 w-96 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold"
                  >
                    {clientsCompteOptions.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                {/* Operation type checkboxes rows */}
                <div className="flex items-center gap-8 pl-10 pt-1">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={stockFilters.ventes}
                      onChange={e => setStockFilters(prev => ({ ...prev, ventes: e.target.checked }))}
                      className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                    />
                    <span className="text-xs text-slate-700 font-medium">VENTES</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={stockFilters.achats}
                      onChange={e => setStockFilters(prev => ({ ...prev, achats: e.target.checked }))}
                      className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                    />
                    <span className="text-xs text-slate-700 font-medium">ACHATS</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={stockFilters.transferts}
                      onChange={e => setStockFilters(prev => ({ ...prev, transferts: e.target.checked }))}
                      className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                    />
                    <span className="text-xs text-slate-700 font-medium">TRANSFERTS</span>
                  </label>
                </div>

                <div className="flex items-center gap-8 pl-10">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={stockFilters.inventaires}
                      onChange={e => setStockFilters(prev => ({ ...prev, inventaires: e.target.checked }))}
                      className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                    />
                    <span className="text-xs text-slate-700 font-medium">INVENTAIRES</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={stockFilters.productions}
                      onChange={e => setStockFilters(prev => ({ ...prev, productions: e.target.checked }))}
                      className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                    />
                    <span className="text-xs text-slate-700 font-medium">PRODUCTIONS</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={stockFilters.changes}
                      onChange={e => setStockFilters(prev => ({ ...prev, changes: e.target.checked }))}
                      className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                    />
                    <span className="text-xs text-slate-700 font-medium">CHANGES</span>
                  </label>
                </div>
              </div>
            </fieldset>

            {/* Bottom Actions: Printer + Afficher */}
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => {
                  window.print()
                  toast.success('Impression de la fiche de stock lancée !')
                }}
                className="p-1 border border-slate-300 rounded-xs bg-slate-50 hover:bg-slate-100 text-sky-700 cursor-pointer"
                title="Imprimer"
              >
                <Printer className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={handleAfficher}
                className="w-40 h-8 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-800 flex items-center justify-center gap-2 shadow-xs cursor-pointer active:translate-y-px"
              >
                <Eye className="w-3.5 h-3.5 text-slate-700" />
                <span>Afficher</span>
              </button>
              <div className="w-8" />
            </div>
          </div>
        )}
      </div>
    )}

      {/* ================= 3. Valeur de Stock (Image 2: media_1791623399286_3e47da24.png) ================= */}
      {activeWindow === 'valeur_stock' && (
        <div className="bg-[#e4ebf2] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-6xl mx-auto my-auto">
          <WindowTitleBar activeWindow={activeWindow} setActiveWindow={(id: string) => setActiveWindow(id as typeof activeWindow)} setShowResults={setShowResults} router={router} title="Valeur de Stock" />

          <div className="p-4 flex flex-col gap-3">
            <fieldset className="border border-slate-300 rounded-sm p-3 pt-2">
              <legend className="px-1 text-xs font-semibold text-slate-700">Options</legend>
              <div className="flex flex-col gap-3">
                {/* DateTimePicker string format: samedi 10 octobre 2026 */}
                <div className="flex justify-center">
                  <div className="relative w-64">
                    <input
                      type="date"
                      value={valeurDate}
                      onChange={e => setValeurDate(e.target.value)}
                      className="absolute inset-0 opacity-0 w-full h-full cursor-pointer z-10"
                    />
                    <div className="h-6 w-64 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs flex items-center justify-between pointer-events-none text-slate-800 font-semibold">
                      <span>{new Date(valeurDate).toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
                      <span className="text-slate-500 text-[9px]">▼</span>
                    </div>
                  </div>
                </div>

                {/* Sub-Groupbox PA (HT / TTC) and PV */}
                <div className="flex items-center gap-12 pl-6">
                  <div className="border border-slate-300 rounded-xs p-2 flex items-center gap-4 bg-white/50">
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={paChecked}
                        onChange={e => setPaChecked(e.target.checked)}
                        className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                      />
                      <span className="text-xs font-bold text-slate-700">PA</span>
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="radio"
                        name="paType"
                        checked={paType === 'HT'}
                        onChange={() => setPaType('HT')}
                      />
                      <span className="text-xs text-slate-700">HT</span>
                    </label>
                    <label className="flex items-center gap-1 cursor-pointer">
                      <input
                        type="radio"
                        name="paType"
                        checked={paType === 'TTC'}
                        onChange={() => setPaType('TTC')}
                      />
                      <span className="text-xs text-slate-700">TTC</span>
                    </label>
                  </div>

                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pvChecked}
                      onChange={e => setPvChecked(e.target.checked)}
                      className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                    />
                    <span className="text-xs font-bold text-slate-700">PV</span>
                  </label>
                </div>

                {/* Additional Checkboxes */}
                <div className="flex items-center justify-between px-6 pt-1">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={afficherTousArticles}
                      onChange={e => setAfficherTousArticles(e.target.checked)}
                      className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                    />
                    <span className="text-xs text-slate-700">Afficher Tous Les articles</span>
                  </label>

                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={recalculePMP}
                      onChange={e => setRecalculePMP(e.target.checked)}
                      className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                    />
                    <span className="text-xs text-slate-700">Recalcule PMP</span>
                  </label>
                </div>

                {/* Sellers / Depots Checkbox List */}
                <div className="flex items-start gap-2 pt-1">
                  <div className="flex flex-col items-center justify-center pt-2">
                    <span className="text-[10px] font-bold text-slate-600 transform -rotate-90 whitespace-nowrap mb-2">S.TOUS</span>
                    <input
                      type="checkbox"
                      onChange={e => {
                        const checked = e.target.checked
                        const updated: Record<string, boolean> = {}
                        sellersStockOptions.forEach(s => { updated[s.id] = checked })
                        setSelectedSellers(updated)
                      }}
                      className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                    />
                  </div>

                  <div className="flex-1 h-36 border border-[#7fa2c4] rounded-xs bg-white p-1 overflow-y-auto font-mono text-[11px] divide-y divide-slate-100">
                    {sellersStockOptions.map(s => (
                      <label key={s.id} className="flex items-center gap-2 py-1 px-1.5 hover:bg-sky-50 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={!!selectedSellers[s.id]}
                          onChange={e => setSelectedSellers(prev => ({ ...prev, [s.id]: e.target.checked }))}
                          className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                        />
                        <span className="text-slate-800">{s.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </fieldset>

            {/* Sunken Progress / Status Banner: Label */}
            <div className="h-10 border border-slate-300 rounded-xs bg-slate-200 flex items-center justify-center shadow-inner">
              <span className="text-xs font-bold text-slate-600 tracking-wider">Label</span>
            </div>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleAfficher}
                className="w-36 h-8 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-700 shadow-xs cursor-pointer active:translate-y-px"
              >
                Afficher
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= 4. SituationTiereGlobale (Variant: Lettrage - Image 3) ================= */}
      {activeWindow === 'globale_lettrage' && (
        <div className="bg-[#e4ebf2] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-6xl mx-auto my-auto">
          <WindowTitleBar activeWindow={activeWindow} setActiveWindow={(id: string) => setActiveWindow(id as typeof activeWindow)} setShowResults={setShowResults} router={router} title="Situation Globale des Tiers" />

          <div className="p-4 flex flex-col gap-4">
            <div className="border border-[#7fa2c4] bg-white rounded-xs p-3">
              <div className="border-b border-sky-600 pb-1 mb-3">
                <span className="text-xs font-bold text-sky-800">Comptes</span>
              </div>
              <fieldset className="border border-slate-300 rounded-sm p-3 pt-2">
                <legend className="px-1 text-xs font-semibold text-slate-700">Type</legend>
                <div className="flex items-center">
                  <span className="text-xs text-slate-700 w-24">Type :</span>
                  <select
                    value={typeTier}
                    onChange={e => setTypeTier(e.target.value)}
                    className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                  >
                    {TYPES_TIERS.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </fieldset>
            </div>

            <fieldset className="border border-slate-300 rounded-sm p-3 pt-2">
              <legend className="px-1 text-xs font-semibold text-slate-700">Options</legend>
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-center gap-4">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-slate-700">De :</span>
                    <input
                      type="date"
                      value="2026-01-01"
                      className="h-6 w-32 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold text-sky-800"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-slate-700">jusqu'à:</span>
                    <input
                      type="date"
                      value="2026-12-31"
                      className="h-6 w-32 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                    />
                  </div>
                </div>

                {/* Radio buttons: facture lettrée vs facture Non lettrée */}
                <div className="flex items-center justify-center gap-12">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="factureLettrage"
                      checked={factureLettrageFilter === 'lettree'}
                      onChange={() => setFactureLettrageFilter('lettree')}
                    />
                    <span className="text-xs text-slate-700">facture lettrée</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="factureLettrage"
                      checked={factureLettrageFilter === 'non_lettree'}
                      onChange={() => setFactureLettrageFilter('non_lettree')}
                    />
                    <span className="text-xs text-slate-700">facture Non lettrée</span>
                  </label>
                </div>
              </div>
            </fieldset>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleAfficher}
                className="w-36 h-8 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-700 shadow-xs cursor-pointer active:translate-y-px"
              >
                Afficher
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= 5. S.Encours (Image 4: media_1791623424027_bc4841cb.png) ================= */}
      {activeWindow === 'encours' && (
        <div className="bg-[#e4ebf2] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-6xl mx-auto my-auto">
          <WindowTitleBar activeWindow={activeWindow} setActiveWindow={(id: string) => setActiveWindow(id as typeof activeWindow)} setShowResults={setShowResults} router={router} title="S.Encours" />

          <div className="p-4 flex flex-col gap-4">
            <div className="border border-[#7fa2c4] bg-white rounded-xs p-3">
              <div className="border-b border-sky-600 pb-1 mb-3">
                <span className="text-xs font-bold text-sky-800">Comptes</span>
              </div>

              <fieldset className="border border-slate-300 rounded-sm p-3 pt-2">
                <legend className="px-1 text-xs font-semibold text-slate-700">Type</legend>
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center">
                    <span className="text-xs text-slate-700 w-28">Type :</span>
                    <select
                      value={typeTier}
                      onChange={e => setTypeTier(e.target.value)}
                      className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                    >
                      {TYPES_TIERS.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>

                  <div className="flex items-center pl-28">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={clientsAgenceChecked}
                        onChange={e => setClientsAgenceChecked(e.target.checked)}
                        className="w-3.5 h-3.5 text-sky-600 rounded-xs border-slate-300"
                      />
                      <span className="text-xs text-slate-700">Clients de cette agence</span>
                    </label>
                  </div>

                  <div className="flex items-center">
                    <span className="text-xs text-slate-700 w-28">Com :</span>
                    <select
                      value={comValue}
                      onChange={e => setComValue(e.target.value)}
                      className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                    >
                      <option value="">Tous les commerciaux</option>
                      {comAgenciesOptions.map(ag => (
                        <option key={ag} value={ag}>{ag}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center">
                    <span className="text-xs text-slate-700 w-28">Utilisateur/Vendeurs :</span>
                    <select
                      value={vendeurSelected}
                      onChange={e => setVendeurSelected(e.target.value)}
                      className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold"
                    >
                      {sellersStockOptions.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
                    </select>
                  </div>

                  <div className="flex items-center">
                    <span className="text-xs text-slate-700 w-28">Recherche par Nom :</span>
                    <input
                      type="text"
                      value={rechercheNom}
                      onChange={e => setRechercheNom(e.target.value)}
                      className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                    />
                  </div>
                </div>
              </fieldset>
            </div>

            {/* Large Solid Blue Afficher Button */}
            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleAfficher}
                className="w-48 h-9 bg-[#1976d2] hover:bg-[#1565c0] text-white font-bold text-xs rounded-xs shadow-xs cursor-pointer active:translate-y-px"
              >
                Afficher
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= 6. SituationLettrageReglements (Image 5: media_1791623434666_4fcd35fc.png) ================= */}
      {activeWindow === 'lettrage_reg' && (
        <div className="bg-[#e4ebf2] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-6xl mx-auto my-auto">
          <WindowTitleBar activeWindow={activeWindow} setActiveWindow={(id: string) => setActiveWindow(id as typeof activeWindow)} setShowResults={setShowResults} router={router} title="SituationLettrageReglements" />

          <div className="p-4 flex flex-col gap-4">
            <div className="border border-[#7fa2c4] bg-white rounded-xs p-3">
              <div className="border-b border-sky-600 pb-1 mb-3">
                <span className="text-xs font-bold text-sky-800">Comptes</span>
              </div>
              <fieldset className="border border-slate-300 rounded-sm p-3 pt-2">
                <legend className="px-1 text-xs font-semibold text-slate-700">Type</legend>
                <div className="flex items-center">
                  <span className="text-xs text-slate-700 w-24">Type :</span>
                  <select
                    value={typeTier}
                    onChange={e => setTypeTier(e.target.value)}
                    className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                  >
                    {TYPES_TIERS.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </fieldset>
            </div>

            <fieldset className="border border-slate-300 rounded-sm p-3 pt-2">
              <legend className="px-1 text-xs font-semibold text-slate-700">Options</legend>
              <div className="flex items-center justify-center gap-4">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-700">De :</span>
                  <input
                    type="date"
                    value="2026-01-01"
                    className="h-6 w-32 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold text-sky-800"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-700">jusqu'à:</span>
                  <input
                    type="date"
                    value="2026-12-31"
                    className="h-6 w-32 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                  />
                </div>
              </div>
            </fieldset>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleAfficher}
                className="w-36 h-8 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-700 shadow-xs cursor-pointer active:translate-y-px"
              >
                Afficher
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= 7. SituationTiere (Image 4 from previous batch) ================= */}
      {activeWindow === 'tiere' && (
        <div className="bg-[#e4ebf2] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-6xl mx-auto my-auto">
          <WindowTitleBar activeWindow={activeWindow} setActiveWindow={(id: string) => setActiveWindow(id as typeof activeWindow)} setShowResults={setShowResults} router={router} title="Situation Tiers" />

          <div className="p-4 flex flex-col gap-4">
            <fieldset className="border border-slate-300 rounded-sm p-3 pt-2">
              <legend className="px-1 text-xs font-semibold text-slate-700">Type</legend>
              <div className="flex flex-col gap-3">
                <div className="flex items-center">
                  <span className="text-xs text-slate-700 w-24">Type :</span>
                  <select
                    value={typeTier}
                    onChange={e => setTypeTier(e.target.value)}
                    className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                  >
                    {TYPES_TIERS.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>

                <div className="flex items-center">
                  <span className="text-xs text-slate-700 w-24">Compte :</span>
                  <select
                    value={selectedCompte}
                    onChange={e => setSelectedCompte(e.target.value)}
                    className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold"
                  >
                    {clientsCompteOptions.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>

                <div className="flex items-start">
                  <span className="text-xs text-slate-700 w-24 pt-1">Type OP :</span>
                  <div className="flex-1 h-24 border border-[#7fa2c4] rounded-xs bg-white p-1 overflow-y-auto text-[11px] text-slate-700">
                    <div className="hover:bg-sky-50 px-1">Toutes les opérations</div>
                    <div className="hover:bg-sky-50 px-1">Factures de vente</div>
                    <div className="hover:bg-sky-50 px-1">Règlements & Encaissements</div>
                    <div className="hover:bg-sky-50 px-1">Avoirs clients</div>
                  </div>
                </div>
              </div>
            </fieldset>

            <fieldset className="border border-slate-300 rounded-sm p-3 pt-2">
              <legend className="px-1 text-xs font-semibold text-slate-700">Options</legend>
              <div className="flex flex-col gap-3">
                <div className="flex justify-center">
                  <select
                    value={periodePredef}
                    onChange={e => handlePeriodChange(e.target.value)}
                    className="h-6 w-52 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs text-center font-medium"
                  >
                    <option value="aujourd'hui">aujourd'hui</option>
                    <option value="hier">hier</option>
                    <option value="ce_mois">ce mois</option>
                    <option value="cette_annee">cette année</option>
                  </select>
                </div>

                <div className="flex items-center justify-center gap-4">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-slate-700">De :</span>
                    <input
                      type="date"
                      value={dateDebut}
                      onChange={e => setDateDebut(e.target.value)}
                      className="h-6 w-32 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-slate-700">jusqu'à:</span>
                    <input
                      type="date"
                      value={dateFin}
                      onChange={e => setDateFin(e.target.value)}
                      className="h-6 w-32 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                    />
                  </div>
                </div>
              </div>
            </fieldset>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleAfficher}
                className="w-36 h-8 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-700 shadow-xs cursor-pointer active:translate-y-px"
              >
                Afficher
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= 8. Caisses (Image 3 from previous batch) ================= */}
      {activeWindow === 'caisses' && (
        <div className="bg-[#e4ebf2] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-6xl mx-auto my-auto">
          <WindowTitleBar activeWindow={activeWindow} setActiveWindow={(id: string) => setActiveWindow(id as typeof activeWindow)} setShowResults={setShowResults} router={router} title="Caisses" />

          <div className="p-4 flex flex-col gap-4">
            <div className="flex justify-center">
              <select
                value={periodePredef}
                onChange={e => handlePeriodChange(e.target.value)}
                className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs text-center font-medium"
              >
                <option value="aujourd'hui">aujourd'hui</option>
                <option value="hier">hier</option>
                <option value="ce_mois">ce mois</option>
                <option value="cette_annee">cette année</option>
              </select>
            </div>

            <div className="flex items-center justify-center gap-4">
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-700">De :</span>
                <input
                  type="date"
                  value={dateDebut}
                  onChange={e => setDateDebut(e.target.value)}
                  className="h-6 w-32 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold text-sky-800"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-700">jusqu'à:</span>
                <input
                  type="date"
                  value={dateFin}
                  onChange={e => setDateFin(e.target.value)}
                  className="h-6 w-32 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                />
              </div>
            </div>

            <div className="flex items-center">
              <span className="text-xs text-slate-700 w-24 font-medium">Caisse :</span>
              <select
                value={selectedCaisse}
                onChange={e => setSelectedCaisse(e.target.value)}
                className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold font-mono"
              >
                {caissesOptions.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            <div className="flex items-start">
              <span className="text-xs text-slate-700 w-24 pt-1 font-medium">Type OP :</span>
              <div className="flex-1 border border-[#7fa2c4] rounded-xs bg-white p-2 flex flex-col gap-1.5">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-800">
                  <input
                    type="checkbox"
                    checked={caisseOps.depense}
                    onChange={e => setCaisseOps(prev => ({ ...prev, depense: e.target.checked }))}
                    className="w-3.5 h-3.5 text-sky-600 rounded-xs border-slate-300"
                  />
                  <span>Dépense</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-800">
                  <input
                    type="checkbox"
                    checked={caisseOps.especes}
                    onChange={e => setCaisseOps(prev => ({ ...prev, especes: e.target.checked }))}
                    className="w-3.5 h-3.5 text-sky-600 rounded-xs border-slate-300"
                  />
                  <span>ESPECES</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-800">
                  <input
                    type="checkbox"
                    checked={caisseOps.transfer}
                    onChange={e => setCaisseOps(prev => ({ ...prev, transfer: e.target.checked }))}
                    className="w-3.5 h-3.5 text-sky-600 rounded-xs border-slate-300"
                  />
                  <span>Transfer</span>
                </label>
              </div>
            </div>

            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={handleAfficher}
                className="w-40 h-8 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-800 flex items-center justify-center gap-2 shadow-xs cursor-pointer active:translate-y-px"
              >
                <Eye className="w-3.5 h-3.5 text-slate-700" />
                <span>Afficher</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= 9. Liste Livraisons (Image 5 from previous batch) ================= */}
      {activeWindow === 'livraisons' && (
        <div className="bg-[#e4ebf2] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-6xl mx-auto my-auto">
          <WindowTitleBar activeWindow={activeWindow} setActiveWindow={(id: string) => setActiveWindow(id as typeof activeWindow)} setShowResults={setShowResults} router={router} title="Liste Livraisons" />

          <div className="p-4 flex flex-col gap-3">
            <div className="border border-[#7fa2c4] bg-white rounded-xs p-3">
              <div className="border-b border-sky-600 pb-1 mb-3">
                <span className="text-xs font-bold text-sky-800">Comptes</span>
              </div>

              <fieldset className="border border-slate-300 rounded-sm p-3 pt-2">
                <legend className="px-1 text-xs font-semibold text-slate-700">Type</legend>
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center">
                    <span className="text-xs text-slate-700 w-24">Type :</span>
                    <select
                      value={typeTier}
                      onChange={e => setTypeTier(e.target.value)}
                      className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                    >
                      {TYPES_TIERS.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-700 w-24">Compte :</span>
                    <select
                      value={selectedCompte}
                      onChange={e => setSelectedCompte(e.target.value)}
                      className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold"
                    >
                      {clientsCompteOptions.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <button
                      type="button"
                      onClick={() => toast.info('Recherche de compte...')}
                      className="p-1 border border-slate-300 rounded-xs bg-slate-50 hover:bg-slate-100 text-slate-600"
                    >
                      <Search className="w-4 h-4 text-slate-700" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-700 w-24">Nom / Ref :</span>
                    <input
                      type="text"
                      value={nomRefLivraison}
                      onChange={e => setNomRefLivraison(e.target.value)}
                      className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setNomRefLivraison('')}
                      className="p-0.5 text-red-600 hover:text-red-700"
                      title="Effacer"
                    >
                      <XCircle className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center pl-24">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cetteAgenceChecked}
                        onChange={e => setCetteAgenceChecked(e.target.checked)}
                        className="w-3.5 h-3.5 text-sky-600 rounded-xs border-slate-300"
                      />
                      <span className="text-xs text-slate-700">Cette agence</span>
                    </label>
                  </div>

                  <div className="h-28 border border-[#7fa2c4] rounded-xs bg-white p-2 overflow-y-auto text-[11px] text-slate-500 italic">
                    Sélectionnez les critères ci-dessus et cliquez sur Afficher pour charger les livraisons.
                  </div>
                </div>
              </fieldset>
            </div>

            <div className="flex items-center justify-center gap-4 pt-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-700">De :</span>
                <input
                  type="date"
                  value={dateLivraisonDebut}
                  onChange={e => setDateLivraisonDebut(e.target.value)}
                  className="h-6 w-32 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold text-sky-800"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-700">jusqu'à:</span>
                <input
                  type="date"
                  value={dateLivraisonFin}
                  onChange={e => setDateLivraisonFin(e.target.value)}
                  className="h-6 w-32 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                />
              </div>
            </div>

            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={handleAfficher}
                className="w-40 h-8 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-800 flex items-center justify-center gap-2 shadow-xs cursor-pointer active:translate-y-px"
              >
                <Eye className="w-3.5 h-3.5 text-slate-700" />
                <span>Afficher</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= 10. Etat de Stock (media_1791623581694_4c080746.png) ================= */}
      {activeWindow === 'etat_stock' && (
        <div className="bg-[#e4ebf2] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-6xl mx-auto my-auto">
          <WindowTitleBar activeWindow={activeWindow} setActiveWindow={(id: string) => setActiveWindow(id as typeof activeWindow)} setShowResults={setShowResults} router={router} title="Etat de Stock" />

          <div className="p-4 flex flex-col gap-3">
            <fieldset className="border border-[#7fa2c4] rounded-xs p-3 bg-[#e4ebf2]">
              <legend className="px-1 text-xs font-semibold text-slate-700">Options</legend>

              <div className="flex flex-col gap-3">
                {/* Sellers List with vertical S.TOUS label */}
                <div className="flex items-start gap-3">
                  <div className="flex flex-col items-center justify-center pt-2">
                    <span className="text-[10px] font-bold text-slate-600 -rotate-90 mb-2">S.TOUS</span>
                    <input
                      type="checkbox"
                      checked={allSellersChecked}
                      onChange={() => {
                        const next = !allSellersChecked
                        setAllSellersChecked(next)
                        const up: Record<string, boolean> = {}
                        sellersStockOptions.forEach(s => { up[s.id] = next })
                        setSelectedSellers(up)
                      }}
                      className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                    />
                  </div>

                  <div className="flex-1 h-36 border border-[#7fa2c4] rounded-xs bg-white p-1 overflow-y-auto font-mono text-[11px] divide-y divide-slate-100">
                    {sellersStockOptions.map(s => (
                      <label key={s.id} className="flex items-center gap-2 py-1 px-1.5 hover:bg-sky-50 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={!!selectedSellers[s.id]}
                          onChange={e => setSelectedSellers(prev => ({ ...prev, [s.id]: e.target.checked }))}
                          className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                        />
                        <span className="text-slate-800">{s.name}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Stock à cette date */}
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={etatStockDateChecked}
                      onChange={e => setEtatStockDateChecked(e.target.checked)}
                      className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                    />
                    <span className="text-xs text-slate-700">Stock à cette date=&gt;</span>
                  </label>
                  <input
                    type="date"
                    value={etatStockDate}
                    onChange={e => setEtatStockDate(e.target.value)}
                    disabled={!etatStockDateChecked}
                    className="h-6 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs disabled:opacity-50"
                  />
                  <span className="text-[11px] text-slate-500 italic">samedi 10 octobre 2026 ▾</span>
                </div>

                {/* Checkboxes Options */}
                <div className="space-y-1.5 pt-1">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={etatStockTousArticles}
                      onChange={e => setEtatStockTousArticles(e.target.checked)}
                      className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                    />
                    <span className="text-xs text-slate-700">Afficher Tous Les articles</span>
                  </label>

                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={etatStockChange}
                        onChange={e => setEtatStockChange(e.target.checked)}
                        className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                      />
                      <span className="text-xs text-slate-700">Etat Change</span>
                    </label>

                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={etatStockModeRapide}
                        onChange={e => setEtatStockModeRapide(e.target.checked)}
                        className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                      />
                      <span className="text-xs text-slate-700">Mode rapide (sans recalcul du stock)</span>
                    </label>
                  </div>
                </div>
              </div>
            </fieldset>

            {/* Large Blue Button */}
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setShowEtatStockPreview(true)}
                className="w-56 h-9 bg-[#1976d2] hover:bg-[#1565c0] text-white rounded-xs text-xs font-semibold shadow-xs cursor-pointer active:translate-y-px transition flex items-center justify-center gap-2"
              >
                <span>Afficher</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= 11. SituationCommission (media_1791623775954_a1467b0a.png) ================= */}
      {activeWindow === 'commission' && (
        <div className="bg-[#e4ebf2] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-6xl mx-auto my-auto">
          <WindowTitleBar activeWindow={activeWindow} setActiveWindow={(id: string) => setActiveWindow(id as typeof activeWindow)} setShowResults={setShowResults} router={router} title="SituationCommission" />

          <div className="p-4 flex flex-col gap-3">
            {/* Comptes Box */}
            <fieldset className="border border-[#7fa2c4] rounded-xs p-3 bg-[#e4ebf2]">
              <legend className="px-1 text-xs font-semibold text-sky-800">Comptes</legend>

              <div className="flex flex-col gap-2">
                <div className="flex items-center">
                  <span className="text-xs text-slate-700 w-28">Utilisateurs :</span>
                  <select
                    value={commUser}
                    onChange={e => setCommUser(e.target.value)}
                    className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold"
                  >
                    {sellersStockOptions.map(s => (
                      <option key={s.id} value={s.id}>{s.id} - {s.name}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center">
                  <span className="text-xs text-slate-700 w-28">Com :</span>
                  <select
                    value={commCom}
                    onChange={e => setCommCom(e.target.value)}
                    className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold"
                  >
                    <option value="S">S</option>
                    <option value="M">M</option>
                    <option value="A">A</option>
                  </select>
                </div>

                <div className="flex items-center pl-28">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={commPrevente}
                      onChange={e => setCommPrevente(e.target.checked)}
                      className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                    />
                    <span className="text-xs text-slate-700">C.Prevente</span>
                  </label>
                </div>
              </div>
            </fieldset>

            {/* Options Box */}
            <fieldset className="border border-[#7fa2c4] rounded-xs p-3 bg-[#e4ebf2]">
              <legend className="px-1 text-xs font-semibold text-slate-700">Options</legend>

              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-slate-700">De :</span>
                    <input
                      type="date"
                      value={commDateDebut}
                      onChange={e => setCommDateDebut(e.target.value)}
                      className="h-6 w-32 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold text-sky-800"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-slate-700">jusqu&apos;à :</span>
                    <input
                      type="date"
                      value={commDateFin}
                      onChange={e => setCommDateFin(e.target.value)}
                      className="h-6 w-32 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold text-sky-800"
                    />
                  </div>
                </div>

                <div className="flex justify-center">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={commEtatVente}
                      onChange={e => setCommEtatVente(e.target.checked)}
                      className="w-3.5 h-3.5 text-sky-600 rounded-xs"
                    />
                    <span className="text-xs text-slate-700">C.EtatVente</span>
                  </label>
                </div>

                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={handleAfficher}
                    className="w-48 h-8 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-800 flex items-center justify-center gap-2 shadow-xs cursor-pointer active:translate-y-px"
                  >
                    <Eye className="w-3.5 h-3.5 text-slate-700" />
                    <span>Afficher</span>
                  </button>
                </div>
              </div>
            </fieldset>
          </div>
        </div>
      )}

      {/* ================= 12. CA Clients (media_1791623786463_07985285.png) ================= */}
      {activeWindow === 'ca_clients' && (
        <div className="bg-[#e4ebf2] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-6xl mx-auto my-auto">
          <WindowTitleBar activeWindow={activeWindow} setActiveWindow={(id: string) => setActiveWindow(id as typeof activeWindow)} setShowResults={setShowResults} router={router} title="CA Clients" />

          <div className="p-3 flex flex-col gap-2">
            {/* Date Range Bar */}
            <div className="flex items-center justify-between px-2 pt-1">
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-700">De :</span>
                <input
                  type="date"
                  value={caDateDebut}
                  onChange={e => setCaDateDebut(e.target.value)}
                  className="h-6 w-32 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold text-sky-800"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-700">jusqu&apos;à :</span>
                <input
                  type="date"
                  value={caDateFin}
                  onChange={e => setCaDateFin(e.target.value)}
                  className="h-6 w-32 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold text-sky-800"
                />
              </div>
            </div>

            {/* Article (Optionnel) Groupbox */}
            <fieldset className="border border-[#7fa2c4] rounded-xs p-2 bg-[#e4ebf2]">
              <legend className="px-1 text-xs font-medium text-slate-700">Article (Optionnel)</legend>
              <input
                type="text"
                value={caArticleOptionnel}
                onChange={e => setCaArticleOptionnel(e.target.value)}
                placeholder=""
                className="w-full h-6 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              />
            </fieldset>

            {/* Large Empty Grid Box (matches Screenshot 5 media_1791623786463_07985285.png) */}
            <div className="h-48 border border-[#7fa2c4] rounded-xs bg-white p-2 overflow-auto text-xs font-mono shadow-inner">
              {caShowGrid ? (
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700">
                    <tr>
                      <th className="p-1 border-r border-[#7fa2c4]">Client</th>
                      <th className="p-1 border-r border-[#7fa2c4] text-right">CA Brut</th>
                      <th className="p-1 border-r border-[#7fa2c4] text-right">Remise</th>
                      <th className="p-1 text-right font-bold">CA Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="p-1 border-r border-[#7fa2c4] font-sans">* MHAMED ABBASI</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right">5 237,23</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right">0,00</td>
                      <td className="p-1 text-right font-bold text-sky-800">5 237,23</td>
                    </tr>
                    <tr>
                      <td className="p-1 border-r border-[#7fa2c4] font-sans">027: SUPERMARCHE RIF</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right">3 410,00</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right">0,00</td>
                      <td className="p-1 text-right font-bold text-sky-800">3 410,00</td>
                    </tr>
                  </tbody>
                </table>
              ) : null}
            </div>

            {/* Bottom Afficher Button */}
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => {
                  setCaShowGrid(true)
                  toast.success('Chiffre d\'affaires des clients calculé !')
                }}
                className="w-36 h-7 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-800 shadow-xs cursor-pointer active:translate-y-px"
              >
                Afficher
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= Exact Print Preview Modal: Etat de Stock (media_1791623600564_a58d73f2.png) ================= */}
      {showEtatStockPreview && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white border-2 border-slate-400 shadow-2xl w-full max-w-[820px] max-h-[90dvh] flex flex-col overflow-hidden text-black font-sans">
            {/* Top Toolbar */}
            <div className="bg-slate-100 px-3 py-1.5 border-b border-slate-300 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">Aperçu avant impression - Etat de Stock</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-0.5 bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold rounded flex items-center gap-1 shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5 text-sky-700" />
                  <span>Imprimer</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowEtatStockPreview(false)}
                  className="px-2 py-0.5 bg-red-500 hover:bg-red-600 text-white text-xs font-bold rounded"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Printable Document (Exact Replica of Screenshot media_1791623600564_a58d73f2.png) */}
            <div className="p-8 overflow-y-auto flex-1 font-sans text-xs">
              {/* Header */}
              <div className="flex justify-between items-start border-b border-dashed border-slate-400 pb-3">
                <div className="text-[11px] text-slate-700 font-mono">
                  <div>10/10/2026&nbsp;&nbsp;&nbsp;&nbsp;10:12:50</div>
                  <div className="mt-3">
                    <span className="font-bold text-blue-900 text-sm tracking-wide">CENTRALE</span>
                    <span className="block font-bold text-red-600 text-base -mt-1">DANONE</span>
                  </div>
                </div>

                <div className="text-right text-[11px] text-slate-800 leading-tight">
                  <div className="font-semibold italic">Central Danone *Depositaire Rif*</div>
                  <div>QUARTIER OLAD MIMOUN N24 RUE8</div>
                  <div>TEL: 0536_60_00_45 / 0668_80_64_00</div>
                </div>
              </div>

              {/* Title */}
              <div className="text-center my-4">
                <h1 className="text-base font-bold underline italic tracking-wider text-slate-900">
                  Etat de Stock
                </h1>
                <div className="text-red-600 font-bold mt-1 text-xs">10/10/2026</div>
              </div>

              {/* Table */}
              <div className="border border-slate-400">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-400 text-slate-800">
                      <th className="border-r border-slate-400 p-1.5 w-24 text-center font-bold">Ref</th>
                      <th className="border-r border-slate-400 p-1.5 font-bold">Nom</th>
                      <th className="border-r border-slate-400 p-1.5 w-32 text-center font-bold">ستوك التغليف / Stock Colisage</th>
                      <th className="p-1.5 w-24 text-center font-bold">Stock</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-dashed border-slate-300 bg-slate-50">
                      <td colSpan={2} className="border-r border-slate-400 p-1 pl-4 text-emerald-800 font-bold">
                        Famille &gt;&gt;&gt; LAIT &amp; YAOURTS
                      </td>
                      <td className="border-r border-slate-400 p-1 text-center font-mono">0,00</td>
                      <td className="p-1 text-center font-mono">0</td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <td className="border-r border-slate-400 p-1 text-center font-mono">1010</td>
                      <td className="border-r border-slate-400 p-1">LP SALIM ELO 47CL</td>
                      <td className="border-r border-slate-400 p-1 text-center font-mono">0,00</td>
                      <td className="p-1 text-center font-mono font-bold">240</td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <td className="border-r border-slate-400 p-1 text-center font-mono">1070</td>
                      <td className="border-r border-slate-400 p-1">DANONE MAX 250G</td>
                      <td className="border-r border-slate-400 p-1 text-center font-mono">0,00</td>
                      <td className="p-1 text-center font-mono font-bold">120</td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <td className="border-r border-slate-400 p-1 text-center font-mono">1141</td>
                      <td className="border-r border-slate-400 p-1">ASSIRI 440G</td>
                      <td className="border-r border-slate-400 p-1 text-center font-mono">0,00</td>
                      <td className="p-1 text-center font-mono font-bold">96</td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <td className="border-r border-slate-400 p-1 text-center font-mono">1160</td>
                      <td className="border-r border-slate-400 p-1">JAMILA GRENADINE 165G</td>
                      <td className="border-r border-slate-400 p-1 text-center font-mono">0,00</td>
                      <td className="p-1 text-center font-mono font-bold">350</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Exact Totals Bar from Screenshot media_1791623600564_a58d73f2.png */}
              <div className="mt-4 grid grid-cols-2 gap-4 text-xs font-semibold">
                <div className="space-y-1">
                  <div className="flex justify-between border-b border-dashed border-slate-300 pb-0.5">
                    <span className="text-yellow-800 underline">إجمالي كمية التغليف / Total QT Colisage :</span>
                    <span className="font-mono">0,00</span>
                  </div>
                  <div className="flex justify-between border-b border-dashed border-slate-300 pb-0.5">
                    <span className="text-yellow-800 underline">إجمالي كمية التغليف / Total QT Colisage :</span>
                    <span className="font-mono">0,00</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between border-b border-dashed border-slate-300 pb-0.5">
                    <span className="text-yellow-800 underline">Total QT :</span>
                    <span className="font-mono">806</span>
                  </div>
                  <div className="flex justify-between border-b border-dashed border-slate-300 pb-0.5">
                    <span className="text-yellow-800 underline">Total :</span>
                    <span className="font-mono">806</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= Statement Results Modal ================= */}
      {showResults && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs z-50 flex items-center justify-center p-2 sm:p-4">
          <div className="bg-[#e4ebf2] border border-[#7fa2c4] rounded-sm shadow-xl w-full max-w-[900px] max-h-[90dvh] flex flex-col overflow-hidden">
            <div className="bg-white border-b border-slate-300 px-3 py-1 flex items-center justify-between select-none">
              <span className="text-xs font-bold text-sky-900">
                Extrait de Compte & Situation : {selectedCompte}
              </span>
              <button
                type="button"
                onClick={() => setShowResults(false)}
                className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[10px]"
              >
                ✕
              </button>
            </div>

            <div className="p-3 bg-white flex-1 overflow-auto flex flex-col gap-2">
              <div className="flex items-center justify-between bg-slate-50 p-2 border border-[#7fa2c4] rounded-xs text-xs">
                <div>
                  <span className="font-semibold text-slate-700">Période : </span>
                  <span className="font-mono">{dateDebut}</span> au <span className="font-mono">{dateFin}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Solde Antérieur : </span>
                  <span className="font-mono font-bold text-slate-900">4 500.00 DH</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700">Solde Fin Période : </span>
                  <span className="font-mono font-bold text-sky-800">5 910.00 DH</span>
                </div>
              </div>

              <div className="flex-1 border border-[#7fa2c4] overflow-auto min-h-[260px]">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                    <tr>
                      <th className="p-1.5 border-r border-[#7fa2c4] w-24">Date</th>
                      <th className="p-1.5 border-r border-[#7fa2c4] w-32">N° Pièce</th>
                      <th className="p-1.5 border-r border-[#7fa2c4] min-w-[240px]">Libellé</th>
                      <th className="p-1.5 border-r border-[#7fa2c4] w-28 text-right">Débit (+)</th>
                      <th className="p-1.5 border-r border-[#7fa2c4] w-28 text-right">Crédit (-)</th>
                      <th className="p-1.5 w-28 text-right font-bold">Solde</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono">
                    {(typeTier === 'Fournisseurs' && (selectedCompte.toUpperCase().includes('DANONE') || selectedCompte.toUpperCase().includes('CENTRALE'))
  ? danoneAccountingState.extraitCompte.map(r => ({
      date: r.dateOperation,
      pieceNo: r.numeroPiece,
      libelle: r.libelle,
      debit: r.debit,
      credit: r.credit,
      solde: r.soldeProgressif,
    }))
  : SEED_STATEMENT
).map((row, idx) => (
                      <tr key={idx} className="hover:bg-sky-50">
                        <td className="p-1.5 border-r border-[#7fa2c4] font-sans text-slate-700">{formatDate(row.date)}</td>
                        <td className="p-1.5 border-r border-[#7fa2c4] font-bold text-sky-800">{row.pieceNo}</td>
                        <td className="p-1.5 border-r border-[#7fa2c4] font-sans text-slate-800">{row.libelle}</td>
                        <td className="p-1.5 border-r border-[#7fa2c4] text-right font-bold text-slate-900">
                          {row.debit > 0 ? row.debit.toFixed(2) : '-'}
                        </td>
                        <td className="p-1.5 border-r border-[#7fa2c4] text-right text-emerald-700 font-bold">
                          {row.credit > 0 ? row.credit.toFixed(2) : '-'}
                        </td>
                        <td className="p-1.5 text-right font-bold text-sky-900">{row.solde.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-300">
                <span className="text-xs text-slate-500 italic">Central Danone Dépositaire Rif - Nador</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      window.print()
                      toast.success('Impression de l\'extrait de compte lancée !')
                    }}
                    className="h-7 px-4 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-semibold text-xs rounded-xs flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-sky-700" />
                    <span>Imprimer Extrait</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toast.success('Exportation Excel réussie !')}
                    className="h-7 px-4 bg-emerald-50 hover:bg-emerald-100 border border-emerald-400 text-emerald-800 font-semibold text-xs rounded-xs flex items-center gap-1.5 shadow-xs"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Exporter Excel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowResults(false)}
                    className="h-7 px-4 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 font-semibold text-xs rounded-xs shadow-xs"
                  >
                    Fermer
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function SituationsManagerPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-500 font-sans">Chargement des situations...</div>}>
      <SituationsManagerContent />
    </Suspense>
  )
}
