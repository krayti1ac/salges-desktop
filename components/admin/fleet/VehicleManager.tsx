"use client"

import React, { useState, useEffect, useCallback } from "react"
import { Plus, Trash2, Edit2, Check, X, AlertCircle, Save } from "lucide-react"
import { toast } from "sonner"
import FleetDocumentsAlertsCard from "@/components/admin/fleet/FleetDocumentsAlertsCard"
import {
  FLEET_DOCUMENT_DEFINITIONS,
  type FleetVehicleDocumentsRecord,
} from "@/lib/fleet/fleet-documents-engine"

type Vehicle = FleetVehicleDocumentsRecord & {
  vehicle_type: string
  status: string
  traccar_device_id: string | null
  capacity_casiers: number
  notes?: string | null
}

type VehicleFormState = {
  id: string | null
  matricule: string
  label: string
  vehicle_type: string
  status: string
  capacity_casiers: string
  traccar_device_id: string
  assurance_expiry_date: string
  visite_technique_expiry_date: string
  vignette_expiry_date: string
  agrement_frigo_expiry_date: string
  vidange_next_date: string
  documents_notes: string
}

const EMPTY_FORM: VehicleFormState = {
  id: null,
  matricule: "",
  label: "",
  vehicle_type: "CAMION_FRIGO",
  status: "ACTIVE",
  capacity_casiers: "0",
  traccar_device_id: "",
  assurance_expiry_date: "",
  visite_technique_expiry_date: "",
  vignette_expiry_date: "",
  agrement_frigo_expiry_date: "",
  vidange_next_date: "",
  documents_notes: "",
}

type Props = { isAr: boolean }

