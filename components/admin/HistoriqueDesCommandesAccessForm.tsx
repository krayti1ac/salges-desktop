'use client'

import React, { useState, useMemo } from 'react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import {
  Calendar,
  ExternalLink,
  Printer,
  FileSpreadsheet,
  ChevronDown,
  FileText,
  Truck,
  RotateCcw,
} from 'lucide-react'

export interface HistoriqueCommandeRow {
  nCommande: string
  tournee: string
  codeChauffeur: string
  nomChauffeur: string
  dateCommande: string // DD/MM/YYYY
  typeTrn: 'N' | 'G' | 'S'
  valVentePV: number
  chargementPVN: number
}

// Données réelles extraites fidèlement de la capture d'écran MS Access pour la date 08/11/2026
export const SEED_HISTORIQUE_COMMANDES_08_11_2026: HistoriqueCommandeRow[] = [
  {
    nCommande: '26/0180960',
    tournee: 'NADOR MATAR',
    codeChauffeur: '309',
    nomChauffeur: '309:FATH ABDELKADER',
    dateCommande: '08/11/2026',
    typeTrn: 'N',
    valVentePV: 33404.53,
    chargementPVN: 33916.56,
  },
  {
    nCommande: '26/0180961',
    tournee: 'SELOUAN PER +TOURIRT',
    codeChauffeur: '198',
    nomChauffeur: '198:BERKANI ISSAM',
    dateCommande: '08/11/2026',
    typeTrn: 'N',
    valVentePV: 30590.35,
    chargementPVN: 31290.38,
  },
  {
    nCommande: '26/0180962',
    tournee: 'AIN ZOURA',
    codeChauffeur: '115',
    nomChauffeur: '115:ZIDAN MOHAMED',
    dateCommande: '08/11/2026',
    typeTrn: 'N',
    valVentePV: 36256.32,
    chargementPVN: 37256.33,
  },
  {
    nCommande: '26/0180963',
    tournee: 'AROUIT CENTRE',
    codeChauffeur: '174',
    nomChauffeur: '174:MOUTIA MOHAMED',
    dateCommande: '08/11/2026',
    typeTrn: 'N',
    valVentePV: 44571.01,
    chargementPVN: 45677.03,
  },
  {
    nCommande: '26/0180964',
    tournee: 'NADOR CENTRE 1 ABD',
    codeChauffeur: '027',
    nomChauffeur: '027:ABDELAILAH BOUKAT',
    dateCommande: '08/11/2026',
    typeTrn: 'N',
    valVentePV: 31655.79,
    chargementPVN: 32131.80,
  },
  {
    nCommande: '26/0180965',
    tournee: 'SELOUAN CENTRE',
    codeChauffeur: '041',
    nomChauffeur: '041:KAMAL FAYAD',
    dateCommande: '08/11/2026',
    typeTrn: 'N',
    valVentePV: 44074.54,
    chargementPVN: 45170.52,
  },
  {
    nCommande: '26/0180966',
    tournee: 'ROUTE 3 BENTAIB',
    codeChauffeur: '105',
    nomChauffeur: '105:SAID KENCHOUR',
    dateCommande: '08/11/2026',
    typeTrn: 'N',
    valVentePV: 41587.58,
    chargementPVN: 42417.58,
  },
  {
    nCommande: '26/0180967',
    tournee: 'ROUTE 1 DRIOUCH',
    codeChauffeur: '110',
    nomChauffeur: '110:KHERCHI MOHAMED',
    dateCommande: '08/11/2026',
    typeTrn: 'N',
    valVentePV: 39236.96,
    chargementPVN: 40155.00,
  },
  {
    nCommande: '26/0180968',
    tournee: 'NADOR ICHOMAY',
    codeChauffeur: '262',
    nomChauffeur: '262:ALI IDAHRI',
    dateCommande: '08/11/2026',
    typeTrn: 'N',
    valVentePV: 32749.90,
    chargementPVN: 33467.91,
  },
  {
    nCommande: '26/0180969',
    tournee: 'NADOR CENTRE 2 ISM',
    codeChauffeur: '082',
    nomChauffeur: '082:ISSAM DAFOUNE',
    dateCommande: '08/11/2026',
    typeTrn: 'N',
    valVentePV: 38392.76,
    chargementPVN: 39410.79,
  },
  {
    nCommande: '26/0180970',
    tournee: 'IGONAF& Teraka3 Per & Im',
    codeChauffeur: '256',
    nomChauffeur: '256:MOHAMED AMINE AGH',
    dateCommande: '08/11/2026',
    typeTrn: 'N',
    valVentePV: 24034.22,
    chargementPVN: 24368.24,
  },
  {
    nCommande: '26/0180971',
    tournee: 'TIZTOUTINE /AROUIT PER',
    codeChauffeur: '267',
    nomChauffeur: '267:AGHDOUBE MOHAME',
    dateCommande: '08/11/2026',
    typeTrn: 'N',
    valVentePV: 37459.56,
    chargementPVN: 38197.60,
  },
  {
    nCommande: '26/0180972',
    tournee: 'HASSI-BERKANE',
    codeChauffeur: '117',
    nomChauffeur: '117:DEHBI MOHAMED',
    dateCommande: '08/11/2026',
    typeTrn: 'N',
    valVentePV: 30728.63,
    chargementPVN: 31176.64,
  },
  {
    nCommande: '26/0180973',
    tournee: 'ROUTE 2 MIDAR / TAFARS',
    codeChauffeur: '282',
    nomChauffeur: '282:MOHAMED ACHTATOU',
    dateCommande: '08/11/2026',
    typeTrn: 'N',
    valVentePV: 34383.49,
    chargementPVN: 34899.48,
  },
  {
    nCommande: '26/0180976',
    tournee: 'SORTIES',
    codeChauffeur: 'Route Sortie',
    nomChauffeur: 'Route Sortie',
    dateCommande: '08/11/2026',
    typeTrn: 'N',
    valVentePV: 52.80,
    chargementPVN: 52.80,
  },
]

