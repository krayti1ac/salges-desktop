'use client'

import React from 'react'
import {
  Calendar,
  Moon,
  ArrowRight,
  RotateCcw,
  Snowflake,
  Boxes,
  Scale,
  Check,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatDate } from '@/lib/utils'
import {
  DAYS_OF_WEEK_OPTIONS,
  type StockCalendarConfig,
} from '@/lib/msAccessSituationMatiereEngine'
import {
  INVENTORY_LOCATIONS,
  HOLIDAY_PRESETS,
  type InventoryCycleInfo,
  type InventorySummaryStats,
  type InventoryMode,
  type DisplayUnitMode,
} from '@/lib/inventory/admin-inventory-types'
import { InventoryFilterBar } from './InventoryFilterBar'
import { InventoryDisplayUnitSelector } from './InventoryDisplayUnitSelector'

interface InventoryCycleAndFiltersHeaderProps {
  calendarConfig: StockCalendarConfig
  onUpdateCalendarConfig: (patch: Partial<StockCalendarConfig>) => void
  cycleInfo: InventoryCycleInfo
  inventoryDate: string
  onInventoryDateChange: (date: string) => void
  effectiveVeilleDateISO: string
  manualVeilleOverride: string
  onManualVeilleOverrideChange: (date: string) => void
  selectedLocation: string
  onSelectedLocationChange: (loc: string) => void
  onRolloverToNextWorkingDay: () => void
  onModeChange: (mode: InventoryMode) => void
  onAlignTheoriqueOnPhysique: () => void
  searchTerm: string
  onSearchChange: (term: string) => void
  selectedFamilleFilter: string
  onFamilleFilterChange: (famille: string) => void
  onlyDiscrepancies: boolean
  onDiscrepanciesChange: (only: boolean) => void
  displayUnitMode: DisplayUnitMode
  onDisplayUnitModeChange: (mode: DisplayUnitMode) => void
  famillesList: string[]
  itemsCount: number
  filteredCount: number
  summaryStats: InventorySummaryStats
  onResetFilters: () => void
}

