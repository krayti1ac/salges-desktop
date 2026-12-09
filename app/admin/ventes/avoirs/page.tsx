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
  Loader2,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import { getActiveSectors, type SectorRecord } from '@/lib/user-sectors'
import { useLiveSystemUsers, mergeStringOptions } from '@/lib/use-live-master-data'
import {
  getClientAvoirsFormData,
  createClientAvoir,
  searchClientAvoirs,
  getClientAvoirDetails,
  deleteClientAvoir,
  ClientAvoirSummary,
  ClientAvoirDetail,
} from '@/lib/actions/avoirs'
import {
  DEFAULT_RETURN_POLICY,
  checkArticleExclusion,
  evaluateReturnRequest,
  isGlobalOverrideActive,
  normalizeReturnPolicy,
  type ReturnMetricsContext,
  type ReturnPolicyConfig,
} from '@/lib/return-policy'

interface AvoirLine {
  id: string
  productId: string
  codeBarre: string
  reference: string
  nom: string
  qtCarton: number
  unitsPerCarton: number
  qt: number
  pu: number
  tva: number
  ht: number
  total: number
  remisePercent: number
  erreur: string
}

interface ClientOption {
  id: string
  code: string
  name: string
  phone?: string | null
  balance: number
  sector?: string | null
}

interface ProductOption {
  id: string
  code: string
  name: string
  unitPrice: number
  stock: number
  ref?: string | null
  packagingQty: number
  tva?: number
}

interface AgencyOption {
  id: string
  code: string
  name: string
}

const MODULE_NOW = Date.now()

function AvoirsContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const modeParam = searchParams.get('mode') || 'reference'
  const channelParam = searchParams.get('channel') || 'all'

  const isConsultations = modeParam === 'consultations'
  const isModifications = modeParam === 'modifications'

  // Master Data
  const liveUsers = useLiveSystemUsers()
  const userFilterOptions = useMemo(
    () =>
      mergeStringOptions(
        liveUsers.map((u) => u.username || u.fullName),
        ['ADMIN']
      ),
    [liveUsers]
  )
  const [clients, setClients] = useState<ClientOption[]>([])
  const [products, setProducts] = useState<ProductOption[]>([])
  const [agencies, setAgencies] = useState<AgencyOption[]>([])
  const [loadingInitial, setLoadingInitial] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Header Details State (Screenshots 1, 2, 3)
  const [selectedClientId, setSelectedClientId] = useState('')
  const [selectedClientCode, setSelectedClientCode] = useState('')
  const [selectedAgencyId, setSelectedAgencyId] = useState('')
  const [avoirNumber, setAvoirNumber] = useState('33-261')
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0])
  const [blRef, setBlRef] = useState('')
  const [motif, setMotif] = useState('')
  const [especeRendu, setEspeceRendu] = useState('')
  const [retourLigneAuto, setRetourLigneAuto] = useState(false)
  const [enregistrerCommeModele, setEnregistrerCommeModele] = useState(false)

  // Product Selection Modal
  const [showProductModal, setShowProductModal] = useState(false)
  const [productSearch, setProductSearch] = useState('')

  // Consultations State (Screenshot 4)
  const [sectorsList, setSectorsList] = useState<SectorRecord[]>([])

  useEffect(() => {
    const handleSync = () => setSectorsList(getActiveSectors())
    handleSync()
    window.addEventListener('salges_sectors_updated', handleSync)
    window.addEventListener('storage', handleSync)
    return () => {
      window.removeEventListener('salges_sectors_updated', handleSync)
      window.removeEventListener('storage', handleSync)
    }
  }, [])

  const [consultClientId, setConsultClientId] = useState('ALL')
  const [consultAgencyId, setConsultAgencyId] = useState('ALL')
  const [consultSecteur, setConsultSecteur] = useState('')
  const [consultPeriod, setConsultPeriod] = useState("aujourd'hui")
  const [consultDateDebut, setConsultDateDebut] = useState(() => new Date().toISOString().split('T')[0])
  const [consultDateFin, setConsultDateFin] = useState(() => new Date().toISOString().split('T')[0])
  const [consultUtilisateur, setConsultUtilisateur] = useState('')
  const [consultSearchText, setConsultSearchText] = useState('')
  const [consultList, setConsultList] = useState<ClientAvoirSummary[]>([])
  const [loadingConsult, setLoadingConsult] = useState(false)

  // Modifications State (Screenshot 5)
  const [mSearchClientId, setMSearchClientId] = useState('')
  const [mSearchCode, setMSearchCode] = useState('')
  const [mSearchDate, setMSearchDate] = useState(() => new Date().toISOString().split('T')[0])
  const [mSearchAvoir, setMSearchAvoir] = useState('')
  const [mLoadedAvoir, setMLoadedAvoir] = useState<ClientAvoirDetail | null>(null)
  const [loadingMod, setLoadingMod] = useState(false)

  // Table Lines
  const [lines, setLines] = useState<AvoirLine[]>([])

  // Return Policy & Live Client/Seller Metrics (Rules 1..5)
  const [returnPolicy, setReturnPolicy] = useState<ReturnPolicyConfig>(DEFAULT_RETURN_POLICY)
  const [returnContext, setReturnContext] = useState<ReturnMetricsContext>({
    clientTotalSalesDH: 0,
    clientTotalReturnsDH: 0,
    clientMonthlyReturnsDH: 0,
    sellerDailyReturnsDH: 0,
  })

  // Charger les donnÃ©es de rÃ©fÃ©rence
  const loadMasterData = useCallback(async () => {
    try {
      setLoadingInitial(true)
      const data = await getClientAvoirsFormData()
      setClients(data.clients)
      setProducts(data.products)
      setAgencies(data.agencies)
      setAvoirNumber(data.nextAvoirNumber)

      if (data.clients.length > 0) {
        setSelectedClientId(data.clients[0].id)
        setSelectedClientCode(data.clients[0].code)
      }
      if (data.agencies.length > 0) {
        if (channelParam === 'depot') {
          const depotAg = data.agencies.find((a) => a.name.toLowerCase().includes('depot'))
          setSelectedAgencyId((depotAg || data.agencies[0]).id)
        } else if (channelParam === 'vendeur') {
          const vendeurAg = data.agencies.find((a) => !a.name.toLowerCase().includes('depot'))
          setSelectedAgencyId((vendeurAg || data.agencies[0]).id)
        } else {
          setSelectedAgencyId(data.agencies[0].id)
        }
      }
    } catch (err) {
      console.error('Error loading master data for avoirs:', err)
      toast.error('Erreur lors du chargement des donnÃ©es de rÃ©fÃ©rence')
    } finally {
      setLoadingInitial(false)
    }
  }, [])

  useEffect(() => {
    loadMasterData()
  }, [loadMasterData])

  // Synchronisation client dropdown et code
  const handleClientChange = (cId: string) => {
    setSelectedClientId(cId)
    const c = clients.find(cl => cl.id === cId)
    if (c) {
      setSelectedClientCode(c.code)
    }
  }

  const handleClientCodeChange = (codeVal: string) => {
    setSelectedClientCode(codeVal)
    const c = clients.find(cl => cl.code.toLowerCase() === codeVal.trim().toLowerCase())
    if (c) {
      setSelectedClientId(c.id)
    }
  }

  // Selected client details
  const selectedClient = useMemo(() => {
    return clients.find(c => c.id === selectedClientId)
  }, [clients, selectedClientId])

  const selectedAgency = useMemo(() => {
    return agencies.find(a => a.id === selectedAgencyId)
  }, [agencies, selectedAgencyId])

  useEffect(() => {
    let cancelled = false
    const qs = new URLSearchParams()
    if (selectedClientId) qs.set('clientId', selectedClientId)
    if (selectedClient?.code) qs.set('clientCode', selectedClient.code)
    if (selectedAgency?.code) qs.set('sellerCode', selectedAgency.code)
    if (date) qs.set('date', date)

    fetch(`/api/return-policy?${qs.toString()}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json) return
        if (json.policy) setReturnPolicy(normalizeReturnPolicy(json.policy))
        if (json.context) setReturnContext(json.context)
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [selectedClientId, selectedClient?.code, selectedAgency?.code, date])

  // Consultations fetch
  const fetchConsultAvoirs = useCallback(async () => {
    try {
      setLoadingConsult(true)
      const data = await searchClientAvoirs({
        clientId: consultClientId === 'ALL' ? undefined : consultClientId,
        agencyId: consultAgencyId === 'ALL' ? undefined : consultAgencyId,
        startDate: consultDateDebut,
        endDate: consultDateFin,
        searchText: consultSearchText,
      })
      setConsultList(data)
    } catch (err) {
      console.error('fetchConsultAvoirs error:', err)
      toast.error('Erreur lors du chargement des avoirs')
    } finally {
      setLoadingConsult(false)
    }
  }, [consultClientId, consultAgencyId, consultDateDebut, consultDateFin, consultSearchText])

  useEffect(() => {
    if (isConsultations) {
      fetchConsultAvoirs()
    }
  }, [isConsultations, fetchConsultAvoirs])

  // PÃ©riode dates
  const handlePeriodChange = (val: string) => {
    setConsultPeriod(val)
    const today = new Date().toISOString().split('T')[0]
    if (val === "aujourd'hui") {
      setConsultDateDebut(today)
      setConsultDateFin(today)
    } else if (val === 'ce_mois') {
      const now = new Date()
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0]
      setConsultDateDebut(firstDay)
      setConsultDateFin(today)
    }
  }

  // Calculations
  const totalHt = useMemo(() => lines.reduce((acc, l) => acc + l.ht, 0), [lines])
  const totalTtc = useMemo(() => lines.reduce((acc, l) => acc + l.total, 0), [lines])

  const returnEvaluation = useMemo(
    () =>
      evaluateReturnRequest({
        policy: returnPolicy,
        clientId: selectedClientId || null,
        clientCode: selectedClient?.code || selectedClientCode || null,
        sellerCode: selectedAgency?.code || null,
        pendingReturnAmountDH: totalTtc,
        items: lines.map((l) => ({
          code: l.codeBarre || l.reference,
          designation: l.nom,
          quantity: l.qt,
          amountDH: l.total,
        })),
        context: returnContext,
      }),
    [
      returnPolicy,
      selectedClientId,
      selectedClient?.code,
      selectedClientCode,
      selectedAgency?.code,
      totalTtc,
      lines,
      returnContext,
    ]
  )

  const globalOverrideActive = isGlobalOverrideActive(returnPolicy)

  const consultTotalHt = useMemo(() => consultList.reduce((acc, c) => acc + c.totalHt, 0), [consultList])
  const consultTotalTtc = useMemo(() => consultList.reduce((acc, c) => acc + c.totalTtc, 0), [consultList])

  // Ajouter un produit dans les lignes
  const handleAddProductToLines = (prod: ProductOption) => {
    const excl = checkArticleExclusion(
      { code: prod.code || prod.ref, designation: prod.name },
      returnPolicy
    )
    if (returnPolicy.enabled && excl.excluded && !globalOverrideActive) {
      toast.error(
        `Article exclu du droit de retour : ${prod.name} (${excl.matchedRule}). Activez la dÃ©rogation globale dans ParamÃ¨tres Retours.`
      )
      return
    }
    const pkg = prod.packagingQty || 1
    const newLine: AvoirLine = {
      id: crypto.randomUUID(),
      productId: prod.id,
      codeBarre: prod.code,
      reference: prod.ref || prod.code,
      nom: prod.name,
      qtCarton: 1,
      unitsPerCarton: pkg,
      qt: pkg,
      pu: prod.unitPrice,
      tva: prod.tva || 0,
      ht: pkg * prod.unitPrice,
      total: pkg * prod.unitPrice,
      remisePercent: 0,
      erreur: '',
    }
    setLines(prev => [...prev, newLine])
    setShowProductModal(false)
    toast.success(`AjoutÃ© Ã  l'avoir: ${prod.name}`)
  }

  // Mettre Ã  jour une ligne
  const handleUpdateLine = (id: string, field: 'qtCarton' | 'qt' | 'pu' | 'remisePercent', val: number) => {
    setLines(prev =>
      prev.map(l => {
        if (l.id !== id) return l
        const updated = { ...l }
        if (field === 'qtCarton') {
          updated.qtCarton = val
          updated.qt = val * updated.unitsPerCarton
        } else if (field === 'qt') {
          updated.qt = val
          updated.qtCarton = updated.unitsPerCarton ? Number((val / updated.unitsPerCarton).toFixed(2)) : 0
        } else if (field === 'pu') {
          updated.pu = val
        } else if (field === 'remisePercent') {
          updated.remisePercent = val
        }

        const rawHt = updated.qt * updated.pu
        const discountFactor = 1 - (updated.remisePercent || 0) / 100
        updated.ht = rawHt * discountFactor
        updated.total = updated.ht * (1 + updated.tva / 100)
        return updated
      })
    )
  }

  const handleRemoveLine = (id: string) => {
    setLines(prev => prev.filter(l => l.id !== id))
  }

  // Enregistrer le bon d'avoir
  const handleSaveAvoir = async () => {
    if (!selectedClientId) {
      toast.error('Veuillez sÃ©lectionner un client')
      return
    }
    if (!avoirNumber.trim()) {
      toast.error('Veuillez renseigner le numÃ©ro d\'avoir')
      return
    }
    if (lines.length === 0) {
      toast.error('Veuillez ajouter au moins un article dans l\'avoir')
      return
    }
    if (!returnEvaluation.allowed) {
      toast.error(returnEvaluation.violations.map((v) => v.messageFr).join(' â€” '))
      return
    }

    try {
      setIsSubmitting(true)
      const res = await createClientAvoir({
        avoirNumber: avoirNumber.trim(),
        date,
        clientId: selectedClientId,
        clientCode: selectedClient?.code || selectedClientCode || undefined,
        agencyId: selectedAgencyId || undefined,
        sellerCode: selectedAgency?.code || undefined,
        blRef: blRef.trim() || undefined,
        motif: motif.trim() || undefined,
        totalHt,
        totalTva: totalTtc - totalHt,
        totalTtc,
        items: lines.map(l => ({
          productId: l.productId,
          productCode: l.codeBarre || l.reference,
          productName: l.nom,
          packagingQty: l.unitsPerCarton,
          cartonsQty: l.qtCarton,
          quantity: l.qt,
          unitPrice: l.pu,
          remisePercent: l.remisePercent,
          tva: l.tva,
          totalHt: l.ht,
          totalTtc: l.total,
        })),
      })

      if (res.success) {
        toast.success(`Avoir client ${avoirNumber} enregistrÃ© avec succÃ¨s ! Stock et solde client mis Ã  jour.`)
        setLines([])
        // Recharger le formulaire et prochain numÃ©ro
        const master = await getClientAvoirsFormData()
        setAvoirNumber(master.nextAvoirNumber)
        setBlRef('')
        setMotif('')
      } else {
        toast.error(res.error || 'Erreur lors de l\'enregistrement de l\'avoir')
      }
    } catch (err) {
      console.error('handleSaveAvoir error:', err)
      toast.error('Une erreur inattendue est survenue')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Supprimer / Annuler un avoir
  const handleDeleteAvoir = async (avoirId: string, avoirNum: string) => {
    if (!(await salgesConfirm(`Confirmez-vous l'annulation de l'avoir NÂ° ${avoirNum} ? Les quantitÃ©s seront dÃ©duites du stock et le solde client rÃ©ajustÃ©.`, { variant: 'danger' }))) {
      return
    }
    try {
      const res = await deleteClientAvoir(avoirId)
      if (res.success) {
        toast.success(`Avoir NÂ° ${avoirNum} annulÃ© avec succÃ¨s`)
        fetchConsultAvoirs()
        if (mLoadedAvoir?.id === avoirId) {
          setMLoadedAvoir(null)
        }
      } else {
        toast.error(res.error || 'Erreur lors de la suppression de l\'avoir')
      }
    } catch (err) {
      console.error('handleDeleteAvoir error:', err)
      toast.error('Erreur lors de l\'annulation')
    }
  }

  // Filtrage modal produits
  const filteredProducts = useMemo(() => {
    if (!productSearch.trim()) return products
    const q = productSearch.toLowerCase().trim()
    return products.filter(
      p => p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q) || (p.ref && p.ref.toLowerCase().includes(q))
    )
  }, [products, productSearch])

  // ==========================================
  // RENDER 1: CONSULTATIONS AVOIRS (Screenshot 4)
  // ==========================================
  if (isConsultations) {
    return (
      <div className="flex flex-col h-full bg-[#cbd5e1]/40 text-slate-800 text-xs font-sans select-none pb-2">
        <div className="bg-[#edf3f8] border border-slate-400 rounded-md shadow-lg overflow-hidden flex flex-col flex-1">
          {/* Title Bar */}
          <div className="bg-[#f0f4f8] border-b border-slate-300 px-3 py-1 flex flex-wrap items-center justify-between gap-2">
            <span data-legacy-window-bar="true" className="text-xs font-bold text-slate-800">Consultations Avoirs Clients</span>
            <div className="ml-auto flex items-center gap-1 bg-white border border-slate-300 rounded p-0.5">
              {[
                { label: 'âž• Saisie Avoir', href: `/admin/ventes/avoirs${channelParam ? `?channel=${channelParam}` : ''}`, active: !isConsultations && !isModifications },
                { label: 'ðŸ” Consultations', href: `/admin/ventes/avoirs?mode=consultations${channelParam ? `&channel=${channelParam}` : ''}`, active: isConsultations },
                { label: 'âœï¸ Modifications', href: `/admin/ventes/avoirs?mode=modifications${channelParam ? `&channel=${channelParam}` : ''}`, active: isModifications },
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
              <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">â–¡</span>
              <span onClick={() => router.push('/admin')} className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[9px] cursor-pointer">âœ•</span>
            </div>
          </div>

          <div className="p-3 flex flex-col flex-1 gap-2 overflow-auto">
            {/* Top Filter Rows */}
            <div className="flex flex-wrap items-center gap-6">
              <div className="flex items-center gap-1">
                <span className="text-[11px] text-slate-700">Client :</span>
                <select
                  value={consultClientId}
                  onChange={e => setConsultClientId(e.target.value)}
                  className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[200px]"
                >
                  <option value="ALL">-- Tous les clients --</option>
                  {clients.map(c => (
                    <option key={c.id} value={c.id}>{c.name} ({c.code})</option>
                  ))}
                </select>
                <button
                  onClick={fetchConsultAvoirs}
                  className="w-6 h-6 border border-slate-400 rounded-xs bg-white hover:bg-slate-50 flex items-center justify-center shadow-2xs"
                >
                  <Search className="w-3.5 h-3.5 text-slate-600" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-700">Agence :</span>
                <select
                  value={consultAgencyId}
                  onChange={e => setConsultAgencyId(e.target.value)}
                  className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[220px]"
                >
                  <option value="ALL">-- Toutes les agences --</option>
                  {agencies.map(a => (
                    <option key={a.id} value={a.id}>{a.code}: {a.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-700">Secteurs :</span>
                  <select
                    value={consultSecteur}
                    onChange={e => setConsultSecteur(e.target.value)}
                    className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[200px]"
                  >
                    <option value="">-- Tous les secteurs --</option>
                    {sectorsList.map(s => (
                      <option key={s.id} value={s.code}>{s.nom}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-700">Utilisateur :</span>
                  <select
                    value={consultUtilisateur}
                    onChange={e => setConsultUtilisateur(e.target.value)}
                    className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[120px]"
                  >
                    <option value="">-- Tous --</option>
                    {userFilterOptions.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                  <Link href="/admin/users/edit" className="text-[10px] font-semibold text-sky-700 hover:underline">GÃ©rer â†—</Link>
                </div>
              </div>

              {/* Actualiser Button */}
              <div className="flex items-center gap-4">
                <Button
                  onClick={fetchConsultAvoirs}
                  disabled={loadingConsult}
                  className="h-8 px-8 bg-white hover:bg-slate-50 text-slate-800 border border-slate-400 shadow-xs text-xs font-semibold flex items-center gap-1.5"
                >
                  {loadingConsult ? <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600" /> : <RotateCcw className="w-3.5 h-3.5" />}
                  <span>Actualiser</span>
                </Button>

                <div className="flex flex-col gap-1 text-[11px]">
                  <select
                    value={consultPeriod}
                    onChange={e => handlePeriodChange(e.target.value)}
                    className="h-5 px-1.5 border border-slate-400 rounded-xs bg-white text-[11px]"
                  >
                    <option value="aujourd'hui">aujourd&apos;hui</option>
                    <option value="ce_mois">ce mois</option>
                  </select>
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-slate-600">Debut :</span>
                    <input
                      type="date"
                      value={consultDateDebut}
                      onChange={e => setConsultDateDebut(e.target.value)}
                      className="h-5 px-1 border border-slate-400 rounded-xs bg-white text-[10px]"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-slate-600">Fin :</span>
                    <input
                      type="date"
                      value={consultDateFin}
                      onChange={e => setConsultDateFin(e.target.value)}
                      className="h-5 px-1 border border-slate-400 rounded-xs bg-white text-[10px]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Action Toolbar & Separated Quick Search Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-300">
              <Button
                onClick={() => toast.success(`Impression de la liste (${consultList.length} avoirs)`)}
                className="h-6 px-4 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs shadow-2xs"
              >
                <Printer className="w-3.5 h-3.5 mr-1" />
                Imprimer
              </Button>
              <span className="text-[11px] font-mono text-slate-600">
                {consultList.length} avoir(s) affichÃ©(s)
              </span>
            </div>

            {/* Barre de recherche rapide indÃ©pendante */}
            <div className="bg-white/75 border border-slate-300 rounded-xs px-2.5 py-1.5 flex items-center gap-2.5">
              <span className="text-[11px] font-bold text-slate-700">Recherche rapide :</span>
              <button
                type="button"
                onClick={fetchConsultAvoirs}
                className="w-7 h-7 rounded-full border border-slate-400 bg-white hover:bg-slate-50 flex items-center justify-center shadow-2xs cursor-pointer"
                title="Rechercher"
              >
                <Search className="w-4 h-4 text-slate-700" />
              </button>
              <input
                type="text"
                placeholder="Rechercher par NÂ° Avoir, Client..."
                value={consultSearchText}
                onChange={e => setConsultSearchText(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && fetchConsultAvoirs()}
                className="h-6 w-72 px-2 border border-slate-400 rounded-xs bg-white text-xs"
              />
              <Button
                onClick={() => {
                  setConsultSearchText('')
                  fetchConsultAvoirs()
                }}
                className="h-6 px-4 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs shadow-2xs"
              >
                Effacer
              </Button>
            </div>

            {/* Table Consultations Avoirs */}
            <div className="flex-1 bg-white border border-slate-300 rounded overflow-auto min-h-[220px]">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-[#f8fafc] border-b border-slate-300 text-slate-700 sticky top-0 font-semibold">
                  <tr>
                    <th className="p-1.5 border-r border-slate-200 text-center w-16">Imprimer</th>
                    <th className="p-1.5 border-r border-slate-200 text-center w-16">Modifier</th>
                    <th className="p-1.5 border-r border-slate-200 min-w-[180px]">Client</th>
                    <th className="p-1.5 border-r border-slate-200 text-center w-16">Secteur</th>
                    <th className="p-1.5 border-r border-slate-200 text-center w-20">CodeClient</th>
                    <th className="p-1.5 border-r border-slate-200 w-20 font-bold">Avoir</th>
                    <th className="p-1.5 border-r border-slate-200 w-20">Date</th>
                    <th className="p-1.5 border-r border-slate-200 text-right w-20">TotalHT</th>
                    <th className="p-1.5 border-r border-slate-200 text-right w-20">TotalTTC</th>
                    <th className="p-1.5 border-r border-slate-200 w-24">BL Ref</th>
                    <th className="p-1.5 text-center w-16">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {loadingConsult ? (
                    <tr>
                      <td colSpan={11} className="p-8 text-center text-slate-500 font-sans">
                        <Loader2 className="w-5 h-5 animate-spin mx-auto mb-1 text-sky-600" />
                        Chargement des avoirs clients...
                      </td>
                    </tr>
                  ) : consultList.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="p-8 text-center text-slate-400 font-sans italic">
                        Aucun avoir client trouvÃ© pour cette sÃ©lection.
                      </td>
                    </tr>
                  ) : (
                    consultList.map(c => (
                      <tr key={c.id} className="hover:bg-sky-50">
                        <td className="p-1 border-r border-slate-200 text-center font-sans">
                          <button
                            onClick={() => toast.success(`Impression Avoir ${c.avoirNumber}`)}
                            className="px-2 py-0.5 rounded-xs text-[10px] bg-slate-100 hover:bg-slate-200 border border-slate-300"
                          >
                            Imprimer
                          </button>
                        </td>
                        <td className="p-1 border-r border-slate-200 text-center font-sans">
                          <button
                            onClick={() => router.push(`/admin/ventes/avoirs?mode=modifications&id=${c.id}`)}
                            className="px-2 py-0.5 rounded-xs text-[10px] bg-slate-100 hover:bg-slate-200 border border-slate-300"
                          >
                            Modifier
                          </button>
                        </td>
                        <td className="p-1 border-r border-slate-200 font-sans font-semibold">{c.clientName}</td>
                        <td className="p-1 border-r border-slate-200 text-center">{c.clientSector || '-'}</td>
                        <td className="p-1 border-r border-slate-200 text-center">{c.clientCode}</td>
                        <td className="p-1 border-r border-slate-200 font-bold text-sky-800">{c.avoirNumber}</td>
                        <td className="p-1 border-r border-slate-200 font-sans">{c.date}</td>
                        <td className="p-1 border-r border-slate-200 text-right font-bold text-slate-800">{formatAmount(c.totalHt)}</td>
                        <td className="p-1 border-r border-slate-200 text-right font-bold text-sky-800">{formatAmount(c.totalTtc)}</td>
                        <td className="p-1 border-r border-slate-200 font-bold text-slate-700">{c.blRef || '-'}</td>
                        <td className="p-1 text-center font-sans">
                          <button
                            onClick={() => handleDeleteAvoir(c.id, c.avoirNumber)}
                            title="Annuler l'avoir"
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

            {/* Footer Totals */}
            <div className="flex items-center gap-8 pt-2 font-mono text-[11px]">
              <div className="flex items-center gap-2">
                <span className="font-sans text-slate-700">NBR des Avoirs :</span>
                <input readOnly value={consultList.length} className="h-6 w-20 text-center px-1 bg-white border border-slate-300 rounded-xs font-bold" />
              </div>
              <div className="flex items-center gap-2">
                <span className="font-sans text-slate-700">Total HT :</span>
                <input readOnly value={formatAmount(consultTotalHt)} className="h-6 w-28 text-center px-1 bg-white border border-slate-300 rounded-xs font-bold text-slate-800" />
              </div>
              <div className="flex items-center gap-2">
                <span className="font-sans text-slate-700">Total TTC :</span>
                <input readOnly value={formatAmount(consultTotalTtc)} className="h-6 w-28 text-center px-1 bg-white border border-slate-300 rounded-xs font-bold text-sky-800" />
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ==========================================
  // RENDER 2: AVOIRS MODIFICATIONS (Screenshot 5)
  // ==========================================
  if (isModifications) {
    return (
      <div className="flex flex-col h-full bg-[#cbd5e1]/40 text-slate-800 text-xs font-sans select-none pb-2">
        <div className="bg-[#edf3f8] border border-slate-400 rounded-md shadow-lg overflow-hidden flex flex-col flex-1">
          {/* Title Bar */}
          <div className="bg-[#f0f4f8] border-b border-slate-300 px-3 py-1 flex flex-wrap items-center justify-between gap-2">
            <span data-legacy-window-bar="true" className="text-xs font-bold text-slate-800">Avoirs Clients - Modifications / Annulation</span>
            <div className="ml-auto flex items-center gap-1 bg-white border border-slate-300 rounded p-0.5">
              {[
                { label: 'âž• Saisie Avoir', href: `/admin/ventes/avoirs${channelParam ? `?channel=${channelParam}` : ''}`, active: !isConsultations && !isModifications },
                { label: 'ðŸ” Consultations', href: `/admin/ventes/avoirs?mode=consultations${channelParam ? `&channel=${channelParam}` : ''}`, active: isConsultations },
                { label: 'âœï¸ Modifications', href: `/admin/ventes/avoirs?mode=modifications${channelParam ? `&channel=${channelParam}` : ''}`, active: isModifications },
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
              <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">â–¡</span>
              <span onClick={() => router.push('/admin')} className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[9px] cursor-pointer">âœ•</span>
            </div>
          </div>

          <div className="p-3 flex flex-col flex-1 gap-2">
            {/* Recherche Groupbox */}
            <fieldset className="border border-slate-300 rounded-sm px-3 pt-1 pb-2 bg-transparent flex flex-wrap items-center gap-6">
              <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Recherche Avoir</legend>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-600">Client :</span>
                <select
                  value={mSearchClientId}
                  onChange={e => {
                    setMSearchClientId(e.target.value)
                    const c = clients.find(cl => cl.id === e.target.value)
                    if (c) setMSearchCode(c.code)
                  }}
                  className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[200px]"
                >
                  <option value="">-- SÃ©lectionner un client --</option>
                  {clients.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-600">Code :</span>
                <input
                  type="text"
                  value={mSearchCode}
                  onChange={e => setMSearchCode(e.target.value)}
                  className="h-6 w-20 px-1 border border-slate-400 rounded-xs bg-white text-xs font-mono"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-600">Date :</span>
                <input
                  type="date"
                  value={mSearchDate}
                  onChange={e => setMSearchDate(e.target.value)}
                  className="h-6 px-1.5 border border-slate-400 rounded-xs bg-white text-xs"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-600">Avoir NÂ° :</span>
                <input
                  type="text"
                  value={mSearchAvoir}
                  onChange={e => setMSearchAvoir(e.target.value)}
                  placeholder="Ex: 33-261"
                  className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[120px] font-mono font-bold"
                />
                <button
                  onClick={async () => {
                    setLoadingMod(true)
                    try {
                      const res = await searchClientAvoirs({
                        clientId: mSearchClientId || undefined,
                        avoirNumber: mSearchAvoir || undefined,
                      })
                      if (res.length > 0) {
                        const det = await getClientAvoirDetails(res[0].id)
                        setMLoadedAvoir(det)
                        toast.success(`Avoir NÂ° ${res[0].avoirNumber} chargÃ©`)
                      } else {
                        toast.info('Aucun avoir correspondant trouvÃ©')
                      }
                    } finally {
                      setLoadingMod(false)
                    }
                  }}
                  className="h-6 px-3 bg-sky-600 hover:bg-sky-700 text-white rounded-xs text-xs font-semibold"
                >
                  Chercher
                </button>
              </div>
            </fieldset>

            {/* Modifications Groupbox */}
            {mLoadedAvoir && (
              <fieldset className="border border-slate-300 rounded-sm px-3 pt-1 pb-2 bg-transparent flex flex-wrap items-center gap-6">
                <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">DÃ©tails de l&apos;Avoir SÃ©lectionnÃ©</legend>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-600">Client :</span>
                  <span className="font-bold text-slate-800">{mLoadedAvoir.clientName} ({mLoadedAvoir.clientCode})</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-600">Avoir :</span>
                  <span className="font-mono font-bold text-sky-800">{mLoadedAvoir.avoirNumber}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-600">Date :</span>
                  <span>{mLoadedAvoir.date}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-600">BL RÃ©f :</span>
                  <span>{mLoadedAvoir.blRef || '-'}</span>
                </div>
              </fieldset>
            )}

            {/* Table M Avoirs */}
            <div className="flex-1 mx-1 flex gap-2 relative min-h-[220px] overflow-hidden bg-white border border-slate-300 mt-1">
              <div className="flex-1 overflow-auto">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead className="bg-[#f8fafc] border-b border-slate-300 text-slate-700 sticky top-0 font-semibold">
                    <tr>
                      <th className="p-1 border-r border-slate-200 text-center w-6">*</th>
                      <th className="p-1 border-r border-slate-200">CodeBarre</th>
                      <th className="p-1 border-r border-slate-200 min-w-[200px]">DÃ©signation Article</th>
                      <th className="p-1 border-r border-slate-200 text-center w-16 bg-amber-50">Cartons</th>
                      <th className="p-1 border-r border-slate-200 text-right w-16">QT (UnitÃ©s)</th>
                      <th className="p-1 border-r border-slate-200 text-right w-20">PU</th>
                      <th className="p-1 border-r border-slate-200 text-right w-24">TOTAL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {!mLoadedAvoir ? (
                      <tr>
                        <td colSpan={7} className="p-8 text-center text-slate-400 font-sans italic">
                          Veuillez rechercher et charger un avoir pour afficher ses lignes.
                        </td>
                      </tr>
                    ) : (
                      mLoadedAvoir.items.map((it, idx) => (
                        <tr key={it.id} className="hover:bg-sky-50">
                          <td className="p-1 border-r border-slate-200 text-center font-sans">{idx + 1}</td>
                          <td className="p-1 border-r border-slate-200 font-bold">{it.productCode}</td>
                          <td className="p-1 border-r border-slate-200 font-sans font-semibold">{it.productName}</td>
                          <td className="p-1 border-r border-slate-200 text-center bg-amber-50 font-bold">{it.cartonsQty}</td>
                          <td className="p-1 border-r border-slate-200 text-right font-bold text-slate-800">{it.quantity}</td>
                          <td className="p-1 border-r border-slate-200 text-right">{formatAmount(it.unitPrice)}</td>
                          <td className="p-1 border-r border-slate-200 text-right font-bold text-sky-800">{formatAmount(it.total)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Footer Row 1: Totals */}
            <div className="flex items-center justify-center gap-12 pt-2 font-mono text-[11px]">
              <div className="flex items-center gap-2">
                <span className="font-sans text-xs text-slate-700">Total HT :</span>
                <input
                  readOnly
                  value={mLoadedAvoir ? formatAmount(mLoadedAvoir.totalHt) : '0,00'}
                  className="h-6 w-36 text-center px-1 bg-white border border-slate-300 rounded shadow-2xs font-bold text-slate-800"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="font-sans text-xs text-slate-700">Total TTC :</span>
                <input
                  readOnly
                  value={mLoadedAvoir ? formatAmount(mLoadedAvoir.totalTtc) : '0,00'}
                  className="h-6 w-36 text-center px-1 bg-white border border-slate-300 rounded shadow-2xs font-bold text-sky-800"
                />
              </div>
            </div>

            {/* Footer Row 2: Action Buttons */}
            <div className="flex items-center justify-center gap-4 pt-2">
              <Button
                disabled={!mLoadedAvoir}
                onClick={() => {
                  if (mLoadedAvoir) {
                    handleDeleteAvoir(mLoadedAvoir.id, mLoadedAvoir.avoirNumber)
                  }
                }}
                className="h-9 px-10 text-xs font-semibold bg-white hover:bg-red-50 text-red-700 border border-slate-300 shadow-sm rounded-md"
              >
                Supprimer / Annuler l&apos;Avoir
              </Button>
              <Button
                onClick={() => router.push('/admin/ventes/avoirs?mode=reference')}
                className="h-9 px-10 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-600 border border-slate-300 shadow-sm rounded-md"
              >
                Fermer
              </Button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // ==========================================
  // RENDER 3: AVOIRS CLIENTS WINDOW (Screenshots 1, 2, 3)
  // ==========================================
  return (
    <div className="flex flex-col h-full bg-[#cbd5e1]/40 text-slate-800 text-xs font-sans select-none pb-2">
      <div className="bg-[#edf3f8] border border-slate-400 rounded-md shadow-lg overflow-hidden flex flex-col flex-1">
        {/* Title Bar */}
        <div className="bg-[#f0f4f8] border-b border-slate-300 px-3 py-1 flex flex-wrap items-center justify-between gap-2">
          <span data-legacy-window-bar="true" className="text-xs font-bold text-slate-800">
            Avoirs Clients - {modeParam === 'barcode' ? 'Saisie Code-Barre' : (modeParam === 'designation' ? 'Saisie DÃ©signation' : 'Saisie RÃ©fÃ©rence')}
          </span>
          <div className="ml-auto flex items-center gap-1 bg-white border border-slate-300 rounded p-0.5">
            {[
              { label: 'âž• Saisie Avoir', href: `/admin/ventes/avoirs${channelParam ? `?channel=${channelParam}` : ''}`, active: !isConsultations && !isModifications },
              { label: 'ðŸ” Consultations', href: `/admin/ventes/avoirs?mode=consultations${channelParam ? `&channel=${channelParam}` : ''}`, active: isConsultations },
              { label: 'âœï¸ Modifications', href: `/admin/ventes/avoirs?mode=modifications${channelParam ? `&channel=${channelParam}` : ''}`, active: isModifications },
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
            <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">â–¡</span>
            <span onClick={() => router.push('/admin')} className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[9px] cursor-pointer">âœ•</span>
          </div>
        </div>

        {/* GroupBox Details */}
        <div className="p-3 pb-1 flex flex-col gap-2">
          <fieldset className="border border-slate-300 rounded-sm px-3 pt-1 pb-2 bg-transparent flex flex-wrap items-center gap-6">
            <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Details Client &amp; Avoir</legend>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-600">Clients :</span>
              <select
                value={selectedClientId}
                onChange={e => handleClientChange(e.target.value)}
                className="h-6 px-2 border border-slate-400 rounded-xs bg-white text-xs min-w-[200px]"
              >
                {clients.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-600">Code :</span>
              <input
                type="text"
                value={selectedClientCode}
                onChange={e => handleClientCodeChange(e.target.value)}
                className="h-6 w-20 px-1.5 text-center border border-slate-400 rounded-xs bg-white text-xs font-mono font-bold"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-600">Avoir NÂ° :</span>
              <input
                type="text"
                value={avoirNumber}
                onChange={e => setAvoirNumber(e.target.value)}
                className="h-6 w-32 px-2 text-center border border-slate-400 rounded-xs bg-white text-xs font-mono font-bold text-slate-800"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-600">Date :</span>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                className="h-6 px-1.5 border border-slate-400 rounded-xs bg-white text-xs"
              />
            </div>

            {selectedClient && (
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-600">Solde Actuel :</span>
                <span className="font-mono font-bold text-sky-800 text-xs">
                  {formatAmount(selectedClient.balance)} DH
                </span>
              </div>
            )}
          </fieldset>

          {/* GroupBox Reglement Espece */}
          <fieldset className="border border-slate-300 rounded-sm px-3 pt-1 pb-2 bg-transparent flex flex-wrap items-center gap-6">
            <legend className="text-[11px] font-sans text-slate-700 px-1 font-semibold">Options &amp; RÃ©fÃ©rence BL</legend>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-600">RÃ©f BL (optionnel) :</span>
              <input
                type="text"
                value={blRef}
                onChange={e => setBlRef(e.target.value)}
                placeholder="Ex: 33-268478"
                className="h-6 w-32 px-2 border border-slate-400 rounded-xs bg-white text-xs font-mono"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-600">Motif :</span>
              <input
                type="text"
                value={motif}
                onChange={e => setMotif(e.target.value)}
                placeholder="Ex: PÃ©rimÃ©, EndommagÃ©..."
                className="h-6 w-48 px-2 border border-slate-400 rounded-xs bg-white text-xs"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-600">EspÃ¨ce rendu :</span>
              <input
                type="text"
                value={especeRendu}
                onChange={e => setEspeceRendu(e.target.value)}
                placeholder="0.00"
                className="h-6 w-28 px-2 text-right border border-slate-400 rounded-xs bg-white text-xs font-mono font-bold text-emerald-700"
              />
            </div>
          </fieldset>

          {/* Live Return Policy Control Strip (Rules 1..5) */}
          <div
            className={`mx-1 rounded-sm border px-3 py-2 text-[11px] space-y-1.5 ${
              !returnEvaluation.allowed
                ? 'bg-rose-50 border-rose-300 text-rose-900'
                : globalOverrideActive
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : 'bg-sky-50/80 border-sky-200 text-slate-700'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3 font-mono">
                <span>
                  <b>Ratio client :</b>{' '}
                  <span
                    className={
                      returnEvaluation.metrics.clientProjectedRatioPct >
                      returnEvaluation.metrics.clientMaxRatioPct
                        ? 'text-rose-700 font-bold'
                        : 'text-emerald-700 font-bold'
                    }
                  >
                    {returnEvaluation.metrics.clientCurrentRatioPct.toFixed(2)}% â†’{' '}
                    {returnEvaluation.metrics.clientProjectedRatioPct.toFixed(2)}%
                  </span>{' '}
                  / Seuil {returnEvaluation.metrics.clientMaxRatioPct}%
                </span>
                <span>
                  <b>Cumul mois :</b>{' '}
                  <span
                    className={
                      returnEvaluation.metrics.clientProjectedMonthlyReturnsDH >
                      returnEvaluation.metrics.clientMonthlyCapDH
                        ? 'text-rose-700 font-bold'
                        : 'text-emerald-700 font-bold'
                    }
                  >
                    {formatAmount(returnEvaluation.metrics.clientProjectedMonthlyReturnsDH)}
                  </span>{' '}
                  / {formatAmount(returnEvaluation.metrics.clientMonthlyCapDH)} DH
                </span>
                <span>
                  <b>Plafond/jour vendeur :</b>{' '}
                  <span
                    className={
                      returnEvaluation.metrics.sellerProjectedDailyReturnsDH >
                      returnEvaluation.metrics.sellerDailyCapDH
                        ? 'text-rose-700 font-bold'
                        : 'text-emerald-700 font-bold'
                    }
                  >
                    {formatAmount(returnEvaluation.metrics.sellerProjectedDailyReturnsDH)}
                  </span>{' '}
                  / {formatAmount(returnEvaluation.metrics.sellerDailyCapDH)} DH
                </span>
              </div>
              <div className="flex items-center gap-2">
                {globalOverrideActive && (
                  <span className="rounded bg-amber-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    DÃ©rogation Globale Active
                  </span>
                )}
                <Link
                  href="/admin/settings/retours"
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700 hover:bg-slate-100"
                >
                  âš™ï¸ Politique Retours
                </Link>
              </div>
            </div>
            {!returnEvaluation.allowed && (
              <div className="space-y-0.5 border-t border-rose-200 pt-1">
                {returnEvaluation.violations.map((v, idx) => (
                  <div key={idx} className="flex items-center gap-1.5 font-semibold text-rose-700">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{v.messageFr}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Table Area */}
          <div className="flex-1 mx-1 flex gap-2 relative min-h-[220px] overflow-hidden bg-white border border-slate-300 mt-1">
            <div className="flex-1 overflow-auto">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-[#f8fafc] border-b border-slate-300 text-slate-700 sticky top-0 font-semibold">
                  <tr>
                    <th className="p-1 border-r border-slate-200 text-center w-6">*</th>
                    <th className="p-1 border-r border-slate-200 min-w-[120px]">Code / Ref</th>
                    <th className="p-1 border-r border-slate-200 min-w-[180px]">Nom Article</th>
                    <th className="p-1 border-r border-slate-200 text-center bg-amber-400 text-white font-bold w-20">QT.Carton</th>
                    <th className="p-1 border-r border-slate-200 text-right w-16">QT (UnitÃ©s)</th>
                    <th className="p-1 border-r border-slate-200 text-right w-16">PU</th>
                    <th className="p-1 border-r border-slate-200 text-right w-10">TVA</th>
                    <th className="p-1 border-r border-slate-200 text-right w-20">HT</th>
                    <th className="p-1 border-r border-slate-200 text-right w-20">TOTAL</th>
                    <th className="p-1 border-r border-slate-200 text-right w-16">Remise %</th>
                    <th className="p-1 text-center w-8">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {lines.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="p-8 text-center text-slate-400 font-sans italic">
                        Aucun article dans l&apos;avoir. Cliquez sur le bouton (+) vert Ã  droite pour ajouter des produits.
                      </td>
                    </tr>
                  ) : (
                    lines.map((l, index) => (
                      <tr key={l.id} className="hover:bg-sky-50">
                        <td className="p-1 border-r border-slate-200 text-center font-sans">{index + 1}</td>
                        <td className="p-1 border-r border-slate-200 font-bold text-sky-800">{l.reference}</td>
                        <td className="p-1 border-r border-slate-200 font-sans">{l.nom}</td>

                        {/* QT.Carton */}
                        <td className="p-1 border-r border-slate-200 text-center bg-amber-50">
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={l.qtCarton}
                            onChange={e => handleUpdateLine(l.id, 'qtCarton', Number(e.target.value))}
                            className="w-16 h-5 text-center bg-white border border-slate-300 rounded-xs font-bold"
                          />
                        </td>

                        {/* QT UnitÃ©s */}
                        <td className="p-1 border-r border-slate-200 text-right">
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={l.qt}
                            onChange={e => handleUpdateLine(l.id, 'qt', Number(e.target.value))}
                            className="w-16 h-5 text-right bg-white border border-slate-300 rounded-xs font-bold"
                          />
                        </td>

                        {/* PU */}
                        <td className="p-1 border-r border-slate-200 text-right">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={l.pu}
                            onChange={e => handleUpdateLine(l.id, 'pu', Number(e.target.value))}
                            className="w-16 h-5 text-right bg-white border border-slate-300 rounded-xs"
                          />
                        </td>

                        <td className="p-1 border-r border-slate-200 text-right">{l.tva}%</td>
                        <td className="p-1 border-r border-slate-200 text-right font-bold text-slate-800">{formatAmount(l.ht)}</td>
                        <td className="p-1 border-r border-slate-200 text-right font-bold text-sky-800">{formatAmount(l.total)}</td>
                        <td className="p-1 border-r border-slate-200 text-right">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={l.remisePercent}
                            onChange={e => handleUpdateLine(l.id, 'remisePercent', Number(e.target.value))}
                            className="w-12 h-5 text-center bg-white border border-slate-300 rounded-xs"
                          />
                        </td>
                        <td className="p-1 text-center font-sans">
                          <button
                            onClick={() => handleRemoveLine(l.id)}
                            title="Supprimer la ligne"
                            className="p-0.5 text-red-600 hover:bg-red-50 rounded"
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

            {/* Right Floating Search / Add Buttons */}
            <div className="w-10 border-l border-slate-200 bg-[#f8fafc] flex flex-col items-center py-3 gap-3 shrink-0">
              <button
                onClick={() => setShowProductModal(true)}
                title="Ajouter un article du catalogue"
                className="w-8 h-8 rounded-full border-2 border-emerald-500 bg-white hover:bg-emerald-50 text-emerald-600 flex items-center justify-center shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                onClick={() => setShowProductModal(true)}
                title="Rechercher article"
                className="w-8 h-8 rounded-full border-2 border-sky-500 bg-white hover:bg-sky-50 text-sky-600 flex items-center justify-center shadow-xs cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Footer Area */}
          <div className="pt-2">
            <div className="flex items-center justify-between font-mono text-[11px]">
              <label className="flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer font-sans">
                <input
                  type="checkbox"
                  checked={enregistrerCommeModele}
                  onChange={e => setEnregistrerCommeModele(e.target.checked)}
                  className="rounded text-sky-600"
                />
                <span>Enregistrer comme modÃ¨le</span>
              </label>

              <div className="flex items-center gap-8">
                <div className="flex items-center gap-2">
                  <span className="font-sans text-xs text-slate-700">Total HT :</span>
                  <input
                    readOnly
                    value={totalHt > 0 ? formatAmount(totalHt) : '0,00'}
                    className="h-6 w-36 text-center px-1 bg-white border border-slate-300 rounded shadow-2xs font-bold text-slate-800"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-sans text-xs text-slate-700">Total TTC :</span>
                  <input
                    readOnly
                    value={totalTtc > 0 ? formatAmount(totalTtc) : '0,00'}
                    className="h-6 w-36 text-center px-1 bg-white border border-slate-300 rounded shadow-2xs font-bold text-sky-800"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-4 pt-3">
              <Button
                onClick={handleSaveAvoir}
                disabled={isSubmitting || lines.length === 0}
                className="h-9 px-12 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 shadow-sm rounded-md flex items-center gap-2"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin text-sky-600" />}
                <span>Enregistrer l&apos;Avoir</span>
              </Button>
              <Button
                onClick={() => router.push('/admin')}
                className="h-9 px-12 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-600 border border-slate-300 shadow-sm rounded-md"
              >
                Annuler
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal: SÃ©lection d'Articles */}
      {showProductModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-400 rounded-md shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[80vh]">
            <div className="bg-[#f0f4f8] border-b border-slate-300 px-3 py-2 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">Catalogue des Produits - SÃ©lection Avoir Client</span>
              <button onClick={() => setShowProductModal(false)} className="text-slate-500 hover:text-red-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 border-b border-slate-200 flex items-center gap-2">
              <Search className="w-4 h-4 text-slate-500" />
              <input
                type="text"
                placeholder="Rechercher par rÃ©fÃ©rence, dÃ©signation ou code-barre..."
                value={productSearch}
                onChange={e => setProductSearch(e.target.value)}
                autoFocus
                className="flex-1 h-7 px-2 border border-slate-300 rounded text-xs"
              />
            </div>
            <div className="flex-1 overflow-auto p-2">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-100 sticky top-0">
                  <tr>
                    <th className="p-1.5 border-b font-semibold">Code / RÃ©f</th>
                    <th className="p-1.5 border-b font-semibold">DÃ©signation</th>
                    <th className="p-1.5 border-b text-center font-semibold">التغليف / Colisage</th>
                    <th className="p-1.5 border-b text-right font-semibold">Prix Unit.</th>
                    <th className="p-1.5 border-b text-right font-semibold">Stock</th>
                    <th className="p-1.5 border-b text-center font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-slate-400 font-sans italic">
                        Aucun produit trouvÃ©.
                      </td>
                    </tr>
                  ) : (
                    filteredProducts.map(p => (
                      <tr key={p.id} className="hover:bg-sky-50">
                        <td className="p-1.5 font-bold text-sky-800">{p.ref || p.code}</td>
                        <td className="p-1.5 font-sans font-medium">{p.name}</td>
                        <td className="p-1.5 text-center bg-amber-50 font-bold">{p.packagingQty}</td>
                        <td className="p-1.5 text-right font-bold">{formatAmount(p.unitPrice)}</td>
                        <td className="p-1.5 text-right font-sans">{p.stock}</td>
                        <td className="p-1.5 text-center font-sans">
                          <Button
                            size="sm"
                            onClick={() => handleAddProductToLines(p)}
                            className="h-6 px-3 bg-sky-600 hover:bg-sky-700 text-white text-[10px]"
                          >
                            Ajouter
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="p-2 border-t border-slate-200 bg-slate-50 flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowProductModal(false)}
                className="text-xs"
              >
                Fermer
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default function AvoirsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-slate-500 font-sans">Chargement des Avoirs Clients...</div>}>
      <AvoirsContent />
    </Suspense>
  )
}
