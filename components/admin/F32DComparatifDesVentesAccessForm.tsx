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
  TrendingDown,
  Search,
  ChevronLeft,
  ChevronRight,
  Info,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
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

// ============================================================================
// INTERFACE & DONNÉES EXACTES DES CAPTURES 2 & 3 [Comparatif Ventes par tourné]
// Période Cible : 01/11/2026 au 08/11/2026
// Période Référence : 01/11/2025 au 08/11/2025
// ============================================================================
export interface ComparatifVenteRow {
  codeTournee?: string
  nomTournee?: string
  codeFamille: string
  gamme: string
  qteCible: number // Vnet1
  valCible: number // VVNET1
  qteRef: number // Vnet2
  valRef: number // VVNET2
  ecartVal: number // VVNET1 - VVNET2
  evoCA: number // ((VVNET1 - VVNET2) / VVNET2) * 100
  evoQte: number // ((Vnet1 - Vnet2) / Vnet2) * 100
}

export const SEED_COMPARATIF_VENTES_01_08_11_2026_VS_2025: ComparatifVenteRow[] = [
  // Famille : LP SALIM ELO 47CL (31 tournées dans la capture)
  { codeTournee: 'T01', nomTournee: 'Agence 01', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 164.0, valCible: 1158.99, qteRef: 649.5, valRef: 4590.02, ecartVal: -3431.03, evoCA: -74.75, evoQte: -74.75 },
  { codeTournee: 'T02', nomTournee: 'Agence 02', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 1605.0, valCible: 11342.54, qteRef: 1657.0, valRef: 11710.02, ecartVal: -367.48, evoCA: -3.14, evoQte: -3.14 },
  { codeTournee: 'T03', nomTournee: 'Agence 03', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 2710.0, valCible: 20054.00, qteRef: 3063.0, valRef: 22666.20, ecartVal: -2612.20, evoCA: -11.52, evoQte: -11.52 },
  { codeTournee: 'T04', nomTournee: 'Agence 04', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 1412.5, valCible: 9982.14, qteRef: 1465.5, valRef: 10356.69, ecartVal: -374.55, evoCA: -3.62, evoQte: -3.62 },
  { codeTournee: 'T05', nomTournee: 'Agence 05', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 434.0, valCible: 3067.08, qteRef: 668.0, valRef: 4720.76, ecartVal: -1653.68, evoCA: -35.03, evoQte: -35.03 },
  { codeTournee: 'T06', nomTournee: 'Agence 06', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 1356.0, valCible: 10034.40, qteRef: 1663.5, valRef: 12309.90, ecartVal: -2275.50, evoCA: -18.49, evoQte: -18.49 },
  { codeTournee: 'T07', nomTournee: 'Agence 07', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 1161.5, valCible: 8208.32, qteRef: 1213.5, valRef: 8575.80, ecartVal: -367.48, evoCA: -4.29, evoQte: -4.29 },
  { codeTournee: 'T08', nomTournee: 'Agence 08', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 1687.0, valCible: 12483.80, qteRef: 2368.0, valRef: 17523.20, ecartVal: -5039.40, evoCA: -28.76, evoQte: -28.76 },
  { codeTournee: 'T09', nomTournee: 'Agence 09', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 383.0, valCible: 2706.66, qteRef: 340.0, valRef: 2402.78, ecartVal: 303.88, evoCA: 12.65, evoQte: 12.65 },
  { codeTournee: 'T10', nomTournee: 'Agence 10', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 2348.5, valCible: 17378.90, qteRef: 2728.0, valRef: 20187.20, ecartVal: -2808.30, evoCA: -13.91, evoQte: -13.91 },
  { codeTournee: 'T11', nomTournee: 'Agence 11', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 2853.5, valCible: 21115.90, qteRef: 3339.0, valRef: 24708.60, ecartVal: -3592.70, evoCA: -14.54, evoQte: -14.54 },
  { codeTournee: 'T12', nomTournee: 'Agence 12', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 562.0, valCible: 4158.80, qteRef: 727.0, valRef: 5379.80, ecartVal: -1221.00, evoCA: -22.70, evoQte: -22.70 },
  { codeTournee: 'T13', nomTournee: 'Agence 13', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 280.0, valCible: 2072.00, qteRef: 157.0, valRef: 1161.80, ecartVal: 910.20, evoCA: 78.34, evoQte: 78.34 },
  { codeTournee: 'T14', nomTournee: 'Agence 14', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 1021.5, valCible: 7559.10, qteRef: 1464.5, valRef: 10837.30, ecartVal: -3278.20, evoCA: -30.25, evoQte: -30.25 },
  { codeTournee: 'T15', nomTournee: 'Agence 15', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 2487.5, valCible: 18407.50, qteRef: 2810.5, valRef: 20797.70, ecartVal: -2390.20, evoCA: -11.49, evoQte: -11.49 },
  { codeTournee: 'T16', nomTournee: 'Agence 16', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 2762.5, valCible: 20442.50, qteRef: 2873.0, valRef: 21260.20, ecartVal: -817.70, evoCA: -3.85, evoQte: -3.85 },
  { codeTournee: 'T17', nomTournee: 'Agence 17', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 826.5, valCible: 5840.88, qteRef: 1224.0, valRef: 8650.01, ecartVal: -2809.13, evoCA: -32.48, evoQte: -32.48 },
  { codeTournee: 'T18', nomTournee: 'Agence 18', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 437.5, valCible: 3091.81, qteRef: 325.5, valRef: 2300.31, ecartVal: 791.50, evoCA: 34.41, evoQte: 34.41 },
  { codeTournee: 'T19', nomTournee: 'Agence 19', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 1290.0, valCible: 9116.43, qteRef: 1264.0, valRef: 8932.69, ecartVal: 183.74, evoCA: 2.06, evoQte: 2.06 },
  { codeTournee: 'T20', nomTournee: 'Agence 20', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 2216.5, valCible: 15664.01, qteRef: 2504.0, valRef: 17695.77, ecartVal: -2031.76, evoCA: -11.48, evoQte: -11.48 },
  { codeTournee: 'T21', nomTournee: 'Agence 21', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 2006.5, valCible: 14848.10, qteRef: 2304.5, valRef: 17053.30, ecartVal: -2205.20, evoCA: -12.93, evoQte: -12.93 },
  { codeTournee: 'T22', nomTournee: 'Agence 22', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 1713.0, valCible: 12105.77, qteRef: 1591.0, valRef: 11243.60, ecartVal: 862.17, evoCA: 7.67, evoQte: 7.67 },
  { codeTournee: 'T23', nomTournee: 'Agence 23', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 1515.5, valCible: 11214.70, qteRef: 1353.0, valRef: 10012.20, ecartVal: 1202.50, evoCA: 12.01, evoQte: 12.01 },
  { codeTournee: 'T24', nomTournee: 'Agence 24', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 1882.5, valCible: 13303.63, qteRef: 2530.5, valRef: 17883.04, ecartVal: -4579.42, evoCA: -25.61, evoQte: -25.61 },
  { codeTournee: 'T25', nomTournee: 'Agence 25', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 2493.5, valCible: 18451.90, qteRef: 2988.0, valRef: 22111.20, ecartVal: -3659.30, evoCA: -16.55, evoQte: -16.55 },
  { codeTournee: 'T26', nomTournee: 'Agence 26', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 1556.5, valCible: 11518.10, qteRef: 2205.5, valRef: 16320.70, ecartVal: -4802.60, evoCA: -29.43, evoQte: -29.43 },
  { codeTournee: 'T27', nomTournee: 'Agence 27', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 442.5, valCible: 3274.50, qteRef: 650.5, valRef: 4813.70, ecartVal: -1539.20, evoCA: -31.98, evoQte: -31.98 },
  { codeTournee: 'T28', nomTournee: 'Agence 28', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 737.5, valCible: 5457.50, qteRef: 932.0, valRef: 6896.80, ecartVal: -1439.30, evoCA: -20.87, evoQte: -20.87 },
  { codeTournee: 'T29', nomTournee: 'Agence 29', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 1304.0, valCible: 9215.37, qteRef: 1456.5, valRef: 10293.09, ecartVal: -1077.72, evoCA: -10.47, evoQte: -10.47 },
  { codeTournee: 'T30', nomTournee: 'Agence 30', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 1704.0, valCible: 12609.60, qteRef: 2520.5, valRef: 18651.70, ecartVal: -6042.10, evoCA: -32.39, evoQte: -32.39 },
  { codeTournee: 'T31', nomTournee: 'Agence 31', codeFamille: 'F01', gamme: 'LP SALIM ELO 47CL', qteCible: 2286.0, valCible: 16155.16, qteRef: 2685.0, valRef: 18974.90, ecartVal: -2819.73, evoCA: -14.86, evoQte: -14.86 },

  // Famille : LAIT DEMI-ECREME 200ML
  { codeTournee: 'T01', nomTournee: 'Agence 01', codeFamille: 'F02', gamme: 'LAIT DEMI-ECREME 200ML', qteCible: -4.0, valCible: -9.00, qteRef: 360.0, valRef: 810.00, ecartVal: -819.00, evoCA: -101.11, evoQte: -101.11 },

  // Famille : CENTRALE JIBI (18 tournées dans la capture)
  { codeTournee: 'T01', nomTournee: 'Agence 01', codeFamille: 'F03', gamme: 'CENTRALE JIBI', qteCible: 959.0, valCible: 3404.45, qteRef: 528.0, valRef: 1874.40, ecartVal: 1530.05, evoCA: 81.63, evoQte: 81.63 },
  { codeTournee: 'T02', nomTournee: 'Agence 02', codeFamille: 'F03', gamme: 'CENTRALE JIBI', qteCible: 240.0, valCible: 813.65, qteRef: 360.0, valRef: 1220.47, ecartVal: -406.82, evoCA: -33.33, evoQte: -33.33 },
  { codeTournee: 'T03', nomTournee: 'Agence 03', codeFamille: 'F03', gamme: 'CENTRALE JIBI', qteCible: 600.0, valCible: 2130.00, qteRef: 742.0, valRef: 2634.10, ecartVal: -504.10, evoCA: -19.14, evoQte: -19.14 },
  { codeTournee: 'T04', nomTournee: 'Agence 04', codeFamille: 'F03', gamme: 'CENTRALE JIBI', qteCible: 168.0, valCible: 596.40, qteRef: 24.0, valRef: 85.20, ecartVal: 511.20, evoCA: 600.00, evoQte: 600.00 },
  { codeTournee: 'T05', nomTournee: 'Agence 05', codeFamille: 'F03', gamme: 'CENTRALE JIBI', qteCible: 718.0, valCible: 2548.90, qteRef: 528.0, valRef: 1874.40, ecartVal: 674.50, evoCA: 35.98, evoQte: 35.98 },
  { codeTournee: 'T06', nomTournee: 'Agence 06', codeFamille: 'F03', gamme: 'CENTRALE JIBI', qteCible: 552.0, valCible: 1871.39, qteRef: 240.0, valRef: 813.65, ecartVal: 1057.74, evoCA: 130.00, evoQte: 130.00 },
  { codeTournee: 'T07', nomTournee: 'Agence 07', codeFamille: 'F03', gamme: 'CENTRALE JIBI', qteCible: 360.0, valCible: 1220.47, qteRef: 216.0, valRef: 732.28, ecartVal: 488.19, evoCA: 66.67, evoQte: 66.67 },
  { codeTournee: 'T08', nomTournee: 'Agence 08', codeFamille: 'F03', gamme: 'CENTRALE JIBI', qteCible: 600.0, valCible: 2130.00, qteRef: 864.0, valRef: 3067.20, ecartVal: -937.20, evoCA: -30.56, evoQte: -30.56 },
  { codeTournee: 'T09', nomTournee: 'Agence 09', codeFamille: 'F03', gamme: 'CENTRALE JIBI', qteCible: 192.0, valCible: 650.92, qteRef: 48.0, valRef: 162.73, ecartVal: 488.19, evoCA: 300.00, evoQte: 300.00 },
  { codeTournee: 'T10', nomTournee: 'Agence 10', codeFamille: 'F03', gamme: 'CENTRALE JIBI', qteCible: 720.0, valCible: 2440.94, qteRef: 456.0, valRef: 1545.93, ecartVal: 895.01, evoCA: 57.89, evoQte: 57.89 },
  { codeTournee: 'T11', nomTournee: 'Agence 11', codeFamille: 'F03', gamme: 'CENTRALE JIBI', qteCible: 384.0, valCible: 1301.84, qteRef: 216.0, valRef: 732.28, ecartVal: 569.55, evoCA: 77.78, evoQte: 77.78 },
  { codeTournee: 'T12', nomTournee: 'Agence 12', codeFamille: 'F03', gamme: 'CENTRALE JIBI', qteCible: 360.0, valCible: 1278.00, qteRef: 360.0, valRef: 1278.00, ecartVal: 0.00, evoCA: 0.00, evoQte: 0.00 },
  { codeTournee: 'T13', nomTournee: 'Agence 13', codeFamille: 'F03', gamme: 'CENTRALE JIBI', qteCible: 463.0, valCible: 1569.66, qteRef: 384.0, valRef: 1301.84, ecartVal: 267.83, evoCA: 20.57, evoQte: 20.57 },
  { codeTournee: 'T14', nomTournee: 'Agence 14', codeFamille: 'F03', gamme: 'CENTRALE JIBI', qteCible: 552.0, valCible: 1871.39, qteRef: 672.0, valRef: 2278.21, ecartVal: -406.82, evoCA: -17.86, evoQte: -17.86 },
  { codeTournee: 'T15', nomTournee: 'Agence 15', codeFamille: 'F03', gamme: 'CENTRALE JIBI', qteCible: 600.0, valCible: 2034.12, qteRef: 624.0, valRef: 2115.48, ecartVal: -81.36, evoCA: -3.85, evoQte: -3.85 },
  { codeTournee: 'T16', nomTournee: 'Agence 16', codeFamille: 'F03', gamme: 'CENTRALE JIBI', qteCible: 959.0, valCible: 3404.45, qteRef: 886.0, valRef: 3145.30, ecartVal: 259.15, evoCA: 8.24, evoQte: 8.24 },
  { codeTournee: 'T17', nomTournee: 'Agence 17', codeFamille: 'F03', gamme: 'CENTRALE JIBI', qteCible: 240.0, valCible: 813.65, qteRef: 1104.0, valRef: 3742.78, ecartVal: -2929.13, evoCA: -78.26, evoQte: -78.26 },
  { codeTournee: 'T18', nomTournee: 'Agence 18', codeFamille: 'F03', gamme: 'CENTRALE JIBI', qteCible: 719.0, valCible: 2437.55, qteRef: 408.0, valRef: 1383.20, ecartVal: 1054.35, evoCA: 76.23, evoQte: 76.23 },
]

