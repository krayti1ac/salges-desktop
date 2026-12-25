'use client'

import { getAllSystemUsers } from '@/lib/user-agencies'
import { useLiveSystemUsers, mergeStringOptions } from '@/lib/use-live-master-data'

import React, { useState, useMemo, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { RotateCcw, Printer, Edit3, Trash2, XCircle } from 'lucide-react'
import { toast } from 'sonner'

interface MvmHistoryItem {
  id: string
  dateOp: string
  details: string
  supprime: boolean
  utilisateur: string
  montant?: number
  compte?: string
  pieceNo?: string
  dateEcheance?: string
  saisiePar?: string
  modifierPar?: string
}

const SEED_MVM: MvmHistoryItem[] = [
  {
    id: 'MVM-2026-0041',
    dateOp: '08/10/2026 09:30',
    details: 'Versement bancaire espèces vers BP-019 (Agence 027)',
    supprime: false,
    utilisateur: '027',
    montant: 12500.00,
    compte: 'BP-019',
    pieceNo: 'VIR-9901',
    dateEcheance: '2026-10-08',
    saisiePar: '027',
    modifierPar: '',
  },
  {
    id: 'MVM-2026-0040',
    dateOp: '08/10/2026 10:15',
    details: 'Charge caisse: 6131 Carburant camion Cam-440',
    supprime: false,
    utilisateur: '027',
    montant: 650.00,
    compte: '027:ABDELAIH BOUKATCHA',
    pieceNo: 'CHG-440',
    dateEcheance: '2026-10-08',
    saisiePar: '027',
    modifierPar: '',
  },
  {
    id: 'MVM-2026-0039',
    dateOp: '07/10/2026 17:00',
    details: 'Régularisation caisse (Manque inventaire espèces)',
    supprime: true,
    utilisateur: '027',
    montant: 50.00,
    compte: '027:ABDELAIH BOUKATCHA',
    pieceNo: 'REG-001',
    dateEcheance: '2026-10-07',
    saisiePar: '027',
    modifierPar: 'admin',
  },
  {
    id: 'MVM-2026-0038',
    dateOp: '07/10/2026 14:20',
    details: 'Transfert intercaisse vers Caisse Centrale',
    supprime: false,
    utilisateur: '105',
    montant: 8000.00,
    compte: '105:SAID KENCHOUR',
    pieceNo: 'TRF-088',
    dateEcheance: '2026-10-07',
    saisiePar: '105',
    modifierPar: '',
  },
]

const USERS_MVM = ['Tous', 'admin', ...getAllSystemUsers().filter(u => u.username !== 'admin').map(u => u.username).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))]

function HistoriqueMvmContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const modeParam = searchParams.get('mode') || 'historique'
  const [activeMode, setActiveMode] = useState<'historique' | 'modifier'>(
    modeParam === 'modifier' ? 'modifier' : 'historique'
  )

  // Filters State (Screenshot: Historique MVM)
  const [dateDebut, setDateDebut] = useState('2026-10-08')
  const [dateFin, setDateFin] = useState('2026-10-08')
  const [selectedUser, setSelectedUser] = useState('027')
  const [mvmList, setMvmList] = useState<MvmHistoryItem[]>(SEED_MVM)
  const liveUsers = useLiveSystemUsers()
  const usersMvmOptions = useMemo(
    () =>
      mergeStringOptions(
        USERS_MVM,
        ['Tous', 'admin', ...liveUsers.map((u) => u.username)],
        selectedUser
      ),
    [liveUsers, selectedUser]
  )

  // MOperationDiver State (Screenshot 1: media_1791476344206_345ee5e6.png)
  const [afficherTous, setAfficherTous] = useState(true)
  const [afficherTousAdmin, setAfficherTousAdmin] = useState(false)
  const [selectedMvmId, setSelectedMvmId] = useState(SEED_MVM[0].id)
  const [modDate, setModDate] = useState('2026-10-08')
  const [modDateEcheance, setModDateEcheance] = useState('2026-10-08')
  const [modNPiece, setModNPiece] = useState(SEED_MVM[0].pieceNo || '')
  const [modMontant, setModMontant] = useState(SEED_MVM[0].montant?.toFixed(2) || '12500.00')
  const [modSaisiePar, setModSaisiePar] = useState(SEED_MVM[0].saisiePar || '027')
  const [modModifierPar, setModModifierPar] = useState('')

  const handleSelectMvm = (id: string) => {
    setSelectedMvmId(id)
    const item = mvmList.find(m => m.id === id)
    if (item) {
      setModDate(item.dateOp.split(' ')[0].split('/').reverse().join('-') || '2026-10-08')
      setModDateEcheance(item.dateEcheance || '2026-10-08')
      setModNPiece(item.pieceNo || '')
      setModMontant(item.montant ? item.montant.toFixed(2) : '')
      setModSaisiePar(item.saisiePar || item.utilisateur)
      setModModifierPar(item.modifierPar || '')
    }
  }

  // Filtered List
  const filteredMvm = useMemo(() => {
    return mvmList.filter(m => {
      if (selectedUser !== 'Tous' && m.utilisateur !== selectedUser) return false
      return true
    })
  }, [mvmList, selectedUser])

  const handleRefresh = () => {
    setMvmList(SEED_MVM)
    toast.info('Historique des mouvements actualisé')
  }

  const handleSaveModification = () => {
    setMvmList(prev => prev.map(m => m.id === selectedMvmId ? {
      ...m,
      pieceNo: modNPiece,
      montant: parseFloat(modMontant) || m.montant,
      modifierPar: modModifierPar || '027',
    } : m))
    toast.success(`Mouvement ${selectedMvmId} modifié avec succès !`)
  }

  const handleDeleteMvm = () => {
    setMvmList(prev => prev.map(m => m.id === selectedMvmId ? { ...m, supprime: true } : m))
    toast.warning(`Mouvement ${selectedMvmId} marqué comme supprimé.`)
  }

  const handlePrint = () => {
    toast.info(`Impression du reçu pour ${selectedMvmId}...`)
  }

  // Windows Title Bar Subcomponent with Unified Trésorerie, Caisses & MVM Switcher
  const WindowTitleBar = ({ title }: { title: string }) => (
    <div className="bg-white border-b border-slate-300 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 select-none">
      <div className="flex items-center gap-2 flex-wrap">
        <span data-legacy-window-bar="true" className="text-xs font-black text-slate-800">
          SALGES — Trésorerie & Caisses ({title})
        </span>
        {/* Navigation Mode switcher */}
        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded border border-slate-300 flex-wrap">
          <button
            type="button"
            onClick={() => router.push('/admin/comptabilite/caisse?mode=transfer')}
            className="px-2 py-0.5 text-[10px] rounded text-slate-600 hover:bg-white font-medium cursor-pointer"
          >
            🔄 Transfert Intercaisse
          </button>
          <button
            type="button"
            onClick={() => router.push('/admin/comptabilite/caisse?mode=regularisation')}
            className="px-2 py-0.5 text-[10px] rounded text-slate-600 hover:bg-white font-medium cursor-pointer"
          >
            ⚖️ Régularisation Caisse
          </button>
          <button
            type="button"
            onClick={() => router.push('/admin/comptabilite/caisse?mode=charges')}
            className="px-2 py-0.5 text-[10px] rounded text-slate-600 hover:bg-white font-medium cursor-pointer"
          >
            💸 Charges & Dépenses
          </button>
          <button
            type="button"
            onClick={() => router.push('/admin/comptabilite/caisse?mode=solde-depart')}
            className="px-2 py-0.5 text-[10px] rounded text-slate-600 hover:bg-white font-medium cursor-pointer"
          >
            🏁 Solde Départ
          </button>
          <button
            type="button"
            onClick={() => setActiveMode('historique')}
            className={`px-2 py-0.5 text-[10px] rounded cursor-pointer ${activeMode === 'historique' ? 'bg-[#0284c7] text-white font-bold shadow-2xs' : 'text-slate-600 hover:bg-white font-medium'}`}
          >
            📜 Historique MVM
          </button>
          <button
            type="button"
            onClick={() => setActiveMode('modifier')}
            className={`px-2 py-0.5 text-[10px] rounded cursor-pointer ${activeMode === 'modifier' ? 'bg-[#0284c7] text-white font-bold shadow-2xs' : 'text-slate-600 hover:bg-white font-medium'}`}
          >
            ✏️ Modifier MVM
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

  return (
    <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none overflow-hidden">
      {activeMode === 'historique' ? (
        /* SCREENSHOT: Historique MVM (media_1791475930528_4eb4e052.png) */
        <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
          <WindowTitleBar title="Historique MVM" />

          <div className="p-3 flex flex-col flex-1 gap-2 overflow-auto">
            {/* Top Section: Filters Left + Big Blue Actualiser Button */}
            <div className="flex items-center gap-12 pt-1 pb-1">
              <div className="flex flex-col gap-2">
                {/* Row 1: Debut, Fin */}
                <div className="flex items-center gap-6">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-800 font-medium">Debut :</span>
                    <input
                      type="date"
                      value={dateDebut}
                      onChange={e => setDateDebut(e.target.value)}
                      className="h-6 w-36 px-1.5 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-800 font-medium">Fin :</span>
                    <input
                      type="date"
                      value={dateFin}
                      onChange={e => setDateFin(e.target.value)}
                      className="h-6 w-36 px-1.5 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                    />
                  </div>
                </div>

                {/* Row 2: Utilisateur in Cyan/Sky blue */}
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-sky-600 font-bold">Utilisateur :</span>
                  <select
                    value={selectedUser}
                    onChange={e => setSelectedUser(e.target.value)}
                    className="h-6 w-36 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-semibold"
                  >
                    {usersMvmOptions.map(u => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Big Blue Actualiser Button */}
              <button
                type="button"
                onClick={handleRefresh}
                className="w-40 h-11 bg-[#1976d2] hover:bg-[#1565c0] text-white font-bold text-xs rounded-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Actualiser</span>
              </button>
            </div>

            {/* Table DataGridView: DateOP | Id | Details | Supprimé */}
            <div className="flex-1 bg-white border border-[#7fa2c4] rounded-xs overflow-auto min-h-[300px] mt-1">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                  <tr>
                    <th className="p-1.5 border-r border-[#7fa2c4] w-36">DateOP</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] w-36">Id</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] min-w-[320px]">Details</th>
                    <th className="p-1.5 text-center w-28">Supprimé</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono">
                  {filteredMvm.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-8 text-center text-slate-400 font-sans italic">
                        Aucun mouvement trouvé pour cette sélection.
                      </td>
                    </tr>
                  ) : (
                    filteredMvm.map(m => (
                      <tr
                        key={m.id}
                        onClick={() => {
                          handleSelectMvm(m.id)
                          setActiveMode('modifier')
                        }}
                        className="hover:bg-sky-50 cursor-pointer"
                        title="Cliquer pour modifier"
                      >
                        <td className="p-1.5 border-r border-[#7fa2c4] font-sans text-slate-700">{m.dateOp}</td>
                        <td className="p-1.5 border-r border-[#7fa2c4] font-bold text-sky-800">{m.id}</td>
                        <td className="p-1.5 border-r border-[#7fa2c4] font-sans text-slate-800">{m.details}</td>
                        <td className="p-1.5 text-center font-sans">
                          <span className={m.supprime ? 'text-red-700 font-bold' : 'text-slate-400'}>
                            {m.supprime ? 'Oui' : 'Non'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* SCREENSHOT 1: MOperationDiver (media_1791476344206_345ee5e6.png) */
        <div className="bg-[#e4ebf2] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-[480px] mx-auto my-auto">
          <WindowTitleBar title="MOperationDiver" />

          <div className="p-4 flex flex-col gap-4">
            {/* Fieldset / GroupBox 1: Recherche */}
            <fieldset className="border border-slate-300 rounded-sm p-3 pt-2">
              <legend className="px-1 text-xs font-semibold text-slate-700">Recherche</legend>
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-8 pl-10">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={afficherTous}
                      onChange={e => setAfficherTous(e.target.checked)}
                      className="w-3.5 h-3.5 text-sky-600 rounded-xs border-slate-300"
                    />
                    <span className="text-xs text-slate-700">Afficher Tous</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={afficherTousAdmin}
                      onChange={e => setAfficherTousAdmin(e.target.checked)}
                      className="w-3.5 h-3.5 text-sky-600 rounded-xs border-slate-300"
                    />
                    <span className="text-xs text-slate-700">Afficher Tous (Admin)</span>
                  </label>
                </div>

                <div className="flex items-center justify-center gap-3">
                  <span className="text-xs text-slate-700 font-medium">MVM :</span>
                  <select
                    value={selectedMvmId}
                    onChange={e => handleSelectMvm(e.target.value)}
                    className="h-6 w-52 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
                  >
                    {mvmList.map(m => (
                      <option key={m.id} value={m.id}>{m.id} - {m.utilisateur} ({m.montant} DH)</option>
                    ))}
                  </select>
                </div>
              </div>
            </fieldset>

            {/* Fieldset / GroupBox 2: Modification */}
            <fieldset className="border border-slate-300 rounded-sm p-3 pt-2">
              <legend className="px-1 text-xs font-semibold text-slate-700">Modification</legend>
              <div className="flex flex-col gap-2.5 px-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-700">Date :</span>
                  <div className="relative w-56">
                    <input
                      type="date"
                      value={modDate}
                      onChange={e => setModDate(e.target.value)}
                      className="absolute inset-0 opacity-0 w-full h-full cursor-pointer z-10"
                    />
                    <div className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs flex items-center justify-between pointer-events-none text-slate-800">
                      <span>{new Date(modDate).toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
                      <span className="text-slate-500 text-[9px]">▼</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-700">Date Echeance :</span>
                  <div className="relative w-56">
                    <input
                      type="date"
                      value={modDateEcheance}
                      onChange={e => setModDateEcheance(e.target.value)}
                      className="absolute inset-0 opacity-0 w-full h-full cursor-pointer z-10"
                    />
                    <div className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs flex items-center justify-between pointer-events-none text-slate-800">
                      <span>{new Date(modDateEcheance).toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
                      <span className="text-slate-500 text-[9px]">▼</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-700">N Piece :</span>
                  <input
                    type="text"
                    value={modNPiece}
                    onChange={e => setModNPiece(e.target.value)}
                    className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-700">Montant :</span>
                  <input
                    type="text"
                    value={modMontant}
                    onChange={e => setModMontant(e.target.value)}
                    className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-700">Saisie Par :</span>
                  <input
                    type="text"
                    value={modSaisiePar}
                    onChange={e => setModSaisiePar(e.target.value)}
                    className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-700">Modifier Par :</span>
                  <input
                    type="text"
                    value={modModifierPar}
                    onChange={e => setModModifierPar(e.target.value)}
                    className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
                  />
                </div>
              </div>
            </fieldset>

            {/* Bottom 3D Buttons: Modifier, Supprimer, Imprimer, Annuler */}
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleSaveModification}
                className="w-24 h-8 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-700 shadow-xs active:translate-y-px"
              >
                Modifier
              </button>
              <button
                type="button"
                onClick={handleDeleteMvm}
                className="w-24 h-8 bg-white hover:bg-red-50 border border-slate-300 rounded-xs text-xs font-semibold text-red-600 shadow-xs active:translate-y-px"
              >
                Supprimer
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="h-8 px-3 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-sky-700 shadow-xs active:translate-y-px flex items-center gap-1"
                title="Imprimer"
              >
                <Printer className="w-3.5 h-3.5 text-sky-700" />
                <span>Imprimer</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveMode('historique')}
                className="w-24 h-8 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-700 shadow-xs active:translate-y-px"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function HistoriqueMvmPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-500 font-sans">Chargement...</div>}>
      <HistoriqueMvmContent />
    </Suspense>
  )
}

