import fs from 'fs'
import {
  getCandidateFilePaths,
  getSharedFilePath,
  readJsonSafely,
  updateJsonAtomically,
  writeJsonAtomically,
} from '@/lib/shared-paths'
import { DANONE_SUPPLIER_CATALOG } from '@/lib/danone-supplier-catalog'
import {
  SEED_T15_COMMANDES_ENTETES,
  T01_ARTICLES_COMMANDE_CATALOG,
  type T15CommandeEntete,
} from '@/lib/msAccessCommandesTourneesEngine'

export const COMMANDES_TOURNEES_FILE = 'shared-commandes-tournees.json'
export const TRUCK_INVENTORY_FILE = 'shared-truck-inventory.json'
export const STOCK_DAILY_FILE = 'shared-stock-daily.json'
export const CLOTURES_VENDEURS_FILE = 'shared-clotures-vendeurs.json'
export const RRECUP_CARRYOVER_FILE = 'shared-rrecup-carryover.json'
export const POS_OPERATIONS_FILE = 'shared-pos-operations.json'
export const FRIGO_H15_FILE = 'shared-frigo-h15.json'
export const ABIMES_T46_FILE = 'shared-abimes-t46.json'
export const REDRESSEMENTS_T47_FILE = 'shared-redressements-t47.json'

export interface CanonicalArticleInfo {
  code: string
  ref: string
  designation: string
  pu: number
  packagingQty: number
  category: string
}

export interface SharedTruckItem {
  code: string
  ref: string
  designation: string
  pu: number
  packagingQty: number
  category: string
  stockMatin: number
  stock: number
  soldQty: number
  returnedHealthyQty: number
  damagedChangeQty: number
}

export interface SharedTruckSellerLedger {
  sellerCode: string
  sellerName: string
  tourneeCode: string
  vehicule: string
  lastLoadNumber: string
  loadDateISO: string
  updatedAt: string
  items: SharedTruckItem[]
}

export interface SharedTruckInventoryStore {
  updatedAt: string
  sellers: Record<string, SharedTruckSellerLedger>
}

export interface DailyStockSnapshot {
  dateISO: string
  veilleDateISO: string
  location?: string
  items: Array<Record<string, any>>
  updatedAt: string
}

export interface LiveWarehouseFlux {
  dateISO: string
  recNetByRef: Record<string, number>
  sortiesByRef: Record<string, number>
  rrecupByRef: Record<string, number>
  abimesByRef: Record<string, number>
  redressementsByRef: Record<string, number>
  frigoPhysiqueByRef: Record<string, { qteEmb: number; qteUnite: number; qteTotal: number }>
  receptionsCount: number
  validatedBonsCount: number
  directSalesCount: number
  abimesCount: number
  redressementsCount: number
}

export interface RRecupCarryoverArticle {
  codeProduit: string
  nomProduit: string
  qteCaisse: number
  qteUnite: number
  qteTotal: number
  prixUnitaireDH: number
  prixTotalDH: number
}

export interface RRecupCarryoverRecord {
  vendeurCode: string
  vendeurNom: string
  dateCloture: string
  numeroCommande: number | string
  totalValeurDH: number
  articles: RRecupCarryoverArticle[]
  timestamp: number
  consumedByCommande?: string
}

export interface RRecupCarryoverStore {
  updatedAt: string
  latest?: RRecupCarryoverRecord | null
  bySeller: Record<string, RRecupCarryoverRecord>
}

export interface PosOperationRecord {
  id: string
  opType: 'EXPENSE' | 'RETURN' | 'EXCHANGE' | 'QUITTANCE' | 'TRANSFER' | 'DECHARGEMENT' | 'CLOTURE_Z'
  sellerCode: string
  sellerId?: string
  sellerName?: string
  clientCode?: string
  clientName?: string
  category?: string
  label?: string
  amount: number
  date: string
  createdAt: string
  status?: 'pending' | 'approved' | 'rejected'
  items?: Array<{
    code?: string
    ref?: string
    designation?: string
    quantity: number
    reason?: string
  }>
  payload?: Record<string, any>
}

export interface SavedClotureEntry {
  id: string
  sellerCode: string
  sellerName: string
  dateCloture: string
  mode: 'guichet_moderne' | 'comptoir_2030_f16'
  expectedCash: number
  actualCash: number
  chequesTotal: number
  creditTotal: number
  expensesTotal: number
  ecartCaisse: number
  ecartStockUnits: number
  payload: Record<string, any>
  createdAt: string
}

export interface CloturesStore {
  updatedAt: string
  guichetClosures: SavedClotureEntry[]
  comptoirRecords: Array<Record<string, any>>
}

