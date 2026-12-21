import {
  T01_ARTICLES_COMMANDE_CATALOG,
  calculerEmballagesCommande,
  recalculerTotauxDetail,
  type T01ArticleCommandeCatalogItem,
  type T04ChauffeurItem,
  type T15CommandeDetail,
  type T15CommandeEntete,
} from '@/lib/msAccessCommandesTourneesEngine'

export type LoadingViewTab =
  | 'f15_saisie'
  | 'r15_etat'
  | 'pos_requests'
  | 'dechargement_soir'
  | 'historique'
  | 'feuille_chargement'
  | 'journal_ventes'
  | 'recap_ventes'
  | 'ventes_gammes'
  | 'journal_rendus'
  | 'analyse_rendus'
  | 'vente_tournee_f20'
  | 'ventes_tournee_mois'
  | 'variation_ca_tournee'
  | 'f05_tournees'
  | 'ventes_grossiste_f203'
  | 'controle_emballages_f33'
  | 'vente_chauffeur_f19'
  | 'commission_chauffeurs_f19'
  | 'comparatif_ventes_f32d'
  | 'comparatif_ventes_f50'
  | 'comparatif_ventes_f51'
  | 'comparatif_obj_achat_f70'
  | 'objectif_agence_f70'
  | 'edition_objectif_f70'
  | 'f80_objectif_tournee'
  | 'edition_objectif_tournee_e80'
  | 'validation_objectif_tournee_f80'
  | 'comparatif_obj_vente_tournee_f80'
  | 'f81_generation_obj_tournee'
  | 'cloture_vendeur_comptoir'
  | 'synthese_ventes_periode'

export type LoadingDropdownMenu =
  | 'ventes'
  | 'comparatifs'
  | 'rendus'
  | 'objectifs'
  | 'tournees'
  | null

export type LoadingModeMaj = 'Consultation' | 'Modification' | 'Ajout'

export interface PosLoadingRequestLine {
  productId?: string
  code: string
  designation: string
  pu: number
  packagingQty: number
  requestedCasiers?: number
  requestedUnits?: number
  approvedCasiers?: number
  approvedUnits?: number
  casiers: number
  units: number
  totalValue: number
}

export interface PosLoadingRequestItem {
  id: string
  sellerId?: string
  sellerCode: string
  sellerName: string
  agencyCode: string
  agencyName?: string
  targetDate: string
  requestedTotalCasiers?: number
  requestedTotalValueDH?: number
  approvedTotalCasiers?: number
  approvedTotalValueDH?: number
  totalCasiers: number
  totalValueDH: number
  items: PosLoadingRequestLine[]
  status: 'EN_ATTENTE_MAGASINIER' | 'PREPAREE_DEPOT' | 'CHARGEE' | 'REFUSEE'
  notes?: string
  adminNote?: string
  approvedAt?: string
  approvedBy?: string
  createdAt: string
  updatedAt?: string
}

export interface PosDraftLineQty {
  casiers: number
  units: number
}

export interface CarryoverArticleLike {
  codeProduit: string
  qteTotal: number
}

export interface CarryoverPayloadLike {
  vendeurNom?: string
  vendeurCode?: string
  totalValeurDH: number
  articles?: CarryoverArticleLike[]
}

export interface LoadingSubformTotals {
  totalChargement: number
  totalChargementPVN: number
  totalQteEmb: number
  totalQteUnites: number
  totalRRecup: number
  totalRTech: number
  totalRComer: number
  totalTotRend: number
  totalVTotRend: number
  totalRecupVal: number
}

export interface LiveArticleMinimal {
  ref: string
  designation: string
  category?: string
  pu: number
  packaging_qty?: number
}

export const FALLBACK_VEHICULE_OPTIONS: string[] = [
  '06083-A-76',
  '44821-A-50',
  '19240-B-50',
  '72110-A-50',
  '33410-A-50',
  '55109-A-50',
]

