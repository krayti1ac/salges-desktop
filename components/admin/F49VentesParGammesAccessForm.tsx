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

export interface GammeVenteRow {
  ord: number
  gamme: string
  qte: number
  valeur: number
  tva: number
  page: 1 | 2
}

// Données réelles exactes extraites de l'état officiel MS Access [E49 ventes par Games (Prix Achat)]
export const SEED_VENTES_PAR_GAMMES_01_08_NOV: GammeVenteRow[] = [
  // Page 1 (40 lignes)
  { ord: 1, gamme: 'LAIT DE CROISSANCE 500ML', qte: 470.5, valeur: 7864.13, tva: 0.00, page: 1 },
  { ord: 2, gamme: 'LP SALIM ELO 47CL', qte: 41246, valeur: 305220.40, tva: 0.00, page: 1 },
  { ord: 3, gamme: 'CENTRALE JIBI', qte: 12666, valeur: 44964.30, tva: 0.00, page: 1 },
  { ord: 4, gamme: 'LAIT UHT SALIM 1L', qte: 20972, valeur: 211817.20, tva: 0.00, page: 1 },
  { ord: 5, gamme: 'LAIT UHT ENTIER SALIM 1/2L', qte: 29670.5, valeur: 326375.50, tva: 0.00, page: 1 },
  { ord: 6, gamme: 'LAIT UHT ENTIER SALIM 1L', qte: 105700, valeur: 1067570.00, tva: 0.00, page: 1 },
  { ord: 7, gamme: 'DANUP BUBBLES', qte: 3182, valeur: 22070.35, tva: 3678.39, page: 1 },
  { ord: 8, gamme: "P'TIT DANUP 130 G", qte: 30531, valeur: 80601.84, tva: 13433.64, page: 1 },
  { ord: 9, gamme: 'DANONE ASSIRI SACHET 20', qte: 37331, valeur: 82128.20, tva: 13688.03, page: 1 },
  { ord: 10, gamme: 'DANONE MAX 250G', qte: 12805, valeur: 55540.41, tva: 9256.73, page: 1 },
  { ord: 11, gamme: 'ACTIMEL 100G', qte: 5023, valeur: 15236.27, tva: 2539.38, page: 1 },
  { ord: 12, gamme: 'DANONE MAX 440G', qte: 4249, valeur: 22077.80, tva: 3679.63, page: 1 },
  { ord: 13, gamme: 'DANONE A BOIRE 170 g', qte: 21274, valeur: 74156.91, tva: 12359.48, page: 1 },
  { ord: 14, gamme: 'DANAO 240 ML', qte: 3207, valeur: 11178.96, tva: 1863.16, page: 1 },
  { ord: 15, gamme: 'ASSIRI TETRA 440G', qte: 41992, valeur: 218190.43, tva: 36365.07, page: 1 },
  { ord: 16, gamme: 'DANONE 000%', qte: 2279, valeur: 11759.64, tva: 1959.94, page: 1 },
  { ord: 17, gamme: 'JAMILA GRENADINE', qte: 233121, valeur: 512866.20, tva: 85477.70, page: 1 },
  { ord: 18, gamme: 'JAMILA ELOPAK 440G', qte: 5454, valeur: 28338.98, tva: 4723.16, page: 1 },
  { ord: 19, gamme: 'JAMILA CUP 220G', qte: 7006, valeur: 30371.01, tva: 5061.84, page: 1 },
  { ord: 20, gamme: 'JAMILA MINI 75G', qte: 3568, valeur: 4638.40, tva: 773.07, page: 1 },
  { ord: 21, gamme: 'DANONE ASSIL 110G', qte: 161810, valeur: 355982.00, tva: 59330.33, page: 1 },
  { ord: 22, gamme: 'DANONE NATURE 110G', qte: 27900, valeur: 61380.00, tva: 10230.00, page: 1 },
  { ord: 23, gamme: 'MOUFID VITA, 50G', qte: 67801, valeur: 61020.90, tva: 10170.15, page: 1 },
  { ord: 24, gamme: 'ACTIVIA BRASSE CEREALE', qte: 31779, valeur: 82625.40, tva: 13770.90, page: 1 },
  { ord: 25, gamme: 'ACTIVIA A BOIRE 240G', qte: 3404, valeur: 17564.64, tva: 2927.44, page: 1 },
  { ord: 26, gamme: 'ACTIVIA SELECTION', qte: 1400, valeur: 3639.86, tva: 606.64, page: 1 },
  { ord: 27, gamme: 'FRUIT DE MON PAYS', qte: 3057, valeur: 13145.10, tva: 2190.85, page: 1 },
  { ord: 28, gamme: 'DANONE VELOUTE 110g', qte: 68043, valeur: 149694.60, tva: 24949.10, page: 1 },
  { ord: 29, gamme: 'FROMAGE GERVAIS 80 GR', qte: 18809, valeur: 57141.74, tva: 9523.62, page: 1 },
  { ord: 30, gamme: 'DANONE 00% 105G', qte: 11428, valeur: 29712.80, tva: 4952.13, page: 1 },
  { ord: 31, gamme: 'BEURRE 2.5Kg', qte: 142, valeur: 34790.00, tva: 0.00, page: 1 },
  { ord: 32, gamme: 'BEURRE CL 1 Kg', qte: 699, valeur: 68502.00, tva: 0.00, page: 1 },
  { ord: 33, gamme: 'DANETTE CREME CHOCOLA', qte: 24224, valeur: 53292.80, tva: 8882.13, page: 1 },
  { ord: 34, gamme: 'DANETTE FLAN N,CARAMEL', qte: 37766, valeur: 83085.20, tva: 13847.53, page: 1 },
  { ord: 35, gamme: 'DANETTE CREME DESSERT', qte: 17196, valeur: 37831.20, tva: 6305.20, page: 1 },
  { ord: 36, gamme: 'DANETTE TIRAMISU 80G', qte: 10126, valeur: 22277.20, tva: 3712.87, page: 1 },
  { ord: 37, gamme: 'DANETTE PANACOTTA', qte: 7996, valeur: 17591.20, tva: 2931.87, page: 1 },
  { ord: 38, gamme: 'DANINO NATURE SUCRE 40', qte: 2066, valeur: 2747.78, tva: 457.96, page: 1 },
  { ord: 39, gamme: 'DANINO FRAISE 40G', qte: 32013, valeur: 42577.29, tva: 7096.22, page: 1 },
  { ord: 40, gamme: 'DANINO 80G FRAISE', qte: 25974, valeur: 78909.01, tva: 13151.50, page: 1 },

  // Page 2 (11 lignes)
  { ord: 41, gamme: 'DANINO A BOIRE 130G', qte: 4503, valeur: 11707.80, tva: 1951.30, page: 2 },
  { ord: 42, gamme: 'SALIM LBEN ELO', qte: 261, valeur: 1174.50, tva: 195.75, page: 2 },
  { ord: 43, gamme: 'SALIM LBEN SACHET 440G', qte: 6613, valeur: 23145.50, tva: 3857.58, page: 2 },
  { ord: 44, gamme: 'SALIM RAIBI A BOIRE 440G', qte: 2610, valeur: 13843.44, tva: 2307.24, page: 2 },
  { ord: 45, gamme: 'LAIT DEMI-ECREME 200ML', qte: -4, valeur: -9.00, tva: 0.00, page: 2 },
  { ord: 46, gamme: 'CDL 96P', qte: 46, valeur: 3266.18, tva: 544.36, page: 2 },
  { ord: 47, gamme: 'CREMIO 96P', qte: 389, valeur: 27620.56, tva: 4603.43, page: 2 },
  { ord: 48, gamme: 'GERVAIS CARRE CREME 8P', qte: -16, valeur: -200.00, tva: -33.33, page: 2 },
  { ord: 49, gamme: 'CREMIO CARRE 40P', qte: 684, valeur: 21888.00, tva: 3648.00, page: 2 },
  { ord: 50, gamme: 'JEBLI MINI ORIGINAL 120G', qte: -10, valeur: -90.00, tva: -15.00, page: 2 },
  { ord: 51, gamme: 'JEBLI', qte: 8141, valeur: 105833.00, tva: 17638.83, page: 2 },
]

