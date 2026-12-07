'use client'

import React, { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { salgesConfirm } from '@/lib/ui-dialogs'
import {
  Users,
  Plus,
  Trash2,
  Search,
  ArrowLeft,
  Pencil,
  CheckCircle2,
  XCircle,
  Tag,
  Save,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import ModeSaisieListeToggle from '@/components/admin/ModeSaisieListeToggle'
import {
  DEFAULT_CLIENT_TYPES,
  getClientTypesList,
  initClientTypesAutoSync,
  saveClientTypesListAsync,
  type ClientTypeRecord,
} from '@/lib/user-client-types'

export default function ClientTypesManagementPage() {
  const [types, setTypes] = useState<ClientTypeRecord[]>(DEFAULT_CLIENT_TYPES)
  const [search, setSearch] = useState('')
  const [filterTier, setFilterTier] = useState<'all' | 'detail' | 'demi_gros' | 'gros'>('all')

  const [newCode, setNewCode] = useState('')
  const [newNom, setNewNom] = useState('')
  const [newNomAr, setNewNomAr] = useState('')
  const [newTier, setNewTier] = useState<'detail' | 'demi_gros' | 'gros'>('detail')
  const [newIsModel, setNewIsModel] = useState(false)

  const [editing, setEditing] = useState<ClientTypeRecord | null>(null)
  const [showListView, setShowListView] = useState<boolean>(true)

  useEffect(() => {
    initClientTypesAutoSync()
    const sync = () => setTypes(getClientTypesList())
    sync()
    window.addEventListener('salges_client_types_updated', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('salges_client_types_updated', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const persist = async (list: ClientTypeRecord[]) => {
    setTypes(list)
    await saveClientTypesListAsync(list)
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanNom = newNom.trim()
    if (!cleanNom) {
      toast.error('Veuillez saisir le libellé du type de client')
      return
    }
    const cleanCode = (newCode.trim() || cleanNom.replace(/[^A-Za-z0-9]/g, '_')).toUpperCase()
    if (types.some((t) => t.nom.toLowerCase() === cleanNom.toLowerCase())) {
      toast.warning('Ce type de client existe déjà')
      return
    }

    const next: ClientTypeRecord[] = [
      ...types,
      {
        id: `ct-${Date.now()}`,
        code: cleanCode,
        nom: cleanNom,
        nomAr: newNomAr.trim() || cleanNom,
        tarifTier: newTier,
        isModel: newIsModel,
        active: true,
      },
    ]
    await persist(next)
    setNewCode('')
    setNewNom('')
    setNewNomAr('')
    setNewTier('detail')
    setNewIsModel(false)
    toast.success(`Type de client "${cleanNom}" ajouté et synchronisé !`)
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing) return
    const cleanNom = editing.nom.trim()
    if (!cleanNom) {
      toast.error('Veuillez saisir un libellé valide')
      return
    }
    const next = types.map((t) =>
      t.id === editing.id
        ? {
            ...editing,
            nom: cleanNom,
            nomAr: editing.nomAr.trim() || cleanNom,
            code: editing.code.trim().toUpperCase() || cleanNom.toUpperCase(),
          }
        : t
    )
    await persist(next)
    setEditing(null)
    toast.success(`Type "${cleanNom}" mis à jour !`)
  }

  const handleToggleActive = async (id: string) => {
    const next = types.map((t) => (t.id === id ? { ...t, active: !t.active } : t))
    await persist(next)
    toast.success('Statut du type client mis à jour')
  }

  const handleDelete = async (id: string, nom: string) => {
    if (await salgesConfirm(`Supprimer le type client "${nom}" ?`, { variant: 'danger' })) {
      await persist(types.filter((t) => t.id !== id))
      toast.info(`Type "${nom}" supprimé`)
    }
  }

  const filtered = useMemo(() => {
    return types.filter((t) => {
      if (filterTier !== 'all' && t.tarifTier !== filterTier) return false
      if (!search.trim()) return true
      const q = search.toLowerCase()
      return (
        t.nom.toLowerCase().includes(q) ||
        t.nomAr.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q)
      )
    })
  }, [types, search, filterTier])

  return (
    <div dir="ltr" className="min-h-full bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 p-3 sm:p-5 flex flex-col font-sans space-y-4">
      {/* Header */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-xs">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Types de Clients &amp; Catégories Tarifaires
              </h1>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                {types.filter((t) => t.active).length} actifs
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Alimente les listes déroulantes de la Fiche Clients, Tarifs, Promotions, Statistiques et SALGES POS Mobile
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <ModeSaisieListeToggle
            isListMode={showListView}
            onToggle={() => {
              setShowListView((v) => !v)
              if (!showListView) setEditing(null)
            }}
            saisieLabel="Mode Saisie"
            listLabel="Mode Liste"
            count={filtered.length}
          />
          <Link
            href="/admin/finance"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-50 text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Hub Trésorerie &amp; Référentiels
          </Link>
        </div>
      </div>

      {/* Add Form (Mode Saisie uniquement) */}
      {!showListView && !editing && (
      <form
        onSubmit={handleAdd}
        className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-xs grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
      >
        <div>
          <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Code</label>
          <input
            type="text"
            value={newCode}
            onChange={(e) => setNewCode(e.target.value)}
            placeholder="Ex: HYPER"
            className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Intitulé (FR) *</label>
          <input
            type="text"
            value={newNom}
            onChange={(e) => setNewNom(e.target.value)}
            placeholder="Ex: Hypermarché / GMS"
            className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Intitulé (AR)</label>
          <input
            type="text"
            value={newNomAr}
            onChange={(e) => setNewNomAr(e.target.value)}
            placeholder="مثال: سوق ممتاز"
            className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Grille Tarifaire</label>
          <select
            value={newTier}
            onChange={(e) => setNewTier(e.target.value as 'detail' | 'demi_gros' | 'gros')}
            className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs"
          >
            <option value="detail">Détail</option>
            <option value="demi_gros">Demi-Gros</option>
            <option value="gros">Gros</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={newIsModel}
              onChange={(e) => setNewIsModel(e.target.checked)}
            />
            Modèle
          </label>
          <button
            type="submit"
            className="flex-1 h-9 px-3 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Ajouter
          </button>
        </div>
      </form>
      )}

      {/* Edit Form (Mode Saisie quand un type est en édition) */}
      {!showListView && editing && (
        <form
          onSubmit={handleSaveEdit}
          className="bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-300 p-4 grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
        >
          <div>
            <label className="block text-[11px] font-bold mb-1">Code</label>
            <input
              type="text"
              value={editing.code}
              onChange={(e) => setEditing({ ...editing, code: e.target.value })}
              className="w-full h-9 px-2.5 rounded-lg border border-amber-300 bg-white dark:bg-slate-900 text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold mb-1">Intitulé (FR)</label>
            <input
              type="text"
              value={editing.nom}
              onChange={(e) => setEditing({ ...editing, nom: e.target.value })}
              className="w-full h-9 px-2.5 rounded-lg border border-amber-300 bg-white dark:bg-slate-900 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold mb-1">Intitulé (AR)</label>
            <input
              type="text"
              value={editing.nomAr}
              onChange={(e) => setEditing({ ...editing, nomAr: e.target.value })}
              className="w-full h-9 px-2.5 rounded-lg border border-amber-300 bg-white dark:bg-slate-900 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold mb-1">Grille Tarifaire</label>
            <select
              value={editing.tarifTier}
              onChange={(e) => setEditing({ ...editing, tarifTier: e.target.value as 'detail' | 'demi_gros' | 'gros' })}
              className="w-full h-9 px-2.5 rounded-lg border border-amber-300 bg-white dark:bg-slate-900 text-xs"
            >
              <option value="detail">Détail</option>
              <option value="demi_gros">Demi-Gros</option>
              <option value="gros">Gros</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="flex-1 h-9 px-3 rounded-lg bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Valider
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(null)
                setShowListView(true)
              }}
              className="h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}

      {/* Filter & Search Bar + Table (Mode Liste uniquement) */}
      {showListView && (
      <>
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par code, nom français ou arabe..."
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900 text-xs"
          />
        </div>
        <div className="flex items-center gap-1.5 text-xs">
          {(['all', 'detail', 'demi_gros', 'gros'] as const).map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setFilterTier(tier)}
              className={`px-3 py-1.5 rounded-lg font-bold border cursor-pointer transition ${
                filterTier === tier
                  ? 'bg-teal-600 text-white border-teal-600'
                  : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {tier === 'all' ? 'Tous' : tier === 'detail' ? 'Détail' : tier === 'demi_gros' ? 'Demi-Gros' : 'Gros'}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
            <tr>
              <th className="px-4 py-2.5 font-bold">Code</th>
              <th className="px-4 py-2.5 font-bold">Catégorie (FR)</th>
              <th className="px-4 py-2.5 font-bold">التسمية (AR)</th>
              <th className="px-4 py-2.5 font-bold">Grille Tarif</th>
              <th className="px-4 py-2.5 font-bold text-center">Modèle</th>
              <th className="px-4 py-2.5 font-bold text-center">Statut</th>
              <th className="px-4 py-2.5 font-bold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
            {filtered.map((item) => (
              <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/40">
                <td className="px-4 py-2.5 font-mono font-bold text-slate-700 dark:text-slate-200">{item.code}</td>
                <td className="px-4 py-2.5 font-bold text-slate-900 dark:text-white">{item.nom}</td>
                <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{item.nomAr}</td>
                <td className="px-4 py-2.5">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300">
                    <Tag className="w-3 h-3" />
                    {item.tarifTier === 'detail' ? 'Détail' : item.tarifTier === 'demi_gros' ? 'Demi-Gros' : 'Gros'}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-center">{item.isModel ? '✓' : '—'}</td>
                <td className="px-4 py-2.5 text-center">
                  <button
                    type="button"
                    onClick={() => handleToggleActive(item.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                      item.active
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {item.active ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                    {item.active ? 'Actif' : 'Inactif'}
                  </button>
                </td>
                <td className="px-4 py-2.5 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing({ ...item })
                        setShowListView(false)
                      }}
                      className="p-1.5 rounded-lg border border-slate-200 hover:bg-sky-50 text-sky-600 cursor-pointer"
                      title="Modifier"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id, item.nom)}
                      className="p-1.5 rounded-lg border border-slate-200 hover:bg-rose-50 text-rose-600 cursor-pointer"
                      title="Supprimer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </>
      )}
    </div>
  )
}
