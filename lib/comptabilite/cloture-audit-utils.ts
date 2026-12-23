// lib/comptabilite/cloture-audit-utils.ts
// Pure TypeScript audit engine for the staged colored seller closure flow.
// No React / DOM dependencies — safe to import in tests and server code.

export type ClotureAuditStatus = 'EXISTE_DEJA' | 'INCOMPLETE' | 'VALIDE'
export type ClotureAuditColor = 'blue' | 'red' | 'green'

export interface ClotureAuditLogEntry {
  time: string
  actor: string
  stage: string
  status: ClotureAuditStatus
  message: string
}

export interface PosTicketZSnapshot {
  id: string
  sellerCode: string
  sellerName: string
  dateCloture: string
  mode: 'pos_ticket_z'
  expectedCash: number
  actualCash: number
  chequesTotal: number
  creditTotal: number
  expensesTotal: number
  ecartCaisse: number
  ecartStockUnits: number
  payload: {
    date?: string
    directSalesTotal: number
    cashCollected: number
    cheques: number
    creditsGranted: number
    dailyExpenses: number
    netCashToDeliver: number
    actualCash?: number | null
    discrepancy?: number
  }
  createdAt: string
  status?: 'CLOTUREE' | 'PENDING'
  auditLog?: ClotureAuditLogEntry[]
}

export interface AuditClientRow {
  id: string
  name: string
  plafond?: number | null
  sector?: string | null
  phone?: string | null
  hasPlafond: boolean
  hasSector: boolean
  hasPhone: boolean
  status: ClotureAuditStatus
  color: ClotureAuditColor
}

export interface StockAuditLine {
  code: string
  designation: string
  stockMatin: number
  ventesBL: number
  avoirs: number
  stockSoir: number
  ecartUnits: number
  status: ClotureAuditStatus
  color: ClotureAuditColor
}

export interface StockAuditResult {
  lines: StockAuditLine[]
  totalEcartUnits: number
  hasDiscrepancy: boolean
  status: ClotureAuditStatus
  color: ClotureAuditColor
}

export interface FinancialComparisonRow {
  label: string
  posValue: number
  deskValue: number
  match: boolean
}

export interface FinancialComparisonResult {
  rows: FinancialComparisonRow[]
  hasMismatch: boolean
  status: ClotureAuditStatus
  color: ClotureAuditColor
}

export interface DeskTotals {
  especes: number
  cheques: number
  credits: number
  depenses: number
  recette: number
  difference: number
  directSalesTotal?: number
  actualCash?: number
}

export interface FinalizeState {
  hasExistingClosure: boolean
  hasIncomplete: boolean
  incompleteCount: number
  overrideReason?: string
}

export function statusColor(status: ClotureAuditStatus): ClotureAuditColor {
  if (status === 'EXISTE_DEJA') return 'blue'
  if (status === 'INCOMPLETE') return 'red'
  return 'green'
}

export function statusLabel(status: ClotureAuditStatus): string {
  if (status === 'EXISTE_DEJA') return 'CLÔTURÉE'
  if (status === 'INCOMPLETE') return 'INCOMPLET'
  return 'VALIDE'
}

export function extractPosTicketZSnapshot(
  guichetClosures: Array<Record<string, any>> | undefined | null,
  sellerCode: string,
  date: string
): PosTicketZSnapshot | null {
  if (!Array.isArray(guichetClosures)) return null
  const targetSeller = String(sellerCode || '').trim().toLowerCase()
  const targetDate = String(date || '').trim()
  const candidates = guichetClosures.filter((c) => {
    if (!c || c.mode !== 'pos_ticket_z') return false
    const sc = String(c.sellerCode || '').trim().toLowerCase()
    if (sc !== targetSeller) return false
    const dc = String(c.dateCloture || '').trim()
    if (targetDate && dc !== targetDate) return false
    return true
  })
  if (candidates.length === 0) return null
  // Latest first by createdAt
  candidates.sort((a, b) =>
    String(b?.createdAt || '').localeCompare(String(a?.createdAt || ''))
  )
  return candidates[0] as PosTicketZSnapshot
}

export function evaluateClientAuditRows(
  clients: Array<Record<string, any>> | undefined | null
): AuditClientRow[] {
  if (!Array.isArray(clients)) return []
  return clients.map((c) => {
    const plafond = c?.plafond ?? c?.creditLimit ?? c?.plafondCredit ?? null
    const sector = c?.sector ?? c?.secteur ?? c?.sectorId ?? null
    const phone = c?.phone ?? c?.telephone ?? c?.tel ?? null
    const hasPlafond = plafond !== null && plafond !== undefined && Number(plafond) >= 0 && String(plafond).trim() !== ''
    const hasSector = sector !== null && sector !== undefined && String(sector).trim() !== ''
    const hasPhone = phone !== null && phone !== undefined && String(phone).trim() !== ''
    const incomplete = !hasPlafond || !hasSector || !hasPhone
    return {
      id: String(c?.id ?? c?.code ?? ''),
      name: String(c?.name ?? c?.nom ?? c?.clientName ?? ''),
      plafond,
      sector,
      phone,
      hasPlafond,
      hasSector,
      hasPhone,
      status: incomplete ? 'INCOMPLETE' : 'VALIDE',
      color: incomplete ? 'red' : 'green',
    }
  })
}

