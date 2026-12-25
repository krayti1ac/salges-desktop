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
  DollarSign,
  Package,
  Layers,
  BarChart3,
  CheckSquare,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'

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
// INTERFACES & DONNÉES EXACTES DE LA CAPTURE 2 [Comparatif des ventes (Par Tournée En Valeur)]
// Période 1 : Du 01/11/2026 Au 08/11/2026
// Période 2 : Du 01/11/2025 Au 08/11/2025
// Total Période 1 = 4 788 178,25 DH | Période 2 = 4 307 901,48 DH | Écart = 480 276,78 DH | Évol = 11,15%
// ============================================================================
export interface ComparatifTourneeRow {
  codeTournee: string
  periode1: number
  periode2: number
  ecart: number
  evolution: number
}

export const SEED_COMPARATIF_TOURNEES_F50: ComparatifTourneeRow[] = [
  { codeTournee: 'HASSI-BERKANE', periode1: 95837.49, periode2: 63749.9, ecart: 32087.58, evolution: 50.33 },
  { codeTournee: 'SELOUAN PER +TOURIRT BOUSATA', periode1: 166600.88, periode2: 116519.41, ecart: 50081.48, evolution: 42.98 },
  { codeTournee: 'LKL01. ZAIO', periode1: 140499.33, periode2: 101829.37, ecart: 38669.96, evolution: 37.98 },
  { codeTournee: 'YAF01 BENI ENZAR, PER', periode1: 190590.45, periode2: 141651.6, ecart: 48938.85, evolution: 34.55 },
  { codeTournee: 'NADOR CENTRE 2 ISM', periode1: 245413.96, periode2: 185448.32, ecart: 59965.64, evolution: 32.34 },
  { codeTournee: 'HAS03.BENISIDAL / AFRA', periode1: 115928.37, periode2: 88817.33, ecart: 27111.04, evolution: 30.52 },
  { codeTournee: 'ROUTE 3 BENTAIB', periode1: 205887.53, periode2: 162980.77, ecart: 42888.76, evolution: 26.31 },
  { codeTournee: 'KDR02. ISAKAJN', periode1: 150604.14, periode2: 123854.09, ecart: 26750.05, evolution: 21.6 },
  { codeTournee: 'SELOUAN CENTRE', periode1: 238843.12, periode2: 201924.76, ecart: 36918.36, evolution: 18.28 },
  { codeTournee: 'HAS01. BOUYZAZAN / BOUYAFAR', periode1: 171265.67, periode2: 147543.27, ecart: 23722.4, evolution: 16.08 },
  { codeTournee: 'IGONAF& Teraka3 Per & Imasouadan&tizirine', periode1: 131153.85, periode2: 114123.98, ecart: 17029.87, evolution: 14.92 },
  { codeTournee: 'TIZTOUTINE /AROUIT PER01', periode1: 186673.16, periode2: 162741.2, ecart: 23931.96, evolution: 14.71 },
  { codeTournee: 'KDR03. BARRAKA', periode1: 139834.3, periode2: 124080.57, ecart: 15753.73, evolution: 12.7 },
  { codeTournee: 'LKL05. AARRID', periode1: 121618.28, periode2: 109026.35, ecart: 12591.93, evolution: 11.55 },
  { codeTournee: 'ROUTE 2 MIDAR / TAFARSIT', periode1: 202654.62, periode2: 181739.78, ecart: 20914.85, evolution: 11.51 },
  { codeTournee: 'AIN ZOURA', periode1: 64395.45, periode2: 58277.61, ecart: 6117.84, evolution: 10.5 },
  { codeTournee: 'NADOR ICHOMAY', periode1: 190737.67, periode2: 172896.49, ecart: 17841.17, evolution: 10.32 },
  { codeTournee: 'YAF03. ZEGANGAN,1', periode1: 130158.43, periode2: 118445.1, ecart: 11713.33, evolution: 9.89 },
  { codeTournee: 'AROUIT CENTRE', periode1: 270687.74, periode2: 249242.82, ecart: 21444.92, evolution: 8.6 },
  { codeTournee: 'ROUTE 1 DRIOUCH', periode1: 236436.28, periode2: 218398.84, ecart: 18037.43, evolution: 8.26 },
  { codeTournee: 'KDR01.OLAD BOUTAIB', periode1: 137520.23, periode2: 128283.56, ecart: 9236.67, evolution: 7.2 },
  { codeTournee: 'FRIGO', periode1: 2658.0, periode2: 0.0, ecart: 2658.0, evolution: 0.0 },
  // Tournées en baisse (écart négatif)
  { codeTournee: 'YAF02.BENI ENZAR CENT', periode1: 128810.98, periode2: 131034.37, ecart: -2223.38, evolution: -1.7 },
  { codeTournee: 'LKL03.BENI CHIKER & FARKHANA', periode1: 144228.26, periode2: 147409.84, ecart: -3181.58, evolution: -2.16 },
  { codeTournee: 'AROUIT Per02 Ouzagh', periode1: 95735.83, periode2: 98980.59, ecart: -3244.76, evolution: -3.28 },
  { codeTournee: 'NADOR MATAR', periode1: 179082.14, periode2: 189190.68, ecart: -10108.53, evolution: -5.34 },
  { codeTournee: 'LKL02.TERRAKAA+NADOR', periode1: 153484.35, periode2: 164314.48, ecart: -10830.14, evolution: -6.59 },
  { codeTournee: 'ROUTE 4 KASSITA / AKNOUL', periode1: 226108.61, periode2: 243206.68, ecart: -17098.07, evolution: -7.03 },
  { codeTournee: 'HAS02.JAADAR / IKSANE', periode1: 97256.57, periode2: 105196.89, ecart: -7940.32, evolution: -7.55 },
  { codeTournee: 'NADOR CENTRE 1 ABD', periode1: 129894.42, periode2: 142389.3, ecart: -12494.88, evolution: -8.78 },
  { codeTournee: 'Nador TAOUIMA&OLAD LAHCEN', periode1: 97598.15, periode2: 114603.54, ecart: -17005.39, evolution: -14.84 },
]

// ============================================================================
// DONNÉES COMPARATIF VS OBJECTIF PAR TOURNÉE [R52 + T05 Tournées]
// Filtré sur HAVING [T05 Tournées].CodeSecteur <> 'N09'
// ============================================================================
export interface TourneeObjectifSeed {
  codeSecteur: string
  typeTrn: string
  groupe: string
  codeTournee: string
  vnet2: number
  vvnet2: number
  rr2: number
  rc2: number
  rt2: number
  tr2: number
}

