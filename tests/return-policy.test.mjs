import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {
  DEFAULT_RETURN_POLICY,
  computeClientReturnRatioPct,
  evaluateReturnRequest,
  isGlobalOverrideActive,
  normalizeReturnPolicy,
} from '../lib/return-policy.ts'

test('Rule 1: computeClientReturnRatioPct uses exact formula sum(retours) / (sum(ventes) + sum(retours))', () => {
  assert.equal(computeClientReturnRatioPct(0, 0), 0)
  assert.equal(computeClientReturnRatioPct(100, 900), 10)
  assert.equal(computeClientReturnRatioPct(50, 950), 5)
  assert.equal(computeClientReturnRatioPct(200, 800), 20)
  assert.equal(computeClientReturnRatioPct(50, 0), 100)
})

test('Rule 1 & Rule 2: blocks client ratio overflow and monthly cumulative cap overflow, honoring per-client overrides', () => {
  const policy = normalizeReturnPolicy({
    ...DEFAULT_RETURN_POLICY,
    defaultClientMaxRatioPct: 5,
    defaultClientMonthlyCapDH: 500,
    defaultSellerDailyCapDH: 2000,
    clientOverrides: {
      CL02: { maxRatioPct: 12, monthlyCapDH: 1200, clientName: 'VIP Client' },
    },
  })

  // CL01 uses default 5% ratio and 500 DH monthly cap -> 100 / (1000 + 100) = 9.09% > 5% (Rule 1)
  const res1 = evaluateReturnRequest({
    policy,
    clientCode: 'CL01',
    sellerCode: '105',
    pendingReturnAmountDH: 100,
    items: [{ code: '1001', designation: 'YOGHURT NATURE 110G' }],
    context: {
      clientTotalSalesDH: 1000,
      clientTotalReturnsDH: 0,
      clientMonthlyReturnsDH: 0,
      sellerDailyReturnsDH: 0,
    },
  })
  assert.equal(res1.allowed, false)
  assert.ok(res1.violations.some((v) => v.code === 'CLIENT_RATIO_EXCEEDED'))

  // CL01 monthly cap: existing 450 + pending 100 = 550 > 500 DH (Rule 2) even with huge sales
  const res2 = evaluateReturnRequest({
    policy,
    clientCode: 'CL01',
    sellerCode: '105',
    pendingReturnAmountDH: 100,
    items: [{ code: '1001', designation: 'YOGHURT NATURE 110G' }],
    context: {
      clientTotalSalesDH: 50000,
      clientTotalReturnsDH: 450,
      clientMonthlyReturnsDH: 450,
      sellerDailyReturnsDH: 0,
    },
  })
  assert.equal(res2.allowed, false)
  assert.ok(res2.violations.some((v) => v.code === 'CLIENT_MONTHLY_CAP_EXCEEDED'))

  // CL02 has custom override (12% ratio, 1200 DH monthly cap) -> allowed
  const res3 = evaluateReturnRequest({
    policy,
    clientCode: 'CL02',
    sellerCode: '105',
    pendingReturnAmountDH: 100,
    items: [{ code: '1001', designation: 'YOGHURT NATURE 110G' }],
    context: {
      clientTotalSalesDH: 1000,
      clientTotalReturnsDH: 0,
      clientMonthlyReturnsDH: 600,
      sellerDailyReturnsDH: 0,
    },
  })
  assert.equal(res3.allowed, true)
  assert.equal(res3.metrics.clientMaxRatioPct, 12)
  assert.equal(res3.metrics.clientMonthlyCapDH, 1200)
})

