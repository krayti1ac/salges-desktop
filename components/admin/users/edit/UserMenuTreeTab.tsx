'use client'

import React from 'react'
import type { SystemUser } from '@/lib/user-agencies'
import type { CrudPermAction, MenuItemNode } from '@/lib/menu-permissions-tree'

interface MenuTreeNodeRowProps {
  node: MenuItemNode
  isSelected?: boolean
  selectable?: boolean
  onSelect?: () => void
  onToggle: (id: string, action: CrudPermAction) => void
}

const MenuTreeNodeRow = React.memo(function MenuTreeNodeRow({
  node,
  isSelected = false,
  selectable = true,
  onSelect,
  onToggle,
}: MenuTreeNodeRowProps) {
  const canEdit = Boolean(node.allowed && (node.canEdit ?? node.allowed))
  const canDelete = Boolean(node.allowed && (node.canDelete ?? false))

  return (
    <tr
      onClick={selectable ? onSelect : undefined}
      className={
        selectable
          ? `cursor-pointer transition ${
              isSelected ? 'bg-sky-100 font-bold text-sky-900' : 'hover:bg-slate-50 text-slate-700'
            }`
          : 'hover:bg-slate-50 text-slate-700 transition'
      }
    >
      <td
        className={`py-1.5 px-1 text-center text-[10px] ${
          selectable ? 'text-sky-700 font-bold' : 'text-slate-300'
        }`}
      >
        {selectable ? (isSelected ? '▶' : '') : '•'}
      </td>
      <td className="py-1.5 px-2">{node.label}</td>
      <td
        className="py-1.5 px-1 text-center border-l border-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          type="checkbox"
          checked={node.allowed}
          onChange={() => onToggle(node.id, 'view')}
          className="h-3.5 w-3.5 rounded accent-[#0284c7] cursor-pointer"
        />
      </td>
      <td
        className="py-1.5 px-1 text-center border-l border-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          type="checkbox"
          checked={canEdit}
          onChange={() => onToggle(node.id, 'edit')}
          className="h-3.5 w-3.5 rounded accent-emerald-600 cursor-pointer"
        />
      </td>
      <td
        className="py-1.5 px-1 text-center border-l border-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          type="checkbox"
          checked={canDelete}
          onChange={() => onToggle(node.id, 'delete')}
          className="h-3.5 w-3.5 rounded accent-rose-600 cursor-pointer"
        />
      </td>
    </tr>
  )
})

function MenuLevelTableHeader() {
  return (
    <thead className="bg-[#f8fafc] text-slate-600 border-b border-slate-200">
      <tr>
        <th className="w-6 py-1 px-1 text-center"></th>
        <th className="py-1 px-2 text-left font-semibold">Menu</th>
        <th className="w-10 py-1 px-1 text-center font-bold text-sky-800 border-l border-slate-200">
          Accès
        </th>
        <th className="w-10 py-1 px-1 text-center font-bold text-emerald-800 border-l border-slate-200">
          Modif
        </th>
        <th className="w-10 py-1 px-1 text-center font-bold text-rose-800 border-l border-slate-200">
          Supp
        </th>
      </tr>
    </thead>
  )
}

export interface UserMenuTreeTabProps {
  resolvedSelectedUserOption: string
  sortedUsersList: SystemUser[]
  onUserChange: (u: string) => void
  selectedAgencyAuth: string
  onSelectedAgencyAuthChange: (ag: string) => void
  authorizedAgenciesList: string[]
  totalSystemAgenciesCount: number
  allowAllMenus: boolean
  onToggleAllMenus: (val: boolean) => void
  menuTree: MenuItemNode[]
  selectedL1: string
  selectedL2: string
  currentL1Node?: MenuItemNode
  currentL2Node?: MenuItemNode
  onSelectL1: (l1Id: string, firstChildId?: string) => void
  onSelectL2: (l2Id: string) => void
  onToggleL1: (id: string, action: CrudPermAction) => void
  onToggleL2: (id: string, action: CrudPermAction) => void
  onToggleL3: (id: string, action: CrudPermAction) => void
}

