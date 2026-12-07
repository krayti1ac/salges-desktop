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
  Truck,
  Info,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import {
  loadT80FromStorage,
  executeE80ReportQuery,
  getNbJoursMois,
  type T80ObjectifTourneeRecord,
  type E80ReportData,
} from '@/lib/msAccessObjectifTourneeEngine'
import { T05_TOURNEES_CATALOG } from '@/lib/msAccessCommandesTourneesEngine'
import { getTourneesFromAgencies } from '@/lib/user-agencies'
import { useLiveAgencies } from '@/lib/use-live-master-data'

export interface F80EditionObjectifTourneeDialogProps {
  initialAnnee?: number
  initialMoisNum?: number
  initialCodeTournee?: string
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
  { num: 8, label: 'Août' },
  { num: 9, label: 'Septembre' },
  { num: 10, label: 'Octobre' },
  { num: 11, label: 'Novembre' },
  { num: 12, label: 'Décembre' },
]

const accessRaisedBtnStyle: React.CSSProperties = {
  backgroundColor: '#f4f3ee',
  backgroundImage: 'linear-gradient(180deg, #ffffff 0%, #ece9d8 100%)',
  border: '1px solid #7c7c7c',
  borderRadius: '3px',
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
  fontFamily: 'Tahoma, Arial, sans-serif',
}