export interface SellerClotureLiveSnapshot {
  sellerCode: string
  dateISO: string
  hasLiveData: boolean
  ventesEspeceAttendu: number
  ventesCheque: number
  ventesCredit: number
  recouvrementsEspece: number
  recouvrementsCheque: number
  exchangesTotalDH: number
  casiersLivresPos: number
  casiersRendusPos: number
  casiersSoldeNetPos: number
  salesCount: number
  submittedActualCash?: number | null
  dechargementValidated?: boolean
  chequesList: Array<{
    id: string
    numero: string
    clientCode: string
    clientName: string
    vendeur: string
    banque: string
    montant: number
    echeance: string
    hoursLeft: number
    status: 'a_deposer_48h' | 'depose' | 'impaye'
    creditBlocked: boolean
    clientSolde: number
  }>
  expenses: Array<{
    id: string
    compte: string
    label: string
    montant: number
    justificatif: string
    status: 'pending' | 'approved' | 'rejected'
  }>
  stockLines: Array<{
    code: string
    ref: string
    designation: string
    colisage: number
    pu: number
    stockMatin: number
    ventesBL: number
    avoirs: number
    stockSoir: number
    perimeChange: number
  }>
}

const EXPLICIT_CODE_TO_REF: Record<string, { ref: string; designation: string; pu: number; packagingQty: number; category: string }> = {
  '1010': { ref: 'C1035', designation: 'LP SALIM ELO 47CL', pu: 3.7, packagingQty: 12, category: 'LAIT' },
  '1011': { ref: 'C1102', designation: 'LAIT DEMI-ECREME 200ML', pu: 2.25, packagingQty: 24, category: 'LAIT' },
  '1022': { ref: 'C1180', designation: 'CENTRALE JIBI *24', pu: 3.55, packagingQty: 24, category: 'LAIT' },
  '1030': { ref: 'C1005', designation: 'LAIT DE CROISSANCE 500ML', pu: 8.3572, packagingQty: 12, category: 'UHT' },
  '1040': { ref: 'C1187', designation: 'SALIM 1L ENTIER', pu: 10.1, packagingQty: 6, category: 'UHT' },
  '1050': { ref: 'C1189', designation: 'SALIM 1/2L ENTIER', pu: 5.5, packagingQty: 12, category: 'UHT' },
  '1070': { ref: 'C1267', designation: 'DANONE MAX 250G', pu: 3.47, packagingQty: 20, category: 'YAOURT' },
  '1080': { ref: 'C1223', designation: 'DANONE A BOIRE 170G', pu: 3.05, packagingQty: 20, category: 'YAOURT' },
  '1160': { ref: 'C2001', designation: 'JAMILA GRENADINE 165G', pu: 2.2, packagingQty: 24, category: 'YAOURT' },
  '1161': { ref: 'C2041', designation: 'JAMILA ELOPAK 440G', pu: 5.2, packagingQty: 12, category: 'LAIT' },
  '1200': { ref: 'C1200', designation: 'RAIBI JAMILA 170G', pu: 2.5, packagingQty: 24, category: 'YAOURT' },
  '1210': { ref: 'C1210', designation: 'YAWMI FRAISE 110G', pu: 2.0, packagingQty: 16, category: 'YAOURT' },
  '1220': { ref: 'C1220', designation: 'YAWMI BANANE 110G', pu: 2.0, packagingQty: 16, category: 'YAOURT' },
  '1230': { ref: 'C1230', designation: 'ACTIVIA 110G', pu: 2.6, packagingQty: 16, category: 'YAOURT' },
  '1251': { ref: 'C1251', designation: 'ACTIVIA A BOIRE 240ML', pu: 4.3, packagingQty: 12, category: 'BOISSON' },
  '1290': { ref: 'C1290', designation: 'DANETTE CREME CHOC 80G', pu: 2.2, packagingQty: 16, category: 'DESSERT' },
  '1300': { ref: 'C1300', designation: 'DANETTE FLAN CARA 80G', pu: 2.2, packagingQty: 16, category: 'DESSERT' },
  '1340': { ref: 'C1340', designation: 'DANINO FRAISE 45G', pu: 1.33, packagingQty: 24, category: 'YAOURT' },
  '1380': { ref: 'C1380', designation: 'SALIM LBEN SACHET 440G', pu: 3.5, packagingQty: 20, category: 'LAIT' },
  '1420': { ref: 'C1420', designation: 'JEBLI 190G 12', pu: 13.0, packagingQty: 12, category: 'FROMAGE' },
}

const REF_TO_CODE_MAP = new Map<string, string>()
for (const [code, meta] of Object.entries(EXPLICIT_CODE_TO_REF)) {
  REF_TO_CODE_MAP.set(meta.ref.toUpperCase(), code)
}
for (const entry of DANONE_SUPPLIER_CATALOG) {
  if (entry.refUsine && entry.codeInterne) {
    REF_TO_CODE_MAP.set(entry.refUsine.toUpperCase(), entry.codeInterne)
  }
}

