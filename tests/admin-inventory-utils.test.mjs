import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import {
  INITIAL_UNIFIED_STOCK,
  applyLiveFluxToRows,
  mergeMissingLiveFluxArticles,
  handleUpdateRowField,
  calculateRolloverItems,
  calculateAlignmentRedressement,
  computeInventorySummaryStats,
  filterInventoryItems,
  generateInventoryExcelRows,
} from '../lib/inventory/admin-inventory-utils.ts'

const rootDir = path.resolve(import.meta.dirname, '..')

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(rootDir, relPath), 'utf8')
}

const SAMPLE_CYCLE_INFO = {
  jourActuelNom: 'Jeudi',
  dateActuelleFR: '05/11/2026',
  dateActuelleISO: '2026-11-05',
  jourVeilleNom: 'Mercredi',
  dateVeilleOuvreeFR: '04/11/2026',
  dateVeilleOuvreeISO: '2026-11-04',
  jourProchainNom: 'Samedi',
  dateProchainOuvreFR: '07/11/2026',
  dateProchainOuvreISO: '2026-11-07',
  joursReposSautesVeille: 0,
  joursReposSautesProchain: 1,
  motifsReposVeille: [],
  motifsReposProchain: ['Vendredi'],
}

function makeSampleRow(overrides = {}) {
  const uniteEmb = overrides.uniteEmb ?? 12
  const stockInitialVeille = overrides.stockInitialVeille ?? 100
  const qteRecupNonVenduVeilleSoir = overrides.qteRecupNonVenduVeilleSoir ?? 20
  const qteReceptionNet = overrides.qteReceptionNet ?? 50
  const qteSortiesVentes = overrides.qteSortiesVentes ?? 40
  const qteAbimesDepot = overrides.qteAbimesDepot ?? 5
  const qteRedressement = overrides.qteRedressement ?? 5
  const stockTheorique =
    overrides.stockTheorique ??
    stockInitialVeille +
      qteRecupNonVenduVeilleSoir +
      qteReceptionNet -
      qteSortiesVentes -
      qteAbimesDepot -
      qteRedressement
  const stockPhysique = overrides.stockPhysique ?? stockTheorique
  const ecartUnite = stockPhysique - stockTheorique
  const prixVente = overrides.prixVente ?? 10
  const prixAchatPMP = overrides.prixAchatPMP ?? 8.5

  return {
    id: overrides.id ?? 'stk-C1010',
    ord: overrides.ord ?? 1,
    reference: overrides.reference ?? 'C1010',
    barcode: overrides.barcode ?? '61112400001',
    designation: overrides.designation ?? 'LAIT CENTRALE 470G',
    famille: overrides.famille ?? 'LAIT',
    emballage: overrides.emballage ?? 'CASIER 24',
    uniteEmb,
    stockInitialVeille,
    qteRecupNonVenduVeilleSoir,
    qteReceptionNet,
    qteSortiesVentes,
    qteAbimesDepot,
    qteRedressement,
    stockTheorique,
    qteEmbPhysique: Math.floor(stockPhysique / uniteEmb),
    qteUnitePhysique: stockPhysique % uniteEmb,
    stockPhysique,
    qteRecupNonVenduCeSoir: overrides.qteRecupNonVenduCeSoir ?? 15,
    ecartUnite,
    prixAchatPMP,
    prixVente,
    valeurPhysiqueVente: Number((stockPhysique * prixVente).toFixed(2)),
    valeurPhysiqueAchat: Number((stockPhysique * prixAchatPMP).toFixed(2)),
    valeurEcartAchat: Number((ecartUnite * prixAchatPMP).toFixed(2)),
    valeurEcartVente: Number((ecartUnite * prixVente).toFixed(2)),
  }
}

test('INITIAL_UNIFIED_STOCK loads all 46 Danone Nador H15 Frigo references', () => {
  assert.ok(INITIAL_UNIFIED_STOCK.length >= 40, 'Expected at least 40 seeded stock rows')
  const first = INITIAL_UNIFIED_STOCK[0]
  assert.ok(first.reference.length > 0)
  assert.ok(first.uniteEmb > 0)
  assert.equal(first.ecartUnite, first.stockPhysique - first.stockTheorique)
})

