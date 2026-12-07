'use client'

import React, { useState, useMemo, useEffect, useCallback } from 'react'
import {
  Boxes,
  Calendar,
  X,
  Printer,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Search,
  Filter,
  Play,
  RotateCcw,
  Package,
  Layers,
  TrendingDown,
  Info,
  ArrowLeft,
  FileText,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { formatAmount, formatDate } from '@/lib/utils'
import { resolveEmballageDisplayAbbreviation } from '@/lib/master-dropdowns'
import { useLiveEmballages } from '@/lib/use-live-master-data'
import {
  executeTraitementSituation,
  executeEditionSituationMatiereQuery,
  resolveWorkingStockCycle,
  getSavedStockCalendarConfig,
  formatFRToISO,
  type DailySituationResult,
  type SituationMatiereArticleItem,
  type SituationEmballageSlotItem,
} from '@/lib/msAccessSituationMatiereEngine'
import {
  decomposeStockEnCaissesEtQte,
  getUniteEmballageForArticle,
} from '@/lib/msAccessFrigoEngine'

interface F45SituationMatiereModalProps {
  isOpen: boolean
  onClose: () => void
  dbEntetes?: any[]
  dbDetails?: any[]
  initialDate?: string
}

export default function F45SituationMatiereModal({
  isOpen,
  onClose,
  dbEntetes = [],
  dbDetails = [],
  initialDate = '04/11/2026',
}: F45SituationMatiereModalProps) {
  const liveEmballages = useLiveEmballages(false)
  const resolveF45Abbr = (emb: SituationEmballageSlotItem) =>
    resolveEmballageDisplayAbbreviation(
      emb.designation,
      liveEmballages,
      resolveEmballageDisplayAbbreviation(emb.code, liveEmballages, emb.designation)
    )

  // Dates d'entrée conformes à MS Access F45 & F451 (avec résolution automatique du jour de repos / vacances Aïd)
  const [dateTraitement, setDateTraitement] = useState(initialDate)
  const [dateRecepStockVeille, setDateRecepStockVeille] = useState(() => {
    const cycle = resolveWorkingStockCycle(initialDate, getSavedStockCalendarConfig())
    return cycle.dateVeilleOuvreeFR || '03/11/2026'
  })

  // Mode d'affichage des quantités : 'caisses_qte' (STOCKACT_uniteF / STOCKACT_qteF) ou 'unites'
  const [qtyDisplayMode, setQtyDisplayMode] = useState<'caisses_qte' | 'unites'>('caisses_qte')

  const activeCycleInfo = useMemo(() => {
    return resolveWorkingStockCycle(dateTraitement, getSavedStockCalendarConfig())
  }, [dateTraitement])

  const handleDateTraitementChange = (val: string) => {
    setDateTraitement(val)
    if (val.trim().length >= 8) {
      const cycle = resolveWorkingStockCycle(val, getSavedStockCalendarConfig())
      if (cycle.dateVeilleOuvreeFR) {
        setDateRecepStockVeille(cycle.dateVeilleOuvreeFR)
      }
    }
  }

  // Mode d'affichage : 'dashboard' (Édition interactive) ou 'apercu' (Aperçu avant impression formel F451)
  const [viewMode, setViewMode] = useState<'dashboard' | 'apercu'>('dashboard')

  // Onglet actif en mode dashboard
  const [activeTab, setActiveTab] = useState<'matiere' | 'emballage' | 'bilan'>('matiere')

  // Filtres
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedFamille, setSelectedFamille] = useState('TOUTES')
  const [onlyNonZeroV, setOnlyNonZeroV] = useState(true) // Par défaut v <> 0 selon la requête SQL Access F451

  // État du résultat de traitement
  const [isProcessing, setIsProcessing] = useState(false)
  const [situationData, setSituationData] = useState<DailySituationResult>(() => {
    return executeTraitementSituation(
      { dateSituation: initialDate, dateRecepStockVeille: '03/11/2026' },
      dbEntetes,
      dbDetails
    )
  })

  const computeFromLiveBus = useCallback(
    async (sitDateStr: string, veilleDateStr: string) => {
      const sitISO = formatFRToISO(sitDateStr)
      const veilleISO = formatFRToISO(veilleDateStr)
      const [sitRes, veilleRes, achatsRes, bonsRes] = await Promise.all([
        fetch(`/api/sync-stock-daily?date=${encodeURIComponent(sitISO)}`, { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch(`/api/sync-stock-daily?date=${encodeURIComponent(veilleISO)}`, { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        dbEntetes.length > 0
          ? Promise.resolve({ records: dbEntetes })
          : fetch('/api/achats', { cache: 'no-store' })
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null),
        dbDetails.length > 0
          ? Promise.resolve({ bons: dbDetails })
          : fetch('/api/sync-commandes-tournees', { cache: 'no-store' })
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null),
      ])

      const veilleStockByRef: Record<string, number> = {}
      const veilleItems: any[] = Array.isArray(veilleRes?.snapshot?.items) ? veilleRes.snapshot.items : []
      for (const it of veilleItems) {
        const k = String(it?.reference || '').trim().toUpperCase()
        if (k && it?.stockPhysique !== undefined) {
          veilleStockByRef[k] = Number(it.stockPhysique)
        }
      }
      if (veilleRes?.liveFlux?.frigoPhysiqueByRef) {
        for (const [k, v] of Object.entries(veilleRes.liveFlux.frigoPhysiqueByRef as Record<string, any>)) {
          if (v?.qteTotal !== undefined) {
            veilleStockByRef[k.toUpperCase()] = Number(v.qteTotal)
          }
        }
      }

      const receptions = Array.isArray(achatsRes?.records)
        ? achatsRes.records
        : Array.isArray(achatsRes?.achats)
          ? achatsRes.achats
          : dbEntetes
      const commandes = Array.isArray(bonsRes?.bons) ? bonsRes.bons : dbDetails

      return executeTraitementSituation(
        { dateSituation: sitDateStr, dateRecepStockVeille: veilleDateStr },
        receptions,
        commandes,
        {
          ...(sitRes?.liveFlux || {}),
          veilleStockByRef,
          snapshotItems: Array.isArray(sitRes?.snapshot?.items) ? sitRes.snapshot.items : undefined,
        }
      )
    },
    [dbEntetes, dbDetails]
  )

  useEffect(() => {
    if (!isOpen) return
    let active = true
    computeFromLiveBus(dateTraitement, dateRecepStockVeille)
      .then((res) => {
        if (active) setSituationData(res)
      })
      .catch(() => {})
    const onRefresh = () => {
      computeFromLiveBus(dateTraitement, dateRecepStockVeille)
        .then((res) => {
          if (active) setSituationData(res)
        })
        .catch(() => {})
    }
    window.addEventListener('salges_stock_daily_updated', onRefresh)
    return () => {
      active = false
      window.removeEventListener('salges_stock_daily_updated', onRefresh)
    }
  }, [isOpen, dateTraitement, dateRecepStockVeille, computeFromLiveBus])

  // Action : Lancer le Traitement (Équivalent au bouton 'Traiter' du formulaire F45)
  const handleLancerTraitement = async () => {
    setIsProcessing(true)
    try {
      const result = await computeFromLiveBus(dateTraitement, dateRecepStockVeille)
      setSituationData(result)
      setIsProcessing(false)
      toast.success(
        `Traitement exécuté avec succès pour le ${dateTraitement} (Stock veille : ${dateRecepStockVeille})`,
        {
          description: `${result.articles.length} articles calculés en temps réel, ${result.emballages.length} catégories d'emballage équilibrées.`,
        }
      )
    } catch (err: any) {
      setIsProcessing(false)
      toast.error('Erreur lors du traitement de la situation', {
        description: err?.message || 'Erreur inconnue',
      })
    }
  }

  // Liste des familles uniques
  const famillesList = useMemo(() => {
    const setF = new Set<string>()
    situationData.articles.forEach((a) => {
      if (a.famille) setF.add(a.famille)
    })
    return Array.from(setF).sort()
  }, [situationData.articles])

  // Articles ordonnés et filtrés selon la requête SQL MS Access [F451 Edition situation Matiére]
  // WHERE DateStock = DateSituation AND (v <> 0) ORDER BY [T01 Articles].ord
  const articlesAccessFiltres = useMemo(() => {
    return situationData.articles
      .filter((art) => {
        // Condition SQL v <> 0
        if (onlyNonZeroV && Math.abs(art.v) < 0.0001) return false

        const q = searchQuery.toLowerCase().trim()
        const matchesSearch =
          !q ||
          art.codeArticle.toLowerCase().includes(q) ||
          art.designation.toLowerCase().includes(q) ||
          art.famille.toLowerCase().includes(q)

        const matchesFamille =
          selectedFamille === 'TOUTES' || art.famille === selectedFamille

        return matchesSearch && matchesFamille
      })
      .sort((a, b) => a.ord - b.ord)
  }, [situationData.articles, onlyNonZeroV, searchQuery, selectedFamille])

  // Totaux des articles filtrés (en Unités + en Caisses STOCKACT_uniteF)
  const totalsMatiere = useMemo(() => {
    return articlesAccessFiltres.reduce(
      (acc, cur) => {
        const { uniteEmb } = getUniteEmballageForArticle(cur.codeArticle, cur.designation)
        acc.stockI += cur.stockI
        acc.qteRecp += cur.qteRecp
        acc.qteManq += cur.qteManq
        acc.qteDegust += cur.qteDegust
        acc.qteAbime += cur.qteAbime
        acc.qteVente += cur.qteVente
        acc.qteJet += cur.qteJet
        acc.qteRedr += cur.qteRedr
        acc.stockF += cur.stockF
        acc.v += cur.v
        acc.valeurStockF += cur.valeurStockF

        acc.stockI_caisses += decomposeStockEnCaissesEtQte(cur.stockI, uniteEmb).uniteF
        acc.qteRecp_caisses += decomposeStockEnCaissesEtQte(cur.qteRecp, uniteEmb).uniteF
        acc.qteVente_caisses += decomposeStockEnCaissesEtQte(cur.qteVente, uniteEmb).uniteF
        acc.stockF_caisses += decomposeStockEnCaissesEtQte(cur.stockF, uniteEmb).uniteF
        return acc
      },
      {
        stockI: 0,
        qteRecp: 0,
        qteManq: 0,
        qteDegust: 0,
        qteAbime: 0,
        qteVente: 0,
        qteJet: 0,
        qteRedr: 0,
        stockF: 0,
        v: 0,
        valeurStockF: 0,
        stockI_caisses: 0,
        qteRecp_caisses: 0,
        qteVente_caisses: 0,
        stockF_caisses: 0,
      }
    )
  }, [articlesAccessFiltres])

  // Rendu d'une cellule quantité soit en Caisses/Qté (STOCKACT_uniteF / STOCKACT_qteF) soit en Unités
  const renderMatiereQty = (
    qty: number,
    codeArticle: string,
    designation: string,
    allowZeroDash: boolean = true
  ) => {
    if (allowZeroDash && qty === 0) return <span>-</span>
    if (qtyDisplayMode === 'unites') {
      return <span>{qty}</span>
    }
    const { uniteEmb } = getUniteEmballageForArticle(codeArticle, designation)
    const d = decomposeStockEnCaissesEtQte(qty, uniteEmb)
    return (
      <div className="flex flex-col items-end leading-tight">
        <span className="font-bold whitespace-nowrap">
          {d.uniteF} <span className="text-[9px] opacity-75">C</span>
          {d.qteF !== 0 && (
            <span className="ml-0.5 text-[10px] font-semibold">
              / {Math.abs(d.qteF)}
              <span className="text-[8px] opacity-70">u</span>
            </span>
          )}
        </span>
        <span className="text-[9px] text-slate-400 font-normal">({qty} u)</span>
      </div>
    )
  }

  // Export Excel multi-feuilles
  const handleExportExcel = () => {
    try {
      const wb = XLSX.utils.book_new()

      // Feuille 1: Situation Matière
      const dataMatiere = [
        ['DÉPOSITAIRE DANONE NADOR - ÉDITION SITUATION MATIÈRE'],
        [`Date Situation : ${situationData.dateSituation}`, `Date Stock Veille : ${situationData.dateRecepStockVeille}`],
        [],
        [
          'Ord',
          'Code Article',
          'Désignation',
          'Famille',
          'Stock Veille (StF)',
          'Réception (+)',
          'Manquants (-)',
          'Dégustations (-)',
          'Abîmés (-)',
          'Ventes Nettes (-)',
          'Jetés (-)',
          'Redressement (-)',
          'Stock Final (=)',
          'Somme Activité (v)',
          'Prix Unitaire',
          'Valeur Stock Final (DH)',
        ],
        ...articlesAccessFiltres.map((a) => [
          a.ord,
          a.codeArticle,
          a.designation,
          a.famille,
          a.stockI,
          a.qteRecp,
          a.qteManq,
          a.qteDegust,
          a.qteAbime,
          a.qteVente,
          a.qteJet,
          a.qteRedr,
          a.stockF,
          a.v,
          a.prixUnitaire,
          a.valeurStockF,
        ]),
        [],
        [
          'TOTAL',
          '',
          '',
          '',
          totalsMatiere.stockI,
          totalsMatiere.qteRecp,
          totalsMatiere.qteManq,
          totalsMatiere.qteDegust,
          totalsMatiere.qteAbime,
          totalsMatiere.qteVente,
          totalsMatiere.qteJet,
          totalsMatiere.qteRedr,
          totalsMatiere.stockF,
          totalsMatiere.v,
          '',
          totalsMatiere.valeurStockF,
        ],
      ]
      const wsMatiere = XLSX.utils.aoa_to_sheet(dataMatiere)
      XLSX.utils.book_append_sheet(wb, wsMatiere, 'Situation_Matiere')

      // Feuille 2: Situation Emballages
      const dataEmballage = [
        ['DÉPOSITAIRE DANONE NADOR - ÉDITION SITUATION DES EMBALLAGES'],
        [`Date Situation : ${situationData.dateSituation}`, `Date Stock Veille : ${situationData.dateRecepStockVeille}`],
        [],
        [
          'Slot',
          'Code',
          'Abréviation',
          'Désignation Emballage',
          'Stock Veille (StF)',
          'Reçu Usine (+)',
          'Rendu Agence (+)',
          'Commandé Agence (-)',
          'Envoyé Usine (-)',
          'Abîmés (-)',
          'Redressement (+)',
          'Manquant (-)',
          'Stock Final (=)',
          'Prix Consigne',
          'Valeur Stock (DH)',
        ],
        ...situationData.emballages.map((e) => [
          e.slot,
          e.code,
          resolveF45Abbr(e),
          e.designation,
          e.stockI,
          e.qteRecp,
          e.qteRenduTrn,
          e.qteCdeTrn,
          e.qteEnvo,
          e.qteAbime,
          e.qteRedr,
          e.qteManq,
          e.stockF,
          e.prixConsigne,
          e.valeurStockF,
        ]),
        [],
        [
          'TOTAL',
          '',
          '',
          '',
          situationData.totauxEmballage.stockI,
          situationData.totauxEmballage.qteRecp,
          situationData.totauxEmballage.qteRenduTrn,
          situationData.totauxEmballage.qteCdeTrn,
          situationData.totauxEmballage.qteEnvo,
          situationData.totauxEmballage.qteAbime,
          situationData.totauxEmballage.qteRedr,
          situationData.totauxEmballage.qteManq,
          situationData.totauxEmballage.stockF,
          '',
          situationData.totauxEmballage.valeurStockF,
        ],
      ]
      const wsEmballage = XLSX.utils.aoa_to_sheet(dataEmballage)
      XLSX.utils.book_append_sheet(wb, wsEmballage, 'Situation_Emballages')

      const fileName = `Situation_Matiere_${situationData.dateSituation.replace(/\//g, '-')}.xlsx`
      XLSX.writeFile(wb, fileName)
      toast.success(`Fichier exporté avec succès : ${fileName}`)
    } catch (err: any) {
      toast.error("Erreur lors de l'export Excel", { description: err?.message })
    }
  }

  // Impression
  const handlePrint = () => {
    window.print()
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-7xl max-h-[95vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* ======================= EN-TÊTE SUPÉRIEUR ======================= */}
        <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800 text-white px-5 py-3 flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/10 rounded-lg backdrop-blur-xs">
              <Boxes className="w-5 h-5 text-blue-200" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight flex items-center gap-2">
                {viewMode === 'apercu'
                  ? 'Aperçu avant Impression : Situation Matière'
                  : 'Traitement & Édition Situation Matière'}
                <span className="text-[11px] font-normal px-2 py-0.5 rounded-full bg-blue-500/30 text-blue-100 border border-blue-400/20">
                  Dépositaire Danone Nador
                </span>
              </h2>
              <p className="text-xs text-blue-100/90 font-medium">
                {viewMode === 'apercu'
                  ? `État officiel de clôture des stocks du ${situationData.dateSituation}`
                  : 'Calcul automatique du stock journalier, dégustations, avaries, ventes nettes & balance emballages'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-blue-100 hover:text-white hover:bg-white/20 transition-colors cursor-pointer"
            title="Fermer la fenêtre"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ======================= BARRE DE FORMULAIRE & ACTIONS (F451) ======================= */}
        <div className="bg-slate-50 border-b border-slate-200 px-5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            {/* Champs DateSituation */}
            <div className="flex flex-wrap items-center gap-5">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-700 whitespace-nowrap">
                  Date Situation ({activeCycleInfo.jourActuelNom}) :
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={dateTraitement}
                    onChange={(e) => handleDateTraitementChange(e.target.value)}
                    placeholder="jj/mm/aaaa"
                    className="w-32 px-2.5 py-1.5 text-xs font-bold text-slate-900 bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none shadow-2xs text-center"
                  />
                  <Calendar className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-2.5 pointer-events-none" />
                </div>
              </div>

              {viewMode === 'dashboard' && (
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-slate-700 whitespace-nowrap">
                    Date Réception / St.Veille ({activeCycleInfo.jourVeilleNom}) :
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={dateRecepStockVeille}
                      onChange={(e) => setDateRecepStockVeille(e.target.value)}
                      placeholder="jj/mm/aaaa"
                      className="w-32 px-2.5 py-1.5 text-xs font-bold text-slate-900 bg-white border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none shadow-2xs text-center"
                    />
                    <Calendar className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-2.5 pointer-events-none" />
                  </div>
                  {activeCycleInfo.joursReposSautesVeille > 0 && (
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold">
                      {activeCycleInfo.joursReposSautesVeille} j. repos/Aïd sauté(s)
                    </span>
                  )}
                </div>
              )}

              {/* Sélecteur Caisses / Qté (STOCKACT_uniteF / STOCKACT_qteF) vs Unités Seules */}
              <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-blue-200 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setQtyDisplayMode('caisses_qte')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                    qtyDisplayMode === 'caisses_qte'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                  title="Conversion automatique du stock total en Caisses complètes et Unités en vrac"
                >
                  📦 Caisses / Qté
                </button>
                <button
                  type="button"
                  onClick={() => setQtyDisplayMode('unites')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                    qtyDisplayMode === 'unites'
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  🔢 Unités Seules
                </button>
              </div>

              {/* Filtre SQL strict : v <> 0 */}
              <label className="flex items-center gap-1.5 text-xs text-slate-700 font-semibold cursor-pointer select-none bg-white px-2.5 py-1 rounded border border-slate-200 shadow-2xs">
                <input
                  type="checkbox"
                  checked={onlyNonZeroV}
                  onChange={(e) => setOnlyNonZeroV(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Filtre SQL (v ≠ 0)</span>
              </label>
            </div>

            {/* Boutons d'action : Traiter, Imprimer, Export, Fermer */}
            <div className="flex items-center gap-2">
              {viewMode === 'dashboard' ? (
                <button
                  type="button"
                  onClick={handleLancerTraitement}
                  disabled={isProcessing}
                  className="px-3.5 py-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-lg text-xs font-bold shadow-sm hover:shadow flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-50"
                >
                  {isProcessing ? (
                    <>
                      <RotateCcw className="w-4 h-4 animate-spin" />
                      <span>Calcul...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-white" />
                      <span>Traiter</span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setViewMode('dashboard')}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-lg text-xs font-bold shadow-2xs flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Mode Tableau</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => (viewMode === 'dashboard' ? setViewMode('apercu') : handlePrint())}
                className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs font-bold shadow-2xs flex items-center gap-1.5 cursor-pointer transition-colors"
                title={
                  viewMode === 'dashboard'
                    ? "Ouvrir l'état d'impression officiel"
                    : 'Imprimer le rapport officiel'
                }
              >
                <Printer className="w-4 h-4 text-slate-600" />
                <span>Imprimer</span>
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-xs font-bold shadow-2xs flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Exporter vers Excel"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>Excel</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs font-bold shadow-2xs flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>Fermer</span>
              </button>
            </div>
          </div>
        </div>

        {/* ======================= CONTENU PRINCIPAL ======================= */}
        {viewMode === 'apercu' ? (
          /* ======================= MODE APERÇU OFFICIEL (A4 PRINT PREVIEW) ======================= */
          <div className="flex-1 min-h-0 overflow-y-auto p-6 bg-slate-200/80">
            <div className="bg-white border border-slate-300 shadow-xl rounded-sm p-8 max-w-5xl mx-auto printable-report print:p-0 print:border-none print:shadow-none">
              
              {/* En-tête A4 */}
              <div className="flex items-start justify-between border-b-2 border-black pb-3 mb-4">
                <div>
                  <h3 className="text-base font-black uppercase tracking-wider text-slate-900">
                    Dépositaire Danone Nador
                  </h3>
                  <p className="text-xs text-slate-600 font-medium">
                    Gestion Intégrée des Stocks &amp; Approvisionnements
                  </p>
                </div>
                <div className="text-right text-xs">
                  <h2 className="text-lg font-black text-blue-900 uppercase">
                    EDITION SITUATION MATIÈRE
                  </h2>
                  <p className="font-bold text-slate-800">
                    Date Situation : <u>{situationData.dateSituation}</u>
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Date Stock Veille : {situationData.dateRecepStockVeille}
                  </p>
                </div>
              </div>

              {/* Table 1: Situation Matière (Requête SQL 1) */}
              <div className="mb-6">
                <div className="flex items-center justify-between mb-1.5">
                  <h4 className="text-xs font-black uppercase text-slate-800 tracking-wide">
                    1. Situation Matière (Articles Actifs avec v ≠ 0)
                  </h4>
                  <span className="text-[11px] font-bold text-slate-600">
                    {articlesAccessFiltres.length} références ordonnées par [ord]
                  </span>
                </div>
                <table className="w-full text-[10px] text-left border-collapse border border-black">
                  <thead>
                    <tr className="bg-slate-100 text-black uppercase font-bold border-b border-black text-center">
                      <th className="border border-black p-1 w-8">Ord</th>
                      <th className="border border-black p-1 w-14">Code</th>
                      <th className="border border-black p-1 text-left min-w-[140px]">Article</th>
                      <th className="border border-black p-1 text-left w-24">Famille</th>
                      <th className="border border-black p-1 text-right w-12">St. I</th>
                      <th className="border border-black p-1 text-right w-12">Rec. (+)</th>
                      <th className="border border-black p-1 text-right w-10">Man. (-)</th>
                      <th className="border border-black p-1 text-right w-10">Dég. (-)</th>
                      <th className="border border-black p-1 text-right w-10">Abî. (-)</th>
                      <th className="border border-black p-1 text-right w-12">Vente (-)</th>
                      <th className="border border-black p-1 text-right w-10">Jeté (-)</th>
                      <th className="border border-black p-1 text-right w-10">Red. (-)</th>
                      <th className="border border-black p-1 text-right w-14 font-black bg-slate-200">St. Fin</th>
                      <th className="border border-black p-1 text-right w-14 font-bold">Total (v)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {articlesAccessFiltres.map((art) => (
                      <tr key={art.codeArticle} className="hover:bg-slate-50 text-[10px]">
                        <td className="border border-black p-1 text-center font-bold text-slate-600">
                          {art.ord}
                        </td>
                        <td className="border border-black p-1 text-center font-mono font-bold">
                          {art.codeArticle}
                        </td>
                        <td className="border border-black p-1 font-semibold text-slate-900">
                          {art.designation}
                        </td>
                        <td className="border border-black p-1 text-slate-700 truncate max-w-[100px]">
                          {art.famille}
                        </td>
                        <td className="border border-black p-1 text-right font-mono font-bold text-blue-900">
                          {art.stockI}
                        </td>
                        <td className="border border-black p-1 text-right font-mono text-emerald-800">
                          {art.qteRecp || '-'}
                        </td>
                        <td className="border border-black p-1 text-right font-mono text-amber-800">
                          {art.qteManq || '-'}
                        </td>
                        <td className="border border-black p-1 text-right font-mono text-purple-800">
                          {art.qteDegust || '-'}
                        </td>
                        <td className="border border-black p-1 text-right font-mono text-red-800">
                          {art.qteAbime || '-'}
                        </td>
                        <td className="border border-black p-1 text-right font-mono font-bold text-indigo-900">
                          {art.qteVente || '-'}
                        </td>
                        <td className="border border-black p-1 text-right font-mono text-orange-800">
                          {art.qteJet || '-'}
                        </td>
                        <td className="border border-black p-1 text-right font-mono text-slate-700">
                          {art.qteRedr || '-'}
                        </td>
                        <td className="border border-black p-1 text-right font-mono font-black bg-slate-100 text-blue-950">
                          {art.stockF}
                        </td>
                        <td className="border border-black p-1 text-right font-mono font-bold text-slate-800">
                          {art.v}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-200 font-black text-black border-t-2 border-black">
                      <td colSpan={4} className="border border-black p-1 text-right uppercase">
                        TOTAL SITUATION MATIÈRE :
                      </td>
                      <td className="border border-black p-1 text-right font-mono">
                        {totalsMatiere.stockI}
                      </td>
                      <td className="border border-black p-1 text-right font-mono">
                        {totalsMatiere.qteRecp}
                      </td>
                      <td className="border border-black p-1 text-right font-mono">
                        {totalsMatiere.qteManq}
                      </td>
                      <td className="border border-black p-1 text-right font-mono">
                        {totalsMatiere.qteDegust}
                      </td>
                      <td className="border border-black p-1 text-right font-mono">
                        {totalsMatiere.qteAbime}
                      </td>
                      <td className="border border-black p-1 text-right font-mono">
                        {totalsMatiere.qteVente}
                      </td>
                      <td className="border border-black p-1 text-right font-mono">
                        {totalsMatiere.qteJet}
                      </td>
                      <td className="border border-black p-1 text-right font-mono">
                        {totalsMatiere.qteRedr}
                      </td>
                      <td className="border border-black p-1 text-right font-mono font-black bg-slate-300">
                        {totalsMatiere.stockF}
                      </td>
                      <td className="border border-black p-1 text-right font-mono font-black">
                        {totalsMatiere.v}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Table 2: Situation des Emballages (Requête SQL 2) */}
              <div className="mb-6">
                <div className="flex items-center justify-between mb-1.5">
                  <h4 className="text-xs font-black uppercase text-slate-800 tracking-wide">
                    2. Situation des Emballages (6 Catégories de Consignation)
                  </h4>
                  <span className="text-[11px] font-bold text-slate-600">
                    Formule : StockF = StF + Rec + Rendu - Cde - Envoy + Rd - Mq
                  </span>
                </div>
                <table className="w-full text-[10px] text-left border-collapse border border-black">
                  <thead>
                    <tr className="bg-slate-100 text-black uppercase font-bold border-b border-black text-center">
                      <th className="border border-black p-1 w-8">Slot</th>
                      <th className="border border-black p-1 w-16">Code</th>
                      <th className="border border-black p-1 text-left min-w-[140px]">Catégorie Emballage</th>
                      <th className="border border-black p-1 text-right w-14">Stock I</th>
                      <th className="border border-black p-1 text-right w-14">Reçu (+)</th>
                      <th className="border border-black p-1 text-right w-14">Rendu (+)</th>
                      <th className="border border-black p-1 text-right w-14">Cde (-)</th>
                      <th className="border border-black p-1 text-right w-14">Envoyé (-)</th>
                      <th className="border border-black p-1 text-right w-12">Abîmé (-)</th>
                      <th className="border border-black p-1 text-right w-12">Redr. (+)</th>
                      <th className="border border-black p-1 text-right w-12">Manq. (-)</th>
                      <th className="border border-black p-1 text-right w-16 font-black bg-slate-200">Stock Fin</th>
                    </tr>
                  </thead>
                  <tbody>
                    {situationData.emballages.map((emb) => (
                      <tr key={emb.code} className="hover:bg-slate-50 text-[10px]">
                        <td className="border border-black p-1 text-center font-bold text-slate-600">
                          {emb.slot}
                        </td>
                        <td className="border border-black p-1 text-center font-mono font-bold">
                          {emb.code}
                        </td>
                        <td className="border border-black p-1 font-bold text-slate-900">
                          {(() => {
                            const abbr = resolveF45Abbr(emb)
                            return abbr !== emb.designation ? `${abbr} (${emb.designation})` : abbr
                          })()}
                        </td>
                        <td className="border border-black p-1 text-right font-mono font-bold text-blue-900">
                          {emb.stockI}
                        </td>
                        <td className="border border-black p-1 text-right font-mono text-emerald-800">
                          {emb.qteRecp}
                        </td>
                        <td className="border border-black p-1 text-right font-mono text-teal-800">
                          {emb.qteRenduTrn}
                        </td>
                        <td className="border border-black p-1 text-right font-mono text-purple-800">
                          {emb.qteCdeTrn}
                        </td>
                        <td className="border border-black p-1 text-right font-mono text-amber-800">
                          {emb.qteEnvo}
                        </td>
                        <td className="border border-black p-1 text-right font-mono text-red-800">
                          {emb.qteAbime}
                        </td>
                        <td className="border border-black p-1 text-right font-mono text-slate-700">
                          {emb.qteRedr}
                        </td>
                        <td className="border border-black p-1 text-right font-mono text-rose-800">
                          {emb.qteManq}
                        </td>
                        <td className="border border-black p-1 text-right font-mono font-black bg-slate-100 text-indigo-950">
                          {emb.stockF}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-200 font-black text-black border-t-2 border-black">
                      <td colSpan={3} className="border border-black p-1 text-right uppercase">
                        TOTAL EMBALLAGES EN STOCK :
                      </td>
                      <td className="border border-black p-1 text-right font-mono">
                        {situationData.totauxEmballage.stockI}
                      </td>
                      <td className="border border-black p-1 text-right font-mono">
                        {situationData.totauxEmballage.qteRecp}
                      </td>
                      <td className="border border-black p-1 text-right font-mono">
                        {situationData.totauxEmballage.qteRenduTrn}
                      </td>
                      <td className="border border-black p-1 text-right font-mono">
                        {situationData.totauxEmballage.qteCdeTrn}
                      </td>
                      <td className="border border-black p-1 text-right font-mono">
                        {situationData.totauxEmballage.qteEnvo}
                      </td>
                      <td className="border border-black p-1 text-right font-mono">
                        {situationData.totauxEmballage.qteAbime}
                      </td>
                      <td className="border border-black p-1 text-right font-mono">
                        {situationData.totauxEmballage.qteRedr}
                      </td>
                      <td className="border border-black p-1 text-right font-mono">
                        {situationData.totauxEmballage.qteManq}
                      </td>
                      <td className="border border-black p-1 text-right font-mono font-black bg-slate-300">
                        {situationData.totauxEmballage.stockF}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Cadre de Signatures */}
              <div className="grid grid-cols-3 gap-4 pt-6 mt-4 border-t-2 border-black text-center text-xs">
                <div className="border border-black p-2 h-20 flex flex-col justify-between">
                  <span className="font-bold underline uppercase text-[10px]">Visa Gestionnaire Stock</span>
                </div>
                <div className="border border-black p-2 h-20 flex flex-col justify-between">
                  <span className="font-bold underline uppercase text-[10px]">Visa Contrôleur de Gestion</span>
                </div>
                <div className="border border-black p-2 h-20 flex flex-col justify-between">
                  <span className="font-bold underline uppercase text-[10px]">Visa Dépositaire / Direction</span>
                </div>
              </div>

              <div className="mt-4 text-center text-[10px] text-slate-500 italic">
                Rapport officiel généré par SALGES DESKTOP • Clôture &amp; Situation Matière
              </div>
            </div>
          </div>
        ) : (
          /* ======================= MODE TABLEAU DE BORD INTERACTIF ======================= */
          <>
            {/* Barre d'onglets du dashboard */}
            <div className="bg-slate-100/80 border-b border-slate-200 px-5 py-2 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 bg-slate-200/80 p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => setActiveTab('matiere')}
                  className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer flex items-center gap-2 ${
                    activeTab === 'matiere'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>Situation Matière (Articles)</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-blue-100 text-blue-800">
                    {articlesAccessFiltres.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('emballage')}
                  className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer flex items-center gap-2 ${
                    activeTab === 'emballage'
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Situation Emballages (6 Catégories)</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-indigo-100 text-indigo-800">
                    {situationData.emballages.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('bilan')}
                  className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all cursor-pointer flex items-center gap-2 ${
                    activeTab === 'bilan'
                      ? 'bg-white text-slate-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Synthèse &amp; Valorisation</span>
                </button>
              </div>
            </div>

            {/* Barre de recherche rapide indépendante */}
            {activeTab === 'matiere' && (
              <div className="px-6 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-slate-600">Famille :</span>
                    <select
                      value={selectedFamille}
                      onChange={(e) => setSelectedFamille(e.target.value)}
                      className="px-2 py-1 text-xs bg-white border border-slate-300 rounded-md font-medium text-slate-800 outline-none focus:ring-1 focus:ring-blue-500"
                    >
                      <option value="TOUTES">-- Toutes les Familles --</option>
                      {famillesList.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2 pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Rechercher code ou article..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-8 pr-2.5 py-1 text-xs bg-white border border-slate-300 rounded-md w-56 text-slate-800 outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>
                <span className="text-[11px] font-mono text-slate-500">
                  {articlesAccessFiltres.length} article(s)
                </span>
              </div>
            )}

            {/* Corps central du dashboard */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 bg-slate-50/50">
              {activeTab === 'matiere' && (
                <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden flex flex-col">
                  <div className="overflow-x-auto">
                    <table className="w-full text-[11px] text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-100 text-slate-700 uppercase font-black tracking-wider border-b border-slate-300">
                          <th className="p-2 border-r border-slate-200 w-10 text-center">Ord</th>
                          <th className="p-2 border-r border-slate-200 w-16 text-center">Code</th>
                          <th className="p-2 border-r border-slate-200 min-w-[170px]">Désignation Article</th>
                          <th className="p-2 border-r border-slate-200 w-14 text-center bg-sky-50 text-sky-900" title="[UniteEmballage]">
                            U.Emb
                          </th>
                          <th className="p-2 border-r border-slate-200 text-right bg-blue-50/50 text-blue-900">
                            St. Veille
                          </th>
                          <th className="p-2 border-r border-slate-200 text-right bg-emerald-50/50 text-emerald-900">
                            Récept. (+)
                          </th>
                          <th className="p-2 border-r border-slate-200 text-right bg-amber-50/50 text-amber-900">
                            Manq. (-)
                          </th>
                          <th className="p-2 border-r border-slate-200 text-right bg-purple-50/50 text-purple-900">
                            Dégust. (-)
                          </th>
                          <th className="p-2 border-r border-slate-200 text-right bg-red-50/50 text-red-900">
                            Abîmé (-)
                          </th>
                          <th className="p-2 border-r border-slate-200 text-right bg-indigo-50/50 text-indigo-900">
                            Vente Nette (-)
                          </th>
                          <th className="p-2 border-r border-slate-200 text-right bg-orange-50/50 text-orange-900">
                            Jeté (-)
                          </th>
                          <th className="p-2 border-r border-slate-200 text-right bg-slate-100">
                            Redr. (-)
                          </th>
                          <th className="p-2 border-r border-slate-200 text-right bg-blue-100 font-black text-blue-950">
                            Stock Fin (=)
                          </th>
                          <th className="p-2 border-r border-slate-200 text-right font-bold text-slate-700">
                            Activité (v)
                          </th>
                          <th className="p-2 text-right bg-slate-50 font-bold text-slate-800">
                            Valeur (DH)
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 font-medium">
                        {articlesAccessFiltres.map((art, idx) => {
                          const { uniteEmb, emballage } = getUniteEmballageForArticle(
                            art.codeArticle,
                            art.designation
                          )
                          return (
                            <tr
                              key={art.codeArticle}
                              className={`hover:bg-blue-50/40 transition-colors ${
                                idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'
                              }`}
                            >
                              <td className="p-2 border-r border-slate-200 text-center text-slate-500 font-bold">
                                {art.ord}
                              </td>
                              <td className="p-2 border-r border-slate-200 font-mono font-bold text-slate-900 text-center">
                                {art.codeArticle}
                              </td>
                              <td className="p-2 border-r border-slate-200 font-bold text-slate-800">
                                <div>{art.designation}</div>
                                <div className="text-[9px] text-slate-400 font-normal">
                                  {art.famille}
                                </div>
                              </td>
                              <td className="p-2 border-r border-slate-200 text-center font-mono text-[10px] font-bold text-sky-900 bg-sky-50/40">
                                <div>{uniteEmb}</div>
                                <div className="text-[8px] text-slate-400 font-sans">{emballage}</div>
                              </td>
                              <td className="p-2 border-r border-slate-200 text-right font-mono font-bold text-blue-700 bg-blue-50/20">
                                {renderMatiereQty(art.stockI, art.codeArticle, art.designation, false)}
                              </td>
                              <td className="p-2 border-r border-slate-200 text-right font-mono text-emerald-700 bg-emerald-50/20">
                                {renderMatiereQty(art.qteRecp, art.codeArticle, art.designation)}
                              </td>
                              <td className="p-2 border-r border-slate-200 text-right font-mono text-amber-700 bg-amber-50/20">
                                {renderMatiereQty(art.qteManq, art.codeArticle, art.designation)}
                              </td>
                              <td className="p-2 border-r border-slate-200 text-right font-mono text-purple-700 bg-purple-50/20">
                                {renderMatiereQty(art.qteDegust, art.codeArticle, art.designation)}
                              </td>
                              <td className="p-2 border-r border-slate-200 text-right font-mono text-red-700 bg-red-50/20">
                                {renderMatiereQty(art.qteAbime, art.codeArticle, art.designation)}
                              </td>
                              <td className="p-2 border-r border-slate-200 text-right font-mono font-bold text-indigo-700 bg-indigo-50/20">
                                {renderMatiereQty(art.qteVente, art.codeArticle, art.designation)}
                              </td>
                              <td className="p-2 border-r border-slate-200 text-right font-mono text-orange-700 bg-orange-50/20">
                                {renderMatiereQty(art.qteJet, art.codeArticle, art.designation)}
                              </td>
                              <td className="p-2 border-r border-slate-200 text-right font-mono text-slate-600">
                                {renderMatiereQty(art.qteRedr, art.codeArticle, art.designation)}
                              </td>
                              <td className="p-2 border-r border-slate-200 text-right font-mono font-black text-xs bg-blue-100/70 text-blue-900">
                                {renderMatiereQty(art.stockF, art.codeArticle, art.designation, false)}
                              </td>
                              <td className="p-2 border-r border-slate-200 text-right font-mono font-bold text-slate-800">
                                {art.v}
                              </td>
                              <td className="p-2 text-right font-mono font-bold text-slate-900 bg-slate-50/50">
                                {formatAmount(art.valeurStockF)}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="bg-slate-200 font-black text-slate-900 border-t-2 border-slate-400">
                          <td colSpan={4} className="p-2.5 text-right uppercase border-r border-slate-300">
                            TOTAL SITUATION MATIÈRE ({articlesAccessFiltres.length} ARTICLES) :
                          </td>
                          <td className="p-2.5 text-right font-mono border-r border-slate-300 text-blue-900">
                            <div>{totalsMatiere.stockI_caisses} C</div>
                            <div className="text-[10px] font-semibold opacity-75">
                              ({totalsMatiere.stockI} u)
                            </div>
                          </td>
                          <td className="p-2.5 text-right font-mono border-r border-slate-300 text-emerald-900">
                            <div>{totalsMatiere.qteRecp_caisses} C</div>
                            <div className="text-[10px] font-semibold opacity-75">
                              ({totalsMatiere.qteRecp} u)
                            </div>
                          </td>
                          <td className="p-2.5 text-right font-mono border-r border-slate-300 text-amber-900">
                            {totalsMatiere.qteManq}
                          </td>
                          <td className="p-2.5 text-right font-mono border-r border-slate-300 text-purple-900">
                            {totalsMatiere.qteDegust}
                          </td>
                          <td className="p-2.5 text-right font-mono border-r border-slate-300 text-red-900">
                            {totalsMatiere.qteAbime}
                          </td>
                          <td className="p-2.5 text-right font-mono border-r border-slate-300 text-indigo-900">
                            <div>{totalsMatiere.qteVente_caisses} C</div>
                            <div className="text-[10px] font-semibold opacity-75">
                              ({totalsMatiere.qteVente} u)
                            </div>
                          </td>
                          <td className="p-2.5 text-right font-mono border-r border-slate-300 text-orange-900">
                            {totalsMatiere.qteJet}
                          </td>
                          <td className="p-2.5 text-right font-mono border-r border-slate-300">
                            {totalsMatiere.qteRedr}
                          </td>
                          <td className="p-2.5 text-right font-mono text-xs border-r border-slate-300 bg-blue-300/50 text-blue-950 font-black">
                            <div>{totalsMatiere.stockF_caisses} C</div>
                            <div className="text-[10px] font-bold opacity-80">
                              ({totalsMatiere.stockF} u)
                            </div>
                          </td>
                          <td className="p-2.5 text-right font-mono text-xs border-r border-slate-300 font-black">
                            {totalsMatiere.v}
                          </td>
                          <td className="p-2.5 text-right font-mono text-xs bg-slate-300 text-slate-950 font-black">
                            {formatAmount(totalsMatiere.valeurStockF)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === 'emballage' && (
                <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden flex flex-col">
                  <div className="p-3 bg-indigo-50 border-b border-indigo-100 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Layers className="w-4 h-4 text-indigo-600" />
                      <span className="text-xs font-bold text-indigo-900">
                        Balance Quotidienne des 6 Emballages
                      </span>
                    </div>
                    <span className="text-[11px] text-indigo-700 font-medium">
                      Équation : StockF = StF + Rec + Rendu - Cde - Envoy + Rd - Mq
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-100 text-slate-700 uppercase font-black tracking-wider border-b border-slate-300 text-[11px]">
                          <th className="p-2.5 border-r border-slate-200 w-12 text-center">N°</th>
                          <th className="p-2.5 border-r border-slate-200 w-24 text-center">Code</th>
                          <th className="p-2.5 border-r border-slate-200 min-w-[180px]">Catégorie Emballage</th>
                          <th className="p-2.5 border-r border-slate-200 text-right bg-blue-50 text-blue-900">
                            Stock Veille (StF)
                          </th>
                          <th className="p-2.5 border-r border-slate-200 text-right bg-emerald-50 text-emerald-900">
                            Reçu Usine (+)
                          </th>
                          <th className="p-2.5 border-r border-slate-200 text-right bg-teal-50 text-teal-900">
                            Rendu Agence (+)
                          </th>
                          <th className="p-2.5 border-r border-slate-200 text-right bg-purple-50 text-purple-900">
                            Cde Agence (-)
                          </th>
                          <th className="p-2.5 border-r border-slate-200 text-right bg-amber-50 text-amber-900">
                            Envoyé Usine (-)
                          </th>
                          <th className="p-2.5 border-r border-slate-200 text-right bg-red-50 text-red-900">
                            Abîmé (-)
                          </th>
                          <th className="p-2.5 border-r border-slate-200 text-right bg-slate-100">
                            Redr. (+)
                          </th>
                          <th className="p-2.5 border-r border-slate-200 text-right bg-rose-50 text-rose-900">
                            Manquant (-)
                          </th>
                          <th className="p-2.5 border-r border-slate-200 text-right bg-indigo-100 font-black text-indigo-950 text-xs">
                            Stock Fin (=)
                          </th>
                          <th className="p-2.5 text-right bg-slate-50 font-bold text-slate-800">
                            Valeur Consigne
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 font-medium">
                        {situationData.emballages.map((emb) => (
                          <tr
                            key={emb.code}
                            className="hover:bg-indigo-50/40 transition-colors"
                          >
                            <td className="p-2.5 border-r border-slate-200 text-center font-bold text-slate-500">
                              {emb.slot}
                            </td>
                            <td className="p-2.5 border-r border-slate-200 font-mono font-bold text-indigo-900 text-center">
                              {emb.code}
                            </td>
                            <td className="p-2.5 border-r border-slate-200 font-bold text-slate-800">
                              {(() => {
                                const abbr = resolveF45Abbr(emb)
                                return (
                                  <span className="inline-flex items-center gap-2">
                                    <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900 font-mono text-[11px]">
                                      {abbr}
                                    </span>
                                    {abbr !== emb.designation && (
                                      <span className="text-[11px] font-normal text-slate-500">
                                        {emb.designation}
                                      </span>
                                    )}
                                  </span>
                                )
                              })()}
                            </td>
                            <td className="p-2.5 border-r border-slate-200 text-right font-mono font-bold text-blue-700 bg-blue-50/20">
                              {emb.stockI}
                            </td>
                            <td className="p-2.5 border-r border-slate-200 text-right font-mono text-emerald-700 bg-emerald-50/20">
                              {emb.qteRecp}
                            </td>
                            <td className="p-2.5 border-r border-slate-200 text-right font-mono text-teal-700 bg-teal-50/20">
                              {emb.qteRenduTrn}
                            </td>
                            <td className="p-2.5 border-r border-slate-200 text-right font-mono text-purple-700 bg-purple-50/20">
                              {emb.qteCdeTrn}
                            </td>
                            <td className="p-2.5 border-r border-slate-200 text-right font-mono text-amber-700 bg-amber-50/20">
                              {emb.qteEnvo}
                            </td>
                            <td className="p-2.5 border-r border-slate-200 text-right font-mono text-red-700 bg-red-50/20">
                              {emb.qteAbime}
                            </td>
                            <td className="p-2.5 border-r border-slate-200 text-right font-mono text-slate-600">
                              {emb.qteRedr}
                            </td>
                            <td className="p-2.5 border-r border-slate-200 text-right font-mono text-rose-600 bg-rose-50/20">
                              {emb.qteManq}
                            </td>
                            <td className="p-2.5 border-r border-slate-200 text-right font-mono font-black text-indigo-900 bg-indigo-50 text-xs">
                              {emb.stockF}
                            </td>
                            <td className="p-2.5 text-right font-mono font-bold text-slate-900 bg-slate-50/50">
                              {formatAmount(emb.valeurStockF)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-slate-200 font-black text-slate-900 border-t-2 border-slate-400">
                          <td colSpan={3} className="p-2.5 text-right uppercase border-r border-slate-300">
                            TOTAL EMBALLAGES EN CIRCULATION :
                          </td>
                          <td className="p-2.5 text-right font-mono border-r border-slate-300 text-blue-900">
                            {situationData.totauxEmballage.stockI}
                          </td>
                          <td className="p-2.5 text-right font-mono border-r border-slate-300 text-emerald-900">
                            {situationData.totauxEmballage.qteRecp}
                          </td>
                          <td className="p-2.5 text-right font-mono border-r border-slate-300 text-teal-900">
                            {situationData.totauxEmballage.qteRenduTrn}
                          </td>
                          <td className="p-2.5 text-right font-mono border-r border-slate-300 text-purple-900">
                            {situationData.totauxEmballage.qteCdeTrn}
                          </td>
                          <td className="p-2.5 text-right font-mono border-r border-slate-300 text-amber-900">
                            {situationData.totauxEmballage.qteEnvo}
                          </td>
                          <td className="p-2.5 text-right font-mono border-r border-slate-300 text-red-900">
                            {situationData.totauxEmballage.qteAbime}
                          </td>
                          <td className="p-2.5 text-right font-mono border-r border-slate-300">
                            {situationData.totauxEmballage.qteRedr}
                          </td>
                          <td className="p-2.5 text-right font-mono border-r border-slate-300 text-rose-900">
                            {situationData.totauxEmballage.qteManq}
                          </td>
                          <td className="p-2.5 text-right font-mono text-xs border-r border-slate-300 bg-indigo-200 text-indigo-950 font-black">
                            {situationData.totauxEmballage.stockF}
                          </td>
                          <td className="p-2.5 text-right font-mono text-xs bg-slate-300 text-slate-950 font-black">
                            {formatAmount(situationData.totauxEmballage.valeurStockF)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === 'bilan' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs flex flex-col gap-3">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                      <div className="flex items-center gap-2">
                        <div className="p-2 bg-blue-100 text-blue-700 rounded-lg">
                          <Package className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-slate-800">
                            Bilan Stock Matières &amp; Produits
                          </h3>
                          <p className="text-xs text-slate-500">
                            Situation au {situationData.dateSituation}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-black text-blue-700 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200">
                        {formatAmount(situationData.totauxMatiere.valeurStockF)}
                      </span>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-600">Stock Veille (Initial) :</span>
                        <span className="font-mono font-bold text-slate-800">
                          {situationData.totauxMatiere.stockI} unités
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100 text-emerald-700">
                        <span>Réceptions Usine (+) :</span>
                        <span className="font-mono font-bold">
                          +{situationData.totauxMatiere.qteRecp} unités
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100 text-indigo-700">
                        <span>Ventes Nettes Livrées (-) :</span>
                        <span className="font-mono font-bold">
                          -{situationData.totauxMatiere.qteVente} unités
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100 text-orange-700">
                        <span>Jetés / Avaries Vente (-) :</span>
                        <span className="font-mono font-bold">
                          -{situationData.totauxMatiere.qteJet} unités
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100 text-purple-700">
                        <span>Dégustations Spéciales 999998 (-) :</span>
                        <span className="font-mono font-bold">
                          -{situationData.totauxMatiere.qteDegust} unités
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100 text-red-700">
                        <span>Avaries / Abîmés Dépôt (-) :</span>
                        <span className="font-mono font-bold">
                          -{situationData.totauxMatiere.qteAbime} unités
                        </span>
                      </div>
                      <div className="flex justify-between pt-2 text-sm font-black text-blue-900 bg-blue-50/60 p-2 rounded">
                        <span>Stock Final Calculé (=) :</span>
                        <span className="font-mono">
                          {situationData.totauxMatiere.stockF} unités
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs flex flex-col gap-3">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                      <div className="flex items-center gap-2">
                        <div className="p-2 bg-indigo-100 text-indigo-700 rounded-lg">
                          <Layers className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-slate-800">
                            Bilan Valeur Consignes Emballages
                          </h3>
                          <p className="text-xs text-slate-500">
                            6 catégories en circulation
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-black text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-md border border-indigo-200">
                        {formatAmount(situationData.totauxEmballage.valeurStockF)}
                      </span>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between py-1 border-b border-slate-100">
                        <span className="text-slate-600">Stock Veille (Initial) :</span>
                        <span className="font-mono font-bold text-slate-800">
                          {situationData.totauxEmballage.stockI} caisses/casiers
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100 text-emerald-700">
                        <span>Reçu Usine (+) :</span>
                        <span className="font-mono font-bold">
                          +{situationData.totauxEmballage.qteRecp}
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100 text-teal-700">
                        <span>Rendu Agences Vendeurs (+) :</span>
                        <span className="font-mono font-bold">
                          +{situationData.totauxEmballage.qteRenduTrn}
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100 text-purple-700">
                        <span>Sorti / Commandé Agences (-) :</span>
                        <span className="font-mono font-bold">
                          -{situationData.totauxEmballage.qteCdeTrn}
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-slate-100 text-amber-700">
                        <span>Renvoyé Usine Camions Réception (-) :</span>
                        <span className="font-mono font-bold">
                          -{situationData.totauxEmballage.qteEnvo}
                        </span>
                      </div>
                      <div className="flex justify-between pt-2 text-sm font-black text-indigo-900 bg-indigo-50/60 p-2 rounded">
                        <span>Stock Emballage Final (=) :</span>
                        <span className="font-mono">
                          {situationData.totauxEmballage.stockF} caisses/casiers
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* ======================= PIED DE PAGE ======================= */}
        <div className="bg-slate-100 border-t border-slate-200 px-5 py-2.5 flex items-center justify-between text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span>
              Situation Matière • <strong>{situationData.dateSituation}</strong> • Articles actifs : <strong>{articlesAccessFiltres.length}</strong> articles
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-md font-bold transition-colors cursor-pointer"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  )
}