let loadedYocomMtime = -1
function ensureYocomArticlesLoadedSync(): void {
  try {
    const filePath = getSharedFilePath('shared-articles-yocom.json')
    if (!fs.existsSync(/*turbopackIgnore: true*/ filePath)) return
    const stat = fs.statSync(/*turbopackIgnore: true*/ filePath)
    if (stat.mtimeMs === loadedYocomMtime) return
    const raw = fs.readFileSync(/*turbopackIgnore: true*/ filePath, 'utf8')
    const parsed = JSON.parse(raw.replace(/^\uFEFF/, ''))
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        const code = String(item?.code || '').trim()
        const ref = String(item?.ref || '').trim().toUpperCase()
        if (!code || !ref) continue
        if (!EXPLICIT_CODE_TO_REF[code]) {
          EXPLICIT_CODE_TO_REF[code] = {
            ref,
            designation: String(item.designation || `Article ${code}`),
            pu: Number(item.pu || 0),
            packagingQty: Number(item.packagingQty || 12),
            category: String(item.category || 'DANONE'),
          }
        }
        if (!REF_TO_CODE_MAP.has(ref)) {
          REF_TO_CODE_MAP.set(ref, code)
        }
      }
      loadedYocomMtime = stat.mtimeMs
    }
  } catch {
    // Non-fatal fallback to built-in catalog
  }
}

/**
 * Normalizes any seller/agency/UUID/display label into a short canonical seller code (e.g. "105", "027", "S01").
 */
export function normalizeSellerCode(raw?: string | null): string {
  const s = String(raw || '').trim()
  if (!s) return ''
  const noPrefix = s.replace(/^dafouane\./i, '').trim()
  const colonPart = noPrefix.includes(':') ? noPrefix.split(':')[0].trim() : noPrefix

  // Handle deterministic seed UUIDs like 11111111-1111-1111-1111-111111111105 or 11111111-...-000000000027
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(colonPart)) {
    const tail = colonPart.slice(-3)
    if (/^\d{3}$/.test(tail)) return tail
  }

  // Handle labels like "105 SAID KENCHOUR"
  const leadMatch = colonPart.match(/^([A-Za-z]?\d{1,4})\b/)
  if (leadMatch) {
    return leadMatch[1].toUpperCase()
  }

  return colonPart.toUpperCase()
}

export function sellerCodesMatch(a?: string | null, b?: string | null): boolean {
  const na = normalizeSellerCode(a)
  const nb = normalizeSellerCode(b)
  if (!na || !nb) return false
  if (na === nb) return true
  if (/^\d+$/.test(na) && /^\d+$/.test(nb)) {
    return parseInt(na, 10) === parseInt(nb, 10)
  }
  return false
}

export function normalizeDateToISO(dateStr?: string | null): string {
  const raw = String(dateStr || '').trim()
  if (!raw) return new Date().toISOString().split('T')[0]
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10)
  const frMatch = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})/)
  if (frMatch) {
    return `${frMatch[3]}-${frMatch[2]}-${frMatch[1]}`
  }
  const dt = new Date(raw)
  if (!isNaN(dt.getTime())) return dt.toISOString().split('T')[0]
  return new Date().toISOString().split('T')[0]
}

export function resolveCanonicalArticle(codeOrRef?: string | null, designationHint?: string): CanonicalArticleInfo {
  ensureYocomArticlesLoadedSync()
  const clean = String(codeOrRef || '').trim().replace(/^prod-/i, '').replace(/^trk-/i, '')
  const upper = clean.toUpperCase()

  const explicit = EXPLICIT_CODE_TO_REF[clean]
  if (explicit) {
    return {
      code: clean,
      ref: explicit.ref,
      designation: explicit.designation,
      pu: explicit.pu,
      packagingQty: explicit.packagingQty,
      category: explicit.category,
    }
  }

  const mappedCode = REF_TO_CODE_MAP.get(upper)
  const t01Match = T01_ARTICLES_COMMANDE_CATALOG.find(
    (a) => a.codeArticle.toUpperCase() === upper || (mappedCode && a.codeArticle === mappedCode)
  )
  const danoneMatch = DANONE_SUPPLIER_CATALOG.find(
    (d) =>
      d.codeInterne === clean ||
      d.refUsine.toUpperCase() === upper ||
      (mappedCode && d.codeInterne === mappedCode)
  )

  const code = mappedCode || danoneMatch?.codeInterne || (/^\d{4}$/.test(clean) ? clean : clean.replace(/^C/i, ''))
  const ref = danoneMatch?.refUsine || t01Match?.codeArticle || (upper.startsWith('C') ? upper : `C${code}`)
  const explicitByMapped = mappedCode ? EXPLICIT_CODE_TO_REF[mappedCode] : undefined

  return {
    code: code || ref,
    ref: ref || code,
    designation:
      t01Match?.article ||
      danoneMatch?.designation ||
      explicitByMapped?.designation ||
      designationHint ||
      `Article ${clean}`,
    pu: t01Match?.prixUnitaire ?? explicitByMapped?.pu ?? danoneMatch?.puBrut ?? 0,
    packagingQty: t01Match?.uniteEmballage ?? explicitByMapped?.packagingQty ?? danoneMatch?.uniteEmb ?? 12,
    category: t01Match?.nomCategorie || explicitByMapped?.category || 'DANONE',
  }
}

