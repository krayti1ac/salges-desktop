'use client'
import { getTourneesFromAgencies, type TourneeItemFromAgency } from '@/lib/user-agencies'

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
  DollarSign,
  Package,
  Layers,
  Filter,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import { useLiveArticles } from '@/lib/use-live-master-data'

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
// DONNÉES CATALOGUE TOURNÉES, CATÉGORIES & ARTICLES (Requête 3 : Matrice Cartésienne)
// [T05 Tournées] x [T00 Categorie] x [T01 Articles]
// ============================================================================
export interface CategorieArticleRow {
  codeCategorie: string
  nomCategorie: string
  codeArticle: string
  article: string
  uniteVente: number
}

export const SEED_CATEGORIES_ARTICLES: CategorieArticleRow[] = [
  // Catégorie 1 : LAIT FRAIS & UHT
  { codeCategorie: 'CAT01', nomCategorie: 'LAIT PASTEURISE & UHT', codeArticle: '1001', article: 'LP SALIM ELO 47CL', uniteVente: 20 },
  { codeCategorie: 'CAT01', nomCategorie: 'LAIT PASTEURISE & UHT', codeArticle: '1002', article: 'CENTRALE JIBI 110G', uniteVente: 24 },
  { codeCategorie: 'CAT01', nomCategorie: 'LAIT PASTEURISE & UHT', codeArticle: '1015', article: 'LAIT UHT SALIM 1L', uniteVente: 12 },
  { codeCategorie: 'CAT01', nomCategorie: 'LAIT PASTEURISE & UHT', codeArticle: '1016', article: 'LAIT UHT ENTIER SALIM 1/2L', uniteVente: 12 },

  // Catégorie 2 : YAOURTS & AROMATISES
  { codeCategorie: 'CAT02', nomCategorie: 'YAOURTS & LAITS FERMENTES', codeArticle: '1003', article: 'JAMILA GRENADINE', uniteVente: 24 },
  { codeCategorie: 'CAT02', nomCategorie: 'YAOURTS & LAITS FERMENTES', codeArticle: '1004', article: 'DANONE ASSIL 110G', uniteVente: 24 },
  { codeCategorie: 'CAT02', nomCategorie: 'YAOURTS & LAITS FERMENTES', codeArticle: '1005', article: 'ASSIRI TETRA 440G', uniteVente: 12 },
  { codeCategorie: 'CAT02', nomCategorie: 'YAOURTS & LAITS FERMENTES', codeArticle: '1008', article: 'DANONE VELOUTE 110G', uniteVente: 24 },
  { codeCategorie: 'CAT02', nomCategorie: 'YAOURTS & LAITS FERMENTES', codeArticle: '1017', article: 'ACTIVIA BRASSE CEREALE 110G', uniteVente: 24 },

  // Catégorie 3 : DESSERTS & GOURMANDS
  { codeCategorie: 'CAT03', nomCategorie: 'DESSERTS & SPECIALITES', codeArticle: '1009', article: 'DANETTE CREME CHOCOLAT 80G', uniteVente: 24 },
  { codeCategorie: 'CAT03', nomCategorie: 'DESSERTS & SPECIALITES', codeArticle: '1010', article: 'DANETTE FLAN CARAMEL 80G', uniteVente: 24 },
  { codeCategorie: 'CAT03', nomCategorie: 'DESSERTS & SPECIALITES', codeArticle: '1018', article: 'DANETTE TIRAMISU 80G', uniteVente: 24 },

  // Catégorie 4 : ENFANTS (DANINO & DANUP)
  { codeCategorie: 'CAT04', nomCategorie: 'GAMME ENFANTS & BOISSONS', codeArticle: '1006', article: 'DANUP BUBBLES 170G', uniteVente: 20 },
  { codeCategorie: 'CAT04', nomCategorie: 'GAMME ENFANTS & BOISSONS', codeArticle: '1007', article: 'P\'TIT DANUP 130G', uniteVente: 20 },
  { codeCategorie: 'CAT04', nomCategorie: 'GAMME ENFANTS & BOISSONS', codeArticle: '1012', article: 'DANINO FRAISE 40G', uniteVente: 24 },

  // Catégorie 5 : FROMAGES FRAIS
  { codeCategorie: 'CAT05', nomCategorie: 'FROMAGES FRAIS & TARTINES', codeArticle: '1011', article: 'JEBLI ORIGINAL 120G', uniteVente: 24 },
  { codeCategorie: 'CAT05', nomCategorie: 'FROMAGES FRAIS & TARTINES', codeArticle: '1014', article: 'FROMAGE GERVAIS 80 GR', uniteVente: 24 },
  { codeCategorie: 'CAT05', nomCategorie: 'FROMAGES FRAIS & TARTINES', codeArticle: '1019', article: 'CREMIO CARRE 40P', uniteVente: 10 },
]

