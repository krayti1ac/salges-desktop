/**
 * Pure TypeScript utilities for Admin Sales page.
 * No React, no DOM, no side-effects.
 * Unit-testable business logic for filtering, sorting, payment calculations,
 * and Excel/CSV export data preparation.
 */

// ==========================================
// Types
// ==========================================

export interface SaleLine {
  id: string
  codeBarre: string
  reference: string
  nom: string
  qtCarton: number
  unitsPerCarton: number
  qt: number
  pu: number
  pMin?: number
  tva: number
  ht: number
  total: number
  remarques: string
  remisePercent: number
  erreur: string
  isGratuite?: boolean
}

export interface ConsultBL {
  id: string
  codeClient: string
  client: string
  blNo: string
  date: string
  heure: string
  dureeMinutes: number
  bc: string
  totalHt: number
  totalTtc: number
  status: 'regle' | 'non_regle' | 'partiel' | 'facture' | 'annule'
  selected: boolean
  canal?: 'depot' | 'vendeur' | 'chauffeur'
  vendeur?: string
  chauffeur?: string
  matricule?: string
  signature?: string | null
}

export interface ClientRecord {
  code: string
  nom: string
  soldeActuel?: number
  solde?: number
  balance?: number
  adresse?: string
}

export interface SectorRecord {
  id: string
  code: string
  nom: string
}

export interface CatalogProduct {
  ref: string
  code: string
  codeBarre: string
  nom: string
  pu1: number
  pu2?: number
  pu3?: number
  pu4?: number
  pMin?: number
  tva: number
  pCarton: number
}

// ==========================================
// Payment Mode Constants
// ==========================================

export const PAYMENT_MODES = {
  ESPECE: 'ESPECE',
  CHEQ_EFF: 'CHEQ/EFF',
  CREDIT: 'CREDIT',
} as const

export type PaymentMode = typeof PAYMENT_MODES[keyof typeof PAYMENT_MODES]

// ==========================================
// Filter & Sort Utilities
// ==========================================

export interface ConsultFilters {
  channel?: 'all' | 'depot' | 'vendeur' | 'chauffeur'
  status?: ConsultBL['status'] | null
  clientSearch?: string
  blNo?: string
  dateDebut?: string
  dateFin?: string
  secteur?: string
  commercial?: string
}

export function filterConsultList(list: ConsultBL[], filters: ConsultFilters): ConsultBL[] {
  let result = [...list]

  if (filters.channel && filters.channel !== 'all') {
    result = result.filter(c => (c.canal || 'vendeur') === filters.channel)
  }

  if (filters.status) {
    result = result.filter(c => c.status === filters.status)
  }

  if (filters.clientSearch) {
    const q = filters.clientSearch.toLowerCase()
    result = result.filter(c => c.client.toLowerCase().includes(q) || c.codeClient.includes(q))
  }

  if (filters.blNo) {
    result = result.filter(c => c.blNo.includes(filters.blNo!))
  }

  return result
}

export function sortConsultList(list: ConsultBL[], sortBy: keyof ConsultBL = 'blNo', direction: 'asc' | 'desc' = 'desc'): ConsultBL[] {
  return [...list].sort((a, b) => {
    const aVal = a[sortBy] ?? ''
    const bVal = b[sortBy] ?? ''
    if (aVal < bVal) return direction === 'asc' ? -1 : 1
    if (aVal > bVal) return direction === 'asc' ? 1 : -1
    return 0
  })
}

// ==========================================
// Payment & Totals Calculations
// ==========================================

export function computeLineTotals(line: Omit<SaleLine, 'ht' | 'total'>): Pick<SaleLine, 'ht' | 'total'> {
  const discountedPu = line.pu * (1 - line.remisePercent / 100)
  const ht = line.qt * discountedPu
  const total = ht * (1 + line.tva / 100)
  return { ht, total }
}

export function validateLinePMin(line: SaleLine): string {
  if (!line.pMin) return ''
  const discountedPu = line.pu * (1 - line.remisePercent / 100)
  if (discountedPu < line.pMin) {
    return `P.Min! (<${line.pMin.toFixed(2)})`
  }
  return ''
}

