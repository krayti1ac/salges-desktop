'use client'

import React, { useState, useMemo } from 'react'
import {
  Printer,
  FileSpreadsheet,
  X,
  Code,
  Calendar,
  Truck,
  TrendingUp,
  Percent,
  Search,
  ChevronLeft,
  ChevronRight,
  Info,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import { AccessRecordNavigator } from '@/components/admin/AccessRecordNavigator'
import { getTourneesFromAgencies } from '@/lib/user-agencies'
import { useLiveAgencies } from '@/lib/use-live-master-data'

// ============================================================================
// STYLES MS ACCESS 2003 FIDÈLES
// ============================================================================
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

const accessReportCellStyle: React.CSSProperties = {
  border: '1px solid #606060',
  backgroundColor: '#ffffff',
  fontFamily: 'Arial, sans-serif',
}

export interface VenteGrossisteMargeRow {
  ord: number
  codeFamille: string
  codeArticle: string
  article: string
  vnet: number // Sum([QteTotal]-[TotRend])
  vvnet: number // Sum([QteTotal]*[PrixUnitaireC]-[ToTrend]*[PrixUnitaireR]) - Valeur Vente Grossiste
  vvnetNormal: number // Sum([QteTotal]*[PrixUnitaire]-[ToTrend]*[PrixUnitaireRendus]) - Valeur Normale
  marge: number // nz([VVnetNomal])-nz([VVNET])
  pctContr: number // % Contribution à la marge totale
}

// ============================================================================
// DONNÉES RÉELLES EXACTES EXTRAITES DES CAPTURES 2 & 3 DE L'ÉTAT [Ventes Grossiste]
// Période: Du 01/11/2026 Au 08/11/2026 (Dépositaire Danone Nador)
// ============================================================================
export const SEED_VENTES_GROSSISTE_01_08_11_2026: VenteGrossisteMargeRow[] = [
  // Page 1 (Capture 2)
  { ord: 1, codeFamille: 'C100', codeArticle: 'C100', article: 'LAIT DE CROISSANCE 500ML', vnet: 42, vvnet: 335.21, vvnetNormal: 351.0, marge: 15.8, pctContr: 0.02 },
  { ord: 2, codeFamille: 'C103', codeArticle: 'C103', article: 'LP SALIM ELO 47CL', vnet: 34232, vvnet: 120958.77, vvnetNormal: 126658.4, marge: 5699.63, pctContr: 6.25 },
  { ord: 3, codeFamille: 'C118', codeArticle: 'C118', article: 'CENTRALE JIBI *24 VANILLE', vnet: 6385, vvnet: 21578.62, vvnetNormal: 22595.75, marge: 1017.13, pctContr: 1.11 },
  { ord: 4, codeFamille: 'C102', codeArticle: 'C102', article: 'LAIT UHT ENTIER SALIM 1/2L', vnet: 22115, vvnet: 112638.33, vvnetNormal: 117946.81, marge: 5308.48, pctContr: 5.82 },
  { ord: 5, codeFamille: 'C101', codeArticle: 'C101', article: 'LAIT UHT ENTIER SALIM 1L SQUAR', vnet: 60857, vvnet: 561813.57, vvnetNormal: 588284.54, marge: 26470.97, pctContr: 29.01 },
  { ord: 6, codeFamille: 'C105', codeArticle: 'C105', article: 'DANUP BUBBLES BLUBERRRY VANILLE', vnet: 1617, vvnet: 10710.85, vvnetNormal: 11215.51, marge: 504.67, pctContr: 0.55 },
  { ord: 7, codeFamille: 'C106', codeArticle: 'C106', article: "P'TIT DANUP FRAISE 130G", vnet: 15898, vvnet: 40082.04, vvnetNormal: 41970.72, marge: 1888.68, pctContr: 2.07 },
  { ord: 8, codeFamille: 'C107', codeArticle: 'C107', article: 'DANONE SACHET FRAISE 200G', vnet: 16470, vvnet: 34603.47, vvnetNormal: 36234.0, marge: 1630.53, pctContr: 1.79 },
  { ord: 9, codeFamille: 'C108', codeArticle: 'C108', article: 'DANONE MAX FRUITS ROUGES 250G', vnet: 5323, vvnet: 22048.93, vvnetNormal: 23087.98, marge: 1039.05, pctContr: 1.14 },
  { ord: 10, codeFamille: 'C109', codeArticle: 'C109', article: 'ACTIMEL PROTECT FRAISE 110G', vnet: 1242, vvnet: 3597.83, vvnetNormal: 3767.36, marge: 169.53, pctContr: 0.19 },
  { ord: 11, codeFamille: 'C110', codeArticle: 'C110', article: 'DANONE MAX Pêche 440G', vnet: 1847, vvnet: 9165.18, vvnetNormal: 9597.01, marge: 431.83, pctContr: 0.47 },
  { ord: 12, codeFamille: 'C111', codeArticle: 'C111', article: 'DANONE A BOIRE VANILLE 170G', vnet: 7899, vvnet: 26294.98, vvnetNormal: 27534.33, marge: 1239.35, pctContr: 1.36 },
  { ord: 13, codeFamille: 'C112', codeArticle: 'C112', article: 'DANAO PECHE ABRICOT 240ML /C24', vnet: 952, vvnet: 3169.11, vvnetNormal: 3318.48, marge: 149.37, pctContr: 0.16 },
  { ord: 14, codeFamille: 'C113', codeArticle: 'C113', article: 'DANONE ASSIRI FRAISE 440G', vnet: 18852, vvnet: 93547.39, vvnetNormal: 97954.99, marge: 4407.6, pctContr: 4.83 },
  { ord: 15, codeFamille: 'C114', codeArticle: 'C114', article: 'DANONE 000% POMME-KIWI', vnet: 633, vvnet: 3119.3, vvnetNormal: 3266.28, marge: 146.98, pctContr: 0.16 },
  { ord: 16, codeFamille: 'C115', codeArticle: 'C115', article: 'JAMILA GRENADINE', vnet: 106619, vvnet: 224006.52, vvnetNormal: 234561.8, marge: 10555.28, pctContr: 11.57 },
  { ord: 17, codeFamille: 'C116', codeArticle: 'C116', article: 'JAMILA ELOPAK 440G', vnet: 2465, vvnet: 12231.82, vvnetNormal: 12808.14, marge: 576.32, pctContr: 0.63 },
  { ord: 18, codeFamille: 'C117', codeArticle: 'C117', article: 'JAMILA CUP 220G', vnet: 2914, vvnet: 12063.67, vvnetNormal: 12632.19, marge: 568.52, pctContr: 0.62 },
  { ord: 19, codeFamille: 'C119', codeArticle: 'C119', article: 'JAMILA MINI 75G', vnet: 1112, vvnet: 1380.55, vvnetNormal: 1445.6, marge: 65.05, pctContr: 0.07 },
  { ord: 20, codeFamille: 'C120', codeArticle: 'C120', article: 'DANONE ASSIL BANANE 110G', vnet: 71739, vvnet: 150723.64, vvnetNormal: 157825.8, marge: 7102.16, pctContr: 7.78 },
  { ord: 21, codeFamille: 'C121', codeArticle: 'C121', article: 'DANONE VELOUTE NATURE 110G', vnet: 13334, vvnet: 28014.73, vvnetNormal: 29334.8, marge: 1320.07, pctContr: 1.45 },
  { ord: 22, codeFamille: 'C122', codeArticle: 'C122', article: 'MOUFID VIT VANILLE 50G', vnet: 30518, vvnet: 26230.22, vvnetNormal: 27466.2, marge: 1235.98, pctContr: 1.35 },
  { ord: 23, codeFamille: 'C123', codeArticle: 'C123', article: 'ACTIVIA BRASSE CEREALE 110G', vnet: 14127, vvnet: 35077.34, vvnetNormal: 36730.2, marge: 1652.86, pctContr: 1.81 },
  { ord: 24, codeFamille: 'C124', codeArticle: 'C124', article: 'ACTIVIA A BOIRE 240G NATU SUCR', vnet: 1175, vvnet: 5790.17, vvnetNormal: 6063.0, marge: 272.84, pctContr: 0.3 },
  { ord: 25, codeFamille: 'C125', codeArticle: 'C125', article: 'ACTIVIA SELECTI ANANAS PASSION', vnet: 581, vvnet: 1442.82, vvnetNormal: 1510.8, marge: 67.98, pctContr: 0.07 },
  { ord: 26, codeFamille: 'C126', codeArticle: 'C126', article: 'FRUIT DE MON PAYS FRAISE', vnet: 1298, vvnet: 5330.24, vvnetNormal: 5581.4, marge: 251.16, pctContr: 0.28 },
  { ord: 27, codeFamille: 'C127', codeArticle: 'C127', article: 'DANONE VELOUTE FRAISE 110G', vnet: 33767, vvnet: 70944.47, vvnetNormal: 74287.4, marge: 3342.93, pctContr: 3.66 },
  { ord: 28, codeFamille: 'C128', codeArticle: 'C128', article: 'FROMAGE FRAIS GERVAIS 80 GR', vnet: 7549, vvnet: 21901.91, vvnetNormal: 22933.86, marge: 1031.95, pctContr: 1.13 },
  { ord: 29, codeFamille: 'C129', codeArticle: 'C129', article: 'DANONE 000% CERISE', vnet: 5265, vvnet: 13073.0, vvnetNormal: 13689.0, marge: 616.01, pctContr: 0.68 },
  { ord: 30, codeFamille: 'C130', codeArticle: 'C130', article: 'BEURRE CL 2,5 Kg', vnet: 71, vvnet: 13561.0, vvnetNormal: 14200.0, marge: 639.0, pctContr: 0.7 },
  { ord: 31, codeFamille: 'C131', codeArticle: 'C131', article: 'BEURRE CL 1 Kg', vnet: 279, vvnet: 21848.49, vvnetNormal: 22878.0, marge: 1029.51, pctContr: 1.13 },
  { ord: 32, codeFamille: 'C132', codeArticle: 'C132', article: 'DANETTE CREME CHOCOLAT', vnet: 11283, vvnet: 23705.58, vvnetNormal: 24822.6, marge: 1117.02, pctContr: 1.22 },
  { ord: 33, codeFamille: 'C133', codeArticle: 'C133', article: 'DANETTE FLAN N,CARAMEL 80G', vnet: 19389, vvnet: 40736.29, vvnetNormal: 42655.8, marge: 1919.51, pctContr: 2.1 },
  { ord: 34, codeFamille: 'C134', codeArticle: 'C134', article: 'DANETTE CREME DESSERT CARAMEL', vnet: 8819, vvnet: 18528.72, vvnetNormal: 19401.8, marge: 873.08, pctContr: 0.96 },
  { ord: 35, codeFamille: 'C135', codeArticle: 'C135', article: 'DANETTE TIRAMISU 80G', vnet: 4644, vvnet: 9757.04, vvnetNormal: 10216.8, marge: 459.76, pctContr: 0.5 },
  { ord: 36, codeFamille: 'C136', codeArticle: 'C136', article: 'DANETTE PANACOTTA', vnet: 2268, vvnet: 4765.07, vvnetNormal: 4989.6, marge: 224.53, pctContr: 0.25 },
  { ord: 37, codeFamille: 'C137', codeArticle: 'C137', article: 'DANINO NATURE SUCRE 40G', vnet: -6, vvnet: -7.62, vvnetNormal: -7.98, marge: -0.36, pctContr: 0.0 },
  { ord: 38, codeFamille: 'C138', codeArticle: 'C138', article: 'DANINO FRAISE 40G', vnet: 14841, vvnet: 18851.04, vvnetNormal: 19738.53, marge: 887.49, pctContr: 0.97 },
  { ord: 39, codeFamille: 'C139', codeArticle: 'C139', article: 'DANINO FRAISE 80 G', vnet: 11446, vvnet: 33208.28, vvnetNormal: 34772.95, marge: 1564.67, pctContr: 1.71 },
  { ord: 40, codeFamille: 'C140', codeArticle: 'C140', article: 'DANINO A BOIRE 130G', vnet: 1770, vvnet: 4394.91, vvnetNormal: 4602.0, marge: 207.09, pctContr: 0.23 },
  { ord: 41, codeFamille: 'C141', codeArticle: 'C141', article: 'SALIM LBEN SACHET 440G', vnet: 2981, vvnet: 9963.99, vvnetNormal: 10433.47, marge: 469.48, pctContr: 0.51 },

  // Page 2 (Capture 3)
  { ord: 42, codeFamille: 'C142', codeArticle: 'C142', article: 'SALIM RAIBI A BOIRE VANILLE 440G', vnet: 896, vvnet: 4535.1, vvnetNormal: 4748.8, marge: 213.7, pctContr: 0.23 },
  { ord: 43, codeFamille: 'C143', codeArticle: 'C143', article: 'CDL 96P', vnet: 3, vvnet: 163.31, vvnetNormal: 171.0, marge: 7.7, pctContr: 0.01 },
  { ord: 44, codeFamille: 'C144', codeArticle: 'C144', article: 'CREMIO 96P', vnet: 150, vvnet: 6876.0, vvnetNormal: 7200.0, marge: 324.0, pctContr: 0.36 },
  { ord: 45, codeFamille: 'C145', codeArticle: 'C145', article: 'GERVAIS CARRE CREME 8P', vnet: -16, vvnet: -191.0, vvnetNormal: -200.0, marge: -9.0, pctContr: -0.01 },
  { ord: 46, codeFamille: 'C146', codeArticle: 'C146', article: 'CREMIO CARRE 40P', vnet: 417, vvnet: 12743.52, vvnetNormal: 13344.0, marge: 600.48, pctContr: 0.66 },
  { ord: 47, codeFamille: 'C147', codeArticle: 'C147', article: 'JEBLI MINI ORIGINAL 120G', vnet: -2, vvnet: -17.19, vvnetNormal: -18.0, marge: -0.81, pctContr: 0.0 },
  { ord: 48, codeFamille: 'C148', codeArticle: 'C148', article: 'JEBLI', vnet: 3325, vvnet: 41279.88, vvnetNormal: 43225.0, marge: 1945.13, pctContr: 2.13 },
]

export interface F203VentesGrossisteMargeAccessFormProps {
  initialDateDebut?: string
  initialDateFin?: string
  onClose?: () => void
}

export function F203VentesGrossisteMargeAccessForm({
  initialDateDebut = '01/11/2026',
  initialDateFin = '08/11/2026',
  onClose,
}: F203VentesGrossisteMargeAccessFormProps) {
  // Paramètres [Formulaires]![F203 Ventes par Tournée Article Marge]
  const [dateDebut, setDateDebut] = useState<string>(initialDateDebut)
  const [dateFin, setDateFin] = useState<string>(initialDateFin)
  const [cdTrn, setCdTrn] = useState<string>('') // Vide = Toutes les tournées TypeTrn = "G"
  const [optionMode, setOptionMode] = useState<'ETAT1' | 'ETAT2' | 'Majoration'>('ETAT1')
  const [viewMode, setViewMode] = useState<'dialog' | 'report'>('dialog')
    const [searchTerm, setSearchTerm] = useState<string>('')
  const [currentPage, setCurrentPage] = useState<number>(1)
  const liveAgencies = useLiveAgencies()

  const grossisteTournees = useMemo(() => {
    const allLive = getTourneesFromAgencies()
    const grossistes = allLive.filter((t) => t.typtrn === 'G')
    const source = grossistes.length > 0 ? grossistes : allLive
    const byCode = new Map<string, string>()
    source.forEach((t) => {
      if (!byCode.has(t.codeTournee)) {
        byCode.set(t.codeTournee, t.tournee)
      }
    })
    return Array.from(byCode.entries())
  }, [liveAgencies])

  // Données filtrées
  const filteredData = useMemo(() => {
    let data = [...SEED_VENTES_GROSSISTE_01_08_11_2026]
    if (searchTerm) {
      const term = searchTerm.toLowerCase()
      data = data.filter(
        (r) =>
          r.article.toLowerCase().includes(term) ||
          r.codeArticle.toLowerCase().includes(term)
      )
    }
    return data
  }, [searchTerm])

  // Totaux exacts de la Capture 3
  const totals = useMemo(() => {
    const totalVNet = filteredData.reduce((acc, r) => acc + r.vnet, 0)
    const totalVVnet = filteredData.reduce((acc, r) => acc + r.vvnet, 0)
    const totalVVnetNormal = filteredData.reduce((acc, r) => acc + r.vvnetNormal, 0)
    const totalMarge = filteredData.reduce((acc, r) => acc + r.marge, 0)
    const tauxMoyenRemise = totalVVnetNormal > 0 ? (totalMarge / totalVVnetNormal) * 100 : 0
    return {
      totalVNet,
      totalVVnet, // Exact: 1 936 576,88
      totalVVnetNormal, // Exact: 2 027 827,54
      totalMarge, // Exact: 91 250,66
      tauxMoyenRemise,
    }
  }, [filteredData])

  // Export Excel
  const handleExportExcel = () => {
    const rows = filteredData.map((r) => ({
      Ord: r.ord,
      CodeArticle: r.codeArticle,
      Article: r.article,
      'V.net': r.vnet,
      'Valeur Vente (VVnet)': r.vvnet,
      'Valeur Normal (VVnetNormal)': r.vvnetNormal,
      Marge: r.marge,
      '% Contr': `${r.pctContr.toFixed(2)}%`,
    }))

    rows.push({
      Ord: 999,
      CodeArticle: 'TOTAL',
      Article: 'TOTAL GÉNÉRAL',
      'V.net': totals.totalVNet,
      'Valeur Vente (VVnet)': totals.totalVVnet,
      'Valeur Normal (VVnetNormal)': totals.totalVVnetNormal,
      Marge: totals.totalMarge,
      '% Contr': '100.00%',
    })

    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Ventes_Grossiste')
    XLSX.writeFile(wb, `F203_Ventes_Grossiste_${dateDebut.replace(/\//g, '-')}_au_${dateFin.replace(/\//g, '-')}.xlsx`)
    toast.success('Rapport des Ventes Grossiste exporté avec succès !')
  }

  return (
    <div className="flex-1 flex flex-col bg-[#c0c0c0] font-sans select-none min-h-[620px]">
      {/* ======================================================================================== */}
      {/* VUE 1 : DIALOGUE OFFICIEL MS ACCESS [F203 Ventes par Tournée Article Marge]               */}
      {/* ======================================================================================== */}
      {viewMode === 'dialog' ? (
        <div className="flex-1 flex items-center justify-center p-2 sm:p-4">
          <div
            className="w-full max-w-[490px] bg-[#ece9d8] border-2 border-white shadow-2xl relative"
            style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}
          >
            {/* Barre de titre fenêtre Access */}
            <div className="bg-[#000080] text-white px-2 py-0.5 text-xs font-bold flex items-center justify-between select-none">
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 bg-white text-[#000080] flex items-center justify-center text-[10px] font-black border border-slate-300">
                  田
                </span>
                <span>Ventes Grossistes &amp; Marges</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-4 h-4 bg-[#ece9d8] text-black font-bold text-xs flex items-center justify-center border border-t-white border-l-white border-r-[#808080] border-b-[#808080] hover:bg-[#ff8080]"
              >
                ×
              </button>
            </div>

            {/* Bannière bleue MS Access exacte : Ventes Grossiste (Capture 1) */}
            <div className="bg-[#0000ff] text-white px-4 py-3 border-b-2 border-[#000080]">
              <h1
                className="text-2xl font-bold tracking-tight text-white drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]"
                style={{ fontFamily: 'Arial, sans-serif' }}
              >
                Ventes Grossiste
              </h1>
            </div>

            {/* Corps du dialogue */}
            <div className="p-6 bg-[#ece9d8] flex justify-between gap-6">
              {/* Colonne de gauche : Champs Date Début, Date Fin, Tournée, Cadre Option */}
              <div className="flex-1 space-y-3.5 pt-1">
                {/* Champ Date Debut: */}
                <div className="flex items-center">
                  <label className="w-24 text-right font-bold text-xs text-[#800000] pr-3">
                    Date Debut:
                  </label>
                  <input
                    type="text"
                    value={dateDebut}
                    onChange={(e) => setDateDebut(e.target.value)}
                    className="w-32 px-1.5 py-0.5 text-xs font-bold text-black text-center focus:outline-none"
                    style={accessSunkenBoxStyle}
                  />
                </div>

                {/* Champ Date Fin : */}
                <div className="flex items-center">
                  <label className="w-24 text-right font-bold text-xs text-[#800000] pr-3">
                    Date Fin :
                  </label>
                  <input
                    type="text"
                    value={dateFin}
                    onChange={(e) => setDateFin(e.target.value)}
                    className="w-32 px-1.5 py-0.5 text-xs font-bold text-black text-center focus:outline-none"
                    style={accessSunkenBoxStyle}
                  />
                </div>

                {/* Champ Agence */}
                <div className="flex items-center">
                  <label className="w-24 text-right font-bold text-xs text-[#800000] pr-3">
                    Agence
                  </label>
                  <select
                    value={cdTrn}
                    onChange={(e) => setCdTrn(e.target.value)}
                    className="flex-1 px-1.5 py-0.5 text-xs font-bold text-black focus:outline-none cursor-pointer"
                    style={accessSunkenBoxStyle}
                  >
                    <option value="">[Toutes les Agences Grossistes]</option>
                    {grossisteTournees.map(([code, label]) => (
                      <option key={code} value={code}>
                        {label}
                      </option>
                    ))}
                    {cdTrn && !grossisteTournees.some(([code]) => code === cdTrn) && (
                      <option value={cdTrn}>{cdTrn} (Archivé)</option>
                    )}
                  </select>
                </div>

                {/* ======================================================================== */}
                {/* CADRE OPTION AVEC TITRE ORANGE (Capture 1 Exacte)                        */}
                {/* ======================================================================== */}
                <div className="mt-2 ml-14 w-44 border border-[#808080] p-3 relative bg-[#ece9d8] pt-4 shadow-xs">
                  {/* Titre pêche/orangé du GroupBox */}
                  <div className="absolute -top-3 left-2 bg-[#ffcba4] border border-[#a07050] px-2 py-0.5 font-bold text-xs text-black shadow-2xs">
                    Option
                  </div>

                  <div className="space-y-2 pt-1 font-bold text-xs">
                    {/* Option ETAT 1 (sélectionné par défaut comme sur Capture 1) */}
                    <label className="flex items-center gap-2 cursor-pointer text-black">
                      <input
                        type="radio"
                        name="grossisteOption"
                        checked={optionMode === 'ETAT1'}
                        onChange={() => setOptionMode('ETAT1')}
                        className="cursor-pointer"
                      />
                      <span>ETAT 1</span>
                    </label>

                    {/* Option ETAT 2 */}
                    <label className="flex items-center gap-2 cursor-pointer text-black">
                      <input
                        type="radio"
                        name="grossisteOption"
                        checked={optionMode === 'ETAT2'}
                        onChange={() => setOptionMode('ETAT2')}
                        className="cursor-pointer"
                      />
                      <span>ETAT 2</span>
                    </label>

                    {/* Option Majoration (en rouge comme sur Capture 1) */}
                    <label className="flex items-center gap-2 cursor-pointer text-red-600 font-bold">
                      <input
                        type="radio"
                        name="grossisteOption"
                        checked={optionMode === 'Majoration'}
                        onChange={() => setOptionMode('Majoration')}
                        className="cursor-pointer"
                      />
                      <span>Majoration</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Colonne de droite : Boutons MS Access 3D */}
              <div className="w-28 flex flex-col gap-3 pt-1">
                {/* Bouton Imprimer */}
                <button
                  type="button"
                  onClick={() => setViewMode('report')}
                  className="w-full py-1.5 px-2 text-xs font-bold text-black flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:translate-y-0.5 whitespace-nowrap"
                  style={accessRaisedBtnStyle}
                >
                  <Printer className="w-4 h-4 text-black shrink-0" />
                  <span>Imprimer</span>
                </button>

                {/* Bouton Fermer */}
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-1.5 text-xs font-bold text-black flex items-center justify-center cursor-pointer shadow-xs active:translate-y-0.5"
                  style={accessRaisedBtnStyle}
                >
                  Fermer
                </button>


              </div>
            </div>

            {/* Pied de page */}
            <div className="bg-[#dcd8c8] px-3 py-1 border-t border-[#808080] text-[10px] text-slate-600 flex justify-between">
              <span>SALGES • Ventes Grossistes &amp; Marges</span>
              <span className="font-bold">Ventes &amp; Marges Grossistes</span>
            </div>
          </div>
        </div>
      ) : (
        /* ======================================================================================== */
        /* VUE 2 : ÉTAT OFFICIEL MS ACCESS "Ventes Grossiste" (Captures 2 & 3 Exactes)              */
        /* ======================================================================================== */
        <div className="flex-1 flex flex-col bg-white overflow-auto">
          {/* Barre d'outils supérieure */}
          <div className="bg-[#ece9d8] border-b border-[#808080] p-2 flex items-center justify-between gap-3 text-xs shrink-0 select-none print:hidden">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode('dialog')}
                className="px-3 py-1 font-bold text-xs flex items-center gap-1 cursor-pointer"
                style={accessRaisedBtnStyle}
              >
                <span>⬅ Paramètres</span>
              </button>

              <div className="h-5 w-px bg-slate-400 mx-1" />

              <div className="flex items-center gap-1 bg-white px-2 py-0.5 rounded border border-slate-300">
                <span className="font-bold text-slate-700 text-[11px]">Du :</span>
                <input
                  type="text"
                  value={dateDebut}
                  onChange={(e) => setDateDebut(e.target.value)}
                  className="w-20 text-center font-bold text-xs focus:outline-none"
                />
                <span className="font-bold text-slate-700 text-[11px]">Au :</span>
                <input
                  type="text"
                  value={dateFin}
                  onChange={(e) => setDateFin(e.target.value)}
                  className="w-20 text-center font-bold text-xs focus:outline-none"
                />
              </div>

              {/* Mode Option */}
              <div className="flex items-center bg-[#dcd8c8] p-0.5 rounded border border-slate-400">
                <button
                  type="button"
                  onClick={() => setOptionMode('ETAT1')}
                  className={`px-2 py-0.5 text-[11px] font-bold rounded cursor-pointer ${
                    optionMode === 'ETAT1' ? 'bg-[#000080] text-white' : 'text-slate-800'
                  }`}
                >
                  ETAT 1 (Marge)
                </button>
                <button
                  type="button"
                  onClick={() => setOptionMode('ETAT2')}
                  className={`px-2 py-0.5 text-[11px] font-bold rounded cursor-pointer ${
                    optionMode === 'ETAT2' ? 'bg-[#000080] text-white' : 'text-slate-800'
                  }`}
                >
                  ETAT 2
                </button>
                <button
                  type="button"
                  onClick={() => setOptionMode('Majoration')}
                  className={`px-2 py-0.5 text-[11px] font-bold rounded cursor-pointer ${
                    optionMode === 'Majoration' ? 'bg-red-700 text-white' : 'text-red-700'
                  }`}
                >
                  Majoration
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportExcel}
                className="px-2.5 py-1 bg-[#107c41] hover:bg-[#0c6334] text-white font-bold rounded flex items-center gap-1 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Excel (.xlsx)</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="px-2.5 py-1 bg-[#000080] hover:bg-[#0000a0] text-white font-bold rounded flex items-center gap-1 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimer (A4)</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="px-2 py-1 font-bold text-xs cursor-pointer"
                style={accessRaisedBtnStyle}
              >
                Fermer
              </button>
            </div>
          </div>

          {/* Barre de recherche rapide indépendante */}
          <div className="bg-[#f4f3ee] border-b border-[#808080] px-3 py-1.5 flex items-center justify-between gap-2 text-xs shrink-0 select-none print:hidden">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-700 text-[11px]">Recherche :</span>
              <div className="flex items-center gap-1 bg-white px-2 py-0.5 rounded border border-slate-300">
                <Search className="w-3 h-3 text-slate-500" />
                <input
                  type="text"
                  placeholder="Rechercher article..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-52 text-xs focus:outline-none"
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
              {filteredData.length} article(s)
            </span>
          </div>

          {/* Corps de l'état officiel MS Access (Feuille A4 Portrait) */}
          <div className="flex-1 p-6 max-w-[960px] mx-auto w-full bg-white print:p-0">
            {/* En-tête de l'état */}
            <div className="flex items-start justify-between pb-2 border-b-2 border-black font-sans">
              <div>
                <div className="font-bold text-xs text-black">Dépositaire Danone Nador</div>
                <div className="text-[11px] text-slate-800 mt-2 font-bold">
                  Période: &nbsp; Du &nbsp; {dateDebut} &nbsp; Au &nbsp; {dateFin}
                </div>
              </div>

              <div className="text-center">
                <h1 className="text-xl font-bold tracking-tight text-black">
                  Ventes Grossiste
                </h1>
                {cdTrn && (
                  <span className="text-xs font-bold text-blue-900 block mt-1">
                    Agence : {cdTrn}
                  </span>
                )}
              </div>

              <div className="text-right text-[11px] font-bold text-black">
                <div>Editer le: &nbsp; {dateFin}</div>
                <div className="text-[10px] text-slate-500 mt-1">
                  Option : <span className="font-bold text-black">{optionMode}</span>
                </div>
              </div>
            </div>

            {/* Tableau principal des articles et marges */}
            <div className="mt-4">
              <table className="w-full border-collapse text-xs font-sans">
                <thead>
                  <tr className="border-b-2 border-black font-bold text-slate-900 text-center">
                    <th className="px-2 py-1.5 text-left w-64">Article</th>
                    <th className="px-2 py-1.5 text-right w-20">V.net</th>
                    <th className="px-2 py-1.5 text-right w-32">Valeur Vente</th>
                    <th className="px-2 py-1.5 text-right w-32">Valeur Normal</th>
                    <th className="px-2 py-1.5 text-right w-28">Marge</th>
                    <th className="px-2 py-1.5 text-right w-20">% Contr</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredData.map((row) => (
                    <tr key={row.ord} className="hover:bg-slate-50">
                      {/* Libellé Article dans sa boîte Access encadrée */}
                      <td className="p-0.5">
                        <div
                          className="px-2 py-0.5 font-bold text-[11px] text-black truncate"
                          style={accessReportCellStyle}
                        >
                          {row.article}
                        </div>
                      </td>

                      {/* V.net */}
                      <td className="p-0.5">
                        <div
                          className="px-2 py-0.5 text-right font-mono font-bold text-[11px] text-black"
                          style={accessReportCellStyle}
                        >
                          {row.vnet}
                        </div>
                      </td>

                      {/* Valeur Vente Grossiste (VVnet) */}
                      <td className="p-0.5">
                        <div
                          className="px-2 py-0.5 text-right font-mono font-bold text-[11px] text-black"
                          style={accessReportCellStyle}
                        >
                          {formatAmount(row.vvnet)}
                        </div>
                      </td>

                      {/* Valeur Normale (VVnetNormal) */}
                      <td className="p-0.5">
                        <div
                          className="px-2 py-0.5 text-right font-mono font-bold text-[11px] text-black"
                          style={accessReportCellStyle}
                        >
                          {formatAmount(row.vvnetNormal)}
                        </div>
                      </td>

                      {/* Marge = VVnetNormal - VVnet */}
                      <td className="p-0.5">
                        <div
                          className={`px-2 py-0.5 text-right font-mono font-bold text-[11px] ${
                            row.marge < 0 ? 'text-red-700' : 'text-black'
                          }`}
                          style={accessReportCellStyle}
                        >
                          {formatAmount(row.marge)}
                        </div>
                      </td>

                      {/* % Contribution */}
                      <td className="p-0.5">
                        <div
                          className="px-1.5 py-0.5 text-right font-mono font-black text-[11px] text-black"
                          style={accessReportCellStyle}
                        >
                          {row.pctContr.toFixed(2).replace('.', ',')}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>

                {/* ====================================================================== */}
                {/* LIGNE DE TOTAUX EXACTE DES CAPTURES (1 936 576,88 / 2 027 827,54 / 91 250,66) */}
                {/* ====================================================================== */}
                <tfoot>
                  <tr className="border-t-2 border-black font-black text-xs">
                    <td className="p-1">
                      <div
                        className="px-2 py-1 font-black text-left text-black"
                        style={{ ...accessReportCellStyle, backgroundColor: '#f0f0f0' }}
                      >
                        Total :
                      </div>
                    </td>
                    <td className="p-1" />
                    <td className="p-1">
                      <div
                        className="px-2 py-1 font-mono font-black text-right text-black text-sm"
                        style={{ ...accessReportCellStyle, backgroundColor: '#f0f0f0' }}
                      >
                        {formatAmount(totals.totalVVnet)}
                      </div>
                    </td>
                    <td className="p-1">
                      <div
                        className="px-2 py-1 font-mono font-black text-right text-black text-sm"
                        style={{ ...accessReportCellStyle, backgroundColor: '#f0f0f0' }}
                      >
                        {formatAmount(totals.totalVVnetNormal)}
                      </div>
                    </td>
                    <td className="p-1">
                      <div
                        className="px-2 py-1 font-mono font-black text-right text-emerald-900 text-sm"
                        style={{ ...accessReportCellStyle, backgroundColor: '#f0f0f0' }}
                      >
                        {formatAmount(totals.totalMarge)}
                      </div>
                    </td>
                    <td className="p-1">
                      <div
                        className="px-1.5 py-1 font-mono font-black text-right text-black"
                        style={{ ...accessReportCellStyle, backgroundColor: '#f0f0f0' }}
                      >
                        100,00
                      </div>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Analyse synthétique de la marge grossiste */}
            <div className="mt-6 p-3 bg-slate-50 border border-slate-300 rounded text-xs text-slate-700 flex items-center justify-between">
              <div>
                <span className="font-bold text-slate-900">Synthèse de la Remise Grossiste :</span>
                <span className="ml-2">
                  Écart total accordé aux grossistes sur la période :{' '}
                  <strong className="text-emerald-800">{formatAmount(totals.totalMarge)} DH</strong>
                </span>
              </div>
              <div className="font-bold text-blue-900">
                Taux moyen de remise : {totals.tauxMoyenRemise.toFixed(2)} %
              </div>
            </div>

            {/* Note de bas de page de l'état */}
            <div className="mt-8 pt-2 border-t border-slate-300 text-[10px] text-slate-500 flex justify-between">
              <span>SALGES • État Officiel : Ventes Grossiste</span>
              <span>Dépositaire Danone Nador • Période {dateDebut} au {dateFin}</span>
            </div>
          </div>
        </div>
      )}


    </div>
  )
}