export const SEED_TOURNEES_F51 = [
  { codeTournee: 'N1002', tournee: 'NADOR CENTRE 1 ABD' },
  { codeTournee: 'HASSI01', tournee: 'HASSI-BERKANE' },
  { codeTournee: 'SELOUAN01', tournee: 'SELOUAN CENTRE' },
  { codeTournee: 'ZAIO01', tournee: 'LKL01. ZAIO' },
  { codeTournee: 'BENIENZAR01', tournee: 'YAF01 BENI ENZAR, PER' },
  { codeTournee: 'NADOR02', tournee: 'NADOR CENTRE 2 ISM' },
  { codeTournee: 'BENTAIB01', tournee: 'ROUTE 3 BENTAIB' },
  { codeTournee: 'DRIOUCH01', tournee: 'ROUTE 1 DRIOUCH' },
  { codeTournee: 'AROUIT01', tournee: 'AROUIT CENTRE' },
  { codeTournee: 'KASSITA01', tournee: 'ROUTE 4 KASSITA / AKNOUL' },
]

// ============================================================================
// DONNÉES COMPARATIVES PAR TOURNÉE & ARTICLE (Requête 1 et Requête 2)
// [T15 Commandes Entetes] INNER JOIN [T15 Commandes Détails]
// Période 1 vs Période 2
// ============================================================================
export interface TourneeArticleStats {
  codeTournee: string
  codeArticle: string
  // Période 1
  commande1: number
  rr1: number
  rc1: number
  rt1: number
  tr1: number
  vnet1: number
  vvnet1: number
  // Période 2
  commande2: number
  rr2: number
  rc2: number
  rt2: number
  tr2: number
  vnet2: number
  vvnet2: number
}

