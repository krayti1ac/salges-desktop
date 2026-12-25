'use client'

import React, { useState, useMemo, useEffect } from 'react'
import Link from 'next/link'
import {
  Printer,
  FileSpreadsheet,
  X,
  Code,
  Calendar,
  Truck,
  User,
  Package,
  Search,
  ChevronLeft,
  ChevronRight,
  Info,
  CheckSquare,
  Square,
  Layers,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import { AccessRecordNavigator } from '@/components/admin/AccessRecordNavigator'
import {
  findEmballageRecord,
  getEmballageAbbreviation,
  getVendeursList,
  type VendeurRecord,
} from '@/lib/master-dropdowns'
import { getTourneesFromAgencies } from '@/lib/user-agencies'
import { useLiveAgencies, useLiveConsigneSlots, useLiveEmballages } from '@/lib/use-live-master-data'
import {
  DEFAULT_EMBALLAGE_PRICES,
  NAJAH_BRIDGE_EVENT,
  loadSaisieFromSafeStorage,
  queryMonthlySummary,
  queryPeriodDailyBalances,
  readNajahEmballageBridge,
  type EmballageGeneralDocument,
  type NajahBridgeSnapshot,
} from '@/lib/msAccessEmballageRetourEngine'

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
  border: '1px solid #707070',
  backgroundColor: '#ffffff',
  fontFamily: 'Arial, sans-serif',
}

// ============================================================================
// 1. DATASET : PAR CHAUFFEUR (Du 01/11/2026 Au 08/11/2026)
// ============================================================================
export interface EmballageRow {
  code: string
  nom: string // Nom du chauffeur
  // 1. Corbeille
  corbDep: number
  corbRet: number
  corbEcart: number
  // 2. Casier D40 (legacy field name: casier)
  casierDep: number
  casierRet: number
  casierEcart: number
  // 3. Casier 24 (legacy field name: casier32)
  casier32Dep: number
  casier32Ret: number
  casier32Ecart: number
  // 4. Casier Tetra
  tetraDep: number
  tetraRet: number
  tetraEcart: number
  // 5. Palette en Bois (legacy field name: square)
  squareDep: number
  squareRet: number
  squareEcart: number
  // 6. C. A LAIT (legacy field name: cLit)
  cLitDep: number
  cLitRet: number
  cLitEcart: number
}

export const SEED_EMBALLAGES_PAR_CHAUFFEUR_01_08_11_2026: EmballageRow[] = [
  { code: '000', nom: '---', corbDep: 0, corbRet: 0, corbEcart: 0, casierDep: 0, casierRet: 0, casierEcart: 0, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 0, cLitRet: 0, cLitEcart: 0 },
  { code: '001', nom: 'NADOR IHADDADE', corbDep: 0, corbRet: 0, corbEcart: 0, casierDep: 0, casierRet: 0, casierEcart: 0, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 0, cLitRet: 0, cLitEcart: 0 },
  { code: '262', nom: '262:ALI IDAHRI', corbDep: 376, corbRet: 373, corbEcart: 3, casierDep: 553, casierRet: 555, casierEcart: -2, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 49, cLitRet: 49, cLitEcart: 0 },
  { code: '267', nom: '267:AGHDOUBE MO', corbDep: 220, corbRet: 218, corbEcart: 2, casierDep: 596, casierRet: 598, casierEcart: -2, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 80, cLitRet: 80, cLitEcart: 0 },
  { code: '282', nom: '282:MOHAMED ACH', corbDep: 353, corbRet: 352, corbEcart: 1, casierDep: 658, casierRet: 659, casierEcart: -1, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 53, cLitRet: 53, cLitEcart: 0 },
  { code: '027', nom: '027:ABDELAILAH BO', corbDep: 233, corbRet: 233, corbEcart: 0, casierDep: 568, casierRet: 568, casierEcart: 0, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 28, cLitRet: 28, cLitEcart: 0 },
  { code: '309', nom: '309:FATH ABDELKA', corbDep: 295, corbRet: 253, corbEcart: 42, casierDep: 604, casierRet: 512, casierEcart: 92, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 54, cLitRet: 47, cLitEcart: 7 },
  { code: 'AFK', nom: 'AFKIR DRISS', corbDep: 386, corbRet: 340, corbEcart: 46, casierDep: 731, casierRet: 750, casierEcart: -19, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 104, cLitRet: 134, cLitEcart: -30 },
  { code: '041', nom: '041:KAMAL FAYAD', corbDep: 327, corbRet: 326, corbEcart: 1, casierDep: 618, casierRet: 618, casierEcart: 0, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 57, cLitRet: 58, cLitEcart: -1 },
  { code: 'RCH', nom: 'RACHID DAFOUNE', corbDep: 0, corbRet: 0, corbEcart: 0, casierDep: 0, casierRet: 0, casierEcart: 0, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 0, cLitRet: 0, cLitEcart: 0 },
  { code: '082', nom: '082:ISSAM DAFOUNE', corbDep: 282, corbRet: 281, corbEcart: 1, casierDep: 692, casierRet: 691, casierEcart: 1, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 30, cLitRet: 30, cLitEcart: 0 },
  { code: '117', nom: '117:DEHBI MOHAME', corbDep: 441, corbRet: 441, corbEcart: 0, casierDep: 594, casierRet: 594, casierEcart: 0, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 83, cLitRet: 83, cLitEcart: 0 },
  { code: '105', nom: '105:SAID KENCHOU', corbDep: 182, corbRet: 179, corbEcart: 3, casierDep: 618, casierRet: 607, casierEcart: 11, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 39, cLitRet: 39, cLitEcart: 0 },
  { code: 'ELK', nom: 'EL OUAKILI MOHAM', corbDep: 618, corbRet: 600, corbEcart: 18, casierDep: 1691, casierRet: 1712, casierEcart: -21, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 121, cLitRet: 118, cLitEcart: 3 },
  { code: 'MIM', nom: 'MIMOUN EL KADOU', corbDep: 612, corbRet: 579, corbEcart: 33, casierDep: 1042, casierRet: 1081, casierEcart: -39, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 102, cLitRet: 96, cLitEcart: 6 },
  { code: 'HAS', nom: 'HASSAN ELOUIADNI', corbDep: 514, corbRet: 494, corbEcart: 20, casierDep: 857, casierRet: 875, casierEcart: -18, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 133, cLitRet: 135, cLitEcart: -2 },
  { code: 'KAR', nom: 'KARIM BOUYAFAR', corbDep: 5, corbRet: 8, corbEcart: -3, casierDep: 57, casierRet: 51, casierEcart: 6, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 0, cLitRet: 3, cLitEcart: -3 },
  { code: '198', nom: '198:BERKANI ISSAM', corbDep: 314, corbRet: 315, corbEcart: -1, casierDep: 494, casierRet: 493, casierEcart: 1, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 76, cLitRet: 77, cLitEcart: -1 },
  { code: 'STE', nom: 'STE DEDANOLAIT S', corbDep: 725, corbRet: 672, corbEcart: 53, casierDep: 1147, casierRet: 1092, casierEcart: 55, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 93, cLitRet: 83, cLitEcart: 10 },
  { code: 'GAR', nom: 'DEFAUTS GARAGE', corbDep: 0, corbRet: 0, corbEcart: 0, casierDep: 0, casierRet: 0, casierEcart: 0, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 0, cLitRet: 0, cLitEcart: 0 },
  { code: '115', nom: '115:ZIDAN MOHAME', corbDep: 164, corbRet: 164, corbEcart: 0, casierDep: 456, casierRet: 447, casierEcart: 9, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 37, cLitRet: 37, cLitEcart: 0 },
  { code: 'AUT', nom: 'Autres', corbDep: 0, corbRet: 0, corbEcart: 0, casierDep: 3, casierRet: 4, casierEcart: -1, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 2, cLitRet: 1, cLitEcart: 1 },
  { code: '256', nom: '256:MOHAMED AMI', corbDep: 345, corbRet: 346, corbEcart: -1, casierDep: 456, casierRet: 455, casierEcart: 1, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 65, cLitRet: 65, cLitEcart: 0 },
  { code: '174', nom: '174:MOUTIA MOHA', corbDep: 273, corbRet: 274, corbEcart: -1, casierDep: 673, casierRet: 673, casierEcart: 0, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 43, cLitRet: 43, cLitEcart: 0 },
  { code: '110', nom: '110:KHERCHI MOHA', corbDep: 354, corbRet: 359, corbEcart: -5, casierDep: 660, casierRet: 651, casierEcart: 9, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 44, cLitRet: 44, cLitEcart: 0 },
  { code: 'MUD', nom: 'MU--DA', corbDep: 0, corbRet: 0, corbEcart: 0, casierDep: 0, casierRet: 0, casierEcart: 0, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 0, cLitRet: 0, cLitEcart: 0 },
  { code: 'VNT', nom: 'VENTE', corbDep: 5, corbRet: 18, corbEcart: -13, casierDep: 73, casierRet: 60, casierEcart: 13, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 0, cLitRet: 0, cLitEcart: 0 },
  { code: 'RTS', nom: 'Route Sortie', corbDep: 0, corbRet: 0, corbEcart: 0, casierDep: 3, casierRet: 3, casierEcart: 0, casier32Dep: 0, casier32Ret: 0, casier32Ecart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, squareDep: 0, squareRet: 0, squareEcart: 0, cLitDep: 0, cLitRet: 0, cLitEcart: 0 },
]

// ============================================================================
// 2. DATASET : PAR TOURNÉE (Du 01/11/2026 Au 08/11/2026)
// Captures 1 (Page 1/2) & 2 (Page 2/2) : Groupé par TypeTrn
// ============================================================================
export interface TourneeEmballageRow {
  typeTrn: 'D' | 'G'
  codeTournee: string
  nomTournee: string
  // CASIER 24
  c24Dep: number
  c24Ret: number
  c24Ecart: number
  // D40 HAUT
  d40Dep: number
  d40Ret: number
  d40Ecart: number
  // C.PLF
  cplfDep: number
  cplfRet: number
  cplfEcart: number
  // Casier Tetra
  tetraDep: number
  tetraRet: number
  tetraEcart: number
  // PALETTE EN BOIS
  palDep: number
  palRet: number
  palEcart: number
  // C. A LAIT
  cLaitDep: number
  cLaitRet: number
  cLaitEcart: number
  // Ecart.T
  ecartT: number
  page: 1 | 2
}

