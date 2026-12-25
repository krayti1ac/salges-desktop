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
// INTERFACES & DONNÉES RÉELLES EXTRAITES DE LA CAPTURE 2
// Chauffeur : 027:ABDELAILAH BOUKATCHA (Période : Du 01/11/2026 Au 08/11/2026)
// Total Chiffre d'Affaires = 129 894,42 DH
// ============================================================================
export interface VenteChauffeurGammeRow {
  gamme: string
  commande: number
  rRecup: number
  rTech: number
  rComer: number
  totJetes: number
  pourcentRC: number | null // null si #Div/0!
  pourcentJetes: number | null
  vNet: number
  valeur: number
}

export const SEED_VENTES_PAR_CHAUFFEUR_027_01_08_11_2026: VenteChauffeurGammeRow[] = [
  { gamme: 'LAIT DE CROISSANCE 5', commande: 105, rRecup: 99, rTech: 0, rComer: 0, totJetes: 0, pourcentRC: 0.00, pourcentJetes: 0.00, vNet: 6, valeur: 100.29 },
  { gamme: 'LP SALIM ELO 47CL', commande: 1116, rRecup: 85, rTech: 0, rComer: 10, totJetes: 10, pourcentRC: 0.92, pourcentJetes: 0.92, vNet: 1022, valeur: 7559.10 },
  { gamme: 'CENTRALE JIBI', commande: 720, rRecup: 120, rTech: 0, rComer: 0, totJetes: 0, pourcentRC: 0.00, pourcentJetes: 0.00, vNet: 600, valeur: 2130.00 },
  { gamme: 'LAIT UHT SALIM 1L', commande: 2400, rRecup: 822, rTech: 0, rComer: 5, totJetes: 5, pourcentRC: 0.32, pourcentJetes: 0.32, vNet: 1573, valeur: 15205.72 },
  { gamme: 'LAIT UHT ENTIER SALIM', commande: 630, rRecup: 258, rTech: 0, rComer: 0, totJetes: 0, pourcentRC: 0.00, pourcentJetes: 0.00, vNet: 372, valeur: 3967.98 },
  { gamme: 'LAIT UHT ENTIER SALIM 1L', commande: 1800, rRecup: 654, rTech: 0, rComer: 1, totJetes: 1, pourcentRC: 0.09, pourcentJetes: 0.09, vNet: 1145, valeur: 11068.37 },
  { gamme: 'DANUP BUBBLES', commande: 280, rRecup: 185, rTech: 0, rComer: 0, totJetes: 0, pourcentRC: 0.00, pourcentJetes: 0.00, vNet: 95, valeur: 658.92 },
  { gamme: "P'TIT DANUP 130 G", commande: 1008, rRecup: 428, rTech: 0, rComer: 12, totJetes: 12, pourcentRC: 2.07, pourcentJetes: 2.07, vNet: 568, valeur: 1499.52 },
  { gamme: 'DANONE ASSIRI SACHE', commande: 884, rRecup: 479, rTech: 0, rComer: 17, totJetes: 17, pourcentRC: 4.20, pourcentJetes: 4.20, vNet: 388, valeur: 853.60 },
  { gamme: 'DANONE MAX 250G', commande: 1302, rRecup: 612, rTech: 0, rComer: 19, totJetes: 19, pourcentRC: 2.75, pourcentJetes: 2.75, vNet: 671, valeur: 2910.40 },
  { gamme: 'ACTIMEL 100G', commande: 648, rRecup: 264, rTech: 0, rComer: 0, totJetes: 0, pourcentRC: 0.00, pourcentJetes: 0.00, vNet: 384, valeur: 1164.79 },
  { gamme: 'DANONE MAX 440G', commande: 336, rRecup: 192, rTech: 0, rComer: 10, totJetes: 10, pourcentRC: 6.94, pourcentJetes: 6.94, vNet: 134, valeur: 698.26 },
  { gamme: 'DANONE A BOIRE 170 g', commande: 1920, rRecup: 608, rTech: 0, rComer: 13, totJetes: 13, pourcentRC: 0.99, pourcentJetes: 0.99, vNet: 1299, valeur: 4528.05 },
  { gamme: 'DANAO 240 ML', commande: 588, rRecup: 477, rTech: 0, rComer: 3, totJetes: 3, pourcentRC: 2.70, pourcentJetes: 2.70, vNet: 108, valeur: 376.47 },
  { gamme: 'ASSIRI TETRA 440G', commande: 2448, rRecup: 1002, rTech: 0, rComer: 19, totJetes: 19, pourcentRC: 1.31, pourcentJetes: 1.31, vNet: 1427, valeur: 7414.69 },
  { gamme: 'DANONE 000%', commande: 588, rRecup: 468, rTech: 0, rComer: 4, totJetes: 4, pourcentRC: 3.33, pourcentJetes: 3.33, vNet: 116, valeur: 598.56 },
  { gamme: 'JAMILA GRENADINE', commande: 9000, rRecup: 2121, rTech: 0, rComer: 23, totJetes: 23, pourcentRC: 0.33, pourcentJetes: 0.33, vNet: 6856, valeur: 15083.20 },
  { gamme: 'JAMILA ELOPAK 440G', commande: 408, rRecup: 177, rTech: 0, rComer: 3, totJetes: 3, pourcentRC: 1.30, pourcentJetes: 1.30, vNet: 228, valeur: 1184.69 },
  { gamme: 'JAMILA CUP 220G', commande: 680, rRecup: 303, rTech: 0, rComer: 7, totJetes: 7, pourcentRC: 1.86, pourcentJetes: 1.86, vNet: 370, valeur: 1603.95 },
  { gamme: 'JAMILA MINI 75G', commande: 288, rRecup: 204, rTech: 0, rComer: 0, totJetes: 0, pourcentRC: 0.00, pourcentJetes: 0.00, vNet: 84, valeur: 109.20 },
  { gamme: 'DANONE ASSIL 110G', commande: 8640, rRecup: 2996, rTech: 0, rComer: 95, totJetes: 95, pourcentRC: 1.68, pourcentJetes: 1.68, vNet: 5549, valeur: 12207.80 },
  { gamme: 'DANONE NATURE 110G', commande: 1344, rRecup: 488, rTech: 0, rComer: 24, totJetes: 24, pourcentRC: 2.80, pourcentJetes: 2.80, vNet: 832, valeur: 1830.40 },
  { gamme: 'MOUFID VITA, 50G', commande: 2016, rRecup: 1155, rTech: 0, rComer: 21, totJetes: 21, pourcentRC: 2.44, pourcentJetes: 2.44, vNet: 840, valeur: 756.00 },
  { gamme: 'ACTIVIA BRASSE CERE', commande: 1344, rRecup: 341, rTech: 0, rComer: 26, totJetes: 26, pourcentRC: 2.59, pourcentJetes: 2.59, vNet: 977, valeur: 2540.20 },
  { gamme: 'ACTIVIA A BOIRE 240G', commande: 588, rRecup: 346, rTech: 0, rComer: 4, totJetes: 4, pourcentRC: 1.65, pourcentJetes: 1.65, vNet: 238, valeur: 1228.08 },
  { gamme: 'ACTIVIA SELECTION', commande: 360, rRecup: 56, rTech: 0, rComer: 3, totJetes: 3, pourcentRC: 0.99, pourcentJetes: 0.99, vNet: 301, valeur: 782.60 },
  { gamme: 'FRUIT DE MON PAYS', commande: 420, rRecup: 235, rTech: 0, rComer: 3, totJetes: 3, pourcentRC: 1.62, pourcentJetes: 1.62, vNet: 182, valeur: 782.60 },
  { gamme: 'DANONE VELOUTE 110g', commande: 2976, rRecup: 1294, rTech: 0, rComer: 5, totJetes: 5, pourcentRC: 0.30, pourcentJetes: 0.30, vNet: 1677, valeur: 3689.40 },
  { gamme: 'FROMAGE GERVAIS 80', commande: 1560, rRecup: 651, rTech: 0, rComer: 9, totJetes: 9, pourcentRC: 0.99, pourcentJetes: 0.99, vNet: 900, valeur: 2734.20 },
  { gamme: 'DANONE 00% 105G', commande: 1344, rRecup: 835, rTech: 0, rComer: 17, totJetes: 17, pourcentRC: 3.34, pourcentJetes: 3.34, vNet: 492, valeur: 1279.20 },
  { gamme: 'BEURRE 2.5Kg', commande: 4, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pourcentRC: 0.00, pourcentJetes: 0.00, vNet: 4, valeur: 800.00 },
  { gamme: 'BEURRE CL 1 Kg', commande: 22, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pourcentRC: 0.00, pourcentJetes: 0.00, vNet: 22, valeur: 1804.00 },
  { gamme: 'DANETTE CREME CHOC', commande: 1512, rRecup: 678, rTech: 0, rComer: 12, totJetes: 12, pourcentRC: 1.44, pourcentJetes: 1.44, vNet: 822, valeur: 1808.40 },
  { gamme: 'DANETTE FLAN N,CARA', commande: 1728, rRecup: 374, rTech: 0, rComer: 29, totJetes: 29, pourcentRC: 2.14, pourcentJetes: 2.14, vNet: 1325, valeur: 2915.00 },
  { gamme: 'DANETTE CREME DESS', commande: 756, rRecup: 248, rTech: 0, rComer: 4, totJetes: 4, pourcentRC: 0.79, pourcentJetes: 0.79, vNet: 504, valeur: 1108.80 },
  { gamme: 'DANETTE TIRAMISU 80G', commande: 756, rRecup: 471, rTech: 0, rComer: 0, totJetes: 0, pourcentRC: 0.00, pourcentJetes: 0.00, vNet: 285, valeur: 627.00 },
  { gamme: 'DANETTE PANACOTTA', commande: 540, rRecup: 296, rTech: 0, rComer: 0, totJetes: 0, pourcentRC: 0.00, pourcentJetes: 0.00, vNet: 244, valeur: 536.80 },
  { gamme: 'DANINO NATURE SUCR', commande: 240, rRecup: 204, rTech: 0, rComer: 0, totJetes: 0, pourcentRC: 0.00, pourcentJetes: 0.00, vNet: 36, valeur: 47.88 },
  { gamme: 'DANINO FRAISE 40G', commande: 1680, rRecup: 833, rTech: 0, rComer: 25, totJetes: 25, pourcentRC: 2.95, pourcentJetes: 2.95, vNet: 822, valeur: 1093.26 },
  { gamme: 'DANINO 80G FRAISE', commande: 1800, rRecup: 738, rTech: 0, rComer: 8, totJetes: 8, pourcentRC: 0.75, pourcentJetes: 0.75, vNet: 1054, valeur: 3202.05 },
  { gamme: 'DANINO A BOIRE 130G', commande: 192, rRecup: 88, rTech: 0, rComer: 0, totJetes: 0, pourcentRC: 0.00, pourcentJetes: 0.00, vNet: 104, valeur: 270.40 },
  { gamme: 'SALIM LBEN SACHET 44', commande: 264, rRecup: 148, rTech: 0, rComer: 7, totJetes: 7, pourcentRC: 6.03, pourcentJetes: 6.03, vNet: 109, valeur: 381.50 },
  { gamme: 'SALIM RAIBI A BOIRE 44', commande: 168, rRecup: 131, rTech: 0, rComer: 10, totJetes: 10, pourcentRC: 27.03, pourcentJetes: 27.03, vNet: 27, valeur: 143.10 },
  { gamme: 'CDL 96P', commande: 12, rRecup: 4, rTech: 0, rComer: 0, totJetes: 0, pourcentRC: 0.00, pourcentJetes: 0.00, vNet: 8, valeur: 458.00 },
  { gamme: 'CREMIO 96P', commande: 42, rRecup: 26, rTech: 0, rComer: 0, totJetes: 0, pourcentRC: 0.00, pourcentJetes: 0.00, vNet: 16, valeur: 768.00 },
  { gamme: 'CREMIO CARRE 40P', commande: 64, rRecup: 25, rTech: 0, rComer: 0, totJetes: 0, pourcentRC: 0.00, pourcentJetes: 0.00, vNet: 39, valeur: 1248.00 },
  { gamme: 'JEBLI MINI ORIGINAL 12', commande: 0, rRecup: 0, rTech: 0, rComer: 1, totJetes: 1, pourcentRC: null, pourcentJetes: null, vNet: -1, valeur: -9.00 },
  { gamme: 'JEBLI', commande: 672, rRecup: 186, rTech: 0, rComer: 13, totJetes: 13, pourcentRC: 2.67, pourcentJetes: 2.67, vNet: 473, valeur: 6149.00 },
]