export function findSellerLedger(
  store: SharedTruckInventoryStore,
  sellerQuery?: string | null
): SharedTruckSellerLedger | null {
  const target = normalizeSellerCode(sellerQuery)
  if (!target) return null
  if (store.sellers[target]) return store.sellers[target]
  for (const [key, ledger] of Object.entries(store.sellers)) {
    if (sellerCodesMatch(key, target) || sellerCodesMatch(ledger.sellerCode, target) || sellerCodesMatch(ledger.tourneeCode, target)) {
      return ledger
    }
  }
  return null
}

export function buildTruckLedgerFromT15Bon(bon: T15CommandeEntete): SharedTruckSellerLedger {
  const tourneeCode = normalizeSellerCode(bon.codeTournee)
  const chaufCode = normalizeSellerCode(bon.codeChauffeur)
  const sellerCode = tourneeCode || chaufCode || '105'
  const sellerName = bon.vendeurLabel || bon.tourneeLabel || sellerCode

  const itemMap = new Map<string, SharedTruckItem>()
  for (const line of bon.lignes || []) {
    const qtyLoaded = Math.max(0, Number(line.qteTotal) || 0)
    const rRecup = Math.max(0, Number(line.rRecup) || 0)
    const stockMatin = qtyLoaded + rRecup
    if (stockMatin <= 0) continue

    const canonical = resolveCanonicalArticle(line.codeArticle, line.article)
    const existing = itemMap.get(canonical.code)
    if (existing) {
      existing.stockMatin += stockMatin
      existing.stock += stockMatin
    } else {
      itemMap.set(canonical.code, {
        code: canonical.code,
        ref: canonical.ref,
        designation: line.article || canonical.designation,
        pu: Number(line.prixUnitaireC) || canonical.pu,
        packagingQty: Number(line.uniteEmballage) || canonical.packagingQty,
        category: canonical.category,
        stockMatin,
        stock: stockMatin,
        soldQty: 0,
        returnedHealthyQty: rRecup,
        damagedChangeQty: Number(line.rTech || 0) + Number(line.rComer || 0),
      })
    }
  }

  return {
    sellerCode,
    sellerName,
    tourneeCode: tourneeCode || sellerCode,
    vehicule: bon.codeVehicule || '',
    lastLoadNumber: bon.nCommande,
    loadDateISO: normalizeDateToISO(bon.dateCommande),
    updatedAt: new Date().toISOString(),
    items: Array.from(itemMap.values()),
  }
}

export async function applyTruckLoadFromBon(bon: T15CommandeEntete): Promise<SharedTruckSellerLedger> {
  const ledger = buildTruckLedgerFromT15Bon(bon)
  const truckPath = getSharedFilePath(TRUCK_INVENTORY_FILE)

  await updateJsonAtomically<SharedTruckInventoryStore>(
    truckPath,
    { updatedAt: new Date().toISOString(), sellers: {} },
    (current) => {
      const nextSellers = { ...(current?.sellers || {}) }
      nextSellers[ledger.sellerCode] = ledger
      const chaufKey = normalizeSellerCode(bon.codeChauffeur)
      if (chaufKey && chaufKey !== ledger.sellerCode && !nextSellers[chaufKey]) {
        nextSellers[chaufKey] = { ...ledger }
      }
      return {
        updatedAt: new Date().toISOString(),
        sellers: nextSellers,
      }
    }
  )

  // Best-effort Supabase mirror (non-blocking if offline)
  try {
    const { createClient } = await import('@/lib/supabase/server')
    const supabase = await createClient()
    await supabase.from('t15_commandes_tournees').upsert({
      n_commande: bon.nCommande,
      date_commande: bon.dateCommande,
      code_tournee: bon.codeTournee,
      code_chauffeur: bon.codeChauffeur,
      vendeur_label: bon.vendeurLabel,
      code_vehicule: bon.codeVehicule,
      typtrn: bon.typtrn,
      valider: bon.valider,
      afacturer: bon.afacturer,
      mnt_art: bon.mntArt,
      mnt_art_pvn: bon.mntArtPVN,
      header: bon,
      lignes: bon.lignes,
      updated_at: new Date().toISOString(),
    })
  } catch {
    // Offline fallback active
  }

  return ledger
}

export async function loadCommandesTournees(): Promise<T15CommandeEntete[]> {
  const paths = getCandidateFilePaths(COMMANDES_TOURNEES_FILE)
  const stored = await readJsonSafely<T15CommandeEntete[]>(paths, [])
  if (Array.isArray(stored) && stored.length > 0) {
    return stored
  }
  return SEED_T15_COMMANDES_ENTETES
}

export async function saveCommandesTournees(bons: T15CommandeEntete[]): Promise<T15CommandeEntete[]> {
  const filePath = getSharedFilePath(COMMANDES_TOURNEES_FILE)
  await writeJsonAtomically(filePath, bons)
  return bons
}

