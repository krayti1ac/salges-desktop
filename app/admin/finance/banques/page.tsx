'use client'

import React, { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { salgesConfirm } from '@/lib/ui-dialogs'
import {
  Landmark,
  Plus,
  Trash2,
  Search,
  CheckCircle2,
  XCircle,
  Save,
  ArrowLeft,
  CreditCard,
  Building,
  Pencil,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import ModeSaisieListeToggle from '@/components/admin/ModeSaisieListeToggle'
import {
  getBanksList,
  saveBanksListAsync,
  DEFAULT_BANKS,
  type BankRecord as BanqueRecord,
} from '@/lib/user-banks'

export default function BanquesManagementPage() {
  const [banques, setBanques] = useState<BanqueRecord[]>(DEFAULT_BANKS)
  const [search, setSearch] = useState('')

  // New Banque Form
  const [showAddForm, setShowAddForm] = useState(false)
  const [newCodeCompte, setNewCodeCompte] = useState('')
  const [newNom, setNewNom] = useState('')
  const [newRib, setNewRib] = useState('')
  const [newSolde, setNewSolde] = useState('0')

  // Edit Banque State
  const [editingBanque, setEditingBanque] = useState<BanqueRecord | null>(null)

  useEffect(() => {
    setBanques(getBanksList())
    const handleSync = () => setBanques(getBanksList())
    window.addEventListener('salges_banks_updated', handleSync)
    window.addEventListener('storage', handleSync)
    return () => {
      window.removeEventListener('salges_banks_updated', handleSync)
      window.removeEventListener('storage', handleSync)
    }
  }, [])

  const persistBanques = (list: BanqueRecord[]) => {
    setBanques(list)
    saveBanksListAsync(list).catch(() => {})
  }

  const handleToggleActive = (id: string) => {
    const updated = banques.map((b) =>
      b.id === id ? { ...b, active: !b.active } : b
    )
    persistBanques(updated)
    toast.success('Statut banque mis à jour')
  }

  const handleDelete = async (id: string, nom: string) => {
    if (await salgesConfirm(`Voulez-vous vraiment supprimer le compte "${nom}" ?`, { variant: 'danger' })) {
      const updated = banques.filter((b) => b.id !== id)
      persistBanques(updated)
      toast.info(`Banque "${nom}" supprimée`)
    }
  }

  const handleStartEdit = (b: BanqueRecord) => {
    setEditingBanque({ ...b })
  }

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingBanque) return

    const cleanNom = editingBanque.nom.trim()
    const cleanCompte = (editingBanque.codeCompte || editingBanque.code || '').trim()
    const cleanRib = (editingBanque.rib || '').trim()
    if (!cleanNom) {
      toast.error('Veuillez renseigner le nom de la banque')
      return
    }

    const updated = banques.map((b) => {
      if (b.id === editingBanque.id) {
        return {
          ...editingBanque,
          code: editingBanque.code || cleanCompte,
          nom: cleanNom,
          codeCompte: cleanCompte,
          rib: cleanRib,
          soldeInitial: Number(editingBanque.soldeInitial) || 0,
        }
      }
      return b
    })

    persistBanques(updated)
    setEditingBanque(null)
    toast.success(`Compte "${cleanNom}" mis à jour !`)
  }

  const handleAddBanque = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanNom = newNom.trim()
    const cleanCompte = newCodeCompte.trim() || `5141B${banques.length + 10}`

    if (!cleanNom) {
      toast.error('Veuillez renseigner le nom de la banque')
      return
    }

    const newRow: BanqueRecord = {
      id: `b-${Date.now()}`,
      code: cleanCompte,
      codeCompte: cleanCompte,
      nom: cleanNom,
      rib: newRib.trim(),
      soldeInitial: parseFloat(newSolde) || 0,
      active: true,
    }

    const updated = [newRow, ...banques]
    persistBanques(updated)
    setNewNom('')
    setNewCodeCompte('')
    setNewRib('')
    setNewSolde('0')
    setShowAddForm(false)
    toast.success(`Banque "${cleanNom}" créée avec succès !`)
  }

  const filtered = useMemo(() => {
    return banques.filter((b) => {
      if (!search) return true
      const q = search.toLowerCase()
      const codeCompte = (b.codeCompte || b.code || '').toLowerCase()
      const rib = b.rib || ''
      return b.nom.toLowerCase().includes(q) || codeCompte.includes(q) || rib.includes(q)
    })
  }, [banques, search])

  const totalSolde = useMemo(() => {
    return banques.reduce((acc, b) => acc + (b.active ? (b.soldeInitial || 0) : 0), 0)
  }, [banques])

  return (
    <div dir="ltr" className="min-h-full bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 p-3 sm:p-5 flex flex-col font-sans space-y-4">
      {/* Header Bar */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-xs">
            <Landmark className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Gestion des Banques &amp; Comptes
              </h1>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                SALGES TRESORERIE
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Comptes bancaires, RIB et soldes des établissements bancaires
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
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-lg bg-sky-600 hover:bg-sky-700 text-white shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nouveau Compte Bancaire</span>
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
            <Building className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-slate-500">Banques Actives</div>
            <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">
              {banques.filter((b) => b.active).length} / {banques.length}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <Landmark className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-slate-500">Total Solde Bancaire</div>
            <div className="text-lg font-bold font-mono text-sky-600 dark:text-sky-400">
              {formatAmount(totalSolde)} DH
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <CreditCard className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs text-slate-500">RIB Enregistrés</div>
            <div className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400">
              {banques.filter((b) => b.rib).length}
            </div>
          </div>
        </div>
      </div>

      {/* Add Banque Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddBanque}
          className="bg-white dark:bg-slate-800 rounded-xl border border-sky-200 dark:border-sky-900/60 p-4 shadow-sm animate-in fade-in duration-150 space-y-3"
        >
          <div className="flex items-center justify-between border-b pb-2 border-slate-100 dark:border-slate-700">
            <h3 className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              Ajouter un Compte Bancaire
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
                Numéro Compte (5141...)
              </label>
              <input
                type="text"
                placeholder="Ex: 5141B05"
                value={newCodeCompte}
                onChange={(e) => setNewCodeCompte(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono font-semibold outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Nom de la Banque *
              </label>
              <input
                type="text"
                required
                placeholder="Ex: SOCIETE GENERALE MAROC..."
                value={newNom}
                onChange={(e) => setNewNom(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Relevé d&apos;Identité Bancaire (RIB - 24 chiffres)
              </label>
              <input
                type="text"
                placeholder="000 000 0000000000000000 00"
                value={newRib}
                onChange={(e) => setNewRib(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-mono outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="flex items-center gap-3">
              <div className="flex-1">
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Solde Initial (DH)
                </label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={newSolde}
                  onChange={(e) => setNewSolde(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold font-mono outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-sky-600 hover:bg-sky-700 text-white shadow-xs transition-colors shrink-0 mb-0.5"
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
              placeholder="Rechercher par compte, banque ou RIB..."
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <span className="text-xs text-slate-500 font-medium">
            {filtered.length} banque(s) configurée(s)
          </span>
        </div>

        <div className="overflow-x-auto flex-1">
          <table className="w-full border-collapse text-xs text-left">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold border-b border-slate-200 dark:border-slate-700 sticky top-0">
              <tr>
                <th className="py-2 px-3 w-10 text-center">#</th>
                <th className="py-2 px-3 w-32 font-mono">Compte</th>
                <th className="py-2 px-3">Établissement Bancaire</th>
                <th className="py-2 px-3 font-mono">RIB</th>
                <th className="py-2 px-3 text-right w-36">Solde Initial</th>
                <th className="py-2 px-3 text-center w-28">Statut</th>
                <th className="py-2 px-3 text-center w-28">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.map((b, idx) => (
                <tr
                  key={b.id}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <td className="py-2.5 px-3 text-center font-mono text-slate-400 text-[11px]">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-3 font-mono font-bold text-sky-700 dark:text-sky-400">
                    {b.codeCompte}
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                    {b.nom}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400 text-[11px]">
                    {b.rib || '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-800 dark:text-slate-200">
                    {formatAmount(b.soldeInitial)} DH
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(b.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                        b.active
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200'
                      }`}
                    >
                      {b.active ? 'Active' : 'Inactif'}
                    </button>
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(b)}
                        title="Modifier ce compte bancaire"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 dark:text-sky-300 dark:bg-sky-950/60 dark:hover:bg-sky-900 border border-sky-200 dark:border-sky-800 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                        <span>Modifier</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(b.id, b.nom)}
                        title="Supprimer le compte bancaire"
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
                    Aucun compte bancaire trouvé.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Edit Banque Modal */}
      {editingBanque && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-850">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Modifier le Compte Bancaire</h3>
                  <p className="text-[11px] text-slate-500 font-mono">{editingBanque.nom}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingBanque(null)}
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
                    value={editingBanque.codeCompte}
                    onChange={(e) => setEditingBanque({ ...editingBanque, codeCompte: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold font-mono outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Solde Déclaré (DH)
                  </label>
                  <input
                    type="number"
                    value={editingBanque.soldeInitial}
                    onChange={(e) => setEditingBanque({ ...editingBanque, soldeInitial: Number(e.target.value) || 0 })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold font-mono outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Établissement Bancaire *
                </label>
                <input
                  type="text"
                  required
                  value={editingBanque.nom}
                  onChange={(e) => setEditingBanque({ ...editingBanque, nom: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Relevé d'Identité Bancaire (RIB - 24 Chiffres)
                </label>
                <input
                  type="text"
                  value={editingBanque.rib}
                  onChange={(e) => setEditingBanque({ ...editingBanque, rib: e.target.value })}
                  placeholder="007 580 0001234567890123 45"
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold font-mono outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-700">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingBanque.active}
                    onChange={(e) => setEditingBanque({ ...editingBanque, active: e.target.checked })}
                    className="rounded text-sky-600 focus:ring-sky-500 h-4 w-4"
                  />
                  <span>Compte Bancaire Actif</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setEditingBanque(null)}
                  className="px-3.5 py-1.5 text-xs font-bold rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold rounded-lg bg-sky-600 hover:bg-sky-700 text-white shadow-xs transition-colors"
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

