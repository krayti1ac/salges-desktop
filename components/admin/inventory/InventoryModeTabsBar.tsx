'use client'

import React from 'react'
import type { InventoryMode } from '@/lib/inventory/admin-inventory-types'

interface InventoryModeTabsBarProps {
  activeMode: InventoryMode
  onModeChange: (id: InventoryMode) => void
  onRecalculate: () => void
  router: ReturnType<typeof import('next/navigation').useRouter>
}

export const InventoryModeTabsBar = React.memo(function InventoryModeTabsBar({
  activeMode,
  onModeChange,
  onRecalculate,
  router,
}: InventoryModeTabsBarProps) {
  const modeTabs = [
    { id: 'reference' as InventoryMode, label: '⚖️ État, Rapprochement & Valorisation Stock' },
    { id: 'radar' as InventoryMode, label: '📡 Radar Stock, Réservé & Commande' },
    { id: 'frigo' as InventoryMode, label: '❄️ Inventaire Frigo Quotidien' },
    { id: 'situation_matiere' as InventoryMode, label: '📦 Situation Matière & Emballages' },
    { id: 'redressement' as InventoryMode, label: '🔧 Redressements de Stock' },
    { id: 'abimes' as InventoryMode, label: '⚠️ Produits Abîmés Dépôt' },
  ] as const

  return (
    <div className="flex flex-wrap items-center justify-between gap-1.5">
      <div className="flex items-center gap-1 bg-[#d4d0c8] p-0.5 border border-[#808080] flex-wrap">
        {modeTabs.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => onModeChange(m.id)}
            className={`px-2.5 py-1 text-[11px] transition-colors cursor-pointer border ${
              activeMode === m.id
                ? 'bg-[#0000ff] text-[#ffff99] font-bold border-[#000080]'
                : 'bg-[#d4d0c8] text-black hover:bg-white font-bold border-[#808080]'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1 bg-[#d4d0c8] p-0.5 border border-[#808080] flex-wrap">
        <button
          type="button"
          onClick={onRecalculate}
          className="px-2.5 py-0.5 text-[10px] bg-[#ffff99] hover:bg-white text-[#000080] border border-[#808080] font-bold cursor-pointer"
          title="Recalculer automatiquement le Stock Théorique et le Coût PMP"
        >
          🔄 Recalculer Stock & PMP
        </button>
        <button
          type="button"
          onClick={() => router.push('/admin/stock/fiche')}
          className="px-2 py-0.5 text-[10px] bg-white hover:bg-[#ffffcc] text-[#000080] border border-[#808080] font-bold cursor-pointer"
        >
          📋 Fiche de Stock
        </button>
        <button
          type="button"
          onClick={() => router.push('/admin/loading?tab=f16_rendus')}
          className="px-2 py-0.5 text-[10px] bg-white hover:bg-[#ffffcc] text-[#000080] border border-[#808080] font-bold cursor-pointer"
        >
          🚚 Rendus & Déchargement
        </button>
      </div>
    </div>
  )
})