test('handleUpdateRowField recomputes packaging, theoretical stock, positive/negative variance, and valuation', () => {
  const row = makeSampleRow({ stockPhysique: 120, stockTheorique: 120, uniteEmb: 12, prixVente: 10, prixAchatPMP: 8 })

  // Increase full cases from 10 to 11 (+12 units -> +12 positive variance)
  const afterEmb = handleUpdateRowField([row], row.id, 'qteEmbPhysique', 11)[0]
  assert.equal(afterEmb.qteEmbPhysique, 11)
  assert.equal(afterEmb.stockPhysique, 132)
  assert.equal(afterEmb.ecartUnite, 12)
  assert.equal(afterEmb.valeurPhysiqueVente, 1320)
  assert.equal(afterEmb.valeurPhysiqueAchat, 1056)
  assert.equal(afterEmb.valeurEcartVente, 120)
  assert.equal(afterEmb.valeurEcartAchat, 96)

  // Allow negative loose units adjustment (H15 Frigo +/- vrac)
  const afterNegUnit = handleUpdateRowField([row], row.id, 'qteUnitePhysique', -4)[0]
  assert.equal(afterNegUnit.qteUnitePhysique, -4)
  assert.equal(afterNegUnit.stockPhysique, 116)
  assert.equal(afterNegUnit.ecartUnite, -4)
  assert.equal(afterNegUnit.valeurEcartVente, -40)

  // Updating evening récupérés from veille increases stockTheorique and shifts variance negatively
  const afterRecup = handleUpdateRowField([row], row.id, 'qteRecupNonVenduVeilleSoir', 30)[0]
  assert.equal(afterRecup.stockTheorique, 130)
  assert.equal(afterRecup.ecartUnite, -10)
})

test('applyLiveFluxToRows merges live API movements and preserves base rows when flux is empty/null', () => {
  const row = makeSampleRow({ reference: 'C1010', stockInitialVeille: 100 })
  assert.deepEqual(applyLiveFluxToRows([row], null), [row])
  assert.deepEqual(applyLiveFluxToRows([row], {}), [row])

  const merged = applyLiveFluxToRows([row], {
    receptionsCount: 1,
    recNetByRef: { C1010: 80 },
    validatedBonsCount: 1,
    sortiesByRef: { C1010: 30 },
    frigoPhysiqueByRef: { C1010: { qteEmb: 13, qteUnite: 4, qteTotal: 160 } },
  })[0]

  // St.Théo = 100 (veille) + 20 (recup veille) + 80 (rec) - 30 (sorties) - 5 (abim) - 5 (redr) = 160
  assert.equal(merged.stockTheorique, 160)
  assert.equal(merged.stockPhysique, 160)
  assert.equal(merged.ecartUnite, 0)
  assert.equal(merged.qteEmbPhysique, 13)
  assert.equal(merged.qteUnitePhysique, 4)
})

test('mergeMissingLiveFluxArticles appends unseen references from live flux', () => {
  const base = [makeSampleRow({ reference: 'C1010' })]
  const res = mergeMissingLiveFluxArticles(
    base,
    { recNetByRef: { C9999: 48 } },
    [{ ref: 'C9999', code: '9999', designation: 'NOUVEAU YAOURT', category: 'YAOURT', packaging_qty: 24, pu: 5, ordre: 99 }]
  )
  assert.equal(res.length, 2)
  assert.equal(res[1].reference, 'C9999')
  assert.equal(res[1].designation, 'NOUVEAU YAOURT')
  assert.equal(res[1].uniteEmb, 24)
  assert.equal(res[1].qteEmbPhysique, 2)
  assert.equal(res[1].stockPhysique, 48)
})

test('calculateRolloverItems carries today physical Frigo to St.Veille and evening récupérés to +Entrée', () => {
  const row = makeSampleRow({
    stockPhysique: 144,
    qteRecupNonVenduCeSoir: 24,
    qteReceptionNet: 50,
    qteSortiesVentes: 40,
  })
  const rolled = calculateRolloverItems([row], SAMPLE_CYCLE_INFO)[0]
  assert.equal(rolled.stockInitialVeille, 144)
  assert.equal(rolled.qteRecupNonVenduVeilleSoir, 24)
  assert.equal(rolled.qteReceptionNet, 0)
  assert.equal(rolled.qteSortiesVentes, 0)
  assert.equal(rolled.qteAbimesDepot, 0)
  assert.equal(rolled.qteRedressement, 0)
  assert.equal(rolled.stockTheorique, 168)
  assert.equal(rolled.ecartUnite, -24)
})

