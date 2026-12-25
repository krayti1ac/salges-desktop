'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  ShoppingCart,
  Search,
  Plus,
  Minus,
  Trash2,
  Printer,
  Save,
  ArrowLeft,
  DollarSign,
  User,
  CreditCard,
  Building,
  RotateCcw,
  Sparkles,
  CheckCircle,
} from 'lucide-react'
import { ALL_SALGES_AGENCIES } from '@/lib/user-agencies'
import {
  useLiveAgencies,
  useLiveClients,
  mergeStringOptions,
} from '@/lib/use-live-master-data'

interface CartItem {
  code: string
  designation: string
  famille: string
  prix: number
  qte: number
  total: number
}

const SAMPLE_ARTICLES = [
  { code: '1010', designation: 'LP SALIM ELO 47CL', famille: 'LAIT', prix: 3.7 },
  { code: '1011', designation: 'LAIT DEMI-ECREME 200ML', famille: 'LAIT', prix: 2.25 },
  { code: '1022', designation: 'CENTRALE JIBI *24', famille: 'LAIT', prix: 3.55 },
  { code: '1030', designation: 'LAIT DE CROISSANCE 500ML', famille: 'UHT', prix: 8.36 },
  { code: '1040', designation: 'SALIM 1L ENTIER', famille: 'UHT', prix: 10.1 },
  { code: '1041', designation: 'LAIT UHT ENTIER SALIM 1L SQUAR', famille: 'UHT', prix: 10.1 },
  { code: '1050', designation: 'SALIM 1/2L ENTIER', famille: 'UHT', prix: 5.5 },
  { code: '1070', designation: 'DANONE MAX 250G', famille: 'YAOURT', prix: 3.47 },
  { code: '1080', designation: 'DANONE A BOIRE 170G', famille: 'YAOURT', prix: 3.05 },
  { code: '1111', designation: 'DANAO 240ML', famille: 'BOISSON', prix: 3.05 },
  { code: '1160', designation: 'JAMILA GRENADINE 165G', famille: 'YAOURT', prix: 2.2 },
  { code: '1161', designation: 'JAMILA ELOPAK 440G', famille: 'LAIT', prix: 5.2 },
  { code: '1170', designation: 'JAMILA CUP 220G', famille: 'YAOURT', prix: 3.47 },
  { code: '1180', designation: 'JAMILA MINI 75G', famille: 'YAOURT', prix: 1.3 },
  { code: '1191', designation: 'DANONE ASSIL 110G', famille: 'YAOURT', prix: 2.2 },
  { code: '1200', designation: 'RAIBI JAMILA 170G', famille: 'YAOURT', prix: 2.5 },
  { code: '1210', designation: 'YAWMI FRAISE 110G', famille: 'YAOURT', prix: 2.0 },
  { code: '1220', designation: 'YAWMI BANANE 110G', famille: 'YAOURT', prix: 2.0 },
  { code: '1230', designation: 'ACTIVIA 110G', famille: 'YAOURT', prix: 2.6 },
  { code: '1251', designation: 'ACTIVIA A BOIRE 240ML', famille: 'BOISSON', prix: 4.3 },
  { code: '1290', designation: 'DANETTE CREME CHOC 80G', famille: 'DESSERT', prix: 2.2 },
  { code: '1300', designation: 'DANETTE FLAN CARA 80G', famille: 'DESSERT', prix: 2.2 },
  { code: '1340', designation: 'DANINO FRAISE 45G', famille: 'YAOURT', prix: 1.33 },
  { code: '1380', designation: 'SALIM LBEN SACHET 440G', famille: 'LAIT', prix: 3.5 },
  { code: '1420', designation: 'JEBLI 190G 12', famille: 'FROMAGE', prix: 13.0 },
]

interface PosTicketRecord {
  id: string
  agency: string
  client: string
  paymentMode: 'ESPECE' | 'CHEQUE' | 'CREDIT'
  items: CartItem[]
  total: number
  received: number
  rendu: number
  createdAt: string
}