export interface F19VenteParChauffeurAccessFormProps {
  initialDateDebut?: string
  initialDateFin?: string
  initialChauffeur?: string
  initialVendeur?: string
  onClose?: () => void
}

export function F19VenteParChauffeurAccessForm({
  initialDateDebut = '01/11/2026',
  initialDateFin = '08/11/2026',
  initialChauffeur,
  initialVendeur,
  onClose,
}: F19VenteParChauffeurAccessFormProps) {
  // Paramètres [Formulaires]![F19 Vente Par Vendeur]
  const [dateDebut, setDateDebut] = useState<string>(initialDateDebut)
  const [dateFin, setDateFin] = useState<string>(initialDateFin)
  const [vendeur, setVendeur] = useState<string>(
    initialVendeur || initialChauffeur || '027:ABDELAILAH BOUKATCHA'
  )
  const [optionMode, setOptionMode] = useState<'ParGamme' | 'ParArticle'>('ParGamme')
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
    let list = [...SEED_VENTES_PAR_CHAUFFEUR_027_01_08_11_2026]
    if (searchTerm) {
      const q = searchTerm.toLowerCase()
      list = list.filter((r) => r.gamme.toLowerCase().includes(q))
    }
    return list
  }, [searchTerm])

  // Total Chiffre d'Affaire
  const totalChiffreAffaire = useMemo(() => {
    return filteredData.reduce((sum, r) => sum + r.valeur, 0)
  }, [filteredData])

  // Formatage pourcentage
  const formatPercent = (val: number | null) => {
    if (val === null) return '#Div/0!'
    return val.toFixed(2).replace('.', ',')
  }

  // Formatage montants
  const formatVal = (val: number) => {
    return val.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }

  // Export Excel
  const handleExportExcel = () => {
    const rows = filteredData.map((r) => ({
      Gamme: r.gamme,
      Commande: r.commande,
      'R.Recup': r.rRecup,
      'R.TECH': r.rTech || '',
      'R.Comer.': r.rComer || '',
      'Tot. Jetés': r.totJetes || '',
      '% RC': formatPercent(r.pourcentRC),
      '% Jetés': formatPercent(r.pourcentJetes),
      'V.net': r.vNet,
      Valeur: r.valeur,
    }))

    rows.push({
      Gamme: "TOTAL CHIFFRE D'AFFAIRE",
      Commande: 0,
      'R.Recup': 0,
      'R.TECH': '',
      'R.Comer.': '',
      'Tot. Jetés': '',
      '% RC': '',
      '% Jetés': '',
      'V.net': 0,
      Valeur: totalChiffreAffaire,
    })

    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Ventes_Vendeur')
    XLSX.writeFile(
      wb,
      `F19_Ventes_Vendeur_${vendeur.replace(/[^a-zA-Z0-9]/g, '_')}_${dateDebut.replace(/\//g, '-')}.xlsx`
    )
    toast.success('Rapport des ventes vendeur exporté avec succès !')
  }

  return (
    <div className="flex-1 flex flex-col bg-[#c0c0c0] font-sans select-none min-h-[620px]">
      {/* ======================================================================================== */}
      {/* VUE 1 : DIALOGUE OFFICIEL MS ACCESS [F19 Vente Par Vendeur]                                */}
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
                <span>Ventes par Vendeur</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-4 h-4 bg-[#ece9d8] text-black font-bold text-xs flex items-center justify-center border border-t-white border-l-white border-r-[#808080] border-b-[#808080] hover:bg-[#ff8080]"
              >
                ✕
              </button>
            </div>

            {/* Bannière bleue MS Access exacte : Ventes par Vendeur */}
            <div className="bg-[#0000ff] text-white px-4 py-3 border-b-2 border-[#000080]">
              <h1
                className="text-2xl font-bold tracking-tight text-white drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]"
                style={{ fontFamily: 'Arial, sans-serif' }}
              >
                Ventes par Vendeur
              </h1>
            </div>

            {/* Corps du dialogue */}
            <div className="p-6 bg-[#ece9d8] flex justify-between gap-6">
              {/* Colonne de gauche : Champs Date Début, Date Fin, Vendeur, Option */}
              <div className="flex-1 space-y-3 pt-1">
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

                {/* Vendeur (Combobox - alimentée exclusivement depuis table utilisateur) */}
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

                {/* Cadre Option (Par Article / Par Gamme) */}
                <div className="mt-4 flex items-center gap-4">
                  <span className="font-bold text-xs text-black w-20">Option</span>
                  <div className="border border-[#808080] p-3 bg-[#ece9d8] flex-1 space-y-2">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-black">
                      <input
                        type="radio"
                        name="optionType"
                        value="ParArticle"
                        checked={optionMode === 'ParArticle'}
                        onChange={() => setOptionMode('ParArticle')}
                        className="cursor-pointer"
                      />
                      <span>Par Article</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-black">
                      <input
                        type="radio"
                        name="optionType"
                        value="ParGamme"
                        checked={optionMode === 'ParGamme'}
                        onChange={() => setOptionMode('ParGamme')}
                        className="cursor-pointer"
                      />
                      <span>Par Gamme</span>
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
              <span>SALGES • Statistiques de Vente par Vendeur</span>
              <span className="font-bold">Ventes par Vendeur</span>
            </div>
          </div>
        </div>
      ) : (
        /* ======================================================================================== */
        /* VUE 2 : ÉTAT OFFICIEL MS ACCESS "Ventes Par Vendeur Par Gamme"                           */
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

          {/* Corps de l'état imprimable MS Access (Capture 2 exacte) */}
          <div className="flex-1 p-6 max-w-[1050px] mx-auto w-full bg-white print:p-0">
            {/* En-tête de l'état */}
            <div className="flex items-start justify-between pb-1 font-sans">
              <div>
                <div className="font-bold text-xs text-black">Dépositaire Danone Nador</div>
              </div>

              <div className="text-center">
                <h1 className="text-lg font-black tracking-tight text-black">
                  Ventes Par Vendeur {optionMode === 'ParGamme' ? 'Par Gamme' : 'Par Article'}
                </h1>
                <div className="text-sm font-black text-black mt-1">
                  {vendeur}
                </div>
              </div>

              <div className="text-right text-[11px] font-bold text-black">
                <div>Editer le: 08/11/2026</div>
                <div>15:58:42</div>
              </div>
            </div>

            {/* Sous-en-tête Période */}
            <div className="text-xs font-bold text-black mt-2">
              Période: &nbsp;&nbsp; D &nbsp; {dateDebut} &nbsp;&nbsp; Au &nbsp; {dateFin}
            </div>

            {/* Tableau principal des Ventes (Capture 2) */}
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-[11px] font-sans">
                <thead>
                  <tr className="border-t-2 border-b border-black font-bold text-black text-center bg-white">
                    <th className="px-2 py-1 text-left w-48 border-r border-slate-300">
                      Gamme
                    </th>
                    <th className="px-1.5 py-1 text-right w-16 border-r border-slate-300">
                      Commande
                    </th>
                    <th className="px-1.5 py-1 text-right w-14 border-r border-slate-300">
                      R.Recup
                    </th>
                    <th className="px-1.5 py-1 text-right w-14 border-r border-slate-300">
                      R.TECH
                    </th>
                    <th className="px-1.5 py-1 text-right w-14 border-r border-slate-300">
                      R.Comer.
                    </th>
                    <th className="px-1.5 py-1 text-right w-14 border-r border-slate-300">
                      Tot. Jetés
                    </th>
                    <th className="px-1.5 py-1 text-right w-14 border-r border-slate-300">
                      % RC
                    </th>
                    <th className="px-1.5 py-1 text-right w-14 border-r border-slate-300">
                      % Jetés
                    </th>
                    <th className="px-1.5 py-1 text-right w-14 border-r border-slate-300">
                      V.net
                    </th>
                    <th className="px-2 py-1 text-right w-24">
                      Valeur
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredData.map((r, idx) => (
                    <tr key={`${r.gamme}-${idx}`} className="border-b border-gray-200 hover:bg-yellow-50">
                      <td className="px-1 py-0.5 font-bold text-black border-r border-slate-200 truncate">
                        <span className="border border-slate-300 px-1 py-0.2 rounded bg-white inline-block w-full">
                          {r.gamme}
                        </span>
                      </td>
                      <td className="px-1.5 py-0.5 text-right border-r border-slate-200">
                        {r.commande || ''}
                      </td>
                      <td className="px-1.5 py-0.5 text-right border-r border-slate-200">
                        {r.rRecup || ''}
                      </td>
                      <td className="px-1.5 py-0.5 text-right border-r border-slate-200 text-gray-500">
                        {r.rTech || ''}
                      </td>
                      <td className="px-1.5 py-0.5 text-right border-r border-slate-200 font-bold">
                        {r.rComer || ''}
                      </td>
                      <td className="px-1.5 py-0.5 text-right border-r border-slate-200 font-bold">
                        {r.totJetes || ''}
                      </td>
                      <td className="px-1.5 py-0.5 text-right border-r border-slate-200">
                        {formatPercent(r.pourcentRC)}
                      </td>
                      <td className="px-1.5 py-0.5 text-right border-r border-slate-200">
                        {formatPercent(r.pourcentJetes)}
                      </td>
                      <td className="px-1.5 py-0.5 text-right border-r border-slate-200 font-bold">
                        {r.vNet}
                      </td>
                      <td className="px-2 py-0.5 text-right font-bold text-black">
                        {formatVal(r.valeur)} €
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Pied du rapport : N.B et Chiffre d'Affaires (Capture 3 exacte) */}
              <div className="mt-8 pt-4 border-t-2 border-black flex items-center justify-between">
                {/* Encadré de gauche : N.B */}
                <div className="border border-black px-3 py-1 font-bold text-xs text-black bg-white">
                  N.B : Les Qtes du Lait , U.H.T et Lben sont en Litres
                </div>

                {/* Encadré de droite : Chiffre D'affaire : 129 894,42 DH */}
                <div className="flex items-center gap-2">
                  <div className="border border-black px-2 py-1 font-bold text-sm text-black bg-white">
                    Chiffre D&apos;affaire :
                  </div>
                  <div className="border-2 border-black px-4 py-1 font-black text-sm text-black bg-white">
                    {formatVal(totalChiffreAffaire)} DH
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

