import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import {
  buildNearestExpiryByProduct,
  classifyLotExpiry,
  formatExpiryBadgeLabel,
  getExpirySortPriority,
  lookupNearestExpiry,
  resolveExpiryThresholds,
  summarizeExpiryMap,
} from '../lib/fefo-engine.ts'

test('fefo-engine: resolves dynamic thresholds for LP fresh milk, PLF yogurt, and UHT/Beurre', () => {
  const lp = resolveExpiryThresholds('1010', 'LP SALIM ELO 47CL')
  assert.equal(lp.category, 'FRESH_MILK')
  assert.equal(lp.criticalMaxDays, 2)
  assert.equal(lp.warningMaxDays, 4)

  const lben = resolveExpiryThresholds('C8018', 'SALIM LBEN SACHET 440G')
  assert.equal(lben.category, 'FRESH_MILK')
  assert.equal(lben.criticalMaxDays, 2)
  assert.equal(lben.warningMaxDays, 4)

  const plf = resolveExpiryThresholds('C6505', 'DANETTE CREME CHOCOLAT 80 G')
  assert.equal(plf.category, 'DAIRY_FRESH')
  assert.equal(plf.criticalMaxDays, 4)
  assert.equal(plf.warningMaxDays, 9)

  const uht = resolveExpiryThresholds('C1187', 'LAIT UHT SALIM 1L')
  assert.equal(uht.category, 'LONG_LIFE')
  assert.equal(uht.criticalMaxDays, 15)
  assert.equal(uht.warningMaxDays, 30)

  const beurre = resolveExpiryThresholds('C5000', 'BEURRE 2.5Kg')
  assert.equal(beurre.category, 'LONG_LIFE')
  assert.equal(beurre.criticalMaxDays, 15)
  assert.equal(beurre.warningMaxDays, 30)
})

test('fefo-engine: classifies expired (<0), last day (=0), critical, warning, and OK accurately', () => {
  const ref = '2026-12-20'
  const lpT = resolveExpiryThresholds('1010', 'LP SALIM ELO 47CL')
  const plfT = resolveExpiryThresholds('1200', 'RAIBI JAMILA')
  const uhtT = resolveExpiryThresholds('C1187', 'LAIT UHT SALIM 1L')

  assert.deepEqual(
    {
      status: classifyLotExpiry('2026-12-19', ref, lpT).status,
      days: classifyLotExpiry('2026-12-19', ref, lpT).daysRemaining,
    },
    { status: 'EXPIRED', days: -1 }
  )
  assert.deepEqual(
    {
      status: classifyLotExpiry('2026-12-20', ref, lpT).status,
      days: classifyLotExpiry('2026-12-20', ref, lpT).daysRemaining,
    },
    { status: 'CRITICAL', days: 0 }
  )
  assert.equal(classifyLotExpiry('2026-12-22', ref, lpT).status, 'CRITICAL')
  assert.equal(classifyLotExpiry('2026-12-24', ref, lpT).status, 'WARNING')
  assert.equal(classifyLotExpiry('2026-12-25', ref, lpT).status, 'OK')

  assert.equal(classifyLotExpiry('2026-12-24', ref, plfT).status, 'CRITICAL')
  assert.equal(classifyLotExpiry('2026-12-29', ref, plfT).status, 'WARNING')
  assert.equal(classifyLotExpiry('2026-12-30', ref, plfT).status, 'OK')

  assert.equal(classifyLotExpiry('2027-01-04', ref, uhtT).status, 'CRITICAL')
  assert.equal(classifyLotExpiry('2027-01-19', ref, uhtT).status, 'WARNING')
  assert.equal(classifyLotExpiry('2027-01-20', ref, uhtT).status, 'OK')
})

