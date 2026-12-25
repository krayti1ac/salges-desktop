'use client'

import React, { useState, useMemo } from 'react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import {
  Printer,
  FileSpreadsheet,
  RotateCcw,
  CheckCircle2,
  Calendar,
  Building,
  ArrowLeft,
  Search,
} from 'lucide-react'
import { resolveEmballageDisplayAbbreviation } from '@/lib/master-dropdowns'
import { useLiveEmballages, useLiveSuppliers } from '@/lib/use-live-master-data'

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

export interface JournalArticleRow {
  ord: number
  codeFamille: string
  codeArticle: string
  article: string
  commande: number
  rRecup: number
  rTech: number
  rComer: number
  totJetes: number
  pctRC: number
  pctJetes: number
  vNet: number
  valeur: number
  pctCA: number
}

export interface JournalEmballageRow {
  codeEmballage: string
  qteRecup: number
  codeEmballageEcart: string
  qteEcart: number
  valeurEcart: number
}

// Données réelles extraites de l'état officiel MS Access [R18 Journal de vente] (Capture 2)
export const SEED_JOURNAL_ARTICLES_01_08_NOV: JournalArticleRow[] = [
  { ord: 1, codeFamille: 'C100', codeArticle: 'C100', article: 'LAIT DE CROISSANCE 500ML', commande: 1542, rRecup: 588, rTech: 0, rComer: 13, totJetes: 13, pctRC: 1.36, pctJetes: 1.36, vNet: 941, valeur: 7848.33, pctCA: 0.18 },
  { ord: 2, codeFamille: 'C103', codeArticle: 'C103', article: 'LP SALIM ELO 47CL', commande: 85201, rRecup: 1114, rTech: 0, rComer: 1595, totJetes: 1595, pctRC: 1.90, pctJetes: 1.90, vNet: 82492, valeur: 299915.71, pctCA: 6.76 },
  { ord: 3, codeFamille: 'C118', codeArticle: 'C118', article: 'CENTRALE JIBI *24 VANILLE', commande: 12936, rRecup: 216, rTech: 0, rComer: 54, totJetes: 54, pctRC: 0.42, pctJetes: 0.42, vNet: 12666, valeur: 44207.97, pctCA: 1.00 },
  { ord: 4, codeFamille: 'C118', codeArticle: 'C118', article: 'LAIT UHT ENTIER SALIM 1/2L', commande: 22442, rRecup: 1452, rTech: 0, rComer: 18, totJetes: 18, pctRC: 0.09, pctJetes: 0.09, vNet: 20972, valeur: 202730.03, pctCA: 4.57 },
  { ord: 5, codeFamille: 'C119', codeArticle: 'C119', article: 'LAIT UHT ENTIER SALIM 1L SQUAR', commande: 62479, rRecup: 3042, rTech: 0, rComer: 96, totJetes: 96, pctRC: 0.16, pctJetes: 0.16, vNet: 59341, valeur: 311607.52, pctCA: 7.02 },
  { ord: 6, codeFamille: 'C118', codeArticle: 'C118', article: 'LAIT UHT ENTIER SALIM 1L SQUAR G', commande: 111288, rRecup: 5498, rTech: 0, rComer: 88, totJetes: 88, pctRC: 0.08, pctJetes: 0.08, vNet: 105700, valeur: 997410.63, pctCA: 22.47 },
  { ord: 7, codeFamille: 'C122', codeArticle: 'C122', article: 'DANUP BUBBLES BLUBERRRY VANILLE', commande: 3801, rRecup: 372, rTech: 0, rComer: 47, totJetes: 47, pctRC: 1.46, pctJetes: 1.46, vNet: 3182, valeur: 21615.31, pctCA: 0.49 },
  { ord: 8, codeFamille: 'C124', codeArticle: 'C124', article: "P'TIT DANUP FRAISE 130G", commande: 34942, rRecup: 4088, rTech: 0, rComer: 467, totJetes: 467, pctRC: 1.51, pctJetes: 1.51, vNet: 30387, valeur: 78476.39, pctCA: 1.77 },
  { ord: 9, codeFamille: 'C125', codeArticle: 'C125', article: 'PETIT DANUP 130G VANILLE', commande: 144, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pctRC: 0.00, pctJetes: 0.00, vNet: 144, valeur: 380.16, pctCA: 0.01 },
  { ord: 10, codeFamille: 'C124', codeArticle: 'C124', article: 'DANONE SACHET FRAISE 200G', commande: 42811, rRecup: 4994, rTech: 0, rComer: 486, totJetes: 486, pctRC: 1.29, pctJetes: 1.29, vNet: 37331, valeur: 80620.13, pctCA: 1.82 },
  { ord: 11, codeFamille: 'C126', codeArticle: 'C126', article: 'DANONE MAX FRUITS ROUGES 250G', commande: 15727, rRecup: 2492, rTech: 0, rComer: 472, totJetes: 472, pctRC: 3.57, pctJetes: 3.57, vNet: 12763, valeur: 54407.22, pctCA: 1.23 },
  { ord: 12, codeFamille: 'C126', codeArticle: 'C126', article: 'DANONE MAX VANILLE 250G', commande: 42, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pctRC: 0.00, pctJetes: 0.00, vNet: 42, valeur: 182.17, pctCA: 0.00 },
  { ord: 13, codeFamille: 'C128', codeArticle: 'C128', article: 'ACTIMEL PROTECT FRAISE 100G', commande: 7140, rRecup: 2094, rTech: 0, rComer: 131, totJetes: 131, pctRC: 2.60, pctJetes: 2.60, vNet: 4915, valeur: 14738.73, pctCA: 0.33 },
  { ord: 14, codeFamille: 'C128', codeArticle: 'C128', article: 'ACTIMEL PROTECT GING-CITR 100G', commande: 108, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pctRC: 0.00, pctJetes: 0.00, vNet: 108, valeur: 327.60, pctCA: 0.01 },
  { ord: 15, codeFamille: 'C128', codeArticle: 'C128', article: 'DANONE MAX ANANAS 440G', commande: 360, rRecup: 197, rTech: 0, rComer: 3, totJetes: 3, pctRC: 1.84, pctJetes: 1.84, vNet: 160, valeur: 831.36, pctCA: 0.02 },
  { ord: 16, codeFamille: 'C128', codeArticle: 'C128', article: 'DANONE MAX Pêche 440G', commande: 5064, rRecup: 817, rTech: 0, rComer: 158, totJetes: 155, pctRC: 3.72, pctJetes: 3.65, vNet: 4089, valeur: 20859.04, pctCA: 0.47 },
  { ord: 17, codeFamille: 'C122', codeArticle: 'C122', article: 'DANONE A BOIRE VANILLE 170G', commande: 26241, rRecup: 4793, rTech: 0, rComer: 462, totJetes: 462, pctRC: 2.15, pctJetes: 2.15, vNet: 20986, valeur: 72021.59, pctCA: 1.62 },
  { ord: 18, codeFamille: 'C122', codeArticle: 'C122', article: 'DANONE A BOIRE FRAISE 170G', commande: 192, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pctRC: 0.00, pctJetes: 0.00, vNet: 192, valeur: 669.27, pctCA: 0.02 },
  { ord: 19, codeFamille: 'C122', codeArticle: 'C122', article: 'DANONE A BOIRE PECHE ABRI 170G', commande: 96, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pctRC: 0.00, pctJetes: 0.00, vNet: 96, valeur: 334.64, pctCA: 0.01 },
  { ord: 20, codeFamille: 'C136', codeArticle: 'C136', article: 'DANAO PECHE ABRICOT 240ML /C24', commande: 5380, rRecup: 1938, rTech: 0, rComer: 235, totJetes: 235, pctRC: 6.83, pctJetes: 6.83, vNet: 3207, valeur: 11042.14, pctCA: 0.25 },
  { ord: 21, codeFamille: 'C146', codeArticle: 'C146', article: 'DANONE ASSIRI FRAISE 440G', commande: 49176, rRecup: 6873, rTech: 0, rComer: 455, totJetes: 453, pctRC: 1.08, pctJetes: 1.07, vNet: 41848, valeur: 213449.37, pctCA: 4.81 },
  { ord: 22, codeFamille: 'C146', codeArticle: 'C146', article: 'DAN.ASSIRI PANACHE 440G', commande: 24, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pctRC: 0.00, pctJetes: 0.00, vNet: 24, valeur: 124.70, pctCA: 0.00 },
  { ord: 23, codeFamille: 'C147', codeArticle: 'C147', article: 'ASSIRI AVOCAT AMANDE 440G', commande: 48, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pctRC: 0.00, pctJetes: 0.00, vNet: 48, valeur: 249.41, pctCA: 0.01 },
  { ord: 24, codeFamille: 'C147', codeArticle: 'C147', article: 'ASSIRI MANGUE BANANE 440G', commande: 24, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pctRC: 0.00, pctJetes: 0.00, vNet: 24, valeur: 124.70, pctCA: 0.00 },
  { ord: 25, codeFamille: 'C148', codeArticle: 'C148', article: 'ASSIRI FRUIT DU DRAG FRAMB 440G', commande: 48, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pctRC: 0.00, pctJetes: 0.00, vNet: 48, valeur: 249.41, pctCA: 0.01 },
  { ord: 26, codeFamille: 'C147', codeArticle: 'C147', article: 'DANONE 000% POMME-KIWI', commande: 4263, rRecup: 1887, rTech: 0, rComer: 97, totJetes: 97, pctRC: 4.08, pctJetes: 4.08, vNet: 2279, valeur: 11628.45, pctCA: 0.26 },
  { ord: 27, codeFamille: 'C200', codeArticle: 'C200', article: 'JAMILA GRENADINE', commande: 266727, rRecup: 32369, rTech: 0, rComer: 1237, totJetes: 1237, pctRC: 0.53, pctJetes: 0.53, vNet: 233121, valeur: 503052.92, pctCA: 11.33 },
  { ord: 28, codeFamille: 'C204', codeArticle: 'C204', article: 'JAMILA ELOPAK 440G', commande: 6579, rRecup: 1029, rTech: 0, rComer: 96, totJetes: 96, pctRC: 1.73, pctJetes: 1.73, vNet: 5454, valeur: 27818.31, pctCA: 0.63 },
  { ord: 29, codeFamille: 'C204', codeArticle: 'C204', article: 'JAMILA CUP 220G', commande: 9047, rRecup: 1852, rTech: 0, rComer: 189, totJetes: 189, pctRC: 2.63, pctJetes: 2.63, vNet: 7006, valeur: 29848.92, pctCA: 0.67 },
  { ord: 30, codeFamille: 'C204', codeArticle: 'C204', article: 'JAMILA MINI 75G', commande: 5190, rRecup: 1521, rTech: 0, rComer: 101, totJetes: 101, pctRC: 2.75, pctJetes: 2.75, vNet: 3568, valeur: 4573.35, pctCA: 0.10 },
  { ord: 31, codeFamille: 'C340', codeArticle: 'C340', article: 'DANONE ASSIL BANANE 110G', commande: 191538, rRecup: 28720, rTech: 0, rComer: 1776, totJetes: 1776, pctRC: 1.09, pctJetes: 1.09, vNet: 161042, valeur: 347768.30, pctCA: 7.83 },
  { ord: 32, codeFamille: 'C340', codeArticle: 'C340', article: 'DANONE ASSIL VANILLE 110G', commande: 384, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pctRC: 0.00, pctJetes: 0.00, vNet: 384, valeur: 844.80, pctCA: 0.02 },
  { ord: 33, codeFamille: 'C340', codeArticle: 'C340', article: 'DANONE ASSIL PECHE 110G', commande: 192, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pctRC: 0.00, pctJetes: 0.00, vNet: 192, valeur: 422.40, pctCA: 0.01 },
  { ord: 34, codeFamille: 'C340', codeArticle: 'C340', article: 'DANONE ASSIL ANANAS 110G', commande: 192, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pctRC: 0.00, pctJetes: 0.00, vNet: 192, valeur: 422.40, pctCA: 0.01 },
  { ord: 35, codeFamille: 'C342', codeArticle: 'C342', article: 'DANONE VELOUTE NATURE 110G', commande: 32948, rRecup: 4686, rTech: 0, rComer: 362, totJetes: 362, pctRC: 1.28, pctJetes: 1.28, vNet: 27900, valeur: 60165.37, pctCA: 1.36 },
  { ord: 36, codeFamille: 'C310', codeArticle: 'C310', article: 'MOUFID VIT VANILLE 50G', commande: 77444, rRecup: 9400, rTech: 0, rComer: 819, totJetes: 819, pctRC: 1.20, pctJetes: 1.20, vNet: 67225, valeur: 59365.30, pctCA: 1.34 },
  { ord: 37, codeFamille: 'C310', codeArticle: 'C310', article: 'MOUFID VIT FRAISE 50G', commande: 432, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pctRC: 0.00, pctJetes: 0.00, vNet: 432, valeur: 388.80, pctCA: 0.01 },
  { ord: 38, codeFamille: 'C310', codeArticle: 'C310', article: 'MOUFID PECHE ABRICOT 50G', commande: 144, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pctRC: 0.00, pctJetes: 0.00, vNet: 144, valeur: 129.60, pctCA: 0.00 },
  { ord: 39, codeFamille: 'C333', codeArticle: 'C333', article: 'ACTIVIA BRASSE CEREALE 110G', commande: 36952, rRecup: 4236, rTech: 0, rComer: 937, totJetes: 937, pctRC: 2.86, pctJetes: 2.86, vNet: 31779, valeur: 81082.40, pctCA: 1.83 },
  { ord: 40, codeFamille: 'C336', codeArticle: 'C336', article: 'ACTIVIA A BOIRE 240G NATU SUCR', commande: 5306, rRecup: 1567, rTech: 0, rComer: 377, totJetes: 377, pctRC: 10.08, pctJetes: 10.08, vNet: 3362, valeur: 17082.75, pctCA: 0.38 },
  { ord: 41, codeFamille: 'C336', codeArticle: 'C336', article: 'ACTIVIA A BOIRE 240G ANA FRAIS', commande: 42, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pctRC: 0.00, pctJetes: 0.00, vNet: 42, valeur: 216.72, pctCA: 0.00 },
  { ord: 42, codeFamille: 'C337', codeArticle: 'C337', article: 'ACTIVIA SELECTI ANANAS PASSION', commande: 1458, rRecup: 20, rTech: 0, rComer: 38, totJetes: 38, pctRC: 2.51, pctJetes: 2.51, vNet: 1400, valeur: 3572.02, pctCA: 0.08 },
  { ord: 43, codeFamille: 'C337', codeArticle: 'C337', article: 'FRUIT DE NON PAYS ABRICOT', commande: 120, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pctRC: 0.00, pctJetes: 0.00, vNet: 120, valeur: 516.00, pctCA: 0.01 },
  { ord: 44, codeFamille: 'C337', codeArticle: 'C337', article: 'FRUIT DE MON PAYS FRAISE', commande: 5425, rRecup: 2399, rTech: 0, rComer: 89, totJetes: 89, pctRC: 2.94, pctJetes: 2.94, vNet: 2937, valeur: 12412.19, pctCA: 0.28 },
  { ord: 45, codeFamille: 'C336', codeArticle: 'C336', article: 'DAN VELOUTE FRUITS EXOTIQ 110G', commande: 192, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pctRC: 0.00, pctJetes: 0.00, vNet: 192, valeur: 422.40, pctCA: 0.01 },
  { ord: 46, codeFamille: 'C341', codeArticle: 'C341', article: 'DANONE VELOUTE FRAISE 110G', commande: 79442, rRecup: 11325, rTech: 0, rComer: 1130, totJetes: 1130, pctRC: 1.66, pctJetes: 1.66, vNet: 66987, valeur: 144342.10, pctCA: 3.25 },
  { ord: 47, codeFamille: 'C341', codeArticle: 'C341', article: 'DANONE VELOUTE PISTACHE 110G', commande: 288, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pctRC: 0.00, pctJetes: 0.00, vNet: 288, valeur: 633.60, pctCA: 0.01 },
  { ord: 48, codeFamille: 'C344', codeArticle: 'C344', article: 'DANONE CEREALES 110G', commande: 384, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pctRC: 0.00, pctJetes: 0.00, vNet: 384, valeur: 844.80, pctCA: 0.02 },
]

