import type { SavedClotureEntry } from '@/lib/operational-loop-service'

export interface CloudClotureRow {
  id: string
  seller_code: string
  seller_name: string | null
  date_cloture: string
  mode: string
  status: string
  expected_cash: number | string | null
  actual_cash: number | string | null
  cheques_total: number | string | null
  credit_total: number | string | null
  expenses_total: number | string | null
  ecart_caisse: number | string | null
  ecart_stock_units: number | null
  payload: Record<string, any> | null
  audit_log: Array<Record<string, any>> | null
  override_reason: string | null
  created_at: string
}

export function mapCloudRowToSavedCloture(row: CloudClotureRow | Record<string, any>): SavedClotureEntry {
  const r: any = row || {}
  return {
    id: String(r.id ?? ''),
    sellerCode: String(r.seller_code ?? r.sellerCode ?? ''),
    sellerName: String(r.seller_name ?? r.sellerName ?? ''),
    dateCloture: String(r.date_cloture ?? r.dateCloture ?? ''),
    mode: (r.mode === 'guichet_moderne' || r.mode === 'comptoir_2030_f16' || r.mode === 'pos_ticket_z'
      ? r.mode
      : 'pos_ticket_z') as SavedClotureEntry['mode'],
    status: r.status === 'CLOTUREE' ? 'CLOTUREE' : 'PENDING',
    auditLog: Array.isArray(r.audit_log ?? r.auditLog) ? (r.audit_log ?? r.auditLog) : [],
    expectedCash: Number(r.expected_cash ?? r.expectedCash ?? 0),
    actualCash: Number(r.actual_cash ?? r.actualCash ?? 0),
    chequesTotal: Number(r.cheques_total ?? r.chequesTotal ?? 0),
    creditTotal: Number(r.credit_total ?? r.creditTotal ?? 0),
    expensesTotal: Number(r.expenses_total ?? r.expensesTotal ?? 0),
    ecartCaisse: Number(r.ecart_caisse ?? r.ecartCaisse ?? 0),
    ecartStockUnits: Number(r.ecart_stock_units ?? r.ecartStockUnits ?? 0),
    payload: (r.payload && typeof r.payload === 'object') ? r.payload : {},
    overrideReason: r.override_reason ?? r.overrideReason,
    createdAt: String(r.created_at ?? r.createdAt ?? new Date().toISOString()),
  } as SavedClotureEntry & { overrideReason?: string }
}

export function mapSavedClotureToCloudRow(entry: SavedClotureEntry & { overrideReason?: string }): Record<string, any> {
  return {
    id: entry.id,
    seller_code: entry.sellerCode,
    seller_name: entry.sellerName,
    date_cloture: entry.dateCloture,
    mode: entry.mode,
    status: entry.status || 'PENDING',
    expected_cash: entry.expectedCash,
    actual_cash: entry.actualCash,
    cheques_total: entry.chequesTotal,
    credit_total: entry.creditTotal,
    expenses_total: entry.expensesTotal,
    ecart_caisse: entry.ecartCaisse,
    ecart_stock_units: entry.ecartStockUnits,
    payload: entry.payload || {},
    audit_log: entry.auditLog || [],
    override_reason: (entry as any).overrideReason || null,
    created_at: entry.createdAt,
  }
}

export function mergeClotureEntries(cloudEntries: SavedClotureEntry[], localEntries: SavedClotureEntry[]): SavedClotureEntry[] {
  const byId = new Map<string, SavedClotureEntry>()
  for (const e of localEntries || []) byId.set(e.id, e)
  for (const e of cloudEntries || []) byId.set(e.id, e) // cloud precedence
  return Array.from(byId.values())
}
