'use client'

import React from 'react'
import { Lock, Monitor, Search, Smartphone, X } from 'lucide-react'
import {
  DESKTOP_PERMISSION_GROUPS,
  MOBILE_PERMISSION_GROUPS,
  type PermissionGroup,
  type PermissionModalTarget,
  type PermissionOptionItem,
} from '@/lib/users/user-edit-utils'

interface PermissionOptionRowProps {
  item: PermissionOptionItem
  isChecked: boolean
  onToggle: (key: string) => void
  onOpenModal: (target?: PermissionModalTarget, label?: string) => void
  variant: 'mobile' | 'desktop'
  isRestrictionGroup?: boolean
}

const PermissionOptionRow = React.memo(function PermissionOptionRow({
  item,
  isChecked,
  onToggle,
  onOpenModal,
  variant,
  isRestrictionGroup,
}: PermissionOptionRowProps) {
  const isWarn = Boolean(item.isRestriction || isRestrictionGroup)
  const rowTone = isChecked
    ? isWarn
      ? 'border-amber-300 bg-amber-50/90 text-amber-950 shadow-2xs'
      : variant === 'mobile'
      ? 'border-sky-300 bg-sky-50/80 text-slate-900 shadow-2xs'
      : 'border-emerald-300 bg-emerald-50/70 text-slate-900 shadow-2xs'
    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50/80'

  return (
    <div
      onClick={() => onToggle(item.key)}
      className={`flex items-start justify-between gap-2 rounded-md border px-2.5 py-2 cursor-pointer transition ${rowTone}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <input
          type="checkbox"
          id={`${variant}-${item.key}`}
          aria-label={item.label}
          checked={isChecked}
          onChange={() => onToggle(item.key)}
          onClick={(e) => e.stopPropagation()}
          className={`mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 cursor-pointer ${
            isWarn
              ? 'accent-amber-600 text-amber-600 focus:ring-amber-500'
              : 'accent-[#0284c7] text-sky-600 focus:ring-sky-500'
          }`}
        />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11.5px] font-bold leading-snug">{item.label}</span>
            {item.badge && (
              <span
                className={`inline-flex items-center rounded px-1.5 py-0.2 text-[9px] font-extrabold uppercase tracking-wide ${
                  item.badge === 'Sensible'
                    ? 'bg-rose-100 text-rose-700 border border-rose-200'
                    : 'bg-amber-100 text-amber-800 border border-amber-200'
                }`}
              >
                {item.badge}
              </span>
            )}
          </div>
          <p className="text-[10.5px] text-slate-500 leading-tight mt-0.5">{item.desc}</p>
        </div>
      </div>
      {item.hasSearch && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onOpenModal(item.modalTarget, item.label)
          }}
          className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded bg-[#0284c7] hover:bg-[#0369a1] text-white text-[10px] font-bold shadow-2xs transition cursor-pointer active:scale-95"
          title={`Configurer ${item.searchLabel || item.label}`}
        >
          <Search className="h-3 w-3 stroke-[2.5]" />
          <span>{item.searchLabel || 'Configurer'}</span>
        </button>
      )}
    </div>
  )
})

export interface UserMobilePermissionsTabProps {
  activeMobileCount: number
  totalMobileCount: number
  permSearchQuery: string
  onPermSearchChange: (val: string) => void
  selectedAgencyAuth: string
  onSelectedAgencyAuthChange: (val: string) => void
  authorizedAgenciesList: string[]
  mobileTab: string
  onMobileTabChange: (tab: string) => void
  mobilePerms: Record<string, boolean>
  visibleMobileGroups: PermissionGroup[]
  onToggleMobile: (key: string) => void
  onSetAllMobilePerms: (allow: boolean) => void
  onToggleMobileGroup: (keys: string[]) => void
  onOpenModal: (target?: PermissionModalTarget, label?: string) => void
  prixType: string
  onPrixTypeChange: (val: string) => void
}

export const UserMobilePermissionsTab = React.memo(function UserMobilePermissionsTab({
  activeMobileCount,
  totalMobileCount,
  permSearchQuery,
  onPermSearchChange,
  selectedAgencyAuth,
  onSelectedAgencyAuthChange,
  authorizedAgenciesList,
  mobileTab,
  onMobileTabChange,
  mobilePerms,
  visibleMobileGroups,
  onToggleMobile,
  onSetAllMobilePerms,
  onToggleMobileGroup,
  onOpenModal,
  prixType,
  onPrixTypeChange,
}: UserMobilePermissionsTabProps) {
  return (
    <div className="p-4 bg-[#f8fafc] text-xs space-y-3">
      <div className="rounded-lg border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="bg-gradient-to-r from-sky-50 to-indigo-50/70 border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-sky-600" />
            <h3 className="text-xs font-extrabold text-slate-900">Autorisations App Mobile</h3>
            <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10.5px] font-extrabold">
              {activeMobileCount}/{totalMobileCount}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px]">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={permSearchQuery}
                onChange={(e) => onPermSearchChange(e.target.value)}
                placeholder="Rechercher permission mobile..."
                className="w-full pl-8 pr-7 py-1 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:border-sky-500"
              />
              {permSearchQuery && (
                <button
                  type="button"
                  onClick={() => onPermSearchChange('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <select
              value={selectedAgencyAuth}
              onChange={(e) => onSelectedAgencyAuthChange(e.target.value)}
              className="bg-white border border-slate-300 rounded-md px-2 py-1 text-xs text-slate-800"
              title="Agence cible"
            >
              <option value="Toutes les agences">Toutes les agences</option>
              {authorizedAgenciesList.map((ag: string) => (
                <option key={ag} value={ag}>
                  {ag}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onSetAllMobilePerms(true)}
              className="px-2.5 py-1 rounded border border-sky-200 bg-white hover:bg-sky-100 text-sky-800 text-[11px] font-bold cursor-pointer transition"
            >
              Tout cocher
            </button>
            <button
              type="button"
              onClick={() => onSetAllMobilePerms(false)}
              className="px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 text-[11px] font-bold cursor-pointer transition"
            >
              Aucun
            </button>
          </div>
        </div>

        {/* Sub-tabs for Mobile Permission Categories */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 py-2 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onMobileTabChange('all')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition cursor-pointer ${
              mobileTab === 'all'
                ? 'bg-[#0284c7] text-white border-[#0284c7]'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-sky-50'
            }`}
          >
            Toutes ({activeMobileCount}/{totalMobileCount})
          </button>
          {MOBILE_PERMISSION_GROUPS.map((g) => {
            const activeInG = g.items.filter((it) => Boolean(mobilePerms[it.key])).length
            const isSelectedSub = mobileTab === g.id
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => onMobileTabChange(g.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition cursor-pointer ${
                  isSelectedSub
                    ? 'bg-[#0284c7] text-white border-[#0284c7]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-sky-50'
                }`}
              >
                {g.title} ({activeInG}/{g.items.length})
              </button>
            )
          })}
        </div>

        <div className="p-4 space-y-4">
          {visibleMobileGroups.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 italic">
              Aucune permission mobile trouvée pour &quot;{permSearchQuery}&quot;
            </div>
          ) : (
            visibleMobileGroups.map((group) => {
              const groupKeys = group.items.map((it) => it.key)
              const activeInGroup = groupKeys.filter((k) => Boolean(mobilePerms[k])).length
              const allInGroupChecked = groupKeys.every((k) => Boolean(mobilePerms[k]))
              return (
                <div key={group.id} className="space-y-2">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <span className="text-[11px] font-extrabold uppercase tracking-wide text-slate-600">
                      {group.title} ({activeInGroup}/{group.items.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleMobileGroup(groupKeys)}
                      className="text-[11px] font-bold text-sky-700 hover:text-sky-900 hover:underline cursor-pointer"
                    >
                      {allInGroupChecked ? 'Décocher tout' : 'Tout cocher'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {group.items.map((item) => (
                      <PermissionOptionRow
                        key={item.key}
                        item={item}
                        isChecked={Boolean(mobilePerms[item.key])}
                        onToggle={onToggleMobile}
                        onOpenModal={onOpenModal}
                        variant="mobile"
                      />
                    ))}
                  </div>
                </div>
              )
            })
          )}

          {/* PrixType */}
          <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-200">
            <div>
              <label className="text-[11px] font-bold text-slate-700 block">
                Tarif par défaut (PrixType) :
              </label>
              <span className="text-[10px] text-slate-400">-1 = Vide / Selon fiche client</span>
            </div>
            <select
              value={prixType}
              onChange={(e) => onPrixTypeChange(e.target.value)}
              className="w-44 bg-white border border-slate-300 rounded-md px-2 py-1 text-xs font-semibold text-slate-800"
            >
              <option value="-1">-1 : Par défaut (Vide)</option>
              <option value="1">1 : Tarif 1</option>
              <option value="2">2 : Tarif 2</option>
              <option value="3">3 : Tarif 3</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  )
})

export interface UserDesktopPermissionsTabProps {
  activeDesktopCount: number
  totalDesktopCount: number
  permSearchQuery: string
  onPermSearchChange: (val: string) => void
  desktopTab: string
  onDesktopTabChange: (tab: string) => void
  desktopPerms: Record<string, boolean>
  visibleDesktopGroups: PermissionGroup[]
  onToggleDesktop: (key: string) => void
  onSetAllDesktopPerms: (allow: boolean) => void
  onToggleDesktopGroup: (keys: string[]) => void
  onOpenModal: (target?: PermissionModalTarget, label?: string) => void
}

export const UserDesktopPermissionsTab = React.memo(function UserDesktopPermissionsTab({
  activeDesktopCount,
  totalDesktopCount,
  permSearchQuery,
  onPermSearchChange,
  desktopTab,
  onDesktopTabChange,
  desktopPerms,
  visibleDesktopGroups,
  onToggleDesktop,
  onSetAllDesktopPerms,
  onToggleDesktopGroup,
  onOpenModal,
}: UserDesktopPermissionsTabProps) {
  return (
    <div className="p-4 bg-[#f8fafc] text-xs space-y-3">
      <div className="rounded-lg border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="bg-gradient-to-r from-emerald-50 to-slate-50 border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Monitor className="h-4 w-4 text-emerald-600" />
            <h3 className="text-xs font-extrabold text-slate-900">
              Permissions Générales (Desktop &amp; Sécurité)
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10.5px] font-extrabold">
              {activeDesktopCount}/{totalDesktopCount}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px]">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={permSearchQuery}
                onChange={(e) => onPermSearchChange(e.target.value)}
                placeholder="Rechercher permission desktop..."
                className="w-full pl-8 pr-7 py-1 text-xs bg-white border border-slate-300 rounded-md text-slate-800 focus:outline-none focus:border-emerald-500"
              />
              {permSearchQuery && (
                <button
                  type="button"
                  onClick={() => onPermSearchChange('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => onSetAllDesktopPerms(true)}
              className="px-2.5 py-1 rounded border border-emerald-200 bg-white hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold cursor-pointer transition"
            >
              Tout cocher
            </button>
            <button
              type="button"
              onClick={() => onSetAllDesktopPerms(false)}
              className="px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 text-[11px] font-bold cursor-pointer transition"
            >
              Aucun
            </button>
          </div>
        </div>

        {/* Sub-tabs for Desktop Permission Categories */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 py-2 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onDesktopTabChange('all')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition cursor-pointer ${
              desktopTab === 'all'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-emerald-50'
            }`}
          >
            Toutes ({activeDesktopCount}/{totalDesktopCount})
          </button>
          {DESKTOP_PERMISSION_GROUPS.map((g) => {
            const activeInG = g.items.filter((it) => Boolean(desktopPerms[it.key])).length
            const isSelectedSub = desktopTab === g.id
            const isLock = Boolean(g.isRestrictionGroup)
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => onDesktopTabChange(g.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition cursor-pointer inline-flex items-center gap-1 ${
                  isSelectedSub
                    ? isLock
                      ? 'bg-amber-600 text-white border-amber-700'
                      : 'bg-emerald-600 text-white border-emerald-600'
                    : isLock
                    ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-emerald-50'
                }`}
              >
                {isLock && <Lock className="h-3 w-3" />}
                <span>
                  {g.title} ({activeInG}/{g.items.length})
                </span>
              </button>
            )
          })}
        </div>

        <div className="p-4 space-y-4">
          {visibleDesktopGroups.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 italic">
              Aucune permission bureau trouvée pour &quot;{permSearchQuery}&quot;
            </div>
          ) : (
            visibleDesktopGroups.map((group) => {
              const groupKeys = group.items.map((it) => it.key)
              const activeInGroup = groupKeys.filter((k) => Boolean(desktopPerms[k])).length
              const allInGroupChecked = groupKeys.every((k) => Boolean(desktopPerms[k]))
              const isLockGroup = Boolean(group.isRestrictionGroup)

              return (
                <div
                  key={group.id}
                  className={
                    isLockGroup
                      ? 'rounded-lg border border-amber-200 bg-amber-50/50 p-3 space-y-2.5'
                      : 'space-y-2'
                  }
                >
                  <div className="flex items-start justify-between gap-2 px-1">
                    <div>
                      <div
                        className={`flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wide ${
                          isLockGroup ? 'text-amber-900' : 'text-slate-600'
                        }`}
                      >
                        {isLockGroup && <Lock className="h-3.5 w-3.5 text-amber-700" />}
                        <span>
                          {group.title} ({activeInGroup}/{group.items.length})
                        </span>
                      </div>
                      {group.subtitle && (
                        <p className="text-[10.5px] text-amber-800/90 mt-0.5">{group.subtitle}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleDesktopGroup(groupKeys)}
                      className={`text-[11px] font-bold hover:underline cursor-pointer shrink-0 ${
                        isLockGroup ? 'text-amber-800' : 'text-emerald-700 hover:text-emerald-900'
                      }`}
                    >
                      {allInGroupChecked ? 'Décocher tout' : 'Tout cocher'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {group.items.map((item) => (
                      <PermissionOptionRow
                        key={item.key}
                        item={item}
                        isChecked={Boolean(desktopPerms[item.key])}
                        onToggle={onToggleDesktop}
                        onOpenModal={onOpenModal}
                        variant="desktop"
                        isRestrictionGroup={isLockGroup}
                      />
                    ))}
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
})