test('fefo-engine: buildNearestExpiryByProduct picks earliest active lot (FEFO) and ignores depleted lots', () => {
  const ref = '2026-12-20'
  const map = buildNearestExpiryByProduct(
    [
      {
        id: 'lot-empty',
        product_code: 'C8018',
        product_name: 'SALIM LBEN SACHET 440G',
        lot_number: 'L-ZERO',
        dlc_date: '2026-12-18',
        quantity_units: 0,
        status: 'ACTIVE',
      },
      {
        id: 'lot-dep',
        product_code: 'C8018',
        product_name: 'SALIM LBEN SACHET 440G',
        lot_number: 'L-DEP',
        dlc_date: '2026-12-19',
        quantity_units: 100,
        status: 'DEPLETED',
      },
      {
        id: 'lot-late',
        product_code: 'C8018',
        product_name: 'SALIM LBEN SACHET 440G',
        lot_number: 'L-LATE',
        dlc_date: '2026-12-27',
        quantity_units: 200,
        status: 'ACTIVE',
      },
      {
        id: 'lot-early',
        product_code: 'C8018',
        product_name: 'SALIM LBEN SACHET 440G',
        lot_number: 'L-EARLY',
        dlc_date: '2026-12-21',
        quantity_units: 50,
        status: 'ACTIVE',
      },
      {
        id: 'lot-expired',
        product_code: 'C1187',
        product_name: 'LAIT UHT SALIM 1L',
        lot_number: 'L-EXP',
        dlc_date: '2026-12-15',
        quantity_units: 24,
        status: 'ACTIVE',
      },
    ],
    ref
  )

  assert.equal(map['C8018'].lotNumber, 'L-EARLY')
  assert.equal(map['C8018'].daysRemaining, 1)
  assert.equal(map['C8018'].status, 'CRITICAL')
  assert.equal(map['C8018'].criticalQuantityUnits, 50)
  assert.equal(map['C8018'].totalActiveUnits, 250)
  assert.equal(map['C8018'].activeLotsCount, 2)

  assert.equal(lookupNearestExpiry(map, '8018')?.lotNumber, 'L-EARLY')
  assert.equal(formatExpiryBadgeLabel(map['C8018'], false), '🔴 DLC J-1')
  assert.equal(formatExpiryBadgeLabel(map['C1187'], false), '⛔ EXPIRÉ')

  const fleet = summarizeExpiryMap(map)
  assert.equal(fleet.expiredCount, 1)
  assert.equal(fleet.criticalCount, 1)
  assert.equal(fleet.urgentCount, 2)
  assert.ok(getExpirySortPriority(map['C1187']) < getExpirySortPriority(map['C8018']))
})

test('Desktop FEFO contract: API, H15FrigoModal, loading page, and SQL migration are wired', () => {
  const root = process.cwd()
  const apiSrc = fs.readFileSync(path.join(root, 'app/api/product-lots/route.ts'), 'utf8')
  const frigoSrc = fs.readFileSync(path.join(root, 'components/achats/H15FrigoModal.tsx'), 'utf8')
  const loadingPageSrc = fs.readFileSync(path.join(root, 'app/admin/loading/page.tsx'), 'utf8')
  const loadingControllerSrc = fs.readFileSync(
    path.join(root, 'hooks/useLoadingController.ts'),
    'utf8'
  )
  const loadingEditorSrc = fs.readFileSync(
    path.join(root, 'components/admin/loading/F15CommandesEditorView.tsx'),
    'utf8'
  )
  assert.ok(loadingPageSrc.includes('useLoadingController('))
  const loadingSrc = `${loadingPageSrc}\n${loadingControllerSrc}\n${loadingEditorSrc}`
  const migrationSql = fs.readFileSync(
    path.join(root, 'supabase/migrations/20261221_product_expiry_lots.sql'),
    'utf8'
  )

  assert.ok(apiSrc.includes('export async function GET'))
  assert.ok(apiSrc.includes('export async function POST'))
  assert.ok(apiSrc.includes('export async function DELETE'))
  assert.ok(apiSrc.includes('product_expiry_lots'))
  assert.ok(frigoSrc.includes('/api/product-lots'))
  assert.ok(frigoSrc.includes('triggerTelegramSmartAlert'))
  assert.ok(loadingSrc.includes('/api/product-lots?location=FRIGO'))
  assert.ok(loadingSrc.includes('formatExpiryBadgeLabel'))
  assert.ok(migrationSql.includes('CREATE TABLE IF NOT EXISTS public.product_expiry_lots'))
  assert.ok(migrationSql.includes('ENABLE ROW LEVEL SECURITY'))
})
