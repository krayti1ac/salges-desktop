"use client"

import React, { useState, useEffect, useCallback } from "react"
import { Plus, Trash2, Edit2, Check, X, AlertCircle } from "lucide-react"
import { toast } from "sonner"

type Vehicle = {
  id: string
  matricule: string
  label: string
  vehicle_type: string
  status: string
  traccar_device_id: string | null
  capacity_casiers: number
}

type Props = { isAr: boolean }

export default function VehicleManager({ isAr }: Props) {
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [settings, setSettings] = useState<{ enabled: boolean; status: string; serverUrlHost: string | null }>({
    enabled: false, status: "disabled", serverUrlHost: null
  })
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [vRes, sRes] = await Promise.all([
        fetch("/api/admin/fleet/vehicles"),
        fetch("/api/admin/fleet/settings")
      ])
      const vJson = await vRes.json()
      const sJson = await sRes.json()
      if (vJson.success) setVehicles(vJson.vehicles)
      if (sJson.success) setSettings({
        enabled: sJson.traccar.configured,
        status: sJson.traccar.status,
        serverUrlHost: sJson.traccar.serverUrlHost
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 shadow-sm">
        <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-4">{isAr ? "إعدادات خادم Traccar" : "Paramètres Traccar"}</h3>
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <div className={`flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium ${
            settings.enabled ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
          }`}>
            {settings.enabled ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
            {settings.enabled ? (isAr ? "مفعل" : "Activé") : (isAr ? "غير مفعل" : "Désactivé")}
          </div>
          {settings.serverUrlHost && (
            <div className="text-sm text-slate-600">
              {isAr ? "الخادم:" : "Serveur:"} <span className="font-mono bg-slate-100 px-1 rounded">{settings.serverUrlHost}</span>
            </div>
          )}
          <div className="text-sm font-medium text-slate-700">
            {settings.status === 'connected' ? (isAr ? "متصل" : "Connecté") : settings.status === 'unavailable' ? (isAr ? "غير متاح" : "Indisponible") : (isAr ? "بانتظار البيانات" : "En attente")}
          </div>
        </div>
        {!settings.enabled && (
          <p className="mt-4 text-sm text-amber-700 flex items-center gap-2">
            <AlertCircle className="h-4 w-4" />
            {isAr ? "لم يتم ضبط Traccar. النظام يعمل بنمط GPS الميداني فقط (PDA)." : "Traccar non configuré. Mode GPS PDA uniquement."}
          </p>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-slate-100">
          <h3 className="font-semibold">{isAr ? "إدارة المركبات" : "Gestion du parc"}</h3>
          <button className="flex items-center gap-2 rounded-md bg-slate-900 px-3 py-1.5 text-xs text-white">
            <Plus className="h-3 w-3" /> {isAr ? "إضافة" : "Ajouter"}
          </button>
        </div>
        <div className="overflow-x-auto">
        <table className="min-w-[540px] w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600 uppercase text-xs">
            <tr>
              <th className="px-4 py-3">{isAr ? "الترقيم" : "Matricule"}</th>
              <th className="px-4 py-3">{isAr ? "التسمية" : "Label"}</th>
              <th className="px-4 py-3">{isAr ? "النوع" : "Type"}</th>
              <th className="px-4 py-3">{isAr ? "الحالة" : "Statut"}</th>
              <th className="px-4 py-3">Traccar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan={5} className="p-4 text-center text-slate-400">{isAr ? "جارٍ التحميل…" : "Chargement…"}</td></tr>
            ) : vehicles.map(v => (
              <tr key={v.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-mono font-medium">{v.matricule}</td>
                <td className="px-4 py-3">{v.label}</td>
                <td className="px-4 py-3">{v.vehicle_type}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    v.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'
                  }`}>{v.status}</span>
                </td>
                <td className="px-4 py-3 text-xs text-slate-500 font-mono">{v.traccar_device_id || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  )
}