'use client'

import React, { useState, useMemo, useEffect, useRef } from 'react'
import {
  Printer,
  FileSpreadsheet,
  Calendar,
  Layers,
  Target,
  ShoppingCart,
  Percent,
  CheckCircle2,
  AlertTriangle,
  ArrowRightLeft,
  Truck,
  RotateCcw,
  Check,
  X,
  Lock,
  Unlock,
  ChevronFirst,
  ChevronLast,
  ChevronRight,
  ChevronLeft,
  Eye,
  Info,
  Calculator,
  Search,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import {
  T81ContributionTournee,
  T80ObjectifTourneeRecord,
  T80ObjectifTourneeEntete,
  T80ObjectifTourneeDetail,
  loadT81FromStorage,
  saveT81ToStorage,
  loadT80FromStorage,
  executeR81DeleteTempQuery,
  executeR81CalculContributionQuery,
  executeR81GenerationObjectifQuery,
  resolveFamilleLabel,
  resolveTourneeLabel,
} from '@/lib/msAccessObjectifTourneeEngine'
import { loadObjectifsAgenceFromStorage } from '@/lib/msAccessObjectifAgenceEngine'

export interface F81GenerationObjectifTourneeFormProps {
  onClose?: () => void
  initialAnneeVente?: number
  initialMoisVente?: number
  initialAnneeObj?: number
  initialMoisObj?: number
}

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

const MONTH_OPTIONS = [
  { val: 1, label: 'Janvier' },
  { val: 2, label: 'Février' },
  { val: 3, label: 'Mars' },
  { val: 4, label: 'Avril' },
  { val: 5, label: 'Mai' },
  { val: 6, label: 'Juin' },
  { val: 7, label: 'Juillet' },
  { val: 8, label: 'Août' },
  { val: 9, label: 'Septembre' },
  { val: 10, label: 'Octobre' },
  { val: 11, label: 'Novembre' },
  { val: 12, label: 'Décembre' },
]

export function F81GenerationObjectifTourneeForm({
  onClose,
  initialAnneeVente = 2025,
  initialMoisVente = 1,
  initialAnneeObj = 2026,
  initialMoisObj = 1,
}: F81GenerationObjectifTourneeFormProps) {
  // 1. Paramètres Vente (Gauche)
  const [anneeVente, setAnneeVente] = useState<number>(initialAnneeVente)
  const [moisVente, setMoisVente] = useState<number>(initialMoisVente)

  // 2. Paramètres Objectif à Générer (Droite)
  const [anneeObj, setAnneeObj] = useState<number>(initialAnneeObj)
  const [moisObj, setMoisObj] = useState<number>(initialMoisObj)

  // 3. Données de contribution [T81-Contribution tournée]
  const [t81List, setT81List] = useState<T81ContributionTournee[]>([])
  const [selectedRowIndex, setSelectedRowIndex] = useState<number>(0)

  // 4. Données des objectifs générés [T80]
  const [t80Records, setT80Records] = useState<T80ObjectifTourneeRecord[]>([])
  const [showT80Modal, setShowT80Modal] = useState<boolean>(false)
  const [activeTourneeTab, setActiveTourneeTab] = useState<string>('')

  // 5. Filtre de recherche dans le sous-formulaire
  const [searchTerm, setSearchTerm] = useState<string>('')

  // 6. Style d'affichage (Access Classic vs Modern Tailwind)
  const [viewStyle, setViewStyle] = useState<'classic' | 'modern'>('classic')

  // Initialisation au chargement (Form_Open)
  useEffect(() => {
    // Dans Access : Form_Open exécute R81 (delete temp) ou charge les données existantes
    const stored = loadT81FromStorage()
    setT81List(stored)

    const storedT80 = loadT80FromStorage()
    setT80Records(storedT80)
    if (storedT80.length > 0) {
      setActiveTourneeTab(storedT80[0].entete.CodeTournee)
    }
  }, [])

  // Calcul du code période ZanneeMois et ZanneeMoiso
  const zanneeMois = useMemo(() => {
    return `${anneeVente}${String(moisVente).padStart(2, '0')}`
  }, [anneeVente, moisVente])

  const zanneeMoiso = useMemo(() => {
    return `${anneeObj}${String(moisObj).padStart(2, '0')}`
  }, [anneeObj, moisObj])

  // Lignes filtrées du sous-formulaire
  const displayedT81 = useMemo(() => {
    if (!searchTerm.trim()) return t81List
    const term = searchTerm.toLowerCase()
    return t81List.filter(
      (item) =>
        item.CodeTournee.toLowerCase().includes(term) ||
        item.TourneeNom.toLowerCase().includes(term) ||
        item.CodeFamille.toLowerCase().includes(term) ||
        item.Famille.toLowerCase().includes(term)
    )
  }, [t81List, searchTerm])

  // ============================================================================
  // ÉVÉNEMENT 1 : Calcul_Cont_Click
  // ============================================================================
  const handleCalculContribution = () => {
    if (!anneeVente || isNaN(anneeVente)) {
      toast.error('Année Invalide......!')
      return
    }

    if (!moisVente || isNaN(moisVente) || moisVente < 1 || moisVente > 12) {
      toast.error('Mois Invalide......!')
      return
    }

    // Exécution de la requête de contribution R81
    const result = executeR81CalculContributionQuery(anneeVente, moisVente)

    if (!result.success || result.count === 0) {
      toast.error('Aucune Vente Trouvée......il faut choisir la bonne période...!')
      setT81List([])
      return
    }

    setT81List(result.data)
    setSelectedRowIndex(0)
    toast.success(`Contribution calculée avec succès : ${result.count} lignes trouvées pour ${zanneeMois}`)
  }

  // ============================================================================
  // ÉVÉNEMENT 2 : Gen_Obj_Click
  // ============================================================================
  const handleGenerationObjectif = () => {
    if (!anneeObj || isNaN(anneeObj)) {
      toast.error('Année Invalide......!')
      return
    }

    if (!moisObj || isNaN(moisObj) || moisObj < 1 || moisObj > 12) {
      toast.error('Mois Invalide......!')
      return
    }

    if (!t81List || t81List.length === 0) {
      toast.error("La génération des Objectifs est Impossible ......il faut d'abord calculer la contribution...!")
      return
    }

    const result = executeR81GenerationObjectifQuery(anneeObj, moisObj, t81List)

    if (!result.success) {
      toast.error(result.error || 'Erreur lors de la génération des objectifs')
      return
    }

    setT80Records(result.t80Records)
    if (result.t80Records.length > 0) {
      setActiveTourneeTab(result.t80Records[0].entete.CodeTournee)
    }

    toast.success(`Génération objectifs agences terminée avec succès ... (${result.totalTournees} agences, ${result.recordsGenerated} lignes créées)`)
    setShowT80Modal(true)
  }

  // ============================================================================
  // ÉVÉNEMENT 3 : Export Excel
  // ============================================================================
  const handleExportExcel = () => {
    if (t81List.length === 0) {
      toast.info('Aucune donnée de contribution à exporter')
      return
    }

    const rows = t81List.map((item) => ({
      'Code Agence': item.CodeTournee,
      'Agence': item.TourneeNom,
      'Code Famille': item.CodeFamille,
      'Famille': item.Famille,
      'Vente Agence': item.VnetTournee || 0,
      'Vente Globale': item.VnetAgence || 0,
      'Contribution (%)': item.contrib,
    }))

    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Contribution_Agences')
    XLSX.writeFile(wb, `T81_Contributions_Agences_${zanneeMois}.xlsx`)
    toast.success('Fichier Excel exporté avec succès')
  }

  // Export des objectifs générés T80
  const handleExportT80Excel = () => {
    if (t80Records.length === 0) {
      toast.info('Aucun objectif agence à exporter')
      return
    }

    const rows: any[] = []
    t80Records.forEach((rec) => {
      rec.details.forEach((d) => {
        rows.push({
          Mois: d.Mois,
          'Code Agence': d.CodeTournee,
          'Agence': rec.entete.TourneeNom,
          'Code Famille': d.CodeFamille,
          'Famille': d.Famille,
          'Qté Objectif': d.QteObj,
          'Valeur Obj Vente (DH)': d.ValeurObjVte,
          'Valeur Obj Achat (DH)': d.ValeurObjAchat,
        })
      })
    })

    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Objectifs_Agences_T80')
    XLSX.writeFile(wb, `T80_Objectifs_Agences_${zanneeMoiso}.xlsx`)
    toast.success('Fichier Excel des Objectifs Agences exporté')
  }

  return (
    <div className="w-full h-full flex flex-col font-sans select-none bg-[#c0c0c0] text-black">
      {/* ========================================================================= */}
      {/* 1. BANDEAU SUPÉRIEUR BLEU ROYAL MS ACCESS OFFICIEL                       */}
      {/* ========================================================================= */}
      <div className="bg-[#0000ff] text-white px-4 py-2 flex items-center justify-between shadow-xs border-b-2 border-black">
        <div className="flex items-center gap-3">
          <Truck className="h-5 w-5 text-white" />
          <h1 className="text-base md:text-lg font-bold tracking-wide" style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}>
            Génération de l'Objectif des Agences
          </h1>
          <span className="text-[11px] bg-blue-800/80 px-2 py-0.5 rounded border border-blue-400 font-mono">
            Génération Automatique
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Switch de vue */}
          <button
            type="button"
            onClick={() => setViewStyle(viewStyle === 'classic' ? 'modern' : 'classic')}
            className="text-[11px] bg-white text-blue-900 font-bold px-2 py-1 rounded cursor-pointer hover:bg-blue-50 transition"
          >
            {viewStyle === 'classic' ? '✨ Style Moderne' : '🏛️ Mode Desktop Classique'}
          </button>

          {/* Bouton Voir Objectifs Générés */}
          {t80Records.length > 0 && (
            <button
              type="button"
              onClick={() => setShowT80Modal(true)}
              className="text-[11px] bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-2.5 py-1 rounded cursor-pointer flex items-center gap-1 shadow-xs"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Voir Objectifs Générés ({t80Records.length})</span>
            </button>
          )}

          {/* Bouton Fermer */}
          <button
            type="button"
            onClick={onClose}
            className="text-xs bg-red-600 hover:bg-red-700 text-white font-bold px-2.5 py-1 rounded cursor-pointer transition shadow-xs"
          >
            Fermer ✕
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. CORPS PRINCIPAL DE L'ÉCRAN                                            */}
      {/* ========================================================================= */}
      <div className="flex-1 p-3 overflow-auto flex flex-col gap-3">
        {/* Barre d'outils et bouton Fermer centralisé comme sur la capture */}
        <div className="flex items-center justify-between bg-[#ece9d8] p-2 border border-[#808080] rounded-xs shadow-2xs">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-slate-800">
              Agence : <span className="text-blue-800 font-extrabold">01 - NADOR PRINCIPALE</span>
            </span>
            <span className="text-slate-400">|</span>
            <span className="text-xs font-semibold text-slate-600">
              Période Vente Réf : <span className="font-mono font-bold text-slate-900">{zanneeMois}</span>
            </span>
            <span className="text-slate-400">|</span>
            <span className="text-xs font-semibold text-slate-600">
              Période Cible Obj : <span className="font-mono font-bold text-emerald-800">{zanneeMoiso}</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={t81List.length === 0}
              style={accessRaisedBtnStyle}
              className="px-3 py-1 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
              <span>Exporter Contributions</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              style={{
                ...accessRaisedBtnStyle,
                minWidth: '90px',
                textAlign: 'center',
              }}
              className="px-4 py-1.5 text-xs font-bold text-black cursor-pointer hover:bg-white active:translate-y-px"
            >
              Fermer
            </button>
          </div>
        </div>

        {/* Panneaux Gauche et Droit (Disposition exacte Capture Access) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 items-start">
          {/* ===================================================================== */}
          {/* PANNEAU GAUCHE : Période Vente pour Calculer la contribution          */}
          {/* ===================================================================== */}
          <div className="lg:col-span-7 flex flex-col gap-2.5">
            {/* Header section rouge sombre */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#800000] tracking-wide" style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}>
                Période de Vente pour Calculer la contribution:
              </h2>
            </div>

            {/* Champs Année & Mois + Bouton Calculer */}
            <div className="bg-[#ece9d8] p-2.5 border border-[#808080] rounded-xs shadow-2xs flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <label className="text-xs font-bold text-black" htmlFor="f81_aa">
                  Année:
                </label>
                <input
                  id="f81_aa"
                  type="number"
                  value={anneeVente}
                  onChange={(e) => setAnneeVente(parseInt(e.target.value) || 2025)}
                  style={{ ...sunkenInputStyle, width: '70px', height: '24px', backgroundColor: '#ffffff' }}
                  className="px-1 text-xs font-bold text-black text-center"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <label className="text-xs font-bold text-black" htmlFor="f81_zmois">
                  Mois:
                </label>
                <select
                  id="f81_zmois"
                  value={moisVente}
                  onChange={(e) => setMoisVente(parseInt(e.target.value) || 1)}
                  style={{ ...sunkenInputStyle, height: '24px', backgroundColor: '#ffffff', minWidth: '110px' }}
                  className="px-1.5 text-xs font-semibold text-black cursor-pointer"
                >
                  {MONTH_OPTIONS.map((m) => (
                    <option key={m.val} value={m.val}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Bouton "Calcul Contribution des tournée" */}
              <button
                type="button"
                onClick={handleCalculContribution}
                style={{
                  ...accessRaisedBtnStyle,
                  minHeight: '26px',
                }}
                className="px-3 py-1 text-xs font-bold text-black hover:bg-white active:translate-y-px cursor-pointer flex items-center gap-1.5 border border-[#666]"
              >
                <Calculator className="h-3.5 w-3.5 text-blue-700" />
                <span>Calcul Contribution des Agences</span>
              </button>
            </div>

            {/* =================================================================== */}
            {/* SOUS-FORMULAIRE : [F81-Contribution tournée SF]                     */}
            {/* =================================================================== */}
            <div className="bg-white border-2 border-[#808080] rounded-xs shadow-inner flex flex-col flex-1 min-h-[380px] max-h-[520px]">
              {/* En-tête bleu royal du sous-formulaire */}
              <div className="bg-[#0000ff] text-white grid grid-cols-12 px-2 py-1.5 text-xs font-bold border-b border-black">
                <div className="col-span-3">Agence</div>
                <div className="col-span-3">Libellé Agence</div>
                <div className="col-span-4">Famille</div>
                <div className="col-span-2 text-right">Contribution</div>
              </div>

              {/* Barre de filtre rapide */}
              <div className="bg-[#f0f0f0] px-2 py-1 border-b border-slate-300 flex items-center justify-between text-xs">
                <div className="flex items-center gap-1">
                  <Search className="h-3 w-3 text-slate-500" />
                  <input
                    type="text"
                    placeholder="Filtrer agence ou famille..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="bg-white border border-slate-300 px-1 py-0.5 text-xs rounded-xs w-48 font-medium"
                  />
                </div>
                <span className="text-[11px] font-semibold text-slate-600">
                  {displayedT81.length} enregistrement(s)
                </span>
              </div>

              {/* Liste des lignes du sous-formulaire */}
              <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
                {displayedT81.length === 0 ? (
                  <div className="h-48 flex flex-col items-center justify-center text-slate-500 gap-2">
                    <Info className="h-7 w-7 text-slate-400" />
                    <p className="text-xs font-semibold">Aucune contribution calculée.</p>
                    <p className="text-[11px] text-slate-400">
                      Cliquez sur &quot;Calcul Contribution des Agences&quot; pour lancer le calcul.
                    </p>
                  </div>
                ) : (
                  displayedT81.map((row, idx) => {
                    const isSelected = selectedRowIndex === idx
                    return (
                      <div
                        key={`${row.CodeTournee}-${row.CodeFamille}-${idx}`}
                        onClick={() => setSelectedRowIndex(idx)}
                        className={`grid grid-cols-12 px-2 py-1 text-xs cursor-pointer items-center transition-colors ${
                          isSelected
                            ? 'bg-[#000080] text-white font-bold'
                            : idx % 2 === 0
                            ? 'bg-white hover:bg-blue-50 text-black'
                            : 'bg-[#f9f9f9] hover:bg-blue-50 text-black'
                        }`}
                      >
                        <div className="col-span-3 font-mono font-bold">{row.CodeTournee}</div>
                        <div className="col-span-3 truncate text-[11px]">{row.TourneeNom}</div>
                        <div className="col-span-4 truncate text-[11px]">
                          <span className="font-mono text-slate-500 mr-1">[{row.CodeFamille}]</span>
                          {row.Famille}
                        </div>
                        <div className="col-span-2 text-right font-mono font-bold">
                          {row.contrib.toFixed(2)} %
                        </div>
                      </div>
                    )
                  })
                )}
              </div>

              {/* Barre de navigation Access : Enr : |< < [ ] > >| * */}
              <div className="bg-[#ece9d8] border-t-2 border-[#808080] px-2 py-1 flex items-center justify-between text-xs text-black">
                <div className="flex items-center gap-1 font-sans">
                  <span className="text-xs font-bold mr-1">Enr :</span>
                  <button
                    type="button"
                    disabled={displayedT81.length === 0 || selectedRowIndex === 0}
                    onClick={() => setSelectedRowIndex(0)}
                    className="px-1.5 py-0.5 bg-[#e0dfe3] border border-[#555] text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    |◀
                  </button>
                  <button
                    type="button"
                    disabled={displayedT81.length === 0 || selectedRowIndex === 0}
                    onClick={() => setSelectedRowIndex((prev) => Math.max(0, prev - 1))}
                    className="px-1.5 py-0.5 bg-[#e0dfe3] border border-[#555] text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    ◀
                  </button>

                  <div
                    style={sunkenInputStyle}
                    className="px-2 py-0.5 bg-white text-xs font-bold min-w-[50px] text-center"
                  >
                    {displayedT81.length > 0 ? selectedRowIndex + 1 : 0}
                  </div>

                  <span className="text-xs font-bold px-1">sur {displayedT81.length}</span>

                  <button
                    type="button"
                    disabled={displayedT81.length === 0 || selectedRowIndex >= displayedT81.length - 1}
                    onClick={() => setSelectedRowIndex((prev) => Math.min(displayedT81.length - 1, prev + 1))}
                    className="px-1.5 py-0.5 bg-[#e0dfe3] border border-[#555] text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    ▶
                  </button>
                  <button
                    type="button"
                    disabled={displayedT81.length === 0 || selectedRowIndex >= displayedT81.length - 1}
                    onClick={() => setSelectedRowIndex(Math.max(0, displayedT81.length - 1))}
                    className="px-1.5 py-0.5 bg-[#e0dfe3] border border-[#555] text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    ▶|
                  </button>
                  <button
                    type="button"
                    className="px-1.5 py-0.5 bg-[#e0dfe3] border border-[#555] text-xs font-bold text-amber-700 cursor-pointer"
                    title="Nouveau"
                  >
                    ✳
                  </button>
                </div>

                <div className="text-[11px] font-semibold text-slate-700">
                  Détails de Contribution par Agence
                </div>
              </div>
            </div>
          </div>

          {/* ===================================================================== */}
          {/* PANNEAU DROIT : Période de l'objectif A Génerer                      */}
          {/* ===================================================================== */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            {/* Box rouge sombre comme sur la capture */}
            <div className="bg-[#ece9d8] border-2 border-[#808080] p-3 rounded-xs shadow-2xs flex flex-col gap-3">
              <div className="border border-[#a0a0a0] p-2 bg-[#f7f5ed] rounded-xs">
                <h2 className="text-xs font-bold text-[#800000] tracking-wide" style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}>
                  Période de l'objectif A Génerer:
                </h2>
              </div>

              {/* Année et Mois */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-bold text-black" htmlFor="f81_aao">
                    Année:
                  </label>
                  <input
                    id="f81_aao"
                    type="number"
                    value={anneeObj}
                    onChange={(e) => setAnneeObj(parseInt(e.target.value) || 2026)}
                    style={{ ...sunkenInputStyle, height: '24px', backgroundColor: '#ffffff' }}
                    className="px-2 text-xs font-bold text-black text-center"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label className="text-xs font-bold text-black" htmlFor="f81_zmoiso">
                    Mois:
                  </label>
                  <select
                    id="f81_zmoiso"
                    value={moisObj}
                    onChange={(e) => setMoisObj(parseInt(e.target.value) || 1)}
                    style={{ ...sunkenInputStyle, height: '24px', backgroundColor: '#ffffff' }}
                    className="px-1.5 text-xs font-semibold text-black cursor-pointer"
                  >
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m.val} value={m.val}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Bouton Principal : Génération de l'objectif */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleGenerationObjectif}
                  style={{
                    ...accessRaisedBtnStyle,
                    minHeight: '34px',
                    width: '100%',
                  }}
                  className="px-4 py-2 text-xs font-bold text-black hover:bg-white active:translate-y-px cursor-pointer flex items-center justify-center gap-2 border border-[#555] shadow-sm"
                >
                  <Target className="h-4 w-4 text-emerald-700" />
                  <span>Génération de l'objectif</span>
                </button>
              </div>
            </div>

            {/* Note explicative et règles de gestion officielles */}
            <div className="bg-[#f8f9fa] border border-[#a0a0a0] p-3 rounded-xs text-xs space-y-2 text-slate-800">
              <div className="flex items-center gap-1.5 font-bold text-blue-900 border-b border-slate-300 pb-1">
                <Info className="h-4 w-4 text-blue-700" />
                <span>Règles de Calcul &amp; Répartition</span>
              </div>
              <ul className="list-disc list-inside space-y-1 text-[11px] text-slate-700">
                <li>
                  <strong className="text-black">Étape 1 :</strong> Le moteur calcule la contribution statistique de chaque
                  agence par rapport au global :
                  <span className="font-mono bg-slate-200 px-1 ml-1 rounded">contrib = (Vnet Agence / Vnet Global) × 100</span>
                </li>
                <li>
                  <strong className="text-black">Étape 2 :</strong> Remplacement des objectifs existants non validés du mois cible.
                </li>
                <li>
                  <strong className="text-black">Étape 3 :</strong> Ventilation de l'objectif Global
                  sur chaque agence au prorata de sa contribution :
                  <span className="font-mono bg-slate-200 px-1 ml-1 rounded">QteObj = QteObj Global × contrib / 100</span>
                </li>
              </ul>
            </div>

            {/* Carte de Résumé des Objectifs Tournées Générés */}
            {t80Records.length > 0 && (
              <div className="bg-emerald-50 border border-emerald-300 p-3 rounded-xs flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-900 text-xs">
                    <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                    <span>Objectifs Générés pour {zanneeMoiso}</span>
                  </div>
                  <span className="text-[11px] font-bold bg-emerald-200 text-emerald-900 px-1.5 py-0.5 rounded">
                    {t80Records.length} agences
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-white p-2 rounded border border-emerald-200">
                    <span className="text-[10px] text-slate-500 uppercase block">Total Vente MAD</span>
                    <span className="font-bold font-mono text-emerald-800">
                      {formatAmount(t80Records.reduce((s, r) => s + r.entete.TValeurObjVte, 0))} DH
                    </span>
                  </div>
                  <div className="bg-white p-2 rounded border border-emerald-200">
                    <span className="text-[10px] text-slate-500 uppercase block">Total Volume Qté</span>
                    <span className="font-bold font-mono text-blue-800">
                      {t80Records.reduce((s, r) => s + r.entete.TQteObj, 0)} U
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowT80Modal(true)}
                  className="w-full mt-1 bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs py-1.5 px-3 rounded flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Consulter et Vérifier les Détails</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. MODAL : CONSULTATION DES OBJECTIFS TOURNÉES GÉNÉRÉS [T80]               */}
      {/* ========================================================================= */}
      {showT80Modal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 animate-in fade-in duration-150">
          <div className="bg-[#ece9d8] border-2 border-slate-700 rounded-sm shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden text-black font-sans">
            {/* Modal Header */}
            <div className="bg-[#0000ff] text-white px-3 py-2 flex items-center justify-between border-b border-black">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4" />
                <h3 className="text-sm font-bold">
                  Objectifs des Agences Générés
                </h3>
                <span className="bg-blue-800 text-[10px] px-2 py-0.5 rounded border border-blue-400 font-mono">
                  Mois: {zanneeMoiso}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowT80Modal(false)}
                className="text-white hover:bg-red-600 px-2 py-0.5 rounded text-xs font-bold cursor-pointer transition"
              >
                ✕
              </button>
            </div>

            {/* Modal Subheader & Actions */}
            <div className="bg-[#f0f0f0] p-2 border-b border-slate-300 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700">Sélectionner Agence :</span>
                <select
                  value={activeTourneeTab}
                  onChange={(e) => setActiveTourneeTab(e.target.value)}
                  className="bg-white border border-slate-400 px-2 py-1 rounded text-xs font-semibold cursor-pointer"
                >
                  {t80Records.map((r) => (
                    <option key={r.entete.CodeTournee} value={r.entete.CodeTournee}>
                      {r.entete.CodeTournee} - {r.entete.TourneeNom} ({formatAmount(r.entete.TValeurObjVte)} DH)
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportT80Excel}
                  style={accessRaisedBtnStyle}
                  className="px-2.5 py-1 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                  <span>Exporter Tout vers Excel</span>
                </button>
              </div>
            </div>

            {/* Table des Détails de la Tournée Active */}
            <div className="flex-1 p-3 overflow-y-auto bg-white">
              {(() => {
                const activeRecord = t80Records.find((r) => r.entete.CodeTournee === activeTourneeTab) || t80Records[0]
                if (!activeRecord) {
                  return (
                    <div className="p-8 text-center text-slate-500 text-xs">
                      Aucun enregistrement trouvé pour cette agence.
                    </div>
                  )
                }

                return (
                  <div className="flex flex-col gap-3">
                    {/* KPI Tournée */}
                    <div className="grid grid-cols-3 gap-2 bg-[#f8f9fa] p-2 border border-slate-300 rounded text-xs">
                      <div>
                        <span className="text-slate-500 text-[11px] block">Agence :</span>
                        <span className="font-bold text-blue-900 font-mono">
                          {activeRecord.entete.CodeTournee} - {activeRecord.entete.TourneeNom}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 text-[11px] block">Total Valeur Vente :</span>
                        <span className="font-bold text-emerald-800 font-mono">
                          {formatAmount(activeRecord.entete.TValeurObjVte)} DH
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 text-[11px] block">Total Volume Qté :</span>
                        <span className="font-bold text-slate-800 font-mono">
                          {activeRecord.entete.TQteObj} unités
                        </span>
                      </div>
                    </div>

                    {/* Table des familles */}
                    <div className="border border-slate-300 rounded overflow-hidden">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-[#0000ff] text-white font-bold">
                          <tr>
                            <th className="px-2.5 py-1.5">Code Famille</th>
                            <th className="px-2.5 py-1.5">Famille</th>
                            <th className="px-2.5 py-1.5 text-right">Qté Objectif</th>
                            <th className="px-2.5 py-1.5 text-right">Valeur Vente (DH)</th>
                            <th className="px-2.5 py-1.5 text-right">Valeur Achat (DH)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {activeRecord.details.map((d, i) => (
                            <tr key={d.id || i} className={i % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                              <td className="px-2.5 py-1 font-mono font-bold text-slate-800">{d.CodeFamille}</td>
                              <td className="px-2.5 py-1 font-medium text-slate-900">{d.Famille}</td>
                              <td className="px-2.5 py-1 text-right font-mono font-bold text-blue-700">{d.QteObj}</td>
                              <td className="px-2.5 py-1 text-right font-mono font-bold text-emerald-700">
                                {formatAmount(d.ValeurObjVte)}
                              </td>
                              <td className="px-2.5 py-1 text-right font-mono text-slate-600">
                                {formatAmount(d.ValeurObjAchat)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="bg-[#f0f0f0] font-bold border-t border-slate-300">
                          <tr>
                            <td colSpan={2} className="px-2.5 py-1.5 text-slate-800">Total Agence :</td>
                            <td className="px-2.5 py-1.5 text-right font-mono text-blue-800">
                              {activeRecord.details.reduce((s, x) => s + x.QteObj, 0)}
                            </td>
                            <td className="px-2.5 py-1.5 text-right font-mono text-emerald-800">
                              {formatAmount(activeRecord.details.reduce((s, x) => s + x.ValeurObjVte, 0))} DH
                            </td>
                            <td className="px-2.5 py-1.5 text-right font-mono text-slate-700">
                              {formatAmount(activeRecord.details.reduce((s, x) => s + x.ValeurObjAchat, 0))} DH
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                )
              })()}
            </div>

            {/* Modal Footer */}
            <div className="bg-[#ece9d8] p-2 border-t border-slate-400 flex items-center justify-between text-xs">
              <span className="text-[11px] text-slate-600">
                Calculé automatiquement selon la répartition statistique des agences
              </span>
              <button
                type="button"
                onClick={() => setShowT80Modal(false)}
                style={accessRaisedBtnStyle}
                className="px-4 py-1 text-xs font-bold text-black cursor-pointer hover:bg-white"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