export const SEED_TOURNES_ARTICLES_STATS: TourneeArticleStats[] = [
  // Tournée NADOR CENTRE 1 ABD (N1002)
  { codeTournee: 'N1002', codeArticle: '1001', commande1: 2750, rr1: 28, rc1: 38, rt1: 10, tr1: 48, vnet1: 2674, vvnet1: 18985.4, commande2: 3020, rr2: 24, rc2: 35, rt2: 8, tr2: 43, vnet2: 2953, vvnet2: 20671.0 },
  { codeTournee: 'N1002', codeArticle: '1002', commande1: 670, rr1: 4, rc1: 12, rt1: 5, tr1: 17, vnet1: 649, vvnet1: 2596.0, commande2: 630, rr2: 4, rc2: 10, rt2: 4, tr2: 14, vnet2: 612, vvnet2: 2448.0 },
  { codeTournee: 'N1002', codeArticle: '1015', commande1: 520, rr1: 3, rc1: 8, rt1: 2, tr1: 10, vnet1: 507, vvnet1: 4563.0, commande2: 490, rr2: 2, rc2: 7, rt2: 2, tr2: 9, vnet2: 479, vvnet2: 4311.0 },
  { codeTournee: 'N1002', codeArticle: '1016', commande1: 410, rr1: 2, rc1: 6, rt1: 1, tr1: 7, vnet1: 401, vvnet1: 1804.5, commande2: 380, rr2: 2, rc2: 5, rt2: 1, tr2: 6, vnet2: 372, vvnet2: 1674.0 },
  { codeTournee: 'N1002', codeArticle: '1003', commande1: 7750, rr1: 38, rc1: 62, rt1: 21, tr1: 83, vnet1: 7629, vvnet1: 22887.0, commande2: 8520, rr2: 35, rc2: 58, rt2: 18, tr2: 76, vnet2: 8409, vvnet2: 25227.0 },
  { codeTournee: 'N1002', codeArticle: '1004', commande1: 4620, rr1: 31, rc1: 71, rt1: 21, tr1: 92, vnet1: 4497, vvnet1: 13491.0, commande2: 5100, rr2: 28, rc2: 65, rt2: 18, tr2: 83, vnet2: 4989, vvnet2: 14967.0 },
  { codeTournee: 'N1002', codeArticle: '1005', commande1: 1450, rr1: 8, rc1: 26, rt1: 8, tr1: 34, vnet1: 1408, vvnet1: 6195.2, commande2: 1320, rr2: 7, rc2: 22, rt2: 6, tr2: 28, vnet2: 1285, vvnet2: 5654.0 },
  { codeTournee: 'N1002', codeArticle: '1008', commande1: 1570, rr1: 11, rc1: 25, rt1: 8, tr1: 33, vnet1: 1526, vvnet1: 4578.0, commande2: 1470, rr2: 10, rc2: 21, rt2: 7, tr2: 28, vnet2: 1432, vvnet2: 4296.0 },
  { codeTournee: 'N1002', codeArticle: '1017', commande1: 860, rr1: 6, rc1: 14, rt1: 5, tr1: 19, vnet1: 835, vvnet1: 2922.5, commande2: 820, rr2: 5, rc2: 12, rt2: 4, tr2: 16, vnet2: 799, vvnet2: 2796.5 },
  { codeTournee: 'N1002', codeArticle: '1009', commande1: 730, rr1: 5, rc1: 18, rt1: 5, tr1: 23, vnet1: 702, vvnet1: 2106.0, commande2: 670, rr2: 4, rc2: 15, rt2: 5, tr2: 20, vnet2: 646, vvnet2: 1938.0 },
  { codeTournee: 'N1002', codeArticle: '1010', commande1: 1460, rr1: 9, rc1: 27, rt1: 8, tr1: 35, vnet1: 1416, vvnet1: 4248.0, commande2: 1350, rr2: 8, rc2: 24, rt2: 7, tr2: 31, vnet2: 1311, vvnet2: 3933.0 },
  { codeTournee: 'N1002', codeArticle: '1018', commande1: 210, rr1: 2, rc1: 5, rt1: 2, tr1: 7, vnet1: 201, vvnet1: 603.0, commande2: 190, rr2: 1, rc2: 4, rt2: 1, tr2: 5, vnet2: 184, vvnet2: 552.0 },
  { codeTournee: 'N1002', codeArticle: '1006', commande1: 125, rr1: 1, rc1: 3, rt1: 1, tr1: 4, vnet1: 120, vvnet1: 720.0, commande2: 105, rr2: 1, rc2: 2, rt2: 1, tr2: 3, vnet2: 101, vvnet2: 606.0 },
  { codeTournee: 'N1002', codeArticle: '1007', commande1: 1140, rr1: 6, rc1: 17, rt1: 5, tr1: 22, vnet1: 1112, vvnet1: 3336.0, commande2: 1060, rr2: 5, rc2: 15, rt2: 4, tr2: 19, vnet2: 1036, vvnet2: 3108.0 },
  { codeTournee: 'N1002', codeArticle: '1012', commande1: 940, rr1: 6, rc1: 24, rt1: 8, tr1: 32, vnet1: 902, vvnet1: 2706.0, commande2: 880, rr2: 5, rc2: 20, rt2: 7, tr2: 27, vnet2: 848, vvnet2: 2544.0 },
  { codeTournee: 'N1002', codeArticle: '1011', commande1: 310, rr1: 3, rc1: 10, rt1: 4, tr1: 14, vnet1: 293, vvnet1: 1465.0, commande2: 290, rr2: 2, rc2: 8, rt2: 3, tr2: 11, vnet2: 277, vvnet2: 1385.0 },
  { codeTournee: 'N1002', codeArticle: '1014', commande1: 730, rr1: 5, rc1: 14, rt1: 4, tr1: 18, vnet1: 707, vvnet1: 2828.0, commande2: 680, rr2: 4, rc2: 13, rt2: 4, tr2: 17, vnet2: 659, vvnet2: 2636.0 },
  { codeTournee: 'N1002', codeArticle: '1019', commande1: 60, rr1: 0, rc1: 2, rt1: 0, tr1: 2, vnet1: 58, vvnet1: 1160.0, commande2: 50, rr2: 0, rc2: 1, rt2: 0, tr2: 1, vnet2: 49, vvnet2: 980.0 },
]

export interface F51ComparatifDesVentesTrnAccessFormProps {
  initialDateP1Du?: string
  initialDateP1Au?: string
  initialDateP2Du?: string
  initialDateP2Au?: string
  initialCodeTournee?: string
  onClose?: () => void
}

