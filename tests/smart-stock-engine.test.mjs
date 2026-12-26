import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import {
  computeAvailableStockWithReservations,
  computeSmartReorderSuggestions,
  detectDeadStockAndMarginErosion,
  evaluateProductMargin,
  formatReorderSuggestionsCsv,
  resolveStockFamilyCategory,
} from '@/lib/inventory/smart-stock-engine.ts'

test('smart-stock-engine: computeAvailableStockWithReservations computes stockDisponible and flags SHORTAGE accurately', () => {
  const stockItems = [
    {
      reference: 'C1035',
      code: '1010',
      designation: '1010 LP SALIM ELO 47CL',
      famille: 'LP',
      uniteEmb: 24,
      stockPhysique: 100,
    },
    {
      reference: 'C1187',
      code: '1040',
      designation: '1040 LAIT UHT SALIM 1L',
      famille: 'UHT',
      uniteEmb: 6,
      stockPhysique: 120,
    },
    {
      reference: 'C1180',
      code: '1022',
      designation: '1022 CENTRALE JIBI *24',
      famille: 'PLF',
      uniteEmb: 24,
      stockPhysique: 96,
    },
  ]

  const pendingPreventes = [
    // Pending loading request -> reserves 72 + 48 = 120 units on 1010 -> exceeds physical 100 => SHORTAGE (-20)
    {
      id: 'REQ-1',
      status: 'EN_ATTENTE_MAGASINIER',
      items: [
        { code: '1010', qteTotal: 72 },
        { code: 'C1187', qteColis: 5, uniteEmb: 6 }, // 30 units on UHT
      ],
    },
    {
      id: 'REQ-2',
      valider: false,
      lignes: [{ codeArticle: 'C1035', qteTotal: 48 }],
    },
    // Already shipped / validated -> MUST be ignored
    {
      id: 'REQ-SHIPPED',
      status: 'VALIDE',
      valider: true,
      items: [{ code: '1022', qteTotal: 96 }],
    },
  ]

  const rows = computeAvailableStockWithReservations(stockItems, pendingPreventes)
  assert.equal(rows.length, 3)

  // SHORTAGE row sorted first
  assert.equal(rows[0].code, 'C1035')
  assert.equal(rows[0].stockPhysique, 100)
  assert.equal(rows[0].stockReserve, 120)
  assert.equal(rows[0].stockDisponible, 0)
  assert.equal(rows[0].shortageUnits, 20)
  assert.equal(rows[0].status, 'SHORTAGE')

  const uhtRow = rows.find((r) => r.code === 'C1187')
  assert.ok(uhtRow)
  assert.equal(uhtRow.stockPhysique, 120)
  assert.equal(uhtRow.stockReserve, 30)
  assert.equal(uhtRow.stockDisponible, 90)
  assert.equal(uhtRow.status, 'OK')

  const jibiRow = rows.find((r) => r.code === 'C1180')
  assert.ok(jibiRow)
  assert.equal(jibiRow.stockReserve, 0)
  assert.equal(jibiRow.stockDisponible, 96)
  assert.equal(jibiRow.status, 'OK')
})

