'use client'
import { useLiveAgencies } from '@/lib/use-live-master-data'

import React, { useState, useMemo } from 'react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import {
  Printer,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  CheckCircle2,
  Table,
  Layers,
} from 'lucide-react'
import {
  T01_ARTICLES_COMMANDE_CATALOG,
  T15CommandeEntete,
} from '@/lib/msAccessCommandesTourneesEngine'
import { SEED_HISTORIQUE_COMMANDES_08_11_2026 } from './HistoriqueDesCommandesAccessForm'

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

interface F15FeuilleDeChargementDialogProps {
  initialDate?: string
  bonsList?: T15CommandeEntete[]
  onClose?: () => void
}

// Liste des tournées réelles du 08/11/2026 (excluant 999998 et 999999 selon le WHERE SQL)
const DEFAULT_TOURNEES_COLUMNS = [
  'NADOR MATAR',
  'SELOUAN PER',
  'AIN ZOURA',
  'AROUIT CENTRE',
  'NADOR CENTRE 1',
  'SELOUAN CENTRE',
  'ROUTE 3 BENTAIB',
  'ROUTE 1 DRIOUCH',
  'NADOR ICHOMAY',
  'NADOR CENTRE 2',
  'IGONAF& Teraka3',
  'TIZTOUTINE',
  'HASSI-BERKANE',
  'ROUTE 2 MIDAR',
]

// Simulation déterministe et réaliste des quantités chargées par article et par tournée (en Caisses/Packs)
function getSampleQteForMatrix(codeArticle: string, tourneeIndex: number, ord: number): number {
  if (ord > 35) return (ord + tourneeIndex) % 7 === 0 ? 1 : 0
  if (codeArticle === 'C103') return 15 + ((tourneeIndex * 3) % 25) // Lait frais LP Salim
  if (codeArticle === 'C118') return 80 + ((tourneeIndex * 15) % 150) // Lait UHT
  if (codeArticle === 'C119') return 40 + ((tourneeIndex * 10) % 70) // Lait UHT 1/2L
  if (codeArticle === 'C200') return 12 + ((tourneeIndex * 2) % 20) // Jamila
  if (codeArticle === 'C340') return 8 + ((tourneeIndex * 2) % 15) // Danone Assil
  if (codeArticle === 'C122') return 4 + (tourneeIndex % 4) // Danone à boire
  if (codeArticle === 'C146') return 6 + (tourneeIndex % 8) // Assiri
  if (codeArticle === 'C801') return 2 + (tourneeIndex % 3) // Raibi
  if (codeArticle === 'C500') return 1 + (tourneeIndex % 2) // Beurre
  return (ord * 3 + tourneeIndex * 2) % 6 === 0 ? 1 + (tourneeIndex % 5) : 0
}

