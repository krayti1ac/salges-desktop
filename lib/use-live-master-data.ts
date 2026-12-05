'use client'

import { useEffect, useState } from 'react'
import { mergeStringOptions } from '@/lib/master-data-utils'
export { mergeStringOptions }
import {
  DEFAULT_SYSTEM_AGENCES,
  getAllSystemAgencies,
  getAllSystemUsers,
  getAllReceptionDepots,
  getSalesTourneeAgencies,
  getTruckAgencies,
  initAgenciesAutoSync,
  type AgenceRecord,
  type SystemUser,
} from '@/lib/user-agencies'
import {
  DEFAULT_SUPPLIERS,
  getPurchaseSuppliers,
  getSuppliersList,
  initSuppliersAutoSync,
  type SupplierRecord,
} from '@/lib/user-suppliers'
import {
  DEFAULT_CLIENTS,
  getActiveClients,
  getClientsList,
  initClientsAutoSync,
  type ClientRecord,
} from '@/lib/user-clients'
import {
  DEFAULT_BANKS,
  getActiveBanks,
  getBanksList,
  initBanksAutoSync,
  type BankRecord,
} from '@/lib/user-banks'
import {
  DEFAULT_CAISSES_LIST,
  getActiveCaisses,
  getCaissesList,
  initCaissesAutoSync,
  type CaisseRecord,
} from '@/lib/user-caisses'
import {
  DEFAULT_SECTORS,
  getActiveSectors,
  getSectorsList,
  initSectorsAutoSync,
  type SectorRecord,
} from '@/lib/user-sectors'
import {
  DEFAULT_EMBALLAGES,
  getAllActivePackaging,
  getConsigneEmballageSlots,
  getEmballagesTable,
  initEmballagesAutoSync,
  type ConsigneSlotMeta,
  type EmballageRecord,
} from '@/lib/user-emballages'
import {
  getVendeursList,
  type VendeurRecord,
} from '@/lib/user-chauffeurs'
import {
  DEFAULT_CHARGES,
  getActiveCharges,
  getChargesList,
  initChargesAutoSync,
  type ChargeRecord,
} from '@/lib/user-charges'
import {
  DEFAULT_OPS_BANQUE,
  DEFAULT_PAYMENT_MODES,
  getOpsBanqueList,
  getPaymentModesList,
  initOpsBanqueAutoSync,
} from '@/lib/user-ops-banque'
import {
  DEFAULT_MOTIFS_AVARIES,
  DEFAULT_REMARQUES_VISITES,
  getMotifsAvariesList,
  getRemarquesList,
  initRemarquesAutoSync,
} from '@/lib/user-remarques'
import {
  DEFAULT_CLIENT_TYPES,
  getActiveClientTypes,
  getClientTypesList,
  initClientTypesAutoSync,
  type ClientTypeRecord,
} from '@/lib/user-client-types'
import {
  loadSavedT01OverridesFromStorage,
  SEED_T01_ARTICLES,
} from '@/lib/msAccessT01ArticlesEngine'
import {
  loadSavedT00OverridesFromStorage,
  SEED_T00_FAMILLES,
  STORAGE_KEY_T00_FAMILLES,
} from '@/lib/msAccessFamillesEngine'
import { safeLocalStorageSetItem } from '@/lib/safe-storage'

export interface LiveArticleOption {
  code: string
  ref: string
  designation: string
  pu: number
  packaging_qty: number
  category: string
  ordre: number
  supplierName: string | null
}

let cachedSyncArticles: LiveArticleOption[] | null = null
let cachedSyncFamilies: string[] | null = null
let articlesFetchPromise: Promise<void> | null = null

let cachedExtraChauffeurs: VendeurRecord[] | null = null
let chauffeursFetchPromise: Promise<void> | null = null

const BASE_FAMILIES = [
  'LAIT',
  'LAIT UHT',
  'YAOURT',
  'YAOURT FERME',
  'YAOURT BRASSE',
  'YAOURT A BOIRE',
  'JUS & BOISSONS',
  'DESSERT',
  'FROMAGE',
  'FROMAGE FDD',
  'BEURRE',
  'BEURRE & CREME',
  'CREME',
  'DIVERS',
]

function normalizeFamilyLabel(raw: string): string {
  return String(raw || '').trim()
}

