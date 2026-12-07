'use client'

import React, { useState, useMemo, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Plus, Search, X } from 'lucide-react'
import { toast } from 'sonner'
import ModeSaisieListeToggle from '@/components/admin/ModeSaisieListeToggle'
import { useLiveClients, useLiveBanks, useLiveCaisses, useLiveAgencies, useLivePaymentModes, mergeStringOptions } from '@/lib/use-live-master-data'

interface ImpayeRow {
  id: string
  dateOp: string
  mvm: string
  nemuro: string
  source: string
  echeance: string
  montant: number
  motif: string
  resteARegler: number
  selected: boolean
}

const SEED_IMPAYES: ImpayeRow[] = [
  {
    id: '1',
    dateOp: '02/10/2026',
    mvm: 'MVM-2026-0012',
    nemuro: 'CHQ-AWB-008129',
    source: '027: SUPERMARCHE RIF NADOR',
    echeance: '02/10/2026',
    montant: 5400.00,
    motif: 'Provision insuffisante',
    resteARegler: 5400.00,
    selected: true,
  },
  {
    id: '2',
    dateOp: '05/10/2026',
    mvm: 'MVM-2026-0021',
    nemuro: 'CHQ-BP-991204',
    source: '027: SUPERMARCHE RIF NADOR',
    echeance: '05/10/2026',
    montant: 3200.00,
    motif: 'Signature non conforme',
    resteARegler: 3200.00,
    selected: false,
  },
  {
    id: '3',
    dateOp: '06/10/2026',
    mvm: 'MVM-2026-0029',
    nemuro: 'CHQ-CIH-448102',
    source: '041: ALIMENTATION AL OUKHOA',
    echeance: '06/10/2026',
    montant: 1850.00,
    motif: 'Compte bloqué',
    resteARegler: 1850.00,
    selected: false,
  },
]

const CLIENTS_LIST = [
  '027: SUPERMARCHE RIF NADOR',
  '041: ALIMENTATION AL OUKHOA',
  '082: EPICERIE DU PORT',
  '110: SUP BARKANI',
]

const MODES_PAIEMENT = ['Chèque', 'Effet', 'Espèces', 'Versement', 'Virement']
const BANQUES_LIST = ['AWB', 'BMCE', 'BP', 'CAM', 'CDM', 'CIH', 'SGMB']
const COMPTES_TRESORERIE = [
  '027: Caisse Secondaire Rif',
  '105: Caisse Centrale Nador',
  'AWB-441: Attijariwafa Bank Nador',
  'BP-019: Banque Populaire Agence Nador',
]

function RegImpayeContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const isHistorique = searchParams.get('mode') === 'historique'
  const [selectedClient, setSelectedClient] = useState(CLIENTS_LIST[0])
  const [impayes, setImpayes] = useState<ImpayeRow[]>(SEED_IMPAYES)

  const liveClients = useLiveClients(true)
  const liveBanks = useLiveBanks(true)
  const liveCaisses = useLiveCaisses(true)
  const { salesTournees } = useLiveAgencies()
  const livePaymentModes = useLivePaymentModes()
  const modesPaiementOptions = useMemo(
    () => mergeStringOptions(livePaymentModes, MODES_PAIEMENT),
    [livePaymentModes]
  )

  const clientOptions = useMemo(
    () =>
      mergeStringOptions(
        CLIENTS_LIST,
        liveClients.map((c) => (c.code ? `${c.code}: ${c.nom}` : c.nom)),
        selectedClient
      ),
    [liveClients, selectedClient]
  )
  const banqueOptions = useMemo(
    () =>
      mergeStringOptions(
        BANQUES_LIST,
        liveBanks.map((b) => b.code || b.nom)
      ),
    [liveBanks]
  )
  const compteTresorerieOptions = useMemo(
    () =>
      mergeStringOptions(
        COMPTES_TRESORERIE,
        [
          ...liveCaisses.map((c) => c.nom),
          ...liveBanks.map((b) => b.nom),
          ...salesTournees.map((t) => t.nom),
        ]
      ),
    [liveCaisses, liveBanks, salesTournees]
  )

  // Bottom form fields (Screenshot 13: uploaded_media_1791476563976.png)
  const [modePaiement, setModePaiement] = useState('Espèces')
  const [dateReglement, setDateReglement] = useState('2026-10-08')
  const [dateEcheance, setDateEcheance] = useState('2026-10-08')
  const [nPieceRem, setNPieceRem] = useState('')
  const [selectedBanque, setSelectedBanque] = useState(BANQUES_LIST[0])
  const [compteTresorerie, setCompteTresorerie] = useState(COMPTES_TRESORERIE[0])
  const [montantSaisi, setMontantSaisi] = useState('')
  const [showListView, setShowListView] = useState<boolean>(isHistorique)
  const [searchQuery, setSearchQuery] = useState<string>('')

  // Selected row
  const activeRow = useMemo(() => {
    return impayes.find(i => i.source === selectedClient && i.selected) || impayes.find(i => i.source === selectedClient)
  }, [impayes, selectedClient])

  const totalValeur = useMemo(() => {
    return activeRow ? activeRow.montant : 0
  }, [activeRow])

  const resteNonRegler = useMemo(() => {
    const paye = parseFloat(montantSaisi) || 0
    return Math.max(0, totalValeur - paye)
  }, [totalValeur, montantSaisi])

  const handleRowSelect = (id: string) => {
    setImpayes(prev => prev.map(item => ({
      ...item,
      selected: item.id === id,
    })))
    const target = impayes.find(i => i.id === id)
    if (target) {
      setMontantSaisi(target.resteARegler.toFixed(2))
    }
  }

  const handleComptabiliser = () => {
    if (!activeRow) {
      toast.error('Veuillez sélectionner un impayé à régler.')
      return
    }
    const montant = parseFloat(montantSaisi) || 0
    if (montant <= 0) {
      toast.error('Veuillez saisir un montant valide.')
      return
    }

    setImpayes(prev => prev.map(item => {
      if (item.id === activeRow.id) {
        const nouveauReste = Math.max(0, item.resteARegler - montant)
        return { ...item, resteARegler: nouveauReste }
      }
      return item
    }))

    toast.success(`Règlement de l'impayé ${activeRow.nemuro} de ${montant.toFixed(2)} DH comptabilisé avec succès !`)
    setMontantSaisi('')
  }

  // Windows Title Bar Subcomponent with Unified Tiers Settlement Switcher
  const WindowTitleBar = ({ title }: { title: string }) => (
    <div className="bg-white border-b border-slate-300 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 select-none">
      <div className="flex items-center gap-2 flex-wrap">
        <span data-legacy-window-bar="true" className="text-xs font-black text-slate-800">
          SALGES — Règlements Tiers ({title})
        </span>
        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded border border-slate-300 flex-wrap">
          {[
            { id: 'reglement', label: '👤 Règlement Client', href: '/admin/comptabilite/clients?mode=reglement', active: false },
            { id: 'remise', label: '🏷️ Remise Client', href: '/admin/comptabilite/clients?mode=remise', active: false },
            { id: 'retour', label: '💵 Retour Espèce', href: '/admin/comptabilite/clients?mode=retour', active: false },
            { id: 'fourn_reg', label: '🏭 Règlement Fourn.', href: '/admin/comptabilite/fournisseurs?mode=reglement', active: false },
            { id: 'fourn_rem', label: '🏷️ Remise Fourn.', href: '/admin/comptabilite/fournisseurs?mode=remise', active: false },
            { id: 'impaye', label: '🚨 Règlement Impayé', href: '/admin/comptabilite/impaye', active: true },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => router.push(tab.href)}
              className={`px-2 py-0.5 text-[10px] rounded transition cursor-pointer ${
                tab.active
                  ? 'bg-[#0284c7] text-white font-bold shadow-2xs'
                  : 'text-slate-600 hover:bg-white font-medium'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
      <div data-legacy-window-bar="true" className="flex items-center gap-1">
        <button type="button" className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-100 flex items-center justify-center text-[10px]">_</button>
        <button type="button" className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-100 flex items-center justify-center text-[10px]">□</button>
        <button type="button" onClick={() => router.push('/admin')} className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[10px]">✕</button>
      </div>
    </div>
  )

  const clientImpayes = isHistorique ? impayes : impayes.filter(i => i.source === selectedClient)
  const filteredImpayes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return clientImpayes
    return clientImpayes.filter(
      (i) =>
        i.nemuro.toLowerCase().includes(q) ||
        i.mvm.toLowerCase().includes(q) ||
        i.motif.toLowerCase().includes(q) ||
        i.source.toLowerCase().includes(q)
    )
  }, [clientImpayes, searchQuery])

  return (
    <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none overflow-hidden">
      {/* SCREENSHOT 13: RegImpaye Beta (uploaded_media_1791476563976.png) */}
      <div className="bg-[#e4ebf2] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
        <WindowTitleBar title={isHistorique ? 'Historique des Impayés (Tous Tiers)' : 'Gestion & Règlement des Impayés'} />

        <div className="p-3 flex flex-col flex-1 gap-3 overflow-auto">
          {/* Top Client Selector & Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-2">
            <div className="flex items-center gap-4">
              <span className="text-xs text-slate-700 font-medium">Client :</span>
              <select
                value={selectedClient}
                onChange={e => setSelectedClient(e.target.value)}
                disabled={isHistorique}
                className="h-6 w-80 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold disabled:opacity-60"
              >
                {clientOptions.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <ModeSaisieListeToggle
                isListMode={showListView}
                onToggle={() => setShowListView((v) => !v)}
                saisieLabel="Mode Saisie"
                listLabel="Mode Liste"
                count={filteredImpayes.length}
              />
              {isHistorique && (
                <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-900 border border-sky-300 text-[11px] font-bold">
                  Historique global : {clientImpayes.length} impayé(s)
                </span>
              )}
              <div className="flex items-center gap-1 bg-slate-100 border border-slate-300 rounded p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowListView(false)
                    router.push('/admin/comptabilite/impaye')
                  }}
                  className={`px-2 py-0.5 rounded-xs text-[11px] font-semibold transition-colors ${
                    !isHistorique
                      ? 'bg-[#0a4d8c] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  ⚡ Régularisation Impayés
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowListView(true)
                    router.push('/admin/comptabilite/impaye?mode=historique')
                  }}
                  className={`px-2 py-0.5 rounded-xs text-[11px] font-semibold transition-colors ${
                    isHistorique
                      ? 'bg-[#0a4d8c] text-white shadow-xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  📜 Historique Global
                </button>
              </div>
            </div>
          </div>

          {/* Upper Datagrid: Unpaid checks (Mode Liste uniquement) */}
          {showListView && (
          <div className="flex-1 flex flex-col gap-2 min-h-[260px]">
            <div className="bg-white border border-[#7fa2c4] rounded-xs px-2.5 py-1.5 flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-sky-700 shrink-0" />
              <span className="text-[11px] font-bold text-slate-700">Recherche :</span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filtrer par N° chèque, MVM, motif ou client..."
                className="flex-1 h-6 px-2 border border-slate-300 rounded-xs bg-slate-50 text-xs focus:bg-white outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-slate-500 hover:text-black cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="flex-1 bg-white border border-[#7fa2c4] rounded-xs overflow-auto min-h-[220px]">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                <tr>
                  <th className="p-1 border-r border-[#7fa2c4] w-8 text-center">*</th>
                  <th className="p-1 border-r border-[#7fa2c4] w-24">DateOP</th>
                  <th className="p-1 border-r border-[#7fa2c4] w-32">MVM</th>
                  <th className="p-1 border-r border-[#7fa2c4] w-36">Nemuro</th>
                  <th className="p-1 border-r border-[#7fa2c4] w-24">Echeance</th>
                  <th className="p-1 border-r border-[#7fa2c4] min-w-[200px]">Motif / Libelle</th>
                  <th className="p-1 border-r border-[#7fa2c4] w-28 text-right">Montant</th>
                  <th className="p-1 w-28 text-right">Reste à Régler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono">
                {filteredImpayes.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400 font-sans italic">
                      Aucun chèque impayé trouvé.
                    </td>
                  </tr>
                ) : (
                  filteredImpayes.map(row => (
                    <tr
                      key={row.id}
                      onClick={() => {
                        handleRowSelect(row.id)
                        setShowListView(false)
                      }}
                      className={`cursor-pointer ${row.selected ? 'bg-sky-100 font-semibold' : 'hover:bg-sky-50'}`}
                    >
                      <td className="p-1 border-r border-[#7fa2c4] text-center font-bold text-sky-700">
                        {row.selected ? '▶' : ''}
                      </td>
                      <td className="p-1 border-r border-[#7fa2c4] font-sans">{row.dateOp}</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-sky-800">{row.mvm}</td>
                      <td className="p-1 border-r border-[#7fa2c4] font-bold">{row.nemuro}</td>
                      <td className="p-1 border-r border-[#7fa2c4]">{row.echeance}</td>
                      <td className="p-1 border-r border-[#7fa2c4] font-sans text-slate-700">{row.motif}</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right text-red-600 font-bold">{row.montant.toFixed(2)}</td>
                      <td className="p-1 text-right font-bold text-slate-900">{row.resteARegler.toFixed(2)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            </div>
          </div>
          )}

          {/* Bottom Settlement Form (Mode Saisie uniquement) */}
          {!showListView && (
          <div className="space-y-2.5">
            {activeRow && (
              <div className="bg-white border border-[#7fa2c4] rounded-xs px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-bold text-sky-900 font-mono">{activeRow.nemuro}</span>
                  <span className="text-slate-500">({activeRow.mvm})</span>
                  <span className="text-slate-700 font-medium">{activeRow.motif}</span>
                </div>
                <span className="font-mono font-bold text-rose-700">
                  Reste : {activeRow.resteARegler.toFixed(2)} DH
                </span>
              </div>
            )}
          <div className="bg-[#e4ebf2] border border-[#7fa2c4] rounded-xs p-3 flex justify-between items-start gap-8">
            {/* Left Column Fields */}
            <div className="flex flex-col gap-2 flex-1 max-w-xl">
              <div className="flex items-center">
                <span className="text-xs text-slate-700 w-36">Mode de Paiment :</span>
                <select
                  value={modePaiement}
                  onChange={e => setModePaiement(e.target.value)}
                  className="h-6 w-64 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold"
                >
                  {modesPaiementOptions.map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                  {modePaiement && !modesPaiementOptions.includes(modePaiement) && (
                    <option value={modePaiement}>{modePaiement}</option>
                  )}
                </select>
                <Link href="/admin/finance/operations-bancaires?tab=modes" className="text-[10px] font-semibold text-sky-700 hover:underline ml-1">Gérer ↗</Link>
              </div>

              <div className="flex items-center">
                <span className="text-xs text-slate-700 w-36">Date :</span>
                <div className="relative w-72">
                  <input
                    type="date"
                    value={dateReglement}
                    onChange={e => setDateReglement(e.target.value)}
                    className="absolute inset-0 opacity-0 w-full h-full cursor-pointer z-10"
                  />
                  <div className="h-6 w-72 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs flex items-center justify-between pointer-events-none text-slate-800">
                    <span>{new Date(dateReglement).toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
                    <span className="text-slate-500 text-[9px]">▼</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center">
                <span className="text-xs text-slate-700 w-36">Echeance :</span>
                <div className="relative w-72">
                  <input
                    type="date"
                    value={dateEcheance}
                    onChange={e => setDateEcheance(e.target.value)}
                    className="absolute inset-0 opacity-0 w-full h-full cursor-pointer z-10"
                  />
                  <div className="h-6 w-72 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs flex items-center justify-between pointer-events-none text-slate-800">
                    <span>{new Date(dateEcheance).toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
                    <span className="text-slate-500 text-[9px]">▼</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center">
                <span className="text-xs text-slate-700 w-36">N Piece/Rem :</span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={nPieceRem}
                    onChange={e => setNPieceRem(e.target.value)}
                    className="h-6 w-44 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
                  />
                  <span className="text-xs text-slate-700 font-medium">Bq :</span>
                  <select
                    value={selectedBanque}
                    onChange={e => setSelectedBanque(e.target.value)}
                    className="h-6 w-20 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold"
                  >
                    {banqueOptions.map(b => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => toast.info('Ajout nouvelle banque')}
                    className="h-6 w-6 border border-slate-300 rounded-xs bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-700"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center">
                <span className="text-xs text-slate-700 w-36">Compte tresorerie :</span>
                <select
                  value={compteTresorerie}
                  onChange={e => setCompteTresorerie(e.target.value)}
                  className="h-6 w-72 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold"
                >
                  {compteTresorerieOptions.map(ct => (
                    <option key={ct} value={ct}>{ct}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center">
                <span className="text-xs text-slate-700 w-36">Montant :</span>
                <input
                  type="text"
                  value={montantSaisi}
                  onChange={e => setMontantSaisi(e.target.value)}
                  placeholder="0.00"
                  className="h-6 w-52 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold text-slate-900"
                />
              </div>
            </div>

            {/* Right Column Fields & Comptabiliser Button */}
            <div className="flex flex-col gap-3 min-w-[280px] pt-1">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-700 font-medium">Valeur :</span>
                <input
                  type="text"
                  readOnly
                  value={totalValeur.toFixed(2)}
                  className="h-6 w-44 px-2 border border-[#7fa2c4] rounded-xs bg-[#f4f7f9] text-xs font-mono font-bold text-slate-900 text-right"
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-700 font-medium">Reste Non Regler :</span>
                <input
                  type="text"
                  readOnly
                  value={resteNonRegler.toFixed(2)}
                  className="h-6 w-44 px-2 border border-[#7fa2c4] rounded-xs bg-[#f4f7f9] text-xs font-mono font-bold text-red-600 text-right"
                />
              </div>

              <div className="pt-4 flex justify-end">
                <button
                  type="button"
                  onClick={handleComptabiliser}
                  className="w-36 h-9 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-800 shadow-xs active:translate-y-px"
                >
                  Comptabiliser
                </button>
              </div>
            </div>
          </div>
          </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function RegImpayePage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-500 font-sans">Chargement de la saisie règlement impayé...</div>}>
      <RegImpayeContent />
    </Suspense>
  )
}
