import test from 'node:test'
import assert from 'node:assert/strict'

import {
  buildPackAuditExportSheets,
  buildSingleReportExportSheet,
  computeArticleRecapTotals,
  computeBestReceptionMonth,
  computeFamilleRecapGroups,
  computeRendusAnomalies,
  detectActivePeriodPreset,
  filterJetesAgenceUsineRows,
  filterJournalAchatsRows,
  filterRecapArticles,
  filterRecapFamilles,
  formatAccessNumber,
  resolvePeriodShortcutDates,
  serializeRowsToUtf8Csv,
  toDateInputFormat,
} from '../lib/achats/f32-recap-utils.ts'

test('f32-recap-utils: date helpers, period presets, and number formatting handle edge cases', () => {
  assert.equal(toDateInputFormat('4/11/2026'), '2026-11-04')
  assert.equal(toDateInputFormat('2026-11-01'), '2026-11-01')
  assert.equal(toDateInputFormat(undefined), '2026-11-01')

  const ref = resolvePeriodShortcutDates('ref')
  assert.equal(detectActivePeriodPreset(ref.dateDebut, ref.dateFin), 'ref')
  assert.equal(detectActivePeriodPreset('2026-03-01', '2026-03-15'), null)

  assert.equal(formatAccessNumber(Number.NaN), '0,00')
  assert.ok(formatAccessNumber(0).includes('0,00'))
  assert.ok(formatAccessNumber(-125.5).includes('125,50'))
})

test('f32-recap-utils: filtering articles, familles, journal, and jetés works accurately', () => {
  const articles = [
    {
      codeArticle: '1010',
      article: 'LP SALIM 47CL',
      codeFamille: 'LP',
      commande: 100,
      rRecup: 0,
      rTech: 0,
      rComer: 0,
      totJetes: 0,
      vNet: 100,
      valeur: 400,
      vR: 0,
      pourcentageRend: 0,
      manquants: 0,
    },
    {
      codeArticle: '2020',
      article: 'ASSIL FRAISE',
      codeFamille: 'PLF',
      commande: 50,
      rRecup: 2,
      rTech: 1,
      rComer: 3,
      totJetes: 4,
      vNet: 46,
      valeur: 230,
      vR: 20,
      pourcentageRend: 0.08,
      manquants: -2,
    },
  ]

  assert.equal(filterRecapArticles(articles, '', true).length, 1)
  assert.equal(filterRecapArticles(articles, 'salim', false)[0].codeArticle, '1010')
  assert.equal(filterRecapArticles(articles, 'plf', false)[0].codeArticle, '2020')
  assert.equal(filterRecapArticles([], 'anything', true).length, 0)

  const familles = [
    { codeFamille: 'LP', famille: 'LAIT PASTEURISE', vVNet: 1000, vRendus: 0, por: 0, isUht: false },
    { codeFamille: 'PLF', famille: 'YAOURT BRASSE', vVNet: 500, vRendus: 25, por: 0.05, isUht: false },
    { codeFamille: 'UHT', famille: 'LAIT UHT', vVNet: -120, vRendus: 120, por: -1, isUht: true },
  ]
  assert.equal(filterRecapFamilles(familles, '', true).length, 2)
  assert.equal(filterRecapFamilles(familles, 'uht', false).length, 1)

  const journal = [
    {
      index: 1,
      date: '2026-11-02',
      nFacture: 'F-8801',
      nReception: 'BR-11',
      nomFournisseur: 'Centrale Danone',
      chauffeur: 'KARIM',
      montantBrut: 10000,
      remise: 200,
      netHorsTaxe: 9800,
      emballages: 0,
      netFacture: 9800,
      cumulProgressif: 9800,
      valide: true,
    },
  ]
  assert.equal(filterJournalAchatsRows(journal, 'f-8801').length, 1)
  assert.equal(filterJournalAchatsRows(journal, 'inexistant').length, 0)

  const jetes = [
    { codeFamille: 'G1', famille: 'DANAO', jetesAgence: 20, jetesUsine: 15, ecartQte: 5, ecartValeur: 45.5 },
    { codeFamille: 'G2', famille: 'RAIBI', jetesAgence: 10, jetesUsine: 12, ecartQte: -2, ecartValeur: -8.0 },
  ]
  assert.equal(filterJetesAgenceUsineRows(jetes, 'raibi').length, 1)
  assert.equal(filterJetesAgenceUsineRows(jetes, '').length, 2)
})

