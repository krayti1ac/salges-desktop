import test from 'node:test'
import assert from 'node:assert/strict'

import { DANONE_SUPPLIER_CATALOG } from '../lib/danone-supplier-catalog.ts'
import {
  DEFAULT_DOC_PRIX_EMBALLAGE,
  EMPTY_EMBALLAGE,
  buildFilteredAchatsExcelRows,
  buildT32DetailsFromPurchaseLines,
  buildT32EnteteFromState,
  calcLineMontant,
  calcLineQteTotal,
  computeEmballagesTrackingFromLines,
  computeFilteredRecordsTotals,
  computePurchaseLinesSummary,
  extractDocPrixEmballage,
  filterPurchaseRecords,
  formatRefCode,
  resolveDocTypeFromRoute,
  resolveEmballageCodeForVba,
  resolveLineRef,
} from '../lib/achats/achats-page-utils.ts'

test('buildT32DetailsFromPurchaseLines strictly preserves 0% VAT for exempt milk (never escalates to 20%)', () => {
  const exemptMilk = DANONE_SUPPLIER_CATALOG.find((c) => c.tauxTva === 0)
  const taxedProduct = DANONE_SUPPLIER_CATALOG.find((c) => c.tauxTva > 0)
  assert.ok(exemptMilk, 'Catalog must contain an exempt 0% VAT milk product')
  assert.ok(taxedProduct, 'Catalog must contain a positive-VAT product')

  const details = buildT32DetailsFromPurchaseLines(
    [
      {
        id: 'L1',
        articleCode: exemptMilk.codeInterne,
        articleName: exemptMilk.designation,
        prixUnitaire: exemptMilk.puBrut,
        emballage: exemptMilk.emballageAccess,
        qteEmb: 10,
        manque: 0,
        uniteEmb: exemptMilk.uniteEmb,
        qteTotal: 10 * exemptMilk.uniteEmb,
        remise: 0,
        montant: 10 * exemptMilk.uniteEmb * exemptMilk.puBrut,
      },
      {
        id: 'L2',
        articleCode: taxedProduct.codeInterne,
        articleName: taxedProduct.designation,
        prixUnitaire: taxedProduct.puBrut,
        emballage: taxedProduct.emballageAccess,
        qteEmb: 5,
        manque: 0,
        uniteEmb: taxedProduct.uniteEmb,
        qteTotal: 5 * taxedProduct.uniteEmb,
        remise: 0,
        montant: 5 * taxedProduct.uniteEmb * taxedProduct.puBrut,
      },
      {
        id: 'L3',
        articleCode: 'UNKNOWN_999',
        articleName: 'UNKNOWN PRODUCT',
        prixUnitaire: 12,
        emballage: 'Pack',
        qteEmb: 2,
        manque: 0,
        uniteEmb: 6,
        qteTotal: 12,
        remise: 0,
        montant: 144,
      },
    ],
    '26/1584445'
  )

  assert.equal(details[0].Tva, 0, 'Exempt milk MUST retain exact 0% TVA')
  assert.equal(details[1].Tva, taxedProduct.tauxTva)
  assert.equal(details[2].Tva, 0.2, 'Unknown article falls back to 20% (0.2)')
})

test('calcLineQteTotal, calcLineMontant, and computePurchaseLinesSummary calculate qte, remise, manque, and net', () => {
  const lineA = {
    id: '1',
    articleCode: '1010',
    articleName: 'LP SALIM',
    prixUnitaire: 4,
    emballage: 'C. A LAIT',
    qteEmb: 10,
    manque: -2,
    uniteEmb: 20,
    qteTotal: 0,
    remise: 12,
    montant: 0,
  }
  const lineB = {
    id: '2',
    articleCode: '1040',
    articleName: 'UHT SALIM',
    prixUnitaire: 10,
    emballage: 'Pack',
    qteEmb: 5,
    manque: 3,
    uniteEmb: 6,
    qteTotal: 0,
    remise: 5,
    montant: 0,
  }

  assert.equal(calcLineQteTotal(lineA), 198)
  assert.equal(calcLineMontant(lineA), 198 * 4 - 12)
  assert.equal(calcLineQteTotal(lineB), 33)
  assert.equal(calcLineMontant(lineB), 33 * 10 - 5)

  const summary = computePurchaseLinesSummary([lineA, lineB])
  assert.equal(summary.qte, 231)
  assert.equal(summary.remise, 17)
  assert.equal(summary.manque, 1)
  assert.equal(summary.montant, 198 * 4 - 12 + (33 * 10 - 5))
})

test('computeEmballagesTrackingFromLines excludes Pack/Carton and aggregates consigned slots + manque', () => {
  const lines = [
    {
      id: '1',
      articleCode: '1010',
      articleName: 'LAIT TEST',
      prixUnitaire: 3.5,
      emballage: 'C. A LAIT',
      qteEmb: 15,
      manque: 2,
      uniteEmb: 20,
      qteTotal: 302,
      remise: 0,
      montant: 1057,
    },
    {
      id: '2',
      articleCode: '1191',
      articleName: 'YAOURT TEST',
      prixUnitaire: 2,
      emballage: 'CASIER 24',
      qteEmb: 8,
      manque: 1,
      uniteEmb: 24,
      qteTotal: 193,
      remise: 0,
      montant: 386,
    },
    {
      id: '3',
      articleCode: '1040',
      articleName: 'UHT PACK',
      prixUnitaire: 10,
      emballage: 'Pack',
      qteEmb: 50,
      manque: 0,
      uniteEmb: 6,
      qteTotal: 300,
      remise: 0,
      montant: 3000,
    },
  ]

  assert.equal(resolveEmballageCodeForVba(lines[2], []), '')
  assert.equal(resolveEmballageCodeForVba(lines[0], []), '335')
  assert.equal(resolveEmballageCodeForVba(lines[1], []), '100')

  const result = computeEmballagesTrackingFromLines(
    lines,
    [],
    { ...EMPTY_EMBALLAGE, paletteBois: 22 },
    { casier24: 0, d40Haut: 0, cPlf: 0, casierTetra: 0, paletteBois: 0, cALait: 0 }
  )

  assert.equal(result.embRecus.cALait, 15)
  assert.equal(result.embRecus.casier24, 8)
  assert.equal(result.embRecus.paletteBois, 22, 'Preserves default 22 pallets when no pallet line is present')
  assert.equal(result.embManque.cALait, 2)
  assert.equal(result.embManque.casier24, 1)
})