function formatQte(val: number): string {
  if (Number.isInteger(val)) {
    return val.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  }
  const parts = val.toFixed(1).split('.')
  const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `${integerPart},${parts[1]}`
}

function formatAmountCurrency(val: number, currency: '€' | 'DH'): string {
  const isNegative = val < 0
  const absVal = Math.abs(val)
  const rounded = Math.round(absVal * 100) / 100
  const parts = rounded.toFixed(2).split('.')
  const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  const sign = isNegative ? '-' : ''
  return `${sign}${integerPart},${parts[1]} ${currency}`
}

function formatTVA(val: number): string {
  const isNegative = val < 0
  const absVal = Math.abs(val)
  const rounded = Math.round(absVal * 100) / 100
  const parts = rounded.toFixed(2).split('.')
  const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  const sign = isNegative ? '-' : ''
  return `${sign}${integerPart},${parts[1]}`
}

interface F49VentesParGammesAccessFormProps {
  onClose?: () => void
}

export function F49VentesParGammesAccessForm({ onClose }: F49VentesParGammesAccessFormProps) {
  // Paramètres [Formulaires]![F49 ventes par Games (Prix Achat)]
  const [dateDebut, setDateDebut] = useState<string>('01/11/2026')
  const [dateFin, setDateFin] = useState<string>('08/11/2026')
  const [viewMode, setViewMode] = useState<'dialog' | 'report'>('dialog')
    const [currency, setCurrency] = useState<'€' | 'DH'>('€')
  const [searchTerm, setSearchTerm] = useState<string>('')
  const [reportPageFilter, setReportPageFilter] = useState<'all' | '1' | '2'>('all')

  // Totaux exacts officiels (Capture 3)
  const totalGeneralValeur = 4614657.64
  const totalGeneralTVA = 424593.85

  // Données filtrées
  const filteredData = useMemo(() => {
    return SEED_VENTES_PAR_GAMMES_01_08_NOV.filter((row) => {
      const matchSearch =
        searchTerm === '' || row.gamme.toLowerCase().includes(searchTerm.toLowerCase())
      const matchPage =
        reportPageFilter === 'all' || row.page === (reportPageFilter === '1' ? 1 : 2)
      return matchSearch && matchPage
    })
  }, [searchTerm, reportPageFilter])

  // Sommes calculées dynamiquement pour l'affichage filtré
  const sommeFiltreeValeur = useMemo(() => {
    return filteredData.reduce((acc, row) => acc + row.valeur, 0)
  }, [filteredData])

  const sommeFiltreeTVA = useMemo(() => {
    return filteredData.reduce((acc, row) => acc + row.tva, 0)
  }, [filteredData])

  // Exportation vers Excel
  const handleExportExcel = () => {
    try {
      const wsData = filteredData.map((r) => ({
        Ord: r.ord,
        Gamme: r.gamme,
        Qte: r.qte,
        [`Valeur (${currency})`]: r.valeur,
        TVA: r.tva,
        Page: r.page,
      }))

      // Ligne TOTAL
      wsData.push({
        Ord: '' as any,
        Gamme: 'TOTAL Général',
        Qte: filteredData.reduce((acc, r) => acc + r.qte, 0) as any,
        [`Valeur (${currency})`]: totalGeneralValeur,
        TVA: totalGeneralTVA,
        Page: '' as any,
      })

      const ws = XLSX.utils.json_to_sheet(wsData)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Ventes par Gammes')
      XLSX.writeFile(
        wb,
        `Ventes_Par_Gammes_PA_${dateDebut.replace(/\//g, '-')}_au_${dateFin.replace(/\//g, '-')}.xlsx`
      )
      toast.success('Export Excel des Ventes par Gammes réussi !')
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
      {/* MODE 1 : DIALOGUE OFFICIEL MS ACCESS [F49 ventes par Games (Prix Achat)]   */}
      {/* ========================================================================= */}
      {viewMode === 'dialog' ? (
        <div className="max-w-2xl mx-auto mt-6 bg-[#ece9d8] border-2 border-t-white border-l-white border-r-[#555] border-b-[#555] shadow-xl">
          {/* Bandeau supérieur bleu vif #0000ff identique à la capture 1 */}
          <div className="bg-[#0000ff] text-white px-4 py-2.5 flex items-center justify-between">
            <h1 className="text-xl font-bold tracking-wide">
              Ventes par Games (Prix Achat)
            </h1>
            <div className="flex items-center gap-2">
              <span className="text-[11px] bg-blue-800 text-blue-100 px-2 py-0.5 rounded font-mono">
                Synthèse Gammes
              </span>
            </div>
          </div>

          {/* Corps de la boîte de dialogue */}
          <div className="p-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
              {/* Zone Paramètres : Période Du / Au */}
              <div className="md:col-span-2 space-y-4 pt-2">
                <div className="flex items-center gap-4">
                  <span className="text-[#800000] font-bold text-sm min-w-[70px]">
                    Période :
                  </span>
                  <div className="space-y-3">
                    {/* Du: [01/11/2026] */}
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-bold text-black w-8">Du:</label>
                      <input
                        type="text"
                        value={dateDebut}
                        onChange={(e) => setDateDebut(e.target.value)}
                        className="w-36 px-2 py-1 text-xs font-bold font-mono text-black text-center focus:outline-none"
                        style={accessSunkenBoxStyle}
                      />
                    </div>
                    {/* Au: [08/11/2026] */}
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-bold text-black w-8">Au:</label>
                      <input
                        type="text"
                        value={dateFin}
                        onChange={(e) => setDateFin(e.target.value)}
                        className="w-36 px-2 py-1 text-xs font-bold font-mono text-black text-center focus:outline-none"
                        style={accessSunkenBoxStyle}
                      />
                    </div>
                  </div>
                </div>

                {/* Sélecteur de devise & Options de confort */}
                <div className="pt-4 border-t border-[#c0c0c0] flex flex-wrap items-center gap-3">
                  <span className="text-[11px] text-gray-700 font-semibold">Devise :</span>
                  <button
                    type="button"
                    onClick={() => setCurrency('€')}
                    className={`px-2 py-0.5 text-xs font-bold cursor-pointer ${
                      currency === '€' ? 'bg-[#ffffcc] text-blue-900 border border-blue-900' : 'text-gray-700'
                    }`}
                    style={accessRaisedBtnStyle}
                  >
                    € (Euro)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrency('DH')}
                    className={`px-2 py-0.5 text-xs font-bold cursor-pointer ${
                      currency === 'DH' ? 'bg-[#ffffcc] text-blue-900 border border-blue-900' : 'text-gray-700'
                    }`}
                    style={accessRaisedBtnStyle}
                  >
                    DH (Maroc)
                  </button>
                  </div>
              </div>

              {/* Boutons verticaux à droite */}
              <div className="flex flex-col gap-3 md:pl-4">
                {/* Bouton Imprimer */}
                <button
                  type="button"
                  onClick={() => setViewMode('report')}
                  className="w-full py-2 px-4 text-xs font-bold text-black hover:bg-[#e0ded0] active:bg-[#d0cdc0] flex items-center justify-center gap-2 shadow-sm cursor-pointer whitespace-nowrap"
                  style={accessRaisedBtnStyle}
                >
                  <Printer className="w-4 h-4 text-gray-800 shrink-0" />
                  <span>Imprimer</span>
                </button>

                {/* Bouton Fermer */}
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

            {/* Note informative sur la valorisation au prix d'achat */}
            <div className="mt-8 p-3 bg-[#ffffeb] border border-[#d2d0a0] text-xs text-gray-700 space-y-1">
              <div className="font-bold text-[#000080]">
                ℹ️ Règle de calcul des ventes par gamme :
              </div>
              <div>
                • <span className="font-semibold">Vnet</span> = (QteTotal - TotRend) / UniteVente (Quantité statistique nette vendue)
              </div>
              <div>
                • <span className="font-semibold">Valeur</span> = (QteTotal - TotRend) × PrixUnitaireAchat (Valorisation au Coût d&apos;Achat)
              </div>
              <div>
                • <span className="font-semibold">TVA</span> = VACHAT / (1 + TauxTVA) × TauxTVA
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ========================================================================= */
        /* MODE 2 : ÉTAT OFFICIEL IMPRIMABLE [E49 ventes par Games (Prix Achat)]     */
        /* ========================================================================= */
        <div className="max-w-4xl mx-auto space-y-4">
          {/* Barre d'outils supérieure pour l'aperçu */}
          <div className="print:hidden bg-[#ece9d8] border border-[#808080] p-2 flex flex-wrap items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode('dialog')}
                className="flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-black hover:bg-[#dedad0]"
                style={accessRaisedBtnStyle}
              >
                <ArrowLeft className="w-4 h-4" />
                Retour au dialogue
              </button>

              <div className="h-4 w-px bg-gray-400" />

              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-black hover:bg-[#dedad0]"
                style={accessRaisedBtnStyle}
              >
                <Printer className="w-4 h-4 text-gray-700" />
                Imprimer (A4)
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                className="flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-[#006400] hover:bg-[#dedad0]"
                style={accessRaisedBtnStyle}
              >
                <FileSpreadsheet className="w-4 h-4 text-green-700" />
                Export Excel
              </button>

              </div>

            <div className="flex items-center gap-3">
              {/* Pagination toggle */}
              <div className="flex items-center gap-1 text-xs font-bold">
                <span className="text-gray-700">Page :</span>
                <button
                  type="button"
                  onClick={() => setReportPageFilter('all')}
                  className={`px-2 py-0.5 text-xs font-bold ${
                    reportPageFilter === 'all' ? 'bg-[#ffffcc] text-blue-900 border border-blue-900' : ''
                  }`}
                  style={accessRaisedBtnStyle}
                >
                  Toutes (51)
                </button>
                <button
                  type="button"
                  onClick={() => setReportPageFilter('1')}
                  className={`px-2 py-0.5 text-xs font-bold ${
                    reportPageFilter === '1' ? 'bg-[#ffffcc] text-blue-900 border border-blue-900' : ''
                  }`}
                  style={accessRaisedBtnStyle}
                >
                  Page 1 (40)
                </button>
                <button
                  type="button"
                  onClick={() => setReportPageFilter('2')}
                  className={`px-2 py-0.5 text-xs font-bold ${
                    reportPageFilter === '2' ? 'bg-[#ffffcc] text-blue-900 border border-blue-900' : ''
                  }`}
                  style={accessRaisedBtnStyle}
                >
                  Page 2 (11)
                </button>
              </div>

              {/* Devise */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCurrency(currency === '€' ? 'DH' : '€')}
                  className="px-2 py-0.5 text-xs font-bold text-blue-900"
                  style={accessRaisedBtnStyle}
                >
                  Devise : {currency}
                </button>
              </div>
            </div>
          </div>

          {/* Barre de recherche rapide indépendante */}
          <div className="print:hidden bg-[#f4f3ee] border border-[#808080] px-3 py-1.5 flex items-center gap-2 text-xs">
            <span className="font-bold text-slate-700">Recherche :</span>
            <div className="flex items-center gap-1 bg-white border border-[#7f9db9] px-2 py-0.5">
              <Search className="w-3.5 h-3.5 text-gray-400" />
              <input
                type="text"
                placeholder="Filtrer gamme..."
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

          {/* Feuille de rapport A4 - Fidèle aux Captures 2 et 3 */}
          <div className="bg-white border-2 border-black p-8 shadow-2xl print:border-none print:shadow-none print:p-0 print:m-0 text-black font-sans">
            {/* En-tête officiel du rapport */}
            <div className="mb-6">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-bold text-sm tracking-wide text-black">
                    Dépositaire Danone Nador
                  </h3>
                  <div className="text-xs text-gray-800 mt-2 font-medium">
                    Du <span className="font-bold">{dateDebut}</span> Au{' '}
                    <span className="font-bold">{dateFin}</span>
                  </div>
                </div>

                {/* Titre centré en bleu sérif classique Access */}
                <div className="text-center pr-12">
                  <h1
                    className="text-2xl font-bold tracking-wider text-[#000080]"
                    style={{ fontFamily: 'Georgia, Cambria, "Times New Roman", serif' }}
                  >
                    Etat des Ventes
                  </h1>
                </div>

                <div className="w-20" />
              </div>
            </div>

            {/* Table des gammes */}
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-t-2 border-b-2 border-black text-black">
                  <th className="px-3 py-1.5 text-left font-bold w-[45%]">Gamme</th>
                  <th className="px-3 py-1.5 text-right font-bold w-[18%]">Qte</th>
                  <th className="px-3 py-1.5 text-right font-bold w-[20%]">Valeur</th>
                  <th className="px-3 py-1.5 text-right font-bold w-[17%]">TVA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredData.map((row) => (
                  <tr key={row.ord} className="hover:bg-blue-50/40">
                    {/* Colonne Gamme entourée de son encadré Access classique */}
                    <td className="border border-gray-300 px-3 py-0.5 font-bold text-black text-[11px] whitespace-nowrap">
                      {row.gamme}
                    </td>
                    {/* Colonne Qte */}
                    <td className="border border-gray-300 px-3 py-0.5 text-right font-bold font-mono text-[11px]">
                      {formatQte(row.qte)}
                    </td>
                    {/* Colonne Valeur */}
                    <td className="border border-gray-300 px-3 py-0.5 text-right font-mono font-medium text-[11px] whitespace-nowrap">
                      {formatAmountCurrency(row.valeur, currency)}
                    </td>
                    {/* Colonne TVA */}
                    <td className="border border-gray-300 px-3 py-0.5 text-right font-mono font-medium text-[11px] whitespace-nowrap">
                      {formatTVA(row.tva)}
                    </td>
                  </tr>
                ))}
              </tbody>

              {/* Ligne TOTAL Général (Capture 3) */}
              {(reportPageFilter === 'all' || reportPageFilter === '2') && (
                <tfoot>
                  <tr className="border-t-2 border-b-2 border-black font-bold font-mono text-xs bg-gray-50">
                    <td className="border border-black px-3 py-1.5 text-center font-bold font-sans text-sm">
                      Total
                    </td>
                    <td className="border border-black px-3 py-1.5 text-right font-bold">
                      {formatQte(filteredData.reduce((acc, r) => acc + r.qte, 0))}
                    </td>
                    <td className="border border-black px-3 py-1.5 text-right font-bold text-black text-sm whitespace-nowrap">
                      {searchTerm === ''
                        ? formatAmountCurrency(totalGeneralValeur, currency)
                        : formatAmountCurrency(sommeFiltreeValeur, currency)}
                    </td>
                    <td className="border border-black px-3 py-1.5 text-right font-bold text-black text-sm whitespace-nowrap">
                      {searchTerm === ''
                        ? formatTVA(totalGeneralTVA)
                        : formatTVA(sommeFiltreeTVA)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>

            {/* Pied de page du rapport (Capture 2 & 3) */}
            <div className="mt-8 pt-2 border-t border-gray-300 flex justify-between items-center text-[11px] text-gray-700 italic">
              <div>dimanche 8 novembre 2026</div>
              <div>
                {reportPageFilter === '1'
                  ? 'Page 1 sur 2'
                  : reportPageFilter === '2'
                  ? 'Page 2 sur 2'
                  : 'Page 1 sur 2 (Complet)'}
              </div>
            </div>
          </div>
        </div>
      )}

          </div>
  )
}