export async function computeLiveDailyWarehouseFlux(dateISO: string): Promise<LiveWarehouseFlux> {
  const targetISO = normalizeDateToISO(dateISO)
  const recNetByRef: Record<string, number> = {}
  const sortiesByRef: Record<string, number> = {}
  const rrecupByRef: Record<string, number> = {}
  const abimesByRef: Record<string, number> = {}
  const redressementsByRef: Record<string, number> = {}
  const frigoPhysiqueByRef: Record<string, { qteEmb: number; qteUnite: number; qteTotal: number }> = {}

  const [achats, bons, rrecupStore, abimesList, redList, frigoDoc, desktopSales] = await Promise.all([
    readJsonSafely<Array<Record<string, any>>>(getCandidateFilePaths('shared-achats-data.json'), []),
    loadCommandesTournees(),
    readJsonSafely<RRecupCarryoverStore>(getCandidateFilePaths(RRECUP_CARRYOVER_FILE), { updatedAt: '', bySeller: {} }),
    readJsonSafely<Array<Record<string, any>>>(getCandidateFilePaths(ABIMES_T46_FILE), []),
    readJsonSafely<Array<Record<string, any>>>(getCandidateFilePaths(REDRESSEMENTS_T47_FILE), []),
    readJsonSafely<Record<string, any> | null>(getCandidateFilePaths(FRIGO_H15_FILE), null),
    readJsonSafely<Array<Record<string, any>>>(getCandidateFilePaths('shared-pos-sales.json'), []),
  ])

  let receptionsCount = 0
  if (Array.isArray(achats)) {
    for (const doc of achats) {
      if (normalizeDateToISO(doc?.dateAchat) !== targetISO) continue
      const sign = doc?.docType === 'AVOIR_FOURN' ? -1 : 1
      receptionsCount++
      for (const line of doc?.lines || []) {
        const canonical = resolveCanonicalArticle(line?.ref || line?.codeFrns || line?.articleCode, line?.articleName)
        const netQty = sign * (Number(line?.qteTotal || 0) - Number(line?.manque || 0))
        recNetByRef[canonical.ref] = (recNetByRef[canonical.ref] || 0) + netQty
      }
    }
  }

  let validatedBonsCount = 0
  for (const bon of bons) {
    if (!bon?.valider) continue
    if (normalizeDateToISO(bon.dateCommande) !== targetISO) continue
    validatedBonsCount++
    for (const line of bon.lignes || []) {
      const qty = Number(line?.qteTotal || 0)
      if (qty <= 0) continue
      const canonical = resolveCanonicalArticle(line.codeArticle, line.article)
      sortiesByRef[canonical.ref] = (sortiesByRef[canonical.ref] || 0) + qty
    }
  }

  let directSalesCount = 0
  if (Array.isArray(desktopSales)) {
    for (const t of desktopSales) {
      if (t?.source !== 'SALGES_Desktop') continue
      if (normalizeDateToISO(t?.createdAt || t?.date) !== targetISO) continue
      directSalesCount++
      for (const it of t?.items || []) {
        const qty = Number(it?.qte ?? it?.quantity ?? 0)
        if (qty <= 0) continue
        const canonical = resolveCanonicalArticle(it?.ref || it?.code, it?.designation)
        sortiesByRef[canonical.ref] = (sortiesByRef[canonical.ref] || 0) + qty
      }
    }
  }

  const records = Object.values(rrecupStore?.bySeller || {})
  for (const rec of records) {
    for (const art of rec?.articles || []) {
      const qty = Number(art?.qteTotal || 0)
      if (qty <= 0) continue
      const canonical = resolveCanonicalArticle(art.codeProduit, art.nomProduit)
      rrecupByRef[canonical.ref] = (rrecupByRef[canonical.ref] || 0) + qty
    }
  }

  let abimesCount = 0
  if (Array.isArray(abimesList)) {
    for (const ab of abimesList) {
      if (normalizeDateToISO(ab?.dateAbime) !== targetISO) continue
      const qte = Number(ab?.qte || 0)
      if (qte <= 0) continue
      abimesCount++
      const canonical = resolveCanonicalArticle(ab?.codeArticle, ab?.article)
      abimesByRef[canonical.ref] = (abimesByRef[canonical.ref] || 0) + qte
    }
  }

  let redressementsCount = 0
  if (Array.isArray(redList)) {
    for (const bonRed of redList) {
      if (bonRed?.valider === false) continue
      if (normalizeDateToISO(bonRed?.dateRed) !== targetISO) continue
      redressementsCount++
      for (const line of bonRed?.lignes || []) {
        const qteRed = Number(line?.qteRed || 0)
        if (qteRed === 0) continue
        const canonical = resolveCanonicalArticle(line?.codeArticle, line?.designation)
        redressementsByRef[canonical.ref] = (redressementsByRef[canonical.ref] || 0) + qteRed
      }
    }
  }

  if (frigoDoc && frigoDoc.savedAt && normalizeDateToISO(frigoDoc.dateCommande) === targetISO && Array.isArray(frigoDoc.lignes)) {
    for (const line of frigoDoc.lignes) {
      const canonical = resolveCanonicalArticle(line?.codeArticle, line?.article)
      frigoPhysiqueByRef[canonical.ref] = {
        qteEmb: Number(line?.qteEmballage || 0),
        qteUnite: Number(line?.qteUnite || 0),
        qteTotal: Number(line?.qteTotal || 0),
      }
    }
  }

  return {
    dateISO: targetISO,
    recNetByRef,
    sortiesByRef,
    rrecupByRef,
    abimesByRef,
    redressementsByRef,
    frigoPhysiqueByRef,
    receptionsCount,
    validatedBonsCount,
    directSalesCount,
    abimesCount,
    redressementsCount,
  }
}