export const SEED_OBJECTIFS_TOURNEES_F50: TourneeObjectifSeed[] = [
  // TypeTrn = D (Détail)
  { codeSecteur: 'N01', typeTrn: 'D', groupe: 'DAF', codeTournee: 'HASSI-BERKANE', vnet2: 14100, vvnet2: 63749.9, rr2: 120, rc2: 240, rt2: 60, tr2: 300 },
  { codeSecteur: 'N01', typeTrn: 'D', groupe: 'DAF', codeTournee: 'SELOUAN PER +TOURIRT BOUSATA', vnet2: 25800, vvnet2: 116519.41, rr2: 210, rc2: 390, rt2: 110, tr2: 500 },
  { codeSecteur: 'N01', typeTrn: 'D', groupe: 'DAF', codeTournee: 'SELOUAN CENTRE', vnet2: 44600, vvnet2: 201924.76, rr2: 320, rc2: 610, rt2: 180, tr2: 790 },
  { codeSecteur: 'N02', typeTrn: 'D', groupe: 'DAF', codeTournee: 'LKL01. ZAIO', vnet2: 22500, vvnet2: 101829.37, rr2: 190, rc2: 340, rt2: 95, tr2: 435 },
  { codeSecteur: 'N02', typeTrn: 'D', groupe: 'DAF', codeTournee: 'YAF01 BENI ENZAR, PER', vnet2: 31200, vvnet2: 141651.6, rr2: 260, rc2: 480, rt2: 130, tr2: 610 },
  { codeSecteur: 'N02', typeTrn: 'D', groupe: 'DAF', codeTournee: 'YAF02.BENI ENZAR CENT', vnet2: 29000, vvnet2: 131034.37, rr2: 240, rc2: 420, rt2: 115, tr2: 535 },
  { codeSecteur: 'N02', typeTrn: 'D', groupe: 'DAF', codeTournee: 'LKL03.BENI CHIKER & FARKHANA', vnet2: 32600, vvnet2: 147409.84, rr2: 270, rc2: 490, rt2: 135, tr2: 625 },

  { codeSecteur: 'N03', typeTrn: 'D', groupe: 'URB', codeTournee: 'NADOR CENTRE 2 ISM', vnet2: 41100, vvnet2: 185448.32, rr2: 310, rc2: 580, rt2: 160, tr2: 740 },
  { codeSecteur: 'N03', typeTrn: 'D', groupe: 'URB', codeTournee: 'NADOR CENTRE 1 ABD', vnet2: 31500, vvnet2: 142389.3, rr2: 250, rc2: 460, rt2: 125, tr2: 585 },
  { codeSecteur: 'N03', typeTrn: 'D', groupe: 'URB', codeTournee: 'NADOR ICHOMAY', vnet2: 38200, vvnet2: 172896.49, rr2: 290, rc2: 540, rt2: 150, tr2: 690 },
  { codeSecteur: 'N03', typeTrn: 'D', groupe: 'URB', codeTournee: 'NADOR MATAR', vnet2: 41900, vvnet2: 189190.68, rr2: 320, rc2: 600, rt2: 170, tr2: 770 },
  { codeSecteur: 'N03', typeTrn: 'D', groupe: 'URB', codeTournee: 'LKL02.TERRAKAA+NADOR', vnet2: 36400, vvnet2: 164314.48, rr2: 280, rc2: 520, rt2: 145, tr2: 665 },
  { codeSecteur: 'N03', typeTrn: 'D', groupe: 'URB', codeTournee: 'Nador TAOUIMA&OLAD LAHCEN', vnet2: 25300, vvnet2: 114603.54, rr2: 200, rc2: 370, rt2: 105, tr2: 475 },
  { codeSecteur: 'N03', typeTrn: 'D', groupe: 'URB', codeTournee: 'LKL05. AARRID', vnet2: 24100, vvnet2: 109026.35, rr2: 190, rc2: 350, rt2: 95, tr2: 445 },
  { codeSecteur: 'N03', typeTrn: 'D', groupe: 'URB', codeTournee: 'YAF03. ZEGANGAN,1', vnet2: 26200, vvnet2: 118445.1, rr2: 210, rc2: 380, rt2: 105, tr2: 485 },

  { codeSecteur: 'N04', typeTrn: 'D', groupe: 'RUR', codeTournee: 'HAS01. BOUYZAZAN / BOUYAFAR', vnet2: 32600, vvnet2: 147543.27, rr2: 260, rc2: 470, rt2: 130, tr2: 600 },
  { codeSecteur: 'N04', typeTrn: 'D', groupe: 'RUR', codeTournee: 'HAS02.JAADAR / IKSANE', vnet2: 23200, vvnet2: 105196.89, rr2: 180, rc2: 330, rt2: 90, tr2: 420 },
  { codeSecteur: 'N04', typeTrn: 'D', groupe: 'RUR', codeTournee: 'HAS03.BENISIDAL / AFRA', vnet2: 19600, vvnet2: 88817.33, rr2: 150, rc2: 280, rt2: 80, tr2: 360 },
  { codeSecteur: 'N04', typeTrn: 'D', groupe: 'RUR', codeTournee: 'IGONAF& Teraka3 Per & Imasouadan&tizirine', vnet2: 25200, vvnet2: 114123.98, rr2: 190, rc2: 360, rt2: 100, tr2: 460 },
  { codeSecteur: 'N05', typeTrn: 'D', groupe: 'RUR', codeTournee: 'TIZTOUTINE /AROUIT PER01', vnet2: 35900, vvnet2: 162741.2, rr2: 280, rc2: 520, rt2: 145, tr2: 665 },
  { codeSecteur: 'N05', typeTrn: 'D', groupe: 'RUR', codeTournee: 'ROUTE 1 DRIOUCH', vnet2: 48300, vvnet2: 218398.84, rr2: 380, rc2: 690, rt2: 195, tr2: 885 },
  { codeSecteur: 'N05', typeTrn: 'D', groupe: 'RUR', codeTournee: 'ROUTE 2 MIDAR / TAFARSIT', vnet2: 40200, vvnet2: 181739.78, rr2: 310, rc2: 580, rt2: 160, tr2: 740 },
  { codeSecteur: 'N05', typeTrn: 'D', groupe: 'RUR', codeTournee: 'ROUTE 3 BENTAIB', vnet2: 36000, vvnet2: 162980.77, rr2: 280, rc2: 520, rt2: 145, tr2: 665 },
  { codeSecteur: 'N05', typeTrn: 'D', groupe: 'RUR', codeTournee: 'ROUTE 4 KASSITA / AKNOUL', vnet2: 53800, vvnet2: 243206.68, rr2: 420, rc2: 770, rt2: 215, tr2: 985 },
  { codeSecteur: 'N06', typeTrn: 'D', groupe: 'RUR', codeTournee: 'AIN ZOURA', vnet2: 12900, vvnet2: 58277.61, rr2: 95, rc2: 180, rt2: 50, tr2: 230 },

  // TypeTrn = G (Grossiste)
  { codeSecteur: 'N07', typeTrn: 'G', groupe: 'GMS', codeTournee: 'AROUIT CENTRE', vnet2: 55100, vvnet2: 249242.82, rr2: 430, rc2: 790, rt2: 220, tr2: 1010 },
  { codeSecteur: 'N07', typeTrn: 'G', groupe: 'GMS', codeTournee: 'AROUIT Per02 Ouzagh', vnet2: 21800, vvnet2: 98980.59, rr2: 170, rc2: 310, rt2: 90, tr2: 400 },
  { codeSecteur: 'N08', typeTrn: 'G', groupe: 'GMS', codeTournee: 'KDR01.OLAD BOUTAIB', vnet2: 28400, vvnet2: 128283.56, rr2: 220, rc2: 410, rt2: 115, tr2: 525 },
  { codeSecteur: 'N08', typeTrn: 'G', groupe: 'GMS', codeTournee: 'KDR02. ISAKAJN', vnet2: 27400, vvnet2: 123854.09, rr2: 210, rc2: 390, rt2: 110, tr2: 500 },
  { codeSecteur: 'N08', typeTrn: 'G', groupe: 'GMS', codeTournee: 'KDR03. BARRAKA', vnet2: 27500, vvnet2: 124080.57, rr2: 215, rc2: 395, rt2: 110, tr2: 505 },
]

