'use client'
// components/achats/F32ReceptionParMoisModal.tsx

import React, { useState, useMemo, useEffect } from 'react'
import {
  Calendar,
  Printer,
  FileSpreadsheet,
  X,
  ArrowLeft,
  Truck,
  CheckCircle2,
  Layers,
  FileBarChart2,
  Table,
  Boxes,
  Package,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import {
  executeReceptionParMoisQuery,
  type ReceptionParMoisChoix,
  type ReceptionParMoisRegroupement,
  type ReceptionParMoisSummary,
  type ReceptionParMoisRow,
} from '@/lib/msAccessRecapReceptionsEngine'
import { useLiveSuppliers } from '@/lib/use-live-master-data'
import { formatAmount, formatDate } from '@/lib/utils'
import { toast } from 'sonner'
import { useLanguage } from '@/lib/context/LanguageContext'

interface F32ReceptionParMoisModalProps {
  isOpen: boolean
  onClose: () => void
  initialAnnee?: number
  initialFournisseur?: string
  initialChoix?: ReceptionParMoisChoix
  initialRegroupement?: ReceptionParMoisRegroupement
}

const MONTH_NAMES = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Aout',
  'Septembre',
  'Octobre',
  'Novembre',
  'Decembre',
]

function formatNumber(val: number, isCurrency: boolean): string {
  if (val === undefined || val === null || isNaN(val)) return ''
  if (val === 0) return '0'
  if (isCurrency) {
    return val.toLocaleString('fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  }
  return val.toLocaleString('fr-FR', {
    maximumFractionDigits: 0,
  })
}

export default function F32ReceptionParMoisModal({
  isOpen,
  onClose,
  initialAnnee = 2026,
  initialFournisseur = '',
  initialChoix = 'commande',
  initialRegroupement = 'famille', // 'famille' est le mode préféré/par défaut
}: F32ReceptionParMoisModalProps) {
  const { isAr } = useLanguage()
  const [annee, setAnnee] = useState<number>(initialAnnee)
  const [fournisseur, setFournisseur] = useState<string>(initialFournisseur)
  const [choix, setChoix] = useState<ReceptionParMoisChoix>(initialChoix)
  const [regroupement, setRegroupement] = useState<ReceptionParMoisRegroupement>(initialRegroupement)
  const [viewState, setViewState] = useState<'form' | 'preview'>('form')

  const liveSuppliers = useLiveSuppliers(true)
  const [dbEntetes, setDbEntetes] = useState<any[]>([])
  const [dbDetails, setDbDetails] = useState<any[]>([])

  useEffect(() => {
    if (initialChoix) setChoix(initialChoix)
    if (initialAnnee) setAnnee(initialAnnee)
    if (initialFournisseur) setFournisseur(initialFournisseur)
    if (initialRegroupement) setRegroupement(initialRegroupement)
  }, [initialChoix, initialAnnee, initialFournisseur, initialRegroupement])

  const summaryData: ReceptionParMoisSummary = useMemo(() => {
    return executeReceptionParMoisQuery(dbEntetes, dbDetails, {
      annee,
      fournisseur,
      choix,
      regroupement,
    })
  }, [dbEntetes, dbDetails, annee, fournisseur, choix, regroupement])

  if (!isOpen) return null

  const isCurrency = choix === 'ventes_valeur'
  const isArticle = regroupement === 'article'

  const handleOpenPreview = () => {
    setViewState('preview')
  }

  const exportToExcel = () => {
    try {
      const wb = XLSX.utils.book_new()
      const mainCol = isArticle ? 'Article' : 'Famille'
      const rows = summaryData.rows.map((r) => {
        const rowObj: Record<string, any> = {
          [mainCol]: isArticle ? (r.article || r.famille) : r.famille,
        }
        if (isArticle) {
          rowObj['Famille'] = r.famille
        }
        for (let m = 1; m <= 12; m++) {
          rowObj[MONTH_NAMES[m - 1]] = r.mois[m] || 0
        }
        rowObj['Total Annuel'] = r.totalAnnuel
        rowObj['Moyenne Mensuelle'] = Number(r.moyenneMensuelle.toFixed(2))
        return rowObj
      })

      const totalRow: Record<string, any> = {
        [mainCol]: 'TOTAL GÉNÉRAL',
      }
      if (isArticle) {
        totalRow['Famille'] = ''
      }
      for (let m = 1; m <= 12; m++) {
        totalRow[MONTH_NAMES[m - 1]] = summaryData.totauxMois[m] || 0
      }
      totalRow['Total Annuel'] = summaryData.totalGeneral
      totalRow['Moyenne Mensuelle'] = Number(summaryData.moyenneGenerale.toFixed(2))
      rows.push(totalRow)

      const ws = XLSX.utils.json_to_sheet(rows)
      XLSX.utils.book_append_sheet(wb, ws, `Reception_${regroupement}`)
      XLSX.writeFile(
        wb,
        `SALGES_Reception_Par_Mois_${regroupement}_${choix}_${annee}.xlsx`
      )
      toast.success('Rapport exporté sous Excel avec succès')
    } catch {
      toast.error("Erreur lors de l'exportation Excel")
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
      {viewState === 'form' ? (
        /* =========================================================================
         * 1. FORMULAIRE DIALOGUE : "Reception Par Mois" (CONFORME CAPTURE MS ACCESS)
         * ========================================================================= */
        <div className="w-full max-w-xl bg-slate-200 dark:bg-slate-900 rounded-xl shadow-2xl border-2 border-slate-400 dark:border-slate-700 overflow-hidden text-slate-900 dark:text-slate-100 animate-in fade-in zoom-in-95 duration-150">
          {/* Header Vert MS Access : Reception Par Mois */}
          <div className="bg-[#007020] text-white px-5 py-3.5 flex items-center justify-between border-b-2 border-emerald-900">
            <div className="flex items-center gap-2.5">
              <h3 className="font-extrabold text-xl tracking-wide text-white drop-shadow-sm font-sans">
                Reception Par Mois
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[11px] font-bold border border-white/30">
                {regroupement === 'famille' ? 'Synthèse Par Famille' : 'Détail Par Article'}
              </span>
            </div>
            <button
              onClick={onClose}
              className="text-white/80 hover:text-white p-1 rounded-md hover:bg-black/20 transition cursor-pointer"
              title="Fermer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form Content */}
          <div className="p-6 bg-slate-200 dark:bg-slate-900 space-y-5">
            <div className="flex flex-col sm:flex-row gap-6">
              {/* Colonne Champs et Choix */}
              <div className="flex-1 space-y-4">
                {/* Champ Année */}
                <div className="flex items-center gap-3">
                  <label className="w-24 text-right font-bold text-sm text-[#800000] dark:text-red-400">
                    Année:
                  </label>
                  <input
                    type="number"
                    value={annee}
                    onChange={(e) => setAnnee(Number(e.target.value) || 2026)}
                    className="w-32 bg-white dark:bg-slate-800 border border-slate-400 dark:border-slate-600 px-2 py-1 font-mono font-bold text-sm shadow-inner rounded-xs text-slate-900 dark:text-white"
                  />
                </div>

                {/* Champ Fournisseur */}
                <div className="flex items-center gap-3">
                  <label className="w-24 text-right font-bold text-sm text-[#800000] dark:text-red-400">
                    fournisseur:
                  </label>
                  <select
                    value={fournisseur}
                    onChange={(e) => setFournisseur(e.target.value)}
                    className="flex-1 bg-white dark:bg-slate-800 border border-slate-400 dark:border-slate-600 px-2.5 py-1 text-sm font-semibold shadow-inner rounded-xs text-slate-900 dark:text-white"
                  >
                    <option value="">Tous les fournisseurs</option>
                    {liveSuppliers.map((s) => {
                      const label = s.nom || s.name
                      return (
                        <option key={s.id} value={label}>
                          {label}
                        </option>
                      )
                    })}
                    {fournisseur &&
                      !liveSuppliers.some((s) => (s.nom || s.name) === fournisseur || s.name === fournisseur) && (
                        <option value={fournisseur}>{fournisseur} (Archivé)</option>
                      )}
                  </select>
                </div>

                {/* Cadre Choix (4 Radios avec ombre portée noire conforme MS Access) */}
                <div className="flex items-start gap-3 pt-2">
                  <label className="w-24 text-right font-bold text-sm text-[#800080] dark:text-purple-400 pt-1">
                    Choix
                  </label>
                  <div className="flex-1 bg-slate-200 dark:bg-slate-800 border border-slate-400 dark:border-slate-600 shadow-[4px_4px_0px_rgba(0,0,0,0.8)] p-3 space-y-2">
                    {/* Option 1: Ventes En Quantite */}
                    <label className="flex items-center gap-2.5 cursor-pointer text-xs font-bold text-slate-900 dark:text-white">
                      <input
                        type="radio"
                        name="receptionChoix"
                        value="ventes_qte"
                        checked={choix === 'ventes_qte'}
                        onChange={() => setChoix('ventes_qte')}
                        className="cursor-pointer text-black focus:ring-0"
                      />
                      <span>Ventes En Quantite</span>
                    </label>

                    {/* Option 2: Ventes En Valeur */}
                    <label className="flex items-center gap-2.5 cursor-pointer text-xs font-bold text-slate-900 dark:text-white">
                      <input
                        type="radio"
                        name="receptionChoix"
                        value="ventes_valeur"
                        checked={choix === 'ventes_valeur'}
                        onChange={() => setChoix('ventes_valeur')}
                        className="cursor-pointer text-black focus:ring-0"
                      />
                      <span>Ventes En Valeur</span>
                    </label>

                    {/* Option 3: Jetés */}
                    <label className="flex items-center gap-2.5 cursor-pointer text-xs font-bold text-slate-900 dark:text-white">
                      <input
                        type="radio"
                        name="receptionChoix"
                        value="jetes"
                        checked={choix === 'jetes'}
                        onChange={() => setChoix('jetes')}
                        className="cursor-pointer text-black focus:ring-0"
                      />
                      <span>Jetés</span>
                    </label>

                    {/* Option 4: Commande */}
                    <label className="flex items-center gap-2.5 cursor-pointer text-xs font-bold text-slate-900 dark:text-white">
                      <input
                        type="radio"
                        name="receptionChoix"
                        value="commande"
                        checked={choix === 'commande'}
                        onChange={() => setChoix('commande')}
                        className="cursor-pointer text-black focus:ring-0"
                      />
                      <span>Commande</span>
                    </label>
                  </div>
                </div>

                {/* Niveau de Regroupement : Par Famille (Préféré) vs Par Article */}
                <div className="pt-2 border-t border-slate-300 dark:border-slate-700">
                  <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center justify-between">
                    <span>Niveau de Regroupement :</span>
                    <span className="text-emerald-700 dark:text-emerald-400 font-extrabold text-[10px]">
                      {regroupement === 'famille'
                        ? isAr
                          ? '★ الوضع المفضل (تجميعي)'
                          : '★ Mode Préféré (Groupé)'
                        : 'Mode Détail Article'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRegroupement('famille')}
                      className={`flex items-center justify-center gap-2 p-2 rounded-lg text-xs font-bold transition-all cursor-pointer border ${
                        regroupement === 'famille'
                          ? 'bg-emerald-700 text-white border-emerald-800 shadow-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Boxes className="w-4 h-4" />
                      <span>Par Famille (Préféré)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setRegroupement('article')}
                      className={`flex items-center justify-center gap-2 p-2 rounded-lg text-xs font-bold transition-all cursor-pointer border ${
                        regroupement === 'article'
                          ? 'bg-indigo-700 text-white border-indigo-800 shadow-xs'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Package className="w-4 h-4" />
                      <span>Par Article (Détaillé)</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Colonne Boutons d'Action à Droite (Conforme MS Access) */}
              <div className="w-28 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={handleOpenPreview}
                  className="w-full bg-slate-100 hover:bg-white text-slate-900 border-2 border-slate-400 dark:border-slate-600 shadow-xs font-bold text-xs py-1.5 px-3 rounded-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
                  title="Ouvrir l'état d'impression"
                >
                  <Printer className="w-4 h-4 shrink-0" />
                  <span>Imprimer</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="w-full bg-slate-100 hover:bg-white text-slate-900 border-2 border-slate-400 dark:border-slate-600 shadow-xs font-bold text-xs py-1.5 px-3 rounded-xs transition-colors cursor-pointer text-center"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* =========================================================================
         * 2. APERÇU ÉTAT / REPORT CANVAS : 12 MOIS (PAR FAMILLE OU PAR ARTICLE)
         * ========================================================================= */
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-300 dark:border-slate-800 w-full max-w-[98vw] max-h-[96vh] flex flex-col shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100 animate-in fade-in zoom-in-95 duration-150">
          {/* Top Control Bar */}
          <div className="px-5 py-3 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 print:hidden">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setViewState('form')}
                className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold px-3 py-1.5 rounded-lg text-xs border border-slate-700 transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Paramètres</span>
              </button>

              {/* Bascule Rapide Par Famille / Par Article directement depuis l'Aperçu */}
              <div className="flex items-center bg-slate-800 rounded-lg p-0.5 border border-slate-700">
                <button
                  type="button"
                  onClick={() => setRegroupement('famille')}
                  className={`px-2.5 py-1 text-xs font-bold rounded-md transition cursor-pointer ${
                    regroupement === 'famille'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Par Famille (Préféré)
                </button>
                <button
                  type="button"
                  onClick={() => setRegroupement('article')}
                  className={`px-2.5 py-1 text-xs font-bold rounded-md transition cursor-pointer ${
                    regroupement === 'article'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Par Article (Détaillé)
                </button>
              </div>

              <span className="text-xs text-slate-400 hidden sm:inline">
                Fournisseur : {fournisseur || 'Tous'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={exportToExcel}
                className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1.5 rounded-lg text-xs shadow-xs transition cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Exporter Excel</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold px-3.5 py-1.5 rounded-lg text-xs shadow-xs transition cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimer</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="bg-slate-800 hover:bg-red-600 text-white p-1.5 rounded-lg transition cursor-pointer"
                title="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Printable Canvas */}
          <div className="p-6 overflow-y-auto flex-1 font-sans bg-white text-slate-900 print:p-0 print:overflow-visible">
            {/* Header Officiel Conforme aux Screenshots MS Access */}
            <div className="flex justify-between items-start border-b-2 border-slate-800 pb-2 mb-3">
              <div>
                <div className="font-extrabold text-sm text-slate-900 tracking-wide">
                  Dépositaire Danone Nador
                </div>
                <h1 className="text-xl sm:text-2xl font-black uppercase text-slate-950 mt-0.5 tracking-tight">
                  {summaryData.choixLabel}
                </h1>
                <div className="text-xs font-bold text-slate-800 mt-1">
                  Agence / FOURNISSEUR :{' '}
                  <span className="font-bold underline">{fournisseur || 'Centrale laitiére'}</span>
                </div>
              </div>

              <div className="text-right text-xs text-slate-700 font-semibold space-y-1">
                <div>
                  Editer le :{' '}
                  <span className="font-mono font-bold text-slate-950">
                    {formatDate(new Date())} 10:57
                  </span>
                </div>
                <div>
                  Année :{' '}
                  <span className="font-mono font-bold text-slate-950 text-sm">
                    {annee}
                  </span>
                </div>
                <div className="text-[11px] text-emerald-800 font-bold">
                  Unité : {summaryData.unite} | Regroupement : <strong>{regroupement === 'famille' ? 'Par Famille (Synthèse)' : 'Par Article (Détail)'}</strong>
                </div>
              </div>
            </div>

            {/* Matrice Mensuelle 12 Mois */}
            <div className="border border-slate-400 rounded-lg overflow-x-auto shadow-xs">
              <table className="w-full border-collapse text-left text-xs font-sans">
                <thead>
                  <tr className="bg-slate-100 text-slate-900 font-bold border-b-2 border-slate-900 text-[11px]">
                    <th className="py-2 px-3 text-left w-48 border-r border-slate-300">
                      {isArticle ? 'Article' : 'Famille'}
                    </th>
                    {MONTH_NAMES.map((mName) => (
                      <th
                        key={mName}
                        className="py-2 px-1.5 text-right font-bold border-r border-slate-200"
                      >
                        {mName}
                      </th>
                    ))}
                    <th className="py-2 px-3 text-right bg-emerald-100/60 font-black text-emerald-950 w-28">
                      Total {annee}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono text-[11px]">
                  {summaryData.rows.map((row, idx) => {
                    const isNeg = row.totalAnnuel < 0
                    const label = isArticle ? (row.article || row.famille) : row.famille
                    return (
                      <tr
                        key={`row-${idx}`}
                        className="hover:bg-slate-50 transition-colors even:bg-slate-50/40"
                      >
                        <td className="py-1.5 px-3 font-sans font-bold text-slate-900 border-r border-slate-300 truncate max-w-[200px]" title={label}>
                          {label}
                        </td>
                        {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
                          const val = row.mois[m] || 0
                          const cellNeg = val < 0
                          return (
                            <td
                              key={`cell-${m}`}
                              className={`py-1.5 px-1.5 text-right border-r border-slate-200 ${
                                cellNeg ? 'text-rose-700 font-bold' : 'text-slate-800'
                              } ${val === 0 ? 'text-slate-300' : ''}`}
                            >
                              {val !== 0 ? formatNumber(val, isCurrency) : '-'}
                            </td>
                          )
                        })}
                        <td
                          className={`py-1.5 px-3 text-right font-black bg-emerald-50/50 ${
                            isNeg ? 'text-rose-700' : 'text-slate-950'
                          }`}
                        >
                          {formatNumber(row.totalAnnuel, isCurrency)}{' '}
                          {isCurrency ? 'DH' : ''}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100 font-bold border-t-2 border-slate-900 text-slate-950 font-mono text-xs">
                    <td className="py-2.5 px-3 font-sans font-black text-right uppercase border-r border-slate-300">
                      TOTAL GÉNÉRAL :
                    </td>
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
                      const tot = summaryData.totauxMois[m] || 0
                      return (
                        <td
                          key={`foot-${m}`}
                          className="py-2.5 px-1.5 text-right font-black border-r border-slate-300 text-slate-950"
                        >
                          {formatNumber(tot, isCurrency)}
                        </td>
                      )
                    })}
                    <td className="py-2.5 px-3 text-right font-black bg-emerald-200 text-emerald-950 text-sm">
                      {formatNumber(summaryData.totalGeneral, isCurrency)}{' '}
                      {isCurrency ? 'DH' : ''}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Note d'Information en Bas de Page */}
            <div className="mt-4 flex flex-wrap justify-between items-center text-xs text-slate-700 font-bold border-t border-slate-200 pt-2">
              <div>
                N.B : Les Qtes du Lait, U.H.T et Lben sont comptabilisées en Litres selon le référentiel usine.
              </div>
              <div className="font-mono text-emerald-800">
                Moyenne Mensuelle Globale : {formatNumber(summaryData.moyenneGenerale, isCurrency)} {summaryData.unite} / mois
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
