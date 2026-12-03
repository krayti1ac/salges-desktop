'use client'
import { getTourneesFromAgencies, type TourneeItemFromAgency } from '@/lib/user-agencies'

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
import { T05_TOURNEES_CATALOG } from '@/lib/msAccessCommandesTourneesEngine'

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

export interface VenteMoisRow {
  ord: number
  codeFamille: string
  famille: string
  // Mois 1 à 12 (Janvier à Décembre)
  m01?: number
  m02?: number
  m03?: number
  m04?: number
  m05?: number
  m06?: number
  m07?: number
  m08?: number
  m09?: number
  m10?: number
  m11?: number
  m12?: number
}

// Données réelles exactes extraites de l'état officiel MS Access [Ventes En Quantite Par Gamme] pour la Tournée M1013 (AIN ZOURA) - Année 2026 (Captures 2 et 3)
export const SEED_VENTES_MOIS_M1013_2026: VenteMoisRow[] = [
  // Page 1 (Captures 2)
  { ord: 1, codeFamille: 'C100', famille: 'LAIT DE CROIS', m07: 120, m08: 366, m09: 101, m11: 30 },
  { ord: 2, codeFamille: 'C103', famille: 'LP SALIM ELO 4', m01: 1528, m02: 6294, m03: 10165, m04: 1499, m05: 1374, m06: 1138, m07: 1455, m08: 1401, m09: 1295, m10: 1260, m11: 368 },
  { ord: 3, codeFamille: 'C118', famille: 'CENTRALE JIBI', m01: 23, m02: 72, m03: 288, m04: 360, m05: 360, m06: 240, m07: 455, m08: 672, m09: 455, m10: 287, m11: 120 },
  { ord: 4, codeFamille: 'C118', famille: 'LAIT UHT SALIM', m01: 3714, m02: 6717, m03: 4475, m04: 5708, m05: 7622, m06: 5272, m07: 9487, m08: 15075, m09: 2031, m11: 1020 },
  { ord: 5, codeFamille: 'C118', famille: 'LAIT UHT ENTIE', m01: 5312, m02: 9054, m03: 5463, m04: 4991, m05: 3750, m06: 5397, m07: 6054, m08: 7754, m09: 6101, m10: 6345, m11: 1199 },
  { ord: 6, codeFamille: 'C119', famille: 'LAIT UHT ENTIE', m01: 5536, m02: 5813, m03: 2640, m04: 3833, m06: 2693, m07: -1, m08: 594, m09: 7826, m10: 8147, m11: 899 },
  { ord: 7, codeFamille: 'C122', famille: 'DANUP BUBBLE', m11: 96 },
  { ord: 8, codeFamille: 'C124', famille: "P'TIT DANUP 13", m01: 1523, m02: 1254, m03: 1101, m04: 1555, m05: 1663, m06: 1934, m07: 2487, m08: 3010, m09: 2115, m10: 1555, m11: 512 },
  { ord: 9, codeFamille: 'C124', famille: 'DANONE ASSIRI', m01: 1429, m02: 1139, m03: 638, m04: 1792, m05: 1634, m06: 1671, m07: 2763, m08: 2467, m09: 2863, m10: 1925, m11: 555 },
  { ord: 10, codeFamille: 'C126', famille: 'DANONE MAX 2', m01: 546, m02: 495, m03: 580, m04: 579, m05: 626, m06: 668, m07: 783, m08: 825, m09: 834, m10: 581, m11: 165 },
  { ord: 11, codeFamille: 'C128', famille: 'ACTIMEL 100G', m02: 180, m03: -6, m04: -1, m05: 39, m06: 31, m07: -6, m08: 40, m09: 18, m10: 109 },
  { ord: 12, codeFamille: 'C128', famille: 'DANONE MAX 4', m06: 117, m07: 117, m08: 575, m09: 408, m10: 183, m11: 48 },
  { ord: 13, codeFamille: 'C122', famille: 'DANONE A BOI', m01: 492, m02: 305, m03: 397, m04: 339, m05: 387, m06: 397, m07: 329, m08: 435, m09: 623, m10: 375, m11: 95 },
  { ord: 14, codeFamille: 'C136', famille: 'DANAO 240 ML', m01: 229, m02: 165, m03: 163, m04: 221, m05: 220, m06: 287, m07: 306, m08: 401, m09: 401, m10: 262, m11: 80 },
  { ord: 15, codeFamille: 'C136', famille: 'DANAO 150ML', m01: 224, m02: 125, m03: -18 },
  { ord: 16, codeFamille: 'C146', famille: 'ASSIRI TETRA 4', m01: 2744, m02: 2451, m03: 2881, m04: 2872, m05: 3494, m06: 3790, m07: 4563, m08: 5404, m09: 5076, m10: 3405, m11: 850 },
  { ord: 17, codeFamille: 'C146', famille: 'DANONE ASSIRI', m02: 1153, m03: 819, m04: -20 },
  { ord: 18, codeFamille: 'C147', famille: 'DANONE 000%', m02: 376, m03: -4, m04: -34, m05: 159, m06: 76, m07: 41, m08: 199, m09: 265, m10: 161, m11: 42 },
  { ord: 19, codeFamille: 'C200', famille: 'JAMILA GRENA', m01: 11243, m02: 10109, m03: 11282, m04: 12192, m05: 15144, m06: 15313, m07: 27527, m08: 35748, m09: 21101, m10: 14273, m11: 3727 },
  { ord: 20, codeFamille: 'C204', famille: 'JAMILA ELOPA', m01: 185, m02: 125, m03: 112, m04: 206, m05: 174, m06: 202, m07: 91, m08: 212, m09: 275, m10: 192, m11: 47 },
  { ord: 21, codeFamille: 'C204', famille: 'JAMILA CUP 22', m01: 289, m02: 274, m03: 268, m04: 258, m05: 223, m06: 229, m07: 270, m08: 234, m09: 364, m10: 305, m11: 80 },
  { ord: 22, codeFamille: 'C204', famille: 'JAMILA MINI 75', m01: 157, m02: 180, m03: -37, m04: 127, m05: 89, m06: 287, m07: 410, m08: 596, m09: 61, m10: 476, m11: 192 },
  { ord: 23, codeFamille: 'C340', famille: 'DANONE ASSIL', m01: 6948, m02: 8400, m03: 8617, m04: 7198, m05: 8279, m06: 8389, m07: 11723, m08: 12893, m09: 9581, m10: 7824, m11: 2050 },
  { ord: 24, codeFamille: 'C340', famille: 'DANONE NATU', m01: 396, m02: 635, m03: 979, m04: 682, m05: 605, m06: 905, m07: 1031, m08: 1636, m09: 946, m10: 997, m11: 288 },
  { ord: 25, codeFamille: 'C310', famille: 'MOUFID VITA, 5', m01: 5735, m02: 5400, m03: 5509, m04: 6682, m05: 6719, m06: 6640, m07: 9257, m08: 10117, m09: 8907, m10: 7685, m11: 2210 },
  { ord: 26, codeFamille: 'C333', famille: 'ACTIVIA BRASS', m01: 1482, m02: 1756, m03: 1957, m04: 1472, m05: 1660, m06: 1584, m07: 2346, m08: 2484, m09: 1870, m10: 1325, m11: 382 },
  { ord: 27, codeFamille: 'C336', famille: 'ACTIVIA A BOIR', m01: 189, m02: 194, m03: 134, m04: 158, m05: 186, m06: 230, m07: 191, m08: 331, m09: 328, m10: 237, m11: 73 },
  { ord: 28, codeFamille: 'C337', famille: 'ACTIVIA SELEC', m01: -4, m02: 220, m03: 108, m04: 90, m05: 167, m09: 90, m10: 162 },
  { ord: 29, codeFamille: 'C337', famille: 'FRUIT DE MON', m07: 232, m08: 51, m09: 53, m10: 46, m11: 58 },
  { ord: 30, codeFamille: 'C341', famille: 'DANONE VELO', m01: 3366, m02: 4199, m03: 5043, m04: 3679, m05: 4087, m06: 3621, m07: 4796, m08: 6365, m09: 4912, m10: 2950, m11: 768 },
  { ord: 31, codeFamille: 'C344', famille: 'FROMAGE GER', m01: 897, m02: 1423, m03: 1553, m04: 1002, m05: 1142, m06: 802, m07: 983, m08: 757, m09: 1212, m10: 866, m11: 223 },

  // Page 2 (Captures 3)
  { ord: 32, codeFamille: 'C147', famille: 'DANONE 00% 1', m01: 438, m02: 650, m03: 718, m04: 542, m05: 472, m06: 461, m07: 401, m08: 789, m09: 829, m10: 451, m11: 170 },
  { ord: 33, codeFamille: 'C400', famille: 'BEURRE 2.5Kg', m01: 4, m02: 44, m03: 12, m04: 16, m07: 9, m08: 2, m09: 8, m10: 4 },
  { ord: 34, codeFamille: 'C401', famille: 'BEURRE CL 1', m01: 10, m04: 10, m05: 20, m06: 39, m07: 30, m08: 90, m09: 10, m11: 10 },
  { ord: 35, codeFamille: 'C500', famille: 'DANETTE CREM', m01: 674, m02: 1245, m03: 1306, m04: 614, m05: 757, m06: 553, m07: 925, m08: 1299, m09: 1239, m10: 937, m11: 216 },
  { ord: 36, codeFamille: 'C501', famille: 'DANETTE FLAN', m01: 1195, m02: 1411, m03: 1445, m04: 1241, m05: 1374, m06: 1525, m07: 1807, m08: 1883, m09: 1907, m10: 1466, m11: 405 },
  { ord: 37, codeFamille: 'C502', famille: 'DANETTE CREM', m01: 659, m02: 1084, m03: 1093, m04: 732, m05: 897, m06: 723, m07: 864, m08: 984, m09: 965, m10: 753, m11: 216 },
  { ord: 38, codeFamille: 'C501', famille: 'DANETTE FLAN', m01: 861, m02: 782, m03: 678, m04: 72, m05: 108, m06: 108 },
  { ord: 39, codeFamille: 'C500', famille: 'DANET CREME', m05: 108 },
  { ord: 40, codeFamille: 'C503', famille: 'DANETTE TIRA', m10: 582, m11: 108 },
  { ord: 41, codeFamille: 'C504', famille: 'DANETTE PANA', m01: 545, m02: 756, m03: 552, m04: 650, m05: 731, m06: 604, m07: 495, m08: 990, m09: 930, m10: 704, m11: 216 },
  { ord: 42, codeFamille: 'C600', famille: 'DANINO NATUR', m04: 480, m05: 933, m07: 574, m08: -38, m10: -6 },
  { ord: 43, codeFamille: 'C601', famille: 'DANINO FRAISE', m01: 3298, m02: 2017, m03: 4043, m04: 3991, m05: 3421, m06: 4311, m07: 6035, m08: 6740, m09: 5554, m10: 4075, m11: 866 },
  { ord: 44, codeFamille: 'C602', famille: 'DANINO 80G FR', m01: 1583, m02: 1785, m03: 1816, m04: 1726, m05: 1734, m06: 1759, m07: 1524, m08: 1829, m09: 1650, m10: 1472, m11: 357 },
  { ord: 45, codeFamille: 'C603', famille: 'DANINO A BOIR', m01: 101, m02: 322, m03: -9, m04: 150, m05: 219, m06: 87, m07: 103, m08: 95, m10: 47, m11: 96 },
  { ord: 46, codeFamille: 'C700', famille: 'SALIM LBEN EL', m06: 61, m07: 118, m08: -16 },
  { ord: 47, codeFamille: 'C701', famille: 'SALIM LBEN SA', m01: 78, m02: 25, m03: 92, m04: 41, m05: 90, m06: 93, m07: 182, m08: 220, m09: 207, m10: 131, m11: 24 },
  { ord: 48, codeFamille: 'C702', famille: 'SALIM RAIBI A', m01: 186, m02: 521, m03: 592, m04: 194, m05: 151, m06: 214, m07: 338, m08: 443, m09: 272, m10: 176, m11: 43 },
  { ord: 49, codeFamille: 'C104', famille: 'LAIT DEMI-ECR', m02: 240, m04: 144, m05: 408, m06: 288, m07: 288, m08: 96, m10: 240 },
  { ord: 50, codeFamille: 'C800', famille: 'CDL 96P', m01: 17, m02: 14, m03: 18, m04: 110, m05: 24, m06: 3, m07: 25, m08: 46, m09: 17, m10: 27, m11: 12 },
  { ord: 51, codeFamille: 'C801', famille: 'CREMIO 96P', m01: 27, m02: 35, m04: 41, m05: 30, m06: 23, m07: 36, m08: 53, m09: 22, m10: 14, m11: 12 },
  { ord: 52, codeFamille: 'C802', famille: 'GERVAIS CARR', m07: 0 },
  { ord: 53, codeFamille: 'C803', famille: 'CREMIO CARRE', m05: 185, m06: 66, m07: 102, m08: 53, m09: 38, m10: 60 },
  { ord: 54, codeFamille: 'C804', famille: 'JEBLI MINI ORI', m07: 369, m08: 66, m09: -16, m10: -5 },
  { ord: 55, codeFamille: 'C805', famille: 'JEBLI', m01: 197, m02: 87, m03: 69, m04: 234, m05: 254, m06: 285, m07: 139, m08: 316, m09: 372, m10: 244, m11: 46 },
  { ord: 56, codeFamille: 'C805', famille: 'JEBLI 190G PR', m02: 689, m03: 273, m04: -54 },
]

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

