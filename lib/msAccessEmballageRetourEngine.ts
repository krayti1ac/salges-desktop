/**
 * MS Access EMBALAGE2025 - Pure TypeScript Business Engine
 * =========================================================
 * Reconstitution fidèle du formulaire [general] et des sous-formulaires/requêtes MS Access:
 *  - [general_retour]           : Emballages vides chargés/expédiés vers l'Usine Danone (et bons d'usine)
 *  - [general_grossiste]        : Ligne 1 = Report Reste Veille (DEPOT BOUZAZAR) + Retours soir des tournées & grossistes
 *  - [general_reste_garage]     : Stock physique restant le soir dans le dépôt / garage Bouzazar
 *  - [bon_embalage]             : Bons d'expédition usine par palettes (_u × piles × hauteur _q) + transfert automatique vers [general_retour]
 *  - [total] / [teste] / [total_mois] / [general-periode] / [general-periode_mekhnass] : Analyses & audits multi-périodes
 *
 * Formule d'équilibre MS Access (Requête [total]):
 *  Solde(X) = - Somme(Grossiste.X) + Somme(RetourUsine.X) + Somme(ResteGarage.X)
 *  BRUTE    = Solde(C32) + Solde(TER) + Solde(C_POIS) + Solde(T_HAUT)
 *  Un solde = 0 signifie que 100% du stock (Veille + Retours tournées) est justifié par (Envoi Usine + Reste Garage).
 */

import rawSeed from '@/lib/emballage-2025-seed.json'
import { safeLocalStorageGetItem, safeLocalStorageSetItem } from '@/lib/safe-storage'
import {
  findEmballageRecord,
  getEmballageAbbreviation,
  getEmballagesTable,
  type EmballageRecord,
} from '@/lib/user-emballages'
import { getChauffeursList } from '@/lib/user-chauffeurs'

export interface EmballageCamionRef {
  id: number
  camion: string
  c32_q?: number
  ter_q?: number
  pa_q?: number
  cPois_q?: number
  tHaut_q?: number
  cLait_q?: number
}

export interface EmballageConvoyeurRef {
  id: number
  nom: string
  camionId: number
}

export interface EmballageClientRef {
  id: number
  nom: string
  type: string
}

export interface EmballageRetourRow {
  id: number | string
  camionId: number
  camionNom: string
  c32: number      // [g] C32 (Casier 24)
  ter: number      // [h] TER (D40 HAUT)
  pa: number       // [i] PA (PALETTES)
  cPois: number    // [TETRAPOISSON_R] Casier Tetra Poisson
  tHaut: number    // [TETRA_R] Tetra Haut / C.PLF
  cLait: number    // [cassie_a_laitr] Casier à Lait
  detail: string   // [DETAIL] Chauffeur / Convoyeur / Note
  dateRetour: string
  sourceBonNum?: number
}

export type EmballageKey = 'c32' | 'ter' | 'pa' | 'cPois' | 'tHaut' | 'cLait'

export interface EmballageGrossisteRow {
  id: number | string
  clientId: number
  clientNom: string
  c32: number      // [a] C32
  ter: number      // [b] TER
  pa: number       // [c] PA
  cPois: number    // [TETRAPOISSON]
  tHaut: number    // [TETRA]
  cLait: number    // [cassie_a_lait]
  /** Ventilation facultative : caisses vides (خاوية) + pleines invendues (بها سلع) */
  vides?: Partial<Record<EmballageKey, number>>
  pleines?: Partial<Record<EmballageKey, number>>
}

export interface EmballageResteGarageRow {
  id: number | string
  c32: number      // [j] C32
  ter: number      // [k] TER
  pa: number       // [l] PA
  cPois: number    // [TETRAPOISSON_G]
  tHaut: number    // [TETRA_G]
  cLait: number    // [cassie_a_lait]
  detail: string
}

export interface EmballageGeneralDocument {
  idGeneral: number
  date: string      // DD/MM/YYYY
  valida: boolean
  retours: EmballageRetourRow[]
  grossistes: EmballageGrossisteRow[]
  resteGarage: EmballageResteGarageRow[]
}

export interface BonEmballageItem {
  id: string
  numBon: number
  date: string      // DD/MM/YYYY
  convoyeurId: number
  convoyeurNom: string
  camionId: number
  camionNom: string
  emailFait: boolean
  c32: number
  ter: number
  pa: number
  cPois: number
  tHaut: number
  cLait: number
  c32_u: number
  ter_u: number
  pa_u: number
  cPois_u: number
  tHaut_u: number
  cLait_u: number
  c32_q: number
  ter_q: number
  pa_q: number
  cPois_q: number
  tHaut_q: number
  cLait_q: number
  vrac?: Partial<Record<Exclude<EmballageKey, 'pa'>, number>>
  detail?: string
}

export interface EmballageTotalsGroup {
  c32: number
  ter: number
  pa: number
  cPois: number
  tHaut: number
  cLait: number
  totalG: number
  brute: number // c32 + ter + cPois + tHaut (casiers hors palettes & casier lait)
}

export interface EmballageDailyBalance {
  retourTotals: EmballageTotalsGroup
  grossisteTotals: EmballageTotalsGroup
  veilleTotals: EmballageTotalsGroup
  tourneesTotals: EmballageTotalsGroup
  resteGarageTotals: EmballageTotalsGroup
  balance: {
    c32: number
    ter: number
    pa: number
    cPois: number
    tHaut: number
    cLait: number
    brute: number
    totalG: number
  }
}

export interface EmballagePriceMap {
  c32: number
  ter: number
  pa: number
  cPois: number
  tHaut: number
  cLait: number
}

export interface EmballageDailyValuation {
  prices: EmballagePriceMap
  retourDH: number
  grossisteDH: number
  veilleDH: number
  tourneesDH: number
  resteGarageDH: number
  balanceDH: number
}

export const DEFAULT_EMBALLAGE_PRICES: EmballagePriceMap = {
  c32: 24,    // T02 slot 1 (code 100: CASIER 24)
  ter: 48,    // T02 slot 2 (code 200: D40 HAUT)
  cPois: 24,  // T02 slot 4 (code 251: Casier Tetra)
  tHaut: 32,  // T02 slot 3 (code 250: C.PLF / Tetra Haut)
  pa: 200,    // T02 slot 5 (code 252: PALETTE EN BOIS)
  cLait: 27,  // T02 slot 7 (code 335: C. A LAIT)
}

export const STACKS_PER_PALLET = {
  c32: 8,
  ter: 8,
  cPois: 10,
  tHaut: 8,
  cLait: 10,
} as const

