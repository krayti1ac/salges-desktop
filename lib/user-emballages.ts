export type EmballageTvaRegime = 'HORS_CHAMP' | 'TTC' | 'HT'
import { safeLocalStorageSetItem, safeLocalStorageGetItem } from '@/lib/safe-storage'

export type EmballageType = 'CONSIGNE' | 'PERDU' // 'CONSIGNE' (Casier, Palette) vs 'PERDU' (Pack, Carton)

export const DEFAULT_TVA_RATES: Array<{ value: number; label: string }> = [
  { value: 0, label: '0% (Cautionnement / Exonéré)' },
  { value: 7, label: '7% (Taux Spécifique / Produits Laitiers)' },
  { value: 10, label: '10% (Taux Intermédiaire)' },
  { value: 14, label: '14% (Taux Réduit)' },
  { value: 20, label: '20% (Taux Normal)' },
]

const TVA_STORAGE_KEY = 'salges_custom_tva_rates_v1'

export function getAvailableTvaRates(): number[] {
  if (typeof window === 'undefined') return [0, 7, 10, 14, 20]
  try {
    const raw = window.localStorage.getItem(TVA_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) {
        return Array.from(new Set([0, 7, 10, 14, 20, ...parsed])).sort((a, b) => a - b)
      }
    }
  } catch {}
  return [0, 7, 10, 14, 20]
}

export function addCustomTvaRate(newRate: number): number[] {
  const valid = Math.round(Number(newRate) * 100) / 100
  if (isNaN(valid) || valid < 0) return getAvailableTvaRates()
  const current = getAvailableTvaRates()
  if (!current.includes(valid)) {
    const updated = [...current, valid].sort((a, b) => a - b)
    if (typeof window !== 'undefined') {
      safeLocalStorageSetItem(TVA_STORAGE_KEY, JSON.stringify(updated))
    }
    return updated
  }
  return current
}

export interface EmballageRecord {
  id: string
  slotIndex: number // 1..7 مطابق لـ QteEmballage1..7 في MS Access (أو 0 للأغلفة غير المسترجعة)
  code: string      // كود الغلاف في جدول T02 Emballages مثل '100', '200', '250', إلخ
  lookupCode?: string // كود بديل مثل '600'
  nom: string       // اسم الغلاف مثل 'CASIER 24', 'D40 HAUT', 'Pack', 'Carton'
  abreviation?: string // الاختصار المختصر المعروض في الاستمارات والتقارير (مثال: C24, D40, C.PLF...)
  prix: number      // سعر العهدة / الوديعة الرسمية للغلاف (DH) - 0 للباك والكرتون
  prixAlt?: number  // سعر بديل (مثل 40 DH للغلاف 2)
  typeEmballage?: EmballageType // 'CONSIGNE' (Inclus dans Calcul Emballage) | 'PERDU' (Exclu)
  inclusCalcul?: boolean // هل يتم احتسابه في شريط Calculer Emballage
  regimeTva?: EmballageTvaRegime // 'HORS_CHAMP' (Dépôt/Caution) | 'TTC' | 'HT'
  tauxTva?: number  // نسبة الضريبة (0%, 7%, 14%, 20%)
  active: boolean   // مفعل / معطل في الاستمارات
  description?: string
}

export type ConsigneSlotKey = 'casier24' | 'd40Haut' | 'cPlf' | 'casierTetra' | 'paletteBois' | 'cALait'
export type FGeneralEmballageKey = 'c32' | 'ter' | 'tHaut' | 'cPois' | 'pa' | 'cLait'

export interface ConsigneSlotMeta {
  key: ConsigneSlotKey
  generalKey: FGeneralEmballageKey
  accessSlot: number
  t02Slot: number
  code: string
  nom: string
  abreviation: string
  prix: number
  prixAlt?: number
  active: boolean
  record?: EmballageRecord
}

