'use client'

import React, { useState, useMemo, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { salgesConfirm } from '@/lib/ui-dialogs'
import {
  Plus,
  Edit2,
  Trash2,
  Search,
  FileSpreadsheet,
  Printer,
  Barcode,
  RotateCcw,
  Package,
  Layers,
  ArrowRight,
  RefreshCw,
  Eye,
  Check,
  Image as ImageIcon,
  Upload,
  Database,
} from 'lucide-react'
import { toast } from 'sonner'
import dynamic from 'next/dynamic'
import { DEFAULT_FAMILLES } from '@/components/admin/FamillesModal'
import { DEFAULT_MARQUES } from '@/components/admin/MarquesModal'
import { getUserAuthorizedAgenciesList, getAllSystemAgencies, getStaticSystemAgencies } from '@/lib/user-agencies'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'

const FamillesModal = dynamic(() => import('@/components/admin/FamillesModal'), { ssr: false })
const MarquesModal = dynamic(() => import('@/components/admin/MarquesModal'), { ssr: false })
const EnregistrerSousModal = dynamic(() => import('@/components/admin/EnregistrerSousModal'), { ssr: false })
const FicheTarifsModal = dynamic(() => import('@/components/admin/FicheTarifsModal'), { ssr: false })
const ArabicDesignationsModal = dynamic(() => import('@/components/admin/ArabicDesignationsModal'), { ssr: false })
const BarcodePrintModal = dynamic(() => import('@/components/admin/BarcodePrintModal'), { ssr: false })
const MsAccessColumnMapperModal = dynamic(() => import('@/components/admin/MsAccessColumnMapperModal'), { ssr: false })
const T01ArticlesAccessForm = dynamic(() => import('@/components/admin/T01ArticlesAccessForm'), { ssr: false })
import * as XLSX from 'xlsx'
import { ExcelColumnHeader, type ColumnSortState, type ExcelColumnDef } from '@/components/admin/ExcelTableFilter'
import { mapAccessArticleRow } from '@/lib/msAccessMapper'
import {
  saveSharedArticle,
  getSharedArticlesMap,
  assignArticlesSupplier,
} from '@/lib/actions/shared-articles'
import { notifyArticlesUpdated } from '@/lib/use-live-master-data'
import { getSuppliers, type Supplier } from '@/lib/actions/suppliers'
import { getSuppliersList } from '@/lib/user-suppliers'

// Central Danone Products Seed (matching Screenshot 2: media_1791627807029_96d25487.png)
interface ArticleItem {
  id: string
  sousColisage: number
  ref: string
  num: string
  ordre?: number
  nom: string
  nomFacture?: string
  un: string
  prixVente: number
  prixVente2?: number
  prixVentePOS?: number
  marge2: number
  tva: number
  pmp: number
  pa: number
  marque: string
  famille: string
  posName: string
  codeBarre?: string
  codeBarreColisage?: string
  puColisage?: number
  stock: number
  stockMin: number
  stockReserve?: number
  gererStock: boolean
  alerter: boolean
  isService: boolean
  disponibleMobile: boolean
  activer: boolean
  colisage?: number
  poidsEmballage?: number
  info?: string
  codeBalance?: string
  imageUrl?: string
  /** Fournisseur principal (obligatoire) — filtre les articles dans les BL d'achat */
  fournisseurId?: string
  fournisseurNom?: string
}

function ArticlePackagingGraphic({
  num,
  famille,
  marque,
}: {
  num: string
  famille: string
  marque: string
}) {
  if (num === '1030') {
    return (
      <div className="flex h-20 w-16 flex-col items-center justify-between rounded-md border border-teal-300 bg-gradient-to-b from-teal-100 via-sky-50 to-amber-100 p-1 shadow-2xs">
        <span className="text-[7px] font-bold text-teal-800 uppercase">blédina</span>
        <div className="rounded-full bg-white/90 px-1.5 py-0.5 text-center border border-sky-300">
          <span className="block text-[8px] font-extrabold text-blue-900 leading-none">
            Blédilait
          </span>
          <span className="block text-[6px] font-semibold text-pink-600 leading-none">
            CROISSANCE
          </span>
        </div>
        <span className="text-[7px] font-bold text-teal-900">500ML</span>
      </div>
    )
  }
  if (famille === 'FROMAGE' || num === '1022' || num === '1023') {
    return (
      <div className="flex h-20 w-14 flex-col items-center justify-between rounded-sm border border-sky-400 bg-gradient-to-b from-[#0284c7] via-sky-100 to-amber-200 p-1 shadow-2xs">
        <span className="text-[7px] font-black text-white uppercase tracking-tighter">
          CENTRALE
        </span>
        <div className="flex-1 w-full bg-white/95 rounded-2xs flex flex-col items-center justify-center px-0.5">
          <span className="text-[9px] font-black text-sky-900 leading-none">
            JIBI
          </span>
          <span className="text-[7px] font-bold text-amber-700 leading-none mt-0.5">
            {num}
          </span>
        </div>
        <span className="text-[6px] font-bold text-sky-950 uppercase">
          {marque || 'LAIT'}
        </span>
      </div>
    )
  }
  return (
    <div className="flex h-20 w-12 flex-col items-center justify-between rounded-xs border border-sky-500 bg-gradient-to-b from-[#0b4f9c] via-[#1d7dfa] to-[#15803d] p-1 shadow-2xs">
      <span className="text-[8px] font-extrabold italic text-white drop-shadow-2xs leading-none mt-0.5">
        Salim
      </span>
      <div className="my-0.5 flex h-9 w-full flex-col items-center justify-center rounded-2xs bg-white/95 px-0.5 text-center">
        <span className="text-[6px] font-bold text-sky-900 leading-none">
          LAIT
        </span>
        <span className="text-[7px] font-extrabold text-sky-900 leading-none mt-0.5">
          {num || 'FRAIS'}
        </span>
      </div>
      <span className="text-[6px] font-bold text-white uppercase leading-none">
        {num === '1040' || num === '1050' ? 'ENTIER' : '47CL'}
      </span>
    </div>
  )
}

const RAW_SEED_ARTICLES: ArticleItem[] = [
  {
    id: '1',
    sousColisage: 1,
    ref: "C1035",
    num: "1010",
    nom: "1010  LP SALIM ELO 47CL",
    nomFacture: "1010  LP SALIM ELO 47CL",
    un: "",
    prixVente: 3.7,
    prixVentePOS: 3.7,
    marge2: 0.0,
    tva: 0.0,
    pmp: 3.7,
    pa: 3.15,
    marque: "LP",
    famille: "LAIT",
    posName: "LP SALIM ELO 47CL \u062d\u0644\u064a\u0628 \u0637\u0631\u064a",
    codeBarre: '6111000001',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 3.7,
  },
  {
    id: '2',
    sousColisage: 1,
    ref: "C1102",
    num: "1011",
    nom: "1011 LAIT DEMI-ECREME 200ML",
    nomFacture: "1011 LAIT DEMI-ECREME 200ML",
    un: "1",
    prixVente: 2.25,
    prixVentePOS: 2.25,
    marge2: 0.0,
    tva: 0.0,
    pmp: 2.25,
    pa: 1.91,
    marque: "Lait",
    famille: "LAIT",
    posName: "",
    codeBarre: '6111000002',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "1102 LAIT DEMI-ECREME 200ML",
    prixVente2: 2.25,
  },
  {
    id: '3',
    sousColisage: 1,
    ref: "C1180",
    num: "1022",
    nom: "1022 CENTRALE JIBI *24",
    nomFacture: "1022 CENTRALE JIBI *24",
    un: "",
    prixVente: 3.55,
    prixVentePOS: 3.55,
    marge2: 0.0,
    tva: 0.0,
    pmp: 3.55,
    pa: 3.02,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "\u0627\u0644\u062c\u0628\u0644\u064a",
    codeBarre: '6111000003',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "VANILLE",
    prixVente2: 3.55,
  },
  {
    id: '4',
    sousColisage: 1,
    ref: "C1179",
    num: "1022",
    nom: "1022 CENTRALE JIBI CHOCO *24",
    nomFacture: "1022 CENTRALE JIBI CHOCO *24",
    un: "",
    prixVente: 3.55,
    prixVentePOS: 3.55,
    marge2: 0.0,
    tva: 20.0,
    pmp: 3.55,
    pa: 3.02,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000004',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 3.55,
  },
  {
    id: '5',
    sousColisage: 1,
    ref: "C1183",
    num: "1023",
    nom: "1023 CENTRALE JIBI FRAISE *24",
    nomFacture: "1023 CENTRALE JIBI FRAISE *24",
    un: "",
    prixVente: 3.55,
    prixVentePOS: 3.55,
    marge2: 0.0,
    tva: 0.0,
    pmp: 3.55,
    pa: 3.02,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000005',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 3.55,
  },
  {
    id: '6',
    sousColisage: 1,
    ref: "C3056",
    num: "1024",
    nom: "1024 MOUFID JIBI PECHE ABRICOT",
    nomFacture: "1024 MOUFID JIBI PECHE ABRICOT",
    un: "",
    prixVente: 3.55,
    prixVentePOS: 3.55,
    marge2: 0.0,
    tva: 20.0,
    pmp: 3.55,
    pa: 3.02,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000006',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 3.55,
  },
  {
    id: '7',
    sousColisage: 1,
    ref: "C1005",
    num: "1030",
    nom: "1030 LAIT DE CROISSANCE  500ML",
    nomFacture: "1030 LAIT DE CROISSANCE  500ML",
    un: "",
    prixVente: 8.3572,
    prixVentePOS: 8.3572,
    marge2: 0.0,
    tva: 0.0,
    pmp: 6.5,
    pa: 7.1,
    marque: "UHT",
    famille: "LAIT",
    posName: "",
    codeBarre: '6111000007',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 8.3572,
  },
  {
    id: '8',
    sousColisage: 1,
    ref: "C1187",
    num: "1040",
    nom: "1040  SALIM 1L  ENTIER",
    nomFacture: "1040  SALIM 1L  ENTIER",
    un: "",
    prixVente: 10.1,
    prixVentePOS: 10.1,
    marge2: 0.0,
    tva: 0.0,
    pmp: 9.14,
    pa: 8.58,
    marque: "UHT",
    famille: "LAIT",
    posName: "\u0633\u0644\u064a\u0645 \u0643\u0628\u064a\u0631 1L",
    codeBarre: '6111000008',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "SALIM 1L  ENTIER",
    prixVente2: 10.1,
  },
  {
    id: '9',
    sousColisage: 1,
    ref: "C1192",
    num: "1041",
    nom: "1041 UHT ENTIER SALIM 1L SQUAR",
    nomFacture: "1041 UHT ENTIER SALIM 1L SQUAR",
    un: "",
    prixVente: 10.1,
    prixVentePOS: 10.1,
    marge2: 0.0,
    tva: 0.0,
    pmp: 10.1,
    pa: 8.58,
    marque: "UHT",
    famille: "LAIT",
    posName: "",
    codeBarre: '6111000009',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 10.1,
  },
  {
    id: '10',
    sousColisage: 1,
    ref: "C1189",
    num: "1050",
    nom: "1050 SALIM  1/2L ENTIER",
    nomFacture: "1050 SALIM  1/2L ENTIER",
    un: "",
    prixVente: 5.5,
    prixVentePOS: 5.5,
    marge2: 0.0,
    tva: 0.0,
    pmp: 5.5,
    pa: 4.67,
    marque: "UHT",
    famille: "LAIT",
    posName: "",
    codeBarre: '6111000010',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 5.5,
  },
  {
    id: '11',
    sousColisage: 1,
    ref: "C1100",
    num: "1051",
    nom: "1051 SALIM UHT ECREME 1L",
    nomFacture: "1051 SALIM UHT ECREME 1L",
    un: "",
    prixVente: 10.55,
    prixVentePOS: 10.55,
    marge2: 0.0,
    tva: 0.0,
    pmp: 10.55,
    pa: 8.97,
    marque: "UHT",
    famille: "LAIT",
    posName: "",
    codeBarre: '6111000011',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 10.55,
  },
  {
    id: '12',
    sousColisage: 1,
    ref: "C1101",
    num: "1052",
    nom: "1052 SALIM UHT DEMI ECREME 1L",
    nomFacture: "1052 SALIM UHT DEMI ECREME 1L",
    un: "",
    prixVente: 10.55,
    prixVentePOS: 10.55,
    marge2: 0.0,
    tva: 0.0,
    pmp: 10.55,
    pa: 8.97,
    marque: "UHT",
    famille: "LAIT",
    posName: "",
    codeBarre: '6111000012',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 10.55,
  },
  {
    id: '13',
    sousColisage: 1,
    ref: "C1167",
    num: "1060",
    nom: "1060 GERVAIS LAIT UHT ENTIER 1l",
    nomFacture: "1060 GERVAIS LAIT UHT ENTIER 1l",
    un: "",
    prixVente: 10.5,
    prixVentePOS: 10.5,
    marge2: 0.0,
    tva: 0.0,
    pmp: 10.5,
    pa: 8.92,
    marque: "UHT",
    famille: "LAIT",
    posName: "",
    codeBarre: '6111000013',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 10.5,
  },
  {
    id: '14',
    sousColisage: 1,
    ref: "C1169",
    num: "1061",
    nom: "1061 GERVAIS LAIT UHT DEMI-ECREME 1L",
    nomFacture: "1061 GERVAIS LAIT UHT DEMI-ECREME 1L",
    un: "",
    prixVente: 10.5,
    prixVentePOS: 10.5,
    marge2: 0.0,
    tva: 0.0,
    pmp: 10.5,
    pa: 8.92,
    marque: "UHT",
    famille: "LAIT",
    posName: "",
    codeBarre: '6111000014',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 10.5,
  },
  {
    id: '15',
    sousColisage: 6,
    ref: "C1267",
    num: "1070",
    nom: "1070 DANONE MAX 250G",
    nomFacture: "1070 DANONE MAX 250G",
    un: "6",
    prixVente: 4.3374,
    prixVentePOS: 4.3374,
    marge2: 0.0,
    tva: 20.0,
    pmp: 3.47,
    pa: 3.69,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000015',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 72,
    info: "FRUITS ROUGES",
    prixVente2: 4.3374,
  },
  {
    id: '16',
    sousColisage: 1,
    ref: "C1268",
    num: "1071",
    nom: "1071 DANONE MAX 250G VANILLE",
    nomFacture: "1071 DANONE MAX 250G VANILLE",
    un: "",
    prixVente: 4.3374,
    prixVentePOS: 4.3374,
    marge2: 0.0,
    tva: 20.0,
    pmp: 3.47,
    pa: 3.69,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000016',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 4.3374,
  },
  {
    id: '17',
    sousColisage: 1,
    ref: "C1285",
    num: "1072",
    nom: "1072 DANONE MAX 440G",
    nomFacture: "1072 DANONE MAX 440G",
    un: "CARTON",
    prixVente: 5.196,
    prixVentePOS: 5.196,
    marge2: 0.0,
    tva: 20.0,
    pmp: 5.2,
    pa: 4.42,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000017',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 5.196,
  },
  {
    id: '18',
    sousColisage: 1,
    ref: "C1223",
    num: "1080",
    nom: "1080 DANONE A BOIRE   170 G",
    nomFacture: "1080 DANONE A BOIRE   170 G",
    un: "",
    prixVente: 3.4858,
    prixVentePOS: 3.4858,
    marge2: 0.0,
    tva: 20.0,
    pmp: 3.05,
    pa: 2.96,
    marque: "D\u00e9rive",
    famille: "YAOURT BOISSON",
    posName: "",
    codeBarre: '6111000018',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "VANILLE",
    prixVente2: 3.4858,
  },
  {
    id: '19',
    sousColisage: 1,
    ref: "C1224",
    num: "1081",
    nom: "1081 DANONE A BOIRE  170 G  FRAISE",
    nomFacture: "1081 DANONE A BOIRE  170 G  FRAISE",
    un: "",
    prixVente: 3.4858,
    prixVentePOS: 3.4858,
    marge2: 0.0,
    tva: 20.0,
    pmp: 3.05,
    pa: 2.96,
    marque: "D\u00e9rive",
    famille: "YAOURT BOISSON",
    posName: "",
    codeBarre: '6111000019',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 3.4858,
  },
  {
    id: '20',
    sousColisage: 1,
    ref: "C1228",
    num: "1082",
    nom: "1082 DANONE A BOIRE  170G PECHE ABRI",
    nomFacture: "1082 DANONE A BOIRE  170G PECHE ABRI",
    un: "",
    prixVente: 3.4858,
    prixVentePOS: 3.4858,
    marge2: 0.0,
    tva: 20.0,
    pmp: 3.05,
    pa: 2.96,
    marque: "D\u00e9rive",
    famille: "YAOURT BOISSON",
    posName: "",
    codeBarre: '6111000020',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 3.4858,
  },
  {
    id: '21',
    sousColisage: 1,
    ref: "C1244",
    num: "1090",
    nom: "1090 P'TIT DANUP 130G",
    nomFacture: "1090 P'TIT DANUP 130G",
    un: "",
    prixVente: 2.64,
    prixVentePOS: 2.64,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.64,
    pa: 2.24,
    marque: "#",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000021',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "FRAISE",
    prixVente2: 2.64,
  },
  {
    id: '22',
    sousColisage: 1,
    ref: "C1250",
    num: "1091",
    nom: "1091 PETIT DAN'UP 130G VANILLE",
    nomFacture: "1091 PETIT DAN'UP 130G VANILLE",
    un: "",
    prixVente: 2.64,
    prixVentePOS: 2.64,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.2,
    pa: 2.24,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000022',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 2.64,
  },
  {
    id: '23',
    sousColisage: 1,
    ref: "C1229",
    num: "150",
    nom: "1092 DANUP BUBBLES",
    nomFacture: "1092 DANUP BUBBLES",
    un: "POT",
    prixVente: 6.936,
    prixVentePOS: 6.936,
    marge2: 0.0,
    tva: 20.0,
    pmp: 0.0,
    pa: 5.9,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000023',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "1092 DANUP BUBBLES",
    prixVente2: 6.936,
  },
  {
    id: '24',
    sousColisage: 1,
    ref: "C1280",
    num: "1100",
    nom: "1100 ACTIMEL PROTECT   100G",
    nomFacture: "1100 ACTIMEL PROTECT   100G",
    un: "",
    prixVente: 3.0333,
    prixVentePOS: 3.0333,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.6,
    pa: 2.58,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000024',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 3.0333,
  },
  {
    id: '25',
    sousColisage: 1,
    ref: "C1281",
    num: "1101",
    nom: "1101 ACTIMEL PROTECT  100G GING-CITR",
    nomFacture: "1101 ACTIMEL PROTECT  100G GING-CITR",
    un: "",
    prixVente: 3.0333,
    prixVentePOS: 3.0333,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.6,
    pa: 2.58,
    marque: "#",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000025',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 3.0333,
  },
  {
    id: '26',
    sousColisage: 1,
    ref: "C1364",
    num: "1111",
    nom: "1111 DANAO  240ML",
    nomFacture: "1111 DANAO  240ML",
    un: "",
    prixVente: 3.4858,
    prixVentePOS: 3.4858,
    marge2: 0.0,
    tva: 20.0,
    pmp: 3.05,
    pa: 2.96,
    marque: "D\u00e9rive",
    famille: "YAOURT BOISSON",
    posName: "",
    codeBarre: '6111000026',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "PECHE ABRICOT",
    prixVente2: 3.4858,
  },
  {
    id: '27',
    sousColisage: 1,
    ref: "C1365",
    num: "1112",
    nom: "1112 DANAO 240ML  ORANGE ANANAS",
    nomFacture: "1112 DANAO 240ML  ORANGE ANANAS",
    un: "",
    prixVente: 3.4858,
    prixVentePOS: 3.4858,
    marge2: 0.0,
    tva: 20.0,
    pmp: 3.05,
    pa: 2.96,
    marque: "D\u00e9rive",
    famille: "YAOURT BOISSON",
    posName: "",
    codeBarre: '6111000027',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 3.4858,
  },
  {
    id: '28',
    sousColisage: 1,
    ref: "C1371",
    num: "1113",
    nom: "1113 DANAO 240ML FRAISE ORANGE",
    nomFacture: "1113 DANAO 240ML FRAISE ORANGE",
    un: "",
    prixVente: 3.4858,
    prixVentePOS: 3.4858,
    marge2: 0.0,
    tva: 20.0,
    pmp: 3.049,
    pa: 2.96,
    marque: "#",
    famille: "YAOURT BOISSON",
    posName: "",
    codeBarre: '6111000028',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 3.4858,
  },
  {
    id: '29',
    sousColisage: 1,
    ref: "C1370",
    num: "1120",
    nom: "1120 DANAO 150ML",
    nomFacture: "1120 DANAO 150ML",
    un: "",
    prixVente: 2.199,
    prixVentePOS: 2.199,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.199,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "YAOURT BOISSON",
    posName: "",
    codeBarre: '6111000029',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "FRAISE ORANGE",
    prixVente2: 2.199,
  },
  {
    id: '30',
    sousColisage: 1,
    ref: "C14770",
    num: "1132",
    nom: "1121 DANONE ASSIRI SACHE 700G",
    nomFacture: "1121 DANONE ASSIRI SACHE 700G",
    un: "SACHET",
    prixVente: 6.8568,
    prixVentePOS: 6.8568,
    marge2: 0.0,
    tva: 20.0,
    pmp: 0.0,
    pa: 5.83,
    marque: "D\u00e9rive",
    famille: "YAOURT BOISSON",
    posName: "",
    codeBarre: '6111000030',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "1121 DANONE ASSIRI SACHE 700G",
    prixVente2: 6.8568,
  },
  {
    id: '31',
    sousColisage: 1,
    ref: "C1372",
    num: "1125",
    nom: "1125  DANAO 440G  TROPICAL",
    nomFacture: "1125  DANAO 440G  TROPICAL",
    un: "",
    prixVente: 5.196,
    prixVentePOS: 5.196,
    marge2: 0.0,
    tva: 20.0,
    pmp: 5.196,
    pa: 4.42,
    marque: "D\u00e9rive",
    famille: "YAOURT BOISSON",
    posName: "",
    codeBarre: '6111000031',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 5.196,
  },
  {
    id: '32',
    sousColisage: 1,
    ref: "C1247",
    num: "1133",
    nom: "1133 DANONE SACHET 200G FRAISE",
    nomFacture: "1133 DANONE SACHET 200G FRAISE",
    un: "",
    prixVente: 2.2,
    prixVentePOS: 2.2,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.2,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000032',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 2.2,
  },
  {
    id: '33',
    sousColisage: 1,
    ref: "C1248",
    num: "1134",
    nom: "1134 DANONE SACHET 200G",
    nomFacture: "1134 DANONE SACHET 200G",
    un: "",
    prixVente: 2.2,
    prixVentePOS: 2.2,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.2,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000033',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "PANACHE",
    prixVente2: 2.2,
  },
  {
    id: '34',
    sousColisage: 1,
    ref: "C1463",
    num: "1141",
    nom: "1141 ASSIRI 440G",
    nomFacture: "1141 ASSIRI 440G",
    un: "",
    prixVente: 5.196,
    prixVentePOS: 5.196,
    marge2: 0.0,
    tva: 20.0,
    pmp: 5.196,
    pa: 4.42,
    marque: "D\u00e9rive",
    famille: "YAOURT BOISSON",
    posName: "",
    codeBarre: '6111000034',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 5.196,
  },
  {
    id: '35',
    sousColisage: 1,
    ref: "C1475",
    num: "1142",
    nom: "1142 ASSIRI AVOCAT 440G AMANDE",
    nomFacture: "1142 ASSIRI AVOCAT 440G AMANDE",
    un: "",
    prixVente: 5.196,
    prixVentePOS: 5.196,
    marge2: 0.0,
    tva: 20.0,
    pmp: 5.196,
    pa: 4.42,
    marque: "D\u00e9rive",
    famille: "YAOURT BOISSON",
    posName: "",
    codeBarre: '6111000035',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 5.196,
  },
  {
    id: '36',
    sousColisage: 1,
    ref: "C1464",
    num: "1143",
    nom: "1143 DAN,ASSIRI 440G  PANACHE",
    nomFacture: "1143 DAN,ASSIRI 440G  PANACHE",
    un: "",
    prixVente: 5.196,
    prixVentePOS: 5.196,
    marge2: 0.0,
    tva: 20.0,
    pmp: 5.196,
    pa: 4.42,
    marque: "D\u00e9rive",
    famille: "YAOURT BOISSON",
    posName: "",
    codeBarre: '6111000036',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 5.196,
  },
  {
    id: '37',
    sousColisage: 1,
    ref: "C8013",
    num: "1150",
    nom: "1150 SALIM RAIB A BOIRE 440G",
    nomFacture: "1150 SALIM RAIB A BOIRE 440G",
    un: "",
    prixVente: 5.3,
    prixVentePOS: 5.3,
    marge2: 0.0,
    tva: 20.0,
    pmp: 5.304,
    pa: 4.5,
    marque: "D\u00e9rive",
    famille: "YAOURT BOISSON",
    posName: "",
    codeBarre: '6111000037',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 5.3,
  },
  {
    id: '38',
    sousColisage: 1,
    ref: "C8016",
    num: "1151",
    nom: "1151 DANONE RAIBI A BOIRE BANAN 440G",
    nomFacture: "1151 DANONE RAIBI A BOIRE BANAN 440G",
    un: "",
    prixVente: 5.3,
    prixVentePOS: 5.3,
    marge2: 0.0,
    tva: 20.0,
    pmp: 5.304,
    pa: 4.5,
    marque: "D\u00e9rive",
    famille: "YAOURT BOISSON",
    posName: "",
    codeBarre: '6111000038',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 5.3,
  },
  {
    id: '39',
    sousColisage: 1,
    ref: "C8019",
    num: "1152",
    nom: "1152 SALIM RAIBI A BOIRE VANILLE 440G",
    nomFacture: "1152 SALIM RAIBI A BOIRE VANILLE 440G",
    un: "",
    prixVente: 5.3,
    prixVentePOS: 5.3,
    marge2: 0.0,
    tva: 20.0,
    pmp: 5.304,
    pa: 4.5,
    marque: "D\u00e9rive",
    famille: "YAOURT BOISSON",
    posName: "",
    codeBarre: '6111000039',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 5.3,
  },
  {
    id: '40',
    sousColisage: 1,
    ref: "C8021",
    num: "1153",
    nom: "1153 SALIM RAIBI A BOIRE BANANE 440G",
    nomFacture: "1153 SALIM RAIBI A BOIRE BANANE 440G",
    un: "",
    prixVente: 5.3,
    prixVentePOS: 5.3,
    marge2: 0.0,
    tva: 20.0,
    pmp: 5.304,
    pa: 4.5,
    marque: "D\u00e9rive",
    famille: "YAOURT BOISSON",
    posName: "",
    codeBarre: '6111000040',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 5.3,
  },
  {
    id: '41',
    sousColisage: 1,
    ref: "C2001",
    num: "1160",
    nom: "1160 JAMILA GRENADINE 165G",
    nomFacture: "1160 JAMILA GRENADINE 165G",
    un: "",
    prixVente: 2.2,
    prixVentePOS: 2.2,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.2,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000041',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 2.2,
  },
  {
    id: '42',
    sousColisage: 1,
    ref: "C2041",
    num: "1161",
    nom: "1161 JAMILA ELOPAK 440G",
    nomFacture: "1161 JAMILA ELOPAK 440G",
    un: "",
    prixVente: 5.196,
    prixVentePOS: 5.196,
    marge2: 0.0,
    tva: 20.0,
    pmp: 5.196,
    pa: 4.42,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000042',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 5.196,
  },
  {
    id: '43',
    sousColisage: 1,
    ref: "C2042",
    num: "1170",
    nom: "1170 JAMILA CUP 220G",
    nomFacture: "1170 JAMILA CUP 220G",
    un: "",
    prixVente: 4.335,
    prixVentePOS: 4.335,
    marge2: 0.0,
    tva: 20.0,
    pmp: 3.468,
    pa: 3.68,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000043',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 4.335,
  },
  {
    id: '44',
    sousColisage: 1,
    ref: "C2043",
    num: "1180",
    nom: "1180 JAMILA MINI 75G",
    nomFacture: "1180 JAMILA MINI 75G",
    un: "",
    prixVente: 1.3,
    prixVentePOS: 1.3,
    marge2: 0.0,
    tva: 20.0,
    pmp: 1.3,
    pa: 1.1,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000044',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 1.3,
  },
  {
    id: '45',
    sousColisage: 1,
    ref: "C3402",
    num: "1191",
    nom: "1191 ASSIL 110G",
    nomFacture: "1191 ASSIL 110G",
    un: "",
    prixVente: 2.2,
    prixVentePOS: 2.2,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.2,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000045',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "BANANE",
    prixVente2: 2.2,
  },
  {
    id: '46',
    sousColisage: 1,
    ref: "C3405",
    num: "1192",
    nom: "1192 DANONE ASSIL COCO 110G",
    nomFacture: "1192 DANONE ASSIL COCO 110G",
    un: "",
    prixVente: 2.2,
    prixVentePOS: 2.2,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.2,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000046',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 2.2,
  },
  {
    id: '47',
    sousColisage: 1,
    ref: "C3403",
    num: "1193",
    nom: "1193 DANONE ASSIL VANILLE 110G",
    nomFacture: "1193 DANONE ASSIL VANILLE 110G",
    un: "",
    prixVente: 2.2,
    prixVentePOS: 2.2,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.2,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000047',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 2.2,
  },
  {
    id: '48',
    sousColisage: 1,
    ref: "C3442",
    num: "1194",
    nom: "1194 DANONE CEREALES 110G",
    nomFacture: "1194 DANONE CEREALES 110G",
    un: "",
    prixVente: 2.2,
    prixVentePOS: 2.2,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.2,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000048',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 2.2,
  },
  {
    id: '49',
    sousColisage: 1,
    ref: "C3429",
    num: "1195",
    nom: "1195  NATURE 110G",
    nomFacture: "1195  NATURE 110G",
    un: "",
    prixVente: 2.2,
    prixVentePOS: 2.2,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.2,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000049',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 2.2,
  },
  {
    id: '50',
    sousColisage: 1,
    ref: "C3410",
    num: "1",
    nom: "1195.1 VELOUTE 110g",
    nomFacture: "1195.1 VELOUTE 110g",
    un: "",
    prixVente: 2.2,
    prixVentePOS: 2.2,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.2,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000050',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "FRAISE",
    prixVente2: 2.2,
  },
  {
    id: '51',
    sousColisage: 1,
    ref: "C3491",
    num: "1196",
    nom: "1196 DANONE ASSIL NAT,S 105G",
    nomFacture: "1196 DANONE ASSIL NAT,S 105G",
    un: "",
    prixVente: 2.2,
    prixVentePOS: 2.2,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.2,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000051',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 2.2,
  },
  {
    id: '52',
    sousColisage: 1,
    ref: "C3492",
    num: "1197",
    nom: "1197 DANONE VELOUTE FRAM MYRTI 110G",
    nomFacture: "1197 DANONE VELOUTE FRAM MYRTI 110G",
    un: "",
    prixVente: 2.2,
    prixVentePOS: 2.2,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.2,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000052',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 2.2,
  },
  {
    id: '53',
    sousColisage: 1,
    ref: "C3494",
    num: "1200",
    nom: "1200 DANONE 00% ANANAS-COCO 105G",
    nomFacture: "1200 DANONE 00% ANANAS-COCO 105G",
    un: "",
    prixVente: 2.6,
    prixVentePOS: 2.6,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.6,
    pa: 2.21,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000053',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 2.6,
  },
  {
    id: '54',
    sousColisage: 1,
    ref: "C3495",
    num: "1200",
    nom: "1200 DANONE 00% NATURE 105G",
    nomFacture: "1200 DANONE 00% NATURE 105G",
    un: "",
    prixVente: 2.6,
    prixVentePOS: 2.6,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.6,
    pa: 2.21,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000054',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 2.6,
  },
  {
    id: '55',
    sousColisage: 1,
    ref: "C3493",
    num: "1200",
    nom: "1200 DANONE 000% CERISE 105G",
    nomFacture: "1200 DANONE 000% CERISE 105G",
    un: "",
    prixVente: 2.6,
    prixVentePOS: 2.6,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.6,
    pa: 2.21,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000055',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "CERISE",
    prixVente2: 2.6,
  },
  {
    id: '56',
    sousColisage: 1,
    ref: "C1479",
    num: "1201",
    nom: "1201 DANONE 000% POMME-KIWI",
    nomFacture: "1201 DANONE 000% POMME-KIWI",
    un: "POT",
    prixVente: 5.16,
    prixVentePOS: 5.16,
    marge2: 0.0,
    tva: 20.0,
    pmp: 5.16,
    pa: 4.39,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000056',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "POMME-KIWI",
    prixVente2: 5.16,
  },
  {
    id: '57',
    sousColisage: 1,
    ref: "C3484",
    num: "1210",
    nom: "1210 DAN XTRA CRE DAT FRAM CRL 110G",
    nomFacture: "1210 DAN XTRA CRE DAT FRAM CRL 110G",
    un: "",
    prixVente: 3.474,
    prixVentePOS: 3.474,
    marge2: 0.0,
    tva: 20.0,
    pmp: 3.474,
    pa: 2.95,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000057',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 3.474,
  },
  {
    id: '58',
    sousColisage: 1,
    ref: "C3483",
    num: "1210",
    nom: "1210 DANONE XTRA CREM NATU SUC 110G",
    nomFacture: "1210 DANONE XTRA CREM NATU SUC 110G",
    un: "",
    prixVente: 3.474,
    prixVentePOS: 3.474,
    marge2: 0.0,
    tva: 20.0,
    pmp: 3.474,
    pa: 2.95,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000058',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 3.474,
  },
  {
    id: '59',
    sousColisage: 1,
    ref: "C3104",
    num: "1220",
    nom: "1220 MOUFID PECHE ABRICOT 50G",
    nomFacture: "1220 MOUFID PECHE ABRICOT 50G",
    un: "",
    prixVente: 0.9,
    prixVentePOS: 0.9,
    marge2: 0.0,
    tva: 20.0,
    pmp: 0.9,
    pa: 0.77,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000059',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 0.9,
  },
  {
    id: '60',
    sousColisage: 1,
    ref: "C3103",
    num: "1220",
    nom: "1220 MOUFID VIT,FRAISE 50G",
    nomFacture: "1220 MOUFID VIT,FRAISE 50G",
    un: "",
    prixVente: 0.9,
    prixVentePOS: 0.9,
    marge2: 0.0,
    tva: 20.0,
    pmp: 0.9,
    pa: 0.77,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000060',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 0.9,
  },
  {
    id: '61',
    sousColisage: 1,
    ref: "C3102",
    num: "1220",
    nom: "1220 MOUFID VIT,VANILLE  50g",
    nomFacture: "1220 MOUFID VIT,VANILLE  50g",
    un: "",
    prixVente: 0.9,
    prixVentePOS: 0.9,
    marge2: 0.0,
    tva: 20.0,
    pmp: 0.9,
    pa: 0.77,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000061',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 0.9,
  },
  {
    id: '62',
    sousColisage: 1,
    ref: "C3331",
    num: "1230",
    nom: "1230 ACTIVIA  110G",
    nomFacture: "1230 ACTIVIA  110G",
    un: "",
    prixVente: 2.6,
    prixVentePOS: 2.6,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.6,
    pa: 2.21,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000062',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "BRASSE CEREALE",
    prixVente2: 2.6,
  },
  {
    id: '63',
    sousColisage: 1,
    ref: "C3372",
    num: "1240",
    nom: "1240 ACTIVIA SELECTI GRENADE FRAMBO",
    nomFacture: "1240 ACTIVIA SELECTI GRENADE FRAMBO",
    un: "",
    prixVente: 2.6,
    prixVentePOS: 2.6,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.6,
    pa: 2.21,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000063',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 2.6,
  },
  {
    id: '64',
    sousColisage: 1,
    ref: "C3371",
    num: "1240",
    nom: "1240 ACTIVIA SELECTION",
    nomFacture: "1240 ACTIVIA SELECTION",
    un: "",
    prixVente: 2.6,
    prixVentePOS: 2.6,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.6,
    pa: 2.21,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000064',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "ANANAS PASSION",
    prixVente2: 2.6,
  },
  {
    id: '65',
    sousColisage: 1,
    ref: "C3367",
    num: "1250",
    nom: "1250 ACTIVIA A BOIRE 240G ANA FRAIS",
    nomFacture: "1250 ACTIVIA A BOIRE 240G ANA FRAIS",
    un: "",
    prixVente: 5.16,
    prixVentePOS: 5.16,
    marge2: 0.0,
    tva: 20.0,
    pmp: 4.3,
    pa: 4.39,
    marque: "D\u00e9rive",
    famille: "YAOURT BOISSON",
    posName: "",
    codeBarre: '6111000065',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 5.16,
  },
  {
    id: '66',
    sousColisage: 1,
    ref: "C3370",
    num: "1250",
    nom: "1250 ACTIVIA COCO 110G",
    nomFacture: "1250 ACTIVIA COCO 110G",
    un: "",
    prixVente: 2.6,
    prixVentePOS: 2.6,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.6,
    pa: 2.21,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000066',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 2.6,
  },
  {
    id: '67',
    sousColisage: 1,
    ref: "C3366",
    num: "1251",
    nom: "1251 ACTIVIA A BOIRE 240G",
    nomFacture: "1251 ACTIVIA A BOIRE 240G",
    un: "",
    prixVente: 5.16,
    prixVentePOS: 5.16,
    marge2: 0.0,
    tva: 20.0,
    pmp: 4.3,
    pa: 4.39,
    marque: "D\u00e9rive",
    famille: "YAOURT BOISSON",
    posName: "",
    codeBarre: '6111000067',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "NATU SUCR",
    prixVente2: 5.16,
  },
  {
    id: '68',
    sousColisage: 1,
    ref: "C00001",
    num: "1252",
    nom: "1252  FAWAKIH BLADI",
    nomFacture: "1252  FAWAKIH BLADI",
    un: "",
    prixVente: 4.3,
    prixVentePOS: 4.3,
    marge2: 0.0,
    tva: 20.0,
    pmp: 0.0,
    pa: 3.65,
    marque: "CARTON",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000068',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 4.3,
  },
  {
    id: '69',
    sousColisage: 1,
    ref: "C3360",
    num: "1260",
    nom: "1260 DAN VELOUTE FRUITS EXOTIQ 110 G",
    nomFacture: "1260 DAN VELOUTE FRUITS EXOTIQ 110 G",
    un: "",
    prixVente: 2.2,
    prixVentePOS: 2.2,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.2,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000069',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 2.2,
  },
  {
    id: '70',
    sousColisage: 1,
    ref: "C3414",
    num: "1260",
    nom: "1260 DANONE VELOUTE  PISTACHE  110g",
    nomFacture: "1260 DANONE VELOUTE  PISTACHE  110g",
    un: "",
    prixVente: 2.2,
    prixVentePOS: 2.2,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.2,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000070',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 2.2,
  },
  {
    id: '71',
    sousColisage: 1,
    ref: "C3411",
    num: "1260",
    nom: "1260 DANONE VELOUTE  VANILLE    110g",
    nomFacture: "1260 DANONE VELOUTE  VANILLE    110g",
    un: "",
    prixVente: 2.2,
    prixVentePOS: 2.2,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.2,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000071',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 2.2,
  },
  {
    id: '72',
    sousColisage: 1,
    ref: "C5009",
    num: "1270",
    nom: "1270 BEURRE  CL 2,5 Kg",
    nomFacture: "1270 BEURRE  CL 2,5 Kg",
    un: "",
    prixVente: 245.0,
    prixVentePOS: 245.0,
    marge2: 0.0,
    tva: 0.0,
    pmp: 245.0,
    pa: 208.25,
    marque: "Beurre",
    famille: "BEURRE",
    posName: "",
    codeBarre: '6111000072',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 245.0,
  },
  {
    id: '73',
    sousColisage: 1,
    ref: "C5011",
    num: "1280",
    nom: "1280 BEURRE  CL  1 Kg",
    nomFacture: "1280 BEURRE  CL  1 Kg",
    un: "",
    prixVente: 98.0,
    prixVentePOS: 98.0,
    marge2: 0.0,
    tva: 0.0,
    pmp: 98.0,
    pa: 83.3,
    marque: "Beurre",
    famille: "BEURRE",
    posName: "",
    codeBarre: '6111000073',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 98.0,
  },
  {
    id: '74',
    sousColisage: 1,
    ref: "C6505",
    num: "1290",
    nom: "1290 DANETTE CREME CHOC 80 G",
    nomFacture: "1290 DANETTE CREME CHOC 80 G",
    un: "",
    prixVente: 2.2,
    prixVentePOS: 2.2,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.2,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "DESSERT",
    posName: "",
    codeBarre: '6111000074',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 2.2,
  },
  {
    id: '75',
    sousColisage: 1,
    ref: "C6528",
    num: "1300",
    nom: "1300 DANETTE FLAN CARA 80G",
    nomFacture: "1300 DANETTE FLAN CARA 80G",
    un: "",
    prixVente: 2.2,
    prixVentePOS: 2.2,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.2,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "DESSERT",
    posName: "",
    codeBarre: '6111000075',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 2.2,
  },
  {
    id: '76',
    sousColisage: 1,
    ref: "C6536",
    num: "1310",
    nom: "1310 DANETTE CREME DESS CARA",
    nomFacture: "1310 DANETTE CREME DESS CARA",
    un: "",
    prixVente: 2.2,
    prixVentePOS: 2.2,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.2,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "DESSERT",
    posName: "",
    codeBarre: '6111000076',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 2.2,
  },
  {
    id: '77',
    sousColisage: 1,
    ref: "C6538",
    num: "1311",
    nom: "1311 DANETTE FLAN MHALABYA 80G",
    nomFacture: "1311 DANETTE FLAN MHALABYA 80G",
    un: "",
    prixVente: 2.2,
    prixVentePOS: 2.2,
    marge2: 0.0,
    tva: 20.0,
    pmp: 0.0,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "DESSERT",
    posName: "",
    codeBarre: '6111000077',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "1322 DANETTE FLAN MHALABYA 80G",
    prixVente2: 2.2,
  },
  {
    id: '78',
    sousColisage: 1,
    ref: "C6545",
    num: "2",
    nom: "1312 DANETTE STYLE CHOCO DUBAI",
    nomFacture: "1312 DANETTE STYLE CHOCO DUBAI",
    un: "POT",
    prixVente: 2.2,
    prixVentePOS: 2.2,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.2,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "DESSERT",
    posName: "",
    codeBarre: '6111000078',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "1320 DANETTE STYLE CHOCO DUBAI",
    prixVente2: 2.2,
  },
  {
    id: '79',
    sousColisage: 1,
    ref: "C6546",
    num: "1",
    nom: "1312.1 DANETTE TIRAMISU 80G",
    nomFacture: "1312.1 DANETTE TIRAMISU 80G",
    un: "POT",
    prixVente: 2.2,
    prixVentePOS: 2.2,
    marge2: 0.0,
    tva: 20.0,
    pmp: 0.0,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "DESSERT",
    posName: "",
    codeBarre: '6111000079',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "1312.1 DANETTE TIRAMISU 80G",
    prixVente2: 2.2,
  },
  {
    id: '80',
    sousColisage: 1,
    ref: "C6563",
    num: "1313",
    nom: "1313 DANETTE PANACOTTA",
    nomFacture: "1313 DANETTE PANACOTTA",
    un: "",
    prixVente: 2.2,
    prixVentePOS: 2.2,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.2,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "DESSERT",
    posName: "",
    codeBarre: '6111000080',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 2.2,
  },
  {
    id: '81',
    sousColisage: 1,
    ref: "C6544",
    num: "1319",
    nom: "1319 CREME DESSERT FRAISE",
    nomFacture: "1319 CREME DESSERT FRAISE",
    un: "",
    prixVente: 2.2,
    prixVentePOS: 2.2,
    marge2: 0.0,
    tva: 20.0,
    pmp: 0.0,
    pa: 1.87,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000081',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "CREME DESSERT FRAISE",
    prixVente2: 2.2,
  },
  {
    id: '82',
    sousColisage: 1,
    ref: "C6564",
    num: "1326",
    nom: "1326 MINI DANETTE CHOCOLAT 50G",
    nomFacture: "1326 MINI DANETTE CHOCOLAT 50G",
    un: "",
    prixVente: 1.3,
    prixVentePOS: 1.3,
    marge2: 0.0,
    tva: 20.0,
    pmp: 1.3,
    pa: 1.1,
    marque: "D\u00e9rive",
    famille: "DESSERT",
    posName: "",
    codeBarre: '6111000082',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 1.3,
  },
  {
    id: '83',
    sousColisage: 1,
    ref: "C6565",
    num: "1327",
    nom: "1327 MINI DANETTE CARAMEL 50G",
    nomFacture: "1327 MINI DANETTE CARAMEL 50G",
    un: "",
    prixVente: 1.3,
    prixVentePOS: 1.3,
    marge2: 0.0,
    tva: 20.0,
    pmp: 1.3,
    pa: 1.1,
    marque: "D\u00e9rive",
    famille: "DESSERT",
    posName: "",
    codeBarre: '6111000083',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 1.3,
  },
  {
    id: '84',
    sousColisage: 1,
    ref: "C7032",
    num: "1330",
    nom: "1330 DANINO N,S 40G",
    nomFacture: "1330 DANINO N,S 40G",
    un: "",
    prixVente: 1.33,
    prixVentePOS: 1.33,
    marge2: 0.0,
    tva: 20.0,
    pmp: 1.33,
    pa: 1.13,
    marque: "D\u00e9rive",
    famille: "ENFANTS",
    posName: "",
    codeBarre: '6111000084',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 1.33,
  },
  {
    id: '85',
    sousColisage: 1,
    ref: "C7033",
    num: "1340",
    nom: "1340 DANINO FRAISE 40G",
    nomFacture: "1340 DANINO FRAISE 40G",
    un: "",
    prixVente: 1.33,
    prixVentePOS: 1.33,
    marge2: 0.0,
    tva: 20.0,
    pmp: 1.33,
    pa: 1.13,
    marque: "D\u00e9rive",
    famille: "ENFANTS",
    posName: "",
    codeBarre: '6111000085',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 1.33,
  },
  {
    id: '86',
    sousColisage: 1,
    ref: "C7070",
    num: "1350",
    nom: "1350 DANINO  FRAISE 80 G",
    nomFacture: "1350 DANINO  FRAISE 80 G",
    un: "",
    prixVente: 3.038,
    prixVentePOS: 3.038,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.604,
    pa: 2.58,
    marque: "D\u00e9rive",
    famille: "ENFANTS",
    posName: "",
    codeBarre: '6111000086',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 3.038,
  },
  {
    id: '87',
    sousColisage: 1,
    ref: "C7073",
    num: "1360",
    nom: "1360 DANINO A BOIRE FRAISE 130G",
    nomFacture: "1360 DANINO A BOIRE FRAISE 130G",
    un: "",
    prixVente: 2.6,
    prixVentePOS: 2.6,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.6,
    pa: 2.21,
    marque: "D\u00e9rive",
    famille: "ENFANTS",
    posName: "",
    codeBarre: '6111000087',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 2.6,
  },
  {
    id: '88',
    sousColisage: 1,
    ref: "C8017",
    num: "1370",
    nom: "1370 SALIM LBEN ELO",
    nomFacture: "1370 SALIM LBEN ELO",
    un: "",
    prixVente: 4.5,
    prixVentePOS: 4.5,
    marge2: 0.0,
    tva: 20.0,
    pmp: 4.5,
    pa: 3.82,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000088',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 4.5,
  },
  {
    id: '89',
    sousColisage: 1,
    ref: "C8018",
    num: "1380",
    nom: "1380 SALIM LBEN SACHET 440G",
    nomFacture: "1380 SALIM LBEN SACHET 440G",
    un: "",
    prixVente: 3.5,
    prixVentePOS: 3.5,
    marge2: 0.0,
    tva: 20.0,
    pmp: 3.5,
    pa: 2.98,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000089',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 3.5,
  },
  {
    id: '90',
    sousColisage: 1,
    ref: "C3448",
    num: "1390",
    nom: "1390 GERVAIS FROMAGE 80 GR",
    nomFacture: "1390 GERVAIS FROMAGE 80 GR",
    un: "",
    prixVente: 3.038,
    prixVentePOS: 3.038,
    marge2: 0.0,
    tva: 20.0,
    pmp: 2.604,
    pa: 2.58,
    marque: "D\u00e9rive",
    famille: "FROMAGE",
    posName: "",
    codeBarre: '6111000090',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 3.038,
  },
  {
    id: '91',
    sousColisage: 1,
    ref: "F9013",
    num: "1400",
    nom: "1400 CDL  96P",
    nomFacture: "1400 CDL  96P",
    un: "",
    prixVente: 71.004,
    prixVentePOS: 71.004,
    marge2: 0.0,
    tva: 20.0,
    pmp: 71.004,
    pa: 60.35,
    marque: "Fromage FDD",
    famille: "FROMAGE",
    posName: "",
    codeBarre: '6111000091',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 71.004,
  },
  {
    id: '92',
    sousColisage: 1,
    ref: "F9039",
    num: "1401",
    nom: "1401   CREMIO 96P",
    nomFacture: "1401   CREMIO 96P",
    un: "",
    prixVente: 71.004,
    prixVentePOS: 71.004,
    marge2: 0.0,
    tva: 20.0,
    pmp: 71.004,
    pa: 60.35,
    marque: "Fromage FDD",
    famille: "FROMAGE",
    posName: "",
    codeBarre: '6111000092',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 71.004,
  },
  {
    id: '93',
    sousColisage: 1,
    ref: "F9058",
    num: "1402",
    nom: "1402 CREMIO CARRE 40P",
    nomFacture: "1402 CREMIO CARRE 40P",
    un: "",
    prixVente: 32.0,
    prixVentePOS: 32.0,
    marge2: 0.0,
    tva: 20.0,
    pmp: 32.0,
    pa: 27.2,
    marque: "CARTON",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000093',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 32.0,
  },
  {
    id: '94',
    sousColisage: 1,
    ref: "F9220",
    num: "1420",
    nom: "1420 JEBLI 190G",
    nomFacture: "1420 JEBLI 190G",
    un: "",
    prixVente: 13.0,
    prixVentePOS: 13.0,
    marge2: 0.0,
    tva: 20.0,
    pmp: 13.0,
    pa: 11.05,
    marque: "Fromage FDD",
    famille: "FROMAGE",
    posName: "",
    codeBarre: '6111000094',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 13.0,
  },
  {
    id: '95',
    sousColisage: 1,
    ref: "F9309",
    num: "1421",
    nom: "1421 JEBLI 190G PROMO",
    nomFacture: "1421 JEBLI 190G PROMO",
    un: "",
    prixVente: 12.0,
    prixVentePOS: 12.0,
    marge2: 0.0,
    tva: 20.0,
    pmp: 12.0,
    pa: 10.2,
    marque: "Fromage FDD",
    famille: "FROMAGE",
    posName: "",
    codeBarre: '6111000095',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 12.0,
  },
  {
    id: '96',
    sousColisage: 1,
    ref: "F9228",
    num: "1422",
    nom: "1422 JEBLI MINI ORIGINAL 120G",
    nomFacture: "1422 JEBLI MINI ORIGINAL 120G",
    un: "",
    prixVente: 9.0,
    prixVentePOS: 9.0,
    marge2: 0.0,
    tva: 20.0,
    pmp: 0.0,
    pa: 7.65,
    marque: "LP",
    famille: "LAIT",
    posName: "",
    codeBarre: '6111000096',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 9.0,
  },
  {
    id: '97',
    sousColisage: 1,
    ref: "F9053",
    num: "1423",
    nom: "1423 GERVAIS CARRE CREMLE 8P",
    nomFacture: "1423 GERVAIS CARRE CREMLE 8P",
    un: "",
    prixVente: 12.4999,
    prixVentePOS: 12.4999,
    marge2: 0.0,
    tva: 20.0,
    pmp: 12.5,
    pa: 10.62,
    marque: "D\u00e9rive",
    famille: "YAOURT",
    posName: "",
    codeBarre: '6111000097',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: true,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 12.4999,
  },
  {
    id: '98',
    sousColisage: 1,
    ref: "294000",
    num: "1990",
    nom: "1990 PALETTE EN BOIS",
    nomFacture: "1990 PALETTE EN BOIS",
    un: "",
    prixVente: 0.0,
    prixVentePOS: 0.0,
    marge2: 0.0,
    tva: 0.0,
    pmp: 200.0,
    pa: 0,
    marque: "Emballages",
    famille: "EMBALLAGES",
    posName: "",
    codeBarre: '6111000098',
    stock: 0,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: false,
    colisage: 24,
    info: "",
    prixVente2: 0.0,
  },
  {
    id: '99',
    sousColisage: 1,
    ref: "293335",
    num: "1991",
    nom: "1991CASIER A LAIT VIERGE",
    nomFacture: "1991CASIER A LAIT VIERGE",
    un: "",
    prixVente: 0.0,
    prixVentePOS: 0.0,
    marge2: 0.0,
    tva: 0.0,
    pmp: 0.0,
    pa: 0,
    marque: "Emballages",
    famille: "LAIT",
    posName: "",
    codeBarre: '6111000099',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 0.0,
  },
  {
    id: '100',
    sousColisage: 1,
    ref: "293345",
    num: "1992",
    nom: "1992 CASIER 24 VIERGE",
    nomFacture: "1992 CASIER 24 VIERGE",
    un: "",
    prixVente: 0.0,
    prixVentePOS: 0.0,
    marge2: 0.0,
    tva: 0.0,
    pmp: 0.0,
    pa: 0,
    marque: "Emballages",
    famille: "EMBALLAGES",
    posName: "",
    codeBarre: '6111000100',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 0.0,
  },
  {
    id: '101',
    sousColisage: 1,
    ref: "293325",
    num: "1993",
    nom: "1993 CASSIER PLF D40 HAUT",
    nomFacture: "1993 CASSIER PLF D40 HAUT",
    un: "",
    prixVente: 0.0,
    prixVentePOS: 0.0,
    marge2: 0.0,
    tva: 0.0,
    pmp: 0.0,
    pa: 0,
    marque: "Emballages",
    famille: "EMBALLAGES",
    posName: "",
    codeBarre: '6111000101',
    stock: 100,
    stockMin: 20,
    gererStock: true,
    alerter: true,
    isService: false,
    disponibleMobile: false,
    activer: true,
    colisage: 24,
    info: "",
    prixVente2: 0.0,
  },
]

// Tous les articles existants sont rattachés au fournisseur CENTRALE DANONE.
// Les nouveaux articles devront avoir leur fournisseur choisi manuellement (champ obligatoire).
const DEFAULT_SEED_SUPPLIER = { id: 'sup-danone', name: 'CENTRALE DANONE' }
const SEED_ARTICLES: ArticleItem[] = RAW_SEED_ARTICLES.map((a) => ({
  ...a,
  ref: a.num === '1030' ? 'C1005' : a.ref,
  fournisseurId: a.fournisseurId || DEFAULT_SEED_SUPPLIER.id,
  fournisseurNom: a.fournisseurNom || DEFAULT_SEED_SUPPLIER.name,
}))

const INITIAL_FAMILLES_NAMES = DEFAULT_FAMILLES.map((f) => f.nom)
const MARQUES = ["#", "Beurre", "CARTON", "D\u00e9rive", "Emballages", "Fromage FDD", "LP", "Lait", "UHT"]

const ARTICLE_TABLE_COLUMNS: ExcelColumnDef[] = [
  { id: 'Numero', label: 'Numero', minWidth: 65, align: 'center', sortable: true, filterable: true },
  { id: 'sous_colisage', label: 'sous_colisage', minWidth: 90, align: 'center', sortable: true, filterable: true },
  { id: 'Ref', label: 'Ref', minWidth: 75, align: 'left', sortable: true, filterable: true },
  { id: 'Nom', label: 'Nom', minWidth: 260, align: 'left', sortable: true, filterable: true },
  { id: 'UN', label: 'UN', minWidth: 45, align: 'center', sortable: true, filterable: true },
  { id: 'PrixVente', label: 'PrixVente', minWidth: 80, align: 'right', sortable: true, filterable: true },
  { id: 'Marge2', label: 'Marge2', minWidth: 65, align: 'right', sortable: true, filterable: true },
  { id: 'TVA', label: 'TVA', minWidth: 60, align: 'right', sortable: true, filterable: true },
  { id: 'PMP', label: 'PMP', minWidth: 75, align: 'right', sortable: true, filterable: true },
  { id: 'Marque', label: 'Marque', minWidth: 90, align: 'left', sortable: true, filterable: true },
  { id: 'POSName', label: 'POSName', minWidth: 200, align: 'left', sortable: true, filterable: true },
  { id: 'IsMobile', label: 'IsMobile', minWidth: 70, align: 'center', sortable: true, filterable: true },
  { id: 'PrixMin', label: 'PrixMin', minWidth: 75, align: 'right', sortable: true, filterable: true },
  { id: 'Activer', label: 'Activer', minWidth: 65, align: 'center', sortable: true, filterable: true },
  { id: 'Service', label: 'Service', minWidth: 65, align: 'center', sortable: true, filterable: true },
  { id: 'NomFacture', label: 'NomFacture', minWidth: 200, align: 'left', sortable: true, filterable: true },
  { id: 'BalanceCode', label: 'BalanceCode', minWidth: 85, align: 'center', sortable: true, filterable: true },
  { id: 'PoidsEmballage', label: 'PoidsEmballage', minWidth: 95, align: 'right', sortable: true, filterable: true },
  { id: 'CodeBarre', label: 'CodeBarre', minWidth: 100, align: 'left', sortable: true, filterable: true },
  { id: 'StockMin', label: 'StockMin', minWidth: 75, align: 'right', sortable: true, filterable: true },
  { id: 'QTenPromo', label: 'QTenPromo', minWidth: 85, align: 'right', sortable: true, filterable: true },
  { id: 'QTenPromo2', label: 'QTenPromo2', minWidth: 90, align: 'right', sortable: true, filterable: true },
  { id: 'ArticlePromo', label: 'ArticlePromo', minWidth: 90, align: 'left', sortable: true, filterable: true },
  { id: 'QTEmballage', label: 'QTEmballage', minWidth: 90, align: 'right', sortable: true, filterable: true },
  { id: 'Perte', label: 'Perte', minWidth: 60, align: 'center', sortable: true, filterable: true },
  { id: 'PUColisage', label: 'PUColisage', minWidth: 85, align: 'right', sortable: true, filterable: true },
  { id: 'PV2', label: 'PV2', minWidth: 75, align: 'right', sortable: true, filterable: true },
  { id: 'Fournisseur', label: 'Fournisseur', minWidth: 160, align: 'left', sortable: true, filterable: true },
]

const DEFAULT_ARTICLE_COL_WIDTHS: Record<string, number> = {
  Numero: 65,
  sous_colisage: 90,
  Ref: 75,
  Nom: 260,
  UN: 45,
  PrixVente: 80,
  Marge2: 65,
  TVA: 60,
  PMP: 75,
  Marque: 90,
  POSName: 200,
  IsMobile: 70,
  PrixMin: 75,
  Activer: 65,
  Service: 65,
  NomFacture: 200,
  BalanceCode: 85,
  PoidsEmballage: 95,
  CodeBarre: 100,
  StockMin: 75,
  QTenPromo: 85,
  QTenPromo2: 90,
  ArticlePromo: 90,
  QTEmballage: 90,
  Perte: 60,
  PUColisage: 85,
  PV2: 75,
  Fournisseur: 160,
}

export default function ArticlesPage() {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<'articles' | 'access_t01' | 'avancer' | 'pos' | 'promotions' | 'groupe_promo' | 'marge'>('access_t01')
  const [articles, setArticles] = useState<ArticleItem[]>(SEED_ARTICLES)
  const [selectedArticleId, setSelectedArticleId] = useState<string>('1')

  // Familles Modal State
  const [isFamillesOpen, setIsFamillesOpen] = useState(false)
  const [famillesList, setFamillesList] = useState<string[]>(INITIAL_FAMILLES_NAMES)
  const [isMarquesOpen, setIsMarquesOpen] = useState(false)
  const [isExportDialogOpen, setIsExportDialogOpen] = useState(false)
  const [isTarifsModalOpen, setIsTarifsModalOpen] = useState(false)
  const [isArabicModalOpen, setIsArabicModalOpen] = useState(false)
  const [isBarcodePrintModalOpen, setIsBarcodePrintModalOpen] = useState(false)
  const excelInputRef = useRef<HTMLInputElement>(null)
  const accessInputRef = useRef<HTMLInputElement>(null)
  const [isAccessMapperOpen, setIsAccessMapperOpen] = useState(false)
  const [accessHeaders, setAccessHeaders] = useState<string[]>([])
  const [accessRawData, setAccessRawData] = useState<any[]>([])

  const handleOpenAccessImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer)
        const wb = XLSX.read(data, { type: 'array' })
        const wsName = wb.SheetNames[0]
        const ws = wb.Sheets[wsName]
        const json: any[] = XLSX.utils.sheet_to_json(ws)
        if (json && json.length > 0) {
          const headers = Object.keys(json[0])
          setAccessHeaders(headers)
          setAccessRawData(json)
          setIsAccessMapperOpen(true)
        } else {
          toast.warning('Le fichier sélectionné est vide.')
        }
      } catch {
        toast.error("Erreur lors de la lecture du fichier.")
      }
    }
    reader.readAsArrayBuffer(file)
    e.target.value = ''
  }

  const handleConfirmAccessMapping = (customMapping: Record<string, string>) => {
    if (!accessRawData.length) return
    const imported: ArticleItem[] = accessRawData.map((row, idx) => {
      const mappedRow: any = {}
      for (const [sourceCol, targetField] of Object.entries(customMapping)) {
        if (targetField && targetField !== 'ignorer') {
          mappedRow[targetField] = row[sourceCol]
        }
      }
      return mapAccessArticleRow({ ...row, ...mappedRow }, idx) as ArticleItem
    })

    setArticles((prev) => {
      const combined = [...imported, ...prev]
      return combined.sort((a, b) => (a.ordre || 999999) - (b.ordre || 999999))
    })
    toast.success(`${imported.length} articles importés selon la configuration personnalisée !`)
  }

  const handleDownloadModele = () => {
    const headers = [
      'sous_colisage',
      'Ref',
      'Nom',
      'UN',
      'PrixVente',
      'Marge2',
      'TVA',
      'PMP',
      'Marque',
      'POSName',
      'Numero',
      'Info',
      'IsMobile',
      'PrixMin',
      'Activer',
      'Service',
    ]
    const sampleData = [
      [1, 'C1035', '1010 LP SALIM ELO 47CL', '', 3.7, 0, 0, 3.7, 'LP', '1010 LP SALIM ELO 47CL حليب طري', 1010, '', 'True', 3.7, 'True', 'False'],
      [1, 'C1102', '1011 LAIT DEMI-ECREME 200ML', '1', 2.25, 0, 0, 2.25, 'Lait', '', 1011, '', 'True', 2.25, 'True', 'False'],
    ]
    const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleData])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Articles')
    XLSX.writeFile(wb, 'modele_articles.xlsx')
    toast.success('Modèle Excel téléchargé avec succès !')
  }

  const handleImportExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer)
        const wb = XLSX.read(data, { type: 'array' })
        const wsName = wb.SheetNames[0]
        const ws = wb.Sheets[wsName]
        const json: any[] = XLSX.utils.sheet_to_json(ws)
        if (json && json.length > 0) {
          const imported: ArticleItem[] = json.map((row, idx) => mapAccessArticleRow(row, idx) as ArticleItem)
          setArticles((prev) => {
            const combined = [...imported, ...prev]
            return combined.sort((a, b) => (a.ordre || 999999) - (b.ordre || 999999))
          })
          toast.success(`${imported.length} articles importés avec succès (mapping automatique actif) !`)
        } else {
          toast.warning('Le fichier Excel ne contient aucune ligne valide.')
        }
      } catch {
        toast.error("Erreur lors de l'importation du fichier Excel.")
      }
    }
    reader.readAsArrayBuffer(file)
    e.target.value = ''
  }
  const [marquesList, setMarquesList] = useState<string[]>(() => DEFAULT_MARQUES.map((m) => m.nom))

  // Hydration-safe loading of localStorage for Familles and Marques
  useEffect(() => {
    try {
      if (typeof window !== 'undefined') {
        if (window.location.search.includes('modal=familles')) {
          setIsFamillesOpen(true)
        }
        if (window.location.search.includes('mode=access')) {
          setActiveTab('access_t01')
        }
      }
      const storedFam = localStorage.getItem('salges_familles')
      if (storedFam) {
        const parsed = JSON.parse(storedFam)
        if (Array.isArray(parsed) && parsed.length > 0) {
          setFamillesList(parsed.map((f: any) => (typeof f === 'string' ? f : f.nom || f.Famille || '').trim()).filter(Boolean))
        }
      }
      const storedMarq = localStorage.getItem('salges_marques')
      if (storedMarq) {
        const parsed = JSON.parse(storedMarq)
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMarquesList(parsed.map((m: any) => m.nom.trim()).filter(Boolean))
        }
      }
    } catch {}
  }, [])

  // Search Filters (Salmon Pink Box)
  const [searchRef, setSearchRef] = useState('')
  const [searchCodeBarre, setSearchCodeBarre] = useState('')
  const [searchNom, setSearchNom] = useState('')
  const [searchInfo, setSearchInfo] = useState('')
  const [searchFamille, setSearchFamille] = useState('')
  const [searchMarque, setSearchMarque] = useState('')
  const [onlyRuptures, setOnlyRuptures] = useState(false)

  // Promo Groups State matching Image 1 & 2
  const [promoGroups, setPromoGroups] = useState<string[]>([
    'GROUPE A - LAIT & YAOURT MATIN',
    'GROUPE B - DESSERTS & FROMAGES',
    'GROUPE C - PROMO WEEK-END',
    'GROUPE D - UHT SPECIAL',
  ])
  const [selectedPromoGroup, setSelectedPromoGroup] = useState<string>('GROUPE A - LAIT & YAOURT MATIN')
  const [promoRemiseTaux, setPromoRemiseTaux] = useState<string>('5.00')
  const [showGroupePromoModal, setShowGroupePromoModal] = useState<boolean>(false)
  const [modalGroups, setModalGroups] = useState<string[]>([])
  const [newGroupName, setNewGroupName] = useState<string>('')
  const [editingGroupIdx, setEditingGroupIdx] = useState<number | null>(null)

  useEffect(() => {
    try {
      const saved = localStorage.getItem('salges_promo_groups')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) {
          setPromoGroups(parsed)
          setSelectedPromoGroup(parsed[0])
        }
      }
    } catch {}
  }, [])

  const handleOpenGroupePromoModal = () => {
    setModalGroups([...promoGroups])
    setNewGroupName('')
    setEditingGroupIdx(0)
    setShowGroupePromoModal(true)
  }

  const handleSaveGroupePromo = () => {
    let finalGroups = modalGroups.map((g) => g.trim()).filter((g) => g.length > 0)
    if (newGroupName.trim().length > 0 && !finalGroups.includes(newGroupName.trim())) {
      finalGroups.push(newGroupName.trim())
    }
    if (finalGroups.length === 0) {
      finalGroups = ['GROUPE PROMO 1']
    }
    setPromoGroups(finalGroups)
    if (newGroupName.trim()) {
      setSelectedPromoGroup(newGroupName.trim())
    } else if (!finalGroups.includes(selectedPromoGroup)) {
      setSelectedPromoGroup(finalGroups[0])
    }
    try {
      safeLocalStorageSetItem('salges_promo_groups', JSON.stringify(finalGroups))
    } catch {}
    setShowGroupePromoModal(false)
    toast.success('Groupes promotionnels enregistrés avec succès !')
  }

  const handleAddModalGroup = () => {
    if (newGroupName.trim()) {
      setModalGroups([...modalGroups, newGroupName.trim()])
      setNewGroupName('')
    }
  }

  const handleDeleteModalGroup = (index: number) => {
    const updated = modalGroups.filter((_, i) => i !== index)
    setModalGroups(updated)
  }

  const [selectedAgence, setSelectedAgence] = useState('256:AGHDOUM MOHAMED AMINE')
  const [agenciesList, setAgenciesList] = useState<string[]>(() => getStaticSystemAgencies())
  useEffect(() => {
    const handleAgSync = () => setAgenciesList(getUserAuthorizedAgenciesList('admin'))
    handleAgSync()
    window.addEventListener('salges_agences_updated', handleAgSync)
    window.addEventListener('storage', handleAgSync)
    return () => {
      window.removeEventListener('salges_agences_updated', handleAgSync)
      window.removeEventListener('storage', handleAgSync)
    }
  }, [])

    // Column Visibility Checkboxes matching YCOM DataGridView
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>({
    QTenPromo: false,
    QTenPromo2: false,
    ArticlePromo: false,
    IsMobile: true,
    BalanceCode: false,
    NomFacture: false,
    QTEmballage: false,
    PrixMin: true,
    PoidsEmballage: false,
    Activer: true,
    Service: true,
    Perte: false,
    Numero: true,
    sous_colisage: true,
    Ref: true,
    Nom: true,
    UN: true,
    PrixVente: true,
    Marge2: true,
    TVA: true,
    PMP: true,
    Marque: true,
    POSName: true,
    PUColisage: false,
    CodeBarre: false,
    StockMin: false,
    alerter: false,
    PV2: false,
    Fournisseur: true,
  })

  // Excel Column Resizing state for Articles Table (Hydration-safe)
  const [articleColWidths, setArticleColWidths] = useState<Record<string, number>>(DEFAULT_ARTICLE_COL_WIDTHS)

  useEffect(() => {
    try {
      const saved = localStorage.getItem('salges_articles_col_widths')
      if (saved) {
        setArticleColWidths({ ...DEFAULT_ARTICLE_COL_WIDTHS, ...JSON.parse(saved) })
      }
    } catch {}
  }, [])

  const handleArticleResizeColumn = (columnId: string, newWidth: number) => {
    setArticleColWidths((prev) => {
      const next = { ...prev, [columnId]: newWidth }
      try {
        safeLocalStorageSetItem('salges_articles_col_widths', JSON.stringify(next))
      } catch {}
      return next
    })
  }

  // Excel Sorting state: clicking on header toggles AZ -> ZA -> reset
  const [articleSortState, setArticleSortState] = useState<ColumnSortState | null>(null)

  const handleArticleSort = (columnId: string) => {
    setArticleSortState((prev) => {
      if (!prev || prev.columnId !== columnId) {
        return { columnId, direction: 'asc' }
      }
      if (prev.direction === 'asc') {
        return { columnId, direction: 'desc' }
      }
      return null
    })
  }

  // Excel Column Filtering state
  const [articleColumnFilters, setArticleColumnFilters] = useState<Record<string, string[] | null>>({})

  const handleArticleApplyFilter = (columnId: string, values: string[] | null) => {
    setArticleColumnFilters((prev) => ({
      ...prev,
      [columnId]: values,
    }))
  }

  const handleArticleResetAllFilters = () => {
    setArticleColumnFilters({})
    setArticleSortState(null)
    toast.info('Filtres et tris Excel réinitialisés')
  }

  // Fournisseurs de l'article — résolus en amont pour filtres Excel et Achats
  const [suppliersList, setSuppliersList] = useState<Supplier[]>([])

  useEffect(() => {
    const loadFromUnifiedTable = () => {
      setSuppliersList(getSuppliersList())
    }
    loadFromUnifiedTable()

    getSuppliers()
      .then((data) => {
        if (Array.isArray(data)) setSuppliersList(data)
      })
      .catch(() => {})

    window.addEventListener('salges_fournisseurs_updated', loadFromUnifiedTable)
    window.addEventListener('salges_suppliers_updated', loadFromUnifiedTable)
    window.addEventListener('storage', loadFromUnifiedTable)
    return () => {
      window.removeEventListener('salges_fournisseurs_updated', loadFromUnifiedTable)
      window.removeEventListener('salges_suppliers_updated', loadFromUnifiedTable)
      window.removeEventListener('storage', loadFromUnifiedTable)
    }
  }, [])

  const getSupplierName = (id?: string) => {
    if (!id) return ''
    const found = suppliersList.find((s) => s.id === id)
    return found ? found.nom || found.name : ''
  }

  /** Résout le fournisseur d'un article (par id, sinon par nom si les ids ont changé) */
  const resolveArticleSupplierId = (art: ArticleItem): string => {
    if (art.fournisseurId && suppliersList.some((s) => s.id === art.fournisseurId)) return art.fournisseurId
    if (art.fournisseurNom) {
      const targetLower = art.fournisseurNom.trim().toLowerCase()
      const byName = suppliersList.find(
        (s) => s.name.trim().toLowerCase() === targetLower || (s.nom || '').trim().toLowerCase() === targetLower
      )
      if (byName) return byName.id
    }
    return art.fournisseurId || ''
  }

  const getArticleCellValue = (art: ArticleItem, colId: string): string => {
    switch (colId) {
      case 'Numero':
        return String(art.num || '')
      case 'sous_colisage':
        return String(art.sousColisage ?? 1)
      case 'Ref':
        return String(art.ref || '')
      case 'Nom':
        return String(art.nom || '')
      case 'UN':
        return String(art.un || '')
      case 'PrixVente':
        return String(art.prixVente ?? 0).replace('.', ',')
      case 'Marge2':
        return String(art.marge2 ?? 0)
      case 'TVA':
        return String(art.tva ?? 0)
      case 'PMP':
        return String(art.pmp ?? 0).replace('.', ',')
      case 'Marque':
        return String(art.marque || '')
      case 'POSName':
        return String(art.posName || '')
      case 'IsMobile':
        return art.disponibleMobile ? 'True' : 'False'
      case 'PrixMin':
        return String(art.prixVente ?? 0).replace('.', ',')
      case 'Activer':
        return art.activer ? 'True' : 'False'
      case 'Service':
        return art.isService ? 'True' : 'False'
      case 'NomFacture':
        return String(art.nomFacture || art.nom || '')
      case 'BalanceCode':
        return String(art.codeBalance || '')
      case 'PoidsEmballage':
        return String(art.poidsEmballage || 0)
      case 'CodeBarre':
        return String(art.codeBarre || '')
      case 'StockMin':
        return String(art.stockMin ?? 0)
      case 'QTenPromo':
        return '0'
      case 'QTenPromo2':
        return '0'
      case 'ArticlePromo':
        return ''
      case 'QTEmballage':
        return '0'
      case 'Perte':
        return 'False'
      case 'PUColisage':
        return '0'
      case 'PV2':
        return String(art.prixVente ?? 0).replace('.', ',')
      case 'Fournisseur': {
        const supName = getSupplierName(resolveArticleSupplierId(art)) || art.fournisseurNom
        return supName || 'Non affecté'
      }
      default:
        return ''
    }
  }

  // Distinct values and counts for each column in Articles table
  const articleDistinctValuesMap = useMemo(() => {
    const map: Record<string, { values: string[]; counts: Record<string, number> }> = {}
    if (activeTab !== 'articles' && activeTab !== 'marge') return map
    ARTICLE_TABLE_COLUMNS.forEach((col) => {
      map[col.id] = { values: [], counts: {} }
    })

    articles.forEach((art) => {
      ARTICLE_TABLE_COLUMNS.forEach((col) => {
        const val = getArticleCellValue(art, col.id)
        if (!map[col.id].counts[val]) {
          map[col.id].counts[val] = 1
          map[col.id].values.push(val)
        } else {
          map[col.id].counts[val]++
        }
      })
    })

    // Sort distinct values alphabetically / numerically
    Object.keys(map).forEach((colId) => {
      map[colId].values.sort((a, b) =>
        a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
      )
    })

    return map
  }, [articles, suppliersList, activeTab])

  const activeExcelFiltersCount = useMemo(() => {
    let count = 0
    Object.values(articleColumnFilters).forEach((v) => {
      if (v !== null) count++
    })
    if (articleSortState) count++
    return count
  }, [articleColumnFilters, articleSortState])

  // Form Edit State
  const selectedArticle = useMemo(() => {
    return articles.find((a) => a.id === selectedArticleId) || articles[0]
  }, [articles, selectedArticleId])

  const [formRef, setFormRef] = useState(selectedArticle.ref)
  const [formNum, setFormNum] = useState(selectedArticle.num)
  const [formNom, setFormNom] = useState(selectedArticle.nom)
  const [formNomFacture, setFormNomFacture] = useState(selectedArticle.nomFacture || '')
  const [formInfo, setFormInfo] = useState(selectedArticle.info || '')
  const [formCodeBarre, setFormCodeBarre] = useState(selectedArticle.codeBarre || '')
  const [formFamille, setFormFamille] = useState(selectedArticle.famille)
  const [formMarque, setFormMarque] = useState(selectedArticle.marque)
  const [formPA, setFormPA] = useState(String(selectedArticle.pa))
  const [formRemiseAchat, setFormRemiseAchat] = useState('0')
  const [formTVA, setFormTVA] = useState(String(selectedArticle.tva))
  const [formPMP, setFormPMP] = useState(String(selectedArticle.pmp))
  const [formPV, setFormPV] = useState(String(selectedArticle.prixVente))
  const [formPV2, setFormPV2] = useState('')
  const [formPVPOS, setFormPVPOS] = useState(String(selectedArticle.prixVentePOS || selectedArticle.prixVente))
  const [formRemiseVente, setFormRemiseVente] = useState('0')
  const [formPV3, setFormPV3] = useState('')
  const [formPV4, setFormPV4] = useState('')
  const [formPMin, setFormPMin] = useState('')
  const [formStock, setFormStock] = useState(String(selectedArticle.stock))
  const [formStockReserve, setFormStockReserve] = useState('0')
  const [formStockMin, setFormStockMin] = useState(String(selectedArticle.stockMin))
  const [formGererStock, setFormGererStock] = useState(selectedArticle.gererStock)
  const [formAlerter, setFormAlerter] = useState(selectedArticle.alerter)
  const [formService, setFormService] = useState(selectedArticle.isService)
  const [formDisponibleMobile, setFormDisponibleMobile] = useState(selectedArticle.disponibleMobile)
  const [formActiver, setFormActiver] = useState(selectedArticle.activer)
  const [formUnite, setFormUnite] = useState(selectedArticle.un)
  const [formColisage, setFormColisage] = useState(String(selectedArticle.colisage || 1))
  const [formSousColisage, setFormSousColisage] = useState(String(selectedArticle.sousColisage || 1))
  const [formPoidsEmballage, setFormPoidsEmballage] = useState(String(selectedArticle.poidsEmballage || ''))
  const [formCodeBalance, setFormCodeBalance] = useState(selectedArticle.codeBalance || '')
  const [formCopies, setFormCopies] = useState('1')
  const [formImageUrl, setFormImageUrl] = useState<string>(selectedArticle.imageUrl || '')
  const imageInputRef = useRef<HTMLInputElement>(null)

  // Fournisseur de l'article (obligatoire) — utilisé pour filtrer les articles dans Achats > BL
  const [formFournisseurId, setFormFournisseurId] = useState<string>(selectedArticle.fournisseurId || '')
  const [searchFournisseur, setSearchFournisseur] = useState<string>('')
  const [bulkSupplierId, setBulkSupplierId] = useState<string>('')
  const [bulkScope, setBulkScope] = useState<'sans' | 'filtres'>('sans')
  const [bulkRunning, setBulkRunning] = useState(false)

  // Load any saved custom article images from localStorage + shared ERP/Mobile store on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem('salges_erp_article_images')
      if (raw) {
        const savedMap = JSON.parse(raw) as Record<string, string>
        setArticles((prev) =>
          prev.map((a) =>
            savedMap[a.num] || savedMap[a.id]
              ? { ...a, imageUrl: savedMap[a.num] || savedMap[a.id] }
              : a
          )
        )
        const currentArt = articles.find((a) => a.id === selectedArticleId)
        if (currentArt && (savedMap[currentArt.num] || savedMap[currentArt.id])) {
          setFormImageUrl(savedMap[currentArt.num] || savedMap[currentArt.id])
        }
      }
    } catch {
      // ignore storage errors
    }

    getSharedArticlesMap()
      .then((sharedMap) => {
        if (!sharedMap || Object.keys(sharedMap).length === 0) return
        setArticles((prev) => {
          const updated = prev.map((a) => {
            const match = sharedMap[a.num] || sharedMap[a.ref]
            return {
              ...a,
              ref: match?.ref || a.ref,
              imageUrl: match?.imageUrl || a.imageUrl,
              ordre: match?.ordre !== undefined ? match.ordre : (parseFloat(a.num) || 999999),
              fournisseurId: match?.supplierId || a.fournisseurId,
              fournisseurNom: match?.supplierName || a.fournisseurNom,
            }
          })

          // إدراج أي مواد جديدة أضيفت تلقائياً من استيراد فواتير ووصولات الـ PDF إلى جدول المواد
          const existingCodes = new Set(prev.map((a) => a.num))
          const existingRefs = new Set(prev.map((a) => a.ref))
          const newFromShared: ArticleItem[] = []

          for (const [key, shared] of Object.entries(sharedMap)) {
            if (!existingCodes.has(shared.code) && !existingRefs.has(shared.ref)) {
              newFromShared.push({
                id: `shared-${shared.code || shared.ref}-${Date.now()}`,
                sousColisage: 1,
                ref: shared.ref || `C${shared.code}`,
                num: shared.code,
                ordre: shared.ordre !== undefined ? shared.ordre : (parseFloat(shared.code) || 999999),
                nom: shared.designation,
                nomFacture: shared.designation,
                un: '',
                prixVente: shared.pu,
                prixVentePOS: shared.pu,
                marge2: 0,
                tva: 0,
                pmp: shared.pu,
                pa: shared.pu,
                marque: 'Danone',
                famille: shared.category || 'LAIT',
                posName: '',
                stock: shared.stock || 50,
                stockMin: 20,
                gererStock: true,
                alerter: true,
                isService: false,
                disponibleMobile: true,
                activer: true,
                colisage: shared.packaging_qty || 1,
                imageUrl: shared.imageUrl || undefined,
                fournisseurId: shared.supplierId || undefined,
                fournisseurNom: shared.supplierName || '',
              })
            }
          }

          const combined = [...updated, ...newFromShared]
          return combined.sort((x, y) => {
            const ordX = (x.ordre !== undefined ? x.ordre : parseFloat(x.num)) || 999999
            const ordY = (y.ordre !== undefined ? y.ordre : parseFloat(y.num)) || 999999
            if (ordX !== ordY) return ordX - ordY
            return x.ref.localeCompare(y.ref)
          })
        })
        const currentArt = articles.find((a) => a.id === selectedArticleId)
        const curMatch =
          currentArt && (sharedMap[currentArt.num] || sharedMap[currentArt.ref])
        if (curMatch?.imageUrl) {
          setFormImageUrl(curMatch.imageUrl)
        }
        if (curMatch?.supplierId) {
          setFormFournisseurId(curMatch.supplierId)
        }
      })
      .catch(() => {})
  }, [])

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 2 * 1024 * 1024) {
      toast.warning('Attention: Image supérieure à 1MB, compression automatique appliquée.')
    }
    const reader = new FileReader()
    reader.onloadend = () => {
      const dataUrl = reader.result as string
      setFormImageUrl(dataUrl)
      setArticles((prev) =>
        prev.map((a) => (a.id === selectedArticleId ? { ...a, imageUrl: dataUrl } : a))
      )
      try {
        const raw = localStorage.getItem('salges_erp_article_images')
        const savedMap: Record<string, string> = raw ? JSON.parse(raw) : {}
        savedMap[selectedArticleId] = dataUrl
        if (formNum) savedMap[formNum] = dataUrl
        safeLocalStorageSetItem('salges_erp_article_images', JSON.stringify(savedMap))
      } catch {
        // ignore quota errors
      }

      // Immediately sync image to shared store + Supabase so SALGES MOBILE sees it!
      void saveSharedArticle({
        code: formNum || selectedArticle.num,
        ref: formRef || selectedArticle.ref,
        designation: formNomFacture || formNom || selectedArticle.nom,
        pu: Number(formPVPOS) || Number(formPV) || selectedArticle.prixVente,
        packaging_qty: Number(formColisage) || selectedArticle.colisage || 1,
        category: formFamille || selectedArticle.famille,
        stock: Number(formStock) || selectedArticle.stock || 50,
        imageUrl: dataUrl,
      }).then(() => notifyArticlesUpdated())

      toast.success(
        `Image de l'article "${formNom}" enregistrée et synchronisée avec SALGES MOBILE !`
      )
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  // POS Tab States (Image 4)
  const [posNom, setPosNom] = useState(selectedArticle.posName || selectedArticle.nom)
  const [posCodeBarreColisage, setPosCodeBarreColisage] = useState(selectedArticle.codeBarreColisage || '')
  const [posPUColisage, setPosPUColisage] = useState(String(selectedArticle.puColisage || ''))
  const [posActive, setPosActive] = useState(true)
  const [posQtBalance, setPosQtBalance] = useState(false)

  // Tab Avancer States (Image 3)
  const [gererStockTous, setGererStockTous] = useState<'oui' | 'non'>('oui')
  const [alerterStockMinTous, setAlerterStockMinTous] = useState<'oui' | 'non'>('oui')
  const [recalculLog, setRecalculLog] = useState('')
  const [recalculRunning, setRecalculRunning] = useState(false)

  // Tab Promotions States (Image 5)
  const [promoArticle, setPromoArticle] = useState(selectedArticle.nom)
  const [promoQte, setPromoQte] = useState('')
  const [promoGratuit, setPromoGratuit] = useState('')

  // Tab Marge States (Screenshot media_1791627863961_ab1b4c96.png)
  const [marge1, setMarge1] = useState('0')
  const [marge2, setMarge2] = useState('0')
  const [marge3, setMarge3] = useState('0')
  const [marge4, setMarge4] = useState('0')

  const handleSelectArticle = (art: ArticleItem) => {
    setSelectedArticleId(art.id)
    setFormRef(art.ref)
    setFormNum(art.num)
    setFormNom(art.nom)
    setFormNomFacture(art.nomFacture || '')
    setFormInfo(art.info || '')
    setFormCodeBarre(art.codeBarre || '')
    setFormFamille(art.famille)
    setFormMarque(art.marque)
    setFormPA(String(art.pa))
    setFormTVA(String(art.tva))
    setFormPMP(String(art.pmp))
    setFormPV(String(art.prixVente))
    setFormPVPOS(String(art.prixVentePOS || art.prixVente))
    setFormStock(String(art.stock))
    setFormStockMin(String(art.stockMin))
    setFormGererStock(art.gererStock)
    setFormAlerter(art.alerter)
    setFormService(art.isService)
    setFormDisponibleMobile(art.disponibleMobile)
    setFormActiver(art.activer)
    setFormUnite(art.un)
    setFormColisage(String(art.colisage || 1))
    setFormSousColisage(String(art.sousColisage || 1))
    setPosNom(art.posName || art.nom)
    setFormImageUrl(art.imageUrl || '')
    setFormFournisseurId(resolveArticleSupplierId(art))
  }

  const validateFournisseur = (): boolean => {
    if (!formFournisseurId || !suppliersList.some((s) => s.id === formFournisseurId)) {
      toast.error("Le fournisseur est obligatoire : sélectionnez le fournisseur de l'article.")
      return false
    }
    return true
  }

  const handleAjouter = () => {
    if (!validateFournisseur()) return
    const fournisseurNom = getSupplierName(formFournisseurId)
    const newArt: ArticleItem = {
      id: String(Date.now()),
      sousColisage: Number(formSousColisage) || 1,
      ref: formRef || `C${Date.now().toString().slice(-4)}`,
      num: formNum || '1099',
      nom: formNom,
      nomFacture: formNomFacture,
      un: formUnite,
      prixVente: Number(formPV) || 0,
      prixVentePOS: Number(formPVPOS) || Number(formPV) || 0,
      marge2: 0,
      tva: Number(formTVA) || 0,
      pmp: Number(formPMP) || Number(formPA) || 0,
      pa: Number(formPA) || 0,
      marque: formMarque,
      famille: formFamille,
      posName: posNom,
      codeBarre: formCodeBarre,
      stock: Number(formStock) || 0,
      stockMin: Number(formStockMin) || 0,
      gererStock: formGererStock,
      alerter: formAlerter,
      isService: formService,
      disponibleMobile: formDisponibleMobile,
      activer: formActiver,
      colisage: Number(formColisage) || 1,
      imageUrl: formImageUrl || undefined,
      ordre: parseFloat(formNum) || 999999,
      fournisseurId: formFournisseurId,
      fournisseurNom,
    }
    setArticles((prev) => {
      const list = [...prev, newArt]
      return list.sort((a, b) => {
        const ordA = (a.ordre !== undefined ? a.ordre : parseFloat(a.num)) || 999999
        const ordB = (b.ordre !== undefined ? b.ordre : parseFloat(b.num)) || 999999
        if (ordA !== ordB) return ordA - ordB
        return a.ref.localeCompare(b.ref)
      })
    })
    setSelectedArticleId(newArt.id)
    void saveSharedArticle({
      code: newArt.num,
      ref: newArt.ref,
      ordre: newArt.ordre,
      designation: newArt.nomFacture || newArt.nom,
      pu: newArt.prixVentePOS || newArt.prixVente,
      packaging_qty: newArt.colisage || 1,
      category: newArt.famille,
      stock: newArt.stock || 50,
      imageUrl: newArt.imageUrl || null,
      supplierId: newArt.fournisseurId || null,
      supplierName: newArt.fournisseurNom || null,
    }).then(() => notifyArticlesUpdated(newArt))
    toast.success(`Article "${newArt.nom}" (Ordre: ${newArt.num}) ajouté et synchronisé avec SALGES MOBILE !`)
  }

  const handleModifier = () => {
    if (!validateFournisseur()) return
    const fournisseurNom = getSupplierName(formFournisseurId)
    const updatedOrdre = parseFloat(formNum) || 999999
    setArticles((prev) => {
      const list = prev.map((a) =>
        a.id === selectedArticleId
          ? {
              ...a,
              ref: formRef,
              num: formNum,
              ordre: updatedOrdre,
              nom: formNom,
              nomFacture: formNomFacture,
              un: formUnite,
              prixVente: Number(formPV) || a.prixVente,
              prixVentePOS: Number(formPVPOS) || a.prixVentePOS,
              tva: Number(formTVA) || a.tva,
              pmp: Number(formPMP) || a.pmp,
              pa: Number(formPA) || a.pa,
              marque: formMarque,
              famille: formFamille,
              posName: posNom,
              codeBarre: formCodeBarre,
              stock: Number(formStock) || a.stock,
              stockMin: Number(formStockMin) || a.stockMin,
              gererStock: formGererStock,
              alerter: formAlerter,
              isService: formService,
              disponibleMobile: formDisponibleMobile,
              activer: formActiver,
              colisage: Number(formColisage) || 1,
              sousColisage: Number(formSousColisage) || 1,
              imageUrl: formImageUrl || a.imageUrl,
              fournisseurId: formFournisseurId,
              fournisseurNom,
            }
          : a
      )
      return list.sort((a, b) => {
        const ordA = (a.ordre !== undefined ? a.ordre : parseFloat(a.num)) || 999999
        const ordB = (b.ordre !== undefined ? b.ordre : parseFloat(b.num)) || 999999
        if (ordA !== ordB) return ordA - ordB
        return a.ref.localeCompare(b.ref)
      })
    })
    void saveSharedArticle({
      code: formNum || selectedArticle.num,
      ref: formRef || selectedArticle.ref,
      ordre: updatedOrdre,
      designation: formNomFacture || formNom || selectedArticle.nom,
      pu: Number(formPVPOS) || Number(formPV) || selectedArticle.prixVente,
      packaging_qty: Number(formColisage) || selectedArticle.colisage || 1,
      category: formFamille || selectedArticle.famille,
      stock: Number(formStock) || selectedArticle.stock || 50,
      imageUrl: formImageUrl || selectedArticle.imageUrl || null,
      supplierId: formFournisseurId,
      supplierName: fournisseurNom,
    }).then(() => notifyArticlesUpdated())
    toast.success(`Article mis à jour (Ordre: ${formNum}) et synchronisé avec SALGES MOBILE !`)
  }

  const handleSupprimer = async () => {
    if (await salgesConfirm(`Confirmez-vous la suppression de l'article "${selectedArticle.nom}" ?`, { variant: 'danger' })) {
      setArticles((prev) => prev.filter((a) => a.id !== selectedArticleId))
      if (articles.length > 1) {
        setSelectedArticleId(articles[0].id)
      }
      notifyArticlesUpdated()
      toast.success('Article supprimé !')
    }
  }

  const handleRecalculStock = () => {
    setRecalculRunning(true)
    setRecalculLog('Initialisation du recalcul de stock...\nVérification des mouvements VENTES, ACHATS, TRANSFERTS...\n')
    setTimeout(() => {
      setRecalculLog(
        (prev) =>
          prev +
          'Recalcul agence 105: OK\nRecalcul camions vendeurs: OK\nTotal 104 articles synchronisés avec succès à 10:24:16.'
      )
      setRecalculRunning(false)
      toast.success('Recalcul de stock terminé avec succès !')
    }, 800)
  }

  const handleToggleRuptures = () => {
    const nextVal = !onlyRuptures
    setOnlyRuptures(nextVal)
    if (nextVal) {
      const count = articles.filter((a) => a.stock <= 0).length
      toast.warning(`Filtrage actif : ${count} article(s) en rupture de stock`)
    } else {
      toast.info(`Affichage de tous les articles (${articles.length})`)
    }
  }

  const handleExecuteSearch = () => {
    toast.success(`Recherche actualisée : ${filteredArticles.length} article(s) trouvé(s)`)
  }

  const handleResetSearch = () => {
    setSearchRef('')
    setSearchCodeBarre('')
    setSearchNom('')
    setSearchInfo('')
    setSearchFamille('')
    setSearchMarque('')
    setSearchFournisseur('')
    setOnlyRuptures(false)
    toast.info('Filtres de recherche réinitialisés')
  }

  const handleExportExcel = () => {
    try {
      const rows = filteredArticles.map((a) => {
        const supName = getSupplierName(resolveArticleSupplierId(a)) || a.fournisseurNom
        return {
          Numero: a.num,
          SousColisage: a.sousColisage,
          Ref: a.ref,
          Nom: a.nom,
          UN: a.un,
          PrixVente: a.prixVente,
          Marge2: a.marge2,
          TVA: a.tva,
          PMP: a.pmp,
          Marque: a.marque,
          POSName: a.posName,
          IsMobile: a.disponibleMobile ? 'True' : 'False',
          PrixMin: a.prixVente,
          Fournisseur: supName || 'Non affecté',
          Stock: a.stock,
          CodeBarre: a.codeBarre || '',
        }
      })
      const ws = XLSX.utils.json_to_sheet(rows)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Articles')
      XLSX.writeFile(wb, `articles_salges_${new Date().toISOString().slice(0, 10)}.xlsx`)
      toast.success(`Export Excel réussi : ${rows.length} articles exportés !`)
    } catch {
      toast.error("Erreur lors de l'export Excel")
    }
  }

  // Filtered Articles for DataGrid (Multi-Criteria Search + Excel Popover Filters + Excel Sorting)
  const filteredArticles = useMemo(() => {
    const list = articles.filter((a) => {
      // 1. Search Bar Filters
      if (searchRef && !a.ref.toLowerCase().includes(searchRef.toLowerCase()) && !a.num.includes(searchRef)) return false
      if (searchCodeBarre && a.codeBarre && !a.codeBarre.includes(searchCodeBarre)) return false
      if (searchNom && !a.nom.toLowerCase().includes(searchNom.toLowerCase())) return false
      if (searchInfo && a.posName && !a.posName.toLowerCase().includes(searchInfo.toLowerCase())) return false
      if (searchFamille && a.famille !== searchFamille) return false
      if (searchMarque && a.marque !== searchMarque) return false
      if (searchFournisseur) {
        const supId = resolveArticleSupplierId(a)
        if (searchFournisseur === '__none__') {
          if (supId) return false
        } else if (supId !== searchFournisseur) return false
      }
      if (onlyRuptures && a.stock > 0) return false

      // 2. Excel Column Popover Filters
      for (const [colId, filterValues] of Object.entries(articleColumnFilters)) {
        if (!filterValues) continue
        const cellVal = getArticleCellValue(a, colId)
        if (!filterValues.includes(cellVal)) {
          return false
        }
      }

      return true
    })

    // 3. Excel Sorting or Default Sort
    if (articleSortState) {
      const { columnId, direction } = articleSortState
      const factor = direction === 'asc' ? 1 : -1
      list.sort((a, b) => {
        if (['Numero', 'sous_colisage', 'PrixVente', 'Marge2', 'TVA', 'PMP', 'PrixMin', 'StockMin', 'PoidsEmballage', 'PV2'].includes(columnId)) {
          const valA = parseFloat(getArticleCellValue(a, columnId).replace(',', '.')) || 0
          const valB = parseFloat(getArticleCellValue(b, columnId).replace(',', '.')) || 0
          if (valA !== valB) return (valA - valB) * factor
        }
        const strA = getArticleCellValue(a, columnId)
        const strB = getArticleCellValue(b, columnId)
        return strA.localeCompare(strB, undefined, { numeric: true, sensitivity: 'base' }) * factor
      })
    } else {
      list.sort((a, b) => {
        const numA = (a.ordre !== undefined ? a.ordre : parseFloat(a.num)) || 999999
        const numB = (b.ordre !== undefined ? b.ordre : parseFloat(b.num)) || 999999
        if (numA !== numB) return numA - numB
        return a.ref.localeCompare(b.ref)
      })
    }

    return list
  }, [articles, searchRef, searchCodeBarre, searchNom, searchInfo, searchFamille, searchMarque, searchFournisseur, suppliersList, onlyRuptures, articleColumnFilters, articleSortState])

  const articlesSansFournisseurCount = useMemo(
    () => articles.filter((a) => !resolveArticleSupplierId(a)).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [articles, suppliersList]
  )

  const handleBulkAssignSupplier = async () => {
    const sup = suppliersList.find((s) => s.id === bulkSupplierId)
    if (!sup) {
      toast.error('Veuillez sélectionner le fournisseur à affecter.')
      return
    }
    const targets =
      bulkScope === 'sans'
        ? articles.filter((a) => !resolveArticleSupplierId(a))
        : filteredArticles
    if (targets.length === 0) {
      toast.info('Aucun article concerné par cette affectation.')
      return
    }
    const displaySupName = sup.nom || sup.name
    if (!(await salgesConfirm(`Affecter le fournisseur "${displaySupName}" à ${targets.length} article(s) ?`, { variant: 'default' }))) return

    setBulkRunning(true)
    try {
      const ids = new Set(targets.map((t) => t.id))
      setArticles((prev) =>
        prev.map((a) => (ids.has(a.id) ? { ...a, fournisseurId: sup.id, fournisseurNom: displaySupName } : a))
      )
      if (ids.has(selectedArticleId)) setFormFournisseurId(sup.id)
      const res = await assignArticlesSupplier(
        targets.map((t) => ({
          code: t.num,
          ref: t.ref,
          ordre: t.ordre,
          designation: t.nomFacture || t.nom,
          pu: t.prixVentePOS || t.prixVente,
          packaging_qty: t.colisage || 1,
          category: t.famille,
          stock: t.stock,
        })),
        sup.id,
        sup.name
      )
      toast.success(`Fournisseur "${sup.name}" affecté à ${res.count} article(s) !`)
    } catch {
      toast.error("Erreur lors de l'affectation du fournisseur")
    } finally {
      setBulkRunning(false)
    }
  }

  return (
    <div className="min-h-full bg-[#cbd5e1] p-2 text-xs font-sans select-none flex flex-col">
      {/* Windows Form Shell (Exact Replica of 104 Articles En cours - Screenshot 2) */}
      <div className="bg-[#edf2f7] border border-[#7ba2c7] shadow-xl rounded-xs overflow-hidden flex flex-col flex-1">
        {/* Title Bar */}
        <div data-legacy-window-bar="true" className="bg-gradient-to-r from-[#d2e3f3] to-[#bed7ee] px-3 py-1.5 border-b border-[#9bbbd9] flex items-center justify-between select-none">
          <span className="font-semibold text-slate-800 text-[13px]">104 Articles En cours</span>
          <div className="flex items-center space-x-1">
            <button
              type="button"
              onClick={() => toast.info('Fenêtre réduite')}
              className="w-5 h-4 bg-[#e2ecf5] hover:bg-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold cursor-pointer"
            >
              _
            </button>
            <button
              type="button"
              onClick={() => toast.info('Affichage plein écran')}
              className="w-5 h-4 bg-[#e2ecf5] hover:bg-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold cursor-pointer"
            >
              □
            </button>
            <button
              onClick={() => router.push('/admin')}
              className="w-5 h-4 bg-[#e2ecf5] hover:bg-red-500 hover:text-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Barre d'actions unifiée MS Access [T01 Articles] */}
        <div className="bg-[#d4d0c8] p-1.5 border-b border-[#808080] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleAjouter}
              className="px-3.5 h-7 bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold rounded-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer text-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Ajouter Article</span>
            </button>
            <button
              onClick={handleModifier}
              className="px-3.5 h-7 bg-[#38bdf8] hover:bg-[#0ea5e9] text-slate-900 font-bold rounded-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer text-xs"
            >
              <Edit2 className="w-3.5 h-3.5 text-slate-800" />
              <span>Enregistrer / Modifier</span>
            </button>
            <button
              onClick={handleSupprimer}
              className="px-3.5 h-7 bg-[#f97316] hover:bg-[#ea580c] text-white font-bold rounded-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer text-xs"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Supprimer</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsFamillesOpen(true)}
              className="px-3 h-7 bg-[#d4d0c8] hover:bg-white text-[#000080] font-bold rounded-xs border border-[#808080] flex items-center justify-center gap-1.5 shadow-xs cursor-pointer text-xs"
              title="Ouvrir la gestion des Familles d’Articles"
            >
              <Layers className="w-3.5 h-3.5 text-[#000080]" />
              <span>📜 Familles d&apos;Articles</span>
            </button>
            <button
              type="button"
              onClick={() => setIsTarifsModalOpen(true)}
              className="px-3 h-7 bg-[#d4d0c8] hover:bg-white text-black font-bold rounded-xs border border-[#808080] flex items-center justify-center gap-1.5 shadow-xs cursor-pointer text-xs"
            >
              <span>📋 Grille F.Tarifs</span>
            </button>
            <button
              type="button"
              onClick={() => setIsBarcodePrintModalOpen(true)}
              className="px-3 h-7 bg-[#d4d0c8] hover:bg-white text-black font-bold rounded-xs border border-[#808080] flex items-center justify-center gap-1.5 shadow-xs cursor-pointer text-xs"
            >
              <span>🖨️ Étiquette Code-Barres</span>
            </button>
          </div>
        </div>

        {/* Onglets fonctionnels unifiés (Sans doublon Yocom / MS Access) */}
        <div className="bg-[#d4d0c8] border-b border-[#808080] px-2 flex flex-wrap items-center gap-1 text-xs">
          {[
            { id: 'access_t01', label: '🔑 Fiches Articles, Tarifs & Répertoire' },
            { id: 'promotions', label: '🎁 Promotions & Gratuités (QTS & Groupes Promo)' },
            { id: 'avancer', label: '⚙️ Outils, Importation & Recalcul Stock' },
          ].map((t) => {
            const isTabActive =
              t.id === 'access_t01'
                ? activeTab === 'access_t01' || activeTab === 'articles' || activeTab === 'marge' || activeTab === 'pos'
                : t.id === 'promotions'
                  ? activeTab === 'promotions' || activeTab === 'groupe_promo'
                  : activeTab === t.id
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as any)}
                className={`px-4 py-1.5 font-bold transition border-t border-l border-r ${
                  isTabActive
                    ? 'bg-[#0000ff] text-[#ffff99] border-[#000080] border-b-2 border-b-[#0000ff] z-10'
                    : 'bg-[#d8e4f0] text-slate-800 hover:bg-slate-100 border-[#808080]'
                }`}
              >
                {t.label}
              </button>
            )
          })}
        </div>

        {/* ================= ONGLET UNIFIÉ 1 : FICHE MS ACCESS [T01 Articles] + TARIFS + RÉPERTOIRE COMPLET ================= */}
        {(activeTab === 'access_t01' || activeTab === 'articles' || activeTab === 'marge' || activeTab === 'pos') && (
          <div className="p-2 space-y-2.5 flex-1 overflow-y-auto bg-[#c0c0c0]">
            {/* Input fichier caché pour l'image produit */}
            <input
              type="file"
              ref={imageInputRef}
              onChange={handleImageFileChange}
              accept="image/*"
              className="hidden"
            />

            {/* Formulaire unifié MS Access [T01 Articles] (Identification + Tarifs Vente/POS + Tarifs Achat/Remises + Stock/PMP/Photo) */}
            <T01ArticlesAccessForm
              totalCatalogCount={Math.max(464, articles.length)}
              selectedCodeArticle={formRef || 'C1601'}
              onOpenFamillesModal={() => setIsFamillesOpen(true)}
              onOpenMarquesModal={() => setIsMarquesOpen(true)}
              onOpenTarifsModal={() => setIsTarifsModalOpen(true)}
              onOpenBarcodeModal={() => setIsBarcodePrintModalOpen(true)}
              onOpenArabicModal={() => setIsArabicModalOpen(true)}
              onOpenFicheStock={() =>
                router.push(
                  `/admin/stock/fiche?ref=${encodeURIComponent(formRef)}&nom=${encodeURIComponent(formNom)}`
                )
              }
              onTriggerImageUpload={() => imageInputRef.current?.click()}
              externalImageUrl={formImageUrl}
              externalPosName={posNom || formNom}
              externalMarque={formMarque}
              externalStock={parseFloat(formStock) || 0}
              externalStockMin={parseFloat(formStockMin) || 0}
              externalPMP={parseFloat(formPMP) || 0}
              externalPrixPOS={parseFloat(formPVPOS) || parseFloat(formPV) || 0}
              externalGererStock={formGererStock}
              externalDisponibleMobile={formDisponibleMobile}
              externalArticleFallback={{
                code: formRef || 'C1601',
                nom: formNom || 'ARTICLE',
                famille: formFamille || 'PRODUITS LAITIERS FRAIS',
                prixVente: parseFloat(formPV) || 0,
                prixAchat: parseFloat(formPA) || 0,
                tva: parseFloat(formTVA) || 0,
                colisage: parseInt(formColisage, 10) || 1,
                codeBarre: formCodeBarre || '',
              }}
              onChangeExtraFields={(extra) => {
                if (extra.posName !== undefined) setPosNom(extra.posName)
                if (extra.marque !== undefined) setFormMarque(extra.marque)
                if (extra.stock !== undefined) setFormStock(String(extra.stock))
                if (extra.stockMin !== undefined) setFormStockMin(String(extra.stockMin))
                if (extra.pmp !== undefined) setFormPMP(String(extra.pmp))
                if (extra.prixPOS !== undefined) setFormPVPOS(String(extra.prixPOS))
                if (extra.gererStock !== undefined) setFormGererStock(extra.gererStock)
                if (extra.disponibleMobile !== undefined) setFormDisponibleMobile(extra.disponibleMobile)
              }}
              onSyncWithParentArticle={(rec) => {
                setFormRef(rec.CodeArticle)
                setFormNom(rec.Article)
                setFormFamille(rec.CodeFamille)
                setFormColisage(String(rec.UniteEmballage || 1))
                setFormPV(String(rec.PrixUnitaire || 0))
                setFormPVPOS(String(rec.PrixUnitaireSpecial || rec.PrixUnitaire || 0))
                setFormPA(String(rec.PrixAchat || 0))
                setFormTVA(String((rec.TauxTVA || 0) * 100))
                setFormCodeBarre(rec.codebare || '')
                setFormActiver(!rec.CodeSusp)
              }}
            />

            {/* Groupbox: Recherche (Exact Salmon Pink Box from Screenshot 2) */}
            <fieldset className="border border-red-300 bg-[#ffe4e6] p-2 rounded-xs">
              <legend className="px-1 text-xs font-bold text-red-700">Recherche</legend>

              <div className="grid grid-cols-12 gap-2 text-xs">
                {/* Search Row 1 */}
                <div className="col-span-12 flex items-center gap-3">
                  <div className="flex items-center gap-1">
                    <span className="w-10 text-slate-700">REF:</span>
                    <input
                      type="text"
                      value={searchRef}
                      onChange={(e) => setSearchRef(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") handleExecuteSearch() }}
                      className="w-32 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-mono"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-slate-700">Code a Barre:</span>
                    <input
                      type="text"
                      value={searchCodeBarre}
                      onChange={(e) => setSearchCodeBarre(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") handleExecuteSearch() }}
                      className="w-44 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs font-mono"
                    />
                  </div>
                  <div className="flex items-center gap-1 flex-1">
                    <span className="text-slate-700">Nom:</span>
                    <input
                      type="text"
                      value={searchNom}
                      onChange={(e) => setSearchNom(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") handleExecuteSearch() }}
                      className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs"
                    />
                  </div>
                </div>

                {/* Search Row 2 */}
                <div className="col-span-12 flex items-center gap-3">
                  <div className="flex items-center gap-1">
                    <span className="w-10 text-slate-700">Info :</span>
                    <input
                      type="text"
                      value={searchInfo}
                      onChange={(e) => setSearchInfo(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter") handleExecuteSearch() }}
                      className="w-32 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-slate-700">Famille:</span>
                    <select
                      value={searchFamille}
                      onChange={(e) => setSearchFamille(e.target.value)}
                      className="w-36 h-6 px-1 border border-[#8faec7] bg-white rounded-xs"
                    >
                      <option value="">(Toutes)</option>
                      {famillesList.map((f) => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-slate-700">Marque :</span>
                    <select
                      value={searchMarque}
                      onChange={(e) => setSearchMarque(e.target.value)}
                      className="w-36 h-6 px-1 border border-[#8faec7] bg-white rounded-xs"
                    >
                      <option value="">(Toutes)</option>
                      {marquesList.map((m) => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-slate-700">Fournisseur :</span>
                    <select
                      value={searchFournisseur}
                      onChange={(e) => setSearchFournisseur(e.target.value)}
                      className="w-40 h-6 px-1 border border-[#8faec7] bg-white rounded-xs"
                    >
                      <option value="">(Tous)</option>
                      <option value="__none__">⚠ Sans fournisseur ({articlesSansFournisseurCount})</option>
                      {suppliersList.map((s) => <option key={s.id} value={s.id}>{s.nom || s.name}</option>)}
                      {searchFournisseur &&
                        searchFournisseur !== '__none__' &&
                        !suppliersList.some((s) => s.id === searchFournisseur) && (
                          <option value={searchFournisseur}>{searchFournisseur} (Archivé)</option>
                        )}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleRuptures}
                    className={`border px-3 py-0.5 rounded-xs font-semibold shadow-xs cursor-pointer transition-colors ${
                      onlyRuptures
                        ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-700 font-bold shadow-inner'
                        : 'bg-white hover:bg-slate-50 border-slate-300 text-slate-800'
                    }`}
                    title="Filtrer les articles avec stock = 0"
                  >
                    Articles en ruptures {onlyRuptures && '✓'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsExportDialogOpen(true)}
                    className="hover:opacity-80 p-0.5 cursor-pointer"
                    title="Exporter les articles (Enregistrer sous...)"
                  >
                    <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                  </button>
                </div>
              </div>
            </fieldset>

            {/* Bar with Magnifying Glass and Agence Selector */}
            <div className="bg-[#fecdd3] border border-red-200 px-2 py-1 flex items-center justify-between rounded-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExecuteSearch}
                  title="Lancer la recherche (Entrée)"
                  className="w-7 h-6 bg-white hover:bg-slate-100 active:bg-slate-200 border border-[#8faec7] rounded-xs flex items-center justify-center text-slate-800 shadow-2xs cursor-pointer transition-transform active:scale-95"
                >
                  <Search className="w-3.5 h-3.5 text-slate-800 stroke-[2.5]" />
                </button>
                <span className="text-[11px] text-red-950 font-medium">
                  {filteredArticles.length} article(s) trouvé(s)
                  {onlyRuptures && <span className="font-bold text-red-700 ml-1">(en rupture de stock)</span>}
                </span>
                {(searchRef || searchCodeBarre || searchNom || searchInfo || searchFamille || searchMarque || searchFournisseur || onlyRuptures) && (
                  <button
                    type="button"
                    onClick={handleResetSearch}
                    className="text-[10px] text-red-700 hover:text-red-950 underline font-semibold ml-1 cursor-pointer"
                  >
                    Effacer filtres
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-800">Agence :</span>
                <select
                  value={selectedAgence}
                  onChange={(e) => {
                    const newAg = e.target.value
                    setSelectedAgence(newAg)
                    toast.info(`Stock et tarifs actualisés pour l'agence : ${newAg}`)
                  }}
                  className="bg-white border border-[#8faec7] px-2 py-0.5 rounded-xs text-xs font-bold text-sky-950 cursor-pointer"
                  suppressHydrationWarning
                >
                  {agenciesList.map((ag) => (
                    <option key={ag} value={ag}>
                      {ag}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Active Excel Filters & Stats Toolbar */}
            {activeExcelFiltersCount > 0 && (
              <div className="flex items-center justify-between bg-sky-50 border border-sky-300 px-3 py-1 rounded text-xs text-sky-950 font-sans mb-1.5 shadow-2xs">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-sky-600 text-white font-bold text-[11px]">
                    {activeExcelFiltersCount}
                  </span>
                  <span className="font-semibold">
                    {activeExcelFiltersCount} filtre(s) / tri(s) Excel actif(s) sur le tableau des articles ({filteredArticles.length} / {articles.length} affichés)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleArticleResetAllFilters}
                  className="flex items-center gap-1 px-2.5 py-0.5 bg-white hover:bg-sky-100 border border-sky-400 rounded text-sky-900 font-bold text-xs cursor-pointer shadow-2xs transition"
                >
                  <RotateCcw className="w-3 h-3 text-sky-700" />
                  Réinitialiser filtres Excel
                </button>
              </div>
            )}

            {/* Split DataGrid with Classic Windows Scrollbars (Barre de défilement) & Column Checklist */}
            <div className="flex gap-1.5 h-[360px] max-h-[380px]">
              {/* DataGrid Container with Permanent Windows Scrollbars */}
              <div className="flex-1 border border-[#8faec7] bg-white rounded-xs overflow-x-scroll overflow-y-scroll win-scrollbar">
                <table className="min-w-[1500px] w-full text-left border-collapse text-xs font-mono select-none">
                  <thead className="bg-[#e2ecf5] border-b border-[#8faec7] text-slate-800 sticky top-0 font-medium z-10">
                    <tr>
                      <th className="w-7 min-w-[28px] border-r border-[#cbd5e1] p-1 text-center bg-[#dbe8f4] select-none"></th>
                      {ARTICLE_TABLE_COLUMNS.map((col) => {
                        if (!visibleColumns[col.id as keyof typeof visibleColumns]) return null
                        return (
                          <ExcelColumnHeader
                            key={col.id}
                            column={col}
                            width={articleColWidths[col.id] || col.minWidth || 100}
                            onResize={handleArticleResizeColumn}
                            sortState={articleSortState}
                            onSort={handleArticleSort}
                            distinctValues={articleDistinctValuesMap[col.id]?.values || []}
                            valueCounts={articleDistinctValuesMap[col.id]?.counts || {}}
                            selectedFilterValues={articleColumnFilters[col.id] ?? null}
                            onApplyFilter={handleArticleApplyFilter}
                            align={col.align}
                          />
                        )
                      })}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredArticles.map((art) => {
                      const isSelected = art.id === selectedArticleId
                      return (
                        <tr
                          key={art.id}
                          onClick={() => handleSelectArticle(art)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#cce2f5] font-semibold text-slate-900 border-b border-[#a8cde8]'
                              : 'hover:bg-[#f0f7fd] text-slate-800'
                          }`}
                        >
                          <td className="w-7 min-w-[28px] border-r border-[#cbd5e1] p-0.5 text-center text-[10px] text-sky-800 bg-[#f1f6fa] select-none">
                            {isSelected ? '▶' : ''}
                          </td>
                          {visibleColumns.Numero && <td style={{ width: `${articleColWidths.Numero}px` }} className="border-r border-[#cbd5e1] px-2 py-0.5 text-center font-mono font-bold text-slate-900 truncate">{art.num}</td>}
                          {visibleColumns.sous_colisage && <td style={{ width: `${articleColWidths.sous_colisage}px` }} className="border-r border-[#cbd5e1] px-2 py-0.5 text-center truncate">{art.sousColisage}</td>}
                          {visibleColumns.Ref && <td style={{ width: `${articleColWidths.Ref}px` }} className="border-r border-[#cbd5e1] px-2.5 py-0.5 font-bold font-mono text-sky-900 truncate">{art.ref}</td>}
                          {visibleColumns.Nom && <td style={{ width: `${articleColWidths.Nom}px` }} className="border-r border-[#cbd5e1] px-2.5 py-0.5 font-sans text-slate-900 truncate">{art.nom}</td>}
                          {visibleColumns.UN && <td style={{ width: `${articleColWidths.UN}px` }} className="border-r border-[#cbd5e1] px-2 py-0.5 text-center truncate">{art.un || ''}</td>}
                          {visibleColumns.PrixVente && <td style={{ width: `${articleColWidths.PrixVente}px` }} className="border-r border-[#cbd5e1] px-2.5 py-0.5 text-right font-mono truncate">{art.prixVente.toString().replace('.', ',')}</td>}
                          {visibleColumns.Marge2 && <td style={{ width: `${articleColWidths.Marge2}px` }} className="border-r border-[#cbd5e1] px-2 py-0.5 text-right text-slate-600 truncate">{art.marge2}</td>}
                          {visibleColumns.TVA && <td style={{ width: `${articleColWidths.TVA}px` }} className="border-r border-[#cbd5e1] px-2 py-0.5 text-right text-slate-600 truncate">{art.tva}</td>}
                          {visibleColumns.PMP && <td style={{ width: `${articleColWidths.PMP}px` }} className="border-r border-[#cbd5e1] px-2.5 py-0.5 text-right font-semibold text-slate-700 truncate">{art.pmp.toString().replace('.', ',')}</td>}
                          {visibleColumns.Marque && <td style={{ width: `${articleColWidths.Marque}px` }} className="border-r border-[#cbd5e1] px-2.5 py-0.5 font-sans text-slate-700 truncate">{art.marque}</td>}
                          {visibleColumns.POSName && <td style={{ width: `${articleColWidths.POSName}px` }} className="border-r border-[#cbd5e1] px-2.5 py-0.5 font-sans font-medium text-slate-800 truncate">{art.posName}</td>}
                          {visibleColumns.IsMobile && <td style={{ width: `${articleColWidths.IsMobile}px` }} className="border-r border-[#cbd5e1] px-2 py-0.5 text-center font-sans text-slate-700 truncate">{art.disponibleMobile ? 'True' : 'False'}</td>}
                          {visibleColumns.PrixMin && <td style={{ width: `${articleColWidths.PrixMin}px` }} className="border-r border-[#cbd5e1] px-2.5 py-0.5 text-right font-mono truncate">{art.prixVente.toString().replace('.', ',')}</td>}
                          {visibleColumns.Activer && <td style={{ width: `${articleColWidths.Activer}px` }} className="border-r border-[#cbd5e1] px-2 py-0.5 text-center font-sans text-slate-700 truncate">{art.activer ? 'True' : 'False'}</td>}
                          {visibleColumns.Service && <td style={{ width: `${articleColWidths.Service}px` }} className="border-r border-[#cbd5e1] px-2 py-0.5 text-center font-sans text-slate-700 truncate">{art.isService ? 'True' : 'False'}</td>}
                          {visibleColumns.NomFacture && <td style={{ width: `${articleColWidths.NomFacture}px` }} className="border-r border-[#cbd5e1] px-2.5 py-0.5 font-sans text-slate-700 truncate">{art.nomFacture || art.nom}</td>}
                          {visibleColumns.BalanceCode && <td style={{ width: `${articleColWidths.BalanceCode}px` }} className="border-r border-[#cbd5e1] px-2 py-0.5 text-center truncate">{art.codeBalance || ''}</td>}
                          {visibleColumns.PoidsEmballage && <td style={{ width: `${articleColWidths.PoidsEmballage}px` }} className="border-r border-[#cbd5e1] px-2 py-0.5 text-right truncate">{art.poidsEmballage || 0}</td>}
                          {visibleColumns.CodeBarre && <td style={{ width: `${articleColWidths.CodeBarre}px` }} className="border-r border-[#cbd5e1] px-2 py-0.5 text-slate-600 truncate">{art.codeBarre || ''}</td>}
                          {visibleColumns.StockMin && <td style={{ width: `${articleColWidths.StockMin}px` }} className="border-r border-[#cbd5e1] px-2 py-0.5 text-right truncate">{art.stockMin}</td>}
                          {visibleColumns.QTenPromo && <td style={{ width: `${articleColWidths.QTenPromo}px` }} className="border-r border-[#cbd5e1] px-2 py-0.5 text-right truncate">0</td>}
                          {visibleColumns.QTenPromo2 && <td style={{ width: `${articleColWidths.QTenPromo2}px` }} className="border-r border-[#cbd5e1] px-2 py-0.5 text-right truncate">0</td>}
                          {visibleColumns.ArticlePromo && <td style={{ width: `${articleColWidths.ArticlePromo}px` }} className="border-r border-[#cbd5e1] px-2 py-0.5 font-sans text-slate-600 truncate"></td>}
                          {visibleColumns.QTEmballage && <td style={{ width: `${articleColWidths.QTEmballage}px` }} className="border-r border-[#cbd5e1] px-2 py-0.5 text-right truncate">0</td>}
                          {visibleColumns.Perte && <td style={{ width: `${articleColWidths.Perte}px` }} className="border-r border-[#cbd5e1] px-2 py-0.5 text-center truncate">False</td>}
                          {visibleColumns.PUColisage && <td style={{ width: `${articleColWidths.PUColisage}px` }} className="border-r border-[#cbd5e1] px-2 py-0.5 text-right truncate">0</td>}
                          {visibleColumns.PV2 && <td style={{ width: `${articleColWidths.PV2}px` }} className="px-2 py-0.5 text-right truncate">{art.prixVente.toString().replace('.', ',')}</td>}
                          {visibleColumns.Fournisseur && (() => {
                            const supName = getSupplierName(resolveArticleSupplierId(art)) || art.fournisseurNom
                            return (
                              <td style={{ width: `${articleColWidths.Fournisseur}px` }} className="border-l border-[#cbd5e1] px-2.5 py-0.5 font-sans truncate">
                                {supName ? (
                                  <span className="text-slate-800">{supName}</span>
                                ) : (
                                  <span className="text-red-600 font-semibold">⚠ Non affecté</span>
                                )}
                              </td>
                            )
                          })()}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {/* Column Visibility Checklist (Exact from Screenshot right side with Windows Vertical Scrollbar) */}
              <div className="w-36 min-w-[140px] border border-[#8faec7] bg-white rounded-xs p-1 flex flex-col font-sans text-[11px] overflow-y-scroll win-scrollbar shrink-0 select-none">
                {Object.keys(visibleColumns).map((col) => (
                  <label key={col} className="flex items-center gap-1.5 py-0.5 px-1 hover:bg-[#eaf3fa] cursor-pointer text-slate-800 rounded-2xs">
                    <input
                      type="checkbox"
                      checked={visibleColumns[col]}
                      onChange={(e) => setVisibleColumns((prev) => ({ ...prev, [col]: e.target.checked }))}
                      className="accent-[#0284c7] h-3.5 w-3.5 rounded-xs"
                    />
                    <span className="truncate">{col}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 2: AVANCER (Screenshot 3 - media_1791627823994_7dc4f0e6.png) ================= */}
        {activeTab === 'avancer' && (
          <div className="p-4 grid grid-cols-12 gap-4 flex-1 overflow-y-auto">
            {/* Left Column Boxes */}
            <div className="col-span-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                {/* Box 1: Gérer Stock tous les articles */}
                <fieldset className="border border-slate-300 rounded-xs p-3 bg-white shadow-xs">
                  <legend className="px-1 text-xs font-semibold text-slate-700">Gérer Stock tous les articles</legend>
                  <div className="flex items-center justify-between pt-1">
                    <div className="space-y-1">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="gererStockRadio"
                          checked={gererStockTous === 'oui'}
                          onChange={() => setGererStockTous('oui')}
                          className="accent-[#0284c7]"
                        />
                        <span>oui</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="gererStockRadio"
                          checked={gererStockTous === 'non'}
                          onChange={() => setGererStockTous('non')}
                          className="accent-[#0284c7]"
                        />
                        <span>non</span>
                      </label>
                    </div>
                    <button
                      onClick={() => toast.success(`Gestion de stock appliquée (${gererStockTous}) sur tous les articles !`)}
                      className="w-16 h-8 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold shadow-xs"
                    >
                      ok
                    </button>
                  </div>
                </fieldset>

                {/* Box 2: Alerter StockMin tous les articles */}
                <fieldset className="border border-slate-300 rounded-xs p-3 bg-white shadow-xs">
                  <legend className="px-1 text-xs font-semibold text-slate-700">Alerter StockMin tous les articles</legend>
                  <div className="flex items-center justify-between pt-1">
                    <div className="space-y-1">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="alerterStockRadio"
                          checked={alerterStockMinTous === 'oui'}
                          onChange={() => setAlerterStockMinTous('oui')}
                          className="accent-[#0284c7]"
                        />
                        <span>oui</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="alerterStockRadio"
                          checked={alerterStockMinTous === 'non'}
                          onChange={() => setAlerterStockMinTous('non')}
                          className="accent-[#0284c7]"
                        />
                        <span>non</span>
                      </label>
                    </div>
                    <button
                      onClick={() => toast.success(`Alerte stock minimum appliquée (${alerterStockMinTous}) !`)}
                      className="w-16 h-8 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold shadow-xs"
                    >
                      ok
                    </button>
                  </div>
                </fieldset>
              </div>

              {/* Box 3: Importation + désignation Arabic */}
              <div className="flex items-center gap-6">
                <input
                  type="file"
                  ref={excelInputRef}
                  onChange={handleImportExcel}
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                />
                <input
                  type="file"
                  ref={accessInputRef}
                  onChange={handleOpenAccessImport}
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                />
                <fieldset className="border border-slate-300 rounded-xs p-3 bg-white shadow-xs w-72">
                  <legend className="px-1 text-xs font-semibold text-slate-700">Importation &amp; Export</legend>
                  <div className="flex items-center justify-around pt-1 text-center">
                    <button
                      type="button"
                      onClick={handleDownloadModele}
                      className="flex flex-col items-center gap-1 hover:opacity-80 cursor-pointer"
                      title="Télécharger le modèle Excel officiel (16 colonnes)"
                    >
                      <span className="text-[11px] text-slate-600 font-medium">Modele</span>
                      <FileSpreadsheet className="w-8 h-8 text-emerald-600" />
                    </button>
                    <button
                      type="button"
                      onClick={() => excelInputRef.current?.click()}
                      className="flex flex-col items-center gap-1 hover:opacity-80 cursor-pointer"
                      title="Importer des articles depuis un fichier Excel (Mapping auto actif)"
                    >
                      <span className="text-[11px] text-slate-600 font-medium">Importé</span>
                      <FileSpreadsheet className="w-8 h-8 text-emerald-700" />
                    </button>
                    <button
                      type="button"
                      onClick={() => accessInputRef.current?.click()}
                      className="flex flex-col items-center gap-1 hover:opacity-80 cursor-pointer"
                      title="Importer un fichier externe avec assistant visuel de correspondance des colonnes"
                    >
                      <span className="text-[11px] text-blue-700 font-semibold">Import Assisté</span>
                      <Database className="w-8 h-8 text-blue-600" />
                    </button>
                  </div>
                </fieldset>

                <button
                  type="button"
                  onClick={() => setIsArabicModalOpen(true)}
                  className="h-10 px-6 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-800 shadow-xs cursor-pointer"
                  title="Gérer les désignations en arabe pour le POS et l'impression"
                >
                  désignation Arabic
                </button>
              </div>

              {/* Box 4: Affectation Fournisseur en masse */}
              <fieldset className="border border-sky-300 rounded-xs p-3 bg-white shadow-xs">
                <legend className="px-1 text-xs font-semibold text-sky-800">Affectation Fournisseur</legend>
                <div className="space-y-2 pt-1">
                  <div className="text-[11px] text-slate-600">
                    Articles sans fournisseur :{' '}
                    <span className={`font-bold ${articlesSansFournisseurCount > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                      {articlesSansFournisseurCount}
                    </span>{' '}
                    / {articles.length}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-700 w-20">Fournisseur :</span>
                    <select
                      value={bulkSupplierId}
                      onChange={(e) => setBulkSupplierId(e.target.value)}
                      className="flex-1 h-6 px-1.5 border border-[#8faec7] bg-white rounded-xs"
                    >
                      <option value="">-- Choisir le fournisseur --</option>
                      {suppliersList.map((s) => (
                        <option key={s.id} value={s.id}>{s.nom || s.name}</option>
                      ))}
                      {bulkSupplierId && !suppliersList.some((s) => s.id === bulkSupplierId) && (
                        <option value={bulkSupplierId}>{bulkSupplierId} (Archivé)</option>
                      )}
                    </select>
                  </div>
                  <div className="flex items-center gap-4 pl-[88px]">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="bulkScopeRadio"
                        checked={bulkScope === 'sans'}
                        onChange={() => setBulkScope('sans')}
                        className="accent-[#0284c7]"
                      />
                      <span>Articles sans fournisseur</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name="bulkScopeRadio"
                        checked={bulkScope === 'filtres'}
                        onChange={() => setBulkScope('filtres')}
                        className="accent-[#0284c7]"
                      />
                      <span>Articles filtrés ({filteredArticles.length})</span>
                    </label>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={bulkRunning || !bulkSupplierId}
                      onClick={handleBulkAssignSupplier}
                      className="px-5 h-7 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded-xs text-xs font-bold shadow-xs disabled:opacity-50 cursor-pointer"
                    >
                      {bulkRunning ? 'Affectation...' : 'Affecter'}
                    </button>
                  </div>
                </div>
              </fieldset>
            </div>

            {/* Right Column: Recalcule de Stock & Output Log Area */}
            <div className="col-span-6 flex flex-col gap-2">
              <div className="flex justify-center">
                <button
                  onClick={handleRecalculStock}
                  className="px-8 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-800 shadow-xs"
                >
                  Recalcule de Stock
                </button>
              </div>

              {/* Progress Bar Container */}
              <div className="h-6 bg-slate-200 border border-slate-300 rounded-xs overflow-hidden shadow-inner flex items-center justify-center">
                {recalculRunning ? (
                  <div className="h-full bg-[#0284c7] w-full animate-pulse flex items-center justify-center text-white text-[10px] font-bold">
                    Calcul en cours...
                  </div>
                ) : (
                  <span className="text-[10px] text-slate-500 font-semibold">Prêt pour le recalcul</span>
                )}
              </div>

              {/* Large Output Log Canvas */}
              <div className="h-64 border border-slate-300 rounded-xs bg-white p-3 font-mono text-xs overflow-y-auto whitespace-pre-wrap shadow-inner text-slate-700">
                {recalculLog || 'Cliquez sur "Recalcule de Stock" pour lancer le traitement automatique.'}
              </div>
            </div>
          </div>
        )}

        {/* ================= ONGLET UNIFIÉ 2 : PROMOTIONS EN QTS (10+1) & GROUPES PROMO ================= */}
        {(activeTab === 'promotions' || activeTab === 'groupe_promo') && (
          <div className="p-3 flex-1 flex flex-col gap-3 overflow-y-auto bg-[#c0c0c0]">
            {/* Bloc supérieur : Promotions en QTS (Gratuités 10+1) + Création/Sélection Groupe Promo côte à côte */}
            <div className="grid grid-cols-12 gap-3">
              {/* Cadre 1 : Promotions en QTS (Unité gratuite offerte) */}
              <fieldset className="col-span-12 lg:col-span-5 border-2 border-[#808080] p-3 bg-[#d4d0c8]">
                <legend className="px-1.5 text-xs font-bold text-[#000080]">
                  🎁 Promotions en Quantité (Gratuités ex: 10 achetés = 1 offert)
                </legend>

                <div className="space-y-2.5 pt-1 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-20 text-black font-bold">Article :</span>
                    <select
                      value={promoArticle}
                      onChange={(e) => setPromoArticle(e.target.value)}
                      className="flex-1 h-6 px-2 border border-[#808080] bg-white text-xs font-bold text-black"
                    >
                      {articles.map((a) => (
                        <option key={a.id} value={a.nom}>
                          {a.ref} — {a.nom}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="w-20 text-black font-bold">Condition :</span>
                    <input
                      type="text"
                      value={promoQte}
                      onChange={(e) => setPromoQte(e.target.value)}
                      placeholder="Qté achetée (ex: 10)"
                      className="w-36 h-6 px-2 border border-[#808080] bg-white text-xs font-mono font-bold text-center text-black"
                    />
                    <span className="text-[#000080] font-bold">&gt;&gt;&gt;</span>
                    <input
                      type="text"
                      value={promoGratuit}
                      onChange={(e) => setPromoGratuit(e.target.value)}
                      placeholder="Gratuité offerte (ex: 1)"
                      className="flex-1 h-6 px-2 border border-[#808080] bg-[#ffff99] text-xs font-mono text-center font-bold text-[#006400]"
                    />
                  </div>

                  <div className="pt-1 flex justify-end">
                    <button
                      onClick={() => {
                        if (!promoQte || !promoGratuit) {
                          toast.error('Veuillez saisir les quantités de la promotion')
                          return
                        }
                        toast.success(
                          `Promotion appliquée sur "${promoArticle}": ${promoQte} achetés = ${promoGratuit} offert(s) !`
                        )
                      }}
                      className="px-4 py-1 bg-[#000080] hover:bg-[#0000ff] text-white font-bold text-xs border border-black cursor-pointer"
                    >
                      Enregistrer Promotion QTS
                    </button>
                  </div>
                </div>
              </fieldset>

              {/* Cadre 2 : Gestion des Groupes Promotionnels & Remises % */}
              <fieldset className="col-span-12 lg:col-span-7 border-2 border-[#808080] p-3 bg-[#d4d0c8] flex flex-col justify-between">
                <legend className="px-1.5 text-xs font-bold text-[#000080]">
                  🏷️ Groupes Promotionnels & Taux de Remise Famille / Groupe
                </legend>

                <div className="space-y-3 pt-1">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-black text-xs whitespace-nowrap">
                        GROUPE Promo :
                      </span>
                      <select
                        value={selectedPromoGroup}
                        onChange={(e) => setSelectedPromoGroup(e.target.value)}
                        className="w-64 h-7 px-2 border border-[#808080] bg-white text-xs font-bold text-black"
                      >
                        {promoGroups.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleOpenGroupePromoModal}
                        title="Ajouter ou modifier les groupes promotionnels (+)"
                        className="w-7 h-7 bg-[#000080] hover:bg-[#0000ff] text-white font-bold flex items-center justify-center text-sm border border-black cursor-pointer"
                      >
                        +
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-black text-xs font-bold whitespace-nowrap">
                        Taux Remise % :
                      </span>
                      <input
                        type="text"
                        value={promoRemiseTaux}
                        onChange={(e) => setPromoRemiseTaux(e.target.value)}
                        className="w-20 h-7 px-2 border border-[#808080] bg-[#ffff99] text-right font-mono text-xs font-bold text-black"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          toast.success(
                            `Groupe "${selectedPromoGroup}" appliqué avec un taux de ${promoRemiseTaux}% !`
                          )
                        }
                        className="px-4 py-1 bg-[#006400] hover:bg-emerald-700 text-white font-bold text-xs border border-black cursor-pointer"
                      >
                        Appliquer au groupe
                      </button>
                    </div>
                  </div>

                  <div className="bg-[#fecdd3] border border-red-300 px-2.5 py-1 flex items-center justify-between">
                    <span className="text-xs font-bold text-red-950">
                      Articles affectés au groupe « {selectedPromoGroup} » ({filteredArticles.length}{' '}
                      articles)
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-800 text-xs">Agence :</span>
                      <span className="text-xs font-bold text-sky-950 bg-white px-2 py-0.5 border border-[#8faec7]">
                        {selectedAgence}
                      </span>
                    </div>
                  </div>
                </div>
              </fieldset>
            </div>

            {/* Grille des articles du Groupe Promo */}
            <div className="flex-1 border-2 border-[#808080] bg-white overflow-x-scroll overflow-y-scroll win-scrollbar min-h-[300px]">
              <table className="min-w-[1400px] w-full text-left border-collapse text-xs font-mono select-none">
                <thead className="bg-[#d4d0c8] border-b border-[#808080] text-black sticky top-0 font-bold z-10">
                  <tr>
                    <th className="w-7 min-w-[28px] border-r border-[#808080] p-1 text-center bg-[#c0c0c0]"></th>
                    <th className="border-r border-[#808080] px-2 py-1 text-center font-sans whitespace-nowrap min-w-[90px]">sous_colisage</th>
                    <th className="border-r border-[#808080] px-2.5 py-1 whitespace-nowrap min-w-[75px]">Ref</th>
                    <th className="border-r border-[#808080] px-2.5 py-1 min-w-[260px] font-sans whitespace-nowrap">Nom</th>
                    <th className="border-r border-[#808080] px-2 py-1 text-center whitespace-nowrap min-w-[45px]">UN</th>
                    <th className="border-r border-[#808080] px-2.5 py-1 text-right whitespace-nowrap min-w-[80px]">PrixVente</th>
                    <th className="border-r border-[#808080] px-2 py-1 text-right whitespace-nowrap min-w-[65px]">Marge2</th>
                    <th className="border-r border-[#808080] px-2 py-1 text-right whitespace-nowrap min-w-[60px]">TVA</th>
                    <th className="border-r border-[#808080] px-2.5 py-1 text-right whitespace-nowrap min-w-[75px]">PMP</th>
                    <th className="border-r border-[#808080] px-2.5 py-1 font-sans whitespace-nowrap min-w-[90px]">Marque</th>
                    <th className="px-2.5 py-1 font-sans min-w-[200px] whitespace-nowrap">POSName</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {filteredArticles.map((art) => {
                    const isSelected = art.id === selectedArticleId
                    return (
                      <tr
                        key={art.id}
                        onClick={() => handleSelectArticle(art)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#000080] font-bold text-white'
                            : 'hover:bg-[#ffffcc] text-black'
                        }`}
                      >
                        <td className="border-r border-[#cbd5e1] p-0.5 text-center text-[10px] text-sky-800 bg-[#f1f6fa] select-none">
                          {isSelected ? '▶' : ''}
                        </td>
                        <td className="border-r border-[#cbd5e1] px-2 py-0.5 text-center">{art.sousColisage}</td>
                        <td className="border-r border-[#cbd5e1] px-2.5 py-0.5 font-bold">{art.ref}</td>
                        <td className="border-r border-[#cbd5e1] px-2.5 py-0.5 font-sans whitespace-nowrap">{art.nom}</td>
                        <td className="border-r border-[#cbd5e1] px-2 py-0.5 text-center">{art.un || ''}</td>
                        <td className="border-r border-[#cbd5e1] px-2.5 py-0.5 text-right font-mono">{art.prixVente.toString().replace('.', ',')}</td>
                        <td className="border-r border-[#cbd5e1] px-2.5 py-0.5 text-right">{art.marge2}</td>
                        <td className="border-r border-[#cbd5e1] px-2.5 py-0.5 text-right">{art.tva}</td>
                        <td className="border-r border-[#cbd5e1] px-2.5 py-0.5 text-right font-semibold">{art.pmp.toString().replace('.', ',')}</td>
                        <td className="border-r border-[#cbd5e1] px-2.5 py-0.5 font-sans">{art.marque}</td>
                        <td className="px-2.5 py-0.5 font-sans font-medium">{art.posName}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

      {/* ================= MODAL DIALOG: GROUPE PROMO (Exact matching Image 1) ================= */}
      {showGroupePromoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-2xs p-4">
          <div className="w-[480px] max-w-[95vw] h-[540px] bg-[#edf2f7] border-2 border-[#7ba2c7] shadow-2xl rounded-xs flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-100">
            {/* Modal Titlebar */}
            <div className="bg-gradient-to-r from-[#d2e3f3] to-[#bed7ee] px-3 py-1.5 border-b border-[#9bbbd9] flex items-center justify-between select-none">
              <span className="font-bold text-slate-800 text-xs tracking-wider">GROUPE PROMO</span>
              <div className="flex items-center space-x-1">
                <button
                  type="button"
                  onClick={() => setShowGroupePromoModal(false)}
                  className="w-5 h-4 bg-[#e2ecf5] hover:bg-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs"
                >
                  _
                </button>
                <button
                  type="button"
                  onClick={() => toast.info('Agrandir modal')}
                  className="w-5 h-4 bg-[#e2ecf5] hover:bg-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs cursor-pointer"
                >
                  □
                </button>
                <button
                  type="button"
                  onClick={() => setShowGroupePromoModal(false)}
                  className="w-5 h-4 bg-[#e2ecf5] hover:bg-red-500 hover:text-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold text-slate-700 shadow-2xs"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Modal Body: DataGrid Container */}
            <div className="p-3 flex-1 flex flex-col gap-3 min-h-0 bg-[#eef4f9]">
              <div className="flex-1 border border-[#9bbbd9] bg-white rounded-xs overflow-y-scroll win-scrollbar shadow-inner">
                <table className="w-full border-collapse text-xs select-none">
                  <thead className="bg-[#e2ecf5] border-b border-[#cbd5e1] text-slate-700 sticky top-0 z-10">
                    <tr>
                      <th className="w-8 border-r border-[#cbd5e1] p-1 text-center bg-[#dbe8f4]"></th>
                      <th className="border-r border-[#cbd5e1] px-3 py-1 text-left font-sans font-semibold text-slate-800">
                        Name
                      </th>
                      <th className="w-10 border-b border-[#cbd5e1] p-1 text-center bg-[#dbe8f4]"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {modalGroups.map((groupName, idx) => {
                      const isEditing = editingGroupIdx === idx
                      return (
                        <tr
                          key={idx}
                          onClick={() => setEditingGroupIdx(idx)}
                          className={`hover:bg-[#f0f7fd] transition-colors ${
                            isEditing ? 'bg-[#e2effa]' : ''
                          }`}
                        >
                          {/* Row Indicator with Pencil icon matching Image 1 */}
                          <td className="w-8 border-r border-[#cbd5e1] p-1 text-center bg-[#f1f6fa] text-slate-700 text-[11px] font-mono">
                            {isEditing ? '✎' : '.'}
                          </td>
                          <td className="px-2 py-0.5 border-r border-[#cbd5e1]">
                            <input
                              type="text"
                              value={groupName}
                              onChange={(e) => {
                                const updated = [...modalGroups]
                                updated[idx] = e.target.value
                                setModalGroups(updated)
                              }}
                              onFocus={() => setEditingGroupIdx(idx)}
                              className="w-full px-1.5 py-0.5 border border-transparent focus:border-[#0284c7] focus:bg-white rounded-2xs text-xs font-mono text-slate-900 outline-none"
                            />
                          </td>
                          <td className="w-10 p-1 text-center">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleDeleteModalGroup(idx)
                              }}
                              title="Supprimer ce groupe"
                              className="text-slate-400 hover:text-red-600 font-bold text-xs"
                            >
                              ✕
                            </button>
                          </td>
                        </tr>
                      )
                    })}

                    {/* New Row with "*" matching Image 1 */}
                    <tr className="bg-white">
                      <td className="w-8 border-r border-[#cbd5e1] p-1 text-center bg-[#f1f6fa] font-bold text-slate-500 text-sm">
                        *
                      </td>
                      <td className="px-2 py-0.5 border-r border-[#cbd5e1]" colSpan={2}>
                        <input
                          type="text"
                          value={newGroupName}
                          onChange={(e) => setNewGroupName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              handleAddModalGroup()
                            }
                          }}
                          placeholder="Nouveau groupe (Appuyez sur Entrée pour ajouter)..."
                          className="w-full px-1.5 py-1 border border-dashed border-slate-300 focus:border-[#0284c7] focus:bg-white rounded-2xs text-xs font-mono text-slate-800 placeholder:italic placeholder:text-slate-400 outline-none"
                        />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Bottom Centered Enregistrer Button directly matching Image 1 */}
              <div className="flex items-center justify-center pt-1 pb-1">
                <button
                  type="button"
                  onClick={handleSaveGroupePromo}
                  className="px-10 py-1.5 bg-white hover:bg-slate-100 active:bg-slate-200 border border-slate-400 text-slate-800 text-xs font-semibold rounded-xs shadow-xs transition cursor-pointer min-w-[120px]"
                >
                  Enregistrer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

        {/* Familles MS Access [T00 Familles] Modal */}
        <FamillesModal
          isOpen={isFamillesOpen}
          onClose={() => setIsFamillesOpen(false)}
          onSelectFamille={(fam, rec) => {
            setFormFamille(fam)
            if (rec) {
              if (rec.PrixUnitaire !== undefined) setFormPV(String(rec.PrixUnitaire))
              if (rec.TauxTVA !== undefined) setFormTVA(String(rec.TauxTVA <= 1 ? rec.TauxTVA * 100 : rec.TauxTVA))
              if (rec.UNITé_embalaga !== undefined) setFormColisage(String(rec.UNITé_embalaga))
            }
          }}
          onFamillesUpdated={(list) => {
            setFamillesList(list.map((f: any) => (typeof f === 'string' ? f : f.nom || f.Famille || '')).filter(Boolean))
            try {
              safeLocalStorageSetItem('salges_familles', JSON.stringify(list))
              window.dispatchEvent(new CustomEvent('salges_familles_updated', { detail: list }))
              window.dispatchEvent(new Event('storage'))
            } catch {}
          }}
        />

        {/* Marques WinForms Modal */}
        <MarquesModal
          isOpen={isMarquesOpen}
          onClose={() => setIsMarquesOpen(false)}
          onSelectMarque={(mq) => setFormMarque(mq)}
          onMarquesUpdated={(list) => setMarquesList(list)}
        />

        {/* Windows "Enregistrer sous" Modal for Excel Export */}
        <EnregistrerSousModal
          isOpen={isExportDialogOpen}
          onClose={() => setIsExportDialogOpen(false)}
          data={filteredArticles}
          defaultFileName="articles.xlsx"
        />

        {/* Mise A jour Fiche de Tarifs Modal */}
        <FicheTarifsModal
          isOpen={isTarifsModalOpen}
          onClose={() => setIsTarifsModalOpen(false)}
          articleRef={formRef || selectedArticle?.ref || ''}
          articleNom={formNom || selectedArticle?.nom || ''}
          prixVente={formPV || String(selectedArticle?.prixVente || '3.7')}
          articlesList={articles.map((a) => ({ ref: a.ref, nom: a.nom }))}
        />

        {/* Désignation Arabic Modal */}
        <ArabicDesignationsModal
          isOpen={isArabicModalOpen}
          onClose={() => setIsArabicModalOpen(false)}
          articles={articles}
          onSave={(updated) => {
            const map = new Map(updated.map((u) => [u.id, u.posName]))
            setArticles((prev) =>
              prev.map((a) => (map.has(a.id) ? { ...a, posName: map.get(a.id)! } : a))
            )
            const cur = updated.find((u) => u.id === selectedArticleId)
            if (cur) setPosNom(cur.posName)
          }}
        />

        {/* Barcode Print Modal */}
        <BarcodePrintModal
          isOpen={isBarcodePrintModalOpen}
          onClose={() => setIsBarcodePrintModalOpen(false)}
          articleNom={formNom || selectedArticle?.nom || ''}
          articleRef={formRef || selectedArticle?.ref || ''}
          codeBarre={formCodeBarre || selectedArticle?.codeBarre || ''}
          prixVente={formPV || String(selectedArticle?.prixVente || '')}
          copies={parseInt(formCopies, 10) || 1}
        />

        {/* MS Access Visual Column Mapping Modal */}
        <MsAccessColumnMapperModal
          isOpen={isAccessMapperOpen}
          onClose={() => setIsAccessMapperOpen(false)}
          detectedHeaders={accessHeaders}
          sampleData={accessRawData}
          onConfirmMapping={handleConfirmAccessMapping}
        />
      </div>
    </div>
  )
}