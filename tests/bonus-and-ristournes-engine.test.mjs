import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import {
  applyAutoBonusRules,
  computeSupplierRistourneProgress,
  DEFAULT_DANONE_RISTOURNE_TIERS,
} from '@/lib/tarifs/bonus-and-ristournes-engine.ts'

test('bonus-and-ristournes-engine: applyAutoBonusRules handles stackable (48->+2), non-stackable (48->+1), expired rules, unitPrice=0, and effectiveUnitPrice', () => {
  const refDate = '2026-06-15'

  const cartLines = [
    {
      id: 'L1',
      productCode: 'C1035',
      productName: '1010 LP SALIM 47CL',
      quantity: 48,
      unitPrice: 10,
      unitCost: 8,
    },
    {
      id: 'L2',
      productCode: 'C1187',
      productName: '1040 SALIM UHT 1L',
      quantity: 48,
      unitPrice: 10,
      unitCost: 8.5,
    },
    {
      id: 'L3',
      productCode: 'C2041',
      productName: 'YAWMY FRAISE',
      quantity: 48,
      unitPrice: 5,
      unitCost: 4,
    },
  ]

  const bonusRules = [
    // Stackable 24 + 1 => 48 paid -> +2 free
    {
      id: 'R-STACK',
      productCode: 'C1035',
      buyQty: 24,
      freeQty: 1,
      stackable: true,
      validFrom: '2026-01-01',
      validTo: '2026-12-31',
    },
    // Non-stackable 24 + 1 => 48 paid -> +1 free only
    {
      id: 'R-NONSTACK',
      productCode: '1187', // tests alias match with C1187
      buyQty: 24,
      freeQty: 1,
      stackable: false,
      validFrom: '2026-01-01',
      validTo: '2026-12-31',
    },
    // Expired rule -> MUST NOT grant bonus
    {
      id: 'R-EXPIRED',
      productCode: 'C2041',
      buyQty: 12,
      freeQty: 2,
      stackable: true,
      validFrom: '2026-01-01',
      validTo: '2026-05-31',
    },
  ]

  const result = applyAutoBonusRules(cartLines, bonusRules, { referenceDate: refDate })

  // 3 paid lines + 2 bonus lines = 5 total lines
  assert.equal(result.lines.length, 5)
  assert.equal(result.bonusLines.length, 2)
  assert.equal(result.totalPaidQty, 144)
  assert.equal(result.totalBonusQty, 3)
  assert.equal(result.totalStockOutQty, 147)

  // Stackable C1035: 48 paid + 2 free = 50 out; original unitPrice untouched = 10; effectiveUnitPrice = 480 / 50 = 9.6
  const stackBonus = result.bonusLines.find((b) => b.ruleId === 'R-STACK')
  assert.ok(stackBonus)
  assert.equal(stackBonus.isBonusLine, true)
  assert.equal(stackBonus.bonusQty, 2)
  assert.equal(stackBonus.unitPrice, 0)
  assert.equal(stackBonus.lineTotal, 0)

  const impact1 = result.lineImpacts.find((i) => i.productCode === 'C1035')
  assert.ok(impact1)
  assert.equal(impact1.unitPrice, 10)
  assert.equal(impact1.totalOutQty, 50)
  assert.equal(impact1.effectiveUnitPrice, 9.6)
  // Net margin after bonus = 480 - (50 * 8) = 80 DH => 80 / 480 = 16.67%
  assert.equal(impact1.netMarginAfterBonusDh, 80)
  assert.equal(impact1.netMarginAfterBonusPct, 16.67)

  // Non-stackable C1187: 48 paid + 1 free = 49 out; effectiveUnitPrice = 480 / 49 = 9.7959
  const nonStackBonus = result.bonusLines.find((b) => b.ruleId === 'R-NONSTACK')
  assert.ok(nonStackBonus)
  assert.equal(nonStackBonus.bonusQty, 1)
  assert.equal(nonStackBonus.unitPrice, 0)
  assert.equal(nonStackBonus.lineTotal, 0)

  const impact2 = result.lineImpacts.find((i) => i.productCode === 'C1187')
  assert.ok(impact2)
  assert.equal(impact2.totalOutQty, 49)
  assert.equal(impact2.effectiveUnitPrice, 9.7959)

  // Expired rule on C2041 grants 0 bonus
  const impact3 = result.lineImpacts.find((i) => i.productCode === 'C2041')
  assert.ok(impact3)
  assert.equal(impact3.bonusQty, 0)
  assert.equal(impact3.totalOutQty, 48)
  assert.equal(impact3.effectiveUnitPrice, 5)
})

