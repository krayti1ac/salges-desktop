import fs from 'fs'
import {
  getCandidateFilePaths,
  getSharedFilePath,
  readJsonSafely,
  sharedFileExistsSafely,
  updateJsonAtomically,
  writeJsonAtomically,
} from '@/lib/shared-paths'
import {
  SEED_T15_COMMANDES_ENTETES,
  type T15CommandeEntete,
} from '@/lib/msAccessCommandesTourneesEngine'
import {
  resolveCanonicalArticle,
  type CanonicalArticleInfo,
} from '@/lib/canonical-articles-registry'

export { resolveCanonicalArticle, type CanonicalArticleInfo }

export const COMMANDES_TOURNEES_FILE = 'shared-commandes-tournees.json'
export const TRUCK_INVENTORY_FILE = 'shared-truck-inventory.json'
export const STOCK_DAILY_FILE = 'shared-stock-daily.json'
export const CLOTURES_VENDEURS_FILE = 'shared-clotures-vendeurs.json'
export const RRECUP_CARRYOVER_FILE = 'shared-rrecup-carryover.json'
export const POS_OPERATIONS_FILE = 'shared-pos-operations.json'
export const FRIGO_H15_FILE = 'shared-frigo-h15.json'
export const ABIMES_T46_FILE = 'shared-abimes-t46.json'
export const REDRESSEMENTS_T47_FILE = 'shared-redressements-t47.json'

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
  mode: 'guichet_moderne' | 'comptoir_2030_f16' | 'pos_ticket_z'
  status?: 'CLOTUREE' | 'PENDING'
  auditLog?: Array<{
    time: string
    actor: string
    stage: string
    status: 'EXISTE_DEJA' | 'INCOMPLETE' | 'VALIDE'
    message: string
  }>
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
      const existing = nextSellers[ledger.sellerCode]
      let finalLedger = ledger

      // If same seller & same day already has an active load:
      // - Different nCommande (2nd trip / restock): merge quantities and keep soldQty!
      // - Same nCommande (re-validation): keep live soldQty/returns and adjust current stock
      if (existing && existing.loadDateISO === ledger.loadDateISO) {
        const isAdditionalTrip =
          existing.lastLoadNumber &&
          bon.nCommande &&
          existing.lastLoadNumber !== bon.nCommande
        const mergedMap = new Map<string, SharedTruckItem>()
        for (const oldIt of existing.items || []) {
          mergedMap.set(oldIt.code, { ...oldIt })
        }
        for (const newIt of ledger.items) {
          const prev = mergedMap.get(newIt.code)
          if (!prev) {
            mergedMap.set(newIt.code, { ...newIt })
          } else if (isAdditionalTrip) {
            const nextMatin = prev.stockMatin + newIt.stockMatin
            const nextStock = Math.max(0, prev.stock + newIt.stockMatin)
            mergedMap.set(newIt.code, {
              ...prev,
              pu: newIt.pu || prev.pu,
              packagingQty: newIt.packagingQty || prev.packagingQty,
              stockMatin: nextMatin,
              stock: nextStock,
              returnedHealthyQty: prev.returnedHealthyQty + newIt.returnedHealthyQty,
              damagedChangeQty: prev.damagedChangeQty + newIt.damagedChangeQty,
            })
          } else {
            const preservedSold = prev.soldQty || 0
            const preservedRet = Math.max(prev.returnedHealthyQty || 0, newIt.returnedHealthyQty || 0)
            const preservedDmg = Math.max(prev.damagedChangeQty || 0, newIt.damagedChangeQty || 0)
            mergedMap.set(newIt.code, {
              ...newIt,
              soldQty: preservedSold,
              returnedHealthyQty: preservedRet,
              damagedChangeQty: preservedDmg,
              stock: Math.max(0, newIt.stockMatin - preservedSold + preservedRet),
            })
          }
        }
        finalLedger = {
          ...ledger,
          items: Array.from(mergedMap.values()),
        }
      }

      nextSellers[ledger.sellerCode] = finalLedger
      const chaufKey = normalizeSellerCode(bon.codeChauffeur)
      if (chaufKey && chaufKey !== ledger.sellerCode && !nextSellers[chaufKey]) {
        nextSellers[chaufKey] = { ...finalLedger }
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
  const targetMs = Date.parse(`${targetISO}T12:00:00Z`)
  for (const rec of records) {
    if (!rec || rec.consumedByCommande) continue
    if (rec.dateCloture) {
      const recISO = normalizeDateToISO(rec.dateCloture)
      const recMs = Date.parse(`${recISO}T12:00:00Z`)
      if (Number.isFinite(targetMs) && Number.isFinite(recMs)) {
        const diffDays = (targetMs - recMs) / (1000 * 60 * 60 * 24)
        // Exclude future closures or stale closures older than 6 days (covers Friday + Eid holidays)
        if (diffDays < -0.5 || diffDays > 6.5) continue
      }
    }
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

  const matchedFrigoDoc =
    frigoDoc?.byDate && typeof frigoDoc.byDate === 'object' && frigoDoc.byDate[targetISO]
      ? frigoDoc.byDate[targetISO]
      : frigoDoc && frigoDoc.savedAt && normalizeDateToISO(frigoDoc.dateCommande) === targetISO
        ? frigoDoc
        : null

  if (matchedFrigoDoc && Array.isArray(matchedFrigoDoc.lignes)) {
    for (const line of matchedFrigoDoc.lignes) {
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

  const rawLedger = findSellerLedger(truckStore, sellerCode)
  const effectiveTargetISO = dateISO
    ? normalizeDateToISO(dateISO)
    : rawLedger?.loadDateISO
      ? normalizeDateToISO(rawLedger.loadDateISO)
      : targetISO
  const ledger =
    rawLedger && (!rawLedger.loadDateISO || normalizeDateToISO(rawLedger.loadDateISO) === effectiveTargetISO)
      ? rawLedger
      : null

  const sellerTickets = (Array.isArray(posTickets) ? posTickets : []).filter((t) => {
    if (t?.cancelled || String(t?.status || '').toLowerCase() === 'cancelled') return false
    const tSeller = normalizeSellerCode(t?.sellerCode || t?.agency || t?.vendeur)
    if (!sellerCodesMatch(tSeller, sellerCode)) return false
    const tDate = normalizeDateToISO(t?.createdAt || t?.date)
    return tDate === effectiveTargetISO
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
    (op) => op.opType === 'QUITTANCE' && normalizeDateToISO(op.date || op.createdAt) === effectiveTargetISO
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
    if (normalizeDateToISO(op.date || op.createdAt) !== effectiveTargetISO) continue
    if (op.payload?.deductedFromInvoice) continue
    exchangesTotalDH += Math.max(0, Number(op.amount || 0))
  }

  const expenses: SellerClotureLiveSnapshot['expenses'] = sellerOps
    .filter((op) => op.opType === 'EXPENSE' && normalizeDateToISO(op.date || op.createdAt) === effectiveTargetISO)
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
    if (normalizeDateToISO(op.date || op.createdAt) !== effectiveTargetISO) continue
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
    (op) => op.opType === 'DECHARGEMENT' && normalizeDateToISO(op.date || op.createdAt) === effectiveTargetISO
  )
  const dechargementCounts =
    latestDechargement?.payload?.counts && typeof latestDechargement.payload.counts === 'object'
      ? (latestDechargement.payload.counts as Record<string, number>)
      : null

  const latestClotureZ = sellerOps.find(
    (op) => op.opType === 'CLOTURE_Z' && normalizeDateToISO(op.date || op.createdAt) === effectiveTargetISO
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
    dateISO: effectiveTargetISO,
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
  if (!(await sharedFileExistsSafely(commandesPath))) {
    const bons = await loadCommandesTournees()
    await saveCommandesTournees(bons)
    createdFiles.push(COMMANDES_TOURNEES_FILE)
  }

  const truckPath = getSharedFilePath(TRUCK_INVENTORY_FILE)
  if (!(await sharedFileExistsSafely(truckPath))) {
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
    if (!(await sharedFileExistsSafely(filePath))) {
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
  const existenceChecks = await Promise.all(
    primaryBusStores.map((f) => sharedFileExistsSafely(getSharedFilePath(f)))
  )
  const activeStoresCount = existenceChecks.filter(Boolean).length

  return {
    createdFiles,
    activeStoresCount,
  }
}