test('f32-recap-utils: totals, UHT split, anomalies, and best month handle empty, zero, and negative values', () => {
  // Empty table edge case
  const emptyArt = computeArticleRecapTotals([])
  assert.equal(emptyArt.totals.valeur, 0)
  assert.equal(emptyArt.globalArticlePercent, 0)

  const emptyFam = computeFamilleRecapGroups([])
  assert.equal(emptyFam.subtotalMainGamme.pct, 0)
  assert.equal(emptyFam.subtotalUhtGamme.pct, 0)
  assert.equal(emptyFam.totalGlobalGamme.rec, 0)

  // Real rows with negative UHT & mixed totals
  const artTotals = computeArticleRecapTotals([
    {
      codeArticle: '1',
      article: 'A',
      codeFamille: 'LP',
      commande: 100,
      rRecup: 5,
      rTech: 2,
      rComer: 3,
      totJetes: 5,
      vNet: 95,
      valeur: 950,
      vR: 50,
      pourcentageRend: 0.05,
      manquants: -3,
    },
  ])
  assert.equal(artTotals.totals.valeur, 950)
  assert.equal(artTotals.totals.vR, 50)
  assert.equal(artTotals.totals.manquants, -3)
  assert.equal(artTotals.globalArticlePercent, 5) // 50 / (950 + 50) * 100

  const famGroups = computeFamilleRecapGroups([
    { codeFamille: 'LP', famille: 'LAIT', vVNet: 1000, vRendus: 40, por: 0.04, isUht: false },
    { codeFamille: 'UHT', famille: 'LAIT UHT', vVNet: -200, vRendus: 200, por: -1, isUht: true },
  ])
  assert.equal(famGroups.mainGammes.length, 1)
  assert.equal(famGroups.uhtGammes.length, 1)
  assert.equal(famGroups.subtotalMainGamme.pct, 4)
  assert.equal(famGroups.subtotalUhtGamme.pct, -100)
  assert.equal(famGroups.totalGlobalGamme.rec, 800)
  assert.equal(famGroups.totalGlobalGamme.rend, 240)
  assert.equal(famGroups.totalGlobalGamme.pct, 30)

  // Anomaly threshold detection
  const anomalies = computeRendusAnomalies({
    choixRapport: 'famille',
    comparatifMode: 'achats',
    mainGammes: famGroups.mainGammes,
    articlesData: [],
    comparatifData: { rows: [] },
    seuilAlerteRendus: 3.0,
  })
  assert.equal(anomalies.length, 1)
  assert.equal(anomalies[0].famille, 'LAIT')

  // Best month selection
  const best = computeBestReceptionMonth({ 1: 1200, 6: 9800, 11: 4500 })
  assert.deepEqual(best, { name: 'Juin', value: 9800 })
})

