import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import {
  SEED_T15_COMMANDES_ENTETES,
  T01_ARTICLES_COMMANDE_CATALOG,
  T04_CHAUFFEURS_CATALOG,
} from '../lib/msAccessCommandesTourneesEngine.ts'
import {
  applyCarryoverToLines,
  buildAdjustedPosRequestItem,
  buildBonExcelExportRows,
  capPosRequestDraftToDepotStock,
  computeEmballagesDepartAndEcart,
  computePosRequestTotals,
  computeSubformTotals,
  convertPosRequestToCommandeEntete,
  deduplicateBonsByCommande,
  filterAndSortCommandeLines,
  mergeLiveArticlesIntoCommandeCatalog,
  repriceLinesForTourneeType,
  resetPosRequestDraftToRequested,
  resolveLoadingViewTab,
  upsertBonAtTop,
} from '../lib/loading/loading-utils.ts'

test('resolveLoadingViewTab maps all legacy op/tab aliases cleanly', () => {
  assert.equal(resolveLoadingViewTab('dechargement', null), 'dechargement_soir')
  assert.equal(resolveLoadingViewTab(null, 'f16_rendus'), 'dechargement_soir')
  assert.equal(resolveLoadingViewTab(null, 'demandes_pos'), 'pos_requests')
  assert.equal(resolveLoadingViewTab(null, 'cloture'), 'cloture_vendeur_comptoir')
  assert.equal(resolveLoadingViewTab(null, 'f80_maj'), 'f80_objectif_tournee')
  assert.equal(resolveLoadingViewTab(null, 'f15'), 'f15_saisie')
  assert.equal(resolveLoadingViewTab(null, null), null)
})

test('deduplicateBonsByCommande and upsertBonAtTop prevent duplicate tournee receipts', () => {
  const base = SEED_T15_COMMANDES_ENTETES[0]
  const dup = { ...base, nCommande: `  ${base.nCommande.toLowerCase()}  ` }
  const second = SEED_T15_COMMANDES_ENTETES[1]
  const empty = { ...base, nCommande: '' }

  const deduped = deduplicateBonsByCommande([base, dup, empty, second])
  assert.equal(deduped.length, 2)
  assert.equal(deduped[0].nCommande, base.nCommande)
  assert.equal(deduped[1].nCommande, second.nCommande)

  const updated = { ...second, valider: true }
  const upserted = upsertBonAtTop(deduped, updated)
  assert.equal(upserted.length, 2)
  assert.equal(upserted[0].nCommande, second.nCommande)
  assert.equal(upserted[0].valider, true)
})

test('filterAndSortCommandeLines filters zero rows in F15 mode and preserves all rows in R15 print view', () => {
  const bon = SEED_T15_COMMANDES_ENTETES[0]
  const filteredF15 = filterAndSortCommandeLines(bon.lignes, true, false)
  const fullR15 = filterAndSortCommandeLines(bon.lignes, true, true)

  assert.ok(filteredF15.length > 0)
  assert.ok(filteredF15.every((l) => (Number(l.qteCommandee) || 0) + (Number(l.qtesupp) || 0) !== 0))
  assert.equal(fullR15.length, bon.lignes.length)
  for (let i = 1; i < fullR15.length; i++) {
    assert.ok(fullR15[i - 1].ord <= fullR15[i].ord)
  }
})

test('computeSubformTotals and computeEmballagesDepartAndEcart match bon aggregates', () => {
  const bon = SEED_T15_COMMANDES_ENTETES[0]
  const totals = computeSubformTotals(bon.lignes)
  assert.ok(totals.totalChargement > 0)
  assert.ok(totals.totalQteUnites > 0)

  const emb = computeEmballagesDepartAndEcart(bon, 20)
  const expectedDepart =
    bon.qteEmballage1 +
    bon.qteEmballage2 +
    bon.qteEmballage3 +
    bon.qteEmballage4 +
    bon.qteEmballage5 +
    bon.qteEmballage6
  assert.equal(emb.totalDepart, expectedDepart)
  assert.equal(emb.ecart, 20 - expectedDepart)
})

test('applyCarryoverToLines injects R.Recup and recalculates returns via engine', () => {
  const bon = SEED_T15_COMMANDES_ENTETES[0]
  const firstLine = bon.lignes[0]

  const result = applyCarryoverToLines(bon.lignes, {
    totalValeurDH: 250,
    articles: [{ codeProduit: firstLine.codeArticle, qteTotal: 15 }],
  })

  assert.equal(result.injectedCount, 1)
  const updatedFirst = result.lines.find((l) => l.codeArticle === firstLine.codeArticle)
  assert.equal(updatedFirst.rRecup, 15)
  assert.ok(updatedFirst.totRend >= 15)
  assert.ok(updatedFirst.recupVal > 0)
})

test('repriceLinesForTourneeType updates prices according to N / G / S tier', () => {
  const bon = SEED_T15_COMMANDES_ENTETES[0]
  const repricedG = repriceLinesForTourneeType(bon.lignes, 'G', T01_ARTICLES_COMMANDE_CATALOG)
  const catItem = T01_ARTICLES_COMMANDE_CATALOG.find(
    (c) => c.codeArticle === bon.lignes[0].codeArticle
  )
  assert.ok(catItem)
  assert.equal(repricedG[0].prixUnitaireC, catItem.prixUnitaireG)
})