export function computeSaleTotals(lines: SaleLine[]): { totalHt: number; totalTtc: number; totalQt: number } {
  const totalHt = lines.reduce((acc, l) => acc + l.ht, 0)
  const totalTtc = lines.reduce((acc, l) => acc + l.total, 0)
  const totalQt = lines.reduce((acc, l) => acc + l.qt, 0)
  return { totalHt, totalTtc, totalQt }
}

export function computePaymentMode(receivedAmt: number, totalTtc: number): PaymentMode {
  if (receivedAmt >= totalTtc) return PAYMENT_MODES.ESPECE
  if (receivedAmt > 0) return PAYMENT_MODES.CHEQ_EFF
  return PAYMENT_MODES.CREDIT
}

export function computeBalanceDue(totalTtc: number, receivedAmt: number): number {
  return Math.max(0, Number((totalTtc - receivedAmt).toFixed(2)))
}

export function computeEspeceARendre(especeRecu: number, montantReglement: number): string {
  const recu = parseFloat(especeRecu.toString()) || 0
  const reglement = parseFloat(montantReglement.toString()) || 0
  if (recu > 0) {
    const rendre = recu - reglement
    return rendre >= 0 ? rendre.toFixed(2) : '0.00'
  }
  return ''
}

export function computeClientNextSolde(
  currentSolde: number,
  balanceDue: number
): number {
  return Number((currentSolde + balanceDue).toFixed(2))
}

// ==========================================
// Global Discount Application
// ==========================================

export interface GlobalDiscountResult {
  lines: SaleLine[]
  effectivePercent: number
}

export function applyGlobalDiscountPercent(
  lines: SaleLine[],
  percent: number
): GlobalDiscountResult {
  if (lines.length === 0) return { lines: [], effectivePercent: 0 }
  
  const clampedPercent = Math.min(100, Math.max(0, percent))
  const updatedLines = lines.map(l => {
    const brut = l.qt * l.pu
    const netHt = brut * (1 - clampedPercent / 100)
    return {
      ...l,
      remisePercent: clampedPercent,
      ht: netHt,
      total: netHt * (1 + (l.tva || 0) / 100),
    }
  })
  return { lines: updatedLines, effectivePercent: clampedPercent }
}

export function applyGlobalDiscountValue(
  lines: SaleLine[],
  value: number
): GlobalDiscountResult {
  if (lines.length === 0) return { lines: [], effectivePercent: 0 }
  
  const brutTot = lines.reduce((s, l) => s + l.qt * l.pu, 0)
  if (brutTot <= 0) return { lines: [...lines], effectivePercent: 0 }
  
  const effPercent = Math.min(100, Math.max(0, (value / brutTot) * 100))
  return applyGlobalDiscountPercent(lines, effPercent)
}

// ==========================================
// Promotional Gift Logic (Free item at 24+ units)
// ==========================================

export const PROMO_GIFT_THRESHOLD = 24
export const PROMO_GIFT_PRODUCT = {
  codeBarre: '6111025001160',
  reference: 'C2001',
  nom: '🎁 [PROMO GRATUITE] Jamila Boisson 170g',
} as const

export function checkAndApplyPromoGift(lines: SaleLine[]): { lines: SaleLine[]; added: boolean; removed: boolean } {
  const totalEligibleUnits = lines
    .filter(l => !l.isGratuite)
    .reduce((sum, l) => sum + l.qt, 0)
  const hasPromoGift = lines.some(l => l.isGratuite)

  if (totalEligibleUnits >= PROMO_GIFT_THRESHOLD && !hasPromoGift) {
    const giftLine: SaleLine = {
      id: `promo-gift-${Date.now()}`,
      codeBarre: PROMO_GIFT_PRODUCT.codeBarre,
      reference: PROMO_GIFT_PRODUCT.reference,
      nom: PROMO_GIFT_PRODUCT.nom,
      qtCarton: 0,
      unitsPerCarton: 1,
      qt: 1,
      pu: 0,
      pMin: 0,
      tva: 0,
      ht: 0,
      total: 0,
      remarques: 'Gratuité promotionnelle (Palier > 24 unités)',
      remisePercent: 100,
      erreur: '',
      isGratuite: true,
    }
    return { lines: [...lines, giftLine], added: true, removed: false }
  }

  if (totalEligibleUnits < PROMO_GIFT_THRESHOLD && hasPromoGift) {
    return { lines: lines.filter(l => !l.isGratuite), added: false, removed: true }
  }

  return { lines: [...lines], added: false, removed: false }
}