// Données réelles des emballages de synthèse (Première requête SQL et pied de la capture 2)
export const SEED_JOURNAL_EMBALLAGES: JournalEmballageRow[] = [
  { codeEmballage: 'CASIER 24', qteRecup: 6161, codeEmballageEcart: 'CASIER 24', qteEcart: 131, valeurEcart: 0 },
  { codeEmballage: 'C.PLF2', qteRecup: 12382, codeEmballageEcart: 'C.PLF2', qteEcart: 47, valeurEcart: 0 },
  { codeEmballage: 'C.PLF', qteRecup: 0, codeEmballageEcart: 'C.PLF', qteEcart: 0, valeurEcart: 0 },
  { codeEmballage: 'Casier Tetra', qteRecup: 0, codeEmballageEcart: 'Casier Tetra', qteEcart: 0, valeurEcart: 0 },
  { codeEmballage: 'PALETTE EN BOIS', qteRecup: 0, codeEmballageEcart: 'PALETTE EN BOIS', qteEcart: 0, valeurEcart: 0 },
  { codeEmballage: 'PALETTE EN BOIS0', qteRecup: 0, codeEmballageEcart: 'PALETTE EN BOIS0', qteEcart: 0, valeurEcart: 0 },
]

// Liste des commandes non facturées de la période (Sous-formulaire de la Capture 1)
export const SEED_COMMANDES_NON_FACTUREES = [
  { nCommande: '26/0180966', afacturer: 'Oui', dateCommande: '08/11/2026', tournee: 'ROUTE 3 BENTAIB' },
  { nCommande: '26/0180967', afacturer: 'Oui', dateCommande: '08/11/2026', tournee: 'ROUTE 1 DRIOUCH' },
  { nCommande: '26/0180968', afacturer: 'Oui', dateCommande: '08/11/2026', tournee: 'NADOR ICHOMAY' },
  { nCommande: '26/0180969', afacturer: 'Oui', dateCommande: '08/11/2026', tournee: 'NADOR CENTRE 2' },
  { nCommande: '26/0180970', afacturer: 'Oui', dateCommande: '08/11/2026', tournee: 'IGONAF& Teraka3 Per & Im' },
  { nCommande: '26/0180971', afacturer: 'Oui', dateCommande: '08/11/2026', tournee: 'TIZTOUTINE /AROUIT PER' },
  { nCommande: '26/0180972', afacturer: 'Oui', dateCommande: '08/11/2026', tournee: 'HASSI-BERKANE' },
  { nCommande: '26/0180973', afacturer: 'Oui', dateCommande: '08/11/2026', tournee: 'ROUTE 2 MIDAR / TAFARS' },
]