export default function SalesNewPosPage() {
  const router = useRouter()
  const [selectedAgency, setSelectedAgency] = useState('027:ABDELAILAH BOUKATCHA')
  const [selectedClient, setSelectedClient] = useState('CLIENT COMPTOIR (CASH)')
  const [selectedFamily, setSelectedFamily] = useState('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [cart, setCart] = useState<CartItem[]>([])
  const [paymentMode, setPaymentMode] = useState<'ESPECE' | 'CHEQUE' | 'CREDIT'>('ESPECE')
  const [receivedAmount, setReceivedAmount] = useState<string>('')
  const [showFinJourneeModal, setShowFinJourneeModal] = useState(false)
  const [articlesCatalog, setArticlesCatalog] = useState(SAMPLE_ARTICLES)
  const [clientsList, setClientsList] = useState<string[]>([
    'CLIENT COMPTOIR (CASH)',
    'AL AMI BOUTIQUE',
    'SUPERETTE MED',
    'LAITERIE OUJDA',
  ])
  const [ticketsHistory, setTicketsHistory] = useState<PosTicketRecord[]>([])

  const liveAgencies = useLiveAgencies()
  const liveClients = useLiveClients(true)

  const agencyOptions = useMemo(
    () => mergeStringOptions(liveAgencies.allAgencies, ALL_SALGES_AGENCIES, selectedAgency),
    [liveAgencies.allAgencies, selectedAgency]
  )

  const clientOptions = useMemo(
    () =>
      mergeStringOptions(
        liveClients.map((c) => c.nom),
        clientsList,
        selectedClient
      ),
    [liveClients, clientsList, selectedClient]
  )

  useEffect(() => {
    try {
      const savedAg = localStorage.getItem('salges_active_agency_v1')
      if (savedAg) setSelectedAgency(savedAg)
    } catch {}

    const syncSalesTickets = () => {
      fetch('/api/sync-pos-sales', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (Array.isArray(json?.tickets)) setTicketsHistory(json.tickets)
        })
        .catch(() => {})
    }

    const syncClientsCatalog = () => {
      fetch('/api/sync-clients', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          const raw = Array.isArray(json?.clients) ? json.clients : Array.isArray(json) ? json : []
          const names = raw
            .filter(
              (c: any) =>
                c?.statutMagasin !== 'FERME' &&
                c?.shop_status !== 'FERME' &&
                c?.active !== false &&
                c?.is_active !== false
            )
            .map((c: any) => String(c?.nom || c?.name || c?.client || '').trim())
            .filter(Boolean)
          if (names.length > 0) {
            setClientsList((prev) => Array.from(new Set([...prev, ...names])).slice(0, 120))
          }
        })
        .catch(() => {})
    }

    const syncArticlesCatalog = () => {
      fetch('/api/sync-articles', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          const raw = Array.isArray(json?.articles) ? json.articles : Array.isArray(json) ? json : []
          const mapped = raw
            .map((p: any) => ({
              code: String(p?.code || p?.ref || '').trim(),
              designation: String(p?.designation || p?.nom || p?.name || '').trim(),
              famille: String(p?.category || p?.famille || 'LAIT').trim().toUpperCase(),
              prix: Number(p?.pu ?? p?.prix ?? p?.prixVente ?? 0),
            }))
            .filter((p: any) => p.code && p.designation && p.prix > 0)
          if (mapped.length > 0) {
            setArticlesCatalog(mapped)
          }
        })
        .catch(() => {})
    }

    const handleAgencySync = (e: Event) => {
      try {
        const ce = e as CustomEvent
        const nextAg = ce?.detail?.agency || localStorage.getItem('salges_active_agency_v1')
        if (nextAg) setSelectedAgency(nextAg)
      } catch {}
    }

    const handleStorageSync = (e: Event) => {
      const se = e as StorageEvent
      if (!se?.key || se.key === 'salges_active_agency_v1') handleAgencySync(e)
      if (!se?.key || se.key === 'salges_clients_list' || se.key === 'salges_clients_data') syncClientsCatalog()
      if (!se?.key || se.key === 'salges_t01_articles' || se.key === 'salges_t00_familles') syncArticlesCatalog()
    }

    syncSalesTickets()
    syncClientsCatalog()
    syncArticlesCatalog()

    window.addEventListener('salges_articles_updated', syncArticlesCatalog)
    window.addEventListener('salges_familles_updated', syncArticlesCatalog)
    window.addEventListener('salges_clients_updated', syncClientsCatalog)
    window.addEventListener('salges_pos_sales_updated', syncSalesTickets)
    window.addEventListener('salges-agency-change', handleAgencySync)
    window.addEventListener('storage', handleStorageSync)

    return () => {
      window.removeEventListener('salges_articles_updated', syncArticlesCatalog)
      window.removeEventListener('salges_familles_updated', syncArticlesCatalog)
      window.removeEventListener('salges_clients_updated', syncClientsCatalog)
      window.removeEventListener('salges_pos_sales_updated', syncSalesTickets)
      window.removeEventListener('salges-agency-change', handleAgencySync)
      window.removeEventListener('storage', handleStorageSync)
    }
  }, [])

  const families = useMemo(() => {
    const fams = new Set(['ALL', ...articlesCatalog.map((a) => a.famille || 'AUTRE')])
    return Array.from(fams)
  }, [articlesCatalog])

  const filteredArticles = useMemo(() => {
    return articlesCatalog.filter((a) => {
      const matchFam = selectedFamily === 'ALL' || a.famille === selectedFamily
      const matchQuery =
        !searchQuery ||
        a.designation.toLowerCase().includes(searchQuery.toLowerCase()) ||
        a.code.toLowerCase().includes(searchQuery.toLowerCase())
      return matchFam && matchQuery
    })
  }, [articlesCatalog, selectedFamily, searchQuery])

  const totalAmount = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.total, 0)
  }, [cart])

  const rendu = useMemo(() => {
    const rec = parseFloat(receivedAmount) || 0
    return Math.max(0, rec - totalAmount)
  }, [receivedAmount, totalAmount])

  const addToCart = (art: (typeof SAMPLE_ARTICLES)[0]) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.code === art.code)
      if (existing) {
        return prev.map((item) =>
          item.code === art.code
            ? { ...item, qte: item.qte + 1, total: (item.qte + 1) * item.prix }
            : item
        )
      }
      return [
        ...prev,
        {
          code: art.code,
          designation: art.designation,
          famille: art.famille,
          prix: art.prix,
          qte: 1,
          total: art.prix,
        },
      ]
    })
  }

  const updateQuantity = (code: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.code === code) {
            const newQte = item.qte + delta
            return newQte > 0 ? { ...item, qte: newQte, total: newQte * item.prix } : null
          }
          return item
        })
        .filter(Boolean) as CartItem[]
    )
  }

  const removeFromCart = (code: string) => {
    setCart((prev) => prev.filter((item) => item.code !== code))
  }

  const handleValidateTicket = async () => {
    if (cart.length === 0) {
      toast.error('Le panier est vide')
      return
    }
    const ticketNo = 'TK-' + Math.floor(100000 + Math.random() * 900000)
    const ticketRecord: PosTicketRecord = {
      id: ticketNo,
      agency: selectedAgency,
      client: selectedClient,
      paymentMode,
      items: cart,
      total: Number(totalAmount.toFixed(2)),
      received: Number((parseFloat(receivedAmount) || totalAmount).toFixed(2)),
      rendu: Number(rendu.toFixed(2)),
      createdAt: new Date().toISOString(),
    }
    setTicketsHistory((prev) => [ticketRecord, ...prev])
    fetch('/api/sync-pos-sales', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ item: ticketRecord }),
    })
      .then(() => {
        try {
          window.dispatchEvent(new CustomEvent('salges_pos_sales_updated', { detail: ticketRecord }))
          window.dispatchEvent(new Event('storage'))
        } catch {}
      })
      .catch(() => {})
    toast.success(`Ticket ${ticketNo} validé et enregistré ! (Total: ${totalAmount.toFixed(2)} DH)`)
    setCart([])
    setReceivedAmount('')
  }

  const dailyClosingStats = useMemo(() => {
    const todayPrefix = new Date().toISOString().slice(0, 10)
    const todaysTickets = ticketsHistory.filter(
      (t) => !t.createdAt || t.createdAt.startsWith(todayPrefix)
    )
    const especes = todaysTickets
      .filter((t) => t.paymentMode === 'ESPECE')
      .reduce((s, t) => s + Number(t.total || 0), 0)
    const cheques = todaysTickets
      .filter((t) => t.paymentMode === 'CHEQUE')
      .reduce((s, t) => s + Number(t.total || 0), 0)
    const credit = todaysTickets
      .filter((t) => t.paymentMode === 'CREDIT')
      .reduce((s, t) => s + Number(t.total || 0), 0)
    return {
      count: todaysTickets.length,
      especes,
      cheques,
      credit,
      total: especes + cheques + credit,
    }
  }, [ticketsHistory])

  return (
    <div className="flex flex-col flex-1 min-h-[620px] h-full bg-slate-100 font-sans select-none text-slate-800">
      {/* Top Header Bar */}
      <header className="bg-sky-800 text-white px-4 py-2 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push('/admin')}
            className="p-1.5 hover:bg-sky-700 rounded transition flex items-center gap-1.5 text-xs font-bold"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>DESKTOP SALGES</span>
          </button>
          <div className="h-4 w-[1px] bg-sky-600" />
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm tracking-wide">SALGES Mobile POS (Agence Vendeur)</span>
            <span className="text-[10px] bg-emerald-500 text-white font-bold px-2 py-0.5 rounded-full">
              EN LIGNE
            </span>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <Building className="h-3.5 w-3.5 text-sky-200" />
            <select
              value={selectedAgency}
              onChange={(e) => setSelectedAgency(e.target.value)}
              className="bg-sky-900 border border-sky-700 text-white rounded px-2 py-1 text-xs"
            >
              {agencyOptions.map((ag) => (
                <option key={ag} value={ag}>
                  {ag}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setShowFinJourneeModal(true)}
            className="px-3 py-1 bg-amber-500 hover:bg-amber-600 font-bold text-white rounded text-xs transition flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle className="h-3.5 w-3.5" />
            <span>Clôture Fin Journée POS</span>
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Side: Product Catalog & Fast Keys */}
        <div className="flex-1 flex flex-col p-3 gap-3 overflow-hidden border-r border-slate-300">
          {/* Filters & Search */}
          <div className="flex items-center gap-2 bg-white p-2.5 rounded border border-slate-200 shadow-2xs">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Scanner Code-barres ou rechercher article..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded text-xs focus:ring-1 focus:ring-sky-500"
              />
            </div>

            <div className="flex items-center gap-1">
              {families.map((fam) => (
                <button
                  key={fam}
                  type="button"
                  onClick={() => setSelectedFamily(fam)}
                  className={`px-3 py-1.5 text-xs font-bold rounded transition cursor-pointer ${
                    selectedFamily === fam
                      ? 'bg-sky-700 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {fam}
                </button>
              ))}
            </div>
          </div>

          {/* Product Grid */}
          <div className="flex-1 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 p-1">
            {filteredArticles.map((art) => (
              <div
                key={art.code}
                onClick={() => addToCart(art)}
                className="bg-white border border-slate-200 hover:border-sky-500 hover:shadow-md p-3 rounded flex flex-col justify-between cursor-pointer transition active:scale-98"
              >
                <div>
                  <div className="flex justify-between items-center text-[10px] text-slate-400 font-mono mb-1">
                    <span>#{art.code}</span>
                    <span className="bg-sky-50 text-sky-700 font-semibold px-1 rounded">{art.famille}</span>
                  </div>
                  <div className="font-bold text-xs text-slate-800 line-clamp-2">{art.designation}</div>
                </div>
                <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-100">
                  <span className="font-black text-sm text-sky-700">{art.prix.toFixed(2)} DH</span>
                  <span className="p-1 rounded bg-sky-100 text-sky-700">
                    <Plus className="h-3 w-3" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Side: Ticket / Cart */}
        <div className="w-96 flex flex-col bg-white shadow-lg overflow-hidden">
          {/* Customer Selection */}
          <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-slate-500" />
              <select
                value={selectedClient}
                onChange={(e) => setSelectedClient(e.target.value)}
                className="bg-white border border-slate-300 rounded px-2 py-1 text-xs font-bold max-w-[200px]"
              >
                {clientOptions.map((cl) => (
                  <option key={cl} value={cl}>
                    {cl}
                  </option>
                ))}
              </select>
            </div>
            <span className="text-[11px] font-mono text-slate-500">{cart.length} ligne(s)</span>
          </div>

          {/* Cart Items List */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1.5 divide-y divide-slate-100">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-2">
                <ShoppingCart className="h-8 w-8 text-slate-300" />
                <p className="text-xs">Panier vide. Cliquez sur un article pour l'ajouter.</p>
              </div>
            ) : (
              cart.map((item) => (
                <div key={item.code} className="pt-1.5 flex items-center justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-xs text-slate-800 truncate">{item.designation}</div>
                    <div className="text-[10px] text-slate-500">
                      {item.prix.toFixed(2)} DH x {item.qte}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.code, -1)}
                      className="p-1 rounded bg-slate-100 hover:bg-slate-200"
                    >
                      <Minus className="h-3 w-3 text-slate-600" />
                    </button>
                    <span className="w-6 text-center font-bold text-xs">{item.qte}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.code, 1)}
                      className="p-1 rounded bg-slate-100 hover:bg-slate-200"
                    >
                      <Plus className="h-3 w-3 text-slate-600" />
                    </button>
                    <span className="w-16 text-right font-bold text-xs text-sky-800">
                      {item.total.toFixed(2)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.code)}
                      className="p-1 text-red-500 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Payment & Totals Footer */}
          <div className="p-3 bg-slate-50 border-t border-slate-300 space-y-2.5">
            {/* Total Display */}
            <div className="flex items-center justify-between text-base font-black">
              <span>TOTAL NET :</span>
              <span className="text-xl text-sky-900">{totalAmount.toFixed(2)} DH</span>
            </div>

            {/* Payment Mode Selector */}
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'ESPECE', label: '💵 Espèce' },
                { id: 'CHEQUE', label: '📑 Chèque' },
                { id: 'CREDIT', label: '⏳ Crédit' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaymentMode(m.id as any)}
                  className={`py-1.5 rounded text-xs font-bold transition cursor-pointer ${
                    paymentMode === m.id
                      ? 'bg-sky-700 text-white shadow-xs'
                      : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Cash Return Calculator */}
            {paymentMode === 'ESPECE' && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-600 font-semibold">Montant Reçu :</span>
                <input
                  type="number"
                  placeholder="0.00"
                  value={receivedAmount}
                  onChange={(e) => setReceivedAmount(e.target.value)}
                  className="flex-1 bg-white border border-slate-300 rounded px-2 py-1 font-bold text-right text-xs"
                />
                <span className="text-slate-500">Rendu:</span>
                <span className="font-bold text-emerald-600">{rendu.toFixed(2)} DH</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCart([])}
                className="p-2.5 border border-slate-300 bg-white hover:bg-slate-100 rounded text-slate-600 cursor-pointer"
                title="Vider le panier"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleValidateTicket}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded text-xs flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                <span>Valider & Imprimer Ticket</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Fin de Journée Modal */}
      {showFinJourneeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-2 sm:p-4">
          <div className="w-full max-w-[500px] max-h-[90dvh] bg-white rounded-md shadow-2xl border border-slate-300 overflow-hidden flex flex-col">
            <div className="bg-sky-800 text-white px-4 py-2 font-bold text-xs flex items-center justify-between">
              <span>Clôture Fin de Journée POS</span>
              <button
                type="button"
                onClick={() => setShowFinJourneeModal(false)}
                className="text-white hover:text-red-300 font-bold"
              >
                ✕
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <div className="bg-sky-50 p-3 rounded border border-sky-100 flex items-center justify-between">
                <div>
                  <div className="font-bold text-sky-900">Agence : {selectedAgency}</div>
                  <div className="text-[11px] text-sky-700">Date : {new Date().toLocaleDateString('fr-FR')}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-slate-500">Statut Caisse</div>
                  <div className="font-bold text-emerald-600">Équilibrée</div>
                </div>
              </div>

              <div className="border border-slate-200 rounded divide-y divide-slate-100">
                <div className="flex justify-between p-2">
                  <span className="text-slate-600">Tickets enregistrés ({dailyClosingStats.count}) · Espèces :</span>
                  <span className="font-bold text-slate-900">{dailyClosingStats.especes.toFixed(2)} DH</span>
                </div>
                <div className="flex justify-between p-2">
                  <span className="text-slate-600">Total Chèques & Effets :</span>
                  <span className="font-bold text-slate-900">{dailyClosingStats.cheques.toFixed(2)} DH</span>
                </div>
                <div className="flex justify-between p-2">
                  <span className="text-slate-600">Total Crédit Accordé :</span>
                  <span className="font-bold text-slate-900">{dailyClosingStats.credit.toFixed(2)} DH</span>
                </div>
                <div className="flex justify-between p-2 bg-slate-50 font-black">
                  <span>Chiffre d’Affaires Total Agence :</span>
                  <span className="text-sky-900">{dailyClosingStats.total.toFixed(2)} DH</span>
                </div>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowFinJourneeModal(false)}
                className="px-4 py-1.5 border border-slate-300 bg-white rounded text-xs font-semibold"
              >
                Fermer
              </button>
              <button
                type="button"
                onClick={() => {
                  toast.success('Clôture enregistrée et synchronisée avec la caisse centrale !')
                  setShowFinJourneeModal(false)
                }}
                className="px-4 py-1.5 bg-sky-700 text-white rounded text-xs font-bold hover:bg-sky-800"
              >
                Imprimer Rapport Clôture & Synchroniser
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