export const SEED_HISTORIQUE_COMMANDES_07_11_2026: HistoriqueCommandeRow[] = [
  {
    nCommande: '26/0180931',
    tournee: 'AROUIT CENTRE',
    codeChauffeur: '174',
    nomChauffeur: '174:MOUTIA MOHAMED',
    dateCommande: '07/11/2026',
    typeTrn: 'N',
    valVentePV: 45843.72,
    chargementPVN: 47046.71,
  },
  {
    nCommande: '26/0180959',
    tournee: 'ROUTE 4 KASSITA / AKNOUL',
    codeChauffeur: '105',
    nomChauffeur: '105:SAID KENCHOUR',
    dateCommande: '07/11/2026',
    typeTrn: 'N',
    valVentePV: 6996.30,
    chargementPVN: 7180.50,
  },
]

export const ALL_SEED_HISTORIQUE: HistoriqueCommandeRow[] = [
  ...SEED_HISTORIQUE_COMMANDES_08_11_2026,
  ...SEED_HISTORIQUE_COMMANDES_07_11_2026,
]

// Liste des dates disponibles pour le paramètre Modifiable76
export const DISPONIBLES_DATES = ['08/11/2026', '07/11/2026', '06/11/2026']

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

function formatAmountDH(val: number): string {
  const rounded = Math.round(val * 100) / 100
  const parts = rounded.toFixed(2).split('.')
  const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  return `${integerPart},${parts[1]}`
}

interface HistoriqueDesCommandesAccessFormProps {
  initialDate?: string
  onClose?: () => void
  onOpenCommande?: (nCommande: string) => void
  onOpenRendus?: (nCommande: string) => void
}

