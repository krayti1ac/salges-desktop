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

export interface VenteParTourneeRow {
  ord: number
  codeFamille: string
  article: string
  commande: number
  rRecup: number
  rTech: number
  rComer: number
  totJetes: number
  pctRC: string // e.g. '1,36' or '#Div/0!'
  pctJetes: string // e.g. '1,36' or '#Div/0!'
  vNet: number
  valeur: number
  pctContr: number // % Contribution au Chiffre d'Affaires
}

// =========================================================================================
// DONNÉES RÉELLES MODE "PAR GAMME" : Chiffre d'Affaires = 4 513 063,62 DH (Captures 2 et 3)
// =========================================================================================
export const SEED_VENTES_PAR_GAMME_01_08_NOV: VenteParTourneeRow[] = [
  { ord: 1, codeFamille: 'C100', article: 'LAIT DE CROISSANCE 5', commande: 771, rRecup: 294.0, rTech: 0, rComer: 6.5, totJetes: 6.5, pctRC: '1,36', pctJetes: '1,36', vNet: 470.5, valeur: 7848.33, pctContr: 0.17 },
  { ord: 2, codeFamille: 'C103', article: 'LP SALIM ELO 47CL', commande: 43033, rRecup: 557.0, rTech: 0, rComer: 811.0, totJetes: 811.0, pctRC: '1,91', pctJetes: '1,91', vNet: 41664.5, valeur: 302873.25, pctContr: 6.71 },
  { ord: 3, codeFamille: 'C118', article: 'CENTRALE JIBI', commande: 13416, rRecup: 216.0, rTech: 0, rComer: 54.0, totJetes: 54.0, pctRC: '0,41', pctJetes: '0,41', vNet: 13146.0, valeur: 45835.26, pctContr: 1.02 },
  { ord: 4, codeFamille: 'C118', article: 'LAIT UHT SALIM 1L', commande: 22442, rRecup: 1452.0, rTech: 0, rComer: 18.0, totJetes: 18.0, pctRC: '0,09', pctJetes: '0,09', vNet: 20972.0, valeur: 202730.03, pctContr: 4.49 },
  { ord: 5, codeFamille: 'C118', article: 'LAIT UHT ENTIER SALIM', commande: 31750, rRecup: 1521.0, rTech: 0, rComer: 48.5, totJetes: 48.5, pctRC: '0,16', pctJetes: '0,16', vNet: 30180.0, valeur: 316797.59, pctContr: 7.02 },
  { ord: 6, codeFamille: 'C118', article: 'LAIT UHT ENTIER SALIM', commande: 113986, rRecup: 5498.0, rTech: 0, rComer: 89.0, totJetes: 89.0, pctRC: '0,08', pctJetes: '0,08', vNet: 108399.0, valeur: 1022326.98, pctContr: 22.65 },
  { ord: 7, codeFamille: 'C122', article: 'DANUP BUBBLES', commande: 3641, rRecup: 372.0, rTech: 0, rComer: 48.0, totJetes: 48.0, pctRC: '1,47', pctJetes: '1,47', vNet: 3221.0, valeur: 21873.64, pctContr: 0.48 },
  { ord: 8, codeFamille: 'C124', article: "P'TIT DANUP 130 G", commande: 35806, rRecup: 4088.0, rTech: 0, rComer: 502.0, totJetes: 502.0, pctRC: '1,58', pctJetes: '1,58', vNet: 31216.0, valeur: 80583.57, pctContr: 1.79 },
  { ord: 9, codeFamille: 'C124', article: 'DANONE ASSIRI SACHE', commande: 43331, rRecup: 4994.0, rTech: 0, rComer: 488.0, totJetes: 488.0, pctRC: '1,27', pctJetes: '1,27', vNet: 37849.0, valeur: 81708.45, pctContr: 1.81 },
  { ord: 10, codeFamille: 'C126', article: 'DANONE MAX 250G', commande: 15937, rRecup: 2492.0, rTech: 0, rComer: 472.0, totJetes: 472.0, pctRC: '3,51', pctJetes: '3,51', vNet: 12973.0, valeur: 55285.28, pctContr: 1.23 },
  { ord: 11, codeFamille: 'C128', article: 'ACTIMEL 100G', commande: 7248, rRecup: 2094.0, rTech: 0, rComer: 134.0, totJetes: 134.0, pctRC: '2,60', pctJetes: '2,60', vNet: 5020.0, valeur: 15057.63, pctContr: 0.33 },
  { ord: 12, codeFamille: 'C128', article: 'DANONE MAX 440G', commande: 5520, rRecup: 1014.0, rTech: 0, rComer: 162.0, totJetes: 159.0, pctRC: '3,60', pctJetes: '3,53', vNet: 4344.0, valeur: 22161.81, pctContr: 0.49 },
  { ord: 13, codeFamille: 'C122', article: 'DANONE A BOIRE 170 g', commande: 26865, rRecup: 4793.0, rTech: 0, rComer: 492.0, totJetes: 492.0, pctRC: '2,23', pctJetes: '2,23', vNet: 21580.0, valeur: 74044.15, pctContr: 1.64 },
  { ord: 14, codeFamille: 'C136', article: 'DANAO 240 ML', commande: 5380, rRecup: 1938.0, rTech: 0, rComer: 235.0, totJetes: 235.0, pctRC: '6,83', pctJetes: '6,83', vNet: 3207.0, valeur: 11042.14, pctContr: 0.24 },
  { ord: 15, codeFamille: 'C146', article: 'ASSIRI TETRA 440G', commande: 50280, rRecup: 6873.0, rTech: 0, rComer: 470.0, totJetes: 468.0, pctRC: '1,08', pctJetes: '1,08', vNet: 42937.0, valeur: 218886.87, pctContr: 4.85 },
  { ord: 16, codeFamille: 'C147', article: 'DANONE 000%', commande: 4263, rRecup: 1887.0, rTech: 0, rComer: 105.0, totJetes: 105.0, pctRC: '4,42', pctJetes: '4,42', vNet: 2271.0, valeur: 11589.02, pctContr: 0.26 },
  { ord: 17, codeFamille: 'C200', article: 'JAMILA GRENADINE', commande: 270039, rRecup: 32369.0, rTech: 0, rComer: 1261.0, totJetes: 1261.0, pctRC: '0,53', pctJetes: '0,53', vNet: 236409.0, valeur: 509961.01, pctContr: 11.30 },
  { ord: 18, codeFamille: 'C204', article: 'JAMILA ELOPAK 440G', commande: 6699, rRecup: 1029.0, rTech: 0, rComer: 98.0, totJetes: 98.0, pctRC: '1,73', pctJetes: '1,73', vNet: 5572.0, valeur: 28403.85, pctContr: 0.63 },
  { ord: 19, codeFamille: 'C204', article: 'JAMILA CUP 220G', commande: 9127, rRecup: 1852.0, rTech: 0, rComer: 190.0, totJetes: 190.0, pctRC: '2,61', pctJetes: '2,61', vNet: 7085.0, valeur: 30175.97, pctContr: 0.67 },
  { ord: 20, codeFamille: 'C204', article: 'JAMILA MINI 75G', commande: 5190, rRecup: 1521.0, rTech: 0, rComer: 101.0, totJetes: 101.0, pctRC: '2,75', pctJetes: '2,75', vNet: 3568.0, valeur: 4573.35, pctContr: 0.10 },
  { ord: 21, codeFamille: 'C340', article: 'DANONE ASSIL 110G', commande: 195090, rRecup: 28720.0, rTech: 0, rComer: 1784.0, totJetes: 1784.0, pctRC: '1,07', pctJetes: '1,07', vNet: 164586.0, valeur: 355290.28, pctContr: 7.87 },
  { ord: 22, codeFamille: 'C340', article: 'DANONE NATURE 110G', commande: 33524, rRecup: 4686.0, rTech: 0, rComer: 406.0, totJetes: 406.0, pctRC: '1,41', pctJetes: '1,41', vNet: 28432.0, valeur: 61283.10, pctContr: 1.36 },
  { ord: 23, codeFamille: 'C310', article: 'MOUFID VITA, 50G', commande: 79028, rRecup: 9400.0, rTech: 0, rComer: 828.0, totJetes: 828.0, pctRC: '1,19', pctJetes: '1,19', vNet: 68800.0, valeur: 60742.34, pctContr: 1.35 },
  { ord: 24, codeFamille: 'C333', article: 'ACTIVIA BRASSE CERE', commande: 37336, rRecup: 4236.0, rTech: 0, rComer: 953.0, totJetes: 953.0, pctRC: '2,88', pctJetes: '2,88', vNet: 32147.0, valeur: 81996.15, pctContr: 1.82 },
  { ord: 25, codeFamille: 'C336', article: 'ACTIVIA A BOIRE 240G', commande: 5348, rRecup: 1567.0, rTech: 0, rComer: 383.0, totJetes: 383.0, pctRC: '10,13', pctJetes: '10,13', vNet: 3398.0, valeur: 17269.90, pctContr: 0.38 },
  { ord: 26, codeFamille: 'C337', article: 'ACTIVIA SELECTION', commande: 1456, rRecup: 20.0, rTech: 0, rComer: 36.0, totJetes: 36.0, pctRC: '2,51', pctJetes: '2,51', vNet: 1400.0, valeur: 3572.02, pctContr: 0.08 },
  { ord: 27, codeFamille: 'C337', article: 'FRUIT DE MON PAYS', commande: 5605, rRecup: 2399.0, rTech: 0, rComer: 90.0, totJetes: 90.0, pctRC: '2,81', pctJetes: '2,81', vNet: 3116.0, valeur: 13170.47, pctContr: 0.29 },
  { ord: 28, codeFamille: 'C341', article: 'DANONE VELOUTE 110g', commande: 82034, rRecup: 11325.0, rTech: 0, rComer: 1130.0, totJetes: 1130.0, pctRC: '1,60', pctJetes: '1,60', vNet: 69579.0, valeur: 149892.44, pctContr: 3.32 },
  { ord: 29, codeFamille: 'C344', article: 'FROMAGE GERVAIS 80', commande: 25206, rRecup: 5628.0, rTech: 0, rComer: 542.0, totJetes: 542.0, pctRC: '2,77', pctJetes: '2,77', vNet: 19036.0, valeur: 56863.94, pctContr: 1.26 },
  { ord: 30, codeFamille: 'C147', article: 'DANONE 00% 105G', commande: 15080, rRecup: 3125.0, rTech: 0, rComer: 335.0, totJetes: 335.0, pctRC: '2,80', pctJetes: '2,80', vNet: 11620.0, valeur: 29629.57, pctContr: 0.66 },
  { ord: 31, codeFamille: 'C400', article: 'BEURRE 2.5Kg', commande: 142, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pctRC: '0,00', pctJetes: '0,00', vNet: 142.0, valeur: 27761.00, pctContr: 0.62 },
  { ord: 32, codeFamille: 'C401', article: 'BEURRE CL 1 Kg', commande: 740, rRecup: 41.0, rTech: 0, rComer: 0, totJetes: 0, pctRC: '0,00', pctJetes: '0,00', vNet: 699.0, valeur: 56325.39, pctContr: 1.25 },
  { ord: 33, codeFamille: 'C500', article: 'DANETTE CREME CHOC', commande: 30800, rRecup: 5614.0, rTech: 0, rComer: 530.0, totJetes: 518.0, pctRC: '2,10', pctJetes: '2,06', vNet: 24656.0, valeur: 53168.95, pctContr: 1.18 },
  { ord: 34, codeFamille: 'C501', article: 'DANETTE FLAN N,CARA', commande: 44110, rRecup: 3879.0, rTech: 0, rComer: 1493.0, totJetes: 1493.0, pctRC: '3,71', pctJetes: '3,71', vNet: 38738.0, valeur: 83419.82, pctContr: 1.85 },
  { ord: 35, codeFamille: 'C502', article: 'DANETTE CREME DESS', commande: 22398, rRecup: 4446.0, rTech: 0, rComer: 362.0, totJetes: 362.0, pctRC: '2,02', pctJetes: '2,02', vNet: 17590.0, valeur: 37857.00, pctContr: 0.84 },
  { ord: 36, codeFamille: 'C503', article: 'DANETTE TIRAMISU 80G', commande: 14076, rRecup: 3820.0, rTech: 0, rComer: 130.0, totJetes: 130.0, pctRC: '1,27', pctJetes: '1,27', vNet: 10126.0, valeur: 21828.14, pctContr: 0.48 },
  { ord: 37, codeFamille: 'C504', article: 'DANETTE PANACOTTA', commande: 10710, rRecup: 2714.0, rTech: 0, rComer: 0, totJetes: 0, pctRC: '0,00', pctJetes: '0,00', vNet: 7996.0, valeur: 17366.67, pctContr: 0.38 },
  { ord: 38, codeFamille: 'C600', article: 'DANINO NATURE SUCR', commande: 3120, rRecup: 1034.0, rTech: 0, rComer: 26.0, totJetes: 26.0, pctRC: '1,25', pctJetes: '1,25', vNet: 2060.0, valeur: 2740.16, pctContr: 0.06 },
  { ord: 39, codeFamille: 'C601', article: 'DANINO FRAISE 40G', commande: 47582, rRecup: 13564.0, rTech: 0, rComer: 1538.0, totJetes: 1538.0, pctRC: '4,52', pctJetes: '4,52', vNet: 32480.0, valeur: 42353.37, pctContr: 0.94 },
  { ord: 40, codeFamille: 'C602', article: 'DANINO 80G FRAISE', commande: 34861, rRecup: 8111.0, rTech: 0, rComer: 536.0, totJetes: 524.0, pctRC: '2,00', pctJetes: '1,96', vNet: 26214.0, valeur: 78139.08, pctContr: 1.73 },
  { ord: 41, codeFamille: 'C603', article: 'DANINO A BOIRE 130G', commande: 4896, rRecup: 329.0, rTech: 0, rComer: 64.0, totJetes: 64.0, pctRC: '1,40', pctJetes: '1,40', vNet: 4503.0, valeur: 11500.71, pctContr: 0.25 },
  { ord: 42, codeFamille: 'C700', article: 'SALIM LBEN ELO', commande: 403, rRecup: 115.0, rTech: 0, rComer: 27.0, totJetes: 27.0, pctRC: '9,38', pctJetes: '9,38', vNet: 261.0, valeur: 1174.50, pctContr: 0.03 },
  { ord: 43, codeFamille: 'C701', article: 'SALIM LBEN SACHET 44', commande: 8113, rRecup: 1032.0, rTech: 0, rComer: 327.0, totJetes: 327.0, pctRC: '4,62', pctJetes: '4,62', vNet: 6754.0, valeur: 23188.24, pctContr: 0.51 },
  { ord: 44, codeFamille: 'C702', article: 'SALIM RAIBI A BOIRE 44', commande: 4176, rRecup: 1114.0, rTech: 0, rComer: 359.0, totJetes: 359.0, pctRC: '11,72', pctJetes: '11,72', vNet: 2703.0, valeur: 14122.94, pctContr: 0.31 },
  { ord: 45, codeFamille: 'C104', article: 'LAIT DEMI-ECREME 200', commande: 0, rRecup: 0, rTech: 0, rComer: 4.0, totJetes: 4.0, pctRC: '#Div/0!', pctJetes: '#Div/0!', vNet: -4.0, valeur: -9.00, pctContr: 0.00 },
  { ord: 46, codeFamille: 'C800', article: 'CDL 96P', commande: 206, rRecup: 160.0, rTech: 0, rComer: 0, totJetes: 0, pctRC: '0,00', pctJetes: '0,00', vNet: 46.0, valeur: 2614.31, pctContr: 0.06 },
  { ord: 47, codeFamille: 'C801', article: 'CREMIO 96P', commande: 588, rRecup: 199.0, rTech: 0, rComer: 0, totJetes: 0, pctRC: '0,00', pctJetes: '0,00', vNet: 389.0, valeur: 18373.92, pctContr: 0.41 },
  { ord: 48, codeFamille: 'C802', article: 'GERVAIS CARRE CREM', commande: 0, rRecup: 0, rTech: 0, rComer: 16.0, totJetes: 16.0, pctRC: '#Div/0!', pctJetes: '#Div/0!', vNet: -16.0, valeur: -191.00, pctContr: 0.00 },
  { ord: 49, codeFamille: 'C803', article: 'CREMIO CARRE 40P', commande: 789, rRecup: 69.0, rTech: 0, rComer: 4.0, totJetes: 4.0, pctRC: '0,56', pctJetes: '0,56', vNet: 716.0, valeur: 22449.76, pctContr: 0.50 },
  { ord: 50, codeFamille: 'C804', article: 'JEBLI MINI ORIGINAL 12', commande: 0, rRecup: 0, rTech: 0, rComer: 10.0, totJetes: 10.0, pctRC: '#Div/0!', pctJetes: '#Div/0!', vNet: -10.0, valeur: -89.19, pctContr: 0.00 },
  { ord: 51, codeFamille: 'C805', article: 'JEBLI', commande: 9762, rRecup: 1235.0, rTech: 0, rComer: 271.0, totJetes: 271.0, pctRC: '3,18', pctJetes: '3,18', vNet: 8256.0, valeur: 105500.46, pctContr: 2.34 },
]