export interface F32DComparatifDesVentesAccessFormProps {
  initialDateDebutP1?: string
  initialDateFinP1?: string
  initialDateDebutP2?: string
  initialDateFinP2?: string
  initialTournee?: string
  onClose?: () => void
}

export function F32DComparatifDesVentesAccessForm({
  initialDateDebutP1 = '01/11/2026',
  initialDateFinP1 = '08/11/2026',
  initialDateDebutP2 = '01/11/2025',
  initialDateFinP2 = '08/11/2025',
  initialTournee = '',
  onClose,
}: F32DComparatifDesVentesAccessFormProps) {
  // Paramètres [Formulaires]![F32D Comparatif des ventes]
  const [dateDebutP1, setDateDebutP1] = useState<string>(initialDateDebutP1)
  const [dateFinP1, setDateFinP1] = useState<string>(initialDateFinP1)
  const [dateDebutP2, setDateDebutP2] = useState<string>(initialDateDebutP2)
  const [dateFinP2, setDateFinP2] = useState<string>(initialDateFinP2)
  const [tournee, setTournee] = useState<string>(initialTournee)
  const [moyenneJournaliere, setMoyenneJournaliere] = useState<boolean>(false)
  const [viewMode, setViewMode] = useState<'dialog' | 'report'>('dialog')
    const [searchTerm, setSearchTerm] = useState<string>('')

  const liveAgencies = useLiveAgencies()

  // Liste des tournées (Source : Table AGENCE uniquement)
  const tourneesList = useMemo(() => {
    return getTourneesFromAgencies()
  }, [liveAgencies.salesTournees])

  // Données filtrées
  const filteredData = useMemo(() => {
    let list = [...SEED_COMPARATIF_VENTES_01_08_11_2026_VS_2025]
    if (tournee) {
      const selectedObj = tourneesList.find(
        (t) => t.codeTournee === tournee || t.tournee === tournee || t.displayLabel === tournee
      )
      const qLower = tournee.toLowerCase()
      const namePart = tournee.includes(':') ? tournee.split(':')[1]?.trim().toLowerCase() : qLower
      list = list.filter(
        (r) =>
          r.nomTournee?.toLowerCase().includes(qLower) ||
          (namePart && r.nomTournee?.toLowerCase().includes(namePart)) ||
          r.codeTournee === tournee ||
          (selectedObj && (r.codeTournee === selectedObj.codeTournee || r.nomTournee === selectedObj.tournee))
      )
    }
    if (searchTerm) {
      const q = searchTerm.toLowerCase()
      list = list.filter((r) => r.gamme.toLowerCase().includes(q))
    }
    return list
  }, [tournee, searchTerm])

  // Totaux globaux
  const totals = useMemo(() => {
    const totalQteP1 = filteredData.reduce((acc, r) => acc + r.qteCible, 0)
    const totalValP1 = filteredData.reduce((acc, r) => acc + r.valCible, 0)
    const totalQteP2 = filteredData.reduce((acc, r) => acc + r.qteRef, 0)
    const totalValP2 = filteredData.reduce((acc, r) => acc + r.valRef, 0)
    const totalEcart = totalValP1 - totalValP2
    const totalEvoCA = totalValP2 !== 0 ? (totalEcart / totalValP2) * 100 : 0
    const totalEvoQte = totalQteP2 !== 0 ? ((totalQteP1 - totalQteP2) / totalQteP2) * 100 : 0
    return { totalQteP1, totalValP1, totalQteP2, totalValP2, totalEcart, totalEvoCA, totalEvoQte }
  }, [filteredData])

  // Formatage nombres
  const formatVal = (val: number) => {
    return val.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }

  const formatQte = (val: number) => {
    return val.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  }

  // Cellule écart : Fond rouge et texte noir gras si négatif, fond blanc si positif (Capture 2 & 3 exacte)
  const renderEcartCell = (ecart: number) => {
    if (ecart < 0) {
      return (
        <span className="bg-[#ff0000] text-black font-black px-1.5 py-0.5 rounded-none block text-right">
          {formatVal(ecart)}
        </span>
      )
    }
    return (
      <span className="text-black font-bold px-1.5 py-0.5 block text-right">
        {formatVal(ecart)}
      </span>
    )
  }

  // Export Excel
  const handleExportExcel = () => {
    const rows = filteredData.map((r) => ({
      Gamme: r.gamme,
      'Qte Cible (2026)': r.qteCible,
      'Valeur Cible (2026)': r.valCible,
      'Qte Reference (2025)': r.qteRef,
      'Valeur Reference (2025)': r.valRef,
      'Ecart Valeur': r.ecartVal,
      'Evo CA (%)': r.evoCA.toFixed(2),
      'Evo Qte (%)': r.evoQte.toFixed(2),
    }))

    rows.push({
      Gamme: 'TOTAL',
      'Qte Cible (2026)': totals.totalQteP1,
      'Valeur Cible (2026)': totals.totalValP1,
      'Qte Reference (2025)': totals.totalQteP2,
      'Valeur Reference (2025)': totals.totalValP2,
      'Ecart Valeur': totals.totalEcart,
      'Evo CA (%)': totals.totalEvoCA.toFixed(2),
      'Evo Qte (%)': totals.totalEvoQte.toFixed(2),
    })

    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Comparatif_Ventes')
    XLSX.writeFile(wb, `F32D_Comparatif_Ventes_${dateDebutP1.replace(/\//g, '-')}_vs_${dateDebutP2.replace(/\//g, '-')}.xlsx`)
    toast.success('Comparatif des ventes exporté avec succès !')
  }

  return (
    <div className="flex-1 flex flex-col bg-[#c0c0c0] font-sans select-none min-h-[620px]">
      {/* ======================================================================================== */}
      {/* VUE 1 : DIALOGUE OFFICIEL MS ACCESS [F32D Comparatif des ventes] (Capture 1)               */}
      {/* ======================================================================================== */}
      {viewMode === 'dialog' ? (
        <div className="flex-1 flex items-center justify-center p-2 sm:p-4">
          <div
            className="w-full max-w-[520px] bg-[#ece9d8] border-2 border-white shadow-2xl relative"
            style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}
          >
            {/* Barre de titre de fenêtre Access */}
            <div className="bg-[#000080] text-white px-2 py-0.5 text-xs font-bold flex items-center justify-between select-none">
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 bg-white text-[#000080] flex items-center justify-center text-[10px] font-black border border-slate-300">
                  📁
                </span>
                <span>Comparatif de Vente</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-4 h-4 bg-[#ece9d8] text-black font-bold text-xs flex items-center justify-center border border-t-white border-l-white border-r-[#808080] border-b-[#808080] hover:bg-[#ff8080]"
              >
                ✕
              </button>
            </div>

            {/* Bannière bleu ciel MS Access exacte : Comparatif Des ventes (Capture 1) */}
            <div className="bg-[#0090ff] text-white px-4 py-3 border-b-2 border-[#0060c0]">
              <h1
                className="text-2xl font-bold tracking-tight text-white drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]"
                style={{ fontFamily: 'Arial, sans-serif' }}
              >
                Comparatif Des ventes
              </h1>
            </div>

            {/* Corps du dialogue */}
            <div className="p-6 bg-[#ece9d8] flex justify-between gap-6">
              {/* Colonne de gauche : Période Cible, Période Référence, Tournée, Moyenne Journalière */}
              <div className="flex-1 space-y-3 pt-1">
                {/* Ligne 1 : Période Cible : Du / Au */}
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs text-[#800000] w-28">Période Cible :</span>
                  <span className="font-bold text-xs text-[#800000]">Du:</span>
                  <input
                    type="text"
                    value={dateDebutP1}
                    onChange={(e) => setDateDebutP1(e.target.value)}
                    className="w-24 px-1.5 py-0.5 text-xs font-bold text-black text-center focus:outline-none"
                    style={accessSunkenBoxStyle}
                  />
                  <span className="font-bold text-xs text-[#800000]">Au:</span>
                  <input
                    type="text"
                    value={dateFinP1}
                    onChange={(e) => setDateFinP1(e.target.value)}
                    className="w-24 px-1.5 py-0.5 text-xs font-bold text-black text-center focus:outline-none"
                    style={accessSunkenBoxStyle}
                  />
                </div>

                {/* Ligne 2 : Période Référence Du / Au */}
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs text-[#800000] w-28">Période Référence</span>
                  <span className="font-bold text-xs text-[#800000]">Du:</span>
                  <input
                    type="text"
                    value={dateDebutP2}
                    onChange={(e) => setDateDebutP2(e.target.value)}
                    className="w-24 px-1.5 py-0.5 text-xs font-bold text-black text-center focus:outline-none"
                    style={accessSunkenBoxStyle}
                  />
                  <span className="font-bold text-xs text-[#800000]">Au:</span>
                  <input
                    type="text"
                    value={dateFinP2}
                    onChange={(e) => setDateFinP2(e.target.value)}
                    className="w-24 px-1.5 py-0.5 text-xs font-bold text-black text-center focus:outline-none"
                    style={accessSunkenBoxStyle}
                  />
                </div>

                {/* Ligne 3 : Tourné: (Combobox) */}
                <div className="flex items-center gap-2 pt-1">
                  <span className="font-bold text-xs text-[#800000] w-28">Agence:</span>
                  <select
                    value={tournee}
                    onChange={(e) => setTournee(e.target.value)}
                    className="flex-1 px-1.5 py-0.5 text-xs font-bold text-black focus:outline-none cursor-pointer"
                    style={accessSunkenBoxStyle}
                  >
                    <option value="">[Toutes les Agences]</option>
                    {tournee && !tourneesList.some((t) => t.tournee === tournee || t.codeTournee === tournee) && (
                      <option value={tournee}>{tournee}</option>
                    )}
                    {tourneesList.map((t) => (
                      <option key={t.codeTournee} value={t.tournee}>
                        {t.displayLabel || t.tournee}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Ligne 4 : En Moyenne Journaliére: (Checkbox orange Capture 1) */}
                <div className="flex items-center gap-2 pt-2">
                  <span className="font-bold text-xs text-[#ff6600] w-36">
                    En Moyenne Journaliére:
                  </span>
                  <input
                    type="checkbox"
                    checked={moyenneJournaliere}
                    onChange={(e) => setMoyenneJournaliere(e.target.checked)}
                    className="cursor-pointer w-4 h-4"
                  />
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
              <span>SALGES • Comparatif des Ventes</span>
              <span className="font-bold">Comparatif Ventes par Agence</span>
            </div>
          </div>
        </div>
      ) : (
        /* ======================================================================================== */
        /* VUE 2 : ÉTAT OFFICIEL MS ACCESS "Comparatif Ventes par tourné" (Captures 2 & 3)           */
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
                <span className="font-bold text-blue-900 text-xs">
                  {tournee ? `Agence : ${tournee}` : '[Toutes les Agences]'}
                </span>
              </div>

              <div className="flex items-center gap-1 bg-white px-2 py-0.5 rounded border border-slate-300">
                <span className="font-bold text-slate-700 text-[11px]">Cible :</span>
                <span className="font-bold text-black text-xs">{dateDebutP1} - {dateFinP1}</span>
                <span className="font-bold text-slate-700 text-[11px] ml-2">Réf :</span>
                <span className="font-bold text-black text-xs">{dateDebutP2} - {dateFinP2}</span>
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
          <div className="bg-[#f4f3ee] border-b border-[#808080] px-3 py-1.5 flex items-center gap-2 text-xs shrink-0 select-none print:hidden">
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

          {/* Corps de l'état imprimable MS Access (Captures 2 & 3 exactes) */}
          <div className="flex-1 p-6 max-w-[1100px] mx-auto w-full bg-white print:p-0">
            {/* En-tête de l'état */}
            <div className="flex items-start justify-between pb-1 font-sans">
              <div>
                <div className="font-bold text-xs text-black">Dépositaire Danone Nador</div>
              </div>

              <div className="text-center">
                <h1 className="text-xl font-bold tracking-tight text-[#0000ff]">
                  Comparatif Ventes par Agence
                </h1>
              </div>

              <div className="text-right text-xs font-bold text-black">
                <div>Agence: {tournee || ''}</div>
              </div>
            </div>

            {/* Périodes Cible et Référence (Capture 2) */}
            <div className="flex items-center justify-between text-xs font-bold text-black mt-2">
              <div className="flex items-center gap-4">
                <span>Période Cible &nbsp;&nbsp; Du &nbsp; {dateDebutP1} &nbsp;&nbsp; Au : {dateFinP1}</span>
              </div>
            </div>
            <div className="text-xs font-bold text-black mt-1">
              <span>Période Réf &nbsp;&nbsp; Du &nbsp; {dateDebutP2} &nbsp;&nbsp; Au &nbsp; {dateFinP2}</span>
            </div>

            {/* Tableau principal du Comparatif (Captures 2 & 3 exactes) */}
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-[11px] font-sans">
                <thead>
                  {/* Ligne 1 d'en-tête : Gamme, Période Cible, Période Référence, Ecart, Evo CA, Evo Qte */}
                  <tr className="border-t-2 border-b border-black font-bold text-black text-center bg-white">
                    <th className="px-2 py-1 text-left w-52 border-r border-slate-300">
                      Gamme
                    </th>
                    <th colSpan={2} className="px-1 py-1 border-r border-slate-300 bg-slate-50">
                      Du : {dateDebutP1} Au : {dateFinP1}
                    </th>
                    <th colSpan={2} className="px-1 py-1 border-r border-slate-300 bg-slate-50">
                      Période Référence
                    </th>
                    <th className="px-2 py-1 w-24 border-r border-slate-300">
                      Ecart
                    </th>
                    <th className="px-1.5 py-1 w-16 border-r border-slate-300">
                      Evo CA
                    </th>
                    <th className="px-1.5 py-1 w-16">
                      Evo Qte
                    </th>
                  </tr>

                  {/* Ligne 2 d'en-tête : Sous-colonnes */}
                  <tr className="border-b-2 border-black font-bold text-[10px] text-slate-800 text-center">
                    <th className="border-r border-slate-300" />
                    {/* Cible */}
                    <th className="px-1 py-0.5 w-16 text-right">Qte</th>
                    <th className="px-1 py-0.5 w-24 text-right border-r border-slate-300">Valeur</th>
                    {/* Réf */}
                    <th className="px-1 py-0.5 w-16 text-right">Qte</th>
                    <th className="px-1 py-0.5 w-24 text-right border-r border-slate-300">Valeur</th>
                    {/* Ecart & Evo */}
                    <th className="border-r border-slate-300" />
                    <th className="border-r border-slate-300 text-center">%</th>
                    <th className="text-center">%</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredData.map((r, idx) => (
                    <tr key={`${r.gamme}-${idx}`} className="border-b border-gray-200 hover:bg-yellow-50">
                      {/* Gamme */}
                      <td className="px-1.5 py-0.5 font-bold text-black border-r border-slate-200 truncate">
                        <span className="border border-slate-300 px-1.5 py-0.2 rounded bg-white inline-block w-full">
                          {r.gamme}
                        </span>
                      </td>

                      {/* Période Cible : Qte & Valeur */}
                      <td className="px-1.5 py-0.5 text-right font-medium">
                        {formatQte(r.qteCible)}
                      </td>
                      <td className="px-1.5 py-0.5 text-right border-r border-slate-200 font-medium">
                        {formatVal(r.valCible)}
                      </td>

                      {/* Période Référence : Qte & Valeur */}
                      <td className="px-1.5 py-0.5 text-right font-medium">
                        {formatQte(r.qteRef)}
                      </td>
                      <td className="px-1.5 py-0.5 text-right border-r border-slate-200 font-medium">
                        {formatVal(r.valRef)}
                      </td>

                      {/* Ecart (Rouge si négatif - Capture 2 & 3 exacte) */}
                      <td className="px-0 py-0.5 border-r border-slate-200">
                        {renderEcartCell(r.ecartVal)}
                      </td>

                      {/* Evo CA */}
                      <td className="px-1.5 py-0.5 text-right border-r border-slate-200 font-bold text-slate-800">
                        {r.evoCA.toFixed(2).replace('.', ',')}
                      </td>

                      {/* Evo Qte */}
                      <td className="px-1.5 py-0.5 text-right font-bold text-slate-800">
                        {r.evoQte.toFixed(2).replace('.', ',')}
                      </td>
                    </tr>
                  ))}
                </tbody>

                {/* Total Général */}
                <tfoot>
                  <tr className="border-t-2 border-b-2 border-black bg-white font-black text-xs">
                    <td className="px-2 py-1.5 text-black border-r border-slate-300">
                      TOTAL
                    </td>
                    <td className="px-1.5 py-1.5 text-right">
                      {formatQte(totals.totalQteP1)}
                    </td>
                    <td className="px-1.5 py-1.5 text-right border-r border-slate-300">
                      {formatVal(totals.totalValP1)}
                    </td>
                    <td className="px-1.5 py-1.5 text-right">
                      {formatQte(totals.totalQteP2)}
                    </td>
                    <td className="px-1.5 py-1.5 text-right border-r border-slate-300">
                      {formatVal(totals.totalValP2)}
                    </td>
                    <td className="px-0 py-1.5 border-r border-slate-300">
                      {renderEcartCell(totals.totalEcart)}
                    </td>
                    <td className="px-1.5 py-1.5 text-right border-r border-slate-300 font-black">
                      {totals.totalEvoCA.toFixed(2).replace('.', ',')}%
                    </td>
                    <td className="px-1.5 py-1.5 text-right font-black">
                      {totals.totalEvoQte.toFixed(2).replace('.', ',')}%
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}


    </div>
  )
}

