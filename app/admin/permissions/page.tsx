'use client'

import { getUserAuthorizedAgenciesList, ALL_SALGES_AGENCIES, getAllSystemUsers } from '@/lib/user-agencies'
import {
  MenuItemNode,
  SALGES_MENU_PERMISSIONS_TREE,
  cloneMenuTree,
  mergeMenuTreeWithMaster,
  toggleLevel1,
  toggleLevel2,
  toggleLevel3,
  setAllMenuPermissions,
  applyRoleMenuTemplate,
} from '@/lib/menu-permissions-tree'

import React, { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Check, Save, RefreshCw } from 'lucide-react'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'


const INITIAL_TREE: MenuItemNode[] = SALGES_MENU_PERMISSIONS_TREE

export default function UserPermissionsPage() {
  const router = useRouter()

  const [usersList] = useState(() => getAllSystemUsers())
  const [selectedUser, setSelectedUser] = useState('088')
  const [selectedAgency, setSelectedAgency] = useState('Toutes les agences')
  const authorizedAgenciesList = getUserAuthorizedAgenciesList(selectedUser)
  const [menuTree, setMenuTree] = useState<MenuItemNode[]>(() => cloneMenuTree(SALGES_MENU_PERMISSIONS_TREE))
  const [selectedL1, setSelectedL1] = useState<string>('gestion')
  const [selectedL2, setSelectedL2] = useState<string>('g-cockpit')
  const [allowAll, setAllowAll] = useState(false)
  const [saving, setSaving] = useState(false)

  // Current active level 1 item
  const currentL1Node = menuTree.find((n) => n.id === selectedL1) || menuTree[0]

  // Current active level 2 item
  const currentL2Node = currentL1Node?.children?.find((n) => n.id === selectedL2) || currentL1Node?.children?.[0]

  // Toggle Level 1 item permission
    const toggleL1 = (id: string) => {
    setMenuTree((prev) => toggleLevel1(prev, id))
  }

  const toggleL2 = (id: string) => {
    setMenuTree((prev) => toggleLevel2(prev, selectedL1, id))
  }

  const toggleL3 = (id: string) => {
    if (!currentL2Node) return
    setMenuTree((prev) => toggleLevel3(prev, selectedL1, currentL2Node.id, id))
  }

  const [activeTemplate, setActiveTemplate] = useState<string>('')

  const handleToggleAll = (val: boolean) => {
    setAllowAll(val)
    setMenuTree((prev) => setAllMenuPermissions(prev, val))
    toast.info(val ? 'Toutes les rubriques autorisées' : 'Toutes les rubriques désactivées')
  }

  const applyMenuTemplate = (
    role: 'VENDEUR_GROS' | 'VENDEUR_DETAIL' | 'MAGASINIER' | 'COMPTABLE' | 'ADMIN'
  ) => {
    setActiveTemplate(role)
    setAllowAll(role === 'ADMIN')
    setMenuTree((prev) => applyRoleMenuTemplate(prev, role))
    const labels: Record<string, string> = {
      VENDEUR_GROS: 'Modèle Vendeur Gros (Ventes + Situations)',
      VENDEUR_DETAIL: 'Modèle Vendeur Détail (Ventes POS)',
      MAGASINIER: 'Modèle Magasinier (Achats + Situations + Outils)',
      COMPTABLE: 'Modèle Comptable (Achats + Ventes + Compta + Situations + Stats)',
      ADMIN: 'Modèle Administrateur Général (Tous les 7 Menus)',
    }
    toast.success(`${labels[role]} appliqué avec succès !`)
  }

  const loadUserPermissions = async (userKey: string) => {
    try {
      const res = await fetch(`/api/sync-permissions?user=${encodeURIComponent(userKey)}`, {
        cache: 'no-store',
      })
      if (res.ok) {
        const json = await res.json()
        if (Array.isArray(json?.menuTree)) {
          const merged = mergeMenuTreeWithMaster(json.menuTree, SALGES_MENU_PERMISSIONS_TREE)
          setMenuTree(merged)
          try {
            safeLocalStorageSetItem('salges_user_menutree_' + userKey, JSON.stringify(merged))
          } catch {}
          return
        }
      }
    } catch {}
    try {
      const saved = localStorage.getItem('salges_user_menutree_' + userKey)
      if (saved) {
        const parsed = JSON.parse(saved)
        setMenuTree(mergeMenuTreeWithMaster(parsed, SALGES_MENU_PERMISSIONS_TREE))
        return
      }
    } catch {}
    setMenuTree(cloneMenuTree(SALGES_MENU_PERMISSIONS_TREE))
  }

  useEffect(() => {
    void loadUserPermissions(selectedUser)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSave = async () => {
    setSaving(true)
    try {
      safeLocalStorageSetItem('salges_user_menutree_' + selectedUser, JSON.stringify(menuTree))
    } catch {}
    try {
      const res = await fetch('/api/sync-permissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user: selectedUser, menuTree }),
      })
      if (!res.ok) throw new Error('API error')
      try {
        window.dispatchEvent(
          new CustomEvent('salges_permissions_updated', {
            detail: { user: selectedUser, menuTree },
          })
        )
      } catch {}
      toast.success(`Autorisations pour ${selectedUser} enregistrées et synchronisées ✓`)
    } catch {
      try {
        window.dispatchEvent(
          new CustomEvent('salges_permissions_updated', {
            detail: { user: selectedUser, menuTree },
          })
        )
      } catch {}
      toast.success(`Autorisations locales enregistrées pour ${selectedUser}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="w-full flex justify-center items-start pt-1 pb-6 font-sans select-none text-slate-800">
      {/* Desktop Window Frame */}
      <div className="w-full max-w-7xl rounded-md border border-slate-300 bg-white shadow-md overflow-hidden">
        {/* Title Bar */}
        <div data-legacy-window-bar="true" className="bg-[#f0f4f8] border-b border-slate-300 px-4 py-1.5 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-800">Autorisations Utilisateurs</span>
          <div className="flex items-center gap-1">
            <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">_</span>
            <span className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-[9px] cursor-pointer">□</span>
            <span
              onClick={() => router.push('/admin/users')}
              className="w-3.5 h-3.5 rounded-xs border border-slate-300 text-slate-500 hover:bg-red-500 hover:text-white flex items-center justify-center text-[9px] cursor-pointer"
            >
              ✕
            </span>
          </div>
        </div>

        {/* 1-Click Role Templates Bar */}
        <div className="bg-gradient-to-r from-sky-50 via-indigo-50/50 to-slate-50 border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-sky-900">
            ⚡ Modèles de Permissions des 6 Menus (1-Click Menu Templates) :
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'VENDEUR_GROS', label: 'Modèle Vendeur Gros' },
              { id: 'VENDEUR_DETAIL', label: 'Modèle Vendeur Détail' },
              { id: 'MAGASINIER', label: 'Modèle Magasinier' },
              { id: 'COMPTABLE', label: 'Modèle Comptable' },
              { id: 'ADMIN', label: 'Modèle Admin Général' },
            ].map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() =>
                  applyMenuTemplate(
                    tpl.id as 'VENDEUR_GROS' | 'VENDEUR_DETAIL' | 'MAGASINIER' | 'COMPTABLE' | 'ADMIN'
                  )
                }
                className={`px-2.5 py-1 rounded border text-[11px] font-bold transition cursor-pointer ${
                  activeTemplate === tpl.id
                    ? 'bg-sky-600 text-white border-sky-700 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-sky-50 hover:border-sky-300'
                }`}
              >
                [{tpl.label}]
              </button>
            ))}
          </div>
        </div>

        {/* Top Controls Bar */}
        <div className="p-4 bg-white border-b border-slate-200 flex flex-wrap items-center gap-6">
          {/* Utilisateurs selector box */}
          <div className="border border-slate-300 rounded p-2 min-w-[220px]">
            <label className="text-[11px] font-bold text-slate-700 block mb-1">Utilisateurs</label>
            <select
              value={selectedUser}
              onChange={(e) => {
                const u = e.target.value
                setSelectedUser(u)
                void loadUserPermissions(u)
                const validList = getUserAuthorizedAgenciesList(u)
                if (validList.length === ALL_SALGES_AGENCIES.length) {
                  setSelectedAgency('Toutes les agences')
                } else {
                  setSelectedAgency(validList[0] || '027:ABDELAILAH BOUKATCHA')
                }
                toast.info(`Permissions pour ${u}`)
              }}
              className="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs text-slate-800"
            >
              {usersList.slice().sort((a, b) => {
                if (a.username.toLowerCase() === 'admin') return -1;
                if (b.username.toLowerCase() === 'admin') return 1;
                return a.username.localeCompare(b.username, undefined, { numeric: true, sensitivity: 'base' });
              }).map((u) => (
                <option key={u.username} value={u.username}>
                  {u.username}{u.fullName && u.fullName !== u.username ? ` : ${u.fullName}` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Agence selector */}
          <div className="flex items-center gap-2">
            <label className="text-xs font-bold text-slate-700">Agence :</label>
            <select
              value={selectedAgency}
              onChange={(e) => setSelectedAgency(e.target.value)}
              className="min-w-[240px] bg-white border border-slate-300 rounded px-2.5 py-1 text-xs text-slate-800"
            >
              <option value="Toutes les agences">Toutes les agences</option>
              {authorizedAgenciesList.slice().sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })).map((ag) => (
                <option key={ag} value={ag}>
                  {ag}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Autoriser Tous Checkbox */}
        <div className="px-6 pt-3 flex items-center gap-2">
          <input
            type="checkbox"
            id="authAll"
            checked={allowAll}
            onChange={(e) => handleToggleAll(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
          />
          <label htmlFor="authAll" className="text-xs font-semibold text-slate-700 cursor-pointer">
            Autoriser Tous
          </label>
        </div>

        {/* 3 Cascade Tables (Level 1, Level 2, Level 3) */}
        <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* TABLE 1: LEVEL 1 MENU */}
          <div className="border border-slate-300 rounded overflow-hidden shadow-2xs">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-[#f0f4f8] text-slate-700 border-b border-slate-300">
                <tr>
                  <th className="w-6 py-1.5 px-1 text-center"></th>
                  <th className="py-1.5 px-3 text-left font-semibold">Menu</th>
                  <th className="w-14 py-1.5 px-2 text-center font-semibold border-l border-slate-200">AO</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {menuTree.map((item) => {
                  const isSelected = item.id === selectedL1
                  return (
                    <tr
                      key={item.id}
                      onClick={() => {
                        setSelectedL1(item.id)
                        setSelectedL2(item.children?.[0]?.id || '')
                      }}
                      className={`cursor-pointer transition ${
                        isSelected ? 'bg-sky-100 font-bold text-sky-900' : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <td className="py-1.5 px-1 text-center text-slate-400">
                        {isSelected && '▶'}
                      </td>
                      <td className="py-1.5 px-3">{item.label}</td>
                      <td className="py-1.5 px-2 text-center border-l border-slate-100">
                        <input
                          type="checkbox"
                          checked={item.allowed}
                          onChange={() => toggleL1(item.id)}
                          onClick={(e) => e.stopPropagation()}
                          className="h-3.5 w-3.5 rounded text-sky-600 border-slate-300"
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* TABLE 2: LEVEL 2 SUBMENU */}
          <div className="border border-slate-300 rounded overflow-hidden shadow-2xs">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-[#f0f4f8] text-slate-700 border-b border-slate-300">
                <tr>
                  <th className="w-6 py-1.5 px-1 text-center"></th>
                  <th className="py-1.5 px-3 text-left font-semibold">Menu</th>
                  <th className="w-14 py-1.5 px-2 text-center font-semibold border-l border-slate-200">AO</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {currentL1Node?.children && currentL1Node.children.length > 0 ? (
                  currentL1Node.children.map((child) => {
                    const isSelected = child.id === selectedL2
                    return (
                      <tr
                        key={child.id}
                        onClick={() => setSelectedL2(child.id)}
                        className={`cursor-pointer transition ${
                          isSelected ? 'bg-sky-100 font-bold text-sky-900' : 'hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <td className="py-1.5 px-1 text-center text-slate-400">
                          {isSelected && '▶'}
                        </td>
                        <td className="py-1.5 px-3">{child.label}</td>
                        <td className="py-1.5 px-2 text-center border-l border-slate-100">
                          <input
                            type="checkbox"
                            checked={child.allowed}
                            onChange={() => toggleL2(child.id)}
                            onClick={(e) => e.stopPropagation()}
                            className="h-3.5 w-3.5 rounded text-sky-600 border-slate-300"
                          />
                        </td>
                      </tr>
                    )
                  })
                ) : (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-slate-400 italic">
                      Aucun sous-menu
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* TABLE 3: LEVEL 3 SUB-SUBMENU */}
          <div className="border border-slate-300 rounded overflow-hidden shadow-2xs">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-[#f0f4f8] text-slate-700 border-b border-slate-300">
                <tr>
                  <th className="w-6 py-1.5 px-1 text-center"></th>
                  <th className="py-1.5 px-3 text-left font-semibold">Menu</th>
                  <th className="w-14 py-1.5 px-2 text-center font-semibold border-l border-slate-200">AO</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {currentL2Node?.children && currentL2Node.children.length > 0 ? (
                  currentL2Node.children.map((subChild) => (
                    <tr
                      key={subChild.id}
                      className="hover:bg-slate-50 text-slate-700 transition"
                    >
                      <td className="py-1.5 px-1 text-center text-slate-400"></td>
                      <td className="py-1.5 px-3">{subChild.label}</td>
                      <td className="py-1.5 px-2 text-center border-l border-slate-100">
                        <input
                          type="checkbox"
                          checked={subChild.allowed}
                          onChange={() => toggleL3(subChild.id)}
                          className="h-3.5 w-3.5 rounded text-sky-600 border-slate-300"
                        />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-slate-400 italic">
                      Aucun sous-élément
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Bottom Save Bar */}
        <div className="border-t border-slate-200 bg-[#f8fafc] p-3 flex justify-center">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="min-w-[160px] px-8 py-2 border border-slate-300 bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-900 rounded shadow-xs text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer"
          >
            {saving ? (
              <>
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                <span>Enregistrement...</span>
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5 text-slate-600" />
                <span>Enregistrer</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