export function resolveLoadingViewTab(
  op: string | null,
  tab: string | null
): LoadingViewTab | null {
  if (op === 'dechargement' || tab === 'f16_rendus') return 'dechargement_soir'
  if (tab === 'historique') return 'historique'
  if (tab === 'feuille_chargement') return 'feuille_chargement'
  if (tab === 'journal_ventes' || tab === 'f18') return 'journal_ventes'
  if (tab === 'recap_ventes' || tab === 'recap') return 'recap_ventes'
  if (tab === 'ventes_gammes' || tab === 'f49') return 'ventes_gammes'
  if (tab === 'journal_rendus' || tab === 'f181') return 'journal_rendus'
  if (tab === 'analyse_rendus' || tab === 'f182') return 'analyse_rendus'
  if (tab === 'vente_tournee_f20' || tab === 'f20') return 'vente_tournee_f20'
  if (tab === 'ventes_tournee_mois' || tab === 'f201') return 'ventes_tournee_mois'
  if (tab === 'variation_ca_tournee' || tab === 'f202') return 'variation_ca_tournee'
  if (tab === 'f05_tournees' || tab === 'f05' || tab === 'tournees') return 'f05_tournees'
  if (tab === 'ventes_grossiste' || tab === 'f203') return 'ventes_grossiste_f203'
  if (tab === 'controle_emballages' || tab === 'f33' || tab === 'emballages') {
    return 'controle_emballages_f33'
  }
  if (tab === 'vente_chauffeur' || tab === 'f19' || tab === 'chauffeur') {
    return 'vente_chauffeur_f19'
  }
  if (tab === 'commission_chauffeurs' || tab === 'f19_comm' || tab === 'commission') {
    return 'commission_chauffeurs_f19'
  }
  if (tab === 'comparatif_ventes' || tab === 'f32d' || tab === 'comparatif') {
    return 'comparatif_ventes_f32d'
  }
  if (tab === 'f50' || tab === 'comparatif_f50' || tab === 'comparatif_global') {
    return 'comparatif_ventes_f50'
  }
  if (tab === 'f51' || tab === 'comparatif_trn' || tab === 'comparatif_f51') {
    return 'comparatif_ventes_f51'
  }
  if (tab === 'f70' || tab === 'comparatif_obj' || tab === 'comparatif_obj_achat_f70') {
    return 'comparatif_obj_achat_f70'
  }
  if (tab === 'f70_obj' || tab === 'objectif_agence' || tab === 'f70_saisie') {
    return 'objectif_agence_f70'
  }
  if (tab === 'edition_objectif' || tab === 'f70_edition' || tab === 'e70') {
    return 'edition_objectif_f70'
  }
  if (
    tab === 'f80' ||
    tab === 'f80_maj' ||
    tab === 'maj_obj_tournee' ||
    tab === 'f80_objectif_tournee'
  ) {
    return 'f80_objectif_tournee'
  }
  if (tab === 'edition_tournee' || tab === 'e80' || tab === 'edition_objectif_tournee_e80') {
    return 'edition_objectif_tournee_e80'
  }
  if (
    tab === 'validation_tournee' ||
    tab === 'val_tournee' ||
    tab === 'validation_objectif_tournee_f80'
  ) {
    return 'validation_objectif_tournee_f80'
  }
  if (
    tab === 'comparatif_tournee' ||
    tab === 'comparatif_obj_tournee' ||
    tab === 'comparatif_obj_vente_tournee_f80' ||
    tab === 'f80_comp'
  ) {
    return 'comparatif_obj_vente_tournee_f80'
  }
  if (
    tab === 'f81' ||
    tab === 'f81_generation_obj_tournee' ||
    tab === 'objectif_tournee' ||
    tab === 'tournees_obj'
  ) {
    return 'f81_generation_obj_tournee'
  }
  if (tab === 'cloture_vendeur' || tab === 'cloture_comptoir' || tab === 'cloture') {
    return 'cloture_vendeur_comptoir'
  }
  if (tab === 'synthese_periode' || tab === 'ventes_periode' || tab === 'manques_vendeurs') {
    return 'synthese_ventes_periode'
  }
  if (tab === 'demandes_pos' || tab === 'pos_requests') return 'pos_requests'
  if (tab === 'f15') return 'f15_saisie'
  return null
}

