'use client'

import React, { useState, useMemo, useEffect } from 'react'
import { salgesConfirm } from '@/lib/ui-dialogs'
import {
  AlertTriangle,
  Calendar,
  X,
  Printer,
  FileSpreadsheet,
  Plus,
  Trash2,
  Edit3,
  Save,
  RotateCcw,
  Search,
  Eye,
  ArrowLeft,
  ChevronFirst,
  ChevronLeft,
  ChevronRight,
  ChevronLast,
  FileText,
  Boxes,
  CheckCircle2,
  AlertCircle,
  PackageX,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { formatAmount, formatDate } from '@/lib/utils'
import {
  executeAbimesRecapQuery,
  SEED_ABIMES_RECORDS,
  type T46AbimeRecord,
  type AbimeRecapRow,
  type AbimesSummaryResult,
} from '@/lib/msAccessAbimesEngine'
import { SEED_H15_FRIGO_6172_DETAILS } from '@/lib/msAccessFrigoEngine'
import { useLiveArticles } from '@/lib/use-live-master-data'

// Liste des articles de référence pour la sélection lors de la saisie
const AVAILABLE_ARTICLES = SEED_H15_FRIGO_6172_DETAILS.map((d) => ({
  codeArticle: d.codeArticle,
  article: d.article,
  prixUnitaire: d.prixUnitaireC,
  ord: d.ordF,
}))

interface F46AbimesModalProps {
  isOpen: boolean
  onClose: () => void
  initialMode?: 'saisie' | 'recap'
}

export default function F46AbimesModal({
  isOpen,
  onClose,
  initialMode = 'recap',
}: F46AbimesModalProps) {
  // Mode actif : 'saisie' (Formulaire F46) ou 'recap' (État des Abîmés)
  const [activeScreen, setActiveScreen] = useState<'saisie' | 'recap'>(initialMode)

  // Liste des déclarations d'abîmés enregistrées
  const [records, setRecords] = useState<T46AbimeRecord[]>(SEED_ABIMES_RECORDS)
  const [currentIndex, setCurrentIndex] = useState<number>(0)
  const [isEditing, setIsEditing] = useState<boolean>(false)

  useEffect(() => {
    let active = true
    fetch('/api/sync-warehouse-modals?kind=abimes', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && Array.isArray(json?.data) && json.data.length > 0) {
          setRecords(json.data)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const persistAbimes = (nextRecords: T46AbimeRecord[]) => {
    void fetch('/api/sync-warehouse-modals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'abimes', data: nextRecords }),
    })
      .then(() => {
        window.dispatchEvent(new CustomEvent('salges_stock_daily_updated'))
      })
      .catch(() => {})
  }

  // Filtres pour l'état récapitulatif (Images 2 et 3)
  const [dateDebut, setDateDebut] = useState('01/11/2026')
  const [dateFin, setDateFin] = useState('04/11/2026')
  const [searchFilter, setSearchFilter] = useState('')
  const [isApercuOpen, setIsApercuOpen] = useState(false)

  // Formulaire de saisie en cours (Image 1)
  const [currentDate, setCurrentDate] = useState('04/11/2026')
  const [selectedCodeArticle, setSelectedCodeArticle] = useState(
    records[0]?.codeArticle || AVAILABLE_ARTICLES[0].codeArticle
  )
  const { articles: liveArticles } = useLiveArticles()
  const availableArticles = useMemo(() => {
    const byCode = new Map<
      string,
      { codeArticle: string; article: string; prixUnitaire: number; ord: number }
    >()
    AVAILABLE_ARTICLES.forEach((a) => byCode.set(a.codeArticle, a))
    liveArticles.forEach((a, idx) => {
      if (!byCode.has(a.ref)) {
        byCode.set(a.ref, {
          codeArticle: a.ref,
          article: a.designation,
          prixUnitaire: a.pu || 0,
          ord: AVAILABLE_ARTICLES.length + idx + 1,
        })
      }
    })
    return Array.from(byCode.values())
  }, [liveArticles])
  const [inputQte, setInputQte] = useState<number>(records[0]?.qte || 1)
  const [inputMotif, setInputMotif] = useState<string>(records[0]?.motif || '')

  // Trouve l'article sélectionné
  const currentArticleInfo = useMemo(() => {
    return (
      availableArticles.find((a) => a.codeArticle === selectedCodeArticle) || {
        codeArticle: selectedCodeArticle,
        article: 'Article personnalisé',
        prixUnitaire: 0,
        ord: 999,
      }
    )
  }, [selectedCodeArticle, availableArticles])

  // Valeur calculée en temps réel = Quantité * Prix Unitaire
  const calculatedValeur = useMemo(() => {
    return Number(((inputQte || 0) * (currentArticleInfo.prixUnitaire || 0)).toFixed(2))
  }, [inputQte, currentArticleInfo.prixUnitaire])

  // Synchronise le formulaire lors du changement d'enregistrement dans la navigation
  const syncFormWithIndex = (index: number) => {
    if (records[index]) {
      const rec = records[index]
      setCurrentIndex(index)
      setCurrentDate(rec.dateAbime)
      setSelectedCodeArticle(rec.codeArticle)
      setInputQte(rec.qte)
      setInputMotif(rec.motif || '')
    }
  }

  // Navigation dans les enregistrements
  const handleFirst = () => syncFormWithIndex(0)
  const handlePrev = () => {
    if (currentIndex > 0) syncFormWithIndex(currentIndex - 1)
  }
  const handleNext = () => {
    if (currentIndex < records.length - 1) syncFormWithIndex(currentIndex + 1)
  }
  const handleLast = () => syncFormWithIndex(records.length - 1)

  // Actions CRUD de la barre MS Access (Ajouter, Modifier, Supprimer, Valider, Annuler)
  const handleAddNew = () => {
    setIsEditing(true)
    setCurrentDate('04/11/2026')
    setSelectedCodeArticle(AVAILABLE_ARTICLES[0].codeArticle)
    setInputQte(1)
    setInputMotif('Avarie constatée en manutention')
  }

  const handleEdit = () => {
    setIsEditing(true)
  }

  const handleDelete = async () => {
    if (await salgesConfirm(`Confirmez-vous la suppression de cette déclaration d'abîmé (${selectedCodeArticle}) ?`, { variant: 'danger' })) {
      const updated = records.filter((_, idx) => idx !== currentIndex)
      setRecords(updated)
      persistAbimes(updated)
      const nextIdx = Math.max(0, currentIndex - 1)
      setCurrentIndex(nextIdx)
      if (updated[nextIdx]) {
        syncFormWithIndex(nextIdx)
      }
      toast.success('Déclaration supprimée avec succès')
    }
  }

  const handleSave = () => {
    if (!selectedCodeArticle || inputQte <= 0) {
      toast.error('Veuillez spécifier un article valide et une quantité positive.')
      return
    }

    const newRecord: T46AbimeRecord = {
      id: records[currentIndex]?.id || `ab-${Date.now()}`,
      dateAbime: currentDate,
      codeArticle: currentArticleInfo.codeArticle,
      article: currentArticleInfo.article,
      qte: inputQte,
      prixUnitaire: currentArticleInfo.prixUnitaire,
      vqte: calculatedValeur,
      ord: currentArticleInfo.ord,
      motif: inputMotif,
    }

    const updated = [...records]
    if (currentIndex < records.length && records[currentIndex]?.codeArticle === selectedCodeArticle) {
      updated[currentIndex] = newRecord
    } else {
      updated.unshift(newRecord)
      setCurrentIndex(0)
    }

    setRecords(updated)
    persistAbimes(updated)
    setIsEditing(false)
    toast.success('Déclaration enregistrée avec succès')
  }

  const handleCancel = () => {
    syncFormWithIndex(currentIndex)
    setIsEditing(false)
  }

  // Calcul du résultat consolidé de la requête MS Access F46
  const recapSummary: AbimesSummaryResult = useMemo(() => {
    return executeAbimesRecapQuery(records, dateDebut, dateFin)
  }, [records, dateDebut, dateFin])

  // Lignes filtrées par la recherche texte
  const displayedRecapLines = useMemo(() => {
    if (!searchFilter.trim()) return recapSummary.lignes
    const q = searchFilter.toLowerCase().trim()
    return recapSummary.lignes.filter(
      (l) => l.codeArticle.toLowerCase().includes(q) || l.article.toLowerCase().includes(q)
    )
  }, [recapSummary.lignes, searchFilter])

  // Export vers Excel
  const handleExportExcel = () => {
    const wsData = displayedRecapLines.map((row) => ({
      Ord: row.ord,
      'Code Article': row.codeArticle,
      Article: row.article,
      'Quantité Abîmée': row.sommeDeQte,
      'Prix Unitaire Moyen (DH)': Number(row.prixMoyen.toFixed(2)),
      'Valeur Abîmée (DH)': Number(row.sommeDeVqte.toFixed(2)),
    }))

    // Ligne de total
    wsData.push({
      Ord: 9999,
      'Code Article': 'TOTAL',
      Article: 'TOTAL GÉNÉRAL DES ABÎMÉS',
      'Quantité Abîmée': recapSummary.totalQte,
      'Prix Unitaire Moyen (DH)':
        recapSummary.totalQte > 0 ? Number((recapSummary.totalValeur / recapSummary.totalQte).toFixed(2)) : 0,
      'Valeur Abîmée (DH)': recapSummary.totalValeur,
    })

    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.json_to_sheet(wsData)
    XLSX.utils.book_append_sheet(wb, ws, 'Etat_Des_Abimes')
    XLSX.writeFile(
      wb,
      `Etat_Des_Abimes_${dateDebut.replace(/\//g, '-')}_au_${dateFin.replace(/\//g, '-')}.xlsx`
    )
    toast.success('Fichier Excel exporté avec succès')
  }

  // Impression de l'état
  const handlePrint = () => {
    window.print()
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto print:p-0 print:bg-white">
      <div className="relative w-full max-w-5xl bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[94vh] overflow-hidden print:max-h-none print:shadow-none print:border-none">
        
        {/* ============================================================== */}
        {/* 1. EN-TÊTE PRINCIPAL DE LA MODALE                             */}
        {/* ============================================================== */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-red-700 via-rose-700 to-red-800 text-white shrink-0 print:hidden">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/10 rounded-lg backdrop-blur-xs">
              <PackageX className="w-5 h-5 text-rose-200" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold tracking-tight">
                  {activeScreen === 'saisie'
                    ? 'Déclaration des Produits Abîmés'
                    : 'État Récapitulatif des Abîmés'}
                </h2>
                <span className="px-2 py-0.5 text-[11px] font-semibold bg-white/20 rounded-full">
                  Avaries Stock
                </span>
              </div>
              <p className="text-xs text-rose-100">
                Gestion des avaries de manutention et comparaison de la perte stock
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Basculeur de mode Formulaire / Récapitulatif */}
            <div className="flex items-center bg-white/10 rounded-lg p-0.5 border border-white/20 text-xs font-medium">
              <button
                type="button"
                onClick={() => {
                  setActiveScreen('saisie')
                  setIsApercuOpen(false)
                }}
                className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                  activeScreen === 'saisie'
                    ? 'bg-white text-rose-900 font-bold shadow-xs'
                    : 'text-white hover:bg-white/10'
                }`}
              >
                Saisie Déclaration
              </button>
              <button
                type="button"
                onClick={() => setActiveScreen('recap')}
                className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                  activeScreen === 'recap'
                    ? 'bg-white text-rose-900 font-bold shadow-xs'
                    : 'text-white hover:bg-white/10'
                }`}
              >
                État Récapitulatif
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title="Fermer la fenêtre"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ============================================================== */}
        {/* 2. ÉCRAN 1 : FORMULAIRE DE SAISIE F46 (Image 1)               */}
        {/* ============================================================== */}
        {activeScreen === 'saisie' && (
          <div className="flex-1 overflow-y-auto p-6 bg-slate-50 dark:bg-slate-950 flex flex-col justify-between">
            <div className="max-w-2xl mx-auto w-full space-y-6">
              
              {/* Carte Formulaire rétro MS Access avec bandeau bleu ciel */}
              <div className="bg-slate-200 dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-700 rounded-lg shadow-md overflow-hidden">
                <div className="bg-blue-600 px-4 py-2 flex items-center justify-between text-white">
                  <span className="font-bold text-sm tracking-wide">Abimès</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs bg-blue-700 px-2 py-0.5 rounded">
                      Enr {currentIndex + 1} / {records.length || 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveScreen('recap')}
                      className="px-2 py-0.5 text-xs bg-white text-blue-900 font-bold rounded hover:bg-blue-50 cursor-pointer"
                    >
                      Affichage
                    </button>
                  </div>
                </div>

                <div className="p-6 space-y-4">
                  {/* Date */}
                  <div className="grid grid-cols-3 items-center gap-4">
                    <label className="text-sm font-bold text-red-900 dark:text-red-300">
                      Date :
                    </label>
                    <div className="col-span-2">
                      <input
                        type="text"
                        disabled={!isEditing}
                        value={currentDate}
                        onChange={(e) => setCurrentDate(e.target.value)}
                        placeholder="jj/mm/aaaa"
                        className="w-48 px-3 py-1.5 text-sm bg-white dark:bg-slate-900 border border-slate-400 dark:border-slate-600 rounded font-semibold disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:text-slate-700"
                      />
                    </div>
                  </div>

                  {/* Code Article */}
                  <div className="grid grid-cols-3 items-center gap-4">
                    <label className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      Code Article :
                    </label>
                    <div className="col-span-2">
                      <select
                        disabled={!isEditing}
                        value={selectedCodeArticle}
                        onChange={(e) => setSelectedCodeArticle(e.target.value)}
                        className="w-full px-3 py-1.5 text-sm bg-yellow-50 dark:bg-yellow-950/30 border border-yellow-400 dark:border-yellow-700 rounded font-medium disabled:opacity-80"
                      >
                        {availableArticles.map((art) => (
                          <option key={art.codeArticle} value={art.codeArticle}>
                            {art.codeArticle} - {art.article}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Quantité (En unité) */}
                  <div className="grid grid-cols-3 items-center gap-4">
                    <label className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      Quantite (En unite) :
                    </label>
                    <div className="col-span-2">
                      <input
                        type="number"
                        min="0"
                        step="1"
                        disabled={!isEditing}
                        value={inputQte}
                        onChange={(e) => setInputQte(Number(e.target.value))}
                        className="w-36 px-3 py-1.5 text-sm bg-white dark:bg-slate-900 border border-slate-400 dark:border-slate-600 rounded font-bold text-slate-900 dark:text-slate-100 disabled:bg-slate-100"
                      />
                    </div>
                  </div>

                  {/* Prix Unitaire (Cyan de référence Access) */}
                  <div className="grid grid-cols-3 items-center gap-4">
                    <label className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      Prix Unitaire :
                    </label>
                    <div className="col-span-2">
                      <div className="w-48 px-3 py-1.5 text-sm font-bold bg-[#00FFFF] text-slate-950 border border-cyan-500 rounded text-right shadow-inner">
                        {formatAmount(currentArticleInfo.prixUnitaire)} DH
                      </div>
                    </div>
                  </div>

                  {/* Valeur = Prix Unitaire * Quantité (Cyan de référence Access) */}
                  <div className="grid grid-cols-3 items-center gap-4">
                    <label className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      Valeur :
                    </label>
                    <div className="col-span-2">
                      <div className="w-48 px-3 py-1.5 text-sm font-bold bg-[#00FFFF] text-slate-950 border border-cyan-500 rounded text-right shadow-inner">
                        {formatAmount(calculatedValeur)} DH
                      </div>
                    </div>
                  </div>

                  {/* Motif de l'avarie (Complément opérationnel SALGES) */}
                  <div className="grid grid-cols-3 items-start gap-4 pt-2 border-t border-slate-300 dark:border-slate-700">
                    <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Cause de l&apos;avarie :
                    </label>
                    <div className="col-span-2">
                      <input
                        type="text"
                        disabled={!isEditing}
                        value={inputMotif}
                        onChange={(e) => setInputMotif(e.target.value)}
                        placeholder="Ex: Choc chariot, déchirure opercule, carton écrasé..."
                        className="w-full px-3 py-1 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded disabled:bg-slate-100"
                      />
                    </div>
                  </div>
                </div>

                {/* Barre de navigation MS Access au bas du formulaire */}
                <div className="bg-slate-300 dark:bg-slate-700/60 px-4 py-2 border-t border-slate-400 dark:border-slate-600 flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleFirst}
                      disabled={isEditing || currentIndex === 0}
                      className="p-1 bg-white dark:bg-slate-800 rounded border border-slate-400 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      title="Premier enregistrement"
                    >
                      <ChevronFirst className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handlePrev}
                      disabled={isEditing || currentIndex === 0}
                      className="p-1 bg-white dark:bg-slate-800 rounded border border-slate-400 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      title="Enregistrement précédent"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-bold px-2">
                      {currentIndex + 1} sur {records.length || 1}
                    </span>
                    <button
                      type="button"
                      onClick={handleNext}
                      disabled={isEditing || currentIndex >= records.length - 1}
                      className="p-1 bg-white dark:bg-slate-800 rounded border border-slate-400 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      title="Enregistrement suivant"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleLast}
                      disabled={isEditing || currentIndex >= records.length - 1}
                      className="p-1 bg-white dark:bg-slate-800 rounded border border-slate-400 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      title="Dernier enregistrement"
                    >
                      <ChevronLast className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-400 font-mono">
                    Avaries &amp; Abîmés • Total déclarations: {records.length}
                  </div>
                </div>
              </div>

            </div>

            {/* Barre d'action inférieure Access (Ajouter, Modifier, Supprimer, Valider, Annuler, Fermer) */}
            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {!isEditing ? (
                  <>
                    <button
                      type="button"
                      onClick={handleAddNew}
                      className="px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Ajouter
                    </button>
                    <button
                      type="button"
                      onClick={handleEdit}
                      className="px-4 py-2 text-xs font-bold rounded-lg bg-amber-600 hover:bg-amber-700 text-white flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                      Modifier
                    </button>
                    <button
                      type="button"
                      onClick={handleDelete}
                      className="px-4 py-2 text-xs font-bold rounded-lg bg-red-600 hover:bg-red-700 text-white flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      Supprimer
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleSave}
                      className="px-4 py-2 text-xs font-bold rounded-lg bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <Save className="w-4 h-4" />
                      Valider
                    </button>
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="px-4 py-2 text-xs font-bold rounded-lg bg-slate-500 hover:bg-slate-600 text-white flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Annuler
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveScreen('recap')}
                  className="px-4 py-2 text-xs font-bold rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  Voir l&apos;État Récapitulatif
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-bold rounded-lg bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* 3. ÉCRAN 2 : ÉTAT RÉCAPITULATIF DES ABÎMÉS (Images 2 et 3)      */}
        {/* ============================================================== */}
        {activeScreen === 'recap' && (
          <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-slate-900">
            
            {/* Barre de filtrage Période (Image 2) */}
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 print:hidden">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-red-900 dark:text-red-300">
                    Date Début :
                  </span>
                  <input
                    type="text"
                    value={dateDebut}
                    onChange={(e) => setDateDebut(e.target.value)}
                    placeholder="jj/mm/aaaa"
                    className="w-32 px-3 py-1.5 text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-xs"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-red-900 dark:text-red-300">
                    Date Fin :
                  </span>
                  <input
                    type="text"
                    value={dateFin}
                    onChange={(e) => setDateFin(e.target.value)}
                    placeholder="jj/mm/aaaa"
                    className="w-32 px-3 py-1.5 text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-xs"
                  />
                </div>
              </div>

              {/* Boutons d'action pour le rapport */}
              <div className="flex items-center gap-2">
                {!isApercuOpen ? (
                  <button
                    type="button"
                    onClick={() => setIsApercuOpen(true)}
                    className="px-3 py-1.5 text-xs font-bold rounded-lg bg-slate-800 text-white hover:bg-slate-900 flex items-center gap-1.5 cursor-pointer"
                    title="Imprimer l'état"
                  >
                    <Printer className="w-4 h-4" />
                    Imprimer
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsApercuOpen(false)}
                      className="px-3 py-1.5 text-xs font-bold rounded-lg border bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-100 flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Mode Tableau
                    </button>

                    <button
                      type="button"
                      onClick={handlePrint}
                      className="px-3 py-1.5 text-xs font-bold rounded-lg bg-slate-800 text-white hover:bg-slate-900 flex items-center gap-1.5 cursor-pointer"
                      title="Imprimer l'état"
                    >
                      <Printer className="w-4 h-4" />
                      Imprimer
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="px-3 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 flex items-center gap-1.5 cursor-pointer"
                  title="Exporter vers Excel"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Excel
                </button>
              </div>
            </div>

            {/* Barre de recherche rapide indépendante */}
            <div className="px-6 py-2 bg-slate-100 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 print:hidden">
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    value={searchFilter}
                    onChange={(e) => setSearchFilter(e.target.value)}
                    placeholder="Filtrer par article..."
                    className="w-64 pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-xs"
                  />
                </div>
                {searchFilter && (
                  <button
                    type="button"
                    onClick={() => setSearchFilter('')}
                    className="text-xs text-slate-600 hover:text-slate-900 dark:text-slate-300 font-semibold cursor-pointer"
                  >
                    Effacer
                  </button>
                )}
              </div>
              <span className="text-[11px] font-mono text-slate-500">
                {displayedRecapLines.length} article(s)
              </span>
            </div>

            {/* Zone de contenu : Mode Tableau interactif OU Aperçu A4 officiel (Image 3) */}
            <div className="flex-1 overflow-y-auto p-6">
              {!isApercuOpen ? (
                /* TABLEAU DE DONNÉES INTERACTIF */
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>
                      Période du <strong className="text-slate-800 dark:text-slate-200">{dateDebut}</strong> au{' '}
                      <strong className="text-slate-800 dark:text-slate-200">{dateFin}</strong>
                    </span>
                    <span>
                      {displayedRecapLines.length} références abîmées répertoriées
                    </span>
                  </div>

                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 shadow-xs">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 uppercase tracking-wider font-semibold border-b border-slate-200 dark:border-slate-700">
                        <tr>
                          <th className="py-2.5 px-3 text-center w-12">Ord</th>
                          <th className="py-2.5 px-3 w-28">Code Article</th>
                          <th className="py-2.5 px-3">Désignation de l&apos;Article</th>
                          <th className="py-2.5 px-3 text-right w-28">Quantité (Qte)</th>
                          <th className="py-2.5 px-3 text-right w-28">Prix Moyen</th>
                          <th className="py-2.5 px-3 text-right w-36">Valeur (DH)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {displayedRecapLines.map((row) => (
                          <tr
                            key={row.codeArticle}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                          >
                            <td className="py-2 px-3 text-center text-slate-400 font-mono">
                              {row.ord}
                            </td>
                            <td className="py-2 px-3 font-semibold text-slate-900 dark:text-slate-100">
                              {row.codeArticle}
                            </td>
                            <td className="py-2 px-3 text-slate-700 dark:text-slate-300">
                              {row.article}
                            </td>
                            <td className="py-2 px-3 text-right font-bold text-red-600 dark:text-red-400">
                              {row.sommeDeQte}
                            </td>
                            <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-400">
                              {formatAmount(row.prixMoyen)}
                            </td>
                            <td className="py-2 px-3 text-right font-bold text-slate-900 dark:text-slate-100 bg-red-50/50 dark:bg-red-950/20">
                              {formatAmount(row.sommeDeVqte)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-slate-100 dark:bg-slate-800 font-bold border-t-2 border-slate-300 dark:border-slate-700">
                        <tr>
                          <td colSpan={3} className="py-2.5 px-4 text-right uppercase tracking-wider">
                            Total Général :
                          </td>
                          <td className="py-2.5 px-3 text-right text-red-700 dark:text-red-300 font-extrabold text-sm">
                            {recapSummary.totalQte}
                          </td>
                          <td className="py-2.5 px-3"></td>
                          <td className="py-2.5 px-3 text-right text-red-700 dark:text-red-300 font-extrabold text-sm bg-red-100 dark:bg-red-900/40">
                            {formatAmount(recapSummary.totalValeur)} DH
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              ) : (
                /* ÉDITION OFFICIELLE DU RAPPORT A4 (Reproduction exacte de l'Image 3) */
                <div className="max-w-[780px] mx-auto bg-white p-8 border border-slate-300 rounded shadow-sm text-slate-900 font-sans print:border-none print:shadow-none print:p-0">
                  
                  {/* En-tête d'état */}
                  <div className="border-b-2 border-blue-900 pb-3 mb-4">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-bold text-slate-600 tracking-wider">
                        CENTRALE LAITIERE - DEPOT NADOR
                      </div>
                      <div className="text-xl font-extrabold text-blue-900 tracking-wide uppercase">
                        Etat des Abimés
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-6 text-xs text-slate-700">
                      <div>
                        Du : <strong className="text-slate-900">{dateDebut}</strong>
                      </div>
                      <div>
                        Au : <strong className="text-slate-900">{dateFin}</strong>
                      </div>
                    </div>
                  </div>

                  {/* Tableau imprimable fidèle à Image 3 */}
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="border-b-2 border-blue-900 text-blue-950 font-bold">
                        <th className="py-2 text-left w-20">Code</th>
                        <th className="py-2 text-left">Article</th>
                        <th className="py-2 text-right w-24">Qte</th>
                        <th className="py-2 text-right w-32">Valeur</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {displayedRecapLines.map((row) => (
                        <tr key={row.codeArticle} className="py-1">
                          <td className="py-1.5 font-semibold text-slate-800">{row.codeArticle}</td>
                          <td className="py-1.5 text-slate-800">{row.article}</td>
                          <td className="py-1.5 text-right font-medium">{row.sommeDeQte}</td>
                          <td className="py-1.5 text-right font-semibold">
                            {formatAmount(row.sommeDeVqte)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-blue-900 font-bold">
                        <td colSpan={2} className="py-2.5 text-right uppercase">
                          Total :
                        </td>
                        <td className="py-2.5 text-right">{recapSummary.totalQte}</td>
                        <td className="py-2.5 text-right font-extrabold text-sm border-2 border-slate-800 px-2 bg-slate-50">
                          {formatAmount(recapSummary.totalValeur)} DH
                        </td>
                      </tr>
                    </tfoot>
                  </table>

                  {/* Pied de page du rapport (Maintenant() & Pagination) */}
                  <div className="mt-8 pt-4 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500 italic">
                    <div>
                      Imprimé le : {new Date().toLocaleDateString('fr-FR')} à{' '}
                      {new Date().toLocaleTimeString('fr-FR')}
                    </div>
                    <div>Page 1 sur 1</div>
                  </div>
                </div>
              )}
            </div>

            {/* Barre inférieure pour le mode récap */}
            <div className="px-6 py-3 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between print:hidden">
              <button
                type="button"
                onClick={() => setActiveScreen('saisie')}
                className="px-4 py-2 text-xs font-bold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Retour au Formulaire de Saisie
              </button>

              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 text-xs font-bold rounded-lg bg-slate-800 hover:bg-slate-900 text-white cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  )
}

