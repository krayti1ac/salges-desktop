'use client'
import { getTourneesFromAgencies, type TourneeItemFromAgency } from '@/lib/user-agencies'
import { getVendeursList, type VendeurRecord } from '@/lib/master-dropdowns'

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
  Percent,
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

export interface AnalyseRenduRow {
  ord: number
  categorieType: string // 'PRODUITS FRAIS' | 'LAIT UHT SALIM'
  codeFamille: string
  article: string
  venteValeur: number
  rcQte: number
  rcValeur: number
  rtQte: number
  rtValeur: number
  totJetesQte: number
  totJetesValeur: number
  pctJetes: number
  isSelected?: boolean
}

// Données réelles exactes extraites de l'état officiel MS Access [ANALYSE DES RENDUS PAR GAMME] (Captures 2 et 3)
export const SEED_ANALYSE_RENDUS_01_07_NOV: AnalyseRenduRow[] = [
  // --- CATÉGORIE 1 : PRODUITS FRAIS & ULTRA-FRAIS (48 Lignes) ---
  { ord: 1, categorieType: 'PRODUITS FRAIS', codeFamille: 'C100', article: 'LAIT DE CROISSANCE 500ML', venteValeur: 7848.33, rcQte: 6.5, rcValeur: 108.64, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 7, totJetesValeur: 108.64, pctJetes: 1.38 },
  { ord: 2, categorieType: 'PRODUITS FRAIS', codeFamille: 'C103', article: 'LP SALIM ELO 47CL', venteValeur: 290972.42, rcQte: 779.0, rcValeur: 5683.68, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 779, totJetesValeur: 5683.68, pctJetes: 1.95 },
  { ord: 3, categorieType: 'PRODUITS FRAIS', codeFamille: 'C118', article: 'CENTRALE JIBI', venteValeur: 42011.12, rcQte: 54.0, rcValeur: 188.66, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 54, totJetesValeur: 188.66, pctJetes: 0.45 },
  { ord: 4, categorieType: 'PRODUITS FRAIS', codeFamille: 'C122', article: 'DANUP BUBBLES', venteValeur: 20840.31, rcQte: 44.0, rcValeur: 299.25, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 44, totJetesValeur: 299.25, pctJetes: 1.44 },
  { ord: 5, categorieType: 'PRODUITS FRAIS', codeFamille: 'C124', article: "P'TIT DANUP 130 G", venteValeur: 76395.86, rcQte: 435.0, rcValeur: 1135.45, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 435, totJetesValeur: 1135.45, pctJetes: 1.49 },
  { ord: 6, categorieType: 'PRODUITS FRAIS', codeFamille: 'C124', article: 'DANONE ASSIRI SACHET 200G', venteValeur: 78374.16, rcQte: 463.0, rcValeur: 1005.14, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 463, totJetesValeur: 1005.14, pctJetes: 1.28 },
  { ord: 7, categorieType: 'PRODUITS FRAIS', codeFamille: 'C126', article: 'DANONE MAX 250G', venteValeur: 53603.55, rcQte: 458.0, rcValeur: 1956.47, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 458, totJetesValeur: 1956.47, pctJetes: 3.65 },
  { ord: 8, categorieType: 'PRODUITS FRAIS', codeFamille: 'C128', article: 'ACTIMEL 100G', venteValeur: 14478.27, rcQte: 118.0, rcValeur: 352.74, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 118, totJetesValeur: 352.74, pctJetes: 2.44 },
  { ord: 9, categorieType: 'PRODUITS FRAIS', codeFamille: 'C128', article: 'DANONE MAX 440G', venteValeur: 21506.80, rcQte: 150.0, rcValeur: 770.98, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 150, totJetesValeur: 770.98, pctJetes: 3.58 },
  { ord: 10, categorieType: 'PRODUITS FRAIS', codeFamille: 'C122', article: 'DANONE A BOIRE 170 g', venteValeur: 72507.45, rcQte: 434.0, rcValeur: 1488.83, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 434, totJetesValeur: 1488.83, pctJetes: 2.05 },
  { ord: 11, categorieType: 'PRODUITS FRAIS', codeFamille: 'C136', article: 'DANAO 240 ML', venteValeur: 10928.96, rcQte: 227.0, rcValeur: 784.37, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 227, totJetesValeur: 784.37, pctJetes: 7.18 },
  { ord: 12, categorieType: 'PRODUITS FRAIS', codeFamille: 'C146', article: 'ASSIRI TETRA 440G', venteValeur: 209250.28, rcQte: 444.0, rcValeur: 2267.98, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 444, totJetesValeur: 2267.98, pctJetes: 1.08 },
  { ord: 13, categorieType: 'PRODUITS FRAIS', codeFamille: 'C147', article: 'DANONE 000%', venteValeur: 11493.26, rcQte: 95.0, rcValeur: 485.32, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 95, totJetesValeur: 485.32, pctJetes: 4.22 },
  { ord: 14, categorieType: 'PRODUITS FRAIS', codeFamille: 'C200', article: 'JAMILA GRENADINE', venteValeur: 492118.01, rcQte: 1194.0, rcValeur: 2586.31, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 1194, totJetesValeur: 2586.31, pctJetes: 0.53 },
  { ord: 15, categorieType: 'PRODUITS FRAIS', codeFamille: 'C204', article: 'JAMILA ELOPAK 440G', venteValeur: 27366.75, rcQte: 91.0, rcValeur: 467.22, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 91, totJetesValeur: 467.22, pctJetes: 1.71 },
  { ord: 16, categorieType: 'PRODUITS FRAIS', codeFamille: 'C204', article: 'JAMILA CUP 220G', venteValeur: 29207.24, rcQte: 184.0, rcValeur: 790.03, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 184, totJetesValeur: 790.03, pctJetes: 2.70 },
  { ord: 17, categorieType: 'PRODUITS FRAIS', codeFamille: 'C204', article: 'JAMILA MINI 75G', venteValeur: 4623.01, rcQte: 61.0, rcValeur: 79.30, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 61, totJetesValeur: 79.30, pctJetes: 1.72 },
  { ord: 18, categorieType: 'PRODUITS FRAIS', codeFamille: 'C340', article: 'DANONE ASSIL 110G', venteValeur: 340127.08, rcQte: 1776.0, rcValeur: 3835.52, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 1776, totJetesValeur: 3835.52, pctJetes: 1.13 },
  { ord: 19, categorieType: 'PRODUITS FRAIS', codeFamille: 'C340', article: 'DANONE NATURE 110G', venteValeur: 58644.25, rcQte: 318.0, rcValeur: 692.57, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 318, totJetesValeur: 692.57, pctJetes: 1.18 },
  { ord: 20, categorieType: 'PRODUITS FRAIS', codeFamille: 'C310', article: 'MOUFID VITA, 50G', venteValeur: 58416.53, rcQte: 798.0, rcValeur: 707.35, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 798, totJetesValeur: 707.35, pctJetes: 1.21 },
  { ord: 21, categorieType: 'PRODUITS FRAIS', codeFamille: 'C333', article: 'ACTIVIA BRASSE CEREALE 11', venteValeur: 78954.47, rcQte: 930.0, rcValeur: 2366.87, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 930, totJetesValeur: 2366.87, pctJetes: 3.00 },
  { ord: 22, categorieType: 'PRODUITS FRAIS', codeFamille: 'C336', article: 'ACTIVIA A BOIRE 240G', venteValeur: 17112.21, rcQte: 373.0, rcValeur: 1898.21, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 373, totJetesValeur: 1898.21, pctJetes: 11.09 },
  { ord: 23, categorieType: 'PRODUITS FRAIS', codeFamille: 'C337', article: 'ACTIVIA SELECTION', venteValeur: 3579.47, rcQte: 33.0, rcValeur: 83.93, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 33, totJetesValeur: 83.93, pctJetes: 2.34 },
  { ord: 24, categorieType: 'PRODUITS FRAIS', codeFamille: 'C337', article: 'FRUIT DE MON PAYS', venteValeur: 12685.90, rcQte: 88.0, rcValeur: 374.92, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 88, totJetesValeur: 374.92, pctJetes: 2.96 },
  { ord: 25, categorieType: 'PRODUITS FRAIS', codeFamille: 'C341', article: 'DANONE VELOUTE 110g', venteValeur: 142062.01, rcQte: 1113.0, rcValeur: 2419.30, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 1113, totJetesValeur: 2419.30, pctJetes: 1.70 },
  { ord: 26, categorieType: 'PRODUITS FRAIS', codeFamille: 'C344', article: 'FROMAGE GERVAIS 80 GR', venteValeur: 54467.47, rcQte: 528.0, rcValeur: 1572.76, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 528, totJetesValeur: 1572.76, pctJetes: 2.89 },
  { ord: 27, categorieType: 'PRODUITS FRAIS', codeFamille: 'C147', article: 'DANONE 00% 105G', venteValeur: 28206.82, rcQte: 332.0, rcValeur: 850.68, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 332, totJetesValeur: 850.68, pctJetes: 3.02 },
  { ord: 28, categorieType: 'PRODUITS FRAIS', codeFamille: 'C400', article: 'BEURRE 2.5Kg', venteValeur: 27188.00, rcQte: 0.0, rcValeur: 0.00, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 0, totJetesValeur: 0.00, pctJetes: 0.00 },
  { ord: 29, categorieType: 'PRODUITS FRAIS', codeFamille: 'C401', article: 'BEURRE CL 1 Kg', venteValeur: 56325.39, rcQte: 0.0, rcValeur: 0.00, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 0, totJetesValeur: 0.00, pctJetes: 0.00 },
  { ord: 30, categorieType: 'PRODUITS FRAIS', codeFamille: 'C500', article: 'DANETTE CREME CHOCOLAT', venteValeur: 50899.87, rcQte: 530.0, rcValeur: 1138.97, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 530, totJetesValeur: 1138.97, pctJetes: 2.24 },
  { ord: 31, categorieType: 'PRODUITS FRAIS', codeFamille: 'C501', article: 'DANETTE FLAN N,CARAMEL 80', venteValeur: 79352.28, rcQte: 1485.0, rcValeur: 3200.47, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 1485, totJetesValeur: 3200.47, pctJetes: 4.03 },
  { ord: 32, categorieType: 'PRODUITS FRAIS', codeFamille: 'C502', article: 'DANETTE CREME DESSERT C', venteValeur: 35978.70, rcQte: 284.0, rcValeur: 618.17, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 284, totJetesValeur: 618.17, pctJetes: 1.72 },
  { ord: 33, categorieType: 'PRODUITS FRAIS', codeFamille: 'C503', article: 'DANETTE TIRAMISU 80G', venteValeur: 21828.14, rcQte: 130.0, rcValeur: 286.00, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 130, totJetesValeur: 286.00, pctJetes: 1.31 },
  { ord: 34, categorieType: 'PRODUITS FRAIS', codeFamille: 'C504', article: 'DANETTE PANACOTTA', venteValeur: 17366.67, rcQte: 0.0, rcValeur: 0.00, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 0, totJetesValeur: 0.00, pctJetes: 0.00 },
  { ord: 35, categorieType: 'PRODUITS FRAIS', codeFamille: 'C600', article: 'DANINO NATURE SUCRE 40G', venteValeur: 2747.78, rcQte: 20.0, rcValeur: 26.60, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 20, totJetesValeur: 26.60, pctJetes: 0.97 },
  { ord: 36, categorieType: 'PRODUITS FRAIS', codeFamille: 'C601', article: 'DANINO FRAISE 40G', venteValeur: 40876.12, rcQte: 1501.0, rcValeur: 1968.10, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 1501, totJetesValeur: 1968.10, pctJetes: 4.81 },
  { ord: 37, categorieType: 'PRODUITS FRAIS', codeFamille: 'C602', article: 'DANINO 80G FRAISE', venteValeur: 75716.49, rcQte: 531.0, rcValeur: 1587.34, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 531, totJetesValeur: 1587.34, pctJetes: 2.10 },
  { ord: 38, categorieType: 'PRODUITS FRAIS', codeFamille: 'C603', article: 'DANINO A BOIRE 130G', venteValeur: 11500.71, rcQte: 64.0, rcValeur: 160.08, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 64, totJetesValeur: 160.08, pctJetes: 1.39 },
  { ord: 39, categorieType: 'PRODUITS FRAIS', codeFamille: 'C700', article: 'SALIM LBEN ELO', venteValeur: 1174.50, rcQte: 27.0, rcValeur: 121.50, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 27, totJetesValeur: 121.50, pctJetes: 10.34 },
  { ord: 40, categorieType: 'PRODUITS FRAIS', codeFamille: 'C701', article: 'SALIM LBEN SACHET 440G', venteValeur: 21877.98, rcQte: 311.0, rcValeur: 1073.07, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 311, totJetesValeur: 1073.07, pctJetes: 4.90 },
  { ord: 41, categorieType: 'PRODUITS FRAIS', codeFamille: 'C702', article: 'SALIM RAIBI A BOIRE 440G', venteValeur: 13262.48, rcQte: 337.0, rcValeur: 1771.07, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 337, totJetesValeur: 1771.07, pctJetes: 13.35 },
  { ord: 42, categorieType: 'PRODUITS FRAIS', codeFamille: 'C104', article: 'LAIT DEMI-ECREME 200ML', venteValeur: -9.00, rcQte: 4.0, rcValeur: 9.00, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 4, totJetesValeur: 9.00, pctJetes: -100.00 },
  { ord: 43, categorieType: 'PRODUITS FRAIS', codeFamille: 'C800', article: 'CDL 96P', venteValeur: 2614.31, rcQte: 0.0, rcValeur: 0.00, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 0, totJetesValeur: 0.00, pctJetes: 0.00 },
  { ord: 44, categorieType: 'PRODUITS FRAIS', codeFamille: 'C801', article: 'CREMIO 96P', venteValeur: 17273.76, rcQte: 0.0, rcValeur: 0.00, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 0, totJetesValeur: 0.00, pctJetes: 0.00 },
  { ord: 45, categorieType: 'PRODUITS FRAIS', codeFamille: 'C802', article: 'GERVAIS CARRE CREME 8P', venteValeur: -191.00, rcQte: 16.0, rcValeur: 191.00, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 16, totJetesValeur: 191.00, pctJetes: -100.00 },
  { ord: 46, categorieType: 'PRODUITS FRAIS', codeFamille: 'C803', article: 'CREMIO CARRE 40P', venteValeur: 18049.12, rcQte: 4.0, rcValeur: 128.00, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 4, totJetesValeur: 128.00, pctJetes: 0.71 },
  { ord: 47, categorieType: 'PRODUITS FRAIS', codeFamille: 'C804', article: 'JEBLI MINI ORIGINAL 120G', venteValeur: -89.19, rcQte: 10.0, rcValeur: 89.19, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 10, totJetesValeur: 89.19, pctJetes: -100.00 },
  { ord: 48, categorieType: 'PRODUITS FRAIS', codeFamille: 'C805', article: 'JEBLI', venteValeur: 101304.19, rcQte: 261.0, rcValeur: 3323.97, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 261, totJetesValeur: 3323.97, pctJetes: 3.28, isSelected: true },

  // --- CATÉGORIE 2 : LAIT UHT SALIM (3 Lignes) ---
  { ord: 49, categorieType: 'LAIT UHT SALIM', codeFamille: 'C118', article: 'LAIT UHT SALIM 1L', venteValeur: 202730.03, rcQte: 18.0, rcValeur: 174.00, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 18, totJetesValeur: 174.00, pctJetes: 0.09 },
  { ord: 50, categorieType: 'LAIT UHT SALIM', codeFamille: 'C118', article: 'LAIT UHT ENTIER SALIM 1/2L', venteValeur: 305342.76, rcQte: 48.0, rcValeur: 506.24, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 48, totJetesValeur: 506.24, pctJetes: 0.17 },
  { ord: 51, categorieType: 'LAIT UHT SALIM', codeFamille: 'C119', article: 'LAIT UHT ENTIER SALIM 1L SQ', venteValeur: 960853.09, rcQte: 88.0, rcValeur: 832.83, rtQte: 0.0, rtValeur: 0.00, totJetesQte: 88, totJetesValeur: 832.83, pctJetes: 0.09 },
]

