'use client'

import React, { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { salgesConfirm } from '@/lib/ui-dialogs'
import {
  Receipt,
  Plus,
  Trash2,
  Search,
  CheckCircle2,
  XCircle,
  Save,
  ArrowLeft,
  FileSpreadsheet,
  Tag,
  DollarSign,
  Pencil,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'

export interface ChargeRecord {
  id: string
  nom: string
  compte: string
  isChargeAchat: boolean
  active: boolean
}

const DEFAULT_CHARGES: ChargeRecord[] = [
  { id: 'ch-2', nom: 'LAVAGE', compte: '6002', isChargeAchat: true, active: true },
  { id: 'ch-3', nom: 'Gasoil & Carburant', compte: '60221', isChargeAchat: true, active: true },
  { id: 'ch-4', nom: 'Electricite Depot', compte: '61251', isChargeAchat: false, active: true },
  { id: 'ch-5', nom: 'Loyer Depots & Magasins', compte: '6131', isChargeAchat: false, active: true },
  { id: 'ch-6', nom: 'Reparation & Entretien Frigos', compte: '61335', isChargeAchat: true, active: true },
  { id: 'ch-7', nom: 'Assurance Flotte Camions', compte: '61341', isChargeAchat: true, active: true },
  { id: 'ch-8', nom: "Main d'oeuvre Manutention", compte: '6135', isChargeAchat: false, active: true },
  { id: 'ch-9', nom: 'Transport & Fret Usine', compte: '6142', isChargeAchat: false, active: true },
  { id: 'ch-10', nom: 'Internet & Connexions PDA', compte: '61451', isChargeAchat: true, active: true },
  { id: 'ch-11', nom: 'GSM Flotte Chauffeurs', compte: '61455', isChargeAchat: false, active: true },
  { id: 'ch-12', nom: 'Ligne Fixe Siege', compte: '614559', isChargeAchat: false, active: true },
  { id: 'ch-13', nom: 'Autres Charges Generales', compte: '61768', isChargeAchat: true, active: true },
]

export default function ChargesManagementPage() {
  const [charges, setCharges] = useState<ChargeRecord[]>(DEFAULT_CHARGES)
  const [search, setSearch] = useState('')
  const [filterType, setFilterType] = useState<'all' | 'achat' | 'exploitation'>('all')

  // New Charge Form
  const [showAddForm, setShowAddForm] = useState(false)
  const [newNom, setNewNom] = useState('')
  const [newCompte, setNewCompte] = useState('')
  const [newIsChargeAchat, setNewIsChargeAchat] = useState(false)

  // Edit Charge State
  const [editingCharge, setEditingCharge] = useState<ChargeRecord | null>(null)

  useEffect(() => {
    try {
      const saved = localStorage.getItem('salges_quick_charges')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) {
          setCharges(parsed)
        }
      }
    } catch {}
  }, [])

  const persistCharges = (list: ChargeRecord[]) => {
    setCharges(list)
    try {
      safeLocalStorageSetItem('salges_quick_charges', JSON.stringify(list))
      window.dispatchEvent(new CustomEvent('salges_charges_updated', { detail: list }))
      window.dispatchEvent(new Event('storage'))
    } catch {}
  }

  const handleToggleAchat = (id: string) => {
    const updated = charges.map((ch) =>
      ch.id === id ? { ...ch, isChargeAchat: !ch.isChargeAchat } : ch
    )
    persistCharges(updated)
    toast.success('Classification charge mise à jour')
  }

  const handleDelete = async (id: string, nom: string) => {
    if (await salgesConfirm(`Voulez-vous vraiment supprimer la charge "${nom}" ?`, { variant: 'danger' })) {
      const updated = charges.filter((ch) => ch.id !== id)
      persistCharges(updated)
      toast.info(`Charge "${nom}" supprimée`)
    }
  }

  const handleStartEdit = (ch: ChargeRecord) => {
    setEditingCharge({ ...ch })
  }

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingCharge) return

    const cleanNom = editingCharge.nom.trim()
    const cleanCompte = editingCharge.compte.trim()
    if (!cleanNom) {
      toast.error('Veuillez renseigner le nom de la charge')
      return
    }

    const updated = charges.map((ch) => {
      if (ch.id === editingCharge.id) {
        return {
          ...editingCharge,
          nom: cleanNom,
          compte: cleanCompte,
        }
      }
      return ch
    })

    persistCharges(updated)
    setEditingCharge(null)
    toast.success(`Charge "${cleanNom}" mise à jour !`)
  }

  const handleAddCharge = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanNom = newNom.trim()
    const cleanCompte = newCompte.trim() || '61768'

    if (!cleanNom) {
      toast.error('Veuillez renseigner le libellé de la charge')
      return
    }

    const newRow: ChargeRecord = {
      id: `ch-${Date.now()}`,
      nom: cleanNom,
      compte: cleanCompte,
      isChargeAchat: newIsChargeAchat,
      active: true,
    }

    const updated = [newRow, ...charges]
    persistCharges(updated)
    setNewNom('')
    setNewCompte('')
    setNewIsChargeAchat(false)
    setShowAddForm(false)
    toast.success(`Charge "${cleanNom}" créée avec succès !`)
  }

  const filtered = useMemo(() => {
    return charges.filter((ch) => {
      if (search) {
        const q = search.toLowerCase()
        const matches = ch.nom.toLowerCase().includes(q) || ch.compte.toLowerCase().includes(q)
        if (!matches) return false
      }
      if (filterType === 'achat') return ch.isChargeAchat
      if (filterType === 'exploitation') return !ch.isChargeAchat
      return true
    })
  }, [charges, search, filterType])

  return (
    <div dir="ltr" className="min-h-full bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 p-3 sm:p-5 flex flex-col font-sans space-y-4">
      {/* Header Bar */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center shadow-xs">
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Charges &amp; Dépenses d&apos;Exploitation
              </h1>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                SALGES COMPTABILITE
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Plan comptable des rubriques de charges, carburants, loyers et réparations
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
          <button
            type="button"
            onClick={() => setShowAddForm(!showAddForm)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-lg bg-amber-600 hover:bg-amber-700 text-white shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nouvelle Charge</span>
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <Receipt className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-slate-500">Total Rubriques</div>
            <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">
              {charges.length}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <Tag className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-slate-500">Charges Achats Directs</div>
            <div className="text-lg font-bold font-mono text-indigo-600 dark:text-indigo-400">
              {charges.filter((c) => c.isChargeAchat).length}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <FileSpreadsheet className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-slate-500">Frais d&apos;Exploitation Générale</div>
            <div className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400">
              {charges.filter((c) => !c.isChargeAchat).length}
            </div>
          </div>
        </div>
      </div>

      {/* Add Charge Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddCharge}
          className="bg-white dark:bg-slate-800 rounded-xl border border-amber-200 dark:border-amber-900/60 p-4 shadow-sm animate-in fade-in duration-150 space-y-3"
        >
          <div className="flex items-center justify-between border-b pb-2 border-slate-100 dark:border-slate-700">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              Créer une Nouvelle Rubrique de Charge
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-slate-400 hover:text-slate-600 text-xs font-bold"
            >
              ✕ Fermer
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Numéro Compte (60... / 61...)
              </label>
              <input
                type="text"
                placeholder="Ex: 61335"
                value={newCompte}
                onChange={(e) => setNewCompte(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono font-semibold outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Libellé de la Charge *
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Lavage Camions, Gasoil..."
                value={newNom}
                onChange={(e) => setNewNom(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newIsChargeAchat}
                  onChange={(e) => setNewIsChargeAchat(e.target.checked)}
                  className="rounded text-amber-600 focus:ring-amber-500 h-4 w-4"
                />
                <span>Liée aux Achats Usine</span>
              </label>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-amber-600 hover:bg-amber-700 text-white shadow-xs transition-colors shrink-0 mb-0.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Enregistrer</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Main Table Card */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden flex flex-col flex-1">
        <div className="p-3 bg-slate-50/80 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par compte ou intitulé de charge..."
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
            <button
              type="button"
              onClick={() => setFilterType('all')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                filterType === 'all'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Toutes ({charges.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterType('achat')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                filterType === 'achat'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Charges Achats
            </button>
            <button
              type="button"
              onClick={() => setFilterType('exploitation')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                filterType === 'exploitation'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Frais Généraux
            </button>
          </div>
        </div>

        <div className="overflow-x-auto flex-1">
          <table className="w-full border-collapse text-xs text-left">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold border-b border-slate-200 dark:border-slate-700 sticky top-0">
              <tr>
                <th className="py-2 px-3 w-10 text-center">#</th>
                <th className="py-2 px-3 w-32 font-mono">Compte</th>
                <th className="py-2 px-3">Intitulé de la Charge</th>
                <th className="py-2 px-3 text-center w-40">Affectation</th>
                <th className="py-2 px-3 text-center w-28">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.map((ch, idx) => (
                <tr
                  key={ch.id}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <td className="py-2.5 px-3 text-center font-mono text-slate-400 text-[11px]">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-3 font-mono font-bold text-amber-700 dark:text-amber-400">
                    {ch.compte}
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                    {ch.nom}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => handleToggleAchat(ch.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                        ch.isChargeAchat
                          ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {ch.isChargeAchat ? 'Charge Achats' : 'Exploitation'}
                    </button>
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(ch)}
                        title="Modifier cette charge"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 dark:text-amber-300 dark:bg-amber-950/60 dark:hover:bg-amber-900 border border-amber-200 dark:border-amber-800 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                        <span>Modifier</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(ch.id, ch.nom)}
                        title="Supprimer cette charge"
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
                  <td colSpan={5} className="text-center py-10 text-slate-400 italic">
                    Aucune rubrique de charge trouvée.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Charge Modal */}
      {editingCharge && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-850">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Modifier la Rubrique de Charge</h3>
                  <p className="text-[11px] text-slate-500 font-mono">{editingCharge.nom}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingCharge(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-4 space-y-3.5">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Compte *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingCharge.compte}
                    onChange={(e) => setEditingCharge({ ...editingCharge, compte: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold font-mono outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Intitulé de la Rubrique *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingCharge.nom}
                    onChange={(e) => setEditingCharge({ ...editingCharge, nom: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-700 space-y-2">
                <label className="flex items-center gap-2 text-xs font-bold text-indigo-700 dark:text-indigo-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingCharge.isChargeAchat}
                    onChange={(e) => setEditingCharge({ ...editingCharge, isChargeAchat: e.target.checked })}
                    className="rounded text-indigo-600 focus:ring-indigo-500 h-4 w-4"
                  />
                  <span>Charge Liée aux Achats &amp; Réceptions</span>
                </label>
                <p className="text-[10px] text-slate-500 pl-6">
                  Si décoché, elle sera traitée comme frais général d'exploitation.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setEditingCharge(null)}
                  className="px-3.5 py-1.5 text-xs font-bold rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold rounded-lg bg-amber-600 hover:bg-amber-700 text-white shadow-xs transition-colors"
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

