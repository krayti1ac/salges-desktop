'use client'

import React from 'react'
import { Settings, Warehouse, Calculator, Radar } from 'lucide-react'
import type { SmartRoleId } from '@/lib/smart-alerts'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  ChevronDown,
} from '@/components/ui/dropdown-menu'

const ROLE_ITEMS: { id: SmartRoleId; label: string; icon: React.ElementType }[] = [
  { id: 'admin', label: 'الإدارة', icon: Settings },
  { id: 'magasinier', label: 'المستودع', icon: Warehouse },
  { id: 'comptable', label: 'المالية', icon: Calculator },
  { id: 'superviseur', label: 'المشرف', icon: Radar },
]

export function RoleSwitcherDropdown({
  activeSmartRole,
  onSwitchRole,
  isAr,
}: {
  activeSmartRole: SmartRoleId
  onSwitchRole: (role: SmartRoleId) => void
  isAr: boolean
}) {
  const current = ROLE_ITEMS.find((r) => r.id === activeSmartRole) ?? ROLE_ITEMS[0]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-1 px-2 py-1 rounded-md border border-transparent text-[11px] font-semibold text-slate-600 hover:bg-slate-100 hover:border-slate-200 transition"
        >
          <span className={`hidden xl:inline ${isAr ? 'text-right' : 'text-left'}`}>{current.label}</span>
          <ChevronDown className="h-3 w-3 shrink-0 text-slate-400" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent isRtl={isAr}>
        {ROLE_ITEMS.map((r) => {
          const RIcon = r.icon
          const isSelected = activeSmartRole === r.id
          return (
            <DropdownMenuItem
              key={r.id}
              roleId={r.id}
              activeRole={activeSmartRole}
              isRtl={isAr}
              onClick={() => onSwitchRole(r.id)}
              className="flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium"
            >
              <RIcon className="h-3.5 w-3.5 shrink-0" />
              <span className={`flex-1 ${isAr ? 'text-right' : 'text-left'}`}>{r.label}</span>
              {isSelected && <span className="text-[#0369a1] text-[10px] font-bold">محدد</span>}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