function buildSeedArticles(): LiveArticleOption[] {
  return SEED_T01_ARTICLES.map((art) => ({
    code: String(art.CodeArticle || '').trim(),
    ref: String(art.CodeArticle || '').trim(),
    designation: art.Article,
    pu: Number(art.PrixUnitaire || 0),
    packaging_qty: Number(art.UniteEmballage || 1),
    category: art.CodeCategorie || art.CodeFamille || 'LAIT',
    ordre: Number(art.ord || 999),
    supplierName: art.Codefournisseur || null,
  }))
}

function buildSeedFamilies(): string[] {
  const set = new Set<string>(BASE_FAMILIES)
  for (const f of SEED_T00_FAMILLES) {
    if (f.Famille) set.add(f.Famille.trim())
  }
  for (const a of SEED_T01_ARTICLES) {
    if (a.CodeCategorie) set.add(a.CodeCategorie.trim())
  }
  return Array.from(set).filter((s) => s && s !== '#')
}

function readLocalArticlesAndFamilies(): {
  articles: LiveArticleOption[]
  families: string[]
} {
  const articleMap = new Map<string, LiveArticleOption>()
  for (const a of buildSeedArticles()) {
    articleMap.set(a.code, a)
  }
  if (cachedSyncArticles) {
    for (const a of cachedSyncArticles) {
      if (a.code) articleMap.set(a.code, a)
    }
  }

  const familySet = new Set<string>(buildSeedFamilies())
  if (cachedSyncFamilies) {
    for (const f of cachedSyncFamilies) {
      const clean = normalizeFamilyLabel(f)
      if (clean && clean !== '#') familySet.add(clean)
    }
  }

  if (typeof window !== 'undefined') {
    for (const t01 of loadSavedT01OverridesFromStorage()) {
      if (t01.CodeSusp) {
        const suspCode = String(t01.CodeArticle || '').trim()
        if (suspCode) articleMap.delete(suspCode)
        continue
      }
      const code = String(t01.CodeArticle || '').trim()
      if (!code) continue
      const existing = articleMap.get(code)
      articleMap.set(code, {
        code,
        ref: code,
        designation: t01.Article || existing?.designation || code,
        pu: Number(t01.PrixUnitaire ?? existing?.pu ?? 0),
        packaging_qty: Number(t01.UniteEmballage || existing?.packaging_qty || 1),
        category: t01.CodeCategorie || t01.CodeFamille || existing?.category || 'LAIT',
        ordre: Number(t01.ord ?? existing?.ordre ?? 999),
        supplierName: t01.Codefournisseur || existing?.supplierName || null,
      })
      if (t01.CodeCategorie) familySet.add(t01.CodeCategorie.trim())
    }

    // Server-synced catalog overrides stale local entries unless local was just saved
    if (cachedSyncArticles) {
      for (const a of cachedSyncArticles) {
        if (a.code) articleMap.set(a.code, a)
      }
    }

    for (const fam of loadSavedT00OverridesFromStorage()) {
      if (!fam.CodeSusp && fam.Famille && fam.Famille !== '#') familySet.add(fam.Famille.trim())
    }

    try {
      const rawFam = window.localStorage.getItem('salges_familles')
      if (rawFam) {
        const parsed = JSON.parse(rawFam)
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            const nom = typeof item === 'string' ? item : item?.nom || item?.Famille
            const clean = normalizeFamilyLabel(nom)
            if (clean && clean !== '#') familySet.add(clean)
          }
        }
      }
    } catch {}
  }

  const articles = Array.from(articleMap.values()).sort((a, b) => {
    if (a.ordre !== b.ordre) return a.ordre - b.ordre
    return a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: 'base' })
  })

  return {
    articles,
    families: Array.from(familySet).filter((s) => s && s !== '#'),
  }
}

function fetchArticlesOnce(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  if (cachedSyncArticles) return Promise.resolve()
  if (!articlesFetchPromise) {
    articlesFetchPromise = fetch('/api/sync-articles')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.articles)) {
          cachedSyncArticles = data.articles
          if (Array.isArray(data.families)) {
            cachedSyncFamilies = data.families
          }
          if (Array.isArray(data.famillesT00) && data.famillesT00.length > 0) {
            try {
              safeLocalStorageSetItem(STORAGE_KEY_T00_FAMILLES, JSON.stringify(data.famillesT00))
            } catch {}
          }
          window.dispatchEvent(new CustomEvent('salges_articles_updated'))
        }
      })
      .catch(() => {})
      .finally(() => {
        articlesFetchPromise = null
      })
  }
  return articlesFetchPromise
}