function formatMontant(val: number): string {
  const isNegative = val < 0
  const absVal = Math.abs(val)
  const parts = absVal.toFixed(2).split('.')
  const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  const sign = isNegative ? '-' : ''
  return `${sign}${integerPart},${parts[1]}`
}

function formatQte1Dec(val: number): string {
  if (val === 0) return '0,0'
  const isNegative = val < 0
  const absVal = Math.abs(val)
  const parts = absVal.toFixed(1).split('.')
  const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  const sign = isNegative ? '-' : ''
  return `${sign}${integerPart},${parts[1]}`
}

function formatPctDec(val: number): string {
  const parts = val.toFixed(2).split('.')
  return `${parts[0]},${parts[1]}%`
}

interface F182AnalyseRendusAccessFormProps {
  onClose?: () => void
}

export function F182AnalyseRendusAccessForm({ onClose }: F182AnalyseRendusAccessFormProps) {
  // Paramètres [Formulaires]![F182 Rendus Tournée]
  const [dateDebut, setDateDebut] = useState<string>('01/11/2026')
  const [dateFin, setDateFin] = useState<string>('07/11/2026')
  const [tourneesList, setTourneesList] = useState<TourneeItemFromAgency[]>(() => getTourneesFromAgencies())
  const [vendeursList, setVendeursList] = useState<VendeurRecord[]>(() => getVendeursList())

  React.useEffect(() => {
    const sync = () => {
      const list = getTourneesFromAgencies()
      if (list && list.length > 0) setTourneesList(list)
      setVendeursList(getVendeursList())
    }
    sync()
    window.addEventListener('salges_agences_updated', sync)
    window.addEventListener('salges_vendeurs_updated', sync)
    window.addEventListener('salges_users_updated', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('salges_agences_updated', sync)
      window.removeEventListener('salges_vendeurs_updated', sync)
      window.removeEventListener('salges_users_updated', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const [codeTourneeSelected, setCodeTourneeSelected] = useState<string>('') // Vide = Toutes les tournées (Is Null)
  const [isParTournee, setIsParTournee] = useState<boolean>(true)
  const [isParChauffeur, setIsParChauffeur] = useState<boolean>(false)
  const [valorisationMode, setValorisationMode] = useState<'Vente' | 'Achat'>('Vente')
  const [regroupement, setRegroupement] = useState<'Gamme' | 'Article'>('Gamme')
  const [viewMode, setViewMode] = useState<'dialog' | 'report'>('dialog')
    const [searchTerm, setSearchTerm] = useState<string>('')

  // Filtrage des données
  const filteredData = useMemo(() => {
    if (!searchTerm.trim()) return SEED_ANALYSE_RENDUS_01_07_NOV
    const term = searchTerm.toLowerCase()
    return SEED_ANALYSE_RENDUS_01_07_NOV.filter(
      (r) =>
        r.article.toLowerCase().includes(term) ||
        r.codeFamille.toLowerCase().includes(term) ||
        r.categorieType.toLowerCase().includes(term)
    )
  }, [searchTerm])

  // Séparation par Catégorie (T00 Categorie.TYPE)
  const cat1Rows = useMemo(
    () => filteredData.filter((r) => r.categorieType === 'PRODUITS FRAIS'),
    [filteredData]
  )
  const cat2Rows = useMemo(
    () => filteredData.filter((r) => r.categorieType === 'LAIT UHT SALIM'),
    [filteredData]
  )

  // Sous-totaux Catégorie 1 (Produits Frais)
  const totalCat1Vente = 2852829.29
  const totalCat1RC = 50945.04
  const totalCat1RT = 0.00
  const totalCat1TotJetes = 50945.04
  const totalCat1Pct = 1.75

  // Sous-totaux Catégorie 2 (Lait UHT Salim)
  const totalCat2Vente = 1468925.88
  const totalCat2RC = 1513.07
  const totalCat2RT = 0.00
  const totalCat2TotJetes = 1513.07
  const totalCat2Pct = 0.10

  // Grand Total Général (Capture 3)
  const grandTotalVente = 4321755.17
  const grandTotalRC = 52458.11
  const grandTotalRT = 0.00
  const grandTotalTotJetes = 52458.11
  const grandTotalPct = 1.20

  // Exportation vers Excel
  const handleExportExcel = () => {
    try {
      const wsData = filteredData.map((r) => ({
        Catégorie: r.categorieType,
        Famille: r.codeFamille,
        Article: r.article,
        'Vente Valeur': r.venteValeur,
        'RC Qte': r.rcQte,
        'RC Valeur': r.rcValeur,
        'RT Qte': r.rtQte,
        'RT Valeur': r.rtValeur,
        'Tot. Jetés Qte': r.totJetesQte,
        'Tot. Jetés Valeur': r.totJetesValeur,
        '% Jetés': `${r.pctJetes.toFixed(2)}%`,
      }))

      // Ligne Sous-total Cat 1
      wsData.push({
        Catégorie: 'SOUS-TOTAL PRODUITS FRAIS',
        Famille: '',
        Article: 'TOTAL',
        'Vente Valeur': totalCat1Vente,
        'RC Qte': '' as any,
        'RC Valeur': totalCat1RC,
        'RT Qte': '' as any,
        'RT Valeur': totalCat1RT,
        'Tot. Jetés Qte': '' as any,
        'Tot. Jetés Valeur': totalCat1TotJetes,
        '% Jetés': `${totalCat1Pct}%`,
      })

      // Ligne Sous-total Cat 2
      wsData.push({
        Catégorie: 'SOUS-TOTAL LAIT UHT',
        Famille: '',
        Article: 'TOTAL',
        'Vente Valeur': totalCat2Vente,
        'RC Qte': '' as any,
        'RC Valeur': totalCat2RC,
        'RT Qte': '' as any,
        'RT Valeur': totalCat2RT,
        'Tot. Jetés Qte': '' as any,
        'Tot. Jetés Valeur': totalCat2TotJetes,
        '% Jetés': `${totalCat2Pct}%`,
      })

      // Ligne Grand Total
      wsData.push({
        Catégorie: 'GRAND TOTAL',
        Famille: '',
        Article: 'TOTAL GÉNÉRAL',
        'Vente Valeur': grandTotalVente,
        'RC Qte': '' as any,
        'RC Valeur': grandTotalRC,
        'RT Qte': '' as any,
        'RT Valeur': grandTotalRT,
        'Tot. Jetés Qte': '' as any,
        'Tot. Jetés Valeur': grandTotalTotJetes,
        '% Jetés': `${grandTotalPct}%`,
      })

      const ws = XLSX.utils.json_to_sheet(wsData)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Analyse Rendus')
      XLSX.writeFile(
        wb,
        `Analyse_Rendus_${regroupement}_${dateDebut.replace(/\//g, '-')}_au_${dateFin.replace(/\//g, '-')}.xlsx`
      )
      toast.success("Export Excel de l'analyse des rendus réussi !")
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
      {/* MODE 1 : DIALOGUE OFFICIEL MS ACCESS [F182 Rendus Tournée]                 */}
      {/* ========================================================================= */}
      {viewMode === 'dialog' ? (
        <div className="max-w-2xl mx-auto mt-6 bg-[#ece9d8] border-2 border-t-white border-l-white border-r-[#555] border-b-[#555] shadow-xl">
          {/* Bandeau supérieur bleu vif #0000ff avec titre en noir gras (Capture 1) */}
          <div className="bg-[#0000ff] text-white px-4 py-2 flex items-center justify-between">
            <h1 className="text-xl font-bold tracking-wide text-black drop-shadow-[0_1px_1px_rgba(255,255,255,0.4)]">
              Analyse Rendus Agences ou Vendeur
            </h1>
            <span className="text-[11px] bg-blue-900 text-white px-2 py-0.5 rounded font-mono">
              Analyse des Rendus
            </span>
          </div>

          {/* Corps de la boîte de dialogue */}
          <div className="p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
              {/* Colonne gauche : Dates & Groupes d'options */}
              <div className="md:col-span-2 space-y-4">
                {/* Zone Dates */}
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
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

                  <div className="flex items-center gap-3">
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
                </div>

                {/* Cadre PAR (TOURNEE / CHAUFFEUR) */}
                <fieldset className="border border-gray-400 p-3 relative rounded-xs bg-[#e8e4d2]/30">
                  <legend className="text-xs font-bold text-black px-1">PAR</legend>
                  <div className="space-y-2">
                    <div className="flex items-center gap-6">
                      <label className="flex items-center gap-1.5 text-xs font-bold text-black cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isParTournee}
                          onChange={(e) => {
                            setIsParTournee(e.target.checked)
                            if (e.target.checked) setIsParChauffeur(false)
                          }}
                          className="w-3.5 h-3.5 accent-blue-700"
                        />
                        AGENCE
                      </label>
                      <label className="flex items-center gap-1.5 text-xs font-bold text-[#ff0000] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isParChauffeur}
                          onChange={(e) => {
                            setIsParChauffeur(e.target.checked)
                            if (e.target.checked) setIsParTournee(false)
                          }}
                          className="w-3.5 h-3.5 accent-red-700"
                        />
                        VENDEUR
                      </label>
                    </div>

                    {/* Liste déroulante CDTrn / Vendeur (Source : Table Utilisateur) */}
                    <div className="pt-1">
                      <select
                        value={codeTourneeSelected}
                        onChange={(e) => setCodeTourneeSelected(e.target.value)}
                        className="w-full px-2 py-1 text-xs font-bold text-black bg-white focus:outline-none"
                        style={accessSunkenBoxStyle}
                      >
                        <option value="">[Toutes les Agences / Tous les Vendeurs]</option>
                        {isParChauffeur
                          ? vendeursList.map((v) => (
                              <option key={v.id} value={v.displayLabel}>
                                {v.displayLabel}
                              </option>
                            ))
                          : tourneesList.map((t) => (
                              <option key={t.codeTournee} value={t.codeTournee}>
                                {t.tournee}
                              </option>
                            ))}
                      </select>
                    </div>
                  </div>
                </fieldset>

                {/* Cadres de Valorisation & Regroupement */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  {/* Cadre Choix Sur Valorisation */}
                  <fieldset className="border border-gray-400 p-2.5 relative rounded-xs bg-[#e8e4d2]/30 space-y-2">
                    <legend className="text-xs font-bold text-black px-1">
                      Choix Sur Valorisation
                    </legend>
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-black cursor-pointer">
                      <input
                        type="checkbox"
                        checked={valorisationMode === 'Vente'}
                        onChange={() => setValorisationMode('Vente')}
                        className="w-3.5 h-3.5 accent-blue-700"
                      />
                      Valoriser Par Prix Vente
                    </label>
                    <label className="flex items-center gap-1.5 text-[11px] font-bold text-black cursor-pointer">
                      <input
                        type="checkbox"
                        checked={valorisationMode === 'Achat'}
                        onChange={() => setValorisationMode('Achat')}
                        className="w-3.5 h-3.5 accent-blue-700"
                      />
                      Valoriser Par Prix Achat
                    </label>
                  </fieldset>

                  {/* Cadre Par Article / Par Gamme */}
                  <fieldset className="border border-gray-400 p-2.5 relative rounded-xs bg-[#e8e4d2]/30 space-y-2 flex flex-col justify-center">
                    <label className="flex items-center gap-2 text-xs font-bold text-black cursor-pointer">
                      <input
                        type="radio"
                        name="regroupement"
                        checked={regroupement === 'Article'}
                        onChange={() => setRegroupement('Article')}
                        className="w-3.5 h-3.5"
                      />
                      Par Article
                    </label>
                    <label className="flex items-center gap-2 text-xs font-bold text-black cursor-pointer">
                      <input
                        type="radio"
                        name="regroupement"
                        checked={regroupement === 'Gamme'}
                        onChange={() => setRegroupement('Gamme')}
                        className="w-3.5 h-3.5"
                      />
                      Par Gamme
                    </label>
                  </fieldset>
                </div>
              </div>

              {/* Colonne droite : Boutons 3D verticaux */}
              <div className="flex flex-col gap-3 md:pl-3">
                {/* Imprimer */}
                <button
                  type="button"
                  onClick={() => setViewMode('report')}
                  className="w-full py-1.5 px-4 text-xs font-bold text-black hover:bg-[#e0ded0] active:bg-[#d0cdc0] flex items-center justify-center gap-2 shadow-sm cursor-pointer"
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
                  className="w-full py-1.5 px-4 text-xs font-bold text-black hover:bg-[#e0ded0] active:bg-[#d0cdc0] flex items-center justify-center shadow-sm cursor-pointer"
                  style={accessRaisedBtnStyle}
                >
                  Fermer
                </button>

                {/* Bouton T.Rendus */}
                <button
                  type="button"
                  onClick={() => {
                    setViewMode('report')
                    toast.info('Affichage du rapport Taux de Rendus')
                  }}
                  className="w-full py-1.5 px-4 text-xs font-bold text-black hover:bg-[#e0ded0] active:bg-[#d0cdc0] flex items-center justify-center shadow-sm cursor-pointer"
                  style={accessRaisedBtnStyle}
                >
                  T.Rendus
                </button>

                <div className="pt-2 flex flex-col gap-2">

                  <button
                    type="button"
                    onClick={handleExportExcel}
                    className="w-full py-1 px-2 text-[11px] font-bold text-[#006400] hover:text-green-900 flex items-center justify-center gap-1 cursor-pointer"
                    style={accessRaisedBtnStyle}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    Export Excel
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ========================================================================= */
        /* MODE 2 : ÉTAT OFFICIEL IMPRIMABLE [ANALYSE DES RENDUS PAR GAMME]          */
        /* ========================================================================= */
        <div className="max-w-6xl mx-auto space-y-4">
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

            <div className="flex items-center gap-3">
              {/* Options de valorisation */}
              <button
                type="button"
                onClick={() => setValorisationMode(valorisationMode === 'Vente' ? 'Achat' : 'Vente')}
                className="px-2 py-0.5 text-xs font-bold text-blue-900 cursor-pointer"
                style={accessRaisedBtnStyle}
              >
                Valorisé : Prix de {valorisationMode}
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
                  placeholder="Filtrer gamme / article..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="text-xs outline-none w-56 bg-transparent"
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
              {filteredData.length} ligne(s)
            </span>
          </div>

          {/* Feuille de rapport A4 - Fidèle aux Captures 2 et 3 */}
          <div className="bg-white border-2 border-black p-6 shadow-2xl print:border-none print:shadow-none print:p-0 print:m-0 text-black font-sans">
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

                {/* Titre centré */}
                <div className="text-center">
                  <h1 className="text-xl font-extrabold tracking-wider text-black uppercase">
                    ANALYSE DES RENDUS PAR {regroupement.toUpperCase()}
                  </h1>
                </div>

                {/* Date d'édition et mode de valorisation */}
                <div className="text-right">
                  <div className="text-[11px] text-gray-800">
                    Editer le: 08/11/2026 08:
                  </div>
                  <div className="text-[11px] font-bold text-black mt-1">
                    Rendus Valorisés Par Prix de {valorisationMode}
                  </div>
                </div>
              </div>
            </div>

            {/* Table complète avec structure d'en-tête à 2 niveaux */}
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-t-2 border-black text-black">
                  <th rowSpan={2} className="border-b-2 border-r border-black px-2 py-1 text-center font-bold w-[26%]">
                    Article
                  </th>
                  <th rowSpan={2} className="border-b-2 border-r border-black px-2 py-1 text-center font-bold w-[12%]">
                    Vente Valeur
                  </th>
                  <th colSpan={2} className="border-b border-r border-black px-2 py-0.5 text-center font-bold w-[20%]">
                    Rendu Commercial.
                  </th>
                  <th colSpan={2} className="border-b border-r border-black px-2 py-0.5 text-center font-bold w-[16%]">
                    Rendu Technique
                  </th>
                  <th colSpan={2} className="border-b border-r border-black px-2 py-0.5 text-center font-bold w-[18%]">
                    Tot. Jetés
                  </th>
                  <th rowSpan={2} className="border-b-2 border-black px-1.5 py-1 text-center font-bold w-[8%]">
                    % Jetés
                  </th>
                </tr>
                <tr className="border-b-2 border-black text-black text-[11px]">
                  <th className="border-r border-gray-400 px-1 py-0.5 text-center font-bold w-[8%]">Qte</th>
                  <th className="border-r border-black px-1 py-0.5 text-center font-bold w-[12%]">Valeur</th>
                  <th className="border-r border-gray-400 px-1 py-0.5 text-center font-bold w-[7%]">Qte</th>
                  <th className="border-r border-black px-1 py-0.5 text-center font-bold w-[9%]">Valeur</th>
                  <th className="border-r border-gray-400 px-1 py-0.5 text-center font-bold w-[8%]">Qte</th>
                  <th className="border-r border-black px-1 py-0.5 text-center font-bold w-[10%]">Valeur</th>
                </tr>
              </thead>

              {/* CORPS : CATÉGORIE 1 (Produits Frais) */}
              <tbody className="divide-y divide-gray-200">
                {cat1Rows.map((row) => {
                  const isJebliSelected = row.isSelected
                  const rowBg = isJebliSelected ? 'bg-[#ffff00]' : 'hover:bg-blue-50/20'

                  return (
                    <tr key={row.ord} className={`${rowBg} transition-colors`}>
                      {/* Colonne Article - Jaune façon Capture 2 */}
                      <td className="p-0.5">
                        <div
                          className={`border border-gray-400 px-2 py-0.5 font-bold text-black text-[10.5px] truncate max-w-[240px] ${
                            isJebliSelected ? 'bg-[#ffff00]' : 'bg-[#ffff00]'
                          }`}
                        >
                          {row.article}
                        </div>
                      </td>

                      {/* Vente Valeur - Jaune */}
                      <td className="p-0.5">
                        <div
                          className={`border border-gray-400 px-1 py-0.5 text-right font-mono font-medium text-[11px] ${
                            isJebliSelected ? 'bg-[#ffff00]' : 'bg-[#ffff00]'
                          }`}
                        >
                          {formatMontant(row.venteValeur)}
                        </div>
                      </td>

                      {/* Rendu Commercial Qte - Jaune */}
                      <td className="p-0.5">
                        <div
                          className={`border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] ${
                            isJebliSelected ? 'bg-[#ffff00]' : 'bg-[#ffff00]'
                          }`}
                        >
                          {formatQte1Dec(row.rcQte)}
                        </div>
                      </td>

                      {/* Rendu Commercial Valeur - Jaune */}
                      <td className="p-0.5">
                        <div
                          className={`border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] ${
                            isJebliSelected ? 'bg-[#ffff00]' : 'bg-[#ffff00]'
                          }`}
                        >
                          {formatMontant(row.rcValeur)}
                        </div>
                      </td>

                      {/* Rendu Technique Qte - Jaune */}
                      <td className="p-0.5">
                        <div
                          className={`border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] ${
                            isJebliSelected ? 'bg-[#ffff00]' : 'bg-[#ffff00]'
                          }`}
                        >
                          {formatQte1Dec(row.rtQte)}
                        </div>
                      </td>

                      {/* Rendu Technique Valeur - Jaune */}
                      <td className="p-0.5">
                        <div
                          className={`border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] ${
                            isJebliSelected ? 'bg-[#ffff00]' : 'bg-[#ffff00]'
                          }`}
                        >
                          {formatMontant(row.rtValeur)}
                        </div>
                      </td>

                      {/* Tot. Jetés Qte - Blanc */}
                      <td className="p-0.5">
                        <div
                          className={`border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] ${
                            isJebliSelected ? 'bg-[#ffff00]' : 'bg-white'
                          }`}
                        >
                          {row.totJetesQte ? row.totJetesQte : 0}
                        </div>
                      </td>

                      {/* Tot. Jetés Valeur - Blanc */}
                      <td className="p-0.5">
                        <div
                          className={`border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] ${
                            isJebliSelected ? 'bg-[#ffff00]' : 'bg-white'
                          }`}
                        >
                          {formatMontant(row.totJetesValeur)}
                        </div>
                      </td>

                      {/* % Jetés - Jaune */}
                      <td className="p-0.5">
                        <div
                          className={`border border-gray-400 px-1 py-0.5 text-right font-mono font-bold text-[11px] ${
                            isJebliSelected ? 'bg-[#ffff00]' : 'bg-[#ffff00]'
                          }`}
                        >
                          {formatPctDec(row.pctJetes)}
                        </div>
                      </td>
                    </tr>
                  )
                })}

                {/* LIGNE SOUS-TOTAL CATÉGORIE 1 (Capture 3) */}
                <tr className="border-t-2 border-b-2 border-black font-bold font-mono text-xs bg-white">
                  <td className="p-1 text-center font-sans">
                    <span className="border border-black px-4 py-0.5">TOTAL</span>
                  </td>
                  <td className="p-1 text-right">
                    <span className="border border-black px-2 py-0.5 block">
                      {formatMontant(totalCat1Vente)}
                    </span>
                  </td>
                  <td colSpan={2} className="p-1 text-right">
                    <span className="border border-black px-2 py-0.5 block">
                      {formatMontant(totalCat1RC)}
                    </span>
                  </td>
                  <td colSpan={2} className="p-1 text-right">
                    <span className="border border-black px-2 py-0.5 block">
                      {formatMontant(totalCat1RT)}
                    </span>
                  </td>
                  <td colSpan={2} className="p-1 text-right">
                    <span className="border border-black px-2 py-0.5 block">
                      {formatMontant(totalCat1TotJetes)}
                    </span>
                  </td>
                  <td className="p-1 text-right font-sans">
                    <span className="border border-black px-1 py-0.5 block">
                      {formatPctDec(totalCat1Pct)}
                    </span>
                  </td>
                </tr>

                {/* CORPS : CATÉGORIE 2 (LAIT UHT SALIM - 3 Lignes) */}
                {cat2Rows.map((row) => (
                  <tr key={row.ord} className="hover:bg-blue-50/20">
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-2 py-0.5 font-bold text-black text-[10.5px] truncate max-w-[240px] bg-[#ffff00]">
                        {row.article}
                      </div>
                    </td>
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono font-medium text-[11px] bg-[#ffff00]">
                        {formatMontant(row.venteValeur)}
                      </div>
                    </td>
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-[#ffff00]">
                        {formatQte1Dec(row.rcQte)}
                      </div>
                    </td>
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-[#ffff00]">
                        {formatMontant(row.rcValeur)}
                      </div>
                    </td>
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-[#ffff00]">
                        {formatQte1Dec(row.rtQte)}
                      </div>
                    </td>
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-[#ffff00]">
                        {formatMontant(row.rtValeur)}
                      </div>
                    </td>
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-white">
                        {row.totJetesQte}
                      </div>
                    </td>
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-white">
                        {formatMontant(row.totJetesValeur)}
                      </div>
                    </td>
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono font-bold text-[11px] bg-[#ffff00]">
                        {formatPctDec(row.pctJetes)}
                      </div>
                    </td>
                  </tr>
                ))}

                {/* LIGNE SOUS-TOTAL CATÉGORIE 2 (Capture 3) */}
                <tr className="border-t-2 border-b-2 border-black font-bold font-mono text-xs bg-white">
                  <td className="p-1 text-center font-sans">
                    <span className="border border-black px-4 py-0.5">TOTAL</span>
                  </td>
                  <td className="p-1 text-right">
                    <span className="border border-black px-2 py-0.5 block">
                      {formatMontant(totalCat2Vente)}
                    </span>
                  </td>
                  <td colSpan={2} className="p-1 text-right">
                    <span className="border border-black px-2 py-0.5 block">
                      {formatMontant(totalCat2RC)}
                    </span>
                  </td>
                  <td colSpan={2} className="p-1 text-right">
                    <span className="border border-black px-2 py-0.5 block">
                      {formatMontant(totalCat2RT)}
                    </span>
                  </td>
                  <td colSpan={2} className="p-1 text-right">
                    <span className="border border-black px-2 py-0.5 block">
                      {formatMontant(totalCat2TotJetes)}
                    </span>
                  </td>
                  <td className="p-1 text-right font-sans">
                    <span className="border border-black px-1 py-0.5 block">
                      {formatPctDec(totalCat2Pct)}
                    </span>
                  </td>
                </tr>

                {/* LIGNE GRAND TOTAL GÉNÉRAL (Capture 3) */}
                <tr className="border-t-2 border-b-2 border-black font-extrabold font-mono text-xs bg-gray-50">
                  <td className="p-1 text-center font-sans">
                    <span className="border-2 border-black px-5 py-1 block bg-white">TOTAL</span>
                  </td>
                  <td className="p-1 text-right">
                    <span className="border-2 border-black px-2 py-1 block bg-white text-sm">
                      {formatMontant(grandTotalVente)}
                    </span>
                  </td>
                  <td colSpan={2} className="p-1 text-right">
                    <span className="border-2 border-black px-2 py-1 block bg-white text-sm">
                      {formatMontant(grandTotalRC)}
                    </span>
                  </td>
                  <td colSpan={2} className="p-1 text-right">
                    <span className="border-2 border-black px-2 py-1 block bg-white text-sm">
                      {formatMontant(grandTotalRT)}
                    </span>
                  </td>
                  <td colSpan={2} className="p-1 text-right">
                    <span className="border-2 border-black px-2 py-1 block bg-white text-sm">
                      {formatMontant(grandTotalTotJetes)}
                    </span>
                  </td>
                  <td className="p-1 text-right font-sans">
                    <span className="border-2 border-black px-1 py-1 block bg-white text-sm">
                      {formatPctDec(grandTotalPct)}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}


    </div>
  )
}

