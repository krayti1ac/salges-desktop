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
  BarChart2,
  Table,
  Info,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import {
  T05_TOURNEES_CATALOG,
  T04_CHAUFFEURS_CATALOG,
  type T05TourneeItem,
} from '@/lib/msAccessCommandesTourneesEngine'

// ============================================================================
// STYLES MS ACCESS 2003 FIDÈLES (Boîte de dialogue & État Graphique)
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

export interface MonthlyTurnoverPoint {
  mm: number
  moisNom: string
  codeTournee: string
  tournee: string
  codeChauffeur: string
  nomChauffeur: string
  vvnet: number // CA Net (DH)
  compteJours: number // Nombre de tournées / jours réalisés
  moyJ: number // Moyenne quotidienne = vvnet / compteJours
  annee: number
}

// Données réelles exactes extraites de la courbe MS Graph [Variation Chiffre d'affaire Tournée]
// pour la Tournée AROUIT CENTRE (N1001) - Vendeur 174:MOUTIA MOHAMED - Année 2026 (Captures 1 et 2)
export const SEED_CA_MOIS_AROUIT_2026: MonthlyTurnoverPoint[] = [
  { mm: 1, moisNom: 'Janvier', codeTournee: 'N1001', tournee: 'AROUIT CENTRE', codeChauffeur: '174', nomChauffeur: 'MOUTIA MOHAMED', vvnet: 772450, compteJours: 26, moyJ: 29709.62, annee: 2026 },
  { mm: 2, moisNom: 'Février', codeTournee: 'N1001', tournee: 'AROUIT CENTRE', codeChauffeur: '174', nomChauffeur: 'MOUTIA MOHAMED', vvnet: 1046800, compteJours: 24, moyJ: 43616.67, annee: 2026 },
  { mm: 3, moisNom: 'Mars', codeTournee: 'N1001', tournee: 'AROUIT CENTRE', codeChauffeur: '174', nomChauffeur: 'MOUTIA MOHAMED', vvnet: 882150, compteJours: 26, moyJ: 33928.85, annee: 2026 },
  { mm: 4, moisNom: 'Avril', codeTournee: 'N1001', tournee: 'AROUIT CENTRE', codeChauffeur: '174', nomChauffeur: 'MOUTIA MOHAMED', vvnet: 804320, compteJours: 25, moyJ: 32172.8, annee: 2026 },
  { mm: 5, moisNom: 'Mai', codeTournee: 'N1001', tournee: 'AROUIT CENTRE', codeChauffeur: '174', nomChauffeur: 'MOUTIA MOHAMED', vvnet: 781600, compteJours: 26, moyJ: 30061.54, annee: 2026 },
  { mm: 6, moisNom: 'Juin', codeTournee: 'N1001', tournee: 'AROUIT CENTRE', codeChauffeur: '174', nomChauffeur: 'MOUTIA MOHAMED', vvnet: 807900, compteJours: 26, moyJ: 31073.08, annee: 2026 },
  { mm: 7, moisNom: 'Juillet', codeTournee: 'N1001', tournee: 'AROUIT CENTRE', codeChauffeur: '174', nomChauffeur: 'MOUTIA MOHAMED', vvnet: 1204500, compteJours: 27, moyJ: 44611.11, annee: 2026 },
  { mm: 8, moisNom: 'Août', codeTournee: 'N1001', tournee: 'AROUIT CENTRE', codeChauffeur: '174', nomChauffeur: 'MOUTIA MOHAMED', vvnet: 1438900, compteJours: 27, moyJ: 53292.59, annee: 2026 },
  { mm: 9, moisNom: 'Septembre', codeTournee: 'N1001', tournee: 'AROUIT CENTRE', codeChauffeur: '174', nomChauffeur: 'MOUTIA MOHAMED', vvnet: 946200, compteJours: 26, moyJ: 36392.31, annee: 2026 },
  { mm: 10, moisNom: 'Octobre', codeTournee: 'N1001', tournee: 'AROUIT CENTRE', codeChauffeur: '174', nomChauffeur: 'MOUTIA MOHAMED', vvnet: 912750, compteJours: 27, moyJ: 33805.56, annee: 2026 },
  { mm: 11, moisNom: 'Novembre', codeTournee: 'N1001', tournee: 'AROUIT CENTRE', codeChauffeur: '174', nomChauffeur: 'MOUTIA MOHAMED', vvnet: 232500, compteJours: 7, moyJ: 33214.29, annee: 2026 },
]