export function evaluateStockAndChangeAudit(
  lines: Array<Record<string, any>> | undefined | null
): StockAuditResult {
  const out: StockAuditLine[] = []
  if (!Array.isArray(lines)) {
    return { lines: out, totalEcartUnits: 0, hasDiscrepancy: false, status: 'VALIDE', color: 'green' }
  }
  let totalEcartUnits = 0
  let hasDiscrepancy = false
  for (const l of lines) {
    const stockMatin = Number(l?.stockMatin ?? 0)
    const ventesBL = Number(l?.ventesBL ?? 0)
    const avoirs = Number(l?.avoirs ?? 0)
    const stockSoir = Number(l?.stockSoir ?? 0)
    const ecartUnits = stockMatin - ventesBL + avoirs - stockSoir
    const discrepant = ecartUnits !== 0
    if (discrepant) {
      hasDiscrepancy = true
      totalEcartUnits += Math.abs(ecartUnits)
    }
    out.push({
      code: String(l?.code ?? ''),
      designation: String(l?.designation ?? ''),
      stockMatin,
      ventesBL,
      avoirs,
      stockSoir,
      ecartUnits,
      status: discrepant ? 'INCOMPLETE' : 'VALIDE',
      color: discrepant ? 'red' : 'green',
    })
  }
  return {
    lines: out,
    totalEcartUnits,
    hasDiscrepancy,
    status: hasDiscrepancy ? 'INCOMPLETE' : 'VALIDE',
    color: hasDiscrepancy ? 'red' : 'green',
  }
}

export function evaluateFinancialComparison(
  posSnapshot: PosTicketZSnapshot | null | undefined,
  deskTotals: DeskTotals | undefined | null
): FinancialComparisonResult {
  const rows: FinancialComparisonRow[] = []
  const dt = deskTotals || { especes: 0, cheques: 0, credits: 0, depenses: 0, recette: 0, difference: 0 }
  if (!posSnapshot) {
    return { rows, hasMismatch: false, status: 'VALIDE', color: 'green' }
  }
  const p = posSnapshot
  const payload = p.payload || ({} as any)
  const comparisons: Array<[string, number, number]> = [
    ['Vente Nette (directSalesTotal)', Number(payload.directSalesTotal ?? 0), Number(dt.directSalesTotal ?? 0)],
    ['Espèces (cashCollected)', Number(payload.cashCollected ?? 0), Number(dt.especes ?? 0)],
    ['Chèques (cheques)', Number(payload.cheques ?? p.chequesTotal ?? 0), Number(dt.cheques ?? 0)],
    ['Crédits (creditsGranted)', Number(payload.creditsGranted ?? p.creditTotal ?? 0), Number(dt.credits ?? 0)],
    ['Dépenses (dailyExpenses)', Number(payload.dailyExpenses ?? p.expensesTotal ?? 0), Number(dt.depenses ?? 0)],
    ['Recette (netCashToDeliver)', Number(payload.netCashToDeliver ?? p.expectedCash ?? 0), Number(dt.recette ?? 0)],
    ['Résultat (actualCash)', Number(payload.actualCash ?? p.actualCash ?? 0), Number(dt.actualCash ?? 0)],
    ['Différence (discrepancy)', Number(payload.discrepancy ?? p.ecartCaisse ?? 0), Number(dt.difference ?? 0)],
  ]
  let hasMismatch = false
  for (const [label, posValue, deskValue] of comparisons) {
    const match = Math.abs(posValue - deskValue) < 0.01
    if (!match) hasMismatch = true
    rows.push({ label, posValue, deskValue, match })
  }
  return {
    rows,
    hasMismatch,
    status: hasMismatch ? 'INCOMPLETE' : 'VALIDE',
    color: hasMismatch ? 'red' : 'green',
  }
}

export function canFinalizeDeskCloture(state: FinalizeState): {
  allowed: boolean
  reason?: string
  requiresOverride: boolean
} {
  if (state.hasExistingClosure) {
    return {
      allowed: false,
      reason: 'Journée déjà clôturée (CLÔTURÉE) — aucune ré-approbation sans override.',
      requiresOverride: true,
    }
  }
  if (state.hasIncomplete) {
    if (state.overrideReason && state.overrideReason.trim().length > 0) {
      return { allowed: true, requiresOverride: true }
    }
    return {
      allowed: false,
      reason: `${state.incompleteCount} élément(s) incomplet(s) détecté(s) — correction requise ou justification écrite.`,
      requiresOverride: true,
    }
  }
  return { allowed: true, requiresOverride: false }
}

export function createClotureLogEntry(
  actor: string,
  stage: string,
  status: ClotureAuditStatus,
  message: string
): ClotureAuditLogEntry {
  const now = new Date()
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(
    now.getSeconds()
  ).padStart(2, '0')}`
  return {
    time,
    actor: actor || 'Inconnu',
    stage,
    status,
    message,
  }
}

export const CLOTURE_AUDIT_COLORS: Record<ClotureAuditStatus, ClotureAuditColor> = {
  EXISTE_DEJA: 'blue',
  INCOMPLETE: 'red',
  VALIDE: 'green',
}
