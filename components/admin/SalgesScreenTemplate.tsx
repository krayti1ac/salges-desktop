'use client'

import React, { useMemo, useRef } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Building2,
  Layers,
  Maximize2,
  Minimize2,
  Monitor,
  PanelLeft,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react'
import { WorkspaceDensity, WorkspaceUiMode } from '@/lib/smart-alerts'
import { resolveScreenHeaderMeta } from '@/lib/salges-ui-template'

export interface SalgesScreenTemplateProps {
  pathname: string
  searchQuery: string
  isAr: boolean
  workspaceMode: WorkspaceUiMode
  density?: WorkspaceDensity
  focusMode?: boolean
  activeUsername: string
  currentAgency: string
  currentTime: string
  secondaryCollapsed: boolean
  scrollContainerRef?: React.RefObject<HTMLDivElement | null>
  onToggleSidebar: () => void
  onMaximizePane: () => void
  onCloseToHome: () => void
  onToggleWorkspaceMode: () => void
  onToggleDensity?: () => void
  onToggleFocusMode?: () => void
  children: React.ReactNode
}

export default function SalgesScreenTemplate({
  pathname,
  searchQuery,
  isAr,
  workspaceMode,
  density = 'compact',
  focusMode = false,
  activeUsername,
  currentAgency,
  currentTime,
  secondaryCollapsed,
  scrollContainerRef,
  onToggleSidebar,
  onMaximizePane,
  onCloseToHome,
  onToggleWorkspaceMode,
  onToggleDensity,
  onToggleFocusMode,
  children,
}: SalgesScreenTemplateProps) {
  const bodyRef = useRef<HTMLDivElement>(null)

  const headerMeta = useMemo(
    () => resolveScreenHeaderMeta(pathname, searchQuery, isAr),
    [pathname, searchQuery, isAr]
  )

  const scrollBodyTo = (position: 'top' | 'bottom') => {
    const bodyEl = bodyRef.current
    const mainEl = scrollContainerRef?.current
    const targetEl =
      bodyEl && bodyEl.scrollHeight > bodyEl.clientHeight + 4
        ? bodyEl
        : mainEl || bodyEl
    if (!targetEl) return
    targetEl.scrollTo({
      top: position === 'top' ? 0 : targetEl.scrollHeight,
      behavior: 'smooth',
    })
  }

  if (workspaceMode === 'classic') {
    return (
      <div
        data-salges-template="classic"
        className="salges-template-window flex-1 flex flex-col min-h-0 min-w-0 print:border-0 print:shadow-none print:bg-white print:overflow-visible"
        style={{
          backgroundColor: '#c0c0c0',
          borderTop: '2px solid #ffffff',
          borderLeft: '2px solid #ffffff',
          borderRight: '2px solid #404040',
          borderBottom: '2px solid #404040',
          boxShadow: 'inset -1px -1px 0px #808080, inset 1px 1px 0px #dfdfdf',
        }}
      >
        {/* En-tête unifié Mode Desktop Classique */}
        <div
          data-salges-template-header="classic"
          className="no-print print:hidden shrink-0 px-2.5 py-1 flex items-center justify-between gap-2 select-none"
          style={{
            backgroundColor: '#0000ff',
            borderBottom: '2px solid #000080',
            color: '#ffffff',
            fontFamily: 'Tahoma, "MS Sans Serif", sans-serif',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="px-1.5 py-0.5 text-[10px] font-black tracking-wider shrink-0"
              style={{
                backgroundColor: '#000080',
                color: '#ffff99',
                border: '1px solid #8080ff',
              }}
            >
              {headerMeta.code}
            </span>
            <span className="font-bold text-[13px] tracking-wide truncate" style={{ color: '#ffffff' }}>
              {headerMeta.title}
            </span>
            <span className="text-[11px] font-semibold hidden xl:inline shrink-0" style={{ color: '#ffff99' }}>
              · {isAr ? 'النمط الكلاسيكي الموحد' : 'Modèle Desktop Classique'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onToggleFocusMode && (
              <button
                type="button"
                onClick={onToggleFocusMode}
                title={isAr ? 'تبديل وضع ملء المساحة (Alt+F)' : 'Basculer le mode Plein Espace (Alt+F)'}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold text-black cursor-pointer"
                style={{
                  backgroundColor: focusMode ? '#ffff99' : '#d4d0c8',
                  borderTop: '1px solid #ffffff',
                  borderLeft: '1px solid #ffffff',
                  borderRight: '1px solid #404040',
                  borderBottom: '1px solid #404040',
                }}
              >
                <span>{focusMode ? (isAr ? 'إنهاء التركيز' : 'Quitter Focus') : (isAr ? 'تركيز' : 'Focus')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleWorkspaceMode}
              title={isAr ? 'التبديل إلى الواجهة العصرية' : 'Basculer vers le Style Moderne'}
              className="hidden lg:inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold text-black cursor-pointer"
              style={{
                backgroundColor: '#d4d0c8',
                borderTop: '1px solid #ffffff',
                borderLeft: '1px solid #ffffff',
                borderRight: '1px solid #404040',
                borderBottom: '1px solid #404040',
              }}
            >
              <Sparkles className="h-3 w-3 text-sky-700" />
              <span>{isAr ? 'الوضع العصري' : 'Moderne'}</span>
            </button>

            <span className="text-[11px] font-bold hidden md:inline" style={{ color: '#bae6fd' }}>
              {isAr ? `المستخدم: ${activeUsername}` : `Utilisateur : ${activeUsername}`}
            </span>
            <span className="text-[11px] font-bold hidden sm:inline" style={{ color: '#ffff99' }}>
              {currentAgency}
            </span>

            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={onToggleSidebar}
                title={
                  secondaryCollapsed
                    ? isAr
                      ? 'إظهار القائمة الجانبية'
                      : 'Afficher le volet latéral'
                    : isAr
                    ? 'طي القائمة الجانبية'
                    : 'Réduire / Agrandir le volet'
                }
                className="w-4 h-4 text-[10px] font-bold flex items-center justify-center text-black cursor-pointer"
                style={{
                  backgroundColor: '#d4d0c8',
                  borderTop: '1px solid #ffffff',
                  borderLeft: '1px solid #ffffff',
                  borderRight: '1px solid #404040',
                  borderBottom: '1px solid #404040',
                }}
              >
                _
              </button>
              <button
                type="button"
                onClick={onMaximizePane}
                title={isAr ? 'ملء الشاشة' : 'Plein écran'}
                className="w-4 h-4 text-[10px] font-bold flex items-center justify-center text-black cursor-pointer"
                style={{
                  backgroundColor: '#d4d0c8',
                  borderTop: '1px solid #ffffff',
                  borderLeft: '1px solid #ffffff',
                  borderRight: '1px solid #404040',
                  borderBottom: '1px solid #404040',
                }}
              >
                □
              </button>
              <button
                type="button"
                onClick={onCloseToHome}
                title={isAr ? 'إغلاق الشاشة والعودة للرئيسية' : 'Fermer le formulaire'}
                className="w-4 h-4 text-[10px] font-bold flex items-center justify-center text-black hover:bg-red-600 hover:text-white cursor-pointer"
                style={{
                  backgroundColor: '#d4d0c8',
                  borderTop: '1px solid #ffffff',
                  borderLeft: '1px solid #ffffff',
                  borderRight: '1px solid #404040',
                  borderBottom: '1px solid #404040',
                }}
              >
                ✕
              </button>
            </div>
          </div>
        </div>

        {/* Corps unifié du formulaire Classique */}
        <div
          ref={bodyRef}
          data-salges-template-body="classic"
          className="salges-template-body flex-1 flex flex-col min-h-0 min-w-0 overflow-y-auto p-1.5 print:overflow-visible print:p-0 print:bg-white"
          style={{ backgroundColor: '#c0c0c0' }}
        >
          {children}
        </div>

        {/* Barre inférieure unifiée Mode Desktop Classique */}
        <div
          data-salges-template-footer="classic"
          className="no-print print:hidden shrink-0 px-2 py-0.5 flex items-center justify-between gap-2 text-[11px] select-none"
          style={{
            backgroundColor: '#d4d0c8',
            borderTop: '1px solid #ffffff',
            fontFamily: 'Tahoma, "MS Sans Serif", sans-serif',
            color: '#000000',
          }}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="px-1.5 py-0.2 text-[10px] font-bold shrink-0"
              style={{
                backgroundColor: '#c0c0c0',
                color: '#000080',
                borderTop: '1px solid #404040',
                borderLeft: '1px solid #404040',
                borderRight: '1px solid #ffffff',
                borderBottom: '1px solid #ffffff',
              }}
            >
              {headerMeta.code} · {headerMeta.sectionBadge}
            </span>
            <button
              type="button"
              onClick={() => scrollBodyTo('top')}
              title={isAr ? 'أعلى الصفحة' : 'Haut de page'}
              className="px-1.5 h-4 text-[9px] font-bold flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: '#d4d0c8',
                borderTop: '1px solid #ffffff',
                borderLeft: '1px solid #ffffff',
                borderRight: '1px solid #404040',
                borderBottom: '1px solid #404040',
              }}
            >
              <ArrowUp className="h-2.5 w-2.5" />
            </button>
            <button
              type="button"
              onClick={() => scrollBodyTo('bottom')}
              title={isAr ? 'أسفل الصفحة' : 'Bas de page'}
              className="px-1.5 h-4 text-[9px] font-bold flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: '#d4d0c8',
                borderTop: '1px solid #ffffff',
                borderLeft: '1px solid #ffffff',
                borderRight: '1px solid #404040',
                borderBottom: '1px solid #404040',
              }}
            >
              <ArrowDown className="h-2.5 w-2.5" />
            </button>
            <span className="ml-1 text-[10px] font-semibold truncate" style={{ color: '#000080' }}>
              {isAr
                ? 'النمط المكتبي الكلاسيكي · مستودع دانون'
                : 'Mode Desktop Classique · Dépositaire Centrale Danone'}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] font-bold shrink-0">
            <span
              className="px-1.5 hidden md:inline truncate max-w-[180px]"
              style={{ border: '1px inset #808080', color: '#000000' }}
            >
              {currentAgency}
            </span>
            <span className="px-1.5" style={{ border: '1px inset #808080' }}>
              {currentTime || '08:00'}
            </span>
            <span className="px-1.5 hidden sm:inline" style={{ border: '1px inset #808080', color: '#000080' }}>
              {isAr ? 'جاهز' : 'PRÊT'}
            </span>
          </div>
        </div>
      </div>
    )
  }

  // ==================== STYLE MODERNE UNIFIÉ ====================
  return (
    <div
      data-salges-template="smart"
      className="salges-template-window flex-1 flex flex-col min-h-0 min-w-0 rounded-xl border border-slate-200/90 bg-white shadow-sm overflow-hidden print:border-0 print:shadow-none print:rounded-none print:overflow-visible"
    >
      {/* En-tête unifié Mode Moderne (Allégé) */}
      <header
        data-salges-template-header="smart"
        className="no-print print:hidden shrink-0 px-3.5 py-1.5 flex items-center justify-between gap-2 bg-gradient-to-r from-slate-900 via-slate-800 to-[#0c4a6e] text-white border-b border-slate-700/80 select-none"
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleWorkspaceMode}
              title={isAr ? 'التبديل إلى النمط المكتبي الكلاسيكي' : 'Basculer vers le Mode Desktop Classique'}
              className="inline-flex items-center gap-1 rounded-md bg-white/10 hover:bg-white/20 border border-white/20 px-2 py-0.5 text-[10px] font-bold text-amber-200 transition cursor-pointer"
            >
              <Monitor className="h-3 w-3" />
              <span className="hidden sm:inline">{isAr ? 'كلاسيكي' : 'Classique'}</span>
            </button>
            {onToggleDensity && (
              <button
                type="button"
                onClick={onToggleDensity}
                title={
                  density === 'compact'
                    ? isAr
                      ? 'الانتقال للعرض المريح'
                      : 'Passer en affichage Confort'
                    : isAr
                    ? 'الانتقال للعرض المضغوط للشاشات الكثيفة'
                    : 'Passer en affichage Compact (écrans denses)'
                }
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold transition cursor-pointer ${
                  density === 'compact'
                    ? 'bg-sky-500/25 border-sky-400/50 text-sky-100 hover:bg-sky-500/35'
                    : 'bg-white/10 border-white/20 text-slate-200 hover:bg-white/20'
                }`}
              >
                <SlidersHorizontal className="h-3 w-3" />
                <span className="hidden sm:inline">
                  {density === 'compact'
                    ? isAr
                      ? 'مضغوط'
                      : 'Compact'
                    : isAr
                    ? 'مريح'
                    : 'Confort'}
                </span>
              </button>
            )}
            {onToggleFocusMode && (
              <button
                type="button"
                onClick={onToggleFocusMode}
                title={isAr ? 'وضع ملء المساحة (Alt+F)' : 'Mode Plein Espace (Alt+F)'}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold transition cursor-pointer ${
                  focusMode
                    ? 'bg-amber-500 hover:bg-amber-600 border-amber-300 text-slate-950 shadow-xs'
                    : 'bg-white/10 hover:bg-white/20 border-white/20 text-amber-200'
                }`}
              >
                {focusMode ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
                <span className="hidden sm:inline">
                  {focusMode
                    ? isAr
                      ? 'إنهاء التركيز'
                      : 'Quitter focus'
                    : isAr
                    ? 'ملء المساحة'
                    : 'Plein espace'}
                </span>
              </button>
            )}
          </div>
          <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/20 border border-sky-400/40 px-2 py-0.5 text-[10px] font-black tracking-wider text-sky-200 shrink-0">
            <Layers className="h-3 w-3 text-sky-300" />
            {headerMeta.code}
          </span>
          <h2 className="text-xs sm:text-[13px] font-bold tracking-tight text-white truncate">
            {headerMeta.title}
          </h2>
          <span className="hidden md:inline-flex items-center rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-sky-200 shrink-0">
            {headerMeta.sectionBadge}
          </span>
          {density !== 'compact' && (
            <span className="hidden 2xl:inline text-[11px] text-slate-300/85 truncate">
              — {headerMeta.subtitle}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {focusMode && (
            <span className="hidden md:inline-flex items-center gap-1 rounded-md bg-white/10 border border-white/15 px-2 py-0.5 text-[10px] font-semibold text-sky-100 max-w-[180px] truncate">
              <Building2 className="h-3 w-3 text-sky-300 shrink-0" />
              <span className="truncate">{currentAgency}</span>
            </span>
          )}

          <button
            type="button"
            onClick={onToggleSidebar}
            title={
              secondaryCollapsed
                ? isAr
                  ? 'إظهار القائمة الجانبية'
                  : 'Afficher le panneau latéral'
                : isAr
                ? 'طي القائمة الجانبية'
                : 'Réduire le panneau latéral'
            }
            className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-white/10 hover:bg-white/20 border border-white/15 text-slate-200 transition cursor-pointer"
          >
            <PanelLeft className="h-3.5 w-3.5" />
          </button>

          {!onToggleFocusMode && (
            <button
              type="button"
              onClick={onMaximizePane}
              title={isAr ? 'توسيع الشاشة' : 'Mode plein écran'}
              className="hidden sm:inline-flex h-6 w-6 items-center justify-center rounded-md bg-white/10 hover:bg-white/20 border border-white/15 text-slate-200 transition cursor-pointer"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          )}

          {pathname !== '/admin' && (
            <button
              type="button"
              onClick={onCloseToHome}
              title={isAr ? 'العودة إلى الرئيسية' : 'Fermer et revenir à l’accueil'}
              className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-rose-500/20 hover:bg-rose-600 border border-rose-400/30 text-rose-100 hover:text-white transition cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </header>

      {/* Corps unifié Mode Moderne */}
      <div
        ref={bodyRef}
        data-salges-template-body="smart"
        className={`salges-template-body flex-1 flex flex-col min-h-0 min-w-0 overflow-y-auto bg-[#f8fafc] print:overflow-visible print:p-0 print:bg-white ${
          density === 'compact' ? 'p-1.5 sm:p-2' : 'p-2.5 sm:p-3.5'
        }`}
      >
        {children}
      </div>
    </div>
  )
}