export function getDefaultEmballageAbbreviation(item: {
  id?: string
  slotIndex?: number
  code?: string
  nom?: string
}): string {
  const codeUpper = String(item.code || '').trim().toUpperCase()
  const nomUpper = String(item.nom || '').trim().toUpperCase()

  if (codeUpper === '100' || nomUpper === 'CASIER 24') return 'C24'
  if (codeUpper === '200' || codeUpper === '600' || nomUpper === 'D40 HAUT' || nomUpper === 'C.PLF2') return 'D40'
  if (codeUpper === '250' || nomUpper === 'C.PLF') return 'C.PLF'
  if (codeUpper === '251' || nomUpper === 'CASIER TETRA') return 'TETRA'
  if (codeUpper === '252' || nomUpper === 'PALETTE EN BOIS') return 'PA'
  if (codeUpper === '253' || nomUpper === 'AUTRE') return 'AUTRE'
  if (codeUpper === '335' || nomUpper === 'C. A LAIT' || nomUpper === 'C. ALAIT') return 'CAL'
  if (codeUpper === 'PACK' || nomUpper === 'PACK') return 'PACK'
  if (codeUpper === 'CARTON' || nomUpper === 'CARTON') return 'CARTON'

  if (item.slotIndex === 1) return 'C24'
  if (item.slotIndex === 2) return 'D40'
  if (item.slotIndex === 3) return 'C.PLF'
  if (item.slotIndex === 4) return 'TETRA'
  if (item.slotIndex === 5) return 'PA'
  if (item.slotIndex === 6) return 'AUTRE'
  if (item.slotIndex === 7) return 'CAL'

  const fallback = String(item.nom || item.code || '').trim()
  return fallback.length > 12 ? fallback.slice(0, 12).trim() : fallback
}

export function getEmballageAbbreviation(
  emb?: Partial<EmballageRecord> | null,
  fallback = ''
): string {
  if (!emb) return fallback
  const custom = String(emb.abreviation || '').trim()
  if (custom) return custom
  const derived = getDefaultEmballageAbbreviation(emb)
  return derived || String(emb.nom || '').trim() || fallback
}

export function computeEmballagePricing(
  prix: number,
  regime: EmballageTvaRegime = 'HORS_CHAMP',
  tauxTva: number = 0
) {
  const p = Number(prix) || 0
  const t = Number(tauxTva) || 0

  if (regime === 'HORS_CHAMP' || t === 0) {
    return {
      prixHT: p,
      montantTva: 0,
      prixTTC: p,
      regimeLabel: 'Hors Champ TVA (0%)',
    }
  }

  if (regime === 'TTC') {
    const divisor = 1 + t / 100
    const prixHT = p / divisor
    const montantTva = p - prixHT
    return {
      prixHT,
      montantTva,
      prixTTC: p,
      regimeLabel: `TTC (${t}%)`,
    }
  }

  const montantTva = p * (t / 100)
  const prixTTC = p + montantTva
  return {
    prixHT: p,
    montantTva,
    prixTTC,
    regimeLabel: `HT + TVA (${t}%)`,
  }
}

