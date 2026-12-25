'use client'

import React from 'react'
import Link from 'next/link'
import { Warehouse, Calculator, Radar, ShieldCheck, Smartphone } from 'lucide-react'
import type { SalgesRoleDefinition } from '@/lib/salges-roles-engine'
import type { SmartRoleId } from '@/lib/smart-alerts'

interface ShellTopRoleBarProps {
  isAr: boolean
  activeSmartRole: SmartRoleId
  visibleTopRoles: SalgesRoleDefinition[]
  activeRoleDef: SalgesRoleDefinition | undefined
  onSelectRole: (roleDef: SalgesRoleDefinition) => void
}

export const ShellTopRoleBar = React.memo(function ShellTopRoleBar({
  isAr,
  activeSmartRole,
  visibleTopRoles,
  activeRoleDef,
  onSelectRole,
}: ShellTopRoleBarProps) {
  return (
    <div className="w-full shrink-0 bg-gradient-to-r from-[#0f172a] via-[#1e293b] to-[#0f172a] text-white border-b border-slate-700/80 px-2.5 sm:px-4 md:px-5 py-1.5 sm:py-2 xl:py-2.5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-1.5 sm:gap-2 xl:gap-4 shadow-sm z-30 print:hidden">
      <Link href="/admin" className="flex items-center gap-2 sm:gap-3 min-w-0 group">
        <div className="h-7 w-7 sm:h-9 sm:w-9 xl:h-10 xl:w-10 rounded-lg sm:rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center font-black text-sm sm:text-base xl:text-lg shadow-md border border-white/15 shrink-0 group-hover:scale-105 transition">
          S
        </div>
        <div className="min-w-0 flex-1">
          <div className="hidden sm:flex flex-wrap items-center gap-2">
            <span className="text-[10px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/30">
              {isAr ? 'فضاءات عمل SALGES الذكية' : 'SALGES Role-Based Smart Workspaces'}
            </span>
            <span className="text-[11px] text-slate-300 font-medium hidden md:inline">
              {isAr ? 'فضاءات العمل الذكية حسب الدور' : 'Espaces de Travail Intelligents par Rôle'}
            </span>
          </div>
          <h1 className="text-xs sm:text-sm md:text-base font-extrabold tracking-tight sm:mt-0.5 truncate">
            {activeSmartRole === 'magasinier'
              ? isAr
                ? 'SALGES المستودع — رصيف الشحن والتفريغ السريع'
                : 'SALGES Magasin — Quai de Chargement & Déchargement Rapide'
              : activeSmartRole === 'comptable'
              ? isAr
                ? 'SALGES المالية — شباك الإغلاق الموحد (60 ث) ورادار الشيكات'
                : 'SALGES Finance — Guichet de Clôture Unifié (60s) & Radar Chèques'
              : activeSmartRole === 'superviseur'
              ? isAr
                ? 'SALGES المشرف — القيادة الميدانية المباشرة والأهداف'
                : 'SALGES Superviseur — Pilotage Terrain en Direct & Objectifs'
              : isAr
              ? 'SALGES الإدارة — مركز التحكم والحكامة'
              : 'SALGES Admin — Centre de Contrôle & Gouvernance'}
          </h1>
        </div>
      </Link>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar xl:overflow-visible xl:flex-wrap xl:justify-end min-w-0 max-w-full pb-0.5 xl:pb-0">
        {visibleTopRoles.map((roleDef) => {
          const Icon =
            roleDef.workspaceCockpit === 'magasinier'
              ? Warehouse
              : roleDef.workspaceCockpit === 'comptable'
              ? Calculator
              : roleDef.workspaceCockpit === 'superviseur'
              ? Radar
              : ShieldCheck
          const isActive = activeRoleDef?.id === roleDef.id
          return (
            <button
              key={roleDef.id}
              type="button"
              onClick={() => onSelectRole(roleDef)}
              className={`flex items-center gap-1.5 sm:gap-2 rounded-lg sm:rounded-xl px-2 py-1 sm:px-2.5 sm:py-1.5 text-[11px] sm:text-xs font-bold transition cursor-pointer shrink-0 ${
                isActive
                  ? 'bg-[#0284c7] text-white shadow-sm ring-1 sm:ring-2 ring-sky-300/50'
                  : 'bg-white/10 text-slate-200 hover:bg-white/15'
              }`}
            >
              <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              <div className={`${isAr ? 'text-right' : 'text-left'} leading-tight`}>
                <div className="whitespace-nowrap">{isAr ? roleDef.nameAr || roleDef.name : roleDef.name}</div>
                <div className="hidden md:block text-[10px] font-normal opacity-80 max-w-[140px] truncate">
                  {isAr ? roleDef.subtitleAr || roleDef.subtitle : roleDef.subtitle}
                </div>
              </div>
            </button>
          )
        })}
        <div
          className="flex items-center gap-1.5 sm:gap-2 rounded-lg sm:rounded-xl px-2 py-1 sm:px-2.5 sm:py-1.5 text-[11px] sm:text-xs font-bold bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 shadow-sm shrink-0"
          title={
            isAr
              ? 'مزامنة حصرية عبر قاعدة البيانات المشتركة Supabase'
              : 'Synchronisation exclusive via la base de données partagée Supabase'
          }
        >
          <Smartphone className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-emerald-400" />
          <div className={`${isAr ? 'text-right' : 'text-left'} leading-tight`}>
            <div className="whitespace-nowrap">{isAr ? 'مزامنة القاعدة' : 'DB Sync'}</div>
            <div className="hidden md:block text-[10px] font-normal opacity-90">
              {isAr ? 'متصل عبر قاعدة البيانات' : 'Connecté via Base de Données'}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
})
