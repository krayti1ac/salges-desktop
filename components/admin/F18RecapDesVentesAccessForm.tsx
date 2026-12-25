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
import { SEED_COMMANDES_NON_FACTUREES } from './F18JournalDesVentesAccessForm'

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

export interface RecapVenteRow {
  ord: number
  article: string
  ventesQte: number
  valeurHT: number
  tva: number
  valeurTTC: number
}

// Données réelles extraites fidèlement de l'état officiel MS Access [R18 Récapitulatif des Ventes] (Captures 2 et 3)
export const SEED_RECAP_VENTES_01_08_NOV: RecapVenteRow[] = [
  { ord: 1, article: 'LAIT DE CROISSANCE 500ML', ventesQte: 941, valeurHT: 7848.33, tva: 0.00, valeurTTC: 7848.33 },
  { ord: 2, article: 'LP SALIM ELO 47CL', ventesQte: 82492, valeurHT: 299915.71, tva: 0.00, valeurTTC: 299915.71 },
  { ord: 3, article: 'CENTRALE JIBI *24 VANILLE', ventesQte: 12666, valeurHT: 44207.97, tva: 0.00, valeurTTC: 44207.97 },
  { ord: 4, article: 'LAIT UHT ENTIER SALIM 1L', ventesQte: 20972, valeurHT: 202730.03, tva: 0.00, valeurTTC: 202730.03 },
  { ord: 5, article: 'LAIT UHT ENTIER SALIM 1/2L', ventesQte: 59341, valeurHT: 311607.52, tva: 0.00, valeurTTC: 311607.52 },
  { ord: 6, article: 'LAIT UHT ENTIER SALIM 1L SQUA', ventesQte: 105700, valeurHT: 997410.63, tva: 0.00, valeurTTC: 997410.63 },
  { ord: 7, article: 'DANUP BUBBLES BLUBERRRY VA', ventesQte: 3182, valeurHT: 18012.76, tva: 3602.55, valeurTTC: 21615.31 },
  { ord: 8, article: "P'TIT DANUP FRAISE 130G", ventesQte: 30387, valeurHT: 65396.99, tva: 13079.40, valeurTTC: 78476.39 },
  { ord: 9, article: 'PETIT DANUP 130G VANILLE', ventesQte: 144, valeurHT: 316.80, tva: 63.36, valeurTTC: 380.16 },
  { ord: 10, article: 'DANONE SACHET FRAISE 200G', ventesQte: 37331, valeurHT: 67183.44, tva: 13436.69, valeurTTC: 80620.13 },
  { ord: 11, article: 'DANONE MAX FRUITS ROUGES 2', ventesQte: 12763, valeurHT: 45339.35, tva: 9067.87, valeurTTC: 54407.22 },
  { ord: 12, article: 'DANONE MAX VANILLE 250G', ventesQte: 42, valeurHT: 151.81, tva: 30.36, valeurTTC: 182.17 },
  { ord: 13, article: 'ACTIMEL PROTECT FRAISE 110G', ventesQte: 4915, valeurHT: 12282.27, tva: 2456.45, valeurTTC: 14738.73 },
  { ord: 14, article: 'ACTIMEL PROTECT GING-CITR 10', ventesQte: 108, valeurHT: 273.00, tva: 54.60, valeurTTC: 327.60 },
  { ord: 15, article: 'DANONE MAX ANANAS 440G', ventesQte: 160, valeurHT: 692.80, tva: 138.56, valeurTTC: 831.36 },
  { ord: 16, article: 'DANONE MAX Pêche 440G', ventesQte: 4089, valeurHT: 17382.53, tva: 3476.51, valeurTTC: 20859.04 },
  { ord: 17, article: 'DANONE A BOIRE VANILLE 170G', ventesQte: 20986, valeurHT: 60017.99, tva: 12003.60, valeurTTC: 72021.59 },
  { ord: 18, article: 'DANONE A BOIRE FRAISE 170G', ventesQte: 192, valeurHT: 557.73, tva: 111.55, valeurTTC: 669.27 },
  { ord: 19, article: 'DANONE A BOIRE PECHE ABRI 17', ventesQte: 96, valeurHT: 278.86, tva: 55.77, valeurTTC: 334.64 },
  { ord: 20, article: 'DANAO PECHE ABRICOT 240ML /', ventesQte: 3207, valeurHT: 9201.79, tva: 1840.36, valeurTTC: 11042.14 },
  { ord: 21, article: 'DANONE ASSIRI FRAISE 440G', ventesQte: 41848, valeurHT: 177874.48, tva: 35574.90, valeurTTC: 213449.37 },
  { ord: 22, article: 'DAN.ASSIRI PANACHE 440G', ventesQte: 24, valeurHT: 103.92, tva: 20.78, valeurTTC: 124.70 },
  { ord: 23, article: 'ASSIRI AVOCAT AMANDE 440G', ventesQte: 48, valeurHT: 207.84, tva: 41.57, valeurTTC: 249.41 },
  { ord: 24, article: 'ASSIRI MANGUE BANANE', ventesQte: 24, valeurHT: 103.92, tva: 20.78, valeurTTC: 124.70 },
  { ord: 25, article: 'ASSIRI FRUIT DU DRAG FRAMB 4', ventesQte: 48, valeurHT: 207.84, tva: 41.57, valeurTTC: 249.41 },
  { ord: 26, article: 'DANONE 000% POMME-KIWI', ventesQte: 2279, valeurHT: 9690.37, tva: 1938.07, valeurTTC: 11628.45 },
  { ord: 27, article: 'JAMILA GRENADINE', ventesQte: 233121, valeurHT: 419210.77, tva: 83842.15, valeurTTC: 503052.92 },
  { ord: 28, article: 'JAMILA ELOPAK 440G', ventesQte: 5454, valeurHT: 23181.93, tva: 4636.39, valeurTTC: 27818.31 },
  { ord: 29, article: 'JAMILA CUP 220G', ventesQte: 7006, valeurHT: 24874.10, tva: 4974.82, valeurTTC: 29848.92 },
  { ord: 30, article: 'JAMILA MINI 75G', ventesQte: 3568, valeurHT: 3811.12, tva: 762.22, valeurTTC: 4573.35 },
  { ord: 31, article: 'DANONE ASSIL BANANE 110G', ventesQte: 161042, valeurHT: 289806.92, tva: 57961.38, valeurTTC: 347768.30 },
  { ord: 32, article: 'DANONE ASSIL VANILLE 110G', ventesQte: 384, valeurHT: 704.00, tva: 140.80, valeurTTC: 844.80 },
  { ord: 33, article: 'DANONE ASSIL PECHE 110G', ventesQte: 192, valeurHT: 352.00, tva: 70.40, valeurTTC: 422.40 },
  { ord: 34, article: 'DANONE ASSIL ANANAS 110G', ventesQte: 192, valeurHT: 352.00, tva: 70.40, valeurTTC: 422.40 },
  { ord: 35, article: 'DANONE VELOUTE NATURE 110G', ventesQte: 27900, valeurHT: 50137.81, tva: 10027.56, valeurTTC: 60165.37 },
  { ord: 36, article: 'MOUFID VIT VANILLE 50G', ventesQte: 67225, valeurHT: 49471.08, tva: 9894.22, valeurTTC: 59365.30 },
  { ord: 37, article: 'MOUFID VIT FRAISE 50G', ventesQte: 432, valeurHT: 324.00, tva: 64.80, valeurTTC: 388.80 },
  { ord: 38, article: 'MOUFID PECHE ABRICOT 50G', ventesQte: 144, valeurHT: 108.00, tva: 21.60, valeurTTC: 129.60 },
  { ord: 39, article: 'ACTIVIA BRASSE CEREALE 110G', ventesQte: 31779, valeurHT: 67568.67, tva: 13513.73, valeurTTC: 81082.40 },
  { ord: 40, article: 'ACTIVIA A BOIRE 240G NATU SUC', ventesQte: 3362, valeurHT: 14235.62, tva: 2847.12, valeurTTC: 17082.75 },
  { ord: 41, article: 'ACTIVIA A BOIRE 240G ANA FRAI', ventesQte: 42, valeurHT: 180.60, tva: 36.12, valeurTTC: 216.72 },
  { ord: 42, article: 'ACTIVIA SELECTI ANANAS PASSI', ventesQte: 1400, valeurHT: 2976.69, tva: 595.34, valeurTTC: 3572.02 },
  { ord: 43, article: 'FRUIT DE NON PAYS ABRICOT', ventesQte: 120, valeurHT: 430.00, tva: 86.00, valeurTTC: 516.00 },
  { ord: 44, article: 'FRUIT DE MON PAYS FRAISE', ventesQte: 2937, valeurHT: 10343.49, tva: 2068.70, valeurTTC: 12412.19 },
  { ord: 45, article: 'DAN VELOUTE FRUITS EXOTIQ 11', ventesQte: 192, valeurHT: 352.00, tva: 70.40, valeurTTC: 422.40 },
  { ord: 46, article: 'DANONE VELOUTE FRAISE 110G', ventesQte: 66987, valeurHT: 120285.08, tva: 24057.02, valeurTTC: 144342.10 },
  { ord: 47, article: 'DANONE VELOUTE PISTACHE 11', ventesQte: 288, valeurHT: 528.00, tva: 105.60, valeurTTC: 633.60 },
  { ord: 48, article: 'DANONE CEREALES 110G', ventesQte: 384, valeurHT: 704.00, tva: 140.80, valeurTTC: 844.80 },
  { ord: 49, article: 'DANONE VELOUTE MELON PECH', ventesQte: 192, valeurHT: 352.00, tva: 70.40, valeurTTC: 422.40 },
  { ord: 50, article: 'FROMAGE FRAIS GERVAIS 80 GR', ventesQte: 18809, valeurHT: 46837.79, tva: 9367.56, valeurTTC: 56205.35 },
  { ord: 51, article: 'DANONE 000% CERISE', ventesQte: 11428, valeurHT: 24294.03, tva: 4858.81, valeurTTC: 29152.84 },
  { ord: 52, article: 'BEURRE CL 2,5 Kg', ventesQte: 142, valeurHT: 27761.00, tva: 0.00, valeurTTC: 27761.00 },
  { ord: 53, article: 'BEURRE CL 1 Kg', ventesQte: 699, valeurHT: 56325.39, tva: 0.00, valeurTTC: 56325.39 },
  { ord: 54, article: 'DANETTE CREME CHOCOLAT', ventesQte: 24224, valeurHT: 43551.10, tva: 8710.22, valeurTTC: 52261.32 },
  { ord: 55, article: 'DANETTE FLAN N,CARAMEL 80G', ventesQte: 37768, valeurHT: 67814.71, tva: 13562.94, valeurTTC: 81377.65 },
  { ord: 56, article: 'DANETTE CREME DESSERT CAR', ventesQte: 17198, valeurHT: 30857.67, tva: 6171.53, valeurTTC: 37029.20 },
  { ord: 57, article: 'DANETTE TIRAMISU 80G', ventesQte: 10128, valeurHT: 18190.11, tva: 3638.02, valeurTTC: 21828.14 },
  { ord: 58, article: 'DANETTE PANACOTTA', ventesQte: 7998, valeurHT: 14472.22, tva: 2894.44, valeurTTC: 17366.67 },
  { ord: 59, article: 'DANINO NATURE SUCRE 40G', ventesQte: 2088, valeurHT: 2289.82, tva: 457.96, valeurTTC: 2747.78 },
  { ord: 60, article: 'DANINO FRAISE 40G', ventesQte: 32013, valeurHT: 34800.15, tva: 6960.03, valeurTTC: 41760.18 },
  { ord: 61, article: 'DANINO FRAISE 80 G', ventesQte: 25974, valeurHT: 64535.64, tva: 12907.13, valeurTTC: 77442.77 },
  { ord: 62, article: 'DANINO A BOIRE 130G', ventesQte: 4503, valeurHT: 9583.93, tva: 1916.79, valeurTTC: 11500.71 },
  { ord: 63, article: 'SALIM LBEN ELO', ventesQte: 261, valeurHT: 978.75, tva: 195.75, valeurTTC: 1174.50 },
  { ord: 64, article: 'SALIM LBEN SACHET 440G', ventesQte: 6613, valeurHT: 18930.79, tva: 3786.16, valeurTTC: 22716.94 },
  { ord: 65, article: 'SALIM RAIBI A BOIRE VANILLE 44', ventesQte: 2610, valeurHT: 11376.85, tva: 2275.37, valeurTTC: 13652.22 },
  { ord: 66, article: 'LAIT DEMI-ECREME 200ML', ventesQte: -4, valeurHT: -9.00, tva: 0.00, valeurTTC: -9.00 },
  { ord: 67, article: 'CDL 96P', ventesQte: 46, valeurHT: 2178.59, tva: 435.72, valeurTTC: 2614.31 },
  { ord: 68, article: 'CREMIO 96P', ventesQte: 389, valeurHT: 15311.60, tva: 3062.32, valeurTTC: 18373.92 },
  { ord: 69, article: 'GERVAIS CARRE CREME 8P', ventesQte: -16, valeurHT: -159.17, tva: -31.83, valeurTTC: -191.00 },
  { ord: 70, article: 'CREMIO CARRE 40P', ventesQte: 684, valeurHT: 17893.20, tva: 3578.64, valeurTTC: 21471.84 },
  { ord: 71, article: 'JEBLI MINI ORIGINAL 120G', ventesQte: -10, valeurHT: -74.33, tva: -14.87, valeurTTC: -89.19 },
  { ord: 72, article: 'JEBLI', ventesQte: 8141, valeurHT: 86727.28, tva: 17345.46, valeurTTC: 104072.74 },
]