// ==========================================
// Excel/CSV Export Preparation
// ==========================================

export interface ExportColumn {
  header: string
  key: string
  width?: number
}

export const CONSULT_BL_EXPORT_COLUMNS: ExportColumn[] = [
  { header: 'N° BL', key: 'blNo', width: 15 },
  { header: 'Code Client', key: 'codeClient', width: 12 },
  { header: 'Client', key: 'client', width: 30 },
  { header: 'Date', key: 'date', width: 12 },
  { header: 'Heure', key: 'heure', width: 10 },
  { header: 'Durée (Min)', key: 'dureeMinutes', width: 10 },
  { header: 'BC', key: 'bc', width: 15 },
  { header: 'Total HT', key: 'totalHt', width: 12 },
  { header: 'Total TTC', key: 'totalTtc', width: 12 },
  { header: 'Statut', key: 'status', width: 15 },
]

export function prepareConsultBlExportData(list: ConsultBL[]): any[][] {
  const headers = CONSULT_BL_EXPORT_COLUMNS.map(c => c.header)
  const rows = list.map(bl => [
    bl.blNo,
    bl.codeClient,
    bl.client,
    bl.date,
    bl.heure,
    bl.dureeMinutes,
    bl.bc || '',
    bl.totalHt,
    bl.totalTtc,
    bl.status,
  ])
  return [headers, ...rows]
}

// ==========================================
// BL Number Generation
// ==========================================

export function generateNextBlNumber(currentBl: string): string {
  const match = currentBl.match(/^(.*?)(\d+)$/)
  if (match) {
    const prefix = match[1]
    const numStr = match[2]
    const nextNum = Number(numStr) + 1
    const paddedNum = nextNum.toString().padStart(numStr.length, '0')
    return `${prefix}${paddedNum}`
  }
  return currentBl
}

// ==========================================
// Search Options Merging
// ==========================================

export function mergeSearchOptions<T extends string>(
  existing: T[],
  defaults: T[],
  current?: T
): T[] {
  const set = new Set<T>([...existing, ...defaults])
  if (current) set.add(current)
  return Array.from(set).sort()
}

export const DANONE_CATALOG: CatalogProduct[] = [
  { ref: 'C1035', code: '1010', codeBarre: '6111025001010', nom: 'Salim Fraise 110g', pu1: 2.20, pu2: 2.10, pu3: 2.05, pu4: 2.00, pMin: 2.00, tva: 0, pCarton: 24 },
  { ref: 'C1180', code: '1022', codeBarre: '6111025001022', nom: 'Jibi Banane 110g', pu1: 2.20, pu2: 2.10, pu3: 2.05, pu4: 2.00, pMin: 2.00, tva: 0, pCarton: 24 },
  { ref: 'C2001', code: '1160', codeBarre: '6111025001160', nom: 'Jamila Boisson 170g', pu1: 3.20, pu2: 3.10, pu3: 3.05, pu4: 3.00, pMin: 2.90, tva: 0, pCarton: 20 },
  { ref: 'C1230', code: '1230', codeBarre: '6111025001230', nom: 'Activia Nature 110g', pu1: 3.50, pu2: 3.40, pu3: 3.35, pu4: 3.30, pMin: 3.20, tva: 0, pCarton: 16 },
  { ref: 'C1290', code: '1290', codeBarre: '6111025001290', nom: 'Danette Chocolat 90g', pu1: 3.20, pu2: 3.10, pu3: 3.05, pu4: 3.00, pMin: 2.90, tva: 0, pCarton: 24 },
  { ref: 'C1340', code: '1340', codeBarre: '6111025001340', nom: 'Danino Fraise x4', pu1: 5.50, pu2: 5.35, pu3: 5.25, pu4: 5.15, pMin: 5.00, tva: 0, pCarton: 12 },
  { ref: 'C1001', code: '2001', codeBarre: '6111025002001', nom: 'Lait Centrale Pasteurisé 1/2L', pu1: 3.80, pu2: 3.70, pu3: 3.65, pu4: 3.60, pMin: 3.50, tva: 0, pCarton: 30 },
  { ref: 'C1192', code: '2050', codeBarre: '6111025002050', nom: 'Lait Centrale UHT 1L', pu1: 9.50, pu2: 9.30, pu3: 9.20, pu4: 9.10, pMin: 8.90, tva: 0, pCarton: 12 },
]

