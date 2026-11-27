'use client'

import React, { useState, useMemo, useEffect } from 'react'
import {
  Printer,
  FileSpreadsheet,
  ArrowLeft,
  X,
  Calendar,
  Layers,
  FileText,
  User,
  Eye,
  RotateCcw,
  Plus,
  Save,
  CheckCircle2,
  AlertTriangle,
  ChevronFirst,
  ChevronLeft,
  ChevronRight,
  ChevronLast,
  Truck,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import {
  loadClotureRecordsFromStorage,
  saveClotureRecordsToStorage,
  recalculerEnteteCloture,
  recalculerLigneCloture,
  centimesToDH,
  dhToCentimes,
  type ClotureCommandeEntete,
  type ClotureLigneDetail,
} from '@/lib/msAccessClotureComptoirEngine'
import { safeLocalStorageGetItem, safeLocalStorageSetItem } from '@/lib/safe-storage'
import { F16SyntheseVentesPeriodeDialog } from '@/components/admin/F16SyntheseVentesPeriodeDialog'
import { useLanguage } from '@/lib/context/LanguageContext'

export interface RRecupCarryoverPayload {
  vendeurCode: string
  vendeurNom: string
  dateCloture: string
  numeroCommande: number | string
  totalValeurDH: number
  articles: Array<{
    codeProduit: string
    nomProduit: string
    qteCaisse: number
    qteUnite: number
    qteTotal: number
    prixUnitaireDH: number
    prixTotalDH: number
  }>
  timestamp: number
}

export function saveRRecupCarryover(payload: RRecupCarryoverPayload): void {
  safeLocalStorageSetItem('salges_rrecup_carryover', JSON.stringify(payload))
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('salges_rrecup_updated', { detail: payload }))
    void fetch('/api/sync-rrecup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ carryover: payload }),
    }).catch(() => {})
  }
}

export function getRRecupCarryover(): RRecupCarryoverPayload | null {
  const raw = safeLocalStorageGetItem('salges_rrecup_carryover')
  if (!raw) return null
  try {
    return JSON.parse(raw) as RRecupCarryoverPayload
  } catch {
    return null
  }
}

export interface F16ClotureVendeurAccessFormProps {
  initialNumeroCommande?: number
  selectedSellerCode?: string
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

export function F16ClotureVendeurAccessForm({
  initialNumeroCommande = 73406,
  selectedSellerCode,
  onClose,
}: F16ClotureVendeurAccessFormProps) {
  const { isAr } = useLanguage()
  const [records, setRecords] = useState<ClotureCommandeEntete[]>([])
  const [currentIndex, setCurrentIndex] = useState<number>(0)
  const [viewMode, setViewMode] = useState<'form' | 'print' | 'synthese_dialog'>('form')
  const [displayUnit, setDisplayUnit] = useState<'DH' | 'Centimes'>('DH')

  useEffect(() => {
    const loaded = loadClotureRecordsFromStorage()
    setRecords(loaded)
    if (selectedSellerCode) {
      const idxBySeller = loaded.findIndex(
        (r) => r.codeClient === selectedSellerCode || r.destinataire.includes(selectedSellerCode)
      )
      if (idxBySeller >= 0) {
        setCurrentIndex(idxBySeller)
      }
    } else {
      const idx = loaded.findIndex((r) => r.numeroCommande === initialNumeroCommande)
      setCurrentIndex(idx >= 0 ? idx : 0)
    }

    fetch('/api/sync-clotures', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (Array.isArray(json?.comptoirRecords) && json.comptoirRecords.length > 0) {
          setRecords(json.comptoirRecords)
          saveClotureRecordsToStorage(json.comptoirRecords)
        }
      })
      .catch(() => {})
  }, [initialNumeroCommande, selectedSellerCode])

  const currentBon = useMemo(() => {
    if (records.length === 0) return null
    return records[currentIndex] || records[0]
  }, [records, currentIndex])

