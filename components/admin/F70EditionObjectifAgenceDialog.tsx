'use client'

import React, { useState, useMemo, useEffect } from 'react'
import {
  Printer,
  FileSpreadsheet,
  ArrowLeft,
  X,
  Calendar,
  Layers,
  FileText,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import {
  loadObjectifsAgenceFromStorage,
  executeE70ReportQuery,
  getNbJoursMois,
  buildZanneeMois,
  type T70ObjectifAgenceRecord,
  type E70ReportData,
} from '@/lib/msAccessObjectifAgenceEngine'

export interface F70EditionObjectifAgenceDialogProps {
  initialAnnee?: number
  initialMoisNum?: number
  onClose: () => void
}

const MONTHS_LIST = [
  { num: 1, label: 'Janvier' },
  { num: 2, label: 'Février' },
  { num: 3, label: 'Mars' },
  { num: 4, label: 'Avril' },
  { num: 5, label: 'Mai' },
  { num: 6, label: 'Juin' },
  { num: 7, label: 'Juillet' },
  { num: 8, label: 'Aout' },
  { num: 9, label: 'Septembre' },
  { num: 10, label: 'Octobre' },
  { num: 11, label: 'Novembre' },
  { num: 12, label: 'Décembre' },
]

const accessRaisedBtnStyle: React.CSSProperties = {
  backgroundColor: '#f4f3ee',
  backgroundImage: 'linear-gradient(180deg, #ffffff 0%, #ece9d8 100%)',
  border: '1px solid #7c7c7c',
  borderRadius: '4px',
  boxShadow:
    'inset 1px 1px 0px rgba(255, 255, 255, 0.95), inset -1px -1px 0px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.12)',
  fontFamily: 'Tahoma, Arial, sans-serif',
  transition: 'all 0.1s ease-in-out',
}

const sunkenInputStyle: React.CSSProperties = {
  borderTop: '2px solid #404040',
  borderLeft: '2px solid #404040',
  borderRight: '1px solid #ffffff',
  borderBottom: '1px solid #ffffff',
  boxShadow: 'inset 1px 1px 0px #808080',
}

export function F70EditionObjectifAgenceDialog({
  initialAnnee = 2026,
  initialMoisNum = 8, // Par défaut Aout comme sur la capture
  onClose,
}: F70EditionObjectifAgenceDialogProps) {
  // Paramètres du Formulaire [F70 Objectif Agence]
  const [annee, setAnnee] = useState<number>(initialAnnee)
  const [moisNum, setMoisNum] = useState<number>(initialMoisNum)
  const [viewMode, setViewMode] = useState<'dialog' | 'preview'>('dialog')
  const [records, setRecords] = useState<T70ObjectifAgenceRecord[]>([])

  // Date du jour pour l'en-tête "Editer le:"
  const [dateEdition, setDateEdition] = useState<string>('')

  useEffect(() => {
    setRecords(loadObjectifsAgenceFromStorage())
    const now = new Date()
    const dd = String(now.getDate()).padStart(2, '0')
    const mm = String(now.getMonth() + 1).padStart(2, '0')
    const yyyy = now.getFullYear()
    setDateEdition(`${dd}/${mm}/${yyyy}`)
  }, [])

  // Calcul VBA automatique de Nbjourmois :
  // Nbjourmois = [Zmois].Column(2)
  // If [Zmois] = 2 Then
  //   X = Int(AA / 4)
  //   If (X * 4) <> AA Then Nbjourmois = 28 Else Nbjourmois = 29
  // End If
  const nbJourMois = useMemo(() => {
    return getNbJoursMois(annee, moisNum)
  }, [annee, moisNum])

  const zanneeMois = useMemo(() => {
    return buildZanneeMois(annee, moisNum)
  }, [annee, moisNum])

  // Données du Rapport [E70 Edition Objectif Agence]
  const reportData: E70ReportData = useMemo(() => {
    return executeE70ReportQuery(records, annee, moisNum)
  }, [records, annee, moisNum])

  // Action : Ouverture du rapport pour impression
  const handleImprimer = () => {
    if (!annee || isNaN(annee)) {
      toast.error('Année Invalide......!')
      return
    }
    if (!moisNum || moisNum < 1 || moisNum > 12) {
      toast.error('Mois Invalide......!')
      return
    }

    if (!reportData.lignes || reportData.lignes.length === 0) {
      toast.warning(
        `Aucun objectif agence trouvé pour ${reportData.moisNom} ${annee} (${zanneeMois}). Affichage du modèle vierge.`
      )
    }

    setViewMode('preview')
  }

  // Export Excel du Rapport E70
  const handleExportExcel = () => {
    try {
      const rows = reportData.lignes.map((l) => ({
        Gamme: l.Famille,
        'Obj Qte (M/J)': l.QteObj,
        'Obj Qte (Cumul)': l.CQteObj,
        'Valeur Vente M/J (DH)': l.ValeurObjVte,
        'Valeur Vente Cumul (DH)': l.CValeurObjVte,
        'Valeur Achat M/J (DH)': l.ValeurObjAchat,
        'Valeur Achat Cumul (DH)': l.CValeurObjAchat,
      }))

      // Ligne de totalisation
      rows.push({
        Gamme: 'TOTAL VALEUR',
        'Obj Qte (M/J)': reportData.totaux.totalQteMoisJour,
        'Obj Qte (Cumul)': reportData.totaux.totalQteCumul,
        'Valeur Vente M/J (DH)': reportData.totaux.totalValVteMoisJour,
        'Valeur Vente Cumul (DH)': reportData.totaux.totalValVteCumul,
        'Valeur Achat M/J (DH)': reportData.totaux.totalValAchatMoisJour,
        'Valeur Achat Cumul (DH)': reportData.totaux.totalValAchatCumul,
      })

      const wb = XLSX.utils.book_new()
      const ws = XLSX.utils.json_to_sheet(rows)
      XLSX.utils.book_append_sheet(wb, ws, 'Objectif_Agence')
      XLSX.writeFile(
        wb,
        `Objectif_Agence_${reportData.moisNom}_${annee}.xlsx`
      )
      toast.success('Export Excel Objectif Agence réalisé avec succès.')
    } catch (err) {
      console.error('Erreur export Excel:', err)
      toast.error("Échec de l'export Excel")
    }
  }

  // Formatage des devises DH avec virgule
  const formatDH = (val: number) => {
    return (
      val.toLocaleString('fr-FR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }) + ' DH'
    )
  }

  const formatNum = (val: number) => {
    return val.toLocaleString('fr-FR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 md:p-4 overflow-y-auto">
      {/* ========================================================================= */}
      {/* VUE 1 : DIALOGUE OFFICIEL MS ACCESS [F70 Objectif Agence] (Capture 1)    */}
      {/* ========================================================================= */}
      {viewMode === 'dialog' ? (
        <div
          className="bg-[#ece9d8] border-2 border-t-white border-l-white border-r-[#707070] border-b-[#707070] shadow-2xl w-full max-w-[560px] overflow-hidden"
          style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}
        >
          {/* Barre de titre de fenêtre style Windows / Access */}
          <div className="bg-gradient-to-r from-[#000080] via-[#1030a0] to-[#000080] text-white px-2 py-1 flex items-center justify-between border-b border-black select-none">
            <div className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-blue-200" />
              <span className="font-bold text-xs">Objectifs Agence Danone</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-5 h-4 bg-[#ece9d8] hover:bg-red-500 hover:text-white border border-[#707070] rounded-[2px] text-black font-bold text-[10px] flex items-center justify-center cursor-pointer transition-colors"
            >
              ✕
            </button>
          </div>

          {/* Bandeau bleu intérieur officiel : "Edition Objectif Agence" */}
          <div className="bg-[#0000ff] text-white py-2 px-4 text-center border-b border-[#000080] shadow-xs">
            <h1 className="font-bold text-lg tracking-wide drop-shadow-xs">
              Edition Objectif Agence
            </h1>
          </div>

          {/* Corps du formulaire avec champs et boutons latéraux */}
          <div className="p-6 flex items-start justify-between gap-6">
            {/* Zone gauche : Paramètres Année, Mois et NB Jour Mois */}
            <div className="space-y-4 flex-1">
              {/* Champ Année : 2026 */}
              <div className="flex items-center gap-4">
                <label className="w-24 text-right font-bold text-sm text-[#800000]">
                  Année:
                </label>
                <input
                  type="number"
                  value={annee}
                  onChange={(e) =>
                    setAnnee(parseInt(e.target.value, 10) || 2026)
                  }
                  className="w-28 px-2 py-0.5 text-sm font-bold text-black bg-white focus:outline-none"
                  style={sunkenInputStyle}
                />
              </div>

              {/* Champ Mois : Aout (Liste déroulante) */}
              <div className="flex items-center gap-4">
                <label className="w-24 text-right font-bold text-sm text-[#800000]">
                  Mois:
                </label>
                <div className="relative w-40">
                  <select
                    value={moisNum}
                    onChange={(e) =>
                      setMoisNum(parseInt(e.target.value, 10) || 1)
                    }
                    className="w-full px-2 py-0.5 text-sm font-bold text-black bg-white focus:outline-none cursor-pointer"
                    style={sunkenInputStyle}
                  >
                    {MONTHS_LIST.map((m) => (
                      <option key={m.num} value={m.num}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Affichage NB Jour Mois : 31 */}
              <div className="flex items-center gap-4 pt-4">
                <label className="w-28 text-right font-bold text-sm text-[#800000]">
                  NB Jour Mois :
                </label>
                <div className="w-16 border-b-2 border-black pb-0.5 text-center font-bold text-sm text-black">
                  {nbJourMois}
                </div>
              </div>
            </div>

            {/* Zone droite : Boutons verticaux [Imprimer] et [Fermer] */}
            <div className="flex flex-col gap-3 min-w-[115px]">
              <button
                type="button"
                onClick={handleImprimer}
                className="w-full py-1.5 px-4 font-bold text-sm text-black cursor-pointer hover:border-slate-600 hover:brightness-105 active:translate-y-px active:shadow-inner flex items-center justify-center gap-1.5 whitespace-nowrap"
                style={accessRaisedBtnStyle}
              >
                <Printer className="w-4 h-4 text-black shrink-0" />
                <span>Imprimer</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-full py-1.5 px-4 font-bold text-sm text-black cursor-pointer hover:border-slate-600 hover:brightness-105 active:translate-y-px active:shadow-inner text-center"
                style={accessRaisedBtnStyle}
              >
                Fermer
              </button>
            </div>
          </div>

          {/* Bande inférieure décorative MS Access */}
          <div className="bg-[#0000ff] h-4 w-full border-t border-[#000080]" />
        </div>
      ) : (
        /* ========================================================================= */
        /* VUE 2 : ÉTAT OFFICIEL MS ACCESS [E70 Edition Objectif Agence] (Capture 2) */
        /* ========================================================================= */
        <div className="bg-[#7f7f7f] border-2 border-white shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
          {/* Barre d'outils de prévisualisation */}
          <div className="bg-[#ece9d8] border-b border-[#808080] p-2 flex items-center justify-between flex-wrap gap-2 print:hidden">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode('dialog')}
                className="px-3 py-1 font-bold text-xs text-black flex items-center gap-1 cursor-pointer active:translate-y-px"
                style={accessRaisedBtnStyle}
              >
                <ArrowLeft className="w-4 h-4 text-slate-700" />
                <span>Paramètres d'Édition</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-1 font-bold text-xs text-black flex items-center gap-1 cursor-pointer active:translate-y-px"
                style={accessRaisedBtnStyle}
              >
                <Printer className="w-4 h-4 text-blue-900" />
                <span>Imprimer (A4)</span>
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                className="px-3 py-1 font-bold text-xs text-green-900 flex items-center gap-1 cursor-pointer active:translate-y-px"
                style={accessRaisedBtnStyle}
              >
                <FileSpreadsheet className="w-4 h-4 text-green-700" />
                <span>Excel</span>
              </button>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-slate-700 bg-white px-2 py-0.5 border border-[#808080]">
                Mois: {reportData.moisNom} {reportData.annee} | {nbJourMois} jours
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1 font-bold text-xs text-red-800 cursor-pointer active:translate-y-px"
                style={accessRaisedBtnStyle}
              >
                ✕ Fermer
              </button>
            </div>
          </div>

          {/* Feuille de Rapport A4 Blanche Imprimable */}
          <div className="flex-1 overflow-auto p-4 md:p-8 bg-slate-300 print:bg-white print:p-0">
            <div
              className="bg-white text-black p-8 md:p-12 shadow-xl mx-auto border border-gray-400 print:border-none print:shadow-none print:p-0 max-w-[900px]"
              style={{ fontFamily: 'Arial, sans-serif' }}
            >
              {/* En-tête : Dépositaire à gauche, Date d'édition à droite */}
              <div className="flex items-start justify-between text-sm font-bold mb-4">
                <div className="text-[15px] font-bold tracking-tight">
                  Dépositaire Danone Nador
                </div>
                <div className="text-xs">
                  Editer le: {dateEdition}
                </div>
              </div>

              {/* Titre Centré Principal : Objectif Agence */}
              <div className="text-center my-6">
                <h1 className="text-2xl font-bold tracking-normal uppercase">
                  Objectif Agence
                </h1>
                <div className="text-sm font-bold mt-2 text-left">
                  Mois &nbsp; {reportData.moisNom} {reportData.annee}
                </div>
              </div>

              {/* Ligne séparatrice noire */}
              <div className="border-t-2 border-black mb-1" />

              {/* Tableau du Rapport E70 */}
              <table className="w-full border-collapse text-xs">
                <thead>
                  {/* Niveau 1 des En-têtes */}
                  <tr className="border-b border-black">
                    <th className="py-2 px-2 text-left font-bold border-r border-gray-300 w-[28%]">
                      <span className="inline-block border border-gray-500 px-2 py-0.5 bg-gray-50">
                        Gamme
                      </span>
                    </th>
                    <th
                      colSpan={2}
                      className="py-1 px-2 text-center font-bold border-r border-gray-300 w-[24%]"
                    >
                      <div className="border border-gray-500 py-0.5 px-1 bg-gray-50 mx-auto">
                        Objectif Quantité
                      </div>
                    </th>
                    <th
                      colSpan={2}
                      className="py-1 px-2 text-center font-bold border-r border-gray-300 w-[24%]"
                    >
                      <div className="border border-gray-500 py-0.5 px-1 bg-gray-50 mx-auto">
                        Valeur objectif (Prix de vente)
                      </div>
                    </th>
                    <th
                      colSpan={2}
                      className="py-1 px-2 text-center font-bold w-[24%]"
                    >
                      <div className="border border-gray-500 py-0.5 px-1 bg-gray-50 mx-auto">
                        Valeur objectif (Prix d&apos;achat)
                      </div>
                    </th>
                  </tr>

                  {/* Niveau 2 des Sous-En-têtes : M/J | Cumul */}
                  <tr className="border-b-2 border-black text-[11px] font-bold">
                    <th className="py-1 px-2 border-r border-gray-300" />
                    <th className="py-1 px-2 text-center border-r border-gray-200">
                      M/J
                    </th>
                    <th className="py-1 px-2 text-center border-r border-gray-300">
                      Cumul
                    </th>
                    <th className="py-1 px-2 text-center border-r border-gray-200">
                      M/J
                    </th>
                    <th className="py-1 px-2 text-center border-r border-gray-300">
                      Cumul
                    </th>
                    <th className="py-1 px-2 text-center border-r border-gray-200">
                      M/J
                    </th>
                    <th className="py-1 px-2 text-center">Cumul</th>
                  </tr>
                </thead>

                <tbody>
                  {reportData.lignes.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-8 text-center text-slate-500 italic font-sans"
                      >
                        Aucun objectif défini pour {reportData.moisNom}{' '}
                        {reportData.annee}.
                      </td>
                    </tr>
                  ) : (
                    reportData.lignes.map((row, idx) => (
                      <tr
                        key={row.CodeFamille + idx}
                        className="border-b border-gray-200 hover:bg-slate-50/80 font-mono text-[11px]"
                      >
                        {/* Gamme */}
                        <td className="py-1.5 px-2 font-sans font-bold text-slate-900 border-r border-gray-200 truncate">
                          {row.Famille}
                        </td>

                        {/* Quantité : M/J | Cumul */}
                        <td className="py-1.5 px-2 text-right border-r border-gray-200">
                          {formatNum(row.QteObj)}
                        </td>
                        <td className="py-1.5 px-2 text-right font-bold border-r border-gray-300 bg-gray-50/50">
                          {formatNum(row.CQteObj)}
                        </td>

                        {/* Prix de Vente : M/J | Cumul */}
                        <td className="py-1.5 px-2 text-right border-r border-gray-200">
                          {formatDH(row.ValeurObjVte)}
                        </td>
                        <td className="py-1.5 px-2 text-right font-bold border-r border-gray-300 bg-gray-50/50">
                          {formatDH(row.CValeurObjVte)}
                        </td>

                        {/* Prix d'Achat : M/J | Cumul */}
                        <td className="py-1.5 px-2 text-right border-r border-gray-200">
                          {formatDH(row.ValeurObjAchat)}
                        </td>
                        <td className="py-1.5 px-2 text-right font-bold bg-gray-50/50">
                          {formatDH(row.CValeurObjAchat)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>

                {/* Ligne des Totaux Officiels */}
                <tfoot>
                  <tr className="border-t-2 border-black font-mono text-[11px] font-bold bg-gray-50">
                    {/* Libellé Total Valeur */}
                    <td className="py-2 px-2 text-right font-sans font-bold border-r border-gray-300">
                      <div className="inline-block border border-gray-600 px-2 py-0.5 bg-white">
                        Total Valeur:
                      </div>
                    </td>

                    {/* Totaux Quantité */}
                    <td className="py-2 px-2 text-right border-r border-gray-200">
                      {formatNum(reportData.totaux.totalQteMoisJour)}
                    </td>
                    <td className="py-2 px-2 text-right border-r border-gray-300">
                      {formatNum(reportData.totaux.totalQteCumul)}
                    </td>

                    {/* Totaux Prix de Vente */}
                    <td className="py-2 px-2 text-right border-r border-gray-200 text-blue-900">
                      {formatDH(reportData.totaux.totalValVteMoisJour)}
                    </td>
                    <td className="py-2 px-2 text-right border-r border-gray-300 text-blue-900 bg-blue-50/40">
                      {formatDH(reportData.totaux.totalValVteCumul)}
                    </td>

                    {/* Totaux Prix d'Achat */}
                    <td className="py-2 px-2 text-right border-r border-gray-200 text-emerald-900">
                      {formatDH(reportData.totaux.totalValAchatMoisJour)}
                    </td>
                    <td className="py-2 px-2 text-right text-emerald-900 bg-emerald-50/40">
                      {formatDH(reportData.totaux.totalValAchatCumul)}
                    </td>
                  </tr>
                </tfoot>
              </table>

              {/* Note de pied de page */}
              <div className="mt-8 text-[10px] text-gray-500 flex justify-between border-t border-gray-300 pt-2">
                <span>
                  Source: Objectifs Agence Enregistrés &bull; Période : {reportData.zanneeMois}
                </span>
                <span>Page 1 sur 1</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default F70EditionObjectifAgenceDialog