export function F80EditionObjectifTourneeDialog({
  initialAnnee = 2026,
  initialMoisNum = 1, // Janvier par défaut
  initialCodeTournee = 'N1001',
  onClose,
}: F80EditionObjectifTourneeDialogProps) {
  // 1. Paramètres du Formulaire [F80 Objectif Tournée]
  const [annee, setAnnee] = useState<number>(initialAnnee)
  const [moisNum, setMoisNum] = useState<number>(initialMoisNum)
  const [codeTournee, setCodeTournee] = useState<string>(initialCodeTournee)

  // 2. Mode d'affichage ('dialog' = saisie des paramètres, 'preview' = état imprimable E80)
  const [viewMode, setViewMode] = useState<'dialog' | 'preview'>('dialog')

  // 3. Données des enregistrements T80
  const [records, setRecords] = useState<T80ObjectifTourneeRecord[]>([])

  // 4. Date d'édition du jour pour l'en-tête
  const [dateEdition, setDateEdition] = useState<string>('')
  const liveAgencies = useLiveAgencies()
  const tourneesOptions = useMemo(() => {
    const byCode = new Map<string, { codeTournee: string; tournee: string }>()
    const live = getTourneesFromAgencies()
    const source = live.length > 0 ? live : T05_TOURNEES_CATALOG
    source.forEach((t) => {
      if (!byCode.has(t.codeTournee)) {
        byCode.set(t.codeTournee, { codeTournee: t.codeTournee, tournee: t.tournee })
      }
    })
    return Array.from(byCode.values())
  }, [liveAgencies])

  useEffect(() => {
    const loaded = loadT80FromStorage()
    setRecords(loaded)

    const now = new Date()
    const dd = String(now.getDate()).padStart(2, '0')
    const mm = String(now.getMonth() + 1).padStart(2, '0')
    const yyyy = now.getFullYear()
    setDateEdition(`${dd}/${mm}/${yyyy}`)

    // Si une tournée existe dans les enregistrements, la sélectionner par défaut
    if (loaded.length > 0 && !initialCodeTournee) {
      setCodeTournee(loaded[0].entete.CodeTournee)
    }
  }, [initialCodeTournee])

  // Calcul exact du nombre de jours du mois selon le code VBA Access :
  // Nbjourmois = [Zmois].Column(2)
  // If [Zmois] = 2 Then
  //   X = Int(AA / 4)
  //   If (X * 4) <> AA Then Nbjourmois = 28 Else Nbjourmois = 29
  // End If
  const nbJourMois = useMemo(() => {
    return getNbJoursMois(annee, moisNum)
  }, [annee, moisNum])

  const zanneeMois = useMemo(() => {
    return `${annee}${String(moisNum).padStart(2, '0')}`
  }, [annee, moisNum])

  // Rapport calculé via la requête officielle MS Access
  const reportData: E80ReportData = useMemo(() => {
    return executeE80ReportQuery(records, annee, moisNum, codeTournee)
  }, [records, annee, moisNum, codeTournee])

  // ============================================================================
  // ÉVÉNEMENT : Ouverture du rapport pour impression
  // ============================================================================
  const handleImprimer = () => {
    if (!annee || isNaN(annee) || annee < 2002) {
      toast.error("Année Invalide......!' (Doit être >= 2002)")
      return
    }

    if (!moisNum || isNaN(moisNum) || moisNum < 1 || moisNum > 12) {
      toast.error("Mois Invalide......!'")
      return
    }

    if (!codeTournee) {
      toast.error("Agence Invalide......!'")
      return
    }

    if (reportData.lignes.length === 0) {
      toast.warning(
        `Aucun détail d'objectif trouvé pour l'agence ${codeTournee} au mois ${zanneeMois}. Le rapport sera affiché avec les données d'initialisation.`
      )
    }

    setViewMode('preview')
  }

  // Export vers Excel
  const handleExportExcel = () => {
    if (reportData.lignes.length === 0) {
      toast.info('Aucune donnée à exporter.')
      return
    }

    const rows = reportData.lignes.map((l) => ({
      Gamme: l.Famille,
      'Code Famille': l.CodeFamille,
      'Qté M/J': l.QteObj,
      'Qté Cumul': l.CQteObj,
      'Prix Vente M/J (DH)': l.ValeurObjVte,
      'Prix Vente Cumul (DH)': l.CValeurObjVte,
      'Prix Achat M/J (DH)': l.ValeurObjAchat,
      'Prix Achat Cumul (DH)': l.CValeurObjAchat,
    }))

    // Ligne de totaux
    rows.push({
      Gamme: 'TOTAL VALEUR',
      'Code Famille': '---',
      'Qté M/J': reportData.totalQteObjMJ,
      'Qté Cumul': reportData.totalCQteObj,
      'Prix Vente M/J (DH)': reportData.totalValeurObjVteMJ,
      'Prix Vente Cumul (DH)': reportData.totalCValeurObjVte,
      'Prix Achat M/J (DH)': reportData.totalValeurObjAchatMJ,
      'Prix Achat Cumul (DH)': reportData.totalCValeurObjAchat,
    })

    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, `E80_${reportData.codeTournee}`)
    XLSX.writeFile(wb, `E80_Objectif_Agence_${reportData.codeTournee}_${reportData.zanneeMois}.xlsx`)
    toast.success('Rapport exporté avec succès vers Excel')
  }

  const handlePrint = () => {
    window.print()
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 animate-in fade-in duration-150 select-none font-sans">
      {/* ========================================================================= */}
      {/* VUE 1 : FORMULAIRE DE DIALOGUE MS ACCESS [F80 Objectif Tournée] (Capture 1)*/}
      {/* ========================================================================= */}
      {viewMode === 'dialog' ? (
        <div className="bg-[#ece9d8] border-2 border-slate-700 rounded-sm shadow-2xl w-full max-w-lg flex flex-col overflow-hidden text-black font-sans">
          {/* Barre de titre Windows Classic */}
          <div className="bg-gradient-to-r from-[#000080] to-[#1084d0] text-white px-3 py-1 flex items-center justify-between border-b border-black text-xs font-bold">
            <div className="flex items-center gap-1.5">
              <span className="font-mono">🗂️</span>
              <span>Édition Objectif Agence</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="bg-[#d4d0c8] text-black hover:bg-red-600 hover:text-white px-1.5 py-0.5 rounded-2xs border border-t-white border-l-white border-b-black border-r-black font-bold cursor-pointer text-[10px]"
            >
              ✕
            </button>
          </div>

          {/* Bandeau Bleu Royal "Edition Objectif Tournée" */}
          <div className="bg-[#0000ff] text-white py-2 text-center border-b border-black shadow-xs">
            <h2 className="text-base font-bold tracking-wide" style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}>
              Edition Objectif Agence
            </h2>
          </div>

          {/* Corps du Formulaire */}
          <div className="p-4 flex flex-col gap-4">
            <div className="grid grid-cols-12 gap-3 items-center">
              {/* Colonne gauche : Champs Année, Mois, Tournée */}
              <div className="col-span-8 flex flex-col gap-3">
                {/* Champ Année */}
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-[#800000] w-20 text-right" htmlFor="f80_aa">
                    Année:
                  </label>
                  <input
                    id="f80_aa"
                    type="number"
                    value={annee}
                    onChange={(e) => setAnnee(parseInt(e.target.value) || 2026)}
                    style={{ ...sunkenInputStyle, height: '24px', backgroundColor: '#ffffff', width: '90px' }}
                    className="px-2 text-xs font-bold font-mono text-black text-center"
                  />
                </div>

                {/* Champ Mois */}
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-[#800000] w-20 text-right" htmlFor="f80_zmois">
                    Mois:
                  </label>
                  <select
                    id="f80_zmois"
                    value={moisNum}
                    onChange={(e) => setMoisNum(parseInt(e.target.value) || 1)}
                    style={{ ...sunkenInputStyle, height: '24px', backgroundColor: '#ffffff', width: '150px' }}
                    className="px-1.5 text-xs font-semibold text-black cursor-pointer"
                  >
                    {MONTHS_LIST.map((m) => (
                      <option key={m.num} value={m.num}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Champ Tournée */}
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-[#800000] w-20 text-right" htmlFor="f80_codetournee">
                    Agence:
                  </label>
                  <select
                    id="f80_codetournee"
                    value={codeTournee}
                    onChange={(e) => setCodeTournee(e.target.value)}
                    style={{ ...sunkenInputStyle, height: '24px', backgroundColor: '#ffffff', width: '190px' }}
                    className="px-1.5 text-xs font-bold text-black cursor-pointer"
                  >
                    {tourneesOptions.map((t) => (
                      <option key={t.codeTournee} value={t.codeTournee}>
                        {t.codeTournee} - {t.tournee}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Colonne droite : Boutons Imprimer & Fermer */}
              <div className="col-span-4 flex flex-col gap-2 items-center justify-center">
                <button
                  type="button"
                  onClick={handleImprimer}
                  style={{
                    ...accessRaisedBtnStyle,
                    minWidth: '110px',
                    minHeight: '28px',
                  }}
                  className="px-4 py-1 text-xs font-bold text-black hover:bg-white active:translate-y-px cursor-pointer flex items-center justify-center gap-1.5 border border-[#555] shadow-xs whitespace-nowrap"
                >
                  <Printer className="h-4 w-4 text-black shrink-0" />
                  <span>Imprimer</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  style={{
                    ...accessRaisedBtnStyle,
                    minWidth: '100px',
                    minHeight: '28px',
                  }}
                  className="px-4 py-1 text-xs font-bold text-black hover:bg-white active:translate-y-px cursor-pointer flex items-center justify-center gap-1 border border-[#555] shadow-xs"
                >
                  Fermer
                </button>
              </div>
            </div>

            {/* Pied du formulaire : NB Jour Mois */}
            <div className="pt-2 border-t border-slate-300 flex items-center gap-2">
              <span className="text-xs font-bold text-[#800000]">
                NB Jour Mois :
              </span>
              <span className="text-xs font-bold font-mono text-black border-b border-black px-2 pb-0.5">
                {nbJourMois}
              </span>
              <span className="text-[11px] text-slate-500 ml-auto">
                Période : <span className="font-mono font-bold text-slate-800">{zanneeMois}</span>
              </span>
            </div>
          </div>
        </div>
      ) : (
        /* ========================================================================= */
        /* VUE 2 : RAPPORT OFFICIEL MS ACCESS [E80 Edition Objectif Tournée] (Capture 2) */
        /* ========================================================================= */
        <div className="bg-white border-2 border-slate-700 rounded-sm shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden text-black font-sans">
          {/* Barre d'actions supérieure */}
          <div className="bg-[#ece9d8] border-b border-slate-400 p-2 flex items-center justify-between text-xs print:hidden">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode('dialog')}
                style={accessRaisedBtnStyle}
                className="px-3 py-1 font-bold flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-blue-800" />
                <span>Paramètres</span>
              </button>
              <span className="font-bold text-slate-700">
                Aperçu état : Édition Objectif Agence
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportExcel}
                style={accessRaisedBtnStyle}
                className="px-3 py-1 font-bold flex items-center gap-1 cursor-pointer"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                <span>Excel</span>
              </button>

              <button
                type="button"
                onClick={handlePrint}
                style={accessRaisedBtnStyle}
                className="px-3 py-1 font-bold flex items-center gap-1 cursor-pointer text-blue-900"
              >
                <Printer className="h-3.5 w-3.5 text-blue-700" />
                <span>Imprimer A4</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="bg-red-600 hover:bg-red-700 text-white font-bold px-3 py-1 rounded text-xs cursor-pointer shadow-xs"
              >
                Fermer ✕
              </button>
            </div>
          </div>

          {/* Feuille A4 Imprimable (Exacte Reproduction Capture 2) */}
          <div className="p-6 overflow-y-auto flex-1 bg-white flex flex-col gap-4 text-black font-sans print:p-0">
            {/* 1. Header officiel */}
            <div className="flex items-start justify-between text-xs pb-1 border-b border-transparent">
              <div className="font-bold text-sm text-slate-900">
                Dépositaire Danone Nador
              </div>
              <div className="text-xs text-slate-700 font-medium">
                Édité le : <span className="font-mono font-bold">{dateEdition}</span>
              </div>
            </div>

            {/* 2. Titre et Nom de la Tournée */}
            <div className="text-center my-2">
              <h1 className="text-xl md:text-2xl font-black text-black tracking-wide">
                Objectif Agence &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;{' '}
                <span className="text-blue-950 underline decoration-2 underline-offset-4">
                  {reportData.tourneeNom.toUpperCase()}
                </span>
              </h1>
            </div>

            {/* 3. Mois */}
            <div className="text-xs font-bold text-slate-800 flex items-center gap-2">
              <span>Mois :</span>
              <span className="font-mono text-sm font-black text-slate-900">{reportData.moisNom}</span>
              <span className="text-slate-500 font-normal">
                ({reportData.nbJourMois} jours dans le mois)
              </span>
            </div>

            {/* 4. Tableau Officiel E80 */}
            <div className="border-t-2 border-b-2 border-black">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  {/* Niveau 1 des En-têtes */}
                  <tr className="border-b border-black">
                    <th
                      rowSpan={2}
                      className="px-2 py-1.5 font-bold text-slate-900 align-middle border-r border-slate-300 w-1/4"
                    >
                      <div className="border border-slate-400 px-2 py-0.5 inline-block rounded-2xs bg-slate-50">
                        Gamme
                      </div>
                    </th>
                    <th
                      colSpan={2}
                      className="px-2 py-1 font-bold text-center border-r border-slate-300"
                    >
                      <div className="border border-slate-400 px-2 py-0.5 inline-block rounded-2xs bg-slate-50">
                        Objectif Quantité
                      </div>
                    </th>
                    <th
                      colSpan={2}
                      className="px-2 py-1 font-bold text-center border-r border-slate-300"
                    >
                      <div className="border border-slate-400 px-2 py-0.5 inline-block rounded-2xs bg-slate-50">
                        Valeur objectif (Prix de vente)
                      </div>
                    </th>
                    <th colSpan={2} className="px-2 py-1 font-bold text-center">
                      <div className="border border-slate-400 px-2 py-0.5 inline-block rounded-2xs bg-slate-50">
                        Valeur objectif (Prix d'achat)
                      </div>
                    </th>
                  </tr>

                  {/* Niveau 2 des En-têtes : M/J et Cumul */}
                  <tr className="border-b border-black text-[11px] font-bold text-slate-800">
                    <th className="px-2 py-1 text-right border-r border-slate-200">M/J</th>
                    <th className="px-2 py-1 text-right border-r border-slate-300">Cumul</th>
                    <th className="px-2 py-1 text-right border-r border-slate-200">M/J</th>
                    <th className="px-2 py-1 text-right border-r border-slate-300">Cumul</th>
                    <th className="px-2 py-1 text-right border-r border-slate-200">M/J</th>
                    <th className="px-2 py-1 text-right">Cumul</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-200">
                  {reportData.lignes.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-8 text-slate-500 italic text-xs">
                        Aucun objectif défini pour cette agence ({reportData.codeTournee}) sur la période {reportData.zanneeMois}.
                      </td>
                    </tr>
                  ) : (
                    reportData.lignes.map((ligne, idx) => (
                      <tr
                        key={ligne.CodeFamille || idx}
                        className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50'}
                      >
                        <td className="px-2 py-1 font-medium text-slate-900 border-r border-slate-200 truncate">
                          <span className="font-mono text-[10px] text-slate-400 mr-1.5">
                            [{ligne.CodeFamille}]
                          </span>
                          {ligne.Famille}
                        </td>
                        <td className="px-2 py-1 text-right font-mono text-blue-900 border-r border-slate-200">
                          {ligne.QteObj}
                        </td>
                        <td className="px-2 py-1 text-right font-mono font-bold text-blue-950 border-r border-slate-300">
                          {ligne.CQteObj}
                        </td>
                        <td className="px-2 py-1 text-right font-mono text-emerald-800 border-r border-slate-200">
                          {formatAmount(ligne.ValeurObjVte)}
                        </td>
                        <td className="px-2 py-1 text-right font-mono font-bold text-emerald-950 border-r border-slate-300">
                          {formatAmount(ligne.CValeurObjVte)}
                        </td>
                        <td className="px-2 py-1 text-right font-mono text-slate-700 border-r border-slate-200">
                          {formatAmount(ligne.ValeurObjAchat)}
                        </td>
                        <td className="px-2 py-1 text-right font-mono font-bold text-slate-900">
                          {formatAmount(ligne.CValeurObjAchat)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>

                {/* 5. Footer officiel avec Total Valeur (Correction du bug #Erreur de MS Access !) */}
                <tfoot>
                  <tr className="border-t-2 border-black font-bold text-xs bg-[#f4f4f4]">
                    <td className="px-2 py-2 text-right text-black uppercase tracking-wide border-r border-slate-300">
                      Total Valeur :
                    </td>
                    <td className="px-2 py-2 text-right font-mono font-bold text-blue-900 border-r border-slate-200">
                      {reportData.totalQteObjMJ}
                    </td>
                    <td className="px-2 py-2 text-right font-mono font-extrabold text-blue-950 border-r border-slate-300">
                      {reportData.totalCQteObj}
                    </td>
                    <td className="px-2 py-2 text-right font-mono font-bold text-emerald-800 border-r border-slate-200">
                      {formatAmount(reportData.totalValeurObjVteMJ)} DH
                    </td>
                    <td className="px-2 py-2 text-right font-mono font-extrabold text-emerald-950 border-r border-slate-300">
                      {formatAmount(reportData.totalCValeurObjVte)} DH
                    </td>
                    <td className="px-2 py-2 text-right font-mono font-bold text-slate-700 border-r border-slate-200">
                      {formatAmount(reportData.totalValeurObjAchatMJ)} DH
                    </td>
                    <td className="px-2 py-2 text-right font-mono font-extrabold text-slate-950">
                      {formatAmount(reportData.totalCValeurObjAchat)} DH
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Note en bas de page officielle */}
            <div className="pt-2 text-[10px] text-slate-500 flex justify-between items-center">
              <span>Édition générée depuis SALGES DESKTOP - Module Objectifs Agences</span>
              <span>Agence : {reportData.codeTournee} - {reportData.tourneeNom}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