export const SAISIE_STORAGE_KEY = 'salges_emballages_saisie_najah_v2'
export const LEGACY_SAISIE_STORAGE_KEY = 'salges_emballages_saisie_najah_v1'
export const NAJAH_BRIDGE_STORAGE_KEY = 'salges_emballages_najah_bridge_v1'
export const NAJAH_BRIDGE_EVENT = 'salges_emballages_saisie_updated'

interface SeedPayloadShape {
  camions: EmballageCamionRef[]
  convoyeurs: EmballageConvoyeurRef[]
  clients: EmballageClientRef[]
  documents: EmballageGeneralDocument[]
  bonsEmballage: BonEmballageItem[]
}

const seedData = rawSeed as unknown as SeedPayloadShape

export const EMBALLAGE_CAMIONS: EmballageCamionRef[] = Array.isArray(seedData.camions)
  ? seedData.camions
  : []

export const EMBALLAGE_CONVOYEURS: EmballageConvoyeurRef[] = Array.isArray(seedData.convoyeurs)
  ? seedData.convoyeurs
  : []

export const EMBALLAGE_CLIENTS: EmballageClientRef[] = Array.isArray(seedData.clients)
  ? seedData.clients
  : []

export const SEED_EMBALLAGE_DOCUMENTS: EmballageGeneralDocument[] = Array.isArray(seedData.documents)
  ? seedData.documents
  : []

export const SEED_BONS_EMBALLAGE: BonEmballageItem[] = Array.isArray(seedData.bonsEmballage)
  ? seedData.bonsEmballage
  : []

// ========================
// DATE HELPERS (jj/mm/aaaa)
// ========================

export function parseAccessDate(dateStr: string): Date | null {
  const s = String(dateStr || '').trim()
  if (!s) return null

  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/)
  if (dmy) {
    const day = Number(dmy[1])
    const month = Number(dmy[2])
    const year = Number(dmy[3])
    const dt = new Date(year, month - 1, day)
    if (!Number.isNaN(dt.getTime())) return dt
  }

  const iso = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/)
  if (iso) {
    const year = Number(iso[1])
    const month = Number(iso[2])
    const day = Number(iso[3])
    const dt = new Date(year, month - 1, day)
    if (!Number.isNaN(dt.getTime())) return dt
  }

  return null
}

export function toIsoDateString(dateStr: string): string {
  const dt = parseAccessDate(dateStr)
  if (!dt) return ''
  const y = dt.getFullYear()
  const m = String(dt.getMonth() + 1).padStart(2, '0')
  const d = String(dt.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function toAccessDateString(dateStr: string): string {
  const dt = parseAccessDate(dateStr)
  if (!dt) return String(dateStr || '')
  const d = String(dt.getDate()).padStart(2, '0')
  const m = String(dt.getMonth() + 1).padStart(2, '0')
  const y = dt.getFullYear()
  return `${d}/${m}/${y}`
}

export function compareAccessDates(a: string, b: string): number {
  const da = parseAccessDate(a)
  const db = parseAccessDate(b)
  if (da && db) return da.getTime() - db.getTime()
  if (da) return 1
  if (db) return -1
  return String(a || '').localeCompare(String(b || ''))
}

export function isDateInRange(dateStr: string, startStr?: string, endStr?: string): boolean {
  const target = parseAccessDate(dateStr)
  if (!target) return true
  const t = target.getTime()
  if (startStr) {
    const start = parseAccessDate(startStr)
    if (start && t < start.getTime()) return false
  }
  if (endStr) {
    const end = parseAccessDate(endStr)
    if (end && t > end.getTime()) return false
  }
  return true
}

export function getWeekKeyAndRange(dateStr: string): {
  weekKey: string
  label: string
  startIso: string
  endIso: string
} {
  const dt = parseAccessDate(dateStr)
  if (!dt) {
    return { weekKey: '0000-S00', label: 'Semaine inconnue', startIso: '', endIso: '' }
  }
  // Semaine Lundi -> Dimanche
  const temp = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate())
  const dayNum = (temp.getDay() + 6) % 7 // Lundi=0 .. Dimanche=6
  const monday = new Date(temp)
  monday.setDate(temp.getDate() - dayNum)
  const sunday = new Date(monday)
  sunday.setDate(monday.getDate() + 6)

  // ISO week number
  const thu = new Date(monday)
  thu.setDate(monday.getDate() + 3)
  const firstJan = new Date(thu.getFullYear(), 0, 1)
  const weekNo = Math.ceil(((thu.getTime() - firstJan.getTime()) / 86400000 + 1) / 7)

  const pad = (n: number) => String(n).padStart(2, '0')
  const startDisp = `${pad(monday.getDate())}/${pad(monday.getMonth() + 1)}`
  const endDisp = `${pad(sunday.getDate())}/${pad(sunday.getMonth() + 1)}/${sunday.getFullYear()}`
  const startIso = `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}`
  const endIso = `${sunday.getFullYear()}-${pad(sunday.getMonth() + 1)}-${pad(sunday.getDate())}`
  const weekKey = `${thu.getFullYear()}-S${pad(weekNo)}`

  return {
    weekKey,
    label: `Sem. ${pad(weekNo)} (${startDisp} → ${endDisp})`,
    startIso,
    endIso,
  }
}

export function getMonthKeyAndLabel(dateStr: string): { monthKey: string; label: string } {
  const dt = parseAccessDate(dateStr)
  if (!dt) return { monthKey: '0000-00', label: 'Mois inconnu' }
  const m = String(dt.getMonth() + 1).padStart(2, '0')
  const y = dt.getFullYear()
  const monthsFr = [
    'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
    'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
  ]
  return {
    monthKey: `${y}-${m}`,
    label: `${monthsFr[dt.getMonth()]} ${y}`,
  }
}

// ========================
// TOTALS, BALANCE & DH VALUATION
// ========================

export function emptyTotalsGroup(): EmballageTotalsGroup {
  return { c32: 0, ter: 0, pa: 0, cPois: 0, tHaut: 0, cLait: 0, totalG: 0, brute: 0 }
}

export function sumTotals(
  items: Array<{ c32: number; ter: number; pa: number; cPois: number; tHaut: number; cLait: number }>
): EmballageTotalsGroup {
  let c32 = 0, ter = 0, pa = 0, cPois = 0, tHaut = 0, cLait = 0
  for (const item of items) {
    c32 += Number(item.c32) || 0
    ter += Number(item.ter) || 0
    pa += Number(item.pa) || 0
    cPois += Number(item.cPois) || 0
    tHaut += Number(item.tHaut) || 0
    cLait += Number(item.cLait) || 0
  }
  return {
    c32,
    ter,
    pa,
    cPois,
    tHaut,
    cLait,
    totalG: c32 + ter + pa + cPois + tHaut + cLait,
    brute: c32 + ter + cPois + tHaut,
  }
}

/**
 * Évalue une expression simple de comptage (ex: "40+12" -> 52) pour accélérer la saisie quai soir
 */
export function parseQuantityInput(raw: string | number): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? Math.max(0, Math.round(raw)) : 0
  }
  const cleaned = String(raw || '').trim()
  if (!cleaned) return 0
  const parts = cleaned.split('+').map((p) => {
    const n = parseFloat(p.replace(/[^\d.\-]/g, ''))
    return Number.isFinite(n) ? n : 0
  })
  const sum = parts.reduce((acc, v) => acc + v, 0)
  return Math.max(0, Math.round(sum))
}

