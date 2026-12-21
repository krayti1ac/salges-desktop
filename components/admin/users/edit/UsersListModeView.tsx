'use client'

import React from 'react'
import { Search, UserPlus, X } from 'lucide-react'
import { getUserAuthorizedAgenciesList, type SystemUser } from '@/lib/user-agencies'
import {
  inferRoleIdFromLegacyPosType,
  ROLE_COLOR_STYLES,
  type SalgesRoleDefinition,
} from '@/lib/salges-roles-engine'

interface UserListTableRowProps {
  user: SystemUser
  idx: number
  isCurrent: boolean
  roleIds: string[]
  definedRoles: SalgesRoleDefinition[]
  isAr: boolean
  onOpenUser: (username: string) => void
}

const UserListTableRow = React.memo(function UserListTableRow({
  user,
  idx,
  isCurrent,
  roleIds,
  definedRoles,
  isAr,
  onOpenUser,
}: UserListTableRowProps) {
  const authCount = getUserAuthorizedAgenciesList(user.username).length

  return (
    <tr
      onClick={() => onOpenUser(user.username)}
      className={`cursor-pointer transition ${
        isCurrent ? 'bg-sky-100/90 font-bold text-sky-950' : 'hover:bg-sky-50/70 text-slate-800'
      }`}
    >
      <td className="py-2 px-2 text-center text-slate-500 font-mono">
        {isCurrent ? '▶' : idx + 1}
      </td>
      <td className="py-2 px-3 font-mono font-bold text-sky-900">{user.username}</td>
      <td className="py-2 px-3 font-semibold">{user.fullName || user.username}</td>
      <td className="py-2 px-3">
        <div className="flex flex-wrap items-center gap-1">
          {roleIds.map((rId) => {
            const rDef = definedRoles.find((r) => r.id === rId)
            const badgeStyle = rDef
              ? (ROLE_COLOR_STYLES[rDef.color] || ROLE_COLOR_STYLES.sky).badge
              : 'bg-slate-100 text-slate-700 border-slate-300'
            return (
              <span
                key={rId}
                className={`px-2 py-0.5 rounded-full border text-[10px] font-extrabold ${badgeStyle}`}
              >
                {rDef ? (isAr ? rDef.nameAr || rDef.name : rDef.name) : user.type}
              </span>
            )
          })}
        </div>
      </td>
      <td className="py-2 px-3 font-mono text-[11px] text-slate-600">
        {user.defaultAgency || '—'}
      </td>
      <td className="py-2 px-3 text-center">
        <span className="px-2 py-0.5 rounded-full bg-sky-50 border border-sky-200 text-sky-800 text-[10px] font-bold">
          {authCount} agence(s)
        </span>
      </td>
      <td className="py-2 px-3 text-right">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onOpenUser(user.username)
          }}
          className="px-2.5 py-1 rounded bg-[#0284c7] hover:bg-[#0369a1] text-white text-[10.5px] font-bold cursor-pointer"
        >
          Ouvrir
        </button>
      </td>
    </tr>
  )
})

export interface UsersListModeViewProps {
  usersCount: number
  filteredUsers: SystemUser[]
  selectedUser: string
  usersTableSearch: string
  onSearchChange: (val: string) => void
  usersRoleFilter: string
  onRoleFilterChange: (role: string) => void
  usersRoleMap: Record<string, string[]>
  definedRoles: SalgesRoleDefinition[]
  isAr: boolean
  onOpenUser: (username: string) => void
  onCreateNewClick: () => void
}

const ROLE_FILTER_KEYS = ['ALL', 'ADMIN', 'VENDEUR', 'MAGASINIER', 'OPERATEUR'] as const

export const UsersListModeView = React.memo(function UsersListModeView({
  usersCount,
  filteredUsers,
  selectedUser,
  usersTableSearch,
  onSearchChange,
  usersRoleFilter,
  onRoleFilterChange,
  usersRoleMap,
  definedRoles,
  isAr,
  onOpenUser,
  onCreateNewClick,
}: UsersListModeViewProps) {
  return (
    <div className="p-4 bg-[#f8fafc] space-y-3 text-xs">
      <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={usersTableSearch}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Rechercher par code, nom, rôle ou agence..."
            className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-md text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
          />
          {usersTableSearch && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {ROLE_FILTER_KEYS.map((roleKey) => (
            <button
              key={roleKey}
              type="button"
              onClick={() => onRoleFilterChange(roleKey)}
              className={`px-2.5 py-1 rounded-md border text-[11px] font-bold transition cursor-pointer ${
                usersRoleFilter === roleKey
                  ? 'bg-[#0284c7] text-white border-[#0284c7]'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {roleKey === 'ALL' ? `Tous (${usersCount})` : roleKey}
            </button>
          ))}
          <button
            type="button"
            onClick={onCreateNewClick}
            className="px-3 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Nouveau</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-300 rounded-lg overflow-hidden shadow-2xs">
        <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
          <table className="w-full text-xs border-collapse">
            <thead className="bg-[#f0f4f8] text-slate-700 border-b border-slate-300 sticky top-0 z-10">
              <tr>
                <th className="w-8 py-2 px-2 text-center">#</th>
                <th className="py-2 px-3 text-left font-bold">Code / Login</th>
                <th className="py-2 px-3 text-left font-bold">Nom Complet</th>
                <th className="py-2 px-3 text-left font-bold">Rôle POS</th>
                <th className="py-2 px-3 text-left font-bold">Agence par défaut</th>
                <th className="py-2 px-3 text-center font-bold">Agences Autorisées</th>
                <th className="py-2 px-3 text-right font-bold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400 italic">
                    Aucun utilisateur trouvé pour &quot;{usersTableSearch}&quot;
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u, idx) => {
                  const isCurrent = u.username.toLowerCase() === selectedUser.toLowerCase()
                  const roleIds =
                    usersRoleMap[u.username.toLowerCase()] || [
                      inferRoleIdFromLegacyPosType(u.type, u.role),
                    ]
                  return (
                    <UserListTableRow
                      key={u.username}
                      user={u}
                      idx={idx}
                      isCurrent={isCurrent}
                      roleIds={roleIds}
                      definedRoles={definedRoles}
                      isAr={isAr}
                      onOpenUser={onOpenUser}
                    />
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
})
