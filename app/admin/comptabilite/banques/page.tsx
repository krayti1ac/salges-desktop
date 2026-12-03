'use client'

import React, { useState, useMemo, useEffect, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import {
  RotateCcw,
  Search,
  Plus,
  Printer,
  FileSpreadsheet,
  Building,
  CreditCard,
  Landmark,
  X,
  Check,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import { loadDanoneAccountingState } from '@/lib/danoneAccountingBridge'
import { useLiveBanks, useLiveCaisses, useLiveAgencies, mergeStringOptions } from '@/lib/use-live-master-data'

interface ChequeEffetItem {
  id: string
  type: 'CHEQUE' | 'EFFET'
  source: string
  echeance: string
  numero: string
  montant: number
  impaye: boolean
  remis: boolean
  banque: string
}

const SEED_CHEQUES: ChequeEffetItem[] = [
  {
    id: '1',
    type: 'CHEQUE',
    source: 'ZAKARIA EL BARKANI',
    echeance: '15/10/2026',
    numero: 'CHQ-890214',
    montant: 5400.00,
    impaye: false,
    remis: true,
    banque: 'BP',
  },
  {
    id: '2',
    type: 'CHEQUE',
    source: 'MOURAD CHAALA',
    echeance: '20/10/2026',
    numero: 'CHQ-771092',
    montant: 3250.00,
    impaye: false,
    remis: true,
    banque: 'ATTIJARI',
  },
  {
    id: '3',
    type: 'EFFET',
    source: 'Épicerie Al Amal',
    echeance: '30/10/2026',
    numero: 'EFF-440129',
    montant: 1800.00,
    impaye: true,
    remis: false,
    banque: 'BMCE',
  },
  {
    id: '4',
    type: 'CHEQUE',
    source: 'MOHAMED BOUYRIG',
    echeance: '12/10/2026',
    numero: 'CHQ-552103',
    montant: 4100.00,
    impaye: false,
    remis: false,
    banque: 'CIH',
  },
]

const BANQUES_LIST = [
  'Attijariwafa Bank (ATW-44)',
  'BMCE Bank of Africa',
  'Banque Populaire (5141B3 / BP-019)',
  'CIH Bank',
  'Crédit du Maroc',
  'Société Générale',
]

const CAISSES_LIST = [
  '027:ABDELAIH BOUKATCHA',
  '105:SAID KENCHOUR',
  'Caisse Centrale (Espèces)',
  'Caisse Vendeur 082',
]

const TYPES_OPS_BANCAIRES = [
  'Agios & Intérêts débiteurs',
  'Commissions bancaires',
  'Frais de tenue de compte',
  'Frais rejet chèque',
  'Prélèvement automatique',
  'Virement émis',
]

function ComptabiliteBanquesContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const modeParam = searchParams.get('mode') || 'versement'

  const liveBanks = useLiveBanks(true)
  const liveCaisses = useLiveCaisses(true)
  const { salesTournees } = useLiveAgencies()

  const banquesOptions = useMemo(
    () => mergeStringOptions(liveBanks.map((b) => b.nom), BANQUES_LIST),
    [liveBanks]
  )
  const caissesOptions = useMemo(
    () =>
      mergeStringOptions(
        [...liveCaisses.map((c) => c.nom), ...salesTournees.map((t) => t.nom)],
        CAISSES_LIST
      ),
    [liveCaisses, salesTournees]
  )

  const [dynamicOpsTypes, setDynamicOpsTypes] = useState<string[]>(TYPES_OPS_BANCAIRES)
  const [dynamicChargesList, setDynamicChargesList] = useState<string[]>([
    '6131 Agio sur escompte',
    '6133 Intérêts débiteurs',
    '6145 Frais et commissions bancaires',
    '6147 Frais de tenue de compte',
  ])

  useEffect(() => {
    const refreshBankRefs = () => {
      try {
        const rawOps = localStorage.getItem('salges_quick_ops_banque')
        if (rawOps) {
          const parsedOps = JSON.parse(rawOps)
          if (Array.isArray(parsedOps)) {
            const labels = parsedOps
              .map((o: unknown) => (typeof o === 'string' ? o : (o as { nom?: string })?.nom || ''))
              .map((s: string) => s.trim())
              .filter(Boolean)
            setDynamicOpsTypes(mergeStringOptions(labels, TYPES_OPS_BANCAIRES))
          }
        }
      } catch {}

      try {
        const rawCharges = localStorage.getItem('salges_quick_charges')
        if (rawCharges) {
          const parsedCharges = JSON.parse(rawCharges)
          if (Array.isArray(parsedCharges)) {
            const labels = parsedCharges
              .filter((c: any) => c && c.active !== false && c.nom)
              .map((c: any) => `${c.compte ? `${c.compte} ` : ''}${c.nom}`.trim())
              .filter(Boolean)
            setDynamicChargesList(mergeStringOptions(labels, CHARGES_LIST))
          }
        }
      } catch {}
    }

    refreshBankRefs()
    window.addEventListener('salges_ops_banque_updated', refreshBankRefs)
    window.addEventListener('salges_charges_updated', refreshBankRefs)
    window.addEventListener('storage', refreshBankRefs)
    return () => {
      window.removeEventListener('salges_ops_banque_updated', refreshBankRefs)
      window.removeEventListener('salges_charges_updated', refreshBankRefs)
      window.removeEventListener('storage', refreshBankRefs)
    }
  }, [])

  // Modes:
  // 1. 'versement' -> Screenshot 1: Vir-Retrait
  // 2. 'remise-cheque' -> Screenshot 2: RemisCHEQUEetEFFET
  // 3. 'impaye' -> Screenshot 3: CHEQUEEFFET Impaye
  // 4. 'operations' -> Screenshot 4: Operations Bancaires

  // ==========================================
  // STATE SCREENSHOT 1: Vir-Retrait
  // ==========================================
  const [virType, setVirType] = useState<'VIRSEMENT' | 'RETRAIT'>('VIRSEMENT')
  const [virAutresAgences, setVirAutresAgences] = useState(false)
  const [virBanque, setVirBanque] = useState('SS')
  const [virCaisse, setVirCaisse] = useState('027:ABDELAIH BOUKATCHA')
  const [virDate, setVirDate] = useState('2026-10-08')
  const [virPiece, setVirPiece] = useState('')
  const [virMontant, setVirMontant] = useState('')
  const [virImprRecu, setVirImprRecu] = useState(true)

  // ==========================================
  // STATE SCREENSHOT 2: RemisCHEQUEetEFFET
  // ==========================================
  const [remisBanque, setRemisBanque] = useState('S')
  const [remisDate, setRemisDate] = useState('2026-10-08')
  const [remisTypeFilter, setRemisTypeFilter] = useState('Type')
  const [remisSearchText, setRemisSearchText] = useState('')
  const danoneAccounting = useMemo(() => loadDanoneAccountingState(), [])
  const danoneBpCheques: ChequeEffetItem[] = useMemo(() => {
    return danoneAccounting.reglements.map((r) => ({
      id: `bp-banque-${r.id}`,
      type: 'CHEQUE' as const,
      source: 'CENTRALE DANONE SA',
      echeance: r.dateOperation,
      numero: r.refPaiement,
      montant: r.montantReglement,
      impaye: false,
      remis: true,
      banque: 'BP',
    }))
  }, [danoneAccounting])

  const [chequesList, setChequesList] = useState<ChequeEffetItem[]>(SEED_CHEQUES)

  useEffect(() => {
    setChequesList([...danoneBpCheques, ...SEED_CHEQUES])
  }, [danoneBpCheques])

  const totalRemis = useMemo(() => {
    return chequesList.filter(c => c.remis).reduce((acc, c) => acc + c.montant, 0)
  }, [chequesList])

  // ==========================================
  // STATE SCREENSHOT 3: CHEQUEEFFET Impaye
  // ==========================================
  const [impayeBanque, setImpayeBanque] = useState('')
  const [impayeAfficherTous, setImpayeAfficherTous] = useState(false)
  const [impayeEndosses, setImpayeEndosses] = useState(false)
  const [impayeSearchText, setImpayeSearchText] = useState('')
  const [impayeTab, setImpayeTab] = useState<'Clients' | 'Fournisseurs'>('Clients')

const CHARGES_LIST = [
  '6131 Agio sur escompte',
  '6133 Intérêts débiteurs',
  '6145 Frais et commissions bancaires',
  '6147 Frais de tenue de compte',
]

  // ==========================================
  // STATE SCREENSHOT 4: Operations Bancaires
  // ==========================================
  const [opsTypeSens, setOpsTypeSens] = useState<'Debit' | 'Credit'>('Debit')
  const [opsType, setOpsType] = useState('S')
  const [opsBanque, setOpsBanque] = useState('')
  const [opsDate, setOpsDate] = useState('2026-10-08')
  const [opsPiece, setOpsPiece] = useState('')
  const [opsMontant, setOpsMontant] = useState('')

  // ==========================================
  // STATE: SaaisieCharge_Banque (mode === 'charges')
  // ==========================================
  const [chgAutresAgences, setChgAutresAgences] = useState(true)
  const [chgCharges, setChgCharges] = useState('SS')
  const [chgBanque, setChgBanque] = useState('')
  const [chgDate, setChgDate] = useState('2026-10-08')
  const [chgPiece, setChgPiece] = useState('')
  const [chgMontant, setChgMontant] = useState('')
  const [chgImprRecu, setChgImprRecu] = useState(true)

  // ==========================================
  // STATE: Trf Interbanque (mode === 'transfer')
  // ==========================================
  const [trfAutresAgences, setTrfAutresAgences] = useState(false)
  const [trfBanqueDebiter, setTrfBanqueDebiter] = useState('S')
  const [trfBanqueCrediter, setTrfBanqueCrediter] = useState('')
  const [trfDate, setTrfDate] = useState('2026-10-08')
  const [trfPiece, setTrfPiece] = useState('')
  const [trfMontant, setTrfMontant] = useState('')

  // Windows Title Bar Subcomponent with Unified Banques & Portefeuille Chèques Switcher
  const WindowTitleBar = ({ title }: { title: string }) => (
    <div className="bg-white border-b border-slate-300 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 select-none">
      <div className="flex items-center gap-2 flex-wrap">
        <span data-legacy-window-bar="true" className="text-xs font-black text-slate-800">
          SALGES — Banques & Portefeuille ({title})
        </span>
        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded border border-slate-300 flex-wrap">
          {[
            { id: 'portfolio', label: '📂 Portefeuille Chèques/Effets', href: '/admin/cheques', active: false },
            { id: 'versement', label: '🏦 Versement / Retrait', href: '/admin/comptabilite/banques?mode=versement', active: modeParam === 'versement' },
            { id: 'remise-cheque', label: '📥 Remise en Banque', href: '/admin/comptabilite/banques?mode=remise-cheque', active: modeParam === 'remise-cheque' },
            { id: 'impaye', label: '🚨 Impayés & Date Valeur', href: '/admin/comptabilite/banques?mode=impaye', active: modeParam === 'impaye' },
            { id: 'operations', label: '⚙️ Opérations Banc.', href: '/admin/comptabilite/banques?mode=operations', active: modeParam === 'operations' },
            { id: 'charges', label: '💸 Charges Banc.', href: '/admin/comptabilite/banques?mode=charges', active: modeParam === 'charges' },
            { id: 'transfer', label: '🔄 Trf Interbanques', href: '/admin/comptabilite/banques?mode=transfer', active: modeParam === 'transfer' },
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
  // SCREENSHOT 1: VIRSEMENT / RETRAIT (mode === 'versement')
  // =========================================================================
  if (modeParam === 'versement') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none items-center justify-center">
        <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-4xl">
          <WindowTitleBar title="Vir-Retrait" />

          <div className="p-6 flex flex-col gap-3.5">
            {/* Radios Virsement vs Retrait */}
            <div className="flex items-center justify-center gap-16 pb-1">
              <label className="flex items-center gap-2 text-xs text-slate-800 font-medium cursor-pointer">
                <input
                  type="radio"
                  name="virType"
                  value="VIRSEMENT"
                  checked={virType === 'VIRSEMENT'}
                  onChange={() => setVirType('VIRSEMENT')}
                />
                <span>VIRSEMENT</span>
              </label>

              <label className="flex items-center gap-2 text-xs text-slate-800 font-medium cursor-pointer">
                <input
                  type="radio"
                  name="virType"
                  value="RETRAIT"
                  checked={virType === 'RETRAIT'}
                  onChange={() => setVirType('RETRAIT')}
                />
                <span>RETRAIT</span>
              </label>
            </div>

            {/* Checkbox Banques Autres Agences */}
            <div className="flex justify-center pb-1">
              <label className="flex items-center gap-1.5 text-xs text-slate-800 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={virAutresAgences}
                  onChange={e => setVirAutresAgences(e.target.checked)}
                  className="rounded-xs"
                />
                <span>Banques Autres Agences</span>
              </label>
            </div>

            {/* Banques */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Banques :</span>
              <select
                value={virBanque}
                onChange={e => setVirBanque(e.target.value)}
                className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              >
                {mergeStringOptions(banquesOptions, [], virBanque).map(b => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>

            {/* Caisses */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Caisses :</span>
              <select
                value={virCaisse}
                onChange={e => setVirCaisse(e.target.value)}
                className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              >
                {mergeStringOptions(caissesOptions, [], virCaisse).map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {/* Date */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Date :</span>
              <input
                type="date"
                value={virDate}
                onChange={e => setVirDate(e.target.value)}
                className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              />
            </div>

            {/* N Piece */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">N Piece :</span>
              <input
                type="text"
                value={virPiece}
                onChange={e => setVirPiece(e.target.value)}
                className="h-6 w-52 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
              />
            </div>

            {/* Montant */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Montant :</span>
              <input
                type="number"
                value={virMontant}
                onChange={e => setVirMontant(e.target.value)}
                className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold"
              />
            </div>

            {/* Checkbox Impr Reçu */}
            <div className="flex items-center pl-36">
              <label className="flex items-center gap-1.5 text-xs text-slate-800 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={virImprRecu}
                  onChange={e => setVirImprRecu(e.target.checked)}
                  className="rounded-xs"
                />
                <span>Impr Reçu</span>
              </label>
            </div>

            {/* Button Comptabiliser */}
            <div className="flex justify-center pt-3 pb-2">
              <button
                type="button"
                onClick={() => {
                  if (!virMontant) {
                    toast.error('Veuillez saisir un montant')
                    return
                  }
                  toast.success(`${virType} de ${virMontant} DH comptabilisé avec succès`)
                  if (virImprRecu) {
                    window.print()
                  }
                }}
                className="h-10 px-20 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-xs font-semibold text-slate-800 shadow-2xs cursor-pointer"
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
  // SCREENSHOT 4: OPERATIONS BANCAIRES (mode === 'operations')
  // =========================================================================
  if (modeParam === 'operations') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none items-center justify-center">
        <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-4xl">
          <WindowTitleBar title="Operations Bancaires" />

          <div className="p-6 flex flex-col gap-3.5">
            {/* Radios Debit vs Credit */}
            <div className="flex items-center justify-center gap-16 pb-1">
              <label className="flex items-center gap-2 text-xs text-slate-800 font-medium cursor-pointer">
                <input
                  type="radio"
                  name="opsTypeSens"
                  value="Debit"
                  checked={opsTypeSens === 'Debit'}
                  onChange={() => setOpsTypeSens('Debit')}
                />
                <span>Debit</span>
              </label>

              <label className="flex items-center gap-2 text-xs text-slate-800 font-medium cursor-pointer">
                <input
                  type="radio"
                  name="opsTypeSens"
                  value="Credit"
                  checked={opsTypeSens === 'Credit'}
                  onChange={() => setOpsTypeSens('Credit')}
                />
                <span>Credit</span>
              </label>
            </div>

            {/* Type */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Type :</span>
              <select
                value={opsType}
                onChange={e => setOpsType(e.target.value)}
                className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              >
                {mergeStringOptions(dynamicOpsTypes, [], opsType).map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            {/* Banques */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Banques :</span>
              <select
                value={opsBanque}
                onChange={e => setOpsBanque(e.target.value)}
                className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              >
                <option value="">(Vide)</option>
                {banquesOptions.map(b => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>

            {/* Date */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Date :</span>
              <input
                type="date"
                value={opsDate}
                onChange={e => setOpsDate(e.target.value)}
                className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              />
            </div>

            {/* N Piece */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">N Piece :</span>
              <input
                type="text"
                value={opsPiece}
                onChange={e => setOpsPiece(e.target.value)}
                className="h-6 w-52 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
              />
            </div>

            {/* Montant */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Montant :</span>
              <input
                type="number"
                value={opsMontant}
                onChange={e => setOpsMontant(e.target.value)}
                className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold"
              />
            </div>

            {/* Button Comptabiliser */}
            <div className="flex justify-center pt-3 pb-2">
              <button
                type="button"
                onClick={() => {
                  if (!opsMontant) {
                    toast.error('Veuillez saisir un montant')
                    return
                  }
                  toast.success(`Opération bancaire (${opsTypeSens}: ${opsMontant} DH) comptabilisée avec succès`)
                }}
                className="h-10 px-20 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-xs font-semibold text-slate-800 shadow-2xs cursor-pointer"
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
  // SCREENSHOT: SAAISIECHARGE_BANQUE (mode === 'charges')
  // =========================================================================
  if (modeParam === 'charges') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none items-center justify-center">
        <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-4xl">
          <WindowTitleBar title="SaaisieCharge_Banque" />

          <div className="p-6 flex flex-col gap-3.5">
            {/* Checkbox Banques Autres Agences */}
            <div className="flex justify-center pb-1">
              <label className="flex items-center gap-1.5 text-xs text-slate-800 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={chgAutresAgences}
                  onChange={e => setChgAutresAgences(e.target.checked)}
                  className="rounded-xs"
                />
                <span>Banques Autres Agences</span>
              </label>
            </div>

            {/* Charges */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Charges :</span>
              <select
                value={chgCharges}
                onChange={e => setChgCharges(e.target.value)}
                className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              >
                {mergeStringOptions(dynamicChargesList, [], chgCharges).map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {/* Banques */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Banques :</span>
              <select
                value={chgBanque}
                onChange={e => setChgBanque(e.target.value)}
                className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              >
                <option value="">(Vide)</option>
                {banquesOptions.map(b => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>

            {/* Date */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Date :</span>
              <input
                type="date"
                value={chgDate}
                onChange={e => setChgDate(e.target.value)}
                className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              />
            </div>

            {/* N Piece */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">N Piece :</span>
              <input
                type="text"
                value={chgPiece}
                onChange={e => setChgPiece(e.target.value)}
                className="h-6 w-52 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
              />
            </div>

            {/* Montant */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Montant :</span>
              <input
                type="number"
                value={chgMontant}
                onChange={e => setChgMontant(e.target.value)}
                className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold"
              />
            </div>

            {/* Checkbox Impr Reçu */}
            <div className="flex items-center pl-36">
              <label className="flex items-center gap-1.5 text-xs text-slate-800 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={chgImprRecu}
                  onChange={e => setChgImprRecu(e.target.checked)}
                  className="rounded-xs"
                />
                <span>Impr Reçu</span>
              </label>
            </div>

            {/* Button Comptabiliser */}
            <div className="flex justify-center pt-3 pb-2">
              <button
                type="button"
                onClick={() => {
                  if (!chgMontant) {
                    toast.error('Veuillez saisir un montant pour la charge')
                    return
                  }
                  toast.success(`Charge bancaire de ${chgMontant} DH comptabilisée avec succès`)
                  if (chgImprRecu) {
                    window.print()
                  }
                }}
                className="h-10 px-20 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-xs font-semibold text-slate-800 shadow-2xs cursor-pointer"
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
  // SCREENSHOT: TRF INTERBANQUE (mode === 'transfer')
  // =========================================================================
  if (modeParam === 'transfer') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none items-center justify-center">
        <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-4xl">
          <WindowTitleBar title="Trf Interbanque" />

          <div className="p-6 flex flex-col gap-3.5">
            {/* Checkbox Banques Autres Agences */}
            <div className="flex justify-center pb-1">
              <label className="flex items-center gap-1.5 text-xs text-slate-800 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={trfAutresAgences}
                  onChange={e => setTrfAutresAgences(e.target.checked)}
                  className="rounded-xs"
                />
                <span>Banques Autres Agences</span>
              </label>
            </div>

            {/* Banque (-) */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Banque (-) :</span>
              <select
                value={trfBanqueDebiter}
                onChange={e => setTrfBanqueDebiter(e.target.value)}
                className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              >
                {banquesOptions.map(b => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>

            {/* Banque (+) */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Banque (+) :</span>
              <select
                value={trfBanqueCrediter}
                onChange={e => setTrfBanqueCrediter(e.target.value)}
                className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              >
                <option value="">(Vide)</option>
                {banquesOptions.map(b => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>

            {/* Date */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Date :</span>
              <input
                type="date"
                value={trfDate}
                onChange={e => setTrfDate(e.target.value)}
                className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              />
            </div>

            {/* N Piece */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">N Piece :</span>
              <input
                type="text"
                value={trfPiece}
                onChange={e => setTrfPiece(e.target.value)}
                className="h-6 w-52 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
              />
            </div>

            {/* Montant */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Montant :</span>
              <input
                type="number"
                value={trfMontant}
                onChange={e => setTrfMontant(e.target.value)}
                className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold"
              />
            </div>

            {/* Button Comptabiliser */}
            <div className="flex justify-center pt-4 pb-2">
              <button
                type="button"
                onClick={() => {
                  if (!trfMontant) {
                    toast.error('Veuillez saisir un montant')
                    return
                  }
                  toast.success(`Transfert interbanque de ${trfMontant} DH comptabilisé avec succès`)
                }}
                className="h-10 px-20 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-xs font-semibold text-slate-800 shadow-2xs cursor-pointer"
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
  // SCREENSHOT 3: CHEQUEEFFET IMPAYE (mode === 'impaye')
  // =========================================================================
  if (modeParam === 'impaye') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none overflow-hidden">
        <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
          <WindowTitleBar title="CHEQUEEFFET Impaye" />

          <div className="p-3 flex flex-col flex-1 gap-2 overflow-auto">
            {/* Header Title: Annulation */}
            <div className="border-b-2 border-sky-600 pb-1 text-center">
              <span className="text-xs font-bold text-sky-900">Annulation</span>
            </div>

            {/* Filter & Action Section */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-6 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-800 font-medium">Banques :</span>
                    <select
                      value={impayeBanque}
                      onChange={e => setImpayeBanque(e.target.value)}
                      className="h-6 w-72 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                    >
                      <option value="">(Toutes les banques)</option>
                      {banquesOptions.map(b => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  </div>

                  <label className="flex items-center gap-1.5 text-[11px] text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={impayeAfficherTous}
                      onChange={e => setImpayeAfficherTous(e.target.checked)}
                      className="rounded-xs"
                    />
                    <span>Afficher tous</span>
                  </label>

                  <label className="flex items-center gap-1.5 text-[11px] text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={impayeEndosses}
                      onChange={e => setImpayeEndosses(e.target.checked)}
                      className="rounded-xs"
                    />
                    <span>Chèques endossés retournés</span>
                  </label>
                </div>

                {/* Right: Enregistrer button */}
                <button
                  type="button"
                  onClick={() => toast.success('Statut impayé enregistré avec succès')}
                  className="h-9 px-10 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-xs font-semibold text-slate-800 shadow-2xs cursor-pointer"
                >
                  Enregistrer
                </button>
              </div>

              {/* Barre de recherche rapide indépendante */}
              <div className="bg-white/75 border border-[#7fa2c4] rounded-xs px-2.5 py-1.5 flex items-center gap-2">
                <span className="text-[11px] font-bold text-slate-700">Recherche rapide :</span>
                <select className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs">
                  <option value="">(Tous types)</option>
                  <option value="CHEQUE">CHEQUE</option>
                  <option value="EFFET">EFFET</option>
                </select>
                <span className="text-slate-600 font-bold">&gt;&gt;&gt;&gt;&gt;</span>
                <button type="button" className="w-6 h-6 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs flex items-center justify-center">
                  <Search className="w-3.5 h-3.5 text-slate-700" />
                </button>
                <input
                  type="text"
                  value={impayeSearchText}
                  onChange={e => setImpayeSearchText(e.target.value)}
                  className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                />
                <button
                  type="button"
                  onClick={() => setImpayeSearchText('')}
                  className="h-6 px-4 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-[11px]"
                >
                  Effacer
                </button>
              </div>
            </div>

            {/* Tabs: Clients vs Fournisseurs */}
            <div className="flex border-b border-[#7fa2c4] bg-[#f0f4f8] text-xs font-semibold mt-2">
              <button
                type="button"
                onClick={() => setImpayeTab('Clients')}
                className={`px-12 py-1.5 text-center border-r border-[#7fa2c4] transition-colors ${
                  impayeTab === 'Clients' ? 'bg-white text-sky-800 border-b-2 border-b-sky-700' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Clients
              </button>
              <button
                type="button"
                onClick={() => setImpayeTab('Fournisseurs')}
                className={`px-12 py-1.5 text-center transition-colors ${
                  impayeTab === 'Fournisseurs' ? 'bg-white text-sky-800 border-b-2 border-b-sky-700' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                Fournisseurs
              </button>
            </div>

            {/* Data Table */}
            <div className="flex-1 bg-white border border-[#7fa2c4] rounded-xs overflow-auto min-h-[240px]">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                  <tr>
                    <th className="p-1.5 border-r border-[#7fa2c4] text-center w-8">*</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] w-20">Type</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] min-w-[200px]">Source</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] w-24">Echeance</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] w-28">Nemuro</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] text-right w-28">Montant</th>
                    <th className="p-1.5 border-r border-[#7fa2c4] text-center w-24">impayé</th>
                    <th className="p-1.5 text-center w-20">Annuler</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono">
                  {chequesList.filter(c => c.impaye).length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-slate-400 font-sans italic">
                        Aucun chèque/effet impayé dans la sélection.
                      </td>
                    </tr>
                  ) : (
                    chequesList.filter(c => c.impaye).map(c => (
                      <tr key={c.id} className="hover:bg-sky-50">
                        <td className="p-1 border-r border-[#7fa2c4] text-center text-slate-400 font-sans">*</td>
                        <td className="p-1 border-r border-[#7fa2c4] font-bold text-sky-800">{c.type}</td>
                        <td className="p-1 border-r border-[#7fa2c4] font-sans font-semibold text-slate-800">{c.source}</td>
                        <td className="p-1 border-r border-[#7fa2c4] font-sans">{c.echeance}</td>
                        <td className="p-1 border-r border-[#7fa2c4]">{c.numero}</td>
                        <td className="p-1 border-r border-[#7fa2c4] text-right font-bold text-red-700">{formatAmount(c.montant)}</td>
                        <td className="p-1 border-r border-[#7fa2c4] text-center text-red-600 font-bold font-sans">Oui</td>
                        <td className="p-1 text-center">
                          <input type="checkbox" defaultChecked className="rounded-xs" />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Bottom Right Icons */}
            <div className="flex items-center justify-end gap-3 pt-1">
              <div
                onClick={() => {
                  window.print()
                  toast.success('Impression état des impayés lancée !')
                }}
                className="w-8 h-8 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs flex items-center justify-center cursor-pointer shadow-2xs"
                title="Imprimer"
              >
                <Printer className="w-4 h-4 text-slate-700" />
              </div>
              <div
                onClick={() => toast.success('Export Excel des impayés')}
                className="w-8 h-8 bg-white hover:bg-slate-50 border border-[#107c41] rounded-xs flex flex-col items-center justify-center cursor-pointer shadow-2xs"
                title="Exporter Excel"
              >
                <div className="w-full bg-[#107c41] text-white text-[8px] font-bold text-center leading-3">X</div>
                <FileSpreadsheet className="w-4 h-4 text-[#107c41] mt-0.5" />
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // =========================================================================
  // SCREENSHOT 2: REMIS CHEQUE ET EFFET (mode === 'remise-cheque')
  // =========================================================================
  return (
    <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none overflow-hidden">
      <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
        <WindowTitleBar title="RemisCHEQUEetEFFET" />

        <div className="p-3 flex flex-col flex-1 gap-2 overflow-auto">
          {/* Header Controls: Banques, Date, Comptabiliser & Search Bar */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-6 flex-1">
                  {/* Banques */}
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-800 font-medium w-20">Banques :</span>
                    <select
                      value={remisBanque}
                      onChange={e => setRemisBanque(e.target.value)}
                      className="h-6 w-80 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                    >
                      <option value="S">Toutes les banques</option>
                      {banquesOptions.map(b => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  </div>

                  {/* Date */}
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-800 font-medium">Date :</span>
                    <input
                      type="date"
                      value={remisDate}
                      onChange={e => setRemisDate(e.target.value)}
                      className="h-6 w-44 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                    />
                  </div>
                </div>

                {/* Comptabiliser button */}
                <button
                  type="button"
                  onClick={() => {
                    toast.success(`Remise en banque comptabilisée avec succès (${formatAmount(totalRemis)} DH)`)
                  }}
                  className="h-9 px-10 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-xs font-semibold text-slate-800 shadow-2xs cursor-pointer mr-2"
                >
                  Comptabiliser
                </button>
              </div>

              {/* Barre de recherche rapide indépendante */}
              <div className="bg-white/75 border border-[#7fa2c4] rounded-xs px-2.5 py-1.5 flex items-center gap-2">
                <span className="text-[11px] font-bold text-slate-700">Recherche rapide :</span>
                <select
                  value={remisTypeFilter}
                  onChange={e => setRemisTypeFilter(e.target.value)}
                  className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                >
                  <option value="Type">Type</option>
                  <option value="CHEQUE">CHEQUE</option>
                  <option value="EFFET">EFFET</option>
                </select>
                <span className="text-slate-600 font-bold">&gt;&gt;&gt;&gt;&gt;</span>
                <button type="button" className="w-6 h-6 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs flex items-center justify-center">
                  <Search className="w-3.5 h-3.5 text-slate-700" />
                </button>
                <input
                  type="text"
                  value={remisSearchText}
                  onChange={e => setRemisSearchText(e.target.value)}
                  className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                />
                <button
                  type="button"
                  onClick={() => setRemisSearchText('')}
                  className="h-6 px-4 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-[11px]"
                >
                  Effacer
                </button>
              </div>
            </div>

          {/* Table DataGridView: Type | Source | Echeance | Nemuro | Montant | impayé | Remis */}
          <div className="flex-1 bg-white border border-[#7fa2c4] rounded-xs overflow-auto min-h-[260px] mt-2">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                <tr>
                  <th className="p-1.5 border-r border-[#7fa2c4] text-center w-8">*</th>
                  <th className="p-1.5 border-r border-[#7fa2c4] w-24">Type</th>
                  <th className="p-1.5 border-r border-[#7fa2c4] min-w-[200px]">Source</th>
                  <th className="p-1.5 border-r border-[#7fa2c4] w-24">Echeance</th>
                  <th className="p-1.5 border-r border-[#7fa2c4] w-28">Nemuro</th>
                  <th className="p-1.5 border-r border-[#7fa2c4] text-right w-28">Montant</th>
                  <th className="p-1.5 border-r border-[#7fa2c4] text-center w-20">impayé</th>
                  <th className="p-1.5 text-center w-20">Remis</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono">
                {chequesList.map(c => (
                  <tr key={c.id} className="hover:bg-sky-50">
                    <td className="p-1 border-r border-[#7fa2c4] text-center text-slate-400 font-sans">*</td>
                    <td className="p-1 border-r border-[#7fa2c4] font-bold text-sky-800">{c.type}</td>
                    <td className="p-1 border-r border-[#7fa2c4] font-sans font-semibold text-slate-800">{c.source}</td>
                    <td className="p-1 border-r border-[#7fa2c4] font-sans">{c.echeance}</td>
                    <td className="p-1 border-r border-[#7fa2c4]">{c.numero}</td>
                    <td className="p-1 border-r border-[#7fa2c4] text-right font-bold text-slate-800">{formatAmount(c.montant)}</td>
                    <td className="p-1 border-r border-[#7fa2c4] text-center font-sans text-slate-500">{c.impaye ? 'Oui' : '-'}</td>
                    <td className="p-1 text-center">
                      <input
                        type="checkbox"
                        checked={c.remis}
                        onChange={e => setChequesList(chequesList.map(item => item.id === c.id ? { ...item, remis: e.target.checked } : item))}
                        className="rounded-xs"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Footer: Total Remis + Printer & Excel Icons */}
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-3 pl-80">
              <span className="font-sans text-xs text-slate-800 font-medium">Total Remis :</span>
              <input
                readOnly
                value={formatAmount(totalRemis)}
                className="h-6 w-48 text-center bg-white border border-[#7fa2c4] rounded-xs font-mono font-bold text-sky-800"
              />
            </div>

            <div className="flex items-center gap-3 pr-2">
              <div
                onClick={() => {
                  window.print()
                  toast.success('Impression du bordereau de remise lancée !')
                }}
                className="w-8 h-8 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs flex items-center justify-center cursor-pointer shadow-2xs"
                title="Imprimer bordereau"
              >
                <Printer className="w-4 h-4 text-slate-700" />
              </div>
              <div
                onClick={() => toast.success('Export Excel du bordereau')}
                className="w-8 h-8 bg-white hover:bg-slate-50 border border-[#107c41] rounded-xs flex flex-col items-center justify-center cursor-pointer shadow-2xs"
                title="Exporter Excel"
              >
                <div className="w-full bg-[#107c41] text-white text-[8px] font-bold text-center leading-3">X</div>
                <FileSpreadsheet className="w-4 h-4 text-[#107c41] mt-0.5" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function ComptabiliteBanquesPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-500 font-sans">Chargement des opérations bancaires...</div>}>
      <ComptabiliteBanquesContent />
    </Suspense>
  )
}