/**
 * Deduplicate tournee loading bons by normalized nCommande (trim + uppercase).
 */
export function deduplicateBonsByCommande(bons: T15CommandeEntete[]): T15CommandeEntete[] {
  const seen = new Set<string>()
  const unique: T15CommandeEntete[] = []
  for (const b of bons || []) {
    if (!b?.nCommande) continue
    const key = String(b.nCommande).trim().toUpperCase()
    if (!key || seen.has(key)) continue
    seen.add(key)
    unique.push(b)
  }
  return unique
}

/**
 * Prepend a newly generated/converted bon while replacing any existing bon with the same nCommande.
 */
export function upsertBonAtTop(
  bons: T15CommandeEntete[],
  newBon: T15CommandeEntete
): T15CommandeEntete[] {
  const targetKey = String(newBon.nCommande || '').trim().toUpperCase()
  return [
    newBon,
    ...bons.filter((b) => String(b.nCommande || '').trim().toUpperCase() !== targetKey),
  ]
}

export function mergeLiveArticlesIntoCommandeCatalog(
  liveArticles: LiveArticleMinimal[]
): T01ArticleCommandeCatalogItem[] {
  const byCode = new Map<string, T01ArticleCommandeCatalogItem>()
  T01_ARTICLES_COMMANDE_CATALOG.forEach((a) => byCode.set(a.codeArticle, a))
  liveArticles.forEach((a, idx) => {
    if (!a?.ref || byCode.has(a.ref)) return
    const unite = Math.max(1, Number(a.packaging_qty) || 24)
    byCode.set(a.ref, {
      ord: T01_ARTICLES_COMMANDE_CATALOG.length + idx + 1,
      codeArticle: a.ref,
      article: `${a.ref} ${a.designation}`.trim(),
      codeFamille: a.category || 'LAIT',
      codeCategorie: a.category || 'LAIT',
      nomCategorie: a.category || 'LAIT',
      prixUnitaire: a.pu,
      prixUnitaireG: a.pu,
      prixUnitaireSpecial: a.pu,
      prixAchat: a.pu,
      prixUnitaireRendus: a.pu,
      prixUnitaireRendusG: a.pu,
      prixUnitaireRendusSpecial: a.pu,
      tauxResT: 0,
      codeEmballage: 'CASIER 24',
      uniteEmballage: unite,
      uniteVente: 'U',
      unitePack: unite,
      pvnDisplay: a.pu,
      affichcmd: true,
      codeSusp: false,
    })
  })
  return Array.from(byCode.values())
}

export function filterAndSortCommandeLines(
  lines: T15CommandeDetail[],
  filterOnlyNonZero: boolean,
  isPrintView: boolean
): T15CommandeDetail[] {
  const sorted = [...lines].sort((a, b) => a.ord - b.ord)
  if (filterOnlyNonZero && !isPrintView) {
    return sorted.filter((l) => (Number(l.qteCommandee) || 0) + (Number(l.qtesupp) || 0) !== 0)
  }
  return sorted
}

export function computeSubformTotals(lines: T15CommandeDetail[]): LoadingSubformTotals {
  return lines.reduce<LoadingSubformTotals>(
    (acc, l) => {
      acc.totalChargement += l.chargement
      acc.totalChargementPVN += l.chargementPVN
      acc.totalQteEmb += l.qteCommandee
      acc.totalQteUnites += l.qteTotal
      acc.totalRRecup += l.rRecup
      acc.totalRTech += l.rTech
      acc.totalRComer += l.rComer
      acc.totalTotRend += l.totRend
      acc.totalVTotRend += l.vTotRend
      acc.totalRecupVal += l.recupVal
      return acc
    },
    {
      totalChargement: 0,
      totalChargementPVN: 0,
      totalQteEmb: 0,
      totalQteUnites: 0,
      totalRRecup: 0,
      totalRTech: 0,
      totalRComer: 0,
      totalTotRend: 0,
      totalVTotRend: 0,
      totalRecupVal: 0,
    }
  )
}

