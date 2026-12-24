'use client'

import React, { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import {
  PanelLeft,
  Search,
  Command,
  Bell,
  UserCheck,
  X,
  Monitor,
  SlidersHorizontal,
  Minimize2,
  Maximize2,
  Power,
} from 'lucide-react'
import { APP_VERSION, APP_BUILD_NUMBER, APP_VERSION_UPDATED_AT } from '@/lib/app-version'
import type { WorkspaceDensity } from '@/lib/smart-alerts'

interface ShellHeaderBarProps {
  isAr: boolean
  setLanguage: (lang: 'fr' | 'ar') => void
  telegramAlertCount: number
  userCardOpen: boolean
  setUserCardOpen: (open: boolean) => void
  activeUsername: string
  activeUserCode: string
  density: WorkspaceDensity
  focusMode: boolean
  onToggleSidebar: () => void
  onOpenCommandPalette: () => void
  onToggleWorkspaceMode: () => void
  onToggleDensity: () => void
  onToggleFocusMode: () => void
  onCloseProgram: () => void
}

export const ShellHeaderBar = React.memo(function ShellHeaderBar({
  isAr,
  setLanguage,
  telegramAlertCount,
  userCardOpen,
  setUserCardOpen,
  activeUsername,
  activeUserCode,
  density,
  focusMode,
  onToggleSidebar,
  onOpenCommandPalette,
  onToggleWorkspaceMode,
  onToggleDensity,
  onToggleFocusMode,
  onCloseProgram,
}: ShellHeaderBarProps) {
  const router = useRouter()
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!userCardOpen) return
    const onClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setUserCardOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setUserCardOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClickOutside)
      document.removeEventListener('keydown', onKey)
    }
  }, [userCardOpen, setUserCardOpen])

  return (
    <header className="shrink-0 bg-white border-b border-slate-200 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 z-20 shadow-2xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleSidebar}
          title={isAr ? 'إظهار / إخفاء القائمة الجانبية' : 'Afficher / Masquer le menu'}
          className="flex items-center justify-center p-1.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition cursor-pointer"
        >
          <PanelLeft className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-[#f8fafc] hover:bg-white hover:border-[#0284c7] px-2.5 py-1 text-xs text-slate-600 shadow-2xs transition cursor-pointer"
        >
          <Search className="h-3.5 w-3.5 text-[#0284c7]" />
          <span className="hidden lg:inline text-[11px] text-slate-500">
            {isAr ? 'بحث SALGES...' : 'Recherche SALGES...'}
          </span>
          <kbd className="inline-flex items-center gap-0.5 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-mono font-bold text-slate-700">
            <Command className="h-2.5 w-2.5" /> Ctrl+K
          </kbd>
        </button>

        <div ref={containerRef} className="relative">
          <button
            type="button"
            onClick={() => setUserCardOpen(!userCardOpen)}
            title={isAr ? `المستخدم المتصل: ${activeUsername}` : `Utilisateur connecté : ${activeUsername}`}
            className="relative flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-700 transition cursor-pointer"
          >
            <UserCheck className="h-3.5 w-3.5 text-amber-600" />
            <span>{isAr ? 'مستخدم' : 'Utilisateur'}</span>
            <span className="text-amber-700">{activeUsername}</span>
            {telegramAlertCount > 0 && (
              <span className="absolute -top-1 -end-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 text-white text-[9px] font-bold px-1">
                {telegramAlertCount}
              </span>
            )}
          </button>

          {userCardOpen && (
            <div className="absolute end-0 top-full mt-1 z-50 w-72 rounded-xl border border-slate-200 bg-white p-2 shadow-lg flex flex-col items-stretch gap-1 [&>button]:w-full [&>button]:justify-start [&>span]:text-center">
              <div className="flex items-center gap-2 px-2 py-1 rounded-lg bg-slate-950/60 border border-amber-400/45 relative">
                <UserCheck className="h-3 w-3 text-amber-300 shrink-0" />
                <div className="leading-tight">
                  <div className="text-[8px] uppercase tracking-wider font-bold text-amber-200/85">
                    {isAr ? 'المستخدم' : 'Utilisateur'}
                  </div>
                  <div className="text-[10px] font-black text-amber-300 max-w-[120px] truncate">
                    {activeUsername}
                  </div>
                  {activeUserCode && (
                    <div className="text-[8px] uppercase tracking-wider font-bold text-amber-200/85 mt-0.5">
                      {isAr ? 'رقم المستخدم' : 'Numéro utilisateur'}
                    </div>
                  )}
                  {activeUserCode && (
                    <div className="text-[10px] font-mono font-bold text-amber-300 max-w-[120px] truncate">
                      {activeUserCode}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setUserCardOpen(false)}
                  title={isAr ? 'إغلاق البطاقة' : 'Fermer la carte'}
                  className="absolute top-1 right-1 p-0.5 rounded hover:bg-amber-50 text-amber-500 hover:text-amber-700 transition cursor-pointer"
                >
                  <X className="h-3 w-3 shrink-0" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  router.push('/admin/settings?view=telegram')
                  setUserCardOpen(false)
                }}
                title={isAr ? 'SALGES — مركز التنبيهات الذكية تيليغرام' : "SALGES — Centre d'Alertes Intelligentes Telegram"}
                className="relative flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 px-2 py-1 text-[11px] font-bold text-rose-700 transition cursor-pointer"
              >
                <Bell className="h-3.5 w-3.5 text-rose-600" />
                <span>Telegram</span>
                <span className="rounded-full bg-rose-600 text-white text-[10px] px-1.5 py-0.2 font-mono">
                  {telegramAlertCount}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleWorkspaceMode}
                title={isAr ? 'التبديل إلى النمط المكتبي الكلاسيكي' : 'Basculer vers le Mode Desktop Classique'}
                className="inline-flex items-center gap-1 rounded-md bg-white/10 hover:bg-white/20 border border-white/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-200 transition cursor-pointer"
              >
                <Monitor className="h-2.5 w-2.5" />
                <span className="hidden sm:inline">{isAr ? 'كلاسيكي' : 'Classique'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleDensity}
                title={
                  density === 'compact'
                    ? isAr ? 'الانتقال للعرض المريح' : 'Passer en affichage Confort'
                    : isAr ? 'الانتقال للعرض المضغوط للشاشات الكثيفة' : 'Passer en affichage Compact (écrans denses)'
                }
                className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9px] font-bold transition cursor-pointer ${
                  density === 'compact'
                    ? 'bg-sky-500/25 border-sky-400/50 text-sky-100 hover:bg-sky-500/35'
                    : 'bg-white/10 border-white/20 text-slate-200 hover:bg-white/20'
                }`}
              >
                <SlidersHorizontal className="h-2.5 w-2.5" />
                <span className="hidden sm:inline">
                  {density === 'compact' ? (isAr ? 'مضغوط' : 'Compact') : isAr ? 'مريح' : 'Confort'}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleFocusMode}
                title={isAr ? 'وضع ملء المساحة (Alt+F)' : 'Mode Plein Espace (Alt+F)'}
                className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[9px] font-bold transition cursor-pointer ${
                  focusMode
                    ? 'bg-amber-500 hover:bg-amber-600 border-amber-300 text-slate-950 shadow-xs'
                    : 'bg-white/10 hover:bg-white/20 border-white/20 text-amber-200'
                }`}
              >
                {focusMode ? <Minimize2 className="h-2.5 w-2.5" /> : <Maximize2 className="h-2.5 w-2.5" />}
                <span className="hidden sm:inline">
                  {focusMode ? (isAr ? 'إنهاء التركيز' : 'Quitter focus') : isAr ? 'ملء المساحة' : 'Plein espace'}
                </span>
              </button>

              <span
                className="rounded bg-sky-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-sky-300"
                title={`Build #${APP_BUILD_NUMBER} • ${APP_VERSION_UPDATED_AT}`}
              >
                v{APP_VERSION}
              </span>

              <button
                type="button"
                onClick={onCloseProgram}
                title={isAr ? 'إغلاق البرنامج' : 'Fermer le programme'}
                className="flex items-center gap-1 px-1.5 py-0.5 rounded-md border border-rose-300 text-[9px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 transition cursor-pointer"
              >
                <Power className="h-2.5 w-2.5 shrink-0" />
                <span className="hidden sm:inline">{isAr ? 'إغلاق البرنامج' : 'Fermer le programme'}</span>
                <span className="sm:hidden">{isAr ? 'إغلاق' : 'Fermer'}</span>
              </button>

              <div
                className="flex w-full items-center justify-between rounded-lg border border-slate-300 bg-slate-100 p-0.5 text-[9px] font-bold shadow-2xs [&>button]:flex-1"
                title={isAr ? 'التبديل بين العربية والفرنسية' : 'Basculer entre Français et Arabe'}
              >
                <button
                  type="button"
                  data-no-translate="true"
                  onClick={() => setLanguage('ar')}
                  className={`px-1.5 py-0.5 rounded-md transition cursor-pointer ${
                    isAr ? 'bg-[#0284c7] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  AR · العربية
                </button>
                <button
                  type="button"
                  data-no-translate="true"
                  onClick={() => setLanguage('fr')}
                  className={`px-1.5 py-0.5 rounded-md transition cursor-pointer ${
                    !isAr ? 'bg-[#0284c7] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  FR · Français
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  )
})