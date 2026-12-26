'use client'

import React, { useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileWarning,
  Filter,
  Send,
  ShieldAlert,
  Clock,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  FLEET_DOCUMENT_DEFINITIONS,
  buildFleetDocumentsTelegramPayload,
  evaluateFleetDocuments,
  exportFleetDocumentsToCsv,
  type DocumentExpiryClassification,
  type FleetVehicleDocumentsRecord,
} from '@/lib/fleet/fleet-documents-engine'
import { triggerTelegramSmartAlert } from '@/lib/smart-alerts'

export interface FleetDocumentsAlertsCardProps {
  vehicles: FleetVehicleDocumentsRecord[]
  isAr: boolean
  onEditVehicle?: (vehicle: FleetVehicleDocumentsRecord) => void
}

function DocBadge({
  doc,
  isAr,
}: {
  doc: DocumentExpiryClassification
  isAr: boolean
}) {
  if (doc.status === 'MISSING') {
    return (
      <span className="inline-flex items-center rounded-md bg-slate-100 text-slate-400 border border-slate-200 px-2 py-0.5 text-[10px] font-semibold">
        {isAr ? 'غير مسجل' : '—'}
      </span>
    )
  }
  if (doc.status === 'EXPIRED') {
    return (
      <span
        title={doc.expiryDate || ''}
        className="inline-flex items-center gap-1 rounded-full bg-rose-100 text-rose-800 border border-rose-300 px-2 py-0.5 text-[10px] font-extrabold"
      >
        <span>{isAr ? 'منتهية' : 'Expiré'}</span>
        {doc.daysRemaining !== null && doc.daysRemaining < 0 && (
          <span className="font-mono">({doc.daysRemaining}j)</span>
        )}
      </span>
    )
  }
  if (doc.status === 'CRITICAL') {
    return (
      <span
        title={doc.expiryDate || ''}
        className="inline-flex items-center gap-1 rounded-full bg-orange-100 text-orange-800 border border-orange-300 px-2 py-0.5 text-[10px] font-extrabold font-mono"
      >
        J-{doc.daysRemaining}
      </span>
    )
  }
  if (doc.status === 'WARNING') {
    return (
      <span
        title={doc.expiryDate || ''}
        className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 border border-amber-300 px-2 py-0.5 text-[10px] font-extrabold font-mono"
      >
        J-{doc.daysRemaining}
      </span>
    )
  }
  return (
    <span
      title={doc.expiryDate || ''}
      className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 px-2 py-0.5 text-[10px] font-extrabold"
    >
      OK
    </span>
  )
}

