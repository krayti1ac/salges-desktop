'use client'

import React, { useState, useEffect, useMemo, Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { salgesConfirm } from '@/lib/ui-dialogs'
import {
  ArrowLeftRight,
  Plus,
  Trash2,
  Search,
  Save,
  ArrowLeft,
  Pencil,
  X,
  Wallet,
} from 'lucide-react'
import { toast } from 'sonner'
import ModeSaisieListeToggle from '@/components/admin/ModeSaisieListeToggle'
import {
  DEFAULT_OPS_BANQUE,
  DEFAULT_PAYMENT_MODES,
  getOpsBanqueList,
  getPaymentModesList,
  initOpsBanqueAutoSync,
  saveOpsBanqueAndModesAsync,
} from '@/lib/user-ops-banque'

function OperationsBancairesContent() {
  const searchParams = useSearchParams()
  const tabParam = searchParams.get('tab')
  const [activeTab, setActiveTab] = useState<'ops' | 'modes'>(tabParam === 'modes' ? 'modes' : 'ops')

  const [ops, setOps] = useState<string[]>(DEFAULT_OPS_BANQUE)
  const [paymentModes, setPaymentModes] = useState<string[]>(DEFAULT_PAYMENT_MODES)
  const [search, setSearch] = useState('')
  const [newItem, setNewItem] = useState('')
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [editingValue, setEditingValue] = useState('')
  const [showListView, setShowListView] = useState<boolean>(true)

  useEffect(() => {
    if (tabParam === 'modes') setActiveTab('modes')
    else if (tabParam === 'ops') setActiveTab('ops')
  }, [tabParam])

  useEffect(() => {
    initOpsBanqueAutoSync()
    const sync = () => {
      setOps(getOpsBanqueList())
      setPaymentModes(getPaymentModesList())
    }
    sync()
    window.addEventListener('salges_ops_banque_updated', sync)
    window.addEventListener('salges_payment_modes_updated', sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener('salges_ops_banque_updated', sync)
      window.removeEventListener('salges_payment_modes_updated', sync)
      window.removeEventListener('storage', sync)
    }
  }, [])

  const currentList = activeTab === 'ops' ? ops : paymentModes

  const persistCurrent = (nextList: string[]) => {
    if (activeTab === 'ops') {
      setOps(nextList)
      void saveOpsBanqueAndModesAsync({ operations: nextList, paymentModes })
    } else {
      setPaymentModes(nextList)
      void saveOpsBanqueAndModesAsync({ operations: ops, paymentModes: nextList })
    }
  }

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = newItem.trim().toUpperCase()
    if (!clean) return
    if (currentList.some((x) => x.toUpperCase() === clean)) {
      toast.warning('Cet élément existe déjà')
      return
    }
    persistCurrent([...currentList, clean])
    setNewItem('')
    toast.success(
      activeTab === 'ops'
        ? `Opération "${clean}" ajoutée avec succès !`
        : `Mode de règlement "${clean}" ajouté avec succès !`
    )
  }

  const handleDelete = async (index: number) => {
    const target = currentList[index]
    if (await salgesConfirm(`Supprimer "${target}" ?`, { variant: 'danger' })) {
      persistCurrent(currentList.filter((_, idx) => idx !== index))
      toast.info(`"${target}" supprimé`)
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
    const updated = [...currentList]
    updated[editingIndex] = clean
    persistCurrent(updated)
    setEditingIndex(null)
    toast.success(`"${clean}" mis à jour !`)
  }

  const filtered = useMemo(() => {
    if (!search) return currentList
    return currentList.filter((o) => o.toLowerCase().includes(search.toLowerCase()))
  }, [currentList, search])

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
                Types d&apos;Opérations Bancaires &amp; Modes de Règlement
              </h1>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                SALGES BANQUES
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Paramétrage des mouvements de compte et des modes de règlement (Espèce, Chèque, Effet, Virement...)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <ModeSaisieListeToggle
            isListMode={showListView}
            onToggle={() => setShowListView((v) => !v)}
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
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setActiveTab('ops')
            setEditingIndex(null)
            setSearch('')
          }}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer transition ${
            activeTab === 'ops'
              ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
          }`}
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
          <span>Opérations Bancaires ({ops.length})</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('modes')
            setEditingIndex(null)
            setSearch('')
          }}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer transition ${
            activeTab === 'modes'
              ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
          }`}
        >
          <Wallet className="w-3.5 h-3.5" />
          <span>Modes de Règlement ({paymentModes.length})</span>
        </button>
      </div>

      {/* Add Form (Mode Saisie uniquement) */}
      {!showListView && (
      <form
        onSubmit={handleAdd}
        className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-xs flex flex-wrap items-center gap-3"
      >
        <div className="flex-1 min-w-[280px]">
          <input
            type="text"
            required
            value={newItem}
            onChange={(e) => setNewItem(e.target.value)}
            placeholder={
              activeTab === 'ops'
                ? "Intitulé de l'opération (ex: PRÉLÈVEMENT CNSS, AGIOS...)"
                : 'Nouveau mode de règlement (ex: TRAITE, CARTE BANCAIRE, Wafacash...)'
            }
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-indigo-500 uppercase"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{activeTab === 'ops' ? "Ajouter l'Opération" : 'Ajouter le Mode'}</span>
        </button>
      </form>
      )}

      {/* Main Table Card (Mode Liste uniquement) */}
      {showListView && (
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden flex flex-col flex-1">
        <div className="p-3 bg-slate-50/80 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher..."
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <span className="text-xs text-slate-500 font-medium font-mono">
            {filtered.length} élément(s)
          </span>
        </div>

        <div className="overflow-x-auto flex-1">
          <table className="w-full border-collapse text-xs text-left">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold border-b border-slate-200 dark:border-slate-700 sticky top-0">
              <tr>
                <th className="py-2.5 px-3 w-12 text-center">#</th>
                <th className="py-2.5 px-3">
                  {activeTab === 'ops' ? "Libellé / Nature de l'Opération" : 'Mode de Règlement'}
                </th>
                <th className="py-2.5 px-3 text-center w-40">Usage</th>
                <th className="py-2.5 px-3 text-center w-28">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.map((item) => {
                const realIdx = currentList.indexOf(item)
                return (
                  <tr
                    key={`${activeTab}-${item}`}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="py-2.5 px-3 text-center font-mono text-slate-400 text-[11px]">
                      {realIdx + 1}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white uppercase tracking-tight">
                      {item}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200">
                        {activeTab === 'ops' ? 'Flux Trésorerie' : 'Factures & Règlements'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(realIdx, item)}
                          title="Modifier"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 dark:text-indigo-300 dark:bg-indigo-950/60 border border-indigo-200 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Modifier</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(realIdx)}
                          title="Supprimer"
                          className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Edit Modal */}
      {editingIndex !== null && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 max-w-sm w-full overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-850">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {activeTab === 'ops' ? "Modifier l'Opération" : 'Modifier le Mode de Règlement'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingIndex(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-4 space-y-3.5">
              <input
                type="text"
                required
                value={editingValue}
                onChange={(e) => setEditingValue(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold uppercase outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setEditingIndex(null)}
                  className="px-3.5 py-1.5 text-xs font-bold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white"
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

export default function OperationsBancairesManagementPage() {
  return (
    <Suspense fallback={<div className="p-4 text-xs">Chargement...</div>}>
      <OperationsBancairesContent />
    </Suspense>
  )
}
