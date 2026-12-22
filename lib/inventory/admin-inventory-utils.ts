import type {
  UnifiedStockRow,
  LiveFluxData,
  InventorySummaryStats,
  InventoryCycleInfo,
} from './admin-inventory-types'
import {
  SEED_H15_FRIGO_6172_DETAILS,
  decomposeStockEnCaissesEtQte,
} from '@/lib/msAccessFrigoEngine'
import { REAL_DANONE_04NOV_SITUATION_ARTICLES } from '@/lib/msAccessSituationMatiereEngine'

/**
 * Construction de la table unifiée à partir des 46 références réelles Danone Nador (H15 FRIGO 6172 + F45)
 */
export function buildInitialUnifiedStock(): UnifiedStockRow[] {
  return SEED_H15_FRIGO_6172_DETAILS.map((frigo, idx) => {
    const f45Match = REAL_DANONE_04NOV_SITUATION_ARTICLES.find(
      (a) => a.codeArticle === frigo.codeArticle
    )
    const stockPhysique = frigo.qteTotal
    const qteRecNet = f45Match ? f45Match.qteRecp - f45Match.qteManq : Math.round(stockPhysique * 0.3)
    const qteRecupVeilleSoir = Math.round((frigo.uniteEmb || 6) * ((idx % 4) + 1))
    const qteRecupCeSoir = Math.round((frigo.uniteEmb || 6) * ((idx % 3) + 1))
    const qteSorties = f45Match
      ? f45Match.qteVente + f45Match.qteDegust + f45Match.qteJet
      : Math.round(stockPhysique * 0.25)
    const qteAbim = f45Match ? f45Match.qteAbime : 0
    const qteRedr = f45Match ? f45Match.qteRedr : 0

    const ecartSimule = idx === 1 ? -12 : idx === 4 ? 6 : idx === 8 ? -4 : 0
    const stockTheorique = stockPhysique - ecartSimule
    const stockInitialVeille = Math.max(
      0,
      stockTheorique - qteRecupVeilleSoir - qteRecNet + qteSorties + qteAbim + qteRedr
    )

    const prixVente = frigo.prixUnitaireC
    const prixAchatPMP = Number((prixVente * 0.865).toFixed(2))
    const ecartUnite = stockPhysique - stockTheorique

    return {
      id: `stk-${frigo.codeArticle}`,
      ord: frigo.ordF,
      reference: frigo.codeArticle,
      barcode: `61112400${String(frigo.ordF).padStart(3, '0')}`,
      designation: frigo.article,
      famille: frigo.famille,
      emballage: frigo.emballage,
      uniteEmb: frigo.uniteEmb,
      stockInitialVeille,
      qteRecupNonVenduVeilleSoir: qteRecupVeilleSoir,
      qteReceptionNet: qteRecNet,
      qteSortiesVentes: qteSorties,
      qteAbimesDepot: qteAbim,
      qteRedressement: qteRedr,
      stockTheorique,
      qteEmbPhysique: frigo.qteEmballage,
      qteUnitePhysique: frigo.qteUnite,
      stockPhysique,
      qteRecupNonVenduCeSoir: qteRecupCeSoir,
      ecartUnite,
      prixAchatPMP,
      prixVente,
      valeurPhysiqueVente: frigo.montantLigne,
      valeurPhysiqueAchat: Number((stockPhysique * prixAchatPMP).toFixed(2)),
      valeurEcartAchat: Number((ecartUnite * prixAchatPMP).toFixed(2)),
      valeurEcartVente: Number((ecartUnite * prixVente).toFixed(2)),
    }
  })
}

export const INITIAL_UNIFIED_STOCK: UnifiedStockRow[] = buildInitialUnifiedStock()

/**
 * Applies live flux data to base stock rows.
 * Merges real-time API data (receptions, sorties, récupérés, abîmes, redressements, frigo physique)
 * into the unified stock rows.
 */