test('bonus-and-ristournes-engine: computeSupplierRistourneProgress handles before tier 1, between tiers, and top tier (100%)', () => {
  // 1. Before first tier (3,000,000 DH < 5,000,000 DH)
  const beforeTier1 = computeSupplierRistourneProgress(3_000_000, DEFAULT_DANONE_RISTOURNE_TIERS)
  assert.equal(beforeTier1.currentTier, null)
  assert.equal(beforeTier1.currentRatePct, 0)
  assert.equal(beforeTier1.earnedRistourneDh, 0)
  assert.equal(beforeTier1.nextTier?.thresholdDh, 5_000_000)
  assert.equal(beforeTier1.remainingToNextTierDh, 2_000_000)
  assert.equal(beforeTier1.progressPct, 60)
  assert.equal(beforeTier1.projectedBonusGainDh, 50_000)
  assert.equal(beforeTier1.isTopTierReached, false)

  // 2. Between tier 1 (5M @ 1.0%) and tier 2 (10M @ 1.5%): 7,500,000 DH
  const mid = computeSupplierRistourneProgress(7_500_000, DEFAULT_DANONE_RISTOURNE_TIERS)
  assert.equal(mid.currentTier?.thresholdDh, 5_000_000)
  assert.equal(mid.currentRatePct, 1.0)
  assert.equal(mid.earnedRistourneDh, 75_000)
  assert.equal(mid.nextTier?.thresholdDh, 10_000_000)
  assert.equal(mid.remainingToNextTierDh, 2_500_000)
  assert.equal(mid.progressPct, 75)
  // At 10M * 1.5% = 150,000 DH => additional gain = 150,000 - 75,000 = 75,000 DH
  assert.equal(mid.projectedBonusGainDh, 75_000)
  assert.equal(mid.isTopTierReached, false)

  // 3. Top tier reached / exceeded (16,000,000 DH >= 15,000,000 DH @ 2.0%)
  const top = computeSupplierRistourneProgress(16_000_000, DEFAULT_DANONE_RISTOURNE_TIERS)
  assert.equal(top.currentTier?.thresholdDh, 15_000_000)
  assert.equal(top.currentRatePct, 2.0)
  assert.equal(top.earnedRistourneDh, 320_000)
  assert.equal(top.nextTier, null)
  assert.equal(top.remainingToNextTierDh, 0)
  assert.equal(top.progressPct, 100)
  assert.equal(top.overallProgressPct, 100)
  assert.equal(top.projectedBonusGainDh, 0)
  assert.equal(top.isTopTierReached, true)
})

test('bonus-and-ristournes contract: AutoBonusSimulatorCard is wired in /admin/tarifs and SupplierRistournesTrackerCard in DanoneSuiviRapprochementView', () => {
  const root = process.cwd()
  const bonusCardSrc = fs.readFileSync(
    path.join(root, 'components/admin/tarifs/AutoBonusSimulatorCard.tsx'),
    'utf8'
  )
  const tarifsPageSrc = fs.readFileSync(
    path.join(root, 'app/admin/tarifs/page.tsx'),
    'utf8'
  )
  const ristourneCardSrc = fs.readFileSync(
    path.join(root, 'components/achats/SupplierRistournesTrackerCard.tsx'),
    'utf8'
  )
  const danoneSuiviSrc = fs.readFileSync(
    path.join(root, 'components/achats/DanoneSuiviRapprochementView.tsx'),
    'utf8'
  )

  // AutoBonusSimulatorCard contract
  assert.match(bonusCardSrc, /React\.memo\s*\(/)
  assert.ok(bonusCardSrc.includes('applyAutoBonusRules'))
  assert.ok(tarifsPageSrc.includes('AutoBonusSimulatorCard'))
  assert.ok(tarifsPageSrc.includes('<AutoBonusSimulatorCard'))

  // SupplierRistournesTrackerCard contract
  assert.match(ristourneCardSrc, /React\.memo\s*\(/)
  assert.ok(ristourneCardSrc.includes('computeSupplierRistourneProgress'))
  assert.ok(ristourneCardSrc.includes('localStorage'))
  assert.ok(danoneSuiviSrc.includes('SupplierRistournesTrackerCard'))
  assert.ok(danoneSuiviSrc.includes('<SupplierRistournesTrackerCard'))
})
