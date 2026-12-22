'use client'

import React from 'react'
import { Lock } from 'lucide-react'
import { APP_VERSION, APP_BUILD_NUMBER, APP_VERSION_UPDATED_AT } from '@/lib/app-version'

interface ShellStatusFooterProps {
  isAr: boolean
  currentAgency: string
  currentTime: string
}

export const ShellStatusFooter = React.memo(function ShellStatusFooter({
  isAr,
  currentAgency,
  currentTime,
}: ShellStatusFooterProps) {
  return (
    <footer className="h-6 shrink-0 bg-white border-t border-slate-200 px-3 flex items-center justify-between text-[11px] text-slate-500 z-30 font-medium">
      <div className="flex items-center gap-2 truncate">
        <Lock className="h-3 w-3 text-emerald-600 shrink-0" />
        <span className="font-bold text-sky-700 truncate">
          {isAr ? 'SALGES DESKTOP — نظام التدبير والتوزيع' : 'SALGES DESKTOP — Système de Gestion & Distribution'}
        </span>
        <span className="hidden sm:inline">&nbsp;·&nbsp;</span>
        <span className="hidden sm:inline">{currentAgency}</span>
        <span className="hidden md:inline">&nbsp;·&nbsp;</span>
        <span className="hidden md:inline font-mono text-slate-600" title={`Updated ${APP_VERSION_UPDATED_AT}`}>
          v{APP_VERSION} (#{APP_BUILD_NUMBER})
        </span>
        <span className="hidden lg:inline">&nbsp;·&nbsp;</span>
        <span className="font-bold text-slate-700 hidden lg:inline">admin@salges.ma</span>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <span className="font-mono text-slate-400 text-[10px] hidden sm:inline">SALGES-CLOUD-SYNC</span>
        <span className="font-mono text-slate-700 font-bold">{currentTime || '--:--'}</span>
      </div>
    </footer>
  )
})