export function sumVidesPleinesTotals(rows: EmballageGrossisteRow[]): {
  hasBreakdown: boolean
  vides: EmballageTotalsGroup
  pleines: EmballageTotalsGroup
} {
  let hasBreakdown = false
  const vRows: Array<Record<EmballageKey, number>> = []
  const pRows: Array<Record<EmballageKey, number>> = []

  rows.forEach((r, idx) => {
    if (isVeilleCarryoverRow(r, idx)) return
    if (r.vides || r.pleines) {
      hasBreakdown = true
      vRows.push({
        c32: Number(r.vides?.c32) || 0,
        ter: Number(r.vides?.ter) || 0,
        pa: Number(r.vides?.pa) || 0,
        cPois: Number(r.vides?.cPois) || 0,
        tHaut: Number(r.vides?.tHaut) || 0,
        cLait: Number(r.vides?.cLait) || 0,
      })
      pRows.push({
        c32: Number(r.pleines?.c32) || 0,
        ter: Number(r.pleines?.ter) || 0,
        pa: Number(r.pleines?.pa) || 0,
        cPois: Number(r.pleines?.cPois) || 0,
        tHaut: Number(r.pleines?.tHaut) || 0,
        cLait: Number(r.pleines?.cLait) || 0,
      })
    }
  })

  return {
    hasBreakdown,
    vides: sumTotals(vRows),
    pleines: sumTotals(pRows),
  }
}

export function isVeilleCarryoverRow(row: EmballageGrossisteRow, index: number): boolean {
  const nom = String(row.clientNom || '').toUpperCase().trim()
  return index === 0 && (row.clientId === 51 || nom.includes('BOUZAZAR'))
}

export function calculateDailyBalance(doc: EmballageGeneralDocument): EmballageDailyBalance {
  const ret = sumTotals(doc.retours || [])
  const grossistes = doc.grossistes || []
  const gro = sumTotals(grossistes)
  const gar = sumTotals(doc.resteGarage || [])

  const veilleRows = grossistes.filter((r, idx) => isVeilleCarryoverRow(r, idx))
  const tourneeRows = grossistes.filter((r, idx) => !isVeilleCarryoverRow(r, idx))
  const veilleTotals = sumTotals(veilleRows)
  const tourneesTotals = sumTotals(tourneeRows)

  const c32 = -gro.c32 + ret.c32 + gar.c32
  const ter = -gro.ter + ret.ter + gar.ter
  const pa = -gro.pa + ret.pa + gar.pa
  const cPois = -gro.cPois + ret.cPois + gar.cPois
  const tHaut = -gro.tHaut + ret.tHaut + gar.tHaut
  const cLait = -gro.cLait + ret.cLait + gar.cLait
  const brute = c32 + ter + cPois + tHaut
  const totalG = c32 + ter + pa + cPois + tHaut + cLait

  return {
    retourTotals: ret,
    grossisteTotals: gro,
    veilleTotals,
    tourneesTotals,
    resteGarageTotals: gar,
    balance: { c32, ter, pa, cPois, tHaut, cLait, brute, totalG },
  }
}

/**
 * Résout dynamiquement les prix unitaires DH depuis le référentiel [T02 Emballages]
 */
export function resolveEmballagePrices(emballagesTable: EmballageRecord[] = []): EmballagePriceMap {
  if (!Array.isArray(emballagesTable) || emballagesTable.length === 0) {
    return { ...DEFAULT_EMBALLAGE_PRICES }
  }

  const findPrix = (slot: number, code: string, fallback: number): number => {
    const match = emballagesTable.find(
      (e) => e.slotIndex === slot || String(e.code).trim() === code
    )
    return match && typeof match.prix === 'number' && !Number.isNaN(match.prix)
      ? match.prix
      : fallback
  }

  return {
    c32: findPrix(1, '100', DEFAULT_EMBALLAGE_PRICES.c32),
    ter: findPrix(2, '200', DEFAULT_EMBALLAGE_PRICES.ter),
    tHaut: findPrix(3, '250', DEFAULT_EMBALLAGE_PRICES.tHaut),
    cPois: findPrix(4, '251', DEFAULT_EMBALLAGE_PRICES.cPois),
    pa: findPrix(5, '252', DEFAULT_EMBALLAGE_PRICES.pa),
    cLait: findPrix(7, '335', DEFAULT_EMBALLAGE_PRICES.cLait),
  }
}

export function computeGroupValuationDH(
  g: { c32: number; ter: number; pa: number; cPois: number; tHaut: number; cLait: number },
  prices: EmballagePriceMap
): number {
  return (
    (Number(g.c32) || 0) * prices.c32 +
    (Number(g.ter) || 0) * prices.ter +
    (Number(g.pa) || 0) * prices.pa +
    (Number(g.cPois) || 0) * prices.cPois +
    (Number(g.tHaut) || 0) * prices.tHaut +
    (Number(g.cLait) || 0) * prices.cLait
  )
}

export function calculateDailyValuation(
  bal: EmballageDailyBalance,
  prices: EmballagePriceMap
): EmballageDailyValuation {
  return {
    prices,
    retourDH: computeGroupValuationDH(bal.retourTotals, prices),
    grossisteDH: computeGroupValuationDH(bal.grossisteTotals, prices),
    veilleDH: computeGroupValuationDH(bal.veilleTotals, prices),
    tourneesDH: computeGroupValuationDH(bal.tourneesTotals, prices),
    resteGarageDH: computeGroupValuationDH(bal.resteGarageTotals, prices),
    balanceDH: computeGroupValuationDH(bal.balance, prices),
  }
}

// ========================
// BON D'EMBALLAGE USINE & PALLET CALCULATOR
// ========================

export type BonVracKey = Exclude<EmballageKey, 'pa'>

