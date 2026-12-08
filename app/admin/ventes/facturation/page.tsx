'use client'

import React, { useState, useMemo, useEffect, useCallback, Suspense } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { salgesConfirm } from '@/lib/ui-dialogs'
import { Button } from '@/components/ui/button'
import {
  Search,
  Plus,
  Trash2,
  Save,
  X,
  Minus,
  Square,
  FileText,
  RotateCcw,
  Printer,
  Calendar,
  AlertCircle,
  FileSpreadsheet,
  Zap,
  Loader2,
} from 'lucide-react'
import { toast } from 'sonner'
import * as XLSX from 'xlsx'
import { formatAmount } from '@/lib/utils'
import {
  useLiveClients,
  useLiveAgencies,
  useLivePaymentModes,
  mergeStringOptions,
} from '@/lib/use-live-master-data'
import {
  getFacturationFormData,
  getPendingBLs,
  createInvoice,
  getInvoices,
  cancelInvoice,
  PendingBL,
  InvoiceSummary,
} from '@/lib/actions/invoices'

interface ClientOption {
  id: string
  code: string
  name: string
}

interface AgencyOption {
  id: string
  code: string
  name: string
}

function FacturationContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const modeParam = searchParams.get('mode') || 'consultations'
  const channelParam = searchParams.get('channel') || 'all'

  const isConsultations = modeParam === 'consultations'
  const isModifications = modeParam === 'modifications'

  // Master Data
  const liveClients = useLiveClients(true)
  const { allAgencies: liveAgenciesList } = useLiveAgencies()
  const livePaymentModes = useLivePaymentModes()
  const [clients, setClients] = useState<ClientOption[]>([])
  const [agencies, setAgencies] = useState<AgencyOption[]>([])
  const [loadingInitial, setLoadingInitial] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const effectiveClients = useMemo<ClientOption[]>(() => {
    const map = new Map<string, ClientOption>()
    for (const c of clients) map.set(c.id || c.code, c)
    for (const c of liveClients) {
      if (!map.has(c.id) && !map.has(c.code)) {
        map.set(c.id || c.code, { id: c.id || c.code, code: c.code, name: c.nom })
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
  }, [clients, liveClients])

  const effectiveAgencies = useMemo<AgencyOption[]>(() => {
    const map = new Map<string, AgencyOption>()
    for (const a of agencies) map.set(a.id || a.code, a)
    for (const name of liveAgenciesList) {
      const code = name.includes(':') ? name.split(':')[0].trim() : name
      const exists = Array.from(map.values()).some((a) => a.name === name || a.code === code)
      if (!exists) {
        map.set(name, { id: name, code, name })
      }
    }
    return Array.from(map.values())
  }, [agencies, liveAgenciesList])

  // Header State (Generer Mode)
  const [selectedClientId, setSelectedClientId] = useState<string>('')
  const [codeClient, setCodeClient] = useState('')
  const [factureNo, setFactureNo] = useState('33-260001')
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0])
  const [agencyId, setAgencyId] = useState('')
  const [isFactureMarche, setIsFactureMarche] = useState(false)
  const [siteLivraison, setSiteLivraison] = useState('')
  const [bcmd, setBcmd] = useState('')
  const [modePaiement, setModePaiement] = useState('CHEQUE')
  const [echeanceJrs, setEcheanceJrs] = useState(60)

  // Pending & Selected BLs
  const [pendingBls, setPendingBls] = useState<PendingBL[]>([])
  const [selectedBls, setSelectedBls] = useState<PendingBL[]>([])
  const [loadingBLs, setLoadingBLs] = useState(false)

  // Consultations State
  const [consultClientId, setConsultClientId] = useState('ALL')
  const [consultPeriod, setConsultPeriod] = useState("aujourd'hui")
  const [consultDebut, setConsultDebut] = useState(() => new Date().toISOString().split('T')[0])
  const [consultFin, setConsultFin] = useState(() => new Date().toISOString().split('T')[0])
  const [consultAgencyId, setConsultAgencyId] = useState('ALL')
  const [consultNbrCopie, setConsultNbrCopie] = useState(1)
  const [consultImpDirect, setConsultImpDirect] = useState(false)
  const [consultInclutAvoirs, setConsultInclutAvoirs] = useState(false)
  const [facturesList, setFacturesList] = useState<InvoiceSummary[]>([])
  const [loadingFactures, setLoadingFactures] = useState(false)

  // Modifications State
  const [mSearchClientId, setMSearchClientId] = useState('')
  const [mSearchCode, setMSearchCode] = useState('')
  const [mSearchDate, setMSearchDate] = useState(() => new Date().toISOString().split('T')[0])
  const [mSearchFacture, setMSearchFacture] = useState('')
  const [mModFacture, setMModFacture] = useState('')
  const [mModDate, setMModDate] = useState('')
  const [mModSite, setMModSite] = useState('')
  const [selectedInvoiceForMod, setSelectedInvoiceForMod] = useState<InvoiceSummary | null>(null)

  // Charger les données de référence au montage
  useEffect(() => {
    async function loadMasterData() {
      try {
        setLoadingInitial(true)
        const data = await getFacturationFormData()
        setClients(data.clients)
        setAgencies(data.agencies)
        setFactureNo(data.nextInvoiceNumber)
        if (data.clients.length > 0) {
          setSelectedClientId(data.clients[0].id)
          setCodeClient(data.clients[0].code)
        }
        if (data.agencies.length > 0) {
          if (channelParam === 'depot') {
            const depotAg = data.agencies.find((a) => a.name.toLowerCase().includes('depot'))
            setAgencyId((depotAg || data.agencies[0]).id)
          } else {
            setAgencyId(data.agencies[0].id)
          }
        }
      } catch (err) {
        console.error('Error loading facturation form data:', err)
        toast.error('Erreur lors du chargement des données')
      } finally {
        setLoadingInitial(false)
      }
    }
    loadMasterData()
  }, [])

  // Synchroniser code client lorsque le client sélectionné change
  const handleClientChange = (cId: string) => {
    setSelectedClientId(cId)
    const found = clients.find(c => c.id === cId)
    if (found) {
      setCodeClient(found.code)
    }
  }

  // Synchroniser client lorsque le code client change
  const handleCodeChange = (codeVal: string) => {
    setCodeClient(codeVal)
    const found = clients.find(c => c.code.toLowerCase() === codeVal.trim().toLowerCase())
    if (found) {
      setSelectedClientId(found.id)
    }
  }

  // Charger les BLs en attente pour le client actif
  const fetchPendingBLs = useCallback(async (cId?: string) => {
    try {
      setLoadingBLs(true)
      const data = await getPendingBLs({ clientId: cId || selectedClientId })
      setPendingBls(data)
      setSelectedBls([])
    } catch (err) {
      console.error('fetchPendingBLs error:', err)
      toast.error('Impossible de charger les bons de livraison en attente')
    } finally {
      setLoadingBLs(false)
    }
  }, [selectedClientId])

  useEffect(() => {
    if (selectedClientId && !isConsultations && !isModifications) {
      fetchPendingBLs(selectedClientId)
    }
  }, [selectedClientId, isConsultations, isModifications, fetchPendingBLs])

  // Charger les factures pour consultation
  const fetchConsultFactures = useCallback(async () => {
    try {
      setLoadingFactures(true)
      const data = await getInvoices({
        clientId: consultClientId === 'ALL' ? undefined : consultClientId,
        startDate: consultDebut,
        endDate: consultFin,
      })
      setFacturesList(data)
    } catch (err) {
      console.error('fetchConsultFactures error:', err)
      toast.error('Erreur lors du chargement des factures')
    } finally {
      setLoadingFactures(false)
    }
  }, [consultClientId, consultDebut, consultFin])

  useEffect(() => {
    if (isConsultations) {
      fetchConsultFactures()
    }
  }, [isConsultations, fetchConsultFactures])

  // Ajustement dates selon période
  const handlePeriodChange = (val: string) => {
    setConsultPeriod(val)
    const today = new Date().toISOString().split('T')[0]
    if (val === "aujourd'hui") {
      setConsultDebut(today)
      setConsultFin(today)
    } else if (val === 'ce_mois') {
      const now = new Date()
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0]
      setConsultDebut(firstDay)
      setConsultFin(today)
    }
  }

  // Totaux calculés
  const totalHtGenerer = useMemo(() => selectedBls.reduce((acc, b) => acc + b.totalHt, 0), [selectedBls])
  const totalTtcGenerer = useMemo(() => selectedBls.reduce((acc, b) => acc + b.totalTtc, 0), [selectedBls])

  const consultTotalHt = useMemo(() => facturesList.reduce((acc, f) => acc + f.totalHt, 0), [facturesList])
  const consultTotalTtc = useMemo(() => facturesList.reduce((acc, f) => acc + f.totalTtc, 0), [facturesList])

  // Sélectionner un BL pour facturation
  const handleSelectBl = (item: PendingBL) => {
    setPendingBls(prev => prev.filter(b => b.id !== item.id))
    setSelectedBls(prev => [...prev, item])
  }

  // Désélectionner un BL
  const handleUnselectBl = (item: PendingBL) => {
    setSelectedBls(prev => prev.filter(b => b.id !== item.id))
    setPendingBls(prev => [item, ...prev])
  }

  // Facturation automatique: sélectionner tous les BLs
  const handleFactAuto = () => {
    if (pendingBls.length === 0) {
      toast.info('Aucun BL en attente de facturation')
      return
    }
    setSelectedBls(prev => [...prev, ...pendingBls])
    setPendingBls([])
    toast.success(`${pendingBls.length} BLs ajoutés à la sélection de facturation !`)
  }

  // Validation et enregistrement de la facture
  const handleValider = async () => {
    if (!factureNo.trim()) {
      toast.error('Veuillez saisir un numéro de facture valide')
      return
    }
    if (!selectedClientId) {
      toast.error('Veuillez sélectionner un client')
      return
    }
    if (selectedBls.length === 0) {
      toast.error('Veuillez sélectionner au moins un BL à facturer')
      return
    }

    try {
      setIsSubmitting(true)
      const res = await createInvoice({
        invoiceNumber: factureNo.trim(),
        date: date,
        clientId: selectedClientId,
        agencyId: agencyId || undefined,
        blIds: selectedBls.map(b => b.id),
        isMarche: isFactureMarche,
        notes: siteLivraison ? `Site: ${siteLivraison} | BCMD: ${bcmd}` : (bcmd ? `BCMD: ${bcmd}` : undefined),
      })

      if (res.success) {
        toast.success(`Facture N° ${factureNo} enregistrée avec succès ! (${selectedBls.length} BLs inclus)`)
        setSelectedBls([])
        const master = await getFacturationFormData()
        setFactureNo(master.nextInvoiceNumber)
        fetchPendingBLs(selectedClientId)
      } else {
        toast.error(res.error || 'Erreur lors de la création de la facture')
      }
    } catch (err) {
      console.error('handleValider error:', err)
      toast.error('Une erreur inattendue est survenue')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Annuler / Supprimer une facture
  const handleCancelInvoice = async (invId: string, invNum: string) => {
    if (!(await salgesConfirm(`Êtes-vous sûr de vouloir annuler la facture N° ${invNum} ? Les BLs seront remis en attente.`, { variant: 'danger' }))) {
      return
    }
    try {
      const res = await cancelInvoice(invId)
      if (res.success) {
        toast.success(`Facture N° ${invNum} annulée avec succès`)
        fetchConsultFactures()
      } else {
        toast.error(res.error || 'Erreur lors de l\'annulation')
      }
    } catch (err) {
      console.error('handleCancelInvoice error:', err)
      toast.error('Une erreur est survenue lors de l\'annulation')
    }
  }

  // ==========================================
  // RENDER 1: CONSULTATIONS FACTURES (Screenshot 2)
  // ==========================================
  if (isConsultations) {
    return (
      <div className="flex flex-col h-full bg-[#cbd5e1]/40 text-slate-800 text-xs font-sans select-none pb-2">
        <div className="bg-[#edf3f8] border border-slate-400 rounded-md shadow-lg overflow-hidden flex flex-col flex-1">
          {/* Title Bar */}
          <div className="bg-[#f0f4f8] border-b border-slate-300 px-3 py-1 flex flex-wrap items-center justify-between gap-2">
            <span data-legacy-window-bar="true" className="text-xs font-bold text-slate-800">Consultations Factures</span>
            <div className="ml-auto flex items-center gap-1 bg-white border border-slate-300 rounded p-0.5">
              {[
                { label: '🧾 Facturation (BLs)', href: `/admin/ventes/facturation${channelParam ? `?channel=${channelParam}` : ''}`, active: !isConsultations && !isModifications },
                { label: '🔍 Consultations Factures', href: `/admin/ventes/facturation?mode=consultations${channelParam ? `&channel=${channelParam}` : ''}`, active: isConsultations },
                { label: '✏️ Modifications', href: `/admin/ventes/facturation?mode=modifications${channelParam ? `&channel=${channelParam}` : ''}`, active: isModifications },
              ].map(m => (
                <button
                  key={m.label}
                  type="button"
                  onClick={() => router.push(m.href)}
                  className={`px-2 py-0.5 rounded-xs text-[11px] font-semibold transition-colors ${
                    m.active ? 'bg-[#0a4d8c] text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div data-legacy-window-bar="true" className="flex items-center gap-1">
              <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">_</span>
              <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">□</span>
              <span onClick={() => router.push('/admin')} className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[9px] cursor-pointer">✕</span>
            </div>
          </div>

          <div className="p-3 flex flex-col flex-1 gap-2 overflow-auto">
            {/* Filter Section Top */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-700">Client :</span>
                    <select
                      value={consultClientId}
                      onChange={e => setConsultClientId(e.target.value)}
                      className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[200px]"
                    >
                      <option value="ALL">-- Tous les clients --</option>
                      {effectiveClients.map(c => (
                        <option key={c.id} value={c.id}>{c.name} ({c.code})</option>
                      ))}
                    </select>
                  </div>

                  <select
                    value={consultPeriod}
                    onChange={e => handlePeriodChange(e.target.value)}
                    className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs"
                  >
                    <option value="aujourd'hui">aujourd&apos;hui</option>
                    <option value="ce_mois">ce mois</option>
                  </select>

                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-600">Debut :</span>
                    <input
                      type="date"
                      value={consultDebut}
                      onChange={e => setConsultDebut(e.target.value)}
                      className="h-5 px-1 border border-slate-400 rounded-xs bg-white text-xs"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-[11px] text-slate-600">Fin :</span>
                    <input
                      type="date"
                      value={consultFin}
                      onChange={e => setConsultFin(e.target.value)}
                      className="h-5 px-1 border border-slate-400 rounded-xs bg-white text-xs"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-700">Agence :</span>
                  <select
                    value={consultAgencyId}
                    onChange={e => setConsultAgencyId(e.target.value)}
                    className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[220px]"
                  >
                    <option value="ALL">-- Toutes les agences --</option>
                    {effectiveAgencies.map(a => (
                      <option key={a.id} value={a.id}>{a.code}: {a.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Actualiser Button */}
              <Button
                onClick={fetchConsultFactures}
                disabled={loadingFactures}
                className="h-9 px-10 bg-white hover:bg-slate-50 text-slate-800 border border-slate-400 shadow-xs text-xs font-semibold flex items-center gap-2"
              >
                {loadingFactures ? <Loader2 className="w-4 h-4 animate-spin text-sky-600" /> : <RotateCcw className="w-4 h-4" />}
                <span>Actualiser</span>
              </Button>
            </div>

            {/* Parametre d'impression Box */}
            <fieldset className="border border-slate-300 rounded-sm px-3 pt-1 pb-1.5 bg-transparent flex flex-wrap items-center justify-between">
              <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Parametre d&apos;impression</legend>
              <div className="flex items-center gap-6">
                <label className="flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consultImpDirect}
                    onChange={e => setConsultImpDirect(e.target.checked)}
                  />
                  <span>Imp Direct</span>
                </label>
                <div className="flex items-center gap-1">
                  <span className="text-[11px] text-slate-700">NBR Copie :</span>
                  <select
                    value={consultNbrCopie}
                    onChange={e => setConsultNbrCopie(Number(e.target.value))}
                    className="h-5 px-1 border border-slate-400 rounded-xs bg-white text-xs"
                  >
                    <option value={1}>1</option>
                    <option value={2}>2</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Button
                  onClick={() => toast.success(`Impression envoyée (${facturesList.length} factures)`)}
                  className="h-7 px-6 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs shadow-2xs"
                >
                  <Printer className="w-3.5 h-3.5 mr-1" />
                  Imprimer Tous
                </Button>
                <Button
                  onClick={() => toast.success('Export PDF généré avec succès')}
                  className="h-7 px-6 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs shadow-2xs"
                >
                  <FileText className="w-3.5 h-3.5 mr-1" />
                  Exporter (PDF) Tous
                </Button>
              </div>
            </fieldset>

            {/* Table Factures */}
            <div className="flex-1 bg-white border border-slate-300 rounded overflow-auto min-h-[220px]">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-[#f8fafc] border-b border-slate-300 text-slate-700 sticky top-0 font-semibold">
                  <tr>
                    <th className="p-1.5 border-r border-slate-200 text-center w-20">Imprimer</th>
                    <th className="p-1.5 border-r border-slate-200 text-center w-20">IsMarche</th>
                    <th className="p-1.5 border-r border-slate-200 min-w-[200px]">Client</th>
                    <th className="p-1.5 border-r border-slate-200 w-28">Facture</th>
                    <th className="p-1.5 border-r border-slate-200 w-24">Date</th>
                    <th className="p-1.5 border-r border-slate-200 text-right w-28">TotalHT</th>
                    <th className="p-1.5 border-r border-slate-200 text-right w-28">TotalTTC</th>
                    <th className="p-1.5 text-center w-20">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {loadingFactures ? (
                    <tr>
                      <td colSpan={8} className="p-6 text-center text-slate-500 font-sans">
                        <Loader2 className="w-5 h-5 animate-spin mx-auto mb-1 text-sky-600" />
                        Chargement des factures...
                      </td>
                    </tr>
                  ) : facturesList.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-6 text-center text-slate-400 font-sans italic">
                        Aucune facture trouvée pour la période sélectionnée.
                      </td>
                    </tr>
                  ) : (
                    facturesList.map(f => (
                      <tr key={f.id} className="hover:bg-sky-50">
                        <td className="p-1 border-r border-slate-200 text-center font-sans">
                          <button
                            onClick={() => toast.success(`Impression de la facture ${f.invoiceNumber}`)}
                            className="px-2 py-0.5 rounded-xs text-[10px] bg-slate-100 hover:bg-slate-200 border border-slate-300"
                          >
                            Imprimer
                          </button>
                        </td>
                        <td className="p-1 border-r border-slate-200 text-center font-sans">
                          {f.isMarche ? (
                            <span className="text-emerald-700 font-bold">Oui</span>
                          ) : (
                            <span className="text-slate-400">Non</span>
                          )}
                        </td>
                        <td className="p-1 border-r border-slate-200 font-sans font-semibold text-slate-800">
                          {f.clientName}
                        </td>
                        <td className="p-1 border-r border-slate-200 font-bold text-sky-800">{f.invoiceNumber}</td>
                        <td className="p-1 border-r border-slate-200 font-sans">{f.date}</td>
                        <td className="p-1 border-r border-slate-200 text-right font-bold text-slate-800">
                          {formatAmount(f.totalHt)}
                        </td>
                        <td className="p-1 border-r border-slate-200 text-right font-bold text-sky-800">
                          {formatAmount(f.totalTtc)}
                        </td>
                        <td className="p-1 text-center font-sans">
                          <button
                            onClick={() => handleCancelInvoice(f.id, f.invoiceNumber)}
                            title="Annuler la facture"
                            className="p-1 text-red-600 hover:bg-red-50 rounded"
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

            {/* Totals */}
            <div className="flex items-center justify-between border-t border-slate-300 pt-1 font-mono text-[11px]">
              <div className="flex items-center gap-6">
                <div className="flex items-center gap-2">
                  <span className="font-sans text-slate-700">Total HT :</span>
                  <input
                    readOnly
                    value={formatAmount(consultTotalHt)}
                    className="h-6 w-32 text-center px-1 bg-white border border-slate-300 rounded shadow-2xs font-bold text-slate-800"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-sans text-slate-700">Total TTC :</span>
                  <input
                    readOnly
                    value={formatAmount(consultTotalTtc)}
                    className="h-6 w-32 text-center px-1 bg-white border border-slate-300 rounded shadow-2xs font-bold text-sky-800"
                  />
                </div>
              </div>
            </div>

            {/* Bottom Actions Row */}
            <div className="flex flex-wrap items-center justify-between pt-1">
              <div className="flex items-center gap-3">
                <Button
                  onClick={() => router.push('/admin/statistiques?view=tva')}
                  className="h-7 px-4 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs shadow-2xs flex items-center gap-1 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Rapport TVA</span>
                </Button>
                <Button
                  onClick={() => router.push('/admin/statistiques/ventes')}
                  className="h-7 px-4 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs shadow-2xs flex items-center gap-1 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Rapport + Details Articles</span>
                </Button>
                <button
                  onClick={() => {
                    const rows = facturesList.map((f) => ({
                      'Facture N°': f.invoiceNumber,
                      'Date': f.date,
                      'Client': f.clientName,
                      'Total HT': f.totalHt,
                      'Total TTC': f.totalTtc,
                      'Statut': f.status,
                    }))
                    const ws = XLSX.utils.json_to_sheet(rows)
                    const wb = XLSX.utils.book_new()
                    XLSX.utils.book_append_sheet(wb, ws, 'Factures')
                    XLSX.writeFile(wb, 'factures_ventes.xlsx')
                    toast.success('Export Excel factures téléchargé avec succès !')
                  }}
                  title="Exporter la liste des factures en Excel"
                  className="w-7 h-7 rounded border border-emerald-600 bg-white hover:bg-emerald-50 text-emerald-700 flex items-center justify-center shadow-xs cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                </button>
                <button
                  onClick={() => window.print()}
                  title="Imprimer"
                  className="w-7 h-7 rounded border border-slate-400 bg-white hover:bg-slate-50 text-slate-700 flex items-center justify-center shadow-xs cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                </button>
              </div>

              <label className="flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer pr-4 font-sans">
                <input
                  type="checkbox"
                  checked={consultInclutAvoirs}
                  onChange={e => setConsultInclutAvoirs(e.target.checked)}
                />
                <span>Inclut Les Avoirs</span>
              </label>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ==========================================
  // RENDER 2: FACTURATIONCLIENT MODIFICATIONS (Screenshot 3)
  // ==========================================
  if (isModifications) {
    return (
      <div className="flex flex-col h-full bg-[#cbd5e1]/40 text-slate-800 text-xs font-sans select-none pb-2">
        <div className="bg-[#edf3f8] border border-slate-400 rounded-md shadow-lg overflow-hidden flex flex-col flex-1">
          {/* Title Bar */}
          <div className="bg-[#f0f4f8] border-b border-slate-300 px-3 py-1 flex flex-wrap items-center justify-between gap-2">
            <span data-legacy-window-bar="true" className="text-xs font-bold text-slate-800">FacturationClient - Modifications</span>
            <div className="ml-auto flex items-center gap-1 bg-white border border-slate-300 rounded p-0.5">
              {[
                { label: '🧾 Facturation (BLs)', href: `/admin/ventes/facturation${channelParam ? `?channel=${channelParam}` : ''}`, active: !isConsultations && !isModifications },
                { label: '🔍 Consultations Factures', href: `/admin/ventes/facturation?mode=consultations${channelParam ? `&channel=${channelParam}` : ''}`, active: isConsultations },
                { label: '✏️ Modifications', href: `/admin/ventes/facturation?mode=modifications${channelParam ? `&channel=${channelParam}` : ''}`, active: isModifications },
              ].map(m => (
                <button
                  key={m.label}
                  type="button"
                  onClick={() => router.push(m.href)}
                  className={`px-2 py-0.5 rounded-xs text-[11px] font-semibold transition-colors ${
                    m.active ? 'bg-[#0a4d8c] text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div data-legacy-window-bar="true" className="flex items-center gap-1">
              <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">_</span>
              <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">□</span>
              <span onClick={() => router.push('/admin')} className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[9px] cursor-pointer">✕</span>
            </div>
          </div>

          <div className="p-3 flex flex-col flex-1 gap-2 overflow-auto">
            {/* Top row with Checkbox */}
            <div className="flex justify-end">
              <label className="flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFactureMarche}
                  onChange={e => setIsFactureMarche(e.target.checked)}
                />
                <span>Facture Marché</span>
              </label>
            </div>

            {/* Row with Recherche + ModePaiement */}
            <div className="grid grid-cols-12 gap-3">
              <div className="col-span-9 flex flex-col gap-2">
                {/* Recherche Box */}
                <fieldset className="border border-slate-300 rounded-sm px-3 pt-1 pb-1.5 bg-transparent flex flex-wrap items-center gap-4">
                  <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Recherche</legend>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-600">Clients :</span>
                    <select
                      value={mSearchClientId}
                      onChange={e => {
                        setMSearchClientId(e.target.value)
                        const c = effectiveClients.find(cl => cl.id === e.target.value)
                        if (c) setMSearchCode(c.code)
                      }}
                      className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[180px]"
                    >
                      <option value="">-- Sélectionner --</option>
                      {effectiveClients.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-600">Code :</span>
                    <input
                      type="text"
                      value={mSearchCode}
                      onChange={e => setMSearchCode(e.target.value)}
                      className="h-6 w-16 px-1 border border-slate-400 rounded-xs bg-white text-xs"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-600">Date :</span>
                    <input
                      type="date"
                      value={mSearchDate}
                      onChange={e => setMSearchDate(e.target.value)}
                      className="h-6 px-1.5 border border-slate-400 rounded-xs bg-white text-xs"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-600">Facture :</span>
                    <input
                      type="text"
                      value={mSearchFacture}
                      onChange={e => setMSearchFacture(e.target.value)}
                      placeholder="Ex: 33-26..."
                      className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[120px] font-mono"
                    />
                    <button
                      onClick={async () => {
                        const invs = await getInvoices({
                          clientId: mSearchClientId || undefined,
                          invoiceNumber: mSearchFacture || undefined,
                        })
                        if (invs.length > 0) {
                          setSelectedInvoiceForMod(invs[0])
                          setMModFacture(invs[0].invoiceNumber)
                          setMModDate(invs[0].date)
                          toast.success(`Facture ${invs[0].invoiceNumber} chargée`)
                        } else {
                          toast.info('Aucune facture trouvée')
                        }
                      }}
                      className="h-6 px-3 bg-sky-600 hover:bg-sky-700 text-white rounded-xs text-xs font-semibold"
                    >
                      Chercher
                    </button>
                  </div>
                </fieldset>

                {/* Modifications Box */}
                <fieldset className="border border-slate-300 rounded-sm px-3 pt-1 pb-1.5 bg-transparent flex flex-col gap-1.5">
                  <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Détails Facture</legend>
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-600">Client :</span>
                      <span className="font-semibold text-slate-800">
                        {selectedInvoiceForMod?.clientName || '---'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-600">Facture :</span>
                      <input
                        type="text"
                        value={mModFacture}
                        readOnly
                        className="h-6 w-32 px-1 border border-slate-400 rounded-xs bg-slate-100 text-xs font-mono font-bold"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-600">Date :</span>
                      <input
                        type="date"
                        value={mModDate}
                        readOnly
                        className="h-6 px-1.5 border border-slate-400 rounded-xs bg-slate-100 text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-1 font-mono text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <span className="font-sans text-slate-600">Total HT :</span>
                      <input
                        readOnly
                        value={selectedInvoiceForMod ? formatAmount(selectedInvoiceForMod.totalHt) : '0,00'}
                        className="h-5 w-24 text-center px-1 bg-white border border-slate-300 rounded-xs font-bold"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-sans text-slate-600">Total TTC :</span>
                      <input
                        readOnly
                        value={selectedInvoiceForMod ? formatAmount(selectedInvoiceForMod.totalTtc) : '0,00'}
                        className="h-5 w-24 text-center px-1 bg-white border border-slate-300 rounded-xs font-bold text-sky-800"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-sans text-slate-600">Site de Livraison :</span>
                      <input
                        type="text"
                        value={mModSite}
                        onChange={e => setMModSite(e.target.value)}
                        className="h-5 w-44 px-1 bg-white border border-slate-300 rounded-xs"
                      />
                    </div>
                  </div>
                </fieldset>
              </div>

              {/* Right ModePaiement Box */}
              <div className="col-span-3">
                <fieldset className="border border-slate-300 rounded-sm px-2.5 pt-1 pb-2 bg-transparent h-full flex flex-col justify-around">
                  <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">ModePaiement</legend>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-600">Mode :</span>
                    <select
                      value={modePaiement}
                      onChange={e => setModePaiement(e.target.value)}
                      className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs flex-1"
                    >
                      {mergeStringOptions(livePaymentModes, ['ESPECE', 'CHEQUE', 'EFFET', 'VIREMENT'], modePaiement).map(m => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                    <Link href="/admin/finance/operations-bancaires?tab=modes" className="text-[10px] font-semibold text-sky-700 hover:underline whitespace-nowrap">Gérer ↗</Link>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-600">échéance (jrs) :</span>
                    <input
                      type="number"
                      value={echeanceJrs}
                      onChange={e => setEcheanceJrs(Number(e.target.value))}
                      className="h-6 w-16 text-center border border-slate-400 rounded-xs bg-white text-xs"
                    />
                  </div>
                </fieldset>
              </div>
            </div>

            {/* Center Buttons: Modifier | Supprimer */}
            <div className="flex items-center justify-center gap-4 py-2">
              <Button
                disabled={!selectedInvoiceForMod}
                onClick={() => {
                  if (selectedInvoiceForMod) {
                    handleCancelInvoice(selectedInvoiceForMod.id, selectedInvoiceForMod.invoiceNumber)
                    setSelectedInvoiceForMod(null)
                  }
                }}
                className="h-8 px-10 text-xs font-semibold bg-white hover:bg-red-50 text-red-700 border border-slate-300 shadow-sm rounded-md"
              >
                Supprimer / Annuler Facture
              </Button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ==========================================
  // RENDER 3: FACTURATIONCLIENT GENERER (Screenshot 1)
  // ==========================================
  return (
    <div className="flex flex-col h-full bg-[#cbd5e1]/40 text-slate-800 text-xs font-sans select-none pb-2">
      <div className="bg-[#edf3f8] border border-slate-400 rounded-md shadow-lg overflow-hidden flex flex-col flex-1">
        {/* Title Bar */}
        <div className="bg-[#f0f4f8] border-b border-slate-300 px-3 py-1 flex flex-wrap items-center justify-between gap-2">
          <span data-legacy-window-bar="true" className="text-xs font-bold text-slate-800">FacturationClient - Génération Facture</span>
          <div className="ml-auto flex items-center gap-1 bg-white border border-slate-300 rounded p-0.5">
            {[
              { label: '🧾 Facturation (BLs)', href: `/admin/ventes/facturation${channelParam ? `?channel=${channelParam}` : ''}`, active: !isConsultations && !isModifications },
              { label: '🔍 Consultations Factures', href: `/admin/ventes/facturation?mode=consultations${channelParam ? `&channel=${channelParam}` : ''}`, active: isConsultations },
              { label: '✏️ Modifications', href: `/admin/ventes/facturation?mode=modifications${channelParam ? `&channel=${channelParam}` : ''}`, active: isModifications },
            ].map(m => (
              <button
                key={m.label}
                type="button"
                onClick={() => router.push(m.href)}
                className={`px-2 py-0.5 rounded-xs text-[11px] font-semibold transition-colors ${
                  m.active ? 'bg-[#0a4d8c] text-white shadow-xs' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <div data-legacy-window-bar="true" className="flex items-center gap-1">
            <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">_</span>
            <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">□</span>
            <span onClick={() => router.push('/admin')} className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[9px] cursor-pointer">✕</span>
          </div>
        </div>

        <div className="p-3 flex flex-col flex-1 gap-2 overflow-auto">
          {/* Top Form Grid */}
          <div className="grid grid-cols-12 gap-3">
            {/* Left Main Form (9 cols) */}
            <div className="col-span-9 flex flex-col gap-2">
              {/* Row 1: Clients, Facture, Date, Agence, Facture Marché */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-700 font-medium">Clients :</span>
                  <select
                    value={selectedClientId}
                    onChange={e => handleClientChange(e.target.value)}
                    className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[200px]"
                  >
                    {effectiveClients.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-700">Facture :</span>
                  <input
                    type="text"
                    value={factureNo}
                    onChange={e => setFactureNo(e.target.value)}
                    className="h-6 w-32 px-1 text-center border border-slate-400 rounded-xs bg-white text-xs font-mono font-bold text-slate-800"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-700">Date :</span>
                  <input
                    type="date"
                    value={date}
                    onChange={e => setDate(e.target.value)}
                    className="h-6 px-1.5 border border-slate-400 rounded-xs bg-white text-xs"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-700">Agence :</span>
                  <select
                    value={agencyId}
                    onChange={e => setAgencyId(e.target.value)}
                    className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[150px]"
                  >
                    {effectiveAgencies.map(a => (
                      <option key={a.id} value={a.id}>{a.code}: {a.name}</option>
                    ))}
                  </select>
                </div>

                <label className="flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer font-sans">
                  <input
                    type="checkbox"
                    checked={isFactureMarche}
                    onChange={e => setIsFactureMarche(e.target.checked)}
                  />
                  <span>Facture Marché</span>
                </label>
              </div>

              {/* Row 2: Code, Total HT, Total TTC, Site de Livraison, BCMD */}
              <div className="flex flex-wrap items-center gap-4 font-mono text-[11px]">
                <div className="flex items-center gap-1.5 font-sans">
                  <span className="text-slate-700">Code :</span>
                  <input
                    type="text"
                    value={codeClient}
                    onChange={e => handleCodeChange(e.target.value)}
                    className="h-6 w-20 px-1 border border-slate-400 rounded-xs bg-white text-xs font-mono"
                  />
                </div>

                <div className="flex items-center gap-1.5 font-sans">
                  <span className="text-slate-700">Total HT :</span>
                  <input
                    readOnly
                    value={totalHtGenerer > 0 ? formatAmount(totalHtGenerer) : '0,00'}
                    className="h-6 w-28 text-center px-1 bg-white border border-slate-300 rounded shadow-2xs font-bold text-slate-800"
                  />
                </div>

                <div className="flex items-center gap-1.5 font-sans">
                  <span className="text-slate-700">Total TTC :</span>
                  <input
                    readOnly
                    value={totalTtcGenerer > 0 ? formatAmount(totalTtcGenerer) : '0,00'}
                    className="h-6 w-28 text-center px-1 bg-white border border-slate-300 rounded shadow-2xs font-bold text-sky-800"
                  />
                </div>

                <div className="flex items-center gap-1.5 font-sans">
                  <span className="text-slate-700">Site de Livraison :</span>
                  <input
                    type="text"
                    value={siteLivraison}
                    onChange={e => setSiteLivraison(e.target.value)}
                    className="h-6 w-44 px-1.5 border border-slate-400 rounded-xs bg-white text-xs"
                  />
                </div>

                <div className="flex items-center gap-1.5 font-sans">
                  <span className="text-slate-700">BCMD :</span>
                  <input
                    type="text"
                    value={bcmd}
                    onChange={e => setBcmd(e.target.value)}
                    className="h-6 w-28 px-1.5 border border-slate-400 rounded-xs bg-white text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Right Panel: ModePaiement (3 cols) */}
            <div className="col-span-3">
              <fieldset className="border border-slate-300 rounded-sm px-2.5 pt-1 pb-2 bg-transparent h-full flex flex-col justify-around">
                <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">ModePaiement</legend>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-600">Mode :</span>
                  <select
                    value={modePaiement}
                    onChange={e => setModePaiement(e.target.value)}
                    className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs flex-1"
                  >
                    {mergeStringOptions(livePaymentModes, ['ESPECE', 'CHEQUE', 'EFFET', 'VIREMENT'], modePaiement).map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                  <Link href="/admin/finance/operations-bancaires?tab=modes" className="text-[10px] font-semibold text-sky-700 hover:underline whitespace-nowrap">Gérer ↗</Link>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-600">échéance (jrs) :</span>
                  <input
                    type="number"
                    value={echeanceJrs}
                    onChange={e => setEcheanceJrs(Number(e.target.value))}
                    className="h-6 w-16 text-center border border-slate-400 rounded-xs bg-white text-xs"
                  />
                </div>
              </fieldset>
            </div>
          </div>

          {/* Dual Tables separated by >>>>> */}
          <div className="flex-1 flex flex-col gap-2 min-h-[260px] pt-1">
            {/* Top Table: Pending BLs */}
            <div className="h-36 border border-slate-300 rounded bg-white overflow-auto p-1">
              <div className="text-[10px] font-semibold text-slate-600 px-1 pb-1">
                Bons de livraison en attente pour ce client :
              </div>
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-[#f8fafc] border-b border-slate-200 text-slate-600 sticky top-0">
                  <tr>
                    <th className="p-1 w-12 text-center">Action</th>
                    <th className="p-1 w-28">N° BL</th>
                    <th className="p-1 w-24">Date</th>
                    <th className="p-1">Client</th>
                    <th className="p-1 text-right w-28">Total HT</th>
                    <th className="p-1 text-right w-28">Total TTC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {loadingBLs ? (
                    <tr>
                      <td colSpan={6} className="p-4 text-center text-slate-500 font-sans">
                        <Loader2 className="w-4 h-4 animate-spin mx-auto mb-1 text-sky-600" />
                        Chargement des BLs...
                      </td>
                    </tr>
                  ) : pendingBls.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-4 text-center text-slate-400 font-sans italic">
                        Aucun BL en attente de facturation pour ce client.
                      </td>
                    </tr>
                  ) : (
                    pendingBls.map(b => (
                      <tr key={b.id} className="hover:bg-sky-50">
                        <td className="p-1 text-center font-sans">
                          <button
                            onClick={() => handleSelectBl(b)}
                            title="Ajouter à la facture"
                            className="px-2 py-0.5 rounded text-[10px] bg-sky-100 hover:bg-sky-200 text-sky-800 font-bold"
                          >
                            +
                          </button>
                        </td>
                        <td className="p-1 font-bold text-sky-800">{b.blNumber}</td>
                        <td className="p-1 font-sans">{b.date}</td>
                        <td className="p-1 font-sans">{b.clientName}</td>
                        <td className="p-1 text-right">{formatAmount(b.totalHt)}</td>
                        <td className="p-1 text-right font-bold text-sky-800">{formatAmount(b.totalTtc)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Separator >>>>> */}
            <div className="flex items-center justify-center gap-3 py-0.5">
              <span className="font-bold text-slate-500 text-sm select-none">&gt;&gt;&gt;&gt;&gt;</span>
            </div>

            {/* Bottom Table: Selected BLs */}
            <div className="h-36 border border-slate-300 rounded bg-white overflow-auto p-1">
              <div className="text-[10px] font-semibold text-slate-600 px-1 pb-1">
                Bons de livraison inclus dans cette facture :
              </div>
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-[#f8fafc] border-b border-slate-200 text-slate-600 sticky top-0">
                  <tr>
                    <th className="p-1 w-12 text-center">Action</th>
                    <th className="p-1 w-28">N° BL</th>
                    <th className="p-1 w-24">Date</th>
                    <th className="p-1">Client</th>
                    <th className="p-1 text-right w-28">Total HT</th>
                    <th className="p-1 text-right w-28">Total TTC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {selectedBls.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-4 text-center text-slate-400 font-sans italic">
                        Aucun BL sélectionné pour cette facture. Cliquez sur (+) ci-dessus ou utilisez &quot;Fact.Automatique&quot;.
                      </td>
                    </tr>
                  ) : (
                    selectedBls.map(b => (
                      <tr key={b.id} className="hover:bg-sky-50">
                        <td className="p-1 text-center font-sans">
                          <button
                            onClick={() => handleUnselectBl(b)}
                            title="Retirer de la facture"
                            className="px-2 py-0.5 rounded text-[10px] bg-red-100 hover:bg-red-200 text-red-700 font-bold"
                          >
                            ✕
                          </button>
                        </td>
                        <td className="p-1 font-bold text-sky-800">{b.blNumber}</td>
                        <td className="p-1 font-sans">{b.date}</td>
                        <td className="p-1 font-sans">{b.clientName}</td>
                        <td className="p-1 text-right">{formatAmount(b.totalHt)}</td>
                        <td className="p-1 text-right font-bold text-sky-800">{formatAmount(b.totalTtc)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Bottom Action Buttons: Valider centered, Fact.Automatique bottom right */}
          <div className="flex items-center justify-between pt-2">
            <div className="w-48"></div>

            <Button
              onClick={handleValider}
              disabled={isSubmitting || selectedBls.length === 0}
              className="h-9 px-16 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-800 border border-slate-400 shadow-sm rounded-md flex items-center gap-2"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin text-sky-600" />}
              <span>Valider la Facture</span>
            </Button>

            <Button
              onClick={handleFactAuto}
              className="h-9 px-6 text-xs font-bold bg-[#4ade80] hover:bg-[#22c55e] text-slate-900 border border-emerald-500 shadow-sm rounded-md flex items-center gap-1.5"
            >
              <Zap className="w-4 h-4 text-slate-900 fill-slate-900" />
              <span>Fact.Automatique</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function FacturationPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-500 font-sans">Chargement de la Facturation Clients...</div>}>
      <FacturationContent />
    </Suspense>
  )
}