test('formatRefCode, resolveLineRef, and extractDocPrixEmballage preserve historical document prices', () => {
  assert.equal(formatRefCode('1003'), 'C1003')
  assert.equal(formatRefCode('C1003'), 'C1003')
  assert.equal(formatRefCode(''), '')

  const resolved = resolveLineRef({
    id: '1',
    articleCode: '1010',
    articleName: 'X',
    prixUnitaire: 1,
    emballage: 'Pack',
    qteEmb: 1,
    manque: 0,
    uniteEmb: 1,
    qteTotal: 1,
    remise: 0,
    montant: 1,
  })
  assert.ok(resolved.startsWith('C'))

  const hist = extractDocPrixEmballage({
    id: 'ACH-1',
    docType: 'RECEPTION_IMP',
    bonReception: '26/1',
    nFacture: '26/9',
    fournisseur: 'CENTRALE DANONE',
    chauffeur: 'NADOR',
    dateAchat: '2026-10-30',
    agency: 'DEPOT',
    lines: [],
    totalQte: 0,
    totalRemise: 0,
    totalMontant: 0,
    prixEmballage: { prix1: 20, prix2: 45, prix3: 30, prix4: 22, prix5: 180, prix6: 0, prix7: 25 },
  })
  assert.equal(hist.prix5, 180)
  assert.equal(hist.prix1, 20)

  const entete = buildT32EnteteFromState({
    bonReception: '26/1',
    fournisseur: 'CENTRALE DANONE',
    dateAchat: '2026-10-30',
    chauffeur: '800 NADOR',
    nFacture: '26/9',
    embRecus: { ...EMPTY_EMBALLAGE, casier24: 10 },
    embManque: { casier24: 1, d40Haut: 0, cPlf: 0, casierTetra: 0, paletteBois: 0, cALait: 0 },
    summaryTotals: { qte: 100, remise: 50, montant: 950, manque: 1 },
    docPrixEmballage: DEFAULT_DOC_PRIX_EMBALLAGE,
  })
  assert.equal(entete.CodeChauffeur, '800')
  assert.equal(entete.QteEmballage1, 10)
  assert.equal(entete.QteEmballageM1, 1)
  assert.equal(entete.TotalValeur, 100000)
})

test('filterPurchaseRecords, computeFilteredRecordsTotals, buildFilteredAchatsExcelRows, and resolveDocTypeFromRoute work cleanly', () => {
  const docs = [
    {
      id: '1',
      docType: 'RECEPTION_IMP',
      bonReception: '26/100',
      nFacture: '26/900',
      fournisseur: 'CENTRALE DANONE',
      chauffeur: 'NADOR',
      dateAchat: '2026-10-15',
      agency: 'DEPOT',
      lines: [],
      totalQte: 100,
      totalRemise: 50,
      totalMontant: 1000,
    },
    {
      id: '2',
      docType: 'BL_ACHAT',
      bonReception: '26/101',
      nFacture: '26/901',
      fournisseur: 'AUTRE FOURN',
      chauffeur: 'OUJDA',
      dateAchat: '2026-11-05',
      agency: 'DEPOT',
      lines: [],
      totalQte: 50,
      totalRemise: 20,
      totalMontant: 500,
    },
  ]

  const filtered = filterPurchaseRecords(docs, {
    selectedFournisseur: 'DANONE',
    selectedYear: '2026',
    selectedMonth: '10',
    filterDateDebut: '2026-10-01',
    filterDateFin: '2026-10-31',
  })
  assert.equal(filtered.length, 1)
  assert.equal(filtered[0].id, '1')

  const totals = computeFilteredRecordsTotals(filtered)
  assert.equal(totals.totalMontant, 1000)
  assert.equal(totals.totalBrut, 1050)

  const excelRows = buildFilteredAchatsExcelRows(
    filtered,
    totals,
    (s) => s,
    (c) => c,
    (d) => d
  )
  assert.equal(excelRows.length, 2)
  assert.equal(excelRows[1].Type, 'TOTAL')
  assert.equal(excelRows[1]['Montant Net (DH)'], 1000)

  assert.equal(resolveDocTypeFromRoute('aav-1', null, null), 'AVOIR_FOURN')
  assert.equal(resolveDocTypeFromRoute('afact-1', null, null), 'FACTURE_ACHAT')
  assert.equal(resolveDocTypeFromRoute('acmd-1', null, null), 'BC_FOURN')
  assert.equal(resolveDocTypeFromRoute('abl-rec-imp', null, null), 'RECEPTION_IMP')
  assert.equal(resolveDocTypeFromRoute('abl-rec', null, null), 'BL_ACHAT')
})