const BON_STACK_CONFIG: Array<{
  key: BonVracKey
  uKey: keyof BonEmballageItem
  qKey: keyof BonEmballageItem
  stacks: number
}> = [
  { key: 'c32', uKey: 'c32_u', qKey: 'c32_q', stacks: STACKS_PER_PALLET.c32 },
  { key: 'ter', uKey: 'ter_u', qKey: 'ter_q', stacks: STACKS_PER_PALLET.ter },
  { key: 'cPois', uKey: 'cPois_u', qKey: 'cPois_q', stacks: STACKS_PER_PALLET.cPois },
  { key: 'tHaut', uKey: 'tHaut_u', qKey: 'tHaut_q', stacks: STACKS_PER_PALLET.tHaut },
  { key: 'cLait', uKey: 'cLait_u', qKey: 'cLait_q', stacks: STACKS_PER_PALLET.cLait },
]

/**
 * Calcule le vrac (casiers isolés ajoutés en sus des palettes complètes)
 */
export function getBonVracCount(bon: BonEmballageItem, key: BonVracKey): number {
  if (bon.vrac && typeof bon.vrac[key] === 'number') {
    return Math.max(0, bon.vrac[key] || 0)
  }
  const cfg = BON_STACK_CONFIG.find((c) => c.key === key)
  if (!cfg) return 0
  const u = Number(bon[cfg.uKey]) || 0
  const q = Number(bon[cfg.qKey]) || 0
  if (u <= 0) return Number(bon[key]) || 0
  const baseFromPallets = u * cfg.stacks * (q || 1)
  return Math.max(0, (Number(bon[key]) || 0) - baseFromPallets)
}

/**
 * Calcul automatique des casiers & palettes conformément au sous-formulaire [bon_embalage_detail]:
 *  - c32    = c32_u × 8 × c32_q + vrac.c32
 *  - ter    = ter_u × 8 × ter_q + vrac.ter
 *  - tHaut  = tHaut_u × 8 × tHaut_q + vrac.tHaut
 *  - cPois  = cPois_u × 10 × cPois_q + vrac.cPois
 *  - cLait  = cLait_u × 10 × cLait_q + vrac.cLait
 *  - pa     = (c32_u + ter_u + cPois_u + tHaut_u + cLait_u) + pa_u
 */
export function computeBonTotalsFromPiles(bon: BonEmballageItem): BonEmballageItem {
  const c32_u = Number(bon.c32_u) || 0
  const ter_u = Number(bon.ter_u) || 0
  const cPois_u = Number(bon.cPois_u) || 0
  const tHaut_u = Number(bon.tHaut_u) || 0
  const cLait_u = Number(bon.cLait_u) || 0
  const pa_u = Number(bon.pa_u) || 0

  const nextVrac: Partial<Record<BonVracKey, number>> = {
    c32: getBonVracCount(bon, 'c32'),
    ter: getBonVracCount(bon, 'ter'),
    cPois: getBonVracCount(bon, 'cPois'),
    tHaut: getBonVracCount(bon, 'tHaut'),
    cLait: getBonVracCount(bon, 'cLait'),
  }

  const calcCol = (u: number, q: number, stacks: number, vracVal: number) =>
    u > 0 ? u * stacks * (q || 1) + vracVal : vracVal

  return {
    ...bon,
    vrac: nextVrac,
    c32: calcCol(c32_u, Number(bon.c32_q) || 0, STACKS_PER_PALLET.c32, nextVrac.c32 || 0),
    ter: calcCol(ter_u, Number(bon.ter_q) || 0, STACKS_PER_PALLET.ter, nextVrac.ter || 0),
    cPois: calcCol(cPois_u, Number(bon.cPois_q) || 0, STACKS_PER_PALLET.cPois, nextVrac.cPois || 0),
    tHaut: calcCol(tHaut_u, Number(bon.tHaut_q) || 0, STACKS_PER_PALLET.tHaut, nextVrac.tHaut || 0),
    cLait: calcCol(cLait_u, Number(bon.cLait_q) || 0, STACKS_PER_PALLET.cLait, nextVrac.cLait || 0),
    pa: c32_u + ter_u + cPois_u + tHaut_u + cLait_u + pa_u,
  }
}

export function formatBonEmailBody(
  bon: BonEmballageItem,
  prices: EmballagePriceMap = DEFAULT_EMBALLAGE_PRICES,
  emballagesTable?: EmballageRecord[]
): string {
  const table = emballagesTable && emballagesTable.length > 0 ? emballagesTable : getEmballagesTable()
  const labelFor = (slot: number, code: string, fallbackAbbr: string, fallbackNom: string) => {
    const rec = findEmballageRecord(slot, table) || findEmballageRecord(code, table)
    const abbr = getEmballageAbbreviation(rec, fallbackAbbr)
    const nom = rec?.nom || fallbackNom
    return `${abbr} (${nom})`
  }
  const valDH = computeGroupValuationDH(bon, prices)
  const lines = [
    `EXPÉDITION EMBALLAGES VIDES USINE DANONE — SALGES NADOR`,
    `==========================================================`,
    `Bon N° : ${bon.numBon}`,
    `Date   : ${toAccessDateString(bon.date)}`,
    `Camion : ${bon.camionNom || `#${bon.camionId}`}`,
    `Chauffeur / Convoyeur : ${bon.convoyeurNom || '—'}`,
    `----------------------------------------------------------`,
  ]
  if (bon.c32 > 0) lines.push(`• ${labelFor(1, '100', 'C24', 'CASIER 24').padEnd(24)} : ${bon.c32} u. (${bon.c32_u} pal.)`)
  if (bon.ter > 0) lines.push(`• ${labelFor(2, '200', 'D40', 'D40 HAUT').padEnd(24)} : ${bon.ter} u. (${bon.ter_u} pal.)`)
  if (bon.tHaut > 0) lines.push(`• ${labelFor(3, '250', 'C.PLF', 'C.PLF').padEnd(24)} : ${bon.tHaut} u. (${bon.tHaut_u} pal.)`)
  if (bon.cPois > 0) lines.push(`• ${labelFor(4, '251', 'TETRA', 'Casier Tetra').padEnd(24)} : ${bon.cPois} u. (${bon.cPois_u} pal.)`)
  if (bon.cLait > 0) lines.push(`• ${labelFor(7, '335', 'CAL', 'C. A LAIT').padEnd(24)} : ${bon.cLait} u. (${bon.cLait_u} pal.)`)
  lines.push(`• ${labelFor(5, '252', 'PA', 'PALETTE EN BOIS').padEnd(24)} : ${bon.pa} pal.`)
  lines.push(`----------------------------------------------------------`)
  lines.push(`Valorisation Totale  : ${valDH.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} DH`)
  lines.push(`Contrôleur Dépôt Bouzazar : Najah`)
  return lines.join('\n')
}

