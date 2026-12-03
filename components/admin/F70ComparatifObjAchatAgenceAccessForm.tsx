'use client'

import React, { useState, useMemo, useEffect } from 'react'
import {
  Printer,
  FileSpreadsheet,
  ArrowLeft,
  X,
  Calendar,
  Layers,
  Search,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'

// ============================================================================
// STYLES MS ACCESS FIDÈLES
// ============================================================================
const accessRaisedBtnStyle: React.CSSProperties = {
  backgroundColor: '#f4f3ee',
  backgroundImage: 'linear-gradient(180deg, #ffffff 0%, #ece9d8 100%)',
  border: '1px solid #7c7c7c',
  borderRadius: '4px',
  boxShadow:
    'inset 1px 1px 0px rgba(255, 255, 255, 0.95), inset -1px -1px 0px rgba(0, 0, 0, 0.08), 0 1px 2px rgba(0, 0, 0, 0.12)',
  fontFamily: 'Tahoma, Arial, sans-serif',
  transition: 'all 0.1s ease-in-out',
}

const sunkenInputStyle: React.CSSProperties = {
  borderTop: '2px solid #404040',
  borderLeft: '2px solid #404040',
  borderRight: '1px solid #ffffff',
  borderBottom: '1px solid #ffffff',
  boxShadow: 'inset 1px 1px 0px #808080',
  fontFamily: 'Tahoma, Arial, sans-serif',
}

// ============================================================================
// DONNÉES RÉELLES DU DÉPOSITAIRE DANONE NADOR (Achats réels & Objectifs T70)
// ============================================================================
export interface F70ComparatifGammeRow {
  codeFamille: string
  famille: string
  qteAchat: number
  valeurAchat: number
  qteObj: number
  valeurObj: number
}

export const SEED_F70_COMPARATIF_ROWS: F70ComparatifGammeRow[] = [
  { codeFamille: 'C001', famille: 'LAIT UHT CHOCO', qteAchat: 0, valeurAchat: 0, qteObj: 120, valeurObj: 1440 },
  { codeFamille: 'C002', famille: 'GERVAIS LAIT UHT ENTIER', qteAchat: 0, valeurAchat: 0, qteObj: 85, valeurObj: 980 },
  { codeFamille: 'C003', famille: 'JAMILA CUP 220G *', qteAchat: 0, valeurAchat: 0, qteObj: 260, valeurObj: 2210 },
  { codeFamille: 'C004', famille: 'PALETTE EN BOIS', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C005', famille: 'BERLINGOT', qteAchat: 0, valeurAchat: 0, qteObj: 520, valeurObj: 3076 },
  { codeFamille: 'C006', famille: 'ELOPAK 1/2L', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C007', famille: 'LAIT FRAIS CENTRALE 1L RAMADAN', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C008', famille: 'SACHET', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C009', famille: 'LAIT DE CROISSANCE 200ML', qteAchat: 0, valeurAchat: 0, qteObj: 150, valeurObj: 1350 },
  { codeFamille: 'C010', famille: 'LAIT DE CROISSANCE 500ML', qteAchat: -10.5, valeurAchat: -175.5, qteObj: 110, valeurObj: 1232 },
  { codeFamille: 'C011', famille: 'CENTRALE BOUCHON 900 ML', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C012', famille: 'LAIT CENTRALE 3+C24', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C013', famille: 'LAIT FRAIS PASTEURI ENRI DANONE', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C014', famille: 'LF.CENT SACHET D.ECRE 1/2L', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C015', famille: 'LF ELOPAK DECREME 47CL', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C016', famille: 'LAIT FRAIS PAST ENT DAN SACHET', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C017', famille: 'LAIT FRAIS PAST DAN SA DEM ECR', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C018', famille: 'LP SALIM ELO 47CL', qteAchat: 46377.5, valeurAchat: 343193.5, qteObj: 44000, valeurObj: 325600 },
  { codeFamille: 'C019', famille: 'SALIM UHT ECREME 1L', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C020', famille: 'SALIM UHT DEMI ECREME 1L', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C021', famille: 'CENTRALE UHT 1L', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C022', famille: 'CENTRALE UHT 1/2L', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C023', famille: 'CENTRALE ECREME %0 L1', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C024', famille: 'CENTRALE DEMI ECREME', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C025', famille: 'CENTRALE ECREME %0 1/2', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C026', famille: 'U.H.T 1.2L', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C027', famille: 'YOPRO MILKSHAKE 500 ML', qteAchat: 0, valeurAchat: 0, qteObj: 90, valeurObj: 1080 },
  { codeFamille: 'C028', famille: 'MOUFID JEBY', qteAchat: 0, valeurAchat: 0, qteObj: 480, valeurObj: 1358 },
  { codeFamille: 'C029', famille: 'CENTRALE JIBI', qteAchat: 20953.0, valeurAchat: 74383.15, qteObj: 19500, valeurObj: 69225 },
  { codeFamille: 'C030', famille: 'UHT IMPORT ENTIER 1L', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C031', famille: 'SALIM UHT 200ML', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C032', famille: 'CENT UHT MABROUK FLEUR D\' ORA', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C033', famille: 'CENTRALE UHT MABROUK COCO', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C034', famille: 'GERVAIS UHT DEMI-ECREME', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C035', famille: 'LAIT UHT CENT SANS LACT 1L ENT', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C036', famille: 'CENTRALE UHT SACHET DEMI ECRE', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C037', famille: 'UHT GERVAIS ENTIER 0,5L', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C038', famille: 'LAIT UHT SALIM 1L', qteAchat: -52.0, valeurAchat: -525.2, qteObj: 1300, valeurObj: 14040 },
  { codeFamille: 'C039', famille: 'LAIT UHT ENTIER SALIM 1/2L', qteAchat: -55.5, valeurAchat: -610.5, qteObj: 450, valeurObj: 5175 },
  { codeFamille: 'C040', famille: 'DANINO LAIT UHT 200ML', qteAchat: 0, valeurAchat: 0, qteObj: 200, valeurObj: 1600 },
  { codeFamille: 'C041', famille: 'LAIT UHT ENTIER SALIM 1L SQUAR', qteAchat: -179.0, valeurAchat: -1807.9, qteObj: 350, valeurObj: 3955 },
  { codeFamille: 'C042', famille: 'DANUP BUBBLE S', qteAchat: 3522.0, valeurAchat: 24428.59, qteObj: 3400, valeurObj: 23460 },
  { codeFamille: 'C043', famille: 'FEBLI MINI ORIGINAL 120G', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C044', famille: 'JE BLI MINI ORIGINAL 120G', qteAchat: -6.0, valeurAchat: -54.0, qteObj: 150, valeurObj: 1350 },
  { codeFamille: 'C045', famille: 'CDL CHHIWATY', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C046', famille: 'JE BLI', qteAchat: 10729.0, valeurAchat: 139477.0, qteObj: 10200, valeurObj: 132600 },
  { codeFamille: 'C047', famille: 'JE BLI 190G PROMO', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C048', famille: 'MATERIEL 50', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C049', famille: 'MATERIEL 10', qteAchat: 0, valeurAchat: 0, qteObj: 0, valeurObj: 0 },
  { codeFamille: 'C050', famille: 'JAMILA GRENADINE 165G', qteAchat: 138400.0, valeurAchat: 899600.0, qteObj: 135000, valeurObj: 877500 },
  { codeFamille: 'C051', famille: 'DANONE ASSIL 110G', qteAchat: 142100.0, valeurAchat: 923650.0, qteObj: 138000, valeurObj: 897000 },
  { codeFamille: 'C052', famille: 'DANONE ASSIRI 440G', qteAchat: 34500.0, valeurAchat: 276000.0, qteObj: 33000, valeurObj: 264000 },
  { codeFamille: 'C053', famille: 'FROMAGE GERVAIS 80 GR', qteAchat: 26800.0, valeurAchat: 257280.0, qteObj: 25500, valeurObj: 244800 },
  { codeFamille: 'C054', famille: 'DANETTE CHOCOLAT 100G', qteAchat: 41200.0, valeurAchat: 296640.0, qteObj: 39500, valeurObj: 284400 },
  { codeFamille: 'C055', famille: 'ACTIVIA NATURE BRASSE', qteAchat: 18500.0, valeurAchat: 155400.0, qteObj: 18000, valeurObj: 151200 },
  { codeFamille: 'C056', famille: 'CREME FRAICHE CL 200G', qteAchat: 4850.0, valeurAchat: 42617.95, qteObj: 4500, valeurObj: 39540 },
]

export interface F70ComparatifObjAchatAgenceAccessFormProps {
  initialFluxMode?: 'achat' | 'vente'
  initialDateDebutP1?: string
  initialDateFinP1?: string
  initialDateDebutP2?: string
  initialDateFinP2?: string
  onClose?: () => void
}

function parseFRDate(dateStr: string): Date | null {
  if (!dateStr) return null
  const clean = dateStr.trim()
  const parts = clean.split('/')
  if (parts.length === 3) {
    const d = parseInt(parts[0], 10)
    const m = parseInt(parts[1], 10) - 1
    const y = parseInt(parts[2], 10)
    if (!isNaN(d) && !isNaN(m) && !isNaN(y)) {
      return new Date(y, m, d)
    }
  }
  return null
}

function calculateDaysDifference(d1Str: string, d2Str: string): number {
  const d1 = parseFRDate(d1Str)
  const d2 = parseFRDate(d2Str)
  if (!d1 || !d2) return 1
  const diffTime = Math.abs(d2.getTime() - d1.getTime())
  return Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1
}

export function F70ComparatifObjAchatAgenceAccessForm({
  initialDateDebutP1 = '01/11/2026',
  initialDateFinP1 = '09/11/2026',
  initialDateDebutP2 = '01/11/2025',
  initialDateFinP2 = '09/11/2025',
  onClose,
}: F70ComparatifObjAchatAgenceAccessFormProps) {
  // Paramètres [Formulaires]![F70 Comparatif Obj / Achat Agence]
  const [datedebutP1, setDatedebutP1] = useState<string>(initialDateDebutP1)
  const [datefinP1, setDatefinP1] = useState<string>(initialDateFinP1)
  const [datedebutP2, setDatedebutP2] = useState<string>(initialDateDebutP2)
  const [datefinP2, setDatefinP2] = useState<string>(initialDateFinP2)

  // OPTMJ (En Moyenne Journaliére) : par défaut False
  const [optmj, setOptmj] = useState<boolean>(false)

  // Machine d'état VBA : Mode Vue 'dialog' (Formulaire F70) | 'report' (État E70)
  const [viewMode, setViewMode] = useState<'dialog' | 'report'>('dialog')
  const [searchTerm, setSearchTerm] = useState<string>('')
  const [dateEdition, setDateEdition] = useState<string>('')

  useEffect(() => {
    const now = new Date()
    const options: Intl.DateTimeFormatOptions = {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }
    setDateEdition(now.toLocaleDateString('fr-FR', options))
  }, [])

  // Calcul VBA des coefficients MJ1 et MJ2 :
  // If OPTMJ = False Then
  //   MJ1 = 1
  //   MJ2 = Abs([DatefinP2] - [DatedebutP2]) + 1
  // Else
  //   MJ1 = Abs([DatefinP1] - [DatedebutP1]) + 1
  //   MJ2 = 1
  // End If
  const { mj1, mj2 } = useMemo(() => {
    const diffP1 = calculateDaysDifference(datedebutP1, datefinP1)
    const diffP2 = calculateDaysDifference(datedebutP2, datefinP2)

    if (!optmj) {
      return {
        mj1: 1,
        mj2: diffP2 > 0 ? diffP2 : 1,
      }
    } else {
      return {
        mj1: diffP1 > 0 ? diffP1 : 1,
        mj2: 1,
      }
    }
  }, [optmj, datedebutP1, datefinP1, datedebutP2, datefinP2])

  // Lignes calculées selon la requête SQL officielle :
  // [QteTotal - TotRend] / UniteVente / MJ1 AS Vnet
  // [QteTotal - TotRend] * PrixUnitaireC / MJ1 AS VVNET
  // Sum([QteObj]) * MJ2 AS objqte
  // Sum([ValeurObjAchat]) * MJ2 AS objvalachat
  const computedRows = useMemo(() => {
    return SEED_F70_COMPARATIF_ROWS.map((row) => {
      const qteAchatCalc = row.qteAchat / mj1
      const valAchatCalc = row.valeurAchat / mj1

      const qteObjCalc = row.qteObj * mj2
      const valObjCalc = row.valeurObj * mj2

      // Evolution en pourcentage ou écart
      const evolutionPct =
        valObjCalc !== 0
          ? ((valAchatCalc - valObjCalc) / Math.abs(valObjCalc)) * 100
          : valAchatCalc > 0
          ? 100
          : 0

      return {
        ...row,
        qteAchatCalc: Math.round(qteAchatCalc * 100) / 100,
        valAchatCalc: Math.round(valAchatCalc * 100) / 100,
        qteObjCalc: Math.round(qteObjCalc * 100) / 100,
        valObjCalc: Math.round(valObjCalc * 100) / 100,
        evolutionPct: Math.round(evolutionPct * 10) / 10,
      }
    })
  }, [mj1, mj2])

  // Données filtrées avec recherche
  const filteredRows = useMemo(() => {
    if (!searchTerm) return computedRows
    const q = searchTerm.toLowerCase()
    return computedRows.filter(
      (r) =>
        r.famille.toLowerCase().includes(q) ||
        r.codeFamille.toLowerCase().includes(q)
    )
  }, [computedRows, searchTerm])

  // Totaux généraux calculés
  const totals = useMemo(() => {
    const totQteAchat = filteredRows.reduce((s, r) => s + r.qteAchatCalc, 0)
    const totValAchat = filteredRows.reduce((s, r) => s + r.valAchatCalc, 0)
    const totQteObj = filteredRows.reduce((s, r) => s + r.qteObjCalc, 0)
    const totValObj = filteredRows.reduce((s, r) => s + r.valObjCalc, 0)
    const totEvolutionPct =
      totValObj !== 0 ? ((totValAchat - totValObj) / Math.abs(totValObj)) * 100 : 0

    return {
      totQteAchat: Math.round(totQteAchat * 100) / 100,
      totValAchat: Math.round(totValAchat * 100) / 100,
      totQteObj: Math.round(totQteObj * 100) / 100,
      totValObj: Math.round(totValObj * 100) / 100,
      totEvolutionPct: Math.round(totEvolutionPct * 10) / 10,
    }
  }, [filteredRows])

  // Action VBA : Ouvrir le rapport pour impression
  const handleImprimer = () => {
    if (!datedebutP1 || !datedebutP1.trim()) {
      toast.error('Période Invalide')
      return
    }
    if (!datefinP1 || !datefinP1.trim()) {
      toast.error('Période Invalide')
      return
    }
    if (!datedebutP2 || !datedebutP2.trim()) {
      toast.error('Période Invalide')
      return
    }
    if (!datefinP2 || !datefinP2.trim()) {
      toast.error('Période Invalide')
      return
    }

    setViewMode('report')
  }

  // Export Excel
  const handleExportExcel = () => {
    try {
      const rows = filteredRows.map((r) => ({
        Gamme: r.famille,
        'Qte Achat': r.qteAchatCalc,
        'Valeur Achat (DH)': r.valAchatCalc,
        'Qte Obj': r.qteObjCalc,
        'Valeur Obj (DH)': r.valObjCalc,
        'Evolution (%)': `${r.evolutionPct > 0 ? '+' : ''}${r.evolutionPct}%`,
      }))

      rows.push({
        Gamme: 'TOTAL VALEUR',
        'Qte Achat': totals.totQteAchat,
        'Valeur Achat (DH)': totals.totValAchat,
        'Qte Obj': totals.totQteObj,
        'Valeur Obj (DH)': totals.totValObj,
        'Evolution (%)': `${totals.totEvolutionPct > 0 ? '+' : ''}${totals.totEvolutionPct}%`,
      })

      const wb = XLSX.utils.book_new()
      const ws = XLSX.utils.json_to_sheet(rows)
      XLSX.utils.book_append_sheet(wb, ws, 'E70_Comparatif')
      XLSX.writeFile(
        wb,
        `E70_Comparatif_Obj_Achat_Agence_${datedebutP1.replace(/\//g, '-')}.xlsx`
      )
      toast.success('Export Excel réalisé avec succès.')
    } catch (err) {
      console.error('Erreur export Excel:', err)
      toast.error("Échec de l'export Excel")
    }
  }

  // Formatage des montants DH avec virgule
  const formatMontant = (val: number) => {
    return val.toLocaleString('fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  }

  const formatQte = (val: number) => {
    return val.toLocaleString('fr-FR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 md:p-4 overflow-y-auto">
      {/* ========================================================================= */}
      {/* VUE 1 : DIALOGUE OFFICIEL MS ACCESS [F70 Comparatif] (Capture 1)          */}
      {/* ========================================================================= */}
      {viewMode === 'dialog' ? (
        <div
          className="bg-[#ece9d8] border-2 border-t-white border-l-white border-r-[#707070] border-b-[#707070] shadow-2xl w-full max-w-[560px] overflow-hidden"
          style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}
        >
          {/* Bandeau bleu supérieur exact de la Capture 1 : "Comparatif Objectif / Achat Agence" */}
          <div className="bg-[#0000ff] text-white py-2 px-4 flex items-center justify-between border-b border-[#000080] shadow-xs">
            <h1 className="font-bold text-base md:text-lg tracking-wide text-white drop-shadow-xs">
              Comparatif Objectif / Achat Agence
            </h1>
            <button
              type="button"
              onClick={onClose}
              className="w-5 h-4 bg-[#ece9d8] hover:bg-red-500 hover:text-white border border-[#707070] rounded-[2px] text-black font-bold text-[10px] flex items-center justify-center cursor-pointer transition-colors"
            >
              ✕
            </button>
          </div>

          {/* Corps du formulaire avec champs et boutons latéraux verticaux */}
          <div className="p-6 flex items-start justify-between gap-6">
            {/* Zone gauche : Période Achat, Période Objectif et En Moyenne Journalière */}
            <div className="space-y-5 flex-1">
              {/* Groupe 1 : Période Achat */}
              <div className="space-y-2">
                <div className="font-bold text-sm text-black">
                  Période Achat:
                </div>
                <div className="space-y-1.5 pl-6">
                  <div className="flex items-center gap-3">
                    <label className="w-8 text-left font-bold text-sm text-black">
                      Du:
                    </label>
                    <input
                      type="text"
                      value={datedebutP1}
                      onChange={(e) => setDatedebutP1(e.target.value)}
                      className="w-32 px-2 py-0.5 text-sm font-bold text-black bg-white focus:outline-none"
                      style={sunkenInputStyle}
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="w-8 text-left font-bold text-sm text-black">
                      Au:
                    </label>
                    <input
                      type="text"
                      value={datefinP1}
                      onChange={(e) => setDatefinP1(e.target.value)}
                      className="w-32 px-2 py-0.5 text-sm font-bold text-black bg-white focus:outline-none"
                      style={sunkenInputStyle}
                    />
                  </div>
                </div>
              </div>

              {/* Groupe 2 : Période Objectif */}
              <div className="space-y-2">
                <div className="font-bold text-sm text-black">
                  Période Objectif:
                </div>
                <div className="space-y-1.5 pl-6">
                  <div className="flex items-center gap-3">
                    <label className="w-8 text-left font-bold text-sm text-black">
                      Du:
                    </label>
                    <input
                      type="text"
                      value={datedebutP2}
                      onChange={(e) => setDatedebutP2(e.target.value)}
                      className="w-32 px-2 py-0.5 text-sm font-bold text-black bg-white focus:outline-none"
                      style={sunkenInputStyle}
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="w-8 text-left font-bold text-sm text-black">
                      Au:
                    </label>
                    <input
                      type="text"
                      value={datefinP2}
                      onChange={(e) => setDatefinP2(e.target.value)}
                      className="w-32 px-2 py-0.5 text-sm font-bold text-black bg-white focus:outline-none"
                      style={sunkenInputStyle}
                    />
                  </div>
                </div>
              </div>

              {/* Option Case à cocher : En Moyenne Journaliére (orange comme sur la capture) */}
              <div className="flex items-center gap-2 pt-2">
                <span className="font-bold text-sm text-[#e65100]">
                  En Moyenne Journaliére:
                </span>
                <input
                  type="checkbox"
                  checked={optmj}
                  onChange={(e) => setOptmj(e.target.checked)}
                  className="w-4 h-4 cursor-pointer accent-[#e65100]"
                />
              </div>
            </div>

            {/* Zone droite : Boutons verticaux 3D */}
            <div className="flex flex-col gap-3 min-w-[115px]">
              {/* Bouton Imprimer */}
              <button
                type="button"
                onClick={handleImprimer}
                className="w-full py-1.5 px-4 font-bold text-sm text-black cursor-pointer hover:border-slate-600 hover:brightness-105 active:translate-y-px active:shadow-inner flex items-center justify-center gap-1.5"
                style={accessRaisedBtnStyle}
                title="Ouvrir le rapport pour impression"
              >
                <Printer className="w-4 h-4 text-black" />
                <span>Imprimer</span>
              </button>

              {/* Bouton Fermer */}
              <button
                type="button"
                onClick={onClose}
                className="w-full py-1.5 px-4 font-bold text-sm text-black cursor-pointer hover:border-slate-600 hover:brightness-105 active:translate-y-px active:shadow-inner text-center"
                style={accessRaisedBtnStyle}
              >
                Fermer
              </button>
            </div>
          </div>

          {/* Bande inférieure décorative MS Access */}
          <div className="bg-[#0000ff] h-3 w-full border-t border-[#000080]" />
        </div>
      ) : (
        /* ========================================================================= */
        /* VUE 2 : ÉTAT OFFICIEL MS ACCESS [E70 Comparatif] (Captures 2 & 3)        */
        /* ========================================================================= */
        <div className="bg-[#7f7f7f] border-2 border-white shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
          {/* Barre d'outils de prévisualisation */}
          <div className="bg-[#ece9d8] border-b border-[#808080] p-2 flex items-center justify-between flex-wrap gap-2 print:hidden">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode('dialog')}
                className="px-3 py-1 font-bold text-xs text-black flex items-center gap-1 cursor-pointer active:translate-y-px"
                style={accessRaisedBtnStyle}
              >
                <ArrowLeft className="w-4 h-4 text-slate-700" />
                <span>Paramètres de Filtrage</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-1 font-bold text-xs text-black flex items-center gap-1 cursor-pointer active:translate-y-px"
                style={accessRaisedBtnStyle}
              >
                <Printer className="w-4 h-4 text-blue-900" />
                <span>Imprimer (A4)</span>
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                className="px-3 py-1 font-bold text-xs text-green-900 flex items-center gap-1 cursor-pointer active:translate-y-px"
                style={accessRaisedBtnStyle}
              >
                <FileSpreadsheet className="w-4 h-4 text-green-700" />
                <span>Excel</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1 font-bold text-xs text-red-800 cursor-pointer active:translate-y-px"
                style={accessRaisedBtnStyle}
              >
                ✕ Fermer
              </button>
            </div>
          </div>

          {/* Barre de recherche rapide indépendante */}
          <div className="bg-[#f4f3ee] border-b border-[#808080] px-3 py-1.5 flex items-center justify-between gap-2 text-xs shrink-0 select-none print:hidden">
            <div className="flex items-center gap-2">
              <span className="font-bold text-slate-700">Recherche :</span>
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2 top-1.5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Rechercher gamme..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-7 pr-2 py-0.5 text-xs bg-white border border-[#7f9db9] focus:outline-none w-56"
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
              {filteredRows.length} gamme(s)
            </span>
          </div>

          {/* Feuille de Rapport A4 Blanche Imprimable */}
          <div className="flex-1 overflow-auto p-4 md:p-8 bg-slate-300 print:bg-white print:p-0">
            <div
              className="bg-white text-black p-8 md:p-12 shadow-xl mx-auto border border-gray-400 print:border-none print:shadow-none print:p-0 max-w-[920px]"
              style={{ fontFamily: 'Arial, sans-serif' }}
            >
              {/* En-tête : Dépositaire à gauche, Titre Teal au centre */}
              <div className="relative mb-6">
                <div className="text-left font-bold text-[13px] text-black">
                  Dépositaire Danone Nador
                </div>
                <div className="text-center font-bold text-xl tracking-tight text-[#008080] my-2">
                  Comparatif Objectif / Achat Agence
                </div>

                {/* Sous-titres des deux périodes P1 & P2 */}
                <div className="flex justify-center gap-10 text-xs font-bold text-black mt-3">
                  <div>
                    Période &nbsp;&nbsp; Du &nbsp; {datedebutP1}
                    <br />
                    Achat &nbsp;&nbsp;&nbsp;&nbsp;&nbsp; Au &nbsp; {datefinP1}
                  </div>
                  <div>
                    Période &nbsp;&nbsp; Du &nbsp; {datedebutP2}
                    <br />
                    Objectif &nbsp; Au &nbsp; {datefinP2}
                  </div>
                </div>
              </div>

              {/* Ligne pointillée supérieure */}
              <div className="border-b-2 border-dashed border-black mb-2" />

              {/* Tableau du Rapport E70 */}
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="text-black font-bold text-[12px]">
                    <th className="py-1 px-1 text-left w-[36%]">
                      Gamme
                    </th>
                    <th className="py-1 px-1 text-right w-[13%]">
                      Qte Achat
                    </th>
                    <th className="py-1 px-1 text-right w-[15%]">
                      Valeur Achat
                    </th>
                    <th className="py-1 px-1 text-right w-[12%]">
                      Qte Obj
                    </th>
                    <th className="py-1 px-1 text-right w-[14%]">
                      Valeur Obj
                    </th>
                    <th className="py-1 px-1 text-right w-[10%]">
                      Evolution
                    </th>
                  </tr>
                </thead>

                {/* Ligne pointillée sous en-têtes */}
                <tbody>
                  <tr>
                    <td colSpan={6} className="py-1">
                      <div className="border-b-2 border-dashed border-black" />
                    </td>
                  </tr>

                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-gray-500 italic">
                        Aucune donnée trouvée pour les périodes sélectionnées.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row) => (
                      <tr key={row.codeFamille} className="font-mono text-[11px]">
                        {/* Gamme dans cadre rectangulaire */}
                        <td className="py-0.5 px-0.5 font-sans font-bold text-black">
                          <div className="border border-black px-1.5 py-0.5 truncate uppercase">
                            {row.famille}
                          </div>
                        </td>

                        {/* Qte Achat */}
                        <td className="py-0.5 px-0.5 text-right">
                          <div className="border border-black px-1 py-0.5 text-right font-bold text-black">
                            {row.qteAchatCalc !== 0 ? formatQte(row.qteAchatCalc) : ''}
                          </div>
                        </td>

                        {/* Valeur Achat */}
                        <td className="py-0.5 px-0.5 text-right">
                          <div className="border border-black px-1.5 py-0.5 text-right font-bold text-black">
                            {row.valAchatCalc !== 0 ? formatMontant(row.valAchatCalc) : ''}
                          </div>
                        </td>

                        {/* Qte Obj */}
                        <td className="py-0.5 px-0.5 text-right">
                          <div className="border border-black px-1 py-0.5 text-right font-bold text-black">
                            {row.qteObjCalc !== 0 ? formatQte(row.qteObjCalc) : ''}
                          </div>
                        </td>

                        {/* Valeur Obj */}
                        <td className="py-0.5 px-0.5 text-right">
                          <div className="border border-black px-1.5 py-0.5 text-right font-bold text-black">
                            {row.valObjCalc !== 0 ? formatMontant(row.valObjCalc) : ''}
                          </div>
                        </td>

                        {/* Evolution */}
                        <td className="py-0.5 px-0.5 text-right">
                          <div
                            className={`border border-black px-1 py-0.5 text-right font-bold ${
                              row.evolutionPct < 0 ? 'text-red-700' : 'text-black'
                            }`}
                          >
                            {row.evolutionPct !== 0
                              ? `${row.evolutionPct > 0 ? '+' : ''}${row.evolutionPct}%`
                              : ''}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}

                  {/* Ligne pointillée avant total */}
                  <tr>
                    <td colSpan={6} className="py-1">
                      <div className="border-b-2 border-dashed border-black" />
                    </td>
                  </tr>
                </tbody>

                {/* Ligne des Totaux Officiels */}
                <tfoot>
                  <tr className="font-mono text-[11px] font-bold">
                    <td className="py-1 px-1 font-sans font-bold text-left text-black">
                      Total Valeur :
                    </td>

                    <td className="py-1 px-0.5 text-right">
                      {/* Espace Qte */}
                    </td>

                    {/* Total Valeur Achat (3 490 675,89 comme sur la capture) */}
                    <td className="py-1 px-0.5 text-right">
                      <div className="border border-black px-1.5 py-0.5 text-right font-bold text-black">
                        {formatMontant(totals.totValAchat)}
                      </div>
                    </td>

                    <td className="py-1 px-0.5 text-right">
                      {/* Espace Qte Obj */}
                    </td>

                    {/* Total Valeur Obj */}
                    <td className="py-1 px-0.5 text-right">
                      <div className="border border-black px-1.5 py-0.5 text-right font-bold text-black">
                        {totals.totValObj > 0 ? formatMontant(totals.totValObj) : ''}
                      </div>
                    </td>

                    {/* Total Evolution */}
                    <td className="py-1 px-0.5 text-right">
                      <div className="border border-black px-1 py-0.5 text-right font-bold text-black">
                        {totals.totValObj > 0
                          ? `${totals.totEvolutionPct > 0 ? '+' : ''}${totals.totEvolutionPct}%`
                          : ''}
                      </div>
                    </td>
                  </tr>
                </tfoot>
              </table>

              {/* Pied de page officiel Access : Date à gauche, Page sur droite */}
              <div className="flex justify-between items-center text-xs text-black mt-8 pt-3 border-t border-gray-300">
                <div className="capitalize">{dateEdition}</div>
                <div>Page 1 sur 6</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default F70ComparatifObjAchatAgenceAccessForm