// ============================================================================
// DONNÉES DÉTAILLÉES PAR ARTICLE [R501 Comparatif des ventes]
// Correspondant à la requête SQL R501
// ============================================================================
export interface ComparatifArticleRow {
  ord: number
  codeArticle: string
  article: string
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

export const SEED_COMPARATIF_ARTICLES_F50: ComparatifArticleRow[] = [
  { ord: 1, codeArticle: '1001', article: 'LP SALIM ELO 47CL', commande1: 82500, rr1: 820, rc1: 1120, rt1: 285, tr1: 1405, vnet1: 80275, vvnet1: 569952.5, commande2: 78900, rr2: 710, rc2: 980, rt2: 210, tr2: 1190, vnet2: 77000, vvnet2: 539000.0 },
  { ord: 2, codeArticle: '1002', article: 'CENTRALE JIBI 110G', commande1: 20100, rr1: 120, rc1: 340, rt1: 167, tr1: 507, vnet1: 19473, vvnet1: 77892.0, commande2: 18500, rr2: 110, rc2: 290, rt2: 150, tr2: 440, vnet2: 17950, vvnet2: 71800.0 },
  { ord: 3, codeArticle: '1003', article: 'JAMILA GRENADINE', commande1: 232000, rr1: 1120, rc1: 1850, rt1: 617, tr1: 2467, vnet1: 228413, vvnet1: 685239.0, commande2: 215000, rr2: 980, rc2: 1620, rt2: 520, tr2: 2140, vnet2: 211900, vvnet2: 635700.0 },
  { ord: 4, codeArticle: '1004', article: 'DANONE ASSIL 110G', commande1: 138500, rr1: 940, rc1: 2130, rt1: 616, tr1: 2746, vnet1: 134814, vvnet1: 404442.0, commande2: 129000, rr2: 820, rc2: 1910, rt2: 540, tr2: 2450, vnet2: 125730, vvnet2: 377190.0 },
  { ord: 5, codeArticle: '1005', article: 'ASSIRI TETRA 440G', commande1: 43500, rr1: 240, rc1: 780, rt1: 233, tr1: 1013, vnet1: 42247, vvnet1: 185886.8, commande2: 38200, rr2: 210, rc2: 650, rt2: 190, tr2: 840, vnet2: 37150, vvnet2: 163460.0 },
  { ord: 6, codeArticle: '1006', article: 'DANUP BUBBLES 170G', commande1: 3650, rr1: 18, rc1: 85, rt1: 25, tr1: 110, vnet1: 3522, vvnet1: 21132.0, commande2: 2980, rr2: 12, rc2: 65, rt2: 18, tr2: 83, vnet2: 2885, vvnet2: 17310.0 },
  { ord: 7, codeArticle: '1007', article: 'P\'TIT DANUP 130G', commande1: 34200, rr1: 180, rc1: 520, rt1: 143, tr1: 663, vnet1: 33357, vvnet1: 100071.0, commande2: 31000, rr2: 150, rc2: 440, rt2: 120, tr2: 560, vnet2: 30290, vvnet2: 90870.0 },
  { ord: 8, codeArticle: '1008', article: 'DANONE VELOUTE 110G', commande1: 47200, rr1: 320, rc1: 750, rt1: 249, tr1: 999, vnet1: 45881, vvnet1: 137643.0, commande2: 43000, rr2: 280, rc2: 620, rt2: 210, tr2: 830, vnet2: 41890, vvnet2: 125670.0 },
  { ord: 9, codeArticle: '1009', article: 'DANETTE CHOCOLAT 80G', commande1: 21800, rr1: 140, rc1: 540, rt1: 162, tr1: 702, vnet1: 20958, vvnet1: 62874.0, commande2: 19400, rr2: 110, rc2: 430, rt2: 135, tr2: 565, vnet2: 18725, vvnet2: 56175.0 },
  { ord: 10, codeArticle: '1010', article: 'DANETTE FLAN CARAMEL', commande1: 43800, rr1: 280, rc1: 820, rt1: 254, tr1: 1074, vnet1: 42446, vvnet1: 127338.0, commande2: 39500, rr2: 240, rc2: 710, rt2: 215, tr2: 925, vnet2: 38335, vvnet2: 115005.0 },
  { ord: 11, codeArticle: '1011', article: 'JEBLI ORIGINAL 120G', commande1: 9100, rr1: 85, rc1: 290, rt1: 108, tr1: 398, vnet1: 8617, vvnet1: 43085.0, commande2: 8400, rr2: 70, rc2: 240, rt2: 90, tr2: 330, vnet2: 8000, vvnet2: 40000.0 },
  { ord: 12, codeArticle: '1012', article: 'DANINO FRAISE 40G', commande1: 28200, rr1: 190, rc1: 710, rt1: 234, tr1: 944, vnet1: 27066, vvnet1: 81198.0, commande2: 25800, rr2: 160, rc2: 590, rt2: 195, tr2: 785, vnet2: 24855, vvnet2: 74565.0 },
]

// ============================================================================
// DONNÉES DÉTAILLÉES PAR FAMILLE / GAMME [T00 Familles + R501]
// Correspondant à la requête SQL Par Gamme fournie par l'utilisateur
// ============================================================================
export interface ComparatifFamilleRow {
  codeFamille: string
  famille: string
  uniteVente: number
  // Période 1
  rr1: number
  rc1: number
  rt1: number
  tr1: number
  vnet1: number
  vvnet1: number
  // Période 2
  rr2: number
  rc2: number
  rt2: number
  tr2: number
  vnet2: number
  vvnet2: number
}

export const SEED_COMPARATIF_FAMILLES_F50: ComparatifFamilleRow[] = [
  { codeFamille: 'F01', famille: 'LP SALIM ELO 47CL', uniteVente: 20, rr1: 820, rc1: 1120, rt1: 285, tr1: 1405, vnet1: 80275, vvnet1: 569952.5, rr2: 710, rc2: 980, rt2: 210, tr2: 1190, vnet2: 77000, vvnet2: 539000.0 },
  { codeFamille: 'F02', famille: 'CENTRALE JIBI', uniteVente: 24, rr1: 120, rc1: 340, rt1: 167, tr1: 507, vnet1: 19473, vvnet1: 77892.0, rr2: 110, rc2: 290, rt2: 150, tr2: 440, vnet2: 17950, vvnet2: 71800.0 },
  { codeFamille: 'F03', famille: 'LAIT UHT SALIM', uniteVente: 12, rr1: 95, rc1: 180, rt1: 65, tr1: 245, vnet1: 15200, vvnet1: 136800.0, rr2: 80, rc2: 150, rt2: 50, tr2: 200, vnet2: 14100, vvnet2: 126900.0 },
  { codeFamille: 'F04', famille: 'JAMILA GRENADINE', uniteVente: 24, rr1: 1120, rc1: 1850, rt1: 617, tr1: 2467, vnet1: 228413, vvnet1: 685239.0, rr2: 980, rc2: 1620, rt2: 520, tr2: 2140, vnet2: 211900, vvnet2: 635700.0 },
  { codeFamille: 'F05', famille: 'DANONE ASSIL 110G', uniteVente: 24, rr1: 940, rc1: 2130, rt1: 616, tr1: 2746, vnet1: 134814, vvnet1: 404442.0, rr2: 820, rc2: 1910, rt2: 540, tr2: 2450, vnet2: 125730, vvnet2: 377190.0 },
  { codeFamille: 'F06', famille: 'DANONE ASSIRI', uniteVente: 20, rr1: 240, rc1: 780, rt1: 233, tr1: 1013, vnet1: 42247, vvnet1: 185886.8, rr2: 210, rc2: 650, rt2: 190, tr2: 840, vnet2: 37150, vvnet2: 163460.0 },
  { codeFamille: 'F07', famille: 'ASSIRI TETRA 440G', uniteVente: 12, rr1: 190, rc1: 640, rt1: 180, tr1: 820, vnet1: 38600, vvnet1: 154400.0, rr2: 170, rc2: 580, rt2: 150, tr2: 730, vnet2: 34200, vvnet2: 136800.0 },
  { codeFamille: 'F08', famille: 'DANUP BUBBLES & P\'TIT', uniteVente: 20, rr1: 198, rc1: 605, rt1: 168, tr1: 773, vnet1: 36879, vvnet1: 121203.0, rr2: 162, rc2: 505, rt2: 138, tr2: 643, vnet2: 33175, vvnet2: 108180.0 },
  { codeFamille: 'F09', famille: 'DANONE VELOUTE 110G', uniteVente: 24, rr1: 320, rc1: 750, rt1: 249, tr1: 999, vnet1: 45881, vvnet1: 137643.0, rr2: 280, rc2: 620, rt2: 210, tr2: 830, vnet2: 41890, vvnet2: 125670.0 },
  { codeFamille: 'F10', famille: 'DANETTE CHOCOLAT & FLAN', uniteVente: 24, rr1: 420, rc1: 1360, rt1: 416, tr1: 1776, vnet1: 63404, vvnet1: 190212.0, rr2: 350, rc2: 1140, rt2: 350, tr2: 1490, vnet2: 57060, vvnet2: 171180.0 },
  { codeFamille: 'F11', famille: 'ACTIVIA BRASSE & A BOIRE', uniteVente: 24, rr1: 180, rc1: 590, rt1: 195, tr1: 785, vnet1: 31477, vvnet1: 110169.5, rr2: 160, rc2: 510, rt2: 170, tr2: 680, vnet2: 29800, vvnet2: 104300.0 },
  { codeFamille: 'F12', famille: 'DANINO FRAISE & NATURE', uniteVente: 24, rr1: 350, rc1: 1100, rt1: 364, tr1: 1464, vnet1: 51107, vvnet1: 153321.0, rr2: 310, rc2: 950, rt2: 315, tr2: 1265, vnet2: 48200, vvnet2: 144600.0 },
  { codeFamille: 'F13', famille: 'JEBLI ORIGINAL 120G', uniteVente: 24, rr1: 85, rc1: 290, rt1: 108, tr1: 398, vnet1: 8617, vvnet1: 43085.0, rr2: 70, rc2: 240, rt2: 90, tr2: 330, vnet2: 8000, vvnet2: 40000.0 },
  { codeFamille: 'F14', famille: 'FROMAGE GERVAIS 80 GR', uniteVente: 24, rr1: 140, rc1: 420, rt1: 130, tr1: 550, vnet1: 21805, vvnet1: 87220.0, rr2: 120, rc2: 380, rt2: 110, tr2: 490, vnet2: 19900, vvnet2: 79600.0 },
  { codeFamille: 'F15', famille: 'CREMIO & CDL', uniteVente: 10, rr1: 12, rc1: 35, rt1: 10, tr1: 45, vnet1: 1680, vvnet1: 33600.0, rr2: 10, rc2: 30, rt2: 8, tr2: 38, vnet2: 1500, vvnet2: 30000.0 },
]

export interface F50ComparatifDesVentesAccessFormProps {
  initialDateP1Du?: string
  initialDateP1Au?: string
  initialDateP2Du?: string
  initialDateP2Au?: string
  onClose?: () => void
}

// Fonction de calcul de la différence de jours inclusive (DateFin - DateDebut + 1)
function calculateDaysInclusive(dDu: string, dAu: string): number {
  try {
    const p1 = dDu.split('/').map(Number)
    const p2 = dAu.split('/').map(Number)
    if (p1.length === 3 && p2.length === 3 && !isNaN(p1[0]) && !isNaN(p2[0])) {
      const dt1 = new Date(p1[2], p1[1] - 1, p1[0])
      const dt2 = new Date(p2[2], p2[1] - 1, p2[0])
      const diffTime = dt2.getTime() - dt1.getTime()
      const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1
      return diffDays > 0 ? diffDays : 1
    }
  } catch {}
  return 1
}

// Fonction retournant le nom exact de l'état Access (DocName) selon le code VBA Aperçu_Click
export function getAccessReportDocName(
  opt1: 'qte' | 'valeur' | 'rr' | 'rc' | 'rt' | 'jetes',
  opt2: 'article' | 'gamme'
): string {
  const isArticle = opt2 === 'article'
  switch (opt1) {
    case 'qte':
      return isArticle
        ? 'E50 Comparatif des ventes (Par Article En Qte)'
        : 'E50 Comparatif des ventes (Par Games En Qte)'
    case 'valeur':
      return isArticle
        ? 'E50 Comparatif des ventes (Par Article En Valeur)'
        : 'E50 Comparatif des ventes (Par Games En Valeur)'
    case 'rr':
      return isArticle
        ? 'E50 Comparatif des Rendus Recup (Par Article En Qte)'
        : 'E50 Comparatif des Rendus Recup (Par Games En Qte)'
    case 'rc':
      return isArticle
        ? 'E50 Comparatif des Rendus Commer (Par Article En Qte)'
        : 'E50 Comparatif des Rendus Commer (Par Games En Qte)'
    case 'rt':
      return isArticle
        ? 'E50 Comparatif des Rendus Tech (Par Article En Qte)'
        : 'E50 Comparatif des Rendus Tech (Par Games En Qte)'
    case 'jetes':
      return isArticle
        ? 'E50 Comparatif des Jetes (Par Article En Qte)'
        : 'E50 Comparatif des Jetés (Par Games En Qte)'
  }
}

export function F50ComparatifDesVentesAccessForm({
  initialDateP1Du = '01/11/2026',
  initialDateP1Au = '08/11/2026',
  initialDateP2Du = '01/11/2025',
  initialDateP2Au = '08/11/2025',
  onClose,
}: F50ComparatifDesVentesAccessFormProps) {
  // Paramètres [Formulaires]![F50 Comparatif Des Ventes]
  const [p1Du, setP1Du] = useState<string>(initialDateP1Du)
  const [p1Au, setP1Au] = useState<string>(initialDateP1Au)
  const [p2Du, setP2Du] = useState<string>(initialDateP2Du)
  const [p2Au, setP2Au] = useState<string>(initialDateP2Au)
  const [enMoyenneJournaliere, setEnMoyenneJournaliere] = useState<boolean>(false)
  const [mj1, setMj1] = useState<number>(1)
  const [mj2, setMj2] = useState<number>(1)

  // Options radio (par défaut Jetés et Par Article conformément à la capture)
  const [metricOption, setMetricOption] = useState<
    'qte' | 'valeur' | 'rr' | 'rc' | 'rt' | 'jetes'
  >('jetes')
  const [groupOption, setGroupOption] = useState<'article' | 'gamme'>('article')

  // Gestion des événements VBA: OPTMJ_Click & Date_BeforeUpdate
  const handleToggleOptmj = (checked: boolean) => {
    setEnMoyenneJournaliere(checked)
    if (!checked) {
      setMj1(1)
      setMj2(1)
    } else {
      setMj1(calculateDaysInclusive(p1Du, p1Au))
      setMj2(calculateDaysInclusive(p2Du, p2Au))
    }
  }

  const handleP1DuChange = (val: string) => {
    setP1Du(val)
    if (enMoyenneJournaliere) {
      setMj1(calculateDaysInclusive(val, p1Au))
    }
  }

  const handleP1AuChange = (val: string) => {
    setP1Au(val)
    if (enMoyenneJournaliere) {
      setMj1(calculateDaysInclusive(p1Du, val))
    }
  }

  const handleP2DuChange = (val: string) => {
    setP2Du(val)
    if (enMoyenneJournaliere) {
      setMj2(calculateDaysInclusive(val, p2Au))
    }
  }

  const handleP2AuChange = (val: string) => {
    setP2Au(val)
    if (enMoyenneJournaliere) {
      setMj2(calculateDaysInclusive(p2Du, val))
    }
  }

  // Vue active : 'dialog' | 'global_report' | 'detail_report' | 'objectif_report'
  const [viewMode, setViewMode] = useState<
    'dialog' | 'global_report' | 'detail_report' | 'objectif_report'
  >('dialog')
  const [globalViewSubMode, setGlobalViewSubMode] = useState<'a4_print' | 'multi_metric'>('a4_print')
    const [sqlModalTab, setSqlModalTab] = useState<
    'vba' | 'p1' | 'p2' | 'article' | 'gamme' | 'r52_p1' | 'r52_p2' | 'r52_reel' | 'objectif'
  >('vba')
  const [showObjectifPrompt, setShowObjectifPrompt] = useState<boolean>(false)
  const [enteredObjectif, setEnteredObjectif] = useState<number>(10)
  const [tempObjectifInput, setTempObjectifInput] = useState<string>('10')
  const [searchTerm, setSearchTerm] = useState<string>('')

  // Données Global Tournées filtrées
  const filteredTournees = useMemo(() => {
    let list = [...SEED_COMPARATIF_TOURNEES_F50]
    if (searchTerm) {
      const q = searchTerm.toLowerCase()
      list = list.filter((r) => r.codeTournee.toLowerCase().includes(q))
    }
    return list
  }, [searchTerm])

  // Totaux Global Tournées
  const totalTournees = useMemo(() => {
    const p1 = filteredTournees.reduce((acc, r) => acc + r.periode1, 0)
    const p2 = filteredTournees.reduce((acc, r) => acc + r.periode2, 0)
    const ec = p1 - p2
    const evo = p2 !== 0 ? (ec / p2) * 100 : 0
    return { p1, p2, ec, evo }
  }, [filteredTournees])

  // Données détaillées avec diviseur MJ1 / MJ2
  const computedArticles = useMemo(() => {
    const div1 = enMoyenneJournaliere && mj1 > 0 ? mj1 : 1
    const div2 = enMoyenneJournaliere && mj2 > 0 ? mj2 : 1

    return SEED_COMPARATIF_ARTICLES_F50.map((art) => {
      const p1Val =
        metricOption === 'qte'
          ? art.vnet1 / div1
          : metricOption === 'valeur'
          ? art.vvnet1 / div1
          : metricOption === 'rr'
          ? art.rr1 / div1
          : metricOption === 'rc'
          ? art.rc1 / div1
          : metricOption === 'rt'
          ? art.rt1 / div1
          : (art.rc1 + art.rt1) / div1

      const p2Val =
        metricOption === 'qte'
          ? art.vnet2 / div2
          : metricOption === 'valeur'
          ? art.vvnet2 / div2
          : metricOption === 'rr'
          ? art.rr2 / div2
          : metricOption === 'rc'
          ? art.rc2 / div2
          : metricOption === 'rt'
          ? art.rt2 / div2
          : (art.rc2 + art.rt2) / div2

      const ecart = p1Val - p2Val
      const evolution = p2Val !== 0 ? (ecart / p2Val) * 100 : 0

      return {
        ...art,
        p1Val,
        p2Val,
        ecart,
        evolution,
      }
    })
  }, [metricOption, enMoyenneJournaliere, mj1, mj2])

  // Données détaillées par Famille / Gamme (selon requête SQL Par Gamme)
  const computedFamilles = useMemo(() => {
    const div1 = enMoyenneJournaliere && mj1 > 0 ? mj1 : 1
    const div2 = enMoyenneJournaliere && mj2 > 0 ? mj2 : 1

    return SEED_COMPARATIF_FAMILLES_F50.map((fam) => {
      // Pour les quantités, on divise par UniteVente conformément au SQL: Sum(Vnet/[UniteVente]/MJ)
      const uV = fam.uniteVente > 0 ? fam.uniteVente : 1
      const p1Val =
        metricOption === 'qte'
          ? (fam.vnet1 / uV) / div1
          : metricOption === 'valeur'
          ? fam.vvnet1 / div1
          : metricOption === 'rr'
          ? (fam.rr1 / uV) / div1
          : metricOption === 'rc'
          ? (fam.rc1 / uV) / div1
          : metricOption === 'rt'
          ? (fam.rt1 / uV) / div1
          : ((fam.rc1 + fam.rt1) / uV) / div1

      const p2Val =
        metricOption === 'qte'
          ? (fam.vnet2 / uV) / div2
          : metricOption === 'valeur'
          ? fam.vvnet2 / div2
          : metricOption === 'rr'
          ? (fam.rr2 / uV) / div2
          : metricOption === 'rc'
          ? (fam.rc2 / uV) / div2
          : metricOption === 'rt'
          ? (fam.rt2 / uV) / div2
          : ((fam.rc2 + fam.rt2) / uV) / div2

      const ecart = p1Val - p2Val
      const evolution = p2Val !== 0 ? (ecart / p2Val) * 100 : 0

      return {
        ...fam,
        p1Val,
        p2Val,
        ecart,
        evolution,
      }
    })
  }, [metricOption, enMoyenneJournaliere, mj1, mj2])

  // Totaux pour la vue détaillée (Articles ou Familles)
  const totalDetailed = useMemo(() => {
    const list = groupOption === 'article' ? computedArticles : computedFamilles
    const p1 = list.reduce((acc, r) => acc + r.p1Val, 0)
    const p2 = list.reduce((acc, r) => acc + r.p2Val, 0)
    const ec = p1 - p2
    const evo = p2 !== 0 ? (ec / p2) * 100 : 0
    return { p1, p2, ec, evo }
  }, [groupOption, computedArticles, computedFamilles])

  // Formatage nombres
  const formatVal = (val: number) => {
    return val.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }

  // Export Excel Global
  const handleExportExcelGlobal = () => {
    if (globalViewSubMode === 'multi_metric') {
      const rows = filteredR52Reel.map((r) => ({
        Type: r.typeTrn,
        Groupe: r.groupe,
        Secteur: r.codeSecteur,
        Agence: r.codeTournee,
        'Période 2 (DH)': r.vvnet2,
        'Période 1 (DH)': r.vvnet1,
        'Écart (DH)': r.ecrt,
        'Évolution (%)': r.evo.toFixed(2),
        'Vnet 2 (Qte)': r.vnet2,
        'Vnet 1 (Qte)': r.vnet1,
        'R.Récup 2': r.rr2,
        'R.Récup 1': r.rr1,
        'R.Commer 2': r.rc2,
        'R.Commer 1': r.rc1,
        'R.Tech 2': r.rt2,
        'R.Tech 1': r.rt1,
      }))

      rows.push({
        Type: 'TOTAL',
        Groupe: '',
        Secteur: '',
        Agence: 'TOTAL GÉNÉRAL',
        'Période 2 (DH)': totalR52Reel.totVV2,
        'Période 1 (DH)': totalR52Reel.totVV1,
        'Écart (DH)': totalR52Reel.totEc,
        'Évolution (%)': totalR52Reel.totEvo.toFixed(2),
        'Vnet 2 (Qte)': totalR52Reel.totV2,
        'Vnet 1 (Qte)': totalR52Reel.totV1,
        'R.Récup 2': 0,
        'R.Récup 1': 0,
        'R.Commer 2': 0,
        'R.Commer 1': 0,
        'R.Tech 2': 0,
        'R.Tech 1': 0,
      })

      const ws = XLSX.utils.json_to_sheet(rows)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'R52_Comparatif_Detail')
      XLSX.writeFile(
        wb,
        `F50_Comparatif_R52_Detail_${p1Du.replace(/\//g, '-')}_vs_${p2Du.replace(/\//g, '-')}.xlsx`
      )
      toast.success('Rapport R52 Détaillé exporté sous Excel avec succès !')
      return
    }

    const rows = filteredTournees.map((r) => ({
      'Code Agence': r.codeTournee,
      'Période 1 (DH)': r.periode1,
      'Période 2 (DH)': r.periode2,
      'Écart (DH)': r.ecart,
      'Évolution (%)': r.evolution.toFixed(2),
    }))

    rows.push({
      'Code Agence': 'TOTAL',
      'Période 1 (DH)': totalTournees.p1,
      'Période 2 (DH)': totalTournees.p2,
      'Écart (DH)': totalTournees.ec,
      'Évolution (%)': totalTournees.evo.toFixed(2),
    })

    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Comparatif_Global_Agences')
    XLSX.writeFile(
      wb,
      `F50_Comparatif_Ventes_Global_${p1Du.replace(/\//g, '-')}_vs_${p2Du.replace(/\//g, '-')}.xlsx`
    )
    toast.success('Comparatif Global exporté sous Excel avec succès !')
  }

