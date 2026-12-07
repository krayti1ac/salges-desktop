'use client'

import AgencyQuickNav from '@/components/admin/AgencyQuickNav'
import ModeSaisieListeToggle from '@/components/admin/ModeSaisieListeToggle'

import React, { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { salgesConfirm } from '@/lib/ui-dialogs'
import {
  Building2,
  Warehouse,
  Truck,
  Plus,
  Trash2,
  Search,
  CheckCircle2,
  XCircle,
  Save,
  Filter,
  ArrowLeft,
  RefreshCw,
  Edit3,
  Pencil,
  X,
  RotateCcw,
  Boxes,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  getAllSystemAgencies,
  DEFAULT_RECEPTION_DEPOTS,
  getAllReceptionDepots,
  addReceptionDepot,
  normalizeAgencyString,
  isChangeDepot,
  getAgenciesTable,
  saveAgenciesTable,
  resolveAgencyRole,
  isAgencyForPurchases,
  getPurchaseAgencies,
  DEFAULT_SYSTEM_AGENCES,
  type AgenceRecord,
  type AgenceRoleType,
} from '@/lib/user-agencies'
import { safeLocalStorageSetItem, safeLocalStorageGetItem } from '@/lib/safe-storage'
import { useLanguage } from '@/lib/context/LanguageContext'

export type { AgenceRecord, AgenceRoleType }

const resolveAgencyType = resolveAgencyRole

export default function AgencesManagementPage() {
  const { isAr } = useLanguage()
  const [agences, setAgences] = useState<AgenceRecord[]>(DEFAULT_SYSTEM_AGENCES)
  const [search, setSearch] = useState('')
  const [filterType, setFilterType] = useState<'all' | 'depot_achats' | 'depot_changes' | 'truck' | 'service' | 'active'>('all')

  // New Agency Form
  const [showAddForm, setShowAddForm] = useState(false)
  const [newNom, setNewNom] = useState('')
  const [newSte, setNewSte] = useState('')
  const [newMinCommande, setNewMinCommande] = useState('0')
  const [newAgencyType, setNewAgencyType] = useState<AgenceRoleType>('camion')
  const [newIsAchat, setNewIsAchat] = useState(false)
  const [newActive, setNewActive] = useState(true)

  // Edit Agency State
  const [editingAgency, setEditingAgency] = useState<AgenceRecord | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    // 1. Initial fast read from localStorage / memory
    const list = getAgenciesTable()
    if (list && list.length > 0) {
      setAgences(list)
    }

    // 2. Fetch authoritative master table from server disk file
    fetch('/api/sync-agencies')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.success && Array.isArray(data.agencies) && data.agencies.length > 0) {
          setAgences(data.agencies)
          safeLocalStorageSetItem('salges_quick_agences', JSON.stringify(data.agencies))
        }
      })
      .catch((err) => {
        console.warn('Could not sync with /api/sync-agencies, using cached agencies:', err)
      })

    // 3. Reactive event listeners
    const handleSync = () => {
      const live = getAgenciesTable()
      setAgences(live)
    }
    window.addEventListener('salges_agences_updated', handleSync)
    window.addEventListener('storage', handleSync)
    return () => {
      window.removeEventListener('salges_agences_updated', handleSync)
      window.removeEventListener('storage', handleSync)
    }
  }, [])

  const persistAgences = async (list: AgenceRecord[]): Promise<boolean> => {
    setIsSaving(true)
    setAgences(list)

    // 1. Safe local storage write (guaranteed not to throw QuotaExceededError)
    if (typeof window !== 'undefined') {
      try {
        safeLocalStorageSetItem('salges_quick_agences', JSON.stringify(list))
      } catch (storageErr) {
        console.warn('SafeStorage fallback active:', storageErr)
      }

      try {
        window.dispatchEvent(new CustomEvent('salges_agences_updated', { detail: { agencies: list, agences: list } }))
        window.dispatchEvent(
          new CustomEvent('salges_depots_updated', {
            detail: { depots: list.filter((a) => a.isAchat || a.isDepot || a.agencyType === 'depot_achats').map((a) => a.nom) },
          })
        )
        window.dispatchEvent(new Event('storage'))
      } catch {}
    }

    // 2. Server API sync (source of truth on disk)
    try {
      const res = await fetch('/api/sync-agencies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agencies: list }),
      })

      if (!res.ok) {
        console.warn('Warning: Server response for /api/sync-agencies was not ok')
      }
      return res.ok
    } catch (err) {
      console.error('Failed to sync agencies with server:', err)
      return false
    } finally {
      setIsSaving(false)
    }
  }

  const handleToggleActive = async (id: string) => {
    const updated = agences.map((ag) =>
      ag.id === id ? { ...ag, active: !ag.active } : ag
    )
    await persistAgences(updated)
    toast.success('Statut agence mis à jour')
  }

  const handleToggleAchat = async (id: string) => {
    const updated = agences.map((ag) => {
      if (ag.id !== id) return ag
      const currentVal = isAgencyForPurchases(ag)
      const nextVal = !currentVal
      return {
        ...ag,
        isAchat: nextVal,
        isDepot: nextVal,
        agencyType: nextVal
          ? ('depot_achats' as AgenceRoleType)
          : ag.agencyType === 'depot_achats'
          ? ('camion' as AgenceRoleType)
          : ag.agencyType,
      }
    })
    await persistAgences(updated)
    const toggled = updated.find((a) => a.id === id)
    if (isAgencyForPurchases(toggled!)) {
      toast.success(
        isAr
          ? `الوكالة "${toggled?.nom}" أصبحت معتمدة للشراء وتظهر الآن في شاشة Achats ✓`
          : `L'agence "${toggled?.nom}" est désormais activée pour les achats (visible dans Achats) ✓`
      )
    } else {
      toast.info(
        isAr
          ? `الوكالة "${toggled?.nom}" تم استبعادها من شاشة Achats`
          : `L'agence "${toggled?.nom}" a été retirée de l'écran Achats`
      )
    }
  }

  const handleStartEdit = (ag: AgenceRecord) => {
    setEditingAgency({
      ...ag,
      isAchat: isAgencyForPurchases(ag),
      agencyType: ag.agencyType || resolveAgencyType(ag),
    })
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingAgency) return

    const cleanNom = editingAgency.nom.trim()
    if (!cleanNom) {
      toast.error('Veuillez renseigner le nom de l’agence')
      return
    }

    const role = editingAgency.agencyType || resolveAgencyType(editingAgency)
    const isAchat = editingAgency.isAchat !== undefined ? editingAgency.isAchat : (role === 'depot_achats' || editingAgency.isDepot === true)

    const updated = agences.map((ag) =>
      ag.id === editingAgency.id
        ? {
            ...editingAgency,
            nom: cleanNom,
            ste: editingAgency.ste.trim() || 'SALGES',
            minCommande: editingAgency.minCommande.trim() || '0',
            agencyType: isAchat ? 'depot_achats' : role,
            isDepot: isAchat,
            isAchat: isAchat,
          }
        : ag
    )

    await persistAgences(updated)
    setEditingAgency(null)
    toast.success(`Agence "${cleanNom}" modifiée et enregistrée avec succès !`)
  }

  const handleDelete = async (id: string, nom: string) => {
    if (await salgesConfirm(`Voulez-vous vraiment supprimer l'agence "${nom}" ?`, { variant: 'danger' })) {
      const updated = agences.filter((ag) => ag.id !== id)
      await persistAgences(updated)
      toast.info(`Agence "${nom}" supprimée`)
    }
  }

  const handleAddAgency = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanNom = newNom.trim()
    if (!cleanNom) {
      toast.error('Veuillez renseigner le nom de l’agence')
      return
    }

    const isAchat = newIsAchat || newAgencyType === 'depot_achats'

    const newRow: AgenceRecord = {
      id: `ag-${Date.now()}`,
      nom: cleanNom,
      ste: newSte.trim() || 'SALGES',
      minCommande: newMinCommande.trim() || '0',
      active: newActive,
      agencyType: isAchat ? 'depot_achats' : newAgencyType,
      isDepot: isAchat,
      isAchat: isAchat,
    }

    const updated = [newRow, ...agences]
    await persistAgences(updated)
    setNewNom('')
    setNewSte('')
    setNewMinCommande('0')
    setNewAgencyType('camion')
    setNewIsAchat(false)
    setShowAddForm(false)
    toast.success(`Agence "${cleanNom}" créée avec succès !`)
  }

  const filtered = useMemo(() => {
    return agences.filter((ag) => {
      if (search) {
        const q = search.toLowerCase()
        const matches = ag.nom.toLowerCase().includes(q) || ag.ste.toLowerCase().includes(q)
        if (!matches) return false
      }
      const role = resolveAgencyType(ag)
      if (filterType === 'depot_achats') return isAgencyForPurchases(ag)
      if (filterType === 'depot_changes') return role === 'depot_changes'
      if (filterType === 'truck') return role === 'camion'
      if (filterType === 'service') return role === 'service'
      if (filterType === 'active') return ag.active
      return true
    })
  }, [agences, search, filterType])

  const stats = useMemo(() => {
    const total = agences.length
    const depotsAchats = agences.filter((a) => isAgencyForPurchases(a)).length
    const depotsChanges = agences.filter((a) => resolveAgencyType(a) === 'depot_changes').length
    const trucks = agences.filter((a) => resolveAgencyType(a) === 'camion').length
    const services = agences.filter((a) => resolveAgencyType(a) === 'service').length
    const active = agences.filter((a) => a.active).length
    return { total, depotsAchats, depotsChanges, trucks, services, active }
  }, [agences])

  return (
    <div dir="ltr" className="min-h-full bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 p-3 sm:p-5 flex flex-col font-sans space-y-4">
      {/* Header Bar */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Gestion des Agences &amp; Dépôts
              </h1>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                SALGES DESKTOP
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Référentiel des dépôts de réception (Achats), quai de changes (Avaries) et agences camions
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
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nouvelle Agence / Dépôt</span>
          </button>
        </div>
      </div>

      <AgencyQuickNav active="list" />

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
            <Building2 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Total Agences</div>
            <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">{stats.total}</div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <Warehouse className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Dépôts Achats</div>
            <div className="text-lg font-bold font-mono text-indigo-600 dark:text-indigo-400">{stats.depotsAchats}</div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <RotateCcw className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Dépôt Périmés / Changes</div>
            <div className="text-lg font-bold font-mono text-amber-600 dark:text-amber-400">{stats.depotsChanges}</div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Truck className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Agences Camions</div>
            <div className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400">{stats.trucks}</div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Actives</div>
            <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">{stats.active}</div>
          </div>
        </div>
      </div>

      {/* Add Agency Collapsible Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddAgency}
          className="bg-white dark:bg-slate-800 rounded-xl border border-indigo-200 dark:border-indigo-900/60 p-4 shadow-sm animate-in fade-in duration-150 space-y-3"
        >
          <div className="flex items-center justify-between border-b pb-2 border-slate-100 dark:border-slate-700">
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              Ajouter une Nouvelle Agence ou Dépôt
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
            >
              ✕ Fermer
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Nom Agence / Code *
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Selouane, NAJAH CHANGE, 045:NOM..."
                value={newNom}
                onChange={(e) => setNewNom(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Société (STE)
              </label>
              <input
                type="text"
                placeholder="SALGES"
                value={newSte}
                onChange={(e) => setNewSte(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Min. Commande (DH)
              </label>
              <input
                type="number"
                placeholder="0"
                value={newMinCommande}
                onChange={(e) => setNewMinCommande(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold font-mono outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Vocation / Type de l'Agence
              </label>
              <select
                value={newAgencyType}
                onChange={(e) => {
                  const val = e.target.value as AgenceRoleType
                  setNewAgencyType(val)
                  if (val === 'depot_achats') setNewIsAchat(true)
                }}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="camion">🚚 Agence Camion Vendeur</option>
                <option value="depot_achats">🏬 Dépôt Réception Achats (Usine)</option>
                <option value="depot_changes">♻️ Dépôt Périmés / Changes (Retours Fournisseurs)</option>
                <option value="service">🏢 Service Administratif / SAV</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={isSaving}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white shadow-xs transition-colors cursor-pointer"
              >
                <Save className={`w-3.5 h-3.5 ${isSaving ? 'animate-spin' : ''}`} />
                <span>{isSaving ? 'Enregistrement...' : 'Enregistrer'}</span>
              </button>
            </div>
          </div>

          <div className="pt-2.5 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-indigo-700 dark:text-indigo-400 cursor-pointer">
              <input
                type="checkbox"
                checked={newIsAchat}
                onChange={(e) => {
                  setNewIsAchat(e.target.checked)
                  if (e.target.checked) setNewAgencyType('depot_achats')
                }}
                className="rounded text-indigo-600 focus:ring-indigo-500 h-4 w-4"
              />
              <span>
                {isAr
                  ? '🏬 الوكالة مخصصة ومعتمدة للشراء (تظهر مباشرة في القائمة المنسدلة لشاشة Achats)'
                  : '🏬 Agence dédiée et validée pour les Achats (visible dans le menu déroulant Achats)'}
              </span>
            </label>
          </div>
        </form>
      )}

      {/* Main Table Card (Mode Liste uniquement) */}
      {!showAddForm && (
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden flex flex-col flex-1">
        {/* Table Filters & Search */}
        <div className="p-3 bg-slate-50/80 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par nom ou code d'agence..."
              className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 bg-white dark:bg-slate-900 p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
            <button
              type="button"
              onClick={() => setFilterType('all')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                filterType === 'all'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Toutes ({agences.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterType('depot_achats')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                filterType === 'depot_achats'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              🏬 Dépôts Achats ({stats.depotsAchats})
            </button>
            <button
              type="button"
              onClick={() => setFilterType('depot_changes')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                filterType === 'depot_changes'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              ♻️ Périmés &amp; Changes ({stats.depotsChanges})
            </button>
            <button
              type="button"
              onClick={() => setFilterType('truck')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                filterType === 'truck'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              🚚 Camions ({stats.trucks})
            </button>
            <button
              type="button"
              onClick={() => setFilterType('service')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                filterType === 'service'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              🏢 Services ({stats.services})
            </button>
            <button
              type="button"
              onClick={() => setFilterType('active')}
              className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                filterType === 'active'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Actives ({stats.active})
            </button>
          </div>
        </div>

        {/* Agences Table */}
        <div className="overflow-x-auto flex-1">
          <table className="w-full border-collapse text-xs text-left">
            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold border-b border-slate-200 dark:border-slate-700 sticky top-0">
              <tr>
                <th className="py-2 px-3 w-10 text-center">#</th>
                <th className="py-2 px-3">Nom / Code Agence</th>
                <th className="py-2 px-3 text-center w-52">Type &amp; Vocation</th>
                <th className="py-2 px-3 text-center w-28">STE</th>
                <th className="py-2 px-3 text-center w-36">
                  {isAr ? 'مرتبطة بالشراء (Achats)' : 'Liée aux Achats'}
                </th>
                <th className="py-2 px-3 text-right w-32">Min. Commande</th>
                <th className="py-2 px-3 text-center w-24">Statut</th>
                <th className="py-2 px-3 text-center w-28">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filtered.map((ag, idx) => {
                const role = resolveAgencyType(ag)
                return (
                  <tr
                    key={ag.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="py-2 px-3 text-center font-mono text-slate-400 text-[11px]">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-3 font-bold text-slate-900 dark:text-white">
                      <div className="flex flex-col">
                        <span className="font-mono">{ag.nom}</span>
                        {ag.description && (
                          <span className="text-[10px] text-slate-400 font-normal">{ag.description}</span>
                        )}
                      </div>
                    </td>
                    <td className="py-2 px-3 text-center">
                      {role === 'depot_changes' && (
                        <div className="flex flex-col items-center">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 dark:bg-amber-950/70 dark:text-amber-200 border border-amber-300 shadow-2xs">
                            <RotateCcw className="w-3 h-3 text-amber-600" />
                            Dépôt Périmés / Changes
                          </span>
                          <span className="text-[10px] text-amber-700 dark:text-amber-400 font-medium mt-0.5">
                            Quai Retours Fournisseurs
                          </span>
                        </div>
                      )}
                      {role === 'depot_achats' && (
                        <div className="flex flex-col items-center">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 border border-indigo-200">
                            <Warehouse className="w-3 h-3" />
                            Dépôt Achats
                          </span>
                          <span className="text-[10px] text-indigo-500 font-medium mt-0.5">
                            Réception Usine
                          </span>
                        </div>
                      )}
                      {role === 'service' && (
                        <div className="flex flex-col items-center">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-teal-50 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300 border border-teal-200">
                            <Building2 className="w-3 h-3" />
                            Service / SAV
                          </span>
                          <span className="text-[10px] text-teal-600 font-medium mt-0.5">
                            Interne Desktop
                          </span>
                        </div>
                      )}
                      {role === 'camion' && (
                        <div className="flex flex-col items-center">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            <Truck className="w-3 h-3" />
                            Camion / Vendeur
                          </span>
                          <span className="text-[10px] text-slate-400 font-medium mt-0.5">
                            Agence Distribution
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-3 text-center font-mono font-medium text-slate-600 dark:text-slate-400">
                      {ag.ste || 'SALGES'}
                    </td>
                    <td className="py-2 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleToggleAchat(ag.id)}
                        title={
                          isAgencyForPurchases(ag)
                            ? isAr
                              ? 'معتمدة لاستقبال المشتريات (تظهر في شاشة Achats)'
                              : "Activée pour les réceptions d'achats (visible dans Achats)"
                            : isAr
                              ? 'غير معتمدة للشراء (لا تظهر في شاشة Achats)'
                              : 'Non activée pour les achats (masquée dans Achats)'
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-all ${
                          isAgencyForPurchases(ag)
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200'
                            : 'bg-slate-100 text-slate-500 border border-slate-200 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        <Warehouse className="w-3.5 h-3.5" />
                        <span>
                          {isAgencyForPurchases(ag)
                            ? isAr
                              ? 'Achats (معتمدة) ✓'
                              : 'Achats (Activée) ✓'
                            : isAr
                              ? 'غير مرتبطة'
                              : 'Non liée'}
                        </span>
                      </button>
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {ag.minCommande || '0'} DH
                    </td>
                    <td className="py-2 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(ag.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                          ag.active
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200'
                        }`}
                      >
                        {ag.active ? (
                          <>
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>Activé</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3 h-3 text-rose-600" />
                            <span>Désactivé</span>
                          </>
                        )}
                      </button>
                    </td>
                    <td className="py-2 px-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleStartEdit(ag)}
                          title="Modifier cette agence"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 dark:text-indigo-300 dark:bg-indigo-950/60 dark:hover:bg-indigo-900 border border-indigo-200 dark:border-indigo-800 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
                          <span>Modifier</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(ag.id, ag.nom)}
                          title="Supprimer l'agence"
                          className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="text-center py-10 text-slate-400 italic">
                    Aucune agence trouvée pour les critères de recherche.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* Edit Agency Modal */}
      {editingAgency && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-700 max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-850">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Modifier l'Agence / Dépôt</h3>
                  <p className="text-[11px] text-slate-500 font-mono">{editingAgency.nom}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingAgency(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-4 space-y-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Nom Agence / Code *
                </label>
                <input
                  type="text"
                  required
                  value={editingAgency.nom}
                  onChange={(e) => setEditingAgency({ ...editingAgency, nom: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Société (STE)
                  </label>
                  <input
                    type="text"
                    value={editingAgency.ste}
                    onChange={(e) => setEditingAgency({ ...editingAgency, ste: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Min. Commande (DH)
                  </label>
                  <input
                    type="number"
                    value={editingAgency.minCommande}
                    onChange={(e) => setEditingAgency({ ...editingAgency, minCommande: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold font-mono outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Vocation / Type de l'Agence
                </label>
                <select
                  value={editingAgency.agencyType || resolveAgencyType(editingAgency)}
                  onChange={(e) => {
                    const newType = e.target.value as AgenceRoleType
                    setEditingAgency({
                      ...editingAgency,
                      agencyType: newType,
                      isDepot: newType === 'depot_achats',
                      isAchat: newType === 'depot_achats' ? true : editingAgency.isAchat,
                    })
                  }}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="camion">🚚 Agence Camion Vendeur (Vente &amp; Distribution)</option>
                  <option value="depot_achats">🏬 Dépôt Réception Achats (Entrepôt Central / Usine)</option>
                  <option value="depot_changes">♻️ Dépôt Périmés / Changes (Réception Avaries &amp; Retours Fournisseurs)</option>
                  <option value="service">🏢 Service Administratif / SAV (DAF, MDF...)</option>
                </select>
                <p className="text-[10px] text-slate-500 mt-1">
                  {(editingAgency.agencyType || resolveAgencyType(editingAgency)) === 'depot_changes' && (
                    <span className="text-amber-600 dark:text-amber-400 font-semibold">
                      ℹ️ NAJAH CHANGE : Quai de réception des produits périmés collectés auprès des clients pour consolidation et renvoi au fournisseur.
                    </span>
                  )}
                  {(editingAgency.agencyType || resolveAgencyType(editingAgency)) === 'depot_achats' && (
                    <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                      ℹ️ Dépôt de réception des nouveaux achats et marchandises usine (affiché dans la gestion des achats).
                    </span>
                  )}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-700 flex flex-col gap-2">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingAgency.active}
                    onChange={(e) => setEditingAgency({ ...editingAgency, active: e.target.checked })}
                    className="rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                  />
                  <span>Agence Active</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-bold text-indigo-700 dark:text-indigo-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingAgency.isAchat ?? (editingAgency.agencyType === 'depot_achats' || editingAgency.isDepot)}
                    onChange={(e) => setEditingAgency({ ...editingAgency, isAchat: e.target.checked })}
                    className="rounded text-indigo-600 focus:ring-indigo-500 h-4 w-4"
                  />
                  <span>
                    {isAr
                      ? 'مرتبطة بالشراء (Liée aux Achats - تظهر في قائمة شاشة المشتريات)'
                      : "Liée aux Achats (s'affiche dans la liste de l'écran Achats)"}
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setEditingAgency(null)}
                  className="px-3.5 py-1.5 text-xs font-bold rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white shadow-xs transition-colors cursor-pointer"
                >
                  <Save className={`w-3.5 h-3.5 ${isSaving ? 'animate-spin' : ''}`} />
                  <span>{isSaving ? 'Enregistrement...' : 'Enregistrer Modifications'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

