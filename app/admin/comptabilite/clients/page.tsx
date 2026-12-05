'use client'

import React, { useState, useMemo, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  RotateCcw,
  Search,
  Plus,
  Printer,
  Check,
  Calendar,
  Wallet,
  Building,
  CreditCard,
  Banknote,
  FileText,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import { getActiveClients, type ClientRecord } from '@/lib/user-clients'
import { useLiveBanks, useLiveCaisses, useLiveAgencies, useLivePaymentModes, mergeStringOptions } from '@/lib/use-live-master-data'

interface BlToRegler {
  id: string
  blNo: string
  date: string
  totalTtc: number
  dejaRegle: number
  reste: number
  aRegler: number
  selected: boolean
}

const DANONE_CLIENTS = [
  { code: '999', nom: '#clients divers', solde: 0.00 },
  { code: '101', nom: 'Épicerie Al Amal', solde: 1850.50 },
  { code: '1331', nom: 'MOHAMED BOUYRIG', solde: 2800.00 },
  { code: '4456', nom: 'MOURAD CHAALA', solde: 5120.00 },
  { code: '3677', nom: 'S', solde: 4250.00 },
  { code: '1330', nom: 'ZAKARIA EL BARKANI', solde: 3450.00 },
]

const COMPTES_TRESORERIE = [
  '027:ABDELAIH BOUKATCHA',
  '105:SAID KENCHOUR',
  'Attijariwafa Bank (ATW-44)',
  'Banque Populaire (BP-019)',
  'BMCE Bank of Africa',
  'Caisse Principale (Centrale)',
]

const BANQUES_LIST = [
  'ABB',
  'ATTIJARI',
  'BMCE',
  'BP',
  'CAM',
  'CDM',
  'CIH',
  'SGMB',
]

const SEED_BLS: BlToRegler[] = [
  {
    id: '1',
    blNo: 'BL-88401',
    date: '08/10/2026',
    totalTtc: 2450.00,
    dejaRegle: 0.00,
    reste: 2450.00,
    aRegler: 2450.00,
    selected: true,
  },
  {
    id: '2',
    blNo: 'BL-88390',
    date: '07/10/2026',
    totalTtc: 1800.00,
    dejaRegle: 0.00,
    reste: 1800.00,
    aRegler: 0.00,
    selected: false,
  },
]

function ComptabiliteClientsContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const modeParam = searchParams.get('mode') || 'reglement'

  // Modes:
  // 1. 'reglement' -> Screenshot 1: RegClients
  // 2. 'remise' -> Screenshot 2: RemiseClient
  // 3. 'retour' -> Screenshot 3: Retour Espece

  // Common State
  const [clientsList, setClientsList] = useState<ClientRecord[]>([])
  const liveBanks = useLiveBanks(true)
  const liveCaisses = useLiveCaisses(true)
  const { salesTournees } = useLiveAgencies()
  const livePaymentModes = useLivePaymentModes()
  const paymentModeOptions = useMemo(
    () => mergeStringOptions(livePaymentModes, ['ESPECE', 'CHEQUE', 'EFFET', 'VIREMENT']),
    [livePaymentModes]
  )

  const comptesTresorerieOptions = useMemo(
    () =>
      mergeStringOptions(
        [
          ...salesTournees.map((t) => t.nom),
          ...liveCaisses.map((c) => c.nom),
          ...liveBanks.map((b) => b.nom),
        ],
        COMPTES_TRESORERIE
      ),
    [salesTournees, liveCaisses, liveBanks]
  )

  const banquesOptions = useMemo(
    () =>
      mergeStringOptions(
        liveBanks.map((b) => b.code || b.nom),
        BANQUES_LIST
      ),
    [liveBanks]
  )

  useEffect(() => {
    const handleSync = () => setClientsList(getActiveClients())
    handleSync()
    window.addEventListener('salges_clients_updated', handleSync)
    window.addEventListener('storage', handleSync)
    return () => {
      window.removeEventListener('salges_clients_updated', handleSync)
      window.removeEventListener('storage', handleSync)
    }
  }, [])

  const [selectedClientCode, setSelectedClientCode] = useState('1000')
  const clientObj = useMemo(() => {
    return clientsList.find(c => c.code === selectedClientCode) || clientsList[0] || { code: selectedClientCode, nom: selectedClientCode, soldeActuel: 0 }
  }, [clientsList, selectedClientCode])

  // ==========================================
  // STATE SCREENSHOT 1: RegClients
  // ==========================================
  const [imprRecu, setImprRecu] = useState(true)
  const [multipleBl, setMultipleBl] = useState(false)
  const [selectedBlNo, setSelectedBlNo] = useState('BL-88401')
  const [activeRegTab, setActiveRegTab] = useState<'REG1' | 'REG2' | 'REG3' | 'CHARGE'>('REG1')

  // Reg1 fields
  const [reg1Mode, setReg1Mode] = useState('Espece')
  const [reg1Date, setReg1Date] = useState('2026-10-08')
  const [reg1Echeance, setReg1Echeance] = useState('2026-10-08')
  const [reg1Piece, setReg1Piece] = useState('')
  const [reg1Banque, setReg1Banque] = useState('BP')
  const [reg1CompteTresorerie, setReg1CompteTresorerie] = useState('027:ABDELAIH BOUKATCHA')
  const [reg1Montant, setReg1Montant] = useState('2450.00')

  // Reg2 fields
  const [reg2Mode, setReg2Mode] = useState('')
  const [reg2Montant, setReg2Montant] = useState('')

  // Reg3 fields
  const [reg3Mode, setReg3Mode] = useState('')
  const [reg3Montant, setReg3Montant] = useState('')

  // Summary row
  const [aReglerChecked, setAReglerChecked] = useState(false)
  const [blsList, setBlsList] = useState<BlToRegler[]>(SEED_BLS)

  useEffect(() => {
    let active = true
    const loadLiveClientBls = () => {
      fetch('/api/sync-pos-sales', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (!active || !Array.isArray(json?.tickets)) return
          const matching = json.tickets.filter((t: any) => {
            const cCode = String(t?.clientCode || t?.clientId || '')
            const due = Number(t?.balanceDue ?? Math.max(0, Number(t?.total || 0) - Number(t?.received ?? 0)))
            return (
              due > 0.009 &&
              (!selectedClientCode ||
                cCode === selectedClientCode ||
                String(t?.client || '').toLowerCase() === String(clientObj?.nom || '').toLowerCase())
            )
          })
          if (matching.length > 0) {
            const mapped: BlToRegler[] = matching.map((t: any, idx: number) => {
              const tot = Number(t.total || 0)
              const rec = Number(t.received || 0)
              const reste = Number(t.balanceDue ?? Math.max(0, tot - rec))
              const dtStr = t.createdAt ? new Date(t.createdAt).toLocaleDateString('fr-FR') : '08/10/2026'
              return {
                id: String(t.id || t.saleId || idx),
                blNo: String(t.id || `BL-${idx + 1}`),
                date: dtStr,
                totalTtc: tot,
                dejaRegle: rec,
                reste,
                aRegler: idx === 0 ? reste : 0,
                selected: idx === 0,
              }
            })
            setBlsList(mapped)
            if (mapped[0]) {
              setSelectedBlNo(mapped[0].blNo)
              setReg1Montant(mapped[0].reste.toFixed(2))
            }
          } else {
            setBlsList(SEED_BLS)
          }
        })
        .catch(() => {})
    }
    loadLiveClientBls()
    window.addEventListener('salges_pos_sales_updated', loadLiveClientBls)
    return () => {
      active = false
      window.removeEventListener('salges_pos_sales_updated', loadLiveClientBls)
    }
  }, [selectedClientCode, clientObj?.nom])

  const fEnCours = useMemo(() => {
    return blsList.filter(b => b.selected).reduce((acc, b) => acc + b.reste, 0)
  }, [blsList])

  const tRegler = useMemo(() => {
    const m1 = parseFloat(reg1Montant) || 0
    const m2 = parseFloat(reg2Montant) || 0
    const m3 = parseFloat(reg3Montant) || 0
    return m1 + m2 + m3
  }, [reg1Montant, reg2Montant, reg3Montant])

  const soldeReglement = useMemo(() => {
    return Math.max(0, fEnCours - tRegler)
  }, [fEnCours, tRegler])

  // ==========================================
  // STATE SCREENSHOT 2: RemiseClient
  // ==========================================
  const [remisePiece, setRemisePiece] = useState('')
  const [remiseDate, setRemiseDate] = useState('2026-10-08')
  const [remiseCompte, setRemiseCompte] = useState('')
  const [remiseMontant, setRemiseMontant] = useState('')

  // ==========================================
  // STATE SCREENSHOT 3: Retour Espece
  // ==========================================
  const [retourPiece, setRetourPiece] = useState('')
  const [retourDate, setRetourDate] = useState('2026-10-08')
  const [retourEcheance, setRetourEcheance] = useState('2026-10-08')
  const [retourCompte, setRetourCompte] = useState('027:ABDELAIH BOUKATCHA')
  const [retourMontant, setRetourMontant] = useState('')

  // Windows Title Bar Subcomponent with Unified Tiers Settlement Switcher
  const WindowTitleBar = ({ title }: { title: string }) => (
    <div className="bg-white border-b border-slate-300 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 select-none">
      <div className="flex items-center gap-2 flex-wrap">
        <span data-legacy-window-bar="true" className="text-xs font-black text-slate-800">
          SALGES — Règlements Tiers ({title})
        </span>
        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded border border-slate-300 flex-wrap">
          {[
            { id: 'reglement', label: '👤 Règlement Client', href: '/admin/comptabilite/clients?mode=reglement', active: modeParam === 'reglement' },
            { id: 'remise', label: '🏷️ Remise Client', href: '/admin/comptabilite/clients?mode=remise', active: modeParam === 'remise' },
            { id: 'retour', label: '💵 Retour Espèce', href: '/admin/comptabilite/clients?mode=retour', active: modeParam === 'retour' },
            { id: 'fourn_reg', label: '🏭 Règlement Fourn.', href: '/admin/comptabilite/fournisseurs?mode=reglement', active: false },
            { id: 'fourn_rem', label: '🏷️ Remise Fourn.', href: '/admin/comptabilite/fournisseurs?mode=remise', active: false },
            { id: 'impaye', label: '🚨 Règlement Impayé', href: '/admin/comptabilite/impaye', active: false },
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

  // =========================================================================
  // SCREENSHOT 2: REMISE CLIENT (mode === 'remise')
  // =========================================================================
  if (modeParam === 'remise') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none items-center justify-center">
        <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-3xl">
          <WindowTitleBar title="RemiseClient" />

          <div className="p-6 flex flex-col gap-4">
            {/* Client */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Client :</span>
              <select
                value={selectedClientCode}
                onChange={e => setSelectedClientCode(e.target.value)}
                className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              >
                {selectedClientCode && !clientsList.some(c => c.code === selectedClientCode) && (
                  <option value={selectedClientCode}>⚠️ {selectedClientCode}</option>
                )}
                {clientsList.map(c => (
                  <option key={c.id || c.code} value={c.code}>{c.code}: {c.nom}</option>
                ))}
              </select>
            </div>

            {/* N Piece/Rem */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">N Piece/Rem :</span>
              <input
                type="text"
                value={remisePiece}
                onChange={e => setRemisePiece(e.target.value)}
                className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
              />
            </div>

            {/* Date */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Date :</span>
              <input
                type="date"
                value={remiseDate}
                onChange={e => setRemiseDate(e.target.value)}
                className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              />
            </div>

            {/* Compte tresorerie */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Compte tresorerie :</span>
              <select
                value={remiseCompte}
                onChange={e => setRemiseCompte(e.target.value)}
                className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              >
                <option value="">(Vide)</option>
                {comptesTresorerieOptions.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {/* Montant */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Montant :</span>
              <input
                type="number"
                value={remiseMontant}
                onChange={e => setRemiseMontant(e.target.value)}
                className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold"
              />
            </div>

            {/* Button Comptabiliser */}
            <div className="flex justify-center pt-4 pb-2">
              <button
                type="button"
                onClick={() => {
                  if (!remiseMontant) {
                    toast.error('Veuillez saisir un montant')
                    return
                  }
                  toast.success(`Remise accordée au client ${clientObj.nom} comptabilisée avec succès`)
                }}
                className="h-9 px-16 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-xs font-semibold text-slate-800 shadow-2xs cursor-pointer"
              >
                Comptabiliser
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // =========================================================================
  // SCREENSHOT 3: RETOUR ESPECE (mode === 'retour')
  // =========================================================================
  if (modeParam === 'retour') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none items-center justify-center">
        <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-3xl">
          <WindowTitleBar title="Retour Espece" />

          <div className="p-6 flex flex-col gap-4">
            {/* Client */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Client :</span>
              <select
                value={selectedClientCode}
                onChange={e => setSelectedClientCode(e.target.value)}
                className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              >
                {selectedClientCode && !clientsList.some(c => c.code === selectedClientCode) && (
                  <option value={selectedClientCode}>⚠️ {selectedClientCode}</option>
                )}
                {clientsList.map(c => (
                  <option key={c.id || c.code} value={c.code}>{c.code}: {c.nom}</option>
                ))}
              </select>
            </div>

            {/* N Piece/Rem */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">N Piece/Rem :</span>
              <input
                type="text"
                value={retourPiece}
                onChange={e => setRetourPiece(e.target.value)}
                className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
              />
            </div>

            {/* Date */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Date :</span>
              <input
                type="date"
                value={retourDate}
                onChange={e => setRetourDate(e.target.value)}
                className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              />
            </div>

            {/* Echeance */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Echeance :</span>
              <input
                type="date"
                value={retourEcheance}
                onChange={e => setRetourEcheance(e.target.value)}
                className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              />
            </div>

            {/* Compte tresorerie */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Compte tresorerie :</span>
              <select
                value={retourCompte}
                onChange={e => setRetourCompte(e.target.value)}
                className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              >
                {comptesTresorerieOptions.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {/* Montant */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Montant :</span>
              <input
                type="number"
                value={retourMontant}
                onChange={e => setRetourMontant(e.target.value)}
                className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold"
              />
            </div>

            {/* Button Comptabiliser */}
            <div className="flex justify-center pt-4 pb-2">
              <button
                type="button"
                onClick={() => {
                  if (!retourMontant) {
                    toast.error('Veuillez saisir un montant')
                    return
                  }
                  toast.success(`Retour espèces pour le client ${clientObj.nom} comptabilisé avec succès`)
                }}
                className="h-9 px-16 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-xs font-semibold text-slate-800 shadow-2xs cursor-pointer"
              >
                Comptabiliser
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // =========================================================================
  // SCREENSHOT 1: REGCLIENTS (mode === 'reglement')
  // =========================================================================
  return (
    <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none overflow-hidden">
      <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
        <WindowTitleBar title="RegClients" />

        <div className="p-3 flex flex-col flex-1 gap-2 overflow-auto">
          {/* Header Row 1: Client, Solde Globale, Impr Reçu, Comptabiliser */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-2 flex-1">
              {/* Client & Search */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-800 font-medium w-24">Client :</span>
                <select
                  value={selectedClientCode}
                  onChange={e => setSelectedClientCode(e.target.value)}
                  className="h-6 flex-1 max-w-md px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                >
                  {selectedClientCode && !clientsList.some(c => c.code === selectedClientCode) && (
                    <option value={selectedClientCode}>⚠️ {selectedClientCode}</option>
                  )}
                  {clientsList.map(c => (
                    <option key={c.id || c.code} value={c.code}>{c.code}: {c.nom}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => toast.info('Recherche client avancée')}
                  className="w-6 h-6 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs flex items-center justify-center shadow-2xs"
                >
                  <Search className="w-3.5 h-3.5 text-slate-700" />
                </button>
              </div>

              {/* Solde Globale */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-800 font-medium w-24">Solde Globale :</span>
                <input
                  readOnly
                  value={formatAmount(clientObj .soldeActuel ?? (clientObj as any).solde ?? (clientObj as any).balance ?? 0)}
                  className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold text-red-700"
                />
              </div>

              {/* BL : multiple BL */}
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-800 font-medium w-24">BL :</span>
                <label className="flex items-center gap-1.5 text-[11px] text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={multipleBl}
                    onChange={e => setMultipleBl(e.target.checked)}
                    className="rounded-xs"
                  />
                  <span>multiple BL</span>
                </label>
                {!multipleBl && (
                  <select
                    value={selectedBlNo}
                    onChange={e => setSelectedBlNo(e.target.value)}
                    className="h-6 flex-1 max-w-xs px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                  >
                    {blsList.map(b => (
                      <option key={b.blNo} value={b.blNo}>{b.blNo} ({formatAmount(b.reste)} DH)</option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* Right: Impr Reçu & Comptabiliser */}
            <div className="flex flex-col items-end gap-2 pr-2">
              <label className="flex items-center gap-1.5 text-xs text-slate-800 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={imprRecu}
                  onChange={e => setImprRecu(e.target.checked)}
                  className="rounded-xs"
                />
                <span>Impr Reçu</span>
              </label>

              <button
                type="button"
                onClick={async () => {
                  const paid = Number(tRegler.toFixed(2))
                  if (paid <= 0) {
                    toast.error('Veuillez saisir un montant de règlement valide')
                    return
                  }
                  let remToAllocate = paid
                  const updatedBls = blsList.map((b) => {
                    if ((!multipleBl && b.blNo !== selectedBlNo) || (multipleBl && !b.selected) || remToAllocate <= 0) {
                      return b
                    }
                    const applied = Math.min(b.reste, remToAllocate)
                    remToAllocate = Number((remToAllocate - applied).toFixed(2))
                    const nextReste = Number((b.reste - applied).toFixed(2))
                    return {
                      ...b,
                      dejaRegle: Number((b.dejaRegle + applied).toFixed(2)),
                      reste: nextReste,
                      aRegler: nextReste,
                      selected: nextReste > 0,
                    }
                  })
                  setBlsList(updatedBls)

                  const prevSolde = Number(clientObj.soldeActuel ?? (clientObj as any).solde ?? (clientObj as any).balance ?? 0) || 0
                  const nextSolde = Math.max(0, Number((prevSolde - paid).toFixed(2)))
                  const updatedClient = {
                    ...clientObj,
                    id: (clientObj as any).id || `c-${clientObj.code}`,
                    solde: nextSolde,
                    soldeActuel: nextSolde,
                    balance: nextSolde,
                    updated_at: new Date().toISOString(),
                  }
                  await fetch('/api/sync-clients', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ newClient: updatedClient }),
                  }).catch(() => {})
                  setClientsList((prev) =>
                    prev.map((c) => (c.code === clientObj.code ? { ...c, soldeActuel: nextSolde } : c))
                  )
                  window.dispatchEvent(new CustomEvent('salges_clients_updated'))

                  toast.success(`Règlement de ${formatAmount(paid)} DH pour ${clientObj.nom} comptabilisé ! Nouveau solde: ${formatAmount(nextSolde)} DH`)
                  if (imprRecu) {
                    window.print()
                  }
                }}
                className="h-9 px-12 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-xs font-semibold text-slate-800 shadow-2xs cursor-pointer"
              >
                Comptabiliser
              </button>
            </div>
          </div>

          {/* Tabs Section: REG1, REG2, REG3, Charge BL */}
          <div className="mt-2 border border-[#7fa2c4] rounded-xs bg-white overflow-hidden shadow-2xs">
            {/* Tab Headers */}
            <div className="flex border-b border-[#7fa2c4] bg-[#f0f4f8] text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveRegTab('REG1')}
                className={`flex-1 py-1.5 text-center border-r border-[#7fa2c4] transition-colors ${
                  activeRegTab === 'REG1' ? 'bg-white text-sky-800 border-b-2 border-b-sky-700' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                REG1
              </button>
              <button
                type="button"
                onClick={() => setActiveRegTab('REG2')}
                className={`flex-1 py-1.5 text-center border-r border-[#7fa2c4] transition-colors ${
                  activeRegTab === 'REG2' ? 'bg-white text-sky-800 border-b-2 border-b-sky-700' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                REG2
              </button>
              <button
                type="button"
                onClick={() => setActiveRegTab('REG3')}
                className={`flex-1 py-1.5 text-center border-r border-[#7fa2c4] transition-colors ${
                  activeRegTab === 'REG3' ? 'bg-white text-sky-800 border-b-2 border-b-sky-700' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                REG3
              </button>
              <button
                type="button"
                onClick={() => setActiveRegTab('CHARGE')}
                className={`flex-1 py-1.5 text-center transition-colors ${
                  activeRegTab === 'CHARGE' ? 'bg-white text-sky-800 border-b-2 border-b-sky-700' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Charge BL
              </button>
            </div>

            {/* Tab Content: REG1 */}
            {activeRegTab === 'REG1' && (
              <div className="p-4 flex flex-col gap-2.5 bg-white">
                <div className="flex items-center">
                  <span className="text-[11px] text-slate-800 font-medium w-36">Mode de Paiment :</span>
                  <select
                    value={reg1Mode}
                    onChange={e => setReg1Mode(e.target.value)}
                    className="h-6 w-64 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                  >
                    {paymentModeOptions.map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                    {reg1Mode && !paymentModeOptions.includes(reg1Mode) && (
                      <option value={reg1Mode}>{reg1Mode}</option>
                    )}
                  </select>
                  <Link href="/admin/finance/operations-bancaires?tab=modes" className="text-[10px] font-semibold text-sky-700 hover:underline ml-1">Gérer ↗</Link>
                </div>

                <div className="flex items-center">
                  <span className="text-[11px] text-slate-800 font-medium w-36">Date :</span>
                  <input
                    type="date"
                    value={reg1Date}
                    onChange={e => setReg1Date(e.target.value)}
                    className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                  />
                </div>

                <div className="flex items-center">
                  <span className="text-[11px] text-slate-800 font-medium w-36">Echeance :</span>
                  <input
                    type="date"
                    value={reg1Echeance}
                    onChange={e => setReg1Echeance(e.target.value)}
                    className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-800 font-medium w-36">N Piece/Rem :</span>
                  <input
                    type="text"
                    value={reg1Piece}
                    onChange={e => setReg1Piece(e.target.value)}
                    className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
                  />
                  <span className="text-[11px] text-slate-800 font-medium ml-2">Bq :</span>
                  <select
                    value={reg1Banque}
                    onChange={e => setReg1Banque(e.target.value)}
                    className="h-6 w-24 px-1 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                  >
                    {banquesOptions.map(b => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => toast.info('Ajouter nouvelle banque')}
                    className="w-5 h-5 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs flex items-center justify-center font-bold text-slate-700"
                  >
                    +
                  </button>
                </div>

                <div className="flex items-center">
                  <span className="text-[11px] text-slate-800 font-medium w-36">Compte tresorerie :</span>
                  <select
                    value={reg1CompteTresorerie}
                    onChange={e => setReg1CompteTresorerie(e.target.value)}
                    className="h-6 w-72 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                  >
                    {comptesTresorerieOptions.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center">
                  <span className="text-[11px] text-slate-800 font-medium w-36">Montant :</span>
                  <input
                    type="number"
                    value={reg1Montant}
                    onChange={e => setReg1Montant(e.target.value)}
                    className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold"
                  />
                </div>
              </div>
            )}

            {/* Tab Content: REG2 */}
            {activeRegTab === 'REG2' && (
              <div className="p-4 flex flex-col gap-2.5 bg-white">
                <div className="flex items-center">
                  <span className="text-[11px] text-slate-800 font-medium w-36">Mode de Paiment (2) :</span>
                  <select
                    value={reg2Mode}
                    onChange={e => setReg2Mode(e.target.value)}
                    className="h-6 w-72 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                  >
                    <option value="">(Vide)</option>
                    {paymentModeOptions.map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                    {reg2Mode && !paymentModeOptions.includes(reg2Mode) && (
                      <option value={reg2Mode}>{reg2Mode}</option>
                    )}
                  </select>
                </div>
                <div className="flex items-center">
                  <span className="text-[11px] text-slate-800 font-medium w-36">Montant :</span>
                  <input
                    type="number"
                    value={reg2Montant}
                    onChange={e => setReg2Montant(e.target.value)}
                    className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
                  />
                </div>
              </div>
            )}

            {/* Tab Content: REG3 */}
            {activeRegTab === 'REG3' && (
              <div className="p-4 flex flex-col gap-2.5 bg-white">
                <div className="flex items-center">
                  <span className="text-[11px] text-slate-800 font-medium w-36">Mode de Paiment (3) :</span>
                  <select
                    value={reg3Mode}
                    onChange={e => setReg3Mode(e.target.value)}
                    className="h-6 w-72 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                  >
                    <option value="">(Vide)</option>
                    {paymentModeOptions.map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                    {reg3Mode && !paymentModeOptions.includes(reg3Mode) && (
                      <option value={reg3Mode}>{reg3Mode}</option>
                    )}
                  </select>
                </div>
                <div className="flex items-center">
                  <span className="text-[11px] text-slate-800 font-medium w-36">Montant :</span>
                  <input
                    type="number"
                    value={reg3Montant}
                    onChange={e => setReg3Montant(e.target.value)}
                    className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
                  />
                </div>
              </div>
            )}

            {/* Tab Content: Charge BL */}
            {activeRegTab === 'CHARGE' && (
              <div className="p-4 flex flex-col gap-2.5 bg-white">
                <span className="text-xs text-slate-600">Affectation des frais ou charges associées au BL</span>
              </div>
            )}
          </div>

          {/* Summary Row Below Tabs: ARegler, F.EnCours, T.Regler, Solde Reglement */}
          <div className="flex items-center gap-6 pt-1">
            <label className="flex items-center gap-1.5 text-xs text-slate-800 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={aReglerChecked}
                onChange={e => setAReglerChecked(e.target.checked)}
                className="rounded-xs"
              />
              <span>ARegler</span>
            </label>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-800 font-medium">F.EnCours :</span>
              <input
                readOnly
                value={formatAmount(fEnCours)}
                className="h-6 w-36 text-center px-1 bg-white border border-[#7fa2c4] rounded-xs font-mono font-bold text-slate-800"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-800 font-medium">T.Regler :</span>
              <input
                readOnly
                value={formatAmount(tRegler)}
                className="h-6 w-36 text-center px-1 bg-white border border-[#7fa2c4] rounded-xs font-mono font-bold text-emerald-800"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-800 font-medium">Solde Reglement :</span>
              <input
                readOnly
                value={formatAmount(soldeReglement)}
                className="h-6 w-40 text-center px-1 bg-white border border-[#7fa2c4] rounded-xs font-mono font-bold text-sky-800"
              />
            </div>
          </div>

          {/* Bottom Table Area (Multiple BL Details) */}
          <div className="flex-1 bg-white border border-[#7fa2c4] rounded-xs overflow-auto min-h-[160px] mt-1">
            {multipleBl ? (
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                  <tr>
                    <th className="p-1 border-r border-[#7fa2c4] text-center w-10">Sel.</th>
                    <th className="p-1 border-r border-[#7fa2c4] w-28">N° BL</th>
                    <th className="p-1 border-r border-[#7fa2c4] w-24">Date</th>
                    <th className="p-1 border-r border-[#7fa2c4] text-right w-28">Total TTC</th>
                    <th className="p-1 border-r border-[#7fa2c4] text-right w-28">Déjà Réglé</th>
                    <th className="p-1 border-r border-[#7fa2c4] text-right w-28">Reste à payer</th>
                    <th className="p-1 text-right w-28">À Régler</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono">
                  {blsList.map(b => (
                    <tr key={b.id} className="hover:bg-sky-50">
                      <td className="p-1 border-r border-[#7fa2c4] text-center">
                        <input
                          type="checkbox"
                          checked={b.selected}
                          onChange={e => setBlsList(blsList.map(item => item.id === b.id ? { ...item, selected: e.target.checked } : item))}
                          className="rounded-xs"
                        />
                      </td>
                      <td className="p-1 border-r border-[#7fa2c4] font-bold text-sky-800">{b.blNo}</td>
                      <td className="p-1 border-r border-[#7fa2c4] font-sans">{b.date}</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right">{formatAmount(b.totalTtc)}</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right text-slate-500">{formatAmount(b.dejaRegle)}</td>
                      <td className="p-1 border-r border-[#7fa2c4] text-right font-bold text-red-700">{formatAmount(b.reste)}</td>
                      <td className="p-1 text-right font-bold text-emerald-800">{formatAmount(b.aRegler)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="w-full h-full min-h-[160px] bg-white" />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function ComptabiliteClientsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-500 font-sans">Chargement de la comptabilité clients...</div>}>
      <ComptabiliteClientsContent />
    </Suspense>
  )
}

