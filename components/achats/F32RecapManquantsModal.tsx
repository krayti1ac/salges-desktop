'use client'
// components/achats/F32RecapManquantsModal.tsx

import React, { useState, useMemo, useEffect } from 'react'
import {
  Printer,
  FileSpreadsheet,
  ArrowLeft,
  X,
  TrendingDown,
  Calendar,
  User,
  Scale,
  MinusCircle,
  PlusCircle,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import {
  executeRecapManquantsQuery,
  type RecapManquantFilterParams,
  type RecapManquantsSummary,
} from '@/lib/msAccessRecapReceptionsEngine'
import { getReceptionChauffeurs, resolveDisplayChauffeur, type ChauffeurRecord } from '@/lib/master-dropdowns'
import { formatAmount, formatDate } from '@/lib/utils'
import { toast } from 'sonner'

interface F32RecapManquantsModalProps {
  isOpen: boolean
  onClose: () => void
  initialDateDebut?: string
  initialDateFin?: string
  initialChauffeur?: string
}

function toDateInputFormat(val?: string): string {
  if (!val) {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  }
  if (val.includes('/')) {
    const parts = val.split('/')
    if (parts.length === 3) {
      return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`
    }
  }
  return val
}

const toDisplayDateFormat = formatDate

export default function F32RecapManquantsModal({
  isOpen,
  onClose,
  initialDateDebut,
  initialDateFin,
  initialChauffeur = '',
}: F32RecapManquantsModalProps) {
  const [dateDebut, setDateDebut] = useState<string>(() => toDateInputFormat(initialDateDebut || '2026-11-01'))
  const [dateFin, setDateFin] = useState<string>(() => {
    if (initialDateFin) return toDateInputFormat(initialDateFin)
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  })
  const [chauffeur, setChauffeur] = useState<string>(initialChauffeur)
  const [viewState, setViewState] = useState<'form' | 'preview'>('form')

  const [dbEntetes, setDbEntetes] = useState<any[]>([])
  const [dbDetails, setDbDetails] = useState<any[]>([])
  const [chauffeursList, setChauffeursList] = useState<ChauffeurRecord[]>([])
  const [loading, setLoading] = useState<boolean>(false)

  // Charger les chauffeurs connectés au Master Table
  useEffect(() => {
    if (!isOpen) return
    const loadChauffeurs = () => {
      setChauffeursList(getReceptionChauffeurs())
    }
    loadChauffeurs()
    window.addEventListener('salges_chauffeurs_updated', loadChauffeurs)
    window.addEventListener('salges_vendeurs_updated', loadChauffeurs)
    window.addEventListener('salges_users_updated', loadChauffeurs)
    window.addEventListener('storage', loadChauffeurs)
    return () => {
      window.removeEventListener('salges_chauffeurs_updated', loadChauffeurs)
      window.removeEventListener('salges_vendeurs_updated', loadChauffeurs)
      window.removeEventListener('salges_users_updated', loadChauffeurs)
      window.removeEventListener('storage', loadChauffeurs)
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const fetchPurchases = async () => {
      try {
        setLoading(true)
        const res = await fetch('/api/achats')
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data.records) && data.records.length > 0) {
            setDbEntetes(data.records)
            const allDetails = data.records.flatMap((r: any) =>
              (r.lines || []).map((l: any) => ({
                ...l,
                NCommande: r.bonReception,
                CodeChauffeur: resolveDisplayChauffeur(r.chauffeur),
                Datecommande: r.dateAchat,
              }))
            )
            setDbDetails(allDetails)
          }
        }
      } catch (err) {
        console.warn('Utilisation du jeu de données Access:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchPurchases()
  }, [isOpen])

  const filterParams: RecapManquantFilterParams = useMemo(
    () => ({
      dateDebut,
      dateFin,
      codeChauffeur: chauffeur ? resolveDisplayChauffeur(chauffeur) : undefined,
    }),
    [dateDebut, dateFin, chauffeur]
  )

  const summaryData: RecapManquantsSummary = useMemo(() => {
    return executeRecapManquantsQuery(dbEntetes, dbDetails, filterParams)
  }, [dbEntetes, dbDetails, filterParams])

  if (!isOpen) return null

  const handleOpenPreview = () => {
    setViewState('preview')
  }

  const exportToExcel = () => {
    try {
      const wb = XLSX.utils.book_new()
      const rows = summaryData.rows.map((r) => ({
        'Code Famille': r.codeFamille,
        Famille: r.famille,
        'Manquant (Qté)': r.qteManqM,
        'Manquant (Valeur MAD)': r.valManqM,
        'Plus (Qté)': r.qteManqP,
        'Plus (Valeur MAD)': r.valManqP,
      }))
      rows.push({
        'Code Famille': '',
        Famille: 'TOTAL',
        'Manquant (Qté)': 0,
        'Manquant (Valeur MAD)': summaryData.totalValManqM,
        'Plus (Qté)': 0,
        'Plus (Valeur MAD)': summaryData.totalValManqP,
      })
      rows.push({
        'Code Famille': '',
        Famille: 'ÉCART NET',
        'Manquant (Qté)': 0,
        'Manquant (Valeur MAD)': summaryData.ecart,
        'Plus (Qté)': 0,
        'Plus (Valeur MAD)': 0,
      })
      const ws = XLSX.utils.json_to_sheet(rows)
      XLSX.utils.book_append_sheet(wb, ws, 'Recap_Manquants')
      XLSX.writeFile(wb, `SALGES_Recap_Manquants_${dateDebut}_au_${dateFin}.xlsx`)
      toast.success('Fichier Excel exporté avec succès')
    } catch {
      toast.error("Erreur lors de l'export Excel")
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto">
      {viewState === 'form' ? (
        /* =========================================================================
         * 1. FORMULAIRE MODERNE NEXT.JS : ÉTAT DES MANQUANTS (F32 RECAP)
         * ========================================================================= */
        <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden text-slate-900 dark:text-slate-100 animate-in fade-in zoom-in-95 duration-150">
          {/* Header moderne avec dégradé et icône */}
          <div className="relative px-6 py-5 bg-gradient-to-r from-rose-600 via-rose-700 to-rose-800 text-white flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-white/10 backdrop-blur-md rounded-xl text-white">
                <TrendingDown className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-lg text-white">État des Manquants</h3>
                  <span className="px-2 py-0.5 text-[10px] font-semibold tracking-wider uppercase rounded-full bg-rose-500/30 text-rose-100 border border-rose-400/30">
                    Contrôle Réceptions
                  </span>
                </div>
                <p className="text-xs text-rose-100/80 mt-0.5">
                  Analyse des écarts de livraison usine (manquants et excédents par famille)
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-white/80 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              title="Fermer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form Body */}
          <div className="p-6 space-y-5">
            {/* 1. Sélection de la période */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-rose-500" />
                <span>Période d&apos;analyse</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Date Début</span>
                  <input
                    type="date"
                    value={dateDebut}
                    onChange={(e) => setDateDebut(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">Date Fin</span>
                  <input
                    type="date"
                    value={dateFin}
                    onChange={(e) => setDateFin(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all"
                  />
                </div>
              </div>
            </div>

            {/* 2. Sélection du Chauffeur */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-rose-500" />
                <span>Vendeur / Livreur Usine</span>
              </label>
              <select
                value={chauffeur}
                onChange={(e) => setChauffeur(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition-all"
              >
                <option value="">(Tous les Vendeurs)</option>
                {chauffeursList.map((chf) => (
                  <option key={chf.id} value={chf.code}>
                    {chf.displayLabel || `${chf.nom} (${chf.code})`}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                Laissez vide pour analyser les livraisons de tous les vendeurs (Source : Table Utilisateur).
              </p>
            </div>

            {loading && (
              <div className="text-center py-2 text-xs text-rose-600 font-semibold animate-pulse">
                Calcul des écarts de livraison en cours...
              </div>
            )}
          </div>

          {/* Form Actions Footer */}
          <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Fermer
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={exportToExcel}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-100 transition-colors cursor-pointer"
                title="Exporter sous Excel"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Excel</span>
              </button>

              <button
                type="button"
                onClick={handleOpenPreview}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-rose-600 hover:bg-rose-700 text-white shadow-sm transition-colors cursor-pointer"
                title="Ouvrir l'état d'impression"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimer</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* =========================================================================
         * 2. APERÇU ÉTAT / REPORT PREVIEW MODERNE NEXT.JS
         * ========================================================================= */
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-5xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100 animate-in fade-in zoom-in-95 duration-150">
          {/* Top Control Bar */}
          <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 print:hidden">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setViewState('form')}
                className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold px-3 py-1.5 rounded-lg text-xs border border-slate-700 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Modifier Filtres</span>
              </button>
              <div className="hidden sm:flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-300 text-[11px] font-semibold border border-rose-500/30">
                  Rapport des Manquants
                </span>
                <span className="text-xs text-slate-400">
                  Du {toDisplayDateFormat(dateDebut)} au {toDisplayDateFormat(dateFin)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={exportToExcel}
                className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1.5 rounded-lg text-xs shadow-xs transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-500 text-white font-bold px-3.5 py-1.5 rounded-lg text-xs shadow-xs transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimer</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="bg-slate-800 hover:bg-red-600 text-white p-1.5 rounded-lg transition-colors cursor-pointer"
                title="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Printable Report Canvas */}
          <div className="p-6 sm:p-8 overflow-y-auto flex-1 font-sans bg-white text-slate-900 print:p-0 print:overflow-visible">
            {/* Header Officiel SALGES */}
            <div className="flex flex-wrap justify-between items-start border-b-2 border-slate-900 pb-4 mb-6 gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 bg-rose-600 text-white rounded-lg flex items-center justify-center font-black text-sm">
                    S
                  </div>
                  <span className="font-black text-xl tracking-wider text-slate-950">SALGES</span>
                </div>
                <div className="text-xs text-slate-600 mt-1 font-medium">
                  Système Intégré de Gestion & Distribution | Dépositaire & Plateforme Logistique
                </div>
              </div>

              <div className="text-right text-xs space-y-0.5 text-slate-600">
                <div>
                  Édité le :{' '}
                  <span className="font-semibold text-slate-900">
                    {new Date().toLocaleDateString('fr-FR')} {new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div>
                  Vendeur :{' '}
                  <span className="font-bold text-slate-900">
                    {chauffeur ? resolveDisplayChauffeur(chauffeur) : 'Tous les Vendeurs'}
                  </span>
                </div>
              </div>
            </div>

            {/* Titre du Rapport & Période */}
            <div className="text-center my-4">
              <h1 className="text-xl sm:text-2xl font-black tracking-wide uppercase text-slate-950">
                ÉTAT RÉCAPITULATIF DES MANQUANTS & ÉCARTS DE LIVRAISON
              </h1>
              <div className="inline-flex items-center gap-2 mt-2 px-3 py-1 bg-slate-100 rounded-full text-xs font-semibold text-slate-700">
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                <span>
                  Période du <strong>{toDisplayDateFormat(dateDebut)}</strong> au <strong>{toDisplayDateFormat(dateFin)}</strong>
                </span>
              </div>
            </div>

            {/* Executive KPI Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 my-6">
              <div className="bg-rose-50 rounded-xl p-3 border border-rose-200">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-rose-700 uppercase tracking-wider">
                    Total Manquant (-)
                  </span>
                  <MinusCircle className="w-4 h-4 text-rose-600" />
                </div>
                <div className="text-lg font-black text-rose-800 mt-1">
                  {formatAmount(summaryData.totalValManqM)} <span className="text-xs font-bold text-rose-700">MAD</span>
                </div>
                <div className="text-[10px] text-rose-600 mt-0.5">
                  Articles manquants à réception
                </div>
              </div>

              <div className="bg-emerald-50 rounded-xl p-3 border border-emerald-200">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">
                    Total Excédents (+)
                  </span>
                  <PlusCircle className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-lg font-black text-emerald-800 mt-1">
                  {formatAmount(summaryData.totalValManqP)} <span className="text-xs font-bold text-emerald-700">MAD</span>
                </div>
                <div className="text-[10px] text-emerald-600 mt-0.5">
                  Articles en plus livrés
                </div>
              </div>

              <div className="bg-slate-900 text-white rounded-xl p-3 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
                    Écart Net Global
                  </span>
                  <Scale className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="text-lg font-black text-emerald-400 mt-1">
                  {formatAmount(summaryData.ecart)} <span className="text-xs font-bold text-white">MAD</span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Balance nette de réconciliation
                </div>
              </div>
            </div>

            {/* Table des Manquants par Famille */}
            <div className="border border-slate-300 rounded-xl overflow-hidden shadow-xs mt-4">
              <table className="w-full border-collapse text-left text-xs font-sans">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                    <th colSpan={2} className="py-2.5 px-3 border-r border-slate-200">
                      Famille
                    </th>
                    <th colSpan={2} className="py-2.5 px-3 border-r border-slate-200 text-center bg-rose-50 text-rose-900">
                      Manquants (-)
                    </th>
                    <th colSpan={2} className="py-2.5 px-3 text-center bg-emerald-50 text-emerald-900">
                      Excédents (+)
                    </th>
                  </tr>
                  <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-300 text-[11px]">
                    <th className="py-1.5 px-3 w-24 text-center">Code</th>
                    <th className="py-1.5 px-3">Désignation</th>
                    <th className="py-1.5 px-2 text-right w-24 bg-rose-50/50">Qté</th>
                    <th className="py-1.5 px-3 text-right w-32 border-r border-slate-200 bg-rose-50/50">Valeur (MAD)</th>
                    <th className="py-1.5 px-2 text-right w-24 bg-emerald-50/50">Qté</th>
                    <th className="py-1.5 px-3 text-right w-32 bg-emerald-50/50">Valeur (MAD)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono text-xs">
                  {summaryData.rows.map((row, idx) => (
                    <tr
                      key={`manq-${row.codeFamille}-${idx}`}
                      className="hover:bg-slate-50 transition-colors even:bg-slate-50/30"
                    >
                      <td className="py-2 px-3 text-center text-slate-600 font-semibold">
                        {row.codeFamille}
                      </td>
                      <td className="py-2 px-3 font-sans font-medium text-slate-900">
                        {row.famille}
                      </td>
                      <td className="py-2 px-2 text-right text-rose-700">
                        {row.qteManqM !== 0 ? row.qteManqM : '-'}
                      </td>
                      <td className="py-2 px-3 text-right font-bold text-rose-800 border-r border-slate-200">
                        {row.valManqM !== 0 ? formatAmount(row.valManqM) : '-'}
                      </td>
                      <td className="py-2 px-2 text-right text-emerald-700">
                        {row.qteManqP !== 0 ? row.qteManqP : '-'}
                      </td>
                      <td className="py-2 px-3 text-right font-bold text-emerald-800">
                        {row.valManqP !== 0 ? formatAmount(row.valManqP) : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100 font-bold border-t-2 border-slate-900 text-slate-950 font-mono text-xs">
                    <td colSpan={2} className="py-2.5 px-3 font-sans uppercase">
                      TOTAL CUMULÉ
                    </td>
                    <td className="py-2.5 px-2"></td>
                    <td className="py-2.5 px-3 text-right font-black text-rose-900 border-r border-slate-200">
                      {formatAmount(summaryData.totalValManqM)}
                    </td>
                    <td className="py-2.5 px-2"></td>
                    <td className="py-2.5 px-3 text-right font-black text-emerald-900">
                      {formatAmount(summaryData.totalValManqP)}
                    </td>
                  </tr>
                  <tr className="bg-slate-900 text-white font-bold font-mono text-xs">
                    <td colSpan={2} className="py-2.5 px-3 font-sans uppercase text-slate-300">
                      ÉCART NET DE LIVRAISON (MAD)
                    </td>
                    <td colSpan={4} className="py-2.5 px-3 text-right text-sm font-black text-emerald-400">
                      {formatAmount(summaryData.ecart)} MAD
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Pied de Page pour Impression (Signatures) */}
            <div className="mt-12 pt-6 border-t border-slate-300 grid grid-cols-2 text-center text-xs font-semibold text-slate-700">
              <div>
                <p className="font-bold text-slate-900">Visa Livreur / Vendeur Usine</p>
                <div className="h-16"></div>
                <p className="text-[11px] text-slate-400">Cachet & Signature</p>
              </div>
              <div>
                <p className="font-bold text-slate-900">Visa Responsable des Réceptions</p>
                <div className="h-16"></div>
                <p className="text-[11px] text-slate-400">Cachet & Signature</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