export async function computeSellerClotureLiveSnapshot(
  sellerCodeRaw: string,
  dateISO?: string
): Promise<SellerClotureLiveSnapshot> {
  const sellerCode = normalizeSellerCode(sellerCodeRaw) || '105'
  const targetISO = normalizeDateToISO(dateISO)

  const [truckStore, posTickets, posOps] = await Promise.all([
    readJsonSafely<SharedTruckInventoryStore>(getCandidateFilePaths(TRUCK_INVENTORY_FILE), {
      updatedAt: '',
      sellers: {},
    }),
    readJsonSafely<Array<Record<string, any>>>(getCandidateFilePaths('shared-pos-sales.json'), []),
    readJsonSafely<PosOperationRecord[]>(getCandidateFilePaths(POS_OPERATIONS_FILE), []),
  ])

  const ledger = findSellerLedger(truckStore, sellerCode)

  const sellerTickets = (Array.isArray(posTickets) ? posTickets : []).filter((t) => {
    const tSeller = normalizeSellerCode(t?.sellerCode || t?.agency || t?.vendeur)
    if (!sellerCodesMatch(tSeller, sellerCode)) return false
    const tDate = normalizeDateToISO(t?.createdAt || t?.date)
    return !dateISO || tDate === targetISO
  })

  let ventesEspeceAttendu = 0
  let ventesCheque = 0
  let ventesCredit = 0
  let recouvrementsEspece = 0
  let recouvrementsCheque = 0
  let exchangesTotalDH = 0
  let casiersLivresPos = 0
  let casiersRendusPos = 0
  const soldQtyByCode = new Map<string, number>()
  const chequesList: SellerClotureLiveSnapshot['chequesList'] = []

  for (const t of sellerTickets) {
    const total = Number(t?.total || 0)
    const received = Number(t?.received ?? t?.regAmount ?? total)
    const mode = String(t?.paymentMode || t?.paymentMethod || 'ESPECE').toUpperCase()
    exchangesTotalDH += Math.max(0, Number(t?.exchangeTotal || 0))
    casiersLivresPos += Math.max(0, Number(t?.casiersDelivered ?? t?.casiers_delivered ?? 0))
    casiersRendusPos += Math.max(0, Number(t?.casiersReturned ?? t?.casiers_returned ?? 0))
    if (mode.includes('CHEQ') || mode.includes('EFF')) {
      ventesCheque += total
      chequesList.push({
        id: `CHQ-${t.id}`,
        numero: String(t.checkNumber || t.id || 'N/A'),
        clientCode: String(t.clientId || t.clientCode || '999'),
        clientName: String(t.client || 'Client'),
        vendeur: `${sellerCode}: ${ledger?.sellerName || 'VENDEUR'}`,
        banque: 'Banque Client (POS)',
        montant: total,
        echeance: t.dueDate || targetISO,
        hoursLeft: 24,
        status: 'a_deposer_48h',
        creditBlocked: false,
        clientSolde: Math.max(0, total - received),
      })
    } else if (mode.includes('CREDIT')) {
      ventesCredit += Math.max(0, total - received)
      ventesEspeceAttendu += received
    } else {
      ventesEspeceAttendu += received > 0 ? received : total
    }

    for (const it of t?.items || []) {
      const canonical = resolveCanonicalArticle(it?.code || it?.productId || it?.ref, it?.designation)
      const qte = Number(it?.qte ?? it?.quantity ?? 0)
      soldQtyByCode.set(canonical.code, (soldQtyByCode.get(canonical.code) || 0) + qte)
    }
  }

  const sellerOps = (Array.isArray(posOps) ? posOps : []).filter((op) =>
    sellerCodesMatch(op?.sellerCode || op?.sellerId, sellerCode)
  )

  // Reconcile debt collections (Quittances Caisse POS) into cash/cheques expected at Clôture
  const quittancesOps = sellerOps.filter(
    (op) => op.opType === 'QUITTANCE' && (!dateISO || normalizeDateToISO(op.date || op.createdAt) === targetISO)
  )
  for (const op of quittancesOps) {
    const amt = Math.max(0, Number(op.amount || 0))
    if (amt <= 0) continue
    const qMode = String(op.category || op.payload?.paymentMethod || 'ESPECE').toUpperCase()
    if (qMode.includes('CHEQ') || qMode.includes('EFF')) {
      recouvrementsCheque += amt
      ventesCheque += amt
      chequesList.push({
        id: `CHQ-${op.id}`,
        numero: String(op.payload?.checkNumber || op.id || 'QUITTANCE'),
        clientCode: String(op.clientCode || '999'),
        clientName: String(op.clientName || op.label || 'Recouvrement Client'),
        vendeur: `${sellerCode}: ${ledger?.sellerName || 'VENDEUR'}`,
        banque: 'Banque Client (Quittance POS)',
        montant: amt,
        echeance: targetISO,
        hoursLeft: 24,
        status: 'a_deposer_48h',
        creditBlocked: false,
        clientSolde: Number(op.payload?.newBalance || 0),
      })
    } else {
      recouvrementsEspece += amt
      ventesEspeceAttendu += amt
    }
  }

  // Standalone exchanges (avoid double-counting invoice-deducted ones already summed from tickets)
  for (const op of sellerOps) {
    if (op.opType !== 'EXCHANGE') continue
    if (dateISO && normalizeDateToISO(op.date || op.createdAt) !== targetISO) continue
    if (op.payload?.deductedFromInvoice) continue
    exchangesTotalDH += Math.max(0, Number(op.amount || 0))
  }

  const expenses: SellerClotureLiveSnapshot['expenses'] = sellerOps
    .filter((op) => op.opType === 'EXPENSE' && (!dateISO || normalizeDateToISO(op.date || op.createdAt) === targetISO))
    .map((op) => ({
      id: op.id,
      compte: op.category?.toLowerCase().includes('gasoil') ? '60221' : '6002',
      label: op.label || op.category || 'Charge de route POS',
      montant: Number(op.amount || 0),
      justificatif: 'Synchronisé depuis SALGES POS',
      status: op.status || 'approved',
    }))

  const healthyReturnsByCode = new Map<string, number>()
  const damagedExchangeByCode = new Map<string, number>()
  for (const op of sellerOps) {
    if (op.opType !== 'RETURN' && op.opType !== 'EXCHANGE') continue
    if (dateISO && normalizeDateToISO(op.date || op.createdAt) !== targetISO) continue
    const isDamagedReturn =
      op.opType === 'EXCHANGE' ||
      op.payload?.returnCondition === 'damaged' ||
      /périm|avarie|cass|fuite|gonfl|expir/i.test(String(op.label || ''))
    for (const it of op.items || []) {
      const canonical = resolveCanonicalArticle(it.code || it.ref, it.designation)
      const q = Number(it.quantity || 0)
      if (isDamagedReturn) {
        damagedExchangeByCode.set(canonical.code, (damagedExchangeByCode.get(canonical.code) || 0) + q)
      } else {
        healthyReturnsByCode.set(canonical.code, (healthyReturnsByCode.get(canonical.code) || 0) + q)
      }
    }
  }

  const latestDechargement = sellerOps.find(
    (op) => op.opType === 'DECHARGEMENT' && (!dateISO || normalizeDateToISO(op.date || op.createdAt) === targetISO)
  )
  const dechargementCounts =
    latestDechargement?.payload?.counts && typeof latestDechargement.payload.counts === 'object'
      ? (latestDechargement.payload.counts as Record<string, number>)
      : null

  const latestClotureZ = sellerOps.find(
    (op) => op.opType === 'CLOTURE_Z' && (!dateISO || normalizeDateToISO(op.date || op.createdAt) === targetISO)
  )
  const submittedActualCash =
    latestClotureZ?.payload?.actualCash !== undefined && latestClotureZ?.payload?.actualCash !== null
      ? Number(latestClotureZ.payload.actualCash)
      : latestClotureZ
        ? Number(latestClotureZ.amount)
        : null

  const seenStockCodes = new Set<string>()
  const stockLines: SellerClotureLiveSnapshot['stockLines'] = (ledger?.items || []).map((it) => {
    seenStockCodes.add(it.code)
    const soldFromTickets = soldQtyByCode.get(it.code) || 0
    const ventesBL = Math.max(it.soldQty || 0, soldFromTickets)
    const avoirs = Math.max(it.returnedHealthyQty || 0, healthyReturnsByCode.get(it.code) || 0)
    const perimeChange = Math.max(it.damagedChangeQty || 0, damagedExchangeByCode.get(it.code) || 0)
    const computedSoir = Math.max(0, it.stockMatin - ventesBL + avoirs)
    const countedSoir =
      dechargementCounts && (dechargementCounts[it.code] !== undefined || dechargementCounts[it.ref] !== undefined)
        ? Number(dechargementCounts[it.code] ?? dechargementCounts[it.ref])
        : computedSoir
    return {
      code: it.code,
      ref: it.ref,
      designation: `${it.code} ${it.designation}`.trim(),
      colisage: it.packagingQty || 12,
      pu: it.pu,
      stockMatin: it.stockMatin,
      ventesBL,
      avoirs,
      stockSoir: countedSoir,
      perimeChange,
    }
  })

  // Surface any exchanged/damaged SKU even if absent from morning F15 ledger
  damagedExchangeByCode.forEach((dmgQty, code) => {
    if (seenStockCodes.has(code) || dmgQty <= 0) return
    const canonical = resolveCanonicalArticle(code)
    stockLines.push({
      code: canonical.code,
      ref: canonical.ref,
      designation: `${canonical.code} ${canonical.designation}`.trim(),
      colisage: canonical.packagingQty || 12,
      pu: canonical.pu,
      stockMatin: 0,
      ventesBL: soldQtyByCode.get(code) || 0,
      avoirs: healthyReturnsByCode.get(code) || 0,
      stockSoir: 0,
      perimeChange: dmgQty,
    })
  })

  // If POS sold items without a morning F15 ledger yet, surface them as well
  if ((ledger?.items || []).length === 0 && soldQtyByCode.size > 0) {
    soldQtyByCode.forEach((qty, code) => {
      if (seenStockCodes.has(code)) return
      const canonical = resolveCanonicalArticle(code)
      const healthyRet = healthyReturnsByCode.get(code) || 0
      const countedSoir =
        dechargementCounts && (dechargementCounts[canonical.code] !== undefined || dechargementCounts[canonical.ref] !== undefined)
          ? Number(dechargementCounts[canonical.code] ?? dechargementCounts[canonical.ref])
          : healthyRet
      stockLines.push({
        code: canonical.code,
        ref: canonical.ref,
        designation: `${canonical.code} ${canonical.designation}`,
        colisage: canonical.packagingQty,
        pu: canonical.pu,
        stockMatin: qty,
        ventesBL: qty,
        avoirs: healthyRet,
        stockSoir: countedSoir,
        perimeChange: damagedExchangeByCode.get(code) || 0,
      })
    })
  }

  const casiersSoldeNetPos = casiersLivresPos - casiersRendusPos

  const hasLiveData = Boolean(
    ledger ||
      sellerTickets.length > 0 ||
      quittancesOps.length > 0 ||
      expenses.length > 0 ||
      latestDechargement ||
      latestClotureZ
  )

  return {
    sellerCode,
    dateISO: targetISO,
    hasLiveData,
    ventesEspeceAttendu: Number(ventesEspeceAttendu.toFixed(2)),
    ventesCheque: Number(ventesCheque.toFixed(2)),
    ventesCredit: Number(ventesCredit.toFixed(2)),
    recouvrementsEspece: Number(recouvrementsEspece.toFixed(2)),
    recouvrementsCheque: Number(recouvrementsCheque.toFixed(2)),
    exchangesTotalDH: Number(exchangesTotalDH.toFixed(2)),
    casiersLivresPos,
    casiersRendusPos,
    casiersSoldeNetPos,
    salesCount: sellerTickets.length,
    submittedActualCash,
    dechargementValidated: Boolean(latestDechargement),
    chequesList,
    expenses,
    stockLines,
  }
}