test('smart-stock-engine: computeSmartReorderSuggestions applies 3d LP/PLF vs 7d UHT targets, rounds up colis, and handles zero sales', () => {
  const refDate = '2026-12-26'
  const items = [
    {
      reference: 'C1035',
      code: '1010',
      designation: '1010 LP SALIM ELO 47CL',
      famille: 'LP',
      uniteEmb: 24,
      stockPhysique: 48,
      stockReserve: 24, // stockDisponible = 24
      prixAchatPMP: 3.15,
    },
    {
      reference: 'C1187',
      code: '1040',
      designation: '1040 LAIT UHT SALIM 1L',
      famille: 'UHT',
      uniteEmb: 6,
      stockPhysique: 18,
      stockReserve: 0, // stockDisponible = 18
      prixAchatPMP: 8.53,
    },
    {
      reference: 'C9001',
      code: '9001',
      designation: '9001 ARTICLE SANS VENTES',
      famille: 'YAOURT',
      uniteEmb: 12,
      stockPhysique: 0,
      prixAchatPMP: 4.0,
    },
  ]

  assert.equal(resolveStockFamilyCategory('1010', 'LP', 'LP SALIM'), 'LP_PLF')
  assert.equal(resolveStockFamilyCategory('1040', 'UHT', 'LAIT UHT SALIM'), 'UHT')

  const salesHistory = [
    // LP 1010: 140 units over last 7 days => avgDailySales = 20 u/day. Target 3d = 60 u. Dispo = 24 => deficit 36 u => ceil(36/24) = 2 colis (48 u)
    { date: '2026-12-20', items: [{ code: '1010', quantity: 70 }] },
    { date: '2026-12-25', items: [{ code: '1010', quantity: 70 }] },
    // UHT 1040: 70 units over last 7 days => avgDailySales = 10 u/day. Target 7d = 70 u. Dispo = 18 => deficit 52 u => ceil(52/6) = 9 colis (54 u)
    { date: '2026-12-24', items: [{ code: '1040', quantity: 70 }] },
    // Old sale outside 7-day window -> must not count in 7d average
    { date: '2026-12-01', items: [{ code: '9001', quantity: 500 }] },
  ]

  const suggestions = computeSmartReorderSuggestions(items, salesHistory, {
    lookbackDays: 7,
    freshTargetDays: 3,
    uhtTargetDays: 7,
    referenceDate: refDate,
    lastPurchasePrices: { C1035: 3.1, '1040': 8.5 },
  })

  // Zero-demand item excluded by default
  assert.equal(suggestions.length, 2)

  const lp = suggestions.find((s) => s.code === 'C1035')
  assert.ok(lp)
  assert.equal(lp.familyCategory, 'LP_PLF')
  assert.equal(lp.targetCoverageDays, 3)
  assert.equal(lp.avgDailySales, 20)
  assert.equal(lp.daysOfCover, 1.2)
  assert.equal(lp.suggestedColis, 2)
  assert.equal(lp.suggestedUnits, 48)
  assert.equal(lp.lastPurchasePrice, 3.1)
  assert.equal(lp.estimatedCostDh, 148.8)
  assert.equal(lp.needsReorder, true)

  const uht = suggestions.find((s) => s.code === 'C1187')
  assert.ok(uht)
  assert.equal(uht.familyCategory, 'UHT')
  assert.equal(uht.targetCoverageDays, 7)
  assert.equal(uht.avgDailySales, 10)
  assert.equal(uht.daysOfCover, 1.8)
  assert.equal(uht.suggestedColis, 9)
  assert.equal(uht.suggestedUnits, 54)
  assert.equal(uht.lastPurchasePrice, 8.5)
  assert.equal(uht.estimatedCostDh, 459)

  // Explicit includeZeroDemand keeps zero-sales item with 0 suggestedColis & null daysOfCover
  const withZero = computeSmartReorderSuggestions(items, salesHistory, {
    referenceDate: refDate,
    includeZeroDemand: true,
  })
  const zeroItem = withZero.find((s) => s.code === 'C9001')
  assert.ok(zeroItem)
  assert.equal(zeroItem.avgDailySales, 0)
  assert.equal(zeroItem.daysOfCover, null)
  assert.equal(zeroItem.suggestedColis, 0)
  assert.equal(zeroItem.needsReorder, false)

  // UTF-8 BOM CSV formatting
  const csv = formatReorderSuggestionsCsv(suggestions)
  assert.equal(csv.charCodeAt(0), 0xfeff, 'CSV must begin with UTF-8 BOM')
  assert.ok(csv.includes('C1035'))
  assert.ok(csv.includes('C1187'))
})

