'use client'

import React, { Suspense, useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import * as XLSX from 'xlsx'
import {
  ArrowLeft,
  Barcode,
  Building2,
  Calendar,
  Download,
  FileSpreadsheet,
  Filter,
  Package,
  Printer,
  RotateCcw,
  Search,
} from 'lucide-react'
import {
  SEED_T01_ARTICLES,
  T01ArticleRecord,
  loadT01ArticlesFromStorage,
} from '@/lib/msAccessT01ArticlesEngine'
import { REAL_DANONE_04NOV_SITUATION_ARTICLES } from '@/lib/msAccessSituationMatiereEngine'
import { getCurrentUserAgencies } from '@/lib/user-agencies'
import { formatAmount, formatDate } from '@/lib/utils'

interface StockMovementRow {
  id: string
  dateISO: string
  dateDisplay: string
  pieceNo: string
  typeOp: 'STOCK VEILLE' | 'RECEPTION USINE' | 'R.RÉCUP CAMION' | 'VENTE' | 'ABIME' | 'REDRESSEMENT' | 'MANQUANT' | 'DEGUSTATION' | 'JETE'
  tiers: string
  depot: string
  entree: number
  sortie: number
  soldeApres: number
  valeurDH: number
}

function toIsoDate(d: Date): string {
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function FicheStockContent() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const initialRef = searchParams.get('ref') || ''
  const initialNom = searchParams.get('nom') || ''
  const initialBarcode = searchParams.get('barcode') || ''

  const [articles, setArticles] = useState<T01ArticleRecord[]>(SEED_T01_ARTICLES)
  const [agencies, setAgencies] = useState<string[]>([])
  const [selectedAgency, setSelectedAgency] = useState<string>('ALL')
  const [searchQuery, setSearchQuery] = useState<string>(initialRef || initialNom || initialBarcode)
  const [selectedRef, setSelectedRef] = useState<string>(initialRef || SEED_T01_ARTICLES[0]?.CodeArticle || '')

  const [dateDebut, setDateDebut] = useState<string>(() => {
    const d = new Date()
    d.setDate(1)
    return toIsoDate(d)
  })
  const [dateFin, setDateFin] = useState<string>(() => toIsoDate(new Date()))

  const [filters, setFilters] = useState({
    receptions: true,
    ventes: true,
    abimes: true,
    redressements: true,
    divers: true,
  })
  const [liveWarehouseFlux, setLiveWarehouseFlux] = useState<{
    recNetByRef?: Record<string, number>
    sortiesByRef?: Record<string, number>
    rrecupByRef?: Record<string, number>
    abimesByRef?: Record<string, number>
    redressementsByRef?: Record<string, number>
  } | null>(null)

  useEffect(() => {
    const loadFlux = () => {
      fetch(`/api/sync-stock-daily?date=${encodeURIComponent(dateFin)}`, { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (json?.success && json.liveFlux) {
            setLiveWarehouseFlux(json.liveFlux)
          }
        })
        .catch(() => {})
    }
    loadFlux()
    window.addEventListener('salges_stock_daily_updated', loadFlux)
    return () => window.removeEventListener('salges_stock_daily_updated', loadFlux)
  }, [dateFin])

  useEffect(() => {
    const loaded = loadT01ArticlesFromStorage()
    if (loaded.length > 0) {
      setArticles(loaded)
    }
    const authAgencies = getCurrentUserAgencies()
    setAgencies(authAgencies)
  }, [])

  useEffect(() => {
    if (initialRef) {
      setSelectedRef(initialRef)
      setSearchQuery(initialRef)
      return
    }
    if (initialBarcode) {
      const match = articles.find((a) => a.codebare === initialBarcode)
      if (match) setSelectedRef(match.CodeArticle)
      setSearchQuery(initialBarcode)
      return
    }
    if (initialNom) {
      const q = initialNom.trim().toLowerCase()
      const match = articles.find((a) => a.Article.toLowerCase().includes(q))
      if (match) setSelectedRef(match.CodeArticle)
      setSearchQuery(initialNom)
    }
  }, [initialRef, initialBarcode, initialNom, articles])

  const matchingArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return articles
    return articles.filter(
      (a) =>
        a.CodeArticle.toLowerCase().includes(q) ||
        a.Article.toLowerCase().includes(q) ||
        a.codebare.toLowerCase().includes(q) ||
        a.CodeFamille.toLowerCase().includes(q)
    )
  }, [articles, searchQuery])

  const selectedArticle = useMemo(() => {
    return (
      articles.find((a) => a.CodeArticle.toLowerCase() === selectedRef.toLowerCase()) ||
      matchingArticles[0] ||
      articles[0]
    )
  }, [articles, selectedRef, matchingArticles])

  const situationSnapshot = useMemo(() => {
    if (!selectedArticle) return null
    return (
      REAL_DANONE_04NOV_SITUATION_ARTICLES.find(
        (item) =>
          item.codeArticle.toLowerCase() === selectedArticle.CodeArticle.toLowerCase() ||
          item.designation.toLowerCase() === selectedArticle.Article.toLowerCase()
      ) || null
    )
  }, [selectedArticle])

  const movements = useMemo<StockMovementRow[]>(() => {
    if (!selectedArticle) return []
    const depotLabel = selectedAgency === 'ALL' ? (agencies[0] || 'DEPOT') : selectedAgency
    const unitPrice = selectedArticle.PrixAchat || selectedArticle.PrixUnitaire || 0

    const stockInitial = situationSnapshot?.stockI ?? 120
    const refUpper = selectedArticle.CodeArticle.toUpperCase()
    const altRef = refUpper.startsWith('C') ? refUpper : `C${refUpper}`
    const liveRec = (liveWarehouseFlux?.recNetByRef?.[refUpper] ?? liveWarehouseFlux?.recNetByRef?.[altRef]) || 0
    const liveSorties = (liveWarehouseFlux?.sortiesByRef?.[refUpper] ?? liveWarehouseFlux?.sortiesByRef?.[altRef]) || 0
    const liveRrecup = (liveWarehouseFlux?.rrecupByRef?.[refUpper] ?? liveWarehouseFlux?.rrecupByRef?.[altRef]) || 0
    const liveAbimes = (liveWarehouseFlux?.abimesByRef?.[refUpper] ?? liveWarehouseFlux?.abimesByRef?.[altRef]) || 0
    const liveRedr = (liveWarehouseFlux?.redressementsByRef?.[refUpper] ?? liveWarehouseFlux?.redressementsByRef?.[altRef]) || 0

    const qteRecp = liveRec > 0 ? liveRec : (situationSnapshot?.qteRecp ?? 480)
    const qteVente = liveSorties > 0 ? liveSorties : (situationSnapshot?.qteVente ?? 410)
    const qteAbime = liveAbimes > 0 ? liveAbimes : (situationSnapshot?.qteAbime ?? 0)
    const qteManq = situationSnapshot?.qteManq ?? 0
    const qteDegust = situationSnapshot?.qteDegust ?? 0
    const qteJet = situationSnapshot?.qteJet ?? 0
    const qteRedr = liveRedr !== 0 ? liveRedr : (situationSnapshot?.qteRedr ?? 0)

    const rawOps: Array<Omit<StockMovementRow, 'soldeApres' | 'valeurDH'>> = [
      {
        id: 'op-init',
        dateISO: dateDebut,
        dateDisplay: formatDate(dateDebut),
        pieceNo: 'STK-VEILLE',
        typeOp: 'STOCK VEILLE',
        tiers: 'Report Stock Veille',
        depot: depotLabel,
        entree: stockInitial,
        sortie: 0,
      },
    ]

    if (filters.receptions && qteRecp > 0) {
      rawOps.push({
        id: 'op-recp',
        dateISO: dateFin,
        dateDisplay: formatDate(dateFin),
        pieceNo: `BR-${selectedArticle.CodeArticle}`,
        typeOp: 'RECEPTION USINE',
        tiers: selectedArticle.Codefournisseur || 'Centrale laitière',
        depot: depotLabel,
        entree: qteRecp,
        sortie: 0,
      })
    }

    if (filters.receptions && liveRrecup > 0) {
      rawOps.push({
        id: 'op-rrecup',
        dateISO: dateFin,
        dateDisplay: formatDate(dateFin),
        pieceNo: `RREC-${selectedArticle.CodeArticle}`,
        typeOp: 'R.RÉCUP CAMION',
        tiers: 'Report Retour Bon / Camion',
        depot: depotLabel,
        entree: liveRrecup,
        sortie: 0,
      })
    }

    if (filters.ventes && qteVente > 0) {
      rawOps.push({
        id: 'op-vnt',
        dateISO: dateFin,
        dateDisplay: formatDate(dateFin),
        pieceNo: `BL-${selectedArticle.CodeArticle}`,
        typeOp: 'VENTE',
        tiers: 'Agences & Ventes Comptoir',
        depot: depotLabel,
        entree: 0,
        sortie: qteVente,
      })
    }

    if (filters.abimes && qteAbime > 0) {
      rawOps.push({
        id: 'op-abm',
        dateISO: dateFin,
        dateDisplay: formatDate(dateFin),
        pieceNo: `ABM-${selectedArticle.CodeArticle}`,
        typeOp: 'ABIME',
        tiers: 'Déclaration Produits Abîmés',
        depot: depotLabel,
        entree: 0,
        sortie: qteAbime,
      })
    }

    if (filters.redressements && qteRedr !== 0) {
      rawOps.push({
        id: 'op-rdr',
        dateISO: dateFin,
        dateDisplay: formatDate(dateFin),
        pieceNo: `RDR-${selectedArticle.CodeArticle}`,
        typeOp: 'REDRESSEMENT',
        tiers: 'Ajustement Inventaire & Stock',
        depot: depotLabel,
        entree: qteRedr < 0 ? Math.abs(qteRedr) : 0,
        sortie: qteRedr > 0 ? qteRedr : 0,
      })
    }

    if (filters.divers && qteManq > 0) {
      rawOps.push({
        id: 'op-mnq',
        dateISO: dateFin,
        dateDisplay: formatDate(dateFin),
        pieceNo: `MNQ-${selectedArticle.CodeArticle}`,
        typeOp: 'MANQUANT',
        tiers: 'Manquant Réception Usine',
        depot: depotLabel,
        entree: 0,
        sortie: qteManq,
      })
    }

    if (filters.divers && qteDegust > 0) {
      rawOps.push({
        id: 'op-deg',
        dateISO: dateFin,
        dateDisplay: formatDate(dateFin),
        pieceNo: `DEG-${selectedArticle.CodeArticle}`,
        typeOp: 'DEGUSTATION',
        tiers: 'Agence Promotion / Dégustation',
        depot: depotLabel,
        entree: 0,
        sortie: qteDegust,
      })
    }

    if (filters.divers && qteJet > 0) {
      rawOps.push({
        id: 'op-jet',
        dateISO: dateFin,
        dateDisplay: formatDate(dateFin),
        pieceNo: `JET-${selectedArticle.CodeArticle}`,
        typeOp: 'JETE',
        tiers: 'Retours Jetés Ventes [RComer]',
        depot: depotLabel,
        entree: 0,
        sortie: qteJet,
      })
    }

    let runningBalance = 0
    return rawOps.map((op) => {
      runningBalance = runningBalance + op.entree - op.sortie
      return {
        ...op,
        soldeApres: runningBalance,
        valeurDH: runningBalance * unitPrice,
      }
    })
  }, [selectedArticle, situationSnapshot, liveWarehouseFlux, selectedAgency, agencies, dateDebut, dateFin, filters])

  const totals = useMemo(() => {
    const totalEntrees = movements.reduce((acc, m) => acc + m.entree, 0)
    const totalSorties = movements.reduce((acc, m) => acc + m.sortie, 0)
    const finalStock = movements.length > 0 ? movements[movements.length - 1].soldeApres : 0
    const finalValue = movements.length > 0 ? movements[movements.length - 1].valeurDH : 0
    return { totalEntrees, totalSorties, finalStock, finalValue }
  }, [movements])

  const handleExportExcel = () => {
    if (!selectedArticle) return
    const rows = movements.map((m) => ({
      Date: m.dateDisplay,
      'N° Pièce': m.pieceNo,
      Opération: m.typeOp,
      'Tiers / Motif': m.tiers,
      Dépôt: m.depot,
      Entrées: m.entree,
      Sorties: m.sortie,
      'Solde Cumulé': m.soldeApres,
      'Valeur Stock (DH)': Number(m.valeurDH.toFixed(2)),
    }))
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Fiche_Stock')
    XLSX.writeFile(wb, `Fiche_Stock_${selectedArticle.CodeArticle}.xlsx`)
  }

  return (
    <div className="p-3 sm:p-5 space-y-4 max-w-7xl mx-auto">
      {/* Header Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 print:border-0 print:shadow-none">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="mt-0.5 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 print:hidden"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Retour
          </button>
          <div>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-sky-600" />
              Fiche de Stock Détaillée par Article
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Traçabilité des mouvements entrées / sorties, soldes cumulés et valorisation.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => router.push('/admin/situations?view=fiche_stock')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            Vue Classique Situations
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold shadow-xs"
          >
            <Printer className="w-3.5 h-3.5" />
            Imprimer
          </button>
        </div>
      </div>

      {/* Filters & Article Selection */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3 print:hidden">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="text-[11px] font-bold text-slate-600 uppercase flex items-center gap-1 mb-1">
              <Search className="w-3.5 h-3.5 text-sky-600" />
              Recherche (Code / Nom / Barre)
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ex: C1601, CREME, 6111..."
                className="w-full h-8 px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  title="Réinitialiser la recherche"
                  className="px-2 h-8 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-600"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-600 uppercase flex items-center gap-1 mb-1">
              <Package className="w-3.5 h-3.5 text-sky-600" />
              Article Sélectionné ({matchingArticles.length})
            </label>
            <select
              value={selectedArticle?.CodeArticle || ''}
              onChange={(e) => setSelectedRef(e.target.value)}
              className="w-full h-8 px-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
            >
              {matchingArticles.map((art) => (
                <option key={art.CodeArticle} value={art.CodeArticle}>
                  {art.CodeArticle} — {art.Article}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-600 uppercase flex items-center gap-1 mb-1">
              <Building2 className="w-3.5 h-3.5 text-sky-600" />
              Dépôt / Agence
            </label>
            <select
              value={selectedAgency}
              onChange={(e) => setSelectedAgency(e.target.value)}
              className="w-full h-8 px-2 rounded-lg border border-slate-300 bg-white text-xs"
            >
              <option value="ALL">Toutes agences autorisées ({agencies.length})</option>
              {agencies.map((ag) => (
                <option key={ag} value={ag}>
                  {ag}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] font-bold text-slate-600 uppercase flex items-center gap-1 mb-1">
                <Calendar className="w-3.5 h-3.5 text-sky-600" />
                Du
              </label>
              <input
                type="date"
                value={dateDebut}
                onChange={(e) => setDateDebut(e.target.value)}
                className="w-full h-8 px-2 rounded-lg border border-slate-300 bg-white text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-600 uppercase flex items-center gap-1 mb-1">
                <Calendar className="w-3.5 h-3.5 text-sky-600" />
                Au
              </label>
              <input
                type="date"
                value={dateFin}
                onChange={(e) => setDateFin(e.target.value)}
                className="w-full h-8 px-2 rounded-lg border border-slate-300 bg-white text-xs"
              />
            </div>
          </div>
        </div>

        {/* Movement type toggles */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 text-xs">
          <span className="font-bold text-slate-600 inline-flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" /> Flux inclus :
          </span>
          {[
            { key: 'receptions', label: 'Réceptions Usine' },
            { key: 'ventes', label: 'Ventes / Sorties' },
            { key: 'abimes', label: 'Abîmés' },
            { key: 'redressements', label: 'Redressements' },
            { key: 'divers', label: 'Manquants / Dégustation / Jetés' },
          ].map((item) => {
            const k = item.key as keyof typeof filters
            return (
              <label key={k} className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={filters[k]}
                  onChange={(e) => setFilters((prev) => ({ ...prev, [k]: e.target.checked }))}
                  className="rounded border-slate-300 text-sky-600"
                />
                <span className="text-slate-700 font-medium">{item.label}</span>
              </label>
            )
          })}
        </div>
      </div>

      {/* Article Summary Strip */}
      {selectedArticle && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-xs col-span-2 lg:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-cyan-50 text-cyan-800 border border-cyan-200">
                REF: {selectedArticle.CodeArticle}
              </span>
              <span className="text-[11px] font-mono text-slate-500 inline-flex items-center gap-1">
                <Barcode className="w-3.5 h-3.5" />
                {selectedArticle.codebare || 'N/A'}
              </span>
            </div>
            <p className="text-sm font-bold text-slate-900 mt-1.5 truncate" title={selectedArticle.Article}>
              {selectedArticle.Article}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {selectedArticle.CodeCategorie} · Emballage : {selectedArticle.CodeEmballage} ({selectedArticle.UniteEmballage} u)
            </p>
          </div>

          <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3">
            <span className="text-[11px] font-bold uppercase text-emerald-700">Total Entrées</span>
            <p className="text-lg font-extrabold text-emerald-900 mt-1 font-mono">{totals.totalEntrees}</p>
            <span className="text-[11px] text-emerald-700">Du {formatDate(dateDebut)}</span>
          </div>

          <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-3">
            <span className="text-[11px] font-bold uppercase text-rose-700">Total Sorties</span>
            <p className="text-lg font-extrabold text-rose-900 mt-1 font-mono">{totals.totalSorties}</p>
            <span className="text-[11px] text-rose-700">Au {formatDate(dateFin)}</span>
          </div>

          <div className="bg-sky-50/70 border border-sky-200 rounded-xl p-3">
            <span className="text-[11px] font-bold uppercase text-sky-700">Solde Actuel</span>
            <p className="text-lg font-extrabold text-sky-900 mt-1 font-mono">{totals.finalStock}</p>
            <span className="text-[11px] text-sky-800 font-semibold">
              Valeur : {formatAmount(totals.finalValue)}
            </span>
          </div>
        </div>
      )}

      {/* Movements Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-100 border-b border-slate-200 text-slate-700">
              <tr>
                <th className="py-2.5 px-3 font-bold">Date</th>
                <th className="py-2.5 px-3 font-bold">N° Pièce</th>
                <th className="py-2.5 px-3 font-bold">Type Opération</th>
                <th className="py-2.5 px-3 font-bold">Tiers / Origine</th>
                <th className="py-2.5 px-3 font-bold">Dépôt</th>
                <th className="py-2.5 px-3 font-bold text-right">Entrées</th>
                <th className="py-2.5 px-3 font-bold text-right">Sorties</th>
                <th className="py-2.5 px-3 font-bold text-right">Solde Cumulé</th>
                <th className="py-2.5 px-3 font-bold text-right">Valeur (DH)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    Aucun mouvement trouvé pour les critères sélectionnés.
                  </td>
                </tr>
              ) : (
                movements.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-2 px-3 font-mono whitespace-nowrap">{row.dateDisplay}</td>
                    <td className="py-2 px-3 font-mono font-semibold text-sky-800 whitespace-nowrap">{row.pieceNo}</td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          row.entree > 0
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {row.typeOp}
                      </span>
                    </td>
                    <td className="py-2 px-3">{row.tiers}</td>
                    <td className="py-2 px-3 whitespace-nowrap font-medium text-slate-600">{row.depot}</td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">
                      {row.entree > 0 ? row.entree : '—'}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-rose-700">
                      {row.sortie > 0 ? row.sortie : '—'}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-extrabold text-slate-900">
                      {row.soldeApres}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-700 whitespace-nowrap">
                      {formatAmount(row.valeurDH)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default function FicheStockPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-full flex-1 flex items-center justify-center p-8 text-sm font-semibold text-slate-600">
          Chargement de la fiche de stock...
        </div>
      }
    >
      <FicheStockContent />
    </Suspense>
  )
}