function formatAmountDH(val: number): string {
  const rounded = Math.round(val * 100) / 100
  const parts = rounded.toFixed(2).split('.')
  const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `${integerPart},${parts[1]}`
}

interface F18RecapDesVentesAccessFormProps {
  onClose?: () => void
}

export function F18RecapDesVentesAccessForm({ onClose }: F18RecapDesVentesAccessFormProps) {
  // Paramètres [Formulaires]![F18 Recap des Ventes]
  const [dateDebut, setDateDebut] = useState<string>('01/11/2026')
  const [dateFin, setDateFin] = useState<string>('08/11/2026')
  const [viewMode, setViewMode] = useState<'dialog' | 'report'>('dialog')
  
  // Totaux Généraux exacts de la capture 3
  const totalGeneralValeurHT = 4023754.67
  const totalGeneralTVA = 415191.42
  const totalGeneralValeurTTC = 4438946.0879 // 4 438 946,09 DH

  // Exportation vers Excel
  const handleExportExcel = () => {
    try {
      const wsData = SEED_RECAP_VENTES_01_08_NOV.map((r) => ({
        Article: r.article,
        'Ventes Qte': r.ventesQte,
        'Valeur HT': r.valeurHT,
        TVA: r.tva,
        'Valeur TTC': r.valeurTTC,
      }))

      // Ajout ligne total
      wsData.push({
        Article: 'TOTAL Général',
        'Ventes Qte': '' as any,
        'Valeur HT': totalGeneralValeurHT,
        TVA: totalGeneralTVA,
        'Valeur TTC': totalGeneralValeurTTC,
      })

      const ws = XLSX.utils.json_to_sheet(wsData)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Recap des Ventes')
      XLSX.writeFile(wb, `Recap_Ventes_${dateDebut.replace(/\//g, '-')}_au_${dateFin.replace(/\//g, '-')}.xlsx`)
      toast.success('Export Excel du Récapitulatif des Ventes réussi !')
    } catch {
      toast.error("Erreur lors de l'export Excel")
    }
  }


  return (
    <div className="flex flex-col flex-1 bg-[#ece9d8] select-none text-black font-sans w-full lg:min-w-[850px] p-1.5 sm:p-2 space-y-2">
      {/* ========================================================================= */}
      {/* VUE 1 : DIALOGUE DE CONFIGURATION (CAPTURE 1 : RECAPITULATIF DES VENTES)   */}
      {/* ========================================================================= */}
      {viewMode === 'dialog' ? (
        <div className="bg-[#ece9d8] border-2 border-t-white border-l-white border-r-[#707070] border-b-[#707070] shadow-md max-w-[660px] mx-auto w-full overflow-hidden">
          {/* Bandeau supérieur bleu MS Access */}
          <div className="bg-[#0000ff] text-white px-3 py-1 flex items-center justify-between border-b border-[#000080]">
            <span className="font-bold text-[15px] tracking-wide" style={{ fontFamily: 'Arial, sans-serif' }}>
              RECAPITULAIF DES VENTES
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
            </div>

            {/* Boutons d'action à droite */}
            <div className="flex flex-col gap-2.5 shrink-0 pt-1">
              <button
                type="button"
                onClick={() => setViewMode('report')}
                className="w-28 h-7 px-2 text-xs font-bold text-black flex items-center justify-center gap-1.5 cursor-pointer select-none active:translate-y-px whitespace-nowrap"
                style={accessRaisedBtnStyle}
                title="Ouvrir l'état d'impression du Récapitulatif des Ventes"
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
        /* VUE 2 : ÉTAT OFFICIEL IMPRIMABLE (CAPTURES 2 ET 3 : RECAPITULATIF DES VENTES) */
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

          {/* En-tête officiel du rapport exact des Captures 2 & 3 */}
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
                RECAPITULATIF DES VENTES
              </h1>
            </div>

            <div className="text-right text-[11px] font-mono">
              <span>Editer le: 08/11/2026 07:55:17</span>
            </div>
          </div>

          {/* Grille principale des 5 colonnes officielles : Article, Ventes Qte, Valeur HT, TVA, Valeur TTC */}
          <div className="flex-1 overflow-x-auto">
            <table className="w-full border-collapse text-xs select-text">
              <thead className="border-t border-b-2 border-black font-bold text-center">
                <tr>
                  <th className="border border-black px-2 py-1 text-left min-w-[240px]">Article</th>
                  <th className="border border-black px-2 py-1 w-24 text-right">Ventes Qte</th>
                  <th className="border border-black px-2.5 py-1 w-28 text-right">Valeur HT</th>
                  <th className="border border-black px-2.5 py-1 w-24 text-right">TVA</th>
                  <th className="border border-black px-3 py-1 w-32 text-right bg-[#f7f7f7]">Valeur TTC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-300 font-mono text-xs">
                {SEED_RECAP_VENTES_01_08_NOV.map((art) => (
                  <tr key={art.ord} className="hover:bg-[#f9f9f9]">
                    <td className="border border-gray-400 px-2 py-0.5 font-sans font-medium text-black">
                      {art.article}
                    </td>
                    <td className="border border-gray-400 px-2 py-0.5 text-right font-bold">{art.ventesQte}</td>
                    <td className="border border-gray-400 px-2.5 py-0.5 text-right">
                      {art.valeurHT.toFixed(2)}
                    </td>
                    <td className="border border-gray-400 px-2.5 py-0.5 text-right text-slate-700">
                      {art.tva.toFixed(2)}
                    </td>
                    <td className="border border-gray-400 px-3 py-0.5 text-right font-bold text-black bg-[#f7f7f7]/60">
                      {art.valeurTTC.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
              {/* Ligne TOTAL Général (Capture 3) */}
              <tfoot className="border-t-2 border-b-2 border-black font-bold font-mono text-xs bg-[#f0f0f0]">
                <tr>
                  <td className="border border-black px-2 py-1 font-sans font-bold">TOTAL Général</td>
                  <td className="border border-black" />
                  <td className="border border-black px-2.5 py-1 text-right text-black font-bold">
                    {formatAmountDH(totalGeneralValeurHT)}
                  </td>
                  <td className="border border-black px-2.5 py-1 text-right text-black font-bold">
                    {formatAmountDH(totalGeneralTVA)}
                  </td>
                  <td className="border border-black px-3 py-1 text-right text-[#000080] font-bold text-sm bg-[#ffffcc]">
                    {formatAmountDH(totalGeneralValeurTTC)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

          </div>
  )
}
