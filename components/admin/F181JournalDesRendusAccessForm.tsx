'use client'

import React, { useState, useMemo } from 'react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import {
  Printer,
  FileSpreadsheet,
  RotateCcw,
  Calendar,
  Building,
  ArrowLeft,
  Search,
  Code2,
} from 'lucide-react'
import { resolveEmballageDisplayAbbreviation } from '@/lib/master-dropdowns'
import { useLiveEmballages } from '@/lib/use-live-master-data'
import {
  SEED_JOURNAL_ARTICLES_01_08_NOV,
  type JournalArticleRow,
} from './F18JournalDesVentesAccessForm'

// Style 3D biseauté classique MS Access
const accessRaisedBtnStyle: React.CSSProperties = {
  backgroundColor: '#f4f3ee',
  backgroundImage: 'linear-gradient(180deg, #ffffff 0%, #ece9d8 100%)',
  border: '1px solid #7c7c7c',
  borderRadius: '3px',
  boxShadow:
    'inset 1px 1px 0px rgba(255, 255, 255, 0.95), inset -1px -1px 0px rgba(0, 0, 0, 0.08), 0 1px 1px rgba(0, 0, 0, 0.1)',
  fontFamily: 'Tahoma, Arial, sans-serif',
  transition: 'all 0.1s ease-in-out',
}

const accessSunkenBoxStyle: React.CSSProperties = {
  backgroundColor: '#ffffff',
  borderTop: '1px solid #7f9db9',
  borderLeft: '1px solid #7f9db9',
  borderRight: '1px solid #dcdcdc',
  borderBottom: '1px solid #dcdcdc',
  fontFamily: 'Tahoma, Arial, sans-serif',
}

export interface EmballageRetourItem {
  code: string
  qte: number
}

// Emballages récupérés extraits de la requête SQL 1 et de la Capture 2
export const SEED_JOURNAL_RENDUS_EMBALLAGES: { col1: EmballageRetourItem; col2: EmballageRetourItem }[] = [
  {
    col1: { code: 'CASIER 24', qte: 6161 },
    col2: { code: 'Casier Tetra', qte: 0 },
  },
  {
    col1: { code: 'C.PLF2', qte: 12382 },
    col2: { code: 'PALETTE EN BOIS', qte: 0 },
  },
  {
    col1: { code: 'C.PLF', qte: 0 },
    col2: { code: 'PALETTE EN BOIS0', qte: 0 },
  },
]

function formatPct(val: number): string {
  const parts = val.toFixed(2).split('.')
  return `${parts[0]},${parts[1]}`
}

