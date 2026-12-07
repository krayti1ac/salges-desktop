'use client'

import React, { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { salgesConfirm } from '@/lib/ui-dialogs'
import * as XLSX from 'xlsx'
import { FileSpreadsheet, Users, FileText, Printer, Search, X } from 'lucide-react'
import ModeSaisieListeToggle from '@/components/admin/ModeSaisieListeToggle'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { getSuppliers, saveSupplier, deleteSupplier, type Supplier } from '@/lib/actions/suppliers'
import {
  DEFAULT_SUPPLIERS,
  markClientSuppliersHydrated,
  normalizeSupplierRecord,
  saveSuppliersListAsync,
} from '@/lib/user-suppliers'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'
import { formatPhone } from '@/lib/utils'

export default function FournisseursPage() {
  const router = useRouter()
  const [fournisseurs, setFournisseurs] = useState<Supplier[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  // Form State
  const [code, setCode] = useState('')
  const [nom, setNom] = useState('')
  const [tel, setTel] = useState('')
  const [email, setEmail] = useState('')
  const [adresse, setAdresse] = useState('')
  const [ice, setIce] = useState('')
  const [isComptant, setIsComptant] = useState(false)
  const [situationModalOpen, setSituationModalOpen] = useState(false)
  const [showListView, setShowListView] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const filteredFournisseurs = fournisseurs.filter((f) => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return true
    return (
      String(f.code || '').toLowerCase().includes(q) ||
      String(f.nom || f.name || '').toLowerCase().includes(q) ||
      String(f.phone || '').toLowerCase().includes(q) ||
      String(f.address || '').toLowerCase().includes(q) ||
      String(f.ice || '').toLowerCase().includes(q)
    )
  })

  const selectedSupplier = fournisseurs.find((f) => f.id === selectedId) || fournisseurs[0]

  const syncUnifiedSupplierState = (rows: Supplier[], persistRemote = false) => {
    const normalized = rows.map((r, idx) => normalizeSupplierRecord(r, idx))
    markClientSuppliersHydrated()
    if (typeof window !== 'undefined') {
      safeLocalStorageSetItem('salges_fournisseurs', JSON.stringify(normalized))
      window.dispatchEvent(new CustomEvent('salges_fournisseurs_updated', { detail: normalized }))
      window.dispatchEvent(new CustomEvent('salges_suppliers_updated', { detail: normalized }))
      window.dispatchEvent(new Event('storage'))
    }
    if (persistRemote) {
      void saveSuppliersListAsync(normalized)
    }
    return normalized
  }

  const handleExportExcel = () => {
    const rows = fournisseurs.map((f) => ({
      Code: f.code || '',
      Nom: f.nom || f.name,
      Telephone: f.phone || '',
      Adresse: f.address || '',
      Email: f.email || '',
      ICE: f.ice || '',
      Comptant: f.is_cash ? 'Oui' : 'Non',
      SoldeDH: f.balance || 0,
    }))
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Fournisseurs')
    XLSX.writeFile(wb, `fournisseurs_${new Date().toISOString().slice(0, 10)}.xlsx`)
    toast.success(`${rows.length} fournisseurs exportés vers Excel !`)
  }

  const handleSelectRow = (row: Supplier) => {
    setSelectedId(row.id)
    setCode(row.code || '')
    setNom(row.nom || row.name || '')
    setTel(row.phone || '')
    setEmail(row.email || '')
    setAdresse(row.address || '')
    setIce(row.ice || '')
    setIsComptant(!!row.is_cash)
  }

  const loadData = async () => {
    setLoading(true)
    let hasLocal = false
    let localData: Supplier[] = []

    // 1. Immediate read from unified localStorage table if present
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('salges_fournisseurs')
        if (stored !== null) {
          const parsed = JSON.parse(stored)
          if (Array.isArray(parsed)) {
            hasLocal = true
            localData = parsed.map((item, idx) => normalizeSupplierRecord(item, idx))
            setFournisseurs(localData)
            if (!selectedId && localData.length > 0) handleSelectRow(localData[0])
          }
        }
      } catch {}
    }

    // 2. Fetch from unified shared-suppliers / Supabase source
    try {
      const data = await getSuppliers()
      if (Array.isArray(data)) {
        const synced = syncUnifiedSupplierState(data, false)
        setFournisseurs(synced)
        if (!selectedId && synced.length > 0) handleSelectRow(synced[0])
      } else if (!hasLocal) {
        const fallback = syncUnifiedSupplierState(DEFAULT_SUPPLIERS, false)
        setFournisseurs(fallback)
        if (!selectedId && fallback.length > 0) handleSelectRow(fallback[0])
      }
    } catch {
      if (!hasLocal) {
        const fallback = syncUnifiedSupplierState(DEFAULT_SUPPLIERS, false)
        setFournisseurs(fallback)
        if (!selectedId && fallback.length > 0) handleSelectRow(fallback[0])
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const handleNouveau = () => {
    setShowListView(false)
    setSelectedId(null)
    setCode('')
    setNom('')
    setTel('')
    setEmail('')
    setAdresse('')
    setIce('')
    setIsComptant(false)
  }

  const handleAjouter = async () => {
    if (!nom.trim()) {
      toast.error('Veuillez saisir le nom du fournisseur')
      return
    }
    setLoading(true)

    const trimmedName = nom.trim()
    const tempId = `sup-${Date.now()}`
    const newRecord = normalizeSupplierRecord({
      id: tempId,
      code: code?.trim() || '',
      name: trimmedName,
      nom: trimmedName,
      phone: tel?.trim() || '',
      address: adresse?.trim() || '',
      email: email?.trim() || '',
      ice: ice?.trim() || '',
      is_cash: isComptant,
      active: true,
      isAchat: true,
      balance: 0,
      created_at: new Date().toISOString(),
    })

    const nextLocal = syncUnifiedSupplierState(
      [...fournisseurs.filter((f) => f.name.toLowerCase() !== trimmedName.toLowerCase()), newRecord],
      false
    )
    setFournisseurs(nextLocal)
    setSelectedId(newRecord.id)

    try {
      const res = await saveSupplier({
        id: tempId,
        code,
        name: trimmedName,
        nom: trimmedName,
        phone: tel,
        address: adresse,
        email,
        ice,
        is_cash: isComptant,
        active: true,
        isAchat: true,
      })
      const persisted = res?.data ? normalizeSupplierRecord(res.data) : newRecord
      const synced = syncUnifiedSupplierState(
        nextLocal.map((item) => (item.id === newRecord.id ? persisted : item)),
        true
      )
      setFournisseurs(synced)
      setSelectedId(persisted.id)
    } catch (err) {
      console.warn('Server saveSupplier error, preserved locally:', err)
      syncUnifiedSupplierState(nextLocal, true)
    }

    setLoading(false)
    toast.success(`Fournisseur "${trimmedName}" enregistré avec succès !`)
  }

  const handleModifier = async () => {
    if (!selectedId) {
      toast.error('Sélectionnez un fournisseur à modifier')
      return
    }
    if (!nom.trim()) {
      toast.error('Le nom du fournisseur ne peut pas être vide')
      return
    }
    setLoading(true)

    const trimmedName = nom.trim()
    const updatedRecord = {
      code: code?.trim() || '',
      name: trimmedName,
      nom: trimmedName,
      phone: tel?.trim() || '',
      address: adresse?.trim() || '',
      email: email?.trim() || '',
      ice: ice?.trim() || '',
      is_cash: isComptant,
      active: true,
      isAchat: true,
      updated_at: new Date().toISOString(),
    }

    const nextLocal = syncUnifiedSupplierState(
      fournisseurs.map((f) => (f.id === selectedId ? { ...f, ...updatedRecord } : f)),
      false
    )
    setFournisseurs(nextLocal)

    try {
      await saveSupplier({
        id: selectedId,
        code,
        name: trimmedName,
        nom: trimmedName,
        phone: tel,
        address: adresse,
        email,
        ice,
        is_cash: isComptant,
        active: true,
        isAchat: true,
      })
      syncUnifiedSupplierState(nextLocal, true)
    } catch (err) {
      console.warn('Server update error, preserved locally:', err)
      syncUnifiedSupplierState(nextLocal, true)
    }

    setLoading(false)
    toast.success(`Fournisseur "${trimmedName}" modifié avec succès !`)
  }

  const handleSupprimer = async () => {
    if (!selectedId) {
      toast.error('Sélectionnez un fournisseur à supprimer')
      return
    }
    const target = fournisseurs.find((f) => f.id === selectedId)
    if (!(await salgesConfirm(`Voulez-vous vraiment supprimer le fournisseur "${target?.nom || target?.name || ''}" ?`, { variant: 'danger' }))) return

    setLoading(true)
    const idToDelete = selectedId
    const nextLocal = syncUnifiedSupplierState(
      fournisseurs.filter((f) => f.id !== idToDelete),
      false
    )
    setFournisseurs(nextLocal)
    handleNouveau()

    try {
      await deleteSupplier(idToDelete)
      syncUnifiedSupplierState(nextLocal, true)
    } catch (err) {
      console.warn('Server delete error, removed locally:', err)
      syncUnifiedSupplierState(nextLocal, true)
    }

    setLoading(false)
    toast.success('Fournisseur supprimé avec succès !')
  }

  return (
    <div className="min-h-full bg-[#cbd5e1] p-3 text-xs font-sans select-none flex items-center justify-center">
      {/* Windows Form Shell (Exact Replica of YCOM Windows Form) */}
      <div className="bg-[#edf2f7] border border-[#7ba2c7] shadow-xl rounded-xs overflow-hidden w-full max-w-6xl min-h-[540px] flex flex-col">
        {/* Title Bar */}
        <div data-legacy-window-bar="true" className="bg-gradient-to-r from-[#d2e3f3] to-[#bed7ee] px-3 py-1.5 border-b border-[#9bbbd9] flex items-center justify-between select-none">
          <span className="font-semibold text-slate-800 text-[13px]">Fournisseurs (Gestion & Paramétrage)</span>
          <div className="flex items-center space-x-1">
            <button
              type="button"
              onClick={() => router.push('/admin')}
              className="w-5 h-4 bg-[#e2ecf5] hover:bg-red-500 hover:text-white border border-[#9bbbd9] text-[10px] flex items-center justify-center font-bold"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div className="p-4 space-y-4 flex-1 flex flex-col">
          {/* Top Actions: Ajouter / Modifier / Nouveau / Supprimer / Situation / Excel */}
          <div className="flex flex-wrap justify-center items-center gap-2 pt-1">
            <button
              type="button"
              disabled={loading}
              onClick={handleNouveau}
              className="px-4 h-8 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-700 shadow-xs cursor-pointer active:translate-y-px"
            >
              Nouveau
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={handleAjouter}
              className="px-5 h-8 bg-white hover:bg-sky-50 border border-slate-300 rounded-xs text-xs font-semibold text-[#0284c7] shadow-xs cursor-pointer active:translate-y-px"
            >
              Ajouter
            </button>
            <button
              type="button"
              disabled={loading || !selectedId}
              onClick={handleModifier}
              className="px-5 h-8 bg-white hover:bg-emerald-50 border border-slate-300 rounded-xs text-xs font-semibold text-emerald-700 shadow-xs cursor-pointer active:translate-y-px disabled:opacity-50"
            >
              Modifier
            </button>
            <button
              type="button"
              disabled={loading || !selectedId}
              onClick={handleSupprimer}
              className="px-4 h-8 bg-white hover:bg-rose-50 border border-slate-300 rounded-xs text-xs font-semibold text-rose-700 shadow-xs cursor-pointer active:translate-y-px disabled:opacity-50"
            >
              Supprimer
            </button>
            <button
              type="button"
              onClick={() => setSituationModalOpen(true)}
              className="px-4 h-8 bg-white hover:bg-emerald-50 border border-slate-300 rounded-xs text-xs font-semibold text-emerald-800 shadow-xs cursor-pointer active:translate-y-px flex items-center gap-1.5"
            >
              <Users className="w-3.5 h-3.5 text-emerald-600" />
              <span>Situation Fournisseur</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="px-3 h-8 bg-white hover:bg-slate-50 border border-slate-300 rounded-xs text-xs font-semibold text-slate-700 shadow-xs cursor-pointer active:translate-y-px flex items-center gap-1.5"
              title="Exporter vers Excel"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Excel</span>
            </button>
            <ModeSaisieListeToggle
              isListMode={showListView}
              onToggle={() => setShowListView((v) => !v)}
              saisieLabel="Mode Saisie"
              listLabel="Mode Liste"
              count={filteredFournisseurs.length}
              className="h-8"
            />
          </div>

          {/* Form Fields Box (Mode Saisie uniquement) */}
          {!showListView && (
          <div className="bg-[#f0f4f9] border border-slate-300 p-3 rounded-xs space-y-2">
            <div className="grid grid-cols-12 gap-3 items-center">
              <label className="col-span-2 text-right text-slate-700 font-medium">Code :</label>
              <div className="col-span-4">
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Ex: Cen_Dan"
                  className="w-full h-6 px-2 border border-slate-400 bg-white rounded-xs text-xs focus:outline-none focus:border-[#0284c7]"
                />
              </div>

              <label className="col-span-2 text-right text-slate-700 font-medium">Nom :</label>
              <div className="col-span-4">
                <input
                  type="text"
                  value={nom}
                  onChange={(e) => setNom(e.target.value)}
                  placeholder="Ex: CENTRALE DANONE"
                  className="w-full h-6 px-2 border border-slate-400 bg-white rounded-xs text-xs focus:outline-none focus:border-[#0284c7]"
                />
              </div>
            </div>

            <div className="grid grid-cols-12 gap-3 items-center">
              <label className="col-span-2 text-right text-slate-700 font-medium">Tél :</label>
              <div className="col-span-4">
                <input
                  type="text"
                  value={tel}
                  onChange={(e) => setTel(e.target.value)}
                  placeholder="0654051029"
                  className="w-full h-6 px-2 border border-slate-400 bg-white rounded-xs text-xs focus:outline-none focus:border-[#0284c7]"
                />
              </div>

              <label className="col-span-2 text-right text-slate-700 font-medium">Email :</label>
              <div className="col-span-4">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="contact@danone.ma"
                  className="w-full h-6 px-2 border border-slate-400 bg-white rounded-xs text-xs focus:outline-none focus:border-[#0284c7]"
                />
              </div>
            </div>

            <div className="grid grid-cols-12 gap-3 items-center">
              <label className="col-span-2 text-right text-slate-700 font-medium">Adresse :</label>
              <div className="col-span-4">
                <input
                  type="text"
                  value={adresse}
                  onChange={(e) => setAdresse(e.target.value)}
                  placeholder="Mekness"
                  className="w-full h-6 px-2 border border-slate-400 bg-white rounded-xs text-xs focus:outline-none focus:border-[#0284c7]"
                />
              </div>

              <label className="col-span-2 text-right text-slate-700 font-medium">ICE :</label>
              <div className="col-span-4">
                <input
                  type="text"
                  value={ice}
                  onChange={(e) => setIce(e.target.value)}
                  placeholder="Identifiant Commun de l'Entreprise"
                  className="w-full h-6 px-2 border border-slate-400 bg-white rounded-xs text-xs focus:outline-none focus:border-[#0284c7]"
                />
              </div>
            </div>

            <div className="grid grid-cols-12 gap-3 items-center pt-1">
              <div className="col-span-2"></div>
              <div className="col-span-10 flex items-center gap-4">
                <label className="flex items-center space-x-1.5 cursor-pointer text-slate-700">
                  <input
                    type="checkbox"
                    checked={isComptant}
                    onChange={(e) => setIsComptant(e.target.checked)}
                    className="rounded-xs border-slate-400"
                  />
                  <span>Fournisseur Comptant</span>
                </label>
              </div>
            </div>
          </div>
          )}

          {/* Search Bar & Data Table (Mode Liste uniquement) */}
          {showListView && (
          <div className="flex-1 flex flex-col gap-2 min-h-[260px]">
            <div className="bg-[#f0f4f9] border border-slate-300 px-3 py-2 rounded-xs flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-1 min-w-[240px]">
                <Search className="w-3.5 h-3.5 text-sky-700 shrink-0" />
                <label className="font-semibold text-slate-700 whitespace-nowrap">Recherche :</label>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filtrer par code, nom, téléphone, adresse ou ICE..."
                  className="flex-1 h-6 px-2 border border-slate-400 bg-white rounded-xs text-xs focus:outline-none focus:border-[#0284c7]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-slate-500 hover:text-black cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <span className="text-[11px] font-mono font-semibold text-slate-600">
                {filteredFournisseurs.length} / {fournisseurs.length} fournisseur(s)
              </span>
            </div>

            <div className="flex-1 border border-slate-400 bg-white rounded-xs overflow-auto min-h-[220px]">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead className="bg-[#e4ebf3] sticky top-0 border-b border-slate-300">
                <tr>
                  <th className="p-1.5 border-r border-slate-300 font-semibold text-slate-700 w-20">Code</th>
                  <th className="p-1.5 border-r border-slate-300 font-semibold text-slate-700">Nom Fournisseur</th>
                  <th className="p-1.5 border-r border-slate-300 font-semibold text-slate-700 w-32">Téléphone</th>
                  <th className="p-1.5 border-r border-slate-300 font-semibold text-slate-700">Adresse</th>
                  <th className="p-1.5 border-r border-slate-300 font-semibold text-slate-700 w-36">ICE</th>
                  <th className="p-1.5 border-r border-slate-300 font-semibold text-slate-700 w-28 text-right">Solde (DH)</th>
                </tr>
              </thead>
              <tbody>
                {filteredFournisseurs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center p-6 text-slate-400 italic">
                      {loading ? 'Chargement des fournisseurs...' : 'Aucun fournisseur trouvé.'}
                    </td>
                  </tr>
                ) : (
                  filteredFournisseurs.map((f) => {
                    const isSelected = f.id === selectedId
                    return (
                      <tr
                        key={f.id}
                        onClick={() => {
                          handleSelectRow(f)
                          setShowListView(false)
                        }}
                        className={`cursor-pointer border-b border-slate-200 transition-colors ${
                          isSelected ? 'bg-[#3399ff] text-white' : 'hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <td className="p-1.5 border-r border-slate-200 font-mono">{f.code || '-'}</td>
                        <td className="p-1.5 border-r border-slate-200 font-medium">{f.nom || f.name}</td>
                        <td className="p-1.5 border-r border-slate-200">{formatPhone(f.phone)}</td>
                        <td className="p-1.5 border-r border-slate-200">{f.address || '-'}</td>
                        <td className="p-1.5 border-r border-slate-200 font-mono">{f.ice || '-'}</td>
                        <td className={`p-1.5 border-r border-slate-200 text-right font-mono font-semibold ${
                          isSelected ? 'text-white' : Number(f.balance || 0) > 0 ? 'text-rose-600' : 'text-slate-700'
                        }`}>
                          {Number(f.balance || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
            </div>
          </div>
          )}
        </div>

        {/* Modal: Situation Fournisseur */}
        <Dialog open={situationModalOpen} onOpenChange={setSituationModalOpen}>
          <DialogContent className="max-w-xl bg-[#f0f4f8] border border-[#7ba0bf]">
            <DialogHeader>
              <DialogTitle className="text-sm font-bold text-slate-800 flex items-center justify-between">
                <span>Situation Fournisseur - {selectedSupplier?.nom || selectedSupplier?.name} ({selectedSupplier?.code || 'N/A'})</span>
                <span className="text-xs font-mono font-normal text-slate-500">ICE: {selectedSupplier?.ice || 'N/A'}</span>
              </DialogTitle>
            </DialogHeader>

            <div className="p-3 bg-white border border-slate-300 rounded space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-2 bg-slate-50 p-2.5 rounded border">
                <div>
                  <span className="text-slate-500 text-[11px] block">Solde Dû (Créditeur) :</span>
                  <span className="font-bold text-rose-700 font-mono text-sm">
                    {Number(selectedSupplier?.balance || 0).toFixed(2)} DH
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px] block">Mode Habituel :</span>
                  <span className="font-semibold text-slate-800">
                    {selectedSupplier?.is_cash ? 'Comptant' : 'Crédit 30j (Traite / Chèque)'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px] block">Téléphone :</span>
                  <span className="font-mono text-slate-700">{formatPhone(selectedSupplier?.phone) || 'Non renseigné'}</span>
                </div>
              </div>

              {/* Recent Invoices / Receipts Table */}
              <div className="border rounded overflow-hidden">
                <div className="bg-slate-100 px-2 py-1 font-semibold text-slate-700 border-b">
                  Dernières Réceptions & Factures Fournisseur :
                </div>
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead className="bg-slate-50 border-b">
                    <tr>
                      <th className="p-1.5 font-sans">Date</th>
                      <th className="p-1.5 font-sans">Type Pièce</th>
                      <th className="p-1.5">Réf</th>
                      <th className="p-1.5 text-right">Montant TTC</th>
                      <th className="p-1.5 text-center font-sans">Statut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="p-1.5">18/10/2026</td>
                      <td className="p-1.5 font-sans">Bon de Réception</td>
                      <td className="p-1.5 text-sky-800">BR-2026-4412</td>
                      <td className="p-1.5 text-right font-bold">18,450.00</td>
                      <td className="p-1.5 text-center font-sans">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          Réglé
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td className="p-1.5">25/10/2026</td>
                      <td className="p-1.5 font-sans">Facture Achat</td>
                      <td className="p-1.5 text-sky-800">FACT-99201</td>
                      <td className="p-1.5 text-right font-bold">12,300.00</td>
                      <td className="p-1.5 text-center font-sans">
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                          En cours (Échéance 15/11)
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => {
                    window.print()
                    toast.success(`Situation fournisseur #${selectedSupplier?.nom || selectedSupplier?.name} envoyée à l'impression !`)
                    setSituationModalOpen(false)
                  }}
                  className="px-4 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white font-bold rounded flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimer Relevé</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSituationModalOpen(false)}
                  className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded"
                >
                  Fermer
                </button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}
