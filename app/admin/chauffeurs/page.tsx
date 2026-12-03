'use client'
// app/admin/chauffeurs/page.tsx

import React, { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { salgesConfirm } from '@/lib/ui-dialogs'
import * as XLSX from 'xlsx'
import {
  Truck,
  Plus,
  Search,
  FileSpreadsheet,
  Printer,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  Phone,
  ShieldCheck,
  UserCheck,
  Filter,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  getChauffeursList,
  saveChauffeursListAsync,
  type ChauffeurRecord,
} from '@/lib/user-chauffeurs'

export default function AdminChauffeursPage() {
  const router = useRouter()
  const [chauffeurs, setChauffeurs] = useState<ChauffeurRecord[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [filterType, setFilterType] = useState<string>('all')
  const [filterActive, setFilterActive] = useState<string>('all')
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingChauffeur, setEditingChauffeur] = useState<ChauffeurRecord | null>(null)

  // Form State
  const [formCode, setFormCode] = useState('')
  const [formNom, setFormNom] = useState('')
  const [formTelephone, setFormTelephone] = useState('')
  const [formCin, setFormCin] = useState('')
  const [formType, setFormType] = useState<'usine_livreur' | 'vendeur_tournee' | 'tous'>('usine_livreur')
  const [formActive, setFormActive] = useState(true)
  const [formRemarque, setFormRemarque] = useState('')

  // Load from master list
  const loadChauffeurs = () => {
    const list = getChauffeursList()
    setChauffeurs(list)
  }

  useEffect(() => {
    loadChauffeurs()
    const handleUpdate = () => loadChauffeurs()
    window.addEventListener('salges_chauffeurs_updated', handleUpdate)
    window.addEventListener('salges_vendeurs_updated', handleUpdate)
    window.addEventListener('salges_users_updated', handleUpdate)
    window.addEventListener('storage', handleUpdate)
    return () => {
      window.removeEventListener('salges_chauffeurs_updated', handleUpdate)
      window.removeEventListener('salges_vendeurs_updated', handleUpdate)
      window.removeEventListener('salges_users_updated', handleUpdate)
      window.removeEventListener('storage', handleUpdate)
    }
  }, [])

  // Filtered List
  const filteredChauffeurs = useMemo(() => {
    return chauffeurs.filter((ch) => {
      const matchSearch =
        (ch.nom || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (ch.code || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (ch.telephone || '').includes(searchQuery) ||
        (ch.cin || '').toLowerCase().includes(searchQuery.toLowerCase())

      const matchType =
        filterType === 'all' || ch.type === filterType || ch.type === 'tous'

      const matchActive =
        filterActive === 'all'
          ? true
          : filterActive === 'active'
          ? ch.active
          : !ch.active

      return matchSearch && matchType && matchActive
    })
  }, [chauffeurs, searchQuery, filterType, filterActive])

  // KPIs
  const kpis = useMemo(() => {
    const total = chauffeurs.length
    const usine = chauffeurs.filter((c) => c.type === 'usine_livreur').length
    const tournee = chauffeurs.filter((c) => c.type === 'vendeur_tournee').length
    const active = chauffeurs.filter((c) => c.active).length
    return { total, usine, tournee, active }
  }, [chauffeurs])

  const handleOpenAdd = () => {
    setEditingChauffeur(null)
    setFormCode('')
    setFormNom('')
    setFormTelephone('')
    setFormCin('')
    setFormType('usine_livreur')
    setFormActive(true)
    setFormRemarque('')
    setIsDialogOpen(true)
  }

  const handleOpenEdit = (ch: ChauffeurRecord) => {
    setEditingChauffeur(ch)
    setFormCode(ch.code || '')
    setFormNom(ch.nom)
    setFormTelephone(ch.telephone || '')
    setFormCin(ch.cin || '')
    setFormType(ch.type)
    setFormActive(ch.active)
    setFormRemarque(ch.remarque || '')
    setIsDialogOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formNom.trim()) {
      toast.error('Le nom du vendeur est obligatoire')
      return
    }

    let updatedList: ChauffeurRecord[]
    if (editingChauffeur) {
      updatedList = chauffeurs.map((c) =>
        c.id === editingChauffeur.id
          ? {
              ...c,
              code: formCode.trim() || undefined,
              nom: formNom.trim(),
              displayLabel: formCode.trim() ? `${formCode.trim()}:${formNom.trim()}` : formNom.trim(),
              telephone: formTelephone.trim() || undefined,
              cin: formCin.trim() || undefined,
              type: formType,
              active: formActive,
              remarque: formRemarque.trim() || undefined,
            }
          : c
      )
    } else {
      const newChauffeur: ChauffeurRecord = {
        id: `ch-${Date.now()}`,
        code: formCode.trim() || undefined,
        nom: formNom.trim(),
        displayLabel: formCode.trim() ? `${formCode.trim()}:${formNom.trim()}` : formNom.trim(),
        telephone: formTelephone.trim() || undefined,
        cin: formCin.trim() || undefined,
        type: formType,
        active: formActive,
        remarque: formRemarque.trim() || undefined,
      }
      updatedList = [newChauffeur, ...chauffeurs]
    }

    setChauffeurs(updatedList)
    setIsDialogOpen(false)

    const ok = await saveChauffeursListAsync(updatedList)
    if (ok) {
      toast.success(
        editingChauffeur
          ? 'Vendeur modifié avec succès'
          : 'Nouveau vendeur ajouté avec succès'
      )
    } else {
      toast.error('Erreur lors de la sauvegarde sur le serveur')
    }
  }

  const handleDelete = async (id: string) => {
    const toDelete = chauffeurs.find((c) => c.id === id)
    if (!toDelete) return

    if (!(await salgesConfirm(`Confirmez-vous la suppression du vendeur "${toDelete.nom}" ?`, { variant: 'danger' }))) {
      return
    }

    const updatedList = chauffeurs.filter((c) => c.id !== id)
    setChauffeurs(updatedList)

    const ok = await saveChauffeursListAsync(updatedList)
    if (ok) {
      toast.success('Vendeur supprimé avec succès')
    } else {
      toast.error('Erreur lors de la suppression')
    }
  }

  const handleToggleActive = async (id: string) => {
    const updatedList = chauffeurs.map((c) =>
      c.id === id ? { ...c, active: !c.active } : c
    )
    setChauffeurs(updatedList)
    await saveChauffeursListAsync(updatedList)
    toast.success('Statut du vendeur mis à jour')
  }

  const exportToExcel = () => {
    try {
      const rows = filteredChauffeurs.map((c) => ({
        Code: c.code || '',
        'Nom & Prénom': c.nom,
        Type:
          c.type === 'usine_livreur'
            ? 'Livreur Usine'
            : c.type === 'vendeur_tournee'
            ? 'Vendeur Agence'
            : 'Tous',
        Téléphone: c.telephone || '',
        CIN: c.cin || '',
        Statut: c.active ? 'Actif' : 'Inactif',
        Remarque: c.remarque || '',
      }))
      const wb = XLSX.utils.book_new()
      const ws = XLSX.utils.json_to_sheet(rows)
      XLSX.utils.book_append_sheet(wb, ws, 'Vendeurs')
      XLSX.writeFile(wb, `SALGES_Vendeurs_${new Date().toISOString().slice(0, 10)}.xlsx`)
      toast.success('Export Excel réalisé avec succès')
    } catch {
      toast.error("Erreur lors de l'export Excel")
    }
  }

  return (
    <div className="min-h-full flex-1 bg-slate-50 dark:bg-slate-950 p-4 sm:p-6 space-y-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 transition cursor-pointer"
            title="Retour"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="p-2.5 bg-blue-100 dark:bg-blue-900/50 rounded-xl text-blue-700 dark:text-blue-300">
            <Truck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                Gestion des Vendeurs (Table Utilisateur)
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-200 text-xs font-bold font-mono">
                Table Utilisateur
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Source unique des vendeurs et livreurs agence (Alimentée directement depuis la table utilisateur)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportToExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-xs transition cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Exporter Excel</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs shadow-xs transition cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimer</span>
          </button>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nouveau Vendeur</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-xs text-slate-500 font-semibold">Total Vendeurs</span>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            {kpis.total}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-emerald-200 dark:border-emerald-800/40 shadow-xs">
          <span className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1">
            <Truck className="w-3.5 h-3.5" />
            Livreurs Usine Danone
          </span>
          <div className="text-2xl font-black text-emerald-800 dark:text-emerald-300 mt-1">
            {kpis.usine}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-indigo-200 dark:border-indigo-800/40 shadow-xs">
          <span className="text-xs text-indigo-700 dark:text-indigo-400 font-semibold flex items-center gap-1">
            <UserCheck className="w-3.5 h-3.5" />
            Vendeurs Agence
          </span>
          <div className="text-2xl font-black text-indigo-800 dark:text-indigo-300 mt-1">
            {kpis.tournee}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-blue-200 dark:border-blue-800/40 shadow-xs">
          <span className="text-xs text-blue-700 dark:text-blue-400 font-semibold flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            Vendeurs Actifs
          </span>
          <div className="text-2xl font-black text-blue-800 dark:text-blue-300 mt-1">
            {kpis.active}
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher par nom, code, téléphone, CIN..."
            className="w-full pl-9 pr-4 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
          >
            <option value="all">Tous les types</option>
            <option value="usine_livreur">Livreurs Usine</option>
            <option value="vendeur_tournee">Vendeurs Agence</option>
          </select>

          <select
            value={filterActive}
            onChange={(e) => setFilterActive(e.target.value)}
            className="px-3 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
          >
            <option value="all">Tous les statuts</option>
            <option value="active">Actifs seulement</option>
            <option value="inactive">Inactifs</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700 text-[11px] uppercase tracking-wider">
                <th className="py-3 px-4 w-20">Code</th>
                <th className="py-3 px-4">Nom & Prénom</th>
                <th className="py-3 px-4">Type / Mission</th>
                <th className="py-3 px-4">Téléphone</th>
                <th className="py-3 px-4">CIN</th>
                <th className="py-3 px-4">Remarque</th>
                <th className="py-3 px-4 text-center w-28">Statut</th>
                <th className="py-3 px-4 text-right w-24">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredChauffeurs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    Aucun vendeur trouvé
                  </td>
                </tr>
              ) : (
                filteredChauffeurs.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono font-bold text-slate-600 dark:text-slate-400">
                      {c.code || '-'}
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">
                      {c.nom}
                    </td>
                    <td className="py-3 px-4">
                      {c.type === 'usine_livreur' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200">
                          <Truck className="w-3 h-3" />
                          Livreur Usine
                        </span>
                      ) : c.type === 'vendeur_tournee' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 dark:bg-indigo-900/40 text-indigo-800 dark:text-indigo-200">
                          <UserCheck className="w-3 h-3" />
                          Vendeur Agence
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                          Tous
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                      {c.telephone ? (
                        <span className="flex items-center gap-1">
                          <Phone className="w-3 h-3 text-slate-400" />
                          {c.telephone}
                        </span>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400">
                      {c.cin || '-'}
                    </td>
                    <td className="py-3 px-4 text-slate-500 text-[11px] truncate max-w-xs">
                      {c.remarque || '-'}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(c.id)}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer transition ${
                          c.active
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                        }`}
                      >
                        {c.active ? (
                          <>
                            <CheckCircle2 className="w-3 h-3" />
                            Actif
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3 h-3" />
                            Inactif
                          </>
                        )}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(c)}
                          className="p-1.5 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/30 text-blue-600 transition cursor-pointer"
                          title="Modifier"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c.id)}
                          className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-900/30 text-rose-600 transition cursor-pointer"
                          title="Supprimer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-md bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <Truck className="w-5 h-5 text-blue-600" />
              <span>
                {editingChauffeur ? 'Modifier le Vendeur' : 'Nouveau Vendeur'}
              </span>
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4 pt-2">
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                Nom Complet du Vendeur *
              </label>
              <input
                type="text"
                required
                value={formNom}
                onChange={(e) => setFormNom(e.target.value)}
                placeholder="Ex: NADOR .IHADDADENE"
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-bold"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Code Vendeur
                </label>
                <input
                  type="text"
                  value={formCode}
                  onChange={(e) => setFormCode(e.target.value)}
                  placeholder="Ex: 1000"
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  N° Téléphone
                </label>
                <input
                  type="text"
                  value={formTelephone}
                  onChange={(e) => setFormTelephone(e.target.value)}
                  placeholder="Ex: 0661001122"
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  N° CIN
                </label>
                <input
                  type="text"
                  value={formCin}
                  onChange={(e) => setFormCin(e.target.value)}
                  placeholder="Ex: S123456"
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none uppercase font-mono"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Type / Affectation
                </label>
                <select
                  value={formType}
                  onChange={(e) => setFormType(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none font-semibold"
                >
                  <option value="usine_livreur">Livreur Usine Danone</option>
                  <option value="vendeur_tournee">Vendeur Agence</option>
                  <option value="tous">Tous (Polyvalent)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                Remarques / Ligne
              </label>
              <textarea
                rows={2}
                value={formRemarque}
                onChange={(e) => setFormRemarque(e.target.value)}
                placeholder="Ex: Vendeur Ligne Usine Centrale Danone Meknès"
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 pt-2">
              <input
                type="checkbox"
                id="formActive"
                checked={formActive}
                onChange={(e) => setFormActive(e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded"
              />
              <label
                htmlFor="formActive"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Vendeur Actif (Visible dans les réceptions et commandes)
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsDialogOpen(false)}
                className="px-4 py-2 text-xs font-semibold rounded-xl text-slate-600 hover:bg-slate-100 transition cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-bold rounded-xl bg-blue-600 hover:bg-blue-500 text-white shadow-md transition cursor-pointer"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