export const SEED_EMBALLAGES_PAR_TOURNEE_01_08_11_2026: TourneeEmballageRow[] = [
  // --------------------------------------------------------------------------
  // GROUPE 1 (TypeTrn 'D' - 14 Tournées - Page 1)
  // --------------------------------------------------------------------------
  { typeTrn: 'D', codeTournee: 'YAF01', nomTournee: 'YAF01.BENI ENZAR,', c24Dep: 284, c24Ret: 243, c24Ecart: 41, d40Dep: 490, d40Ret: 420, d40Ecart: 70, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 33, cLaitRet: 26, cLaitEcart: 7, ecartT: 118, page: 1 },
  { typeTrn: 'D', codeTournee: 'LKL03', nomTournee: 'LKL03.BENI CHIKER', c24Dep: 101, c24Ret: 114, c24Ecart: -13, d40Dep: 435, d40Ret: 423, d40Ecart: 12, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 12, cLaitRet: 11, cLaitEcart: 1, ecartT: 0, page: 1 },
  { typeTrn: 'D', codeTournee: 'KDR02', nomTournee: 'KDR02. ISAKAJN', c24Dep: 194, c24Ret: 201, c24Ecart: -7, d40Dep: 376, d40Ret: 366, d40Ecart: 10, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 29, cLaitRet: 32, cLaitEcart: -3, ecartT: 0, page: 1 },
  { typeTrn: 'D', codeTournee: 'HAS02', nomTournee: 'HAS02.JAADAR / IKS', c24Dep: 125, c24Ret: 128, c24Ecart: -3, d40Dep: 245, d40Ret: 239, d40Ecart: 6, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 39, cLaitRet: 42, cLaitEcart: -3, ecartT: 0, page: 1 },
  { typeTrn: 'D', codeTournee: 'HAS03', nomTournee: 'HAS03.BENI SIDAL / A', c24Dep: 155, c24Ret: 151, c24Ecart: 4, d40Dep: 250, d40Ret: 253, d40Ecart: -3, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 40, cLaitRet: 41, cLaitEcart: -1, ecartT: 0, page: 1 },
  { typeTrn: 'D', codeTournee: 'YAF03', nomTournee: 'YAF03. ZEGANGAN,1', c24Dep: 180, c24Ret: 178, c24Ecart: 2, d40Dep: 291, d40Ret: 295, d40Ecart: -4, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 35, cLaitRet: 33, cLaitEcart: 2, ecartT: 0, page: 1 },
  { typeTrn: 'D', codeTournee: 'LKL04', nomTournee: 'LKL04.BOUARG', c24Dep: 102, c24Ret: 99, c24Ecart: 3, d40Dep: 281, d40Ret: 285, d40Ecart: -4, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 31, cLaitRet: 30, cLaitEcart: 1, ecartT: 0, page: 1 },
  { typeTrn: 'D', codeTournee: 'LKL02', nomTournee: 'LKL02.TERRAKAA+N', c24Dep: 212, c24Ret: 202, c24Ecart: 10, d40Dep: 357, d40Ret: 363, d40Ecart: -6, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 31, cLaitRet: 35, cLaitEcart: -4, ecartT: 0, page: 1 },
  { typeTrn: 'D', codeTournee: 'LKL05', nomTournee: 'LKL05. AARRID', c24Dep: 109, c24Ret: 102, c24Ecart: 7, d40Dep: 328, d40Ret: 339, d40Ecart: -11, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 18, cLaitRet: 14, cLaitEcart: 4, ecartT: 0, page: 1 },
  { typeTrn: 'D', codeTournee: 'YAF02', nomTournee: 'YAF02.BENI ENZAR', c24Dep: 261, c24Ret: 251, c24Ecart: 10, d40Dep: 366, d40Ret: 377, d40Ecart: -11, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 25, cLaitRet: 24, cLaitEcart: 1, ecartT: 0, page: 1 },
  { typeTrn: 'D', codeTournee: 'LKL01', nomTournee: 'LKL01. ZAIO', c24Dep: 94, c24Ret: 83, c24Ecart: 11, d40Dep: 290, d40Ret: 302, d40Ecart: -12, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 29, cLaitRet: 28, cLaitEcart: 1, ecartT: 0, page: 1 },
  { typeTrn: 'D', codeTournee: 'HAS01', nomTournee: 'HAS01. BOUYZAZAN', c24Dep: 234, c24Ret: 215, c24Ecart: 19, d40Dep: 362, d40Ret: 383, d40Ecart: -21, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 54, cLaitRet: 52, cLaitEcart: 2, ecartT: 0, page: 1 },
  { typeTrn: 'D', codeTournee: 'KDR03', nomTournee: 'KDR03. BARRAKA', c24Dep: 165, c24Ret: 155, c24Ecart: 10, d40Dep: 332, d40Ret: 353, d40Ecart: -21, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 39, cLaitRet: 28, cLaitEcart: 11, ecartT: 0, page: 1 },
  { typeTrn: 'D', codeTournee: 'KDR01', nomTournee: 'KDR01.OLAD BOUTA', c24Dep: 253, c24Ret: 223, c24Ecart: 30, d40Dep: 334, d40Ret: 362, d40Ecart: -28, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 34, cLaitRet: 36, cLaitEcart: -2, ecartT: 0, page: 1 },

  // --------------------------------------------------------------------------
  // GROUPE 2 (TypeTrn 'G' - 22 Tournées - Page 1 & Page 2)
  // --------------------------------------------------------------------------
  // Page 1 (12 tournées)
  { typeTrn: 'G', codeTournee: 'NADOR_MATAR', nomTournee: 'NADOR MATAR', c24Dep: 295, c24Ret: 253, c24Ecart: 42, d40Dep: 604, d40Ret: 512, d40Ecart: 92, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 54, cLaitRet: 47, cLaitEcart: 7, ecartT: 141, page: 1 },
  { typeTrn: 'G', codeTournee: 'MASSIS_RRAMI', nomTournee: 'MASSIS.RRAMIBENI', c24Dep: 5, c24Ret: 18, c24Ecart: -13, d40Dep: 73, d40Ret: 60, d40Ecart: 13, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 0, cLaitRet: 0, cLaitEcart: 0, ecartT: 0, page: 1 },
  { typeTrn: 'G', codeTournee: 'ROUTE3_BENTAIB', nomTournee: 'ROUTE 3 BENTAIB', c24Dep: 182, c24Ret: 179, c24Ecart: 3, d40Dep: 618, d40Ret: 607, d40Ecart: 11, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 39, cLaitRet: 39, cLaitEcart: 0, ecartT: 14, page: 1 },
  { typeTrn: 'G', codeTournee: 'ROUTE1_DRIOUCH', nomTournee: 'ROUTE 1 DRIOUCH', c24Dep: 354, c24Ret: 359, c24Ecart: -5, d40Dep: 660, d40Ret: 651, d40Ecart: 9, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 44, cLaitRet: 44, cLaitEcart: 0, ecartT: 4, page: 1 },
  { typeTrn: 'G', codeTournee: 'G_BOUYAFAR', nomTournee: 'G.BOUYAFAR', c24Dep: 5, c24Ret: 8, c24Ecart: -3, d40Dep: 57, d40Ret: 51, d40Ecart: 6, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 0, cLaitRet: 3, cLaitEcart: -3, ecartT: 0, page: 1 },
  { typeTrn: 'G', codeTournee: 'TIZTOUTINE', nomTournee: 'TIZTOUTINE /AROUId', c24Dep: 205, c24Ret: 204, c24Ecart: 1, d40Dep: 557, d40Ret: 551, d40Ecart: 6, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 62, cLaitRet: 62, cLaitEcart: 0, ecartT: 7, page: 1 },
  { typeTrn: 'G', codeTournee: 'AIN_ZOURA', nomTournee: 'AIN ZOURA', c24Dep: 58, c24Ret: 58, c24Ecart: 0, d40Dep: 158, d40Ret: 156, d40Ecart: 2, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 13, cLaitRet: 13, cLaitEcart: 0, ecartT: 2, page: 1 },
  { typeTrn: 'G', codeTournee: 'NADOR_C2', nomTournee: 'NADOR CENTRE 2 I', c24Dep: 282, c24Ret: 281, c24Ecart: 1, d40Dep: 692, d40Ret: 691, d40Ecart: 1, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 30, cLaitRet: 30, cLaitEcart: 0, ecartT: 2, page: 1 },
  { typeTrn: 'G', codeTournee: 'IGONAF', nomTournee: 'IGONAF& Teraka3 Per', c24Dep: 345, c24Ret: 346, c24Ecart: -1, d40Dep: 456, d40Ret: 455, d40Ecart: 1, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 65, cLaitRet: 65, cLaitEcart: 0, ecartT: 0, page: 1 },
  { typeTrn: 'G', codeTournee: 'SELOUAN_P', nomTournee: 'SELOUAN PER +TOU', c24Dep: 314, c24Ret: 315, c24Ecart: -1, d40Dep: 494, d40Ret: 493, d40Ecart: 1, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 76, cLaitRet: 77, cLaitEcart: -1, ecartT: -1, page: 1 },
  { typeTrn: 'G', codeTournee: 'SELOUAN_C', nomTournee: 'SELOUAN CENTRE', c24Dep: 327, c24Ret: 326, c24Ecart: 1, d40Dep: 618, d40Ret: 618, d40Ecart: 0, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 57, cLaitRet: 58, cLaitEcart: -1, ecartT: 0, page: 1 },
  { typeTrn: 'G', codeTournee: 'NADOR_C1', nomTournee: 'NADOR CENTRE 1 A', c24Dep: 233, c24Ret: 233, c24Ecart: 0, d40Dep: 568, d40Ret: 568, d40Ecart: 0, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 28, cLaitRet: 28, cLaitEcart: 0, ecartT: 0, page: 1 },

  // Page 2 (10 tournées)
  { typeTrn: 'G', codeTournee: 'AROUIT_C', nomTournee: 'AROUIT CENTRE', c24Dep: 273, c24Ret: 274, c24Ecart: -1, d40Dep: 673, d40Ret: 673, d40Ecart: 0, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 43, cLaitRet: 43, cLaitEcart: 0, ecartT: -1, page: 2 },
  { typeTrn: 'G', codeTournee: 'HASSI_BERK', nomTournee: 'HASSI-BERKANE', c24Dep: 222, c24Ret: 222, c24Ecart: 0, d40Dep: 309, d40Ret: 309, d40Ecart: 0, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 49, cLaitRet: 49, cLaitEcart: 0, ecartT: 0, page: 2 },
  { typeTrn: 'G', codeTournee: 'SORTIES', nomTournee: 'SORTIES', c24Dep: 0, c24Ret: 0, c24Ecart: 0, d40Dep: 3, d40Ret: 3, d40Ecart: 0, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 0, cLaitRet: 0, cLaitEcart: 0, ecartT: 0, page: 2 },
  { typeTrn: 'G', codeTournee: 'TAOUIMA', nomTournee: 'Nador TAOUIMA&OL', c24Dep: 219, c24Ret: 219, c24Ecart: 0, d40Dep: 285, d40Ret: 285, d40Ecart: 0, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 34, cLaitRet: 34, cLaitEcart: 0, ecartT: 0, page: 2 },
  { typeTrn: 'G', codeTournee: 'ROUTE2_MIDAR', nomTournee: 'ROUTE 2 MIDAR / TA', c24Dep: 353, c24Ret: 352, c24Ecart: 1, d40Dep: 658, d40Ret: 659, d40Ecart: -1, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 53, cLaitRet: 53, cLaitEcart: 0, ecartT: 0, page: 2 },
  { typeTrn: 'G', codeTournee: 'BOUYARZRENE', nomTournee: 'BOUYARZRENE', c24Dep: 0, c24Ret: 0, c24Ecart: 0, d40Dep: 3, d40Ret: 4, d40Ecart: -1, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 2, cLaitRet: 1, cLaitEcart: 1, ecartT: 0, page: 2 },
  { typeTrn: 'G', codeTournee: 'AROUIT_PER02', nomTournee: 'AROUIT Per02 Ouzaj', c24Dep: 121, c24Ret: 120, c24Ecart: 1, d40Dep: 337, d40Ret: 338, d40Ecart: -1, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 42, cLaitRet: 42, cLaitEcart: 0, ecartT: 0, page: 2 },
  { typeTrn: 'G', codeTournee: 'NADOR_ICHO', nomTournee: 'NADOR ICHOMAY', c24Dep: 376, c24Ret: 373, c24Ecart: 3, d40Dep: 553, d40Ret: 555, d40Ecart: -2, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 49, cLaitRet: 49, cLaitEcart: 0, ecartT: 1, page: 2 },
  { typeTrn: 'G', codeTournee: 'FRIGO', nomTournee: 'FRIGO', c24Dep: 1, c24Ret: 0, c24Ecart: 1, d40Dep: 3, d40Ret: 5, d40Ecart: -2, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 1, cLaitRet: 0, cLaitEcart: 1, ecartT: 0, page: 2 },
  { typeTrn: 'G', codeTournee: 'ROUTE4_KASSITA', nomTournee: 'ROUTE 4 KASSITA /', c24Dep: 386, c24Ret: 340, c24Ecart: 46, d40Dep: 731, d40Ret: 750, d40Ecart: -19, cplfDep: 0, cplfRet: 0, cplfEcart: 0, tetraDep: 0, tetraRet: 0, tetraEcart: 0, palDep: 0, palRet: 0, palEcart: 0, cLaitDep: 104, cLaitRet: 134, cLaitEcart: -30, ecartT: -3, page: 2 },
]

