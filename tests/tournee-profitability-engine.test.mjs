import test from 'node:test'
import assert from 'node:assert/strict'

import {
  computeTourneeProfitability,
  exportProfitabilityToCsv,
  roundMoney,
} from '../lib/finance/tournee-profitability-engine.ts'
import { resolveScreenCrudFromMenuTree } from '../lib/menu-permissions-tree.ts'
import { getDefaultSalgesRoles } from '../lib/salges-roles-engine.ts'
import { resolveSectionFromPath } from '../lib/admin/desktop-shell-utils.ts'

test('computeTourneeProfitability: balanced seller, losing tour, and discount/change margin erosion', () => {
  const report = computeTourneeProfitability({
    purchaseCostByProduct: {
      '1010': 3.0,
      '1022': 2.8,
      '1290': 1.8,
    },
    sales: [
      // Seller 105 (Healthy): Gross = 1000*3.70 = 3700, Discount = 70 -> Net before avoir = 3630
      // COGS = 1000*3.00 = 3000. Avoir = 130 -> CA Net = 3500. Marge Brute = 500
      // Change Net = 30 (50 damaged - 20 recovered), Expenses = 120, Commissions = 70 -> OpCosts = 220
      // Benefice Net = 500 - 220 = 280. Taux Marge Nette = 280 / 3500 = 8.00% -> HEALTHY
      {
        saleId: 'BL-105-1',
        agency: '105:SAID KENCHOUR',
        sellerCode: '105',
        sellerName: 'SAID KENCHOUR',
        sectorCode: 'S01',
        sectorName: 'Beni Enssar',
        clientCode: 'C101',
        clientName: 'Épicerie Al Amal',
        productCode: '1010',
        quantity: 1000,
        unitPrice: 3.7,
        discount: 70,
      },
      // Seller 235 (Losing tour due to high road expenses):
      // Gross = 200*3.55 = 710, Discount = 10 -> CA Net = 700
      // COGS = 200*2.80 = 560 -> Marge Brute = 140
      // Expenses = 320 (Gasoil), Change = 20, Comm = 15 -> OpCosts = 355
      // Benefice Net = 140 - 355 = -215 -> LOSS
      {
        saleId: 'BL-235-1',
        agency: '235:BACHAOU MOHAMED',
        sellerCode: '235',
        sellerName: 'BACHAOU MOHAMED',
        sectorCode: 'S02',
        sectorName: 'Azghenghane',
        clientCode: 'C202',
        clientName: 'Sup Barkani',
        productCode: '1022',
        quantity: 200,
        unitPrice: 3.55,
        discount: 10,
      },
      // Seller 027 (Discounts + Exchanges eat margin):
      // Gross = 500*2.20 = 1100, Discount = 150 (13.64% of gross) -> CA Net = 950
      // COGS = 500*1.80 = 900 -> Marge Brute = 50
      // Change Net = 140 (12.73% of gross), Expenses = 50, Comm = 20 -> OpCosts = 210
      // Benefice Net = 50 - 210 = -160 -> LOSS
      {
        saleId: 'BL-027-1',
        agency: '027:ABDELAILAH BOUKATCHA',
        sellerCode: '027',
        sellerName: 'ABDELAILAH BOUKATCHA',
        sectorCode: 'S03',
        sectorName: 'Nador Centre',
        clientCode: 'C303',
        clientName: 'Supermarché Rif',
        productCode: '1290',
        quantity: 500,
        unitPrice: 2.2,
        discount: 150,
      },
    ],
    avoirs: [
      {
        sellerCode: '105',
        clientCode: 'C101',
        sectorCode: 'S01',
        amount: 130,
      },
    ],
    exchanges: [
      {
        sellerCode: '105',
        clientCode: 'C101',
        sectorCode: 'S01',
        damagedCost: 50,
        recoveredAmount: 20,
      },
      {
        sellerCode: '235',
        clientCode: 'C202',
        sectorCode: 'S02',
        netCost: 20,
      },
      {
        sellerCode: '027',
        clientCode: 'C303',
        sectorCode: 'S03',
        netCost: 140,
      },
    ],
    expenses: [
      { sellerCode: '105', amount: 120, status: 'approved' },
      { sellerCode: '105', amount: 999, status: 'rejected' }, // Must be ignored
      { sellerCode: '235', amount: 320, status: 'approved' },
      { sellerCode: '027', amount: 50, status: 'approved' },
    ],
    commissions: [
      { sellerCode: '105', clientCode: 'C101', amount: 70 },
      { sellerCode: '235', clientCode: 'C202', amount: 15 },
      { sellerCode: '027', clientCode: 'C303', amount: 20 },
    ],
  })

  // Check Seller 105 (Healthy)
  const s105 = report.bySeller.find((s) => s.sellerCode === '105')
  assert.ok(s105)
  assert.equal(s105.venteBrute, 3700)
  assert.equal(s105.remises, 70)
  assert.equal(s105.avoirs, 130)
  assert.equal(s105.caNet, 3500)
  assert.equal(s105.cogs, 3000)
  assert.equal(s105.margeBrute, 500)
  assert.equal(s105.coutChangeNet, 30)
  assert.equal(s105.depensesRoute, 120)
  assert.equal(s105.commissionsVendeur, 70)
  assert.equal(s105.totalCoutsOperationnels, 220)
  assert.equal(s105.beneficeNet, 280)
  assert.equal(s105.tauxMargeNettePct, 8)
  assert.equal(s105.status, 'HEALTHY')

  // Check Seller 235 (Losing tour)
  const s235 = report.bySeller.find((s) => s.sellerCode === '235')
  assert.ok(s235)
  assert.equal(s235.caNet, 700)
  assert.equal(s235.margeBrute, 140)
  assert.equal(s235.beneficeNet, -215)
  assert.equal(s235.status, 'LOSS')

  // Check Seller 027 (Discounts & Change eat margin)
  const s027 = report.bySeller.find((s) => s.sellerCode === '027')
  assert.ok(s027)
  assert.equal(s027.caNet, 950)
  assert.equal(s027.margeBrute, 50)
  assert.equal(s027.beneficeNet, -160)
  assert.equal(s027.status, 'LOSS')

  // Ordering bySeller: most profitable first (105: +280 > 027: -160 > 235: -215)
  assert.deepEqual(
    report.bySeller.map((s) => s.sellerCode),
    ['105', '027', '235']
  )

  // Summary counts & totals
  assert.equal(report.summary.caNet, roundMoney(3500 + 700 + 950))
  assert.equal(report.summary.beneficeNet, roundMoney(280 - 215 - 160))
  assert.equal(report.summary.lossSellersCount, 2)
  assert.equal(report.summary.healthySellersCount, 1)
  assert.equal(report.summary.status, 'LOSS')

  // Client margin erosion detection (C303 has 13.64% discount and 12.73% change!)
  const c303 = report.byClient.find((c) => c.clientCode === 'C303')
  assert.ok(c303)
  assert.equal(c303.marginErosionAlert, true)
  assert.equal(c303.remiseRatioPct, 13.64)
  assert.equal(c303.changeRatioPct, 12.73)
  assert.ok(report.marginErosionClients.some((c) => c.clientCode === 'C303'))
  assert.ok(report.topProfitableClients.some((c) => c.clientCode === 'C101'))
})

