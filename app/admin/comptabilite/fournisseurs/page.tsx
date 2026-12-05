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
import { getSuppliersList, type SupplierRecord } from '@/lib/user-suppliers'
import { useLiveBanks, useLiveCaisses, useLiveAgencies, useLivePaymentModes, mergeStringOptions } from '@/lib/use-live-master-data'

interface BlFournisseur {
  id: string
  blNo: string
  date: string
  totalTtc: number
  dejaRegle: number
  reste: number
  aRegler: number
  selected: boolean
}

const COMPTES_TRESORERIE = [
  '027:ABDELAIH BOUKATCHA',
  '105:SAID KENCHOUR',
  'Attijariwafa Bank (ATW-44)',
  'Banque Populaire (BP-019)',
  'BMCE Bank of Africa',
  'Caisse Centrale (Espèces)',
]

const SEED_BL_FOURNISSEURS: BlFournisseur[] = [
  {
    id: '1',
    blNo: 'BL-F-2026-901',
    date: '08/10/2026',
    totalTtc: 18450.00,
    dejaRegle: 0.00,
    reste: 18450.00,
    aRegler: 18450.00,
    selected: true,
  },
  {
    id: '2',
    blNo: 'BL-F-2026-880',
    date: '05/10/2026',
    totalTtc: 14000.00,
    dejaRegle: 0.00,
    reste: 14000.00,
    aRegler: 0.00,
    selected: false,
  },
]

function ComptabiliteFournisseursContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const modeParam = searchParams.get('mode') || 'reglement'

  // Modes:
  // 1. 'reglement' -> Screenshot 1: RegFournisseur
  // 2. 'remise' -> Screenshot 2: Remise (Fournisseur)

  // Selected Fournisseur
  const [suppliersList, setSuppliersList] = useState<SupplierRecord[]>([])
  const liveBanks = useLiveBanks(true)
  const liveCaisses = useLiveCaisses(true)
  const { salesTournees } = useLiveAgencies()
  const livePaymentModes = useLivePaymentModes()
  const paymentModeOptions = useMemo(
    () => mergeStringOptions(livePaymentModes, ['VIREMENT', 'CHEQUE', 'EFFET', 'ESPECE']),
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

  const [selectedFournisseurCode, setSelectedFournisseurCode] = useState('')

  useEffect(() => {
    const handleSync = () => {
      const list = getSuppliersList()
      setSuppliersList(list)
      setSelectedFournisseurCode((prev) => {
        if (prev) return prev
        const preferred = list.find((f) => f.code === 'Cen_Dan') || list[0]
        return preferred ? preferred.code || preferred.id : ''
      })
    }
    handleSync()
    window.addEventListener('salges_fournisseurs_updated', handleSync)
    window.addEventListener('salges_suppliers_updated', handleSync)
    window.addEventListener('storage', handleSync)
    return () => {
      window.removeEventListener('salges_fournisseurs_updated', handleSync)
      window.removeEventListener('salges_suppliers_updated', handleSync)
      window.removeEventListener('storage', handleSync)
    }
  }, [])

  const fournisseurObj = useMemo(() => {
    return (
      suppliersList.find(
        (f) => (f.code || f.id) === selectedFournisseurCode || f.code === selectedFournisseurCode || f.id === selectedFournisseurCode
      ) ||
      suppliersList[0] || { code: selectedFournisseurCode, nom: selectedFournisseurCode, balance: 0 }
    )
  }, [suppliersList, selectedFournisseurCode])

  // ==========================================
  // STATE SCREENSHOT 1: RegFournisseur
  // ==========================================
  const [regMode, setRegMode] = useState('Virement')
  const [regDate, setRegDate] = useState('2026-10-08')
  const [regEcheance, setRegEcheance] = useState('2026-10-08')
  const [regPiece, setRegPiece] = useState('')
  const [regCompte, setRegCompte] = useState('Banque Populaire (BP-019)')
  const [regMontant, setRegMontant] = useState('0')
  const [imprRecu, setImprRecu] = useState(true)

  // Summary row
  const [aReglerChecked, setAReglerChecked] = useState(false)
  const [blsList, setBlsList] = useState<BlFournisseur[]>(SEED_BL_FOURNISSEURS)

  useEffect(() => {
    let active = true
    fetch('/api/achats', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const docs: any[] = Array.isArray(json?.records)
          ? json.records
          : Array.isArray(json?.achats)
            ? json.achats
            : []
        if (!active || docs.length === 0) return
        const mapped: BlFournisseur[] = docs
          .filter((d) => d && d.docType !== 'AVOIR_FOURN')
          .map((d, idx) => {
            const linesSum = Array.isArray(d.lines)
              ? d.lines.reduce((s: number, l: any) => s + Number(l?.qteTotal || 0) * Number(l?.prixUnitaire || 0), 0)
              : 0
            const tot = Number(d.mntFacture || d.totalTTC || linesSum || 0)
            return {
              id: String(d.id || d.bonReception || idx),
              blNo: String(d.bonReception || d.nFacture || `BL-F-${idx + 1}`),
              date: String(d.dateAchat || '2026-10-30'),
              totalTtc: Number(tot.toFixed(2)),
              dejaRegle: 0,
              reste: Number(tot.toFixed(2)),
              aRegler: idx === 0 ? Number(tot.toFixed(2)) : 0,
              selected: idx === 0,
            }
          })
          .filter((b) => b.totalTtc > 0)
        if (mapped.length > 0) {
          setBlsList([...mapped, ...SEED_BL_FOURNISSEURS])
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const tRegler = useMemo(() => {
    return parseFloat(regMontant) || 0
  }, [regMontant])

  const soldeReglement = useMemo(() => {
    const fEnCours = blsList.filter(b => b.selected).reduce((acc, b) => acc + b.reste, 0)
    return Math.max(0, fEnCours - tRegler)
  }, [blsList, tRegler])

  // ==========================================
  // STATE SCREENSHOT 2: Remise Fournisseur
  // ==========================================
  const [remisePiece, setRemisePiece] = useState('')
  const [remiseDate, setRemiseDate] = useState('2026-10-08')
  const [remiseCompte, setRemiseCompte] = useState('')
  const [remiseMontant, setRemiseMontant] = useState('')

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
            { id: 'fourn_reg', label: '🏭 Règlement Fourn.', href: '/admin/comptabilite/fournisseurs?mode=reglement', active: modeParam !== 'remise' },
            { id: 'fourn_rem', label: '🏷️ Remise Fourn.', href: '/admin/comptabilite/fournisseurs?mode=remise', active: modeParam === 'remise' },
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
  // SCREENSHOT 2: REMISE FOURNISSEUR (mode === 'remise')
  // =========================================================================
  if (modeParam === 'remise') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none items-center justify-center">
        <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-3xl">
          <WindowTitleBar title="Remise" />

          <div className="p-6 flex flex-col gap-4">
            {/* Fournisseur */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Fournisseur :</span>
              <select
                value={selectedFournisseurCode}
                onChange={e => setSelectedFournisseurCode(e.target.value)}
                className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              >
                {selectedFournisseurCode && !suppliersList.some(f => (f.code || f.id) === selectedFournisseurCode) && (
                  <option value={selectedFournisseurCode}>⚠️ {selectedFournisseurCode} (Archivé)</option>
                )}
                {suppliersList.map(f => (
                  <option key={f.id || f.code} value={f.code || f.id}>{f.nom || f.name}</option>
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
                  toast.success(`Remise fournisseur pour ${fournisseurObj.nom} comptabilisée avec succès`)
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
  // SCREENSHOT 1: REG FOURNISSEUR (mode === 'reglement')
  // =========================================================================
  return (
    <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none overflow-hidden">
      <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col flex-1">
        <WindowTitleBar title="RegFournisseur" />

        <div className="p-3 flex flex-col flex-1 gap-2 overflow-auto">
          {/* Header Form Layout */}
          <div className="flex items-start justify-between gap-6">
            <div className="flex flex-col gap-2 flex-1 max-w-2xl">
              {/* Fournisseurs */}
              <div className="flex items-center">
                <span className="text-[11px] text-slate-800 font-medium w-36">Fournisseurs :</span>
                <select
                  value={selectedFournisseurCode}
                  onChange={e => setSelectedFournisseurCode(e.target.value)}
                  className="h-6 w-80 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                >
                  {selectedFournisseurCode && !suppliersList.some(f => (f.code || f.id) === selectedFournisseurCode) && (
                    <option value={selectedFournisseurCode}>⚠️ {selectedFournisseurCode} (Archivé)</option>
                  )}
                  {suppliersList.map(f => (
                    <option key={f.id || f.code} value={f.code || f.id}>{f.nom || f.name}</option>
                  ))}
                </select>
              </div>

              {/* Mode de Paiment & Solde Globale */}
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <span className="text-[11px] text-slate-800 font-medium w-36">Mode de Paiment :</span>
                  <select
                    value={regMode}
                    onChange={e => setRegMode(e.target.value)}
                    className="h-6 w-72 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                  >
                    {paymentModeOptions.map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                    {regMode && !paymentModeOptions.includes(regMode) && (
                      <option value={regMode}>{regMode}</option>
                    )}
                  </select>
                  <Link href="/admin/finance/operations-bancaires?tab=modes" className="text-[10px] font-semibold text-sky-700 hover:underline ml-1">Gérer ↗</Link>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-800 font-medium">Solde Globale :</span>
                  <input
                    readOnly
                    value={formatAmount(((fournisseurObj as any).solde ?? (fournisseurObj as any).balance ?? (fournisseurObj as any).soldeInitial ?? 0))}
                    className="h-6 w-44 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold text-red-700"
                  />
                </div>
              </div>

              {/* Date */}
              <div className="flex items-center">
                <span className="text-[11px] text-slate-800 font-medium w-36">Date :</span>
                <input
                  type="date"
                  value={regDate}
                  onChange={e => setRegDate(e.target.value)}
                  className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                />
              </div>

              {/* Echeance */}
              <div className="flex items-center">
                <span className="text-[11px] text-slate-800 font-medium w-36">Echeance :</span>
                <input
                  type="date"
                  value={regEcheance}
                  onChange={e => setRegEcheance(e.target.value)}
                  className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                />
              </div>

              {/* N Piece/Rem */}
              <div className="flex items-center">
                <span className="text-[11px] text-slate-800 font-medium w-36">N Piece/Rem :</span>
                <input
                  type="text"
                  value={regPiece}
                  onChange={e => setRegPiece(e.target.value)}
                  className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
                />
              </div>

              {/* Compte tresorerie */}
              <div className="flex items-center">
                <span className="text-[11px] text-slate-800 font-medium w-36">Compte tresorerie :</span>
                <select
                  value={regCompte}
                  onChange={e => setRegCompte(e.target.value)}
                  className="h-6 w-80 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                >
                  {comptesTresorerieOptions.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              {/* Montant */}
              <div className="flex items-center">
                <span className="text-[11px] text-slate-800 font-medium w-36">Montant :</span>
                <input
                  type="number"
                  value={regMontant}
                  onChange={e => setRegMontant(e.target.value)}
                  className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold"
                />
              </div>
            </div>

            {/* Right Side: Impr Reçu & Comptabiliser */}
            <div className="flex flex-col items-center gap-3 pt-6 pr-6">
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
                onClick={() => {
                  toast.success(`Règlement pour le fournisseur ${fournisseurObj.nom} comptabilisé avec succès`)
                  if (imprRecu) {
                    window.print()
                  }
                }}
                className="h-10 px-14 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-xs font-semibold text-slate-800 shadow-2xs cursor-pointer"
              >
                Comptabiliser
              </button>
            </div>
          </div>

          {/* Summary Row: ARegler, T.Regler, Solde Reglement */}
          <div className="flex items-center gap-8 pt-2 border-t border-[#7fa2c4]/40 mt-1">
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

          {/* Bottom Table Area (Pending Supplier BLs) */}
          <div className="flex-1 bg-white border border-[#7fa2c4] rounded-xs overflow-auto min-h-[160px] mt-1">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead className="bg-[#f0f4f8] border-b border-[#7fa2c4] text-slate-700 sticky top-0 font-medium">
                <tr>
                  <th className="p-1 border-r border-[#7fa2c4] text-center w-10">Sel.</th>
                  <th className="p-1 border-r border-[#7fa2c4] w-32">N° BL Fournisseur</th>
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
          </div>
        </div>
      </div>
    </div>
  )
}

export default function ComptabiliteFournisseursPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-500 font-sans">Chargement de la comptabilité fournisseurs...</div>}>
      <ComptabiliteFournisseursContent />
    </Suspense>
  )
}

