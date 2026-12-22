import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import {
  asString,
  parseCleanAgencyForAdmin,
  sortAdminUsers,
  toNum,
} from '../lib/actions/admin/shared-helpers.ts'

const rootDir = path.resolve(import.meta.dirname, '..')
const adminBarrelPath = path.join(rootDir, 'lib', 'actions', 'admin.ts')
const adminModulesDir = path.join(rootDir, 'lib', 'actions', 'admin')

const EXPECTED_ADMIN_ACTION_EXPORTS = [
  // dashboard-reports-actions
  'getAdminDashboardStats',
  'getSellersOverview',
  'getRecentSales',
  'getActiveTruckCount',
  'getExpenseStats',
  'getAdvancedReports',
  // inventory-sales-actions
  'getDepotInventory',
  'getTruckInventoryForSeller',
  'getStockMovements',
  'receiveFactoryShipment',
  'processTruckLoading',
  'processTruckUnloading',
  'adjustInventory',
  'getTruckLoadingHistory',
  'getSellerTodaySales',
  'getAdminSales',
  'getProductsForSelect',
  'getProductsForAdmin',
  'saveProduct',
  'deleteProduct',
  // users-sellers-actions
  'getSellersForSelect',
  'getSellersForAdmin',
  'getSellerById',
  'createSeller',
  'updateSeller',
  'getPdaPermissions',
  'updatePdaPermissions',
  'getUsersForAdmin',
  // clients-finance-actions
  'validateSellerDailyCloture',
  'getClientsForAdmin',
  'getClientFinancialStatement',
  'recordClientPayment',
  'getChequesPortfolio',
  'updateChequeStatus',
  'getSellerCommissions',
  'getCommissionModels',
  'saveSellerCommission',
  'deleteSellerCommission',
  'copyCommissionsFromModel',
  'getTreasuryMovements',
  'getExpensesForAdmin',
  'approveExpense',
  'recordExpense',
  // orders-logistics-actions
  'getAdminPreOrders',
  'updatePreOrderStatus',
  'updatePreOrderItems',
  'assignPreOrderTruck',
  'createPreparationOrder',
  'getAdminExchanges',
  'getAdminReturns',
  'createReturnFromDamaged',
  'getAdminTransfers',
  'approveTransfer',
  // sectors-agencies-actions
  'getAgenciesForSelect',
  'getSectorsForAdmin',
  'getAdminSectors',
  'createSector',
  'updateSector',
  'deleteSector',
  'moveClientsToSector',
  'getAgenciesForAdmin',
  'getAgencyById',
  'updateAgency',
  // tarifs-settings-actions
  'getAdminTarifs',
  'updateTarifMaxDiscount',
  'updateProductPrice',
  'getObjectives',
  'saveObjective',
  'getObjectiveSummaries',
  'getSystemConfig',
  'saveSystemConfig',
  'getDocumentCounters',
  'saveDocumentCounters',
  'getTarifRules',
  'saveTarifRules',
  'getAffectations',
  'saveAffectations',
  'saveQuickCreationList',
]

test('admin actions barrel re-exports all 78 original functions and 2 types explicitly without use server or export *', () => {
  const barrelSrc = fs.readFileSync(adminBarrelPath, 'utf8')

  assert.doesNotMatch(
    barrelSrc,
    /^\s*['"]use server['"]/m,
    'lib/actions/admin.ts barrel must NOT declare top-level "use server"'
  )
  assert.doesNotMatch(
    barrelSrc,
    /\bexport\s+\*\s+from\b/,
    'lib/actions/admin.ts barrel must NOT use wildcard export *'
  )

  for (const fnName of EXPECTED_ADMIN_ACTION_EXPORTS) {
    assert.match(
      barrelSrc,
      new RegExp(`\\b${fnName}\\b`),
      `lib/actions/admin.ts must explicitly re-export ${fnName}`
    )
  }

  assert.match(barrelSrc, /export type \{[^}]*SystemConfigRow[^}]*DocumentCounterRow[^}]*\}/)
})

test('every domain *-actions.ts file under lib/actions/admin/ declares use server, avoids export *, and exports only async functions or types', () => {
  const entries = fs.readdirSync(adminModulesDir)
  const actionFiles = entries.filter((f) => f.endsWith('-actions.ts')).sort()

  assert.ok(actionFiles.length >= 7, 'Expected 7 domain action files under lib/actions/admin/')

  const definedExports = new Set()
  for (const file of actionFiles) {
    const src = fs.readFileSync(path.join(adminModulesDir, file), 'utf8')
    const firstLine = src
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l.length > 0)

    assert.equal(firstLine, "'use server'", `${file} must start with 'use server'`)
    assert.doesNotMatch(src, /\bexport\s+\*\s+from\b/, `${file} must not use export *`)
    assert.doesNotMatch(
      src,
      /^export\s+(?:const|let|var|class|function\s)/m,
      `${file} must only export async functions (or erased types) at runtime`
    )

    for (const m of src.matchAll(/^export async function (\w+)/gm)) {
      definedExports.add(m[1])
    }
  }

  for (const expected of EXPECTED_ADMIN_ACTION_EXPORTS) {
    assert.ok(
      definedExports.has(expected),
      `Expected async Server Action ${expected} to be defined in a *-actions.ts module`
    )
  }
  assert.equal(definedExports.size, EXPECTED_ADMIN_ACTION_EXPORTS.length)

  const helpersSrc = fs.readFileSync(path.join(adminModulesDir, 'shared-helpers.ts'), 'utf8')
  assert.doesNotMatch(
    helpersSrc,
    /^\s*['"]use server['"]/m,
    'shared-helpers.ts must NOT contain "use server"'
  )
})

test('admin shared-helpers pure utilities work deterministically', () => {
  assert.equal(toNum('42.5'), 42.5)
  assert.equal(toNum('invalid', 7), 7)
  assert.equal(asString('ok'), 'ok')
  assert.equal(asString(123, 'fb'), 'fb')

  const ag = parseCleanAgencyForAdmin({ id: 'ag-1', nom: '105:SAID KENCHOUR' })
  assert.deepEqual(ag, { id: 'ag-1', code: '105', name: 'SAID KENCHOUR' })
  assert.equal(parseCleanAgencyForAdmin({ id: 'x', nom: 'xxx' }), null)
  assert.equal(parseCleanAgencyForAdmin({ id: 'x', code: 'ag-12', name: 'ag-12' }), null)

  const sorted = sortAdminUsers([
    { id: '1', full_name: 'Said', role: 'seller', seller_code: '088', agency_id: '', agency_name: '', agency_code: '', phone: null, pda_permissions_count: 0 },
    { id: '2', full_name: 'Admin', role: 'admin', seller_code: 'admin', agency_id: '', agency_name: '', agency_code: '', phone: null, pda_permissions_count: 0 },
    { id: '3', full_name: 'Karim', role: 'seller', seller_code: '009', agency_id: '', agency_name: '', agency_code: '', phone: null, pda_permissions_count: 0 },
  ])
  assert.deepEqual(
    sorted.map((u) => u.seller_code),
    ['admin', '009', '088']
  )
})