export const InventoryCycleAndFiltersHeader = React.memo(function InventoryCycleAndFiltersHeader({
  calendarConfig,
  onUpdateCalendarConfig,
  cycleInfo,
  inventoryDate,
  onInventoryDateChange,
  effectiveVeilleDateISO,
  manualVeilleOverride,
  onManualVeilleOverrideChange,
  selectedLocation,
  onSelectedLocationChange,
  onRolloverToNextWorkingDay,
  onModeChange,
  onAlignTheoriqueOnPhysique,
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
  onResetFilters,
}: InventoryCycleAndFiltersHeaderProps) {
  return (
    <>
      {/* BANDEAU INTELLIGENT : CYCLE ST.VEILLE (H15) + RÉCUPÉRÉS SOIR + REPOS */}
      <div className="px-3 py-2 bg-gradient-to-r from-sky-950 via-slate-900 to-indigo-950 text-white border-b border-sky-800 flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 bg-white/10 px-2.5 py-1 rounded border border-white/20">
              <Calendar className="w-3.5 h-3.5 text-amber-300" />
              <span className="text-[11px] font-bold text-amber-200">
                Jour de Repos Hebdo :
              </span>
              <select
                value={calendarConfig.weeklyRestDay}
                onChange={(e) =>
                  onUpdateCalendarConfig({ weeklyRestDay: Number(e.target.value) })
                }
                className="bg-slate-900 text-white font-bold text-[11px] px-2 py-0.5 rounded border border-amber-400/60 outline-none cursor-pointer"
              >
                {DAYS_OF_WEEK_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 bg-white/10 px-2.5 py-1 rounded border border-white/20">
              <Moon className="w-3.5 h-3.5 text-emerald-300" />
              <span className="text-[11px] font-bold text-emerald-200">
                Vacances Aïd / Fériés :
              </span>
              <select
                value={calendarConfig.extraHolidayDaysBeforeToday}
                onChange={(e) => {
                  const days = Number(e.target.value)
                  const preset = HOLIDAY_PRESETS.find((p) => p.days === days)
                  onUpdateCalendarConfig({
                    extraHolidayDaysBeforeToday: days,
                    holidayLabel: preset?.label || '',
                  })
                }}
                className="bg-slate-900 text-white font-bold text-[11px] px-2 py-0.5 rounded border border-emerald-400/60 outline-none cursor-pointer"
              >
                {HOLIDAY_PRESETS.map((p) => (
                  <option key={p.days} value={p.days}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={onRolloverToNextWorkingDay}
            className="px-3 py-1 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-extrabold text-[11px] rounded shadow-sm flex items-center gap-1.5 cursor-pointer transition"
            title="Basculer l'Inventaire Physique Frigo d'aujourd'hui en Stock Veille du prochain jour ouvré et ajouter les Récupérés Non Vendus de ce soir en Entrée"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>
              Bascule Fin de Journée : Frigo ({cycleInfo.jourActuelNom}) + Récup.Soir ➔ St.Veille{' '}
              {cycleInfo.jourProchainNom} {cycleInfo.dateProchainOuvreFR}
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-0.5 border-t border-white/10">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 font-semibold">
              📥 Source St.Veille &amp; Récup.Soir :{' '}
              <strong>
                {cycleInfo.jourVeilleNom} {formatDate(effectiveVeilleDateISO)}
              </strong>
              {cycleInfo.joursReposSautesVeille > 0 && (
                <span className="ml-1.5 text-amber-300 font-bold">
                  (⚡ {cycleInfo.joursReposSautesVeille} jour(s) de repos sauté(s) :{' '}
                  {cycleInfo.motifsReposVeille.join(' + ')})
                </span>
              )}
            </span>

            <span className="text-slate-400">➔</span>

            <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-semibold">
              📅 Aujourd&apos;hui :{' '}
              <strong>
                {cycleInfo.jourActuelNom} {cycleInfo.dateActuelleFR}
              </strong>
            </span>

            <span className="text-slate-400">➔</span>

            <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 font-semibold">
              📤 Demain Ouvré (Prochain St.Veille) :{' '}
              <strong>
                {cycleInfo.jourProchainNom} {cycleInfo.dateProchainOuvreFR}
              </strong>
              {cycleInfo.joursReposSautesProchain > 0 && (
                <span className="ml-1 text-amber-300 font-bold">
                  (Saute {cycleInfo.motifsReposProchain.join(', ')})
                </span>
              )}
            </span>
          </div>
        </div>
      </div>

      {/* Bandeau de Filtres & Dates */}
      <div className="p-2.5 bg-[#e4ebf2] border-b border-[#7fa2c4] flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-700 font-semibold">Date Situation (J) :</span>
              <input
                type="date"
                value={inventoryDate}
                onChange={(e) => {
                  onInventoryDateChange(e.target.value)
                  onManualVeilleOverrideChange('')
                }}
                className="h-6 w-34 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-bold text-sky-950"
              />
              <span className="text-[11px] font-bold text-sky-800 bg-sky-100 px-1.5 py-0.5 rounded">
                {cycleInfo.jourActuelNom}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-700 font-semibold">Date Veille Ouvrée :</span>
              <input
                type="date"
                value={effectiveVeilleDateISO}
                onChange={(e) => onManualVeilleOverrideChange(e.target.value)}
                className="h-6 w-34 px-2 border border-amber-500 rounded-xs bg-amber-50 text-xs font-bold text-amber-950"
              />
              <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">
                {cycleInfo.jourVeilleNom}
              </span>
              {manualVeilleOverride && (
                <button
                  type="button"
                  onClick={() => onManualVeilleOverrideChange('')}
                  className="h-5 w-5 rounded-xs border border-amber-400 text-amber-700 hover:bg-amber-100 flex items-center justify-center text-[10px] cursor-pointer"
                  title="Réinitialiser à la veille ouvrée calculée automatiquement"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={selectedLocation}
              onChange={(e) => onSelectedLocationChange(e.target.value)}
              className="h-6 w-56 px-2 border border-[#7fa2c4] rounded-xs bg-white text-xs font-medium text-slate-800"
            >
              {INVENTORY_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onModeChange('frigo')}
              className="h-7 px-2.5 bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-[11px] rounded-xs flex items-center gap-1 shadow-2xs cursor-pointer"
            >
              <Snowflake className="w-3.5 h-3.5" />
              <span>Inventaire Frigo (A4)</span>
            </button>

            <button
              type="button"
              onClick={() => onModeChange('situation_matiere')}
              className="h-7 px-2.5 bg-blue-700 hover:bg-blue-800 text-white font-bold text-[11px] rounded-xs flex items-center gap-1 shadow-2xs cursor-pointer"
            >
              <Boxes className="w-3.5 h-3.5" />
              <span>Situation Matière &amp; Emballages</span>
            </button>

            <button
              type="button"
              onClick={onAlignTheoriqueOnPhysique}
              className="h-7 px-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] rounded-xs flex items-center gap-1 shadow-2xs cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5" />
              <span>Régulariser Écarts ({summaryStats.nbEcarts})</span>
            </button>

            <button
              type="button"
              onClick={() =>
                toast.success(
                  `Inventaire Frigo du ${cycleInfo.jourActuelNom} ${cycleInfo.dateActuelleFR} enregistré ! Il servira de Stock Veille pour le ${cycleInfo.jourProchainNom} ${cycleInfo.dateProchainOuvreFR}.`
                )
              }
              className="h-7 px-3 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-[11px] rounded-xs flex items-center gap-1 shadow-2xs cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Valider Stock</span>
            </button>
          </div>
        </div>

        <InventoryFilterBar
          searchTerm={searchTerm}
          onSearchChange={onSearchChange}
          selectedFamilleFilter={selectedFamilleFilter}
          onFamilleFilterChange={onFamilleFilterChange}
          onlyDiscrepancies={onlyDiscrepancies}
          onDiscrepanciesChange={onDiscrepanciesChange}
          displayUnitMode={displayUnitMode}
          onDisplayUnitModeChange={onDisplayUnitModeChange}
          famillesList={famillesList}
          itemsCount={itemsCount}
          filteredCount={filteredCount}
          summaryStats={summaryStats}
          cycleInfo={cycleInfo}
          onResetFilters={onResetFilters}
        />

        <InventoryDisplayUnitSelector
          displayUnitMode={displayUnitMode}
          onDisplayUnitModeChange={onDisplayUnitModeChange}
          cycleInfo={cycleInfo}
        />
      </div>
    </>
  )
})
