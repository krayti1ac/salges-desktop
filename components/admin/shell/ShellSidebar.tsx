'use client'

import React, { useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronRight, ChevronDown, ChevronLeft, Search, LogOut, X } from 'lucide-react'
import { SalgesDesktopIcon } from '@/components/common/SalgesDesktopIcon'
import type { MainSection, MainSectionId, SubMenuItem } from '@/lib/admin/desktop-shell-types'
import { AR_MENU_LABELS } from '@/lib/admin/desktop-shell-roles'
import { isMenuItemActive } from '@/lib/admin/desktop-shell-utils'

interface SubMenuItemRowProps {
  item: SubMenuItem
  level?: number
  pathname: string
  currentQuery: string
  expandedIds: Record<string, boolean>
  onToggle: (id: string) => void
  onAction?: (actionName: string) => void
  isAr?: boolean
  forceExpand?: boolean
  onNavigate?: () => void
}

const SubMenuItemRow = React.memo(function SubMenuItemRow({
  item,
  level = 0,
  pathname,
  currentQuery,
  expandedIds,
  onToggle,
  onAction,
  isAr = false,
  forceExpand = false,
  onNavigate,
}: SubMenuItemRowProps) {
  const router = useRouter()
  const hasChildren = Boolean(item.children && item.children.length > 0)
  const isExpanded = forceExpand || Boolean(expandedIds[item.id])
  const ItemIcon = item.icon
  const isItemActive = useMemo(
    () => isMenuItemActive(item.href, pathname, currentQuery),
    [item.href, pathname, currentQuery]
  )
  const displayLabel = isAr && AR_MENU_LABELS[item.id] ? AR_MENU_LABELS[item.id] : item.label

  if (hasChildren) {
    return (
      <div className="w-full">
        <button
          type="button"
          onClick={() => onToggle(item.id)}
          className={`w-full flex items-center justify-between rounded px-2.5 py-1.5 text-xs font-semibold transition text-slate-700 hover:bg-slate-100 hover:text-slate-900 cursor-pointer ${
            isExpanded ? 'text-[#0284c7] font-bold' : ''
          }`}
        >
          <div className="flex items-center gap-2 truncate">
            {ItemIcon && (
              <ItemIcon className={`h-4 w-4 shrink-0 ${isExpanded ? 'text-[#0284c7]' : 'text-slate-500'}`} />
            )}
            <span className="truncate">{displayLabel}</span>
          </div>
          {isExpanded ? (
            <ChevronDown className="h-3.5 w-3.5 text-[#0284c7] shrink-0" />
          ) : (
            <ChevronRight className={`h-3.5 w-3.5 text-slate-400 shrink-0 ${isAr ? 'rotate-180' : ''}`} />
          )}
        </button>

        {isExpanded && item.children && (
          <div className={`${isAr ? 'border-r mr-3.5 pr-2' : 'border-l ml-3.5 pl-2'} border-slate-300 my-0.5 space-y-0.5`}>
            {item.children.map((child) => (
              <SubMenuItemRow
                key={child.id}
                item={child}
                level={level + 1}
                pathname={pathname}
                currentQuery={currentQuery}
                expandedIds={expandedIds}
                onToggle={onToggle}
                onAction={onAction}
                isAr={isAr}
                forceExpand={forceExpand}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        )}
      </div>
    )
  }

  if (item.action) {
    return (
      <button
        type="button"
        onClick={() => {
          if (onAction) onAction(item.action!)
          if (onNavigate) onNavigate()
        }}
        className={`w-full flex items-center justify-between rounded px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium transition cursor-pointer ${
          isAr ? 'text-right' : 'text-left'
        }`}
      >
        <div className="flex items-center gap-2 truncate">
          {ItemIcon && <ItemIcon className="h-4 w-4 shrink-0 text-slate-500" />}
          <span className="truncate">{displayLabel}</span>
        </div>
      </button>
    )
  }

  return (
    <Link
      href={item.href || '#'}
      prefetch={false}
      onClick={(e) => {
        e.preventDefault()
        if (item.href && item.href !== '#' && !item.href.startsWith('http')) {
          router.push(item.href)
        }
        if (onNavigate) onNavigate()
      }}
      onMouseEnter={() => {
        if (item.href && item.href !== '#' && !item.href.startsWith('http')) {
          router.prefetch(item.href)
        }
      }}
      className={`flex items-center justify-between rounded px-2.5 py-1.5 text-xs transition ${
        isItemActive
          ? 'bg-[#e0f2fe] text-[#0369a1] font-bold shadow-2xs'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
      }`}
    >
      <div className="flex items-center gap-2 truncate">
        {ItemIcon && (
          <ItemIcon className={`h-4 w-4 shrink-0 ${isItemActive ? 'text-[#0284c7]' : 'text-slate-500'}`} />
        )}
        <span className="truncate">{displayLabel}</span>
      </div>
    </Link>
  )
})

interface ShellSidebarProps {
  isAr: boolean
  pathname: string
  currentQuery: string
  localizedSections: MainSection[]
  activeSectionId: MainSectionId
  onSelectSection: (id: MainSectionId) => void
  secondaryCollapsed: boolean
  onToggleCollapsed: () => void
  currentSection: MainSection | undefined
  searchScreenText: string
  onSearchChange: (val: string) => void
  filteredItems: SubMenuItem[]
  expandedIds: Record<string, boolean>
  onToggleExpand: (id: string) => void
   onAction: (actionName: string) => void
   onCollapseMobile: () => void
   onLogout?: () => void
 }

export const ShellSidebar = React.memo(function ShellSidebar({
  isAr,
  pathname,
  currentQuery,
  localizedSections,
  activeSectionId,
  onSelectSection,
  secondaryCollapsed,
  onToggleCollapsed,
  currentSection,
  searchScreenText,
  onSearchChange,
  filteredItems,
  expandedIds,
  onToggleExpand,
   onAction,
   onCollapseMobile,
   onLogout,
 }: ShellSidebarProps) {
  return (
    <>
      {!secondaryCollapsed && (
        <div
          onClick={onCollapseMobile}
          aria-hidden="true"
          className="lg:hidden fixed inset-0 z-30 bg-slate-900/45 backdrop-blur-[1px] animate-in fade-in duration-150"
        />
      )}

      <div
        data-shell-sidebar="true"
        className={
          secondaryCollapsed
            ? 'hidden md:flex shrink-0'
            : `flex shrink-0 max-md:fixed max-md:inset-y-0 ${
                isAr ? 'max-md:right-0' : 'max-md:left-0'
              } max-md:z-40 max-md:max-w-[min(22rem,92vw)] max-md:shadow-2xl`
        }
      >
        <aside className={`w-14 xl:w-16 shrink-0 bg-[#f8fafc] ${isAr ? 'border-l' : 'border-r'} border-slate-200 flex flex-col justify-between items-center py-2.5 z-30 shadow-2xs`}>
          <div className="flex flex-col items-center gap-1 w-full px-1 overflow-y-auto no-scrollbar">
            <Link
              href="/admin"
              onClick={onCollapseMobile}
              title={isAr ? 'SALGES DESKTOP — الرئيسية ولوحات الأدوار' : 'SALGES DESKTOP — Accueil & Cockpits'}
              className="mb-1.5 flex items-center justify-center shrink-0 hover:scale-105 transition"
            >
              <SalgesDesktopIcon className="h-8 w-8 xl:h-9 xl:w-9 shrink-0 drop-shadow-2xs" />
            </Link>

            {localizedSections.map((sec) => {
              const Icon = sec.icon
              const isActive = activeSectionId === sec.id
              return (
                <button
                  key={sec.id}
                  onClick={() => onSelectSection(sec.id)}
                  title={sec.label}
                  className={`relative flex flex-col items-center justify-center w-full py-1.5 px-0.5 rounded-lg text-[10px] font-semibold transition group cursor-pointer ${
                    isActive
                      ? 'bg-[#e0f2fe] text-[#0284c7] font-bold shadow-2xs'
                      : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {isActive && (
                    <span className={`absolute ${isAr ? 'right-0 rounded-l' : 'left-0 rounded-r'} top-1.5 bottom-1.5 w-1 bg-[#0284c7]`} />
                  )}
                  <Icon className={`h-4 w-4 xl:h-4.5 xl:w-4.5 shrink-0 mb-0.5 transition-transform group-hover:scale-110 ${isActive ? 'text-[#0284c7]' : 'text-slate-400 group-hover:text-slate-600'}`} />
                  <span className="truncate max-w-[50px]">{sec.label}</span>
                </button>
              )
            })}
          </div>

          <div className="flex flex-col items-center gap-2 pt-2 border-t border-slate-200 w-full px-1">
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                title={isAr ? 'تسجيل خروج' : 'Déconnexion'}
                className="p-1.5 md:p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onToggleCollapsed}
              title={secondaryCollapsed ? (isAr ? 'توسيع القائمة' : 'Déplier le volet') : (isAr ? 'طي القائمة' : 'Replier le volet')}
              className="p-1.5 md:p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
            >
              {secondaryCollapsed ? (isAr ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />) : (isAr ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />)}
            </button>
          </div>
        </aside>

        {!secondaryCollapsed && (
          <aside className={`w-[min(16rem,calc(100vw-4.5rem))] md:w-56 2xl:w-60 shrink-0 bg-white ${isAr ? 'border-l' : 'border-r'} border-slate-200 flex flex-col z-40 lg:z-20 shadow-xs md:max-lg:absolute md:max-lg:top-0 md:max-lg:bottom-0 ${isAr ? 'md:max-lg:right-14' : 'md:max-lg:left-14'} md:max-lg:shadow-2xl`}>
            <div className="p-2.5 border-b border-slate-100">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-900 truncate">
                  {currentSection?.label || ''}
                </h2>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[9px] font-bold text-sky-700 bg-sky-50 px-1 py-0.2 rounded border border-sky-200">
                    SALGES
                  </span>
                  <button
                    type="button"
                    onClick={onToggleCollapsed}
                    aria-label={isAr ? 'إغلاق القائمة' : 'Fermer le menu'}
                    className="lg:hidden inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="relative">
                <Search className={`absolute ${isAr ? 'right-2.5' : 'left-2.5'} top-1/2 -translate-y-1/2 h-3 w-3 text-slate-400`} />
                <input
                  type="text"
                  placeholder={isAr ? 'بحث في القائمة...' : 'Filtrer les écrans...'}
                  value={searchScreenText}
                  onChange={(e) => onSearchChange(e.target.value)}
                  className={`w-full rounded-md border border-slate-200 bg-[#f8fafc] ${isAr ? 'pr-7 pl-2' : 'pl-7 pr-2'} py-1.5 md:py-1 text-xs text-slate-800 placeholder-slate-400 focus:border-[#0284c7] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0284c7]`}
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto win-scrollbar px-1.5 py-1.5 space-y-0.5">
              {filteredItems.map((item) => (
                <SubMenuItemRow
                  key={item.id}
                  item={item}
                  pathname={pathname}
                  currentQuery={currentQuery}
                  expandedIds={expandedIds}
                  onToggle={onToggleExpand}
                  onAction={onAction}
                  isAr={isAr}
                  forceExpand={Boolean(searchScreenText.trim())}
                  onNavigate={onCollapseMobile}
                />
              ))}
            </div>
          </aside>
        )}
      </div>
    </>
  )
})