export function HistoriqueDesCommandesAccessForm({
  initialDate = '08/11/2026',
  onClose,
  onOpenCommande,
  onOpenRendus,
}: HistoriqueDesCommandesAccessFormProps) {
  // Paramètre [Formulaires]![historique des commande]![Modifiable76] DateTime
  const [selectedDate, setSelectedDate] = useState<string>(initialDate)
  const [selectedNCommande, setSelectedNCommande] = useState<string>('26/0180960')
  
  // Filtrage selon la requête SQL MS Access :
  // WHERE ((([R05 Tournées Par Code].TypeTrn)="N"))
  // HAVING ((([T15 Commandes Entetes].Datecommande)=[Formulaires]![historique des commande]![Modifiable76]
  //    And ([T15 Commandes Entetes].Datecommande)>=Date()-30))
  // ORDER BY [T15 Commandes Entetes].NCommande;
  const filteredRecords = useMemo(() => {
    return ALL_SEED_HISTORIQUE.filter((r) => r.typeTrn === 'N' && r.dateCommande === selectedDate).sort((a, b) =>
      a.nCommande.localeCompare(b.nCommande)
    )
  }, [selectedDate])

  // Sommes Totales : Sum([QteTotal]*[PrixUnitaireC])-Sum(nz([VTotRend])) et Sum(nz([QteTotal])*[PrixUnitaireNormal])
  const totalValVentePV = useMemo(() => {
    return filteredRecords.reduce((acc, r) => acc + (r.valVentePV || 0), 0)
  }, [filteredRecords])

  const totalChargementPVN = useMemo(() => {
    return filteredRecords.reduce((acc, r) => acc + (r.chargementPVN || 0), 0)
  }, [filteredRecords])

  // Exportation vers Excel fidèle aux colonnes SQL
  const handleExportExcel = () => {
    try {
      const data = filteredRecords.map((r) => ({
        NCommande: r.nCommande,
        Agence: r.tournee,
        CodeVendeur: r.codeChauffeur,
        Vendeur: r.nomChauffeur,
        Datecommande: r.dateCommande,
        TypeTrn: r.typeTrn,
        ValVentePV: r.valVentePV,
        ChargementPVN: r.chargementPVN,
      }))

      const ws = XLSX.utils.json_to_sheet(data)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Historique Commandes')
      XLSX.writeFile(wb, `Historique_Commandes_${selectedDate.replace(/\//g, '-')}.xlsx`)
      toast.success(`Export Excel réussi pour la date du ${selectedDate} !`)
    } catch {
      toast.error("Erreur lors de l'export Excel")
    }
  }

  // Impression de l'état
  const handlePrint = () => {
    window.print()
  }

  return (
    <div className="flex flex-col flex-1 bg-[#ece9d8] select-none text-black font-sans w-full lg:min-w-[780px] p-1.5 sm:p-2 space-y-2">
      {/* Barre d'outils supérieure utilitaire */}
      <div className="bg-[#d4d0c8] border border-[#808080] px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 shadow-xs">
        <div className="flex items-center gap-3">
          <span className="font-bold text-xs text-[#000080] flex items-center gap-1.5">
            <Truck className="w-4 h-4 text-[#000080]" />
            Historique des Commandes &amp; Chargements
          </span>
          <span className="text-[11px] text-slate-700 bg-white px-2 py-0.5 border border-[#808080] font-mono">
            {filteredRecords.length} agence(s) trouvée(s)
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          {onOpenCommande && (
            <button
              type="button"
              onClick={() => onOpenCommande(selectedNCommande)}
              className="px-2.5 py-1 text-[11px] font-bold text-black flex items-center gap-1 cursor-pointer active:translate-y-px"
              style={accessRaisedBtnStyle}
              title="Ouvrir le Bon de Chargement"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#000080]" />
              Ouvrir Bon
            </button>
          )}

          {onOpenRendus && (
            <button
              type="button"
              onClick={() => onOpenRendus(selectedNCommande)}
              className="px-2.5 py-1 text-[11px] font-bold text-[#000080] flex items-center gap-1 cursor-pointer active:translate-y-px"
              style={accessRaisedBtnStyle}
              title="Ouvrir Rendus et Facturation"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#000080]" />
              Rendus
            </button>
          )}

          <button
            type="button"
            onClick={handleExportExcel}
            className="px-2.5 py-1 text-[11px] font-bold text-[#006400] flex items-center gap-1 cursor-pointer active:translate-y-px"
            style={accessRaisedBtnStyle}
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            Excel
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="px-2.5 py-1 text-[11px] font-bold text-black flex items-center gap-1 cursor-pointer active:translate-y-px"
            style={accessRaisedBtnStyle}
          >
            <Printer className="w-3.5 h-3.5 text-slate-700" />
            Imprimer
          </button>

          </div>
      </div>

      {/* Cadre principal reproduisant exactement la capture d'écran MS Access */}
      <div className="bg-[#ece9d8] border-2 border-t-white border-l-white border-r-[#707070] border-b-[#707070] shadow-md p-4 flex flex-col flex-1">
        {/* ========================================================================= */}
        {/* EN-TÊTE DU FORMULAIRE : DATE + Modifiable76 (Combobox Date)               */}
        {/* ========================================================================= */}
        <div className="flex items-center justify-center mb-3">
          <div className="flex items-center">
            {/* Boîte DATE */}
            <div
              className="w-36 h-7 flex items-center justify-center font-bold text-xs text-black border border-t-[#7f9db9] border-l-[#7f9db9] border-r-white border-b-white bg-[#ece9d8]"
              style={{ letterSpacing: '0.05em' }}
            >
              DATE
            </div>

            {/* Combobox Modifiable76 */}
            <div className="relative flex items-center">
              <select
                value={selectedDate}
                onChange={(e) => {
                  setSelectedDate(e.target.value)
                  toast.info(`Filtrage des commandes pour la date du : ${e.target.value}`)
                }}
                className="w-64 h-7 pl-4 pr-7 bg-white text-black font-bold text-sm outline-none appearance-none cursor-pointer"
                style={accessSunkenBoxStyle}
              >
                {DISPONIBLES_DATES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <div className="absolute right-0 top-0 bottom-0 w-6 flex items-center justify-center pointer-events-none bg-[#ece9d8] border-l border-[#7f9db9]">
                <ChevronDown className="w-4 h-4 text-black" />
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* SOUS-FORMULAIRE CONTINU : COLONNES NCom, Tournee, Chauffeur, Ventes PV... */}
        {/* ========================================================================= */}
        <div className="bg-white border border-[#7f9db9] flex-1 flex flex-col overflow-x-auto min-h-[380px]">
          {/* En-têtes de colonnes exacts de la capture d'écran */}
          <div className="flex items-center border-b border-[#000000] text-xs font-normal text-black bg-[#ffffff] h-7 px-1">
            <div className="w-28 pl-2 shrink-0">NCom</div>
            <div className="w-64 pl-2 shrink-0">Agence:</div>
            <div className="w-64 pl-2 shrink-0">Vendeur:</div>
            <div className="w-36 pr-2 text-right shrink-0">Ventes PV</div>
            <div className="w-44 pr-2 text-right shrink-0">Chargement prix normal</div>
          </div>

          {/* Lignes continues des commandes (15 tournées) */}
          <div className="flex-1 overflow-y-auto divide-y divide-[#d4d0c8]">
            {filteredRecords.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 font-bold">
                Aucune commande enregistrée pour la date du {selectedDate}.
              </div>
            ) : (
              filteredRecords.map((row, idx) => {
                const isSelected = row.nCommande === selectedNCommande

                return (
                  <div
                    key={`${row.nCommande}-${idx}`}
                    onClick={() => setSelectedNCommande(row.nCommande)}
                    onDoubleClick={() => {
                      if (onOpenCommande) onOpenCommande(row.nCommande)
                      else if (onOpenRendus) onOpenRendus(row.nCommande)
                    }}
                    className={`flex items-center h-6 text-xs text-black cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#ffffcc]' : 'hover:bg-[#f5f5f5]'
                    }`}
                  >
                    {/* Colonne NCom (avec cellule noire et texte blanc pour la sélection comme sur la capture) */}
                    <div className="w-28 pl-1 pr-1 shrink-0 flex items-center">
                      <div
                        className={`w-full px-1.5 py-0.5 text-xs font-mono font-medium truncate ${
                          isSelected ? 'bg-black text-white font-bold' : 'text-black'
                        }`}
                      >
                        {row.nCommande}
                      </div>
                    </div>

                    {/* Colonne Tournee: (présentée sous forme de Combobox avec flèche déroulante) */}
                    <div className="w-64 pl-1 pr-1 shrink-0">
                      <div className="flex items-center h-5 border border-[#7f9db9] bg-white px-1 justify-between">
                        <span className="text-[11px] font-bold text-black truncate">{row.tournee}</span>
                        <ChevronDown className="w-3 h-3 text-[#707070] shrink-0" />
                      </div>
                    </div>

                    {/* Colonne Chauffeur: (présentée sous forme de Combobox avec flèche déroulante) */}
                    <div className="w-64 pl-1 pr-1 shrink-0">
                      <div className="flex items-center h-5 border border-[#7f9db9] bg-white px-1 justify-between">
                        <span className="text-[11px] font-bold text-black truncate">{row.nomChauffeur}</span>
                        <ChevronDown className="w-3 h-3 text-[#707070] shrink-0" />
                      </div>
                    </div>

                    {/* Colonne Ventes PV (aligné à droite) */}
                    <div className="w-36 pr-2 text-right font-mono font-bold text-[12px] text-black shrink-0">
                      {formatAmountDH(row.valVentePV)}
                    </div>

                    {/* Colonne Chargement prix normal (aligné à droite) */}
                    <div className="w-44 pr-2 text-right font-mono font-bold text-[12px] text-black shrink-0">
                      {formatAmountDH(row.chargementPVN)}
                    </div>
                  </div>
                )
              })
            )}
          </div>

          {/* ========================================================================= */}
          {/* LIGNE DE TOTAUX DU BAS (499 178,43 et 509 588,65 exactement comme capture) */}
          {/* ========================================================================= */}
          <div className="border-t-2 border-[#000000] bg-[#ffffff] h-10 flex items-center px-1">
            <div className="w-28 shrink-0" />
            <div className="w-64 shrink-0" />
            <div className="w-64 shrink-0" />

            {/* Total Ventes PV */}
            <div className="w-36 pr-1 shrink-0">
              <div
                className="w-full h-6 px-1.5 flex items-center justify-end font-mono font-bold text-xs text-black"
                style={accessSunkenBoxStyle}
                title="Somme Totale Ventes PV = Sum([QteTotal]*[PrixUnitaireC]) - Sum(nz([VTotRend]))"
              >
                {formatAmountDH(totalValVentePV)}
              </div>
            </div>

            {/* Total Chargement prix normal */}
            <div className="w-44 pr-1 shrink-0">
              <div
                className="w-full h-6 px-1.5 flex items-center justify-end font-mono font-bold text-xs text-black"
                style={accessSunkenBoxStyle}
                title="Somme Totale Chargement prix normal = Sum(nz([QteTotal])*[PrixUnitaireNormal])"
              >
                {formatAmountDH(totalChargementPVN)}
              </div>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* PIED DU FORMULAIRE : BOUTON FERMER                                       */}
        {/* ========================================================================= */}
        <div className="mt-3 flex justify-center">
          <button
            type="button"
            onClick={() => {
              if (onClose) onClose()
              else toast.info("Fermeture de l'historique des commandes")
            }}
            className="w-28 h-7 text-xs font-bold text-black flex items-center justify-center cursor-pointer select-none"
            style={accessRaisedBtnStyle}
          >
            Fermer
          </button>
        </div>
      </div>

          </div>
  )
}