function formatCellVal(val?: number): string {
  if (val === undefined || val === null) return ''
  return val.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

interface F201VentesTourneeParMoisAccessFormProps {
  onClose?: () => void
}

export function F201VentesTourneeParMoisAccessForm({
  onClose,
}: F201VentesTourneeParMoisAccessFormProps) {
  // Paramètres [Formulaires]![F201 Vente Par Tournée (Mois)]
  const [annee, setAnnee] = useState<string>('2026')
  const [tourneesList, setTourneesList] = useState<TourneeItemFromAgency[]>(() => getTourneesFromAgencies())

  React.useEffect(() => {
    const sync = () => {
      const list = getTourneesFromAgencies()
      if (list && list.length > 0) setTourneesList(list)
    }
    sync()
    window.addEventListener('salges_agences_updated', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('salges_agences_updated', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const [codeTourneeSelected, setCodeTourneeSelected] = useState<string>(() => {
    const live = getTourneesFromAgencies()
    return live[0]?.codeTournee || '027'
  }) // AIN ZOURA
  const [choixType, setChoixType] = useState<'Quantite' | 'Valeur' | 'Jetes' | 'Commande'>('Quantite')
  const [viewMode, setViewMode] = useState<'dialog' | 'report'>('dialog')
    const [searchTerm, setSearchTerm] = useState<string>('')

  // Tournée courante (Source : Table AGENCE uniquement, fallback catalogue uniquement si archivée)
  const tourneeCourante = useMemo(() => {
    if (!codeTourneeSelected) return undefined
    return (
      tourneesList.find(
        (t) =>
          t.codeTournee === codeTourneeSelected ||
          t.tournee === codeTourneeSelected ||
          t.displayLabel === codeTourneeSelected
      ) ||
      T05_TOURNEES_CATALOG.find((t) => t.codeTournee === codeTourneeSelected)
    )
  }, [codeTourneeSelected, tourneesList])

  // Données filtrées
  const filteredData = useMemo(() => {
    if (!searchTerm.trim()) return SEED_VENTES_MOIS_M1013_2026
    const term = searchTerm.toLowerCase()
    return SEED_VENTES_MOIS_M1013_2026.filter(
      (r) =>
        r.famille.toLowerCase().includes(term) ||
        r.codeFamille.toLowerCase().includes(term)
    )
  }, [searchTerm])

  // Titre du rapport selon le choix
  const reportTitle = useMemo(() => {
    switch (choixType) {
      case 'Quantite':
        return 'Ventes En Quantite Par Gamme'
      case 'Valeur':
        return 'Ventes En Valeur Par Gamme'
      case 'Jetes':
        return 'Jetés (Rendus) Par Gamme'
      case 'Commande':
        return 'Commandes Par Gamme'
      default:
        return 'Ventes Par Gamme'
    }
  }, [choixType])

  // Export Excel de la matrice
  const handleExportExcel = () => {
    try {
      const wsData = filteredData.map((r) => ({
        Famille: r.famille,
        Janvier: r.m01 ?? '',
        Février: r.m02 ?? '',
        Mars: r.m03 ?? '',
        Avril: r.m04 ?? '',
        Mai: r.m05 ?? '',
        Juin: r.m06 ?? '',
        Juillet: r.m07 ?? '',
        Aout: r.m08 ?? '',
        Septembre: r.m09 ?? '',
        Octobre: r.m10 ?? '',
        Novembre: r.m11 ?? '',
        Decembre: r.m12 ?? '',
      }))

      const ws = XLSX.utils.json_to_sheet(wsData)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Ventes Agence Mois')
      XLSX.writeFile(
        wb,
        `Ventes_Agence_${codeTourneeSelected || 'Global'}_${choixType}_${annee}.xlsx`
      )
      toast.success('Export Excel de la matrice mensuelle réussi !')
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
      {/* MODE 1 : DIALOGUE OFFICIEL MS ACCESS [F201 Vente Par Tournée (Mois)]       */}
      {/* ========================================================================= */}
      {viewMode === 'dialog' ? (
        <div className="max-w-xl mx-auto mt-8 bg-[#ece9d8] border-2 border-t-white border-l-white border-r-[#555] border-b-[#555] shadow-xl">
          {/* Bandeau supérieur bleu vif #0000ff avec titre blanc (Capture 1) */}
          <div className="bg-[#0000ff] text-white px-4 py-2.5 flex items-center justify-between">
            <h1 className="text-xl font-bold tracking-wide text-white">
              Ventes par Agence Par Mois
            </h1>
            <span className="text-[11px] bg-blue-900 text-white px-2 py-0.5 rounded font-mono">
              Analyse Mensuelle
            </span>
          </div>

          {/* Corps de la boîte de dialogue */}
          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
              {/* Colonne gauche : Année, Tournée, Cadre Choix */}
              <div className="md:col-span-2 space-y-4">
                {/* Année */}
                <div className="flex items-center gap-3">
                  <label className="text-[#800000] font-bold text-xs w-20">
                    Année:
                  </label>
                  <input
                    type="text"
                    value={annee}
                    onChange={(e) => setAnnee(e.target.value)}
                    className="w-32 px-2 py-1 text-xs font-bold font-mono text-black text-center focus:outline-none"
                    style={accessSunkenBoxStyle}
                  />
                </div>

                {/* Agence */}
                <div className="flex items-center gap-3">
                  <label className="text-[#800000] font-bold text-xs w-20">
                    Agence
                  </label>
                  <select
                    value={codeTourneeSelected}
                    onChange={(e) => setCodeTourneeSelected(e.target.value)}
                    className="w-56 px-2 py-1 text-xs font-bold text-black bg-white focus:outline-none"
                    style={accessSunkenBoxStyle}
                  >
                    <option value="">[Toutes les Agences - Global]</option>
                    {codeTourneeSelected &&
                      !tourneesList.some((t) => t.codeTournee === codeTourneeSelected) && (
                        <option value={codeTourneeSelected}>{codeTourneeSelected}</option>
                      )}
                    {tourneesList.map((t) => (
                      <option key={t.codeTournee} value={t.codeTournee}>
                        {t.tournee}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Cadre Choix avec ombre portée façon Capture 1 */}
                <div className="pt-2 flex items-start gap-4">
                  <span className="text-[#800000] font-bold text-xs w-20 pt-1">
                    Choix
                  </span>

                  <div className="border border-gray-400 bg-[#e8e4d2] p-3 space-y-2 rounded-xs shadow-[4px_4px_0px_#222] min-w-[200px]">
                    <label className="flex items-center gap-2 text-xs font-bold text-black cursor-pointer">
                      <input
                        type="radio"
                        name="f201_choix"
                        checked={choixType === 'Quantite'}
                        onChange={() => setChoixType('Quantite')}
                        className="w-3.5 h-3.5"
                      />
                      Ventes En Quantite
                    </label>

                    <label className="flex items-center gap-2 text-xs font-bold text-black cursor-pointer">
                      <input
                        type="radio"
                        name="f201_choix"
                        checked={choixType === 'Valeur'}
                        onChange={() => setChoixType('Valeur')}
                        className="w-3.5 h-3.5"
                      />
                      Ventes En Valeur
                    </label>

                    <label className="flex items-center gap-2 text-xs font-bold text-black cursor-pointer">
                      <input
                        type="radio"
                        name="f201_choix"
                        checked={choixType === 'Jetes'}
                        onChange={() => setChoixType('Jetes')}
                        className="w-3.5 h-3.5"
                      />
                      Jetés
                    </label>

                    <label className="flex items-center gap-2 text-xs font-bold text-black cursor-pointer">
                      <input
                        type="radio"
                        name="f201_choix"
                        checked={choixType === 'Commande'}
                        onChange={() => setChoixType('Commande')}
                        className="w-3.5 h-3.5"
                      />
                      Commande
                    </label>
                  </div>
                </div>

                {/* Bouton SQL */}
                <div className="pt-4 border-t border-[#c0c0c0] flex items-center gap-3">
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

              {/* Colonne droite : Boutons 3D verticaux */}
              <div className="flex flex-col gap-3 md:pl-4">
                {/* Imprimer */}
                <button
                  type="button"
                  onClick={() => setViewMode('report')}
                  className="w-full py-2 px-4 text-xs font-bold text-black hover:bg-[#e0ded0] active:bg-[#d0cdc0] flex items-center justify-center gap-2 shadow-sm cursor-pointer whitespace-nowrap"
                  style={accessRaisedBtnStyle}
                >
                  <Printer className="w-4 h-4 text-gray-800 shrink-0" />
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
          </div>
        </div>
      ) : (
        /* ========================================================================= */
        /* MODE 2 : ÉTAT OFFICIEL IMPRIMABLE [Ventes En Quantite Par Gamme]          */
        /* ========================================================================= */
        <div className="max-w-[1300px] mx-auto space-y-4">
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
                Imprimer (Paysage A4)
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

            <div className="flex items-center gap-3">
              {/* Sélecteur de métrique */}
              <div className="flex items-center gap-1">
                {(['Quantite', 'Valeur', 'Jetes', 'Commande'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setChoixType(mode)}
                    className={`px-2 py-0.5 text-xs font-bold cursor-pointer ${
                      choixType === mode ? 'bg-[#ffffcc] text-blue-900 border border-blue-900' : 'text-gray-700'
                    }`}
                    style={accessRaisedBtnStyle}
                  >
                    {mode === 'Quantite' ? 'Quantités' : mode === 'Valeur' ? 'Valeur' : mode === 'Jetes' ? 'Jetés' : 'Commande'}
                  </button>
                ))}
              </div>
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
                  placeholder="Filtrer famille..."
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
              {filteredData.length} famille(s)
            </span>
          </div>

          {/* Feuille de rapport A4 Paysage - Fidèle aux Captures 2 et 3 */}
          <div className="bg-white border-2 border-black p-6 shadow-2xl print:border-none print:shadow-none print:p-0 print:m-0 text-black font-sans overflow-x-auto">
            {/* En-tête officiel du rapport */}
            <div className="mb-4">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-bold text-xs tracking-wide text-black">
                    Dépositaire Danone Nador
                  </h3>
                  <div className="text-[11px] text-gray-800 mt-2 font-bold">
                    Année: {annee}
                  </div>
                </div>

                {/* Titre centré */}
                <div className="text-center">
                  <h1 className="text-xl font-extrabold tracking-wider text-black">
                    {reportTitle}
                  </h1>
                  <div className="text-sm font-bold text-black mt-1">
                    Agence: {codeTourneeSelected || 'Globale'}
                  </div>
                </div>

                {/* Date et heure d'édition */}
                <div className="text-right text-[11px] text-gray-800">
                  Editer le: 08/11/2026 08:24
                </div>
              </div>
            </div>

            {/* Table Matrice Mensuelle 13 Colonnes (Famille + 12 Mois) */}
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-t-2 border-b-2 border-black text-black">
                  <th className="px-2 py-1 text-center font-bold w-[14%]">Famille</th>
                  {MONTH_NAMES.map((m) => (
                    <th key={m} className="px-1 py-1 text-center font-bold w-[7%]">
                      {m}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredData.map((row) => (
                  <tr key={row.ord} className="hover:bg-blue-50/20">
                    {/* Nom Famille dans sa case bordée MS Access */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-2 py-0.5 font-bold text-black text-[10.5px] truncate max-w-[170px] bg-white">
                        {row.famille}
                      </div>
                    </td>

                    {/* Janvier */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-white h-6 flex items-center justify-end">
                        {formatCellVal(row.m01)}
                      </div>
                    </td>

                    {/* Février */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-white h-6 flex items-center justify-end">
                        {formatCellVal(row.m02)}
                      </div>
                    </td>

                    {/* Mars */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-white h-6 flex items-center justify-end">
                        {formatCellVal(row.m03)}
                      </div>
                    </td>

                    {/* Avril */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-white h-6 flex items-center justify-end">
                        {formatCellVal(row.m04)}
                      </div>
                    </td>

                    {/* Mai */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-white h-6 flex items-center justify-end">
                        {formatCellVal(row.m05)}
                      </div>
                    </td>

                    {/* Juin */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-white h-6 flex items-center justify-end">
                        {formatCellVal(row.m06)}
                      </div>
                    </td>

                    {/* Juillet */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-white h-6 flex items-center justify-end">
                        {formatCellVal(row.m07)}
                      </div>
                    </td>

                    {/* Aout */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-white h-6 flex items-center justify-end">
                        {formatCellVal(row.m08)}
                      </div>
                    </td>

                    {/* Septembre */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-white h-6 flex items-center justify-end">
                        {formatCellVal(row.m09)}
                      </div>
                    </td>

                    {/* Octobre */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-white h-6 flex items-center justify-end">
                        {formatCellVal(row.m10)}
                      </div>
                    </td>

                    {/* Novembre */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-white h-6 flex items-center justify-end">
                        {formatCellVal(row.m11)}
                      </div>
                    </td>

                    {/* Decembre */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-white h-6 flex items-center justify-end">
                        {formatCellVal(row.m12)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

          </div>
  )
}
