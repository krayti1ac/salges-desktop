'use client'

import React, { useState, useMemo, useEffect } from 'react'
import {
  Printer,
  FileSpreadsheet,
  X,
  Code,
  Calendar,
  Package,
  Search,
  ChevronLeft,
  ChevronRight,
  Info,
  DollarSign,
  Percent,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'

// ============================================================================
// STYLES MS ACCESS 2003 FIDÈLES
// ============================================================================
const accessRaisedBtnStyle: React.CSSProperties = {
  backgroundColor: '#ece9d8',
  borderTop: '2px solid #ffffff',
  borderLeft: '2px solid #ffffff',
  borderRight: '2px solid #707070',
  borderBottom: '2px solid #707070',
  fontFamily: 'Tahoma, Arial, sans-serif',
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
// INTERFACES & DONNÉES EXACTES DES CAPTURES 1 & 2 [ETAT DES RISTOURNES PAR GAMME]
// Tableaux : [T32 Receptions Entetes] INNER JOIN [T32 Receptions Détails]
// Période : Du 01/11/2026 Au 08/11/2026 | Total = 403 891,20 DH
// ============================================================================
export interface RistourneGammeRow {
  codeFamille?: string
  gamme: string
  quantite: number // Vnet = QteTotal - TotRend
  taux: number // TauxResT
  valeur: number // VRist = Quantite * Taux
  contribPct: number // % Contrib
}

export const SEED_RISTOURNES_ACHATS_01_08_11_2026: RistourneGammeRow[] = [
  // Page 1 (Capture 1)
  { gamme: 'LAIT DE CROISSANCE 500ML', quantite: -21, taux: 1.546082, valeur: -32.47, contribPct: -0.01 },
  { gamme: 'LP SALIM ELO 47CL', quantite: 80275, taux: 0.388500, valeur: 31186.84, contribPct: 7.72 },
  { gamme: 'CENTRALE JIBI', quantite: 17473, taux: 0.3727458, valeur: 6512.99, contribPct: 1.61 },
  { gamme: 'CENTRALE JIBI', quantite: 1800, taux: 0.372750, valeur: 670.95, contribPct: 0.17 },
  { gamme: 'LAIT UHT SALIM 1L', quantite: -52, taux: 1.060500, valeur: -55.15, contribPct: -0.01 },
  { gamme: 'LAIT UHT ENTIER SALIM 1/2L', quantite: -111, taux: 0.577500, valeur: -64.10, contribPct: -0.02 },
  { gamme: 'LAIT UHT ENTIER SALIM 1L SQUAR', quantite: -179, taux: 1.060500, valeur: -189.83, contribPct: -0.05 },
  { gamme: 'DANUP BUBBLES', quantite: 3522, taux: 1.002252, valeur: 3529.93, contribPct: 0.87 },
  { gamme: "P'TIT DANUP 130 G", quantite: 33357, taux: 0.3814272, valeur: 12723.27, contribPct: 3.15 },
  { gamme: 'DANONE ASSIRI SACHET 200 G', quantite: 26756, taux: 0.3178942, valeur: 8505.58, contribPct: 2.11 },
  { gamme: 'DANONE ASSIRI SACHET 200 G', quantite: 13052, taux: 0.3178994, valeur: 4149.22, contribPct: 1.03 },
  { gamme: 'DANONE MAX 250G', quantite: 13442, taux: 0.6267543, valeur: 8424.83, contribPct: 2.09 },
  { gamme: 'ACTIMEL 100G', quantite: 6419, taux: 0.4383118, valeur: 2813.52, contribPct: 0.70 },
  { gamme: 'DANONE MAX 440G', quantite: 3978, taux: 0.750822, valeur: 2986.77, contribPct: 0.74 },
  { gamme: 'DANONE A BOIRE 170 g', quantite: 21817, taux: 0.5037969, valeur: 10991.34, contribPct: 2.72 },
  { gamme: 'DANAO 240 ML', quantite: 3471, taux: 0.5037272, valeur: 1748.44, contribPct: 0.43 },
  { gamme: 'ASSIRI TETRA 440G', quantite: 42247, taux: 0.750822, valeur: 31719.98, contribPct: 7.85 },
  { gamme: 'DANONE 000%', quantite: 2327, taux: 0.745620, valeur: 1735.06, contribPct: 0.43 },
  { gamme: 'JAMILA GRENADINE', quantite: 228413, taux: 0.3178942, valeur: 72611.17, contribPct: 17.98 },
  { gamme: 'JAMILA ELOPAK 440G', quantite: 5070, taux: 0.750822, valeur: 3806.67, contribPct: 0.94 },
  { gamme: 'JAMILA CUP 220G', quantite: 8020, taux: 0.6265376, valeur: 5024.83, contribPct: 1.24 },
  { gamme: 'JAMILA MINI 75G', quantite: 3604, taux: 0.1878494, valeur: 677.01, contribPct: 0.17 },
  { gamme: 'DANONE ASSIL 110G', quantite: 134814, taux: 0.3178942, valeur: 42856.59, contribPct: 10.61 },
  { gamme: 'DANONE ASSIL 110G', quantite: 12768, taux: 0.3178977, valeur: 4058.92, contribPct: 1.00 },
  { gamme: 'DANONE ASSIL 110G', quantite: 12864, taux: 0.317900, valeur: 4089.47, contribPct: 1.01 },
  { gamme: 'DANONE NATURE 110G', quantite: 26400, taux: 0.3178942, valeur: 8392.41, contribPct: 2.08 },
  { gamme: 'MOUFID VITA, 50G', quantite: 69198, taux: 0.130050, valeur: 8999.20, contribPct: 2.23 },
  { gamme: 'ACTIVIA BRASSE CEREALE 110G', quantite: 25660, taux: 0.3757006, valeur: 9640.48, contribPct: 2.39 },
  { gamme: 'ACTIVIA A BOIRE 240G', quantite: 3964, taux: 0.745620, valeur: 2955.64, contribPct: 0.73 },
  { gamme: 'ACTIVIA SELECTION', quantite: 1853, taux: 0.3755584, valeur: 695.91, contribPct: 0.17 },
  { gamme: 'ACTIVIA SELECTION', quantite: -46, taux: 0.3756988, valeur: -17.28, contribPct: 0.00 },
  { gamme: 'FRUIT DE MON PAYS', quantite: 1841, taux: 0.6213494, valeur: 1143.90, contribPct: 0.28 },
  { gamme: 'DANONE VELOUTE 110g', quantite: 45881, taux: 0.3178942, valeur: 14585.30, contribPct: 3.61 },
  { gamme: 'DANONE VELOUTE 110g', quantite: 18720, taux: 0.3178977, valeur: 5951.04, contribPct: 1.47 },
  { gamme: 'FROMAGE GERVAIS 80 GR', quantite: 21805, taux: 0.4389881, valeur: 9572.14, contribPct: 2.37 },
  { gamme: 'DANONE 00% 105G', quantite: 9434, taux: 0.3756988, valeur: 3544.34, contribPct: 0.88 },
  { gamme: 'DANETTE CREME CHOCOLAT 80 G', quantite: 20958, taux: 0.3178942, valeur: 6662.43, contribPct: 1.65 },
  { gamme: 'DANETTE FLAN N,CARAMEL 80G', quantite: 42446, taux: 0.3178942, valeur: 13493.34, contribPct: 3.34 },
  { gamme: 'DANETTE CREME DESSERT CARAMEL', quantite: 14004, taux: 0.3178942, valeur: 4451.79, contribPct: 1.10 },
  { gamme: 'DANETTE FLAN MHALABYA 80G', quantite: -177, taux: 0.3178942, valeur: -56.27, contribPct: -0.01 },
  { gamme: 'DANETTE TIRAMISU 80G', quantite: 4644, taux: 0.3178999, valeur: 1476.33, contribPct: 0.37 },

  // Page 2 (Capture 2)
  { gamme: 'DANETTE PANACOTTA', quantite: 3633, taux: 0.3178942, valeur: 1154.91, contribPct: 0.29 },
  { gamme: 'DANINO NATURE SUCRE 40G', quantite: 2228, taux: 0.1922457, valeur: 428.32, contribPct: 0.11 },
  { gamme: 'DANINO FRAISE 40G', quantite: 27066, taux: 0.1922509, valeur: 5203.46, contribPct: 1.29 },
  { gamme: 'DANINO 80G FRAISE', quantite: 24041, taux: 0.4389881, valeur: 10553.71, contribPct: 2.61 },
  { gamme: 'DANINO A BOIRE 130G', quantite: 4549, taux: 0.3757006, valeur: 1709.06, contribPct: 0.42 },
  { gamme: 'SALIM LBEN ELO', quantite: 257, taux: 0.000000, valeur: 0.00, contribPct: 0.00 },
  { gamme: 'SALIM LBEN SACHET 440 G', quantite: 7238, taux: 0.000000, valeur: 0.00, contribPct: 0.00 },
  { gamme: 'SALIM RAIBI A BOIRE 440G', quantite: 2948, taux: 0.766428, valeur: 2259.43, contribPct: 0.56 },
  { gamme: 'LAIT DEMI-ECREME 200ML', quantite: -30, taux: 0.236250, valeur: -7.09, contribPct: 0.00 },
  { gamme: 'CDL 96P', quantite: 528, taux: 20.747370, valeur: 10954.61, contribPct: 2.71 },
  { gamme: 'GERVAIS CARRE CREME 8P', quantite: -16, taux: 1.187492, valeur: -19.00, contribPct: 0.00 },
  { gamme: 'CREMIO CARRE 40P', quantite: 1152, taux: 3.040000, valeur: 3502.08, contribPct: 0.87 },
  { gamme: 'JEBLI MINI ORIGINAL 120G', quantite: -6, taux: 1.300500, valeur: -7.80, contribPct: 0.00 },
  { gamme: 'JEBLI', quantite: 8617, taux: 1.878494, valeur: 16186.99, contribPct: 4.01 },
]

export interface F32RecapRistournesAccessFormProps {
  initialDateDebut?: string
  initialDateFin?: string
  onClose?: () => void
}

export function F32RecapRistournesAccessForm({
  initialDateDebut = '01/11/2026',
  initialDateFin = '08/11/2026',
  onClose,
}: F32RecapRistournesAccessFormProps) {
  // Paramètres [Formulaires]![F32 Recap Ristournes]
  const [dateDebut, setDateDebut] = useState<string>(initialDateDebut)
  const [dateFin, setDateFin] = useState<string>(initialDateFin)
  const [viewMode, setViewMode] = useState<'dialog' | 'report'>('dialog')
  const [searchTerm, setSearchTerm] = useState<string>('')
  const [liveRows, setLiveRows] = useState<RistourneGammeRow[]>([])

  useEffect(() => {
    let active = true
    fetch('/api/achats', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const docs: any[] = Array.isArray(json?.records)
          ? json.records
          : Array.isArray(json?.achats)
            ? json.achats
            : []
        if (!active || docs.length === 0) return
        const toIso = (s: string) => {
          const t = String(s || '').trim()
          const m = t.match(/^(\d{2})\/(\d{2})\/(\d{4})/)
          return m ? `${m[3]}-${m[2]}-${m[1]}` : t.slice(0, 10)
        }
        const dStart = toIso(dateDebut)
        const dEnd = toIso(dateFin)
        const byGamme = new Map<string, { qte: number; val: number }>()
        for (const doc of docs) {
          const dIso = toIso(doc?.dateAchat || '')
          if (dStart && dIso && dIso < dStart) continue
          if (dEnd && dIso && dIso > dEnd) continue
          const sign = doc?.docType === 'AVOIR_FOURN' ? -1 : 1
          for (const l of doc?.lines || []) {
            const qteNet = sign * Math.max(0, Number(l?.qteTotal || 0) - Number(l?.rTech || 0) - Number(l?.rComer || 0) - Number(l?.manque || 0))
            if (qteNet === 0) continue
            const pa = Number(l?.prixUnitaire || 0)
            const remRate = Number(l?.tauxRemise ?? 0.095)
            const unitRist = remRate > 1 ? (pa * remRate) / 100 : remRate <= 0.5 ? pa * remRate : remRate
            const gKey = String(l?.famille || l?.articleName || 'DANONE').trim()
            const cur = byGamme.get(gKey) || { qte: 0, val: 0 }
            cur.qte += qteNet
            cur.val += qteNet * unitRist
            byGamme.set(gKey, cur)
          }
        }
        if (byGamme.size > 0) {
          const sumVal = Array.from(byGamme.values()).reduce((s, x) => s + x.val, 0) || 1
          const computed: RistourneGammeRow[] = Array.from(byGamme.entries()).map(([gamme, v]) => ({
            gamme,
            quantite: Math.round(v.qte),
            taux: v.qte > 0 ? Number((v.val / v.qte).toFixed(6)) : 0,
            valeur: Number(v.val.toFixed(2)),
            contribPct: Number(((v.val / sumVal) * 100).toFixed(2)),
          }))
          setLiveRows(computed)
        } else {
          setLiveRows([])
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [dateDebut, dateFin])

  // Données filtrées
  const filteredData = useMemo(() => {
    let list = liveRows.length > 0 ? [...liveRows] : [...SEED_RISTOURNES_ACHATS_01_08_11_2026]
    if (searchTerm) {
      const q = searchTerm.toLowerCase()
      list = list.filter((r) => r.gamme.toLowerCase().includes(q))
    }
    return list
  }, [liveRows, searchTerm])

  // Totaux globaux
  const totals = useMemo(() => {
    const totalQte = filteredData.reduce((acc, r) => acc + r.quantite, 0)
    const totalValeur = filteredData.reduce((acc, r) => acc + r.valeur, 0)
    const totalContrib = filteredData.reduce((acc, r) => acc + r.contribPct, 0)
    return { totalQte, totalValeur, totalContrib }
  }, [filteredData])

  // Formatage nombres
  const formatVal = (val: number) => {
    return val.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  }

  const formatQte = (val: number) => {
    return val.toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
  }

  const formatTaux = (val: number) => {
    return val.toFixed(6).replace('.', ',')
  }

  // Export Excel
  const handleExportExcel = () => {
    const rows = filteredData.map((r) => ({
      Gammes: r.gamme,
      Quantite: r.quantite,
      Taux: formatTaux(r.taux),
      Valeur: r.valeur,
      '% Contrib': r.contribPct.toFixed(2),
    }))

    rows.push({
      Gammes: 'TOTAL',
      Quantite: totals.totalQte,
      Taux: '',
      Valeur: totals.totalValeur,
      '% Contrib': totals.totalContrib.toFixed(2),
    })

    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Ristournes_Gammes')
    XLSX.writeFile(
      wb,
      `F32_Ristournes_Achats_${dateDebut.replace(/\//g, '-')}_au_${dateFin.replace(/\//g, '-')}.xlsx`
    )
    toast.success('État des ristournes exporté sous Excel avec succès !')
  }

  return (
    <div className="flex-1 flex flex-col bg-[#c0c0c0] font-sans select-none min-h-[620px]">
      {/* ======================================================================================== */}
      {/* VUE 1 : DIALOGUE OFFICIEL MS ACCESS [F32 Recap Ristournes] (Capture 3)                     */}
      {/* ======================================================================================== */}
      {viewMode === 'dialog' ? (
        <div className="flex-1 flex items-center justify-center p-2 sm:p-4">
          <div
            className="w-full max-w-[490px] bg-[#ece9d8] border-2 border-white shadow-2xl relative"
            style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}
          >
            {/* Barre de titre de fenêtre Access */}
            <div className="bg-[#000080] text-white px-2 py-0.5 text-xs font-bold flex items-center justify-between select-none">
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 bg-white text-[#000080] flex items-center justify-center text-[10px] font-black border border-slate-300">
                  📁
                </span>
                <span>Récapitulatif des Réceptions &amp; Ristournes</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-4 h-4 bg-[#ece9d8] text-black font-bold text-xs flex items-center justify-center border border-t-white border-l-white border-r-[#808080] border-b-[#808080] hover:bg-[#ff8080]"
              >
                ✕
              </button>
            </div>

            {/* Bannière bleu royal MS Access exacte : ETAT DES RISTOURNES PAR GAMME (Capture 3) */}
            <div className="bg-[#0000ff] text-white px-4 py-3 border-b-2 border-[#000080]">
              <h1
                className="text-xl font-bold tracking-tight text-white drop-shadow-[2px_2px_0px_rgba(0,0,0,1)] text-center"
                style={{ fontFamily: 'Arial, sans-serif' }}
              >
                ETAT DES RISTOURNES PAR GAMME
              </h1>
            </div>

            {/* Corps du dialogue */}
            <div className="p-6 bg-[#ece9d8] flex justify-between gap-6">
              {/* Colonne de gauche : Champs Date Début, Date Fin */}
              <div className="flex-1 space-y-4 pt-2">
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
              <span>SALGES • Module Achats & Réceptions</span>
              <span className="font-bold">État des Ristournes par Gamme</span>
            </div>
          </div>
        </div>
      ) : (
        /* ======================================================================================== */
        /* VUE 2 : ÉTAT OFFICIEL MS ACCESS "ETAT DES RISTOURNES PAR GAMME" (Captures 1 & 2)          */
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
                <span className="font-bold text-slate-700 text-[11px]">Période :</span>
                <span className="font-bold text-black text-xs">Du {dateDebut} Au {dateFin}</span>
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
          <div className="bg-[#f4f3ee] border-b border-[#808080] px-3 py-1.5 flex items-center justify-between gap-2 text-xs shrink-0 select-none print:hidden">
            <div className="flex items-center gap-2">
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
            <span className="text-[11px] font-mono text-slate-600">
              {filteredData.length} gamme(s)
            </span>
          </div>

          {/* Corps de l'état imprimable MS Access (Captures 1 & 2 exactes) */}
          <div className="flex-1 p-6 max-w-[950px] mx-auto w-full bg-white print:p-0">
            {/* En-tête de l'état */}
            <div className="flex items-start justify-between pb-1 font-sans">
              <div>
                <div className="font-bold text-xs text-black">Dépositaire Danone Nador</div>
              </div>

              <div className="text-center">
                <h1 className="text-xl font-black tracking-tight text-black">
                  ETAT DES RISTOURNES PAR GAMME
                </h1>
              </div>

              <div className="text-right text-[11px] font-bold text-black">
                <div>Editer le: 08/11/2026 16:1</div>
              </div>
            </div>

            {/* Période */}
            <div className="text-xs font-bold text-black mt-2">
              Du &nbsp; {dateDebut} &nbsp;&nbsp; Au &nbsp; {dateFin}
            </div>

            {/* Tableau principal des Ristournes (Captures 1 & 2) */}
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-[11px] font-sans">
                <thead>
                  <tr className="border-t-2 border-b-2 border-black font-bold text-black text-center bg-white">
                    <th className="px-2 py-1 text-left w-64 border-r border-slate-300">
                      Gammes
                    </th>
                    <th className="px-2 py-1 text-right w-24 border-r border-slate-300">
                      Quantite
                    </th>
                    <th className="px-2 py-1 text-right w-28 border-r border-slate-300">
                      Taux
                    </th>
                    <th className="px-2 py-1 text-right w-28 border-r border-slate-300">
                      Valeur
                    </th>
                    <th className="px-2 py-1 text-right w-20">
                      % Contrib
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredData.map((r, idx) => (
                    <tr key={`${r.gamme}-${idx}`} className="border-b border-gray-200 hover:bg-yellow-50">
                      {/* Gammes */}
                      <td className="px-1.5 py-0.5 font-bold text-black border-r border-slate-200 truncate">
                        <span className="border border-slate-300 px-1.5 py-0.2 rounded bg-white inline-block w-full">
                          {r.gamme}
                        </span>
                      </td>

                      {/* Quantite */}
                      <td className="px-2 py-0.5 text-right border-r border-slate-200 font-medium">
                        {r.quantite < 0 ? (
                          <span className="text-red-600 font-bold">{formatQte(r.quantite)}</span>
                        ) : (
                          formatQte(r.quantite)
                        )}
                      </td>

                      {/* Taux */}
                      <td className="px-2 py-0.5 text-right border-r border-slate-200 text-slate-800">
                        {formatTaux(r.taux)}
                      </td>

                      {/* Valeur */}
                      <td className="px-2 py-0.5 text-right border-r border-slate-200 font-bold">
                        {r.valeur < 0 ? (
                          <span className="text-red-600 font-bold">{formatVal(r.valeur)}</span>
                        ) : (
                          formatVal(r.valeur)
                        )}
                      </td>

                      {/* % Contrib */}
                      <td className="px-2 py-0.5 text-right font-black text-black">
                        {r.contribPct < 0 ? (
                          <span className="text-red-600">{r.contribPct.toFixed(2).replace('.', ',')}</span>
                        ) : (
                          r.contribPct.toFixed(2).replace('.', ',')
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>

                {/* Total Général (Capture 2 exacte : Total: 403 891,20 DH) */}
                <tfoot>
                  <tr className="border-t-2 border-b-2 border-black bg-white font-black text-xs">
                    <td colSpan={3} className="px-4 py-2 text-right text-black font-black">
                      Total:
                    </td>
                    <td className="px-2 py-2 text-right border-2 border-black text-black font-black text-sm bg-white">
                      {formatVal(totals.totalValeur)}
                    </td>
                    <td className="px-2 py-2 text-right font-black">
                      {totals.totalContrib.toFixed(2).replace('.', ',')}%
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

export default F32RecapRistournesAccessForm