test('computeTourneeProfitability: detects missing purchase costs without phantom 100% profit inflation', () => {
  const report = computeTourneeProfitability({
    purchaseCostByProduct: {
      '1010': 3.0,
      // '9999' intentionally has NO purchase cost
    },
    sales: [
      {
        saleId: 'BL-1',
        sellerCode: '105',
        sellerName: 'SAID KENCHOUR',
        sectorCode: 'S01',
        sectorName: 'Beni Enssar',
        clientCode: 'C101',
        clientName: 'Client A',
        productCode: '1010',
        quantity: 100,
        unitPrice: 4.0, // CA = 400, COGS = 300 -> real gross margin = 100
      },
      {
        saleId: 'BL-1',
        sellerCode: '105',
        sellerName: 'SAID KENCHOUR',
        sectorCode: 'S01',
        sectorName: 'Beni Enssar',
        clientCode: 'C101',
        clientName: 'Client A',
        productCode: '9999',
        quantity: 50,
        unitPrice: 10.0, // CA = 500, NO purchase cost -> MUST NOT add +500 fake profit!
      },
    ],
  })

  assert.equal(report.summary.caNet, 900)
  assert.equal(report.summary.cogs, 300)
  assert.equal(report.summary.missingCostItemsCount, 1)
  assert.equal(report.summary.missingCostRevenue, 500)
  assert.deepEqual(report.summary.missingCostSkus, ['9999'])
  assert.ok(report.summary.missingCostWarning && report.summary.missingCostWarning.includes('9999'))

  // Gross margin MUST equal 100 (from item 1010 only), NOT 600 (100 + 500 fake profit)
  assert.equal(report.summary.margeBrute, 100)
  assert.equal(report.summary.beneficeNet, 100)
  assert.equal(report.bySeller[0].missingCostItemsCount, 1)
  assert.equal(report.bySeller[0].beneficeNet, 100)
})

