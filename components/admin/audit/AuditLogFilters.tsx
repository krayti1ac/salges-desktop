import { Download, RotateCcw } from 'lucide-react'
import { FIELD_AUDIT_ACTION_TYPES } from '@/lib/audit/field-audit-engine'
import type { AuditLogFilter } from '@/lib/audit/field-audit-dashboard'

interface AuditLogFiltersProps {
  filters: AuditLogFilter
  agencies: string[]
  sellers: string[]
  onChange: (next: AuditLogFilter) => void
  onExport: () => void
  onReset: () => void
  isAr: boolean
  exporting?: boolean
}

const SEVERITIES = ['INFO', 'WARNING', 'CRITICAL'] as const

export function AuditLogFilters({
  filters,
  agencies,
  sellers,
  onChange,
  onExport,
  onReset,
  isAr,
  exporting = false,
}: AuditLogFiltersProps) {
  const update = (patch: Partial<AuditLogFilter>) => onChange({ ...filters, ...patch })

  const selectClass =
    'h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-700 outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]'

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
        <label className="block min-w-0">
          <span className="mb-1 block text-[10px] font-bold text-slate-500">
            {isAr ? 'الوكالة' : 'Agence'}
          </span>
          <select
            className={selectClass}
            value={filters.agencyCode ?? ''}
            onChange={(event) => update({ agencyCode: event.target.value || undefined })}
          >
            <option value="">{isAr ? 'كل الوكالات' : 'Toutes les agences'}</option>
            {agencies.map((agency) => (
              <option key={agency} value={agency}>
                {agency}
              </option>
            ))}
          </select>
        </label>

        <label className="block min-w-0">
          <span className="mb-1 block text-[10px] font-bold text-slate-500">
            {isAr ? 'رمز البائع' : 'Code vendeur'}
          </span>
          <input
            list="audit-seller-codes"
            className={selectClass}
            value={filters.sellerCode ?? ''}
            placeholder={isAr ? 'الاسم أو الرمز' : 'Code ou nom'}
            onChange={(event) => update({ sellerCode: event.target.value || undefined })}
          />
          <datalist id="audit-seller-codes">
            {sellers.map((seller) => (
              <option key={seller} value={seller} />
            ))}
          </datalist>
        </label>

        <label className="block min-w-0">
          <span className="mb-1 block text-[10px] font-bold text-slate-500">
            {isAr ? 'من تاريخ' : 'Du'}
          </span>
          <input
            type="date"
            className={selectClass}
            value={filters.dateFrom ?? ''}
            onChange={(event) => update({ dateFrom: event.target.value || undefined })}
          />
        </label>

        <label className="block min-w-0">
          <span className="mb-1 block text-[10px] font-bold text-slate-500">
            {isAr ? 'إلى تاريخ' : 'Au'}
          </span>
          <input
            type="date"
            className={selectClass}
            value={filters.dateTo ?? ''}
            onChange={(event) => update({ dateTo: event.target.value || undefined })}
          />
        </label>

        <label className="block min-w-0">
          <span className="mb-1 block text-[10px] font-bold text-slate-500">
            {isAr ? 'نوع الإجراء' : 'Type d’action'}
          </span>
          <select
            className={selectClass}
            value={filters.actionType ?? ''}
            onChange={(event) =>
              update({ actionType: event.target.value || undefined })
            }
          >
            <option value="">{isAr ? 'الكل' : 'Tous'}</option>
            {FIELD_AUDIT_ACTION_TYPES.map((action) => (
              <option key={action} value={action}>
                {action}
              </option>
            ))}
          </select>
        </label>

        <label className="block min-w-0">
          <span className="mb-1 block text-[10px] font-bold text-slate-500">
            {isAr ? 'مستوى الخطورة' : 'Sévérité'}
          </span>
          <select
            className={selectClass}
            value={filters.severity ?? ''}
            onChange={(event) => update({ severity: event.target.value || undefined })}
          >
            <option value="">{isAr ? 'الكل' : 'Tous'}</option>
            {SEVERITIES.map((severity) => (
              <option key={severity} value={severity}>
                {severity}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-2 grid grid-cols-1 gap-2 lg:grid-cols-[1fr_auto_auto] lg:items-center">
        <input
          type="search"
          className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-700 outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]"
          placeholder={isAr ? 'بحث في الملخص أو البائع أو المرفق...' : 'Rechercher résumé, vendeur, entité...'}
          value={filters.search ?? ''}
          onChange={(event) => update({ search: event.target.value || undefined })}
        />
        <button
          type="button"
          onClick={onExport}
          disabled={exporting}
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#0284c7] px-3 text-xs font-bold text-white transition hover:bg-[#0369a1] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Download className="h-3.5 w-3.5" />
          {exporting
            ? isAr ? 'جارٍ التصدير...' : 'Export...'
            : isAr ? 'تصدير CSV (UTF-8 BOM)' : 'Exporter CSV (UTF-8 BOM)'}
        </button>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {isAr ? 'تصفية' : 'Réinitialiser'}
        </button>
      </div>
    </div>
  )
}