function formatAmountDH(val: number): string {
  const rounded = Math.round(val * 100) / 100
  const parts = rounded.toFixed(2).split('.')
  const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `${integerPart},${parts[1]}`
}

interface F18JournalDesVentesAccessFormProps {
  onClose?: () => void
}

export function F18JournalDesVentesAccessForm({ onClose }: F18JournalDesVentesAccessFormProps) {
  // Paramètres [Formulaires]![F18 Journal De vente]
  const [dateDebut, setDateDebut] = useState<string>('01/11/2026')
  const [dateFin, setDateFin] = useState<string>('08/11/2026')
  const [codeFournisseur, setCodeFournisseur] = useState<string>('')
  const [viewMode, setViewMode] = useState<'dialog' | 'report'>('dialog')
  const liveSuppliers = useLiveSuppliers(true)
  const liveEmballages = useLiveEmballages(false)
  const supplierOptions = useMemo(() => {
    const byVal = new Map<string, string>()
    liveSuppliers.forEach((s) => {
      const val = s.code || s.nom || s.name
      const label = s.nom || s.name
      if (val && !byVal.has(val)) byVal.set(val, label)
    })
    return Array.from(byVal.entries())
  }, [liveSuppliers])
  
  // Totaux du journal
  const totalArticlesValeur = useMemo(() => {
    return SEED_JOURNAL_ARTICLES_01_08_NOV.reduce((acc, r) => acc + r.valeur, 0)
  }, [])

  const totalCredits = 0.00
  const chiffreDAffaires = totalArticlesValeur - totalCredits

  // Exportation vers Excel
  const handleExportExcel = () => {
    try {
      const wsData = SEED_JOURNAL_ARTICLES_01_08_NOV.map((r) => ({
        Article: r.article,
        Commande: r.commande,
        'R.Recup': r.rRecup,
        'R.TECH': r.rTech || '',
        'R.Comer.': r.rComer,
        'Tot. Jetés': r.totJetes,
        '% RC': r.pctRC,
        '% Jetés': r.pctJetes,
        'V.net': r.vNet,
        Valeur: r.valeur,
        '% CA': r.pctCA,
      }))

      const ws = XLSX.utils.json_to_sheet(wsData)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Journal de vente')
      XLSX.writeFile(wb, `Journal_Vente_${dateDebut.replace(/\//g, '-')}_au_${dateFin.replace(/\//g, '-')}.xlsx`)
      toast.success('Export Excel du Journal des Ventes réussi !')
    } catch {
      toast.error("Erreur lors de l'export Excel")
    }
  }


  return (
    <div className="flex flex-col flex-1 bg-[#ece9d8] select-none text-black font-sans w-full lg:min-w-[850px] p-1.5 sm:p-2 space-y-2">
      {/* ========================================================================= */}
      {/* VUE 1 : DIALOGUE DE CONFIGURATION (CAPTURE 1 : Edition Journal des ventes)  */}
      {/* ========================================================================= */}
      {viewMode === 'dialog' ? (
        <div className="bg-[#ece9d8] border-2 border-t-white border-l-white border-r-[#707070] border-b-[#707070] shadow-md max-w-[660px] mx-auto w-full overflow-hidden">
          {/* Bandeau supérieur bleu MS Access */}
          <div className="bg-[#0000ff] text-white px-3 py-1 flex items-center justify-between border-b border-[#000080]">
            <span className="font-bold text-[15px] tracking-wide" style={{ fontFamily: 'Arial, sans-serif' }}>
              Edition Journal des ventes par article
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onClose}
                className="w-5 h-4 bg-[#ece9d8] hover:bg-red-500 hover:text-white border border-[#707070] text-black font-bold text-[10px] flex items-center justify-center"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Formulaire des paramètres exacts de la capture 1 */}
          <div className="p-5 flex items-start justify-between gap-6">
            <div className="space-y-2.5 flex-1">
              {/* Date Debut */}
              <div className="flex items-center gap-3">
                <label className="w-24 text-right font-bold text-xs" style={{ color: '#800000' }}>
                  Date Debut:
                </label>
                <input
                  type="text"
                  value={dateDebut}
                  onChange={(e) => setDateDebut(e.target.value)}
                  className="w-48 h-6 px-2 text-center font-bold text-xs text-black outline-none"
                  style={accessSunkenBoxStyle}
                />
              </div>

              {/* Date Fin */}
              <div className="flex items-center gap-3">
                <label className="w-24 text-right font-bold text-xs" style={{ color: '#800000' }}>
                  Date Fin :
                </label>
                <input
                  type="text"
                  value={dateFin}
                  onChange={(e) => setDateFin(e.target.value)}
                  className="w-48 h-6 px-2 text-center font-bold text-xs text-black outline-none"
                  style={accessSunkenBoxStyle}
                />
              </div>

              {/* Fournisseur */}
              <div className="flex items-center gap-3">
                <label className="w-24 text-right font-bold text-xs text-black">Fournisseur:</label>
                <select
                  value={codeFournisseur}
                  onChange={(e) => setCodeFournisseur(e.target.value)}
                  className="w-48 h-6 px-1 bg-white font-bold text-xs text-black outline-none border border-[#7f9db9]"
                >
                  <option value="">(Tous les fournisseurs)</option>
                  {supplierOptions.map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                  {codeFournisseur && !supplierOptions.some(([val]) => val === codeFournisseur) && (
                    <option value={codeFournisseur}>{codeFournisseur} (Archivé)</option>
                  )}
                </select>
              </div>
            </div>

            {/* Boutons d'action à droite */}
            <div className="flex flex-col gap-2.5 shrink-0 pt-1">
              <button
                type="button"
                onClick={() => setViewMode('report')}
                className="w-28 h-7 px-2 text-xs font-bold text-black flex items-center justify-center gap-1.5 cursor-pointer select-none active:translate-y-px whitespace-nowrap"
                style={accessRaisedBtnStyle}
                title="Ouvrir l'état d'impression du Journal des ventes"
              >
                <Printer className="w-4 h-4 text-black shrink-0" />
                <span>Imprimer</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-28 h-7 text-xs font-bold text-black flex items-center justify-center cursor-pointer select-none active:translate-y-px"
                style={accessRaisedBtnStyle}
              >
                Fermer
              </button>
            </div>
          </div>

          {/* Sous-tableau : "Commandes Non facturées" (exactement comme le bas de la Capture 1) */}
          <div className="px-5 pb-5 space-y-1">
            <span className="font-bold text-xs text-black block">Commandes Non facturées</span>
            <div className="border border-[#7f9db9] bg-white h-44 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs select-text">
                <thead className="bg-[#b0c4de] text-[#000080] sticky top-0 border-b border-[#7f9db9] font-bold">
                  <tr>
                    <th className="px-2 py-1 border-r border-[#7f9db9]">NCommande</th>
                    <th className="px-2 py-1 border-r border-[#7f9db9]">Afacturer</th>
                    <th className="px-2 py-1 border-r border-[#7f9db9]">Date commande</th>
                    <th className="px-2 py-1">Agence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d4d0c8] font-mono text-xs text-[#000080]">
                  {SEED_COMMANDES_NON_FACTUREES.map((cmd) => (
                    <tr key={cmd.nCommande} className="hover:bg-[#f0f4f8]">
                      <td className="px-2 py-0.5 border-r border-[#d4d0c8]">{cmd.nCommande}</td>
                      <td className="px-2 py-0.5 border-r border-[#d4d0c8]">{cmd.afacturer}</td>
                      <td className="px-2 py-0.5 border-r border-[#d4d0c8]">{cmd.dateCommande}</td>
                      <td className="px-2 py-0.5">{cmd.tournee}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* ========================================================================= */
        /* VUE 2 : ÉTAT OFFICIEL IMPRIMABLE (CAPTURE 2 : Journal de vente A4)        */
        /* ========================================================================= */
        <div className="bg-white border border-[#707070] shadow-xl p-4 flex flex-col flex-1 max-w-[1080px] mx-auto w-full print:p-0 print:border-none print:shadow-none">
          {/* Barre d'action supérieure (masquée à l'impression) */}
          <div className="flex items-center justify-between pb-3 mb-2 border-b border-[#808080] print:hidden">
            <button
              type="button"
              onClick={() => setViewMode('dialog')}
              className="px-3 py-1 text-xs font-bold text-black flex items-center gap-1.5 cursor-pointer"
              style={accessRaisedBtnStyle}
            >
              <ArrowLeft className="w-4 h-4 text-[#000080]" />
              Retour aux Paramètres
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportExcel}
                className="px-3 py-1 text-xs font-bold text-[#006400] flex items-center gap-1 cursor-pointer"
                style={accessRaisedBtnStyle}
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                Excel
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-1 text-xs font-bold text-black flex items-center gap-1 cursor-pointer"
                style={accessRaisedBtnStyle}
              >
                <Printer className="w-4 h-4 text-slate-700" />
                Imprimer (A4)
              </button>

              </div>
          </div>

          {/* En-tête officiel du rapport exact de la Capture 2 */}
          <div className="flex items-start justify-between border-b border-black pb-2 mb-2">
            <div>
              <span className="font-bold text-sm block tracking-tight">Dépositaire Danone Nador</span>
              <div className="flex items-center gap-1 text-[11px] pt-1 font-mono">
                <span>Du</span>
                <span className="border border-black px-1.5 py-0.2 font-bold">{dateDebut}</span>
                <span>Au</span>
                <span className="border border-black px-1.5 py-0.2 font-bold">{dateFin}</span>
              </div>
            </div>

            <div className="text-center">
              <h1 className="text-2xl font-bold tracking-wider" style={{ fontFamily: 'Arial, sans-serif' }}>
                Journal de vente
              </h1>
            </div>

            <div className="text-right text-[11px] font-mono">
              <span>Editer le: 08/11/2026 07:54:12</span>
            </div>
          </div>

          {/* Grille principale des 11 colonnes officielles de la Capture 2 */}
          <div className="flex-1 overflow-x-auto">
            <table className="w-full border-collapse text-[10px] select-text">
              <thead className="border-t border-b-2 border-black font-bold text-center">
                <tr>
                  <th className="border border-black px-1 py-0.5 text-left min-w-[190px]">Article</th>
                  <th className="border border-black px-1 py-0.5 w-14">Commande</th>
                  <th className="border border-black px-1 py-0.5 w-12">R.Recup</th>
                  <th className="border border-black px-1 py-0.5 w-12">R.TECH</th>
                  <th className="border border-black px-1 py-0.5 w-12">R.Comer.</th>
                  <th className="border border-black px-1 py-0.5 w-12">Tot. Jetés</th>
                  <th className="border border-black px-1 py-0.5 w-10">% RC</th>
                  <th className="border border-black px-1 py-0.5 w-10">% Jetés</th>
                  <th className="border border-black px-1 py-0.5 w-14">V.net</th>
                  <th className="border border-black px-1.5 py-0.5 w-20 text-right">Valeur</th>
                  <th className="border border-black px-1 py-0.5 w-10 text-right">% CA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-300 font-mono text-[10px]">
                {SEED_JOURNAL_ARTICLES_01_08_NOV.map((art) => (
                  <tr key={art.codeArticle + art.ord} className="hover:bg-[#f9f9f9]">
                    <td className="border border-gray-400 px-1 py-0.5 font-sans font-medium text-black">
                      {art.article}
                    </td>
                    <td className="border border-gray-400 px-1 py-0.5 text-right">{art.commande}</td>
                    <td className="border border-gray-400 px-1 py-0.5 text-right">{art.rRecup || ''}</td>
                    <td className="border border-gray-400 px-1 py-0.5 text-right">{art.rTech || ''}</td>
                    <td className="border border-gray-400 px-1 py-0.5 text-right">{art.rComer || ''}</td>
                    <td className="border border-gray-400 px-1 py-0.5 text-right">{art.totJetes || ''}</td>
                    <td className="border border-gray-400 px-1 py-0.5 text-right">{art.pctRC.toFixed(2)}</td>
                    <td className="border border-gray-400 px-1 py-0.5 text-right">{art.pctJetes.toFixed(2)}</td>
                    <td className="border border-gray-400 px-1 py-0.5 text-right font-bold">{art.vNet}</td>
                    <td className="border border-gray-400 px-1.5 py-0.5 text-right font-bold text-black">
                      {art.valeur.toFixed(2)}
                    </td>
                    <td className="border border-gray-400 px-1 py-0.5 text-right">{art.pctCA.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* ========================================================================= */}
          {/* PIED DE PAGE : SYNTHÈSE DES EMBALLAGES & CHIFFRE D'AFFAIRES (CAPTURE 2)     */}
          {/* ========================================================================= */}
          <div className="pt-3 border-t-2 border-black flex flex-wrap items-start justify-between gap-4 text-xs font-mono">
            {/* Tableau gauche des 6 Emballages (Première requête SQL) */}
            <div className="border border-black">
              <table className="border-collapse text-[11px]">
                <tbody>
                  {SEED_JOURNAL_EMBALLAGES.map((emb, idx) => (
                    <tr key={idx} className="border-b border-gray-300">
                      <td className="border-r border-black px-2 py-0.5 font-sans font-bold w-32" title={emb.codeEmballage}>
                        {resolveEmballageDisplayAbbreviation(emb.codeEmballage, liveEmballages, emb.codeEmballage)}
                      </td>
                      <td className="border-r border-black px-2 py-0.5 text-right w-16">
                        {emb.qteRecup || ''}
                      </td>
                      <td className="border-r border-black px-2 py-0.5 font-sans font-bold w-32" title={emb.codeEmballageEcart}>
                        {resolveEmballageDisplayAbbreviation(emb.codeEmballageEcart, liveEmballages, emb.codeEmballageEcart)}
                      </td>
                      <td className="border-r border-black px-2 py-0.5 text-right w-12 font-bold">
                        {emb.qteEcart || '0'}
                      </td>
                      <td className="px-2 py-0.5 text-right w-12">,00</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Synthèse financière droite (Total Valeur, Total Credits, Chiffre d'Affaires) */}
            <div className="space-y-1 text-right min-w-[280px]">
              <div className="flex items-center justify-between border border-black px-2 py-1">
                <span className="font-sans font-bold text-xs">Total Valeur:</span>
                <span className="font-bold text-xs">{formatAmountDH(totalArticlesValeur)}</span>
              </div>

              <div className="flex items-center justify-between border border-black px-2 py-1">
                <span className="font-sans font-bold text-xs">Total Credits:</span>
                <span className="font-bold text-xs">,00</span>
              </div>

              <div className="flex items-center justify-between border-2 border-black px-2 py-1.5 bg-[#f0f0f0]">
                <span className="font-sans font-bold text-sm">Chiffre D&apos; Affaire:</span>
                <span className="font-bold text-sm text-[#000080]">{formatAmountDH(chiffreDAffaires)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

          </div>
  )
}