test('smart-stock-engine: detectDeadStockAndMarginErosion flags dormant frozen value and eroded margins while ignoring missing PA', () => {
  const refDate = '2026-12-26'
  const items = [
    // Active healthy item -> NOT dead stock, NOT margin erosion
    {
      reference: 'C1010',
      designation: 'LP SALIM',
      famille: 'LP',
      stockPhysique: 100,
      pa: 3.15,
      prixVente: 3.7, // margin 14.86%
    },
    // Dead stock (last sale 20 days ago) + healthy margin
    {
      reference: 'C5000',
      designation: 'BEURRE 2.5KG',
      famille: 'UHT',
      stockPhysique: 10,
      pa: 180,
      prixVente: 210, // margin 14.29%, frozenValue = 1800 DH
    },
    // Active item with margin erosion after 4% discount (net PV = 9.6, PA = 9.3 => 3.13% < 5%)
    {
      reference: 'C2041',
      designation: 'YAWMY FRAISE',
      famille: 'PLF',
      stockPhysique: 50,
      pa: 9.3,
      prixVente: 10,
      remiseVentePct: 4,
    },
    // Missing purchase price (pa = 0) -> MUST be ignored from margin erosion (no false alarm)
    {
      reference: 'C9999',
      designation: 'ARTICLE SANS PA',
      famille: 'AUTRE',
      stockPhysique: 20,
      pa: 0,
      prixVente: 5,
    },
  ]

  const salesHistory = [
    { code: 'C1010', quantity: 40, date: '2026-12-25' },
    { code: 'C2041', quantity: 12, date: '2026-12-22' },
    { code: 'C5000', quantity: 2, date: '2026-12-06' }, // 20 days ago -> outside 12d window
  ]

  const report = detectDeadStockAndMarginErosion(items, salesHistory, {
    deadStockDays: 12,
    minSafeMarginPct: 5,
    referenceDate: refDate,
  })

  // Dead stock: C5000 (1800 DH) + C9999 (20 * 5 = 100 DH fallback PV when PA=0)
  assert.equal(report.deadStock.length, 2)
  assert.equal(report.deadStock[0].code, 'C5000')
  assert.equal(report.deadStock[0].frozenValueDh, 1800)
  assert.equal(report.deadStock[0].daysSinceLastSale, 20)
  assert.equal(report.totalFrozenValueDh, 1900)

  // Margin erosion: ONLY C2041 (C9999 ignored because PA=0)
  assert.equal(report.marginErosion.length, 1)
  assert.equal(report.marginErosion[0].code, 'C2041')
  assert.equal(report.marginErosion[0].isEroded, true)
  assert.ok(report.marginErosion[0].marginPct < 5)
  assert.equal(report.ignoredMissingCostCount, 1)

  // Direct evaluateProductMargin sanity check for missing cost
  const missingCostEval = evaluateProductMargin({ pa: 0, prixVente: 10 }, 5)
  assert.equal(missingCostEval.hasValidCost, false)
  assert.equal(missingCostEval.isEroded, false)
})

test('smart-stock contract: SmartStockRadarPanel is wired in /admin/inventory and margin badge in /admin/products', () => {
  const root = process.cwd()
  const panelSrc = fs.readFileSync(
    path.join(root, 'components/admin/inventory/SmartStockRadarPanel.tsx'),
    'utf8'
  )
  const inventoryPageSrc = fs.readFileSync(
    path.join(root, 'app/admin/inventory/page.tsx'),
    'utf8'
  )
  const tabsBarSrc = fs.readFileSync(
    path.join(root, 'components/admin/inventory/InventoryModeTabsBar.tsx'),
    'utf8'
  )
  const productsWorkspaceSrc = fs.readFileSync(
    path.join(root, 'components/admin/ArticlesCatalogWorkspace.tsx'),
    'utf8'
  )

  // SmartStockRadarPanel contract
  assert.match(panelSrc, /React\.memo\s*\(/)
  assert.ok(panelSrc.includes('computeAvailableStockWithReservations'))
  assert.ok(panelSrc.includes('computeSmartReorderSuggestions'))
  assert.ok(panelSrc.includes('detectDeadStockAndMarginErosion'))
  assert.ok(panelSrc.includes('formatReorderSuggestionsCsv'))
  assert.ok(panelSrc.includes('📋 نسخ / تصدير طلبية الشراء CSV'))

  // /admin/inventory integration preserves existing modes (recalcule, modifications, frigo) + adds radar
  assert.ok(inventoryPageSrc.includes('SmartStockRadarPanel'))
  assert.ok(inventoryPageSrc.includes("activeMode === 'radar'"))
  assert.ok(inventoryPageSrc.includes("activeMode === 'frigo'"))
  assert.ok(inventoryPageSrc.includes("activeMode === 'recalcule'"))
  assert.ok(inventoryPageSrc.includes("activeMode === 'modifications'"))
  assert.ok(tabsBarSrc.includes("id: 'radar'"))

  // /admin/products margin erosion badge contract
  assert.ok(productsWorkspaceSrc.includes('evaluateProductMargin'))
  assert.ok(productsWorkspaceSrc.includes('⚠️ Marge &lt; 5%'))
})