// Données mode "Par Article" : 4 438 946,09 DH
export const SEED_VENTES_PAR_ARTICLE_01_08_NOV: VenteParTourneeRow[] = [
  { ord: 1, codeFamille: 'C100', article: 'LAIT DE CROISSANCE 5', commande: 771, rRecup: 294.0, rTech: 0, rComer: 6.5, totJetes: 6.5, pctRC: '1,36', pctJetes: '1,36', vNet: 470.5, valeur: 7848.33, pctContr: 0.18 },
  { ord: 2, codeFamille: 'C103', article: 'LP SALIM ELO 47CL', commande: 42601, rRecup: 557.0, rTech: 0, rComer: 797.5, totJetes: 797.5, pctRC: '1,90', pctJetes: '1,90', vNet: 41246.0, valeur: 299915.71, pctContr: 6.76 },
  { ord: 3, codeFamille: 'C118', article: 'CENTRALE JIBI', commande: 12936, rRecup: 216.0, rTech: 0, rComer: 54.0, totJetes: 54.0, pctRC: '0,42', pctJetes: '0,42', vNet: 12666.0, valeur: 44207.97, pctContr: 1.00 },
  { ord: 4, codeFamille: 'C118', article: 'LAIT UHT SALIM 1L', commande: 22442, rRecup: 1452.0, rTech: 0, rComer: 18.0, totJetes: 18.0, pctRC: '0,09', pctJetes: '0,09', vNet: 20972.0, valeur: 202730.03, pctContr: 4.57 },
  { ord: 5, codeFamille: 'C118', article: 'LAIT UHT ENTIER SALIM', commande: 31240, rRecup: 1521.0, rTech: 0, rComer: 48.0, totJetes: 48.0, pctRC: '0,16', pctJetes: '0,16', vNet: 29670.5, valeur: 311607.52, pctContr: 7.02 },
  { ord: 6, codeFamille: 'C118', article: 'LAIT UHT ENTIER SALIM', commande: 111288, rRecup: 5498.0, rTech: 0, rComer: 88.0, totJetes: 88.0, pctRC: '0,08', pctJetes: '0,08', vNet: 105700.0, valeur: 997410.63, pctContr: 22.47 },
  { ord: 7, codeFamille: 'C122', article: 'DANUP BUBBLES', commande: 3801, rRecup: 372.0, rTech: 0, rComer: 47.0, totJetes: 47.0, pctRC: '1,46', pctJetes: '1,46', vNet: 3182.0, valeur: 21615.31, pctContr: 0.49 },
  { ord: 8, codeFamille: 'C124', article: "P'TIT DANUP 130 G", commande: 35086, rRecup: 4088.0, rTech: 0, rComer: 467.0, totJetes: 467.0, pctRC: '1,51', pctJetes: '1,51', vNet: 30531.0, valeur: 78856.55, pctContr: 1.78 },
  { ord: 9, codeFamille: 'C124', article: 'DANONE ASSIRI SACHE', commande: 42811, rRecup: 4994.0, rTech: 0, rComer: 486.0, totJetes: 486.0, pctRC: '1,29', pctJetes: '1,29', vNet: 37331.0, valeur: 80620.13, pctContr: 1.82 },
  { ord: 10, codeFamille: 'C126', article: 'DANONE MAX 250G', commande: 15769, rRecup: 2492.0, rTech: 0, rComer: 472.0, totJetes: 472.0, pctRC: '3,56', pctJetes: '3,56', vNet: 12805.0, valeur: 54589.39, pctContr: 1.23 },
  { ord: 11, codeFamille: 'C128', article: 'ACTIMEL 100G', commande: 7248, rRecup: 2094.0, rTech: 0, rComer: 131.0, totJetes: 131.0, pctRC: '2,54', pctJetes: '2,54', vNet: 5023.0, valeur: 15066.32, pctContr: 0.34 },
  { ord: 12, codeFamille: 'C128', article: 'DANONE MAX 440G', commande: 5424, rRecup: 1014.0, rTech: 0, rComer: 161.0, totJetes: 158.0, pctRC: '3,65', pctJetes: '3,59', vNet: 4249.0, valeur: 21690.40, pctContr: 0.49 },
  { ord: 13, codeFamille: 'C122', article: 'DANONE A BOIRE 170 g', commande: 26529, rRecup: 4793.0, rTech: 0, rComer: 462.0, totJetes: 462.0, pctRC: '2,13', pctJetes: '2,13', vNet: 21274.0, valeur: 73025.50, pctContr: 1.65 },
  { ord: 14, codeFamille: 'C136', article: 'DANAO 240 ML', commande: 5380, rRecup: 1938.0, rTech: 0, rComer: 235.0, totJetes: 235.0, pctRC: '6,83', pctJetes: '6,83', vNet: 3207.0, valeur: 11042.14, pctContr: 0.25 },
  { ord: 15, codeFamille: 'C146', article: 'ASSIRI TETRA 440G', commande: 49320, rRecup: 6873.0, rTech: 0, rComer: 455.0, totJetes: 453.0, pctRC: '1,07', pctJetes: '1,07', vNet: 41992.0, valeur: 214197.60, pctContr: 4.83 },
  { ord: 16, codeFamille: 'C147', article: 'DANONE 000%', commande: 4263, rRecup: 1887.0, rTech: 0, rComer: 97.0, totJetes: 97.0, pctRC: '4,08', pctJetes: '4,08', vNet: 2279.0, valeur: 11628.45, pctContr: 0.26 },
  { ord: 17, codeFamille: 'C200', article: 'JAMILA GRENADINE', commande: 266727, rRecup: 32369.0, rTech: 0, rComer: 1237.0, totJetes: 1237.0, pctRC: '0,53', pctJetes: '0,53', vNet: 233121.0, valeur: 503052.92, pctContr: 11.33 },
  { ord: 18, codeFamille: 'C204', article: 'JAMILA ELOPAK 440G', commande: 6579, rRecup: 1029.0, rTech: 0, rComer: 96.0, totJetes: 96.0, pctRC: '1,73', pctJetes: '1,73', vNet: 5454.0, valeur: 27818.31, pctContr: 0.63 },
  { ord: 19, codeFamille: 'C204', article: 'JAMILA CUP 220G', commande: 9047, rRecup: 1852.0, rTech: 0, rComer: 189.0, totJetes: 189.0, pctRC: '2,63', pctJetes: '2,63', vNet: 7006.0, valeur: 29848.92, pctContr: 0.67 },
  { ord: 20, codeFamille: 'C204', article: 'JAMILA MINI 75G', commande: 5190, rRecup: 1521.0, rTech: 0, rComer: 101.0, totJetes: 101.0, pctRC: '2,75', pctJetes: '2,75', vNet: 3568.0, valeur: 4573.35, pctContr: 0.10 },
  { ord: 21, codeFamille: 'C340', article: 'DANONE ASSIL 110G', commande: 192306, rRecup: 28720.0, rTech: 0, rComer: 1776.0, totJetes: 1776.0, pctRC: '1,09', pctJetes: '1,09', vNet: 161810.0, valeur: 349457.90, pctContr: 7.87 },
  { ord: 22, codeFamille: 'C340', article: 'DANONE NATURE 110G', commande: 32948, rRecup: 4686.0, rTech: 0, rComer: 362.0, totJetes: 362.0, pctRC: '1,28', pctJetes: '1,28', vNet: 27900.0, valeur: 60165.37, pctContr: 1.36 },
  { ord: 23, codeFamille: 'C310', article: 'MOUFID VITA, 50G', commande: 78020, rRecup: 9400.0, rTech: 0, rComer: 819.0, totJetes: 819.0, pctRC: '1,19', pctJetes: '1,19', vNet: 67801.0, valeur: 59883.70, pctContr: 1.35 },
  { ord: 24, codeFamille: 'C333', article: 'ACTIVIA BRASSE CERE', commande: 36952, rRecup: 4236.0, rTech: 0, rComer: 937.0, totJetes: 937.0, pctRC: '2,86', pctJetes: '2,86', vNet: 31779.0, valeur: 81082.40, pctContr: 1.83 },
  { ord: 25, codeFamille: 'C336', article: 'ACTIVIA A BOIRE 240G', commande: 5348, rRecup: 1567.0, rTech: 0, rComer: 377.0, totJetes: 377.0, pctRC: '9,97', pctJetes: '9,97', vNet: 3404.0, valeur: 17299.47, pctContr: 0.39 },
  { ord: 26, codeFamille: 'C337', article: 'ACTIVIA SELECTION', commande: 1456, rRecup: 20.0, rTech: 0, rComer: 36.0, totJetes: 36.0, pctRC: '2,51', pctJetes: '2,51', vNet: 1400.0, valeur: 3572.02, pctContr: 0.08 },
  { ord: 27, codeFamille: 'C337', article: 'FRUIT DE MON PAYS', commande: 5545, rRecup: 2399.0, rTech: 0, rComer: 89.0, totJetes: 89.0, pctRC: '2,83', pctJetes: '2,83', vNet: 3057.0, valeur: 12928.19, pctContr: 0.29 },
  { ord: 28, codeFamille: 'C341', article: 'DANONE VELOUTE 110g', commande: 80498, rRecup: 11325.0, rTech: 0, rComer: 1130.0, totJetes: 1130.0, pctRC: '1,63', pctJetes: '1,63', vNet: 68043.0, valeur: 146665.30, pctContr: 3.30 },
  { ord: 29, codeFamille: 'C344', article: 'FROMAGE GERVAIS 80', commande: 24966, rRecup: 5628.0, rTech: 0, rComer: 529.0, totJetes: 529.0, pctRC: '2,74', pctJetes: '2,74', vNet: 18809.0, valeur: 56205.35, pctContr: 1.27 },
  { ord: 30, codeFamille: 'C147', article: 'DANONE 00% 105G', commande: 14888, rRecup: 3125.0, rTech: 0, rComer: 335.0, totJetes: 335.0, pctRC: '2,85', pctJetes: '2,85', vNet: 11428.0, valeur: 29152.84, pctContr: 0.66 },
  { ord: 31, codeFamille: 'C400', article: 'BEURRE 2.5Kg', commande: 142, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, pctRC: '0,00', pctJetes: '0,00', vNet: 142.0, valeur: 27761.00, pctContr: 0.63 },
  { ord: 32, codeFamille: 'C401', article: 'BEURRE CL 1 Kg', commande: 740, rRecup: 41.0, rTech: 0, rComer: 0, totJetes: 0, pctRC: '0,00', pctJetes: '0,00', vNet: 699.0, valeur: 56325.39, pctContr: 1.27 },
  { ord: 33, codeFamille: 'C500', article: 'DANETTE CREME CHOC', commande: 30368, rRecup: 5614.0, rTech: 0, rComer: 530.0, totJetes: 518.0, pctRC: '2,14', pctJetes: '2,09', vNet: 24224.0, valeur: 52261.32, pctContr: 1.18 },
  { ord: 34, codeFamille: 'C501', article: 'DANETTE FLAN N,CARA', commande: 43138, rRecup: 3879.0, rTech: 0, rComer: 1493.0, totJetes: 1493.0, pctRC: '3,80', pctJetes: '3,80', vNet: 37766.0, valeur: 81377.65, pctContr: 1.83 },
  { ord: 35, codeFamille: 'C502', article: 'DANETTE CREME DESS', commande: 21966, rRecup: 4446.0, rTech: 0, rComer: 324.0, totJetes: 324.0, pctRC: '1,85', pctJetes: '1,85', vNet: 17196.0, valeur: 37029.20, pctContr: 0.83 },
  { ord: 36, codeFamille: 'C503', article: 'DANETTE TIRAMISU 80G', commande: 14076, rRecup: 3820.0, rTech: 0, rComer: 130.0, totJetes: 130.0, pctRC: '1,27', pctJetes: '1,27', vNet: 10126.0, valeur: 21828.14, pctContr: 0.49 },
  { ord: 37, codeFamille: 'C504', article: 'DANETTE PANACOTTA', commande: 10710, rRecup: 2714.0, rTech: 0, rComer: 0, totJetes: 0, pctRC: '0,00', pctJetes: '0,00', vNet: 7996.0, valeur: 17366.67, pctContr: 0.39 },
  { ord: 38, codeFamille: 'C600', article: 'DANINO NATURE SUCR', commande: 3120, rRecup: 1034.0, rTech: 0, rComer: 20.0, totJetes: 20.0, pctRC: '0,96', pctJetes: '0,96', vNet: 2066.0, valeur: 2747.78, pctContr: 0.06 },
  { ord: 39, codeFamille: 'C601', article: 'DANINO FRAISE 40G', commande: 47102, rRecup: 13564.0, rTech: 0, rComer: 1525.0, totJetes: 1525.0, pctRC: '4,55', pctJetes: '4,55', vNet: 32013.0, valeur: 41760.18, pctContr: 0.94 },
  { ord: 40, codeFamille: 'C602', article: 'DANINO 80G FRAISE', commande: 34621, rRecup: 8111.0, rTech: 0, rComer: 536.0, totJetes: 524.0, pctRC: '2,02', pctJetes: '1,98', vNet: 25974.0, valeur: 77442.77, pctContr: 1.74 },
  { ord: 41, codeFamille: 'C603', article: 'DANINO A BOIRE 130G', commande: 4896, rRecup: 329.0, rTech: 0, rComer: 64.0, totJetes: 64.0, pctRC: '1,40', pctJetes: '1,40', vNet: 4503.0, valeur: 11500.71, pctContr: 0.26 },
  { ord: 42, codeFamille: 'C700', article: 'SALIM LBEN ELO', commande: 403, rRecup: 115.0, rTech: 0, rComer: 27.0, totJetes: 27.0, pctRC: '9,38', pctJetes: '9,38', vNet: 261.0, valeur: 1174.50, pctContr: 0.03 },
  { ord: 43, codeFamille: 'C701', article: 'SALIM LBEN SACHET 44', commande: 7969, rRecup: 1032.0, rTech: 0, rComer: 324.0, totJetes: 324.0, pctRC: '4,67', pctJetes: '4,67', vNet: 6613.0, valeur: 22716.94, pctContr: 0.51 },
  { ord: 44, codeFamille: 'C702', article: 'SALIM RAIBI A BOIRE 44', commande: 4080, rRecup: 1114.0, rTech: 0, rComer: 356.0, totJetes: 356.0, pctRC: '12,00', pctJetes: '12,00', vNet: 2610.0, valeur: 13652.22, pctContr: 0.31 },
  { ord: 45, codeFamille: 'C104', article: 'LAIT DEMI-ECREME 200', commande: 0, rRecup: 0, rTech: 0, rComer: 4.0, totJetes: 4.0, pctRC: '#Div/0!', pctJetes: '#Div/0!', vNet: -4.0, valeur: -9.00, pctContr: 0.00 },
  { ord: 46, codeFamille: 'C800', article: 'CDL 96P', commande: 206, rRecup: 160.0, rTech: 0, rComer: 0, totJetes: 0, pctRC: '0,00', pctJetes: '0,00', vNet: 46.0, valeur: 2614.31, pctContr: 0.06 },
  { ord: 47, codeFamille: 'C801', article: 'CREMIO 96P', commande: 588, rRecup: 199.0, rTech: 0, rComer: 0, totJetes: 0, pctRC: '0,00', pctJetes: '0,00', vNet: 389.0, valeur: 18373.92, pctContr: 0.41 },
  { ord: 48, codeFamille: 'C802', article: 'GERVAIS CARRE CREM', commande: 0, rRecup: 0, rTech: 0, rComer: 16.0, totJetes: 16.0, pctRC: '#Div/0!', pctJetes: '#Div/0!', vNet: -16.0, valeur: -191.00, pctContr: 0.00 },
  { ord: 49, codeFamille: 'C803', article: 'CREMIO CARRE 40P', commande: 757, rRecup: 69.0, rTech: 0, rComer: 4.0, totJetes: 4.0, pctRC: '0,58', pctJetes: '0,58', vNet: 684.0, valeur: 21471.84, pctContr: 0.48 },
  { ord: 50, codeFamille: 'C804', article: 'JEBLI MINI ORIGINAL 12', commande: 0, rRecup: 0, rTech: 0, rComer: 10.0, totJetes: 10.0, pctRC: '#Div/0!', pctJetes: '#Div/0!', vNet: -10.0, valeur: -89.19, pctContr: 0.00 },
  { ord: 51, codeFamille: 'C805', article: 'JEBLI', commande: 9642, rRecup: 1235.0, rTech: 0, rComer: 266.0, totJetes: 266.0, pctRC: '3,16', pctJetes: '3,16', vNet: 8141.0, valeur: 104072.74, pctContr: 2.34 },
]

