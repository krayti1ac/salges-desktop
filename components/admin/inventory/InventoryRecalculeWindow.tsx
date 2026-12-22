'use client'

import React from 'react'
import type { InventoryCycleInfo } from '@/lib/inventory/admin-inventory-types'

interface InventoryRecalculeWindowProps {
  cycleInfo: InventoryCycleInfo
  recalcProgress: number
  isRecalculating: boolean
  tabsBar?: React.ReactNode
  onRecalculate: () => void
  onClose: () => void
}

export const InventoryRecalculeWindow = React.memo(function InventoryRecalculeWindow({
  cycleInfo,
  recalcProgress,
  isRecalculating,
  tabsBar,
  onRecalculate,
  onClose,
}: InventoryRecalculeWindowProps) {
  return (
    <div className="flex flex-col h-full bg-[#cddbe8] p-3 text-slate-800 text-xs font-sans select-none overflow-auto">
      <div className="mb-2 flex items-center justify-between gap-2 bg-white p-1.5 border border-slate-300 rounded-xs">
        {tabsBar ? (
          <div className="flex-1">{tabsBar}</div>
        ) : (
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-xs font-extrabold text-sky-900 flex items-center gap-1.5">
              Recalcul de Stock &amp; Synchronisation
            </span>
          </div>
        )}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onClose}
            className="w-5 h-4 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[10px]"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="w-full max-w-3xl mx-auto my-auto bg-[#edf3f8] border border-[#7fa2c4] rounded-xs shadow-md overflow-hidden">
        <div className="bg-white border-b border-slate-300 px-3 py-1.5 flex items-center justify-between">
          <span className="text-[12px] font-bold text-slate-800">
            Recalcul de Stock &amp; Synchronisation Frigo / Récupérés Soir / PMP
          </span>
        </div>

        <div className="p-6 flex flex-col items-center space-y-5 bg-[#edf3f8]">
          <div className="w-full h-[105px] bg-linear-to-b from-[#e2e2e2] via-[#cccccc] to-[#bdbdbd] border border-[#9e9e9e] shadow-inner rounded-xs relative overflow-hidden flex items-center justify-center px-4 text-center">
            {recalcProgress > 0 && (
              <div
                className="absolute left-0 top-0 bottom-0 bg-[#06b025]/80 transition-all duration-300"
                style={{ width: `${recalcProgress}%` }}
              />
            )}
            <span className="relative z-10 font-mono font-bold text-slate-900 text-xs">
              {recalcProgress > 0
                ? `${recalcProgress}% — Recalcul en cours (Stock Veille Frigo du ${cycleInfo.dateVeilleOuvreeFR} + Récupérés Soir + Mouvements)...`
                : `Prêt pour le recalcul intégral depuis l'Inventaire Frigo du ${cycleInfo.jourVeilleNom} ${cycleInfo.dateVeilleOuvreeFR}`}
              </span>
          </div>

          <button
            type="button"
            onClick={onRecalculate}
            className={`w-[260px] h-[76px] rounded-xs text-[12px] border transition cursor-pointer shadow-2xs ${
              isRecalculating
                ? 'bg-[#1976d2] text-white border-[#1565c0] font-semibold'
                : 'bg-[#e3eff8] hover:bg-[#1976d2] text-[#005a9e] hover:text-white border-[#3b99fc] font-bold'
            }`}
          >
            Recalcul de Stock
          </button>
        </div>
      </div>
    </div>
  )
})