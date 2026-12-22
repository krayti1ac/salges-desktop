'use client'

import React, { useState } from 'react'
import { Search, PieChart } from 'lucide-react'
import type { MInvRow } from '@/lib/inventory/admin-inventory-types'
import { toast } from 'sonner'

interface InventoryModificationsWindowProps {
  savedInventories: Array<{ id: string; label: string }>
  selectedInvNumber: string
  onSelectedInvNumberChange: (id: string) => void
  invNumberInput: string
  onInvNumberInputChange: (input: string) => void
  mInvRows: MInvRow[]
  onMInvRowsChange: (rows: MInvRow[] | ((prev: MInvRow[]) => MInvRow[])) => void
  newArticleSelect: string
  onNewArticleSelectChange: (id: string) => void
  mInvArticleOptions: Array<{ id: string; reference: string; designation: string }>
  tabsBar?: React.ReactNode
  onClose: () => void
}

export const InventoryModificationsWindow = React.memo(function InventoryModificationsWindow({
  savedInventories,
  selectedInvNumber,
  onSelectedInvNumberChange,
  invNumberInput,
  onInvNumberInputChange,
  mInvRows,
  onMInvRowsChange,
  newArticleSelect,
  onNewArticleSelectChange,
  mInvArticleOptions,
  tabsBar,
  onClose,
}: InventoryModificationsWindowProps) {
  return (
    <div className="flex flex-col h-full bg-[#cddbe8] p-3 text-slate-800 text-xs font-sans select-none overflow-auto">
      <div className="mb-2 flex items-center justify-between gap-2 bg-white p-1.5 border border-slate-300 rounded-xs">
        {tabsBar ? (
          <div className="flex-1">{tabsBar}</div>
        ) : (
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-xs font-extrabold text-sky-900 flex items-center gap-1.5">
              Modifications d&apos;Inventaire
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

      <div className="w-full max-w-5xl mx-auto my-auto bg-[#edf3f8] border border-[#7fa2c4] rounded-xs shadow-md overflow-hidden flex flex-col">
        <div className="bg-white border-b border-slate-300 px-3 py-1.5 flex items-center justify-between">
          <span className="text-[12px] font-bold text-slate-800">Modifications d&apos;Inventaire</span>
        </div>

        <div className="p-5 bg-[#edf3f8] space-y-4">
          {/* Barre de recherche rapide par N° d'inventaire */}
          <div className="bg-white/80 border border-[#7fa2c4] rounded-xs px-3 py-2 flex items-center justify-center gap-3">
            <Search className="w-3.5 h-3.5 text-slate-600" />
            <label className="text-[12px] font-semibold text-slate-800">N° Inventaire :</label>
            <select
              value={selectedInvNumber}
              onChange={(e) => {
                onSelectedInvNumberChange(e.target.value)
                onInvNumberInputChange(e.target.value)
              }}
              className="w-[260px] h-7 px-2 bg-white border border-slate-300 rounded-xs text-[12px] text-slate-800 outline-none"
            >
              {(savedInventories.length > 0
                ? savedInventories
                : [
                    { id: 'INV-6172', label: '6172 - INVENTAIRE FRIGO (04/11/2026)' },
                    { id: 'INV-2026-001', label: 'INV-2026-001 (03/11/2026)' },
                  ]
              ).map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => {
                const ecarts = mInvRows.filter(
                  (r) => (Number(r.stockPhysique) || 0) !== Number(r.stock)
                )
                if (ecarts.length === 0) {
                  toast.success(
                    'Aucun écart détecté : Stock physique = Stock théorique pour tous les articles.'
                  )
                } else {
                  toast.warning(
                    `État des écarts : ${ecarts.length} article(s) avec écart détecté sur ${mInvRows.length} articles.`
                  )
                }
              }}
              className="w-[185px] h-10 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-800 shadow-2xs cursor-pointer"
            >
              <PieChart className="w-4 h-4 text-slate-700" />
              <span>État des écarts</span>
            </button>
          </div>

          <div className="border border-slate-300 bg-white h-[260px] flex flex-col justify-between overflow-hidden">
            <div className="overflow-auto flex-1">
              <table className="w-full border-collapse text-[11px]">
                <thead className="bg-[#f4f6f8] border-b border-slate-300 text-slate-700">
                  <tr>
                    <th className="w-9 border-r border-slate-300 py-1"></th>
                    <th className="w-[260px] px-2 py-1 border-r border-slate-300 font-normal text-center">
                      ---------------------Articles-------------------
                    </th>
                    <th className="w-28 px-2 py-1 border-r border-slate-300 font-normal text-left">
                      --Reference----
                    </th>
                    <th className="w-24 px-2 py-1 border-r border-slate-300 font-normal text-left">
                      CodeBarre
                    </th>
                    <th className="w-28 px-2 py-1 border-r border-slate-300 font-normal text-left">
                      Nom
                    </th>
                    <th className="w-16 px-2 py-1 border-r border-slate-300 font-normal text-left">
                      Stock
                    </th>
                    <th className="w-24 px-2 py-1 font-normal text-left">StockPhysiqu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {mInvRows.map((r) => (
                    <tr key={r.id} className="hover:bg-sky-50/40">
                      <td className="bg-[#f4f6f8] border-r border-slate-300 text-center py-1"></td>
                      <td className="px-2 py-1 border-r border-slate-200">{r.article}</td>
                      <td className="px-2 py-1 border-r border-slate-200 font-mono">
                        {r.reference}
                      </td>
                      <td className="px-2 py-1 border-r border-slate-200 font-mono">
                        {r.codeBarre}
                      </td>
                      <td className="px-2 py-1 border-r border-slate-200 truncate max-w-[110px]">
                        {r.nom}
                      </td>
                      <td className="px-2 py-1 border-r border-slate-200 font-mono">
                        {r.stock}
                      </td>
                      <td className="px-2 py-0.5">
                        <input
                          type="number"
                          value={r.stockPhysique}
                          onChange={(e) => {
                            const val = e.target.value
                            onMInvRowsChange((prev) =>
                              prev.map((row) =>
                                row.id === r.id ? { ...row, stockPhysique: val } : row
                              )
                            )
                          }}
                          className="w-full h-5 px-1 border border-slate-300 rounded-xs font-mono text-[11px]"
                        />
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <td className="bg-[#f4f6f8] border-r border-slate-300 text-center py-1 font-mono text-slate-600">
                      *
                    </td>
                    <td className="p-0.5 border-r border-slate-200">
                      <select
                        value={newArticleSelect}
                        onChange={(e) => onNewArticleSelectChange(e.target.value)}
                        className="w-full h-6 px-2 bg-linear-to-b from-[#f3f3f3] to-[#dcdcdc] border border-slate-400 text-[11px] text-slate-800 outline-none"
                      >
                        <option value="">+ Ajouter un article...</option>
                        {mInvArticleOptions.map((it) => (
                          <option key={it.id} value={it.id}>
                            {it.reference} - {it.designation}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="border-r border-slate-200"></td>
                    <td className="border-r border-slate-200"></td>
                    <td className="border-r border-slate-200"></td>
                    <td className="border-r border-slate-200"></td>
                    <td></td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-center gap-6 pt-1">
              <button
                type="button"
                onClick={() => {
                  const ecarts = mInvRows.filter(
                    (r) => (Number(r.stockPhysique) || 0) !== Number(r.stock)
                  )
                  toast.success(
                    `Inventaire physique enregistré (${mInvRows.length} articles, ${ecarts.length} écarts) !`
                  )
                }}
                className="w-[230px] h-10 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-[12px] text-slate-900 shadow-2xs cursor-pointer font-bold active:scale-95 transition"
              >
                Enregistrer
              </button>
              <button
                type="button"
                onClick={() => {
                  onMInvRowsChange([])
                  toast.warning('Liste réinitialisée')
                }}
                className="w-[240px] h-10 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-[12px] text-slate-900 shadow-2xs cursor-pointer font-bold active:scale-95 transition"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
})