export function applyLiveFluxToRows(
  baseRows: UnifiedStockRow[],
  liveFlux?: LiveFluxData | null
): UnifiedStockRow[] {
  if (!liveFlux) return baseRows

  const hasRec = (liveFlux.receptionsCount || 0) > 0
  const hasSorties = (liveFlux.validatedBonsCount || 0) + (liveFlux.directSalesCount || 0) > 0
  const hasRRecup = Object.keys(liveFlux.rrecupByRef || {}).length > 0
  const hasAbimes = (liveFlux.abimesCount || 0) > 0
  const hasRedr = (liveFlux.redressementsCount || 0) > 0
  const hasFrigo = Object.keys(liveFlux.frigoPhysiqueByRef || {}).length > 0

  if (!hasRec && !hasSorties && !hasRRecup && !hasAbimes && !hasRedr && !hasFrigo) return baseRows

  return baseRows.map((row) => {
    const rec = hasRec && liveFlux.recNetByRef?.[row.reference] !== undefined
      ? liveFlux.recNetByRef[row.reference]
      : row.qteReceptionNet
    const sort = hasSorties && liveFlux.sortiesByRef?.[row.reference] !== undefined
      ? liveFlux.sortiesByRef[row.reference]
      : row.qteSortiesVentes
    const rrecup = hasRRecup && liveFlux.rrecupByRef?.[row.reference] !== undefined
      ? liveFlux.rrecupByRef[row.reference]
      : row.qteRecupNonVenduVeilleSoir
    const abim = hasAbimes && liveFlux.abimesByRef?.[row.reference] !== undefined
      ? liveFlux.abimesByRef[row.reference]
      : row.qteAbimesDepot
    const redr = hasRedr && liveFlux.redressementsByRef?.[row.reference] !== undefined
      ? liveFlux.redressementsByRef[row.reference]
      : row.qteRedressement
    const frigoOver = hasFrigo ? liveFlux.frigoPhysiqueByRef?.[row.reference] : undefined

    const qteEmbPhysique = frigoOver ? frigoOver.qteEmb : row.qteEmbPhysique
    const qteUnitePhysique = frigoOver ? frigoOver.qteUnite : row.qteUnitePhysique
    const stockPhysique = frigoOver ? frigoOver.qteTotal : row.stockPhysique

    const nextTheorique =
      row.stockInitialVeille +
      rrecup +
      rec -
      sort -
      abim -
      redr

    const ecartUnite = stockPhysique - nextTheorique

    return {
      ...row,
      qteRecupNonVenduVeilleSoir: rrecup,
      qteReceptionNet: rec,
      qteSortiesVentes: sort,
      qteAbimesDepot: abim,
      qteRedressement: redr,
      qteEmbPhysique,
      qteUnitePhysique,
      stockPhysique,
      stockTheorique: nextTheorique,
      ecartUnite,
      valeurPhysiqueVente: Number((stockPhysique * row.prixVente).toFixed(2)),
      valeurPhysiqueAchat: Number((stockPhysique * row.prixAchatPMP).toFixed(2)),
      valeurEcartAchat: Number((ecartUnite * row.prixAchatPMP).toFixed(2)),
      valeurEcartVente: Number((ecartUnite * row.prixVente).toFixed(2)),
    }
  })
}

/**
 * Merges articles from live flux that don't exist in the base rows.
 * Creates new UnifiedStockRow entries for missing references found in live flux.
 */
