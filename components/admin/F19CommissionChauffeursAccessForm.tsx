'use client'

import React, { useState, useMemo, useEffect } from 'react'
import {
  Printer,
  FileSpreadsheet,
  X,
  Code,
  Calendar,
  Truck,
  User,
  Search,
  ChevronLeft,
  ChevronRight,
  Info,
  DollarSign,
  Percent,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import { getVendeursList, resolveDisplayVendeur, type VendeurRecord } from '@/lib/master-dropdowns'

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

// ============================================================================
// INTERFACES & DONNÉES RÉELLES EXTRAITES DES CAPTURES 2 & 3
// Chauffeur : 027:ABDELAILAH BOUKATCHA (Période : Du 01/11/2026 Au 08/11/2026)
// Total Valeur = 129 894,42 DH | Total Commission = 571,74 DH (0,44%)
// ============================================================================
export interface CommissionChauffeurRow {
  ordF: number
  gamme: string
  venteQte: number // Vnet
  venteVal: number // VVnet
  tauxComis: number // TauxComis
  commisVal: number // VenteQte * TauxComis
}

export const SEED_COMMISSIONS_CHAUFFEUR_027_01_08_11_2026: CommissionChauffeurRow[] = [
  { ordF: 1, gamme: 'LP SALIM ELO 47CL', venteQte: 1021.50, venteVal: 7559.10, tauxComis: 0.014000, commisVal: 14.30 },
  { ordF: 2, gamme: 'CENTRALE JIBI', venteQte: 600.00, venteVal: 2130.00, tauxComis: 0.012000, commisVal: 7.20 },
  { ordF: 3, gamme: 'LAIT DE CROISSANCE 500ML', venteQte: 6.00, venteVal: 100.29, tauxComis: 0.010000, commisVal: 0.06 },
  { ordF: 4, gamme: 'LAIT UHT SALIM 1L', venteQte: 1573.00, venteVal: 15205.72, tauxComis: 0.014000, commisVal: 22.02 },
  { ordF: 5, gamme: 'LAIT UHT ENTIER SALIM 1L SQU', venteQte: 1145.00, venteVal: 11068.37, tauxComis: 0.014000, commisVal: 16.03 },
  { ordF: 6, gamme: 'LAIT UHT ENTIER SALIM 1/2L', venteQte: 372.00, venteVal: 3967.98, tauxComis: 0.015000, commisVal: 5.58 },
  { ordF: 7, gamme: 'DANONE MAX 250G', venteQte: 671.00, venteVal: 2910.40, tauxComis: 0.017000, commisVal: 11.41 },
  { ordF: 8, gamme: 'DANONE MAX 440G', venteQte: 134.00, venteVal: 696.26, tauxComis: 0.017000, commisVal: 2.28 },
  { ordF: 9, gamme: 'DANAO 240 ML', venteQte: 108.00, venteVal: 376.47, tauxComis: 0.017000, commisVal: 1.84 },
  { ordF: 10, gamme: 'DANUP BUBBLES', venteQte: 95.00, venteVal: 658.92, tauxComis: 0.170000, commisVal: 16.15 },
  { ordF: 11, gamme: 'DANONE A BOIRE 170 g', venteQte: 1299.00, venteVal: 4528.05, tauxComis: 0.017000, commisVal: 22.08 },
  { ordF: 12, gamme: "P'TIT DANUP 130 G", venteQte: 568.00, venteVal: 1499.52, tauxComis: 0.017000, commisVal: 9.66 },
  { ordF: 13, gamme: 'ACTIMEL 100G', venteQte: 384.00, venteVal: 1164.79, tauxComis: 0.017000, commisVal: 6.53 },
  { ordF: 14, gamme: 'DANONE ASSIRI SACHET 200G', venteQte: 388.00, venteVal: 853.60, tauxComis: 0.017000, commisVal: 6.60 },
  { ordF: 15, gamme: 'ASSIRI TETRA 440G', venteQte: 1427.00, venteVal: 7414.69, tauxComis: 0.017000, commisVal: 24.26 },
  { ordF: 16, gamme: 'SALIM RAIBI A BOIRE 440G', venteQte: 27.00, venteVal: 143.10, tauxComis: 0.017000, commisVal: 0.46 },
  { ordF: 17, gamme: 'JAMILA GRENADINE', venteQte: 6856.00, venteVal: 15083.20, tauxComis: 0.015000, commisVal: 102.84 },
  { ordF: 18, gamme: 'JAMILA ELOPAK 440G', venteQte: 228.00, venteVal: 1184.69, tauxComis: 0.017000, commisVal: 3.88 },
  { ordF: 19, gamme: 'JAMILA CUP 220G', venteQte: 370.00, venteVal: 1603.95, tauxComis: 0.017000, commisVal: 6.29 },
  { ordF: 20, gamme: 'JAMILA MINI 75G', venteQte: 84.00, venteVal: 109.20, tauxComis: 0.017000, commisVal: 1.43 },
  { ordF: 21, gamme: 'DANONE ASSIL 110G', venteQte: 5549.00, venteVal: 12207.80, tauxComis: 0.015000, commisVal: 83.23 },
  { ordF: 22, gamme: 'DANONE VELOUTE 110g', venteQte: 1677.00, venteVal: 3689.40, tauxComis: 0.015000, commisVal: 25.15 },
  { ordF: 23, gamme: 'DANONE NATURE 110G', venteQte: 832.00, venteVal: 1830.40, tauxComis: 0.015000, commisVal: 12.48 },
  { ordF: 24, gamme: 'DANONE 00% 105G', venteQte: 492.00, venteVal: 1279.20, tauxComis: 0.017000, commisVal: 8.36 },
  { ordF: 25, gamme: 'DANONE 000%', venteQte: 116.00, venteVal: 598.56, tauxComis: 0.017000, commisVal: 1.97 },
  { ordF: 26, gamme: 'MOUFID VITA, 50G', venteQte: 840.00, venteVal: 756.00, tauxComis: 0.017000, commisVal: 14.28 },
  { ordF: 27, gamme: 'ACTIVIA BRASSE CEREALE 110', venteQte: 977.00, venteVal: 2540.20, tauxComis: 0.017000, commisVal: 16.61 },
  { ordF: 28, gamme: 'ACTIVIA SELECTION', venteQte: 301.00, venteVal: 782.60, tauxComis: 0.017000, commisVal: 5.12 },
  { ordF: 29, gamme: 'ACTIVIA A BOIRE 240G', venteQte: 238.00, venteVal: 1228.08, tauxComis: 0.017000, commisVal: 4.05 },
  { ordF: 30, gamme: 'FRUIT DE MON PAYS', venteQte: 182.00, venteVal: 782.60, tauxComis: 0.017000, commisVal: 3.09 },
  { ordF: 31, gamme: 'BEURRE 2.5Kg', venteQte: 4.00, venteVal: 800.00, tauxComis: 0.017000, commisVal: 0.07 },
  { ordF: 32, gamme: 'BEURRE CL 1 Kg', venteQte: 22.00, venteVal: 1804.00, tauxComis: 0.017000, commisVal: 0.37 },
  { ordF: 33, gamme: 'DANETTE CREME CHOCOLAT 80', venteQte: 822.00, venteVal: 1808.40, tauxComis: 0.017000, commisVal: 13.97 },
  { ordF: 34, gamme: 'DANETTE FLAN N, CARAMEL 80G', venteQte: 1325.00, venteVal: 2915.00, tauxComis: 0.017000, commisVal: 22.53 },
  { ordF: 35, gamme: 'DANETTE CREME DESSERT CA', venteQte: 504.00, venteVal: 1108.80, tauxComis: 0.017000, commisVal: 8.57 },
  { ordF: 36, gamme: 'DANETTE PANACOTTA', venteQte: 244.00, venteVal: 536.80, tauxComis: 0.017000, commisVal: 4.15 },
  { ordF: 37, gamme: 'DANETTE TIRAMISU 80G', venteQte: 285.00, venteVal: 627.00, tauxComis: 0.017000, commisVal: 4.85 },
  { ordF: 38, gamme: 'DANINO NATURE SUCRE 40G', venteQte: 36.00, venteVal: 47.88, tauxComis: 0.017000, commisVal: 0.61 },
  { ordF: 39, gamme: 'DANINO FRAISE 40G', venteQte: 822.00, venteVal: 1093.26, tauxComis: 0.017000, commisVal: 13.97 },
  { ordF: 40, gamme: 'DANINO 80G FRAISE', venteQte: 1054.00, venteVal: 3202.05, tauxComis: 0.017000, commisVal: 17.92 },
  { ordF: 41, gamme: 'DANINO A BOIRE 130G', venteQte: 104.00, venteVal: 270.40, tauxComis: 0.017000, commisVal: 1.77 },
  { ordF: 42, gamme: 'SALIM LBEN SACHET 440G', venteQte: 109.00, venteVal: 381.50, tauxComis: 0.017000, commisVal: 1.85 },
  { ordF: 43, gamme: 'FROMAGE GERVAIS 80 GR', venteQte: 900.00, venteVal: 2734.20, tauxComis: 0.017000, commisVal: 15.30 },
  { ordF: 44, gamme: 'CDL 96P', venteQte: 8.00, venteVal: 456.00, tauxComis: 0.020000, commisVal: 0.16 },
  { ordF: 45, gamme: 'CREMIO 96P', venteQte: 16.00, venteVal: 768.00, tauxComis: 0.020000, commisVal: 0.32 },
  { ordF: 46, gamme: 'CREMIO CARRE 40P', venteQte: 39.00, venteVal: 1248.00, tauxComis: 0.017000, commisVal: 0.66 },
  { ordF: 47, gamme: 'JEBLI', venteQte: 473.00, venteVal: 6149.00, tauxComis: 0.020000, commisVal: 9.46 },
  { ordF: 48, gamme: 'JEBLI MINI ORIGINAL 120G', venteQte: -1.00, venteVal: -9.00, tauxComis: 0.020000, commisVal: -0.02 },
]

export interface F19CommissionChauffeursAccessFormProps {
  initialDateDebut?: string
  initialDateFin?: string
  initialChauffeur?: string
  initialVendeur?: string
  onClose?: () => void
}

export function F19CommissionChauffeursAccessForm({
  initialDateDebut = '01/11/2026',
  initialDateFin = '08/11/2026',
  initialChauffeur,
  initialVendeur,
  onClose,
}: F19CommissionChauffeursAccessFormProps) {
  // Paramètres [Formulaires]![F19 Commission Vendeurs]
  const [dateDebut, setDateDebut] = useState<string>(initialDateDebut)
  const [dateFin, setDateFin] = useState<string>(initialDateFin)
  const [vendeur, setVendeur] = useState<string>(
    initialVendeur || initialChauffeur || '027:ABDELAILAH BOUKATCHA'
  )
  const [viewMode, setViewMode] = useState<'dialog' | 'report'>('dialog')
  const [searchTerm, setSearchTerm] = useState<string>('')
  const [vendeursList, setVendeursList] = useState<VendeurRecord[]>([])

  // Source unique des vendeurs : table utilisateur
  useEffect(() => {
    const load = () => {
      const list = getVendeursList()
      setVendeursList(list)
      if (list.length > 0 && !vendeur) {
        setVendeur(list[0].displayLabel)
      }
    }
    load()
    window.addEventListener('salges_vendeurs_updated', load)
    window.addEventListener('salges_users_updated', load)
    window.addEventListener('storage', load)
    return () => {
      window.removeEventListener('salges_vendeurs_updated', load)
      window.removeEventListener('salges_users_updated', load)
      window.removeEventListener('storage', load)
    }
  }, [])

  // Données filtrées
  const filteredData = useMemo(() => {
    let list = [...SEED_COMMISSIONS_CHAUFFEUR_027_01_08_11_2026]
    if (searchTerm) {
      const q = searchTerm.toLowerCase()
      list = list.filter((r) => r.gamme.toLowerCase().includes(q))
    }
    return list
  }, [searchTerm])

  // Totaux
  const totals = useMemo(() => {
    const totalQte = filteredData.reduce((acc, r) => acc + r.venteQte, 0)
    const totalValeur = filteredData.reduce((acc, r) => acc + r.venteVal, 0)
    const totalCommission = filteredData.reduce((acc, r) => acc + r.commisVal, 0)
    const commissionPct = totalValeur > 0 ? (totalCommission / totalValeur) * 100 : 0
    return { totalQte, totalValeur, totalCommission, commissionPct }
  }, [filteredData])

  // Formatage nombres & montants
  const formatVal = (val: number) => {
    return val.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }

  const formatTaux = (val: number) => {
    return val.toFixed(6).replace('.', ',')
  }

  // Export Excel
  const handleExportExcel = () => {
    const rows = filteredData.map((r) => ({
      Gamme: r.gamme,
      'Vente en Qte': r.venteQte,
      'Vente en Valeur': r.venteVal,
      'Taux Comis.': formatTaux(r.tauxComis),
      'Commission Comis.': r.commisVal,
    }))

    rows.push({
      Gamme: 'TOTAL',
      'Vente en Qte': totals.totalQte,
      'Vente en Valeur': totals.totalValeur,
      'Taux Comis.': `${totals.commissionPct.toFixed(2).replace('.', ',')}%`,
      'Commission Comis.': totals.totalCommission,
    })

    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Commission_Vendeur')
    XLSX.writeFile(
      wb,
      `F19_Commission_Vendeur_${vendeur.replace(/[^a-zA-Z0-9]/g, '_')}_${dateDebut.replace(/\//g, '-')}.xlsx`
    )
    toast.success('Rapport des commissions vendeur exporté avec succès !')
  }

  return (
    <div className="flex-1 flex flex-col bg-[#c0c0c0] font-sans select-none min-h-[620px]">
      {/* ======================================================================================== */}
      {/* VUE 1 : DIALOGUE OFFICIEL MS ACCESS [F19 Commission Vendeurs]                            */}
      {/* ======================================================================================== */}
      {viewMode === 'dialog' ? (
        <div className="flex-1 flex items-center justify-center p-2 sm:p-4">
          <div
            className="w-full max-w-[490px] bg-[#ece9d8] border-2 border-white shadow-2xl relative"
            style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}
          >
            {/* Barre de titre de fenêtre Access */}
            <div className="bg-[#000080] text-white px-2 py-0.5 text-xs font-bold flex items-center justify-between select-none">
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 bg-white text-[#000080] flex items-center justify-center text-[10px] font-black border border-slate-300">
                  📁
                </span>
                <span>Commission Vendeurs</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-4 h-4 bg-[#ece9d8] text-black font-bold text-xs flex items-center justify-center border border-t-white border-l-white border-r-[#808080] border-b-[#808080] hover:bg-[#ff8080]"
              >
                ✕
              </button>
            </div>

            {/* Bannière bleue MS Access exacte : Commission Vendeurs */}
            <div className="bg-[#0000ff] text-white px-4 py-3 border-b-2 border-[#000080]">
              <h1
                className="text-2xl font-bold tracking-tight text-white drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]"
                style={{ fontFamily: 'Arial, sans-serif' }}
              >
                Commission Vendeurs
              </h1>
            </div>

            {/* Corps du dialogue */}
            <div className="p-6 bg-[#ece9d8] flex justify-between gap-6">
              {/* Colonne de gauche : Champs Date Début, Date Fin, Vendeur */}
              <div className="flex-1 space-y-3.5 pt-1">
                {/* Date Début */}
                <div className="flex items-center gap-3">
                  <span className="font-bold text-xs text-[#800000] w-20">Date Debut:</span>
                  <input
                    type="text"
                    value={dateDebut}
                    onChange={(e) => setDateDebut(e.target.value)}
                    className="w-40 px-2 py-1 text-xs font-bold text-black text-center focus:outline-none"
                    style={accessSunkenBoxStyle}
                  />
                </div>

                {/* Date Fin */}
                <div className="flex items-center gap-3">
                  <span className="font-bold text-xs text-[#800000] w-20">Date Fin :</span>
                  <input
                    type="text"
                    value={dateFin}
                    onChange={(e) => setDateFin(e.target.value)}
                    className="w-40 px-2 py-1 text-xs font-bold text-black text-center focus:outline-none"
                    style={accessSunkenBoxStyle}
                  />
                </div>

                {/* Vendeur (Combobox - alimentée strictement depuis table utilisateur) */}
                <div className="flex items-center gap-3">
                  <span className="font-bold text-xs text-[#800000] w-20">Vendeur :</span>
                  <select
                    value={vendeur}
                    onChange={(e) => setVendeur(e.target.value)}
                    className="flex-1 px-1.5 py-1 text-xs font-bold text-black focus:outline-none cursor-pointer"
                    style={accessSunkenBoxStyle}
                  >
                    {vendeursList.map((vnd) => (
                      <option key={vnd.id} value={vnd.displayLabel}>
                        {vnd.displayLabel}
                      </option>
                    ))}
                  </select>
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
              <span>SALGES • Commissions &amp; Primes Vendeurs</span>
              <span className="font-bold">État des Commissions</span>
            </div>
          </div>
        </div>
      ) : (
        /* ======================================================================================== */
        /* VUE 2 : ÉTAT OFFICIEL MS ACCESS "Commission Vendeur"                                     */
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
                <span>◀ Paramètres</span>
              </button>

              <div className="h-5 w-px bg-slate-400 mx-1" />

              <div className="flex items-center gap-1 bg-white px-2 py-0.5 rounded border border-slate-300">
                <span className="font-bold text-slate-700 text-[11px]">Vendeur :</span>
                <span className="font-bold text-blue-900 text-xs">{vendeur}</span>
              </div>

              <div className="flex items-center gap-1 bg-white px-2 py-0.5 rounded border border-slate-300">
                <span className="font-bold text-slate-700 text-[11px]">Période :</span>
                <span className="font-bold text-black text-xs">Du {dateDebut} Au {dateFin}</span>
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
                  placeholder="Rechercher gamme..."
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
              {filteredData.length} gamme(s)
            </span>
          </div>

          {/* Corps de l'état imprimable MS Access (Captures 2 & 3 exactes) */}
          <div className="flex-1 p-6 max-w-[1000px] mx-auto w-full bg-white print:p-0">
            {/* En-tête de l'état (Capture 2) */}
            <div className="flex items-start justify-between pb-1 font-sans">
              <div>
                <div className="font-bold text-xs text-black">Dépositaire Danone Nador</div>
              </div>

              <div className="text-center">
                <h1 className="text-xl font-bold tracking-tight text-black">
                  Commission Vendeur
                </h1>
                <div className="text-sm font-black text-black mt-1">
                  Vendeur : {vendeur}
                </div>
              </div>

              <div className="text-right text-[11px] font-bold text-black">
                <div>Editer le: 08/11/2026</div>
              </div>
            </div>

            {/* Période */}
            <div className="text-xs font-bold text-black mt-2">
              Période: &nbsp;&nbsp; Du &nbsp; {dateDebut} &nbsp; Au &nbsp; {dateFin}
            </div>

            {/* Tableau principal des Commissions (Captures 2 & 3) */}
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-[11px] font-sans">
                <thead>
                  <tr className="border-t-2 border-b border-black font-bold text-black text-center bg-white">
                    <th className="px-2 py-1 text-left w-56 border-r border-slate-300">
                      Gamme
                    </th>
                    <th className="px-2 py-1 text-right w-24 border-r border-slate-300">
                      Vente en Qte
                    </th>
                    <th className="px-2 py-1 text-right w-28 border-r border-slate-300">
                      Vente en Valeur
                    </th>
                    <th className="px-2 py-1 text-right w-24 border-r border-slate-300">
                      Taux Comis.
                    </th>
                    <th className="px-2 py-1 text-right w-24">
                      Commission Comis.
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredData.map((r, idx) => (
                    <tr key={`${r.gamme}-${idx}`} className="border-b border-gray-200 hover:bg-yellow-50">
                      <td className="px-1.5 py-0.5 font-bold text-black border-r border-slate-200 truncate">
                        <span className="border border-slate-300 px-1.5 py-0.2 rounded bg-white inline-block w-full">
                          {r.gamme}
                        </span>
                      </td>
                      <td className="px-2 py-0.5 text-right border-r border-slate-200 font-medium">
                        {formatVal(r.venteQte)}
                      </td>
                      <td className="px-2 py-0.5 text-right border-r border-slate-200 font-medium">
                        {formatVal(r.venteVal)}
                      </td>
                      <td className="px-2 py-0.5 text-right border-r border-slate-200 text-slate-800">
                        {formatTaux(r.tauxComis)}
                      </td>
                      <td className="px-2 py-0.5 text-right font-black text-black">
                        {formatVal(r.commisVal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Pied du rapport : N.B, Total Vente en Valeur et Total Commission (Capture 3 exacte) */}
              <div className="mt-6 pt-3 border-t-2 border-black flex items-center justify-between font-sans">
                {/* N.B */}
                <div className="text-xs font-bold text-black">
                  N.B : Les Qtes du Lait et U.H.T sont en Litres
                </div>

                {/* Total Vente en Valeur : 129 894,42 DH */}
                <div className="border border-black px-4 py-1 font-bold text-sm text-black bg-white">
                  {formatVal(totals.totalValeur)} DH
                </div>

                {/* Total Commission : 571,74 DH & 0,44% */}
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-black">Total :</span>
                  <div className="border border-black px-4 py-1 font-black text-sm text-black bg-white">
                    {formatVal(totals.totalCommission)} DH
                  </div>
                  <div className="border border-black px-2 py-1 font-bold text-xs text-black bg-white">
                    {totals.commissionPct.toFixed(2).replace('.', ',')}%
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}


    </div>
  )
}

