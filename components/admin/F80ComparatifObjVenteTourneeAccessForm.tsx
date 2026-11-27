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
  CheckSquare,
  TrendingUp,
  TrendingDown,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import {
  executeR80ComparatifObjVenteTourneeQuery,
  type F80ComparatifResult,
  type F80ComparatifRow,
} from '@/lib/msAccessObjectifTourneeEngine'
import { T05_TOURNEES_CATALOG } from '@/lib/msAccessCommandesTourneesEngine'
import { getTourneesFromAgencies } from '@/lib/user-agencies'
import { useLiveAgencies } from '@/lib/use-live-master-data'

export interface F80ComparatifObjVenteTourneeAccessFormProps {
  initialCodeTournee?: string
  initialDateDebutP1?: string // "01/11/2026"
  initialDateFinP1?: string   // "12/11/2026"
  initialDateDebutP2?: string // "01/11/2025"
  initialDateFinP2?: string   // "12/11/2025"
  initialEnMoyenneJournaliere?: boolean
  onClose?: () => void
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

export function F80ComparatifObjVenteTourneeAccessForm({
  initialCodeTournee = 'N1001',
  initialDateDebutP1 = '01/11/2026',
  initialDateFinP1 = '12/11/2026',
  initialDateDebutP2 = '01/11/2025',
  initialDateFinP2 = '12/11/2025',
  initialEnMoyenneJournaliere = false,
  onClose,
}: F80ComparatifObjVenteTourneeAccessFormProps) {
  // 1. Paramètres du formulaire [F80 Comparatif Obj / Vente Tournée]
  const [codeTournee, setCodeTournee] = useState<string>(initialCodeTournee)
  const [dateDebutP1, setDateDebutP1] = useState<string>(initialDateDebutP1)
  const [dateFinP1, setDateFinP1] = useState<string>(initialDateFinP1)
  const [dateDebutP2, setDateDebutP2] = useState<string>(initialDateDebutP2)
  const [dateFinP2, setDateFinP2] = useState<string>(initialDateFinP2)
  const [enMoyenneJournaliere, setEnMoyenneJournaliere] = useState<boolean>(
    initialEnMoyenneJournaliere
  )

  // 2. Mode d'affichage ('dialog' = formulaire Access, 'preview' = état imprimable E80)
  const [viewMode, setViewMode] = useState<'dialog' | 'preview'>('dialog')

  // 3. Résultat du calcul de la requête comparatif
  const [reportResult, setReportResult] = useState<F80ComparatifResult | null>(null)

  // Date d'impression en temps réel
  const [printDate, setPrintDate] = useState<string>('')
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
    const now = new Date()
    const dd = String(now.getDate()).padStart(2, '0')
    const mm = String(now.getMonth() + 1).padStart(2, '0')
    const yyyy = now.getFullYear()
    const hh = String(now.getHours()).padStart(2, '0')
    const min = String(now.getMinutes()).padStart(2, '0')
    setPrintDate(`${dd}/${mm}/${yyyy} ${hh}:${min}`)
  }, [])

  // Tournée sélectionnée
  const activeTournee = useMemo(() => {
    return (
      tourneesOptions.find((t) => t.codeTournee === codeTournee) ||
      tourneesOptions[0] ||
      T05_TOURNEES_CATALOG[0]
    )
  }, [codeTournee, tourneesOptions])

  // Lancement du calcul et ouverture de l'état d'impression
  const handleImprimer = () => {
    if (!codeTournee) {
      toast.error('Agence Invalide', {
        description: 'Veuillez sélectionner une agence dans la liste.',
      })
      return
    }

    if (!dateDebutP1 || !dateFinP1) {
      toast.error('Période Vente Invalide', {
        description: 'Veuillez saisir les dates de début et fin pour la période de vente.',
      })
      return
    }

    if (!dateDebutP2 || !dateFinP2) {
      toast.error('Période Objectif Invalide', {
        description: 'Veuillez saisir les dates de début et fin pour la période d’objectif.',
      })
      return
    }

    try {
      const res = executeR80ComparatifObjVenteTourneeQuery({
        codeTournee,
        dateDebutP1,
        dateFinP1,
        dateDebutP2,
        dateFinP2,
        enMoyenneJournaliere,
      })

      setReportResult(res)
      setViewMode('preview')
      toast.success('Comparatif calculé avec succès', {
        description: `Agence ${res.tourneeNom} • ${res.lignes.length} gammes traitées.`,
      })
    } catch (err: any) {
      toast.error('Erreur lors du calcul', {
        description: err?.message || 'Erreur inconnue',
      })
    }
  }

  // Export Excel
  const handleExportExcel = () => {
    const res =
      reportResult ||
      executeR80ComparatifObjVenteTourneeQuery({
        codeTournee,
        dateDebutP1,
        dateFinP1,
        dateDebutP2,
        dateFinP2,
        enMoyenneJournaliere,
      })

    const exportRows = res.lignes.map((l) => ({
      CodeFamille: l.codeFamille,
      Gamme: l.famille,
      'Qte Vente (Vnet)': l.vnet,
      'Valeur Vente (VVnet DH)': l.vvnet,
      'Qte Obj (objqte)': l.objqte,
      'Valeur Obj (objvalachat DH)': l.objvalachat,
      'Écart Qte': l.ecartQte,
      'Écart Valeur DH': l.ecartValeur,
      'Taux Réalisation %': `${l.tauxRealisation}%`,
      'Évolution %': `${l.evolutionPct}%`,
    }))

    // Ligne de totaux
    exportRows.push({
      CodeFamille: 'TOTAL',
      Gamme: 'TOTAL GÉNÉRAL',
      'Qte Vente (Vnet)': res.totalVnet,
      'Valeur Vente (VVnet DH)': res.totalVVnet,
      'Qte Obj (objqte)': res.totalObjQte,
      'Valeur Obj (objvalachat DH)': res.totalObjValAchat,
      'Écart Qte': Number((res.totalVnet - res.totalObjQte).toFixed(1)),
      'Écart Valeur DH': res.totalEcartValeur,
      'Taux Réalisation %': `${res.totalTauxRealisation}%`,
      'Évolution %': `${res.totalEvolutionPct}%`,
    })

    const ws = XLSX.utils.json_to_sheet(exportRows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Comparatif_Obj_Vente')
    XLSX.writeFile(
      wb,
      `E80_Comparatif_Agence_${codeTournee}_${enMoyenneJournaliere ? 'MoyenneJ' : 'Cumul'}.xlsx`
    )
    toast.success('Fichier Excel exporté avec succès !')
  }

  // =========================================================================
  // VUE 1 : FORMULAIRE BOÎTE DE DIALOGUE ACCESS [F80 Comparatif Obj / Vente Tournée]
  // =========================================================================
  if (viewMode === 'dialog') {
    return (
      <div className="flex items-center justify-center min-h-[600px] p-4 bg-[#4a4a4a]/40 backdrop-blur-xs">
        <div
          className="w-full max-w-xl bg-[#d4d0c8] border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] shadow-2xl rounded-xs overflow-hidden select-none"
          style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}
        >
          {/* Barre de titre Windows / Access */}
          <div className="bg-[#0000ff] text-white px-3 py-1 flex items-center justify-between text-sm font-bold shadow-xs">
            <div className="flex items-center gap-2">
              <span className="text-xs bg-white text-[#0000ff] px-1 font-mono font-bold rounded-2xs">
                OBJ
              </span>
              <span>Comparatif Objectif / Vente Agence</span>
            </div>
            <div className="flex items-center gap-1">
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="w-5 h-5 bg-[#d4d0c8] text-black font-bold flex items-center justify-center border border-t-white border-l-white border-r-[#404040] border-b-[#404040] hover:bg-red-600 hover:text-white transition-colors cursor-pointer text-xs"
                  title="Fermer"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          {/* Bandeau d'en-tête bleu éclatant identique à la capture Access */}
          <div className="bg-[#0000ff] py-2 px-4 text-center border-b border-[#0000aa]">
            <h1 className="text-white text-xl font-bold tracking-wide">
              Comparatif Objectif / Vente Agence
            </h1>
          </div>

          {/* Corps du formulaire Access */}
          <div className="p-6 bg-[#d4d0c8] space-y-5">
            {/* Ligne 1 : Choix de la Tournée */}
            <div className="flex items-center gap-3">
              <label className="w-32 text-right font-bold text-black text-sm">
                Agence:
              </label>
              <div className="relative flex-1 max-w-[280px]">
                <select
                  value={codeTournee}
                  onChange={(e) => setCodeTournee(e.target.value)}
                  className="w-full px-2 py-1 text-sm bg-white text-black font-medium focus:outline-hidden"
                  style={sunkenInputStyle}
                >
                  {tourneesOptions.map((t) => (
                    <option key={t.codeTournee} value={t.codeTournee}>
                      {t.codeTournee} - {t.tournee}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Ligne 2 : Période Vente (Du / Au) */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-3">
                <span className="w-32 text-right font-bold text-black text-sm">
                  Période Vente:
                </span>
                <span className="text-xs font-bold text-gray-700 w-8">Du:</span>
                <input
                  type="text"
                  value={dateDebutP1}
                  onChange={(e) => setDateDebutP1(e.target.value)}
                  placeholder="JJ/MM/AAAA"
                  className="w-36 px-2 py-1 text-sm bg-white text-center font-mono font-bold text-black focus:outline-hidden"
                  style={sunkenInputStyle}
                />
              </div>
              <div className="flex items-center gap-3">
                <span className="w-32"></span>
                <span className="text-xs font-bold text-gray-700 w-8">Au:</span>
                <input
                  type="text"
                  value={dateFinP1}
                  onChange={(e) => setDateFinP1(e.target.value)}
                  placeholder="JJ/MM/AAAA"
                  className="w-36 px-2 py-1 text-sm bg-white text-center font-mono font-bold text-black focus:outline-hidden"
                  style={sunkenInputStyle}
                />
              </div>
            </div>

            {/* Ligne 3 : Période Objectif (Du / Au) */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-3">
                <span className="w-32 text-right font-bold text-black text-sm">
                  Période Objectif:
                </span>
                <span className="text-xs font-bold text-gray-700 w-8">Du:</span>
                <input
                  type="text"
                  value={dateDebutP2}
                  onChange={(e) => setDateDebutP2(e.target.value)}
                  placeholder="JJ/MM/AAAA"
                  className="w-36 px-2 py-1 text-sm bg-white text-center font-mono font-bold text-black focus:outline-hidden"
                  style={sunkenInputStyle}
                />
              </div>
              <div className="flex items-center gap-3">
                <span className="w-32"></span>
                <span className="text-xs font-bold text-gray-700 w-8">Au:</span>
                <input
                  type="text"
                  value={dateFinP2}
                  onChange={(e) => setDateFinP2(e.target.value)}
                  placeholder="JJ/MM/AAAA"
                  className="w-36 px-2 py-1 text-sm bg-white text-center font-mono font-bold text-black focus:outline-hidden"
                  style={sunkenInputStyle}
                />
              </div>
            </div>

            {/* Ligne 4 : Option En Moyenne Journalière (OPTMJ) */}
            <div className="pt-2 pl-6">
              <label className="inline-flex items-center gap-3 cursor-pointer select-none">
                <span className="text-[#a54400] font-bold text-sm tracking-wide">
                  En Moyenne Journaliére:
                </span>
                <input
                  type="checkbox"
                  checked={enMoyenneJournaliere}
                  onChange={(e) => setEnMoyenneJournaliere(e.target.checked)}
                  className="w-4 h-4 rounded-xs border-gray-400 text-blue-600 focus:ring-0 cursor-pointer"
                />
              </label>
              <p className="text-[11px] text-gray-500 mt-1 pl-1">
                {enMoyenneJournaliere
                  ? '• Mode journalier actif : Ventes divisées par le nombre de jours P1, Objectifs calculés par jour.'
                  : '• Mode cumulatif actif : Objectifs multipliés par le nombre de jours P2, Ventes cumulées.'}
              </p>
            </div>

            {/* Séparateur horizontal Access */}
            <div className="border-t border-[#808080] border-b border-white pt-2"></div>

            {/* Boutons d'actions Access */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={handleImprimer}
                className="px-5 py-1.5 font-bold text-sm text-black hover:bg-[#e4e0d8] active:translate-y-px cursor-pointer flex items-center gap-2"
                style={accessRaisedBtnStyle}
                title="Ouvrir le rapport pour impression"
              >
                <Printer className="w-4 h-4 text-gray-800" />
                <span>Imprimer</span>
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                className="px-4 py-1.5 font-bold text-sm text-black hover:bg-[#e4e0d8] active:translate-y-px cursor-pointer flex items-center gap-1.5"
                style={accessRaisedBtnStyle}
                title="Exporter vers Excel"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
              </button>

              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-1.5 font-bold text-sm text-black hover:bg-[#e4e0d8] active:translate-y-px cursor-pointer"
                  style={accessRaisedBtnStyle}
                >
                  Fermer
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }

  // =========================================================================
  // VUE 2 : ÉTAT D'IMPRESSION MS ACCESS [E80 Comparatif Obj / Vente Tournée]
  // =========================================================================
  const report = reportResult!

  return (
    <div className="min-h-screen bg-neutral-100 p-4 print:p-0 print:bg-white text-black font-sans">
      {/* Barre d'outils supérieure (masquée lors de l'impression physique) */}
      <div className="max-w-5xl mx-auto mb-4 bg-white p-3 rounded-lg shadow-sm border border-neutral-300 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('dialog')}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-200 hover:bg-neutral-300 text-neutral-800 font-medium rounded text-sm transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Paramètres</span>
          </button>
          <div className="h-5 w-px bg-neutral-300 mx-1"></div>
          <span className="text-xs font-semibold px-2.5 py-1 bg-blue-100 text-blue-800 rounded">
            État Officiel : Comparatif Objectif / Vente Agence
          </span>
          <span className="text-xs px-2 py-0.5 bg-amber-100 text-amber-900 rounded font-medium">
            {report.enMoyenneJournaliere ? 'Moyenne Journalière' : 'Cumul Période'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded text-sm shadow-xs transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded text-sm shadow-xs transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimer</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-neutral-500 hover:text-neutral-800 rounded hover:bg-neutral-100 transition-colors cursor-pointer"
              title="Fermer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Feuille de rapport A4 conforme au layout Access de la capture */}
      <div className="max-w-5xl mx-auto bg-white p-8 border border-neutral-300 shadow-lg print:shadow-none print:border-none print:p-2 print:max-w-none text-black">
        {/* En-tête de page Access : NomSoc + Titre + Tournée */}
        <div className="relative border-b-2 border-black pb-3 mb-3">
          <div className="flex justify-between items-start">
            <div>
              <div className="text-base font-bold tracking-tight text-black">
                Dépositaire Danone Nador
              </div>
              <div className="text-[11px] text-gray-600">
                Laiterie Centrale du Sud / Agence Nador
              </div>
            </div>

            <div className="text-center flex-1 px-4">
              <h1 className="text-2xl font-black text-[#800000] tracking-wide uppercase font-serif">
                Comparatif Objectif / Vente Agence
              </h1>
            </div>

            <div className="text-right">
              <div className="text-base font-black text-black">
                {report.codeTournee} - {report.tourneeNom}
              </div>
              <div className="text-[11px] text-gray-500 font-mono">
                Édité le: {printDate}
              </div>
            </div>
          </div>

          {/* Tableaux secondaires des périodes (Vente vs Objectif) */}
          <div className="mt-4 grid grid-cols-2 gap-4">
            {/* Boîte Période Vente */}
            <div className="border border-black p-2 bg-[#fdfdfd] text-xs">
              <div className="font-bold text-center border-b border-black pb-1 mb-1 bg-gray-100">
                Période Vente (P1)
              </div>
              <div className="grid grid-cols-2 gap-2 text-center">
                <div>
                  <span className="font-semibold text-gray-600">Du : </span>
                  <span className="font-mono font-bold">{report.dateDebutP1}</span>
                </div>
                <div>
                  <span className="font-semibold text-gray-600">Au : </span>
                  <span className="font-mono font-bold">{report.dateFinP1}</span>
                </div>
              </div>
              <div className="text-center text-[10px] text-gray-500 mt-1">
                Nombre de jours: <span className="font-bold">{report.nbJoursP1} j</span> (MJ1: {report.mj1})
              </div>
            </div>

            {/* Boîte Période Objectif */}
            <div className="border border-black p-2 bg-[#fdfdfd] text-xs">
              <div className="font-bold text-center border-b border-black pb-1 mb-1 bg-gray-100">
                Période Objectif (P2)
              </div>
              <div className="grid grid-cols-2 gap-2 text-center">
                <div>
                  <span className="font-semibold text-gray-600">Du : </span>
                  <span className="font-mono font-bold">{report.dateDebutP2}</span>
                </div>
                <div>
                  <span className="font-semibold text-gray-600">Au : </span>
                  <span className="font-mono font-bold">{report.dateFinP2}</span>
                </div>
              </div>
              <div className="text-center text-[10px] text-gray-500 mt-1">
                Nombre de jours: <span className="font-bold">{report.nbJoursP2} j</span> (MJ2: {report.mj2})
              </div>
            </div>
          </div>
        </div>

        {/* Tableau de détail identique à la capture Access */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-t-2 border-b-2 border-black bg-gray-50 font-bold text-black text-center">
                <th className="py-2 px-2 text-left border-r border-black w-48">
                  Gamme
                </th>
                <th className="py-2 px-2 border-r border-black w-24">
                  Qte Vente
                  <div className="text-[10px] font-normal text-gray-600">(Vnet)</div>
                </th>
                <th className="py-2 px-2 border-r border-black w-28">
                  Valeur Vente
                  <div className="text-[10px] font-normal text-gray-600">(VVNET DH)</div>
                </th>
                <th className="py-2 px-2 border-r border-black w-24">
                  Qte Obj
                  <div className="text-[10px] font-normal text-gray-600">(objqte)</div>
                </th>
                <th className="py-2 px-2 border-r border-black w-28">
                  Valeur Obj
                  <div className="text-[10px] font-normal text-gray-600">(objvalachat DH)</div>
                </th>
                <th className="py-2 px-2 w-36">
                  Evolution
                  <div className="text-[10px] font-normal text-gray-600">(Écart DH / %)</div>
                </th>
              </tr>
            </thead>
            <tbody>
              {report.lignes.map((row, idx) => {
                const isPositive = row.ecartValeur >= 0
                return (
                  <tr
                    key={row.codeFamille}
                    className={`border-b border-gray-200 hover:bg-neutral-50 transition-colors ${
                      idx % 2 === 1 ? 'bg-gray-50/50' : 'bg-white'
                    }`}
                  >
                    <td className="py-1.5 px-2 border-r border-gray-300 font-medium text-left">
                      <span className="font-mono text-gray-500 mr-1.5">
                        {row.codeFamille}
                      </span>
                      <span>{row.famille}</span>
                    </td>
                    <td className="py-1.5 px-2 border-r border-gray-300 text-right font-mono font-medium">
                      {row.vnet.toLocaleString('fr-FR', {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })}
                    </td>
                    <td className="py-1.5 px-2 border-r border-gray-300 text-right font-mono font-semibold">
                      {row.vvnet.toLocaleString('fr-FR', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                    <td className="py-1.5 px-2 border-r border-gray-300 text-right font-mono font-medium text-gray-700">
                      {row.objqte.toLocaleString('fr-FR', {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })}
                    </td>
                    <td className="py-1.5 px-2 border-r border-gray-300 text-right font-mono font-semibold text-gray-800">
                      {row.objvalachat.toLocaleString('fr-FR', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                    <td className="py-1.5 px-2 text-right font-mono">
                      <div className="flex items-center justify-end gap-1.5">
                        <span
                          className={`font-bold ${
                            isPositive ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {row.ecartValeur >= 0 ? '+' : ''}
                          {row.ecartValeur.toLocaleString('fr-FR', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                        <span
                          className={`text-[10px] px-1 rounded ${
                            isPositive
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {row.tauxRealisation}%
                        </span>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>

            {/* Pied d'état Access : Total Valeur */}
            <tfoot>
              <tr className="border-t-2 border-b-2 border-black bg-gray-100 font-bold text-black">
                <td className="py-2.5 px-2 border-r border-black text-left uppercase tracking-wider text-xs">
                  Total Valeur :
                </td>
                <td className="py-2.5 px-2 border-r border-black text-right font-mono text-sm">
                  {report.totalVnet.toLocaleString('fr-FR', {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })}
                </td>
                <td className="py-2.5 px-2 border-r border-black text-right font-mono text-sm text-blue-900 font-black">
                  {report.totalVVnet.toLocaleString('fr-FR', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </td>
                <td className="py-2.5 px-2 border-r border-black text-right font-mono text-sm">
                  {report.totalObjQte.toLocaleString('fr-FR', {
                    minimumFractionDigits: 1,
                    maximumFractionDigits: 1,
                  })}
                </td>
                <td className="py-2.5 px-2 border-r border-black text-right font-mono text-sm text-gray-900 font-black">
                  {report.totalObjValAchat.toLocaleString('fr-FR', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </td>
                <td className="py-2.5 px-2 text-right font-mono text-sm font-black">
                  <div className="flex items-center justify-end gap-1.5">
                    <span
                      className={
                        report.totalEcartValeur >= 0 ? 'text-emerald-700' : 'text-red-700'
                      }
                    >
                      {report.totalEcartValeur >= 0 ? '+' : ''}
                      {report.totalEcartValeur.toLocaleString('fr-FR', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                    <span
                      className={`text-[11px] px-1.5 py-0.5 rounded ${
                        report.totalTauxRealisation >= 100
                          ? 'bg-emerald-200 text-emerald-900'
                          : 'bg-red-200 text-red-900'
                      }`}
                    >
                      {report.totalTauxRealisation}%
                    </span>
                  </div>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Pied de page Access : =Maintenant() et Page 1 sur 1 */}
        <div className="mt-8 pt-2 border-t border-gray-400 flex justify-between items-center text-[11px] text-gray-600">
          <div>
            <span>=Maintenant() : </span>
            <span className="font-mono">{printDate}</span>
          </div>
          <div className="font-medium">
            Page 1 sur 1
          </div>
        </div>
      </div>
    </div>
  )
}