export function mergeMissingLiveFluxArticles(
  rows: UnifiedStockRow[],
  liveFlux?: LiveFluxData | null,
  liveArticles?: Array<{ ref: string; designation: string; category: string; packaging_qty: number; pu: number; code: string; ordre: number }>
): UnifiedStockRow[] {
  if (!liveFlux) return rows

  const existingRefs = new Set(rows.map((r) => r.reference.toUpperCase()))
  const allRefs = new Set<string>([
    ...Object.keys(liveFlux.recNetByRef || {}),
    ...Object.keys(liveFlux.sortiesByRef || {}),
    ...Object.keys(liveFlux.rrecupByRef || {}),
    ...Object.keys(liveFlux.abimesByRef || {}),
    ...Object.keys(liveFlux.redressementsByRef || {}),
    ...Object.keys(liveFlux.frigoPhysiqueByRef || {}),
  ])

  const extras: UnifiedStockRow[] = []
  allRefs.forEach((ref) => {
    if (!ref || existingRefs.has(ref.toUpperCase())) return

    const liveArt = liveArticles?.find(
      (a) => a.ref.toUpperCase() === ref.toUpperCase() || a.code.toUpperCase() === ref.toUpperCase()
    )

    const uniteEmb = Math.max(1, Number(liveArt?.packaging_qty || 12))
    const prixVente = Number(liveArt?.pu || 3.5)
    const prixAchatPMP = Number((prixVente * 0.865).toFixed(2))

    const rec = Number(liveFlux.recNetByRef?.[ref] || 0)
    const sort = Number(liveFlux.sortiesByRef?.[ref] || 0)
    const rrecup = Number(liveFlux.rrecupByRef?.[ref] || 0)
    const abim = Number(liveFlux.abimesByRef?.[ref] || 0)
    const redr = Number(liveFlux.redressementsByRef?.[ref] || 0)
    const frigoOver = liveFlux.frigoPhysiqueByRef?.[ref]

    const stockTheorique = rrecup + rec - sort - abim - redr
    const stockPhysique = frigoOver ? frigoOver.qteTotal : Math.max(0, stockTheorique)
    const qteEmbPhysique = frigoOver ? frigoOver.qteEmb : Math.floor(stockPhysique / uniteEmb)
    const qteUnitePhysique = frigoOver ? frigoOver.qteUnite : stockPhysique % uniteEmb
    const ecartUnite = stockPhysique - stockTheorique

    extras.push({
      id: `stk-${ref}`,
      ord: liveArt?.ordre ?? rows.length + extras.length + 1,
      reference: ref,
      barcode: `61112400${ref}`,
      designation: liveArt?.designation || ref,
      famille: liveArt?.category || 'LAIT',
      emballage: 'CASIER 24',
      uniteEmb,
      stockInitialVeille: 0,
      qteRecupNonVenduVeilleSoir: rrecup,
      qteReceptionNet: rec,
      qteSortiesVentes: sort,
      qteAbimesDepot: abim,
      qteRedressement: redr,
      stockTheorique,
      qteEmbPhysique,
      qteUnitePhysique,
      stockPhysique,
      qteRecupNonVenduCeSoir: 0,
      ecartUnite,
      prixAchatPMP,
      prixVente,
      valeurPhysiqueVente: Number((stockPhysique * prixVente).toFixed(2)),
      valeurPhysiqueAchat: Number((stockPhysique * prixAchatPMP).toFixed(2)),
      valeurEcartAchat: Number((ecartUnite * prixAchatPMP).toFixed(2)),
      valeurEcartVente: Number((ecartUnite * prixVente).toFixed(2)),
    })
  })

  return extras.length > 0 ? [...rows, ...extras] : rows
}

/**
 * Updates a specific field on a stock row and recalculates all derived values.
 * Handles the MS Access packaging decomposition/recomposition logic.
 */