function formatInt(val: number): string {
  if (val === 0) return ''
  return val.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

function formatDec1(val: number): string {
  if (val === 0) return ',0'
  const isNegative = val < 0
  const absVal = Math.abs(val)
  const parts = absVal.toFixed(1).split('.')
  const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  const sign = isNegative ? '-' : ''
  return `${sign}${integerPart},${parts[1]}`
}

function formatAmount(val: number): string {
  const isNegative = val < 0
  const absVal = Math.abs(val)
  const parts = absVal.toFixed(2).split('.')
  const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  const sign = isNegative ? '-' : ''
  return `${sign}${integerPart},${parts[1]}`
}

interface F20VenteParTourneeAccessFormProps {
  onClose?: () => void
}

export function F20VenteParTourneeAccessForm({ onClose }: F20VenteParTourneeAccessFormProps) {
  // Paramètres [Formulaires]![F20 Vente Par Tournée] (Capture 1)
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

  const [dateDebut, setDateDebut] = useState<string>('01/11/2026')
  const [dateFin, setDateFin] = useState<string>('08/11/2026')
  const [codeTourneeSelected, setCodeTourneeSelected] = useState<string>('')
  // Par Gamme est coché par défaut sur la capture 1
  const [regroupement, setRegroupement] = useState<'Gamme' | 'Article'>('Gamme')
  const [viewMode, setViewMode] = useState<'dialog' | 'report'>('dialog')
    const [searchTerm, setSearchTerm] = useState<string>('')

  // Données actives selon le regroupement
  const activeDataset = useMemo(() => {
    return regroupement === 'Gamme'
      ? SEED_VENTES_PAR_GAMME_01_08_NOV
      : SEED_VENTES_PAR_ARTICLE_01_08_NOV
  }, [regroupement])

  // Chiffre d'affaires selon le mode
  const chiffreDAffaireTotal = useMemo(() => {
    return regroupement === 'Gamme' ? 4513063.62 : 4438946.09
  }, [regroupement])

  // Filtrage
  const filteredData = useMemo(() => {
    if (!searchTerm.trim()) return activeDataset
    const term = searchTerm.toLowerCase()
    return activeDataset.filter(
      (r) =>
        r.article.toLowerCase().includes(term) ||
        r.codeFamille.toLowerCase().includes(term)
    )
  }, [activeDataset, searchTerm])

  // Somme filtrée
  const sommeFiltreeValeur = useMemo(() => {
    return filteredData.reduce((acc, r) => acc + r.valeur, 0)
  }, [filteredData])

  // Export Excel
  const handleExportExcel = () => {
    try {
      const wsData = filteredData.map((r) => ({
        Ord: r.ord,
        Famille: r.codeFamille,
        Article: r.article,
        Commande: r.commande,
        'R.Recup': r.rRecup,
        'R.TECH': r.rTech,
        'R.Comer.': r.rComer,
        'Tot. Jetés': r.totJetes,
        '% RC': r.pctRC,
        '% Jetés': r.pctJetes,
        'V.net': r.vNet,
        Valeur: r.valeur,
        '% Contr': `${r.pctContr.toFixed(2)}%`,
      }))

      // Ligne Total Chiffre d'Affaires
      wsData.push({
        Ord: '' as any,
        Famille: '',
        Article: "Chiffre D'affaire",
        Commande: '' as any,
        'R.Recup': '' as any,
        'R.TECH': '' as any,
        'R.Comer.': '' as any,
        'Tot. Jetés': '' as any,
        '% RC': '' as any,
        '% Jetés': '' as any,
        'V.net': '' as any,
        Valeur: chiffreDAffaireTotal,
        '% Contr': '100.00%',
      })

      const ws = XLSX.utils.json_to_sheet(wsData)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, `Ventes Par ${regroupement}`)
      XLSX.writeFile(
        wb,
        `Ventes_Par_${regroupement}_${dateDebut.replace(/\//g, '-')}_au_${dateFin.replace(/\//g, '-')}.xlsx`
      )
      toast.success(`Export Excel des ventes par ${regroupement.toLowerCase()} réussi !`)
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
      {/* MODE 1 : DIALOGUE OFFICIEL MS ACCESS [F20 Vente Par Tournée]              */}
      {/* ========================================================================= */}
      {viewMode === 'dialog' ? (
        <div className="max-w-xl mx-auto mt-8 bg-[#ece9d8] border-2 border-t-white border-l-white border-r-[#555] border-b-[#555] shadow-xl">
          {/* Bandeau supérieur bleu vif #0000ff avec titre blanc en majuscules (Capture 1) */}
          <div className="bg-[#0000ff] text-white px-4 py-2.5 flex items-center justify-between">
            <h1 className="text-xl font-bold tracking-wide text-white">
              VENTES AGENCE PAR PERIODE
            </h1>
            <span className="text-[11px] bg-blue-900 text-white px-2 py-0.5 rounded font-mono">
              Statistiques Agences
            </span>
          </div>

          {/* Corps de la boîte de dialogue */}
          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
              {/* Colonne gauche : Dates & Agence & Regroupement */}
              <div className="md:col-span-2 space-y-4">
                {/* Date Debut */}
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

                {/* Date Fin */}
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

                {/* Agence */}
                <div className="flex items-center gap-3">
                  <label className="text-[#800000] font-bold text-xs w-24">
                    Agence
                  </label>
                  <select
                    value={codeTourneeSelected}
                    onChange={(e) => setCodeTourneeSelected(e.target.value)}
                    className="w-52 px-2 py-1 text-xs font-bold text-black bg-white focus:outline-none"
                    style={accessSunkenBoxStyle}
                  >
                    <option value="">[Toutes les Agences]</option>
                    {tourneesList.map((t) => (
                      <option key={t.codeTournee} value={t.codeTournee}>
                        {t.tournee}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Cadre Par Article / Par Gamme - Avec "Par Gamme" sélectionné par défaut comme sur Capture 1 */}
                <div className="pt-2">
                  <div
                    className="w-48 p-3 border border-gray-400 bg-[#e8e4d2]/30 space-y-2 rounded-xs"
                    style={accessRaisedBtnStyle}
                  >
                    <label className="flex items-center gap-2 text-xs font-bold text-black cursor-pointer">
                      <input
                        type="radio"
                        name="f20_regroupement"
                        checked={regroupement === 'Article'}
                        onChange={() => setRegroupement('Article')}
                        className="w-3.5 h-3.5"
                      />
                      Par Article
                    </label>
                    <label className="flex items-center gap-2 text-xs font-bold text-black cursor-pointer">
                      <input
                        type="radio"
                        name="f20_regroupement"
                        checked={regroupement === 'Gamme'}
                        onChange={() => setRegroupement('Gamme')}
                        className="w-3.5 h-3.5"
                      />
                      Par Gamme
                    </label>
                  </div>
                </div>

                {/* Liens rapides SQL & Excel */}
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
        /* MODE 2 : ÉTAT OFFICIEL IMPRIMABLE [Ventes Par Gamme / Article]            */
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
              {/* Basculer Gamme / Article */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setRegroupement('Gamme')}
                  className={`px-2.5 py-0.5 text-xs font-bold cursor-pointer ${
                    regroupement === 'Gamme' ? 'bg-[#ffffcc] text-blue-900 border border-blue-900' : 'text-gray-700'
                  }`}
                  style={accessRaisedBtnStyle}
                >
                  Par Gamme (4 513 063,62 DH)
                </button>
                <button
                  type="button"
                  onClick={() => setRegroupement('Article')}
                  className={`px-2.5 py-0.5 text-xs font-bold cursor-pointer ${
                    regroupement === 'Article' ? 'bg-[#ffffcc] text-blue-900 border border-blue-900' : 'text-gray-700'
                  }`}
                  style={accessRaisedBtnStyle}
                >
                  Par Article (4 438 946,09 DH)
                </button>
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
                  placeholder="Filtrer article / gamme..."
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
                  <div className="text-[11px] text-gray-800 mt-2 font-medium">
                    Période: Du <span className="font-bold">{dateDebut}</span> Au{' '}
                    <span className="font-bold">{dateFin}</span>
                  </div>
                </div>

                {/* Titre centré */}
                <div className="text-center">
                  <h1 className="text-xl font-extrabold tracking-wider text-black">
                    Ventes Par {regroupement}
                  </h1>
                </div>

                {/* Date et heure d'édition */}
                <div className="text-right text-[11px] text-gray-800">
                  Editer le: 08/11/2026 {regroupement === 'Gamme' ? '08:19:09' : '08:12:07'}
                </div>
              </div>
            </div>

            {/* Table des 11 colonnes officielles */}
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-t-2 border-b-2 border-black text-black">
                  <th className="px-1.5 py-1 text-center font-bold w-[22%]">Article</th>
                  <th className="px-1 py-1 text-center font-bold w-[8%]">Commande</th>
                  <th className="px-1 py-1 text-center font-bold w-[7%]">R.Recup</th>
                  <th className="px-1 py-1 text-center font-bold w-[6%]">R.TECH</th>
                  <th className="px-1 py-1 text-center font-bold w-[7%]">R.Comer.</th>
                  <th className="px-1 py-1 text-center font-bold w-[7%]">Tot. Jetés</th>
                  <th className="px-1 py-1 text-center font-bold w-[6%]">% RC</th>
                  <th className="px-1 py-1 text-center font-bold w-[6%]">% Jetés</th>
                  <th className="px-1 py-1 text-center font-bold w-[8%]">V.net</th>
                  <th className="px-1.5 py-1 text-center font-bold w-[12%]">Valeur</th>
                  <th className="px-1 py-1 text-center font-bold w-[6%]">% Contr</th>
                </tr>
              </thead>
              <tbody>
                {filteredData.map((row) => (
                  <tr key={row.ord} className="hover:bg-blue-50/20">
                    {/* Article dans son cadre blanc MS Access */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-2 py-0.5 font-bold text-black text-[10.5px] truncate max-w-[210px] bg-white">
                        {row.article}
                      </div>
                    </td>

                    {/* Commande */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-white">
                        {row.commande ? formatInt(row.commande) : ''}
                      </div>
                    </td>

                    {/* R.Recup */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-white">
                        {formatDec1(row.rRecup)}
                      </div>
                    </td>

                    {/* R.TECH */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-white">
                        {formatDec1(row.rTech)}
                      </div>
                    </td>

                    {/* R.Comer. */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-white">
                        {formatDec1(row.rComer)}
                      </div>
                    </td>

                    {/* Tot. Jetés */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-white">
                        {formatDec1(row.totJetes)}
                      </div>
                    </td>

                    {/* % RC */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-white">
                        {row.pctRC}
                      </div>
                    </td>

                    {/* % Jetés */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-white">
                        {row.pctJetes}
                      </div>
                    </td>

                    {/* V.net */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono text-[11px] bg-white">
                        {formatDec1(row.vNet)}
                      </div>
                    </td>

                    {/* Valeur */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1.5 py-0.5 text-right font-mono font-medium text-[11px] bg-white whitespace-nowrap">
                        {formatAmount(row.valeur)}
                      </div>
                    </td>

                    {/* % Contr */}
                    <td className="p-0.5">
                      <div className="border border-gray-400 px-1 py-0.5 text-right font-mono font-bold text-[11px] bg-white">
                        {row.pctContr ? row.pctContr.toFixed(2).replace('.', ',') : '0,00'}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* LIGNE DE CHIFFRE D'AFFAIRES (Pied de la Capture 3) */}
            <div className="mt-6 pt-3 border-t-2 border-black flex justify-end items-center gap-4">
              <span className="font-extrabold text-sm text-black">
                Chiffre D&apos;affaire :
              </span>
              <div className="border-2 border-black bg-white px-6 py-1.5 text-base font-extrabold font-mono text-black shadow-inner">
                {searchTerm === ''
                  ? formatAmount(chiffreDAffaireTotal)
                  : formatAmount(sommeFiltreeValeur)}
              </div>
            </div>
          </div>
        </div>
      )}

          </div>
  )
}