test('f32-recap-utils: export sheet builders and UTF-8 CSV preserve totals, negative variances, and accents/Arabic', () => {
  const mvtAbbr = { c24: 'C24', d40: 'D40', cplf: 'C.PLF', tetra: 'TETRA', palette: 'PA', cLait: 'CAL' }

  // Negative variance in Manquants export
  const manqSheet = buildSingleReportExportSheet({
    choixRapport: 'manquants',
    filteredArticlesData: [],
    totalsArticle: { commande: 0, rRecup: 0, rTech: 0, rComer: 0, totJetes: 0, vNet: 0, valeur: 0, vR: 0, manquants: 0 },
    globalArticlePercent: 0,
    filteredFamillesData: [],
    totalGlobalGamme: { rec: 0, rend: 0, pct: 0 },
    journalAchatsData: { rows: [], totalFactures: 0, totalMontantBrut: 0, totalRemise: 0, totalNetHorsTaxe: 0, totalEmballages: 0, totalNetFacture: 0, summaryByFournisseur: [] },
    etatReceptionsData: { rows: [], totalMontantBrut: 0, totalRemise: 0, totalNetFacture: 0 },
    prixVenteRegroupement: 'famille',
    achatPrixVenteData: { rows: [], totalCommande: 0, totalValeurAchat: 0, totalValeurVente: 0, totalMarge: 0 },
    comparatifMode: 'achats',
    comparatifData: { rows: [] },
    jetesAgenceUsineData: { rows: [], totalJetesAgence: 0, totalJetesUsine: 0, totalEcartQte: 0, totalEcartValeur: 0 },
    manquantsData: {
      rows: [{ codeFamille: 'LP', famille: 'LAIT "FRAIS", الحليب', qteManqM: -5, valManqM: -22.5, qteManqP: 0, valManqP: 0 }],
      totalValManqM: -22.5,
      totalValManqP: 0,
      ecart: -22.5,
    },
    regroupementParMois: 'famille',
    receptionParMoisData: { rows: [], totauxMois: {}, totalGeneral: 0, moyenneGenerale: 0, choixLabel: '', unite: 'DH' },
    mvtEmballagesData: { rows: [] },
    mvtColAbbr: mvtAbbr,
  })

  assert.equal(manqSheet?.sheetName, 'Recap_Manquants')
  assert.equal(manqSheet?.rows.length, 3)
  assert.equal(manqSheet?.rows[2]['Manquant (Valeur MAD)'], -22.5)

  // UTF-8 CSV encoding with BOM, French accents, Arabic text, quotes, and delimiters
  const csv = serializeRowsToUtf8Csv(manqSheet?.rows || [])
  assert.equal(csv.charCodeAt(0), 0xfeff)
  assert.ok(csv.includes('ÉCART NET'))
  assert.ok(csv.includes('"LAIT ""FRAIS"", الحليب"'))
  assert.ok(csv.includes('-22.5'))
  assert.equal(serializeRowsToUtf8Csv([]), '\uFEFF')

  // 6-sheet audit pack builder
  const auditSheets = buildPackAuditExportSheets({
    anneeParMois: 2026,
    seuilAlerteRendus: 3.0,
    etatReceptionsData: { rows: [], totalMontantBrut: 0, totalRemise: 0, totalNetFacture: 0 },
    receptionParMoisData: { rows: [], totauxMois: {}, totalGeneral: 0, moyenneGenerale: 0, choixLabel: '', unite: 'DH' },
    achatPrixVenteData: { rows: [], totalCommande: 0, totalValeurAchat: 0, totalValeurVente: 0, totalMarge: 0 },
    mainGammes: [],
    emballagesSummary: {
      lignesEmballages: [],
      totalValeur: 0,
      totalValeurManquants: 0,
      chiffreAffaire: 0,
      retourEmballage1: { code: '100', label: 'C24', qteR: 0 },
      retourEmballage2: { code: '200', label: 'D40', qteR: 0 },
      retourEmballage3: { code: '252', label: 'PA', qteR: 0 },
      manquantsEmballage1: { code: '100', label: 'C24', qteM: 0 },
      manquantsEmballage2: { code: '200', label: 'D40', qteM: 0 },
      manquantsEmballage3: { code: '252', label: 'PA', qteM: 0 },
    },
    jetesAgenceUsineData: { rows: [], totalJetesAgence: 0, totalJetesUsine: 0, totalEcartQte: 0, totalEcartValeur: 0 },
  })
  assert.equal(auditSheets.length, 6)
  assert.deepEqual(
    auditSheets.map((s) => s.sheetName),
    [
      '1_Factures_Receptions',
      '2_Matrice_12_Mois',
      '3_Marges_Prix_Vente',
      '4_Controle_Rendus',
      '5_Balance_Emballages',
      '6_Jetes_Agence_vs_Usine_R48',
    ]
  )
})
