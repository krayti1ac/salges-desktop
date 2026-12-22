'use client'

import React from 'react'
import { Printer, FileSpreadsheet } from 'lucide-react'
import * as XLSX from 'xlsx'
import { formatAmount } from '@/lib/utils'
import { decomposeStockEnCaissesEtQte } from '@/lib/msAccessFrigoEngine'
import type { UnifiedStockRow, InventorySummaryStats, InventoryCycleInfo } from '@/lib/inventory/admin-inventory-types'
import { generateInventoryExcelRows } from '@/lib/inventory/admin-inventory-utils'
import { toast } from 'sonner'

interface InventorySummaryStatsBarProps {
  filteredItems: UnifiedStockRow[]
  summaryStats: InventorySummaryStats
  cycleInfo: InventoryCycleInfo
  inventoryDate: string
}

export const InventorySummaryStatsBar = React.memo(function InventorySummaryStatsBar({
  filteredItems,
  summaryStats,
  cycleInfo,
  inventoryDate,
}: InventorySummaryStatsBarProps) {
  const handleExportExcel = () => {
    const rows = generateInventoryExcelRows(filteredItems, cycleInfo)
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Stock_Caisses_Qte_Frigo')
    XLSX.writeFile(wb, `Stock_Caisses_Qte_${inventoryDate}.xlsx`)
    toast.success('Exportation Excel (Caisses / Reste / Unités) réussie !')
  }

  const handlePrint = () => {
    window.print()
    toast.success("Impression de l'état de rapprochement de stock lancée !")
  }

  return (
    <div className="flex flex-wrap items-center justify-between pt-2 border-t border-slate-300 bg-[#f4f7f9] p-2 mt-1 rounded-xs gap-2">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex items-center gap-1">
          <span className="text-[11px] text-slate-700 font-semibold">
            St.Veille ({cycleInfo.jourVeilleNom}) :
          </span>
          <span className="px-2 py-0.5 bg-indigo-50 border border-indigo-300 rounded-xs font-mono font-bold text-xs text-indigo-950">
            {summaryStats.totalVeilleCaisses.toLocaleString('fr-FR')} C{' '}
            <span className="text-[10px] font-normal text-indigo-700">
              ({summaryStats.totalVeille.toLocaleString('fr-FR')} u)
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1">
          <span className="text-[11px] text-emerald-800 font-semibold">
            +Récup.Soir ({cycleInfo.jourVeilleNom}) :
          </span>
          <span className="px-2 py-0.5 bg-emerald-50 border border-emerald-300 rounded-xs font-mono font-bold text-xs text-emerald-900">
            +{summaryStats.totalRecupVeilleCaisses.toLocaleString('fr-FR')} C{' '}
            <span className="text-[10px] font-normal text-emerald-700">
              (+{summaryStats.totalRecupVeilleSoir.toLocaleString('fr-FR')} u)
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1">
          <span className="text-[11px] text-blue-900 font-semibold">St.Théo :</span>
          <span className="px-2 py-0.5 bg-blue-50 border border-blue-300 rounded-xs font-mono font-bold text-xs text-blue-950">
            {summaryStats.totalTheoriqueCaisses.toLocaleString('fr-FR')} C{' '}
            <span className="text-[10px] font-normal text-blue-700">
              ({summaryStats.totalTheorique.toLocaleString('fr-FR')} u)
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1">
          <span className="text-[11px] text-cyan-900 font-semibold">
            Physique Frigo (➔St.Veille {cycleInfo.jourProchainNom}) :
          </span>
          <span className="px-2 py-0.5 bg-cyan-50 border border-cyan-400 rounded-xs font-mono font-bold text-xs text-cyan-950">
            {summaryStats.totalColis.toLocaleString('fr-FR')} C / {summaryStats.totalVrac} u{' '}
            <span className="text-[10px] font-normal text-cyan-800">
              ({summaryStats.totalPhysique.toLocaleString('fr-FR')} u)
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1">
          <span className="text-[11px] text-amber-900 font-semibold">
            Récup.Ce Soir (➔+Entrée {cycleInfo.jourProchainNom}) :
          </span>
          <span className="px-2 py-0.5 bg-amber-50 border border-amber-400 rounded-xs font-mono font-bold text-xs text-amber-950">
            +{summaryStats.totalRecupCeSoirCaisses.toLocaleString('fr-FR')} C{' '}
            <span className="text-[10px] font-normal text-amber-800">
              (+{summaryStats.totalRecupCeSoir.toLocaleString('fr-FR')} u)
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-sky-950 font-extrabold">
            Total Stock Frigo (Tarif) :
          </span>
          <span className="px-2.5 py-0.5 bg-yellow-100 border-2 border-sky-900 rounded-xs font-mono font-extrabold text-sm text-sky-950">
            {formatAmount(summaryStats.totalValPhysiqueVente)} DH
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handlePrint}
          className="px-2.5 py-1 border border-slate-300 rounded-xs bg-white hover:bg-slate-100 text-sky-800 font-semibold flex items-center gap-1 cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>Imprimer</span>
        </button>
        <button
          type="button"
          onClick={handleExportExcel}
          className="px-2.5 py-1 border border-emerald-500 rounded-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1 cursor-pointer"
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>Export Excel</span>
        </button>
      </div>
    </div>
  )
})