export const UserMenuTreeTab = React.memo(function UserMenuTreeTab({
  resolvedSelectedUserOption,
  sortedUsersList,
  onUserChange,
  selectedAgencyAuth,
  onSelectedAgencyAuthChange,
  authorizedAgenciesList,
  totalSystemAgenciesCount,
  allowAllMenus,
  onToggleAllMenus,
  menuTree,
  selectedL1,
  selectedL2,
  currentL1Node,
  currentL2Node,
  onSelectL1,
  onSelectL2,
  onToggleL1,
  onToggleL2,
  onToggleL3,
}: UserMenuTreeTabProps) {
  const sortedAuthorizedAgencies = React.useMemo(
    () =>
      authorizedAgenciesList
        .slice()
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })),
    [authorizedAgenciesList]
  )

  return (
    <div className="p-5 bg-white space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 p-3 rounded border border-slate-200">
        <div className="flex items-center gap-3">
          <span className="font-bold text-slate-700">Utilisateur :</span>
          <select
            value={resolvedSelectedUserOption}
            onChange={(e) => onUserChange(e.target.value)}
            className="bg-white border border-slate-300 rounded px-3 py-1 text-xs font-bold"
          >
            {sortedUsersList.map((u) => (
              <option key={u.username} value={u.username}>
                {u.username} ({u.type})
                {u.fullName && u.fullName !== u.username ? ` - ${u.fullName}` : ''}
              </option>
            ))}
          </select>
          <span className="font-bold text-slate-700 ml-2">Agence :</span>
          <select
            value={selectedAgencyAuth}
            onChange={(e) => onSelectedAgencyAuthChange(e.target.value)}
            className="bg-white border border-slate-300 rounded px-3 py-1 text-xs font-semibold"
          >
            {authorizedAgenciesList.length === totalSystemAgenciesCount && (
              <option value="Toutes les agences">Toutes les agences</option>
            )}
            {sortedAuthorizedAgencies.map((ag: string) => (
              <option key={ag} value={ag}>
                {ag}
              </option>
            ))}
          </select>
        </div>

        <label className="flex items-center gap-2 font-bold text-sky-800 cursor-pointer">
          <input
            type="checkbox"
            checked={allowAllMenus}
            onChange={(e) => onToggleAllMenus(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-sky-600"
          />
          <span>Autoriser toutes les rubriques</span>
        </label>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* TABLE 1: NIVEAU 1 */}
        <div className="border border-slate-300 rounded overflow-hidden shadow-2xs">
          <div className="bg-[#f0f4f8] px-3 py-1.5 font-bold text-slate-700 border-b border-slate-300">
            Niveau 1 : Rubriques Principales
          </div>
          <table className="w-full text-xs border-collapse">
            <MenuLevelTableHeader />
            <tbody className="divide-y divide-slate-100 bg-white">
              {menuTree.map((l1) => (
                <MenuTreeNodeRow
                  key={l1.id}
                  node={l1}
                  isSelected={selectedL1 === l1.id}
                  onSelect={() => onSelectL1(l1.id, l1.children?.[0]?.id)}
                  onToggle={onToggleL1}
                />
              ))}
            </tbody>
          </table>
        </div>

        {/* TABLE 2: NIVEAU 2 */}
        <div className="border border-slate-300 rounded overflow-hidden shadow-2xs">
          <div className="bg-[#f0f4f8] px-3 py-1.5 font-bold text-slate-700 border-b border-slate-300">
            Niveau 2 : Modules ({currentL1Node?.label})
          </div>
          <table className="w-full text-xs border-collapse">
            <MenuLevelTableHeader />
            <tbody className="divide-y divide-slate-100 bg-white">
              {currentL1Node?.children?.map((l2) => (
                <MenuTreeNodeRow
                  key={l2.id}
                  node={l2}
                  isSelected={selectedL2 === l2.id}
                  onSelect={() => onSelectL2(l2.id)}
                  onToggle={onToggleL2}
                />
              ))}
            </tbody>
          </table>
        </div>

        {/* TABLE 3: NIVEAU 3 */}
        <div className="border border-slate-300 rounded overflow-hidden shadow-2xs">
          <div className="bg-[#f0f4f8] px-3 py-1.5 font-bold text-slate-700 border-b border-slate-300">
            Niveau 3 : Sous-écrans ({currentL2Node?.label})
          </div>
          <table className="w-full text-xs border-collapse">
            <MenuLevelTableHeader />
            <tbody className="divide-y divide-slate-100 bg-white">
              {currentL2Node?.children && currentL2Node.children.length > 0 ? (
                currentL2Node.children.map((l3) => (
                  <MenuTreeNodeRow
                    key={l3.id}
                    node={l3}
                    selectable={false}
                    onToggle={onToggleL3}
                  />
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400 italic">
                    Accès direct (aucun sous-menu supplémentaire)
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
})
