'use client'

import React, { useState, useMemo } from 'react'
import {
  Printer,
  FileSpreadsheet,
  ArrowLeft,
  X,
  Calendar,
  FileText,
  User,
  Eye,
  RotateCcw,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import {
  executeSyntheseVendeurPeriodeQuery,
  loadClotureRecordsFromStorage,
  type SyntheseVendeurPeriodeResult,
  type SyntheseVendeurLigne,
} from '@/lib/msAccessClotureComptoirEngine'
import { useLiveVendeurs } from '@/lib/use-live-master-data'
import { useLanguage } from '@/lib/context/LanguageContext'

export interface F16SyntheseVentesPeriodeDialogProps {
  initialCodeVendeur?: string
  initialDateDebut?: string
  initialDateFin?: string
  onClose?: () => void
}

const accessRaisedBtnStyle: React.CSSProperties = {
  backgroundColor: '#f4f3ee',
  backgroundImage: 'linear-gradient(180deg, #ffffff 0%, #ece9d8 100%)',
  border: '1px solid #7c7c7c',
  borderRadius: '3px',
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

export function F16SyntheseVentesPeriodeDialog({
  initialCodeVendeur = 'S03', // ABDELAILAH BOUKATCHA par défaut
  initialDateDebut = '01-11-2026',
  initialDateFin = '12-11-2026',
  onClose,
}: F16SyntheseVentesPeriodeDialogProps) {
  const { isAr } = useLanguage()
  const [codeVendeur, setCodeVendeur] = useState<string>(initialCodeVendeur)
  const [dateDebut, setDateDebut] = useState<string>(initialDateDebut)
  const [dateFin, setDateFin] = useState<string>(initialDateFin)

  const [viewMode, setViewMode] = useState<'dialog' | 'report'>('dialog')
  const [reportResult, setReportResult] = useState<SyntheseVendeurPeriodeResult | null>(null)

  // Source : Table UTILISATEUR (type VENDEUR) en priorité, complétée des codes historiques saisis
  const allRecords = useMemo(() => loadClotureRecordsFromStorage(), [])
  const liveVendeurs = useLiveVendeurs()
  const vendeursList = useMemo(() => {
    const map = new Map<string, string>()
    liveVendeurs.forEach((v) => {
      const code = String(v.code || v.id || '').trim()
      if (code && !map.has(code)) {
        map.set(code, v.nom || v.displayLabel)
      }
    })
    allRecords.forEach((r) => {
      if (r.codeClient && r.destinataire && !map.has(r.codeClient)) {
        map.set(r.codeClient, r.destinataire)
      }
    })
    if (codeVendeur && codeVendeur !== 'TOUS' && !map.has(codeVendeur)) {
      map.set(codeVendeur, codeVendeur)
    }
    return Array.from(map.entries()).map(([code, nom]) => ({ code, nom }))
  }, [allRecords, liveVendeurs, codeVendeur])

  const handleImprimer = () => {
    try {
      const res = executeSyntheseVendeurPeriodeQuery({
        codeVendeur: codeVendeur === 'TOUS' ? undefined : codeVendeur,
        dateDebut,
        dateFin,
      })
      setReportResult(res)
      setViewMode('report')
      toast.success('Synthèse générée avec succès', {
        description: `${res.totaux.nombreCommandes} journées trouvées pour ${res.vendeurNom}.`,
      })
    } catch (err: any) {
      toast.error('Erreur lors du calcul', {
        description: err?.message || 'Erreur inconnue',
      })
    }
  }

  const handleExportExcel = () => {
    if (!reportResult) return
    const rows = reportResult.lignes.map((l) => ({
      'N° Commande': l.numeroCommande,
      Date: l.dateCommande,
      Jour: l.jourSemaine,
      Semaine: l.semaine,
      'Change %': `${l.porChange.toFixed(2)}%`,
      'Gasoil (DH)': l.gazoil,
      'Reste (DH)': l.reste,
      'Sortie (DH)': l.sortie,
      'Remise Clients (DH)': l.remiseClients,
      Afkir: l.afkir,
      'Afkir Nagass': l.afkirNagass,
      Autre: l.autre,
      Détail: l.detailAvance,
    }))

    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Synthese_Vendeur')
    XLSX.writeFile(
      wb,
      `Synthese_Commandes_${reportResult.vendeurCode}_${reportResult.dateDebut}_${reportResult.dateFin}.xlsx`
    )
    toast.success('Fichier Excel exporté !')
  }

  // =========================================================================
  // VUE 1 : BOÎTE DE DIALOGUE ACCESS [dialoge ventes periode] (CAPTURE 3)
  // =========================================================================
  if (viewMode === 'dialog') {
    return (
      <div className="flex items-center justify-center min-h-[420px] p-4 bg-[#4a4a4a]/40 backdrop-blur-xs">
        <div
          className="w-full max-w-md bg-[#d4d0c8] border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] shadow-2xl rounded-xs overflow-hidden select-none"
          style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}
        >
          {/* Titre Windows / Access */}
          <div className="bg-[#000080] text-white px-2 py-0.5 flex items-center justify-between text-xs font-bold shadow-xs">
            <div className="flex items-center gap-1.5">
              <span>dialoge ventes periode</span>
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="w-4 h-4 bg-[#d4d0c8] text-black font-bold flex items-center justify-center border border-t-white border-l-white border-r-[#404040] border-b-[#404040] hover:bg-red-600 hover:text-white transition-colors cursor-pointer text-[10px]"
              >
                ✕
              </button>
            )}
          </div>

          {/* Formulaire intérieur conforme à la Capture 3 */}
          <div className="p-6 bg-white space-y-3">
            {/* Ligne 1 : Code vendeur */}
            <div className="flex items-center gap-3">
              <label className="w-28 text-left text-sm text-black">
                Code vendeur
              </label>
              <div className="relative flex-1">
                <select
                  value={codeVendeur}
                  onChange={(e) => setCodeVendeur(e.target.value)}
                  className="w-full px-2 py-0.5 text-sm bg-white text-black font-medium focus:outline-hidden"
                  style={sunkenInputStyle}
                >
                  <option value="TOUS">-- Tous les vendeurs --</option>
                  {vendeursList.map((v) => (
                    <option key={v.code} value={v.code}>
                      {v.code} - {v.nom}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Ligne 2 : date de début */}
            <div className="flex items-center gap-3">
              <label className="w-28 text-left text-sm text-black">
                date de début :
              </label>
              <input
                type="text"
                value={dateDebut}
                onChange={(e) => setDateDebut(e.target.value)}
                placeholder="JJ-MM-AAAA"
                className="flex-1 px-2 py-0.5 text-sm bg-white text-black font-mono font-bold focus:outline-hidden text-right"
                style={sunkenInputStyle}
              />
            </div>

            {/* Ligne 3 : date de fin */}
            <div className="flex items-center gap-3">
              <label className="w-28 text-left text-sm text-black">
                date de fin :
              </label>
              <input
                type="text"
                value={dateFin}
                onChange={(e) => setDateFin(e.target.value)}
                placeholder="JJ-MM-AAAA"
                className="flex-1 px-2 py-0.5 text-sm bg-white text-black font-mono font-bold focus:outline-hidden text-right"
                style={sunkenInputStyle}
              />
            </div>

            {/* Boutons d'actions Access en bas à gauche */}
            <div className="flex items-center gap-2 pt-4">
              {/* Bouton Imprimer */}
              <button
                type="button"
                onClick={handleImprimer}
                className="px-4 py-1 text-sm font-semibold text-black hover:bg-[#e4e0d8] active:translate-y-px cursor-pointer flex items-center justify-center gap-1.5"
                style={accessRaisedBtnStyle}
                title="Ouvrir le rapport pour impression"
              >
                <Printer className="w-4 h-4 text-black" />
                <span>Imprimer</span>
              </button>

              {/* Bouton Annuler */}
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1 text-sm text-black hover:bg-[#e4e0d8] active:translate-y-px cursor-pointer font-normal"
                style={accessRaisedBtnStyle}
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // =========================================================================
  // VUE 2 : RAPPORT OFFICIEL MS ACCESS "Commandes" (CAPTURE 4)
  // =========================================================================
  const res = reportResult!

  return (
    <div className="min-h-screen bg-neutral-100 p-4 print:p-0 print:bg-white text-black font-sans">
      {/* Barre d'outils supérieure */}
      <div className="max-w-6xl mx-auto mb-3 bg-white p-2.5 rounded-lg shadow-sm border border-neutral-300 flex items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('dialog')}
            className="flex items-center gap-1.5 px-3 py-1 bg-neutral-200 hover:bg-neutral-300 text-neutral-800 font-medium rounded text-xs transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Paramètres (dialoge ventes periode)</span>
          </button>
          <div className="h-4 w-px bg-neutral-300 mx-1"></div>
          <span className="text-xs font-bold text-blue-900">
            Rapport Synthèse Vendeur : {res.vendeurNom}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded text-xs transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3.5 py-1 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded text-xs transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Imprimer</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-neutral-500 hover:text-neutral-800 rounded hover:bg-neutral-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Feuille de rapport imprimable identique à la Capture 4 */}
      <div className="max-w-6xl mx-auto bg-white p-6 border border-neutral-300 shadow-md print:shadow-none print:border-none print:p-1 print:max-w-none text-black">
        {/* Titre et Période en en-tête */}
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-black italic tracking-wide font-serif text-[#000080]">
            Commandes
          </h1>
          <div className="text-xs font-mono font-bold tracking-wider">
            PERIODE ENTRE : &nbsp; {res.dateDebut.replace(/-/g, '/')} &nbsp;&nbsp;&nbsp; ET &nbsp;&nbsp;&nbsp; {res.dateFin.replace(/-/g, '/')}
          </div>
        </div>

        {/* Sous-en-tête vendeur avec seuil pchange */}
        <div className="mb-2 text-sm font-bold text-black uppercase tracking-wide">
          {res.vendeurNom} &nbsp;{' '}
          <span className="font-mono text-gray-700 font-bold">
            {res.pchangeSeuil.toFixed(2)}%
          </span>
        </div>

        {/* Tableau principal des journées groupées par semaine */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse border border-black">
            <thead>
              <tr className="border-b border-black bg-gray-50 text-center font-bold">
                <th className="py-1 px-1 border-r border-black w-14">{isAr ? 'رقم' : 'N°'}</th>
                <th className="py-1 px-1 border-r border-black w-20">{isAr ? 'التاريخ' : 'Date'}</th>
                <th className="py-1 px-1 border-r border-black w-16">Change%</th>
                <th className="py-1 px-1 border-r border-black w-20">{isAr ? 'مازوط' : 'Gasoil'}</th>
                <th className="py-1 px-1 border-r border-black w-24">{isAr ? 'الباقي' : 'Reste'}</th>
                <th className="py-1 px-1 border-r border-black w-20">{isAr ? 'الخروج' : 'Sortie'}</th>
                <th className="py-1 px-1 border-r border-black w-24">{isAr ? 'روميز الكليان' : 'Remise Clients'}</th>
                <th className="py-1 px-1 border-r border-black w-16">Afkir</th>
                <th className="py-1 px-1 border-r border-black w-20">Afkir Nagass</th>
                <th className="py-1 px-1 border-r border-black w-16">Autre</th>
                <th className="py-1 px-1 w-24 text-left">DETAIL :</th>
              </tr>
            </thead>
            <tbody>
              {res.groupesSemaines.map((groupe, grpIdx) => (
                <React.Fragment key={groupe.semaine}>
                  {/* Séparateur visuel double-ligne entre semaines */}
                  {grpIdx > 0 && (
                    <tr className="border-t-2 border-b-2 border-black bg-neutral-200">
                      <td colSpan={11} className="h-1 p-0"></td>
                    </tr>
                  )}
                  {groupe.lignes.map((l) => {
                    const isResteNegatif = l.reste < 0
                    return (
                      <tr
                        key={l.numeroCommande}
                        className="border-b border-gray-300 hover:bg-neutral-50 font-mono text-[11px]"
                      >
                        <td className="py-1 px-1 border-r border-black text-center font-bold">
                          {l.numeroCommande}
                        </td>
                        <td className="py-1 px-1 border-r border-black text-center font-medium">
                          {l.dateAffichee}
                        </td>
                        <td className="py-1 px-1 border-r border-black text-center font-medium">
                          {l.porChange > 0 ? `${l.porChange.toFixed(2)}%` : ''}
                        </td>
                        <td className="py-1 px-1 border-r border-black text-right font-medium">
                          {l.gazoil > 0 ? l.gazoil.toLocaleString('fr-FR') : ''}
                        </td>
                        <td
                          className={`py-1 px-1 border-r border-black text-right font-bold ${
                            isResteNegatif ? 'text-red-700' : 'text-black'
                          }`}
                        >
                          {l.reste !== 0 ? (
                            <span>
                              {isResteNegatif ? '- ' : ''}
                              {Math.abs(l.reste).toLocaleString('fr-FR')}
                            </span>
                          ) : (
                            ''
                          )}
                        </td>
                        <td className="py-1 px-1 border-r border-black text-right font-medium">
                          {l.sortie > 0 ? l.sortie.toLocaleString('fr-FR') : ''}
                        </td>
                        <td className="py-1 px-1 border-r border-black text-right font-medium">
                          {l.remiseClients > 0
                            ? l.remiseClients.toLocaleString('fr-FR')
                            : ''}
                        </td>
                        <td className="py-1 px-1 border-r border-black text-right font-medium">
                          {l.afkir > 0 ? l.afkir.toLocaleString('fr-FR') : ''}
                        </td>
                        <td className="py-1 px-1 border-r border-black text-right font-medium">
                          {l.afkirNagass !== 0
                            ? l.afkirNagass.toLocaleString('fr-FR')
                            : ''}
                        </td>
                        <td className="py-1 px-1 border-r border-black text-right font-medium">
                          {l.autre > 0 ? l.autre.toLocaleString('fr-FR') : ''}
                        </td>
                        <td className="py-1 px-1 text-left text-gray-700 font-sans text-[10px]">
                          {l.detailAvance}
                        </td>
                      </tr>
                    )
                  })}
                </React.Fragment>
              ))}
            </tbody>

            {/* Pied de tableau : Totaux & Moyennes (Capture 4) */}
            <tfoot>
              {/* Ligne Total */}
              <tr className="border-t-2 border-black font-bold font-mono text-xs">
                <td colSpan={2} className="py-1.5 px-2 text-right">
                  Total : &nbsp;&nbsp; {res.totaux.nombreCommandes}
                </td>
                <td className="border-r border-black"></td>
                <td className="py-1.5 px-1 border-r border-black text-right">
                  {res.totaux.totalGazoil.toLocaleString('fr-FR')}
                </td>
                <td className="py-1.5 px-1 border-r border-black text-right">
                  {res.totaux.totalReste.toLocaleString('fr-FR')}
                </td>
                <td className="py-1.5 px-1 border-r border-black text-right">
                  {res.totaux.totalSortie.toLocaleString('fr-FR')}
                </td>
                <td className="py-1.5 px-1 border-r border-black text-right">
                  {res.totaux.totalRemise.toLocaleString('fr-FR')}
                </td>
                <td className="py-1.5 px-1 border-r border-black text-right">
                  {res.totaux.totalAfkir.toLocaleString('fr-FR')}
                </td>
                <td className="py-1.5 px-1 border-r border-black text-right">
                  {res.totaux.totalAfkirNagass.toLocaleString('fr-FR')}
                </td>
                <td className="py-1.5 px-1 border-r border-black text-right">
                  {res.totaux.totalAutre.toLocaleString('fr-FR')}
                </td>
                <td></td>
              </tr>

              {/* Ligne Moyenne */}
              <tr className="border-t border-gray-400 font-bold font-mono text-xs text-gray-800">
                <td colSpan={2} className="py-1 px-2 text-right">
                  Moyenne:
                </td>
                <td className="border-r border-black"></td>
                <td className="py-1 px-1 border-r border-black text-right">
                  {res.totaux.moyenGazoil.toLocaleString('fr-FR')}
                </td>
                <td className="py-1 px-1 border-r border-black text-right">
                  {res.totaux.moyenReste.toLocaleString('fr-FR')}
                </td>
                <td className="py-1 px-1 border-r border-black text-right">
                  {res.totaux.moyenSortie.toLocaleString('fr-FR')}
                </td>
                <td className="py-1 px-1 border-r border-black text-right">
                  {res.totaux.moyenRemise.toLocaleString('fr-FR')}
                </td>
                <td className="py-1 px-1 border-r border-black text-right">
                  {res.totaux.moyenAfkir.toLocaleString('fr-FR')}
                </td>
                <td className="py-1 px-1 border-r border-black text-right">
                  {res.totaux.moyenAfkirNagass.toLocaleString('fr-FR')}
                </td>
                <td className="py-1 px-1 border-r border-black text-right">
                  {res.totaux.moyenAutre.toLocaleString('fr-FR')}
                </td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  )
}