test('computeTourneeProfitability: LOW_MARGIN classification, commissionRules, sector allocation, and CSV UTF-8 BOM export', () => {
  const report = computeTourneeProfitability({
    lowMarginThresholdPct: 5,
    purchaseCostByProduct: {
      '1010': 9.0,
    },
    commissionRules: [
      { sellerCode: '105', gainPercent: 2 }, // 2% of line net CA
    ],
    sales: [
      {
        saleId: 'BL-A',
        sellerCode: '105',
        sellerName: 'SAID KENCHOUR',
        sectorCode: 'S01',
        sectorName: 'Nador Nord',
        clientCode: 'C1',
        clientName: 'Client Nord',
        productCode: '1010',
        quantity: 100,
        unitPrice: 10.0, // CA = 1000, COGS = 900, Marge = 100, Comm = 20
      },
      {
        saleId: 'BL-B',
        sellerCode: '105',
        sellerName: 'SAID KENCHOUR',
        sectorCode: 'S02',
        sectorName: 'Nador Sud',
        clientCode: 'C2',
        clientName: 'Client Sud',
        productCode: '1010',
        quantity: 100,
        unitPrice: 10.0, // CA = 1000, COGS = 900, Marge = 100, Comm = 20
      },
    ],
    // Route expense without sector -> allocated 50/50 across S01 and S02
    expenses: [{ sellerCode: '105', amount: 100 }],
  })

  // Total CA = 2000, COGS = 1800, Marge Brute = 200, Comm = 40, Exp = 100 -> Benefice Net = 60 (3.00% < 5% -> LOW_MARGIN)
  assert.equal(report.summary.commissionsVendeur, 40)
  assert.equal(report.summary.beneficeNet, 60)
  assert.equal(report.summary.tauxMargeNettePct, 3)
  assert.equal(report.summary.status, 'LOW_MARGIN')
  assert.equal(report.summary.lowMarginSellersCount, 1)

  // Verify bySector proportional allocation
  assert.equal(report.bySector.length, 2)
  for (const sec of report.bySector) {
    assert.equal(sec.depensesRoute, 50)
    assert.equal(sec.commissionsVendeur, 20)
    assert.equal(sec.beneficeNet, 30)
    assert.equal(sec.status, 'LOW_MARGIN')
  }

  // Verify CSV export starts with UTF-8 BOM and includes formatted columns
  const csvSellers = exportProfitabilityToCsv(report.bySeller)
  assert.equal(csvSellers.charCodeAt(0), 0xfeff, 'CSV must start with UTF-8 BOM for Excel')
  assert.match(csvSellers, /Vendeur \/ Camion;105;105: SAID KENCHOUR;2000\.00;0\.00;0\.00;2000\.00;1800\.00;200\.00/)
  assert.match(csvSellers, /60\.00;3\.00;LOW_MARGIN;0/)

  const csvClients = exportProfitabilityToCsv(report.byClient)
  assert.equal(csvClients.charCodeAt(0), 0xfeff)
  assert.match(csvClients, /Client;C1;C1 — Client Nord/)
})

test('permissions & shell routing: /admin/finance/profitability is registered for Admin, Finance, Superviseur and blocked for Magasinier', () => {
  assert.equal(resolveSectionFromPath('/admin/finance/profitability'), 'comptabilite')

  const roles = getDefaultSalgesRoles()
  const admin = roles.find((r) => r.id === 'admin')
  const comptable = roles.find((r) => r.id === 'comptable')
  const superviseur = roles.find((r) => r.id === 'superviseur')
  const magasinier = roles.find((r) => r.id === 'magasinier')

  assert.equal(
    resolveScreenCrudFromMenuTree(admin.menuTree, '/admin/finance/profitability', '', 'dir').canView,
    true
  )
  assert.equal(
    resolveScreenCrudFromMenuTree(comptable.menuTree, '/admin/finance/profitability', '', 'compta01').canView,
    true
  )
  assert.equal(
    resolveScreenCrudFromMenuTree(superviseur.menuTree, '/admin/finance/profitability', '', 'sup01').canView,
    true
  )
  assert.equal(
    resolveScreenCrudFromMenuTree(magasinier.menuTree, '/admin/finance/profitability', '', 'mag01').canView,
    false
  )
})
