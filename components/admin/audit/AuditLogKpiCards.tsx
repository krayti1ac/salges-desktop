import { AlertOctagon, AlertTriangle, Activity, WifiOff } from 'lucide-react'
import type { AuditLogKpiSummary } from '@/lib/audit/field-audit-dashboard'

interface AuditLogKpiCardsProps {
  summary: AuditLogKpiSummary
  isAr: boolean
}

export function AuditLogKpiCards({ summary, isAr }: AuditLogKpiCardsProps) {
  const cards = [
    {
      key: 'total',
      label: isAr ? 'إجمالي العمليات' : 'Opérations totales',
      value: summary.total,
      icon: Activity,
      container: 'border-slate-200 bg-white',
      iconClassName: 'text-sky-600 bg-sky-50',
      valueClassName: 'text-slate-900',
    },
    {
      key: 'critical',
      label: isAr ? 'حرجة (CRITICAL)' : 'Critiques (CRITICAL)',
      value: summary.critical,
      icon: AlertOctagon,
      container: 'border-rose-200 bg-rose-50/40',
      iconClassName: 'text-rose-600 bg-rose-100',
      valueClassName: 'text-rose-700',
    },
    {
      key: 'warning',
      label: isAr ? 'تحذيرات (WARNING)' : 'Avertissements (WARNING)',
      value: summary.warning,
      icon: AlertTriangle,
      container: 'border-amber-200 bg-amber-50/40',
      iconClassName: 'text-amber-600 bg-amber-100',
      valueClassName: 'text-amber-800',
    },
    {
      key: 'offline',
      label: isAr ? 'عمليات أوفلاين' : 'Opérations hors ligne',
      value: summary.offline,
      icon: WifiOff,
      container: 'border-indigo-200 bg-indigo-50/40',
      iconClassName: 'text-indigo-600 bg-indigo-100',
      valueClassName: 'text-indigo-700',
    },
  ]

  return (
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
      {cards.map((card) => {
        const Icon = card.icon
        return (
          <div
            key={card.key}
            className={`rounded-xl border p-3 shadow-sm ${card.container}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold text-slate-600">
                  {card.label}
                </p>
                <p className={`mt-1 text-2xl font-black tabular-nums ${card.valueClassName}`}>
                  {card.value.toLocaleString(isAr ? 'ar-MA' : 'fr-FR')}
                </p>
              </div>
              <span
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${card.iconClassName}`}
              >
                <Icon className="h-4 w-4" />
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}