test('Rule 3: blocks seller daily return cap overflow and respects per-seller overrides', () => {
  const policy = normalizeReturnPolicy({
    ...DEFAULT_RETURN_POLICY,
    defaultClientMaxRatioPct: 50,
    defaultClientMonthlyCapDH: 5000,
    defaultSellerDailyCapDH: 300,
    sellerDailyCaps: {
      '082': { dailyCapDH: 600, sellerName: 'DAFOUNE ISSAM' },
    },
  })

  // Seller 105 (default 300 DH): 250 + 80 = 330 > 300 -> blocked
  const blocked = evaluateReturnRequest({
    policy,
    clientCode: 'CL01',
    sellerCode: '105',
    pendingReturnAmountDH: 80,
    items: [{ code: '1002', designation: 'RAIBI JAMILA 170G' }],
    context: {
      clientTotalSalesDH: 10000,
      clientTotalReturnsDH: 0,
      clientMonthlyReturnsDH: 0,
      sellerDailyReturnsDH: 250,
    },
  })
  assert.equal(blocked.allowed, false)
  assert.ok(blocked.violations.some((v) => v.code === 'SELLER_DAILY_CAP_EXCEEDED'))

  // Seller 82 (matches '082' -> 600 DH): 250 + 80 = 330 <= 600 -> allowed
  const allowed = evaluateReturnRequest({
    policy,
    clientCode: 'CL01',
    sellerCode: '82',
    pendingReturnAmountDH: 80,
    items: [{ code: '1002', designation: 'RAIBI JAMILA 170G' }],
    context: {
      clientTotalSalesDH: 10000,
      clientTotalReturnsDH: 0,
      clientMonthlyReturnsDH: 0,
      sellerDailyReturnsDH: 250,
    },
  })
  assert.equal(allowed.allowed, true)
  assert.equal(allowed.metrics.sellerDailyCapDH, 600)
})

test('Rule 4 & Rule 5: excludes Beurre by default and honors active non-expired global derogation for all sellers', () => {
  const now = new Date('2026-12-02T12:00:00Z')
  const baseContext = {
    clientTotalSalesDH: 20000,
    clientTotalReturnsDH: 0,
    clientMonthlyReturnsDH: 0,
    sellerDailyReturnsDH: 0,
  }

  // Rule 4: Beurre excluded by default
  const blockedBeurre = evaluateReturnRequest({
    policy: DEFAULT_RETURN_POLICY,
    clientCode: 'CL01',
    sellerCode: '105',
    pendingReturnAmountDH: 40,
    items: [{ code: '3010', designation: 'BEURRE CENTRALE DOUX 200G' }],
    context: baseContext,
    now,
  })
  assert.equal(blockedBeurre.allowed, false)
  assert.ok(blockedBeurre.violations.some((v) => v.code === 'EXCLUDED_ARTICLE'))

  // Rule 5: Global derogation active (future expiry) -> allowed for any seller
  const withActiveOverride = normalizeReturnPolicy({
    ...DEFAULT_RETURN_POLICY,
    globalOverride: {
      enabled: true,
      expiresAt: '2026-12-02T23:59:00Z',
      reason: 'Campagne reprise beurre',
    },
  })
  assert.equal(isGlobalOverrideActive(withActiveOverride, now), true)
  const allowedBeurre = evaluateReturnRequest({
    policy: withActiveOverride,
    clientCode: 'CL01',
    sellerCode: '309',
    pendingReturnAmountDH: 40,
    items: [{ code: '3010', designation: 'BEURRE CENTRALE DOUX 200G' }],
    context: baseContext,
    now,
  })
  assert.equal(allowedBeurre.allowed, true)
  assert.equal(allowedBeurre.metrics.globalOverrideActive, true)
  assert.ok(allowedBeurre.warnings.length > 0)

  // Rule 5: Expired global derogation -> automatically blocked again
  const withExpiredOverride = normalizeReturnPolicy({
    ...DEFAULT_RETURN_POLICY,
    globalOverride: {
      enabled: true,
      expiresAt: '2026-12-02T10:00:00Z',
      reason: 'Expirée',
    },
  })
  assert.equal(isGlobalOverrideActive(withExpiredOverride, now), false)
  const blockedAgain = evaluateReturnRequest({
    policy: withExpiredOverride,
    clientCode: 'CL01',
    sellerCode: '309',
    pendingReturnAmountDH: 40,
    items: [{ code: '3010', designation: 'BEURRE CENTRALE DOUX 200G' }],
    context: baseContext,
    now,
  })
  assert.equal(blockedAgain.allowed, false)
  assert.ok(blockedAgain.violations.some((v) => v.code === 'EXCLUDED_ARTICLE'))
})

test('Desktop settings page and avoirs action enforce return policy', () => {
  const settingsSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'app/admin/settings/retours/page.tsx'),
    'utf8'
  )
  const avoirsActionSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'lib/actions/avoirs.ts'),
    'utf8'
  )
  assert.ok(settingsSrc.includes('/api/return-policy'))
  assert.ok(settingsSrc.includes('Dérogation Globale'))
  assert.ok(avoirsActionSrc.includes('validateReturnAgainstPolicy'))
})