export function computeEmballagesDepartAndEcart(
  bon: T15CommandeEntete,
  retourEmballageInput: number
): { totalDepart: number; ecart: number } {
  const totalDepart =
    (Number(bon.qteEmballage1) || 0) +
    (Number(bon.qteEmballage2) || 0) +
    (Number(bon.qteEmballage3) || 0) +
    (Number(bon.qteEmballage4) || 0) +
    (Number(bon.qteEmballage5) || 0) +
    (Number(bon.qteEmballage6) || 0)
  return {
    totalDepart,
    ecart: (Number(retourEmballageInput) || 0) - totalDepart,
  }
}

/**
 * Reprice all detail lines when a Tournee changes (N / G / S pricing tiers),
 * delegating exact line math to msAccessCommandesTourneesEngine.recalculerTotauxDetail.
 */
export function repriceLinesForTourneeType(
  lines: T15CommandeDetail[],
  typtrn: 'N' | 'G' | 'S',
  catalog: T01ArticleCommandeCatalogItem[]
): T15CommandeDetail[] {
  const catalogByCode = new Map(catalog.map((a) => [a.codeArticle, a]))
  return lines.map((l) => {
    const catArt = catalogByCode.get(l.codeArticle)
    if (!catArt) return l
    const prixUnitaireC =
      typtrn === 'G'
        ? catArt.prixUnitaireG
        : typtrn === 'S'
        ? catArt.prixUnitaireSpecial
        : catArt.prixUnitaire
    const prixUnitaireR =
      typtrn === 'G'
        ? catArt.prixUnitaireRendusG
        : typtrn === 'S'
        ? catArt.prixUnitaireRendusSpecial
        : catArt.prixUnitaireRendus
    return recalculerTotauxDetail({
      ...l,
      prixUnitaireC,
      prixUnitaireR,
    })
  })
}

/**
 * Inject yesterday's healthy closing return (R.Récup) into bon detail lines
 * using msAccessCommandesTourneesEngine.recalculerTotauxDetail.
 */
export function applyCarryoverToLines(
  lines: T15CommandeDetail[],
  carryover: CarryoverPayloadLike | null
): {
  lines: T15CommandeDetail[]
  injectedCount: number
  mntArt: number
  mntArtPVN: number
} {
  if (!carryover?.articles || carryover.articles.length === 0) {
    return {
      lines,
      injectedCount: 0,
      mntArt: Number(lines.reduce((s, l) => s + l.chargement, 0).toFixed(2)),
      mntArtPVN: Number(lines.reduce((s, l) => s + l.chargementPVN, 0).toFixed(2)),
    }
  }

  let injectedCount = 0
  const updatedLines = lines.map((line) => {
    const match = carryover.articles?.find(
      (a) => a.codeProduit === line.codeArticle || line.article.includes(a.codeProduit)
    )
    if (match && match.qteTotal > 0) {
      injectedCount += 1
      return recalculerTotauxDetail({
        ...line,
        rRecup: match.qteTotal,
      })
    }
    return line
  })

  return {
    lines: updatedLines,
    injectedCount,
    mntArt: Number(updatedLines.reduce((s, l) => s + l.chargement, 0).toFixed(2)),
    mntArtPVN: Number(updatedLines.reduce((s, l) => s + l.chargementPVN, 0).toFixed(2)),
  }
}

export function buildInitialDraftForPosRequest(
  reqItem: PosLoadingRequestItem
): Record<string, PosDraftLineQty> {
  const lineMap: Record<string, PosDraftLineQty> = {}
  for (const ln of reqItem.items || []) {
    const pack = Number(ln.packagingQty) > 1 ? Number(ln.packagingQty) : 1
    lineMap[ln.code] = {
      casiers: Number(ln.approvedCasiers ?? ln.casiers ?? 0),
      units: Number(ln.approvedUnits ?? (pack > 1 ? 0 : ln.units) ?? 0),
    }
  }
  return lineMap
}