export default function VehicleManager({ isAr }: Props) {
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [settings, setSettings] = useState<{
    enabled: boolean
    status: string
    serverUrlHost: string | null
  }>({
    enabled: false,
    status: "disabled",
    serverUrlHost: null,
  })
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<VehicleFormState>(EMPTY_FORM)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [vRes, sRes] = await Promise.all([
        fetch("/api/admin/fleet/vehicles", { cache: "no-store" }),
        fetch("/api/admin/fleet/settings", { cache: "no-store" }),
      ])
      const vJson = await vRes.json()
      const sJson = await sRes.json()
      if (vJson.success) setVehicles(vJson.vehicles)
      if (sJson.success) {
        setSettings({
          enabled: sJson.traccar.configured,
          status: sJson.traccar.status,
          serverUrlHost: sJson.traccar.serverUrlHost,
        })
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const openCreateForm = useCallback(() => {
    setForm(EMPTY_FORM)
    setShowForm(true)
  }, [])

  const openEditForm = useCallback((v: FleetVehicleDocumentsRecord) => {
    const full = v as Vehicle
    setForm({
      id: full.id,
      matricule: full.matricule || "",
      label: full.label || "",
      vehicle_type: full.vehicle_type || "CAMION_FRIGO",
      status: full.status || "ACTIVE",
      capacity_casiers: String(full.capacity_casiers ?? 0),
      traccar_device_id: full.traccar_device_id || "",
      assurance_expiry_date: full.assurance_expiry_date || "",
      visite_technique_expiry_date: full.visite_technique_expiry_date || "",
      vignette_expiry_date: full.vignette_expiry_date || "",
      agrement_frigo_expiry_date: full.agrement_frigo_expiry_date || "",
      vidange_next_date: full.vidange_next_date || "",
      documents_notes: full.documents_notes || "",
    })
    setShowForm(true)
  }, [])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.matricule.trim() || !form.label.trim()) {
      toast.error(
        isAr
          ? "المرجو إدخال الترقيم وتسمية المركبة"
          : "Veuillez saisir le matricule et le libellé du véhicule"
      )
      return
    }

    setSaving(true)
    try {
      const method = form.id ? "PATCH" : "POST"
      const payload = {
        ...(form.id ? { id: form.id } : {}),
        matricule: form.matricule.trim(),
        label: form.label.trim(),
        vehicle_type: form.vehicle_type,
        status: form.status,
        capacity_casiers: Number(form.capacity_casiers) || 0,
        traccar_device_id: form.traccar_device_id.trim(),
        assurance_expiry_date: form.assurance_expiry_date || null,
        visite_technique_expiry_date: form.visite_technique_expiry_date || null,
        vignette_expiry_date: form.vignette_expiry_date || null,
        agrement_frigo_expiry_date: form.agrement_frigo_expiry_date || null,
        vidange_next_date: form.vidange_next_date || null,
        documents_notes: form.documents_notes.trim() || null,
      }

      const res = await fetch("/api/admin/fleet/vehicles", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Erreur sauvegarde véhicule")
      }
      if (json.documentsWarning) {
        toast.warning(
          isAr
            ? "تم حفظ المركبة (أعمدة الوثائق بانتظار تطبيق هجرة SQL)"
            : "Véhicule enregistré (colonnes documents en attente de migration SQL)"
        )
      } else {
        toast.success(
          form.id
            ? isAr
              ? "تم تحديث بيانات ووثائق المركبة"
              : "Véhicule et documents mis à jour"
            : isAr
              ? "تمت إضافة المركبة بنجاح"
              : "Véhicule ajouté avec succès"
        )
      }
      setShowForm(false)
      setForm(EMPTY_FORM)
      await load()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Erreur")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (v: Vehicle) => {
    const ok = window.confirm(
      isAr
        ? `هل تريد حذف المركبة ${v.matricule}؟`
        : `Supprimer le véhicule ${v.matricule} ?`
    )
    if (!ok) return
    try {
      const res = await fetch(`/api/admin/fleet/vehicles?id=${encodeURIComponent(v.id)}`, {
        method: "DELETE",
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Erreur suppression")
      }
      toast.success(isAr ? "تم حذف المركبة" : "Véhicule supprimé")
      await load()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Erreur suppression")
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Fleet Documents Alerts Card */}
      <FleetDocumentsAlertsCard
        vehicles={vehicles}
        isAr={isAr}
        onEditVehicle={openEditForm}
      />

      {/* Traccar Settings Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
        <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-4">
          {isAr ? "إعدادات خادم Traccar" : "Paramètres Traccar"}
        </h3>
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <div
            className={`flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium ${
              settings.enabled
                ? "bg-emerald-100 text-emerald-800"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {settings.enabled ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
            {settings.enabled
              ? isAr
                ? "مفعل"
                : "Activé"
              : isAr
                ? "غير مفعل"
                : "Désactivé"}
          </div>
          {settings.serverUrlHost && (
            <div className="text-sm text-slate-600">
              {isAr ? "الخادم:" : "Serveur:"}{" "}
              <span className="font-mono bg-slate-100 px-1 rounded">
                {settings.serverUrlHost}
              </span>
            </div>
          )}
          <div className="text-sm font-medium text-slate-700">
            {settings.status === "connected"
              ? isAr
                ? "متصل"
                : "Connecté"
              : settings.status === "unavailable"
                ? isAr
                  ? "غير متاح"
                  : "Indisponible"
                : isAr
                  ? "بانتظار البيانات"
                  : "En attente"}
          </div>
        </div>
        {!settings.enabled && (
          <p className="mt-4 text-sm text-amber-700 flex items-center gap-2">
            <AlertCircle className="h-4 w-4" />
            {isAr
              ? "لم يتم ضبط Traccar. النظام يعمل بنمط GPS الميداني فقط (PDA)."
              : "Traccar non configuré. Mode GPS PDA uniquement."}
          </p>
        )}
      </div>

      {/* Add / Edit Vehicle Form (with 5 Document Expiry Dates + Notes) */}
      {showForm && (
        <form
          onSubmit={handleSave}
          dir={isAr ? "rtl" : "ltr"}
          className="rounded-xl border border-sky-200 bg-white p-4 sm:p-5 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h4 className="text-sm sm:text-base font-extrabold text-slate-900">
              {form.id
                ? isAr
                  ? `تعديل المركبة: ${form.matricule}`
                  : `Modifier le véhicule : ${form.matricule}`
                : isAr
                  ? "إضافة مركبة جديدة"
                  : "Ajouter un véhicule"}
            </h4>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-bold text-slate-700">
                {isAr ? "الترقيم *" : "Matricule *"}
              </span>
              <input
                type="text"
                required
                value={form.matricule}
                onChange={(e) => setForm((f) => ({ ...f, matricule: e.target.value }))}
                placeholder="ex: 12345-A-48"
                className="w-full h-9 rounded-lg border border-slate-300 px-2.5 font-mono"
              />
            </label>

            <label className="space-y-1">
              <span className="font-bold text-slate-700">
                {isAr ? "التسمية *" : "Libellé *"}
              </span>
              <input
                type="text"
                required
                value={form.label}
                onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
                placeholder="ex: Camion Frigo Nador 1"
                className="w-full h-9 rounded-lg border border-slate-300 px-2.5"
              />
            </label>

            <label className="space-y-1">
              <span className="font-bold text-slate-700">
                {isAr ? "النوع" : "Type"}
              </span>
              <select
                value={form.vehicle_type}
                onChange={(e) => setForm((f) => ({ ...f, vehicle_type: e.target.value }))}
                className="w-full h-9 rounded-lg border border-slate-300 px-2.5 bg-white"
              >
                <option value="CAMION_FRIGO">CAMION_FRIGO</option>
                <option value="FOURGON">FOURGON</option>
                <option value="MOTO">MOTO</option>
                <option value="AUTRE">AUTRE</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-bold text-slate-700">
                {isAr ? "الحالة" : "Statut"}
              </span>
              <select
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                className="w-full h-9 rounded-lg border border-slate-300 px-2.5 bg-white"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="MAINTENANCE">MAINTENANCE</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-bold text-slate-700">
                {isAr ? "السعة (صندوق)" : "Capacité (casiers)"}
              </span>
              <input
                type="number"
                min={0}
                value={form.capacity_casiers}
                onChange={(e) =>
                  setForm((f) => ({ ...f, capacity_casiers: e.target.value }))
                }
                className="w-full h-9 rounded-lg border border-slate-300 px-2.5 font-mono"
              />
            </label>

            <label className="space-y-1">
              <span className="font-bold text-slate-700">Traccar Device ID</span>
              <input
                type="text"
                value={form.traccar_device_id}
                onChange={(e) =>
                  setForm((f) => ({ ...f, traccar_device_id: e.target.value }))
                }
                className="w-full h-9 rounded-lg border border-slate-300 px-2.5 font-mono"
              />
            </label>
          </div>

          {/* 5 Document Expiry Dates */}
          <div className="pt-2 border-t border-slate-100 space-y-3">
            <div className="text-xs font-extrabold text-slate-800">
              {isAr
                ? "تواريخ انتهاء الوثائق والصيانة الدورية"
                : "Échéances documents administratifs & entretien"}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              {FLEET_DOCUMENT_DEFINITIONS.map((def) => (
                <label key={def.field} className="space-y-1">
                  <span className="font-semibold text-slate-700">
                    {isAr ? def.labelAr : def.labelFr}
                  </span>
                  <input
                    type="date"
                    value={form[def.field]}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, [def.field]: e.target.value }))
                    }
                    className="w-full h-9 rounded-lg border border-slate-300 px-2 font-mono text-xs"
                  />
                </label>
              ))}
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-slate-700">
                {isAr ? "ملاحظات حول الوثائق" : "Notes documents"}
              </span>
              <textarea
                rows={2}
                value={form.documents_notes}
                onChange={(e) =>
                  setForm((f) => ({ ...f, documents_notes: e.target.value }))
                }
                placeholder={
                  isAr
                    ? "رقم بوليصة التأمين، مركز الفحص التقني، ملاحظات الصيانة..."
                    : "N° police d'assurance, centre visite technique, remarques vidange..."
                }
                className="w-full rounded-lg border border-slate-300 p-2 text-xs"
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 cursor-pointer"
            >
              {isAr ? "إلغاء" : "Annuler"}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 px-4 py-1.5 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>
                {saving
                  ? isAr
                    ? "جارٍ الحفظ..."
                    : "Enregistrement..."
                  : isAr
                    ? "حفظ"
                    : "Enregistrer"}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* Vehicles Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-slate-100">
          <h3 className="font-semibold">
            {isAr ? "إدارة المركبات" : "Gestion du parc"}
          </h3>
          <button
            type="button"
            onClick={openCreateForm}
            className="flex items-center gap-2 rounded-md bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
          >
            <Plus className="h-3 w-3" /> {isAr ? "إضافة" : "Ajouter"}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-[600px] w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600 uppercase text-xs">
              <tr>
                <th className="px-4 py-3">{isAr ? "الترقيم" : "Matricule"}</th>
                <th className="px-4 py-3">{isAr ? "التسمية" : "Label"}</th>
                <th className="px-4 py-3">{isAr ? "النوع" : "Type"}</th>
                <th className="px-4 py-3">{isAr ? "الحالة" : "Statut"}</th>
                <th className="px-4 py-3">Traccar</th>
                <th className="px-4 py-3 text-right">{isAr ? "إجراءات" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-slate-400">
                    {isAr ? "جارٍ التحميل…" : "Chargement…"}
                  </td>
                </tr>
              ) : vehicles.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-4 text-center text-slate-400">
                    {isAr ? "لا توجد مركبات مسجلة." : "Aucun véhicule enregistré."}
                  </td>
                </tr>
              ) : (
                vehicles.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-medium">{v.matricule}</td>
                    <td className="px-4 py-3">{v.label}</td>
                    <td className="px-4 py-3">{v.vehicle_type}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          v.status === "ACTIVE"
                            ? "bg-green-100 text-green-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {v.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 font-mono">
                      {v.traccar_device_id || "-"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditForm(v)}
                          title={isAr ? "تعديل" : "Modifier"}
                          className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(v)}
                          title={isAr ? "حذف" : "Supprimer"}
                          className="rounded p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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
    </div>
  )
}
