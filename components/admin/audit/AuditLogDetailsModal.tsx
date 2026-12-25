import { useEffect } from 'react'
import { X } from 'lucide-react'
import { formatAuditMetadata } from '@/lib/audit/field-audit-dashboard'
import type { FieldAuditEvent } from '@/lib/audit/field-audit-engine'

interface AuditLogDetailsModalProps {
  event: FieldAuditEvent | null
  onClose: () => void
  isAr: boolean
}

export function AuditLogDetailsModal({
  event,
  onClose,
  isAr,
}: AuditLogDetailsModalProps) {
  useEffect(() => {
    if (!event) return
    const onKeyDown = (eventKey: KeyboardEvent) => {
      if (eventKey.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [event, onClose])

  if (!event) return null

  const metadataEntries = formatAuditMetadata(event.metadata)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'تفاصيل الحدث' : 'Détails de l’événement'}
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
        onClick={(eventClick) => eventClick.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">
              {event.action_type} · {event.severity}
            </p>
            <h2 className="mt-1 line-clamp-2 text-sm font-black text-slate-900">
              {event.summary}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-300 text-slate-600 transition hover:bg-slate-50"
            aria-label={isAr ? 'إغلاق' : 'Fermer'}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3">
            <div>
              <dt className="text-[10px] font-bold text-slate-500">
                {isAr ? 'المعرّف' : 'Identifiant'}
              </dt>
              <dd className="break-all font-mono font-bold text-slate-800">{event.id}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold text-slate-500">
                {isAr ? 'الوقت' : 'Survenu le'}
              </dt>
              <dd className="font-semibold text-slate-800">
                {new Date(event.occurred_at).toLocaleString(
                  isAr ? 'ar-MA' : 'fr-FR',
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold text-slate-500">
                {isAr ? 'المُصنَّف' : 'Synchronisé le'}
              </dt>
              <dd className="font-semibold text-slate-800">
                {event.synced_at
                  ? new Date(event.synced_at).toLocaleString(isAr ? 'ar-MA' : 'fr-FR')
                  : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold text-slate-500">
                {isAr ? 'البائع' : 'Vendeur'}
              </dt>
              <dd className="font-semibold text-slate-800">
                {event.seller_name || event.seller_code || '—'}
                {event.seller_code ? (
                  <span className="ml-1 font-mono text-[10px] text-slate-500">
                    ({event.seller_code})
                  </span>
                ) : null}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold text-slate-500">
                {isAr ? 'الوكالة' : 'Agence'}
              </dt>
              <dd className="font-semibold text-slate-800">
                {event.agency_code || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold text-slate-500">
                {isAr ? 'المرفق' : 'Entité'}
              </dt>
              <dd className="break-all font-mono text-[11px] text-slate-800">
                {event.entity_id || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold text-slate-500">
                {isAr ? 'المبلغ' : 'Montant'}
              </dt>
              <dd className="font-black tabular-nums text-slate-800">
                {event.amount === null || event.amount === undefined
                  ? '—'
                  : `${event.amount.toFixed(2)} DH`}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold text-slate-500">
                {isAr ? 'أوفلاين' : 'Hors ligne'}
              </dt>
              <dd className="font-semibold text-slate-800">
                {event.is_offline
                  ? isAr
                    ? 'نعم'
                    : 'Oui'
                  : isAr
                    ? 'لا'
                    : 'Non'}
              </dd>
            </div>
          </dl>

          <section className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
            <h3 className="text-[10px] font-black uppercase tracking-wide text-slate-500">
              {isAr ? 'بيانات إضافية' : 'Métadonnées'}
            </h3>
            {metadataEntries.length === 0 ? (
              <p className="mt-1 text-xs text-slate-500">—</p>
            ) : (
              <dl className="mt-2 grid grid-cols-1 gap-x-4 gap-y-1.5 text-xs sm:grid-cols-2">
                {metadataEntries.map((entry) => (
                  <div key={entry.key} className="min-w-0">
                    <dt className="font-black text-slate-500">{entry.key}</dt>
                    <dd className="mt-0.5 break-words text-slate-800">{entry.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>

          <section className="rounded-lg border border-slate-200 p-3">
            <h3 className="text-[10px] font-black uppercase tracking-wide text-slate-500">
              {isAr ? 'بيانات إضافية الخام' : 'Métadonnées brutes'}
            </h3>
            <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-slate-900 p-3 text-[10px] leading-relaxed text-slate-100">
              {JSON.stringify(event.metadata ?? {}, null, 2)}
            </pre>
          </section>
        </div>
      </div>
    </div>
  )
}