export function computePosRequestTotals(
  reqItem: PosLoadingRequestItem,
  draftMap: Record<string, PosDraftLineQty>
): { sumReqCas: number; sumReqVal: number; sumAppCas: number; sumAppVal: number } {
  let sumReqCas = 0
  let sumReqVal = 0
  let sumAppCas = 0
  let sumAppVal = 0

  for (const ln of reqItem.items || []) {
    const pack = Number(ln.packagingQty) > 1 ? Number(ln.packagingQty) : 1
    const rCas = Number(ln.requestedCasiers ?? ln.casiers ?? 0)
    const rUn = Number(ln.requestedUnits ?? (pack > 1 ? 0 : ln.units) ?? 0)
    const rTotU = pack > 1 ? rCas * pack + rUn : rUn || rCas
    sumReqCas += rCas
    sumReqVal += rTotU * Number(ln.pu || 0)

    const ed = draftMap[ln.code]
    const aCas = Number(ed?.casiers ?? ln.approvedCasiers ?? ln.casiers ?? 0)
    const aUn = Number(ed?.units ?? ln.approvedUnits ?? (pack > 1 ? 0 : ln.units) ?? 0)
    const aTotU = pack > 1 ? aCas * pack + aUn : aUn || aCas
    sumAppCas += aCas
    sumAppVal += aTotU * Number(ln.pu || 0)
  }

  return { sumReqCas, sumReqVal, sumAppCas, sumAppVal }
}

export function capPosRequestDraftToDepotStock(
  reqItem: PosLoadingRequestItem,
  depotStockByCode: Record<string, number>
): Record<string, PosDraftLineQty> {
  const nextLines: Record<string, PosDraftLineQty> = {}
  for (const ln of reqItem.items || []) {
    const pack = Number(ln.packagingQty) > 1 ? Number(ln.packagingQty) : 1
    const reqCas = Number(ln.requestedCasiers ?? ln.casiers ?? 0)
    const reqUn = Number(ln.requestedUnits ?? (pack > 1 ? 0 : ln.units) ?? 0)
    const reqTotalU = pack > 1 ? reqCas * pack + reqUn : reqUn || reqCas
    const stockU = depotStockByCode[String(ln.code).trim().toUpperCase()]
    if (stockU !== undefined) {
      const allowedU = Math.max(0, Math.min(reqTotalU, stockU))
      nextLines[ln.code] = {
        casiers: pack > 1 ? Math.floor(allowedU / pack) : 0,
        units: pack > 1 ? allowedU % pack : allowedU,
      }
    } else {
      nextLines[ln.code] = { casiers: reqCas, units: reqUn }
    }
  }
  return nextLines
}

export function resetPosRequestDraftToRequested(
  reqItem: PosLoadingRequestItem
): Record<string, PosDraftLineQty> {
  const nextLines: Record<string, PosDraftLineQty> = {}
  for (const ln of reqItem.items || []) {
    const pack = Number(ln.packagingQty) > 1 ? Number(ln.packagingQty) : 1
    nextLines[ln.code] = {
      casiers: Number(ln.requestedCasiers ?? ln.casiers ?? 0),
      units: Number(ln.requestedUnits ?? (pack > 1 ? 0 : ln.units) ?? 0),
    }
  }
  return nextLines
}

