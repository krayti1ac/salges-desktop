import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import {
  computeSettlementWithRounding,
  detectClientChurnByHabit,
} from '@/lib/clients/smart-churn-and-rounding-engine.ts'

test('smart-churn-and-rounding-engine: detectClientChurnByHabit classifies CRITICAL_CHURN, AT_RISK, and HEALTHY by personal habit', () => {
  const refDate = '2026-12-26'

  const clients = [
    // Habit: buys every 2 days (from 60d invoices), stopped 5 days ago => delayRatio = 2.5 >= 2.0 => CRITICAL_CHURN even though < 7 days!
    {
      id: 'c-fast',
      code: '1001',
      nom: 'EPICERIE RAPIDE',
      tel: '0661000001',
      vendeur: '105:SAID KENCHOUR',
      secteur: 'Nador Centre',
      statutMagasin: 'ACTIF',
    },
    // Habit: Frequance = 2/week => expectedIntervalDays = 3.5d; stopped 5 days ago => delayRatio = 1.43 (>= 1.3 and < 2.0) => AT_RISK
    {
      id: 'c-risk',
      code: '1002',
      nom: 'MARKET MOYEN',
      tel: '0661000002',
      vendeur: '235:BACHAOU MOHAMED',
      secteur: 'Selouane',
      frequance: 2,
      dernierVisite: '2026-12-21',
      avgTicketDh: 600,
      statutMagasin: 'ACTIF',
    },
    // Habit: Frequance = 1/week => expectedIntervalDays = 7d; bought 3 days ago => delayRatio = 0.43 => HEALTHY
    {
      id: 'c-ok',
      code: '1003',
      nom: 'CAFE NORMAL',
      tel: '0661000003',
      vendeur: '027:ABDELAILAH BOUKATCHA',
      secteur: 'Beni Enssar',
      frequance: 1,
      dernierVisite: '2026-12-23',
      avgTicketDh: 450,
      statutMagasin: 'ACTIF',
    },
    // Closed shop -> excluded by default
    {
      id: 'c-closed',
      code: '1004',
      nom: 'MAGASIN FERME',
      frequance: 3,
      dernierVisite: '2026-11-01',
      statutMagasin: 'FERME',
      active: false,
    },
  ]

  const salesHistory = [
    // Client 1001 bought every 2 days: Dec 15, 17, 19, 21 (last sale 5 days before Dec 26)
    { id: 'BL-1', clientCode: '1001', date: '2026-12-15', total: 1000 },
    { id: 'BL-2', clientCode: '1001', date: '2026-12-17', total: 1200 },
    { id: 'BL-3', clientCode: '1001', date: '2026-12-19', total: 1100 },
    { id: 'BL-4', clientCode: '1001', date: '2026-12-21', total: 1100 },
  ]

  const report = detectClientChurnByHabit(clients, salesHistory, {
    referenceDate: refDate,
  })

  // Closed client excluded => 3 evaluated
  assert.equal(report.items.length, 3)
  assert.equal(report.criticalChurn.length, 1)
  assert.equal(report.atRisk.length, 1)
  assert.equal(report.healthyCount, 1)

  const fast = report.criticalChurn[0]
  assert.equal(fast.code, '1001')
  assert.equal(fast.expectedIntervalDays, 2)
  assert.equal(fast.intervalSource, 'SALES_HABIT_60D')
  assert.equal(fast.daysSinceLastPurchase, 5)
  assert.equal(fast.delayRatio, 2.5)
  assert.equal(fast.status, 'CRITICAL_CHURN')
  assert.equal(fast.avgTicketDh, 1100)
  assert.equal(fast.lastInvoiceRef, 'BL-4')
  assert.ok(fast.revenueAtRiskDh >= 2200)

  const risk = report.atRisk[0]
  assert.equal(risk.code, '1002')
  assert.equal(risk.expectedIntervalDays, 3.5)
  assert.equal(risk.intervalSource, 'FREQUANCE')
  assert.equal(risk.daysSinceLastPurchase, 5)
  assert.equal(risk.status, 'AT_RISK')

  const healthy = report.items.find((i) => i.code === '1003')
  assert.ok(healthy)
  assert.equal(healthy.status, 'HEALTHY')
  assert.equal(healthy.revenueAtRiskDh, 0)

  // Priority ordering: CRITICAL_CHURN first, then AT_RISK, then HEALTHY
  assert.deepEqual(
    report.items.map((i) => i.status),
    ['CRITICAL_CHURN', 'AT_RISK', 'HEALTHY']
  )
})