export function notifyArticlesUpdated(detail?: unknown): void {
  cachedSyncArticles = null
  cachedSyncFamilies = null
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('salges_articles_updated', { detail }))
    window.dispatchEvent(new Event('storage'))
    void fetchArticlesOnce()
  }
}

function fetchChauffeursOnce(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  if (cachedExtraChauffeurs) return Promise.resolve()
  if (!chauffeursFetchPromise) {
    chauffeursFetchPromise = fetch('/api/sync-chauffeurs')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.chauffeurs)) {
          cachedExtraChauffeurs = data.chauffeurs
            .filter((c: any) => c && (c.nom || c.name || c.displayLabel))
            .map((c: any, idx: number) => {
              const code = String(c.code || '').trim()
              const nom = String(c.nom || c.name || '').trim()
              const displayLabel =
                String(c.displayLabel || '').trim() ||
                (code && nom && !nom.startsWith(code) ? `${code}:${nom}` : nom || code)
              return {
                id: c.id || `ch-api-${idx}`,
                code,
                nom: nom || displayLabel,
                displayLabel,
                telephone: c.telephone || c.phone || '',
                cin: c.cin || '',
                type: c.type || 'vendeur_tournee',
                active: c.active !== false,
                remarque: c.remarque || '',
                defaultAgency: c.defaultAgency || displayLabel,
              } as VendeurRecord
            })
          window.dispatchEvent(new CustomEvent('salges_chauffeurs_updated'))
        }
      })
      .catch(() => {})
      .finally(() => {
        chauffeursFetchPromise = null
      })
  }
  return chauffeursFetchPromise
}