  // Calculs selon la requête Objectif vs Période 2 :
  // ([entré svp l'objectif] + 100) / 100 AS objectif
  // VVnet1 = vvnet2 * objectif, ecrt = VVnet1 - VVnet2, evo = (ecrt / VVnet2) * 100
  const computedObjectifs = useMemo(() => {
    const objFactor = (enteredObjectif + 100) / 100
    const div2 = enMoyenneJournaliere && mj2 > 0 ? mj2 : 1

    return SEED_OBJECTIFS_TOURNEES_F50.map((trn) => {
      const v2 = trn.vvnet2 / div2
      const q2 = trn.vnet2 / div2
      const v1 = v2 * objFactor
      const q1 = q2 * objFactor
      const ecrt = v1 - v2
      const evo = v2 !== 0 ? (ecrt / v2) * 100 : 0

      return {
        ...trn,
        v2,
        q2,
        v1,
        q1,
        ecrt,
        evo,
        objFactor,
      }
    })
  }, [enteredObjectif, enMoyenneJournaliere, mj2])

  const totalObjectif = useMemo(() => {
    const totV2 = computedObjectifs.reduce((acc, r) => acc + r.v2, 0)
    const totV1 = computedObjectifs.reduce((acc, r) => acc + r.v1, 0)
    const totEc = totV1 - totV2
    const totEvo = totV2 !== 0 ? (totEc / totV2) * 100 : 0
    return { totV2, totV1, totEc, totEvo }
  }, [computedObjectifs])