export const SEED_CONSULT_BLS: ConsultBL[] = [
  { id: '1', codeClient: '1330', client: 'ZAKARIA EL BARKANI /EVR06501500107', blNo: '33-268478', date: '08/10/2026', heure: '13:32:31', dureeMinutes: 7.00, bc: '', totalHt: 1006.35, totalTtc: 1083.04, status: 'regle', selected: true, canal: 'vendeur', vendeur: '105: SAID KENCHOUR' },
  { id: '2', codeClient: '1331', client: 'MOHAMED BOUYRIG (Comptoir)', blNo: '33-268477', date: '08/10/2026', heure: '13:20:18', dureeMinutes: 1.00, bc: '', totalHt: 91.14, totalTtc: 109.37, status: 'regle', selected: true, canal: 'depot', vendeur: 'COMPTOIR DEPOT' },
  { id: '3', codeClient: '1332', client: 'HASSAN BOUY (Expédition Camion)', blNo: '33-268476', date: '08/10/2026', heure: '13:17:53', dureeMinutes: 2.00, bc: '', totalHt: 182.50, totalTtc: 210.12, status: 'regle', selected: true, canal: 'chauffeur', chauffeur: 'MOHAMED CHAUFFEUR', matricule: '14-A-5521' },
  { id: '4', codeClient: '4456', client: 'MOURAD CHAALA', blNo: '33-268475', date: '08/10/2026', heure: '13:14:21', dureeMinutes: 4.00, bc: '', totalHt: 407.02, totalTtc: 488.42, status: 'regle', selected: true, canal: 'vendeur', vendeur: '027: ABDELAILAH BOUKATCHA' },
  { id: '5', codeClient: '4458', client: 'ABDELKADER EL MAJDOUB (Dépôt)', blNo: '33-268474', date: '08/10/2026', heure: '13:04:37', dureeMinutes: 4.00, bc: '', totalHt: 283.22, totalTtc: 307.38, status: 'regle', selected: true, canal: 'depot', vendeur: 'COMPTOIR DEPOT' },
  { id: '6', codeClient: '1338', client: 'RACHID SAKOURI (Livraison Chauffeur)', blNo: '33-268473', date: '08/10/2026', heure: '12:51:52', dureeMinutes: 3.00, bc: '', totalHt: 487.58, totalTtc: 520.22, status: 'regle', selected: true, canal: 'chauffeur', chauffeur: 'AHMED CHAUFFEUR', matricule: '08-B-3109' },
  { id: '7', codeClient: '5090', client: 'Hmida el amrani /EVR06501500122', blNo: '33-268472', date: '08/10/2026', heure: '12:37:30', dureeMinutes: 7.00, bc: '', totalHt: 608.63, totalTtc: 685.56, status: 'regle', selected: true, canal: 'vendeur', vendeur: '082: DAFOUNE ISSAM' },
  { id: '8', codeClient: '1307', client: 'AHMED MAHOJBI (Enlèvement Dépôt)', blNo: '33-268471', date: '08/10/2026', heure: '12:26:57', dureeMinutes: 2.00, bc: '', totalHt: 303.24, totalTtc: 307.89, status: 'regle', selected: true, canal: 'depot', vendeur: 'COMPTOIR DEPOT' },
  { id: '9', codeClient: '1340', client: 'SALAM AKHNOUSS (Agence)', blNo: '33-268470', date: '08/10/2026', heure: '12:17:21', dureeMinutes: 1.00, bc: '', totalHt: 363.73, totalTtc: 436.48, status: 'regle', selected: true, canal: 'vendeur', vendeur: '105: SAID KENCHOUR' },
]