test('smart-churn-and-rounding-engine: computeSettlementWithRounding handles positive ECART_PERTES, negative ECART_GAINS, and rejects diffs > 1.00 DH', () => {
  // 1. Positive rounding diff (client paid 99.70 for 100.00 -> +0.30 DH ECART_PERTES)
  const loss = computeSettlementWithRounding(100.0, 99.7, {
    maxRoundingDh: 1.0,
    applyRounding: true,
  })
  assert.equal(loss.isEligible, true)
  assert.equal(loss.applied, true)
  assert.equal(loss.newBalance, 0)
  assert.equal(loss.roundingDiffDh, 0.3)
  assert.equal(loss.accountingCategory, 'ECART_PERTES')
  assert.equal(loss.noteTag, '[Écart règlement: +0.30 DH]')

  // 2. Negative rounding diff (client paid 100.00 for 99.85 -> -0.15 DH ECART_GAINS)
  const gain = computeSettlementWithRounding(99.85, 100.0, {
    maxRoundingDh: 1.0,
    applyRounding: true,
  })
  assert.equal(gain.isEligible, true)
  assert.equal(gain.applied, true)
  assert.equal(gain.newBalance, 0)
  assert.equal(gain.roundingDiffDh, -0.15)
  assert.equal(gain.accountingCategory, 'ECART_GAINS')
  assert.equal(gain.noteTag, '[Écart règlement: -0.15 DH]')

  // 3. Exceeds maxRoundingDh (1.50 DH > 1.00 DH) -> refuses auto-zeroing and preserves balance
  const refused = computeSettlementWithRounding(100.0, 98.5, {
    maxRoundingDh: 1.0,
    applyRounding: true,
  })
  assert.equal(refused.isEligible, false)
  assert.equal(refused.applied, false)
  assert.equal(refused.newBalance, 1.5)
  assert.equal(refused.roundingDiffDh, 0)
  assert.equal(refused.accountingCategory, 'NONE')
  assert.equal(refused.noteTag, '')

  // 4. Eligible diff but user unchecked applyRounding -> preserves exact remaining balance
  const optOut = computeSettlementWithRounding(100.0, 99.7, {
    maxRoundingDh: 1.0,
    applyRounding: false,
  })
  assert.equal(optOut.isEligible, true)
  assert.equal(optOut.applied, false)
  assert.equal(optOut.newBalance, 0.3)
  assert.equal(optOut.roundingDiffDh, 0)
})

test('smart-churn-and-rounding contract: SmartChurnRadarCard and Écart de Règlement are wired in /admin/clients', () => {
  const root = process.cwd()
  const radarCardSrc = fs.readFileSync(
    path.join(root, 'components/admin/clients/SmartChurnRadarCard.tsx'),
    'utf8'
  )
  const directoryTabSrc = fs.readFileSync(
    path.join(root, 'components/admin/clients/ClientsDirectoryTab.tsx'),
    'utf8'
  )
  const modalsSrc = fs.readFileSync(
    path.join(root, 'components/admin/clients/ClientModals.tsx'),
    'utf8'
  )

  // SmartChurnRadarCard contract
  assert.match(radarCardSrc, /React\.memo\s*\(/)
  assert.ok(radarCardSrc.includes('detectClientChurnByHabit'))
  assert.ok(radarCardSrc.includes('CRITICAL_CHURN'))
  assert.ok(radarCardSrc.includes('AT_RISK'))

  // Integrated in /admin/clients directory tab without breaking filters
  assert.ok(directoryTabSrc.includes('SmartChurnRadarCard'))
  assert.ok(directoryTabSrc.includes('<SmartChurnRadarCard'))
  assert.ok(directoryTabSrc.includes('c.setMdfFilter'))
  assert.ok(directoryTabSrc.includes('c.setShopStatusFilter'))

  // Écart de Règlement wired inside /admin/clients settlement modal
  assert.ok(modalsSrc.includes('computeSettlementWithRounding'))
  assert.ok(modalsSrc.includes('تصفير فارق الكسور'))
  assert.ok(modalsSrc.includes('Écart de Règlement'))
  assert.ok(modalsSrc.includes('roundingPreview.isEligible'))
})
