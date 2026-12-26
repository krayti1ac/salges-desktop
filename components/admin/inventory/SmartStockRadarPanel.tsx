'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Download,
  PackageCheck,
  Radar,
  RefreshCw,
  ShoppingCart,
  TrendingDown,
} from 'lucide-react'
import { toast } from 'sonner'
import type { UnifiedStockRow } from '@/lib/inventory/admin-inventory-types'
import {
  computeAvailableStockWithReservations,
  computeSmartReorderSuggestions,
  detectDeadStockAndMarginErosion,
  formatReorderSuggestionsCsv,
  normalizeStockCode,
  type PendingPreventeInput,
  type SmartStockItemInput,
  type StockSaleMovementInput,
} from '@/lib/inventory/smart-stock-engine'
import { DANONE_SUPPLIER_CATALOG } from '@/lib/danone-supplier-catalog'

export interface SmartStockRadarPanelProps {
  stockItems: UnifiedStockRow[]
  onClose?: () => void
  isAr?: boolean
}

type RadarTab = 'reservations' | 'reorder' | 'dead_margin'

function formatDh(val: number): string {
  const safe = Number.isFinite(val) ? val : 0
  return `${safe.toLocaleString('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} DH`
}

const SmartStockRadarPanel = React.memo(function SmartStockRadarPanel({
  stockItems,
  onClose,
  isAr = false,
}: SmartStockRadarPanelProps) {
  const [activeTab, setActiveTab] = useState<RadarTab>('reservations')
  const [loading, setLoading] = useState<boolean>(true)
  const [pendingPreventes, setPendingPreventes] = useState<PendingPreventeInput[]>([])
  const [salesHistory, setSalesHistory] = useState<StockSaleMovementInput[]>([])
  const [lastPurchasePrices, setLastPurchasePrices] = useState<Record<string, number>>({})
  const [deadStockDays, setDeadStockDays] = useState<number>(12)
  const [minSafeMarginPct, setMinSafeMarginPct] = useState<number>(5)
  const [onlyShortages, setOnlyShortages] = useState<boolean>(false)

  const loadLiveSignals = useCallback(async () => {
    setLoading(true)
    try {
      const [loadingReqJson, bonsJson, ventesCmdJson, posSalesJson, achatsJson] = await Promise.all([
        fetch('/api/sync-loading-requests', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/sync-commandes-tournees', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/sync-ventes-commandes', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/sync-pos-sales', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch('/api/achats', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ])

      const preventes: PendingPreventeInput[] = []
      if (Array.isArray(loadingReqJson?.requests)) {
        for (const req of loadingReqJson.requests) {
          preventes.push(req)
        }
      }
      if (Array.isArray(bonsJson?.bons)) {
        for (const bon of bonsJson.bons) {
          if (bon && bon.valider !== true) preventes.push(bon)
        }
      }
      if (Array.isArray(ventesCmdJson?.commandes)) {
        for (const cmd of ventesCmdJson.commandes) {
          preventes.push(cmd)
        }
      }
      setPendingPreventes(preventes)

      const tickets: StockSaleMovementInput[] = Array.isArray(posSalesJson?.tickets)
        ? posSalesJson.tickets
        : Array.isArray(posSalesJson)
          ? posSalesJson
          : []
      setSalesHistory(tickets)

      const priceMap: Record<string, number> = {}
      for (const cat of DANONE_SUPPLIER_CATALOG) {
        if (cat.puBrut > 0) {
          const netCatalogPrice = Math.max(0, cat.puBrut - (cat.tauxRemiseUnitaire || 0))
          const price = Number((netCatalogPrice > 0 ? netCatalogPrice : cat.puBrut).toFixed(2))
          priceMap[normalizeStockCode(cat.codeInterne)] = price
          priceMap[normalizeStockCode(cat.refUsine)] = price
          if (cat.altRefUsine) priceMap[normalizeStockCode(cat.altRefUsine)] = price
        }
      }
      if (Array.isArray(achatsJson?.records)) {
        for (const rec of achatsJson.records) {
          if (!Array.isArray(rec?.lines)) continue
          for (const line of rec.lines) {
            const pu = Number(line?.prixUnitaire || 0)
            if (pu <= 0) continue
            const codeKey = normalizeStockCode(line?.articleCode)
            const refKey = normalizeStockCode(line?.ref || line?.codeFrns)
            if (codeKey && !priceMap[codeKey]) priceMap[codeKey] = pu
            if (refKey && !priceMap[refKey]) priceMap[refKey] = pu
          }
        }
      }
      setLastPurchasePrices(priceMap)
    } catch {
      // fail-open
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadLiveSignals()
    const onRefresh = () => void loadLiveSignals()
    window.addEventListener('salges_commandes_tournees_updated', onRefresh)
    window.addEventListener('salges_pos_sales_updated', onRefresh)
    window.addEventListener('salges_stock_daily_updated', onRefresh)
    return () => {
      window.removeEventListener('salges_commandes_tournees_updated', onRefresh)
      window.removeEventListener('salges_pos_sales_updated', onRefresh)
      window.removeEventListener('salges_stock_daily_updated', onRefresh)
    }
  }, [loadLiveSignals])

  const normalizedStockItems = useMemo<SmartStockItemInput[]>(
    () =>
      stockItems.map((row) => ({
        id: row.id,
        reference: row.reference,
        code: row.reference,
        designation: row.designation,
        famille: row.famille,
        emballage: row.emballage,
        uniteEmb: row.uniteEmb || 1,
        stockPhysique: row.stockPhysique,
        prixAchatPMP: row.prixAchatPMP,
        prixVente: row.prixVente,
        qteSortiesVentes: row.qteSortiesVentes,
      })),
    [stockItems]
  )

  // If no POS tickets exist yet, synthesize today's movement from qteSortiesVentes so velocity & dead stock stay informative
  const effectiveSalesHistory = useMemo<StockSaleMovementInput[]>(() => {
    if (salesHistory.length > 0) return salesHistory
    const todayISO = new Date().toISOString().slice(0, 10)
    return stockItems
      .filter((r) => (r.qteSortiesVentes || 0) > 0)
      .map((r) => ({
        code: r.reference,
        quantity: r.qteSortiesVentes,
        date: todayISO,
      }))
  }, [salesHistory, stockItems])

  const availabilityRows = useMemo(
    () => computeAvailableStockWithReservations(normalizedStockItems, pendingPreventes),
    [normalizedStockItems, pendingPreventes]
  )

  const displayedAvailability = useMemo(
    () => (onlyShortages ? availabilityRows.filter((r) => r.status === 'SHORTAGE') : availabilityRows),
    [availabilityRows, onlyShortages]
  )

  const availabilityByCode = useMemo(() => {
    const map = new Map<string, { stockReserve: number; stockDisponible: number }>()
    for (const r of availabilityRows) {
      map.set(r.code, { stockReserve: r.stockReserve, stockDisponible: r.stockDisponible })
    }
    return map
  }, [availabilityRows])

  const reorderInputItems = useMemo<SmartStockItemInput[]>(
    () =>
      normalizedStockItems.map((item) => {
        const key = normalizeStockCode(item.reference || item.code)
        const avail = availabilityByCode.get(key)
        return {
          ...item,
          stockReserve: avail?.stockReserve ?? 0,
          stockDisponible: avail?.stockDisponible ?? item.stockPhysique ?? 0,
        }
      }),
    [normalizedStockItems, availabilityByCode]
  )

  const reorderSuggestions = useMemo(
    () =>
      computeSmartReorderSuggestions(reorderInputItems, effectiveSalesHistory, {
        lookbackDays: 7,
        freshTargetDays: 3,
        uhtTargetDays: 7,
        lastPurchasePrices,
      }),
    [reorderInputItems, effectiveSalesHistory, lastPurchasePrices]
  )

  const actionableReorders = useMemo(
    () => reorderSuggestions.filter((r) => r.needsReorder),
    [reorderSuggestions]
  )

  const deadAndMarginReport = useMemo(
    () =>
      detectDeadStockAndMarginErosion(normalizedStockItems, effectiveSalesHistory, {
        deadStockDays,
        minSafeMarginPct,
      }),
    [normalizedStockItems, effectiveSalesHistory, deadStockDays, minSafeMarginPct]
  )

  const shortageCount = useMemo(
    () => availabilityRows.filter((r) => r.status === 'SHORTAGE').length,
    [availabilityRows]
  )

  const totalSuggestedColis = useMemo(
    () => actionableReorders.reduce((s, r) => s + r.suggestedColis, 0),
    [actionableReorders]
  )

  const totalSuggestedCostDh = useMemo(
    () => actionableReorders.reduce((s, r) => s + r.estimatedCostDh, 0),
    [actionableReorders]
  )

  const handleExportReorderCsv = useCallback(async () => {
    if (actionableReorders.length === 0) {
      toast.info(
        isAr ? 'لا توجد أصناف تحتاج إلى إعادة طلب حالياً.' : 'Aucun article à recommander pour le moment.'
      )
      return
    }
    const csv = formatReorderSuggestionsCsv(actionableReorders)
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(csv)
      }
    } catch {
      // Clipboard may be unavailable in restricted contexts; proceed with file download
    }

    try {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `commande-suggeree-salges-${new Date().toISOString().slice(0, 10)}.csv`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      toast.success(
        isAr
          ? `تم نسخ وتصدير طلبية الشراء (${actionableReorders.length} صنف / ${totalSuggestedColis} صندوق) بنجاح.`
          : `Commande suggérée copiée & exportée CSV UTF-8 BOM (${actionableReorders.length} articles · ${totalSuggestedColis} colis).`
      )
    } catch {
      toast.error('Impossible de télécharger le fichier CSV')
    }
  }, [actionableReorders, totalSuggestedColis, isAr])

  return (
    <div className="bg-white border border-[#7fa2c4] rounded-sm shadow-sm flex flex-col flex-1 overflow-hidden text-xs font-sans">
      {/* Header */}
      <div className="bg-gradient-to-r from-sky-50 via-white to-indigo-50 border-b border-slate-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-[#0284c7] text-white flex items-center justify-center shadow-xs shrink-0">
            <Radar className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-xs sm:text-sm font-extrabold text-slate-900">
              {isAr
                ? 'رادار المخزون الذكي — المحجوز، اقتراح طلبية المصنع، والراكد والهامش'
                : 'Radar Stock Intelligent — Réservations, Commande Usine, Stock Dormant & Marges'}
            </h2>
            <p className="text-[11px] text-slate-500">
              {shortageCount > 0
                ? `${shortageCount} rupture(s) sur préventes · `
                : '0 rupture préventes · '}
              {actionableReorders.length} réappro(s) suggéré(s) ·{' '}
              {deadAndMarginReport.deadStock.length} dormant(s) ({formatDh(deadAndMarginReport.totalFrozenValueDh)}) ·{' '}
              {deadAndMarginReport.marginErosion.length} marge(s) &lt; {minSafeMarginPct}%
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void loadLiveSignals()}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث' : 'Actualiser'}</span>
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-slate-300 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700 cursor-pointer"
            >
              {isAr ? 'العودة للجدول' : 'Retour Stock'}
            </button>
          )}
        </div>
      </div>

      {/* 3 Compact Tabs */}
      <div className="bg-slate-100 border-b border-slate-200 px-3 py-1.5 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setActiveTab('reservations')}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
            activeTab === 'reservations'
              ? 'bg-[#0284c7] text-white shadow-xs'
              : 'bg-white text-slate-700 border border-slate-300 hover:bg-sky-50'
          }`}
        >
          <PackageCheck className="h-3.5 w-3.5" />
          <span>1. Stock Disponible vs Réservé</span>
          {shortageCount > 0 && (
            <span className="rounded-full bg-rose-600 text-white px-1.5 py-0.2 text-[10px]">
              {shortageCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('reorder')}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
            activeTab === 'reorder'
              ? 'bg-[#0284c7] text-white shadow-xs'
              : 'bg-white text-slate-700 border border-slate-300 hover:bg-sky-50'
          }`}
        >
          <ShoppingCart className="h-3.5 w-3.5" />
          <span>2. Commande Suggérée (Usine)</span>
          {actionableReorders.length > 0 && (
            <span className="rounded-full bg-amber-400 text-slate-950 px-1.5 py-0.2 text-[10px]">
              {actionableReorders.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('dead_margin')}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
            activeTab === 'dead_margin'
              ? 'bg-[#0284c7] text-white shadow-xs'
              : 'bg-white text-slate-700 border border-slate-300 hover:bg-sky-50'
          }`}
        >
          <TrendingDown className="h-3.5 w-3.5" />
          <span>3. Stock Dormant &amp; Marges</span>
          {deadAndMarginReport.marginErosion.length > 0 && (
            <span className="rounded-full bg-rose-600 text-white px-1.5 py-0.2 text-[10px]">
              {deadAndMarginReport.marginErosion.length}
            </span>
          )}
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* ================= TAB 1: AVAILABLE VS RESERVED ================= */}
        {activeTab === 'reservations' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              <div className="flex flex-wrap items-center gap-3 text-[11px]">
                <span className="font-bold text-slate-800">
                  {availabilityRows.length} articles suivis
                </span>
                <span className="font-bold text-rose-700">
                  عجز / SHORTAGE : {shortageCount}
                </span>
                <span className="text-slate-600">
                  Préventes en attente analysées : <strong>{pendingPreventes.length}</strong>
                </span>
              </div>
              <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyShortages}
                  onChange={(e) => setOnlyShortages(e.target.checked)}
                  className="accent-rose-600 h-3.5 w-3.5"
                />
                <span>Afficher uniquement les déficits (SHORTAGE)</span>
              </label>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-slate-100 border-b border-slate-200 text-slate-700">
                  <tr>
                    <th className="px-2.5 py-1.5 text-left">Réf.</th>
                    <th className="px-2.5 py-1.5 text-left">Désignation</th>
                    <th className="px-2.5 py-1.5 text-center">Colisage</th>
                    <th className="px-2.5 py-1.5 text-right">Stock Physique</th>
                    <th className="px-2.5 py-1.5 text-right">Réservé (Préventes)</th>
                    <th className="px-2.5 py-1.5 text-right">Stock Disponible</th>
                    <th className="px-2.5 py-1.5 text-center">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayedAvailability.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-3 py-6 text-center text-emerald-700 font-bold">
                        <CheckCircle2 className="h-4 w-4 inline mr-1" />
                        Aucun déficit détecté sur les réservations de préventes.
                      </td>
                    </tr>
                  ) : (
                    displayedAvailability.slice(0, 80).map((row) => (
                      <tr
                        key={row.code}
                        className={
                          row.status === 'SHORTAGE'
                            ? 'bg-rose-50/90 text-rose-950 font-semibold'
                            : 'hover:bg-slate-50'
                        }
                      >
                        <td className="px-2.5 py-1.5 font-mono font-bold text-sky-900">{row.code}</td>
                        <td className="px-2.5 py-1.5">{row.designation}</td>
                        <td className="px-2.5 py-1.5 text-center font-mono">×{row.uniteEmb}</td>
                        <td className="px-2.5 py-1.5 text-right font-mono font-bold">
                          {row.stockPhysique.toLocaleString('fr-FR')} u.
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono font-bold text-amber-800">
                          {row.stockReserve.toLocaleString('fr-FR')} u.
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono font-extrabold text-emerald-800">
                          {row.stockDisponible.toLocaleString('fr-FR')} u.
                        </td>
                        <td className="px-2.5 py-1.5 text-center">
                          {row.status === 'SHORTAGE' ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 text-white px-2 py-0.5 text-[10px] font-bold">
                              <AlertTriangle className="h-3 w-3" />
                              SHORTAGE (-{row.shortageUnits} u.)
                            </span>
                          ) : row.status === 'LOW' ? (
                            <span className="rounded-full bg-amber-100 border border-amber-300 text-amber-900 px-2 py-0.5 text-[10px] font-bold">
                              Stock Faible
                            </span>
                          ) : (
                            <span className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-bold">
                              OK
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================= TAB 2: SMART FACTORY REORDER ================= */}
        {activeTab === 'reorder' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-sky-50/70 border border-sky-200 rounded-lg px-3 py-2">
              <div className="space-y-0.5 text-[11px]">
                <div className="font-extrabold text-sky-950">
                  Proposition de Commande Usine (Cible: 3j LP/PLF · 7j UHT — Moyenne 7 jours)
                </div>
                <div className="text-slate-600">
                  Articles à commander : <strong>{actionableReorders.length}</strong> · Total :{' '}
                  <strong className="font-mono">{totalSuggestedColis} colis</strong> · Coût estimé :{' '}
                  <strong className="font-mono text-sky-900">{formatDh(totalSuggestedCostDh)}</strong>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleExportReorderCsv()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0284c7] hover:bg-[#0369a1] text-white px-3 py-1.5 text-xs font-bold shadow-xs transition cursor-pointer"
              >
                <ClipboardCopy className="h-3.5 w-3.5" />
                <Download className="h-3.5 w-3.5" />
                <span>📋 نسخ / تصدير طلبية الشراء CSV</span>
              </button>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-slate-100 border-b border-slate-200 text-slate-700">
                  <tr>
                    <th className="px-2.5 py-1.5 text-left">Réf. &amp; Article</th>
                    <th className="px-2 py-1.5 text-center">Catégorie</th>
                    <th className="px-2 py-1.5 text-right">Dispo (u.)</th>
                    <th className="px-2 py-1.5 text-right">Conso/Jour</th>
                    <th className="px-2 py-1.5 text-center">Couverture</th>
                    <th className="px-2 py-1.5 text-right bg-sky-50 text-sky-900">Commande Suggérée</th>
                    <th className="px-2 py-1.5 text-right">Dernier PA</th>
                    <th className="px-2.5 py-1.5 text-right">Coût Estimé</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {actionableReorders.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-3 py-6 text-center text-emerald-700 font-bold">
                        <CheckCircle2 className="h-4 w-4 inline mr-1" />
                        Tous les articles actifs disposent d&apos;une couverture suffisante.
                      </td>
                    </tr>
                  ) : (
                    actionableReorders.map((row) => (
                      <tr key={row.code} className="hover:bg-sky-50/40">
                        <td className="px-2.5 py-1.5">
                          <span className="font-mono font-bold text-sky-900 mr-1.5">{row.code}</span>
                          <span className="font-semibold text-slate-800">{row.designation}</span>
                        </td>
                        <td className="px-2 py-1.5 text-center">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              row.familyCategory === 'UHT'
                                ? 'bg-indigo-100 text-indigo-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {row.familyCategory === 'UHT' ? 'UHT (7j)' : 'LP/PLF (3j)'}
                          </span>
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono">{row.stockDisponible}</td>
                        <td className="px-2 py-1.5 text-right font-mono font-bold">
                          {row.avgDailySales.toFixed(1)} u/j
                        </td>
                        <td className="px-2 py-1.5 text-center font-mono">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              (row.daysOfCover ?? 0) < 1.5
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {row.daysOfCover !== null ? `${row.daysOfCover.toFixed(1)} j` : '—'}
                          </span>
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono font-extrabold text-sky-900 bg-sky-50/60">
                          {row.suggestedColis} colis ({row.suggestedUnits} u.)
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono">
                          {row.lastPurchasePrice > 0 ? formatDh(row.lastPurchasePrice) : '—'}
                        </td>
                        <td className="px-2.5 py-1.5 text-right font-mono font-bold text-slate-900">
                          {formatDh(row.estimatedCostDh)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================= TAB 3: DEAD STOCK & MARGIN EROSION ================= */}
        {activeTab === 'dead_margin' && (
          <div className="grid gap-3 lg:grid-cols-12">
            {/* Dead Stock Table */}
            <div className="lg:col-span-7 border border-slate-200 rounded-lg overflow-hidden flex flex-col">
              <div className="bg-amber-50/80 border-b border-amber-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-amber-950">
                    البضاعة الراكدة / Stock Dormant ({deadAndMarginReport.deadStock.length})
                  </div>
                  <div className="text-[11px] text-amber-900">
                    Valeur financière gelée :{' '}
                    <strong className="font-mono">{formatDh(deadAndMarginReport.totalFrozenValueDh)}</strong>
                  </div>
                </div>
                <label className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-950">
                  <span>Seuil :</span>
                  <select
                    value={deadStockDays}
                    onChange={(e) => setDeadStockDays(Number(e.target.value))}
                    className="rounded border border-amber-300 bg-white px-1.5 py-0.5 text-[11px] font-bold"
                  >
                    <option value={10}>10 jours</option>
                    <option value={12}>12 jours</option>
                    <option value={15}>15 jours</option>
                  </select>
                </label>
              </div>

              <div className="overflow-x-auto max-h-80">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-slate-100 border-b border-slate-200 text-slate-700 sticky top-0">
                    <tr>
                      <th className="px-2.5 py-1.5 text-left">Réf. &amp; Article</th>
                      <th className="px-2 py-1.5 text-right">Stock (u.)</th>
                      <th className="px-2 py-1.5 text-right">Coût Unit.</th>
                      <th className="px-2.5 py-1.5 text-right">Valeur Gelée</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {deadAndMarginReport.deadStock.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-3 py-6 text-center text-emerald-700 font-bold">
                          Aucun stock dormant détecté sur les {deadStockDays} derniers jours.
                        </td>
                      </tr>
                    ) : (
                      deadAndMarginReport.deadStock.slice(0, 50).map((item) => (
                        <tr key={item.code} className="hover:bg-amber-50/40">
                          <td className="px-2.5 py-1.5">
                            <span className="font-mono font-bold text-sky-900 mr-1.5">{item.code}</span>
                            <span>{item.designation}</span>
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono font-bold">
                            {item.stockPhysique.toLocaleString('fr-FR')}
                          </td>
                          <td className="px-2 py-1.5 text-right font-mono">{formatDh(item.unitCostDh)}</td>
                          <td className="px-2.5 py-1.5 text-right font-mono font-extrabold text-amber-900">
                            {formatDh(item.frozenValueDh)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Margin Erosion Radar */}
            <div className="lg:col-span-5 border border-slate-200 rounded-lg overflow-hidden flex flex-col">
              <div className="bg-rose-50/80 border-b border-rose-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-rose-950">
                    تآكل الهامش / Érosion des Marges ({deadAndMarginReport.marginErosion.length})
                  </div>
                  <div className="text-[11px] text-rose-900">
                    Seuil critique &lt; {minSafeMarginPct}%
                    {deadAndMarginReport.ignoredMissingCostCount > 0 &&
                      ` · ${deadAndMarginReport.ignoredMissingCostCount} sans PA ignoré(s)`}
                  </div>
                </div>
                <label className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-950">
                  <span>Min :</span>
                  <select
                    value={minSafeMarginPct}
                    onChange={(e) => setMinSafeMarginPct(Number(e.target.value))}
                    className="rounded border border-rose-300 bg-white px-1.5 py-0.5 text-[11px] font-bold"
                  >
                    <option value={3}>3%</option>
                    <option value={5}>5%</option>
                    <option value={8}>8%</option>
                  </select>
                </label>
              </div>

              <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto p-2 space-y-1.5">
                {deadAndMarginReport.marginErosion.length === 0 ? (
                  <div className="py-6 text-center text-emerald-700 font-bold text-xs">
                    <CheckCircle2 className="h-4 w-4 inline mr-1" />
                    Toutes les marges analysées dépassent {minSafeMarginPct}%.
                  </div>
                ) : (
                  deadAndMarginReport.marginErosion.map((m) => (
                    <div
                      key={m.code}
                      className="rounded-lg border border-rose-200 bg-rose-50/60 px-2.5 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          <span className="font-mono text-sky-900 mr-1">{m.code}</span>
                          {m.designation}
                        </div>
                        <div className="text-[10px] text-slate-600 font-mono">
                          PA: {formatDh(m.purchasePrice)} · PV: {formatDh(m.netSellingPrice)} · Écart:{' '}
                          {formatDh(m.marginDh)}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold font-mono ${
                          m.severity === 'NEGATIVE'
                            ? 'bg-rose-700 text-white'
                            : 'bg-rose-100 border border-rose-300 text-rose-800'
                        }`}
                      >
                        ⚠️ Marge {m.marginPct.toFixed(1)}%
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
})

SmartStockRadarPanel.displayName = 'SmartStockRadarPanel'

export default SmartStockRadarPanel
