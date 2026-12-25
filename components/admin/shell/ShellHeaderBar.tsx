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
    <header className="shrink-0 bg-white border-b border-slate-200 px-2 sm:px-3 py-1.5 flex items-center justify-between gap-1.5 sm:gap-2 z-20 shadow-2xs">
      <div className="flex items-center gap-1.5 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          title={isAr ? 'إظهار / إخفاء القائمة الجانبية' : 'Afficher / Masquer le menu'}
          className="flex items-center justify-center gap-1.5 px-2 py-1.5 sm:p-1.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition cursor-pointer shrink-0"
        >
          <PanelLeft className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
          <span className="md:hidden text-[11px] font-bold">{isAr ? 'القائمة' : 'Menu'}</span>
        </button>
      </div>

      <div className="flex items-center gap-1.5 min-w-0">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-[#f8fafc] hover:bg-white hover:border-[#0284c7] px-2 sm:px-2.5 py-1.5 sm:py-1 text-xs text-slate-600 shadow-2xs transition cursor-pointer shrink-0"
          title={isAr ? 'بحث SALGES (Ctrl+K)' : 'Recherche SALGES (Ctrl+K)'}
        >
          <Search className="h-3.5 w-3.5 text-[#0284c7]" />
          <span className="hidden lg:inline text-[11px] text-slate-500">
            {isAr ? 'بحث SALGES...' : 'Recherche SALGES...'}
          </span>
          <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-mono font-bold text-slate-700">
            <Command className="h-2.5 w-2.5" /> Ctrl+K
          </kbd>
        </button>

        <div ref={containerRef} className="relative">
          <button
            type="button"
            onClick={() => setUserCardOpen(!userCardOpen)}
            title={isAr ? `المستخدم المتصل: ${activeUsername}` : `Utilisateur connecté : ${activeUsername}`}
            className="relative flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2 py-1.5 sm:py-1 text-[11px] font-bold text-slate-700 transition cursor-pointer"
          >
            <UserCheck className="h-3.5 w-3.5 text-amber-600 shrink-0" />
            <span className="hidden sm:inline">{isAr ? 'مستخدم' : 'Utilisateur'}</span>
            <span className="text-amber-700 max-w-[80px] sm:max-w-[140px] truncate">{activeUsername}</span>
            {telegramAlertCount > 0 && (
              <span className="absolute -top-1 -end-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 text-white text-[9px] font-bold px-1">
                {telegramAlertCount}
              </span>
            )}
          </button>

          {userCardOpen && (
            <div className="absolute end-0 top-full mt-1 z-50 w-[min(18rem,calc(100vw-1rem))] max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-lg flex flex-col items-stretch gap-1.5 [&>button]:w-full [&>button]:justify-start [&>span]:text-center">
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-amber-400/45 relative">
                <UserCheck className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                <div className="leading-tight min-w-0 pr-5">
                  <div className="text-[9px] uppercase tracking-wider font-bold text-amber-200/85">
                    {isAr ? 'المستخدم' : 'Utilisateur'}
                  </div>
                  <div className="text-[11px] font-black text-amber-300 truncate">
                    {activeUsername}
                  </div>
                  {activeUserCode && (
                    <div className="text-[9px] uppercase tracking-wider font-bold text-amber-200/85 mt-0.5">
                      {isAr ? 'رقم المستخدم' : 'Numéro utilisateur'}
                    </div>
                  )}
                  {activeUserCode && (
                    <div className="text-[10px] font-mono font-bold text-amber-300 truncate">
                      {activeUserCode}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setUserCardOpen(false)}
                  title={isAr ? 'إغلاق البطاقة' : 'Fermer la carte'}
                  className="absolute top-1.5 end-1.5 p-1 rounded hover:bg-white/10 text-amber-300 hover:text-amber-100 transition cursor-pointer"
                >
                  <X className="h-3.5 w-3.5 shrink-0" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  router.push('/admin/settings?view=telegram')
                  setUserCardOpen(false)
                }}
                title={isAr ? 'SALGES — مركز التنبيهات الذكية تيليغرام' : "SALGES — Centre d'Alertes Intelligentes Telegram"}
                className="relative flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 transition cursor-pointer"
              >
                <Bell className="h-3.5 w-3.5 text-rose-600 shrink-0" />
                <span>Telegram</span>
                <span className="rounded-full bg-rose-600 text-white text-[10px] px-1.5 py-0.2 font-mono">
                  {telegramAlertCount}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleWorkspaceMode}
                title={isAr ? 'التبديل إلى النمط المكتبي الكلاسيكي' : 'Basculer vers le Mode Desktop Classique'}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 transition cursor-pointer"
              >
                <Monitor className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                <span>{isAr ? 'الوضع الكلاسيكي / العصري' : 'Mode Classique / Moderne'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleDensity}
                title={
                  density === 'compact'
                    ? isAr ? 'الانتقال للعرض المريح' : 'Passer en affichage Confort'
                    : isAr ? 'الانتقال للعرض المضغوط للشاشات الكثيفة' : 'Passer en affichage Compact (écrans denses)'
                }
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                  density === 'compact'
                    ? 'bg-sky-50 border-sky-200 text-sky-800 hover:bg-sky-100'
                    : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {density === 'compact' ? (isAr ? 'العرض: مضغوط' : 'Affichage : Compact') : isAr ? 'العرض: مريح' : 'Affichage : Confort'}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleFocusMode}
                title={isAr ? 'وضع ملء المساحة (Alt+F)' : 'Mode Plein Espace (Alt+F)'}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                  focusMode
                    ? 'bg-amber-500 hover:bg-amber-600 border-amber-400 text-slate-950 shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                }`}
              >
                {focusMode ? <Minimize2 className="h-3.5 w-3.5 shrink-0" /> : <Maximize2 className="h-3.5 w-3.5 shrink-0" />}
                <span>
                  {focusMode ? (isAr ? 'إنهاء التركيز' : 'Quitter focus') : isAr ? 'ملء المساحة' : 'Plein espace'}
                </span>
              </button>

              <span
                className="rounded-md bg-sky-50 border border-sky-200 px-2 py-1 font-mono text-[10px] font-bold text-sky-700"
                title={`Build #${APP_BUILD_NUMBER} • ${APP_VERSION_UPDATED_AT}`}
              >
                v{APP_VERSION}
              </span>

              <button
                type="button"
                onClick={onCloseProgram}
                title={isAr ? 'إغلاق البرنامج' : 'Fermer le programme'}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-rose-300 text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 transition cursor-pointer"
              >
                <Power className="h-3.5 w-3.5 shrink-0" />
                <span>{isAr ? 'إغلاق البرنامج' : 'Fermer le programme'}</span>
              </button>

              <div
                className="flex w-full items-center justify-between rounded-lg border border-slate-300 bg-slate-100 p-0.5 text-[10px] font-bold shadow-2xs [&>button]:flex-1"
                title={isAr ? 'التبديل بين العربية والفرنسية' : 'Basculer entre Français et Arabe'}
              >
                <button
                  type="button"
                  data-no-translate="true"
                  onClick={() => setLanguage('ar')}
                  className={`px-1.5 py-1 rounded-md transition cursor-pointer ${
                    isAr ? 'bg-[#0284c7] text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  AR · العربية
                </button>
                <button
                  type="button"
                  data-no-translate="true"
                  onClick={() => setLanguage('fr')}
                  className={`px-1.5 py-1 rounded-md transition cursor-pointer ${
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