export function F51ComparatifDesVentesTrnAccessForm({
  initialDateP1Du = '01/11/2026',
  initialDateP1Au = '08/11/2026',
  initialDateP2Du = '01/11/2025',
  initialDateP2Au = '08/11/2025',
  initialCodeTournee = 'N1002',
  onClose,
}: F51ComparatifDesVentesTrnAccessFormProps) {
  // Paramètres [Formulaires]![F51 Comparatif Des Ventes Trn]
  const [datedebutP1, setDatedebutP1] = useState<string>(initialDateP1Du)
  const [datefinP1, setDatefinP1] = useState<string>(initialDateP1Au)
  const [datedebutP2, setDatedebutP2] = useState<string>(initialDateP2Du)
  const [datefinP2, setDatefinP2] = useState<string>(initialDateP2Au)
  const [tourneesList, setTourneesList] = useState<TourneeItemFromAgency[]>(() => getTourneesFromAgencies())
  const { families: liveFamilies } = useLiveArticles()

  const categoryOptions = useMemo(() => {
    const byCode = new Map<string, string>([
      ['CAT01', 'CAT01 : LAIT PASTEURISE & UHT'],
      ['CAT02', 'CAT02 : YAOURTS & LAITS FERMENTES'],
      ['CAT03', 'CAT03 : DESSERTS & SPECIALITES'],
      ['CAT04', 'CAT04 : GAMME ENFANTS & BOISSONS'],
      ['CAT05', 'CAT05 : FROMAGES FRAIS & TARTINES'],
    ])
    liveFamilies.forEach((rawFam) => {
      const fam = String(rawFam || '').trim()
      if (fam && !Array.from(byCode.values()).some((v) => v.includes(fam)) && !byCode.has(fam)) {
        byCode.set(fam, fam)
      }
    })
    return Array.from(byCode.entries())
  }, [liveFamilies])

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

  const [selectedTournee, setSelectedTournee] = useState<string>(initialCodeTournee)
  const [selectedCategorie, setSelectedCategorie] = useState<string>('ALL')
  const [enMoyenneJournaliere, setEnMoyenneJournaliere] = useState<boolean>(false)
  const [mj1, setMj1] = useState<number>(1)
  const [mj2, setMj2] = useState<number>(1)

  // Options de métrique (Radio Option)
  const [metricOption, setMetricOption] = useState<
    'qte' | 'valeur' | 'rr' | 'rc' | 'rt' | 'jetes'
  >('valeur')

  // Vue : 'dialog' | 'report'
  const [viewMode, setViewMode] = useState<'dialog' | 'report'>('dialog')
    const [sqlModalTab, setSqlModalTab] = useState<'q1_p1' | 'q2_p2' | 'q3_matrix'>('q1_p1')
  const [searchTerm, setSearchTerm] = useState<string>('')

  // Nom de la tournée sélectionnée (Source : Table AGENCE uniquement)
  const tourneeInfo = useMemo(() => {
    const liveMatch = tourneesList.find(
      (t) => t.codeTournee === selectedTournee || t.tournee === selectedTournee
    )
    if (liveMatch) {
      return {
        codeTournee: liveMatch.codeTournee,
        tournee: liveMatch.tournee,
      }
    }
    return (
      SEED_TOURNEES_F51.find((t) => t.codeTournee === selectedTournee) || {
        codeTournee: selectedTournee,
        tournee: selectedTournee,
      }
    )
  }, [selectedTournee, tourneesList])

  // Données combinées selon la Requête Cartésienne (Requête 3) jointe avec P1 et P2
  const combinedMatrix = useMemo(() => {
    const div1 = enMoyenneJournaliere && mj1 > 0 ? mj1 : 1
    const div2 = enMoyenneJournaliere && mj2 > 0 ? mj2 : 1

    return SEED_CATEGORIES_ARTICLES.filter((item) => {
      if (selectedCategorie !== 'ALL' && item.codeCategorie !== selectedCategorie) return false
      if (searchTerm) {
        const q = searchTerm.toLowerCase()
        return (
          item.article.toLowerCase().includes(q) ||
          item.codeArticle.includes(q) ||
          item.nomCategorie.toLowerCase().includes(q)
        )
      }
      return true
    }).map((item) => {
      const stats = SEED_TOURNES_ARTICLES_STATS.find(
        (s) => s.codeTournee === selectedTournee && s.codeArticle === item.codeArticle
      ) || {
        codeTournee: selectedTournee,
        codeArticle: item.codeArticle,
        commande1: 0,
        rr1: 0,
        rc1: 0,
        rt1: 0,
        tr1: 0,
        vnet1: 0,
        vvnet1: 0,
        commande2: 0,
        rr2: 0,
        rc2: 0,
        rt2: 0,
        tr2: 0,
        vnet2: 0,
        vvnet2: 0,
      }

      // Sélection métrique
      const p1Val =
        metricOption === 'qte'
          ? stats.vnet1 / div1
          : metricOption === 'valeur'
          ? stats.vvnet1 / div1
          : metricOption === 'rr'
          ? stats.rr1 / div1
          : metricOption === 'rc'
          ? stats.rc1 / div1
          : metricOption === 'rt'
          ? stats.rt1 / div1
          : (stats.rc1 + stats.rt1) / div1

      const p2Val =
        metricOption === 'qte'
          ? stats.vnet2 / div2
          : metricOption === 'valeur'
          ? stats.vvnet2 / div2
          : metricOption === 'rr'
          ? stats.rr2 / div2
          : metricOption === 'rc'
          ? stats.rc2 / div2
          : metricOption === 'rt'
          ? stats.rt2 / div2
          : (stats.rc2 + stats.rt2) / div2

      const ecart = p1Val - p2Val
      const evolution = p2Val !== 0 ? (ecart / p2Val) * 100 : 0

      return {
        ...item,
        ...stats,
        p1Val,
        p2Val,
        ecart,
        evolution,
      }
    })
  }, [selectedTournee, selectedCategorie, searchTerm, metricOption, enMoyenneJournaliere, mj1, mj2])

  // Regroupement par Catégorie
  const groupedByCategory = useMemo(() => {
    const groups: Record<
      string,
      { nomCategorie: string; rows: typeof combinedMatrix; totalP1: number; totalP2: number; totalEc: number }
    > = {}

    combinedMatrix.forEach((row) => {
      if (!groups[row.codeCategorie]) {
        groups[row.codeCategorie] = {
          nomCategorie: row.nomCategorie,
          rows: [],
          totalP1: 0,
          totalP2: 0,
          totalEc: 0,
        }
      }
      groups[row.codeCategorie].rows.push(row)
      groups[row.codeCategorie].totalP1 += row.p1Val
      groups[row.codeCategorie].totalP2 += row.p2Val
      groups[row.codeCategorie].totalEc += row.ecart
    })

    return groups
  }, [combinedMatrix])

  // Total général
  const grandTotal = useMemo(() => {
    const p1 = combinedMatrix.reduce((acc, r) => acc + r.p1Val, 0)
    const p2 = combinedMatrix.reduce((acc, r) => acc + r.p2Val, 0)
    const ec = p1 - p2
    const evo = p2 !== 0 ? (ec / p2) * 100 : 0
    return { p1, p2, ec, evo }
  }, [combinedMatrix])

  const formatVal = (val: number) => {
    return val.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }

  // Export Excel
  const handleExportExcel = () => {
    const rows = combinedMatrix.map((r) => ({
      Catégorie: r.nomCategorie,
      'Code Article': r.codeArticle,
      Article: r.article,
      'Unité Vente': r.uniteVente,
      'Période 1': r.p1Val,
      'Période 2': r.p2Val,
      Écart: r.ecart,
      'Évolution (%)': r.evolution.toFixed(2),
    }))

    rows.push({
      Catégorie: 'TOTAL',
      'Code Article': '',
      Article: 'TOTAL GÉNÉRAL',
      'Unité Vente': 0,
      'Période 1': grandTotal.p1,
      'Période 2': grandTotal.p2,
      Écart: grandTotal.ec,
      'Évolution (%)': grandTotal.evo.toFixed(2),
    })

    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, `Comparatif_${selectedTournee}`)
    XLSX.writeFile(
      wb,
      `F51_Comparatif_Agence_${selectedTournee}_${datedebutP1.replace(/\//g, '-')}.xlsx`
    )
    toast.success('Comparatif par agence exporté avec succès !')
  }

  return (
    <div className="flex-1 flex flex-col bg-[#c0c0c0] font-sans select-none min-h-[640px]">
      {/* ======================================================================================== */}
      {/* VUE 1 : DIALOGUE OFFICIEL MS ACCESS [F51 Comparatif Des Ventes Trn]                        */}
      {/* ======================================================================================== */}
      {viewMode === 'dialog' ? (
        <div className="flex-1 flex items-center justify-center p-2 sm:p-4">
          <div
            className="w-full max-w-[530px] bg-[#ece9d8] border-2 border-white shadow-2xl relative"
            style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}
          >
            {/* Barre de titre */}
            <div className="bg-[#000080] text-white px-2 py-0.5 text-xs font-bold flex items-center justify-between select-none">
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 bg-white text-[#000080] flex items-center justify-center text-[10px] font-black border border-slate-300">
                  📁
                </span>
                <span>Comparatif des Ventes par Agence</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-4 h-4 bg-[#ece9d8] text-black font-bold text-xs flex items-center justify-center border border-t-white border-l-white border-r-[#808080] border-b-[#808080] hover:bg-[#ff8080]"
              >
                ✕
              </button>
            </div>

            {/* Bannière bleu royal MS Access */}
            <div className="bg-[#0000ff] text-white px-4 py-2.5 border-b-2 border-[#000080]">
              <h1
                className="text-xl font-bold tracking-tight text-white drop-shadow-[2px_2px_0px_rgba(0,0,0,1)] text-center uppercase"
                style={{ fontFamily: 'Arial, sans-serif' }}
              >
                Comparatif des Ventes par Agence
              </h1>
            </div>

            {/* Corps du formulaire */}
            <div className="p-5 bg-[#ece9d8] flex justify-between gap-4">
              <div className="flex-1 space-y-3">
                {/* Période 1 */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-[#800000] w-20">Période 1:</span>
                    <span className="font-bold text-xs text-[#800000] w-7">Du:</span>
                    <input
                      type="text"
                      value={datedebutP1}
                      onChange={(e) => setDatedebutP1(e.target.value)}
                      className="w-28 px-1.5 py-0.5 text-xs font-bold text-black text-center"
                      style={accessSunkenBoxStyle}
                    />
                  </div>
                  <div className="flex items-center gap-2 pl-20">
                    <span className="font-bold text-xs text-[#800000] w-7">Au:</span>
                    <input
                      type="text"
                      value={datefinP1}
                      onChange={(e) => setDatefinP1(e.target.value)}
                      className="w-28 px-1.5 py-0.5 text-xs font-bold text-black text-center"
                      style={accessSunkenBoxStyle}
                    />
                  </div>
                </div>

                {/* Période 2 */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-[#800000] w-20">Période 2:</span>
                    <span className="font-bold text-xs text-[#800000] w-7">Du:</span>
                    <input
                      type="text"
                      value={datedebutP2}
                      onChange={(e) => setDatedebutP2(e.target.value)}
                      className="w-28 px-1.5 py-0.5 text-xs font-bold text-black text-center"
                      style={accessSunkenBoxStyle}
                    />
                  </div>
                  <div className="flex items-center gap-2 pl-20">
                    <span className="font-bold text-xs text-[#800000] w-7">Au:</span>
                    <input
                      type="text"
                      value={datefinP2}
                      onChange={(e) => setDatefinP2(e.target.value)}
                      className="w-28 px-1.5 py-0.5 text-xs font-bold text-black text-center"
                      style={accessSunkenBoxStyle}
                    />
                  </div>
                </div>

                {/* Sélection Tournée */}
                <div className="pt-2 flex items-center gap-2">
                  <span className="font-bold text-xs text-[#800000] w-20">Agence:</span>
                  <select
                    value={selectedTournee}
                    onChange={(e) => setSelectedTournee(e.target.value)}
                    className="flex-1 px-1.5 py-0.5 text-xs font-bold text-black"
                    style={accessSunkenBoxStyle}
                  >
                    {tourneesList.map((t) => (
                      <option key={t.codeTournee} value={t.codeTournee}>
                        {t.tournee}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Sélection Catégorie */}
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs text-[#800000] w-20">Catégorie:</span>
                  <select
                    value={selectedCategorie}
                    onChange={(e) => setSelectedCategorie(e.target.value)}
                    className="flex-1 px-1.5 py-0.5 text-xs font-bold text-black"
                    style={accessSunkenBoxStyle}
                  >
                    <option value="ALL">-- Toutes les Catégories --</option>
                    {categoryOptions.map(([code, label]) => (
                      <option key={code} value={code}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* En Moyenne Journalière */}
                <div className="pt-2 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-[#d35400]">En Moyenne Journalière:</span>
                    <input
                      type="checkbox"
                      checked={enMoyenneJournaliere}
                      onChange={(e) => setEnMoyenneJournaliere(e.target.checked)}
                      className="w-4 h-4 cursor-pointer accent-[#d35400]"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      value={mj1}
                      onChange={(e) => setMj1(Math.max(1, Number(e.target.value)))}
                      className="w-14 px-1 py-0.5 text-xs font-bold text-center"
                      style={accessSunkenBoxStyle}
                      title="MJ1"
                    />
                    <input
                      type="number"
                      value={mj2}
                      onChange={(e) => setMj2(Math.max(1, Number(e.target.value)))}
                      className="w-14 px-1 py-0.5 text-xs font-bold text-center"
                      style={accessSunkenBoxStyle}
                      title="MJ2"
                    />
                  </div>
                </div>

                {/* Options Métriques */}
                <div className="border border-[#808080] p-2 bg-[#ece9d8] relative pt-3 mt-2">
                  <span className="absolute -top-2.5 left-2 bg-[#ece9d8] px-1 text-[11px] font-bold text-black">
                    Métrique
                  </span>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label className="flex items-center gap-1.5 cursor-pointer font-bold">
                      <input
                        type="radio"
                        name="f51Metric"
                        value="valeur"
                        checked={metricOption === 'valeur'}
                        onChange={() => setMetricOption('valeur')}
                      />
                      <span>Vente En Valeur (DH)</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer font-bold">
                      <input
                        type="radio"
                        name="f51Metric"
                        value="qte"
                        checked={metricOption === 'qte'}
                        onChange={() => setMetricOption('qte')}
                      />
                      <span>Vente En Quantité</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="f51Metric"
                        value="rr"
                        checked={metricOption === 'rr'}
                        onChange={() => setMetricOption('rr')}
                      />
                      <span>Rendus Récup.</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="f51Metric"
                        value="jetes"
                        checked={metricOption === 'jetes'}
                        onChange={() => setMetricOption('jetes')}
                      />
                      <span>Jetés (RC+RT)</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Boutons d'action à droite */}
              <div className="w-28 flex flex-col gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setViewMode('report')}
                  className="w-full py-1.5 px-2 font-bold text-xs text-black cursor-pointer shadow-xs active:translate-y-px flex items-center justify-center gap-1.5 whitespace-nowrap"
                  style={accessRaisedBtnStyle}
                  title="Imprimer le comparatif pour l'agence choisie"
                >
                  <Printer className="w-4 h-4 text-black shrink-0" />
                  <span>Imprimer</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-1.5 font-bold text-xs text-black cursor-pointer shadow-xs active:translate-y-px mt-3"
                  style={accessRaisedBtnStyle}
                >
                  Fermer
                </button>

                
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ======================================================================================== */
        /* VUE 2 : RAPPORT D'IMPRESSION A4 PAR TOURNÉE ET CATÉGORIE                                  */
        /* ======================================================================================== */
        <div className="flex-1 flex flex-col bg-white overflow-hidden">
          {/* Barre d'outils */}
          <div className="bg-[#ece9d8] border-b border-[#808080] p-2 flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode('dialog')}
                className="px-3 py-1 font-bold text-xs flex items-center gap-1 cursor-pointer"
                style={accessRaisedBtnStyle}
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Retour au Dialogue</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-1 font-bold text-xs flex items-center gap-1 cursor-pointer"
                style={accessRaisedBtnStyle}
              >
                <Printer className="w-4 h-4" />
                <span>Imprimer (A4)</span>
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                className="px-3 py-1 font-bold text-xs flex items-center gap-1 cursor-pointer text-emerald-800"
                style={accessRaisedBtnStyle}
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Export Excel</span>
              </button>

              </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1 font-bold text-xs text-red-700 cursor-pointer"
                style={accessRaisedBtnStyle}
              >
                Fermer
              </button>
            </div>
          </div>

          {/* Barre de recherche rapide indépendante */}
          <div className="bg-[#f4f3ee] border-b border-[#808080] px-3 py-1.5 flex items-center gap-2 text-xs shrink-0 select-none print:hidden">
            <span className="font-bold text-slate-700">Recherche :</span>
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2 top-1.5 text-gray-500" />
              <input
                type="text"
                placeholder="Rechercher article/catégorie..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-7 pr-2 py-0.5 text-xs border border-gray-400 bg-white rounded-none w-56"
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

          {/* Canvas A4 */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-8 flex justify-center bg-[#808080]">
            <div
              className="w-full max-w-5xl bg-white p-6 sm:p-8 shadow-2xl min-h-[900px] text-black"
              style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
            >
              {/* En-tête */}
              <div className="mb-4">
                <div className="text-left font-bold text-sm text-black">
                  Dépositaire Danone Nador
                </div>
                <div className="text-center font-bold text-lg text-[#000080] tracking-wide my-1 uppercase">
                  Comparatif des Ventes par Agence : {tourneeInfo.codeTournee} - {tourneeInfo.tournee}
                </div>
                <div className="flex justify-between items-center text-xs font-bold text-black mt-2 px-1">
                  <span>Période 1 : Du {datedebutP1} Au {datefinP1}</span>
                  <span>Période 2 : Du {datedebutP2} Au {datefinP2}</span>
                  <span className="text-blue-900">
                    Métrique : {metricOption === 'valeur' ? 'Chiffre d\'affaires (DH)' : 'Quantité Nette'}
                  </span>
                </div>
              </div>

              {/* Tableaux regroupés par catégorie */}
              <div className="space-y-6">
                {Object.entries(groupedByCategory).map(([catCode, catGroup]) => (
                  <div key={catCode} className="border border-slate-300">
                    <div className="bg-slate-100 px-3 py-1 font-bold text-xs text-slate-800 border-b border-slate-300 flex justify-between">
                      <span>Catégorie : {catGroup.nomCategorie}</span>
                      <span>Sous-total P1 : {formatVal(catGroup.totalP1)} | P2 : {formatVal(catGroup.totalP2)}</span>
                    </div>

                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                          <th className="py-1 px-2 text-left w-20">Code</th>
                          <th className="py-1 px-2 text-left">Désignation Article</th>
                          <th className="py-1 px-2 text-center w-16">U.V</th>
                          <th className="py-1 px-2 text-right w-24">Période 1</th>
                          <th className="py-1 px-2 text-right w-24">Période 2</th>
                          <th className="py-1 px-2 text-right w-24">Écart</th>
                          <th className="py-1 px-2 text-right w-20">Évol (%)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {catGroup.rows.map((row) => {
                          const isNegative = row.ecart < 0
                          return (
                            <tr key={row.codeArticle} className="border-b border-slate-100 hover:bg-yellow-50">
                              <td className="py-1 px-2 font-mono text-gray-700">{row.codeArticle}</td>
                              <td className="py-1 px-2 font-semibold text-black">{row.article}</td>
                              <td className="py-1 px-2 text-center font-mono text-gray-500">{row.uniteVente}</td>
                              <td className="py-1 px-2 text-right font-mono">{formatVal(row.p1Val)}</td>
                              <td className="py-1 px-2 text-right font-mono">{formatVal(row.p2Val)}</td>
                              <td
                                className={`py-1 px-2 text-right font-mono font-bold ${
                                  isNegative ? 'text-red-600 bg-red-50' : 'text-emerald-700'
                                }`}
                              >
                                {formatVal(row.ecart)}
                              </td>
                              <td
                                className={`py-1 px-2 text-right font-mono font-bold ${
                                  isNegative ? 'text-red-600' : 'text-emerald-700'
                                }`}
                              >
                                {row.evolution.toFixed(2)}%
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                ))}

                {/* Grand Total Row */}
                <div className="border-t-2 border-b-2 border-dashed border-black p-2 bg-slate-50 flex items-center justify-between text-xs font-bold">
                  <span className="uppercase text-black">TOTAL GÉNÉRAL AGENCE :</span>
                  <div className="flex items-center gap-6 font-mono">
                    <span>P1 : {formatVal(grandTotal.p1)}</span>
                    <span>P2 : {formatVal(grandTotal.p2)}</span>
                    <span className={grandTotal.ec < 0 ? 'text-red-600' : 'text-emerald-700'}>
                      Écart : {formatVal(grandTotal.ec)}
                    </span>
                    <span className={grandTotal.evo < 0 ? 'text-red-600' : 'text-emerald-700'}>
                      Évolution : {grandTotal.evo.toFixed(2)}%
                    </span>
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

export default F51ComparatifDesVentesTrnAccessForm;
