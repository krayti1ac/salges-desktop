'use client'

import React, { useState, useMemo, useEffect } from 'react'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'
import {
  Snowflake,
  Calendar,
  X,
  Printer,
  FileSpreadsheet,
  Plus,
  Trash2,
  Edit3,
  Save,
  RotateCcw,
  Search,
  Eye,
  ArrowLeft,
  ChevronFirst,
  ChevronLeft,
  ChevronRight,
  ChevronLast,
  Boxes,
  Layers,
  FileText,
  Truck,
  CheckCircle2,
  AlertTriangle,
  Send,
  Clock,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { formatAmount, formatDate } from '@/lib/utils'
import {
  executeH15FrigoQuery,
  calculateFrigoQteTotal,
  SEED_H15_FRIGO_6172_ENTETE,
  type H15FrigoEntete,
  type H15FrigoDetail,
  type FrigoRecapSummary,
} from '@/lib/msAccessFrigoEngine'
import {
  buildNearestExpiryByProduct,
  formatExpiryBadgeLabel,
  lookupNearestExpiry,
  summarizeExpiryMap,
  type ProductExpiryLot,
} from '@/lib/fefo-engine'
import { triggerTelegramSmartAlert } from '@/lib/smart-alerts'
import { useLiveAgencies, mergeStringOptions } from '@/lib/use-live-master-data'

interface H15FrigoModalProps {
  isOpen: boolean
  onClose: () => void
  initialMode?: 'saisie' | 'rapport'
}

export default function H15FrigoModal({
  isOpen,
  onClose,
  initialMode = 'saisie',
}: H15FrigoModalProps) {
  // Mode d'affichage actif : 'saisie' (Formulaire) ou 'rapport' (Édition officielle A4)
  const [activeScreen, setActiveScreen] = useState<'saisie' | 'rapport'>(initialMode)
  // Sous-mode de regroupement : 'famille' (FAM) ou 'article' (ART)
  const [groupMode, setGroupMode] = useState<'famille' | 'article'>('famille')
  // Données du bon d'inventaire FRIGO
  const [frigoRecord, setFrigoRecord] = useState<H15FrigoEntete>(SEED_H15_FRIGO_6172_ENTETE)

  useEffect(() => {
    let active = true
    fetch('/api/sync-warehouse-modals?kind=frigo', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.data && Array.isArray(json.data.lignes)) {
          setFrigoRecord(json.data)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])
  const liveAgencies = useLiveAgencies()
  const frigoOptions = useMemo(
    () => mergeStringOptions(['FRIGO', 'FRIGO-2'], liveAgencies.allAgencies, frigoRecord.frigo),
    [liveAgencies.allAgencies, frigoRecord.frigo]
  )
  const [isEditing, setIsEditing] = useState<boolean>(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [frigoLots, setFrigoLots] = useState<ProductExpiryLot[]>([])
  const [onlyUrgentFefo, setOnlyUrgentFefo] = useState(false)
  const [editingLotCode, setEditingLotCode] = useState<string | null>(null)
  const [draftDlcDate, setDraftDlcDate] = useState('')
  const [draftLotNumber, setDraftLotNumber] = useState('')
  const [savingLot, setSavingLot] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    let active = true
    fetch('/api/product-lots?location=FRIGO', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && Array.isArray(json?.lots)) {
          setFrigoLots(json.lots)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [isOpen])

  const nearestExpiryByProduct = useMemo(
    () => buildNearestExpiryByProduct(frigoLots),
    [frigoLots]
  )
  const expirySummary = useMemo(
    () => summarizeExpiryMap(nearestExpiryByProduct),
    [nearestExpiryByProduct]
  )

  const handleOpenDlcEditor = (ligne: H15FrigoDetail) => {
    const current = lookupNearestExpiry(nearestExpiryByProduct, ligne.codeArticle)
    setEditingLotCode(ligne.codeArticle)
    setDraftDlcDate(current?.nearestDlcDate || new Date().toISOString().slice(0, 10))
    setDraftLotNumber(current?.lotNumber || '')
  }

  const handleSaveRowDlc = async (ligne: H15FrigoDetail) => {
    if (!draftDlcDate) {
      toast.error('Veuillez sélectionner une date DLC valide')
      return
    }
    setSavingLot(true)
    try {
      const existing = lookupNearestExpiry(nearestExpiryByProduct, ligne.codeArticle)
      const res = await fetch('/api/product-lots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: existing?.lotId || undefined,
          product_code: ligne.codeArticle,
          product_name: ligne.article,
          family_code: ligne.codeFamille || ligne.famille,
          lot_number: draftLotNumber.trim(),
          dlc_date: draftDlcDate,
          quantity_units: Math.max(0, Math.round(ligne.qteTotal)),
          agency_code: '105',
          location_type: 'FRIGO',
          status: ligne.qteTotal > 0 ? 'ACTIVE' : 'DEPLETED',
        }),
      })
      const json = await res.json()
      if (!res.ok || !json?.success || !Array.isArray(json.lots) || !json.lots[0]) {
        throw new Error(json?.error || 'Erreur de sauvegarde DLC')
      }
      const savedLot = json.lots[0] as ProductExpiryLot
      setFrigoLots((prev) => {
        const filtered = prev.filter((l) => l.id !== savedLot.id)
        return [...filtered, savedLot]
      })
      setEditingLotCode(null)
      toast.success(`DLC enregistrée pour [${ligne.codeArticle}] (${draftDlcDate})`)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erreur de sauvegarde DLC'
      toast.error(msg)
    } finally {
      setSavingLot(false)
    }
  }

  const handleDeleteRowDlc = async (lotId: string, codeArticle: string) => {
    try {
      const res = await fetch(`/api/product-lots?id=${encodeURIComponent(lotId)}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        setFrigoLots((prev) => prev.filter((l) => l.id !== lotId))
        setEditingLotCode(null)
        toast.success(`Suivi DLC supprimé pour [${codeArticle}]`)
      }
    } catch {
      toast.error('Impossible de supprimer la DLC')
    }
  }

  const handleSendTelegramFefoAlert = () => {
    if (expirySummary.urgentItems.length === 0) {
      toast.info('Aucun lot critique ou proche DLC à signaler dans le FRIGO')
      return
    }
    const topLines = expirySummary.urgentItems
      .slice(0, 8)
      .map(
        (item) =>
          `• [${item.productCode}] ${item.productName || item.productCode} — ${formatExpiryBadgeLabel(item, false)} (${item.nearestDlcDate}${item.lotNumber ? ` · Lot ${item.lotNumber}` : ''}) : ${item.totalActiveUnits} u`
      )
      .join('\n')
    triggerTelegramSmartAlert({
      type: 'ECART_STOCK',
      severity:
        expirySummary.expiredCount > 0 || expirySummary.criticalCount > 0
          ? 'critical'
          : 'warning',
      title: `❄️ Alerte FEFO Chambre Froide (${expirySummary.expiredCount} expirés, ${expirySummary.criticalCount} critiques, ${expirySummary.warningCount} proches)`,
      message: `Bon H15 ${frigoRecord.nCommande} (${frigoRecord.frigo}) :\n${topLines}`,
      agency: frigoRecord.frigo || 'FRIGO',
      user: 'Chambre Froide (H15 FEFO)',
    })
  }

  // Index de navigation pour la barre Enr : 1 sur 46
  const [selectedRowIndex, setSelectedRowIndex] = useState<number>(0)

  // Résultat consolidé de la requête H15 FRIGO
  const recapSummary: FrigoRecapSummary = useMemo(() => {
    return executeH15FrigoQuery(frigoRecord, groupMode)
  }, [frigoRecord, groupMode])

  // Lignes filtrées par la barre de recherche et filtre FEFO
  const displayedLines = useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    let list = recapSummary.lignes
    if (q) {
      list = list.filter(
        (l) =>
          l.codeArticle.toLowerCase().includes(q) ||
          l.article.toLowerCase().includes(q) ||
          l.famille.toLowerCase().includes(q)
      )
    }
    if (onlyUrgentFefo) {
      list = list.filter((l) => {
        const exp = lookupNearestExpiry(nearestExpiryByProduct, l.codeArticle)
        return exp && (exp.status === 'EXPIRED' || exp.status === 'CRITICAL' || exp.status === 'WARNING')
      })
    }
    return list
  }, [recapSummary.lignes, searchQuery, onlyUrgentFefo, nearestExpiryByProduct])

  // Calcul dynamique des totaux affichés
  const totalsAffichage = useMemo(() => {
    const totalMontant = displayedLines.reduce((acc, cur) => acc + cur.montantLigne, 0)
    const totalQteTotal = displayedLines.reduce((acc, cur) => acc + cur.qteTotal, 0)
    const totalEmballage = displayedLines.reduce((acc, cur) => acc + cur.qteEmballage, 0)
    return {
      montant: Number(totalMontant.toFixed(2)),
      qteTotal: totalQteTotal,
      emballage: totalEmballage,
    }
  }, [displayedLines])

  // Gestion des modifications de quantités en ligne
  const handleUpdateLine = (
    index: number,
    field: 'qteEmballage' | 'qteUnite' | 'prixUnitaireC',
    value: number
  ) => {
    const newLines = [...frigoRecord.lignes]
    const line = { ...newLines[index] }
    if (field === 'qteEmballage') line.qteEmballage = value
    if (field === 'qteUnite') line.qteUnite = value
    if (field === 'prixUnitaireC') line.prixUnitaireC = value

    line.qteTotal = calculateFrigoQteTotal(line.qteEmballage, line.uniteEmb, line.qteUnite)
    line.montantLigne = Number((line.qteTotal * line.prixUnitaireC).toFixed(2))
    newLines[index] = line

    setFrigoRecord({ ...frigoRecord, lignes: newLines })
  }

  // Exportation vers Excel
  const handleExportExcel = () => {
    try {
      const data = [
        ['DÉPOSITAIRE DANONE NADOR - INVENTAIRE PHYSIQUE DU FRIGO'],
        [`Bon de Commande / Inventaire : ${frigoRecord.nCommande}`, `Date : ${frigoRecord.dateCommande}`],
        [`Chambre Froide : ${frigoRecord.frigo}`, `Mode : ${groupMode === 'famille' ? 'Par Famille' : 'Par Article'}`],
        [],
        ['Code', 'Famille / Article', 'Unité Emb.', 'Qté Emballage', 'Qté Unitaire (+/-)', 'Qté Totale', 'Prix Unitaire (DH)', 'Total Ligne (DH)'],
        ...displayedLines.map((l) => [
          l.codeArticle,
          groupMode === 'famille' ? l.famille : l.article,
          l.uniteEmb,
          l.qteEmballage,
          l.qteUnite,
          l.qteTotal,
          l.prixUnitaireC,
          l.montantLigne,
        ]),
        [],
        ['TOTAL GÉNÉRAL', '', '', totalsAffichage.emballage, '', totalsAffichage.qteTotal, '', totalsAffichage.montant],
      ]

      const ws = XLSX.utils.aoa_to_sheet(data)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'H15_FRIGO')

      const fileName = `H15_FRIGO_${frigoRecord.nCommande}_${frigoRecord.dateCommande.replace(/\//g, '-')}.xlsx`
      XLSX.writeFile(wb, fileName)
      toast.success(`Fichier exporté avec succès : ${fileName}`)
    } catch (err: any) {
      toast.error("Erreur lors de l'export Excel", { description: err?.message })
    }
  }

  const handlePrint = () => {
    window.print()
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-7xl max-h-[96vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* ======================= EN-TÊTE SUPÉRIEUR ======================= */}
        <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-blue-800 text-white px-5 py-3 flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/10 rounded-lg backdrop-blur-xs">
              <Snowflake className="w-5 h-5 text-cyan-200 animate-pulse" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight flex items-center gap-2">
                {activeScreen === 'rapport'
                  ? `Inventaire Chambre Froide ${groupMode === 'famille' ? 'par famille' : 'par article'}`
                  : 'Inventaire Physique Quotidien : Chambre Froide'}
                <span className="text-[11px] font-normal px-2 py-0.5 rounded-full bg-cyan-500/30 text-cyan-100 border border-cyan-400/20">
                  Dépositaire Danone Nador
                </span>
              </h2>
              <p className="text-xs text-blue-100/90 font-medium">
                Inventaire physique réel compté après la sortie de la dernière agence chargée vers les zones de distribution
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Basculeur Saisie vs Rapport Officiel */}
            <div className="flex items-center bg-white/10 rounded-lg p-0.5 border border-white/20">
              <button
                type="button"
                onClick={() => setActiveScreen('saisie')}
                className={`px-3 py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${
                  activeScreen === 'saisie'
                    ? 'bg-white text-blue-800 shadow-xs'
                    : 'text-blue-100 hover:text-white'
                }`}
              >
                📝 Saisie Frigo
              </button>
              <button
                type="button"
                onClick={() => setActiveScreen('rapport')}
                className={`px-3 py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${
                  activeScreen === 'rapport'
                    ? 'bg-white text-blue-800 shadow-xs'
                    : 'text-blue-100 hover:text-white'
                }`}
              >
                🖨️ Édition Officielle
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-blue-100 hover:text-white hover:bg-white/20 transition-colors cursor-pointer"
              title="Fermer la fenêtre"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* =================== ÉCRAN 1 : FORMULAIRE DE SAISIE (IMAGE 1) ============ */}
        {/* ========================================================================= */}
        {activeScreen === 'saisie' && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-100">
            {/* Barre d'en-tête du Bon FRIGO (Image 1 : Commande, Date, FRIGO, Chauffeur) */}
            <div className="bg-white border-b border-slate-200 px-6 py-3 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-6">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-slate-700">Commande :</label>
                  <input
                    type="text"
                    value={frigoRecord.nCommande}
                    onChange={(e) => setFrigoRecord({ ...frigoRecord, nCommande: e.target.value })}
                    className="w-24 px-2 py-1 text-xs font-mono font-bold bg-amber-50 border border-slate-300 rounded text-center text-blue-900"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-slate-700">Date :</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={frigoRecord.dateCommande}
                      onChange={(e) => setFrigoRecord({ ...frigoRecord, dateCommande: e.target.value })}
                      placeholder="jj/mm/aaaa"
                      className="w-28 px-2 py-1 text-xs font-bold bg-amber-50 border border-slate-300 rounded text-center"
                    />
                    <Calendar className="w-3.5 h-3.5 text-slate-400 absolute right-1.5 top-2 pointer-events-none" />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-slate-700">FRIGO :</label>
                  <select
                    value={frigoRecord.frigo}
                    onChange={(e) => setFrigoRecord({ ...frigoRecord, frigo: e.target.value })}
                    className="px-3 py-1 text-xs font-bold bg-amber-50 border border-slate-300 rounded"
                  >
                    {frigoOptions.map((f) => (
                      <option key={f} value={f}>
                        {f === 'FRIGO'
                          ? 'FRIGO (Chambre Froide Centrale)'
                          : f === 'FRIGO-2'
                            ? 'FRIGO 2 - Produits Frais'
                            : f}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-slate-700">Vendeur :</label>
                  <input
                    type="text"
                    value={frigoRecord.chauffeur || ''}
                    placeholder="(Optionnel / Fin d'Agences)"
                    onChange={(e) => setFrigoRecord({ ...frigoRecord, chauffeur: e.target.value })}
                    className="w-48 px-2.5 py-1 text-xs bg-slate-50 border border-slate-300 rounded"
                  />
                </div>
              </div>
            </div>

            {/* Barre de résumé FEFO / DLC + Recherche rapide */}
            <div className="bg-slate-100 border-b border-slate-200 px-6 py-2 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Rechercher article..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8 pr-2.5 py-1 text-xs bg-white border border-slate-300 rounded-md w-60 outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-xs text-slate-600 hover:text-slate-900 font-semibold cursor-pointer"
                  >
                    Effacer
                  </button>
                )}
              </div>

              {/* Bandeau synthétique DLC / FEFO + Alerte Telegram */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold bg-white border border-slate-200 rounded-lg px-2.5 py-1 shadow-2xs">
                  <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span className="text-slate-600">Suivi FEFO :</span>
                  <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-mono">
                    {expirySummary.expiredCount} exp.
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-700 font-mono">
                    {expirySummary.criticalCount} crit.
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-mono">
                    {expirySummary.warningCount} proches
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setOnlyUrgentFefo((v) => !v)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition cursor-pointer flex items-center gap-1 ${
                    onlyUrgentFefo
                      ? 'bg-amber-600 text-white border-amber-700 shadow-2xs'
                      : 'bg-white text-amber-800 border-amber-300 hover:bg-amber-50'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>⚡ Urgences FEFO ({expirySummary.urgentCount})</span>
                </button>

                <button
                  type="button"
                  onClick={handleSendTelegramFefoAlert}
                  className="px-2.5 py-1 rounded-md text-[11px] font-bold bg-sky-600 hover:bg-sky-700 text-white shadow-2xs transition cursor-pointer flex items-center gap-1"
                  title="Envoyer la liste des lots critiques/proches DLC sur Telegram"
                >
                  <Send className="w-3 h-3" />
                  <span>Alerte Telegram FEFO</span>
                </button>
              </div>
            </div>

            {/* Tableau principal des articles en stock physique dans le FRIGO */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4">
              <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden flex flex-col">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="bg-blue-600 text-white uppercase font-bold border-b border-blue-700 text-[11px]">
                        <th className="p-2 border-r border-blue-500 w-10 text-center">N°</th>
                        <th className="p-2 border-r border-blue-500 min-w-[210px]">Article</th>
                        <th className="p-2 border-r border-blue-500 text-center min-w-[165px] bg-indigo-700">
                          DLC / Lot (FEFO)
                        </th>
                        <th className="p-2 border-r border-blue-500 text-right w-24">Prix Unitaire</th>
                        <th className="p-2 border-r border-blue-500 text-center w-28">Emballage</th>
                        <th className="p-2 border-r border-blue-500 text-right w-32 bg-blue-700">
                          Qte en Emballage
                        </th>
                        <th className="p-2 border-r border-blue-500 text-right w-20 bg-blue-800">
                          +/-
                        </th>
                        <th className="p-2 border-r border-blue-500 text-right w-24">Unite Emb.</th>
                        <th className="p-2 border-r border-blue-500 text-right w-28 bg-blue-900 font-black">
                          QteTotal
                        </th>
                        <th className="p-2 text-right w-32 bg-blue-950 font-black">Total (DH)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-medium">
                      {displayedLines.map((ligne, idx) => {
                        const lotExpiry = lookupNearestExpiry(
                          nearestExpiryByProduct,
                          ligne.codeArticle
                        )
                        const isRowEditingDlc = editingLotCode === ligne.codeArticle
                        return (
                        <tr
                          key={ligne.codeArticle}
                          onClick={() => setSelectedRowIndex(idx)}
                          className={`hover:bg-blue-50/50 cursor-pointer transition-colors ${
                            selectedRowIndex === idx
                              ? 'bg-amber-100/60 font-semibold'
                              : idx % 2 === 0
                              ? 'bg-white'
                              : 'bg-slate-50/40'
                          }`}
                        >
                          <td className="p-2 border-r border-slate-200 text-center font-bold text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="p-2 border-r border-slate-200 text-slate-900 font-bold">
                            <span className="font-mono text-blue-900 mr-1.5">[{ligne.codeArticle}]</span>
                            <span>{ligne.article}</span>
                          </td>
                          <td
                            className="p-1.5 border-r border-slate-200 text-center"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {isRowEditingDlc ? (
                              <div className="flex flex-col gap-1 bg-indigo-50/80 border border-indigo-200 rounded p-1.5">
                                <input
                                  type="date"
                                  value={draftDlcDate}
                                  onChange={(e) => setDraftDlcDate(e.target.value)}
                                  className="px-1.5 py-0.5 text-[11px] font-mono bg-white border border-slate-300 rounded"
                                />
                                <input
                                  type="text"
                                  value={draftLotNumber}
                                  onChange={(e) => setDraftLotNumber(e.target.value)}
                                  placeholder="N° Lot (ex: L2612A)"
                                  className="px-1.5 py-0.5 text-[11px] font-mono bg-white border border-slate-300 rounded"
                                />
                                <div className="flex items-center justify-end gap-1">
                                  {lotExpiry?.lotId && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDeleteRowDlc(lotExpiry.lotId, ligne.codeArticle)
                                      }
                                      className="p-1 rounded bg-rose-100 hover:bg-rose-200 text-rose-700 cursor-pointer"
                                      title="Supprimer DLC"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setEditingLotCode(null)}
                                    className="px-1.5 py-0.5 text-[10px] rounded bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold cursor-pointer"
                                  >
                                    Annul.
                                  </button>
                                  <button
                                    type="button"
                                    disabled={savingLot}
                                    onClick={() => handleSaveRowDlc(ligne)}
                                    className="px-2 py-0.5 text-[10px] rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                                  >
                                    OK
                                  </button>
                                </div>
                              </div>
                            ) : lotExpiry ? (
                              <button
                                type="button"
                                onClick={() => handleOpenDlcEditor(ligne)}
                                className={`inline-flex flex-col items-center px-2 py-0.5 rounded-md border text-[10px] font-bold transition cursor-pointer ${
                                  lotExpiry.status === 'EXPIRED'
                                    ? 'bg-rose-600 text-white border-rose-700'
                                    : lotExpiry.status === 'CRITICAL'
                                      ? 'bg-red-100 text-red-800 border-red-300'
                                      : lotExpiry.status === 'WARNING'
                                        ? 'bg-amber-100 text-amber-800 border-amber-300'
                                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                }`}
                                title={`DLC: ${lotExpiry.nearestDlcDate}${lotExpiry.lotNumber ? ` | Lot: ${lotExpiry.lotNumber}` : ''} — Cliquer pour modifier`}
                              >
                                <span>{formatExpiryBadgeLabel(lotExpiry, false)}</span>
                                <span className="font-mono text-[9px] opacity-85">
                                  {lotExpiry.nearestDlcDate}
                                  {lotExpiry.lotNumber ? ` · ${lotExpiry.lotNumber}` : ''}
                                </span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleOpenDlcEditor(ligne)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-dashed border-slate-300 text-[10px] font-semibold text-slate-500 hover:border-blue-400 hover:text-blue-700 hover:bg-blue-50 cursor-pointer transition"
                              >
                                <Plus className="w-3 h-3" />
                                <span>DLC / Lot</span>
                              </button>
                            )}
                          </td>
                          <td className="p-2 border-r border-slate-200 text-right font-mono text-slate-700">
                            {formatAmount(ligne.prixUnitaireC)}
                          </td>
                          <td className="p-2 border-r border-slate-200 text-center text-slate-800 font-medium">
                            <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px]">
                              {ligne.emballage}
                            </span>
                          </td>
                          <td className="p-2 border-r border-slate-200 text-right font-mono font-bold text-blue-900 bg-blue-50/20">
                            {isEditing ? (
                              <input
                                type="number"
                                value={ligne.qteEmballage}
                                onChange={(e) =>
                                  handleUpdateLine(idx, 'qteEmballage', Number(e.target.value))
                                }
                                className="w-20 px-1.5 py-0.5 text-xs text-right bg-white border border-blue-400 rounded font-bold"
                              />
                            ) : (
                              <span>{ligne.qteEmballage}</span>
                            )}
                          </td>
                          <td className="p-2 border-r border-slate-200 text-right font-mono text-indigo-700 bg-indigo-50/20">
                            {isEditing ? (
                              <input
                                type="number"
                                value={ligne.qteUnite}
                                onChange={(e) =>
                                  handleUpdateLine(idx, 'qteUnite', Number(e.target.value))
                                }
                                className="w-16 px-1.5 py-0.5 text-xs text-right bg-white border border-indigo-400 rounded font-bold"
                              />
                            ) : (
                              <span>{ligne.qteUnite || '-'}</span>
                            )}
                          </td>
                          <td className="p-2 border-r border-slate-200 text-right font-mono text-slate-600">
                            {ligne.uniteEmb}
                          </td>
                          <td className="p-2 border-r border-slate-200 text-right font-mono font-black text-blue-950 bg-blue-100/50">
                            {ligne.qteTotal.toLocaleString()}
                          </td>
                          <td className="p-2 text-right font-mono font-bold text-slate-900 bg-slate-50/60">
                            {formatAmount(ligne.montantLigne)}
                          </td>
                        </tr>
                        )
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-200 font-black text-slate-900 border-t-2 border-slate-400">
                        <td colSpan={5} className="p-2.5 text-right uppercase border-r border-slate-300">
                          TOTAL DU STOCK PHYSIQUE ({displayedLines.length} ARTICLES) :
                        </td>
                        <td className="p-2.5 text-right font-mono border-r border-slate-300 text-blue-950">
                          {totalsAffichage.emballage.toLocaleString()}
                        </td>
                        <td className="p-2.5 border-r border-slate-300"></td>
                        <td className="p-2.5 border-r border-slate-300"></td>
                        <td className="p-2.5 text-right font-mono border-r border-slate-300 text-blue-950 text-xs">
                          {totalsAffichage.qteTotal.toLocaleString()}
                        </td>
                        <td className="p-2.5 text-right font-mono text-sm bg-blue-300/80 text-blue-950 font-black">
                          {formatAmount(totalsAffichage.montant)} DH
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            </div>

            {/* Barre de navigation inférieure (Image 1 : Enr 1 sur 46, Boutons d'action, FAM / ART, Imprimer) */}
            <div className="bg-slate-200 border-t border-slate-300 px-6 py-2.5 flex flex-wrap items-center justify-between gap-4">
              {/* Navigation des lignes */}
              <div className="flex items-center gap-1.5 text-xs text-slate-700 font-bold">
                <span>Enr :</span>
                <button
                  type="button"
                  onClick={() => setSelectedRowIndex(0)}
                  disabled={selectedRowIndex === 0}
                  className="p-1 bg-white hover:bg-slate-100 rounded border border-slate-300 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronFirst className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRowIndex((prev) => Math.max(0, prev - 1))}
                  disabled={selectedRowIndex === 0}
                  className="p-1 bg-white hover:bg-slate-100 rounded border border-slate-300 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-2.5 py-0.5 bg-white border border-slate-300 rounded font-mono font-bold">
                  {selectedRowIndex + 1}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedRowIndex((prev) => Math.min(displayedLines.length - 1, prev + 1))}
                  disabled={selectedRowIndex >= displayedLines.length - 1}
                  className="p-1 bg-white hover:bg-slate-100 rounded border border-slate-300 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRowIndex(displayedLines.length - 1)}
                  disabled={selectedRowIndex >= displayedLines.length - 1}
                  className="p-1 bg-white hover:bg-slate-100 rounded border border-slate-300 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLast className="w-3.5 h-3.5" />
                </button>
                <span className="text-slate-600 font-medium">sur {displayedLines.length}</span>
              </div>

              {/* Boutons d'action CRUD */}
              <div className="flex items-center gap-2">
                {!isEditing ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-md text-xs font-bold shadow-2xs flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Modifier</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditing(false)
                        safeLocalStorageSetItem(
                          'salges_h15_inventaires',
                          JSON.stringify([
                            {
                              id: `INV-${frigoRecord.nCommande}`,
                              num: frigoRecord.nCommande,
                              date: frigoRecord.dateCommande,
                              libelle: `${frigoRecord.nCommande} - INVENTAIRE FRIGO (${frigoRecord.dateCommande})`,
                            },
                          ])
                        )
                        void fetch('/api/sync-warehouse-modals', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ kind: 'frigo', data: frigoRecord }),
                        })
                          .then(() => {
                            window.dispatchEvent(new CustomEvent('salges_stock_daily_updated'))
                          })
                          .catch(() => {})
                        toast.success('Inventaire Frigo enregistré et synchronisé !')
                      }}
                      className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-bold shadow-2xs flex items-center gap-1 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Valider</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="px-3 py-1.5 bg-slate-400 hover:bg-slate-500 text-white rounded-md text-xs font-bold shadow-2xs flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Annuler</span>
                    </button>
                  </>
                )}

                {/* Sélecteur FAM vs ART (Exactement comme dans l'image 1 en bas à droite) */}
                <div className="flex items-center gap-3 bg-white px-3 py-1 rounded border border-slate-300 shadow-2xs text-xs font-bold text-slate-800">
                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={groupMode === 'famille'}
                      onChange={() => setGroupMode('famille')}
                      className="rounded text-blue-600"
                    />
                    <span className="text-blue-900">FAM</span>
                  </label>

                  <label className="flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={groupMode === 'article'}
                      onChange={() => setGroupMode('article')}
                      className="rounded text-blue-600"
                    />
                    <span className="text-slate-700">ART</span>
                  </label>
                </div>

                {/* Bouton Imprimer */}
                <button
                  type="button"
                  onClick={() => setActiveScreen('rapport')}
                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-bold shadow-2xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimer</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-md text-xs font-bold shadow-2xs flex items-center gap-1 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Excel</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-md text-xs font-bold cursor-pointer"
                >
                  <span>Fermer</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* =================== ÉCRAN 2 : RAPPORT OFFICIEL A4 (IMAGE 2) ============= */}
        {/* ========================================================================= */}
        {activeScreen === 'rapport' && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-slate-200/80">
            {/* Barre d'outils du rapport */}
            <div className="bg-white border-b border-slate-300 px-6 py-2.5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveScreen('saisie')}
                  className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded border border-slate-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Retour à la Saisie</span>
                </button>

                <div className="flex items-center gap-2 text-xs font-bold">
                  <span>Mode :</span>
                  <button
                    type="button"
                    onClick={() => setGroupMode('famille')}
                    className={`px-2.5 py-0.5 rounded ${
                      groupMode === 'famille'
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    Par Famille (ordF)
                  </button>
                  <button
                    type="button"
                    onClick={() => setGroupMode('article')}
                    className={`px-2.5 py-0.5 rounded ${
                      groupMode === 'article'
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    Par Article
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-3 py-1 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <Printer className="w-4 h-4 text-slate-600" />
                  <span>Imprimer A4</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="px-3 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                  <span>Export Excel</span>
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="px-3 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded text-xs font-bold cursor-pointer"
                >
                  <span>Fermer</span>
                </button>
              </div>
            </div>

            {/* Document Imprimable (Image 2 : H15 FRIGO par famille) */}
            <div className="flex-1 min-h-0 overflow-y-auto p-6">
              <div className="bg-white border border-slate-300 shadow-xl rounded-sm p-8 max-w-4xl mx-auto printable-report print:p-0 print:border-none print:shadow-none">
                
                {/* En-tête officiel du rapport */}
                <div className="border-b-2 border-black pb-2 mb-3">
                  <h1 className="text-xl font-black italic tracking-wide text-blue-900 text-left font-serif">
                    Inventaire Chambre Froide {groupMode === 'famille' ? 'par famille' : 'par article'}
                  </h1>
                  <div className="flex justify-between items-center text-xs mt-2 font-serif font-bold">
                    <div>
                      <span className="italic mr-6">N° :</span>
                      <span>{recapSummary.nCommande}</span>
                    </div>
                    <div>
                      <span className="italic mr-4">Date :</span>
                      <span>{recapSummary.dateCommande}</span>
                    </div>
                  </div>
                </div>

                {/* Tableau officiel conforme à Image 2 */}
                <table className="w-full text-[10px] text-left border-collapse border border-black font-sans">
                  <thead>
                    <tr className="bg-slate-100 text-black uppercase font-bold border-b border-black text-center">
                      <th className="border border-black p-1 w-12 text-center">Code</th>
                      <th className="border border-black p-1 text-left min-w-[170px]">
                        {groupMode === 'famille' ? 'famille:' : 'article:'}
                      </th>
                      <th className="border border-black p-1 text-right w-14">Unite.Emb:</th>
                      <th className="border border-black p-1 text-right w-16">EMBALAGE</th>
                      <th className="border border-black p-1 text-right w-12">QTe</th>
                      <th className="border border-black p-1 text-right w-16 font-black">QteTotal</th>
                      <th className="border border-black p-1 text-right w-16">Prix.Uni</th>
                      <th className="border border-black p-1 text-right w-20 font-black">T.Ligne</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recapSummary.lignes.map((l) => (
                      <tr key={l.codeArticle} className="hover:bg-slate-50 text-[10px]">
                        <td className="border border-black p-1 text-center font-mono font-bold">
                          {l.codeArticle}
                        </td>
                        <td className="border border-black p-1 font-semibold text-slate-900">
                          {groupMode === 'famille' ? l.famille : l.article}
                        </td>
                        <td className="border border-black p-1 text-right font-mono">
                          {l.uniteEmb}
                        </td>
                        <td className="border border-black p-1 text-right font-mono font-bold">
                          {l.qteEmballage}
                        </td>
                        <td className="border border-black p-1 text-right font-mono">
                          {l.qteUnite}
                        </td>
                        <td className="border border-black p-1 text-right font-mono font-black text-blue-950">
                          {l.qteTotal}
                        </td>
                        <td className="border border-black p-1 text-right font-mono">
                          {formatAmount(l.prixUnitaireC)}
                        </td>
                        <td className="border border-black p-1 text-right font-mono font-bold text-slate-900">
                          {formatAmount(l.montantLigne)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-200 font-black text-black border-t-2 border-black">
                      <td colSpan={3} className="border border-black p-1.5 text-right uppercase">
                        TOTAL GÉNÉRAL DU FRIGO :
                      </td>
                      <td className="border border-black p-1.5 text-right font-mono">
                        {recapSummary.totalEmballages.toLocaleString()}
                      </td>
                      <td className="border border-black p-1.5"></td>
                      <td className="border border-black p-1.5 text-right font-mono">
                        {recapSummary.totalQteUnites.toLocaleString()}
                      </td>
                      <td className="border border-black p-1.5"></td>
                      <td className="border border-black p-1.5 text-right font-mono text-xs bg-slate-300 font-black">
                        {formatAmount(recapSummary.totalMontant)}
                      </td>
                    </tr>
                  </tfoot>
                </table>

                {/* Cadre de visa */}
                <div className="grid grid-cols-3 gap-4 pt-8 mt-6 border-t-2 border-black text-center text-xs">
                  <div className="border border-black p-2 h-20 flex flex-col justify-between">
                    <span className="font-bold underline uppercase text-[10px]">Visa Magasinier Frigo</span>
                  </div>
                  <div className="border border-black p-2 h-20 flex flex-col justify-between">
                    <span className="font-bold underline uppercase text-[10px]">Visa Contrôleur Inventaire</span>
                  </div>
                  <div className="border border-black p-2 h-20 flex flex-col justify-between">
                    <span className="font-bold underline uppercase text-[10px]">Visa Responsable Dépôt</span>
                  </div>
                </div>

                <div className="mt-4 text-center text-[10px] text-slate-500 italic">
                  Document officiel généré par SALGES • Inventaire physique de chambre froide
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Pied de page informatif */}
        <div className="bg-slate-100 border-t border-slate-200 px-5 py-2 flex items-center justify-between text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-cyan-500"></span>
            <span>
              Inventaire Frigo N° <strong>{frigoRecord.nCommande}</strong> • Date : <strong>{frigoRecord.dateCommande}</strong> • Valeur Totale : <strong className="text-blue-900">{formatAmount(recapSummary.totalMontant)} DH</strong>
            </span>
          </div>
          <span className="font-mono text-[11px] text-slate-500">
            {recapSummary.lignes.length} références d&apos;inventaire physique
          </span>
        </div>
      </div>
    </div>
  )
}