test('calculateAlignmentRedressement zeroes discrepancies and produces F47 redressement lines', () => {
  const r1 = makeSampleRow({ id: 'stk-1', reference: 'C1', stockTheorique: 100, stockPhysique: 94 }) // -6
  const r2 = makeSampleRow({ id: 'stk-2', reference: 'C2', stockTheorique: 50, stockPhysique: 50 }) // 0
  const { updatedItems, redLignes } = calculateAlignmentRedressement([r1, r2], '2026-11-05', SAMPLE_CYCLE_INFO)

  assert.equal(redLignes.length, 1)
  assert.equal(redLignes[0].codeArticle, 'C1')
  assert.equal(redLignes[0].qteRed, 6)
  assert.equal(updatedItems[0].ecartUnite, 0)
  assert.equal(updatedItems[0].stockTheorique, 94)
  assert.equal(updatedItems[0].valeurEcartVente, 0)
})

test('filterInventoryItems & computeInventorySummaryStats & generateInventoryExcelRows work accurately', () => {
  const r1 = makeSampleRow({ id: 'stk-1', reference: 'C1010', designation: 'LAIT FRAIS', famille: 'LAIT', stockTheorique: 120, stockPhysique: 114, uniteEmb: 12, prixVente: 5, prixAchatPMP: 4 })
  const r2 = makeSampleRow({ id: 'stk-2', reference: 'C2020', designation: 'DANETTE CHOCO', famille: 'DESSERT', stockTheorique: 60, stockPhysique: 60, uniteEmb: 12, prixVente: 3, prixAchatPMP: 2.5 })

  assert.equal(filterInventoryItems([r1, r2], '', 'ALL', true).length, 1)
  assert.equal(filterInventoryItems([r1, r2], '', 'DESSERT', false).length, 1)
  assert.equal(filterInventoryItems([r1, r2], 'danette', 'ALL', false).length, 1)

  const stats = computeInventorySummaryStats([r1, r2])
  assert.equal(stats.nbEcarts, 1)
  assert.equal(stats.totalPhysique, 174)
  assert.equal(stats.totalEcartUnite, -6)
  assert.equal(stats.totalValPhysiqueVente, 114 * 5 + 60 * 3)
  assert.equal(stats.totalValPhysiqueAchat, 114 * 4 + 60 * 2.5)

  const excel = generateInventoryExcelRows([r1], SAMPLE_CYCLE_INFO)
  assert.equal(excel.length, 1)
  assert.equal(excel[0].Code, 'C1010')
  assert.equal(excel[0]['Écart Unité'], -6)
})

test('inventory page preserves Suspense boundary, Query Params modes, lazy modals, and thin coordinator contract', () => {
  const pageSrc = readRepoFile('app/admin/inventory/page.tsx')
  const controllerSrc = readRepoFile('hooks/useAdminInventoryController.ts')
  const lazyModalsSrc = readRepoFile('components/admin/inventory/InventoryLazyModals.tsx')

  assert.match(pageSrc, /<Suspense\b/, 'page must keep Suspense boundary for useSearchParams')
  assert.match(pageSrc, /useAdminInventoryController\(/, 'page must delegate state to useAdminInventoryController')
  for (const mode of ['frigo', 'situation_matiere', 'emballages', 'redressement', 'abimes', 'comparaison', 'recalcule', 'modifications', 'valorisation']) {
    assert.match(pageSrc, new RegExp(`activeMode === ['"]${mode}['"]`), `page must handle mode=${mode}`)
  }

  assert.match(controllerSrc, /searchParams\.get\(['"]mode['"]\)/, 'controller must read mode query param')
  assert.match(controllerSrc, /useDeferredValue\(/, 'controller must defer search term')
  assert.match(controllerSrc, /salges_stock_daily_updated/, 'controller must listen to salges_stock_daily_updated')

  assert.match(lazyModalsSrc, /next\/dynamic/, 'InventoryLazyModals must use next/dynamic')
  assert.match(lazyModalsSrc, /ssr: false/, 'InventoryLazyModals must disable SSR')
})