export const DEFAULT_EMBALLAGES: EmballageRecord[] = [
  {
    id: 'emb-1',
    slotIndex: 1,
    code: '100',
    nom: 'CASIER 24',
    abreviation: 'C24',
    prix: 24,
    typeEmballage: 'CONSIGNE',
    inclusCalcul: true,
    regimeTva: 'HORS_CHAMP',
    tauxTva: 0,
    active: true,
    description: 'Casier plastique 24 bouteilles (consignation standard)',
  },
  {
    id: 'emb-2',
    slotIndex: 2,
    code: '200',
    lookupCode: '600',
    nom: 'D40 HAUT',
    abreviation: 'D40',
    prix: 48,
    prixAlt: 40,
    typeEmballage: 'CONSIGNE',
    inclusCalcul: true,
    regimeTva: 'HORS_CHAMP',
    tauxTva: 0,
    active: true,
    description: 'Casier D40 Haut / Moyen format Danone (48 DH / alt 40 DH)',
  },
  {
    id: 'emb-3',
    slotIndex: 3,
    code: '250',
    nom: 'C.PLF',
    abreviation: 'C.PLF',
    prix: 32,
    typeEmballage: 'CONSIGNE',
    inclusCalcul: true,
    regimeTva: 'HORS_CHAMP',
    tauxTva: 0,
    active: true,
    description: 'Casier PLF produits laitiers frais',
  },
  {
    id: 'emb-4',
    slotIndex: 4,
    code: '251',
    nom: 'Casier Tetra',
    abreviation: 'TETRA',
    prix: 24,
    typeEmballage: 'CONSIGNE',
    inclusCalcul: true,
    regimeTva: 'HORS_CHAMP',
    tauxTva: 0,
    active: true,
    description: 'Casier spécial emballages briques Tetra Pak',
  },
  {
    id: 'emb-5',
    slotIndex: 5,
    code: '252',
    nom: 'PALETTE EN BOIS',
    abreviation: 'PA',
    prix: 200,
    typeEmballage: 'CONSIGNE',
    inclusCalcul: true,
    regimeTva: 'HORS_CHAMP',
    tauxTva: 0,
    active: true,
    description: 'Palette standard en bois euro consignée usine (200 DH)',
  },
  {
    id: 'emb-6',
    slotIndex: 6,
    code: '253',
    nom: 'AUTRE',
    abreviation: 'AUTRE',
    prix: 0,
    typeEmballage: 'CONSIGNE',
    inclusCalcul: true,
    regimeTva: 'HORS_CHAMP',
    tauxTva: 0,
    active: false,
    description: 'Emballage auxiliaire non standard (réservé)',
  },
  {
    id: 'emb-7',
    slotIndex: 7,
    code: '335',
    nom: 'C. A LAIT',
    abreviation: 'CAL',
    prix: 27,
    typeEmballage: 'CONSIGNE',
    inclusCalcul: true,
    regimeTva: 'HORS_CHAMP',
    tauxTva: 0,
    active: true,
    description: 'Casier à lait pasteurisé sachets (27 DH)',
  },
  {
    id: 'emb-pack',
    slotIndex: 0,
    code: 'PACK',
    nom: 'Pack',
    abreviation: 'PACK',
    prix: 0,
    typeEmballage: 'PERDU',
    inclusCalcul: false,
    regimeTva: 'HORS_CHAMP',
    tauxTva: 0,
    active: true,
    description: 'Pack sous film rétractable plastique (Emballage perdu non consigné - Exclu du calcul)',
  },
  {
    id: 'emb-carton',
    slotIndex: 0,
    code: 'CARTON',
    nom: 'Carton',
    abreviation: 'CARTON',
    prix: 0,
    typeEmballage: 'PERDU',
    inclusCalcul: false,
    regimeTva: 'HORS_CHAMP',
    tauxTva: 0,
    active: true,
    description: 'Carton ondulé jetable (Emballage perdu non consigné - Exclu du calcul)',
  },
]

function normalizeEmballageRecord(e: any, idx: number): EmballageRecord {
  const nom = String(e?.nom || '').trim()
  const nomUpper = nom.toUpperCase()
  const isPerdu = e?.typeEmballage === 'PERDU' || nomUpper === 'PACK' || nomUpper === 'CARTON' || nomUpper === 'FILM'
  const slotIndex = e?.slotIndex != null && !Number.isNaN(Number(e.slotIndex))
    ? Number(e.slotIndex)
    : (isPerdu ? 0 : idx + 1)
  const code = String(e?.code || '').trim()
  const rawAbbr = String(e?.abreviation || '').trim()

  return {
    id: e?.id || `emb-${idx + 1}`,
    slotIndex,
    code,
    lookupCode: e?.lookupCode ? String(e.lookupCode).trim() : undefined,
    nom,
    abreviation: rawAbbr || getDefaultEmballageAbbreviation({ id: e?.id, slotIndex, code, nom }),
    prix: Number(e?.prix) || 0,
    prixAlt: e?.prixAlt != null ? Number(e.prixAlt) : undefined,
    typeEmballage: (e?.typeEmballage || (isPerdu ? 'PERDU' : 'CONSIGNE')) as EmballageType,
    inclusCalcul: e?.inclusCalcul != null ? Boolean(e.inclusCalcul) : !isPerdu,
    regimeTva: e?.regimeTva || 'HORS_CHAMP',
    tauxTva: e?.tauxTva != null ? Number(e.tauxTva) : 0,
    active: e?.active !== false,
    description: e?.description || '',
  }
}