export function getCamionDefaults(camionId: number, camionsList: EmballageCamionRef[] = EMBALLAGE_CAMIONS) {
  const found = camionsList.find((c) => c.id === camionId)
  return {
    camionId: found?.id || camionId || 362,
    camionNom: found?.camion || '',
    c32_q: found?.c32_q || 16,
    ter_q: found?.ter_q || 13,
    pa_q: found?.pa_q || 10,
    cPois_q: found?.cPois_q || 19,
    tHaut_q: found?.tHaut_q || 16,
    cLait_q: found?.cLait_q || 8,
  }
}

/**
 * Convertit les bons d'emballage usine d'une journée en lignes [general_retour]
 */
export function convertBonsToRetourRows(
  bonsForDate: BonEmballageItem[],
  dateStr: string
): EmballageRetourRow[] {
  return bonsForDate.map((bon) => ({
    id: `bon-ret-${bon.numBon}-${bon.id}`,
    camionId: bon.camionId,
    camionNom: bon.camionNom || '',
    c32: Number(bon.c32) || 0,
    ter: Number(bon.ter) || 0,
    pa: Number(bon.pa) || 0,
    cPois: Number(bon.cPois) || 0,
    tHaut: Number(bon.tHaut) || 0,
    cLait: Number(bon.cLait) || 0,
    detail: `Bon N° ${bon.numBon}${bon.convoyeurNom ? ` • ${bon.convoyeurNom}` : ''}${bon.camionNom ? ` (${bon.camionNom})` : ''}`,
    dateRetour: dateStr,
    sourceBonNum: bon.numBon,
  }))
}

/**
 * Synchronise automatiquement les lignes [general_retour] liées à des bons d'usine (sourceBonNum)
 * lorsqu'un bon est modifié ou supprimé, tout en conservant les lignes saisies manuellement.
 */
export function syncDocumentRetoursWithBons(
  doc: EmballageGeneralDocument,
  allBons: BonEmballageItem[]
): EmballageGeneralDocument {
  const hasLinkedBons = (doc.retours || []).some((r) => Boolean(r.sourceBonNum))
  if (!hasLinkedBons) return doc

  const docDateKey = toAccessDateString(doc.date)
  const dayBons = allBons.filter((b) => toAccessDateString(b.date) === docDateKey)
  const generated = convertBonsToRetourRows(dayBons, doc.date)
  const manualRows = (doc.retours || []).filter((r) => !r.sourceBonNum)

  return {
    ...doc,
    retours: [...generated, ...manualRows],
  }
}

// ========================
// CARRYOVER & NEW DOCUMENT
// ========================

/**
 * Calcule le prochain jour ouvré (J+1 ouvré) au format DD/MM/YYYY en sautant le vendredi
 * (jour de repos hebdomadaire au dépôt Nador) ainsi que toute date déjà présente.
 */
export function getNextWorkingEmballageDate(
  latestDateStr?: string,
  existingDates: string[] = []
): string {
  const existingSet = new Set(existingDates.map((d) => toAccessDateString(d)))
  const baseDate = parseAccessDate(latestDateStr || '') || new Date()
  const cursor = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate())

  for (let guard = 0; guard < 30; guard++) {
    cursor.setDate(cursor.getDate() + 1)
    if (cursor.getDay() === 5) continue // Vendredi = repos hebdomadaire
    const d = String(cursor.getDate()).padStart(2, '0')
    const m = String(cursor.getMonth() + 1).padStart(2, '0')
    const y = cursor.getFullYear()
    const candidate = `${d}/${m}/${y}`
    if (!existingSet.has(candidate)) {
      return candidate
    }
  }

  const d = String(cursor.getDate()).padStart(2, '0')
  const m = String(cursor.getMonth() + 1).padStart(2, '0')
  return `${d}/${m}/${cursor.getFullYear()}`
}

export function findPreviousDocument(
  docs: EmballageGeneralDocument[],
  targetDateStr: string
): EmballageGeneralDocument | null {
  const targetDt = parseAccessDate(targetDateStr)
  const sorted = [...docs].sort((a, b) => compareAccessDates(a.date, b.date))
  if (!targetDt) {
    return sorted.length > 0 ? sorted[sorted.length - 1] : null
  }
  let candidate: EmballageGeneralDocument | null = null
  for (const doc of sorted) {
    const dt = parseAccessDate(doc.date)
    if (dt && dt.getTime() < targetDt.getTime()) {
      candidate = doc
    }
  }
  return candidate
}

/**
 * Injecte ou met à jour la Ligne 1 (DEPOT BOUZAZAR - Report Veille) avec le Reste Garage de la veille
 */
export function applyVeilleCarryover(
  grossistes: EmballageGrossisteRow[],
  prevDoc: EmballageGeneralDocument | null
): EmballageGrossisteRow[] {
  if (!prevDoc) return grossistes
  const prevGar = sumTotals(prevDoc.resteGarage || [])
  const next = [...grossistes]
  const firstIdx = next.findIndex((r, idx) => isVeilleCarryoverRow(r, idx))

  if (firstIdx >= 0) {
    next[firstIdx] = {
      ...next[firstIdx],
      clientId: 51,
      clientNom: 'DEPOT BOUZAZAR',
      c32: prevGar.c32,
      ter: prevGar.ter,
      pa: prevGar.pa,
      cPois: prevGar.cPois,
      tHaut: prevGar.tHaut,
      cLait: prevGar.cLait,
    }
    return next
  }

  return [
    {
      id: `veille-${Date.now()}`,
      clientId: 51,
      clientNom: 'DEPOT BOUZAZAR',
      c32: prevGar.c32,
      ter: prevGar.ter,
      pa: prevGar.pa,
      cPois: prevGar.cPois,
      tHaut: prevGar.tHaut,
      cLait: prevGar.cLait,
    },
    ...next,
  ]
}

/**
 * Génère un nouveau document journalier avec report automatique du Reste Garage veille
 * et pré-remplissage des tournées habituelles (quantités à 0 pour saisie rapide).
 */
