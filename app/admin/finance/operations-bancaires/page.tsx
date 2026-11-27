'use client'

import React, { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { salgesConfirm } from '@/lib/ui-dialogs'
import {
  ArrowLeftRight,
  Plus,
  Trash2,
  Search,
  Save,
  ArrowLeft,
  CheckCircle2,
  ListOrdered,
  Pencil,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'

const DEFAULT_OPS = [
  'VERSEMENT ESPECES',
  'RETRAIT ESPECES',
  'VIREMENT BANCAIRE',
  'CHEQUE ENCAISSEMENT',
  'EFFET COMMERCE',
  'AGIOS & FRAIS BANCAIRES',
  'REJET CHEQUE (IMPAYÉ)',
  'VIREMENT INTER-COMPTES',
]

export default function OperationsBancairesManagementPage() {
  const [ops, setOps] = useState<string[]>(DEFAULT_OPS)
  const [search, setSearch] = useState('')
  const [newOp, setNewOp] = useState('')
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [editingValue, setEditingValue] = useState('')

  useEffect(() => {
    try {
      const saved = localStorage.getItem('salges_quick_ops_banque')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) {
          setOps(parsed.filter((o: string) => o && o.trim() !== '' && o.toLowerCase() !== 's'))
        }
      }
    } catch {}
  }, [])

  const persistOps = (list: string[]) => {
    setOps(list)
    try {
      safeLocalStorageSetItem('salges_quick_ops_banque', JSON.stringify(list))
      window.dispatchEvent(new CustomEvent('salges_ops_banque_updated', { detail: list }))
      window.dispatchEvent(new Event('storage'))
    } catch {}
  }

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = newOp.trim().toUpperCase()
    if (!clean) return
    if (ops.includes(clean)) {
      toast.warning('Cette opération existe déjà')
      return
    }
    const updated = [...ops, clean]
    persistOps(updated)
    setNewOp('')
    toast.success(`Opération "${clean}" ajoutée avec succès !`)
  }

  const handleDelete = async (index: number) => {
    const target = ops[index]
    if (await salgesConfirm(`Supprimer l'opération "${target}" ?`, { variant: 'danger' })) {
      const updated = ops.filter((_, idx) => idx !== index)
      persistOps(updated)
      toast.info(`Opération "${target}" supprimée`)
    }
  }

  const handleStartEdit = (index: number, val: string) => {
    setEditingIndex(index)
    setEditingValue(val)
  }

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault()
    if (editingIndex === null) return
    const clean = editingValue.trim().toUpperCase()
    if (!clean) {
      toast.error('Veuillez renseigner le libellé')
      return
    }
    const updated = [...ops]
    updated[editingIndex] = clean
    persistOps(updated)
    setEditingIndex(null)
    toast.success(`Opération "${clean}" mise à jour !`)
  }

  const filtered = useMemo(() => {
    if (!search) return ops
    return ops.filter((o) => o.toLowerCase().includes(search.toLowerCase()))
  }, [ops, search])

  return (
    <div dir="ltr" className="min-h-full bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 p-3 sm:p-5 flex flex-col font-sans space-y-4">
      {/* Header Bar */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
            <ArrowLeftRight className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Types d&apos;Opérations Bancaires
              </h1>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                SALGES BANQUES
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Paramétrage des mouvements de compte, versements, virements et effets
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/admin/finance"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Hub Finance</span>
          </Link>
        </div>
      </div>

      {/* Add Op Form */}
      <form
        onSubmit={handleAdd}
        className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-xs flex flex-wrap items-center gap-3"
      >
        <div className="flex-1 min-w-[280px]">
          <input
            type="text"
            required
            value={newOp}
            onChange={(e) => setNewOp(e.target.value)}
            placeholder="Intitulé de l'opération (ex: PRÉLÈVEMENT CNSS, AGIOS...)"
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-indigo-500 uppercase"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Ajouter l&apos;Opération</span>
        </button>
      </form>

      {/* Main Table Card */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden flex flex-col flex-1">
        <div className="p-3 bg-slate-50/80 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher une opération..."
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <span className="text-xs text-slate-500 font-medium font-mono">
            {filtered.length} opération(s) enregistrée(s)
          </span>
        </div>

        <div className="overflow-x-auto flex-1">
          <table className="w-full border-collapse text-xs text-left">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold border-b border-slate-200 dark:border-slate-700 sticky top-0">
              <tr>
                <th className="py-2.5 px-3 w-12 text-center">#</th>
                <th className="py-2.5 px-3">Libellé / Nature de l&apos;Opération</th>
                <th className="py-2.5 px-3 text-center w-36">Catégorie</th>
                <th className="py-2.5 px-3 text-center w-28">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.map((op, idx) => (
                <tr
                  key={`op-${idx}`}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <td className="py-2.5 px-3 text-center font-mono text-slate-400 text-[11px]">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white uppercase tracking-tight">
                    {op}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200">
                      Flux Trésorerie
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(idx, op)}
                        title="Modifier cette opération"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 dark:text-indigo-300 dark:bg-indigo-950/60 dark:hover:bg-indigo-900 border border-indigo-200 dark:border-indigo-800 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
                        <span>Modifier</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(idx)}
                        title="Supprimer cette opération"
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
                  <td colSpan={4} className="text-center py-10 text-slate-400 italic">
                    Aucune opération bancaire trouvée.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Modal */}
      {editingIndex !== null && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 max-w-sm w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-850">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <Pencil className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Modifier l'Opération</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingIndex(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-4 space-y-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Libellé / Intitulé *
                </label>
                <input
                  type="text"
                  required
                  value={editingValue}
                  onChange={(e) => setEditingValue(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold uppercase outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setEditingIndex(null)}
                  className="px-3.5 py-1.5 text-xs font-bold rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Enregistrer</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