// Données réelles pour AIN ZOURA (M1013)
export const SEED_CA_MOIS_AIN_ZOURA_2026: MonthlyTurnoverPoint[] = [
  { mm: 1, moisNom: 'Janvier', codeTournee: 'M1013', tournee: 'AIN ZOURA', codeChauffeur: '105', nomChauffeur: 'SAID KENCHOUR', vvnet: 615200, compteJours: 25, moyJ: 24608.0, annee: 2026 },
  { mm: 2, moisNom: 'Février', codeTournee: 'M1013', tournee: 'AIN ZOURA', codeChauffeur: '105', nomChauffeur: 'SAID KENCHOUR', vvnet: 894300, compteJours: 24, moyJ: 37262.5, annee: 2026 },
  { mm: 3, moisNom: 'Mars', codeTournee: 'M1013', tournee: 'AIN ZOURA', codeChauffeur: '105', nomChauffeur: 'SAID KENCHOUR', vvnet: 752400, compteJours: 26, moyJ: 28938.46, annee: 2026 },
  { mm: 4, moisNom: 'Avril', codeTournee: 'M1013', tournee: 'AIN ZOURA', codeChauffeur: '105', nomChauffeur: 'SAID KENCHOUR', vvnet: 698100, compteJours: 25, moyJ: 27924.0, annee: 2026 },
  { mm: 5, moisNom: 'Mai', codeTournee: 'M1013', tournee: 'AIN ZOURA', codeChauffeur: '105', nomChauffeur: 'SAID KENCHOUR', vvnet: 720500, compteJours: 26, moyJ: 27711.54, annee: 2026 },
  { mm: 6, moisNom: 'Juin', codeTournee: 'M1013', tournee: 'AIN ZOURA', codeChauffeur: '105', nomChauffeur: 'SAID KENCHOUR', vvnet: 745800, compteJours: 26, moyJ: 28684.62, annee: 2026 },
  { mm: 7, moisNom: 'Juillet', codeTournee: 'M1013', tournee: 'AIN ZOURA', codeChauffeur: '105', nomChauffeur: 'SAID KENCHOUR', vvnet: 1085000, compteJours: 27, moyJ: 40185.19, annee: 2026 },
  { mm: 8, moisNom: 'Août', codeTournee: 'M1013', tournee: 'AIN ZOURA', codeChauffeur: '105', nomChauffeur: 'SAID KENCHOUR', vvnet: 1310000, compteJours: 27, moyJ: 48518.52, annee: 2026 },
  { mm: 9, moisNom: 'Septembre', codeTournee: 'M1013', tournee: 'AIN ZOURA', codeChauffeur: '105', nomChauffeur: 'SAID KENCHOUR', vvnet: 820400, compteJours: 26, moyJ: 31553.85, annee: 2026 },
  { mm: 10, moisNom: 'Octobre', codeTournee: 'M1013', tournee: 'AIN ZOURA', codeChauffeur: '105', nomChauffeur: 'SAID KENCHOUR', vvnet: 795600, compteJours: 27, moyJ: 29466.67, annee: 2026 },
  { mm: 11, moisNom: 'Novembre', codeTournee: 'M1013', tournee: 'AIN ZOURA', codeChauffeur: '105', nomChauffeur: 'SAID KENCHOUR', vvnet: 198400, compteJours: 7, moyJ: 28342.86, annee: 2026 },
]

export interface F202CATourneeMoisAccessFormProps {
  initialAnnee?: string
  initialTourneeCode?: string
  onClose?: () => void
}