function normalizeEmballagesList(list: any[]): EmballageRecord[] {
  return list.map((e, idx) => normalizeEmballageRecord(e, idx))
}

let hasAutoSyncedEmballages = false
export function initEmballagesAutoSync(): void {
  if (typeof window === 'undefined' || hasAutoSyncedEmballages) return
  hasAutoSyncedEmballages = true
  fetch('/api/sync-emballages')
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data && data.success && Array.isArray(data.emballages) && data.emballages.length > 0) {
        const normalized = normalizeEmballagesList(data.emballages)
        const currentSaved = safeLocalStorageGetItem('salges_quick_emballages')
        const newJson = JSON.stringify(normalized)
        if (currentSaved !== newJson) {
          safeLocalStorageSetItem('salges_quick_emballages', newJson)
          window.dispatchEvent(new CustomEvent('salges_emballages_updated', { detail: { emballages: normalized } }))
          window.dispatchEvent(new Event('storage'))
        }
      }
    })
    .catch(() => {})
}

if (typeof window !== 'undefined') {
  setTimeout(() => initEmballagesAutoSync(), 100)
}

/**
 * Returns all configured emballages from localStorage (salges_quick_emballages)
 * or seeds DEFAULT_EMBALLAGES if uninitialized.
 */
let serverEmballagesCache: EmballageRecord[] | null = null
let serverEmballagesMtime = 0

function getServerEmballagesFallback(): EmballageRecord[] {
  try {
    const fs = eval("require('fs')")
    const path = eval("require('path')")
    const cwd = process.cwd()
    const candidates = [
      path.join(cwd, 'shared-emballages.json'),
      path.resolve(cwd, '..', 'shared-emballages.json'),
    ]
    if (process.env.SALGES_ROOT_DIR) candidates.unshift(path.join(process.env.SALGES_ROOT_DIR, 'shared-emballages.json'))
    const found = candidates.find((p: string) => fs.existsSync(p))
    if (found) {
      const mtime = Number(fs.statSync(found).mtimeMs || 0)
      if (serverEmballagesCache && serverEmballagesCache.length > 0 && serverEmballagesMtime === mtime) {
        return serverEmballagesCache
      }
      const parsed = JSON.parse(fs.readFileSync(found, 'utf8'))
      if (Array.isArray(parsed) && parsed.length > 0) {
        serverEmballagesCache = normalizeEmballagesList(parsed)
        serverEmballagesMtime = mtime
        return serverEmballagesCache
      }
    }
  } catch {}
  return DEFAULT_EMBALLAGES
}

export function getEmballagesTable(): EmballageRecord[] {
  if (typeof window === 'undefined') return getServerEmballagesFallback()
  if (typeof window !== 'undefined') {
    if (!hasAutoSyncedEmballages) initEmballagesAutoSync()
    try {
      const saved = safeLocalStorageGetItem('salges_quick_emballages')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) {
          return normalizeEmballagesList(parsed)
        }
      }
      safeLocalStorageSetItem('salges_quick_emballages', JSON.stringify(DEFAULT_EMBALLAGES))
    } catch {}
  }
  return DEFAULT_EMBALLAGES
}

/**
 * Saves emballages to localStorage, dispatches events, and syncs via API
 */
export function saveEmballagesTable(emballages: EmballageRecord[]): void {
  const normalized = normalizeEmballagesList(emballages)
  if (typeof window !== 'undefined') {
    try {
      safeLocalStorageSetItem('salges_quick_emballages', JSON.stringify(normalized))
    } catch {}

    try {
      window.dispatchEvent(new CustomEvent('salges_emballages_updated', { detail: { emballages: normalized } }))
      window.dispatchEvent(new Event('storage'))
    } catch {}

    fetch('/api/sync-emballages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emballages: normalized }),
    }).catch(() => {})
  }
}

