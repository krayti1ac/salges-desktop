import { Eye, WifiOff } from 'lucide-react'
import type { FieldAuditEvent } from '@/lib/audit/field-audit-engine'

interface AuditLogEventsTableProps {
  events: FieldAuditEvent[]
  onSelect: (event: FieldAuditEvent) => void
  isAr: boolean
}

const ACTION_STYLES: Record<string, string> = {
  SALE_DELETED: 'border-rose-300 bg-rose-50 text-rose-700',
  CREDIT_LIMIT_BLOCKED: 'border-rose-300 bg-rose-50 text-rose-700',
  PRICE_OVERRIDE: 'border-amber-300 bg-amber-50 text-amber-800',
  DISCOUNT_APPLIED: 'border-amber-300 bg-amber-50 text-amber-800',
  CART_CLEARED: 'border-violet-300 bg-violet-50 text-violet-700',
  SALE_CREATED: 'border-emerald-300 bg-emerald-50 text-emerald-700',
  PAYMENT_RECORDED: 'border-emerald-300 bg-emerald-50 text-emerald-700',
  CLIENT_CREATED: 'border-sky-300 bg-sky-50 text-sky-700',
  SALE_EDITED: 'border-slate-300 bg-slate-50 text-slate-700',
  PAYMENT_EDITED: 'border-slate-300 bg-slate-50 text-slate-700',
  CLIENT_EDITED: 'border-slate-300 bg-slate-50 text-slate-700',
  CLOTURE_SUBMITTED: 'border-indigo-300 bg-indigo-50 text-indigo-700',
}

const SEVERITY_STYLES: Record<string, string> = {
  CRITICAL: 'border-rose-400 bg-rose-100 text-rose-800',
  WARNING: 'border-amber-400 bg-amber-100 text-amber-900',
  INFO: 'border-slate-300 bg-slate-100 text-slate-700',
}

export function AuditLogEventsTable({
  events,
  onSelect,
  isAr,
}: AuditLogEventsTableProps) {
  if (events.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <p className="text-sm font-semibold text-slate-600">
          {isAr ? 'لا توجد أحداث مطابقة للفلاتر' : 'Aucun événement pour ces filtres'}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {isAr
            ? 'غيّر الفلاتر أو امسح البحث لعرض المزيد من السجلات.'
            : 'Modifiez les filtres ou effacez la recherche pour afficher plus de logs.'}
        </p>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
      <table className="min-w-[980px] w-full border-collapse text-xs">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50 text-left text-[10px] font-black uppercase tracking-wide text-slate-500">
            <th className="px-3 py-2">{isAr ? 'الوقت' : 'Heure'}</th>
            <th className="px-3 py-2">{isAr ? 'البائع' : 'Vendeur'}</th>
            <th className="px-3 py-2">{isAr ? 'الإجراء' : 'Action'}</th>
            <th className="px-3 py-2">{isAr ? 'الخطورة' : 'Sévérité'}</th>
            <th className="px-3 py-2">{isAr ? 'المبلغ' : 'Montant'}</th>
            <th className="px-3 py-2">{isAr ? 'الملخص' : 'Résumé'}</th>
            <th className="px-3 py-2">{isAr ? 'أوفلاين' : 'Offline'}</th>
            <th className="px-3 py-2" />
          </tr>
        </thead>
        <tbody>
          {events.map((event) => {
            const date = new Date(event.occurred_at)
            const timeLabel = Number.isNaN(date.getTime())
              ? '—'
              : date.toLocaleTimeString(isAr ? 'ar-MA' : 'fr-FR', {
                  hour: '2-digit',
                  minute: '2-digit',
                })
            const fullLabel = Number.isNaN(date.getTime())
              ? '—'
              : date.toLocaleString(isAr ? 'ar-MA' : 'fr-FR')
            const actionStyle = ACTION_STYLES[event.action_type] ?? ACTION_STYLES.SALE_EDITED
            const severityStyle =
              SEVERITY_STYLES[event.severity] ?? SEVERITY_STYLES.INFO

            return (
              <tr
                key={event.id}
                className="border-b border-slate-100 align-middle hover:bg-slate-50/70"
              >
                <td className="px-3 py-2 align-top">
                  <div className="font-black tabular-nums text-slate-800">{timeLabel}</div>
                  <div className="mt-0.5 text-[10px] text-slate-500">{fullLabel}</div>
                </td>
                <td className="px-3 py-2 align-top">
                  <div className="font-bold text-slate-800">
                    {event.seller_name || event.seller_code}
                  </div>
                  <div className="text-[10px] text-slate-500">{event.seller_code}</div>
                  {event.agency_code ? (
                    <div className="text-[10px] text-slate-400">{event.agency_code}</div>
                  ) : null}
                </td>
                <td className="px-3 py-2 align-top">
                  <span
                    className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-black ${actionStyle}`}
                    title={event.action_type}
                  >
                    {event.action_type}
                  </span>
                </td>
                <td className="px-3 py-2 align-top">
                  <span
                    className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-black ${severityStyle}`}
                  >
                    {event.severity}
                  </span>
                </td>
                <td className="px-3 py-2 align-top font-black tabular-nums text-slate-800">
                  {event.amount === null || event.amount === undefined
                    ? '—'
                    : `${event.amount.toFixed(2)} DH`}
                </td>
                <td className="max-w-[320px] px-3 py-2 align-top text-slate-600">
                  <span className="line-clamp-2">{event.summary}</span>
                </td>
                <td className="px-3 py-2 align-top">
                  {event.is_offline ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-indigo-300 bg-indigo-50 px-2 py-0.5 text-[10px] font-black text-indigo-700">
                      <WifiOff className="h-3 w-3" />
                      OFFLINE
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400">—</span>
                  )}
                </td>
                <td className="px-3 py-2 align-top text-right">
                  <button
                    type="button"
                    onClick={() => onSelect(event)}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 text-[10px] font-bold text-slate-700 transition hover:bg-slate-50"
                    title={isAr ? 'عرض التفاصيل' : 'Voir les détails'}
                  >
                    <Eye className="h-3 w-3" />
                    {isAr ? 'تفاصيل' : 'Détail'}
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}