export function handleUpdateRowField(
  items: UnifiedStockRow[],
  id: string,
  field: 'qteEmbPhysique' | 'qteUnitePhysique' | 'stockPhysique' | 'qteRecupNonVenduVeilleSoir' | 'qteRecupNonVenduCeSoir',
  val: number
): UnifiedStockRow[] {
  return items.map((item) => {
    if (item.id !== id) return item

    let nextEmb = item.qteEmbPhysique
    let nextUnit = item.qteUnitePhysique
    let nextPhysique = item.stockPhysique
    let nextRecupVeille = item.qteRecupNonVenduVeilleSoir
    let nextRecupCeSoir = item.qteRecupNonVenduCeSoir

    if (field === 'qteEmbPhysique') {
      nextEmb = Math.max(0, Math.floor(val))
      nextPhysique = nextEmb * item.uniteEmb + nextUnit
    } else if (field === 'qteUnitePhysique') {
      nextUnit = Math.floor(val)
      nextPhysique = nextEmb * item.uniteEmb + nextUnit
    } else if (field === 'stockPhysique') {
      nextPhysique = Math.max(0, Math.floor(val))
      nextEmb = item.uniteEmb > 0 ? Math.floor(nextPhysique / item.uniteEmb) : 0
      nextUnit = item.uniteEmb > 0 ? nextPhysique % item.uniteEmb : nextPhysique
    } else if (field === 'qteRecupNonVenduVeilleSoir') {
      nextRecupVeille = Math.max(0, Math.floor(val))
    } else if (field === 'qteRecupNonVenduCeSoir') {
      nextRecupCeSoir = Math.max(0, Math.floor(val))
    }

    // Recalcul du Stock Théorique avec l'entrée des Récupérés Non Vendus de la veille au soir :
    // StockThéorique = St.Veille(H15) + Récup.NonVendus(Soir Veille) + Rec.Net - Sorties - Abîmés - Redressement
    const nextTheorique =
      item.stockInitialVeille +
      nextRecupVeille +
      item.qteReceptionNet -
      item.qteSortiesVentes -
      item.qteAbimesDepot -
      item.qteRedressement

    const ecartUnite = nextPhysique - nextTheorique

    return {
      ...item,
      qteEmbPhysique: nextEmb,
      qteUnitePhysique: nextUnit,
      stockPhysique: nextPhysique,
      qteRecupNonVenduVeilleSoir: nextRecupVeille,
      qteRecupNonVenduCeSoir: nextRecupCeSoir,
      stockTheorique: nextTheorique,
      ecartUnite,
      valeurPhysiqueVente: Number((nextPhysique * item.prixVente).toFixed(2)),
      valeurPhysiqueAchat: Number((nextPhysique * item.prixAchatPMP).toFixed(2)),
      valeurEcartAchat: Number((ecartUnite * item.prixAchatPMP).toFixed(2)),
      valeurEcartVente: Number((ecartUnite * item.prixVente).toFixed(2)),
    }
  })
}

/**
 * Calculates the rollover to next working day.
 * - Today's physical inventory becomes next working day's St.Veille
 * - Today's evening récupérés become next working day's +Entrée Récup.Soir
 * - Resets daily flux (receptions, sorties, abîmes, redressements)
 */
export function calculateRolloverItems(
  items: UnifiedStockRow[],
  cycleInfo: InventoryCycleInfo
): UnifiedStockRow[] {
  return items.map((it) => {
    const newStVeille = it.stockPhysique // L'inventaire physique H15 d'aujourd'hui devient St.Veille !
    const newRecupVeilleSoir = it.qteRecupNonVenduCeSoir // Les récupérés non vendus ce soir deviennent Entrée demain !
    const newTheorique = newStVeille + newRecupVeilleSoir
    const newEcart = it.stockPhysique - newTheorique

    return {
      ...it,
      stockInitialVeille: newStVeille,
      qteRecupNonVenduVeilleSoir: newRecupVeilleSoir,
      qteReceptionNet: 0,
      qteSortiesVentes: 0,
      qteAbimesDepot: 0,
      qteRedressement: 0,
      stockTheorique: newTheorique,
      ecartUnite: newEcart,
      valeurEcartAchat: Number((newEcart * it.prixAchatPMP).toFixed(2)),
      valeurEcartVente: Number((newEcart * it.prixVente).toFixed(2)),
    }
  })
}

/**
 * Aligns theoretical stock on physical stock by generating a redressement (F47) for each discrepancy.
 * Returns the updated items and the redressement lines to persist.
 */