export interface F33EtatControleEmballagesVidesAccessFormProps {
  initialDateDebut?: string
  initialDateFin?: string
  onClose?: () => void
}

export function F33EtatControleEmballagesVidesAccessForm({
  initialDateDebut = '01/11/2026',
  initialDateFin = '08/11/2026',
  onClose,
}: F33EtatControleEmballagesVidesAccessFormProps) {
  const liveEmballages = useLiveEmballages(false)
  const consigneSlots = useLiveConsigneSlots()
  const embAbbr = useMemo(() => {
    const slotAbbr = (slot: number, code: string, fallback: string) => {
      const fromSlots = consigneSlots.find((s) => s.t02Slot === slot || s.code === code)
      if (fromSlots?.abreviation) return fromSlots.abreviation
      const rec = findEmballageRecord(slot, liveEmballages) || findEmballageRecord(code, liveEmballages)
      return getEmballageAbbreviation(rec, fallback)
    }
    const c24 = slotAbbr(1, '100', 'C24')
    const d40 = slotAbbr(2, '200', 'D40')
    const cplf = slotAbbr(3, '250', 'C.PLF')
    const tetra = slotAbbr(4, '251', 'TETRA')
    const palette = slotAbbr(5, '252', 'PA')
    const cLait = slotAbbr(7, '335', 'CAL')
    return {
      c24,
      d40,
      cplf,
      tetra,
      palette,
      cLait,
      // Mapping clés FGeneral (c32/ter/tHaut/cPois/pa/cLait)
      fgC32: c24,
      fgTer: d40,
      fgTHaut: cplf,
      fgCPois: tetra,
      fgPa: palette,
      fgCLait: cLait,
    }
  }, [consigneSlots, liveEmballages])

  // Paramètres [Formulaires]![F33 Etat Controle Emballage Vide]
  const [dateDebut, setDateDebut] = useState<string>(initialDateDebut)
  const [dateFin, setDateFin] = useState<string>(initialDateFin)
  const [optParChauffeur, setOptParChauffeur] = useState<boolean>(false)
  const [optParTournee, setOptParTournee] = useState<boolean>(true)
  const [chauffeurFilter, setChauffeurFilter] = useState<string>('')
  const [tourneeFilter, setTourneeFilter] = useState<string>('')
  const [viewMode, setViewMode] = useState<'dialog' | 'report'>('dialog')
  const [reportType, setReportType] = useState<'Standard' | 'ParMois'>('Standard')
  const [searchTerm, setSearchTerm] = useState<string>('')
  const [pageFilter, setPageFilter] = useState<'all' | 1 | 2>('all')
  const [vendeursList, setVendeursList] = useState<VendeurRecord[]>([])
  const [najahBridge, setNajahBridge] = useState<NajahBridgeSnapshot | null>(null)
  const [saisieDocs, setSaisieDocs] = useState<EmballageGeneralDocument[]>([])
  const liveAgencies = useLiveAgencies()

  const tourneeFilterOptions = useMemo(() => {
    const seen = new Set<string>()
    const list: Array<{ key: string; value: string; label: string }> = []
    const liveTournees = getTourneesFromAgencies()
    liveTournees.forEach((t) => {
      if (!seen.has(t.tournee) && !seen.has(t.codeTournee)) {
        seen.add(t.tournee)
        seen.add(t.codeTournee)
        list.push({ key: t.codeTournee, value: t.tournee, label: t.tournee })
      }
    })
    if (list.length === 0) {
      SEED_EMBALLAGES_PAR_TOURNEE_01_08_11_2026.forEach((t) => {
        if (!seen.has(t.nomTournee)) {
          seen.add(t.nomTournee)
          list.push({ key: t.codeTournee, value: t.nomTournee, label: t.nomTournee })
        }
      })
    }
    return list
  }, [liveAgencies])

  useEffect(() => {
    const load = () => {
      setVendeursList(getVendeursList())
      setNajahBridge(readNajahEmballageBridge())
      setSaisieDocs(loadSaisieFromSafeStorage().documents)
    }
    load()
    window.addEventListener('salges_vendeurs_updated', load)
    window.addEventListener('salges_users_updated', load)
    window.addEventListener(NAJAH_BRIDGE_EVENT, load)
    window.addEventListener('storage', load)
    return () => {
      window.removeEventListener('salges_vendeurs_updated', load)
      window.removeEventListener('salges_users_updated', load)
      window.removeEventListener(NAJAH_BRIDGE_EVENT, load)
      window.removeEventListener('storage', load)
    }
  }, [])

  const livePeriodDaily = useMemo(
    () => queryPeriodDailyBalances(saisieDocs, dateDebut, dateFin, DEFAULT_EMBALLAGE_PRICES),
    [saisieDocs, dateDebut, dateFin]
  )

  const liveMonthlyRows = useMemo(
    () => queryMonthlySummary(saisieDocs, dateDebut, dateFin, DEFAULT_EMBALLAGE_PRICES),
    [saisieDocs, dateDebut, dateFin]
  )

  const livePeriodTotals = useMemo(() => {
    const latestDoc = livePeriodDaily[0] || null
    return livePeriodDaily.reduce(
      (acc, r) => ({
        days: acc.days + 1,
        gro: acc.gro + r.grossisteTotals.totalG,
        ret: acc.ret + r.retourTotals.totalG,
        lastGarage: latestDoc ? latestDoc.resteGarageTotals.totalG : 0,
        brute: acc.brute + r.balance.brute,
        dh: acc.dh + r.balanceDH,
      }),
      {
        days: 0,
        gro: 0,
        ret: 0,
        lastGarage: latestDoc ? latestDoc.resteGarageTotals.totalG : 0,
        brute: 0,
        dh: 0,
      }
    )
  }, [livePeriodDaily])

  // --------------------------------------------------------------------------
  // 1. Filtrage Chauffeurs
  // --------------------------------------------------------------------------
  const filteredChauffeurs = useMemo(() => {
    let list = [...SEED_EMBALLAGES_PAR_CHAUFFEUR_01_08_11_2026]
    if (chauffeurFilter) {
      list = list.filter((r) => r.nom.includes(chauffeurFilter) || r.code === chauffeurFilter)
    }
    if (searchTerm) {
      const q = searchTerm.toLowerCase()
      list = list.filter((r) => r.nom.toLowerCase().includes(q) || r.code.toLowerCase().includes(q))
    }
    return list
  }, [chauffeurFilter, searchTerm])

  const totalsChauffeurs = useMemo(() => {
    return filteredChauffeurs.reduce(
      (acc, r) => ({
        corbDep: acc.corbDep + r.corbDep,
        corbRet: acc.corbRet + r.corbRet,
        corbEcart: acc.corbEcart + r.corbEcart,
        casierDep: acc.casierDep + r.casierDep,
        casierRet: acc.casierRet + r.casierRet,
        casierEcart: acc.casierEcart + r.casierEcart,
        casier32Dep: acc.casier32Dep + r.casier32Dep,
        casier32Ret: acc.casier32Ret + r.casier32Ret,
        casier32Ecart: acc.casier32Ecart + r.casier32Ecart,
        tetraDep: acc.tetraDep + r.tetraDep,
        tetraRet: acc.tetraRet + r.tetraRet,
        tetraEcart: acc.tetraEcart + r.tetraEcart,
        squareDep: acc.squareDep + r.squareDep,
        squareRet: acc.squareRet + r.squareRet,
        squareEcart: acc.squareEcart + r.squareEcart,
        cLitDep: acc.cLitDep + r.cLitDep,
        cLitRet: acc.cLitRet + r.cLitRet,
        cLitEcart: acc.cLitEcart + r.cLitEcart,
      }),
      {
        corbDep: 0,
        corbRet: 0,
        corbEcart: 0,
        casierDep: 0,
        casierRet: 0,
        casierEcart: 0,
        casier32Dep: 0,
        casier32Ret: 0,
        casier32Ecart: 0,
        tetraDep: 0,
        tetraRet: 0,
        tetraEcart: 0,
        squareDep: 0,
        squareRet: 0,
        squareEcart: 0,
        cLitDep: 0,
        cLitRet: 0,
        cLitEcart: 0,
      }
    )
  }, [filteredChauffeurs])

  // --------------------------------------------------------------------------
  // 2. Filtrage Tournées (Groupé par TypeTrn 'D' et 'G')
  // --------------------------------------------------------------------------
  const filteredTournees = useMemo(() => {
    let list = [...SEED_EMBALLAGES_PAR_TOURNEE_01_08_11_2026]
    if (tourneeFilter) {
      list = list.filter((r) => r.nomTournee.includes(tourneeFilter) || r.codeTournee === tourneeFilter)
    }
    if (searchTerm) {
      const q = searchTerm.toLowerCase()
      list = list.filter((r) => r.nomTournee.toLowerCase().includes(q) || r.codeTournee.toLowerCase().includes(q))
    }
    if (pageFilter !== 'all') {
      list = list.filter((r) => r.page === pageFilter)
    }
    return list
  }, [tourneeFilter, searchTerm, pageFilter])

  // Groupes
  const group1Tournees = useMemo(() => filteredTournees.filter((r) => r.typeTrn === 'D'), [filteredTournees])
  const group2Tournees = useMemo(() => filteredTournees.filter((r) => r.typeTrn === 'G'), [filteredTournees])

  const calcGroupTotals = (rows: TourneeEmballageRow[]) => {
    return rows.reduce(
      (acc, r) => ({
        c24Dep: acc.c24Dep + r.c24Dep,
        c24Ret: acc.c24Ret + r.c24Ret,
        c24Ecart: acc.c24Ecart + r.c24Ecart,
        d40Dep: acc.d40Dep + r.d40Dep,
        d40Ret: acc.d40Ret + r.d40Ret,
        d40Ecart: acc.d40Ecart + r.d40Ecart,
        cplfDep: acc.cplfDep + r.cplfDep,
        cplfRet: acc.cplfRet + r.cplfRet,
        cplfEcart: acc.cplfEcart + r.cplfEcart,
        tetraDep: acc.tetraDep + r.tetraDep,
        tetraRet: acc.tetraRet + r.tetraRet,
        tetraEcart: acc.tetraEcart + r.tetraEcart,
        palDep: acc.palDep + r.palDep,
        palRet: acc.palRet + r.palRet,
        palEcart: acc.palEcart + r.palEcart,
        cLaitDep: acc.cLaitDep + r.cLaitDep,
        cLaitRet: acc.cLaitRet + r.cLaitRet,
        cLaitEcart: acc.cLaitEcart + r.cLaitEcart,
        ecartT: acc.ecartT + r.ecartT,
      }),
      {
        c24Dep: 0,
        c24Ret: 0,
        c24Ecart: 0,
        d40Dep: 0,
        d40Ret: 0,
        d40Ecart: 0,
        cplfDep: 0,
        cplfRet: 0,
        cplfEcart: 0,
        tetraDep: 0,
        tetraRet: 0,
        tetraEcart: 0,
        palDep: 0,
        palRet: 0,
        palEcart: 0,
        cLaitDep: 0,
        cLaitRet: 0,
        cLaitEcart: 0,
        ecartT: 0,
      }
    )
  }

  const subtotalGroup1 = useMemo(() => calcGroupTotals(group1Tournees), [group1Tournees])
  const subtotalGroup2 = useMemo(() => calcGroupTotals(group2Tournees), [group2Tournees])
  const grandTotalTournees = useMemo(() => calcGroupTotals(filteredTournees), [filteredTournees])

  // --------------------------------------------------------------------------
  // Export Excel Universel
  // --------------------------------------------------------------------------
  const handleExportExcel = () => {
    const appendParMoisSheet = (wb: XLSX.WorkBook) => {
      if (reportType !== 'ParMois' || liveMonthlyRows.length === 0) return
      const monthSheetRows = liveMonthlyRows.map((m) => ({
        Mois: m.label,
        Nb_Jours: m.daysCount,
        [`${embAbbr.fgC32}_Gro`]: m.grossistes.c32,
        [`${embAbbr.fgC32}_Ret`]: m.retours.c32,
        [`${embAbbr.fgC32}_Gar`]: m.resteGarage.c32,
        [`${embAbbr.fgC32}_Ec`]: -m.grossistes.c32 + m.retours.c32 + m.resteGarage.c32,
        [`${embAbbr.fgTer}_Gro`]: m.grossistes.ter,
        [`${embAbbr.fgTer}_Ret`]: m.retours.ter,
        [`${embAbbr.fgTer}_Gar`]: m.resteGarage.ter,
        [`${embAbbr.fgTer}_Ec`]: -m.grossistes.ter + m.retours.ter + m.resteGarage.ter,
        [`${embAbbr.fgCPois}_Gro`]: m.grossistes.cPois,
        [`${embAbbr.fgCPois}_Ret`]: m.retours.cPois,
        [`${embAbbr.fgCPois}_Gar`]: m.resteGarage.cPois,
        [`${embAbbr.fgCPois}_Ec`]: -m.grossistes.cPois + m.retours.cPois + m.resteGarage.cPois,
        [`${embAbbr.fgCLait}_Gro`]: m.grossistes.cLait,
        [`${embAbbr.fgCLait}_Ret`]: m.retours.cLait,
        [`${embAbbr.fgCLait}_Gar`]: m.resteGarage.cLait,
        [`${embAbbr.fgCLait}_Ec`]: -m.grossistes.cLait + m.retours.cLait + m.resteGarage.cLait,
        [`${embAbbr.fgPa}_Usine`]: m.retours.pa,
        Ecart_Brute: m.balanceBrute,
        Impact_DH: m.balanceDH,
      }))
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(monthSheetRows), 'Synthese_Par_Mois')
    }

    if (optParTournee) {
      const rows: Record<string, any>[] = filteredTournees.map((r) => ({
        Type: r.typeTrn,
        Agence: r.nomTournee,
        [`${embAbbr.c24} Depart`]: r.c24Dep,
        [`${embAbbr.c24} Retour`]: r.c24Ret,
        [`${embAbbr.c24} Ecart`]: r.c24Ecart,
        [`${embAbbr.d40} Depart`]: r.d40Dep,
        [`${embAbbr.d40} Retour`]: r.d40Ret,
        [`${embAbbr.d40} Ecart`]: r.d40Ecart,
        [`${embAbbr.cplf} Depart`]: r.cplfDep,
        [`${embAbbr.cplf} Retour`]: r.cplfRet,
        [`${embAbbr.cplf} Ecart`]: r.cplfEcart,
        [`${embAbbr.tetra} Depart`]: r.tetraDep,
        [`${embAbbr.tetra} Retour`]: r.tetraRet,
        [`${embAbbr.tetra} Ecart`]: r.tetraEcart,
        [`${embAbbr.palette} Depart`]: r.palDep,
        [`${embAbbr.palette} Retour`]: r.palRet,
        [`${embAbbr.palette} Ecart`]: r.palEcart,
        [`${embAbbr.cLait} Depart`]: r.cLaitDep,
        [`${embAbbr.cLait} Retour`]: r.cLaitRet,
        [`${embAbbr.cLait} Ecart`]: r.cLaitEcart,
        'Ecart.T': r.ecartT,
      }))

      rows.push({
        Type: 'TOT',
        Agence: 'TOTAL GÉNÉRAL',
        [`${embAbbr.c24} Depart`]: grandTotalTournees.c24Dep,
        [`${embAbbr.c24} Retour`]: grandTotalTournees.c24Ret,
        [`${embAbbr.c24} Ecart`]: grandTotalTournees.c24Ecart,
        [`${embAbbr.d40} Depart`]: grandTotalTournees.d40Dep,
        [`${embAbbr.d40} Retour`]: grandTotalTournees.d40Ret,
        [`${embAbbr.d40} Ecart`]: grandTotalTournees.d40Ecart,
        [`${embAbbr.cplf} Depart`]: grandTotalTournees.cplfDep,
        [`${embAbbr.cplf} Retour`]: grandTotalTournees.cplfRet,
        [`${embAbbr.cplf} Ecart`]: grandTotalTournees.cplfEcart,
        [`${embAbbr.tetra} Depart`]: grandTotalTournees.tetraDep,
        [`${embAbbr.tetra} Retour`]: grandTotalTournees.tetraRet,
        [`${embAbbr.tetra} Ecart`]: grandTotalTournees.tetraEcart,
        [`${embAbbr.palette} Depart`]: grandTotalTournees.palDep,
        [`${embAbbr.palette} Retour`]: grandTotalTournees.palRet,
        [`${embAbbr.palette} Ecart`]: grandTotalTournees.palEcart,
        [`${embAbbr.cLait} Depart`]: grandTotalTournees.cLaitDep,
        [`${embAbbr.cLait} Retour`]: grandTotalTournees.cLaitRet,
        [`${embAbbr.cLait} Ecart`]: grandTotalTournees.cLaitEcart,
        'Ecart.T': grandTotalTournees.ecartT,
      })

      const ws = XLSX.utils.json_to_sheet(rows)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Emballages_Par_Agence')
      appendParMoisSheet(wb)
      XLSX.writeFile(wb, `F33_Controle_Emballages_Agence_${reportType === 'ParMois' ? 'PAR_MOIS_' : ''}${dateDebut.replace(/\//g, '-')}_au_${dateFin.replace(/\//g, '-')}.xlsx`)
      toast.success('Rapport par agence exporté avec succès !')
    } else {
      const rows = filteredChauffeurs.map((r) => ({
        Vendeur: r.nom,
        [`${embAbbr.cplf} Depart`]: r.corbDep,
        [`${embAbbr.cplf} Retour`]: r.corbRet,
        [`${embAbbr.cplf} Ecart`]: r.corbEcart,
        [`${embAbbr.d40} Depart`]: r.casierDep,
        [`${embAbbr.d40} Retour`]: r.casierRet,
        [`${embAbbr.d40} Ecart`]: r.casierEcart,
        [`${embAbbr.c24} Depart`]: r.casier32Dep,
        [`${embAbbr.c24} Retour`]: r.casier32Ret,
        [`${embAbbr.c24} Ecart`]: r.casier32Ecart,
        [`${embAbbr.tetra} Depart`]: r.tetraDep,
        [`${embAbbr.tetra} Retour`]: r.tetraRet,
        [`${embAbbr.tetra} Ecart`]: r.tetraEcart,
        [`${embAbbr.palette} Depart`]: r.squareDep,
        [`${embAbbr.palette} Retour`]: r.squareRet,
        [`${embAbbr.palette} Ecart`]: r.squareEcart,
        [`${embAbbr.cLait} Depart`]: r.cLitDep,
        [`${embAbbr.cLait} Retour`]: r.cLitRet,
        [`${embAbbr.cLait} Ecart`]: r.cLitEcart,
      }))

      rows.push({
        Vendeur: 'TOTAL GÉNÉRAL',
        [`${embAbbr.cplf} Depart`]: totalsChauffeurs.corbDep,
        [`${embAbbr.cplf} Retour`]: totalsChauffeurs.corbRet,
        [`${embAbbr.cplf} Ecart`]: totalsChauffeurs.corbEcart,
        [`${embAbbr.d40} Depart`]: totalsChauffeurs.casierDep,
        [`${embAbbr.d40} Retour`]: totalsChauffeurs.casierRet,
        [`${embAbbr.d40} Ecart`]: totalsChauffeurs.casierEcart,
        [`${embAbbr.c24} Depart`]: totalsChauffeurs.casier32Dep,
        [`${embAbbr.c24} Retour`]: totalsChauffeurs.casier32Ret,
        [`${embAbbr.c24} Ecart`]: totalsChauffeurs.casier32Ecart,
        [`${embAbbr.tetra} Depart`]: totalsChauffeurs.tetraDep,
        [`${embAbbr.tetra} Retour`]: totalsChauffeurs.tetraRet,
        [`${embAbbr.tetra} Ecart`]: totalsChauffeurs.tetraEcart,
        [`${embAbbr.palette} Depart`]: totalsChauffeurs.squareDep,
        [`${embAbbr.palette} Retour`]: totalsChauffeurs.squareRet,
        [`${embAbbr.palette} Ecart`]: totalsChauffeurs.squareEcart,
        [`${embAbbr.cLait} Depart`]: totalsChauffeurs.cLitDep,
        [`${embAbbr.cLait} Retour`]: totalsChauffeurs.cLitRet,
        [`${embAbbr.cLait} Ecart`]: totalsChauffeurs.cLitEcart,
      })

      const ws = XLSX.utils.json_to_sheet(rows)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Emballages_Par_Vendeur')
      appendParMoisSheet(wb)
      XLSX.writeFile(wb, `F33_Controle_Emballages_Vendeur_${reportType === 'ParMois' ? 'PAR_MOIS_' : ''}${dateDebut.replace(/\//g, '-')}_au_${dateFin.replace(/\//g, '-')}.xlsx`)
      toast.success('Rapport par vendeur exporté avec succès !')
    }
  }

  // Formatage des écarts (rouge si négatif)
  const renderEcart = (val: number) => {
    if (val < 0) {
      return <span className="text-red-600 font-bold">{val}</span>
    }
    return <span>{val}</span>
  }

  return (
    <div className="flex-1 flex flex-col bg-[#c0c0c0] font-sans select-none min-h-[620px]">
      {/* ======================================================================================== */}
      {/* VUE 1 : DIALOGUE OFFICIEL MS ACCESS [F33 Etat Controle Emballage Vide]                     */}
      {/* ======================================================================================== */}
      {viewMode === 'dialog' ? (
        <div className="flex-1 flex flex-col items-center justify-center p-2 sm:p-4 gap-3">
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
                <span>État Contrôle Emballages Vides</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-4 h-4 bg-[#ece9d8] text-black font-bold text-xs flex items-center justify-center border border-t-white border-l-white border-r-[#808080] border-b-[#808080] hover:bg-[#ff8080]"
              >
                ✕
              </button>
            </div>

            {/* Bannière bleue MS Access exacte : Etat Controle Emballages Vides */}
            <div className="bg-[#0000ff] text-white px-4 py-3 border-b-2 border-[#000080]">
              <h1
                className="text-2xl font-bold tracking-tight text-white drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]"
                style={{ fontFamily: 'Arial, sans-serif' }}
              >
                Etat Controle Emballages Vides
              </h1>
            </div>

            {/* Corps du dialogue */}
            <div className="p-3 sm:p-6 bg-[#ece9d8] flex flex-col sm:flex-row justify-between gap-4 sm:gap-6">
              {/* Colonne de gauche : Champs Date Début, Date Fin, Cadre Option */}
              <div className="flex-1 space-y-3.5 pt-1">
                {/* Date Début */}
                <div className="flex items-center gap-3">
                  <span className="font-bold text-xs text-[#800000] w-24">Date Debut:</span>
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
                  <span className="font-bold text-xs text-[#800000] w-24">Date Fin :</span>
                  <input
                    type="text"
                    value={dateFin}
                    onChange={(e) => setDateFin(e.target.value)}
                    className="w-40 px-2 py-1 text-xs font-bold text-black text-center focus:outline-none"
                    style={accessSunkenBoxStyle}
                  />
                </div>

                {/* ======================================================================== */}
                {/* Cadre Option (Par Chauffeur / Par Tournée)                              */}
                {/* ======================================================================== */}
                <div className="mt-3 border border-[#808080] p-3 relative bg-[#ece9d8] pt-4">
                  {/* Titre du cadre */}
                  <span className="absolute -top-2.5 left-3 bg-[#ece9d8] px-1 font-bold text-xs text-black">
                    Option
                  </span>

                  <div className="space-y-2.5">
                    {/* Option Par Chauffeur + Combobox */}
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={optParChauffeur}
                        onChange={(e) => {
                          setOptParChauffeur(e.target.checked)
                          if (e.target.checked) setOptParTournee(false)
                        }}
                        className="cursor-pointer"
                      />
                      <span className="font-bold text-xs text-black w-24">Par Vendeur</span>
                      <select
                        value={chauffeurFilter}
                        onChange={(e) => setChauffeurFilter(e.target.value)}
                        disabled={!optParChauffeur}
                        className="flex-1 px-1.5 py-0.5 text-xs font-bold text-black focus:outline-none cursor-pointer disabled:bg-gray-200"
                        style={accessSunkenBoxStyle}
                      >
                        <option value="">[Tous les Vendeurs]</option>
                        {vendeursList.map((c) => (
                          <option key={c.id} value={c.nom}>
                            {c.displayLabel}
                          </option>
                        ))}
                        {chauffeurFilter && !vendeursList.some((c) => c.nom === chauffeurFilter) && (
                          <option value={chauffeurFilter}>{chauffeurFilter} (Archivé)</option>
                        )}
                      </select>
                    </div>

                    {/* Option Par Tournée */}
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={optParTournee}
                        onChange={(e) => {
                          setOptParTournee(e.target.checked)
                          if (e.target.checked) setOptParChauffeur(false)
                        }}
                        className="cursor-pointer"
                      />
                      <span className="font-bold text-xs text-black w-24">Par Agence</span>
                      <select
                        value={tourneeFilter}
                        onChange={(e) => setTourneeFilter(e.target.value)}
                        disabled={!optParTournee}
                        className="flex-1 px-1.5 py-0.5 text-xs font-bold text-black focus:outline-none cursor-pointer disabled:bg-gray-200"
                        style={accessSunkenBoxStyle}
                      >
                        <option value="">[Toutes les Agences]</option>
                        {tourneeFilterOptions.map((t) => (
                          <option key={t.key} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                        {tourneeFilter && !tourneeFilterOptions.some((t) => t.value === tourneeFilter) && (
                          <option value={tourneeFilter}>{tourneeFilter} (Archivé)</option>
                        )}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Colonne de droite : Boutons MS Access 3D */}
              <div className="w-full sm:w-32 flex flex-row sm:flex-col flex-wrap gap-2 sm:gap-2.5 pt-1">
                {/* Bouton Imprimer (Standard) */}
                <button
                  type="button"
                  onClick={() => {
                    setReportType('Standard')
                    setViewMode('report')
                  }}
                  className="w-full py-1.5 px-2 text-xs font-bold text-black flex items-center justify-center gap-1.5 cursor-pointer shadow-xs active:translate-y-0.5 whitespace-nowrap"
                  style={accessRaisedBtnStyle}
                >
                  <Printer className="w-4 h-4 text-black shrink-0" />
                  <span>Imprimer</span>
                </button>

                {/* Bouton PAR MOIS */}
                <button
                  type="button"
                  onClick={() => {
                    setReportType('ParMois')
                    setViewMode('report')
                  }}
                  className="w-full py-1 text-[11px] font-bold text-black flex items-center justify-center cursor-pointer shadow-xs active:translate-y-0.5"
                  style={accessRaisedBtnStyle}
                >
                  <span className="border border-dotted border-black px-1.5 py-0.5">
                    PAR MOIS
                  </span>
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
              <span>SALGES • Contrôle Mouvements Emballages</span>
              <span className="font-bold">Contrôle Emballages Vides</span>
            </div>
          </div>

          {najahBridge && najahBridge.latestDate && (
            <div
              className="w-full max-w-[520px] bg-[#ece9d8] border-2 border-white shadow-md p-2.5 text-[11px]"
              style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}
            >
              <div className="flex items-center justify-between border-b border-[#aca899] pb-1 mb-1.5">
                <span className="font-bold text-[#000080] flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5" />
                  Pont Saisie Soir Emballages — Dernier J. {najahBridge.latestDate} (#{najahBridge.latestIdGeneral})
                </span>
                <Link
                  href="/admin/emballages-rendus?tab=f_general_saisie"
                  className="text-[10px] font-bold text-blue-700 underline hover:text-blue-900"
                >
                  Ouvrir Saisie Soir ↗
                </Link>
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                <div className="bg-white border border-[#7f9db9] px-2 py-1">
                  <div className="text-slate-500">Reste Garage Soir</div>
                  <div className="font-bold text-slate-900">
                    {embAbbr.fgTer} {najahBridge.latestResteGarage.ter} • {embAbbr.fgCPois} {najahBridge.latestResteGarage.cPois} • {embAbbr.fgCLait} {najahBridge.latestResteGarage.cLait}
                  </div>
                </div>
                <div className="bg-white border border-[#7f9db9] px-2 py-1">
                  <div className="text-slate-500">Envois Usine [Ret]</div>
                  <div className="font-bold text-blue-800">
                    {najahBridge.latestEnvoisUsine?.totalG ?? 0} u. ({embAbbr.fgPa} {najahBridge.latestEnvoisUsine?.pa ?? 0})
                  </div>
                </div>
                <div className="bg-white border border-[#7f9db9] px-2 py-1">
                  <div className="text-slate-500">Écart Brute</div>
                  <div
                    className={`font-bold ${
                      (najahBridge.latestBalanceBrute || 0) === 0
                        ? 'text-emerald-700'
                        : 'text-red-700'
                    }`}
                  >
                    {najahBridge.latestBalanceBrute ?? 0} caisses
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* ======================================================================================== */
        /* VUE 2 : ÉTAT OFFICIEL MS ACCESS "Etat de Controle Mvt Emballages" (Par Chauffeur / Par Tournée) */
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

              {/* Bascule Par Chauffeur / Par Tournée */}
              <div className="flex items-center gap-1 bg-white px-2 py-0.5 rounded border border-slate-300">
                <button
                  type="button"
                  onClick={() => {
                    setOptParTournee(false)
                    setOptParChauffeur(true)
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                    optParChauffeur ? 'bg-[#000080] text-white' : 'text-slate-600 hover:text-black'
                  }`}
                >
                  Par Vendeur
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOptParTournee(true)
                    setOptParChauffeur(false)
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                    optParTournee ? 'bg-[#000080] text-white' : 'text-slate-600 hover:text-black'
                  }`}
                >
                  Par Agence
                </button>
              </div>

              {/* Bascule Standard / PAR MOIS */}
              <div className="flex items-center gap-1 bg-white px-2 py-0.5 rounded border border-slate-300">
                <button
                  type="button"
                  onClick={() => setReportType('Standard')}
                  className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                    reportType === 'Standard' ? 'bg-[#000080] text-white' : 'text-slate-600 hover:text-black'
                  }`}
                >
                  Standard
                </button>
                <button
                  type="button"
                  onClick={() => setReportType('ParMois')}
                  className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                    reportType === 'ParMois' ? 'bg-[#000080] text-white' : 'text-slate-600 hover:text-black'
                  }`}
                >
                  PAR MOIS
                </button>
              </div>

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

              {optParTournee && (
                <div className="flex items-center gap-1 bg-white px-2 py-0.5 rounded border border-slate-300">
                  <span className="font-bold text-slate-700 text-[11px]">Page :</span>
                  <button
                    type="button"
                    onClick={() => setPageFilter('all')}
                    className={`px-1.5 py-0.5 text-[10px] font-bold rounded cursor-pointer ${pageFilter === 'all' ? 'bg-[#000080] text-white' : 'text-slate-600'}`}
                  >
                    Toutes
                  </button>
                  <button
                    type="button"
                    onClick={() => setPageFilter(1)}
                    className={`px-1.5 py-0.5 text-[10px] font-bold rounded cursor-pointer ${pageFilter === 1 ? 'bg-[#000080] text-white' : 'text-slate-600'}`}
                  >
                    P.1
                  </button>
                  <button
                    type="button"
                    onClick={() => setPageFilter(2)}
                    className={`px-1.5 py-0.5 text-[10px] font-bold rounded cursor-pointer ${pageFilter === 2 ? 'bg-[#000080] text-white' : 'text-slate-600'}`}
                  >
                    P.2
                  </button>
                </div>
              )}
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
                <span>Imprimer (A4 Paysage)</span>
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
                placeholder={optParTournee ? 'Filtrer agence...' : 'Filtrer vendeur...'}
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

          {/* Corps de l'état imprimable MS Access (A4 Paysage) */}
          <div className="flex-1 p-5 max-w-[1250px] mx-auto w-full bg-white print:p-0">
            {/* En-tête de l'état (Captures 1 & 2) */}
            <div className="flex items-start justify-between pb-1 font-sans">
              <div>
                <div className="font-bold text-xs text-black">Dépositaire Danone Nador</div>
                <div className="text-xs text-black font-bold mt-2">
                  Du &nbsp; {dateDebut} &nbsp; Au &nbsp; {dateFin}
                </div>
              </div>

              <div className="text-center">
                <h1 className="text-xl font-bold tracking-tight text-black">
                  Etat de Controle Mvt Emballages {optParTournee ? 'Par Agence' : 'Par vendeur'}
                  {reportType === 'ParMois' && ' (PAR MOIS)'}
                </h1>
              </div>

              <div className="text-right text-xs font-bold text-black">
                <div>Editer le: &nbsp; {dateFin} 15:56</div>
              </div>
            </div>

            {/* Bandeau de rapprochement Saisie Soir (Flux Live filtrés sur la période) */}
            {livePeriodTotals.days > 0 && (
              <div className="mt-2 mb-3 border border-slate-400 bg-slate-50 px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2 print:border print:border-black print:bg-white">
                <div className="font-bold text-slate-800">
                  Rapprochement Saisie Soir (Du {dateDebut} Au {dateFin}) :{' '}
                  <span className="text-[#000080]">{livePeriodTotals.days} journée(s)</span>
                </div>
                <div className="flex flex-wrap items-center gap-4 font-mono text-[11px]">
                  <span>
                    Veille+Agences: <strong>{livePeriodTotals.gro}</strong> u.
                  </span>
                  <span>
                    Envois Usine [Ret]: <strong className="text-blue-700">{livePeriodTotals.ret}</strong> u.
                  </span>
                  <span>
                    Dernier Reste Garage: <strong className="text-indigo-700">{livePeriodTotals.lastGarage}</strong> u.
                  </span>
                  <span>
                    Solde Brute:{' '}
                    <strong className={livePeriodTotals.brute === 0 ? 'text-emerald-700' : 'text-red-700'}>
                      {livePeriodTotals.brute > 0 ? `+${livePeriodTotals.brute}` : livePeriodTotals.brute}
                    </strong>{' '}
                    ({formatAmount(livePeriodTotals.dh)} DH)
                  </span>
                </div>
              </div>
            )}

            {/* Tableau matriciel mensuel (affiché en mode PAR MOIS) */}
            {reportType === 'ParMois' && (
              <div className="mt-2 mb-4 border border-black bg-white">
                <div className="bg-[#000080] text-white px-2.5 py-1 text-xs font-bold flex items-center justify-between print:bg-slate-200 print:text-black print:border-b print:border-black">
                  <span>Synthèse Mensuelle des Mouvements Emballages — PAR MOIS (Saisie Soir)</span>
                  <span>{liveMonthlyRows.length} mois</span>
                </div>
                {liveMonthlyRows.length === 0 ? (
                  <div className="p-3 text-center text-xs text-slate-600">
                    Aucune donnée Saisie Soir trouvée sur la période {dateDebut} → {dateFin}.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-[10px] font-sans">
                      <thead>
                        <tr className="border-b border-black bg-slate-100 font-bold text-slate-900">
                          <th className="px-2 py-1 text-left border-r border-slate-300">Mois</th>
                          <th className="px-2 py-1 text-center border-r border-slate-300">Nb Jours</th>
                          <th className="px-2 py-1 text-center border-r border-slate-300">{embAbbr.fgC32} (Gro / Ret / Éc)</th>
                          <th className="px-2 py-1 text-center border-r border-slate-300">{embAbbr.fgTer} (Gro / Ret / Éc)</th>
                          <th className="px-2 py-1 text-center border-r border-slate-300">{embAbbr.fgCPois} (Gro / Ret / Éc)</th>
                          <th className="px-2 py-1 text-center border-r border-slate-300">{embAbbr.fgCLait} (Gro / Ret / Éc)</th>
                          <th className="px-2 py-1 text-right border-r border-slate-300">{embAbbr.fgPa} (Usine)</th>
                          <th className="px-2 py-1 text-right border-r border-slate-300">Écart Brute</th>
                          <th className="px-2 py-1 text-right">Impact DH</th>
                        </tr>
                      </thead>
                      <tbody>
                        {liveMonthlyRows.map((m) => {
                          const ecC32 = -m.grossistes.c32 + m.retours.c32 + m.resteGarage.c32
                          const ecC24 = -m.grossistes.ter + m.retours.ter + m.resteGarage.ter
                          const ecD40 = -m.grossistes.cPois + m.retours.cPois + m.resteGarage.cPois
                          const ecCAL = -m.grossistes.cLait + m.retours.cLait + m.resteGarage.cLait
                          return (
                            <tr key={m.key} className="border-b border-slate-200 hover:bg-yellow-50">
                              <td className="px-2 py-1 font-bold text-black border-r border-slate-200">{m.label}</td>
                              <td className="px-2 py-1 text-center border-r border-slate-200">{m.daysCount}</td>
                              <td className="px-2 py-1 text-center border-r border-slate-200 font-mono">
                                {m.grossistes.c32} / {m.retours.c32} / {renderEcart(ecC32)}
                              </td>
                              <td className="px-2 py-1 text-center border-r border-slate-200 font-mono">
                                {m.grossistes.ter} / {m.retours.ter} / {renderEcart(ecC24)}
                              </td>
                              <td className="px-2 py-1 text-center border-r border-slate-200 font-mono">
                                {m.grossistes.cPois} / {m.retours.cPois} / {renderEcart(ecD40)}
                              </td>
                              <td className="px-2 py-1 text-center border-r border-slate-200 font-mono">
                                {m.grossistes.cLait} / {m.retours.cLait} / {renderEcart(ecCAL)}
                              </td>
                              <td className="px-2 py-1 text-right border-r border-slate-200 font-semibold">{m.retours.pa}</td>
                              <td className="px-2 py-1 text-right border-r border-slate-200 font-bold">
                                {renderEcart(m.balanceBrute)}
                              </td>
                              <td className="px-2 py-1 text-right font-bold">{formatAmount(m.balanceDH)} DH</td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* ================================================================================== */}
            {/* 1. TABLEAU PAR TOURNÉE (Captures 1 & 2 Tournées)                                   */}
            {/* ================================================================================== */}
            {optParTournee ? (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full border-collapse text-[10px] font-sans">
                  <thead>
                    <tr className="border-t-2 border-b border-black font-bold text-black text-center">
                      <th className="px-2 py-1 text-left w-36 border-r border-slate-300">
                        Agence
                      </th>
                      <th colSpan={3} className="px-1 py-1 border-r border-slate-300 bg-slate-50">
                        {embAbbr.c24}
                      </th>
                      <th colSpan={3} className="px-1 py-1 border-r border-slate-300 bg-slate-50">
                        {embAbbr.d40}
                      </th>
                      <th colSpan={3} className="px-1 py-1 border-r border-slate-300 bg-slate-50">
                        {embAbbr.cplf}
                      </th>
                      <th colSpan={3} className="px-1 py-1 border-r border-slate-300 bg-slate-50">
                        {embAbbr.tetra}
                      </th>
                      <th colSpan={3} className="px-1 py-1 border-r border-slate-300 bg-slate-50">
                        {embAbbr.palette}
                      </th>
                      <th colSpan={3} className="px-1 py-1 border-r border-slate-300 bg-slate-50">
                        {embAbbr.cLait}
                      </th>
                      <th className="px-1 py-1 bg-slate-50 w-12 text-right">
                        Ecart.T
                      </th>
                    </tr>

                    <tr className="border-b-2 border-black font-bold text-[9px] text-slate-800 text-center">
                      <th className="border-r border-slate-300" />
                      {/* CASIER 24 */}
                      <th className="px-1 py-0.5 w-11 text-right">Depart</th>
                      <th className="px-1 py-0.5 w-11 text-right">Retour</th>
                      <th className="px-1 py-0.5 w-11 text-right border-r border-slate-300">Ecart</th>
                      {/* D40 HAUT */}
                      <th className="px-1 py-0.5 w-11 text-right">Depart</th>
                      <th className="px-1 py-0.5 w-11 text-right">Retour</th>
                      <th className="px-1 py-0.5 w-11 text-right border-r border-slate-300">Ecart</th>
                      {/* C.PLF */}
                      <th className="px-1 py-0.5 w-9 text-right">Depart</th>
                      <th className="px-1 py-0.5 w-9 text-right">Retour</th>
                      <th className="px-1 py-0.5 w-9 text-right border-r border-slate-300">Ecart</th>
                      {/* Casier Tetra */}
                      <th className="px-1 py-0.5 w-9 text-right">Depart</th>
                      <th className="px-1 py-0.5 w-9 text-right">Retour</th>
                      <th className="px-1 py-0.5 w-9 text-right border-r border-slate-300">Ecart</th>
                      {/* PALETTE EN BOIS */}
                      <th className="px-1 py-0.5 w-9 text-right">Depart</th>
                      <th className="px-1 py-0.5 w-9 text-right">Retour</th>
                      <th className="px-1 py-0.5 w-9 text-right border-r border-slate-300">Ecart</th>
                      {/* C. A LAIT */}
                      <th className="px-1 py-0.5 w-9 text-right">Depart</th>
                      <th className="px-1 py-0.5 w-9 text-right">Retour</th>
                      <th className="px-1 py-0.5 w-9 text-right border-r border-slate-300">Ecart</th>
                      {/* Ecart.T */}
                      <th className="px-1 py-0.5 text-right font-bold text-black">Ecart.T</th>
                    </tr>
                  </thead>

                  <tbody>
                    {/* -------------------------------------------------------------------------- */}
                    {/* GROUPE 1 : TypeTrn 'D'                                                     */}
                    {/* -------------------------------------------------------------------------- */}
                    {group1Tournees.length > 0 && (
                      <>
                        {group1Tournees.map((r) => (
                          <tr key={r.codeTournee} className="border-b border-gray-200 hover:bg-yellow-50">
                            <td className="px-1.5 py-0.5 font-bold text-black border-r border-slate-200 truncate">
                              <span className="border border-slate-300 px-1 py-0.2 rounded bg-white inline-block w-full">
                                {r.nomTournee}
                              </span>
                            </td>
                            {/* CASIER 24 */}
                            <td className="px-1 py-0.5 text-right">{r.c24Dep}</td>
                            <td className="px-1 py-0.5 text-right">{r.c24Ret}</td>
                            <td className="px-1 py-0.5 text-right border-r border-slate-200 font-bold">{renderEcart(r.c24Ecart)}</td>
                            {/* D40 HAUT */}
                            <td className="px-1 py-0.5 text-right">{r.d40Dep}</td>
                            <td className="px-1 py-0.5 text-right">{r.d40Ret}</td>
                            <td className="px-1 py-0.5 text-right border-r border-slate-200 font-bold">{renderEcart(r.d40Ecart)}</td>
                            {/* C.PLF */}
                            <td className="px-1 py-0.5 text-right text-gray-500">{r.cplfDep}</td>
                            <td className="px-1 py-0.5 text-right text-gray-500">{r.cplfRet}</td>
                            <td className="px-1 py-0.5 text-right border-r border-slate-200 text-gray-500">{r.cplfEcart}</td>
                            {/* Casier Tetra */}
                            <td className="px-1 py-0.5 text-right text-gray-500">{r.tetraDep}</td>
                            <td className="px-1 py-0.5 text-right text-gray-500">{r.tetraRet}</td>
                            <td className="px-1 py-0.5 text-right border-r border-slate-200 text-gray-500">{r.tetraEcart}</td>
                            {/* PALETTE EN BOIS */}
                            <td className="px-1 py-0.5 text-right text-gray-500">{r.palDep}</td>
                            <td className="px-1 py-0.5 text-right text-gray-500">{r.palRet}</td>
                            <td className="px-1 py-0.5 text-right border-r border-slate-200 text-gray-500">{r.palEcart}</td>
                            {/* C. A LAIT */}
                            <td className="px-1 py-0.5 text-right">{r.cLaitDep}</td>
                            <td className="px-1 py-0.5 text-right">{r.cLaitRet}</td>
                            <td className="px-1 py-0.5 text-right border-r border-slate-200 font-bold">{renderEcart(r.cLaitEcart)}</td>
                            {/* Ecart.T */}
                            <td className="px-1 py-0.5 text-right font-bold">{renderEcart(r.ecartT)}</td>
                          </tr>
                        ))}

                        {/* Sous-total Groupe 1 */}
                        <tr className="border-t border-b-2 border-black bg-slate-100 font-bold text-[10px]">
                          <td className="px-2 py-1 text-black border-r border-slate-300">
                            Sous-total Groupe 1
                          </td>
                          <td className="px-1 py-1 text-right">{subtotalGroup1.c24Dep}</td>
                          <td className="px-1 py-1 text-right">{subtotalGroup1.c24Ret}</td>
                          <td className="px-1 py-1 text-right border-r border-slate-300">{renderEcart(subtotalGroup1.c24Ecart)}</td>

                          <td className="px-1 py-1 text-right">{subtotalGroup1.d40Dep}</td>
                          <td className="px-1 py-1 text-right">{subtotalGroup1.d40Ret}</td>
                          <td className="px-1 py-1 text-right border-r border-slate-300">{renderEcart(subtotalGroup1.d40Ecart)}</td>

                          <td className="px-1 py-1 text-right text-gray-500">0</td>
                          <td className="px-1 py-1 text-right text-gray-500">0</td>
                          <td className="px-1 py-1 text-right border-r border-slate-300 text-gray-500">0</td>

                          <td className="px-1 py-1 text-right text-gray-500">0</td>
                          <td className="px-1 py-1 text-right text-gray-500">0</td>
                          <td className="px-1 py-1 text-right border-r border-slate-300 text-gray-500">0</td>

                          <td className="px-1 py-1 text-right text-gray-500">0</td>
                          <td className="px-1 py-1 text-right text-gray-500">0</td>
                          <td className="px-1 py-1 text-right border-r border-slate-300 text-gray-500">0</td>

                          <td className="px-1 py-1 text-right">{subtotalGroup1.cLaitDep}</td>
                          <td className="px-1 py-1 text-right">{subtotalGroup1.cLaitRet}</td>
                          <td className="px-1 py-1 text-right border-r border-slate-300">{renderEcart(subtotalGroup1.cLaitEcart)}</td>

                          <td className="px-1 py-1 text-right font-black text-black">{renderEcart(subtotalGroup1.ecartT)}</td>
                        </tr>

                        {/* Séparateur de page / groupe */}
                        <tr>
                          <td colSpan={20} className="py-2 bg-slate-200/40" />
                        </tr>
                      </>
                    )}

                    {/* -------------------------------------------------------------------------- */}
                    {/* GROUPE 2 : TypeTrn 'G'                                                     */}
                    {/* -------------------------------------------------------------------------- */}
                    {group2Tournees.length > 0 && (
                      <>
                        {group2Tournees.map((r) => (
                          <tr key={r.codeTournee} className="border-b border-gray-200 hover:bg-yellow-50">
                            <td className="px-1.5 py-0.5 font-bold text-black border-r border-slate-200 truncate">
                              <span className="border border-slate-300 px-1 py-0.2 rounded bg-white inline-block w-full">
                                {r.nomTournee}
                              </span>
                            </td>
                            {/* CASIER 24 */}
                            <td className="px-1 py-0.5 text-right">{r.c24Dep}</td>
                            <td className="px-1 py-0.5 text-right">{r.c24Ret}</td>
                            <td className="px-1 py-0.5 text-right border-r border-slate-200 font-bold">{renderEcart(r.c24Ecart)}</td>
                            {/* D40 HAUT */}
                            <td className="px-1 py-0.5 text-right">{r.d40Dep}</td>
                            <td className="px-1 py-0.5 text-right">{r.d40Ret}</td>
                            <td className="px-1 py-0.5 text-right border-r border-slate-200 font-bold">{renderEcart(r.d40Ecart)}</td>
                            {/* C.PLF */}
                            <td className="px-1 py-0.5 text-right text-gray-500">{r.cplfDep}</td>
                            <td className="px-1 py-0.5 text-right text-gray-500">{r.cplfRet}</td>
                            <td className="px-1 py-0.5 text-right border-r border-slate-200 text-gray-500">{r.cplfEcart}</td>
                            {/* Casier Tetra */}
                            <td className="px-1 py-0.5 text-right text-gray-500">{r.tetraDep}</td>
                            <td className="px-1 py-0.5 text-right text-gray-500">{r.tetraRet}</td>
                            <td className="px-1 py-0.5 text-right border-r border-slate-200 text-gray-500">{r.tetraEcart}</td>
                            {/* PALETTE EN BOIS */}
                            <td className="px-1 py-0.5 text-right text-gray-500">{r.palDep}</td>
                            <td className="px-1 py-0.5 text-right text-gray-500">{r.palRet}</td>
                            <td className="px-1 py-0.5 text-right border-r border-slate-200 text-gray-500">{r.palEcart}</td>
                            {/* C. A LAIT */}
                            <td className="px-1 py-0.5 text-right">{r.cLaitDep}</td>
                            <td className="px-1 py-0.5 text-right">{r.cLaitRet}</td>
                            <td className="px-1 py-0.5 text-right border-r border-slate-200 font-bold">{renderEcart(r.cLaitEcart)}</td>
                            {/* Ecart.T */}
                            <td className="px-1 py-0.5 text-right font-bold">{renderEcart(r.ecartT)}</td>
                          </tr>
                        ))}

                        {/* Sous-total Groupe 2 */}
                        <tr className="border-t border-b-2 border-black bg-slate-100 font-bold text-[10px]">
                          <td className="px-2 py-1 text-black border-r border-slate-300">
                            Sous-total Groupe 2
                          </td>
                          <td className="px-1 py-1 text-right">{subtotalGroup2.c24Dep}</td>
                          <td className="px-1 py-1 text-right">{subtotalGroup2.c24Ret}</td>
                          <td className="px-1 py-1 text-right border-r border-slate-300">{renderEcart(subtotalGroup2.c24Ecart)}</td>

                          <td className="px-1 py-1 text-right">{subtotalGroup2.d40Dep}</td>
                          <td className="px-1 py-1 text-right">{subtotalGroup2.d40Ret}</td>
                          <td className="px-1 py-1 text-right border-r border-slate-300">{renderEcart(subtotalGroup2.d40Ecart)}</td>

                          <td className="px-1 py-1 text-right text-gray-500">0</td>
                          <td className="px-1 py-1 text-right text-gray-500">0</td>
                          <td className="px-1 py-1 text-right border-r border-slate-300 text-gray-500">0</td>

                          <td className="px-1 py-1 text-right text-gray-500">0</td>
                          <td className="px-1 py-1 text-right text-gray-500">0</td>
                          <td className="px-1 py-1 text-right border-r border-slate-300 text-gray-500">0</td>

                          <td className="px-1 py-1 text-right text-gray-500">0</td>
                          <td className="px-1 py-1 text-right text-gray-500">0</td>
                          <td className="px-1 py-1 text-right border-r border-slate-300 text-gray-500">0</td>

                          <td className="px-1 py-1 text-right">{subtotalGroup2.cLaitDep}</td>
                          <td className="px-1 py-1 text-right">{subtotalGroup2.cLaitRet}</td>
                          <td className="px-1 py-1 text-right border-r border-slate-300">{renderEcart(subtotalGroup2.cLaitEcart)}</td>

                          <td className="px-1 py-1 text-right font-black text-black">{renderEcart(subtotalGroup2.ecartT)}</td>
                        </tr>
                      </>
                    )}
                  </tbody>

                  {/* Ligne TOTAL GÉNÉRAL (Capture 2 exacte : 7025 / 6825 / 200 | 13847 / 13754 / 93 | 1294 / 1303 / -9 | 284) */}
                  <tfoot>
                    <tr className="border-t-2 border-b-2 border-black bg-white font-black text-[11px]">
                      <td className="px-2 py-1.5 text-black border-r border-slate-300">
                        Total
                      </td>
                      {/* CASIER 24 */}
                      <td className="px-1 py-1 text-right">{grandTotalTournees.c24Dep}</td>
                      <td className="px-1 py-1 text-right">{grandTotalTournees.c24Ret}</td>
                      <td className="px-1 py-1 text-right border-r border-slate-300">{renderEcart(grandTotalTournees.c24Ecart)}</td>
                      {/* D40 HAUT */}
                      <td className="px-1 py-1 text-right">{grandTotalTournees.d40Dep}</td>
                      <td className="px-1 py-1 text-right">{grandTotalTournees.d40Ret}</td>
                      <td className="px-1 py-1 text-right border-r border-slate-300">{renderEcart(grandTotalTournees.d40Ecart)}</td>
                      {/* C.PLF */}
                      <td className="px-1 py-1 text-right text-gray-500">0</td>
                      <td className="px-1 py-1 text-right text-gray-500">0</td>
                      <td className="px-1 py-1 text-right border-r border-slate-300 text-gray-500">0</td>
                      {/* Casier Tetra */}
                      <td className="px-1 py-1 text-right text-gray-500">0</td>
                      <td className="px-1 py-1 text-right text-gray-500">0</td>
                      <td className="px-1 py-1 text-right border-r border-slate-300 text-gray-500">0</td>
                      {/* PALETTE EN BOIS */}
                      <td className="px-1 py-1 text-right text-gray-500">0</td>
                      <td className="px-1 py-1 text-right text-gray-500">0</td>
                      <td className="px-1 py-1 text-right border-r border-slate-300 text-gray-500">0</td>
                      {/* C. A LAIT */}
                      <td className="px-1 py-1 text-right">{grandTotalTournees.cLaitDep}</td>
                      <td className="px-1 py-1 text-right">{grandTotalTournees.cLaitRet}</td>
                      <td className="px-1 py-1 text-right border-r border-slate-300">{renderEcart(grandTotalTournees.cLaitEcart)}</td>
                      {/* Ecart.T */}
                      <td className="px-1 py-1 text-right text-black font-black text-xs">{renderEcart(grandTotalTournees.ecartT)}</td>
                    </tr>
                  </tfoot>
                </table>

                {/* Pied de page A4 Access */}
                <div className="flex justify-between items-center text-[10px] text-gray-600 font-bold mt-4 border-t border-slate-300 pt-2">
                  <span>dimanche 8 novembre 2026</span>
                  <span>Page 1 sur 2 / Page 2 sur 2</span>
                </div>
              </div>
            ) : (
              /* ================================================================================== */
              /* 2. TABLEAU PAR CHAUFFEUR (Captures 2 & 3 Chauffeur)                                */
              /* ================================================================================== */
              <div className="mt-3 overflow-x-auto">
                <table className="w-full border-collapse text-[11px] font-sans">
                  <thead>
                    <tr className="border-t-2 border-b border-black font-bold text-black text-center">
                      <th className="px-2 py-1 text-left w-36 border-r border-slate-300">
                        Vendeur
                      </th>
                      <th colSpan={3} className="px-1 py-1 border-r border-slate-300 bg-slate-50">
                        {embAbbr.cplf}
                      </th>
                      <th colSpan={3} className="px-1 py-1 border-r border-slate-300 bg-slate-50">
                        {embAbbr.d40}
                      </th>
                      <th colSpan={3} className="px-1 py-1 border-r border-slate-300 bg-slate-50">
                        {embAbbr.c24}
                      </th>
                      <th colSpan={3} className="px-1 py-1 border-r border-slate-300 bg-slate-50">
                        {embAbbr.tetra}
                      </th>
                      <th colSpan={3} className="px-1 py-1 border-r border-slate-300 bg-slate-50">
                        {embAbbr.palette}
                      </th>
                      <th colSpan={3} className="px-1 py-1 bg-slate-50">
                        {embAbbr.cLait}
                      </th>
                    </tr>

                    <tr className="border-b-2 border-black font-bold text-[10px] text-slate-800 text-center">
                      <th className="border-r border-slate-300" />
                      {/* Corbeille */}
                      <th className="px-1 py-0.5 w-12 text-right">Depart</th>
                      <th className="px-1 py-0.5 w-12 text-right">Retour</th>
                      <th className="px-1 py-0.5 w-12 text-right border-r border-slate-300">Ecart</th>
                      {/* Casier */}
                      <th className="px-1 py-0.5 w-12 text-right">Depart</th>
                      <th className="px-1 py-0.5 w-12 text-right">Retour</th>
                      <th className="px-1 py-0.5 w-12 text-right border-r border-slate-300">Ecart</th>
                      {/* Casier 24 (legacy: casier32) */}
                      <th className="px-1 py-0.5 w-10 text-right">Depart</th>
                      <th className="px-1 py-0.5 w-10 text-right">Retour</th>
                      <th className="px-1 py-0.5 w-10 text-right border-r border-slate-300">Ecart</th>
                      {/* Casier Tetra */}
                      <th className="px-1 py-0.5 w-10 text-right">Depart</th>
                      <th className="px-1 py-0.5 w-10 text-right">Retour</th>
                      <th className="px-1 py-0.5 w-10 text-right border-r border-slate-300">Ecart</th>
                      {/* Palette en Bois (legacy: square) */}
                      <th className="px-1 py-0.5 w-10 text-right">Depart</th>
                      <th className="px-1 py-0.5 w-10 text-right">Retour</th>
                      <th className="px-1 py-0.5 w-10 text-right border-r border-slate-300">Ecart</th>
                      {/* CASSIER A LIT */}
                      <th className="px-1 py-0.5 w-10 text-right">Depart</th>
                      <th className="px-1 py-0.5 w-10 text-right">Retour</th>
                      <th className="px-1 py-0.5 w-10 text-right">Ecart</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredChauffeurs.map((r, idx) => (
                      <tr key={`${r.code}-${idx}`} className="border-b border-gray-200 hover:bg-yellow-50">
                        <td className="px-1.5 py-0.5 font-bold text-black border-r border-slate-200 truncate">
                          <span className="border border-slate-300 px-1 py-0.2 rounded bg-white inline-block w-full">
                            {r.nom}
                          </span>
                        </td>
                        {/* Corbeille */}
                        <td className="px-1 py-0.5 text-right">{r.corbDep}</td>
                        <td className="px-1 py-0.5 text-right">{r.corbRet}</td>
                        <td className="px-1 py-0.5 text-right border-r border-slate-200 font-bold">{renderEcart(r.corbEcart)}</td>
                        {/* Casier D40 */}
                        <td className="px-1 py-0.5 text-right">{r.casierDep}</td>
                        <td className="px-1 py-0.5 text-right">{r.casierRet}</td>
                        <td className="px-1 py-0.5 text-right border-r border-slate-200 font-bold">{renderEcart(r.casierEcart)}</td>
                        {/* Casier 24 */}
                        <td className="px-1 py-0.5 text-right text-gray-500">{r.casier32Dep}</td>
                        <td className="px-1 py-0.5 text-right text-gray-500">{r.casier32Ret}</td>
                        <td className="px-1 py-0.5 text-right border-r border-slate-200 text-gray-500">{r.casier32Ecart}</td>
                        {/* Casier Tetra */}
                        <td className="px-1 py-0.5 text-right text-gray-500">{r.tetraDep}</td>
                        <td className="px-1 py-0.5 text-right text-gray-500">{r.tetraRet}</td>
                        <td className="px-1 py-0.5 text-right border-r border-slate-200 text-gray-500">{r.tetraEcart}</td>
                        {/* Palette en Bois */}
                        <td className="px-1 py-0.5 text-right text-gray-500">{r.squareDep}</td>
                        <td className="px-1 py-0.5 text-right text-gray-500">{r.squareRet}</td>
                        <td className="px-1 py-0.5 text-right border-r border-slate-200 text-gray-500">{r.squareEcart}</td>
                        {/* C. A LAIT */}
                        <td className="px-1 py-0.5 text-right">{r.cLitDep}</td>
                        <td className="px-1 py-0.5 text-right">{r.cLitRet}</td>
                        <td className="px-1 py-0.5 text-right font-bold">{renderEcart(r.cLitEcart)}</td>
                      </tr>
                    ))}
                  </tbody>

                  {/* Ligne TOTAL GÉNÉRAL Chauffeurs */}
                  <tfoot>
                    <tr className="border-t-2 border-b-2 border-black bg-white font-black text-xs">
                      <td className="px-2 py-1.5 text-black border-r border-slate-300">
                        Total
                      </td>
                      {/* Corbeille */}
                      <td className="px-1 py-1 text-right">{totalsChauffeurs.corbDep}</td>
                      <td className="px-1 py-1 text-right">{totalsChauffeurs.corbRet}</td>
                      <td className="px-1 py-1 text-right border-r border-slate-300">{renderEcart(totalsChauffeurs.corbEcart)}</td>
                      {/* Casier D40 */}
                      <td className="px-1 py-1 text-right">{totalsChauffeurs.casierDep}</td>
                      <td className="px-1 py-1 text-right">{totalsChauffeurs.casierRet}</td>
                      <td className="px-1 py-1 text-right border-r border-slate-300">{renderEcart(totalsChauffeurs.casierEcart)}</td>
                      {/* Casier 24 */}
                      <td className="px-1 py-1 text-right text-gray-500">0</td>
                      <td className="px-1 py-1 text-right text-gray-500">0</td>
                      <td className="px-1 py-1 text-right border-r border-slate-300 text-gray-500">0</td>
                      {/* Casier Tetra */}
                      <td className="px-1 py-1 text-right text-gray-500">0</td>
                      <td className="px-1 py-1 text-right text-gray-500">0</td>
                      <td className="px-1 py-1 text-right border-r border-slate-300 text-gray-500">0</td>
                      {/* Palette en Bois */}
                      <td className="px-1 py-1 text-right text-gray-500">0</td>
                      <td className="px-1 py-1 text-right text-gray-500">0</td>
                      <td className="px-1 py-1 text-right border-r border-slate-300 text-gray-500">0</td>
                      {/* C. A LAIT */}
                      <td className="px-1 py-1 text-right">{totalsChauffeurs.cLitDep}</td>
                      <td className="px-1 py-1 text-right">{totalsChauffeurs.cLitRet}</td>
                      <td className="px-1 py-1 text-right">{renderEcart(totalsChauffeurs.cLitEcart)}</td>
                    </tr>
                  </tfoot>
                </table>

                {/* Pied de page A4 Access */}
                <div className="flex justify-between items-center text-[10px] text-gray-600 font-bold mt-4 border-t border-slate-300 pt-2">
                  <span>dimanche 8 novembre 2026</span>
                  <span>Page 1 sur 2 / Page 2 sur 2</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}


    </div>
  )
}
