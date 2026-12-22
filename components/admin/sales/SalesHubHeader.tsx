'use client'

import React from 'react'
import { useRouter } from 'next/navigation'

interface SalesHubHeaderProps {
  title: string
  activeTabId: 'saisie' | 'consult' | 'modif'
}

const HUB_TABS = [
  { id: 'saisie', label: '🚚 Saisie BL (Omni-Search)', href: '/admin/sales?mode=mixte' },
  { id: 'consult', label: '🔍 Consultations BLs', href: '/admin/sales?mode=consultations' },
  { id: 'modif', label: '✏️ Modifications (Ventes)', href: '/admin/sales?mode=modifications' },
  { id: 'avoirs', label: '↩️ Avoirs Clients', href: '/admin/ventes/avoirs' },
  { id: 'fact', label: '🧾 Facturation', href: '/admin/ventes/facturation' },
  { id: 'devis', label: '📑 Devis & Proforma', href: '/admin/ventes/devis' },
  { id: 'bc', label: '📋 Bons de Commande', href: '/admin/ventes/commandes' },
] as const

export const SalesHubHeader = React.memo(function SalesHubHeader({
  title,
  activeTabId,
}: SalesHubHeaderProps) {
  const router = useRouter()

  return (
    <div className="bg-[#f0f4f8] border-b border-slate-300 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 flex-wrap">
        <span data-legacy-window-bar="true" className="text-xs font-black text-slate-800">
          {title}
        </span>
        <div className="flex items-center gap-1 bg-slate-200/70 p-0.5 rounded border border-slate-300 flex-wrap">
          {HUB_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => router.push(tab.href)}
              className={`px-2 py-0.5 text-[10px] rounded transition cursor-pointer ${
                tab.id === activeTabId
                  ? 'bg-[#0284c7] text-white font-bold shadow-2xs'
                  : 'text-slate-700 hover:bg-white font-medium'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
      <div data-legacy-window-bar="true" className="flex items-center gap-1">
        <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">_</span>
        <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">□</span>
        <span
          onClick={() => router.push('/admin')}
          className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[9px] cursor-pointer"
        >
          ✕
        </span>
      </div>
    </div>
  )
})