function useReactiveTable<T>(
  initialValue: T,
  readLatest: () => T,
  events: string[],
  triggerSync?: () => void
): T {
  const [data, setData] = useState<T>(initialValue)

  useEffect(() => {
    triggerSync?.()
    setData(readLatest())
    const refresh = () => setData(readLatest())
    for (const ev of events) {
      window.addEventListener(ev, refresh)
    }
    window.addEventListener('storage', refresh)
    return () => {
      for (const ev of events) {
        window.removeEventListener(ev, refresh)
      }
      window.removeEventListener('storage', refresh)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return data
}

export function useLiveSuppliers(purchaseOnly = false): SupplierRecord[] {
  return useReactiveTable(
    DEFAULT_SUPPLIERS,
    () => (purchaseOnly ? getPurchaseSuppliers() : getSuppliersList()),
    ['salges_fournisseurs_updated', 'salges_suppliers_updated'],
    initSuppliersAutoSync
  )
}

export function useLiveClients(activeOnly = true): ClientRecord[] {
  return useReactiveTable(
    DEFAULT_CLIENTS,
    () => (activeOnly ? getActiveClients() : getClientsList()),
    ['salges_clients_updated'],
    initClientsAutoSync
  )
}

export function useLiveBanks(activeOnly = true): BankRecord[] {
  return useReactiveTable(
    DEFAULT_BANKS,
    () => (activeOnly ? getActiveBanks() : getBanksList()),
    ['salges_banks_updated'],
    initBanksAutoSync
  )
}

export function useLiveCaisses(activeOnly = true): CaisseRecord[] {
  return useReactiveTable(
    DEFAULT_CAISSES_LIST,
    () => (activeOnly ? getActiveCaisses() : getCaissesList()),
    ['salges_caisses_updated'],
    initCaissesAutoSync
  )
}

export function useLiveSectors(activeOnly = true): SectorRecord[] {
  return useReactiveTable(
    DEFAULT_SECTORS,
    () => (activeOnly ? getActiveSectors() : getSectorsList()),
    ['salges_sectors_updated'],
    initSectorsAutoSync
  )
}

export function useLiveEmballages(activeOnly = true): EmballageRecord[] {
  return useReactiveTable(
    DEFAULT_EMBALLAGES,
    () => (activeOnly ? getAllActivePackaging() : getEmballagesTable()),
    ['salges_emballages_updated'],
    initEmballagesAutoSync
  )
}

export function useLiveConsigneSlots(): ConsigneSlotMeta[] {
  return useReactiveTable(
    getConsigneEmballageSlots(DEFAULT_EMBALLAGES),
    () => getConsigneEmballageSlots(),
    ['salges_emballages_updated'],
    initEmballagesAutoSync
  )
}

export interface LiveAgenciesSnapshot {
  allAgencies: string[]
  receptionDepots: string[]
  salesTournees: AgenceRecord[]
  truckAgencies: string[]
}

const DEFAULT_AGENCIES_SNAPSHOT: LiveAgenciesSnapshot = {
  allAgencies: DEFAULT_SYSTEM_AGENCES.map((a) => a.nom),
  receptionDepots: DEFAULT_SYSTEM_AGENCES.filter(
    (a) => a.agencyType === 'depot_achats' || a.isDepot
  ).map((a) => a.nom),
  salesTournees: DEFAULT_SYSTEM_AGENCES.filter(
    (a) => a.agencyType === 'camion'
  ),
  truckAgencies: DEFAULT_SYSTEM_AGENCES.filter(
    (a) => a.agencyType === 'camion'
  ).map((a) => a.nom),
}

export function useLiveAgencies(): LiveAgenciesSnapshot {
  return useReactiveTable(
    DEFAULT_AGENCIES_SNAPSHOT,
    () => ({
      allAgencies: getAllSystemAgencies(),
      receptionDepots: getAllReceptionDepots(),
      salesTournees: getSalesTourneeAgencies(),
      truckAgencies: getTruckAgencies(),
    }),
    ['salges_agences_updated', 'salges_depots_updated'],
    initAgenciesAutoSync
  )
}

export function useLiveVendeurs(): VendeurRecord[] {
  return useReactiveTable(
    [],
    () => {
      const base = getVendeursList()
      if (!cachedExtraChauffeurs || cachedExtraChauffeurs.length === 0) return base
      const byCode = new Map<string, VendeurRecord>()
      for (const v of base) {
        byCode.set((v.code || v.displayLabel).toLowerCase(), v)
      }
      for (const extra of cachedExtraChauffeurs) {
        const key = (extra.code || extra.displayLabel).toLowerCase()
        if (!byCode.has(key)) byCode.set(key, extra)
      }
      return Array.from(byCode.values())
    },
    ['salges_users_updated', 'salges_vendeurs_updated', 'salges_chauffeurs_updated'],
    () => {
      initAgenciesAutoSync()
      void fetchChauffeursOnce()
    }
  )
}

export function useLiveSystemUsers(): SystemUser[] {
  return useReactiveTable(
    [],
    () => getAllSystemUsers(),
    ['salges_users_updated', 'salges_vendeurs_updated', 'salges_agences_updated'],
    initAgenciesAutoSync
  )
}

export function useLiveArticles(): {
  articles: LiveArticleOption[]
  families: string[]
} {
  return useReactiveTable(
    { articles: buildSeedArticles(), families: buildSeedFamilies() },
    () => readLocalArticlesAndFamilies(),
    ['salges_articles_updated', 'salges_familles_updated'],
    () => {
      fetchArticlesOnce()
    }
  )
}

export function useLiveCharges(activeOnly = true): ChargeRecord[] {
  return useReactiveTable(
    DEFAULT_CHARGES,
    () => (activeOnly ? getActiveCharges() : getChargesList()),
    ['salges_charges_updated'],
    initChargesAutoSync
  )
}

export function useLiveOpsBanque(): string[] {
  return useReactiveTable(
    DEFAULT_OPS_BANQUE,
    () => getOpsBanqueList(),
    ['salges_ops_banque_updated'],
    initOpsBanqueAutoSync
  )
}

export function useLivePaymentModes(): string[] {
  return useReactiveTable(
    DEFAULT_PAYMENT_MODES,
    () => getPaymentModesList(),
    ['salges_payment_modes_updated', 'salges_ops_banque_updated'],
    initOpsBanqueAutoSync
  )
}

export function useLiveRemarques(): string[] {
  return useReactiveTable(
    DEFAULT_REMARQUES_VISITES,
    () => getRemarquesList(),
    ['salges_remarques_updated'],
    initRemarquesAutoSync
  )
}

export function useLiveMotifsAvaries(): string[] {
  return useReactiveTable(
    DEFAULT_MOTIFS_AVARIES,
    () => getMotifsAvariesList(),
    ['salges_motifs_avaries_updated', 'salges_remarques_updated'],
    initRemarquesAutoSync
  )
}

export function useLiveClientTypes(activeOnly = true): ClientTypeRecord[] {
  return useReactiveTable(
    DEFAULT_CLIENT_TYPES,
    () => (activeOnly ? getActiveClientTypes() : getClientTypesList()),
    ['salges_client_types_updated'],
    initClientTypesAutoSync
  )
}
