'use client'

import React from 'react'
import type { InventoryCycleInfo } from '@/lib/inventory/admin-inventory-types'

interface InventoryDisplayUnitSelectorProps {
  displayUnitMode: 'caisses_qte' | 'caisses_only' | 'unites_only'
  onDisplayUnitModeChange: (mode: 'caisses_qte' | 'caisses_only' | 'unites_only') => void
  cycleInfo: InventoryCycleInfo
}

export const InventoryDisplayUnitSelector = React.memo(function InventoryDisplayUnitSelector({
  displayUnitMode,
  onDisplayUnitModeChange,
  cycleInfo,
}: InventoryDisplayUnitSelectorProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-0.5 bg-white p-0.5 rounded-xs border border-[#0284c7] shadow-2xs">
          <button
            type="button"
            onClick={() => onDisplayUnitModeChange('caisses_qte')}
            className={`px-2 py-0.5 text-[10px] font-bold rounded-xs cursor-pointer transition-colors ${
              displayUnitMode === 'caisses_qte'
                ? 'bg-[#0284c7] text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
            title="Conversion automatique du stock total en Caisses complètes et Unités en vrac"
          >
            📦 Caisses / Qté
          </button>
          <button
            type="button"
            onClick={() => onDisplayUnitModeChange('caisses_only')}
            className={`px-2 py-0.5 text-[10px] font-bold rounded-xs cursor-pointer transition-colors ${
              displayUnitMode === 'caisses_only'
                ? 'bg-[#0284c7] text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
            title="Afficher prioritairement les valeurs en Caisses"
          >
            🧱 Vue Caisses
          </button>
          <button
            type="button"
            onClick={() => onDisplayUnitModeChange('unites_only')}
            className={`px-2 py-0.5 text-[10px] font-bold rounded-xs cursor-pointer transition-colors ${
              displayUnitMode === 'unites_only'
                ? 'bg-[#0284c7] text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
            title="Afficher uniquement le total en unités (Somme([STOCKACT]))"
          >
            🔢 Unités Seules
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <div
          className="text-[10px] font-mono bg-indigo-950 text-amber-200 px-2 py-1 rounded-xs border border-indigo-700"
          title="Formules de décomposition Caisses / Reste Unités"
        >
          <strong>Caisses</strong>=Ent(Stock/Cond.) | <strong>Reste</strong>=Stock-(Caisses×Cond.)
        </div>
        <div className="text-[10px] font-mono bg-sky-950 text-cyan-200 px-2 py-1 rounded-xs">
          St.Théo(J) = St.Veille({cycleInfo.jourVeilleNom}) + Récup.Soir(
          {cycleInfo.jourVeilleNom}) + RecNet - Sorties - Abim - Redr
        </div>
      </div>
    </div>
  )
})