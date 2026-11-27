'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowRightLeft,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  Mail,
  Plus,
  Printer,
  Search,
  Trash2,
  Truck,
  X,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import { formatAmount, formatDate } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  findEmballageRecord,
  getEmballageAbbreviation,
  type EmballageRecord,
} from '@/lib/master-dropdowns'
import { useLiveEmballages } from '@/lib/use-live-master-data'
import {
  type BonEmballageItem,
  type BonVracKey,
  type EmballageCamionRef,
  type EmballageDailyBalance,
  type EmballageDailyValuation,
  type EmballageGeneralDocument,
  type EmballageKey,
  type EmballagePriceMap,
  STACKS_PER_PALLET,
  computeBonTotalsFromPiles,
  computeGroupValuationDH,
  formatBonEmailBody,
  getBonVracCount,
  getCamionDefaults,
  queryAuditAnomalies,
  queryCamionPeriodHistory,
  queryClientPeriodHistory,
  queryMonthlySummary,
  queryPeriodDailyBalances,
  queryWeeklySummary,
  sumVidesPleinesTotals,
  toAccessDateString,
  toIsoDateString,
} from '@/lib/msAccessEmballageRetourEngine'

export type EmballageNumKey = EmballageKey

export interface EmballageColDef {
  key: EmballageNumKey
  short: string
  labelFr: string
  labelAr: string
  uKey: keyof BonEmballageItem
  qKey: keyof BonEmballageItem
  stacks: number | null
}

export const EMBALLAGE_COL_DEFS: EmballageColDef[] = [
  { key: 'c32', short: 'C24', labelFr: 'CASIER 24', labelAr: 'CASIER 24', uKey: 'c32_u', qKey: 'c32_q', stacks: STACKS_PER_PALLET.c32 },
  { key: 'ter', short: 'D40', labelFr: 'D40 HAUT', labelAr: 'D40 HAUT', uKey: 'ter_u', qKey: 'ter_q', stacks: STACKS_PER_PALLET.ter },
  { key: 'pa', short: 'PA', labelFr: 'PALETTE EN BOIS', labelAr: 'PALETTE EN BOIS', uKey: 'pa_u', qKey: 'pa_q', stacks: null },
  { key: 'cPois', short: 'TETRA', labelFr: 'Casier Tetra', labelAr: 'Casier Tetra', uKey: 'cPois_u', qKey: 'cPois_q', stacks: STACKS_PER_PALLET.cPois },
  { key: 'tHaut', short: 'C.PLF', labelFr: 'C.PLF', labelAr: 'C.PLF', uKey: 'tHaut_u', qKey: 'tHaut_q', stacks: STACKS_PER_PALLET.tHaut },
  { key: 'cLait', short: 'CAL', labelFr: 'C. A LAIT', labelAr: 'C. A LAIT', uKey: 'cLait_u', qKey: 'cLait_q', stacks: STACKS_PER_PALLET.cLait },
]

const EMBALLAGE_KEY_TO_T02: Record<EmballageNumKey, { slot: number; code: string }> = {
  c32: { slot: 1, code: '100' },
  ter: { slot: 2, code: '200' },
  tHaut: { slot: 3, code: '250' },
  cPois: { slot: 4, code: '251' },
  pa: { slot: 5, code: '252' },
  cLait: { slot: 7, code: '335' },
}

export function getDynamicEmballageColDefs(emballages?: EmballageRecord[]): EmballageColDef[] {
  if (!Array.isArray(emballages) || emballages.length === 0) return EMBALLAGE_COL_DEFS
  return EMBALLAGE_COL_DEFS.map((base) => {
    const meta = EMBALLAGE_KEY_TO_T02[base.key]
    const match = findEmballageRecord(meta.slot, emballages) || findEmballageRecord(meta.code, emballages)
    if (!match) return base
    const rawName = match.nom || base.labelFr
    return {
      ...base,
      short: getEmballageAbbreviation(match, base.short),
      labelFr: rawName,
      labelAr: rawName,
    }
  })
}

export function getColShortMap(cols: EmballageColDef[]): Record<EmballageNumKey, string> {
  const map: Record<EmballageNumKey, string> = {
    c32: 'C24',
    ter: 'D40',
    pa: 'PA',
    cPois: 'TETRA',
    tHaut: 'C.PLF',
    cLait: 'CAL',
  }
  cols.forEach((c) => {
    map[c.key] = c.short
  })
  return map
}

interface BonsSubViewProps {
  currentDate: string
  bons: BonEmballageItem[]
  camions: EmballageCamionRef[]
  convoyeurs: Array<{ id: number; nom: string; source: string }>
  prices: EmballagePriceMap
  onUpdateBons: (next: BonEmballageItem[]) => void
  onSyncDateToRetour: (bonsForDate: BonEmballageItem[]) => void
  isAr: boolean
}