export function calculateAlignmentRedressement(
  items: UnifiedStockRow[],
  inventoryDate: string,
  cycleInfo: InventoryCycleInfo
): { updatedItems: UnifiedStockRow[]; redLignes: Array<{ nBon: string; codeArticle: string; designation: string; codeFamille: string; famille: string; prixUnitaire: number; prixUnitaireVente: number; qteRed: number }> } {
  const ecarts = items.filter((i) => i.ecartUnite !== 0)
  const autoBonId = `RED-AUTO-${inventoryDate}`
  const dateRedFR = cycleInfo.dateActuelleFR || inventoryDate

  const redLignes = ecarts.map((it) => ({
    nBon: autoBonId,
    codeArticle: it.reference,
    designation: it.designation,
    codeFamille: it.reference,
    famille: it.famille,
    prixUnitaire: it.prixAchatPMP,
    prixUnitaireVente: it.prixVente,
    qteRed: -it.ecartUnite,
  }))

  const updatedItems = items.map((it) => {
    if (it.ecartUnite === 0) return it
    return {
      ...it,
      qteRedressement: it.qteRedressement - it.ecartUnite,
      stockTheorique: it.stockPhysique,
      ecartUnite: 0,
      valeurEcartAchat: 0,
      valeurEcartVente: 0,
    }
  })

  return { updatedItems, redLignes }
}

/**
 * Decomposes stock quantity into caisses and units for display purposes.
 * Returns the decomposed parts; actual JSX rendering is done in InventoryTable component.
 */
export function decomposeStockForDisplay(
  qty: number,
  uniteEmb: number
): ReturnType<typeof decomposeStockEnCaissesEtQte> {
  return decomposeStockEnCaissesEtQte(qty, uniteEmb)
}

/**
 * Computes summary statistics for filtered items.
 * Includes totals in unités and decomposed caisses/qté.
 */
export function computeInventorySummaryStats(
  filteredItems: UnifiedStockRow[]
): InventorySummaryStats {
  return filteredItems.reduce(
    (acc, i) => {
      const dVeille = decomposeStockEnCaissesEtQte(i.stockInitialVeille, i.uniteEmb)
      const dRecupVeille = decomposeStockEnCaissesEtQte(i.qteRecupNonVenduVeilleSoir, i.uniteEmb)
      const dRecupCeSoir = decomposeStockEnCaissesEtQte(i.qteRecupNonVenduCeSoir, i.uniteEmb)
      const dTheo = decomposeStockEnCaissesEtQte(i.stockTheorique, i.uniteEmb)
      const dEcart = decomposeStockEnCaissesEtQte(i.ecartUnite, i.uniteEmb)

      acc.totalVeille += i.stockInitialVeille
      acc.totalVeilleCaisses += dVeille.uniteF
      acc.totalRecupVeilleSoir += i.qteRecupNonVenduVeilleSoir
      acc.totalRecupVeilleCaisses += dRecupVeille.uniteF
      acc.totalRecupCeSoir += i.qteRecupNonVenduCeSoir
      acc.totalRecupCeSoirCaisses += dRecupCeSoir.uniteF
      acc.totalTheorique += i.stockTheorique
      acc.totalTheoriqueCaisses += dTheo.uniteF
      acc.totalPhysique += i.stockPhysique
      acc.totalColis += i.qteEmbPhysique
      acc.totalVrac += i.qteUnitePhysique
      acc.totalEcartUnite += i.ecartUnite
      acc.totalEcartCaisses += dEcart.uniteF
      acc.totalValPhysiqueVente += i.valeurPhysiqueVente
      acc.totalValPhysiqueAchat += i.valeurPhysiqueAchat
      acc.totalValEcartAchat += i.valeurEcartAchat
      acc.totalValEcartVente += i.valeurEcartVente
      if (i.ecartUnite !== 0) acc.nbEcarts += 1
      return acc
    },
    {
      totalVeille: 0,
      totalVeilleCaisses: 0,
      totalRecupVeilleSoir: 0,
      totalRecupVeilleCaisses: 0,
      totalRecupCeSoir: 0,
      totalRecupCeSoirCaisses: 0,
      totalTheorique: 0,
      totalTheoriqueCaisses: 0,
      totalPhysique: 0,
      totalColis: 0,
      totalVrac: 0,
      totalEcartUnite: 0,
      totalEcartCaisses: 0,
      totalValPhysiqueVente: 0,
      totalValPhysiqueAchat: 0,
      totalValEcartAchat: 0,
      totalValEcartVente: 0,
      nbEcarts: 0,
    }
  )
}