export function createNewEmballageDocument(
  idGeneral: number,
  dateStr: string,
  prevDoc: EmballageGeneralDocument | EmballageGrossisteRow[] | null = null
): EmballageGeneralDocument {
  const prevDocObj = prevDoc && !Array.isArray(prevDoc) ? prevDoc : null
  const prevRows = Array.isArray(prevDoc)
    ? prevDoc
    : prevDocObj?.grossistes || []

  let grossistes: EmballageGrossisteRow[] = prevRows.map((g, idx) => ({
    id: `new-g-${idx}-${Date.now()}`,
    clientId: g.clientId,
    clientNom: g.clientNom,
    c32: 0,
    ter: 0,
    pa: 0,
    cPois: 0,
    tHaut: 0,
    cLait: 0,
  }))

  if (prevDocObj) {
    grossistes = applyVeilleCarryover(grossistes, prevDocObj)
  }

  return {
    idGeneral,
    date: toAccessDateString(dateStr),
    valida: false,
    retours: [],
    grossistes,
    resteGarage: [
      {
        id: `new-rg-${Date.now()}`,
        c32: 0,
        ter: 0,
        pa: 0,
        cPois: 0,
        tHaut: 0,
        cLait: 0,
        detail: '',
      },
    ],
  }
}

// ========================
// PERIOD ANALYTICS QUERIES (Access Queries)
// ========================

export interface PeriodDailySummaryRow {
  idGeneral: number
  date: string
  valida: boolean
  grossisteTotals: EmballageTotalsGroup
  retourTotals: EmballageTotalsGroup
  resteGarageTotals: EmballageTotalsGroup
  balance: EmballageDailyBalance['balance']
  balanceDH: number
}

export function queryPeriodDailyBalances(
  docs: EmballageGeneralDocument[],
  dateStart?: string,
  dateEnd?: string,
  prices: EmballagePriceMap = DEFAULT_EMBALLAGE_PRICES
): PeriodDailySummaryRow[] {
  return [...docs]
    .filter((d) => isDateInRange(d.date, dateStart, dateEnd))
    .sort((a, b) => compareAccessDates(b.date, a.date))
    .map((d) => {
      const bal = calculateDailyBalance(d)
      const val = calculateDailyValuation(bal, prices)
      return {
        idGeneral: d.idGeneral,
        date: d.date,
        valida: d.valida,
        grossisteTotals: bal.grossisteTotals,
        retourTotals: bal.retourTotals,
        resteGarageTotals: bal.resteGarageTotals,
        balance: bal.balance,
        balanceDH: val.balanceDH,
      }
    })
}

export interface PeriodGroupSummaryRow {
  key: string
  label: string
  daysCount: number
  grossistes: EmballageTotalsGroup
  retours: EmballageTotalsGroup
  resteGarage: EmballageTotalsGroup
  balanceBrute: number
  balanceDH: number
}

function aggregateDocsByKey(
  docs: EmballageGeneralDocument[],
  keyFn: (doc: EmballageGeneralDocument) => { key: string; label: string },
  prices: EmballagePriceMap
): PeriodGroupSummaryRow[] {
  const map = new Map<
    string,
    {
      label: string
      daysCount: number
      gro: EmballageTotalsGroup
      ret: EmballageTotalsGroup
      gar: EmballageTotalsGroup
      balanceBrute: number
      balanceDH: number
    }
  >()

  const addGroup = (target: EmballageTotalsGroup, src: EmballageTotalsGroup) => {
    target.c32 += src.c32
    target.ter += src.ter
    target.pa += src.pa
    target.cPois += src.cPois
    target.tHaut += src.tHaut
    target.cLait += src.cLait
    target.totalG += src.totalG
    target.brute += src.brute
  }

  for (const doc of docs) {
    const { key, label } = keyFn(doc)
    const bal = calculateDailyBalance(doc)
    const val = calculateDailyValuation(bal, prices)
    let entry = map.get(key)
    if (!entry) {
      entry = {
        label,
        daysCount: 0,
        gro: emptyTotalsGroup(),
        ret: emptyTotalsGroup(),
        gar: emptyTotalsGroup(),
        balanceBrute: 0,
        balanceDH: 0,
      }
      map.set(key, entry)
    }
    entry.daysCount += 1
    addGroup(entry.gro, bal.grossisteTotals)
    addGroup(entry.ret, bal.retourTotals)
    addGroup(entry.gar, bal.resteGarageTotals)
    entry.balanceBrute += bal.balance.brute
    entry.balanceDH += val.balanceDH
  }

  return Array.from(map.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([key, v]) => ({
      key,
      label: v.label,
      daysCount: v.daysCount,
      grossistes: v.gro,
      retours: v.ret,
      resteGarage: v.gar,
      balanceBrute: v.balanceBrute,
      balanceDH: v.balanceDH,
    }))
}

export function queryWeeklySummary(
  docs: EmballageGeneralDocument[],
  dateStart?: string,
  dateEnd?: string,
  prices: EmballagePriceMap = DEFAULT_EMBALLAGE_PRICES
): PeriodGroupSummaryRow[] {
  const filtered = docs.filter((d) => isDateInRange(d.date, dateStart, dateEnd))
  return aggregateDocsByKey(
    filtered,
    (d) => {
      const w = getWeekKeyAndRange(d.date)
      return { key: w.weekKey, label: w.label }
    },
    prices
  )
}

export function queryMonthlySummary(
  docs: EmballageGeneralDocument[],
  dateStart?: string,
  dateEnd?: string,
  prices: EmballagePriceMap = DEFAULT_EMBALLAGE_PRICES
): PeriodGroupSummaryRow[] {
  const filtered = docs.filter((d) => isDateInRange(d.date, dateStart, dateEnd))
  return aggregateDocsByKey(
    filtered,
    (d) => {
      const m = getMonthKeyAndLabel(d.date)
      return { key: m.monthKey, label: m.label }
    },
    prices
  )
}

export interface ClientPeriodSummaryRow {
  clientKey: string
  clientNom: string
  passages: number
  c32: number
  ter: number
  pa: number
  cPois: number
  tHaut: number
  cLait: number
  totalG: number
  valeurDH: number
}

export function queryClientPeriodHistory(
  docs: EmballageGeneralDocument[],
  dateStart?: string,
  dateEnd?: string,
  prices: EmballagePriceMap = DEFAULT_EMBALLAGE_PRICES
): ClientPeriodSummaryRow[] {
  const map = new Map<string, ClientPeriodSummaryRow>()
  const filtered = docs.filter((d) => isDateInRange(d.date, dateStart, dateEnd))

  for (const doc of filtered) {
    for (const row of doc.grossistes || []) {
      const nom = String(row.clientNom || `Client #${row.clientId}`).trim()
      const key = nom.toUpperCase()
      let entry = map.get(key)
      if (!entry) {
        entry = {
          clientKey: key,
          clientNom: nom,
          passages: 0,
          c32: 0,
          ter: 0,
          pa: 0,
          cPois: 0,
          tHaut: 0,
          cLait: 0,
          totalG: 0,
          valeurDH: 0,
        }
        map.set(key, entry)
      }
      entry.passages += 1
      entry.c32 += Number(row.c32) || 0
      entry.ter += Number(row.ter) || 0
      entry.pa += Number(row.pa) || 0
      entry.cPois += Number(row.cPois) || 0
      entry.tHaut += Number(row.tHaut) || 0
      entry.cLait += Number(row.cLait) || 0
    }
  }

  return Array.from(map.values())
    .map((e) => ({
      ...e,
      totalG: e.c32 + e.ter + e.pa + e.cPois + e.tHaut + e.cLait,
      valeurDH: computeGroupValuationDH(e, prices),
    }))
    .sort((a, b) => b.valeurDH - a.valeurDH)
}