export function F15FeuilleDeChargementDialog({
  initialDate = '08/11/2026',
  bonsList = [],
  onClose,
}: F15FeuilleDeChargementDialogProps) {
  const { salesTournees } = useLiveAgencies()
  const activeTourneesColumns = useMemo(() => {
    if (salesTournees && salesTournees.length > 0) {
      return salesTournees.map((a) => a.nom)
    }
    return DEFAULT_TOURNEES_COLUMNS
  }, [salesTournees])
  // Paramètre [Formulaires]![F15 Feuille de Chargement]![Datedebut] DateTime
  const [dateDebut, setDateDebut] = useState<string>(initialDate)
  // Option : 'global' | 'details_tournees'
  const [selectedOption, setSelectedOption] = useState<'global' | 'details_tournees'>('details_tournees')
  const [showPreview, setShowPreview] = useState<boolean>(true)
  
  // Construction de la Matrice CROSSTAB (TRANSFORM ... PIVOT [T05 Tournées].Tournee)
  const matrixData = useMemo(() => {
    return T01_ARTICLES_COMMANDE_CATALOG.filter((art) => !art.codeSusp && art.affichcmd).map((art, artIdx) => {
      const tourneeValues: Record<string, number> = {}
      let rowTotal = 0

      activeTourneesColumns.forEach((tName, tIdx) => {
        // Quantité commandée en emballage (Caisses / Packs)
        const qte = getSampleQteForMatrix(art.codeArticle, tIdx, art.ord || artIdx + 1)
        tourneeValues[tName] = qte
        rowTotal += qte
      })

      return {
        ord: art.ord,
        codeArticle: art.codeArticle,
        article: art.article,
        codeEmballage: art.codeEmballage,
        uniteEmballage: art.uniteEmballage,
        prixUnitaire: art.prixUnitaire,
        tourneeValues,
        total: rowTotal,
        totalUnites: rowTotal * art.uniteEmballage,
        totalMontantPVN: rowTotal * art.uniteEmballage * art.prixUnitaire,
      }
    }).filter((r) => r.total > 0)
  }, [])

  // Totaux par colonne pour la Matrice CROSSTAB
  const columnTotals = useMemo(() => {
    const totals: Record<string, number> = {}
    activeTourneesColumns.forEach((tName) => {
      totals[tName] = matrixData.reduce((sum, r) => sum + (r.tourneeValues[tName] || 0), 0)
    })
    const grandTotal = matrixData.reduce((sum, r) => sum + r.total, 0)
    const grandTotalUnites = matrixData.reduce((sum, r) => sum + r.totalUnites, 0)
    const grandTotalMontant = matrixData.reduce((sum, r) => sum + r.totalMontantPVN, 0)
    return { tourneeTotals: totals, grandTotal, grandTotalUnites, grandTotalMontant }
  }, [matrixData])

  // Données pour l'option "Global" (État Récapitulatif Global de Préparation Magasin)
  const globalSummaryData = useMemo(() => {
    return matrixData.map((r) => ({
      ord: r.ord,
      codeArticle: r.codeArticle,
      article: r.article,
      emballage: r.codeEmballage,
      colisage: r.uniteEmballage,
      qteColis: r.total,
      qteUnites: r.totalUnites,
      prixVente: r.prixUnitaire,
      montantTotal: r.totalMontantPVN,
    }))
  }, [matrixData])

  // Exportation vers Excel
  const handleExportExcel = () => {
    try {
      if (selectedOption === 'details_tournees') {
        const rows = matrixData.map((r) => {
          const rowObj: any = {
            ord: r.ord,
            CodeArticle: r.codeArticle,
            Article: r.article,
          }
          activeTourneesColumns.forEach((t) => {
            rowObj[t] = r.tourneeValues[t] || 0
          })
          rowObj['Total'] = r.total
          return rowObj
        })
        const ws = XLSX.utils.json_to_sheet(rows)
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, 'Matrice_Chargement_Pivot')
        XLSX.writeFile(wb, `Feuille_Chargement_Matrice_${dateDebut.replace(/\//g, '-')}.xlsx`)
      } else {
        const ws = XLSX.utils.json_to_sheet(globalSummaryData)
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, 'Chargement_Global')
        XLSX.writeFile(wb, `Feuille_Chargement_Global_${dateDebut.replace(/\//g, '-')}.xlsx`)
      }
      toast.success('Export Excel réussi avec succès !')
    } catch {
      toast.error("Erreur lors de l'export Excel")
    }
  }

  const handlePrint = () => {
    window.print()
  }

  return (
    <div className="flex flex-col flex-1 bg-[#ece9d8] select-none text-black font-sans w-full lg:min-w-[850px] p-1.5 sm:p-2 space-y-2">
      {/* ========================================================================= */}
      {/* BOÎTE DE DIALOGUE : "Edition Feuille de chargement" (EXACTEMENT COMME CAPTURE) */}
      {/* ========================================================================= */}
      <div className="bg-[#ece9d8] border-2 border-t-white border-l-white border-r-[#707070] border-b-[#707070] shadow-md max-w-[620px] mx-auto w-full overflow-hidden">
        {/* Bandeau supérieur bleu MS Access : "Edition Feuille de chargement" */}
        <div className="bg-[#0000ff] text-white px-3 py-1 flex items-center justify-between border-b border-[#000080]">
          <span className="font-bold text-[15px] tracking-wide" style={{ fontFamily: 'Arial, sans-serif' }}>
            Edition Feuille de chargement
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

        {/* Corps du formulaire avec les contrôles exacts de la capture */}
        <div className="p-5 flex items-start justify-between gap-6">
          {/* Colonne Gauche : Date & Cadre Option */}
          <div className="space-y-4 flex-1">
            {/* Ligne Date : [Datedebut] */}
            <div className="flex items-center gap-3">
              <label className="w-16 text-right font-bold text-xs" style={{ color: '#800000' }}>
                Date :
              </label>
              <input
                type="text"
                value={dateDebut}
                onChange={(e) => setDateDebut(e.target.value)}
                className="w-44 h-6 px-2 text-center font-bold text-xs text-black outline-none"
                style={accessSunkenBoxStyle}
              />
            </div>

            {/* Cadre Option (Global / Détails tournées) */}
            <div className="flex items-start gap-3">
              <span className="w-16 text-right font-bold text-xs pt-2" style={{ color: '#800080' }}>
                Option
              </span>

              <fieldset
                className="flex-1 p-3 space-y-2.5 border"
                style={{
                  borderColor: '#808080',
                  borderTopColor: '#707070',
                  borderLeftColor: '#707070',
                  borderRightColor: '#ffffff',
                  borderBottomColor: '#ffffff',
                }}
              >
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="radio"
                    name="feuilleOption"
                    checked={selectedOption === 'global'}
                    onChange={() => setSelectedOption('global')}
                    className="w-4 h-4 accent-black cursor-pointer"
                  />
                  <span className="text-xs font-bold text-black">Global</span>
                </label>

                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="radio"
                    name="feuilleOption"
                    checked={selectedOption === 'details_tournees'}
                    onChange={() => setSelectedOption('details_tournees')}
                    className="w-4 h-4 accent-black cursor-pointer"
                  />
                  <span className="text-xs font-bold text-black">Détails agences</span>
                </label>
              </fieldset>
            </div>
          </div>

          {/* Colonne Droite : Boutons Imprimer & Fermer */}
          <div className="flex flex-col gap-2.5 shrink-0 pt-1">
            <button
              type="button"
              onClick={() => {
                setShowPreview(true)
                toast.success(`Rapport généré pour l'option "${selectedOption === 'global' ? 'Global' : 'Détails agences'}" !`)
              }}
              className="w-28 h-7 text-xs font-bold text-black flex items-center justify-center gap-1.5 cursor-pointer select-none active:translate-y-px"
              style={accessRaisedBtnStyle}
              title="Ouvrir la feuille de chargement pour impression"
            >
              <Printer className="w-4 h-4 text-black" />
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
      </div>

      {/* ========================================================================= */}
      {/* ZONE D'APERÇU : MATRICE PIVOT CROSSTAB OU ÉTAT GLOBAL                      */}
      {/* ========================================================================= */}
      {showPreview && (
        <div className="flex-1 bg-white border border-[#7f9db9] shadow-md p-3 flex flex-col space-y-2 overflow-hidden print:p-0 print:border-none">
          {/* Barre d'outils de l'aperçu */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#808080] print:hidden">
            <div className="flex items-center gap-2">
              <span className="font-bold text-xs text-[#000080] flex items-center gap-1">
                {selectedOption === 'details_tournees' ? (
                  <>
                    <Table className="w-4 h-4 text-[#000080]" />
                    Matrice de Chargement Matérielle (CROSSTAB PIVOT par Agence)
                  </>
                ) : (
                  <>
                    <Layers className="w-4 h-4 text-[#000080]" />
                    Feuille de Chargement Récapitulative Globale (Préparation Magasin)
                  </>
                )}
              </span>
              <span className="text-[11px] bg-[#ffffcc] border border-[#808080] px-2 py-0.5 font-bold text-black">
                Date : {dateDebut}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportExcel}
                className="px-3 py-0.5 text-xs font-bold text-[#006400] flex items-center gap-1 cursor-pointer"
                style={accessRaisedBtnStyle}
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                Excel
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="px-3 py-0.5 text-xs font-bold text-black flex items-center gap-1 cursor-pointer"
                style={accessRaisedBtnStyle}
              >
                <Printer className="w-3.5 h-3.5 text-slate-700" />
                Imprimer
              </button>
            </div>
          </div>

          {/* VUE 1 : MATRICE CROSSTAB (Option: Détails tournées) */}
          {selectedOption === 'details_tournees' && (
            <div className="flex-1 overflow-auto border border-[#808080]">
              <table className="min-w-[1300px] w-full border-collapse text-[11px] select-text">
                <thead className="bg-[#d4d0c8] sticky top-0 z-10 text-black border-b border-[#808080] font-bold">
                  <tr>
                    <th className="border border-[#808080] px-1 py-1 text-center w-10">ord</th>
                    <th className="border border-[#808080] px-1.5 py-1 text-left w-16">Code</th>
                    <th className="border border-[#808080] px-2 py-1 text-left min-w-[200px]">Article</th>
                    {activeTourneesColumns.map((tName) => (
                      <th
                        key={tName}
                        className="border border-[#808080] px-1.5 py-1 text-center font-bold text-[10px] whitespace-nowrap bg-[#ece9d8]"
                        title={`Agence : ${tName}`}
                      >
                        {tName}
                      </th>
                    ))}
                    <th className="border border-[#808080] px-2 py-1 text-right w-16 bg-[#ffffcc] text-[#000080]">
                      TOTAL
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d4d0c8] font-mono text-[11px]">
                  {matrixData.map((row) => (
                    <tr key={row.codeArticle} className="hover:bg-[#f0f4f8]">
                      <td className="border border-[#d4d0c8] px-1 py-0.5 text-center text-slate-600">{row.ord}</td>
                      <td className="border border-[#d4d0c8] px-1.5 py-0.5 font-bold text-[#000080]">{row.codeArticle}</td>
                      <td className="border border-[#d4d0c8] px-2 py-0.5 font-sans font-bold text-black truncate max-w-[220px]">
                        {row.article}
                      </td>
                      {activeTourneesColumns.map((tName) => {
                        const val = row.tourneeValues[tName] || 0
                        return (
                          <td
                            key={tName}
                            className={`border border-[#d4d0c8] px-1.5 py-0.5 text-center font-bold ${
                              val > 0 ? 'text-black bg-white' : 'text-slate-300'
                            }`}
                          >
                            {val > 0 ? val : '-'}
                          </td>
                        )
                      })}
                      <td className="border border-[#808080] px-2 py-0.5 text-right font-bold bg-[#ffffcc] text-[#000080]">
                        {row.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
                {/* Ligne des totaux par tournée (SommeDeQteCommandée) */}
                <tfoot className="bg-[#d4d0c8] sticky bottom-0 z-10 border-t-2 border-[#000000] font-bold text-[11px]">
                  <tr>
                    <td colSpan={3} className="border border-[#808080] px-2 py-1 text-right font-sans text-black">
                      TOTAL CHARGEMENT (COLIS / CAISSES) :
                    </td>
                    {activeTourneesColumns.map((tName) => (
                      <td key={tName} className="border border-[#808080] px-1.5 py-1 text-center font-mono text-[#000080]">
                        {columnTotals.tourneeTotals[tName] || 0}
                      </td>
                    ))}
                    <td className="border border-[#808080] px-2 py-1 text-right font-mono bg-[#ffff99] text-red-700 text-xs">
                      {columnTotals.grandTotal}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          {/* VUE 2 : ÉTAT GLOBAL (Option: Global) */}
          {selectedOption === 'global' && (
            <div className="flex-1 overflow-auto border border-[#808080]">
              <table className="w-full border-collapse text-xs select-text">
                <thead className="bg-[#d4d0c8] sticky top-0 z-10 text-black border-b border-[#808080] font-bold">
                  <tr>
                    <th className="border border-[#808080] px-1.5 py-1 text-center w-12">ord</th>
                    <th className="border border-[#808080] px-2 py-1 text-left w-20">Code</th>
                    <th className="border border-[#808080] px-3 py-1 text-left">Désignation Article</th>
                    <th className="border border-[#808080] px-2 py-1 text-center w-28">Emballage</th>
                    <th className="border border-[#808080] px-2 py-1 text-center w-20">Colisage</th>
                    <th className="border border-[#808080] px-2.5 py-1 text-right w-28 bg-[#ffffcc] text-[#000080]">
                      Qté Colis
                    </th>
                    <th className="border border-[#808080] px-2.5 py-1 text-right w-28">Total Unités</th>
                    <th className="border border-[#808080] px-2.5 py-1 text-right w-24">Prix Vente</th>
                    <th className="border border-[#808080] px-3 py-1 text-right w-32 bg-[#e8f4f8]">
                      Montant PVN (DH)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d4d0c8] font-mono text-xs">
                  {globalSummaryData.map((row) => (
                    <tr key={row.codeArticle} className="hover:bg-[#f0f4f8]">
                      <td className="border border-[#d4d0c8] px-1.5 py-1 text-center text-slate-600">{row.ord}</td>
                      <td className="border border-[#d4d0c8] px-2 py-1 font-bold text-[#000080]">{row.codeArticle}</td>
                      <td className="border border-[#d4d0c8] px-3 py-1 font-sans font-bold text-black">{row.article}</td>
                      <td className="border border-[#d4d0c8] px-2 py-1 text-center font-sans text-slate-700">{row.emballage}</td>
                      <td className="border border-[#d4d0c8] px-2 py-1 text-center">{row.colisage}</td>
                      <td className="border border-[#d4d0c8] px-2.5 py-1 text-right font-bold text-[#000080] bg-[#ffffcc]/50">
                        {row.qteColis}
                      </td>
                      <td className="border border-[#d4d0c8] px-2.5 py-1 text-right font-bold text-black">{row.qteUnites}</td>
                      <td className="border border-[#d4d0c8] px-2.5 py-1 text-right text-slate-700">
                        {row.prixVente.toFixed(2)}
                      </td>
                      <td className="border border-[#d4d0c8] px-3 py-1 text-right font-bold text-emerald-800 bg-[#e8f4f8]/50">
                        {row.montantTotal.toFixed(2)} DH
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-[#d4d0c8] sticky bottom-0 z-10 border-t-2 border-[#000000] font-bold text-xs">
                  <tr>
                    <td colSpan={5} className="border border-[#808080] px-3 py-1.5 text-right font-sans text-black">
                      TOTAL GÉNÉRAL DU CHARGEMENT MAGASIN :
                    </td>
                    <td className="border border-[#808080] px-2.5 py-1.5 text-right font-mono bg-[#ffff99] text-red-700">
                      {columnTotals.grandTotal}
                    </td>
                    <td className="border border-[#808080] px-2.5 py-1.5 text-right font-mono text-black">
                      {columnTotals.grandTotalUnites}
                    </td>
                    <td className="border border-[#808080]" />
                    <td className="border border-[#808080] px-3 py-1.5 text-right font-mono bg-[#dbe8f4] text-emerald-950 font-bold">
                      {columnTotals.grandTotalMontant.toFixed(2)} DH
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
      )}

          </div>
  )
}