/**
 * Filters items based on search term, famille filter, and discrepancy filter.
 */
export function filterInventoryItems(
  items: UnifiedStockRow[],
  searchTerm: string,
  selectedFamilleFilter: string,
  onlyDiscrepancies: boolean
): UnifiedStockRow[] {
  return items.filter((item) => {
    if (onlyDiscrepancies && item.ecartUnite === 0) return false
    if (selectedFamilleFilter !== 'ALL' && item.famille !== selectedFamilleFilter) return false
    if (!searchTerm.trim()) return true
    const s = searchTerm.toLowerCase().trim()
    return (
      item.reference.toLowerCase().includes(s) ||
      item.designation.toLowerCase().includes(s) ||
      item.famille.toLowerCase().includes(s) ||
      item.barcode.includes(s)
    )
  })
}

/**
 * Generates Excel export rows from filtered items.
 */
export function generateInventoryExcelRows(
  filteredItems: UnifiedStockRow[],
  cycleInfo: InventoryCycleInfo
): Record<string, unknown>[] {
  return filteredItems.map((it) => {
    const dVeille = decomposeStockEnCaissesEtQte(it.stockInitialVeille, it.uniteEmb)
    const dRecupVeille = decomposeStockEnCaissesEtQte(it.qteRecupNonVenduVeilleSoir, it.uniteEmb)
    const dTheo = decomposeStockEnCaissesEtQte(it.stockTheorique, it.uniteEmb)
    const dRecupCeSoir = decomposeStockEnCaissesEtQte(it.qteRecupNonVenduCeSoir, it.uniteEmb)

    return {
      Ord: it.ord,
      Code: it.reference,
      Article: it.designation,
      Famille: it.famille,
      UniteEmballage: it.uniteEmb,
      'التغليف / Emballage': it.emballage,
      [`St.Veille Caisses (${cycleInfo.jourVeilleNom})`]: dVeille.uniteF,
      [`St.Veille Reste (${cycleInfo.jourVeilleNom})`]: dVeille.qteF,
      [`St.Veille Total Unités`]: it.stockInitialVeille,
      [`+Récup.Soir Caisses (${cycleInfo.jourVeilleNom})`]: dRecupVeille.uniteF,
      [`+Récup.Soir Reste (${cycleInfo.jourVeilleNom})`]: dRecupVeille.qteF,
      [`+Récup.Soir Total Unités`]: it.qteRecupNonVenduVeilleSoir,
      'Réceptions Nettes (Unités)': it.qteReceptionNet,
      'Sorties Agences (Unités)': it.qteSortiesVentes,
      'Stock Théorique Caisses': dTheo.uniteF,
      'Stock Théorique Reste': dTheo.qteF,
      'Stock Théorique Total': it.stockTheorique,
      'Stock Physique Frigo Caisses': it.qteEmbPhysique,
      'Stock Physique Frigo Reste': it.qteUnitePhysique,
      [`Stock Physique Frigo Total (➔St.Veille ${cycleInfo.jourProchainNom})`]: it.stockPhysique,
      'Écart Unité': it.ecartUnite,
      [`Récup.Ce Soir Caisses (➔${cycleInfo.jourProchainNom})`]: dRecupCeSoir.uniteF,
      [`Récup.Ce Soir Reste (➔${cycleInfo.jourProchainNom})`]: dRecupCeSoir.qteF,
      [`Récup.Ce Soir Total Unités`]: it.qteRecupNonVenduCeSoir,
      'Prix Unitaire (DH)': it.prixVente,
      'Total Ligne Frigo (DH)': it.valeurPhysiqueVente,
    }
  })
}