  const formatMoney = (centimes: number) => {
    if (displayUnit === 'DH') {
      return centimesToDH(centimes).toLocaleString('fr-FR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    }
    return centimes.toLocaleString('fr-FR')
  }

  const formatPU = (puCentimes: number) => {
    if (displayUnit === 'DH') {
      return centimesToDH(puCentimes).toFixed(2)
    }
    return String(puCentimes)
  }

  // Recalculer le bon actif
  const handleRecalculer = () => {
    if (!currentBon) return
    const updated = recalculerEnteteCloture(currentBon)
    const newRecords = [...records]
    newRecords[currentIndex] = updated
    setRecords(newRecords)
    saveClotureRecordsToStorage(newRecords)
    toast.success('Calcul des totaux actualisé (CalcTot)')
  }

  // Modification d'un champ de l'entête financière (flouss, sortie, gawoil, farran, avance, facture)
  const handleHeaderFieldChange = (
    field: 'flouss' | 'sortie' | 'gawoil' | 'farran' | 'avance' | 'factureNador' | 'factureMeknes',
    rawVal: string
  ) => {
    if (!currentBon) return
    const parsed = parseFloat(rawVal.replace(',', '.')) || 0
    const centimesVal = displayUnit === 'DH' ? dhToCentimes(parsed) : Math.round(parsed)
    const updated = recalculerEnteteCloture({
      ...currentBon,
      [field]: centimesVal,
    })
    const newRecords = [...records]
    newRecords[currentIndex] = updated
    setRecords(newRecords)
  }

  // Modification d'une cellule du tableau des retours (صندوق, حبة, شونج)
  const handleCellChange = (
    lineId: string,
    field: 'qteCaisse' | 'qteUnite' | 'change',
    rawVal: string
  ) => {
    if (!currentBon) return
    const val = Math.max(0, parseInt(rawVal, 10) || 0)

    const updatedLignes = currentBon.lignes.map((l) => {
      if (l.id !== lineId) return l
      return recalculerLigneCloture({
        ...l,
        [field]: val,
      })
    })

    const updatedBon = recalculerEnteteCloture({
      ...currentBon,
      lignes: updatedLignes,
    })

    const newRecords = [...records]
    newRecords[currentIndex] = updatedBon
    setRecords(newRecords)
  }

  // Sauvegarder
  const handleSave = () => {
    saveClotureRecordsToStorage(records)
    void fetch('/api/sync-clotures', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ comptoirRecords: records }),
    }).catch(() => {})
    toast.success('Clôture enregistrée avec succès !')
  }

  // Reporter les retours sains sur le chargement du lendemain (rRecup / sousTotala)
  const handleReporterLendemain = () => {
    if (!currentBon) return
    const healthyLines = currentBon.lignes.filter((l) => l.qteTotal > 0)
    if (healthyLines.length === 0) {
      toast.info('Aucun retour marchandise saine récupéré sur ce bon.')
      return
    }
    const payload: RRecupCarryoverPayload = {
      vendeurCode: currentBon.codeClient || '',
      vendeurNom: currentBon.destinataire,
      dateCloture: currentBon.dateCommande,
      numeroCommande: currentBon.numeroCommande,
      totalValeurDH: centimesToDH(currentBon.sousTotala),
      articles: healthyLines.map((l) => ({
        codeProduit: l.refProduit,
        nomProduit: l.nomProduit,
        qteCaisse: l.qteCaisse,
        qteUnite: l.qteUnite,
        qteTotal: l.qteTotal,
        prixUnitaireDH: centimesToDH(l.prixUnitaire),
        prixTotalDH: centimesToDH(l.prixTotal),
      })),
      timestamp: Date.now(),
    }
    saveRRecupCarryover(payload)
    toast.success('Marchandises saines (rRecup) reportées pour demain !', {
      description: `${healthyLines.length} article(s) (${payload.totalValeurDH.toLocaleString('fr-FR')} DH) injectés dans le chargement du lendemain.`,
    })
  }

  // Validation superviseur (TauxChangeOK & LimiteCreditOK)
  const handleValiderCloture = () => {
    if (!currentBon) return
    if (currentBon.tauxChangePct > currentBon.pchangeAutorise) {
      toast.warning('Taux de change dépassé', {
        description: `Le taux saisi (${currentBon.tauxChangePct}%) dépasse le seuil autorisé (${currentBon.pchangeAutorise}%). Validation superviseur requise (Employé 16).`,
      })
    }
    const updated = { ...currentBon, valide: true }
    const newRecords = [...records]
    newRecords[currentIndex] = updated
    setRecords(newRecords)
    saveClotureRecordsToStorage(newRecords)
    void fetch('/api/sync-clotures', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ comptoirRecords: newRecords }),
    }).catch(() => {})
    handleReporterLendemain()
    toast.success('Bon de clôture validé et clôturé')
  }

  if (!currentBon) {
    return <div className="p-8 text-center text-gray-600">Chargement des données de clôture...</div>
  }

  // =========================================================================
  // VUE 2 : RAPPORT IMPRIMABLE A4 DÉCHARGE VENDEUR (CAPTURE 2)
  // =========================================================================
  if (viewMode === 'print') {
    return (
      <div className="min-h-screen bg-neutral-100 p-4 print:p-0 print:bg-white text-black font-sans">
        <div className="max-w-4xl mx-auto mb-3 bg-white p-2.5 rounded-lg shadow-sm border border-neutral-300 flex items-center justify-between gap-3 print:hidden">
          <button
            type="button"
            onClick={() => setViewMode('form')}
            className="flex items-center gap-1.5 px-3 py-1 bg-neutral-200 hover:bg-neutral-300 text-neutral-800 font-medium rounded text-xs transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Retour au formulaire de saisie</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3.5 py-1 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded text-xs cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimer Facture</span>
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

        {/* Feuille A4 reproduction exacte Capture 2 */}
        <div className="max-w-4xl mx-auto bg-white p-6 border border-neutral-300 shadow-md print:shadow-none print:border-none print:p-1 text-black font-sans">
          {/* En-tête */}
          <div className="flex justify-between items-start mb-3 border-b border-black pb-2">
            <div className="space-y-1">
              <div className="text-xs font-mono font-bold">{currentBon.dateCommande}</div>
              <div className="text-[11px] text-gray-700">FACHROU AYOUB</div>
              <div className="text-[10px] text-gray-500">{currentBon.dateCommande} / 10:45:51</div>
            </div>

            <div className="text-center">
              <div className="text-xs text-red-600 font-bold">{isAr ? 'التاريخ' : 'Date'}</div>
              <div className="text-xs text-red-600 font-bold">{isAr ? 'من طرف' : 'Traité par'}</div>
              <div className="text-lg font-black tracking-wide">{currentBon.destinataire}</div>
              <div className="text-[10px] text-gray-600 font-mono">
                {isAr ? 'HICHAM SALTAN طبع' : 'Imprimé par HICHAM SALTAN'}
              </div>
            </div>

            <div className="text-right space-y-1">
              <div className="text-xs font-mono font-bold">{currentBon.numeroCommande}</div>
              <div className="text-xs text-red-600 font-bold">{isAr ? 'رقم' : 'N°'}</div>
              <div className="text-xs text-red-600 font-bold">{isAr ? 'البائع' : 'Vendeur'}</div>
            </div>
          </div>

          {/* Tableau de détail Capture 2 */}
          <table className="w-full text-[11px] border-collapse border border-black font-mono">
            <thead>
              <tr className="border-b border-black bg-gray-50 text-center font-bold">
                <th className="py-1 px-1 border-r border-black w-20">{isAr ? 'الواجب' : 'Montant'} ({displayUnit})</th>
                <th className="py-1 px-1 border-r border-black w-14">{isAr ? 'الثمن' : 'P.U'} ({displayUnit})</th>
                <th className="py-1 px-1 border-r border-black w-12">{isAr ? 'العدد' : 'Qté Tot'}</th>
                <th className="py-1 px-1 border-r border-black w-12 bg-amber-50">{isAr ? 'الشونج' : 'Change'}</th>
                <th className="py-1 px-1 border-r border-black w-12">{isAr ? 'الحبة' : 'Unité'}</th>
                <th className="py-1 px-1 border-r border-black w-12">{isAr ? 'الصندوق' : 'Caisse'}</th>
                <th className={`py-1 px-2 ${isAr ? 'text-right' : 'text-left'}`}>{isAr ? 'بيان' : 'Désignation'}</th>
              </tr>
            </thead>
            <tbody>
              {currentBon.lignes.map((l) => (
                <tr key={l.id} className="border-b border-gray-300">
                  <td className="py-0.5 px-1 border-r border-black text-right font-bold">
                    {l.prixTotal > 0 ? formatMoney(l.prixTotal) : ''}
                  </td>
                  <td className="py-0.5 px-1 border-r border-black text-right">{formatPU(l.prixUnitaire)}</td>
                  <td className="py-0.5 px-1 border-r border-black text-center">
                    {l.qteTotal > 0 ? l.qteTotal : ''}
                  </td>
                  <td className="py-0.5 px-1 border-r border-black text-center bg-amber-50/70 font-bold">
                    {l.change > 0 ? l.change : ''}
                  </td>
                  <td className="py-0.5 px-1 border-r border-black text-center">
                    {l.qteUnite > 0 ? l.qteUnite : ''}
                  </td>
                  <td className="py-0.5 px-1 border-r border-black text-center">
                    {l.qteCaisse > 0 ? l.qteCaisse : ''}
                  </td>
                  <td className={`py-0.5 px-2 ${isAr ? 'text-right' : 'text-left'} font-sans font-medium text-[11px]`}>
                    <span className="font-bold text-gray-900 mr-2">{l.nomProduit}</span>
                    {isAr && l.nomProduitAr && <span className="text-gray-600">{l.nomProduitAr}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Pieds de rapport : Boîtes de décharge Capture 2 */}
          <div className="mt-4 grid grid-cols-2 gap-4 text-xs font-mono">
            {/* Boîte gauche : Décharge marchandises et espèces */}
            <div className="border border-black p-2 space-y-1">
              <div className="flex justify-between border-b border-gray-300 pb-0.5">
                <span className="font-bold">{formatMoney(currentBon.sousTotala)} {displayUnit}</span>
                <span className="font-sans font-bold">{isAr ? 'المجموع' : 'Total'}</span>
              </div>
              <div className="flex justify-between border-b border-gray-300 pb-0.5">
                <span className="font-bold">{formatMoney(currentBon.flouss)} {displayUnit}</span>
                <span className="font-sans font-bold">{isAr ? 'فلوس' : 'Espèces'}</span>
              </div>
              <div className="flex justify-between border-b border-gray-300 pb-0.5">
                <span className="font-bold">{formatMoney(currentBon.sousTotala)} {displayUnit}</span>
                <span className="font-sans font-bold">{isAr ? 'السلعة' : 'Marchandise'}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="font-bold">{formatMoney(currentBon.tca)} {displayUnit}</span>
                <span className="text-[10px] text-gray-600">{currentBon.tauxChangePct.toFixed(2)}%</span>
                <span className="font-sans font-bold">{isAr ? 'شونج' : 'Change'}</span>
              </div>
            </div>

            {/* Boîte droite : Total et Facture */}
            <div className="space-y-2">
              <div className="border border-black p-2 space-y-1">
                <div className="text-xl font-black text-center">
                  {formatMoney(currentBon.flouss)} <span className="text-xs font-normal">{displayUnit}</span>
                </div>
                <div className="text-right text-xs text-gray-500 font-sans">
                  {isAr ? 'شونج' : 'Change'}: {formatMoney(currentBon.tca)} {displayUnit}
                </div>
              </div>

              <div className="border border-black p-2 space-y-1 text-xs">
                <div className="flex justify-between border-b border-gray-300 pb-0.5">
                  <span className="font-bold">{formatMoney(currentBon.totalDecharge)} {displayUnit}</span>
                  <span className="font-sans font-bold">{isAr ? 'المجموع' : 'Total'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-bold">{formatMoney(currentBon.factureNador)} {displayUnit}</span>
                  <span className="font-sans font-bold">{isAr ? 'فاتورة الناظور' : 'Facture Nador'}</span>
                </div>
              </div>

              {/* Reste / Solde encadré */}
              <div
                className={`border-2 p-2 text-center text-lg font-black ${
                  currentBon.reste < 0
                    ? 'border-black text-black bg-neutral-200'
                    : 'border-emerald-700 text-emerald-800'
                }`}
              >
                {currentBon.reste < 0
                  ? `- ${formatMoney(Math.abs(currentBon.reste))} ${displayUnit}`
                  : `+ ${formatMoney(currentBon.reste)} ${displayUnit}`}
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // =========================================================================
  // VUE 3 : DIALOGUE DE SYNTHÈSE PÉRIODIQUE
  // =========================================================================
  if (viewMode === 'synthese_dialog') {
    return (
      <F16SyntheseVentesPeriodeDialog
        initialCodeVendeur={currentBon.codeClient}
        onClose={() => setViewMode('form')}
      />
    )
  }

  // =========================================================================
  // VUE 1 : FORMULAIRE DE SAISIE MS ACCESS CLÔTURE VENDEUR (CAPTURE 1)
  // =========================================================================
  return (
    <div
      className="w-full bg-[#d4d0c8] border-2 border-t-white border-l-white border-r-[#404040] border-b-[#404040] shadow-md select-none text-black p-2"
      style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}
    >
      {/* Barre d'outils supérieure */}
      <div className="bg-[#ece9d8] border border-t-white border-l-white border-r-[#808080] border-b-[#808080] p-1.5 mb-2 flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1">
          {/* Navigation boutons Access */}
          <button
            type="button"
            onClick={() => setCurrentIndex(0)}
            disabled={currentIndex === 0}
            className="p-1 hover:bg-white disabled:opacity-40 cursor-pointer"
            style={accessRaisedBtnStyle}
            title="Premier"
          >
            <ChevronFirst className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
            disabled={currentIndex === 0}
            className="p-1 hover:bg-white disabled:opacity-40 cursor-pointer"
            style={accessRaisedBtnStyle}
            title="Précédent"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono px-2 font-bold">
            {currentIndex + 1} / {records.length}
          </span>
          <button
            type="button"
            onClick={() => setCurrentIndex((prev) => Math.min(records.length - 1, prev + 1))}
            disabled={currentIndex === records.length - 1}
            className="p-1 hover:bg-white disabled:opacity-40 cursor-pointer"
            style={accessRaisedBtnStyle}
            title="Suivant"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setCurrentIndex(records.length - 1)}
            disabled={currentIndex === records.length - 1}
            className="p-1 hover:bg-white disabled:opacity-40 cursor-pointer"
            style={accessRaisedBtnStyle}
            title="Dernier"
          >
            <ChevronLast className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          {/* Sélecteur de Devise / Unité monétaire */}
          <div className="flex items-center border border-gray-400 rounded bg-[#d4d0c8] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setDisplayUnit('DH')}
              className={`px-2 py-0.5 font-bold rounded cursor-pointer transition-colors ${
                displayUnit === 'DH' ? 'bg-blue-600 text-white shadow-2xs' : 'text-gray-700 hover:bg-white/50'
              }`}
              title="Afficher et saisir les montants en Dirhams DH (Division par 100)"
            >
              {isAr ? 'DH (درهم)' : 'DH'}
            </button>
            <button
              type="button"
              onClick={() => setDisplayUnit('Centimes')}
              className={`px-2 py-0.5 font-bold rounded cursor-pointer transition-colors ${
                displayUnit === 'Centimes' ? 'bg-blue-600 text-white shadow-2xs' : 'text-gray-700 hover:bg-white/50'
              }`}
              title="Afficher les montants bruts en Centimes"
            >
              Centimes
            </button>
          </div>

          <button
            type="button"
            onClick={handleReporterLendemain}
            className="px-2.5 py-1 font-bold text-xs text-amber-950 bg-amber-200 hover:bg-amber-300 border border-amber-600 rounded-xs cursor-pointer flex items-center gap-1 shadow-2xs"
            title="Reporter les marchandises saines (rRecup / sousTotala) au chargement de demain matin"
          >
            <Truck className="w-3.5 h-3.5 text-amber-800" />
            <span>{isAr ? 'ترحيل المرتجع للغد (rRecup)' : 'Report Retours Demain (rRecup)'}</span>
          </button>

          <button
            type="button"
            onClick={handleRecalculer}
            className="px-3 py-1 font-bold text-xs text-black cursor-pointer flex items-center gap-1"
            style={accessRaisedBtnStyle}
          >
            <RotateCcw className="w-3 h-3 text-blue-700" />
            <span>Actualiser</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('print')}
            className="px-3 py-1 font-bold text-xs text-black cursor-pointer flex items-center gap-1"
            style={accessRaisedBtnStyle}
          >
            <Printer className="w-3 h-3 text-gray-700" />
            <span>Imprimer Décharge</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('synthese_dialog')}
            className="px-3 py-1 font-bold text-xs text-black cursor-pointer flex items-center gap-1"
            style={accessRaisedBtnStyle}
          >
            <Calendar className="w-3 h-3 text-amber-700" />
            <span>Synthèse Période</span>
          </button>

          <button
            type="button"
            onClick={handleValiderCloture}
            className="px-3 py-1 font-bold text-xs text-emerald-900 bg-emerald-100 hover:bg-emerald-200 cursor-pointer flex items-center gap-1 border border-emerald-600 rounded-xs"
          >
            <CheckCircle2 className="w-3 h-3 text-emerald-700" />
            <span>Valider &amp; Clôturer</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            className="px-3 py-1 font-bold text-xs text-black cursor-pointer flex items-center gap-1"
            style={accessRaisedBtnStyle}
          >
            <Save className="w-3 h-3 text-slate-700" />
            <span>Enregistrer</span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1 font-bold text-xs text-black cursor-pointer"
              style={accessRaisedBtnStyle}
            >
              Fermer
            </button>
          )}
        </div>
      </div>

      {/* En-tête formulaire Access : Facturé à, N° comm, Date, Traité par */}
      <div className="bg-[#ece9d8] p-2 border border-[#808080] mb-2 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-bold w-20 text-right">Facturé à :</span>
          <input
            type="text"
            value={currentBon.destinataire}
            readOnly
            className="flex-1 px-2 py-0.5 bg-white font-bold text-black"
            style={sunkenInputStyle}
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="font-bold w-20 text-right">N°comm. :</span>
          <input
            type="text"
            value={currentBon.numeroCommande}
            readOnly
            className="w-24 px-2 py-0.5 bg-white font-mono font-bold text-center"
            style={sunkenInputStyle}
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="font-bold w-24 text-right">Date comm. :</span>
          <input
            type="text"
            value={currentBon.dateCommande}
            readOnly
            className="w-28 px-2 py-0.5 bg-white font-mono font-bold text-center"
            style={sunkenInputStyle}
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="font-bold w-20 text-right">Traité par:</span>
          <input
            type="text"
            value={currentBon.traitePar}
            readOnly
            className="flex-1 px-2 py-0.5 bg-white font-medium"
            style={sunkenInputStyle}
          />
        </div>
      </div>

      {/* Corps Principal : Grille des retours (gauche) + Panneau de Décharge (droite) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* ========================================================================= */}
        {/* GAUCHE (8 colonnes) : Grille Sous-formulaire Commandes (Capture 1)        */}
        {/* ========================================================================= */}
        <div className="lg:col-span-8 flex flex-col bg-white border border-[#808080] overflow-hidden">
          <div className="overflow-x-auto max-h-[500px]">
            <table className="w-full text-xs border-collapse">
              <thead className="sticky top-0 bg-[#d4d0c8] border-b border-[#808080] font-bold text-black select-none z-10">
                <tr className="text-center">
                  <th className="py-1 px-1 border-r border-[#808080] w-20">{isAr ? 'واجب' : 'Montant'} ({displayUnit})</th>
                  <th className="py-1 px-1 border-r border-[#808080] w-14">{isAr ? 'ثمن' : 'P.U'} ({displayUnit})</th>
                  <th className="py-1 px-1 border-r border-[#808080] w-12">{isAr ? 'عدد' : 'Qté Tot'}</th>
                  <th className="py-1 px-1 border-r border-[#808080] w-14 bg-amber-200 text-amber-950 font-black">
                    {isAr ? 'شونج' : 'Change'}
                  </th>
                  <th className="py-1 px-1 border-r border-[#808080] w-12">{isAr ? 'حبة' : 'Unité'}</th>
                  <th className="py-1 px-1 border-r border-[#808080] w-12">{isAr ? 'صندوق' : 'Caisse'}</th>
                  <th className={`py-1 px-2 border-r border-[#808080] ${isAr ? 'text-right' : 'text-left'}`}>{isAr ? 'بيان' : 'Désignation'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {currentBon.lignes.map((l) => (
                  <tr key={l.id} className="hover:bg-blue-50/40 text-[11px] font-mono">
                    {/* واجب (Prix total calculé) */}
                    <td className="py-0.5 px-1 border-r border-gray-300 text-right font-bold text-gray-900 bg-gray-50/50">
                      {l.prixTotal > 0 ? formatMoney(l.prixTotal) : ''}
                    </td>

                    {/* ثمن (Prix unitaire) */}
                    <td className="py-0.5 px-1 border-r border-gray-300 text-right text-gray-700">
                      {formatPU(l.prixUnitaire)}
                    </td>

                    {/* عدد (Total pièces calculé) */}
                    <td className="py-0.5 px-1 border-r border-gray-300 text-center font-bold text-blue-900 bg-blue-50/30">
                      {l.qteTotal > 0 ? l.qteTotal : ''}
                    </td>

                    {/* شونج (Périmés / Avaries - Saisie directe avec fond jaune Access) */}
                    <td className="py-0.5 px-1 border-r border-gray-300 text-center bg-[#ffff80] font-bold">
                      <input
                        type="text"
                        value={l.change === 0 ? '' : l.change}
                        onChange={(e) => handleCellChange(l.id, 'change', e.target.value)}
                        className="w-full text-center bg-transparent focus:outline-hidden font-bold text-black"
                      />
                    </td>

                    {/* حبة (Pièces individuelles retournées) */}
                    <td className="py-0.5 px-1 border-r border-gray-300 text-center">
                      <input
                        type="text"
                        value={l.qteUnite === 0 ? '' : l.qteUnite}
                        onChange={(e) => handleCellChange(l.id, 'qteUnite', e.target.value)}
                        className="w-full text-center bg-transparent focus:outline-hidden font-medium text-black"
                      />
                    </td>

                    {/* صندوق (Caisses / Cartons retournés) */}
                    <td className="py-0.5 px-1 border-r border-gray-300 text-center">
                      <input
                        type="text"
                        value={l.qteCaisse === 0 ? '' : l.qteCaisse}
                        onChange={(e) => handleCellChange(l.id, 'qteCaisse', e.target.value)}
                        className="w-full text-center bg-transparent focus:outline-hidden font-bold text-black"
                      />
                    </td>

                    {/* بيان (Désignation) */}
                    <td className={`py-0.5 px-2 border-r border-gray-300 ${isAr ? 'text-right' : 'text-left'} font-sans font-medium text-[11px] truncate`}>
                      <span className="font-bold text-black mr-2">{l.nomProduit}</span>
                      {isAr && l.nomProduitAr && <span className="text-pink-700 font-bold">{l.nomProduitAr}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pied du sous-formulaire : Totaux Change, Taux %, Récupéré, Facture Nador */}
          <div className="bg-[#d4d0c8] border-t border-[#808080] p-1.5 flex items-center justify-between text-xs font-mono font-bold">
            <div className="flex items-center gap-3">
              <span className="bg-[#ffff80] px-2 py-0.5 border border-gray-400">
                Change: {formatMoney(currentBon.tca)} {displayUnit}
              </span>
              <span className="bg-amber-100 px-2 py-0.5 border border-amber-300 text-amber-900">
                Taux: {currentBon.tauxChangePct.toFixed(2)}%
              </span>
            </div>

            <div className="flex items-center gap-4">
              <span>RECUPERÉ : {formatMoney(currentBon.sousTotala)} {displayUnit}</span>
              <span className="text-gray-700">FACTURE : {formatMoney(currentBon.factureNador)} {displayUnit}</span>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* DROITE (4 colonnes) : Panneau Financier & Décharge Vendeur (Capture 1)    */}
        {/* ========================================================================= */}
        <div className="lg:col-span-4 bg-[#ece9d8] border border-[#808080] p-3 space-y-2 text-xs">
          {/* Ligne 1 : A PAYé (flouss) */}
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={displayUnit === 'DH' ? (centimesToDH(currentBon.flouss) || '') : (currentBon.flouss || '')}
              onChange={(e) => handleHeaderFieldChange('flouss', e.target.value)}
              className="flex-1 px-2 py-1 bg-black text-white font-mono font-black text-base text-right focus:outline-hidden"
              style={sunkenInputStyle}
            />
            <label className="w-28 text-left font-bold text-black tracking-wide">
              A PAYé ({displayUnit})
            </label>
          </div>

          {/* Ligne 2 : RECUPERé (sousTotala) */}
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={`${formatMoney(currentBon.sousTotala)} ${displayUnit}`}
              readOnly
              className="flex-1 px-2 py-1 bg-[#d4d0c8] text-black font-mono font-bold text-right"
              style={sunkenInputStyle}
            />
            <label className="w-28 text-left font-bold text-gray-800">
              RECUPERé
            </label>
          </div>

          {/* Ligne 3 : Change (tca) */}
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={`${formatMoney(currentBon.tca)} ${displayUnit}`}
              readOnly
              className="flex-1 px-2 py-1 bg-[#d4d0c8] text-black font-mono font-bold text-right"
              style={sunkenInputStyle}
            />
            <label className="w-28 text-left font-bold text-gray-800">
              Change
            </label>
          </div>

          <div className="border-t border-gray-400 my-1"></div>

          {/* Ligne 4 : SORTIE */}
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={displayUnit === 'DH' ? (centimesToDH(currentBon.sortie) || '') : (currentBon.sortie || '')}
              onChange={(e) => handleHeaderFieldChange('sortie', e.target.value)}
              className="flex-1 px-2 py-1 bg-white text-black font-mono font-bold text-right focus:outline-hidden"
              style={sunkenInputStyle}
            />
            <label className="w-28 text-left font-bold text-black">
              SORTIE ({displayUnit})
            </label>
          </div>

          {/* Ligne 5 : GASOIL */}
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={displayUnit === 'DH' ? (centimesToDH(currentBon.gawoil) || '') : (currentBon.gawoil || '')}
              onChange={(e) => handleHeaderFieldChange('gawoil', e.target.value)}
              className="flex-1 px-2 py-1 bg-white text-black font-mono font-bold text-right focus:outline-hidden"
              style={sunkenInputStyle}
            />
            <label className="w-28 text-left font-bold text-black">
              GASOIL ({displayUnit})
            </label>
          </div>

          {/* Ligne 6 : Remise Clients */}
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={displayUnit === 'DH' ? (centimesToDH(currentBon.farran) || '') : (currentBon.farran || '')}
              onChange={(e) => handleHeaderFieldChange('farran', e.target.value)}
              className="flex-1 px-2 py-1 bg-white text-black font-mono font-bold text-right focus:outline-hidden"
              style={sunkenInputStyle}
            />
            <label className="w-28 text-left font-bold text-black">
              Remise Clients ({displayUnit})
            </label>
          </div>

          {/* Ligne 7 : AVANCE */}
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={displayUnit === 'DH' ? (centimesToDH(currentBon.avance) || '') : (currentBon.avance || '')}
              onChange={(e) => handleHeaderFieldChange('avance', e.target.value)}
              className="flex-1 px-2 py-1 bg-white text-black font-mono font-bold text-right focus:outline-hidden"
              style={sunkenInputStyle}
            />
            <label className="w-28 text-left font-bold text-black">
              AVANCE ({displayUnit})
            </label>
          </div>

          <div className="border-t-2 border-black my-1"></div>

          {/* Ligne 8 : TOTAL Décharges */}
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={`${formatMoney(currentBon.totalDecharge)} ${displayUnit}`}
              readOnly
              className="flex-1 px-2 py-1 bg-white text-black font-mono font-black text-right"
              style={sunkenInputStyle}
            />
            <label className="w-28 text-left font-black text-black">
              TOTAL
            </label>
          </div>

          {/* Ligne 9 : FACTURE NADOR */}
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={displayUnit === 'DH' ? (centimesToDH(currentBon.factureNador) || '') : (currentBon.factureNador || '')}
              onChange={(e) => handleHeaderFieldChange('factureNador', e.target.value)}
              className="flex-1 px-2 py-1 bg-white text-black font-mono font-black text-right focus:outline-hidden"
              style={sunkenInputStyle}
            />
            <label className="w-28 text-left font-bold text-black">
              FACTURE NADOR ({displayUnit})
            </label>
          </div>

          {/* Ligne 10 : FACTURE MEKNES */}
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={displayUnit === 'DH' ? (currentBon.factureMeknes ? centimesToDH(currentBon.factureMeknes) : '') : (currentBon.factureMeknes || '')}
              onChange={(e) => handleHeaderFieldChange('factureMeknes', e.target.value)}
              className="flex-1 px-2 py-1 bg-white text-black font-mono font-medium text-right focus:outline-hidden"
              style={sunkenInputStyle}
            />
            <label className="w-28 text-left font-bold text-black">
              FACTURE MEKNES ({displayUnit})
            </label>
          </div>

          {/* Ligne 11 : RESTE / الباقي (Encadré spécial) */}
          <div className="pt-2">
            <div className="flex items-center justify-between gap-2 bg-[#d4d0c8] p-1.5 border border-[#808080]">
              <div
                className={`flex-1 px-2 py-1 font-mono font-black text-base text-right ${
                  currentBon.reste < 0
                    ? 'bg-neutral-200 text-black border border-black'
                    : 'bg-emerald-100 text-emerald-900 border border-emerald-600'
                }`}
              >
                {currentBon.reste < 0
                  ? `- ${formatMoney(Math.abs(currentBon.reste))} ${displayUnit}`
                  : `+ ${formatMoney(currentBon.reste)} ${displayUnit}`}
              </div>
              <label className="w-28 text-left font-black text-sm tracking-wider uppercase">
                RESTE
              </label>
            </div>
            {currentBon.reste < 0 && (
              <p className="text-[10px] text-red-700 font-bold mt-1 text-right">
                * Déficit vendeur à reporter sur la paie mensuelle
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