export async function ensureOperationalStoresInitialized(): Promise<{
  createdFiles: string[]
  activeStoresCount: number
}> {
  const now = new Date().toISOString()
  const createdFiles: string[] = []

  const commandesPath = getSharedFilePath(COMMANDES_TOURNEES_FILE)
  if (!fs.existsSync(/*turbopackIgnore: true*/ commandesPath)) {
    const bons = await loadCommandesTournees()
    await saveCommandesTournees(bons)
    createdFiles.push(COMMANDES_TOURNEES_FILE)
  }

  const truckPath = getSharedFilePath(TRUCK_INVENTORY_FILE)
  if (!fs.existsSync(/*turbopackIgnore: true*/ truckPath)) {
    const bons = await loadCommandesTournees()
    const validatedBons = bons.filter((b) => b.valider === true)
    if (validatedBons.length > 0) {
      for (const bon of validatedBons) {
        await applyTruckLoadFromBon(bon)
      }
    } else {
      await writeJsonAtomically(truckPath, { updatedAt: now, sellers: {} })
    }
    createdFiles.push(TRUCK_INVENTORY_FILE)
  }

  const staticDefaults: Array<[string, unknown]> = [
    [STOCK_DAILY_FILE, {}],
    [CLOTURES_VENDEURS_FILE, { updatedAt: now, guichetClosures: [], comptoirRecords: [] }],
    [RRECUP_CARRYOVER_FILE, { updatedAt: now, latest: null, bySeller: {} }],
    [POS_OPERATIONS_FILE, []],
    ['shared-pos-sales.json', []],
    [FRIGO_H15_FILE, {}],
    [ABIMES_T46_FILE, []],
    [REDRESSEMENTS_T47_FILE, []],
  ]

  for (const [filename, defaultValue] of staticDefaults) {
    const filePath = getSharedFilePath(filename)
    if (!fs.existsSync(/*turbopackIgnore: true*/ filePath)) {
      await writeJsonAtomically(filePath, defaultValue)
      createdFiles.push(filename)
    }
  }

  const primaryBusStores = [
    COMMANDES_TOURNEES_FILE,
    TRUCK_INVENTORY_FILE,
    STOCK_DAILY_FILE,
    CLOTURES_VENDEURS_FILE,
    'shared-pos-sales.json',
    'shared-emballages-saisie.json',
  ]
  const activeStoresCount = primaryBusStores.filter((f) =>
    fs.existsSync(/*turbopackIgnore: true*/ getSharedFilePath(f))
  ).length

  return {
    createdFiles,
    activeStoresCount,
  }
}