export interface CamionPeriodSummaryRow {
  camionKey: string
  camionNom: string
  convoyeurNom: string
  bonsCount: number
  retoursCount: number
  c32: number
  ter: number
  pa: number
  cPois: number
  tHaut: number
  cLait: number
  totalG: number
  valeurDH: number
}

export function queryCamionPeriodHistory(
  docs: EmballageGeneralDocument[],
  bons: BonEmballageItem[],
  dateStart?: string,
  dateEnd?: string,
  prices: EmballagePriceMap = DEFAULT_EMBALLAGE_PRICES
): CamionPeriodSummaryRow[] {
  const map = new Map<string, CamionPeriodSummaryRow>()

  const getOrCreate = (camionNom: string, convoyeurNom = '') => {
    const cleanCamion = String(camionNom || '').trim() || 'Non spécifié'
    const key = cleanCamion.toUpperCase()
    let entry = map.get(key)
    if (!entry) {
      entry = {
        camionKey: key,
        camionNom: cleanCamion,
        convoyeurNom: convoyeurNom || '—',
        bonsCount: 0,
        retoursCount: 0,
        c32: 0,
        ter: 0,
        pa: 0,
        cPois: 0,
        tHaut: 0,
        cLait: 0,
        totalG: 0,
        valeurDH: 0,
      }
      map.set(key, entry)
    } else if (convoyeurNom && entry.convoyeurNom === '—') {
      entry.convoyeurNom = convoyeurNom
    }
    return entry
  }

  for (const bon of bons) {
    if (!isDateInRange(bon.date, dateStart, dateEnd)) continue
    const entry = getOrCreate(bon.camionNom || `Camion #${bon.camionId}`, bon.convoyeurNom)
    entry.bonsCount += 1
    entry.c32 += Number(bon.c32) || 0
    entry.ter += Number(bon.ter) || 0
    entry.pa += Number(bon.pa) || 0
    entry.cPois += Number(bon.cPois) || 0
    entry.tHaut += Number(bon.tHaut) || 0
    entry.cLait += Number(bon.cLait) || 0
  }

  // Fallback: si aucun bon n'existe sur une date ayant des retours manuels
  for (const doc of docs) {
    if (!isDateInRange(doc.date, dateStart, dateEnd)) continue
    for (const r of doc.retours || []) {
      if (r.sourceBonNum) continue
      const label = r.camionNom || r.detail || (r.camionId ? `Camion #${r.camionId}` : 'Envoi Usine (Journal)')
      const entry = getOrCreate(label, r.detail)
      entry.retoursCount += 1
      entry.c32 += Number(r.c32) || 0
      entry.ter += Number(r.ter) || 0
      entry.pa += Number(r.pa) || 0
      entry.cPois += Number(r.cPois) || 0
      entry.tHaut += Number(r.tHaut) || 0
      entry.cLait += Number(r.cLait) || 0
    }
  }

  return Array.from(map.values())
    .map((e) => ({
      ...e,
      totalG: e.c32 + e.ter + e.pa + e.cPois + e.tHaut + e.cLait,
      valeurDH: computeGroupValuationDH(e, prices),
    }))
    .sort((a, b) => b.valeurDH - a.valeurDH)
}

export interface EmballageAuditAnomaly {
  idGeneral: number
  date: string
  valida: boolean
  type: 'pending_bons' | 'unvalidated' | 'variance'
  severity: 'high' | 'medium'
  balanceBrute: number
  balanceDH: number
  pendingBonsCount: number
  messageFr: string
  messageAr: string
}

export function queryAuditAnomalies(
  docs: EmballageGeneralDocument[],
  bons: BonEmballageItem[],
  prices: EmballagePriceMap = DEFAULT_EMBALLAGE_PRICES
): EmballageAuditAnomaly[] {
  const anomalies: EmballageAuditAnomaly[] = []

  const sorted = [...docs].sort((a, b) => compareAccessDates(b.date, a.date))
  for (const doc of sorted) {
    const bal = calculateDailyBalance(doc)
    const val = calculateDailyValuation(bal, prices)
    const dateKey = toAccessDateString(doc.date)
    const dayBons = bons.filter((b) => toAccessDateString(b.date) === dateKey)
    const pendingBonsCount =
      dayBons.length > 0 && (doc.retours || []).length === 0 ? dayBons.length : 0

    if (pendingBonsCount > 0) {
      anomalies.push({
        idGeneral: doc.idGeneral,
        date: doc.date,
        valida: doc.valida,
        type: 'pending_bons',
        severity: 'high',
        balanceBrute: bal.balance.brute,
        balanceDH: val.balanceDH,
        pendingBonsCount,
        messageFr: `${pendingBonsCount} bon(s) usine non importé(s) dans [general_retour]`,
        messageAr: `${pendingBonsCount} سند مصنع غير مرحّل إلى جدول الإرجاع`,
      })
    } else if (Math.abs(bal.balance.brute) > 10) {
      anomalies.push({
        idGeneral: doc.idGeneral,
        date: doc.date,
        valida: doc.valida,
        type: 'variance',
        severity: Math.abs(bal.balance.brute) > 100 ? 'high' : 'medium',
        balanceBrute: bal.balance.brute,
        balanceDH: val.balanceDH,
        pendingBonsCount: 0,
        messageFr: `Écart Brute important (${bal.balance.brute > 0 ? '+' : ''}${bal.balance.brute} caisses)`,
        messageAr: `فارق جرد مهم (${bal.balance.brute > 0 ? '+' : ''}${bal.balance.brute} صندوق)`,
      })
    }

    if (!doc.valida) {
      anomalies.push({
        idGeneral: doc.idGeneral,
        date: doc.date,
        valida: doc.valida,
        type: 'unvalidated',
        severity: 'medium',
        balanceBrute: bal.balance.brute,
        balanceDH: val.balanceDH,
        pendingBonsCount,
        messageFr: 'Journée en brouillon (non validée)',
        messageAr: 'يوم قيد الجرد ولم تُعتمد المصادقة عليه',
      })
    }
  }

  return anomalies
}

// ========================
// SAFE STORAGE & INTER-MODULE BRIDGE
// ========================