  // ==========================================================================
  // CALCULS SELON LA REQUÊTE R52 RÉEL P1 VS P2 ([R52 P2] x [T05] LEFT JOIN [R52 P1])
  // ==========================================================================
  const computedR52Reel = useMemo(() => {
    const div1 = enMoyenneJournaliere && mj1 > 0 ? mj1 : 1
    const div2 = enMoyenneJournaliere && mj2 > 0 ? mj2 : 1

    return SEED_OBJECTIFS_TOURNEES_F50.map((trn) => {
      const match = SEED_COMPARATIF_TOURNEES_F50.find(
        (r) => r.codeTournee.trim().toLowerCase() === trn.codeTournee.trim().toLowerCase()
      )
      const rawVVnet1 = match ? match.periode1 : trn.vvnet2 * 1.1115
      const rawVVnet2 = trn.vvnet2
      const rawVnet1 = match ? Math.round(match.periode1 / 4.45) : Math.round(trn.vnet2 * 1.1)
      const rawVnet2 = trn.vnet2

      const vvnet1 = rawVVnet1 / div1
      const vvnet2 = rawVVnet2 / div2
      const vnet1 = rawVnet1 / div1
      const vnet2 = rawVnet2 / div2

      const rr1 = (trn.rr2 * (rawVVnet1 / rawVVnet2)) / div1
      const rr2 = trn.rr2 / div2
      const rc1 = (trn.rc2 * (rawVVnet1 / rawVVnet2)) / div1
      const rc2 = trn.rc2 // Dans Access: Sum([R52 P2]!RC) sans diviseur MJ2
      const rt1 = (trn.rt2 * (rawVVnet1 / rawVVnet2)) / div1
      const rt2 = trn.rt2 / div2
      const tr1 = rc1 + rt1
      const tr2 = trn.tr2 / div2

      const ecrt = vvnet1 - vvnet2
      const evo = vvnet2 !== 0 ? (ecrt / vvnet2) * 100 : 0

      return {
        ...trn,
        vvnet1,
        vvnet2,
        vnet1,
        vnet2,
        rr1,
        rr2,
        rc1,
        rc2,
        rt1,
        rt2,
        tr1,
        tr2,
        ecrt,
        evo,
      }
    })
  }, [enMoyenneJournaliere, mj1, mj2])

  const totalR52Reel = useMemo(() => {
    const totVV1 = computedR52Reel.reduce((acc, r) => acc + r.vvnet1, 0)
    const totVV2 = computedR52Reel.reduce((acc, r) => acc + r.vvnet2, 0)
    const totV1 = computedR52Reel.reduce((acc, r) => acc + r.vnet1, 0)
    const totV2 = computedR52Reel.reduce((acc, r) => acc + r.vnet2, 0)
    const totEc = totVV1 - totVV2
    const totEvo = totVV2 !== 0 ? (totEc / totVV2) * 100 : 0
    return { totVV1, totVV2, totV1, totV2, totEc, totEvo }
  }, [computedR52Reel])

  const filteredR52Reel = (() => {
    const q = searchTerm.toLowerCase()
    return computedR52Reel.filter(
      (r) =>
        !searchTerm ||
        r.codeTournee.toLowerCase().includes(q) ||
        r.codeSecteur.toLowerCase().includes(q) ||
        r.groupe.toLowerCase().includes(q)
    )
  })()