export function buildAdjustedPosRequestItem(
  reqItem: PosLoadingRequestItem,
  draftMap: Record<string, PosDraftLineQty>,
  adminNote: string | undefined,
  nextStatus: PosLoadingRequestItem['status'],
  nowIso: string = new Date().toISOString()
): PosLoadingRequestItem {
  const isRefused = nextStatus === 'REFUSEE'
  let reqTotalCas = 0
  let reqTotalVal = 0
  let appTotalCas = 0
  let appTotalVal = 0

  const nextItems: PosLoadingRequestLine[] = (reqItem.items || []).map((ln) => {
    const pack = Number(ln.packagingQty) > 1 ? Number(ln.packagingQty) : 1
    const requestedCasiers = Number(ln.requestedCasiers ?? ln.casiers ?? 0)
    const requestedUnits = Number(ln.requestedUnits ?? (pack > 1 ? 0 : ln.units) ?? 0)
    const reqUnitsTotal =
      pack > 1 ? requestedCasiers * pack + requestedUnits : requestedUnits || requestedCasiers
    reqTotalCas += requestedCasiers
    reqTotalVal += reqUnitsTotal * Number(ln.pu || 0)

    const edited = draftMap[ln.code]
    const approvedCasiers = isRefused
      ? 0
      : Number(edited?.casiers ?? ln.approvedCasiers ?? ln.casiers ?? 0)
    const approvedUnits = isRefused
      ? 0
      : Number(edited?.units ?? ln.approvedUnits ?? (pack > 1 ? 0 : ln.units) ?? 0)
    const appUnitsTotal =
      pack > 1 ? approvedCasiers * pack + approvedUnits : approvedUnits || approvedCasiers
    const lineValue = Number((appUnitsTotal * Number(ln.pu || 0)).toFixed(2))
    appTotalCas += approvedCasiers
    appTotalVal += lineValue

    return {
      ...ln,
      packagingQty: pack,
      requestedCasiers,
      requestedUnits,
      approvedCasiers,
      approvedUnits,
      casiers: approvedCasiers,
      units: pack > 1 ? approvedUnits : appUnitsTotal,
      totalValue: lineValue,
    }
  })

  const noteText = (adminNote ?? reqItem.adminNote ?? '').trim()

  return {
    ...reqItem,
    requestedTotalCasiers: reqItem.requestedTotalCasiers ?? reqTotalCas,
    requestedTotalValueDH: Number((reqItem.requestedTotalValueDH ?? reqTotalVal).toFixed(2)),
    approvedTotalCasiers: appTotalCas,
    approvedTotalValueDH: Number(appTotalVal.toFixed(2)),
    totalCasiers: appTotalCas,
    totalValueDH: Number(appTotalVal.toFixed(2)),
    items: nextItems,
    status: nextStatus,
    adminNote: noteText || undefined,
    approvedAt:
      nextStatus === 'PREPAREE_DEPOT' || nextStatus === 'CHARGEE'
        ? reqItem.approvedAt || nowIso
        : reqItem.approvedAt,
    updatedAt: nowIso,
  }
}

