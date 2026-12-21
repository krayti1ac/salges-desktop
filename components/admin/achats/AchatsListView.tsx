'use client'

import React from 'react'
import { FileSpreadsheet, Filter } from 'lucide-react'
import { formatAmount, formatDate } from '@/lib/utils'
import { resolveDisplaySupplier } from '@/lib/user-suppliers'
import { resolveDisplayChauffeur } from '@/lib/user-chauffeurs'
import { MONTH_NAMES_FR } from '@/lib/achats/achats-page-utils'
import type { useAchatsController } from '@/hooks/useAchatsController'

export interface AchatsListViewProps {
  controller: ReturnType<typeof useAchatsController>
}

export const AchatsListView = React.memo(function AchatsListView({
  controller,
}: AchatsListViewProps) {
  const {
    records,
    filteredRecords,
    filteredTotals,
    selectedFournisseur,
    setSelectedFournisseur,
    availableFournisseurs,
    selectedYear,
    setSelectedYear,
    availableYears,
    selectedMonth,
    setSelectedMonth,
    availableMonths,
    filterDateDebut,
    setFilterDateDebut,
    filterDateFin,
    setFilterDateFin,
    exportFilteredRecordsToExcel,
    handleResetFilters,
    handleOpenRecordFromList,
  } = controller

  const hasActiveFilters =
    selectedFournisseur !== 'ALL' ||
    selectedYear !== 'ALL' ||
    selectedMonth !== 'ALL' ||
    Boolean(filterDateDebut) ||
    Boolean(filterDateFin)

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-xs space-y-4">
      {/* Filter Bar */}
      <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200">
            <Filter className="w-4 h-4 text-indigo-600" />
            <span>Filtrer par :</span>
          </div>

          {/* Fournisseur */}
          <div className="flex items-center gap-1.5">
            <label className="font-semibold text-slate-600 dark:text-slate-400">
              Fournisseur :
            </label>
            <select
              value={selectedFournisseur}
              onChange={(e) => setSelectedFournisseur(e.target.value)}
              className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 px-2.5 py-1 text-xs text-slate-900 dark:text-white font-semibold rounded-md outline-none cursor-pointer focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-xs"
            >
              <option value="ALL">
                -- Tous les Fournisseurs ({availableFournisseurs.length}) --
              </option>
              {availableFournisseurs.map((frn) => (
                <option key={frn} value={frn}>
                  {frn}
                </option>
              ))}
            </select>
          </div>

          {/* Année */}
          <div className="flex items-center gap-1.5">
            <label className="font-semibold text-slate-600 dark:text-slate-400">Année :</label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 px-2.5 py-1 text-xs text-slate-900 dark:text-white font-semibold rounded-md outline-none cursor-pointer focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-xs"
            >
              <option value="ALL">-- Toutes les Années ({availableYears.length}) --</option>
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          {/* Mois */}
          <div className="flex items-center gap-1.5">
            <label className="font-semibold text-slate-600 dark:text-slate-400">Mois :</label>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 px-2.5 py-1 text-xs text-slate-900 dark:text-white font-semibold rounded-md outline-none cursor-pointer focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-xs"
            >
              <option value="ALL">-- Tous les Mois ({availableMonths.length}) --</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {MONTH_NAMES_FR[m] || m}
                </option>
              ))}
            </select>
          </div>

          {/* Date Range */}
          <div className="flex items-center gap-1.5">
            <label className="font-semibold text-slate-600 dark:text-slate-400">Du :</label>
            <input
              type="date"
              value={filterDateDebut}
              onChange={(e) => setFilterDateDebut(e.target.value)}
              className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 px-2 py-0.5 text-xs text-slate-900 dark:text-white font-semibold rounded-md outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-xs"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <label className="font-semibold text-slate-600 dark:text-slate-400">Au :</label>
            <input
              type="date"
              value={filterDateFin}
              onChange={(e) => setFilterDateFin(e.target.value)}
              className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 px-2 py-0.5 text-xs text-slate-900 dark:text-white font-semibold rounded-md outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-xs"
            />
          </div>

          {/* Export Excel */}
          <button
            type="button"
            onClick={exportFilteredRecordsToExcel}
            className="bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold px-2.5 py-1 rounded-md text-xs flex items-center gap-1.5 shadow-xs cursor-pointer transition-all hover:shadow"
            title="Exporter la liste filtrée sous Excel"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold px-2.5 py-1 rounded-md text-[11px] flex items-center gap-1 transition-colors"
            >
              ✕ Réinitialiser
            </button>
          )}
        </div>

        {/* Totals KPI Pills */}
        <div className="flex items-center gap-3 font-mono font-bold text-[11px]">
          <span className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
            Documents:{' '}
            <strong className="text-indigo-600 dark:text-indigo-400">
              {filteredRecords.length}
            </strong>{' '}
            / {records.length}
          </span>
          <span className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200">
            Brut: {formatAmount(filteredTotals.totalBrut)} DH
          </span>
          <span className="px-2.5 py-1 rounded-md bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300">
            Total Net: {formatAmount(filteredTotals.totalMontant)} DH
          </span>
        </div>
      </div>

      {/* Documents Table */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
        <table className="w-full border-collapse text-xs text-left">
          <thead>
            <tr className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
              <th className="px-3 py-2.5">Type</th>
              <th className="px-3 py-2.5">N° Bon Réception</th>
              <th className="px-3 py-2.5">N° Facture</th>
              <th className="px-3 py-2.5">Fournisseur</th>
              <th className="px-3 py-2.5">Vendeur</th>
              <th className="px-3 py-2.5">Date</th>
              <th className="px-3 py-2.5 text-right">Montant Brut</th>
              <th className="px-3 py-2.5 text-right">Total Remise</th>
              <th className="px-3 py-2.5 text-right">Montant Net</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
            {filteredRecords.map((rec) => {
              const montantBrut = (rec.totalMontant || 0) + (rec.totalRemise || 0)
              return (
                <tr
                  key={rec.id}
                  className="hover:bg-indigo-50/40 dark:hover:bg-slate-800/60 cursor-pointer transition-colors"
                  onClick={() => handleOpenRecordFromList(rec)}
                >
                  <td className="px-3 py-2 font-bold text-slate-700 dark:text-slate-300">
                    {rec.docType}
                  </td>
                  <td className="px-3 py-2 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                    {rec.bonReception}
                  </td>
                  <td className="px-3 py-2 font-mono">{rec.nFacture}</td>
                  <td className="px-3 py-2 font-semibold text-slate-900 dark:text-white">
                    {resolveDisplaySupplier(rec.fournisseur)}
                  </td>
                  <td className="px-3 py-2 text-slate-600 dark:text-slate-400">
                    {resolveDisplayChauffeur(rec.chauffeur)}
                  </td>
                  <td className="px-3 py-2 font-mono text-slate-600 dark:text-slate-400">
                    {formatDate(rec.dateAchat)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-semibold text-slate-800 dark:text-slate-200">
                    {formatAmount(montantBrut)} DH
                  </td>
                  <td className="px-3 py-2 text-right font-mono text-slate-500">
                    {formatAmount(rec.totalRemise)} DH
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-bold text-indigo-600 dark:text-indigo-400">
                    {formatAmount(rec.totalMontant)} DH
                  </td>
                </tr>
              )
            })}
            {filteredRecords.length === 0 && (
              <tr>
                <td colSpan={9} className="text-center py-8 text-slate-400 italic">
                  Aucun document trouvé pour les filtres sélectionnés.
                </td>
              </tr>
            )}
          </tbody>
          {filteredRecords.length > 0 && (
            <tfoot>
              <tr className="bg-slate-50 dark:bg-slate-800/80 font-bold border-t border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white">
                <td colSpan={6} className="px-3 py-2.5 text-right font-bold">
                  TOTAL ({filteredRecords.length} documents) :
                </td>
                <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                  {formatAmount(filteredTotals.totalBrut)} DH
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-slate-600 dark:text-slate-400">
                  {formatAmount(filteredTotals.totalRemise)} DH
                </td>
                <td className="px-3 py-2.5 text-right font-mono font-bold text-indigo-600 dark:text-indigo-400">
                  {formatAmount(filteredTotals.totalMontant)} DH
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  )
})