test('POS request helpers cap against depot stock, compute totals, refuse cleanly, and convert to F15 bon', () => {
  const sampleReq = {
    id: 'REQ-088-1',
    sellerCode: '088',
    sellerName: 'SAID NADOR',
    agencyCode: '105',
    agencyName: '105:SAID KENCHOUR',
    targetDate: '2026-12-22',
    totalCasiers: 10,
    totalValueDH: 960,
    status: 'EN_ATTENTE_MAGASINIER',
    createdAt: '2026-12-21T16:00:00Z',
    items: [
      {
        code: SEED_T15_COMMANDES_ENTETES[0].lignes[0].codeArticle,
        designation: SEED_T15_COMMANDES_ENTETES[0].lignes[0].article,
        pu: 4,
        packagingQty: 24,
        casiers: 10,
        units: 0,
        totalValue: 960,
      },
      {
        code: 'CUSTOM-999',
        designation: 'YAOURT SPECIAL PROMO',
        pu: 5,
        packagingQty: 12,
        casiers: 2,
        units: 0,
        totalValue: 120,
      },
    ],
  }

  const code0 = sampleReq.items[0].code.toUpperCase()
  const capped = capPosRequestDraftToDepotStock(sampleReq, { [code0]: 100 })
  // 100 units with pack 24 -> 4 casiers + 4 units
  assert.deepEqual(capped[sampleReq.items[0].code], { casiers: 4, units: 4 })
  assert.deepEqual(capped['CUSTOM-999'], { casiers: 2, units: 0 })

  const totals = computePosRequestTotals(sampleReq, capped)
  assert.equal(totals.sumReqCas, 12)
  assert.equal(totals.sumAppCas, 6)

  const approved = buildAdjustedPosRequestItem(
    sampleReq,
    capped,
    'Stock ajuste',
    'PREPAREE_DEPOT',
    '2026-12-21T17:00:00Z'
  )
  assert.equal(approved.status, 'PREPAREE_DEPOT')
  assert.equal(approved.approvedTotalCasiers, 6)
  assert.equal(approved.adminNote, 'Stock ajuste')
  assert.equal(approved.approvedAt, '2026-12-21T17:00:00Z')

  const refused = buildAdjustedPosRequestItem(
    sampleReq,
    capped,
    'Rupture',
    'REFUSEE',
    '2026-12-21T17:05:00Z'
  )
  assert.equal(refused.approvedTotalCasiers, 0)
  assert.equal(refused.approvedTotalValueDH, 0)

  const reset = resetPosRequestDraftToRequested(approved)
  assert.deepEqual(reset[sampleReq.items[0].code], { casiers: 10, units: 0 })

  const generatedBon = convertPosRequestToCommandeEntete(
    approved,
    SEED_T15_COMMANDES_ENTETES[0],
    [{ codeTournee: '105', tournee: '105:SAID KENCHOUR' }],
    T04_CHAUFFEURS_CATALOG
  )
  assert.equal(generatedBon.nCommande, 'POS-088-261222')
  assert.equal(generatedBon.codeTournee, '105')
  const customLine = generatedBon.lignes.find((l) => l.codeArticle === 'CUSTOM-999')
  assert.ok(customLine)
  assert.equal(customLine.qteCommandee, 2)
  assert.equal(customLine.qteTotal, 24)
})

test('mergeLiveArticlesIntoCommandeCatalog and buildBonExcelExportRows work cleanly', () => {
  const merged = mergeLiveArticlesIntoCommandeCatalog([
    { ref: 'NEW999', designation: 'NOUVEAU PRODUIT TEST', category: 'LAIT', pu: 12.5, packaging_qty: 12 },
  ])
  const added = merged.find((a) => a.codeArticle === 'NEW999')
  assert.ok(added)
  assert.equal(added.uniteEmballage, 12)
  assert.equal(added.prixUnitaire, 12.5)

  const rows = buildBonExcelExportRows(
    SEED_T15_COMMANDES_ENTETES[0].lignes.slice(0, 2),
    () => 'C24'
  )
  assert.equal(rows.length, 2)
  assert.equal(rows[0].Casier, 'C24')
  assert.equal(rows[0].CodeArticle, SEED_T15_COMMANDES_ENTETES[0].lignes[0].codeArticle)
})

test('loading controller fetches /api/sync-articles (no 404 /api/products) and keeps FEFO + R.Recup UI wired', () => {
  const root = process.cwd()
  const controllerSrc = fs.readFileSync(
    path.join(root, 'hooks/useLoadingController.ts'),
    'utf8'
  )
  const f15ViewSrc = fs.readFileSync(
    path.join(root, 'components/admin/loading/F15CommandesEditorView.tsx'),
    'utf8'
  )
  const toolbarSrc = fs.readFileSync(
    path.join(root, 'components/admin/loading/LoadingTopToolbar.tsx'),
    'utf8'
  )

  assert.equal(
    /fetch\(['"`]\/api\/products['"`]/.test(controllerSrc),
    false,
    'useLoadingController must not call nonexistent /api/products (404)'
  )
  assert.ok(
    controllerSrc.includes("fetch('/api/sync-articles'"),
    'useLoadingController must fetch /api/sync-articles for depot stock fallback'
  )
  assert.ok(
    fs.existsSync(path.join(root, 'app/api/sync-articles/route.ts')),
    'app/api/sync-articles/route.ts must exist'
  )
  assert.ok(
    f15ViewSrc.includes('frigoExpirySummary.urgentCount > 0'),
    'F15CommandesEditorView must keep the data-driven H15 FRIGO FEFO banner'
  )
  assert.ok(
    toolbarSrc.includes('availableCarryover') &&
      toolbarSrc.includes('handleApplyCarryoverToCurrentBon'),
    'LoadingTopToolbar must keep the R.Recup carryover merge button wired'
  )
})
