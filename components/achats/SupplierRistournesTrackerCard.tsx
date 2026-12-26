'use client'

import React, { useEffect, useMemo, useState } from 'react'
import { Award, Edit3, RotateCcw, Save } from 'lucide-react'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'
import {
  computeSupplierRistourneProgress,
  DEFAULT_DANONE_RISTOURNE_TIERS,
  type SupplierRistourneTier,
} from '@/lib/tarifs/bonus-and-ristournes-engine'
import { formatAmount } from '@/lib/utils'

const RISTOURNES_STORAGE_KEY = 'salges_supplier_ristourne_tiers_v1'

export interface SupplierRistournesTrackerCardProps {
  totalPurchasesDh: number
  supplierName?: string
  periodLabel?: string
}

const SupplierRistournesTrackerCard = React.memo(function SupplierRistournesTrackerCard({
  totalPurchasesDh,
  supplierName = 'CENTRALE DANONE',
  periodLabel = 'Période en cours',
}: SupplierRistournesTrackerCardProps) {
  const [tiers, setTiers] = useState<SupplierRistourneTier[]>(DEFAULT_DANONE_RISTOURNE_TIERS)
  const [editing, setEditing] = useState<boolean>(false)
  const [draftTiers, setDraftTiers] = useState<SupplierRistourneTier[]>(
    DEFAULT_DANONE_RISTOURNE_TIERS
  )

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(RISTOURNES_STORAGE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) {
        setTiers(parsed)
        setDraftTiers(parsed)
      }
    } catch {
      // ignore storage errors
    }
  }, [])

  const progress = useMemo(
    () => computeSupplierRistourneProgress(totalPurchasesDh, tiers),
    [totalPurchasesDh, tiers]
  )

  const handleSaveTiers = () => {
    const sanitized = draftTiers
      .map((t, i) => ({
        ...t,
        label: t.label.trim() || `Palier ${i + 1}`,
        thresholdDh: Math.max(1, Number(t.thresholdDh) || 0),
        ratePct: Math.max(0, Number(t.ratePct) || 0),
      }))
      .sort((a, b) => a.thresholdDh - b.thresholdDh)
    setTiers(sanitized)
    setDraftTiers(sanitized)
    safeLocalStorageSetItem(RISTOURNES_STORAGE_KEY, JSON.stringify(sanitized))
    setEditing(false)
  }

  const handleResetTiers = () => {
    setTiers(DEFAULT_DANONE_RISTOURNE_TIERS)
    setDraftTiers(DEFAULT_DANONE_RISTOURNE_TIERS)
    safeLocalStorageSetItem(RISTOURNES_STORAGE_KEY, JSON.stringify(DEFAULT_DANONE_RISTOURNE_TIERS))
    setEditing(false)
  }

  return (
    <div className="bg-white border-2 border-[#000080] p-2.5 shadow-2xs space-y-2 text-xs">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 bg-[#000080] text-[#ffff99] px-2 py-0.5 font-extrabold text-[11px]">
            <Award className="h-3.5 w-3.5" />
            Ristournes Tiers — {supplierName}
          </span>
          <span className="text-[11px] font-semibold text-slate-600">{periodLabel}</span>
          <span className="font-mono text-[11px] bg-emerald-50 border border-emerald-300 text-emerald-900 px-2 py-0.5 font-bold">
            Acquis : {formatAmount(progress.earnedRistourneDh)} DH ({progress.currentRatePct.toFixed(2)}%)
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {!editing ? (
            <button
              type="button"
              onClick={() => {
                setDraftTiers(tiers)
                setEditing(true)
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#e0e0e0] hover:bg-gray-200 border border-gray-600 text-[11px] font-bold text-black cursor-pointer"
            >
              <Edit3 className="h-3 w-3" />
              <span>Modifier Paliers</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleSaveTiers}
                className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white border border-emerald-800 text-[11px] font-bold cursor-pointer"
              >
                <Save className="h-3 w-3" />
                <span>Enregistrer</span>
              </button>
              <button
                type="button"
                onClick={handleResetTiers}
                className="inline-flex items-center gap-1 px-2 py-0.5 bg-white hover:bg-gray-100 border border-gray-500 text-[11px] font-bold text-slate-700 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Défaut</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between text-[11px]">
          <span className="font-bold text-slate-800">
            {progress.currentTier
              ? `Palier atteint : ${progress.currentTier.label} (${progress.currentTier.ratePct}%)`
              : 'Aucun palier encore atteint'}
          </span>
          <span className="font-mono font-bold text-[#000080]">
            {progress.isTopTierReached
              ? '🏆 Palier maximal atteint (100%)'
              : `Reste ${formatAmount(progress.remainingToNextTierDh)} DH → ${progress.nextTier?.label} (+${formatAmount(progress.projectedBonusGainDh)} DH)`}
          </span>
        </div>

        <div className="w-full h-3 bg-slate-200 border border-slate-400 rounded-xs overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#0284c7] via-indigo-600 to-emerald-600 transition-all"
            style={{ width: `${Math.min(100, Math.max(0, progress.progressPct))}%` }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 pt-0.5">
          {progress.tiersStatus.map((t) => (
            <div
              key={t.id}
              className={`border px-2 py-1 flex items-center justify-between text-[11px] ${
                t.achieved
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-950 font-bold'
                  : 'bg-slate-50 border-slate-300 text-slate-700'
              }`}
            >
              <span>
                {t.achieved ? '✓ ' : '○ '}
                {t.label} ({t.ratePct}%)
              </span>
              <span className="font-mono text-[10px] font-bold">
                {formatAmount(t.thresholdDh)} DH
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Inline Local Tiers Editor */}
      {editing && (
        <div className="border-t border-slate-300 pt-2 space-y-1.5 bg-slate-50 p-2">
          <div className="text-[10px] font-bold text-slate-600 uppercase">
            Configuration locale des paliers (sauvegardée dans localStorage)
          </div>
          <div className="grid gap-1.5 sm:grid-cols-3">
            {draftTiers.map((t, idx) => (
              <div key={t.id} className="bg-white border border-slate-300 p-1.5 space-y-1">
                <input
                  type="text"
                  value={t.label}
                  onChange={(e) =>
                    setDraftTiers((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, label: e.target.value } : row))
                    )
                  }
                  className="w-full h-6 px-1.5 border border-slate-300 text-[11px] font-bold"
                />
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={1}
                    value={t.thresholdDh}
                    onChange={(e) =>
                      setDraftTiers((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, thresholdDh: Number(e.target.value) || 0 } : row
                        )
                      )
                    }
                    className="flex-1 h-6 px-1.5 border border-slate-300 font-mono text-[11px]"
                    title="Seuil DH"
                  />
                  <span className="text-[10px]">DH</span>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    value={t.ratePct}
                    onChange={(e) =>
                      setDraftTiers((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, ratePct: Number(e.target.value) || 0 } : row
                        )
                      )
                    }
                    className="w-14 h-6 px-1 border border-slate-300 font-mono text-[11px] text-right"
                    title="Taux %"
                  />
                  <span className="text-[10px]">%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
})

SupplierRistournesTrackerCard.displayName = 'SupplierRistournesTrackerCard'

export default SupplierRistournesTrackerCard