export function BonsEmballageSubView({
  currentDate,
  bons,
  camions,
  convoyeurs,
  prices,
  onUpdateBons,
  onSyncDateToRetour,
  isAr,
}: BonsSubViewProps) {
  const liveEmballages = useLiveEmballages(false)
  const emballageCols = useMemo(() => getDynamicEmballageColDefs(liveEmballages), [liveEmballages])
  const colShort = useMemo(() => getColShortMap(emballageCols), [emballageCols])
  const [showAllDates, setShowAllDates] = useState(false)
  const [selectedBonId, setSelectedBonId] = useState<string>('')
  const [printBon, setPrintBon] = useState<BonEmballageItem | null>(null)

  const visibleBons = useMemo(() => {
    const filtered = showAllDates
      ? bons
      : bons.filter((b) => toAccessDateString(b.date) === toAccessDateString(currentDate))
    return [...filtered].sort((a, b) => b.numBon - a.numBon)
  }, [bons, showAllDates, currentDate])

  const selectedBon = useMemo(() => {
    return visibleBons.find((b) => b.id === selectedBonId) || visibleBons[0] || null
  }, [visibleBons, selectedBonId])

  const dayBons = useMemo(
    () => bons.filter((b) => toAccessDateString(b.date) === toAccessDateString(currentDate)),
    [bons, currentDate]
  )

  const handleAddBon = () => {
    const maxNum = bons.reduce((m, b) => Math.max(m, Number(b.numBon) || 0), 7200)
    const defaultCamion = camions.find((c) => c.camion.trim().length > 0) || {
      id: 362,
      camion: '62534-a-50',
      c32_q: 16,
      ter_q: 13,
      pa_q: 10,
      cPois_q: 19,
      tHaut_q: 16,
      cLait_q: 8,
    }
    const defaultConv = convoyeurs[0] || { id: 5, nom: 'RACHID' }
    const newBon: BonEmballageItem = {
      id: `bon-new-${Date.now()}`,
      numBon: maxNum + 1,
      date: toAccessDateString(currentDate),
      convoyeurId: defaultConv.id,
      convoyeurNom: defaultConv.nom,
      camionId: defaultCamion.id,
      camionNom: defaultCamion.camion,
      emailFait: false,
      c32: 0,
      ter: 0,
      pa: 0,
      cPois: 0,
      tHaut: 0,
      cLait: 0,
      c32_u: 0,
      ter_u: 0,
      pa_u: 0,
      cPois_u: 0,
      tHaut_u: 0,
      cLait_u: 0,
      c32_q: defaultCamion.c32_q || 16,
      ter_q: defaultCamion.ter_q || 13,
      pa_q: defaultCamion.pa_q || 10,
      cPois_q: defaultCamion.cPois_q || 19,
      tHaut_q: defaultCamion.tHaut_q || 16,
      cLait_q: defaultCamion.cLait_q || 8,
    }
    onUpdateBons([...bons, newBon])
    setSelectedBonId(newBon.id)
  }

  const updateBon = (id: string, patch: Partial<BonEmballageItem>, recalcPiles = false) => {
    onUpdateBons(
      bons.map((b) => {
        if (b.id !== id) return b
        const merged = { ...b, ...patch }
        return recalcPiles ? computeBonTotalsFromPiles(merged) : merged
      })
    )
  }

  const deleteBon = (id: string) => {
    onUpdateBons(bons.filter((b) => b.id !== id))
  }

  const handleCamionChange = (bon: BonEmballageItem, nextCamionId: number) => {
    const defs = getCamionDefaults(nextCamionId, camions)
    updateBon(
      bon.id,
      {
        camionId: defs.camionId,
        camionNom: defs.camionNom || bon.camionNom,
        c32_q: defs.c32_q,
        ter_q: defs.ter_q,
        pa_q: defs.pa_q,
        cPois_q: defs.cPois_q,
        tHaut_q: defs.tHaut_q,
        cLait_q: defs.cLait_q,
      },
      true
    )
  }

  const handleCopyEmailAndMarkSent = async (bon: BonEmballageItem) => {
    const body = formatBonEmailBody(bon, prices, liveEmballages)
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(body)
      }
      updateBon(bon.id, { emailFait: true })
      toast.success(
        isAr
          ? `تم نسخ نص إيميل السند رقم ${bon.numBon} وتأكيد الإرسال ✓`
          : `Texte email du Bon N° ${bon.numBon} copié et marqué envoyé ✓`
      )
    } catch {
      updateBon(bon.id, { emailFait: true })
      toast.info(isAr ? 'تم تأكيد حالة الإرسال EMAILFAIT' : 'Statut Email marqué envoyé')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={!showAllDates ? 'default' : 'outline'}
            onClick={() => setShowAllDates(false)}
          >
            {isAr ? `سندات اليوم (${dayBons.length})` : `Bons du ${formatDate(currentDate)} (${dayBons.length})`}
          </Button>
          <Button
            size="sm"
            variant={showAllDates ? 'default' : 'outline'}
            onClick={() => setShowAllDates(true)}
          >
            {isAr ? `كل السندات (${bons.length})` : `Tous les bons (${bons.length})`}
          </Button>
          <Link
            href="/admin/personnel"
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800 px-2 py-1 rounded bg-blue-50 border border-blue-200"
          >
            {isAr ? 'إدارة البائعين ↗' : 'Gérer Vendeurs ↗'}
            <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="border-emerald-300 text-emerald-700 hover:bg-emerald-50"
            onClick={() => onSyncDateToRetour(dayBons)}
            disabled={dayBons.length === 0}
          >
            <ArrowRightLeft className="h-4 w-4 mr-1.5" />
            {isAr ? 'ترحيل سندات اليوم إلى Retour المصنع' : 'Importer vers Retours du jour'}
          </Button>
          <Button size="sm" onClick={handleAddBon} className="bg-blue-600 hover:bg-blue-700 text-white">
            <Plus className="h-4 w-4 mr-1.5" />
            {isAr ? 'سند مصنع جديد [Bon]' : 'Nouveau Bon Usine'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Liste des Bons */}
        <div className="lg:col-span-5 border border-slate-200 rounded-xl overflow-hidden bg-white">
          <div className="px-3 py-2 bg-slate-100 border-b border-slate-200 text-xs font-semibold text-slate-700 flex justify-between">
            <span>{isAr ? 'لائحة سندات المصنع [bon_embalage]' : 'Liste des Bons [bon_embalage]'}</span>
            <span>{visibleBons.length} {isAr ? 'سند' : 'bon(s)'}</span>
          </div>
          <div className="max-h-[440px] overflow-y-auto divide-y divide-slate-100">
            {visibleBons.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                {isAr ? 'لا يوجد أي سند إرسال للمصنع في هذا التاريخ' : 'Aucun bon usine pour cette date'}
              </div>
            ) : (
              visibleBons.map((b) => {
                const isActive = selectedBon?.id === b.id
                const valDH = computeGroupValuationDH(b, prices)
                return (
                  <div
                    key={b.id}
                    onClick={() => setSelectedBonId(b.id)}
                    className={`p-3 cursor-pointer transition-colors ${
                      isActive ? 'bg-blue-50 border-l-4 border-l-blue-600' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-bold text-sm text-slate-900">
                        N° {b.numBon} <span className="font-normal text-xs text-slate-500">• {formatDate(b.date)}</span>
                      </div>
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                          b.emailFait ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {b.emailFait ? 'Email OK' : 'Email attente'}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-slate-600">
                      <span className="truncate font-medium">
                        {b.camionNom || `#${b.camionId}`} — {b.convoyeurNom || '—'}
                      </span>
                      <span className="font-semibold text-blue-700">{formatAmount(valDH)} DH</span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500 flex flex-wrap gap-2">
                      {b.c32 > 0 && <span>{colShort.c32}: {b.c32}</span>}
                      {b.ter > 0 && <span>{colShort.ter}: {b.ter}</span>}
                      {b.cPois > 0 && <span>{colShort.cPois}: {b.cPois}</span>}
                      {b.tHaut > 0 && <span>{colShort.tHaut}: {b.tHaut}</span>}
                      {b.cLait > 0 && <span>{colShort.cLait}: {b.cLait}</span>}
                      {b.pa > 0 && <span className="font-semibold text-slate-700">{colShort.pa}: {b.pa}</span>}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>

        {/* Calculateur Palettes / Détail Bon */}
        <div className="lg:col-span-7 border border-slate-200 rounded-xl bg-white p-4 space-y-4">
          {selectedBon ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <div>
                  <h4 className="font-bold text-slate-900 flex items-center gap-2">
                    <Truck className="h-4 w-4 text-blue-600" />
                    {isAr ? `تفاصيل السند وحاسبة الباليتات — رقم ${selectedBon.numBon}` : `Calculateur Palettes — Bon N° ${selectedBon.numBon}`}
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {colShort.c32}/{colShort.ter}/{colShort.tHaut} = (Pal × 8 × H) + Vrac • {colShort.cPois}/{colShort.cLait} = (Pal × 10 × H) + Vrac • {colShort.pa} = Σ Palettes + {colShort.pa} vides
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleCopyEmailAndMarkSent(selectedBon)}
                    className="border-blue-300 text-blue-700 hover:bg-blue-50"
                    title="Copier le récapitulatif e-mail pour l'Usine Danone"
                  >
                    <Copy className="h-3.5 w-3.5 mr-1" />
                    {isAr ? 'نسخ نص الإيميل' : 'Copier Email'}
                  </Button>
                  <Button
                    size="sm"
                    variant={selectedBon.emailFait ? 'default' : 'outline'}
                    onClick={() => updateBon(selectedBon.id, { emailFait: !selectedBon.emailFait })}
                    className={selectedBon.emailFait ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : ''}
                  >
                    <Mail className="h-3.5 w-3.5 mr-1" />
                    {selectedBon.emailFait ? 'Email OK' : 'EMAILFAIT'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setPrintBon(selectedBon)}
                  >
                    <Printer className="h-3.5 w-3.5 mr-1" />
                    {isAr ? 'طباعة' : 'Bon'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-red-600 hover:bg-red-50"
                    onClick={() => deleteBon(selectedBon.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">N° Bon & Date</label>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      className="w-24 rounded-lg border border-slate-300 px-2 py-1.5 font-semibold"
                      value={selectedBon.numBon}
                      onChange={(e) => updateBon(selectedBon.id, { numBon: Number(e.target.value) || 0 })}
                    />
                    <input
                      type="date"
                      className="flex-1 rounded-lg border border-slate-300 px-2 py-1.5"
                      value={toIsoDateString(selectedBon.date)}
                      onChange={(e) => updateBon(selectedBon.id, { date: toAccessDateString(e.target.value) })}
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    {isAr ? 'الشاحنة [Camion]' : 'Camion Usine'}
                  </label>
                  <select
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 bg-white"
                    value={selectedBon.camionId}
                    onChange={(e) => handleCamionChange(selectedBon, Number(e.target.value))}
                  >
                    {!camions.some((c) => c.id === selectedBon.camionId) && (
                      <option value={selectedBon.camionId}>
                        {selectedBon.camionNom || `Camion #${selectedBon.camionId}`}
                      </option>
                    )}
                    {camions
                      .filter((c) => c.camion && c.camion.trim().length > 0)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.camion}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    {isAr ? 'البائع / المرافق [Convoyeur]' : 'Vendeur / Convoyeur'}
                  </label>
                  <select
                    className="w-full rounded-lg border border-slate-300 px-2 py-1.5 bg-white"
                    value={selectedBon.convoyeurNom}
                    onChange={(e) => {
                      const found = convoyeurs.find((x) => x.nom === e.target.value)
                      updateBon(selectedBon.id, {
                        convoyeurId: found?.id || selectedBon.convoyeurId,
                        convoyeurNom: e.target.value,
                      })
                    }}
                  >
                    {selectedBon.convoyeurNom && !convoyeurs.some((c) => c.nom === selectedBon.convoyeurNom) && (
                      <option value={selectedBon.convoyeurNom}>{selectedBon.convoyeurNom}</option>
                    )}
                    {convoyeurs.map((c) => (
                      <option key={`${c.source}-${c.id}-${c.nom}`} value={c.nom}>
                        {c.nom}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-xs">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="p-2 text-left">{isAr ? 'النوع' : 'Type Emballage'}</th>
                      <th className="p-2 text-center">{isAr ? 'الباليتات (_u)' : 'Palettes (_u)'}</th>
                      <th className="p-2 text-center">{isAr ? 'أكوام' : 'Piles'}</th>
                      <th className="p-2 text-center">{isAr ? 'الارتفاع (_q)' : 'Hauteur (_q)'}</th>
                      <th className="p-2 text-center">{isAr ? '+ فائض (Vrac)' : '+ Vrac'}</th>
                      <th className="p-2 text-right">{isAr ? 'الإجمالي' : 'Total Final'}</th>
                      <th className="p-2 text-right">{isAr ? 'القيمة DH' : 'Valeur DH'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {emballageCols.map((col) => {
                      const uVal = Number(selectedBon[col.uKey]) || 0
                      const qVal = Number(selectedBon[col.qKey]) || 0
                      const totalVal = Number(selectedBon[col.key]) || 0
                      const vracVal = col.key !== 'pa' ? getBonVracCount(selectedBon, col.key as BonVracKey) : 0
                      const rowDH = totalVal * prices[col.key]
                      return (
                        <tr key={col.key} className="hover:bg-slate-50">
                          <td className="p-2 font-semibold text-slate-800">
                            {col.short} <span className="font-normal text-slate-500">({col.labelFr})</span>
                          </td>
                          <td className="p-2 text-center">
                            <input
                              type="number"
                              min={0}
                              onFocus={(e) => e.target.select()}
                              className="w-16 text-center rounded border border-slate-300 px-1.5 py-1 font-semibold"
                              value={uVal}
                              onChange={(e) =>
                                updateBon(
                                  selectedBon.id,
                                  { [col.uKey]: Number(e.target.value) || 0 } as Partial<BonEmballageItem>,
                                  true
                                )
                              }
                            />
                          </td>
                          <td className="p-2 text-center text-slate-500 font-mono">
                            {col.stacks ? `×${col.stacks}` : '+base'}
                          </td>
                          <td className="p-2 text-center">
                            {col.stacks ? (
                              <input
                                type="number"
                                min={0}
                                onFocus={(e) => e.target.select()}
                                className="w-14 text-center rounded border border-slate-300 px-1.5 py-1"
                                value={qVal}
                                onChange={(e) =>
                                  updateBon(
                                    selectedBon.id,
                                    { [col.qKey]: Number(e.target.value) || 0 } as Partial<BonEmballageItem>,
                                    true
                                  )
                                }
                              />
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="p-2 text-center">
                            {col.key !== 'pa' ? (
                              <input
                                type="number"
                                min={0}
                                onFocus={(e) => e.target.select()}
                                className={`w-16 text-center rounded border px-1.5 py-1 ${
                                  vracVal > 0 ? 'border-amber-300 bg-amber-50 font-semibold text-amber-800' : 'border-slate-200'
                                }`}
                                value={vracVal}
                                onChange={(e) => {
                                  const nextVrac = Math.max(0, Number(e.target.value) || 0)
                                  const currentVrac = {
                                    ...(selectedBon.vrac || {}),
                                    [col.key]: nextVrac,
                                  }
                                  updateBon(selectedBon.id, { vrac: currentVrac }, true)
                                }}
                              />
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="p-2 text-right">
                            <input
                              type="number"
                              min={0}
                              onFocus={(e) => e.target.select()}
                              className="w-20 text-right rounded border border-blue-200 bg-blue-50/50 px-2 py-1 font-bold text-blue-900"
                              value={totalVal}
                              onChange={(e) => {
                                const typedTotal = Math.max(0, Number(e.target.value) || 0)
                                if (col.key !== 'pa' && col.stacks) {
                                  const base = uVal * col.stacks * (qVal || 1)
                                  const derivedVrac = uVal > 0 ? Math.max(0, typedTotal - base) : typedTotal
                                  updateBon(selectedBon.id, {
                                    [col.key]: typedTotal,
                                    vrac: { ...(selectedBon.vrac || {}), [col.key]: derivedVrac },
                                  } as Partial<BonEmballageItem>)
                                } else {
                                  updateBon(selectedBon.id, {
                                    [col.key]: typedTotal,
                                  } as Partial<BonEmballageItem>)
                                }
                              }}
                            />
                          </td>
                          <td className="p-2 text-right font-semibold text-slate-700">
                            {formatAmount(rowDH)} DH
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot className="bg-slate-900 text-white font-bold">
                    <tr>
                      <td colSpan={5} className="p-2 text-right">
                        {isAr ? 'مجموع قيمة السند:' : 'Valorisation Totale Bon:'}
                      </td>
                      <td className="p-2 text-right">
                        {selectedBon.c32 + selectedBon.ter + selectedBon.cPois + selectedBon.tHaut + selectedBon.cLait + selectedBon.pa} u.
                      </td>
                      <td className="p-2 text-right text-emerald-300">
                        {formatAmount(computeGroupValuationDH(selectedBon, prices))} DH
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </>
          ) : (
            <div className="p-8 text-center text-sm text-slate-500">
              {isAr ? 'اختر سنداً من القائمة أو أنشئ سنداً جديداً' : 'Sélectionnez ou créez un bon usine'}
            </div>
          )}
        </div>
      </div>

      {/* Modal Impression Bon Usine Individuel */}
      {printBon && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto print:bg-white print:p-0 print:static">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-6 space-y-4 print:shadow-none print:rounded-none">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 print:hidden">
              <h3 className="font-bold text-slate-900">
                {isAr ? `معاينة وصل المصنع رقم ${printBon.numBon}` : `Bon d'Expédition Usine N° ${printBon.numBon}`}
              </h3>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => window.print()} className="bg-blue-600 hover:bg-blue-700 text-white">
                  <Printer className="h-4 w-4 mr-1" />
                  {isAr ? 'طباعة' : 'Imprimer'}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setPrintBon(null)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="border-2 border-slate-900 rounded-lg p-4 space-y-4">
              <div className="flex justify-between items-start border-b border-slate-300 pb-3">
                <div>
                  <h2 className="text-lg font-black text-slate-900">BON D'EXPÉDITION EMBALLAGES USINE</h2>
                  <p className="text-xs text-slate-600">Dépôt Bouzazar (SALGES Nador) → Usine Danone</p>
                </div>
                <div className="text-right text-xs">
                  <div className="text-base font-black">BON N° {printBon.numBon}</div>
                  <div>Date: <strong>{formatDate(printBon.date)}</strong></div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-2.5 rounded border border-slate-200">
                <div>Camion Usine: <strong>{printBon.camionNom || `#${printBon.camionId}`}</strong></div>
                <div>Vendeur / Convoyeur: <strong>{printBon.convoyeurNom || '—'}</strong></div>
              </div>

              <table className="w-full text-xs border-collapse border border-slate-400">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-300 p-2 text-left">Emballage</th>
                    <th className="border border-slate-300 p-2 text-center">Palettes (_u)</th>
                    <th className="border border-slate-300 p-2 text-center">Hauteur (_q)</th>
                    <th className="border border-slate-300 p-2 text-center">Vrac (+)</th>
                    <th className="border border-slate-300 p-2 text-right">Quantité Totale</th>
                    <th className="border border-slate-300 p-2 text-right">Valeur DH</th>
                  </tr>
                </thead>
                <tbody>
                  {emballageCols.map((col) => {
                    const tot = Number(printBon[col.key]) || 0
                    const uVal = Number(printBon[col.uKey]) || 0
                    if (tot === 0 && uVal === 0) return null
                    const vracVal = col.key !== 'pa' ? getBonVracCount(printBon, col.key as BonVracKey) : 0
                    return (
                      <tr key={col.key}>
                        <td className="border border-slate-300 p-2 font-semibold">{col.short} ({col.labelFr})</td>
                        <td className="border border-slate-300 p-2 text-center">{uVal}</td>
                        <td className="border border-slate-300 p-2 text-center">{col.stacks ? Number(printBon[col.qKey]) || 0 : '—'}</td>
                        <td className="border border-slate-300 p-2 text-center">{col.key !== 'pa' ? vracVal : '—'}</td>
                        <td className="border border-slate-300 p-2 text-right font-bold">{tot}</td>
                        <td className="border border-slate-300 p-2 text-right">{formatAmount(tot * prices[col.key])}</td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot className="bg-slate-900 text-white font-bold">
                  <tr>
                    <td colSpan={4} className="border border-slate-700 p-2 text-right">TOTAL BON USINE</td>
                    <td className="border border-slate-700 p-2 text-right">
                      {printBon.c32 + printBon.ter + printBon.cPois + printBon.tHaut + printBon.cLait + printBon.pa} u.
                    </td>
                    <td className="border border-slate-700 p-2 text-right">
                      {formatAmount(computeGroupValuationDH(printBon, prices))} DH
                    </td>
                  </tr>
                </tfoot>
              </table>

              <div className="grid grid-cols-2 gap-6 pt-4 text-center text-xs">
                <div>
                  <p className="font-bold">Signature Vendeur Usine</p>
                  <div className="h-12 border-b border-dashed border-slate-400 mt-2" />
                </div>
                <div>
                  <p className="font-bold">Contrôleur Dépôt</p>
                  <div className="h-12 border-b border-dashed border-slate-400 mt-2" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

interface RapportsSubViewProps {
  documents: EmballageGeneralDocument[]
  bons: BonEmballageItem[]
  prices: EmballagePriceMap
  onJumpToDoc: (idGeneral: number) => void
  isAr: boolean
}

export function RapportsEmballageSubView({
  documents,
  bons,
  prices,
  onJumpToDoc,
  isAr,
}: RapportsSubViewProps) {
  const liveEmballages = useLiveEmballages(false)
  const emballageCols = useMemo(() => getDynamicEmballageColDefs(liveEmballages), [liveEmballages])
  const colShort = useMemo(() => getColShortMap(emballageCols), [emballageCols])
  const [subReport, setSubReport] = useState<'daily' | 'weekly' | 'monthly' | 'client' | 'camion' | 'audit'>('daily')
  const [dateStart, setDateStart] = useState<string>('')
  const [dateEnd, setDateEnd] = useState<string>('')
  const [searchFilter, setSearchFilter] = useState<string>('')

  const startDmy = dateStart ? toAccessDateString(dateStart) : undefined
  const endDmy = dateEnd ? toAccessDateString(dateEnd) : undefined

  const dailyRows = useMemo(
    () => queryPeriodDailyBalances(documents, startDmy, endDmy, prices),
    [documents, startDmy, endDmy, prices]
  )
  const weeklyRows = useMemo(
    () => queryWeeklySummary(documents, startDmy, endDmy, prices),
    [documents, startDmy, endDmy, prices]
  )
  const monthlyRows = useMemo(
    () => queryMonthlySummary(documents, startDmy, endDmy, prices),
    [documents, startDmy, endDmy, prices]
  )
  const clientRows = useMemo(() => {
    const all = queryClientPeriodHistory(documents, startDmy, endDmy, prices)
    const q = searchFilter.trim().toLowerCase()
    return q ? all.filter((r) => r.clientNom.toLowerCase().includes(q)) : all
  }, [documents, startDmy, endDmy, prices, searchFilter])
  const camionRows = useMemo(() => {
    const all = queryCamionPeriodHistory(documents, bons, startDmy, endDmy, prices)
    const q = searchFilter.trim().toLowerCase()
    return q
      ? all.filter((r) => r.camionNom.toLowerCase().includes(q) || r.convoyeurNom.toLowerCase().includes(q))
      : all
  }, [documents, bons, startDmy, endDmy, prices, searchFilter])
  const auditRows = useMemo(
    () => queryAuditAnomalies(documents, bons, prices),
    [documents, bons, prices]
  )

  const dailyTotals = useMemo(
    () =>
      dailyRows.reduce(
        (acc, r) => ({
          gro: acc.gro + r.grossisteTotals.totalG,
          ret: acc.ret + r.retourTotals.totalG,
          gar: acc.gar + r.resteGarageTotals.totalG,
          c32: acc.c32 + r.balance.c32,
          ter: acc.ter + r.balance.ter,
          pa: acc.pa + r.balance.pa,
          cPois: acc.cPois + r.balance.cPois,
          tHaut: acc.tHaut + r.balance.tHaut,
          cLait: acc.cLait + r.balance.cLait,
          brute: acc.brute + r.balance.brute,
          dh: acc.dh + r.balanceDH,
        }),
        { gro: 0, ret: 0, gar: 0, c32: 0, ter: 0, pa: 0, cPois: 0, tHaut: 0, cLait: 0, brute: 0, dh: 0 }
      ),
    [dailyRows]
  )

  const activePeriodRows = subReport === 'weekly' ? weeklyRows : monthlyRows
  const periodGroupTotals = useMemo(
    () =>
      activePeriodRows.reduce(
        (acc, r) => ({
          days: acc.days + r.daysCount,
          c32Ec: acc.c32Ec + (-r.grossistes.c32 + r.retours.c32 + r.resteGarage.c32),
          terEc: acc.terEc + (-r.grossistes.ter + r.retours.ter + r.resteGarage.ter),
          cPoisEc: acc.cPoisEc + (-r.grossistes.cPois + r.retours.cPois + r.resteGarage.cPois),
          gro: acc.gro + r.grossistes.totalG,
          ret: acc.ret + r.retours.totalG,
          gar: acc.gar + r.resteGarage.totalG,
          brute: acc.brute + r.balanceBrute,
          dh: acc.dh + r.balanceDH,
        }),
        { days: 0, c32Ec: 0, terEc: 0, cPoisEc: 0, gro: 0, ret: 0, gar: 0, brute: 0, dh: 0 }
      ),
    [activePeriodRows]
  )

  const clientTotals = useMemo(
    () =>
      clientRows.reduce(
        (acc, r) => ({
          passages: acc.passages + r.passages,
          c32: acc.c32 + r.c32,
          ter: acc.ter + r.ter,
          pa: acc.pa + r.pa,
          cPois: acc.cPois + r.cPois,
          tHaut: acc.tHaut + r.tHaut,
          cLait: acc.cLait + r.cLait,
          totalG: acc.totalG + r.totalG,
          valeurDH: acc.valeurDH + r.valeurDH,
        }),
        { passages: 0, c32: 0, ter: 0, pa: 0, cPois: 0, tHaut: 0, cLait: 0, totalG: 0, valeurDH: 0 }
      ),
    [clientRows]
  )

  const camionTotals = useMemo(
    () =>
      camionRows.reduce(
        (acc, r) => ({
          bons: acc.bons + r.bonsCount + r.retoursCount,
          c32: acc.c32 + r.c32,
          ter: acc.ter + r.ter,
          pa: acc.pa + r.pa,
          cPois: acc.cPois + r.cPois,
          tHaut: acc.tHaut + r.tHaut,
          cLait: acc.cLait + r.cLait,
          totalG: acc.totalG + r.totalG,
          valeurDH: acc.valeurDH + r.valeurDH,
        }),
        { bons: 0, c32: 0, ter: 0, pa: 0, cPois: 0, tHaut: 0, cLait: 0, totalG: 0, valeurDH: 0 }
      ),
    [camionRows]
  )

  const subReportTitles: Record<typeof subReport, string> = {
    daily: isAr ? 'التقرير اليومي [total]' : 'État Journalier [total]',
    weekly: isAr ? 'التقرير الأسبوعي [teste]' : 'Récapitulatif Hebdomadaire [teste]',
    monthly: isAr ? 'التقرير الشهري [total_mois]' : 'Récapitulatif Mensuel [total_mois]',
    client: isAr ? 'التقرير حسب الوكالة [periode]' : 'Mouvements par Agence / Grossiste',
    camion: isAr ? 'التقرير حسب الشاحنة [mekhnass]' : 'Expéditions Usine par Camion',
    audit: isAr ? 'تنبيهات الرقابة والتدقيق' : 'Audit & Contrôle des Anomalies',
  }

  const handleExportActiveReport = () => {
    const wb = XLSX.utils.book_new()
    let data: any[] = []
    if (subReport === 'daily') {
      data = dailyRows.map((r) => ({
        ID: r.idGeneral,
        Date: formatDate(r.date),
        Statut: r.valida ? 'Validé' : 'Brouillon',
        Grossistes_Total: r.grossisteTotals.totalG,
        Retour_Usine: r.retourTotals.totalG,
        Reste_Garage: r.resteGarageTotals.totalG,
        [`Ecart_${colShort.c32}`]: r.balance.c32,
        [`Ecart_${colShort.ter}`]: r.balance.ter,
        [`Ecart_${colShort.pa}`]: r.balance.pa,
        [`Ecart_${colShort.cPois}`]: r.balance.cPois,
        [`Ecart_${colShort.tHaut}`]: r.balance.tHaut,
        [`Ecart_${colShort.cLait}`]: r.balance.cLait,
        Ecart_Brute: r.balance.brute,
        Ecart_DH: r.balanceDH,
      }))
    } else if (subReport === 'weekly' || subReport === 'monthly') {
      const src = subReport === 'weekly' ? weeklyRows : monthlyRows
      data = src.map((r) => ({
        Periode: r.label,
        Jours: r.daysCount,
        Grossistes_Casiers: r.grossistes.brute,
        Retour_Usine_Casiers: r.retours.brute,
        Reste_Garage_Casiers: r.resteGarage.brute,
        Ecart_Brute: r.balanceBrute,
        Ecart_DH: r.balanceDH,
      }))
    } else if (subReport === 'client') {
      data = clientRows.map((r) => ({
        Client_Agence: r.clientNom,
        Passages: r.passages,
        [colShort.c32]: r.c32,
        [colShort.ter]: r.ter,
        [colShort.pa]: r.pa,
        [colShort.cPois]: r.cPois,
        [colShort.tHaut]: r.tHaut,
        [colShort.cLait]: r.cLait,
        Total_Unites: r.totalG,
        Valeur_DH: r.valeurDH,
      }))
    } else if (subReport === 'camion') {
      data = camionRows.map((r) => ({
        Camion: r.camionNom,
        Convoyeur: r.convoyeurNom,
        Nb_Bons: r.bonsCount,
        [colShort.c32]: r.c32,
        [colShort.ter]: r.ter,
        [colShort.pa]: r.pa,
        [colShort.cPois]: r.cPois,
        [colShort.tHaut]: r.tHaut,
        [colShort.cLait]: r.cLait,
        Total_Unites: r.totalG,
        Valeur_DH: r.valeurDH,
      }))
    } else {
      data = auditRows.map((a) => ({
        ID: a.idGeneral,
        Date: formatDate(a.date),
        Type: a.type,
        Gravite: a.severity,
        Ecart_Brute: a.balanceBrute,
        Ecart_DH: a.balanceDH,
        Message: isAr ? a.messageAr : a.messageFr,
      }))
    }
    const ws = XLSX.utils.json_to_sheet(data)
    XLSX.utils.book_append_sheet(wb, ws, `Rapport_${subReport}`)
    XLSX.writeFile(wb, `SALGES_Emballages_Rapport_${subReport}.xlsx`)
  }

  return (
    <div className="space-y-4">
      <div className="hidden print:flex justify-between items-center border-b-2 border-slate-900 pb-2 mb-3">
        <div>
          <h2 className="text-base font-black text-slate-900">
            SALGES NADOR — RAPPORT PÉRIODIQUE EMBALLAGES
          </h2>
          <p className="text-xs font-semibold text-slate-700">{subReportTitles[subReport]}</p>
        </div>
        <div className="text-right text-xs text-slate-700">
          <div>
            Période :{' '}
            <strong>
              {startDmy ? formatDate(startDmy) : 'Début'} → {endDmy ? formatDate(endDmy) : 'Fin'}
            </strong>
          </div>
          <div>Édité le {formatDate(new Date().toISOString().slice(0, 10))}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3 print:hidden">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'daily', label: isAr ? 'يومي [total]' : 'Journalier [total]' },
              { id: 'weekly', label: isAr ? 'أسبوعي [teste]' : 'Hebdo [teste]' },
              { id: 'monthly', label: isAr ? 'شهري [total_mois]' : 'Mensuel [total_mois]' },
              { id: 'client', label: isAr ? 'حسب الوكالة [periode]' : 'Par Agence [periode]' },
              { id: 'camion', label: isAr ? 'حسب الشاحنة [mekhnass]' : 'Par Camion [mekhnass]' },
              { id: 'audit', label: isAr ? `تنبيهات الرقابة (${auditRows.length})` : `Audit & Alertes (${auditRows.length})` },
            ] as const
          ).map((item) => (
            <Button
              key={item.id}
              size="sm"
              variant={subReport === item.id ? 'default' : 'outline'}
              onClick={() => setSubReport(item.id)}
              className={
                item.id === 'audit' && subReport !== 'audit' && auditRows.length > 0
                  ? 'border-amber-300 text-amber-800 bg-amber-50 hover:bg-amber-100'
                  : ''
              }
            >
              {item.id === 'audit' && <AlertTriangle className="h-3.5 w-3.5 mr-1" />}
              {item.label}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1">
            <span className="text-slate-500 font-medium">{isAr ? 'من:' : 'Du:'}</span>
            <input
              type="date"
              className="rounded-lg border border-slate-300 px-2 py-1 bg-white"
              value={dateStart}
              onChange={(e) => setDateStart(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-1">
            <span className="text-slate-500 font-medium">{isAr ? 'إلى:' : 'Au:'}</span>
            <input
              type="date"
              className="rounded-lg border border-slate-300 px-2 py-1 bg-white"
              value={dateEnd}
              onChange={(e) => setDateEnd(e.target.value)}
            />
          </div>
          {(dateStart || dateEnd || searchFilter) && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setDateStart('')
                setDateEnd('')
                setSearchFilter('')
              }}
            >
              {isAr ? 'إعادة ضبط' : 'Réinitialiser'}
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={handleExportActiveReport}>
            <FileSpreadsheet className="h-4 w-4 mr-1 text-emerald-600" />
            Excel
          </Button>
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4 mr-1 text-slate-700" />
            {isAr ? 'طباعة A4' : 'Imprimer A4'}
          </Button>
        </div>
      </div>

      {(subReport === 'client' || subReport === 'camion') && (
        <div className="relative max-w-sm print:hidden">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder={isAr ? 'بحث باسم الوكالة أو الشاحنة...' : 'Filtrer par agence, client ou camion...'}
            className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-300 bg-white"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
          />
        </div>
      )}

      <div className="border border-slate-200 rounded-xl overflow-x-auto bg-white print:border-slate-400">
        {subReport === 'daily' && (
          <table className="w-full text-xs">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="p-2.5 text-left">ID</th>
                <th className="p-2.5 text-left">{isAr ? 'التاريخ' : 'Date'}</th>
                <th className="p-2.5 text-center">{isAr ? 'الحالة' : 'Statut'}</th>
                <th className="p-2.5 text-right">{isAr ? 'الأمس+الوكالات' : 'Veille+Agences'}</th>
                <th className="p-2.5 text-right">{isAr ? 'مرسل للمصنع' : 'Envoi Usine'}</th>
                <th className="p-2.5 text-right">{isAr ? 'المرآب' : 'Reste Garage'}</th>
                <th className="p-2.5 text-right">Éc. {colShort.c32}</th>
                <th className="p-2.5 text-right">Éc. {colShort.ter}</th>
                <th className="p-2.5 text-right">Éc. {colShort.pa}</th>
                <th className="p-2.5 text-right">Éc. {colShort.cPois}</th>
                <th className="p-2.5 text-right">Éc. {colShort.tHaut}</th>
                <th className="p-2.5 text-right">Éc. {colShort.cLait}</th>
                <th className="p-2.5 text-right font-bold">{isAr ? 'الفرق Brute' : 'Écart Brute'}</th>
                <th className="p-2.5 text-right font-bold">{isAr ? 'القيمة DH' : 'Écart DH'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dailyRows.map((r) => (
                <tr
                  key={r.idGeneral}
                  onClick={() => onJumpToDoc(r.idGeneral)}
                  className="hover:bg-blue-50/70 cursor-pointer transition-colors"
                >
                  <td className="p-2 font-mono text-slate-500">#{r.idGeneral}</td>
                  <td className="p-2 font-semibold text-blue-700 underline decoration-dotted">{formatDate(r.date)}</td>
                  <td className="p-2 text-center">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                        r.valida ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                      }`}
                    >
                      {r.valida ? 'Validé' : 'En cours'}
                    </span>
                  </td>
                  <td className="p-2 text-right font-medium">{r.grossisteTotals.totalG}</td>
                  <td className="p-2 text-right text-blue-700">{r.retourTotals.totalG}</td>
                  <td className="p-2 text-right text-indigo-700">{r.resteGarageTotals.totalG}</td>
                  <td className="p-2 text-right">{r.balance.c32}</td>
                  <td className="p-2 text-right">{r.balance.ter}</td>
                  <td className="p-2 text-right">{r.balance.pa}</td>
                  <td className="p-2 text-right">{r.balance.cPois}</td>
                  <td className="p-2 text-right">{r.balance.tHaut}</td>
                  <td className="p-2 text-right">{r.balance.cLait}</td>
                  <td
                    className={`p-2 text-right font-bold ${
                      r.balance.brute === 0 ? 'text-emerald-600' : r.balance.brute < 0 ? 'text-red-600' : 'text-amber-600'
                    }`}
                  >
                    {r.balance.brute > 0 ? `+${r.balance.brute}` : r.balance.brute}
                  </td>
                  <td className="p-2 text-right font-semibold">{formatAmount(r.balanceDH)} DH</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-900 text-white font-bold">
              <tr>
                <td colSpan={3} className="p-2.5 text-left">
                  {isAr ? `المجموع (${dailyRows.length} يوم)` : `TOTAL PÉRIODE (${dailyRows.length} j.)`}
                </td>
                <td className="p-2.5 text-right">{dailyTotals.gro}</td>
                <td className="p-2.5 text-right text-sky-300">{dailyTotals.ret}</td>
                <td className="p-2.5 text-right text-indigo-300">{dailyTotals.gar}</td>
                <td className="p-2.5 text-right">{dailyTotals.c32}</td>
                <td className="p-2.5 text-right">{dailyTotals.ter}</td>
                <td className="p-2.5 text-right">{dailyTotals.pa}</td>
                <td className="p-2.5 text-right">{dailyTotals.cPois}</td>
                <td className="p-2.5 text-right">{dailyTotals.tHaut}</td>
                <td className="p-2.5 text-right">{dailyTotals.cLait}</td>
                <td className={`p-2.5 text-right ${dailyTotals.brute === 0 ? 'text-emerald-300' : 'text-amber-300'}`}>
                  {dailyTotals.brute > 0 ? `+${dailyTotals.brute}` : dailyTotals.brute}
                </td>
                <td className="p-2.5 text-right text-emerald-300">{formatAmount(dailyTotals.dh)} DH</td>
              </tr>
            </tfoot>
          </table>
        )}

        {(subReport === 'weekly' || subReport === 'monthly') && (
          <table className="w-full text-xs">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="p-2.5 text-left">{subReport === 'weekly' ? 'Semaine [teste]' : 'Mois [total_mois]'}</th>
                <th className="p-2.5 text-center">Jours</th>
                <th className="p-2.5 text-right">{colShort.c32} (Éc.)</th>
                <th className="p-2.5 text-right">{colShort.ter} (Éc.)</th>
                <th className="p-2.5 text-right">{colShort.cPois} (Éc.)</th>
                <th className="p-2.5 text-right">Grossistes Total</th>
                <th className="p-2.5 text-right">Envoi Usine</th>
                <th className="p-2.5 text-right">Reste Garage</th>
                <th className="p-2.5 text-right font-bold">Écart Brute</th>
                <th className="p-2.5 text-right font-bold">Valeur DH</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activePeriodRows.map((r) => (
                <tr key={r.key} className="hover:bg-slate-50">
                  <td className="p-2.5 font-semibold text-slate-900">{r.label}</td>
                  <td className="p-2.5 text-center">{r.daysCount}</td>
                  <td className="p-2.5 text-right">{-r.grossistes.c32 + r.retours.c32 + r.resteGarage.c32}</td>
                  <td className="p-2.5 text-right">{-r.grossistes.ter + r.retours.ter + r.resteGarage.ter}</td>
                  <td className="p-2.5 text-right">{-r.grossistes.cPois + r.retours.cPois + r.resteGarage.cPois}</td>
                  <td className="p-2.5 text-right">{r.grossistes.totalG}</td>
                  <td className="p-2.5 text-right text-blue-700">{r.retours.totalG}</td>
                  <td className="p-2.5 text-right text-indigo-700">{r.resteGarage.totalG}</td>
                  <td className={`p-2.5 text-right font-bold ${r.balanceBrute === 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {r.balanceBrute}
                  </td>
                  <td className="p-2.5 text-right font-semibold">{formatAmount(r.balanceDH)} DH</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-900 text-white font-bold">
              <tr>
                <td className="p-2.5 text-left">
                  {isAr ? `المجموع (${activePeriodRows.length})` : `TOTAL PÉRIODE (${activePeriodRows.length})`}
                </td>
                <td className="p-2.5 text-center">{periodGroupTotals.days}</td>
                <td className="p-2.5 text-right">{periodGroupTotals.c32Ec}</td>
                <td className="p-2.5 text-right">{periodGroupTotals.terEc}</td>
                <td className="p-2.5 text-right">{periodGroupTotals.cPoisEc}</td>
                <td className="p-2.5 text-right">{periodGroupTotals.gro}</td>
                <td className="p-2.5 text-right text-sky-300">{periodGroupTotals.ret}</td>
                <td className="p-2.5 text-right text-indigo-300">{periodGroupTotals.gar}</td>
                <td className={`p-2.5 text-right ${periodGroupTotals.brute === 0 ? 'text-emerald-300' : 'text-amber-300'}`}>
                  {periodGroupTotals.brute}
                </td>
                <td className="p-2.5 text-right text-emerald-300">{formatAmount(periodGroupTotals.dh)} DH</td>
              </tr>
            </tfoot>
          </table>
        )}

        {subReport === 'client' && (
          <table className="w-full text-xs">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="p-2.5 text-left">{isAr ? 'الوكالة / الزبون [general-periode]' : 'Agence / Grossiste'}</th>
                <th className="p-2.5 text-center">{isAr ? 'الأيام' : 'Passages'}</th>
                <th className="p-2.5 text-right">{colShort.c32}</th>
                <th className="p-2.5 text-right">{colShort.ter}</th>
                <th className="p-2.5 text-right">{colShort.pa}</th>
                <th className="p-2.5 text-right">{colShort.cPois}</th>
                <th className="p-2.5 text-right">{colShort.tHaut}</th>
                <th className="p-2.5 text-right">{colShort.cLait}</th>
                <th className="p-2.5 text-right font-bold">Total</th>
                <th className="p-2.5 text-right font-bold">Valeur DH</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {clientRows.map((r) => (
                <tr key={r.clientKey} className="hover:bg-slate-50">
                  <td className="p-2 font-semibold text-slate-900">{r.clientNom}</td>
                  <td className="p-2 text-center">{r.passages}</td>
                  <td className="p-2 text-right">{r.c32}</td>
                  <td className="p-2 text-right">{r.ter}</td>
                  <td className="p-2 text-right">{r.pa}</td>
                  <td className="p-2 text-right">{r.cPois}</td>
                  <td className="p-2 text-right">{r.tHaut}</td>
                  <td className="p-2 text-right">{r.cLait}</td>
                  <td className="p-2 text-right font-bold text-slate-900">{r.totalG}</td>
                  <td className="p-2 text-right font-bold text-blue-700">{formatAmount(r.valeurDH)} DH</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-900 text-white font-bold">
              <tr>
                <td className="p-2.5 text-left">
                  {isAr ? `المجموع (${clientRows.length})` : `TOTAL (${clientRows.length} agences/clients)`}
                </td>
                <td className="p-2.5 text-center">{clientTotals.passages}</td>
                <td className="p-2.5 text-right">{clientTotals.c32}</td>
                <td className="p-2.5 text-right">{clientTotals.ter}</td>
                <td className="p-2.5 text-right">{clientTotals.pa}</td>
                <td className="p-2.5 text-right">{clientTotals.cPois}</td>
                <td className="p-2.5 text-right">{clientTotals.tHaut}</td>
                <td className="p-2.5 text-right">{clientTotals.cLait}</td>
                <td className="p-2.5 text-right">{clientTotals.totalG}</td>
                <td className="p-2.5 text-right text-amber-300">{formatAmount(clientTotals.valeurDH)} DH</td>
              </tr>
            </tfoot>
          </table>
        )}

        {subReport === 'camion' && (
          <table className="w-full text-xs">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="p-2.5 text-left">{isAr ? 'الشاحنة' : 'Camion Usine'}</th>
                <th className="p-2.5 text-left">{isAr ? 'البائع / المرافق' : 'Vendeur / Convoyeur'}</th>
                <th className="p-2.5 text-center">{isAr ? 'السندات' : 'Bons'}</th>
                <th className="p-2.5 text-right">{colShort.c32}</th>
                <th className="p-2.5 text-right">{colShort.ter}</th>
                <th className="p-2.5 text-right">{colShort.pa}</th>
                <th className="p-2.5 text-right">{colShort.cPois}</th>
                <th className="p-2.5 text-right">{colShort.tHaut}</th>
                <th className="p-2.5 text-right">{colShort.cLait}</th>
                <th className="p-2.5 text-right font-bold">Total</th>
                <th className="p-2.5 text-right font-bold">Valeur DH</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {camionRows.map((r) => (
                <tr key={r.camionKey} className="hover:bg-slate-50">
                  <td className="p-2 font-semibold text-slate-900">{r.camionNom}</td>
                  <td className="p-2 text-slate-600">{r.convoyeurNom}</td>
                  <td className="p-2 text-center">{r.bonsCount + r.retoursCount}</td>
                  <td className="p-2 text-right">{r.c32}</td>
                  <td className="p-2 text-right">{r.ter}</td>
                  <td className="p-2 text-right">{r.pa}</td>
                  <td className="p-2 text-right">{r.cPois}</td>
                  <td className="p-2 text-right">{r.tHaut}</td>
                  <td className="p-2 text-right">{r.cLait}</td>
                  <td className="p-2 text-right font-bold text-slate-900">{r.totalG}</td>
                  <td className="p-2 text-right font-bold text-emerald-700">{formatAmount(r.valeurDH)} DH</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-900 text-white font-bold">
              <tr>
                <td colSpan={2} className="p-2.5 text-left">
                  {isAr ? `المجموع (${camionRows.length} شاحنة)` : `TOTAL (${camionRows.length} camions)`}
                </td>
                <td className="p-2.5 text-center">{camionTotals.bons}</td>
                <td className="p-2.5 text-right">{camionTotals.c32}</td>
                <td className="p-2.5 text-right">{camionTotals.ter}</td>
                <td className="p-2.5 text-right">{camionTotals.pa}</td>
                <td className="p-2.5 text-right">{camionTotals.cPois}</td>
                <td className="p-2.5 text-right">{camionTotals.tHaut}</td>
                <td className="p-2.5 text-right">{camionTotals.cLait}</td>
                <td className="p-2.5 text-right">{camionTotals.totalG}</td>
                <td className="p-2.5 text-right text-emerald-300">{formatAmount(camionTotals.valeurDH)} DH</td>
              </tr>
            </tfoot>
          </table>
        )}

        {subReport === 'audit' && (
          <table className="w-full text-xs">
            <thead className="bg-amber-50 text-amber-900">
              <tr>
                <th className="p-2.5 text-left">ID</th>
                <th className="p-2.5 text-left">{isAr ? 'التاريخ' : 'Date'}</th>
                <th className="p-2.5 text-center">{isAr ? 'الأهمية' : 'Niveau'}</th>
                <th className="p-2.5 text-left">{isAr ? 'التنبيه' : 'Anomalie Détectée'}</th>
                <th className="p-2.5 text-right">{isAr ? 'الفارق' : 'Écart Brute'}</th>
                <th className="p-2.5 text-right">{isAr ? 'القيمة DH' : 'Impact DH'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-emerald-700 font-semibold">
                    {isAr ? 'جميع السجلات متوازنة ومصادق عليها ✓' : 'Aucune anomalie détectée sur la période ✓'}
                  </td>
                </tr>
              ) : (
                auditRows.map((a, idx) => (
                  <tr
                    key={`${a.idGeneral}-${a.type}-${idx}`}
                    onClick={() => onJumpToDoc(a.idGeneral)}
                    className="hover:bg-amber-50/60 cursor-pointer transition-colors"
                  >
                    <td className="p-2 font-mono text-slate-500">#{a.idGeneral}</td>
                    <td className="p-2 font-semibold text-blue-700 underline decoration-dotted">{formatDate(a.date)}</td>
                    <td className="p-2 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          a.severity === 'high' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {a.severity === 'high' ? (isAr ? 'عاجل' : 'Prioritaire') : isAr ? 'مراجعة' : 'À vérifier'}
                      </span>
                    </td>
                    <td className="p-2 font-medium text-slate-800">{isAr ? a.messageAr : a.messageFr}</td>
                    <td className="p-2 text-right font-bold">{a.balanceBrute}</td>
                    <td className="p-2 text-right font-semibold">{formatAmount(a.balanceDH)} DH</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

interface PrintEmballageModalProps {
  doc: EmballageGeneralDocument
  bal: EmballageDailyBalance
  val: EmballageDailyValuation
  dayBons: BonEmballageItem[]
  onClose: () => void
  isAr: boolean
}

export function PrintEmballageModal({
  doc,
  bal,
  val,
  dayBons,
  onClose,
  isAr,
}: PrintEmballageModalProps) {
  const liveEmballages = useLiveEmballages(false)
  const colShort = useMemo(() => getColShortMap(getDynamicEmballageColDefs(liveEmballages)), [liveEmballages])
  const vp = useMemo(() => sumVidesPleinesTotals(doc.grossistes || []), [doc.grossistes])

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto print:bg-white print:p-0 print:static">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 print:shadow-none print:max-h-none print:rounded-none print:p-2">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 print:hidden">
          <h3 className="font-bold text-lg text-slate-900 flex items-center gap-2">
            <Printer className="h-5 w-5 text-blue-600" />
            {isAr ? `معاينة الطباعة A4 — جرد يوم ${formatDate(doc.date)}` : `Aperçu Impression A4 — Journée du ${formatDate(doc.date)}`}
          </h3>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => window.print()} className="bg-blue-600 hover:bg-blue-700 text-white">
              <Printer className="h-4 w-4 mr-1.5" />
              {isAr ? 'طباعة الآن' : 'Imprimer A4'}
            </Button>
            <Button size="sm" variant="ghost" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="border-2 border-slate-900 rounded-lg p-4">
          <div className="flex justify-between items-start border-b border-slate-300 pb-3">
            <div>
              <h1 className="text-xl font-black text-slate-900 tracking-tight">
                FICHE CONTRÔLE EMBALLAGES SOIR
              </h1>
              <p className="text-xs text-slate-600">
                SALGES Nador • Contrôle Quai Soir • Document N° <strong>{doc.idGeneral}</strong>
              </p>
            </div>
            <div className="text-right">
              <div className="text-lg font-bold text-slate-900">{formatDate(doc.date)}</div>
              <div className="text-xs font-semibold uppercase px-2 py-0.5 rounded bg-slate-100 inline-block">
                Statut: {doc.valida ? 'VALIDÉ' : 'BROUILLON'}
              </div>
            </div>
          </div>

          <h4 className="text-xs font-bold uppercase text-slate-700 mt-3 mb-1.5">
            1. Tableau Équilibre Journalier (Solde = Retour Usine + Reste Garage - Veille & Agences)
          </h4>
          <table className="w-full text-xs border-collapse border border-slate-400">
            <thead className="bg-slate-100">
              <tr>
                <th className="border border-slate-300 p-1.5 text-left">Flux</th>
                <th className="border border-slate-300 p-1.5 text-right">{colShort.c32}</th>
                <th className="border border-slate-300 p-1.5 text-right">{colShort.ter}</th>
                <th className="border border-slate-300 p-1.5 text-right">{colShort.pa}</th>
                <th className="border border-slate-300 p-1.5 text-right">{colShort.cPois}</th>
                <th className="border border-slate-300 p-1.5 text-right">{colShort.tHaut}</th>
                <th className="border border-slate-300 p-1.5 text-right">{colShort.cLait}</th>
                <th className="border border-slate-300 p-1.5 text-right font-bold">Valeur DH</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-300 p-1.5 font-medium">Report Veille (Bouzazar)</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.veilleTotals.c32}</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.veilleTotals.ter}</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.veilleTotals.pa}</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.veilleTotals.cPois}</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.veilleTotals.tHaut}</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.veilleTotals.cLait}</td>
                <td className="border border-slate-300 p-1.5 text-right font-semibold">{formatAmount(val.veilleDH)}</td>
              </tr>
              <tr>
                <td className="border border-slate-300 p-1.5 font-medium">Agences Retour Soir</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.tourneesTotals.c32}</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.tourneesTotals.ter}</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.tourneesTotals.pa}</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.tourneesTotals.cPois}</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.tourneesTotals.tHaut}</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.tourneesTotals.cLait}</td>
                <td className="border border-slate-300 p-1.5 text-right font-semibold">{formatAmount(val.tourneesDH)}</td>
              </tr>
              {vp.hasBreakdown && (
                <tr className="bg-slate-50 text-[11px] text-slate-600">
                  <td className="border border-slate-300 p-1.5 pl-4">↳ Dont Vides / Avec Produits</td>
                  <td className="border border-slate-300 p-1.5 text-right">{vp.vides.c32}/{vp.pleines.c32}</td>
                  <td className="border border-slate-300 p-1.5 text-right">{vp.vides.ter}/{vp.pleines.ter}</td>
                  <td className="border border-slate-300 p-1.5 text-right">{vp.vides.pa}/{vp.pleines.pa}</td>
                  <td className="border border-slate-300 p-1.5 text-right">{vp.vides.cPois}/{vp.pleines.cPois}</td>
                  <td className="border border-slate-300 p-1.5 text-right">{vp.vides.tHaut}/{vp.pleines.tHaut}</td>
                  <td className="border border-slate-300 p-1.5 text-right">{vp.vides.cLait}/{vp.pleines.cLait}</td>
                  <td className="border border-slate-300 p-1.5 text-right">Ventilé</td>
                </tr>
              )}
              <tr className="bg-blue-50/70">
                <td className="border border-slate-300 p-1.5 font-semibold">Envois Usine [Retour]</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.retourTotals.c32}</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.retourTotals.ter}</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.retourTotals.pa}</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.retourTotals.cPois}</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.retourTotals.tHaut}</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.retourTotals.cLait}</td>
                <td className="border border-slate-300 p-1.5 text-right font-semibold">{formatAmount(val.retourDH)}</td>
              </tr>
              <tr className="bg-indigo-50/70">
                <td className="border border-slate-300 p-1.5 font-semibold">Reste Garage Soir</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.resteGarageTotals.c32}</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.resteGarageTotals.ter}</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.resteGarageTotals.pa}</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.resteGarageTotals.cPois}</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.resteGarageTotals.tHaut}</td>
                <td className="border border-slate-300 p-1.5 text-right">{bal.resteGarageTotals.cLait}</td>
                <td className="border border-slate-300 p-1.5 text-right font-semibold">{formatAmount(val.resteGarageDH)}</td>
              </tr>
              <tr className="bg-slate-900 text-white font-bold">
                <td className="border border-slate-700 p-1.5">SOLDE ÉQUILIBRE [total]</td>
                <td className="border border-slate-700 p-1.5 text-right">{bal.balance.c32}</td>
                <td className="border border-slate-700 p-1.5 text-right">{bal.balance.ter}</td>
                <td className="border border-slate-700 p-1.5 text-right">{bal.balance.pa}</td>
                <td className="border border-slate-700 p-1.5 text-right">{bal.balance.cPois}</td>
                <td className="border border-slate-700 p-1.5 text-right">{bal.balance.tHaut}</td>
                <td className="border border-slate-700 p-1.5 text-right">{bal.balance.cLait}</td>
                <td className="border border-slate-700 p-1.5 text-right">{formatAmount(val.balanceDH)}</td>
              </tr>
            </tbody>
          </table>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            <div>
              <h4 className="text-xs font-bold uppercase text-slate-700 mb-1">
                2. Détail Veille & Agences (Lignes actives)
              </h4>
              <table className="w-full text-[11px] border-collapse border border-slate-300">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-300 p-1 text-left">Dépôt / Agence</th>
                    <th className="border border-slate-300 p-1 text-right">{colShort.c32}</th>
                    <th className="border border-slate-300 p-1 text-right">{colShort.ter}</th>
                    <th className="border border-slate-300 p-1 text-right">{colShort.cPois}</th>
                    <th className="border border-slate-300 p-1 text-right">{colShort.cLait}</th>
                  </tr>
                </thead>
                <tbody>
                  {doc.grossistes
                    .filter((g) => g.c32 + g.ter + g.pa + g.cPois + g.tHaut + g.cLait > 0)
                    .map((g, idx) => (
                      <tr key={g.id}>
                        <td className="border border-slate-300 p-1 font-medium">
                          {idx === 0 ? '★ ' : ''}
                          {g.clientNom}
                        </td>
                        <td className="border border-slate-300 p-1 text-right">{g.c32}</td>
                        <td className="border border-slate-300 p-1 text-right">{g.ter}</td>
                        <td className="border border-slate-300 p-1 text-right">{g.cPois}</td>
                        <td className="border border-slate-300 p-1 text-right">{g.cLait}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase text-slate-700 mb-1">
                3. Envois Usine & Bons Palettes ({dayBons.length})
              </h4>
              <table className="w-full text-[11px] border-collapse border border-slate-300">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border border-slate-300 p-1 text-left">Camion / Note</th>
                    <th className="border border-slate-300 p-1 text-right">{colShort.ter}</th>
                    <th className="border border-slate-300 p-1 text-right">{colShort.cPois}</th>
                    <th className="border border-slate-300 p-1 text-right">{colShort.cLait}</th>
                    <th className="border border-slate-300 p-1 text-right">{colShort.pa}</th>
                  </tr>
                </thead>
                <tbody>
                  {doc.retours.map((r) => (
                    <tr key={r.id}>
                      <td className="border border-slate-300 p-1">{r.detail || r.camionNom || 'Envoi Usine'}</td>
                      <td className="border border-slate-300 p-1 text-right">{r.ter}</td>
                      <td className="border border-slate-300 p-1 text-right">{r.cPois}</td>
                      <td className="border border-slate-300 p-1 text-right">{r.cLait}</td>
                      <td className="border border-slate-300 p-1 text-right font-semibold">{r.pa}</td>
                    </tr>
                  ))}
                  {dayBons.map((b) => (
                    <tr key={b.id} className="bg-slate-50">
                      <td className="border border-slate-300 p-1">
                        Bon #{b.numBon} ({b.camionNom} - {b.convoyeurNom})
                      </td>
                      <td className="border border-slate-300 p-1 text-right">{b.ter}</td>
                      <td className="border border-slate-300 p-1 text-right">{b.cPois}</td>
                      <td className="border border-slate-300 p-1 text-right">{b.cLait}</td>
                      <td className="border border-slate-300 p-1 text-right font-semibold">{b.pa}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 mt-8 pt-4 border-t border-slate-300 text-center text-xs">
            <div>
              <p className="font-bold text-slate-800">Contrôleur Soir</p>
              <div className="h-14 border-b border-dashed border-slate-400 mt-2" />
            </div>
            <div>
              <p className="font-bold text-slate-800">Responsable Dépôt Bouzazar</p>
              <div className="h-14 border-b border-dashed border-slate-400 mt-2" />
            </div>
            <div>
              <p className="font-bold text-slate-800">Visa Direction / Contrôle</p>
              <div className="h-14 border-b border-dashed border-slate-400 mt-2" />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