/**
 * Returns active consigned emballages that are tracked in the 7 slots of reception/purchase forms,
 * sorted by slotIndex (1..7). Excludes emballages perdus (Pack, Carton).
 */
export function getVisibleEmballages(): EmballageRecord[] {
  const table = getEmballagesTable()
  return table
    .filter((e) => e.active !== false && e.slotIndex > 0 && e.inclusCalcul !== false)
    .sort((a, b) => a.slotIndex - b.slotIndex)
}

/**
 * Returns all active packaging options (both Consigné like Casiers and Perdu like Pack/Carton)
 * for selection in article purchase lines.
 */
export function getAllActivePackaging(): EmballageRecord[] {
  const table = getEmballagesTable()
  return table.filter((e) => e.active !== false)
}

export function getEmballageByCode(code: string): EmballageRecord | undefined {
  const table = getEmballagesTable()
  const clean = String(code || '').trim()
  return table.find((e) => e.code === clean || (e.lookupCode && e.lookupCode === clean))
}

export function getEmballageBySlot(slot: number): EmballageRecord | undefined {
  const table = getEmballagesTable()
  return table.find((e) => e.slotIndex === slot)
}

const LEGACY_CODE_ALIASES: Record<string, string> = {
  // Slot 1 - 100 CASIER 24
  '100': '100',
  'C32': '100',
  'C24': '100',
  'CASIER 24': '100',
  'CASIER 32': '100',
  'CASIER 32 / 24': '100',
  'CASIER': '100',
  'CASI': '100',
  'CASIER 24 VIERGE': '100',
  'CASIER 24 (C24)': '100',
  // Slot 2 - 200 D40 HAUT
  '200': '200',
  '600': '200',
  'TER': '200',
  'D40': '200',
  'D40 HAUT': '200',
  'D40 HAUT / CAISSE': '200',
  'CAISS': '200',
  'CAISIER (D40)': '200',
  'C.PLF2': '200',
  // Slot 3 - 250 C.PLF
  '250': '250',
  'T_HAUT': '250',
  'TETRA HAUT': '250',
  'C.PLF': '250',
  'CORB': '250',
  'CORBEILLE': '250',
  'CORBEILLE (C.PLF)': '250',
  'C.PLF / CORBEILLE': '250',
  // Slot 4 - 251 Casier Tetra
  '251': '251',
  'C_POIS': '251',
  'POIS': '251',
  'TETRA': '251',
  'TETRA POIS.': '251',
  'CASIER TETRA': '251',
  'CASIER4': '251',
  // Slot 5 - 252 PALETTE EN BOIS
  '252': '252',
  'PA': '252',
  'PALETTE': '252',
  'PALETTE BOIS': '252',
  'PALETTE EN BOIS': '252',
  'PALETTES BOIS (PA)': '252',
  'CASIER5': '252',
  'CASIER SQUARE': '252',
  // Slot 6 - 253 AUTRE
  '253': '253',
  'AUTRE': '253',
  'PALETTE EN BOIS0': '253',
  // Slot 7 - 335 C. A LAIT
  '335': '335',
  'C_LAIT': '335',
  'C.LAIT': '335',
  'C. A LAIT': '335',
  'C. ALAIT': '335',
  'LAIT': '335',
  'CAL': '335',
  'CASIER LAIT': '335',
  'CASIER6': '335',
  'CASSIER A LIT': '335',
  'AUTRE CASIER (LAIT)': '335',
  // Non consignés (PERDU)
  'PACK': 'PACK',
  'CARTON': 'CARTON',
}

/**
 * Resolves an EmballageRecord from T02 by slot number, id, code, nom, abreviation, or legacy MS Access alias.
 */
