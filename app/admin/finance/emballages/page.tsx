'use client'

import React, { useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { salgesConfirm } from '@/lib/ui-dialogs'
import {
  Boxes,
  Plus,
  Trash2,
  Search,
  CheckCircle2,
  XCircle,
  Save,
  ArrowLeft,
  Package,
  Pencil,
  X,
  Info,
  DollarSign,
  Layers,
  ArrowUpRight,
  ShieldCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatAmount } from '@/lib/utils'
import ModeSaisieListeToggle from '@/components/admin/ModeSaisieListeToggle'
import {
  getEmballagesTable,
  saveEmballagesTable,
  getEmballageAbbreviation,
  getDefaultEmballageAbbreviation,
  computeEmballagePricing,
  getAvailableTvaRates,
  addCustomTvaRate,
  DEFAULT_EMBALLAGES,
  type EmballageRecord,
  type EmballageTvaRegime,
} from '@/lib/user-emballages'

export default function EmballagesManagementPage() {
  const [emballages, setEmballages] = useState<EmballageRecord[]>(DEFAULT_EMBALLAGES)
  const [search, setSearch] = useState('')
  const [filterActiveOnly, setFilterActiveOnly] = useState(false)

  // New Emballage Form State
  const [showAddForm, setShowAddForm] = useState(false)
  const [newCode, setNewCode] = useState('')
  const [newNom, setNewNom] = useState('')
  const [newAbreviation, setNewAbreviation] = useState('')
  const [newPrix, setNewPrix] = useState('')
  const [newPrixAlt, setNewPrixAlt] = useState('')
  const [newSlotIndex, setNewSlotIndex] = useState('1')
  const [newRegimeTva, setNewRegimeTva] = useState<EmballageTvaRegime>('HORS_CHAMP')
  const [newTauxTva, setNewTauxTva] = useState<string>('0')
  const [newDescription, setNewDescription] = useState('')
  const [newActive, setNewActive] = useState(true)
  const [newTypeEmballage, setNewTypeEmballage] = useState<'CONSIGNE' | 'PERDU'>('CONSIGNE')
  const [newInclusCalcul, setNewInclusCalcul] = useState(true)

  // Edit Emballage State
  const [editingEmballage, setEditingEmballage] = useState<EmballageRecord | null>(null)

  // Custom TVA Rates
  const [tvaRatesList, setTvaRatesList] = useState<number[]>([0, 7, 10, 14, 20])
  const [showCustomTvaInputNew, setShowCustomTvaInputNew] = useState(false)
  const [customTvaValNew, setCustomTvaValNew] = useState('')
  const [showCustomTvaInputEdit, setShowCustomTvaInputEdit] = useState(false)
  const [customTvaValEdit, setCustomTvaValEdit] = useState('')

  useEffect(() => {
    setTvaRatesList(getAvailableTvaRates())
  }, [])

  const handleAddNewTvaRate = (val: number, target: 'new' | 'edit') => {
    const updated = addCustomTvaRate(val)
    setTvaRatesList(updated)
    if (target === 'new') {
      setNewTauxTva(String(val))
      setShowCustomTvaInputNew(false)
      setCustomTvaValNew('')
    } else if (editingEmballage) {
      setEditingEmballage({
        ...editingEmballage,
        tauxTva: val,
      })
      setShowCustomTvaInputEdit(false)
      setCustomTvaValEdit('')
    }
    toast.success(`Nouveau taux de TVA ${val}% ajoutÃ© et enregistrÃ© !`)
  }

  useEffect(() => {
    const list = getEmballagesTable()
    setEmballages(list)
  }, [])

  const persistEmballages = (list: EmballageRecord[]) => {
    setEmballages(list)
    saveEmballagesTable(list)
  }

  const handleToggleActive = (id: string) => {
    const updated = emballages.map((e) =>
      e.id === id ? { ...e, active: !e.active } : e
    )
    persistEmballages(updated)
    toast.success('Statut emballage mis Ã  jour')
  }

  const handleDelete = async (id: string, nom: string) => {
    if (await salgesConfirm(`Voulez-vous vraiment supprimer l'emballage "${nom}" ?`, { variant: 'danger' })) {
      const updated = emballages.filter((e) => e.id !== id)
      persistEmballages(updated)
      toast.info(`Emballage "${nom}" supprimÃ©`)
    }
  }

  const handleStartEdit = (emb: EmballageRecord) => {
    setEditingEmballage({ ...emb })
  }

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingEmballage) return

    const cleanNom = editingEmballage.nom.trim()
    const cleanCode = editingEmballage.code.trim()

    if (!cleanNom || !cleanCode) {
      toast.error('Le code et le nom sont requis')
      return
    }

    const isPerdu = editingEmballage.typeEmballage === 'PERDU'
    const resolvedSlot = isPerdu ? 0 : (Number(editingEmballage.slotIndex) || 1)
    const cleanAbreviation =
      String(editingEmballage.abreviation || '').trim() ||
      getDefaultEmballageAbbreviation({
        id: editingEmballage.id,
        slotIndex: resolvedSlot,
        code: cleanCode,
        nom: cleanNom,
      })

    const updated = emballages.map((emb) =>
      emb.id === editingEmballage.id
        ? {
            ...editingEmballage,
            nom: cleanNom,
            abreviation: cleanAbreviation,
            code: cleanCode,
            prix: isPerdu ? 0 : (Number(editingEmballage.prix) || 0),
            prixAlt: isPerdu ? undefined : (editingEmballage.prixAlt ? Number(editingEmballage.prixAlt) : undefined),
            slotIndex: resolvedSlot,
            typeEmballage: editingEmballage.typeEmballage || (isPerdu ? 'PERDU' : 'CONSIGNE'),
            inclusCalcul: isPerdu ? false : (editingEmballage.inclusCalcul !== false),
            regimeTva: editingEmballage.regimeTva || 'HORS_CHAMP',
            tauxTva: editingEmballage.tauxTva != null ? Number(editingEmballage.tauxTva) : 0,
          }
        : emb
    )

    persistEmballages(updated)
    setEditingEmballage(null)
    toast.success(`Emballage "${cleanNom}" (${cleanAbreviation}) modifiÃ© et synchronisÃ© dans tout le systÃ¨me !`)
  }

  const handleAddEmballage = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanNom = newNom.trim()
    const cleanCode = newCode.trim()
    const isPerdu = newTypeEmballage === 'PERDU'
    const parsedPrix = isPerdu ? 0 : (parseFloat(newPrix) || 0)
    const parsedPrixAlt = !isPerdu && newPrixAlt.trim() ? parseFloat(newPrixAlt) : undefined
    const parsedSlot = isPerdu
      ? 0
      : (parseInt(newSlotIndex, 10) || emballages.filter((item) => item.slotIndex > 0).length + 1)
    const cleanAbreviation =
      newAbreviation.trim() ||
      getDefaultEmballageAbbreviation({ slotIndex: parsedSlot, code: cleanCode, nom: cleanNom })

    if (!cleanNom || !cleanCode) {
      toast.error('Le code et la dÃ©signation sont requis')
      return
    }

    const newRow: EmballageRecord = {
      id: `emb-${Date.now()}`,
      code: cleanCode,
      nom: cleanNom,
      abreviation: cleanAbreviation,
      prix: parsedPrix,
      prixAlt: parsedPrixAlt,
      slotIndex: parsedSlot,
      typeEmballage: newTypeEmballage,
      inclusCalcul: !isPerdu && newInclusCalcul,
      regimeTva: newRegimeTva,
      tauxTva: newRegimeTva === 'HORS_CHAMP' ? 0 : parseFloat(newTauxTva) || 0,
      description: newDescription.trim() || undefined,
      active: newActive,
    }

    const updated = [...emballages, newRow].sort(
      (a, b) => (a.slotIndex === 0 ? 999 : a.slotIndex) - (b.slotIndex === 0 ? 999 : b.slotIndex)
    )
    persistEmballages(updated)

    setNewCode('')
    setNewNom('')
    setNewAbreviation('')
    setNewPrix('')
    setNewPrixAlt('')
    setNewSlotIndex('1')
    setNewTypeEmballage('CONSIGNE')
    setNewInclusCalcul(true)
    setNewRegimeTva('HORS_CHAMP')
    setNewTauxTva('0')
    setNewDescription('')
    setShowAddForm(false)
    toast.success(`Emballage "${cleanNom}" (${cleanAbreviation}) ajoutÃ© avec succÃ¨s !`)
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return emballages
      .filter((emb) => {
        if (filterActiveOnly && !emb.active) return false
        if (!q) return true
        return (
          emb.nom.toLowerCase().includes(q) ||
          (emb.abreviation && emb.abreviation.toLowerCase().includes(q)) ||
          emb.code.toLowerCase().includes(q) ||
          (emb.description && emb.description.toLowerCase().includes(q))
        )
      })
      .sort((a, b) => (a.slotIndex === 0 ? 999 : a.slotIndex) - (b.slotIndex === 0 ? 999 : b.slotIndex))
  }, [emballages, search, filterActiveOnly])

  const stats = useMemo(() => {
    const total = emballages.length
    const active = emballages.filter((e) => e.active).length
    const avgPrix =
      active > 0
        ? emballages
            .filter((e) => e.active)
            .reduce((sum, e) => sum + (e.prix || 0), 0) / active
        : 0
    return { total, active, avgPrix }
  }, [emballages])

  return (
    <div dir="ltr" className="min-h-full bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 p-3 sm:p-5 flex flex-col font-sans space-y-4">
      {/* Header Bar */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
            <Boxes className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Gestion des الصناديق و التغليف &amp; Casiers
              </h1>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                SALGES DESKTOP
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              RÃ©fÃ©rentiel des casiers, caisses, palettes et prix de consignation usine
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
            href="/admin/achats"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 transition-colors"
          >
            <span>Ã‰cran Achats</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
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
            <span>Nouveau الصندوق / التغليف</span>
          </button>
        </div>
      </div>

      {/* Fiscal & Accounting Clarification Card */}
      <div className="bg-gradient-to-r from-sky-50 via-indigo-50 to-blue-50 dark:from-slate-800 dark:via-slate-800 dark:to-slate-800 border border-sky-200 dark:border-slate-700 rounded-xl p-3.5 text-xs shadow-2xs flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
        <div className="space-y-1">
          <span className="font-bold text-indigo-900 dark:text-indigo-300">
            RÃ¨gle Fiscale &amp; Comptable â€” Consignation &amp; DÃ©consignation des الصناديق و التغليف :
          </span>
          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
            Les الصناديق و التغليف consignÃ©s constituent une <strong>garantie financiÃ¨re \(caution\)</strong> et sont <strong>non soumis Ã  la TVA \(Hors Champ de TVA / Taux 0%\)</strong>.
            Le prix unitaire de consignation est donc identique en HT et en TTC. Le montant net du الصندوق / التغليف (<em>Consigne âˆ’ DÃ©consigne</em>) s&apos;ajoute <strong>directement au Total TTC</strong> de la facture d&apos;achat sans aucune retenue ni surtaxe TVA.
          </p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <Boxes className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Total Types d&apos;الصناديق و التغليف</div>
            <div className="text-lg font-bold font-mono text-slate-900 dark:text-white">{stats.total}</div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Actifs dans Achats</div>
            <div className="text-lg font-bold font-mono text-emerald-600 dark:text-emerald-400">{stats.active}</div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 shadow-2xs flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <DollarSign className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Prix Moyen de Consignation</div>
            <div className="text-lg font-bold font-mono text-amber-600 dark:text-amber-400">
              {formatAmount(stats.avgPrix)} DH
            </div>
          </div>
        </div>
      </div>

      {/* Add Emballage Form Modal/Collapsible */}
      {showAddForm && (
        <form
          onSubmit={handleAddEmballage}
          className="bg-white dark:bg-slate-800 rounded-xl border border-indigo-200 dark:border-indigo-900/60 p-4 shadow-sm animate-in fade-in duration-150 space-y-3"
        >
          <div className="flex items-center justify-between border-b pb-2 border-slate-100 dark:border-slate-700">
            <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              Ajouter un Nouveau الصندوق / التغليف
            </h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
            >
              âœ• Fermer
            </button>
          </div>

          {/* Type / Nature du الصناديق / التغليف (ConsignÃ© vs Perdu) */}
          <div className="bg-slate-50 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-200 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Nature du الصناديق و التغليف \*
              </label>
              <select
                value={newTypeEmballage}
                onChange={(e) => {
                  const val = e.target.value as 'CONSIGNE' | 'PERDU'
                  setNewTypeEmballage(val)
                  if (val === 'PERDU') {
                    setNewInclusCalcul(false)
                    setNewPrix('0')
                    setNewSlotIndex('0')
                  } else {
                    setNewInclusCalcul(true)
                  }
                }}
                className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 outline-none font-semibold cursor-pointer"
              >
                <option value="CONSIGNE">ðŸ“¦ ConsignÃ© / RÃ©cupÃ©rable (Casier, Palette... Inclus dans Calcul الصناديق و التغليف)</option>
                <option value="PERDU">ðŸ“­ Perdu / Jetable (Pack, Carton... Exclu du Calcul الصناديق و التغليف)</option>
              </select>
            </div>

            <div className="flex items-center pt-4 sm:pt-5">
              <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  disabled={newTypeEmballage === 'PERDU'}
                  checked={newInclusCalcul && newTypeEmballage === 'CONSIGNE'}
                  onChange={(e) => setNewInclusCalcul(e.target.checked)}
                  className="w-4 h-4 rounded text-indigo-600 disabled:opacity-40"
                />
                <span>Inclus dans le calcul automatique (Calculer Emballage)</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Slot Index (1..7) {newTypeEmballage === 'PERDU' ? '(0 = Non consignÃ©)' : '*'}
              </label>
              <input
                type="number"
                min={newTypeEmballage === 'PERDU' ? 0 : 1}
                max="15"
                required
                value={newSlotIndex}
                onChange={(e) => setNewSlotIndex(e.target.value)}
                placeholder="Ex: 8"
                className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 outline-none focus:ring-1 focus:ring-indigo-500 font-mono font-bold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Code الصندوق / التغليف \*
              </label>
              <input
                type="text"
                required
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder="Ex: 400"
                className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 outline-none focus:ring-1 focus:ring-indigo-500 font-mono font-bold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Nom / DÃ©signation *
              </label>
              <input
                type="text"
                required
                value={newNom}
                onChange={(e) => setNewNom(e.target.value)}
                placeholder="Ex: CASIER BOIS 12"
                className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 outline-none focus:ring-1 focus:ring-indigo-500 font-bold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 mb-1">
                AbrÃ©viation (Formulaires &amp; Rapports) *
              </label>
              <input
                type="text"
                maxLength={20}
                value={newAbreviation}
                onChange={(e) => setNewAbreviation(e.target.value)}
                placeholder="Ex: C24, D40, PACK"
                className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-indigo-50/40 dark:bg-slate-900 outline-none focus:ring-1 focus:ring-indigo-500 font-mono font-bold text-indigo-900 dark:text-indigo-200"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Prix Consignation (DH) {newTypeEmballage === 'CONSIGNE' ? '*' : ''}
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required={newTypeEmballage === 'CONSIGNE'}
                disabled={newTypeEmballage === 'PERDU'}
                value={newTypeEmballage === 'PERDU' ? '0' : newPrix}
                onChange={(e) => setNewPrix(e.target.value)}
                placeholder="Ex: 35.00"
                className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 outline-none focus:ring-1 focus:ring-indigo-500 font-mono font-bold disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Prix Alternatif (Optionnel)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                disabled={newTypeEmballage === 'PERDU'}
                value={newTypeEmballage === 'PERDU' ? '' : newPrixAlt}
                onChange={(e) => setNewPrixAlt(e.target.value)}
                placeholder="Ex: 40.00"
                className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 outline-none focus:ring-1 focus:ring-indigo-500 font-mono disabled:opacity-50"
              />
            </div>
          </div>

          {/* RÃ©gime Fiscal & Calcul TVA (TTC / HT / Hors Champ) */}
          <div className="bg-slate-50 dark:bg-slate-900/80 p-3 rounded-xl border border-indigo-100 dark:border-slate-700 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                RÃ©gime Fiscal &amp; Application TVA
              </span>
              <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold">
                {computeEmballagePricing(parseFloat(newPrix) || 0, newRegimeTva, newRegimeTva === 'HORS_CHAMP' ? 0 : parseFloat(newTauxTva) || 0).regimeLabel}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                  Mode de Calcul Prix Consignation
                </label>
                <select
                  value={newRegimeTva}
                  onChange={(e) => {
                    const r = e.target.value as EmballageTvaRegime
                    setNewRegimeTva(r)
                    if (r === 'HORS_CHAMP') setNewTauxTva('0')
                    else if (newTauxTva === '0') setNewTauxTva('20')
                  }}
                  className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 outline-none focus:ring-1 focus:ring-indigo-500 font-semibold cursor-pointer"
                >
                  <option value="HORS_CHAMP">Hors Champ TVA (0% - Cautionnement Standard)</option>
                  <option value="TTC">Prix en TTC (TVA comprise)</option>
                  <option value="HT">Prix en HT (TVA en sus)</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[10px] font-semibold text-slate-500">
                    Taux de TVA (%)
                  </label>
                  {newRegimeTva !== 'HORS_CHAMP' && (
                    <button
                      type="button"
                      onClick={() => setShowCustomTvaInputNew(!showCustomTvaInputNew)}
                      className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 flex items-center gap-0.5 cursor-pointer"
                    >
                      <Plus className="w-2.5 h-2.5" />
                      <span>{showCustomTvaInputNew ? 'Fermer' : '+ Ajouter un taux'}</span>
                    </button>
                  )}
                </div>

                {!showCustomTvaInputNew ? (
                  <select
                    disabled={newRegimeTva === 'HORS_CHAMP'}
                    value={newTauxTva}
                    onChange={(e) => {
                      if (e.target.value === 'CUSTOM') {
                        setShowCustomTvaInputNew(true)
                      } else {
                        setNewTauxTva(e.target.value)
                      }
                    }}
                    className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 outline-none focus:ring-1 focus:ring-indigo-500 font-semibold disabled:bg-slate-100 dark:disabled:bg-slate-900 disabled:opacity-50 cursor-pointer"
                  >
                    {tvaRatesList.map((rate) => (
                      <option key={rate} value={rate}>
                        {rate === 0
                          ? '0% (Cautionnement / ExonÃ©rÃ©)'
                          : rate === 20
                          ? '20% (Taux Normal)'
                          : rate === 14
                          ? '14% (Taux RÃ©duit)'
                          : rate === 10
                          ? '10% (Taux IntermÃ©diaire)'
                          : rate === 7
                          ? '7% (Taux SpÃ©cifique)'
                          : `${rate}% (Taux PersonnalisÃ©)`}
                      </option>
                    ))}
                    <option value="CUSTOM">+ Saisie libre / Autre taux...</option>
                  </select>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <div className="relative flex-1">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="100"
                        autoFocus
                        value={customTvaValNew}
                        onChange={(e) => setCustomTvaValNew(e.target.value)}
                        placeholder="Ex: 8.5"
                        className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-indigo-400 bg-white dark:bg-slate-900 font-bold outline-none"
                      />
                      <span className="absolute right-2 top-1.5 text-xs text-slate-400 font-bold">%</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const v = parseFloat(customTvaValNew)
                        if (!isNaN(v) && v >= 0) handleAddNewTvaRate(v, 'new')
                        else toast.error('Veuillez saisir un taux valide')
                      }}
                      className="px-2.5 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 cursor-pointer shrink-0"
                    >
                      Ajouter
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCustomTvaInputNew(false)}
                      className="p-1.5 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Ù…Ø¹Ø§ÙŠÙ†Ø© Ø§Ù„Ø­Ø³Ø§Ø¨ Ø§Ù„Ø­ÙŠ */}
            {(() => {
              const p = computeEmballagePricing(
                parseFloat(newPrix) || 0,
                newRegimeTva,
                newRegimeTva === 'HORS_CHAMP' ? 0 : parseFloat(newTauxTva) || 0
              )
              return (
                <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-slate-200 dark:border-slate-700/60 font-mono">
                  <span className="text-slate-500">
                    Prix HT : <strong className="text-slate-900 dark:text-slate-100">{formatAmount(p.prixHT)} DH</strong>
                  </span>
                  <span className="text-slate-500">
                    TVA ({newRegimeTva === 'HORS_CHAMP' ? 0 : newTauxTva}%) :{' '}
                    <strong className="text-amber-600">{formatAmount(p.montantTva)} DH</strong>
                  </span>
                  <span className="text-slate-500">
                    Prix TTC Net : <strong className="text-indigo-600 dark:text-indigo-400">{formatAmount(p.prixTTC)} DH</strong>
                  </span>
                </div>
              )
            })()}
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={newActive}
                onChange={(e) => setNewActive(e.target.checked)}
                className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
              />
              <span>Actif et visible dans la saisie des achats</span>
            </label>

            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors cursor-pointer"
            >
              Enregistrer le الصندوق / التغليف
            </button>
          </div>
        </form>
      )}

      {/* Filters & Search Toolbar + Table (Mode Liste uniquement) */}
      {!showAddForm && (
      <>
      {/* Filters & Search Toolbar */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-3 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par code, nom du الصندوق / التغليف..."
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:bg-white dark:focus:bg-slate-800 outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
            <input
              type="checkbox"
              checked={filterActiveOnly}
              onChange={(e) => setFilterActiveOnly(e.target.checked)}
              className="w-3.5 h-3.5 rounded text-indigo-600"
            />
            <span>Actifs uniquement</span>
          </label>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700 text-slate-500 font-semibold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-3 py-2.5 w-12 text-center">Slot</th>
                <th className="px-3 py-2.5 w-24">Code</th>
                <th className="px-3 py-2.5 w-32">AbrÃ©viation</th>
                <th className="px-4 py-2.5">Nom / DÃ©signation الصندوق / التغليف</th>
                <th className="px-4 py-2.5 w-36 text-right">Prix Consignation</th>
                <th className="px-3 py-2.5 w-32 text-center">RÃ¨gle Fiscale</th>
                <th className="px-3 py-2.5 w-24 text-center">Statut</th>
                <th className="px-3 py-2.5 w-28 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
              {filtered.map((emb) => (
                <tr
                  key={emb.id}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-750 transition-colors"
                >
                  <td className="px-3 py-2.5 text-center font-mono font-bold text-slate-500">
                    #{emb.slotIndex}
                  </td>
                  <td className="px-3 py-2.5 font-mono font-bold text-indigo-600 dark:text-indigo-400">
                    {emb.code}
                    {emb.lookupCode && (
                      <span className="text-[10px] text-slate-400 ml-1">({emb.lookupCode})</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      title="AbrÃ©viation affichÃ©e dans tous les formulaires et rapports"
                      className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-indigo-50 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-700"
                    >
                      {getEmballageAbbreviation(emb)}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Package className="w-3.5 h-3.5 text-slate-400" />
                      <span>{emb.nom}</span>
                      {emb.inclusCalcul === false || emb.typeEmballage === 'PERDU' ? (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                          Exclu calcul (Perdu)
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                          ConsignÃ© (Inclus)
                        </span>
                      )}
                    </div>
                    {emb.description && (
                      <div className="text-[10px] text-slate-400 font-normal mt-0.5 truncate max-w-sm">
                        {emb.description}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900 dark:text-white">
                    <span className="text-sm">{formatAmount(emb.prix)}</span>{' '}
                    <span className="text-[10px] text-slate-400 font-normal">DH</span>
                    {emb.prixAlt && (
                      <div className="text-[10px] text-slate-400 font-normal">
                        Alt: {formatAmount(emb.prixAlt)} DH
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    {(() => {
                      const isHorsChamp =
                        (emb.regimeTva || 'HORS_CHAMP') === 'HORS_CHAMP' || (emb.tauxTva || 0) === 0
                      if (isHorsChamp) {
                        return (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
                            Hors TVA (0%)
                          </span>
                        )
                      }
                      if (emb.regimeTva === 'TTC') {
                        return (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800">
                            TTC ({emb.tauxTva}%)
                          </span>
                        )
                      }
                      return (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800">
                          HT + {emb.tauxTva}%
                        </span>
                      )
                    })()}
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(emb.id)}
                      className="cursor-pointer"
                    >
                      {emb.active ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Actif</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400">
                          <XCircle className="w-3.5 h-3.5" />
                          <span>DÃ©sactivÃ©</span>
                        </span>
                      )}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(emb)}
                        title="Modifier le الصندوق / التغليف"
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Modifier</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(emb.id, emb.nom)}
                        title="Supprimer"
                        className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-slate-400 text-xs">
                    Aucun الصندوق / التغليف trouvÃ©.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      </>
      )}

      {/* Edit Modal */}
      {editingEmballage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in duration-100">
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xl max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-slate-100 dark:border-slate-700">
              <div className="flex items-center gap-2">
                <Boxes className="w-5 h-5 text-indigo-600" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Modifier le الصندوق / التغليف : {editingEmballage.nom}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingEmballage(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3">
              {/* Nature du الصناديق / التغليف (ConsignÃ© vs Perdu) */}
              <div className="bg-slate-50 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    Nature du الصناديق و التغليف \*
                  </label>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    editingEmballage.typeEmballage === 'PERDU'
                      ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                      : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                  }`}>
                    {editingEmballage.typeEmballage === 'PERDU' ? 'ðŸ“­ الصناديق / التغليف Perdu (Exclu)' : 'ðŸ“¦ ConsignÃ© (Inclus)'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <select
                      value={editingEmballage.typeEmballage || (editingEmballage.inclusCalcul === false ? 'PERDU' : 'CONSIGNE')}
                      onChange={(e) => {
                        const val = e.target.value as 'CONSIGNE' | 'PERDU'
                        const isP = val === 'PERDU'
                        setEditingEmballage({
                          ...editingEmballage,
                          typeEmballage: val,
                          inclusCalcul: !isP,
                          prix: isP ? 0 : (editingEmballage.prix || 20),
                          slotIndex: isP ? 0 : (editingEmballage.slotIndex || 1),
                        })
                      }}
                      className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 outline-none font-semibold cursor-pointer"
                    >
                      <option value="CONSIGNE">ðŸ“¦ ConsignÃ© / RÃ©cupÃ©rable (Inclus dans Calcul الصناديق و التغليف)</option>
                      <option value="PERDU">ðŸ“­ Perdu / Non consignÃ© (Pack, Carton... Exclu du Calcul)</option>
                    </select>
                  </div>

                  <div className="flex items-center">
                    <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <input
                        type="checkbox"
                        disabled={editingEmballage.typeEmballage === 'PERDU'}
                        checked={editingEmballage.inclusCalcul !== false && editingEmballage.typeEmballage !== 'PERDU'}
                        onChange={(e) => {
                          const checked = e.target.checked
                          setEditingEmballage({
                            ...editingEmballage,
                            inclusCalcul: checked,
                            typeEmballage: checked ? 'CONSIGNE' : 'PERDU',
                            prix: !checked ? 0 : (editingEmballage.prix || 20),
                          })
                        }}
                        className="w-4 h-4 rounded text-indigo-600 disabled:opacity-40"
                      />
                      <span>Inclus dans le calcul automatique (Calculer Emballage)</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Slot Index (1..7) {editingEmballage.typeEmballage === 'PERDU' ? '(0 = Non consignÃ©)' : ''}
                  </label>
                  <input
                    type="number"
                    min={editingEmballage.typeEmballage === 'PERDU' ? 0 : 1}
                    max="15"
                    required
                    value={editingEmballage.slotIndex}
                    onChange={(e) =>
                      setEditingEmballage({
                        ...editingEmballage,
                        slotIndex: parseInt(e.target.value, 10) || 0,
                      })
                    }
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 outline-none focus:ring-1 focus:ring-indigo-500 font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Code الصندوق / التغليف
                  </label>
                  <input
                    type="text"
                    required
                    value={editingEmballage.code}
                    onChange={(e) =>
                      setEditingEmballage({ ...editingEmballage, code: e.target.value })
                    }
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 outline-none focus:ring-1 focus:ring-indigo-500 font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Nom / DÃ©signation
                  </label>
                  <input
                    type="text"
                    required
                    value={editingEmballage.nom}
                    onChange={(e) =>
                      setEditingEmballage({ ...editingEmballage, nom: e.target.value })
                    }
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 outline-none focus:ring-1 focus:ring-indigo-500 font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 mb-1">
                    AbrÃ©viation (Formulaires &amp; Rapports) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={20}
                    value={editingEmballage.abreviation ?? getEmballageAbbreviation(editingEmballage)}
                    onChange={(e) =>
                      setEditingEmballage({ ...editingEmballage, abreviation: e.target.value })
                    }
                    placeholder="Ex: C24, D40, C.PLF..."
                    className="w-full text-xs px-3 py-2 rounded-lg border border-indigo-300 dark:border-indigo-700 bg-indigo-50/40 dark:bg-slate-900 outline-none focus:ring-1 focus:ring-indigo-500 font-mono font-bold text-indigo-900 dark:text-indigo-200"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    Toute modification met Ã  jour immÃ©diatement tous les formulaires, impressions et rapports Excel.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Prix Consignation (DH)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={editingEmballage.prix}
                    onChange={(e) =>
                      setEditingEmballage({
                        ...editingEmballage,
                        prix: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 outline-none focus:ring-1 focus:ring-indigo-500 font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Prix Alternatif (DH)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editingEmballage.prixAlt || ''}
                    onChange={(e) =>
                      setEditingEmballage({
                        ...editingEmballage,
                        prixAlt: e.target.value ? parseFloat(e.target.value) : undefined,
                      })
                    }
                    placeholder="Optionnel (ex: 40)"
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
                  />
                </div>
              </div>

              {/* RÃ©gime Fiscal & Calcul TVA (TTC / HT / Hors Champ) */}
              <div className="bg-slate-50 dark:bg-slate-900/80 p-3 rounded-xl border border-indigo-100 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                    RÃ©gime Fiscal &amp; Application TVA
                  </span>
                  <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold">
                    {computeEmballagePricing(editingEmballage.prix, editingEmballage.regimeTva, editingEmballage.tauxTva).regimeLabel}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                      Mode de Calcul Prix Consignation
                    </label>
                    <select
                      value={editingEmballage.regimeTva || 'HORS_CHAMP'}
                      onChange={(e) => {
                        const r = e.target.value as EmballageTvaRegime
                        setEditingEmballage({
                          ...editingEmballage,
                          regimeTva: r,
                          tauxTva: r === 'HORS_CHAMP' ? 0 : (editingEmballage.tauxTva || 20),
                        })
                      }}
                      className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 outline-none focus:ring-1 focus:ring-indigo-500 font-semibold cursor-pointer"
                    >
                      <option value="HORS_CHAMP">Hors Champ TVA (0% - Cautionnement Standard)</option>
                      <option value="TTC">Prix en TTC (TVA comprise)</option>
                      <option value="HT">Prix en HT (TVA en sus)</option>
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[10px] font-semibold text-slate-500">
                        Taux de TVA (%)
                      </label>
                      {(editingEmballage.regimeTva || 'HORS_CHAMP') !== 'HORS_CHAMP' && (
                        <button
                          type="button"
                          onClick={() => setShowCustomTvaInputEdit(!showCustomTvaInputEdit)}
                          className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 flex items-center gap-0.5 cursor-pointer"
                        >
                          <Plus className="w-2.5 h-2.5" />
                          <span>{showCustomTvaInputEdit ? 'Fermer' : '+ Ajouter un taux'}</span>
                        </button>
                      )}
                    </div>

                    {!showCustomTvaInputEdit ? (
                      <select
                        disabled={(editingEmballage.regimeTva || 'HORS_CHAMP') === 'HORS_CHAMP'}
                        value={editingEmballage.tauxTva ?? 0}
                        onChange={(e) => {
                          if (e.target.value === 'CUSTOM') {
                            setShowCustomTvaInputEdit(true)
                          } else {
                            setEditingEmballage({
                              ...editingEmballage,
                              tauxTva: parseFloat(e.target.value) || 0,
                            })
                          }
                        }}
                        className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 outline-none focus:ring-1 focus:ring-indigo-500 font-semibold disabled:bg-slate-100 dark:disabled:bg-slate-900 disabled:opacity-50 cursor-pointer"
                      >
                        {tvaRatesList.map((rate) => (
                          <option key={rate} value={rate}>
                            {rate === 0
                              ? '0% (Cautionnement / ExonÃ©rÃ©)'
                              : rate === 20
                              ? '20% (Taux Normal)'
                              : rate === 14
                              ? '14% (Taux RÃ©duit)'
                              : rate === 10
                              ? '10% (Taux IntermÃ©diaire)'
                              : rate === 7
                              ? '7% (Taux SpÃ©cifique)'
                              : `${rate}% (Taux PersonnalisÃ©)`}
                          </option>
                        ))}
                        <option value="CUSTOM">+ Saisie libre / Autre taux...</option>
                      </select>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <div className="relative flex-1">
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="100"
                            autoFocus
                            value={customTvaValEdit}
                            onChange={(e) => setCustomTvaValEdit(e.target.value)}
                            placeholder="Ex: 8.5"
                            className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-indigo-400 bg-white dark:bg-slate-900 font-bold outline-none"
                          />
                          <span className="absolute right-2 top-1.5 text-xs text-slate-400 font-bold">%</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const v = parseFloat(customTvaValEdit)
                            if (!isNaN(v) && v >= 0) handleAddNewTvaRate(v, 'edit')
                            else toast.error('Veuillez saisir un taux valide')
                          }}
                          className="px-2.5 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 cursor-pointer shrink-0"
                        >
                          Ajouter
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowCustomTvaInputEdit(false)}
                          className="p-1.5 text-slate-400 hover:text-slate-600"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Ù…Ø¹Ø§ÙŠÙ†Ø© Ø§Ù„Ø­Ø³Ø§Ø¨ Ø§Ù„Ø­ÙŠ */}
                {(() => {
                  const p = computeEmballagePricing(
                    editingEmballage.prix,
                    editingEmballage.regimeTva,
                    editingEmballage.tauxTva
                  )
                  return (
                    <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-slate-200 dark:border-slate-700/60 font-mono">
                      <span className="text-slate-500">
                        Prix HT : <strong className="text-slate-900 dark:text-slate-100">{formatAmount(p.prixHT)} DH</strong>
                      </span>
                      <span className="text-slate-500">
                        TVA ({(editingEmballage.regimeTva || 'HORS_CHAMP') === 'HORS_CHAMP' ? 0 : editingEmballage.tauxTva || 0}%) :{' '}
                        <strong className="text-amber-600">{formatAmount(p.montantTva)} DH</strong>
                      </span>
                      <span className="text-slate-500">
                        Prix TTC Net : <strong className="text-indigo-600 dark:text-indigo-400">{formatAmount(p.prixTTC)} DH</strong>
                      </span>
                    </div>
                  )
                })()}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Description / Remarque
                </label>
                <input
                  type="text"
                  value={editingEmballage.description || ''}
                  onChange={(e) =>
                    setEditingEmballage({ ...editingEmballage, description: e.target.value })
                  }
                  placeholder="Usage ou description..."
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 outline-none"
                />
              </div>

              <div className="pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={editingEmballage.active}
                    onChange={(e) =>
                      setEditingEmballage({
                        ...editingEmballage,
                        active: e.target.checked,
                      })
                    }
                    className="w-4 h-4 rounded text-indigo-600"
                  />
                  <span>Actif et affichÃ© dans l&apos;Ã©cran Achats</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setEditingEmballage(null)}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Enregistrer les modifications</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}