export interface EmballageSaisiePersistPayload {
  documents: EmballageGeneralDocument[]
  bonsEmballage: BonEmballageItem[]
  updatedAt?: string
}

export function loadSaisieFromSafeStorage(): EmballageSaisiePersistPayload {
  if (typeof window === 'undefined') {
    return { documents: SEED_EMBALLAGE_DOCUMENTS, bonsEmballage: SEED_BONS_EMBALLAGE }
  }
  try {
    const rawV2 = safeLocalStorageGetItem(SAISIE_STORAGE_KEY)
    if (rawV2) {
      const parsed = JSON.parse(rawV2)
      if (parsed && Array.isArray(parsed.documents) && parsed.documents.length > 0) {
        return {
          documents: parsed.documents,
          bonsEmballage: Array.isArray(parsed.bonsEmballage)
            ? parsed.bonsEmballage
            : SEED_BONS_EMBALLAGE,
          updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : undefined,
        }
      }
    }
    const rawV1 = safeLocalStorageGetItem(LEGACY_SAISIE_STORAGE_KEY)
    if (rawV1) {
      const parsed = JSON.parse(rawV1)
      if (Array.isArray(parsed) && parsed.length > 4) {
        return { documents: parsed, bonsEmballage: SEED_BONS_EMBALLAGE }
      }
    }
  } catch {}
  return { documents: SEED_EMBALLAGE_DOCUMENTS, bonsEmballage: SEED_BONS_EMBALLAGE }
}

export function saveSaisieToSafeStorage(
  documents: EmballageGeneralDocument[],
  bonsEmballage: BonEmballageItem[],
  updatedAt?: string
): void {
  if (typeof window === 'undefined') return
  const payload: EmballageSaisiePersistPayload = {
    documents,
    bonsEmballage,
    updatedAt: updatedAt || new Date().toISOString(),
  }
  safeLocalStorageSetItem(SAISIE_STORAGE_KEY, JSON.stringify(payload))
  publishNajahEmballageBridge(documents, bonsEmballage)
}

export interface NajahBridgeSnapshot {
  updatedAt: string
  latestDate: string
  latestIdGeneral: number
  latestResteGarage: EmballageTotalsGroup
  latestEnvoisUsine?: EmballageTotalsGroup
  latestTournees?: EmballageTotalsGroup
  latestBalanceBrute?: number
  byDate: Record<
    string,
    {
      date: string
      valida: boolean
      retours: EmballageTotalsGroup
      grossistes: EmballageTotalsGroup
      resteGarage: EmballageTotalsGroup
      balanceBrute: number
      bonsCount: number
    }
  >
}

export function publishNajahEmballageBridge(
  documents: EmballageGeneralDocument[],
  bonsEmballage: BonEmballageItem[] = []
): void {
  if (typeof window === 'undefined') return
  const sorted = [...documents].sort((a, b) => compareAccessDates(a.date, b.date))
  const latest = sorted[sorted.length - 1]
  const byDate: NajahBridgeSnapshot['byDate'] = {}

  for (const doc of sorted) {
    const bal = calculateDailyBalance(doc)
    const bonsCount = bonsEmballage.filter((b) => b.date === doc.date).length
    byDate[doc.date] = {
      date: doc.date,
      valida: doc.valida,
      retours: bal.retourTotals,
      grossistes: bal.grossisteTotals,
      resteGarage: bal.resteGarageTotals,
      balanceBrute: bal.balance.brute,
      bonsCount,
    }
  }

  const latestBal = latest ? calculateDailyBalance(latest) : null
  const snapshot: NajahBridgeSnapshot = {
    updatedAt: new Date().toISOString(),
    latestDate: latest?.date || '',
    latestIdGeneral: latest?.idGeneral || 0,
    latestResteGarage: latestBal ? latestBal.resteGarageTotals : emptyTotalsGroup(),
    latestEnvoisUsine: latestBal ? latestBal.retourTotals : emptyTotalsGroup(),
    latestTournees: latestBal ? latestBal.tourneesTotals : emptyTotalsGroup(),
    latestBalanceBrute: latestBal ? latestBal.balance.brute : 0,
    byDate,
  }

  safeLocalStorageSetItem(NAJAH_BRIDGE_STORAGE_KEY, JSON.stringify(snapshot))
  window.dispatchEvent(new CustomEvent(NAJAH_BRIDGE_EVENT, { detail: snapshot }))
}

export function readNajahEmballageBridge(): NajahBridgeSnapshot | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = safeLocalStorageGetItem(NAJAH_BRIDGE_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed.latestDate === 'string') {
        return parsed as NajahBridgeSnapshot
      }
    }
  } catch {}
  return null
}

/**
 * Resolves live packaging unit prices from the unified T02 master table (`user-emballages`),
 * falling back cleanly to `DEFAULT_EMBALLAGE_PRICES` when offline or uninitialized.
 */
export function getLiveEmballagePriceMap(): EmballagePriceMap {
  const prices: EmballagePriceMap = { ...DEFAULT_EMBALLAGE_PRICES }
  try {
    const table = getEmballagesTable()
    if (Array.isArray(table) && table.length > 0) {
      const slotMap: Record<number, keyof EmballagePriceMap> = {
        1: 'c32',
        2: 'ter',
        3: 'tHaut',
        4: 'cPois',
        5: 'pa',
        7: 'cLait',
      }
      for (const rec of table) {
        const key = slotMap[rec.slotIndex]
        if (key && Number(rec.prix) > 0) {
          prices[key] = Number(rec.prix)
        }
      }
    }
  } catch {}
  return prices
}

/**
 * Merges legacy EMBALAGE2025 convoyeurs with active chauffeurs from the unified `utilisateur` master table
 * without duplicate entries.
 */
export function getLiveEmballageConvoyeurs(): EmballageConvoyeurRef[] {
  const result: EmballageConvoyeurRef[] = [...EMBALLAGE_CONVOYEURS]
  const seenNames = new Set(
    result.map((c) => String(c.nom || '').trim().toUpperCase()).filter(Boolean)
  )
  try {
    const liveChauffeurs = getChauffeursList()
    let nextId = result.reduce((max, c) => Math.max(max, Number(c.id) || 0), 0) + 1
    for (const ch of liveChauffeurs || []) {
      if (!ch || ch.active === false) continue
      const nom = String(ch.nom || ch.displayLabel || '').trim()
      if (!nom) continue
      const key = nom.toUpperCase()
      if (seenNames.has(key)) continue
      seenNames.add(key)
      result.push({
        id: nextId++,
        nom,
        camionId: 0,
      })
    }
  } catch {}
  return result
}