export function findEmballageRecord(
  identifierOrSlot: string | number,
  table?: EmballageRecord[]
): EmballageRecord | undefined {
  const list = table && table.length > 0 ? table : getEmballagesTable()

  if (typeof identifierOrSlot === 'number') {
    return list.find((e) => e.slotIndex === identifierOrSlot)
  }

  const raw = String(identifierOrSlot || '').trim()
  if (!raw) return undefined
  const upper = raw.toUpperCase()

  const direct = list.find(
    (e) =>
      e.id.toUpperCase() === upper ||
      e.code.toUpperCase() === upper ||
      (e.lookupCode && e.lookupCode.toUpperCase() === upper) ||
      e.nom.toUpperCase() === upper ||
      (e.abreviation && e.abreviation.toUpperCase() === upper)
  )
  if (direct) return direct

  const canonicalCode = LEGACY_CODE_ALIASES[upper]
  if (canonicalCode) {
    return list.find(
      (e) =>
        e.code.toUpperCase() === canonicalCode ||
        (e.lookupCode && e.lookupCode.toUpperCase() === canonicalCode)
    )
  }

  return undefined
}

/**
 * Resolves the live short abbreviation to display for a given code, name, key, or legacy label.
 */
export function resolveEmballageDisplayAbbreviation(
  identifier: string,
  table?: EmballageRecord[],
  fallback?: string
): string {
  const matched = findEmballageRecord(identifier, table)
  if (matched) return getEmballageAbbreviation(matched)
  if (fallback) return fallback
  const derived = getDefaultEmballageAbbreviation({ code: identifier, nom: identifier })
  return derived || String(identifier || '').trim()
}

const CANONICAL_CONSIGNE_DEFS: Array<{
  key: ConsigneSlotKey
  generalKey: FGeneralEmballageKey
  accessSlot: number
  t02Slot: number
  defaultCode: string
  defaultNom: string
  defaultPrix: number
}> = [
  { key: 'casier24', generalKey: 'c32', accessSlot: 1, t02Slot: 1, defaultCode: '100', defaultNom: 'CASIER 24', defaultPrix: 24 },
  { key: 'd40Haut', generalKey: 'ter', accessSlot: 2, t02Slot: 2, defaultCode: '200', defaultNom: 'D40 HAUT', defaultPrix: 48 },
  { key: 'cPlf', generalKey: 'tHaut', accessSlot: 3, t02Slot: 3, defaultCode: '250', defaultNom: 'C.PLF', defaultPrix: 32 },
  { key: 'casierTetra', generalKey: 'cPois', accessSlot: 4, t02Slot: 4, defaultCode: '251', defaultNom: 'Casier Tetra', defaultPrix: 24 },
  { key: 'paletteBois', generalKey: 'pa', accessSlot: 5, t02Slot: 5, defaultCode: '252', defaultNom: 'PALETTE EN BOIS', defaultPrix: 200 },
  { key: 'cALait', generalKey: 'cLait', accessSlot: 6, t02Slot: 7, defaultCode: '335', defaultNom: 'C. A LAIT', defaultPrix: 27 },
]

/**
 * Returns the canonical 6 consigned emballage categories resolved from live T02 data.
 */
export function getConsigneEmballageSlots(table?: EmballageRecord[]): ConsigneSlotMeta[] {
  const list = table && table.length > 0 ? table : getEmballagesTable()
  return CANONICAL_CONSIGNE_DEFS.map((def) => {
    const rec =
      list.find((e) => e.slotIndex === def.t02Slot && e.typeEmballage !== 'PERDU') ||
      list.find((e) => e.code.toUpperCase() === def.defaultCode)
    const code = rec?.code || def.defaultCode
    const nom = rec?.nom || def.defaultNom
    return {
      key: def.key,
      generalKey: def.generalKey,
      accessSlot: def.accessSlot,
      t02Slot: rec?.slotIndex ?? def.t02Slot,
      code,
      nom,
      abreviation: rec
        ? getEmballageAbbreviation(rec)
        : getDefaultEmballageAbbreviation({ slotIndex: def.t02Slot, code: def.defaultCode, nom: def.defaultNom }),
      prix: rec?.prix ?? def.defaultPrix,
      prixAlt: rec?.prixAlt,
      active: rec ? rec.active !== false : true,
      record: rec,
    }
  })
}