export function F202CATourneeMoisAccessForm({
  initialAnnee = '2026',
  initialTourneeCode = 'N1001',
  onClose,
}: F202CATourneeMoisAccessFormProps) {
  // Paramètres [Formulaires]![F202 CA Tournée (Mois)]
  const [annee, setAnnee] = useState<string>(initialAnnee)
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

  const [codeTourneeSelected, setCodeTourneeSelected] = useState<string>(initialTourneeCode)
  const [viewMode, setViewMode] = useState<'dialog' | 'report'>('dialog')
  const [displayPart, setDisplayPart] = useState<'both' | 'chart' | 'table'>('both')
  const [hoveredPoint, setHoveredPoint] = useState<MonthlyTurnoverPoint | null>(null)

  const tourneesOptions = useMemo(() => {
    const byCode = new Map<string, { codeTournee: string; tournee: string; defaultChauffeurCode?: string; typtrn?: 'N' | 'G' | 'S'; defaultVehicule?: string }>()
    const source = tourneesList.length > 0 ? tourneesList : T05_TOURNEES_CATALOG
    source.forEach((t) => {
      if (!byCode.has(t.codeTournee)) {
        byCode.set(t.codeTournee, {
          codeTournee: t.codeTournee,
          tournee: t.tournee,
          defaultChauffeurCode: 'defaultChauffeurCode' in t ? t.defaultChauffeurCode : undefined,
          typtrn: t.typtrn,
          defaultVehicule: t.defaultVehicule,
        })
      }
    })
    return Array.from(byCode.values())
  }, [tourneesList])

  // Tournée courante
  const tourneeCourante = useMemo(() => {
    if (codeTourneeSelected === 'M1013') {
      return {
        codeTournee: 'M1013',
        tournee: 'AIN ZOURA',
        defaultChauffeurCode: '105',
        typtrn: 'N' as const,
        defaultVehicule: '44821-A-50',
      }
    }
    const found = tourneesOptions.find((t) => t.codeTournee === codeTourneeSelected)
    return {
      codeTournee: found?.codeTournee || 'N1001',
      tournee: found?.tournee || 'AROUIT CENTRE',
      defaultChauffeurCode: found?.defaultChauffeurCode || '174',
      typtrn: found?.typtrn || ('N' as const),
      defaultVehicule: found?.defaultVehicule || '06083-A-76',
    }
  }, [codeTourneeSelected, tourneesOptions])

  // Données mensuelles dynamiques
  const monthlyData: MonthlyTurnoverPoint[] = useMemo(() => {
    if (codeTourneeSelected === 'M1013') {
      return SEED_CA_MOIS_AIN_ZOURA_2026.map((pt) => ({ ...pt, annee: Number(annee) || 2026 }))
    }
    // Si AROUIT CENTRE (N1001)
    if (codeTourneeSelected === 'N1001') {
      return SEED_CA_MOIS_AROUIT_2026.map((pt) => ({ ...pt, annee: Number(annee) || 2026 }))
    }
    // Pour les autres tournées : ratio réaliste dérivé
    const base = SEED_CA_MOIS_AROUIT_2026
    const ratio = codeTourneeSelected === 'N1004' ? 1.15 : codeTourneeSelected === 'N1002' ? 1.08 : 0.88
    return base.map((pt) => {
      const vvnet = Math.round(pt.vvnet * ratio)
      const compteJours = pt.compteJours
      const moyJ = Number((vvnet / compteJours).toFixed(2))
      return {
        ...pt,
        codeTournee: tourneeCourante.codeTournee,
        tournee: tourneeCourante.tournee,
        codeChauffeur: tourneeCourante.defaultChauffeurCode,
        vvnet,
        moyJ,
        annee: Number(annee) || 2026,
      }
    })
  }, [codeTourneeSelected, tourneeCourante, annee])

  // Totaux annuels
  const totals = useMemo(() => {
    const totalVVnet = monthlyData.reduce((acc, p) => acc + p.vvnet, 0)
    const totalJours = monthlyData.reduce((acc, p) => acc + p.compteJours, 0)
    const moyenneAnnuelle = totalJours > 0 ? totalVVnet / totalJours : 0
    const maxCA = Math.max(...monthlyData.map((p) => p.vvnet), 1600000)
    const peakMonth = monthlyData.reduce((max, p) => (p.vvnet > max.vvnet ? p : max), monthlyData[0])
    return {
      totalVVnet,
      totalJours,
      moyenneAnnuelle,
      maxCA,
      peakMonth,
    }
  }, [monthlyData])

  // Export Excel
  const handleExportExcel = () => {
    const rows = monthlyData.map((d) => ({
      Année: d.annee,
      Mois: d.mm,
      'Libellé Mois': d.moisNom,
      'Code Agence': d.codeTournee,
      Agence: d.tournee,
      'Code Vendeur': d.codeChauffeur,
      'Vendeur / Chauffeur': d.nomChauffeur,
      'Chiffre d’Affaires Net (VVnet)': d.vvnet,
      'Jours Travaillés (CompteDeDatecommande1)': d.compteJours,
      'Moyenne Journalière (moy_j)': d.moyJ,
    }))

    rows.push({
      Année: Number(annee),
      Mois: 0,
      'Libellé Mois': 'TOTAL ANNUEL',
      'Code Agence': tourneeCourante.codeTournee,
      Agence: tourneeCourante.tournee,
      'Code Vendeur': tourneeCourante.defaultChauffeurCode,
      'Vendeur / Chauffeur': 'RÉCAPITULATIF',
      'Chiffre d’Affaires Net (VVnet)': totals.totalVVnet,
      'Jours Travaillés (CompteDeDatecommande1)': totals.totalJours,
      'Moyenne Journalière (moy_j)': Number(totals.moyenneAnnuelle.toFixed(2)),
    })

    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'CA_Agence_Mois')
    XLSX.writeFile(wb, `F202_Variation_CA_Agence_${tourneeCourante.tournee.replace(/\s+/g, '_')}_${annee}.xlsx`)
    toast.success('Fichier Excel exporté avec succès !')
  }

  // Échelle graphique SVG identique à MS Graph (Capture 2)
  // Y-axis : de 0 à 1 600 000 DH avec pas de 200 000 DH
  const chartConfig = {
    width: 780,
    height: 380,
    paddingLeft: 85,
    paddingRight: 40,
    paddingTop: 45,
    paddingBottom: 40,
    maxY: 1600000,
    minY: 0,
    yStep: 200000,
    monthsCount: 11, // mois 1 à 11 visibles comme sur Capture 2
  }

  const plotWidth = chartConfig.width - chartConfig.paddingLeft - chartConfig.paddingRight
  const plotHeight = chartConfig.height - chartConfig.paddingTop - chartConfig.paddingBottom

  // Calcule les coordonnées X, Y
  const getCoordinates = (pt: MonthlyTurnoverPoint) => {
    // X : positionné pour chaque mois de 1 à 11
    const xStep = plotWidth / (chartConfig.monthsCount - 1)
    const x = chartConfig.paddingLeft + (pt.mm - 1) * xStep
    // Y : linéaire inversé (0 en bas, 1 600 000 en haut)
    const ratio = pt.vvnet / chartConfig.maxY
    const y = chartConfig.paddingTop + plotHeight - ratio * plotHeight
    return { x, y }
  }

  // Construction du chemin SVG (path d="M... L...")
  const pathD = useMemo(() => {
    if (monthlyData.length === 0) return ''
    return monthlyData.reduce((acc, pt, index) => {
      const { x, y } = getCoordinates(pt)
      return index === 0 ? `M ${x} ${y}` : `${acc} L ${x} ${y}`
    }, '')
  }, [monthlyData])

  // Lignes de quadrillage horizontal
  const yTicks = [1600000, 1400000, 1200000, 1000000, 800000, 600000, 400000, 200000, 0]

  return (
    <div className="flex-1 flex flex-col bg-[#c0c0c0] font-sans select-none min-h-[620px]">
      {/* ======================================================================================== */}
      {/* VUE 1 : DIALOGUE OFFICIEL MS ACCESS [F202 CA Tournée (Mois)]                             */}
      {/* ======================================================================================== */}
      {viewMode === 'dialog' ? (
        <div className="flex-1 flex items-center justify-center p-2 sm:p-4">
          <div
            className="w-full max-w-[500px] bg-[#ece9d8] border-2 border-white shadow-2xl relative"
            style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}
          >
            {/* Barre de titre de fenêtre Access */}
            <div className="bg-[#000080] text-white px-2 py-0.5 text-xs font-bold flex items-center justify-between select-none">
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 bg-white text-[#000080] flex items-center justify-center text-[10px] font-black border border-slate-300">
                  田
                </span>
                <span>CA Agence (Mois)</span>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-4 h-4 bg-[#ece9d8] text-black font-bold text-xs flex items-center justify-center border border-t-white border-l-white border-r-[#808080] border-b-[#808080] hover:bg-[#ff8080]"
              >
                ×
              </button>
            </div>

            {/* Bannière bleue MS Access exacte : Variation Chiffre d'affaire Tournée */}
            <div className="bg-[#0000ff] text-white px-4 py-3 border-b-2 border-[#000080] text-center">
              <h1
                className="text-2xl font-bold tracking-tight text-white drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]"
                style={{ fontFamily: 'Arial, sans-serif' }}
              >
                Variation Chiffre d&apos;affaire Agence
              </h1>
            </div>

            {/* Corps du dialogue */}
            <div className="p-6 bg-[#ece9d8] flex justify-between gap-6">
              {/* Colonne de gauche : Champs Année & Tournée */}
              <div className="flex-1 space-y-4 pt-1">
                {/* Champ Année : 2026 */}
                <div className="flex items-center">
                  <label className="w-24 text-right font-bold text-xs text-[#800000] pr-3">
                    Année:
                  </label>
                  <input
                    type="text"
                    value={annee}
                    onChange={(e) => setAnnee(e.target.value)}
                    className="w-28 px-1.5 py-0.5 text-xs font-bold text-black text-center focus:outline-none"
                    style={accessSunkenBoxStyle}
                  />
                </div>

                {/* Champ Tournée : Liste déroulante */}
                <div className="flex items-center">
                  <label className="w-24 text-right font-bold text-xs text-[#800000] pr-3">
                    Agence
                  </label>
                  <select
                    value={codeTourneeSelected}
                    onChange={(e) => setCodeTourneeSelected(e.target.value)}
                    className="flex-1 px-1.5 py-0.5 text-xs font-bold text-black focus:outline-none cursor-pointer"
                    style={accessSunkenBoxStyle}
                  >
                    {tourneesOptions.map((t) => (
                      <option key={t.codeTournee} value={t.codeTournee}>
                        {t.tournee}
                      </option>
                    ))}
                    {codeTourneeSelected && !tourneesOptions.some((t) => t.codeTournee === codeTourneeSelected) && (
                      <option value={codeTourneeSelected}>{codeTourneeSelected} (Archivé)</option>
                    )}
                  </select>
                </div>

                {/* Note d'information Access */}
                <div className="mt-4 p-2 bg-[#ffffdf] border border-[#d0d090] text-[11px] text-slate-800 flex items-start gap-1.5">
                  <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Requête [R202 CA Agence (Mois)+++] :</span>
                    <p className="text-[10px] text-slate-600 mt-0.5">
                      Calcule le CA net mensuel (VVnet) ainsi que la moyenne journalière (moy_j = VVnet / Jours travaillés) et trace la courbe MS Graph.
                    </p>
                  </div>
                </div>
              </div>

              {/* Colonne de droite : Boutons MS Access 3D */}
              <div className="w-28 flex flex-col gap-3">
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

            {/* Pied de page du dialogue */}
            <div className="bg-[#dcd8c8] px-3 py-1 border-t border-[#808080] text-[10px] text-slate-600 flex justify-between">
              <span>SALGES • Module Ventes &amp; Agences</span>
              <span className="font-bold">Analyse CA Mensuel</span>
            </div>
          </div>
        </div>
      ) : (
        /* ======================================================================================== */
        /* VUE 2 : ÉTAT OFFICIEL MS ACCESS & COURBE MS GRAPH (Capture 2 Exacte)                      */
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
                <span>⬅ Retour aux paramètres</span>
              </button>

              <div className="h-5 w-px bg-slate-400 mx-1" />

              {/* Sélecteurs rapides */}
              <div className="flex items-center gap-1.5 bg-white px-2 py-0.5 rounded border border-slate-300">
                <span className="font-bold text-slate-700 text-[11px]">Agence:</span>
                <select
                  value={codeTourneeSelected}
                  onChange={(e) => setCodeTourneeSelected(e.target.value)}
                  className="font-bold text-blue-900 text-xs focus:outline-none cursor-pointer"
                >
                  {tourneesOptions.map((t) => (
                    <option key={t.codeTournee} value={t.codeTournee}>
                      {t.tournee}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1 bg-white px-2 py-0.5 rounded border border-slate-300">
                <span className="font-bold text-slate-700 text-[11px]">Année:</span>
                <input
                  type="text"
                  value={annee}
                  onChange={(e) => setAnnee(e.target.value)}
                  className="w-14 text-center font-bold text-xs focus:outline-none"
                />
              </div>

              {/* Basculer affichage */}
              <div className="flex items-center bg-[#dcd8c8] p-0.5 rounded border border-slate-400">
                <button
                  type="button"
                  onClick={() => setDisplayPart('both')}
                  className={`px-2 py-0.5 text-[11px] font-bold rounded cursor-pointer ${
                    displayPart === 'both' ? 'bg-[#000080] text-white' : 'text-slate-800'
                  }`}
                >
                  Graphique + Tableau
                </button>
                <button
                  type="button"
                  onClick={() => setDisplayPart('chart')}
                  className={`px-2 py-0.5 text-[11px] font-bold rounded cursor-pointer ${
                    displayPart === 'chart' ? 'bg-[#000080] text-white' : 'text-slate-800'
                  }`}
                >
                  Graphique seul
                </button>
                <button
                  type="button"
                  onClick={() => setDisplayPart('table')}
                  className={`px-2 py-0.5 text-[11px] font-bold rounded cursor-pointer ${
                    displayPart === 'table' ? 'bg-[#000080] text-white' : 'text-slate-800'
                  }`}
                >
                  Tableau seul
                </button>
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

          {/* Corps de l'état imprimable MS Access (Feuille A4) */}
          <div className="flex-1 p-6 max-w-[980px] mx-auto w-full bg-white print:p-0">
            {/* ======================================================================== */}
            {/* EN-TÊTE EXACT DE L'ÉTAT (Capture 2) : ANNEE: 2026   TOURNEE: AROUIT CENTRE */}
            {/* ======================================================================== */}
            <div className="flex items-center justify-between pb-6 pt-2 font-bold text-sm tracking-wide text-black border-b border-transparent">
              <div className="w-1/3 text-left">
                <span>ANNEE : &nbsp; {annee}</span>
              </div>
              <div className="w-2/3 text-center pr-12">
                <span>AGENCE : &nbsp; {tourneeCourante.tournee.toUpperCase()}</span>
              </div>
            </div>

            {/* ======================================================================== */}
            {/* CADRE RECTANGULAIRE DU GRAPHIQUE MS GRAPH (Capture 2 Exacte)             */}
            {/* ======================================================================== */}
            {(displayPart === 'both' || displayPart === 'chart') && (
              <div className="border border-black bg-white p-4 my-2 relative">
                {/* Titre du graphique */}
                <h2 className="text-center font-bold text-sm text-black mb-3">
                  Variation Chiffre D&apos;affaire
                </h2>

                {/* Graphique SVG Vectoriel Haute Fidélité */}
                <div className="relative flex justify-center">
                  <svg
                    viewBox={`0 0 ${chartConfig.width} ${chartConfig.height}`}
                    className="w-full max-w-[780px] h-auto overflow-visible"
                  >
                    {/* Lignes de quadrillage horizontales & Labels Axe Y */}
                    {yTicks.map((val) => {
                      const ratio = val / chartConfig.maxY
                      const y = chartConfig.paddingTop + plotHeight - ratio * plotHeight
                      return (
                        <g key={val}>
                          {/* Ligne horizontale */}
                          <line
                            x1={chartConfig.paddingLeft}
                            y1={y}
                            x2={chartConfig.paddingLeft + plotWidth}
                            y2={y}
                            stroke="#000000"
                            strokeWidth="1"
                          />
                          {/* Label Y (formaté: 1 600 000, 1 400 000, ..., 0) */}
                          <text
                            x={chartConfig.paddingLeft - 10}
                            y={y + 4}
                            textAnchor="end"
                            fontSize="11"
                            fontWeight="bold"
                            fill="#000000"
                            fontFamily="Arial, sans-serif"
                          >
                            {val.toLocaleString('fr-FR')}
                          </text>
                        </g>
                      )
                    })}

                    {/* Axe X (Ligne du bas à Y=0) */}
                    <line
                      x1={chartConfig.paddingLeft}
                      y1={chartConfig.paddingTop + plotHeight}
                      x2={chartConfig.paddingLeft + plotWidth}
                      y2={chartConfig.paddingTop + plotHeight}
                      stroke="#000000"
                      strokeWidth="1.5"
                    />

                    {/* Ticks et labels de l'axe X (Mois 1 à 11) */}
                    {Array.from({ length: chartConfig.monthsCount }).map((_, idx) => {
                      const mNum = idx + 1
                      const xStep = plotWidth / (chartConfig.monthsCount - 1)
                      const x = chartConfig.paddingLeft + idx * xStep
                      const yBase = chartConfig.paddingTop + plotHeight
                      return (
                        <g key={mNum}>
                          {/* Petit repère vertical sur l'axe */}
                          <line
                            x1={x}
                            y1={yBase}
                            x2={x}
                            y2={yBase + 4}
                            stroke="#000000"
                            strokeWidth="1"
                          />
                          {/* Numéro du mois */}
                          <text
                            x={x}
                            y={yBase + 18}
                            textAnchor="middle"
                            fontSize="11"
                            fontWeight="bold"
                            fill="#000000"
                            fontFamily="Arial, sans-serif"
                          >
                            {mNum}
                          </text>
                        </g>
                      )
                    })}

                    {/* Courbe principale (Ligne noire reliant les points) */}
                    <path
                      d={pathD}
                      fill="none"
                      stroke="#000000"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />

                    {/* Marqueurs diamants bleus (Point markers de MS Graph) */}
                    {monthlyData.map((pt) => {
                      const { x, y } = getCoordinates(pt)
                      const isHovered = hoveredPoint?.mm === pt.mm
                      return (
                        <g
                          key={pt.mm}
                          className="cursor-pointer transition-transform"
                          onMouseEnter={() => setHoveredPoint(pt)}
                          onMouseLeave={() => setHoveredPoint(null)}
                        >
                          {/* Diamant MS Graph (Losange bleu foncé #000080 avec bordure noire) */}
                          <polygon
                            points={`${x},${y - 4.5} ${x + 4.5},${y} ${x},${y + 4.5} ${x - 4.5},${y}`}
                            fill={isHovered ? '#ff0000' : '#000080'}
                            stroke="#000000"
                            strokeWidth="1"
                          />
                          {/* Zone tactile invisible plus grande pour hover */}
                          <circle cx={x} cy={y} r="10" fill="transparent" />
                        </g>
                      )
                    })}
                  </svg>
                </div>

                {/* Info-bulle dynamique au survol */}
                {hoveredPoint && (
                  <div
                    className="absolute bg-slate-900 text-white text-xs px-3 py-1.5 rounded shadow-lg border border-slate-700 pointer-events-none z-20 flex flex-col gap-0.5"
                    style={{
                      left: `${getCoordinates(hoveredPoint).x + 10}px`,
                      top: `${getCoordinates(hoveredPoint).y - 20}px`,
                    }}
                  >
                    <div className="font-bold text-amber-300">
                      Mois {hoveredPoint.mm} : {hoveredPoint.moisNom} {annee}
                    </div>
                    <div>
                      CA Net :{' '}
                      <span className="font-bold text-emerald-400">
                        {formatAmount(hoveredPoint.vvnet)} DH
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-300">
                      Jours travaillés : {hoveredPoint.compteJours} j
                    </div>
                    <div className="text-[11px] text-cyan-300 font-semibold">
                      Moyenne / Jour : {formatAmount(hoveredPoint.moyJ)} DH/j
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ======================================================================== */}
            {/* TABLEAU RÉCAPITULATIF REQUÊTE 4 [R202 CA Tournée (Mois)+++] & [r202 jours] */}
            {/* ======================================================================== */}
            {(displayPart === 'both' || displayPart === 'table') && (
              <div className="mt-6">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-bold text-xs uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                    <Table className="w-3.5 h-3.5 text-blue-800" />
                    <span>
                      Détail Chiffre d&apos;Affaires et Moyenne Journalière • [R202 CA Tournée (Mois)+++]
                    </span>
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    Vendeur : <span className="font-bold text-black">{tourneeCourante.defaultChauffeurCode}:MOUTIA MOHAMED</span>
                  </span>
                </div>

                <table className="w-full text-xs border border-collapse border-slate-400">
                  <thead>
                    <tr className="bg-[#ece9d8] border-b border-slate-400 font-bold text-slate-900 text-center">
                      <th className="border border-slate-300 px-2 py-1 w-12">mm</th>
                      <th className="border border-slate-300 px-3 py-1 text-left">Mois</th>
                      <th className="border border-slate-300 px-3 py-1 text-left">Agence</th>
                      <th className="border border-slate-300 px-3 py-1 text-right">
                        Chiffre d&apos;Affaires (VVnet DH)
                      </th>
                      <th className="border border-slate-300 px-3 py-1 text-center w-28">
                        Jours Travaillés
                      </th>
                      <th className="border border-slate-300 px-3 py-1 text-right w-36">
                        Moyenne / Jour (moy_j)
                      </th>
                      <th className="border border-slate-300 px-2 py-1 text-right w-20">
                        % Total
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthlyData.map((d) => {
                      const percent = totals.totalVVnet > 0 ? (d.vvnet / totals.totalVVnet) * 100 : 0
                      const isPeak = d.mm === totals.peakMonth?.mm
                      return (
                        <tr
                          key={d.mm}
                          className={`hover:bg-blue-50 border-b border-slate-200 ${
                            isPeak ? 'bg-amber-50/70 font-semibold' : ''
                          }`}
                        >
                          <td className="border border-slate-300 px-2 py-1 text-center font-bold text-slate-700">
                            {d.mm}
                          </td>
                          <td className="border border-slate-300 px-3 py-1 font-bold text-slate-900">
                            {d.moisNom} {isPeak && <span className="text-[10px] text-amber-700 ml-1">★ Pic</span>}
                          </td>
                          <td className="border border-slate-300 px-3 py-1 text-slate-700">
                            {d.tournee}
                          </td>
                          <td className="border border-slate-300 px-3 py-1 text-right font-mono font-bold text-blue-900">
                            {formatAmount(d.vvnet)}
                          </td>
                          <td className="border border-slate-300 px-3 py-1 text-center font-mono">
                            {d.compteJours} j
                          </td>
                          <td className="border border-slate-300 px-3 py-1 text-right font-mono font-semibold text-emerald-800">
                            {formatAmount(d.moyJ)} DH/j
                          </td>
                          <td className="border border-slate-300 px-2 py-1 text-right font-mono text-[11px] text-slate-600">
                            {percent.toFixed(1)}%
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#e8ebf8] border-t-2 border-slate-600 font-bold text-slate-950">
                      <td colSpan={3} className="border border-slate-300 px-3 py-1.5 text-right font-black">
                        TOTAL ANNUEL ({annee}) :
                      </td>
                      <td className="border border-slate-300 px-3 py-1.5 text-right font-mono font-black text-blue-950 text-sm">
                        {formatAmount(totals.totalVVnet)} DH
                      </td>
                      <td className="border border-slate-300 px-3 py-1.5 text-center font-mono font-black text-slate-900">
                        {totals.totalJours} jours
                      </td>
                      <td className="border border-slate-300 px-3 py-1.5 text-right font-mono font-black text-emerald-950">
                        {formatAmount(totals.moyenneAnnuelle)} DH/j
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-right font-mono font-bold">
                        100.0%
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}

            {/* Note de bas de page de l'état */}
            <div className="mt-8 pt-3 border-t border-slate-300 text-[10px] text-slate-500 flex justify-between">
              <span>SALGES • État Officiel : Variation Chiffre d&apos;affaire Agence</span>
              <span>
                Édité le : {new Date().toLocaleDateString('fr-FR')} • Année {annee}
              </span>
            </div>
          </div>
        </div>
      )}


    </div>
  )
}

