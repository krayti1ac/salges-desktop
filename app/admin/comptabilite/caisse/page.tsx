'use client'

import React, { useState, useEffect, useCallback, useMemo, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  RotateCcw,
  Wallet,
  ArrowRightLeft,
  DollarSign,
  FileText,
  Building,
  Check,
  Loader2,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import {
  useLiveCaisses,
  useLiveCharges,
  useLiveBanks,
  useLiveClients,
  useLiveSuppliers,
  mergeStringOptions,
} from '@/lib/use-live-master-data'
import {
  getCaisseFormData,
  createIntercaisseTransfer,
  createCaisseRegularisation,
  createCaisseCharge,
  createSoldeDepart,
} from '@/lib/actions/treasury'

interface CaisseItem {
  id: string
  code: string
  name: string
  balance: number
}

function CaisseOperationsContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const modeParam = searchParams.get('mode') || 'transfer'

  // Master Data
  const liveCaisses = useLiveCaisses(true)
  const liveCharges = useLiveCharges(true)
  const liveBanks = useLiveBanks(true)
  const liveClients = useLiveClients(true)
  const liveSuppliers = useLiveSuppliers(true)
  const [caisses, setCaisses] = useState<CaisseItem[]>([])
  const [chargesList, setChargesList] = useState<string[]>([])
  const [loadingInitial, setLoadingInitial] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const effectiveCaisses = useMemo<CaisseItem[]>(() => {
    const map = new Map<string, CaisseItem>()
    for (const c of caisses) {
      map.set(c.id, c)
    }
    for (const c of liveCaisses) {
      if (!map.has(c.id)) {
        map.set(c.id, {
          id: c.id,
          code: c.codeCompte || c.id,
          name: c.nom,
          balance: Number(c.soldeInitial || 0),
        })
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      (a.name || a.code || '').localeCompare(b.name || b.code || '', undefined, { sensitivity: 'base' })
    )
  }, [caisses, liveCaisses])

  const effectiveCharges = useMemo(() => {
    const fromLive = liveCharges.map((ch) =>
      ch.compte && !ch.nom.startsWith(ch.compte) ? `${ch.compte} ${ch.nom}` : ch.nom
    )
    return mergeStringOptions(chargesList, fromLive)
  }, [chargesList, liveCharges])

  // Screenshot 1: Transfer_intercaisse
  const [trfAutresAgences, setTrfAutresAgences] = useState(true)
  const [trfDate, setTrfDate] = useState(() => new Date().toISOString().split('T')[0])
  const [trfCaisseDebiter, setTrfCaisseDebiter] = useState('Caisse Principale (Siège)')
  const [trfCaisseCrediter, setTrfCaisseCrediter] = useState('')
  const [trfPiece, setTrfPiece] = useState('')
  const [trfMontant, setTrfMontant] = useState('')
  const [trfAfficher, setTrfAfficher] = useState(true)

  // Screenshot 2: RegularisationCaisse
  const [regCaisse, setRegCaisse] = useState('Caisse Principale (Siège)')
  const [regType, setRegType] = useState<'Manque' | 'Ajout'>('Manque')
  const [regDate, setRegDate] = useState(() => new Date().toISOString().split('T')[0])
  const [regPiece, setRegPiece] = useState('')
  const [regCompte, setRegCompte] = useState('470000 Ecarts de conversion - passif')
  const [regMontant, setRegMontant] = useState('')

  // Screenshot 3: SaaisieCharge
  const [chgType, setChgType] = useState('6131 Carburant & Lubrifiants')
  const [chgCaisse, setChgCaisse] = useState('Caisse Principale (Siège)')
  const [chgDate, setChgDate] = useState(() => new Date().toISOString().split('T')[0])
  const [chgPiece, setChgPiece] = useState('')
  const [chgMontant, setChgMontant] = useState('')
  const [chgImprRecu, setChgImprRecu] = useState(true)

  // Screenshot 4: MVM_Depart
  const [depType, setDepType] = useState('Caisse')
  const [depCompte, setDepCompte] = useState('Caisse Principale (Siège)')
  const [depDate, setDepDate] = useState(() => new Date().toISOString().split('T')[0])
  const [depPiece, setDepPiece] = useState('')
  const [depMontant, setDepMontant] = useState('')

  const soldeDepartCompteOptions = useMemo<{ id: string; label: string }[]>(() => {
    if (depType === 'Banque') {
      return liveBanks.map((b) => ({
        id: b.id || b.nom,
        label: `${b.nom}${b.rib ? ` (${b.rib})` : ''}`,
      }))
    }
    if (depType === 'Client') {
      return liveClients.map((c) => ({
        id: c.id || c.code,
        label: `${c.code}: ${c.nom}`,
      }))
    }
    if (depType === 'Fournisseur') {
      return liveSuppliers.map((s) => ({
        id: s.id || s.code,
        label: `${s.code}: ${s.nom || s.name}`,
      }))
    }
    return effectiveCaisses.map((c) => ({
      id: c.id,
      label: `${c.name} (${formatAmount(c.balance)} DH)`,
    }))
  }, [depType, liveBanks, liveClients, liveSuppliers, effectiveCaisses])

  // Charger les données de référence
  const loadMaster = useCallback(async () => {
    try {
      setLoadingInitial(true)
      const data = await getCaisseFormData()
      const sortedCaisses = [...data.caisses].sort((a, b) => (a.name || a.code || '').localeCompare(b.name || b.code || '', undefined, { sensitivity: 'base' }))
      const sortedCharges = [...data.chargeCategories].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
      setCaisses(sortedCaisses)
      setChargesList(sortedCharges)
      if (sortedCaisses.length > 1) {
        setTrfCaisseCrediter(sortedCaisses[1].id)
      }
    } catch (err) {
      console.error('loadMaster error:', err)
      toast.error('Erreur lors du chargement des caisses')
    } finally {
      setLoadingInitial(false)
    }
  }, [])

  useEffect(() => {
    loadMaster()
  }, [loadMaster])

  // Submit 1: Transfert Intercaisse
  const handleTransferSubmit = async () => {
    const val = Number(trfMontant)
    if (!val || val <= 0) {
      toast.error('Veuillez saisir un montant valide pour le transfert')
      return
    }
    if (!trfCaisseDebiter || !trfCaisseCrediter) {
      toast.error('Veuillez sélectionner les caisses source et destination')
      return
    }
    if (trfCaisseDebiter === trfCaisseCrediter) {
      toast.error('La caisse source et la caisse destination doivent être distinctes')
      return
    }

    try {
      setSubmitting(true)
      const res = await createIntercaisseTransfer({
        fromCaisse: trfCaisseDebiter,
        toCaisse: trfCaisseCrediter,
        date: trfDate,
        amount: val,
        pieceNumber: trfPiece,
      })

      if (res.success) {
        toast.success(`Transfert intercaisse de ${formatAmount(val)} DH comptabilisé avec succès !`)
        setTrfMontant('')
        setTrfPiece('')
        loadMaster()
      } else {
        toast.error(res.error || 'Erreur lors du transfert')
      }
    } catch (err) {
      console.error('handleTransferSubmit error:', err)
      toast.error('Une erreur inattendue est survenue')
    } finally {
      setSubmitting(false)
    }
  }

  // Submit 2: Régularisation
  const handleRegularisationSubmit = async () => {
    const val = Number(regMontant)
    if (!val || val <= 0) {
      toast.error('Veuillez saisir un montant valide pour la régularisation')
      return
    }
    if (!regCaisse) {
      toast.error('Veuillez sélectionner une caisse')
      return
    }

    try {
      setSubmitting(true)
      const res = await createCaisseRegularisation({
        caisseId: regCaisse,
        type: regType,
        date: regDate,
        amount: val,
        pieceNumber: regPiece,
        compte: regCompte,
      })

      if (res.success) {
        toast.success(`Régularisation de caisse (${regType}: ${formatAmount(val)} DH) comptabilisée avec succès !`)
        setRegMontant('')
        setRegPiece('')
        loadMaster()
      } else {
        toast.error(res.error || 'Erreur lors de la régularisation')
      }
    } catch (err) {
      console.error('handleRegularisationSubmit error:', err)
      toast.error('Une erreur inattendue est survenue')
    } finally {
      setSubmitting(false)
    }
  }

  // Submit 3: Charge / Décaissement
  const handleChargeSubmit = async () => {
    const val = Number(chgMontant)
    if (!val || val <= 0) {
      toast.error('Veuillez saisir un montant valide pour la charge')
      return
    }
    if (!chgCaisse) {
      toast.error('Veuillez sélectionner une caisse')
      return
    }

    try {
      setSubmitting(true)
      const res = await createCaisseCharge({
        caisseId: chgCaisse,
        typeCharge: chgType,
        date: chgDate,
        amount: val,
        pieceNumber: chgPiece,
      })

      if (res.success) {
        toast.success(`Charge de ${formatAmount(val)} DH comptabilisée avec succès !`)
        if (chgImprRecu) {
          window.print()
        }
        setChgMontant('')
        setChgPiece('')
        loadMaster()
      } else {
        toast.error(res.error || 'Erreur lors de l\'enregistrement')
      }
    } catch (err) {
      console.error('handleChargeSubmit error:', err)
      toast.error('Une erreur inattendue est survenue')
    } finally {
      setSubmitting(false)
    }
  }

  // Submit 4: Solde Départ
  const handleSoldeDepartSubmit = async () => {
    const val = Number(depMontant)
    if (isNaN(val) || val < 0) {
      toast.error('Veuillez saisir un montant de départ valide')
      return
    }

    try {
      setSubmitting(true)
      const res = await createSoldeDepart({
        caisseId: depCompte,
        date: depDate,
        amount: val,
        pieceNumber: depPiece,
      })

      if (res.success) {
        toast.success(`Solde de départ de ${formatAmount(val)} DH comptabilisé avec succès !`)
        setDepMontant('')
        setDepPiece('')
        loadMaster()
      } else {
        toast.error(res.error || 'Erreur lors de l\'enregistrement')
      }
    } catch (err) {
      console.error('handleSoldeDepartSubmit error:', err)
      toast.error('Une erreur inattendue est survenue')
    } finally {
      setSubmitting(false)
    }
  }

  // Windows Title Bar with Unified Trésorerie, Caisses & MVM Switcher
  const WindowTitleBar = ({ title }: { title: string }) => (
    <div className="bg-white border-b border-slate-300 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 select-none">
      <div className="flex items-center gap-2 flex-wrap">
        <span data-legacy-window-bar="true" className="text-xs font-black text-slate-800">
          SALGES — Trésorerie &amp; Caisses ({title})
        </span>
        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded border border-slate-300 flex-wrap">
          {[
            { id: 'transfer', label: '🔄 Transfert Intercaisse', href: '/admin/comptabilite/caisse?mode=transfer', active: modeParam === 'transfer' },
            { id: 'regularisation', label: '⚖️ Régularisation Caisse', href: '/admin/comptabilite/caisse?mode=regularisation', active: modeParam === 'regularisation' },
            { id: 'charges', label: '💸 Charges & Dépenses', href: '/admin/comptabilite/caisse?mode=charges', active: modeParam === 'charges' },
            { id: 'solde-depart', label: '🏁 Solde Départ', href: '/admin/comptabilite/caisse?mode=solde-depart', active: modeParam === 'solde-depart' },
          ].map(tab => (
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
        <button type="button" onClick={() => toast.info('Fenêtre réduite')} className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-100 flex items-center justify-center text-[10px] cursor-pointer">_</button>
        <button type="button" onClick={() => toast.info('Affichage plein écran')} className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-100 flex items-center justify-center text-[10px] cursor-pointer">□</button>
        <button type="button" onClick={() => router.push('/admin')} className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[10px]">✕</button>
      </div>
    </div>
  )

  // =========================================================================
  // SCREENSHOT 1: TRANSFER INTERCAISSE (mode === 'transfer')
  // =========================================================================
  if (modeParam === 'transfer') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none items-center justify-center">
        <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-4xl">
          <WindowTitleBar title="Transfer_intercaisse" />

          <div className="p-6 flex flex-col gap-3.5">
            {/* Checkbox Caisses Autres Agences */}
            <div className="flex justify-center pb-1">
              <label className="flex items-center gap-1.5 text-xs text-slate-800 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={trfAutresAgences}
                  onChange={e => setTrfAutresAgences(e.target.checked)}
                  className="rounded-xs"
                />
                <span>Caisses Autres Agences</span>
              </label>
            </div>

            {/* Date */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-40 text-right pr-4">Date :</span>
              <input
                type="date"
                value={trfDate}
                onChange={e => setTrfDate(e.target.value)}
                className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
              />
            </div>

            {/* Caisse a Debiter (-) */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-40 text-right pr-4">Caisse a Debiter (-) :</span>
              <div className="flex items-center gap-2 flex-1">
                <select
                  value={trfCaisseDebiter}
                  onChange={e => setTrfCaisseDebiter(e.target.value)}
                  className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                >
                  {effectiveCaisses.map(c => (
                    <option key={c.id} value={c.id}>{c.name} ({formatAmount(c.balance)} DH)</option>
                  ))}
                </select>
                <span className="text-slate-600 font-bold">#</span>
              </div>
            </div>

            {/* Caisse a Crediter (+) */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-40 text-right pr-4">Caisse a Crediter (+) :</span>
              <div className="flex items-center gap-2 flex-1">
                <select
                  value={trfCaisseCrediter}
                  onChange={e => setTrfCaisseCrediter(e.target.value)}
                  className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                >
                  <option value="">-- Choisir Caisse --</option>
                  {effectiveCaisses.map(c => (
                    <option key={c.id} value={c.id}>{c.name} ({formatAmount(c.balance)} DH)</option>
                  ))}
                </select>
                <span className="text-slate-600 font-bold">#</span>
              </div>
            </div>

            {/* N Piece */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-40 text-right pr-4">N° Piece :</span>
              <input
                type="text"
                value={trfPiece}
                onChange={e => setTrfPiece(e.target.value)}
                placeholder="Ex: TRF-001"
                className="h-6 w-52 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
              />
            </div>

            {/* Montant + Afficher checkbox */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-40 text-right pr-4">Montant :</span>
              <div className="flex items-center gap-4">
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={trfMontant}
                  onChange={e => setTrfMontant(e.target.value)}
                  placeholder="0.00"
                  className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold text-sky-800"
                />
                <label className="flex items-center gap-1.5 text-xs text-slate-800 font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={trfAfficher}
                    onChange={e => setTrfAfficher(e.target.checked)}
                    className="rounded-xs"
                  />
                  <span>Afficher</span>
                </label>
              </div>
            </div>

            {/* Button Comptabiliser */}
            <div className="flex justify-center pt-4 pb-2">
              <button
                type="button"
                onClick={handleTransferSubmit}
                disabled={submitting}
                className="h-10 px-20 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-xs font-semibold text-slate-800 shadow-2xs cursor-pointer flex items-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin text-sky-600" />}
                <span>Comptabiliser</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // =========================================================================
  // SCREENSHOT 2: REGULARISATION CAISSE (mode === 'regularisation')
  // =========================================================================
  if (modeParam === 'regularisation') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none items-center justify-center">
        <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-4xl">
          <WindowTitleBar title="RegularisationCaisse" />

          <div className="p-4 flex flex-col gap-3">
            {/* Groupbox Caisses */}
            <fieldset className="border border-[#7fa2c4] rounded-xs p-3 bg-transparent">
              <legend className="text-[11px] font-semibold text-slate-800 px-1">Caisses</legend>
              <div className="flex items-center">
                <span className="text-[11px] text-slate-800 font-medium w-24 text-right pr-4">Caisse :</span>
                <select
                  value={regCaisse}
                  onChange={e => setRegCaisse(e.target.value)}
                  className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
                >
                  {effectiveCaisses.map(c => (
                    <option key={c.id} value={c.id}>{c.name} ({formatAmount(c.balance)} DH)</option>
                  ))}
                </select>
              </div>
            </fieldset>

            {/* Radio Selection: Manque vs Ajout */}
            <div className="border border-[#7fa2c4] rounded-xs p-2.5 bg-transparent flex items-center justify-center gap-16">
              <label className="flex items-center gap-2 text-xs text-slate-800 font-medium cursor-pointer">
                <input
                  type="radio"
                  name="regType"
                  value="Manque"
                  checked={regType === 'Manque'}
                  onChange={() => setRegType('Manque')}
                />
                <span className="font-bold text-red-700">Manque (-)</span>
              </label>

              <label className="flex items-center gap-2 text-xs text-slate-800 font-medium cursor-pointer">
                <input
                  type="radio"
                  name="regType"
                  value="Ajout"
                  checked={regType === 'Ajout'}
                  onChange={() => setRegType('Ajout')}
                />
                <span className="font-bold text-emerald-700">Ajout (+)</span>
              </label>
            </div>

            {/* Groupbox Details */}
            <fieldset className="border border-[#7fa2c4] rounded-xs p-3 bg-transparent flex flex-col gap-2.5">
              <legend className="text-[11px] font-semibold text-slate-800 px-1">Details</legend>

              <div className="flex items-center">
                <span className="text-[11px] text-slate-800 font-medium w-24 text-right pr-4">Date :</span>
                <input
                  type="date"
                  value={regDate}
                  onChange={e => setRegDate(e.target.value)}
                  className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
                />
              </div>

              <div className="flex items-center">
                <span className="text-[11px] text-slate-800 font-medium w-24 text-right pr-4">N° Piece :</span>
                <input
                  type="text"
                  value={regPiece}
                  onChange={e => setRegPiece(e.target.value)}
                  placeholder="Ex: REG-01"
                  className="h-6 w-52 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
                />
              </div>

              <div className="flex items-center">
                <span className="text-[11px] text-slate-800 font-medium w-24 text-right pr-4">Compte :</span>
                <input
                  type="text"
                  value={regCompte}
                  onChange={e => setRegCompte(e.target.value)}
                  className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
                />
              </div>

              <div className="flex items-center">
                <span className="text-[11px] text-slate-800 font-medium w-24 text-right pr-4">Montant :</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={regMontant}
                  onChange={e => setRegMontant(e.target.value)}
                  placeholder="0.00"
                  className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold text-sky-800"
                />
              </div>
            </fieldset>

            {/* Button Comptabiliser */}
            <div className="flex justify-center pt-2 pb-1">
              <button
                type="button"
                onClick={handleRegularisationSubmit}
                disabled={submitting}
                className="h-10 px-20 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-xs font-semibold text-slate-800 shadow-2xs cursor-pointer flex items-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin text-sky-600" />}
                <span>Comptabiliser</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // =========================================================================
  // SCREENSHOT 3: SAISIE CHARGE (mode === 'charges')
  // =========================================================================
  if (modeParam === 'charges') {
    return (
      <div className="flex flex-col h-full bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none items-center justify-center">
        <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-4xl">
          <WindowTitleBar title="SaaisieCharge" />

          <div className="p-6 flex flex-col gap-3.5">
            {/* Charges */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Charges :</span>
              <select
                value={chgType}
                onChange={e => setChgType(e.target.value)}
                className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              >
                {effectiveCharges.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
                {chgType && !effectiveCharges.includes(chgType) && (
                  <option value={chgType}>{chgType} (Archivé)</option>
                )}
              </select>
              <Link
                href="/admin/finance/charges"
                className="text-[10px] font-semibold text-sky-700 hover:underline whitespace-nowrap"
                title="Gérer le référentiel des charges"
              >
                Gérer ↗
              </Link>
            </div>

            {/* Caisses */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Caisses :</span>
              <select
                value={chgCaisse}
                onChange={e => setChgCaisse(e.target.value)}
                className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
              >
                {effectiveCaisses.map(c => (
                  <option key={c.id} value={c.id}>{c.name} ({formatAmount(c.balance)} DH)</option>
                ))}
              </select>
              <Link
                href="/admin/finance/caisses"
                className="text-[10px] font-semibold text-sky-700 hover:underline whitespace-nowrap"
                title="Gérer les caisses"
              >
                Gérer ↗
              </Link>
            </div>

            {/* Date */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Date :</span>
              <input
                type="date"
                value={chgDate}
                onChange={e => setChgDate(e.target.value)}
                className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
              />
            </div>

            {/* N Piece */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">N° Piece :</span>
              <input
                type="text"
                value={chgPiece}
                onChange={e => setChgPiece(e.target.value)}
                placeholder="Ex: CHG-2026-01"
                className="h-6 w-52 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
              />
            </div>

            {/* Montant */}
            <div className="flex items-center">
              <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Montant :</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={chgMontant}
                onChange={e => setChgMontant(e.target.value)}
                placeholder="0.00"
                className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold text-sky-800"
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
                onClick={handleChargeSubmit}
                disabled={submitting}
                className="h-10 px-20 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-xs font-semibold text-slate-800 shadow-2xs cursor-pointer flex items-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin text-sky-600" />}
                <span>Comptabiliser</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // =========================================================================
  // SCREENSHOT 4: SOLDE DEPART (mode === 'solde-depart')
  // =========================================================================
  return (
    <div className="flex flex-col h-full flex-1 min-h-0 bg-[#9ab5ce] p-2 text-slate-800 text-xs font-sans select-none items-center justify-center overflow-y-auto">
      <div className="bg-[#b4cbe0] border border-[#7fa2c4] rounded-sm shadow-md overflow-hidden flex flex-col w-full max-w-4xl">
        <WindowTitleBar title="MVM_Depart" />

        <div className="p-6 flex flex-col gap-3.5">
          {/* Type */}
          <div className="flex items-center">
            <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Type :</span>
            <select
              value={depType}
              onChange={e => {
                const nextType = e.target.value
                setDepType(nextType)
                if (nextType === 'Banque') setDepCompte(liveBanks[0]?.id || liveBanks[0]?.nom || '')
                else if (nextType === 'Client') setDepCompte(liveClients[0]?.id || liveClients[0]?.code || '')
                else if (nextType === 'Fournisseur') setDepCompte(liveSuppliers[0]?.id || liveSuppliers[0]?.code || '')
                else setDepCompte(effectiveCaisses[0]?.id || 'Caisse Principale (Siège)')
              }}
              className="h-6 w-80 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
            >
              <option value="Caisse">Caisse</option>
              <option value="Banque">Banque</option>
              <option value="Client">Client</option>
              <option value="Fournisseur">Fournisseur</option>
            </select>
          </div>

          {/* Compte */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Compte :</span>
            <select
              value={depCompte}
              onChange={e => setDepCompte(e.target.value)}
              className="h-6 flex-1 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
            >
              {soldeDepartCompteOptions.map(opt => (
                <option key={opt.id} value={opt.id}>{opt.label}</option>
              ))}
            </select>
            <Link
              href={
                depType === 'Banque'
                  ? '/admin/finance/banques'
                  : depType === 'Client'
                  ? '/admin/clients'
                  : depType === 'Fournisseur'
                  ? '/admin/achats/facturation'
                  : '/admin/finance/caisses'
              }
              className="text-[10px] font-semibold text-sky-700 hover:underline whitespace-nowrap"
            >
              Gérer ↗
            </Link>
          </div>

          {/* Date */}
          <div className="flex items-center">
            <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Date :</span>
            <input
              type="date"
              value={depDate}
              onChange={e => setDepDate(e.target.value)}
              className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
            />
          </div>

          {/* N Piece/Rem */}
          <div className="flex items-center">
            <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">N° Piece/Rem :</span>
            <input
              type="text"
              value={depPiece}
              onChange={e => setDepPiece(e.target.value)}
              placeholder="Ex: DEP-001"
              className="h-6 w-52 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono"
            />
          </div>

          {/* Montant */}
          <div className="flex items-center">
            <span className="text-[11px] text-slate-800 font-medium w-36 text-right pr-4">Montant :</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={depMontant}
              onChange={e => setDepMontant(e.target.value)}
              placeholder="0.00"
              className="h-6 w-48 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-mono font-bold text-sky-800"
            />
          </div>

          {/* Button Comptabiliser */}
          <div className="flex justify-center pt-4 pb-2">
            <button
              type="button"
              onClick={handleSoldeDepartSubmit}
              disabled={submitting}
              className="h-10 px-20 bg-white hover:bg-slate-50 border border-[#7fa2c4] rounded-xs text-xs font-semibold text-slate-800 shadow-2xs cursor-pointer flex items-center gap-2"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin text-sky-600" />}
              <span>Comptabiliser</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function CaisseOperationsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-500 font-sans">Chargement des opérations de caisse...</div>}>
      <CaisseOperationsContent />
    </Suspense>
  )
}
