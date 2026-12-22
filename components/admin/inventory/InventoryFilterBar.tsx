'use client'

import React from 'react'
import { Search } from 'lucide-react'
import type { InventoryCycleInfo, InventorySummaryStats } from '@/lib/inventory/admin-inventory-types'

interface InventoryFilterBarProps {
  searchTerm: string
  onSearchChange: (term: string) => void
  selectedFamilleFilter: string
  onFamilleFilterChange: (famille: string) => void
  onlyDiscrepancies: boolean
  onDiscrepanciesChange: (only: boolean) => void
  displayUnitMode: 'caisses_qte' | 'caisses_only' | 'unites_only'
  onDisplayUnitModeChange: (mode: 'caisses_qte' | 'caisses_only' | 'unites_only') => void
  famillesList: string[]
  itemsCount: number
  filteredCount: number
  summaryStats: InventorySummaryStats
  cycleInfo: InventoryCycleInfo
  onResetFilters: () => void
}

export const InventoryFilterBar = React.memo(function InventoryFilterBar({
  searchTerm,
  onSearchChange,
  selectedFamilleFilter,
  onFamilleFilterChange,
  onlyDiscrepancies,
  onDiscrepanciesChange,
  displayUnitMode,
  onDisplayUnitModeChange,
  famillesList,
  itemsCount,
  filteredCount,
  summaryStats,
  cycleInfo,
  onResetFilters,
}: InventoryFilterBarProps) {
  return (
    <div className="bg-white/75 border border-[#a8c6df] px-2.5 py-1.5 rounded-xs flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2 top-1.5 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Rechercher code (C1010...), désignation, famille..."
            className="h-6 w-60 pl-7 pr-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-xs text-slate-700 font-semibold">Famille :</span>
          <select
            value={selectedFamilleFilter}
            onChange={(e) => onFamilleFilterChange(e.target.value)}
            className="h-6 w-44 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs"
          >
            <option value="ALL">-- Toutes ({itemsCount}) --</option>
            {famillesList.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>

        <label className="flex items-center gap-1.5 cursor-pointer bg-white px-2 py-0.5 rounded-xs border border-[#7fa2c4] text-[11px] font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={onlyDiscrepancies}
            onChange={(e) => onDiscrepanciesChange(e.target.checked)}
            className="w-3.5 h-3.5 text-amber-600 rounded-xs"
          />
          <span>Écarts seuls ({summaryStats.nbEcarts})</span>
        </label>

        {(searchTerm || selectedFamilleFilter !== 'ALL' || onlyDiscrepancies) && (
          <button
            type="button"
            onClick={onResetFilters}
            className="h-6 px-2 bg-white hover:bg-slate-100 border border-slate-300 rounded-xs text-[11px] font-semibold text-slate-700 cursor-pointer"
          >
            Réinitialiser
          </button>
        )}
      </div>

      <span className="text-[11px] font-mono font-semibold text-slate-600">
        {filteredCount} article(s) affiché(s)
      </span>
    </div>
  )
})