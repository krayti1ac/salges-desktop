'use client'

import React, { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { salgesConfirm } from '@/lib/ui-dialogs'
import {
  Wallet,
  Plus,
  Trash2,
  Search,
  CheckCircle2,
  XCircle,
  Save,
  ArrowLeft,
  Coins,
  CreditCard,
  Pencil,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import ModeSaisieListeToggle from '@/components/admin/ModeSaisieListeToggle'
import {
  getCaissesList,
  saveCaissesListAsync,
  DEFAULT_CAISSES_LIST,
  type CaisseRecord,
} from '@/lib/user-caisses'

export default function CaissesManagementPage() {
  const [caisses, setCaisses] = useState<CaisseRecord[]>(DEFAULT_CAISSES_LIST)
  const [search, setSearch] = useState('')

  // New Caisse Form
  const [showAddForm, setShowAddForm] = useState(false)
  const [newCodeCompte, setNewCodeCompte] = useState('')
  const [newNom, setNewNom] = useState('')
  const [newSolde, setNewSolde] = useState('0')
  const [newDefault, setNewDefault] = useState(false)

  // Edit Caisse State
  const [editingCaisse, setEditingCaisse] = useState<CaisseRecord | null>(null)

  useEffect(() => {
    setCaisses(getCaissesList())
    const handleSync = () => setCaisses(getCaissesList())
    window.addEventListener('salges_caisses_updated', handleSync)
    window.addEventListener('storage', handleSync)
    return () => {
      window.removeEventListener('salges_caisses_updated', handleSync)
      window.removeEventListener('storage', handleSync)
    }
  }, [])

  const persistCaisses = (list: CaisseRecord[]) => {
    setCaisses(list)
    saveCaissesListAsync(list).catch(() => {})
  }

  const handleToggleDefault = (id: string) => {
    const updated = caisses.map((c) => ({
      ...c,
      isDefault: c.id === id,
    }))
    persistCaisses(updated)
    toast.success('Caisse par défaut mise à jour')
  }

  const handleToggleActive = (id: string) => {
    const updated = caisses.map((c) =>
      c.id === id ? { ...c, active: !c.active } : c
    )
    persistCaisses(updated)
    toast.success('Statut caisse mis à jour')
  }

  const handleDelete = async (id: string, nom: string) => {
    if (await salgesConfirm(`Voulez-vous vraiment supprimer la caisse "${nom}" ?`, { variant: 'danger' })) {
      const updated = caisses.filter((c) => c.id !== id)
      persistCaisses(updated)
      toast.info(`Caisse "${nom}" supprimée`)
    }
  }

  const handleStartEdit = (c: CaisseRecord) => {
    setEditingCaisse({ ...c })
  }

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingCaisse) return

    const cleanNom = editingCaisse.nom.trim()
    const cleanCompte = editingCaisse.codeCompte.trim()
    if (!cleanNom) {
      toast.error('Veuillez renseigner le nom de la caisse')
      return
    }

    const updated = caisses.map((c) => {
      if (c.id === editingCaisse.id) {
        return {
          ...editingCaisse,
          nom: cleanNom,
          codeCompte: cleanCompte,
          soldeInitial: Number(editingCaisse.soldeInitial) || 0,
        }
      }
      if (editingCaisse.isDefault && c.id !== editingCaisse.id) {
        return { ...c, isDefault: false }
      }
      return c
    })

    persistCaisses(updated)
    setEditingCaisse(null)
    toast.success(`Caisse "${cleanNom}" mise à jour !`)
  }

  const handleAddCaisse = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanNom = newNom.trim()
    const cleanCompte = newCodeCompte.trim() || `5161C${caisses.length + 10}`

    if (!cleanNom) {
      toast.error('Veuillez renseigner le nom de la caisse')
      return
    }

    const newRow: CaisseRecord = {
      id: `c-${Date.now()}`,
      codeCompte: cleanCompte,
      nom: cleanNom,
      soldeInitial: parseFloat(newSolde) || 0,
      isDefault: newDefault,
      active: true,
    }

    let updated = [newRow, ...caisses]
    if (newDefault) {
      updated = updated.map((c) => (c.id === newRow.id ? c : { ...c, isDefault: false }))
    }

    persistCaisses(updated)
    setNewNom('')
    setNewCodeCompte('')
    setNewSolde('0')
    setNewDefault(false)
    setShowAddForm(false)
    toast.success(`Caisse "${cleanNom}" créée avec succès !`)
  }

  const filtered = useMemo(() => {
    return caisses.filter((c) => {
      if (!search) return true
      const q = search.toLowerCase()
      return c.nom.toLowerCase().includes(q) || c.codeCompte.toLowerCase().includes(q)
    })
  }, [caisses, search])

  const totalSolde = useMemo(() => {
    return caisses.reduce((acc, c) => acc + (c.active ? c.soldeInitial : 0), 0)
  }, [caisses])

  return (
    <div dir="ltr" className="min-h-full bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 p-3 sm:p-5 flex flex-col font-sans space-y-4">
      {/* Header Bar */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Gestion des Caisses &amp; Tiroirs
              </h1>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                SALGES FINANCE
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Comptes de trésorerie interne, dépôts et caisses de vente
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <ModeSaisieListeToggle
            isListMode={!showAddForm}
            onToggle={() => setShowAddForm(!showAddForm)}
            saisieLabel="Mode Saisie"
            listLabel="Mode Liste"
            count={filtered.length}
          />
          <Link
            href="/admin/finance"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Hub Finance</span>
          </Link>
          <button
            type="button"
            onClick={() => setShowAddForm(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nouvelle Caisse</span>
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Coins className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-slate-500">Nombre de Caisses</div>
            <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">{caisses.length}</div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <Wallet className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-slate-500">Caisse par Défaut</div>
            <div className="text-sm font-bold text-indigo-600 dark:text-indigo-400 truncate max-w-[180px]">
              {caisses.find((c) => c.isDefault)?.nom || 'Aucune'}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
            <CreditCard className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-slate-500">Total Soldes Déclarés</div>
            <div className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400">
              {formatAmount(totalSolde)} DH
            </div>
          </div>
        </div>
      </div>

      {/* Add Caisse Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddCaisse}
          className="bg-white dark:bg-slate-800 rounded-xl border border-emerald-200 dark:border-emerald-900/60 p-4 shadow-sm animate-in fade-in duration-150 space-y-3"
        >
          <div className="flex items-center justify-between border-b pb-2 border-slate-100 dark:border-slate-700">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              Créer une Nouvelle Caisse
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-slate-400 hover:text-slate-600 text-xs font-bold"
            >
              ✕ Fermer
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Numéro Compte (5161...)
              </label>
              <input
                type="text"
                placeholder="Ex: 5161C36"
                value={newCodeCompte}
                onChange={(e) => setNewCodeCompte(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono font-semibold outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Nom de la Caisse *
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Caisse Dépôt Selouane..."
                value={newNom}
                onChange={(e) => setNewNom(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Solde Initial (DH)
              </label>
              <input
                type="number"
                step="0.01"
                placeholder="0.00"
                value={newSolde}
                onChange={(e) => setNewSolde(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold font-mono outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newDefault}
                  onChange={(e) => setNewDefault(e.target.checked)}
                  className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                />
                <span>Caisse par défaut</span>
              </label>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors shrink-0"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Enregistrer</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Main Table Card (Mode Liste uniquement) */}
      {!showAddForm && (
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden flex flex-col flex-1">
        <div className="p-3 bg-slate-50/80 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par compte ou nom de caisse..."
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <span className="text-xs text-slate-500 font-medium">
            {filtered.length} caisse(s) configurée(s)
          </span>
        </div>

        <div className="overflow-x-auto flex-1">
          <table className="w-full border-collapse text-xs text-left">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold border-b border-slate-200 dark:border-slate-700 sticky top-0">
              <tr>
                <th className="py-2 px-3 w-10 text-center">#</th>
                <th className="py-2 px-3 w-32 font-mono">Compte</th>
                <th className="py-2 px-3">Nom de la Caisse</th>
                <th className="py-2 px-3 text-right w-36">Solde Initial</th>
                <th className="py-2 px-3 text-center w-36">Rôle</th>
                <th className="py-2 px-3 text-center w-28">Statut</th>
                <th className="py-2 px-3 text-center w-28">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.map((c, idx) => (
                <tr
                  key={c.id}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <td className="py-2.5 px-3 text-center font-mono text-slate-400 text-[11px]">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-3 font-mono font-bold text-indigo-700 dark:text-indigo-400">
                    {c.codeCompte}
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                    {c.nom}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                    {formatAmount(c.soldeInitial)} DH
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => handleToggleDefault(c.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                        c.isDefault
                          ? 'bg-amber-100 text-amber-800 border border-amber-300'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                      title={c.isDefault ? 'Caisse par défaut' : 'Définir comme caisse par défaut'}
                    >
                      {c.isDefault ? '★ Par Défaut' : 'Secondaire'}
                    </button>
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(c.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                        c.active
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200'
                      }`}
                    >
                      {c.active ? 'Active' : 'Inactif'}
                    </button>
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(c)}
                        title="Modifier cette caisse"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 dark:text-emerald-300 dark:bg-emerald-950/60 dark:hover:bg-emerald-900 border border-emerald-200 dark:border-emerald-800 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                        <span>Modifier</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(c.id, c.nom)}
                        title="Supprimer la caisse"
                        className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-slate-400 italic">
                    Aucune caisse trouvée.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Edit Caisse Modal */}
      {editingCaisse && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-850">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Modifier la Caisse</h3>
                  <p className="text-[11px] text-slate-500 font-mono">{editingCaisse.nom}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingCaisse(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Compte Comptable *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingCaisse.codeCompte}
                    onChange={(e) => setEditingCaisse({ ...editingCaisse, codeCompte: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold font-mono outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Solde Déclaré (DH)
                  </label>
                  <input
                    type="number"
                    value={editingCaisse.soldeInitial}
                    onChange={(e) => setEditingCaisse({ ...editingCaisse, soldeInitial: Number(e.target.value) || 0 })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold font-mono outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Intitulé de la Caisse *
                </label>
                <input
                  type="text"
                  required
                  value={editingCaisse.nom}
                  onChange={(e) => setEditingCaisse({ ...editingCaisse, nom: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-700 space-y-2">
                <label className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingCaisse.isDefault}
                    onChange={(e) => setEditingCaisse({ ...editingCaisse, isDefault: e.target.checked })}
                    className="rounded text-amber-600 focus:ring-amber-500 h-4 w-4"
                  />
                  <span>Définir comme Caisse par Défaut (Guichet Principal)</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingCaisse.active}
                    onChange={(e) => setEditingCaisse({ ...editingCaisse, active: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                  />
                  <span>Caisse Active</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setEditingCaisse(null)}
                  className="px-3.5 py-1.5 text-xs font-bold rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Enregistrer Modifications</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