function formatInt(val: number): string {
  if (val === 0) return ''
  return val.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

interface F181JournalDesRendusAccessFormProps {
  onClose?: () => void
}

export function F181JournalDesRendusAccessForm({ onClose }: F181JournalDesRendusAccessFormProps) {
  const liveEmballages = useLiveEmballages(false)
  // Paramètres [Formulaires]![F181 Journal De Rendus]
  const [dateDebut, setDateDebut] = useState<string>('01/11/2026')
  const [dateFin, setDateFin] = useState<string>('08/11/2026')
  const [viewMode, setViewMode] = useState<'dialog' | 'report'>('dialog')
    const [searchTerm, setSearchTerm] = useState<string>('')

  // Filtrage des articles par nom ou code
  const filteredArticles = useMemo(() => {
    if (!searchTerm.trim()) return SEED_JOURNAL_ARTICLES_01_08_NOV
    const term = searchTerm.toLowerCase()
    return SEED_JOURNAL_ARTICLES_01_08_NOV.filter(
      (a) => a.article.toLowerCase().includes(term) || a.codeArticle.toLowerCase().includes(term)
    )
  }, [searchTerm])

  // Totaux calculés
  const totalRRecup = useMemo(
    () => filteredArticles.reduce((acc, a) => acc + (a.rRecup || 0), 0),
    [filteredArticles]
  )
  const totalRTech = useMemo(
    () => filteredArticles.reduce((acc, a) => acc + (a.rTech || 0), 0),
    [filteredArticles]
  )
  const totalRComer = useMemo(
    () => filteredArticles.reduce((acc, a) => acc + (a.rComer || 0), 0),
    [filteredArticles]
  )
  const totalTotJetes = useMemo(
    () => filteredArticles.reduce((acc, a) => acc + (a.totJetes || 0), 0),
    [filteredArticles]
  )

  // Exportation vers Excel
  const handleExportExcel = () => {
    try {
      const wsData = filteredArticles.map((a) => ({
        Ord: a.ord,
        Famille: a.codeFamille,
        CodeArticle: a.codeArticle,
        Article: a.article,
        'R.Recup': a.rRecup || 0,
        'R.TECH': a.rTech || 0,
        'R.Comer': a.rComer || 0,
        'Tot. Jetés': a.totJetes || 0,
        '% RC': a.pctRC,
        '% Jetés': a.pctJetes,
      }))

      // Ligne Totaux
      wsData.push({
        Ord: '' as any,
        Famille: '',
        CodeArticle: '',
        Article: 'TOTAL',
        'R.Recup': totalRRecup,
        'R.TECH': totalRTech,
        'R.Comer': totalRComer,
        'Tot. Jetés': totalTotJetes,
        '% RC': '' as any,
        '% Jetés': '' as any,
      })

      const ws = XLSX.utils.json_to_sheet(wsData)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Journal des Rendus')
      XLSX.writeFile(
        wb,
        `Journal_Des_Rendus_${dateDebut.replace(/\//g, '-')}_au_${dateFin.replace(/\//g, '-')}.xlsx`
      )
      toast.success('Export Excel du Journal des Rendus réussi !')
    } catch {
      toast.error("Erreur lors de l'export Excel")
    }
  }

  const handlePrint = () => {
    setViewMode('report')
    setTimeout(() => window.print(), 150)
  }

  return (
    <div
      className="p-3 bg-[#ece9d8] min-h-screen font-sans select-none"
      style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}
    >
      {/* ========================================================================= */}
      {/* MODE 1 : DIALOGUE OFFICIEL MS ACCESS [F181 Journal De Rendus]              */}
      {/* ========================================================================= */}
      {viewMode === 'dialog' ? (
        <div className="max-w-2xl mx-auto mt-8 bg-[#ece9d8] border-2 border-t-white border-l-white border-r-[#555] border-b-[#555] shadow-xl">
          {/* Bandeau supérieur bleu vif #0000ff identique à la Capture 1 */}
          <div className="bg-[#0000ff] text-white px-4 py-2.5 flex items-center justify-between">
            <h1 className="text-xl font-bold tracking-wide">
              Edition Journal des Rendus par article
            </h1>
            <span className="text-[11px] bg-blue-800 text-blue-100 px-2 py-0.5 rounded font-mono">
              Journal des Rendus
            </span>
          </div>

          {/* Corps de la boîte de dialogue */}
          <div className="p-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
              {/* Zone Paramètres : Date Debut & Date Fin */}
              <div className="md:col-span-2 space-y-4 pt-2">
                {/* Date Debut */}
                <div className="flex items-center gap-4">
                  <label className="text-[#800000] font-bold text-xs w-24">
                    Date Debut:
                  </label>
                  <input
                    type="text"
                    value={dateDebut}
                    onChange={(e) => setDateDebut(e.target.value)}
                    className="w-36 px-2 py-1 text-xs font-bold font-mono text-black text-center focus:outline-none"
                    style={accessSunkenBoxStyle}
                  />
                </div>

                {/* Date Fin */}
                <div className="flex items-center gap-4">
                  <label className="text-[#800000] font-bold text-xs w-24">
                    Date Fin :
                  </label>
                  <input
                    type="text"
                    value={dateFin}
                    onChange={(e) => setDateFin(e.target.value)}
                    className="w-36 px-2 py-1 text-xs font-bold font-mono text-black text-center focus:outline-none"
                    style={accessSunkenBoxStyle}
                  />
                </div>

                {/* Bouton pour afficher le SQL d'origine */}
                <div className="pt-6 border-t border-[#c0c0c0] flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-[#006400] hover:text-green-900 cursor-pointer"
                    style={accessRaisedBtnStyle}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    Export Excel
                  </button>
                </div>
              </div>

              {/* Boutons verticaux à droite */}
              <div className="flex flex-col gap-3 md:pl-4">
                {/* Imprimer */}
                <button
                  type="button"
                  onClick={() => setViewMode('report')}
                  className="w-full py-2 px-4 text-xs font-bold text-black hover:bg-[#e0ded0] active:bg-[#d0cdc0] flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                  style={accessRaisedBtnStyle}
                  title="Ouvrir le rapport pour impression"
                >
                  <Printer className="w-4 h-4 text-gray-800" />
                  <span>Imprimer</span>
                </button>

                {/* Fermer */}
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2 px-4 text-xs font-bold text-black hover:bg-[#e0ded0] active:bg-[#d0cdc0] flex items-center justify-center shadow-sm cursor-pointer"
                  style={accessRaisedBtnStyle}
                >
                  Fermer
                </button>
              </div>
            </div>

            {/* Note d'explication sur la logique des Rendus */}
            <div className="mt-8 p-3 bg-[#ffffeb] border border-[#d2d0a0] text-xs text-gray-700 space-y-1">
              <div className="font-bold text-[#000080]">
                ℹ️ Définitions des colonnes du Journal des Rendus :
              </div>
              <div>
                • <span className="font-semibold">R.Recup :</span> Rendus récupérables réintégrés en stock sain
              </div>
              <div>
                • <span className="font-semibold">R.TECH / R.Comer. :</span> Rendus avariés ou périmés (Rebuts Techniques / Commerciaux)
              </div>
              <div>
                • <span className="font-semibold">Tot. Jetés :</span> Total des rebuts détruits = RComer + RTeche
              </div>
              <div>
                • <span className="font-semibold">% RC :</span> Taux de rebut commercial = RC / (RC + VNet) × 100
              </div>
              <div>
                • <span className="font-semibold">% Jetés :</span> Taux total des pertes = Tot. Jetés / (Tot. Jetés + VNet) × 100
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ========================================================================= */
        /* MODE 2 : ÉTAT OFFICIEL IMPRIMABLE [E181 JOURNAL DES RENDUS]               */
        /* ========================================================================= */
        <div className="max-w-4xl mx-auto space-y-4">
          {/* Barre d'outils supérieure pour l'aperçu */}
          <div className="print:hidden bg-[#ece9d8] border border-[#808080] p-2 flex flex-wrap items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode('dialog')}
                className="flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-black hover:bg-[#dedad0] cursor-pointer"
                style={accessRaisedBtnStyle}
              >
                <ArrowLeft className="w-4 h-4" />
                Retour au dialogue
              </button>

              <div className="h-4 w-px bg-gray-400" />

              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-black hover:bg-[#dedad0] cursor-pointer"
                style={accessRaisedBtnStyle}
              >
                <Printer className="w-4 h-4 text-gray-700" />
                Imprimer (A4)
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                className="flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-[#006400] hover:bg-[#dedad0] cursor-pointer"
                style={accessRaisedBtnStyle}
              >
                <FileSpreadsheet className="w-4 h-4 text-green-700" />
                Export Excel
              </button>

              </div>
          </div>

          {/* Barre de recherche rapide indépendante */}
          <div className="print:hidden bg-[#f4f3ee] border border-[#808080] px-3 py-1.5 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-700">Recherche :</span>
              <div className="flex items-center gap-1 bg-white border border-[#7f9db9] px-2 py-0.5">
                <Search className="w-3.5 h-3.5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Filtrer article..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="text-xs outline-none w-52 bg-transparent"
                />
              </div>
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="text-xs text-slate-600 hover:text-black font-semibold cursor-pointer"
                >
                  Effacer
                </button>
              )}
            </div>
            <span className="text-[11px] font-mono text-slate-600">
              {filteredArticles.length} article(s)
            </span>
          </div>

          {/* Feuille de rapport A4 - Fidèle à la Capture 2 */}
          <div className="bg-white border-2 border-black p-8 shadow-2xl print:border-none print:shadow-none print:p-0 print:m-0 text-black font-sans">
            {/* En-tête officiel du rapport */}
            <div className="mb-4">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-bold text-xs tracking-wide text-black">
                    Dépositaire Danone Nador
                  </h3>
                  <div className="text-[11px] text-gray-800 mt-1 font-medium">
                    Du <span className="font-bold">{dateDebut}</span> Au{' '}
                    <span className="font-bold">{dateFin}</span>
                  </div>
                </div>

                {/* Titre centré JOURNAL DES RENDUS */}
                <div className="text-center pr-8">
                  <h1 className="text-xl font-extrabold tracking-wider text-black uppercase">
                    JOURNAL DES RENDUS
                  </h1>
                </div>

                {/* Date et heure d'édition */}
                <div className="text-right text-[11px] text-gray-800">
                  Editer le: 08/11/2026 08:06:
                </div>
              </div>
            </div>

            {/* Table des articles et rendus */}
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-t-2 border-b-2 border-black text-black">
                  <th className="px-2 py-1 text-center font-bold w-[34%]">Article</th>
                  <th className="px-1.5 py-1 text-center font-bold w-[11%]">R.Recup</th>
                  <th className="px-1.5 py-1 text-center font-bold w-[10%]">R.TECH</th>
                  <th className="px-1.5 py-1 text-center font-bold w-[11%]">R.Comer.</th>
                  <th className="px-1.5 py-1 text-center font-bold w-[12%]">Tot. Jetés</th>
                  <th className="px-1.5 py-1 text-center font-bold w-[11%]">% RC</th>
                  <th className="px-1.5 py-1 text-center font-bold w-[11%]">% Jetés</th>
                </tr>
              </thead>
              <tbody>
                {filteredArticles.map((row) => (
                  <tr key={row.ord} className="hover:bg-blue-50/30">
                    {/* Nom Article dans son rectangle bordé façon MS Access */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-2 py-0.5 font-bold text-black text-[10.5px] truncate max-w-[280px]">
                        {row.article}
                      </div>
                    </td>
                    {/* R.Recup */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-center font-mono text-[11px] h-6 flex items-center justify-center">
                        {row.rRecup ? formatInt(row.rRecup) : ''}
                      </div>
                    </td>
                    {/* R.TECH */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-center font-mono text-[11px] h-6 flex items-center justify-center">
                        {row.rTech ? formatInt(row.rTech) : ''}
                      </div>
                    </td>
                    {/* R.Comer. */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-center font-mono text-[11px] h-6 flex items-center justify-center">
                        {row.rComer ? formatInt(row.rComer) : ''}
                      </div>
                    </td>
                    {/* Tot. Jetés */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-center font-mono text-[11px] h-6 flex items-center justify-center">
                        {row.totJetes ? formatInt(row.totJetes) : ''}
                      </div>
                    </td>
                    {/* % RC */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono font-bold text-[11px] h-6 flex items-center justify-end">
                        {formatPct(row.pctRC)}
                      </div>
                    </td>
                    {/* % Jetés */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono font-bold text-[11px] h-6 flex items-center justify-end">
                        {formatPct(row.pctJetes)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Section RETOUR EMBALLAGE (Pied de la Capture 2) */}
            <div className="mt-6 pt-3 border-t-2 border-black">
              <div className="flex items-start gap-6">
                <div className="font-bold text-xs text-black pt-1 min-w-[120px]">
                  Retour Emballage
                </div>

                <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 flex-1 max-w-lg">
                  {SEED_JOURNAL_RENDUS_EMBALLAGES.map((row, idx) => (
                    <React.Fragment key={idx}>
                      {/* Colonne 1 : Casier 24, C.PLF2, C.PLF */}
                      <div className="flex items-center">
                        <div
                          className="border border-gray-400 bg-gray-50 px-2 py-0.5 text-[10.5px] font-medium text-black w-28 text-center truncate"
                          title={row.col1.code}
                        >
                          {resolveEmballageDisplayAbbreviation(row.col1.code, liveEmballages, row.col1.code)}
                        </div>
                        <div className="border border-gray-400 border-l-0 px-2 py-0.5 text-xs font-mono font-bold text-black w-20 text-right">
                          {row.col1.qte ? formatInt(row.col1.qte) : '0'}
                        </div>
                      </div>

                      {/* Colonne 2 : Casier Tetra, Palette en bois, etc. */}
                      <div className="flex items-center">
                        <div
                          className="border border-gray-400 bg-gray-50 px-2 py-0.5 text-[10.5px] font-medium text-black w-28 text-center truncate"
                          title={row.col2.code}
                        >
                          {resolveEmballageDisplayAbbreviation(row.col2.code, liveEmballages, row.col2.code)}
                        </div>
                        <div className="border border-gray-400 border-l-0 px-2 py-0.5 text-xs font-mono font-bold text-black w-20 text-right">
                          {row.col2.qte ? formatInt(row.col2.qte) : '0'}
                        </div>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

          </div>
  )
}