export function convertPosRequestToCommandeEntete(
  approvedItem: PosLoadingRequestItem,
  baseTemplate: T15CommandeEntete,
  tourneesList: Array<{ codeTournee: string; tournee: string }>,
  vendeursList: T04ChauffeurItem[]
): T15CommandeEntete {
  const byCode = new Map<string, PosLoadingRequestLine>()
  for (const line of approvedItem.items || []) {
    byCode.set(String(line.code).trim().toUpperCase(), line)
  }

  const matchedChauffeur = vendeursList.find(
    (c) =>
      c.codeChauffeur === approvedItem.sellerCode ||
      c.displayLabel.toLowerCase().includes((approvedItem.sellerName || '').toLowerCase())
  )
  const matchedTournee =
    tourneesList.find((t) =>
      t.tournee
        .toLowerCase()
        .includes((approvedItem.agencyName || approvedItem.sellerName || '').toLowerCase())
    ) || baseTemplate.codeTournee

  const nextLines = baseTemplate.lignes.map((tplLine) => {
    const key = String(tplLine.codeArticle).trim().toUpperCase()
    const match = byCode.get(key)
    if (!match) {
      return recalculerTotauxDetail({
        ...tplLine,
        qteCommandee: 0,
        qtesupp: 0,
        modifie: false,
      })
    }
    byCode.delete(key)
    const pack = Math.max(1, Number(match.packagingQty) || 1)
    const qteCas = Number(match.approvedCasiers ?? match.casiers ?? 0)
    const qteSupp = Number(match.approvedUnits ?? (pack > 1 ? match.units : 0) ?? 0)
    return recalculerTotauxDetail({
      ...tplLine,
      qteCommandee: pack > 1 ? qteCas : 0,
      qtesupp: pack > 1 ? qteSupp : qteSupp || qteCas,
      modifie: true,
    })
  })

  let ordCounter = nextLines.length + 1
  byCode.forEach((extra) => {
    const unite = Math.max(1, Number(extra.packagingQty) || 12)
    const casiers = Number(extra.approvedCasiers ?? extra.casiers ?? 0)
    const suppUnits = Number(extra.approvedUnits ?? (unite > 1 ? extra.units : 0) ?? 0)
    const pu = Number(extra.pu) || 0
    const qteCmd = unite > 1 ? casiers : 0
    const qteSuppVal = unite > 1 ? suppUnits : suppUnits || casiers
    const qteTotalVal = unite > 1 ? casiers * unite + suppUnits : suppUnits || casiers
    const extraDraft: T15CommandeDetail = {
      id: `POS-${approvedItem.sellerCode}-${extra.code}`,
      nCommande: baseTemplate.nCommande,
      ord: ordCounter++,
      codeArticle: extra.code,
      article: extra.designation,
      codeFamille: 'POS',
      codeCategorie: 'POS',
      nomCategorie: 'POS',
      qteCommandee: qteCmd,
      qtesupp: qteSuppVal,
      qteTotal: qteTotalVal,
      qteCommandee1: qteCmd === 0 && qteTotalVal !== 0 ? '---' : String(qteCmd),
      uniteEmballage: unite,
      codeEmballage: 'CASIER 24',
      prixUnitaireC: pu,
      prixUnitaireNormal: pu,
      prixUnitaireAchat: pu,
      prixUnitaireR: pu,
      tauxRes: 0,
      chargement: 0,
      chargementPVN: 0,
      rRecup: 0,
      rTech: 0,
      rComer: 0,
      totRend: 0,
      vTotRend: 0,
      recupVal: 0,
      modifie: true,
      pvnDisplay: pu,
    }
    nextLines.push(recalculerTotauxDetail(extraDraft))
  })

  const embCalc = calculerEmballagesCommande(nextLines)
  const nCommande = `POS-${approvedItem.sellerCode}-${approvedItem.targetDate
    .replace(/-/g, '')
    .slice(2)}`

  return {
    ...baseTemplate,
    nCommande,
    dateCommande: approvedItem.targetDate,
    codeTournee: typeof matchedTournee === 'string' ? matchedTournee : matchedTournee.codeTournee,
    codeChauffeur: matchedChauffeur?.codeChauffeur || baseTemplate.codeChauffeur,
    valider: false,
    lignes: nextLines,
    qteEmballage1: embCalc.qteEmballage1,
    qteEmballage2: embCalc.qteEmballage2,
    qteEmballage3: embCalc.qteEmballage3,
    qteEmballage4: embCalc.qteEmballage4,
    qteEmballage5: embCalc.qteEmballage5,
    qteEmballage6: embCalc.qteEmballage6,
    mntArt: Number(nextLines.reduce((a, c) => a + c.chargement, 0).toFixed(2)),
    mntArtPVN: Number(nextLines.reduce((a, c) => a + c.chargementPVN, 0).toFixed(2)),
  }
}

export function buildBonExcelExportRows(
  lines: T15CommandeDetail[],
  resolveEmballageAbbr: (codeEmballage: string) => string
): Record<string, string | number>[] {
  return lines.map((l) => ({
    Ord: l.ord,
    CodeArticle: l.codeArticle,
    Article: l.article,
    'Qte en Emb (QteCommandée)': l.qteCommandee,
    '+/- (qtesupp)': l.qtesupp,
    QteTotal: l.qteTotal,
    'Chargement (DH)': l.chargement,
    'Chargement PVN (DH)': l.chargementPVN,
    'Unite Casier': l.uniteEmballage,
    'Prix Unitaire': l.prixUnitaireC,
    Casier: resolveEmballageAbbr(l.codeEmballage),
    'R.RECU': l.rRecup,
    'R.TECH': l.rTech,
    'R.COMER': l.rComer,
    TotRend: l.totRend,
  }))
}