  const handleExportExcelObjectif = () => {
    const rows = computedObjectifs.map((r) => ({
      Type: r.typeTrn,
      Groupe: r.groupe,
      Secteur: r.codeSecteur,
      Agence: r.codeTournee,
      'Référence P2 (DH)': r.v2,
      [`Objectif P1 (+${enteredObjectif}%)`]: r.v1,
      'Écart Cible (DH)': r.ecrt,
      'Évolution Cible (%)': r.evo.toFixed(2),
    }))

    rows.push({
      Type: 'TOTAL',
      Groupe: '',
      Secteur: '',
      Agence: 'TOTAL GÉNÉRAL',
      'Référence P2 (DH)': totalObjectif.totV2,
      [`Objectif P1 (+${enteredObjectif}%)`]: totalObjectif.totV1,
      'Écart Cible (DH)': totalObjectif.totEc,
      'Évolution Cible (%)': totalObjectif.totEvo.toFixed(2),
    })

    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, `Objectif_${enteredObjectif}pct`)
    XLSX.writeFile(
      wb,
      `F50_Comparatif_Objectif_${enteredObjectif}pct_${p2Du.replace(/\//g, '-')}.xlsx`
    )
    toast.success('Rapport Objectifs exporté sous Excel avec succès !')
  }

  return (
    <div className="flex-1 flex flex-col bg-[#c0c0c0] font-sans select-none min-h-[640px]">
      {/* ======================================================================================== */}
      {/* VUE 1 : DIALOGUE OFFICIEL MS ACCESS [F50 Comparatif Des Ventes] (Capture 1)                */}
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

            {/* Bannière bleu royal MS Access : Comparatif Des Ventes (Capture 1) */}
            <div className="bg-[#2962ff] text-white px-4 py-2.5 border-b-2 border-[#000080]">
              <h1
                className="text-2xl font-bold tracking-tight text-white drop-shadow-[2px_2px_0px_rgba(0,0,0,1)] text-center"
                style={{ fontFamily: 'Arial, sans-serif' }}
              >
                Comparatif Des Ventes
              </h1>
            </div>

            {/* Corps du dialogue */}
            <div className="p-5 bg-[#ece9d8] flex justify-between gap-4">
              {/* Colonne Principale de gauche */}
              <div className="flex-1 space-y-3">
                {/* Période 1 */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-[#800000] w-20">Période 1:</span>
                    <span className="font-bold text-xs text-[#800000] w-7">Du:</span>
                    <input
                      type="text"
                      value={p1Du}
                      onChange={(e) => handleP1DuChange(e.target.value)}
                      className="w-28 px-1.5 py-0.5 text-xs font-bold text-black text-center"
                      style={accessSunkenBoxStyle}
                    />
                  </div>
                  <div className="flex items-center gap-2 pl-20">
                    <span className="font-bold text-xs text-[#800000] w-7">Au:</span>
                    <input
                      type="text"
                      value={p1Au}
                      onChange={(e) => handleP1AuChange(e.target.value)}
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
                      value={p2Du}
                      onChange={(e) => handleP2DuChange(e.target.value)}
                      className="w-28 px-1.5 py-0.5 text-xs font-bold text-black text-center"
                      style={accessSunkenBoxStyle}
                    />
                  </div>
                  <div className="flex items-center gap-2 pl-20">
                    <span className="font-bold text-xs text-[#800000] w-7">Au:</span>
                    <input
                      type="text"
                      value={p2Au}
                      onChange={(e) => handleP2AuChange(e.target.value)}
                      className="w-28 px-1.5 py-0.5 text-xs font-bold text-black text-center"
                      style={accessSunkenBoxStyle}
                    />
                  </div>
                </div>

                {/* En Moyenne Journalière */}
                <div className="pt-2 flex items-center gap-3">
                  <span className="font-bold text-xs text-[#d35400]">En Moyenne Journaliére:</span>
                  <input
                    type="checkbox"
                    checked={enMoyenneJournaliere}
                    onChange={(e) => handleToggleOptmj(e.target.checked)}
                    className="w-4 h-4 cursor-pointer accent-[#d35400]"
                  />
                </div>

                {/* Cadres d'options (Groupes Radio) + Diviseurs MJ1 & MJ2 */}
                <div className="flex gap-2 pt-2">
                  {/* Cadre Option 1 : Type de Métrique (OPt1 = 1..6) */}
                  <div className="flex-1 border border-[#808080] p-2 bg-[#ece9d8] relative pt-3">
                    <span className="absolute -top-2.5 left-2 bg-[#ece9d8] px-1 text-[11px] font-bold text-black">
                      Option
                    </span>
                    <div className="space-y-1.5 text-xs">
                      <label className="flex items-center gap-2 cursor-pointer font-bold">
                        <input
                          type="radio"
                          name="metricOption"
                          value="qte"
                          checked={metricOption === 'qte'}
                          onChange={() => setMetricOption('qte')}
                          className="w-3.5 h-3.5 cursor-pointer"
                        />
                        <span>Vente En Quantite</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer font-bold">
                        <input
                          type="radio"
                          name="metricOption"
                          value="valeur"
                          checked={metricOption === 'valeur'}
                          onChange={() => setMetricOption('valeur')}
                          className="w-3.5 h-3.5 cursor-pointer"
                        />
                        <span>Vente En Valeur</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="metricOption"
                          value="rr"
                          checked={metricOption === 'rr'}
                          onChange={() => setMetricOption('rr')}
                          className="w-3.5 h-3.5 cursor-pointer"
                        />
                        <span>Rendus Récup.</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="metricOption"
                          value="rc"
                          checked={metricOption === 'rc'}
                          onChange={() => setMetricOption('rc')}
                          className="w-3.5 h-3.5 cursor-pointer"
                        />
                        <span>Rendus Commer.</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="metricOption"
                          value="rt"
                          checked={metricOption === 'rt'}
                          onChange={() => setMetricOption('rt')}
                          className="w-3.5 h-3.5 cursor-pointer"
                        />
                        <span>Rendus Technique</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer font-bold text-blue-900">
                        <input
                          type="radio"
                          name="metricOption"
                          value="jetes"
                          checked={metricOption === 'jetes'}
                          onChange={() => setMetricOption('jetes')}
                          className="w-3.5 h-3.5 cursor-pointer"
                        />
                        <span>Jetés (RC+RT)</span>
                      </label>
                    </div>
                  </div>

                  {/* Cadre Option 2 : Regroupement (OPt2 = 1..2) + Diviseurs MJ1 & MJ2 */}
                  <div className="flex flex-col gap-3">
                    <div className="w-36 border border-[#808080] p-2 bg-[#ece9d8] relative pt-3 self-start">
                      <span className="absolute -top-2.5 left-2 bg-[#ece9d8] px-1 text-[11px] font-bold text-black">
                        Option
                      </span>
                      <div className="space-y-2 text-xs">
                        <label className="flex items-center gap-2 cursor-pointer font-bold">
                          <input
                            type="radio"
                            name="groupOption"
                            value="article"
                            checked={groupOption === 'article'}
                            onChange={() => setGroupOption('article')}
                            className="w-3.5 h-3.5 cursor-pointer"
                          />
                          <span>Par Article</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer font-bold">
                          <input
                            type="radio"
                            name="groupOption"
                            value="gamme"
                            checked={groupOption === 'gamme'}
                            onChange={() => setGroupOption('gamme')}
                            className="w-3.5 h-3.5 cursor-pointer"
                          />
                          <span>Par Gamme</span>
                        </label>
                      </div>
                    </div>

                    {/* Champs MJ1 et MJ2 situés sous le cadre Option 2 conformément à la capture */}
                    <div className="flex flex-col items-end gap-1.5 pr-2">
                      <input
                        type="text"
                        value={mj1}
                        onChange={(e) => setMj1(Math.max(1, Number(e.target.value) || 1))}
                        className="w-20 px-1.5 py-0.5 text-xs font-bold text-black text-center"
                        style={accessSunkenBoxStyle}
                        title="Diviseur MJ1 (Période 1)"
                      />
                      <input
                        type="text"
                        value={mj2}
                        onChange={(e) => setMj2(Math.max(1, Number(e.target.value) || 1))}
                        className="w-20 px-1.5 py-0.5 text-xs font-bold text-black text-center"
                        style={accessSunkenBoxStyle}
                        title="Diviseur MJ2 (Période 2)"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Colonne des boutons d'action à droite (Capture 1) */}
              <div className="w-24 flex flex-col gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setViewMode('global_report')}
                  className="w-full py-1.5 font-bold text-xs text-black cursor-pointer shadow-xs active:translate-y-px"
                  style={accessRaisedBtnStyle}
                  title="Ouvrir le Comparatif des ventes Global (Par Agence En Valeur)"
                >
                  Global
                </button>

                <button
                  type="button"
                  onClick={() => setShowObjectifPrompt(true)}
                  className="w-full py-1.5 font-bold text-xs text-black cursor-pointer shadow-xs active:translate-y-px"
                  style={accessRaisedBtnStyle}
                  title="Comparatif des ventes vs Objectifs (entré svp l'objectif)"
                >
                  Objectif
                </button>

                <button
                  type="button"
                  onClick={() => setViewMode('detail_report')}
                  className="w-full py-1.5 px-2 font-bold text-xs text-black cursor-pointer shadow-xs active:translate-y-px flex items-center justify-center gap-1.5 whitespace-nowrap"
                  style={accessRaisedBtnStyle}
                  title="Imprimer le rapport selon l'option choisie"
                >
                  <Printer className="w-4 h-4 text-black shrink-0" />
                  <span>Imprimer</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-1.5 font-bold text-xs text-black cursor-pointer shadow-xs active:translate-y-px mt-2"
                  style={accessRaisedBtnStyle}
                >
                  Fermer
                </button>


              </div>
            </div>
          </div>
        </div>
      ) : viewMode === 'global_report' ? (
        /* ======================================================================================== */
        /* VUE 2 : RAPPORT OFFICIEL MS ACCESS (Capture 2)                                            */
        /* Comparatif des ventes (Par Tournée En Valeur)                                            */
        /* ======================================================================================== */
        <div className="flex-1 flex flex-col bg-white overflow-hidden">
          {/* Barre d'outils Access Report Preview */}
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
                onClick={handleExportExcelGlobal}
                className="px-3 py-1 font-bold text-xs flex items-center gap-1 cursor-pointer text-emerald-800"
                style={accessRaisedBtnStyle}
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Export Excel</span>
              </button>



              {/* Sub-mode toggle */}
              <div className="flex items-center border border-gray-400 bg-white p-0.5 shadow-2xs ml-1">
                <button
                  type="button"
                  onClick={() => setGlobalViewSubMode('a4_print')}
                  className={`px-2 py-0.5 text-xs font-bold cursor-pointer ${
                    globalViewSubMode === 'a4_print'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                  title="Afficher la vue officielle A4 (31 agences)"
                >
                  Vue Officielle A4
                </button>
                <button
                  type="button"
                  onClick={() => setGlobalViewSubMode('multi_metric')}
                  className={`px-2 py-0.5 text-xs font-bold cursor-pointer ${
                    globalViewSubMode === 'multi_metric'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                  title="Afficher la vue complète de la requête R52 (Secteurs, Groupes, P1 vs P2)"
                >
                  Détail R52 (Secteur/Groupe)
                </button>
              </div>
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
                placeholder="Rechercher agence..."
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

          {/* Canvas d'impression A4 */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-8 flex justify-center bg-[#808080]">
            <div
              className="w-full max-w-4xl bg-white p-6 sm:p-8 shadow-2xl min-h-[900px] text-black"
              style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
            >
              {/* En-tête officiel du rapport Danone (Capture 2) */}
              <div className="mb-4">
                <div className="text-left font-bold text-sm text-black">
                  Dépositaire Danone Nador
                </div>
                <div className="text-center font-bold text-lg text-[#006666] tracking-wide my-1">
                  {globalViewSubMode === 'multi_metric'
                    ? 'Comparatif des ventes trn (R52 - Par Secteur, Type et Groupe)'
                    : 'Comparatif des ventes (Par Agence En Valeur)'}
                </div>

                {/* Sous-en-tête Période 1 & Période 2 */}
                <div className="flex justify-between items-center text-xs font-bold text-black mt-2 px-1">
                  <div className="flex items-center gap-4">
                    <span className="w-20">Période 1</span>
                    <span>Du {p1Du}</span>
                    <span>Au {p1Au}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="w-20">Période 2</span>
                    <span>Du {p2Du}</span>
                    <span>Au {p2Au}</span>
                  </div>
                </div>
              </div>

              {globalViewSubMode === 'a4_print' ? (
                /* Table des 31 Tournées (Capture 2) */
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-[11px] font-sans">
                    <thead>
                      <tr className="border-t-2 border-b-2 border-dashed border-black font-bold">
                        <th className="py-1 px-1.5 text-left w-64">Code Agence:</th>
                        <th className="py-1 px-1.5 text-right w-28">Période 1</th>
                        <th className="py-1 px-1.5 text-right w-28">Période 2</th>
                        <th className="py-1 px-1.5 text-right w-28">Ecart</th>
                        <th className="py-1 px-1.5 text-right w-24">Evolution</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTournees.map((row) => {
                        const isNegative = row.ecart < 0
                        return (
                          <tr key={row.codeTournee} className="border-b border-gray-200 hover:bg-yellow-50">
                            {/* CodeTournee dans cadre sunken Access */}
                            <td className="py-0.5 px-1 font-semibold">
                              <div className="border border-gray-400 bg-white px-1.5 py-0.5 text-black truncate">
                                {row.codeTournee}
                              </div>
                            </td>

                            {/* Période 1 */}
                            <td className="py-0.5 px-1 text-right font-mono">
                              <div className="border border-gray-400 bg-white px-1.5 py-0.5 text-black">
                                {formatVal(row.periode1)}
                              </div>
                            </td>

                            {/* Période 2 */}
                            <td className="py-0.5 px-1 text-right font-mono">
                              <div className="border border-gray-400 bg-white px-1.5 py-0.5 text-black">
                                {formatVal(row.periode2)}
                              </div>
                            </td>

                            {/* Écart (rouge si négatif) */}
                            <td className="py-0.5 px-1 text-right font-mono">
                              <div
                                className={`border border-gray-400 px-1.5 py-0.5 ${
                                  isNegative
                                    ? 'bg-[#ffebee] text-red-700 font-bold'
                                    : 'bg-white text-black'
                                }`}
                              >
                                {formatVal(row.ecart)}
                              </div>
                            </td>

                            {/* Évolution (%) */}
                            <td className="py-0.5 px-1 text-right font-mono">
                              <div
                                className={`border border-gray-400 px-1.5 py-0.5 ${
                                  isNegative
                                    ? 'bg-[#ffebee] text-red-700 font-bold'
                                    : 'bg-white text-black'
                                }`}
                              >
                                {row.evolution.toFixed(2)}
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                    {/* Total officiel (Capture 2 : 4 788 178,25 | 4 307 901,48 | 480 276,78 | 11,15) */}
                    <tfoot>
                      <tr className="border-t-2 border-b-2 border-dashed border-black font-bold text-xs">
                        <td className="py-1 px-1.5 text-right pr-4 font-bold">
                          <span className="border border-black px-3 py-0.5">Total</span>
                        </td>
                        <td className="py-1 px-1 text-right font-mono font-bold">
                          <div className="border-2 border-black bg-white px-1.5 py-0.5 text-black">
                            {formatVal(totalTournees.p1)}
                          </div>
                        </td>
                        <td className="py-1 px-1 text-right font-mono font-bold">
                          <div className="border-2 border-black bg-white px-1.5 py-0.5 text-black">
                            {formatVal(totalTournees.p2)}
                          </div>
                        </td>
                        <td className="py-1 px-1 text-right font-mono font-bold">
                          <div className="border-2 border-black bg-white px-1.5 py-0.5 text-black">
                            {formatVal(totalTournees.ec)}
                          </div>
                        </td>
                        <td className="py-1 px-1 text-right font-mono font-bold">
                          <div className="border-2 border-black bg-white px-1.5 py-0.5 text-black">
                            {totalTournees.evo.toFixed(2)}
                          </div>
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              ) : (
                /* Table R52 Réel Groupée par TypeTrn et GROUPE (Requête R52 fournie) */
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-[11px] font-sans">
                    <thead>
                      <tr className="border-t-2 border-b-2 border-dashed border-black font-bold bg-slate-50">
                        <th className="py-1 px-1 text-center w-12">Sec</th>
                        <th className="py-1 px-1 text-center w-14">Type</th>
                        <th className="py-1 px-1 text-center w-14">Groupe</th>
                        <th className="py-1 px-1.5 text-left w-52">Code Agence</th>
                        <th className="py-1 px-1 text-right w-24">Période 2 (DH)</th>
                        <th className="py-1 px-1 text-right w-24">Période 1 (DH)</th>
                        <th className="py-1 px-1 text-right w-24">Écart (DH)</th>
                        <th className="py-1 px-1 text-right w-20">Évol. (%)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredR52Reel.map((row) => {
                        const isNegative = row.ecrt < 0
                        return (
                          <tr key={row.codeTournee} className="border-b border-gray-200 hover:bg-yellow-50">
                            <td className="py-0.5 px-1 text-center font-mono font-bold text-slate-700">
                              {row.codeSecteur}
                            </td>
                            <td className="py-0.5 px-1 text-center font-bold">
                              <span
                                className={`px-1 py-0.5 text-[10px] rounded-xs ${
                                  row.typeTrn === 'D'
                                    ? 'bg-blue-100 text-blue-800'
                                    : 'bg-purple-100 text-purple-800'
                                }`}
                              >
                                {row.typeTrn === 'D' ? 'Détail' : 'Grossiste'}
                              </span>
                            </td>
                            <td className="py-0.5 px-1 text-center font-mono text-slate-600">
                              {row.groupe}
                            </td>
                            <td className="py-0.5 px-1 font-semibold">
                              <div className="border border-gray-400 bg-white px-1.5 py-0.5 text-black truncate">
                                {row.codeTournee}
                              </div>
                            </td>
                            <td className="py-0.5 px-1 text-right font-mono">
                              <div className="border border-gray-400 bg-white px-1.5 py-0.5 text-black">
                                {formatVal(row.vvnet2)}
                              </div>
                            </td>
                            <td className="py-0.5 px-1 text-right font-mono">
                              <div className="border border-gray-400 bg-white px-1.5 py-0.5 text-black">
                                {formatVal(row.vvnet1)}
                              </div>
                            </td>
                            <td className="py-0.5 px-1 text-right font-mono">
                              <div
                                className={`border border-gray-400 px-1.5 py-0.5 ${
                                  isNegative
                                    ? 'bg-[#ffebee] text-red-700 font-bold'
                                    : 'bg-white text-black'
                                }`}
                              >
                                {formatVal(row.ecrt)}
                              </div>
                            </td>
                            <td className="py-0.5 px-1 text-right font-mono">
                              <div
                                className={`border border-gray-400 px-1.5 py-0.5 ${
                                  isNegative
                                    ? 'bg-[#ffebee] text-red-700 font-bold'
                                    : 'bg-white text-black'
                                }`}
                              >
                                {row.evo.toFixed(2)}%
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-b-2 border-dashed border-black font-bold text-xs bg-slate-50">
                        <td colSpan={4} className="py-1 px-1.5 text-right pr-4 font-bold">
                          <span className="border border-black px-3 py-0.5">Total R52 Réel</span>
                        </td>
                        <td className="py-1 px-1 text-right font-mono font-bold">
                          <div className="border-2 border-black bg-white px-1.5 py-0.5 text-black">
                            {formatVal(totalR52Reel.totVV2)}
                          </div>
                        </td>
                        <td className="py-1 px-1 text-right font-mono font-bold">
                          <div className="border-2 border-black bg-white px-1.5 py-0.5 text-black">
                            {formatVal(totalR52Reel.totVV1)}
                          </div>
                        </td>
                        <td className="py-1 px-1 text-right font-mono font-bold">
                          <div className="border-2 border-black bg-white px-1.5 py-0.5 text-black">
                            {formatVal(totalR52Reel.totEc)}
                          </div>
                        </td>
                        <td className="py-1 px-1 text-right font-mono font-bold">
                          <div className="border-2 border-black bg-white px-1.5 py-0.5 text-black">
                            {totalR52Reel.totEvo.toFixed(2)}%
                          </div>
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : viewMode === 'objectif_report' ? (
        /* ======================================================================================== */
        /* VUE 4 : RAPPORT OBJECTIF VS PÉRIODE 2 ([R52] x [T05 Tournées])                           */
        /* Correspondant à la requête Objectif fournie par l'utilisateur                            */
        /* ======================================================================================== */
        <div className="flex-1 flex flex-col bg-white overflow-hidden">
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
                onClick={() => setShowObjectifPrompt(true)}
                className="px-3 py-1 font-bold text-xs flex items-center gap-1 cursor-pointer bg-amber-50 text-amber-900 border border-amber-300"
                style={accessRaisedBtnStyle}
              >
                <span>Changer l'Objectif ({enteredObjectif > 0 ? `+${enteredObjectif}%` : `${enteredObjectif}%`})</span>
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
                onClick={handleExportExcelObjectif}
                className="px-3 py-1 font-bold text-xs flex items-center gap-1 cursor-pointer text-emerald-800"
                style={accessRaisedBtnStyle}
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Export Excel</span>
              </button>


            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-amber-900 bg-amber-100 px-2 py-0.5 border border-amber-300">
                Objectif fixé : {enteredObjectif > 0 ? `+${enteredObjectif}%` : `${enteredObjectif}%`} (Facteur : {((enteredObjectif + 100) / 100).toFixed(2)})
              </span>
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

          <div className="flex-1 overflow-y-auto p-4 sm:p-8 flex justify-center bg-[#808080]">
            <div
              className="w-full max-w-5xl bg-white p-6 sm:p-8 shadow-2xl min-h-[900px] text-black"
              style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
            >
              <div className="mb-4">
                <div className="text-left font-bold text-sm text-black">Dépositaire Danone Nador</div>
                <div className="text-center font-bold text-lg text-[#b85d19] tracking-wide my-1 uppercase">
                  Comparatif des Ventes par Agence vs Objectif (+{enteredObjectif}%)
                </div>
                <div className="flex justify-between items-center text-xs font-bold text-black mt-2 px-1">
                  <span>Base Référence P2 : Du {p2Du} Au {p2Au}</span>
                  <span className="text-blue-900">Filtre : HAVING [CodeSecteur] &lt;&gt; 'N09'</span>
                  <span>Cible P1 (Objectif) : Du {p1Du} Au {p1Au}</span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-t-2 border-b-2 border-dashed border-black font-bold">
                      <th className="py-1 px-1.5 text-center w-12">Type</th>
                      <th className="py-1 px-1.5 text-left w-16">Groupe</th>
                      <th className="py-1 px-1.5 text-center w-16">Secteur</th>
                      <th className="py-1 px-1.5 text-left">Code Agence</th>
                      <th className="py-1 px-1.5 text-right w-28">Référence P2</th>
                      <th className="py-1 px-1.5 text-right w-28">Objectif P1</th>
                      <th className="py-1 px-1.5 text-right w-28">Écart Cible</th>
                      <th className="py-1 px-1.5 text-right w-20">Évol Cible</th>
                    </tr>
                  </thead>
                  <tbody>
                    {computedObjectifs.map((row) => (
                      <tr key={row.codeTournee} className="border-b border-gray-200 hover:bg-yellow-50">
                        <td className="py-0.5 px-1 text-center font-bold text-blue-900">{row.typeTrn}</td>
                        <td className="py-0.5 px-1 font-semibold text-slate-700">{row.groupe}</td>
                        <td className="py-0.5 px-1 text-center font-mono text-gray-600">{row.codeSecteur}</td>
                        <td className="py-0.5 px-1 font-bold text-black">{row.codeTournee}</td>
                        <td className="py-0.5 px-1 text-right font-mono">{formatVal(row.v2)}</td>
                        <td className="py-0.5 px-1 text-right font-mono font-bold text-blue-900 bg-blue-50/50">
                          {formatVal(row.v1)}
                        </td>
                        <td className="py-0.5 px-1 text-right font-mono font-bold text-emerald-700">
                          {formatVal(row.ecrt)}
                        </td>
                        <td className="py-0.5 px-1 text-right font-mono font-bold text-emerald-700">
                          +{row.evo.toFixed(2)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-b-2 border-dashed border-black font-bold text-xs bg-slate-50">
                      <td colSpan={4} className="py-1.5 px-2 text-right uppercase font-bold">
                        TOTAL GÉNÉRAL OBJECTIF :
                      </td>
                      <td className="py-1.5 px-1 text-right font-mono font-bold">{formatVal(totalObjectif.totV2)}</td>
                      <td className="py-1.5 px-1 text-right font-mono font-bold text-blue-900 bg-blue-100/60">
                        {formatVal(totalObjectif.totV1)}
                      </td>
                      <td className="py-1.5 px-1 text-right font-mono font-bold text-emerald-700">
                        {formatVal(totalObjectif.totEc)}
                      </td>
                      <td className="py-1.5 px-1 text-right font-mono font-bold text-emerald-700">
                        +{totalObjectif.totEvo.toFixed(2)}%
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ======================================================================================== */
        /* VUE 3 : RAPPORT DÉTAILLÉ SELON LES OPTIONS (Par Article / Par Gamme)                      */
        /* Correspondant à la requête SQL R501 fournie par l'utilisateur                            */
        /* ======================================================================================== */
        <div className="flex-1 flex flex-col bg-white overflow-hidden">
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
                <span>Imprimer</span>
              </button>


            </div>

            <div className="flex items-center gap-3 text-xs font-bold text-slate-700">
              <span>
                Option :{' '}
                <span className="text-blue-900 uppercase">
                  {metricOption === 'qte'
                    ? 'Vente En Quantité'
                    : metricOption === 'valeur'
                    ? 'Vente En Valeur'
                    : metricOption === 'rr'
                    ? 'Rendus Récup.'
                    : metricOption === 'rc'
                    ? 'Rendus Commer.'
                    : metricOption === 'rt'
                    ? 'Rendus Technique'
                    : 'Jetés (RC+RT)'}
                </span>{' '}
                ({groupOption === 'article' ? 'Par Article' : 'Par Gamme'})
              </span>
              {enMoyenneJournaliere && (
                <span className="text-[#d35400] bg-orange-100 px-2 py-0.5 rounded border border-orange-300">
                  En Moyenne Journalière (MJ1={mj1}, MJ2={mj2})
                </span>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-8 flex justify-center bg-[#808080]">
            <div
              className="w-full max-w-5xl bg-white p-6 shadow-2xl min-h-[850px] text-black"
              style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
            >
              <div className="mb-4">
                <div className="text-left font-bold text-sm">Dépositaire Danone Nador</div>
                <div className="text-center font-bold text-lg text-[#000080] tracking-wide my-1">
                  {getAccessReportDocName(metricOption, groupOption)}
                </div>
                <div className="flex justify-between items-center text-xs font-bold text-black mt-2">
                  <span>Période 1 : Du {p1Du} Au {p1Au}</span>
                  <span>Période 2 : Du {p2Du} Au {p2Au}</span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-t-2 border-b-2 border-dashed border-black font-bold">
                      {groupOption === 'article' ? (
                        <>
                          <th className="py-1.5 px-2 text-left w-12">Ord</th>
                          <th className="py-1.5 px-2 text-left w-24">Code</th>
                          <th className="py-1.5 px-2 text-left">Désignation Article</th>
                        </>
                      ) : (
                        <>
                          <th className="py-1.5 px-2 text-left w-24">Code Famille</th>
                          <th className="py-1.5 px-2 text-left">Famille / Gamme</th>
                          <th className="py-1.5 px-2 text-center w-24">Unité Vente</th>
                        </>
                      )}
                      <th className="py-1.5 px-2 text-right w-28">Période 1</th>
                      <th className="py-1.5 px-2 text-right w-28">Période 2</th>
                      <th className="py-1.5 px-2 text-right w-28">Écart</th>
                      <th className="py-1.5 px-2 text-right w-24">Évol (%)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groupOption === 'article'
                      ? computedArticles.map((row) => {
                          const isNegative = row.ecart < 0
                          return (
                            <tr key={row.codeArticle} className="border-b border-gray-200 hover:bg-slate-50">
                              <td className="py-1 px-2 font-mono text-gray-500">{row.ord}</td>
                              <td className="py-1 px-2 font-mono font-semibold">{row.codeArticle}</td>
                              <td className="py-1 px-2 font-semibold">{row.article}</td>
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
                        })
                      : computedFamilles.map((row) => {
                          const isNegative = row.ecart < 0
                          return (
                            <tr key={row.codeFamille} className="border-b border-gray-200 hover:bg-slate-50">
                              <td className="py-1 px-2 font-mono font-bold text-blue-900">{row.codeFamille}</td>
                              <td className="py-1 px-2 font-bold text-slate-800">{row.famille}</td>
                              <td className="py-1 px-2 text-center font-mono text-gray-600">{row.uniteVente}</td>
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
                  {/* Total de synthèse */}
                  <tfoot>
                    <tr className="border-t-2 border-b-2 border-dashed border-black font-bold text-xs bg-slate-50">
                      <td colSpan={groupOption === 'article' ? 3 : 3} className="py-1.5 px-2 text-right font-bold">
                        TOTAL GÉNÉRAL :
                      </td>
                      <td className="py-1.5 px-2 text-right font-mono font-bold">{formatVal(totalDetailed.p1)}</td>
                      <td className="py-1.5 px-2 text-right font-mono font-bold">{formatVal(totalDetailed.p2)}</td>
                      <td
                        className={`py-1.5 px-2 text-right font-mono font-bold ${
                          totalDetailed.ec < 0 ? 'text-red-600' : 'text-emerald-700'
                        }`}
                      >
                        {formatVal(totalDetailed.ec)}
                      </td>
                      <td
                        className={`py-1.5 px-2 text-right font-mono font-bold ${
                          totalDetailed.evo < 0 ? 'text-red-600' : 'text-emerald-700'
                        }`}
                      >
                        {totalDetailed.evo.toFixed(2)}%
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

          </div>
  )
}

export default F50ComparatifDesVentesAccessForm;