const FleetDocumentsAlertsCard = React.memo(function FleetDocumentsAlertsCard({
  vehicles,
  isAr,
  onEditVehicle,
}: FleetDocumentsAlertsCardProps) {
  const [onlyUrgent, setOnlyUrgent] = useState<boolean>(false)

  const summary = useMemo(() => evaluateFleetDocuments(vehicles), [vehicles])
  const vehicleById = useMemo(
    () => new Map(vehicles.map((v) => [v.id, v])),
    [vehicles]
  )

  const filteredVehicles = useMemo(() => {
    if (!onlyUrgent) return summary.vehicles
    return summary.vehicles.filter(
      (v) => v.worstStatus === 'EXPIRED' || v.worstStatus === 'CRITICAL'
    )
  }, [summary.vehicles, onlyUrgent])

  const handleSendTelegram = () => {
    const payload = buildFleetDocumentsTelegramPayload(summary)
    triggerTelegramSmartAlert({
      type: payload.type,
      severity: payload.severity,
      title: payload.title,
      message: payload.message,
      agency: payload.agency,
      user: payload.user,
    })
  }

  const handleExportCsv = () => {
    if (!vehicles.length) {
      toast.warning(isAr ? 'لا توجد مركبات للتصدير' : 'Aucun véhicule à exporter')
      return
    }
    const csv = exportFleetDocumentsToCsv(vehicles, summary.todayIso)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `SALGES_Documents_Flotte_${summary.todayIso}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    toast.success(
      isAr
        ? 'تم تصدير جدول وثائق الشاحنات بصيغة CSV (UTF-8 BOM)'
        : 'Export CSV (UTF-8 BOM) des documents flotte téléchargé'
    )
  }

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="p-4 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-rose-600 to-orange-500 text-white flex items-center justify-center shadow-xs">
            <FileWarning className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
              {isAr
                ? 'مراقبة وثائق الشاحنات والصيانة الدورية'
                : 'Alertes Documents Camions & Entretien'}
            </h3>
            <p className="text-[11px] text-slate-500">
              {isAr
                ? 'التأمين · الفحص التقني · الضريبة السنوية · رخصة التبريد · تغيير الزيت'
                : 'Assurance · Visite technique · Vignette · Agrément Frigo · Vidange'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOnlyUrgent((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
              onlyUrgent
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            <span>
              {onlyUrgent
                ? isAr
                  ? 'منتهية وحرجة فقط'
                  : 'Expirés & Critiques'
                : isAr
                  ? 'الكل'
                  : 'Tous'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleSendTelegram}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            <span>
              {isAr ? 'إرسال تنبيه Telegram الآن' : 'Envoyer alerte Telegram'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isAr ? 'تصدير CSV' : 'Exporter CSV'}</span>
          </button>
        </div>
      </div>

      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 p-4 border-b border-slate-100 bg-white">
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3">
          <div className="flex items-center justify-between text-[11px] font-bold text-rose-800">
            <span>{isAr ? 'وثائق منتهية' : 'Expirés'}</span>
            <ShieldAlert className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-1 text-xl font-black font-mono text-rose-700">
            {summary.expiredCount}
          </div>
        </div>

        <div className="rounded-xl border border-orange-200 bg-orange-50/70 p-3">
          <div className="flex items-center justify-between text-[11px] font-bold text-orange-800">
            <span>{isAr ? 'حرجة (≤ 15 يوماً)' : 'Critiques (≤ 15j)'}</span>
            <AlertTriangle className="h-4 w-4 text-orange-600" />
          </div>
          <div className="mt-1 text-xl font-black font-mono text-orange-700">
            {summary.criticalCount}
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
          <div className="flex items-center justify-between text-[11px] font-bold text-amber-800">
            <span>{isAr ? 'قريبة (≤ 30 يوماً)' : 'Proches (≤ 30j)'}</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-1 text-xl font-black font-mono text-amber-800">
            {summary.warningCount}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
          <div className="flex items-center justify-between text-[11px] font-bold text-emerald-800">
            <span>{isAr ? 'مطابقة (> 30 يوماً)' : 'Conformes (> 30j)'}</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1 text-xl font-black font-mono text-emerald-700">
            {summary.okCount}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="min-w-[760px] w-full text-xs border-collapse">
          <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
            <tr>
              <th className="px-3 py-2.5 text-left font-bold">
                {isAr ? 'الشاحنة / الترقيم' : 'Véhicule / Matricule'}
              </th>
              {FLEET_DOCUMENT_DEFINITIONS.map((def) => (
                <th key={def.type} className="px-2.5 py-2.5 text-center font-bold">
                  {isAr ? def.labelAr : def.labelFr}
                </th>
              ))}
              {onEditVehicle && (
                <th className="px-3 py-2.5 text-center font-bold">
                  {isAr ? 'تعديل' : 'Action'}
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredVehicles.length === 0 ? (
              <tr>
                <td
                  colSpan={FLEET_DOCUMENT_DEFINITIONS.length + (onEditVehicle ? 2 : 1)}
                  className="px-4 py-8 text-center text-slate-400"
                >
                  {onlyUrgent
                    ? isAr
                      ? 'لا توجد شاحنات بوثائق منتهية أو حرجة حالياً.'
                      : 'Aucun véhicule avec document expiré ou critique.'
                    : isAr
                      ? 'لا توجد مركبات مسجلة.'
                      : 'Aucun véhicule enregistré.'}
                </td>
              </tr>
            ) : (
              filteredVehicles.map((ev) => {
                const rawVehicle = vehicleById.get(ev.vehicleId)
                return (
                  <tr
                    key={ev.vehicleId}
                    className={
                      ev.worstStatus === 'EXPIRED'
                        ? 'bg-rose-50/50 hover:bg-rose-50'
                        : ev.worstStatus === 'CRITICAL'
                          ? 'bg-orange-50/40 hover:bg-orange-50'
                          : 'hover:bg-slate-50'
                    }
                  >
                    <td className="px-3 py-2.5">
                      <div className="font-mono font-bold text-slate-900">
                        {ev.matricule}
                      </div>
                      <div className="text-[10px] text-slate-500">{ev.label}</div>
                    </td>
                    {FLEET_DOCUMENT_DEFINITIONS.map((def) => {
                      const doc = ev.documents[def.type]
                      return (
                        <td key={def.type} className="px-2.5 py-2.5 text-center">
                          <div className="flex flex-col items-center gap-0.5">
                            <DocBadge doc={doc} isAr={isAr} />
                            {doc.expiryDate && (
                              <span className="text-[9px] font-mono text-slate-400">
                                {doc.expiryDate}
                              </span>
                            )}
                          </div>
                        </td>
                      )
                    })}
                    {onEditVehicle && rawVehicle && (
                      <td className="px-3 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => onEditVehicle(rawVehicle)}
                          className="rounded-md border border-slate-200 bg-white hover:bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 transition cursor-pointer"
                        >
                          {isAr ? 'تحديث التواريخ' : 'Modifier'}
                        </button>
                      </td>
                    )}
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
})

export default FleetDocumentsAlertsCard
