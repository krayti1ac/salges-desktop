import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import {
  DEFAULT_MAX_PRIORITY_ACTIONS,
  buildDailyExecutiveDigest,
  buildPriorityActions,
  formatDailyDigestTelegramMessage,
} from '@/lib/admin/executive-digest-engine.ts'

test('executive-digest-engine: buildPriorityActions orders CRITICAL before WARNING before INFO and respects maxItems', () => {
  const actions = buildPriorityActions({
    // INFO (surplus only & small overdue clients)
    inactiveClients: [
      { code: 'C101', name: 'Epicerie Atlas', daysSinceLastVisit: 5, overdueDays: 2 },
    ],
    // WARNING (cheques due in 48h & FEFO warning)
    cheques: [
      {
        id: 'CHQ-W1',
        numero: '5519034',
        clientName: 'Zakaria El Barkani',
        montant: 4200,
        hoursLeft: 30,
        status: 'a_deposer_48h',
      },
      {
        id: 'CHQ-C1',
        numero: '8841209',
        clientName: 'Supermarche Rif',
        montant: 8450,
        hoursLeft: 0,
        status: 'impaye',
      },
    ],
    // CRITICAL (FEFO expired + critical + Danone critical + Cloture deficit)
    fefoLots: [
      {
        productCode: '1010',
        productName: 'LP SALIM 47CL',
        status: 'WARNING',
        daysRemaining: 4,
        quantityUnits: 48,
        locationType: 'FRIGO',
      },
      {
        productCode: 'C8018',
        productName: 'SALIM LBEN 440G',
        status: 'EXPIRED',
        daysRemaining: -1,
        quantityUnits: 24,
        locationType: 'FRIGO',
      },
      {
        productCode: '2041',
        productName: 'YAWMY FRAISE',
        status: 'CRITICAL',
        daysRemaining: 1,
        quantityUnits: 64,
        locationType: 'FRIGO',
      },
    ],
    danoneDiscrepancies: [
      {
        id: 'DISC-0001',
        invoiceRef: '26/9256358',
        severity: 'CRITICAL',
        impactDH: 640.5,
        label: 'Taux TVA erroné',
        resolved: false,
      },
      {
        id: 'DISC-0002',
        invoiceRef: '26/9256359',
        severity: 'CRITICAL',
        impactDH: 120,
        label: 'Déjà résolu',
        resolved: true,
      },
    ],
    clotureDeficits: [
      {
        sellerCode: '235',
        sellerName: '235: BACHAOU MOHAMED',
        ecartCaisseDH: -150,
        ecartStockUnits: 14,
        ecartStockValueDH: -36.4,
      },
    ],
  })

  // Default cap is 6
  assert.equal(actions.length, DEFAULT_MAX_PRIORITY_ACTIONS)

  // Verify strict severity ordering: CRITICAL <= WARNING <= INFO
  const rank = { CRITICAL: 0, WARNING: 1, INFO: 2 }
  for (let i = 1; i < actions.length; i++) {
    assert.ok(
      rank[actions[i - 1].severity] <= rank[actions[i].severity],
      `Expected ${actions[i - 1].severity} before ${actions[i].severity} at index ${i}`
    )
  }

  // Verify expected routes are attached to categories
  const byCategory = new Map(actions.map((a) => [a.category, a]))
  assert.equal(byCategory.get('FEFO_FRIGO')?.href, '/admin/inventory?mode=frigo')
  assert.equal(byCategory.get('CHEQUE_RISK')?.href, '/admin/comptabilite/cloture')
  assert.equal(byCategory.get('DANONE_DISCREPANCY')?.href, '/admin/achats')
  assert.equal(byCategory.get('CLOTURE_DEFICIT')?.href, '/admin/comptabilite/cloture')

  // Verify custom maxItems allows including INFO at the end
  const expanded = buildPriorityActions(
    {
      inactiveClients: [
        { code: 'C101', name: 'Epicerie Atlas', daysSinceLastVisit: 5, overdueDays: 2 },
      ],
      cheques: [{ id: 'CHQ-W1', montant: 1200, hoursLeft: 24, status: 'a_deposer_48h' }],
      fefoSummary: { expiredCount: 1, criticalCount: 0, warningCount: 0 },
    },
    { maxItems: 10 }
  )
  assert.deepEqual(
    expanded.map((a) => a.severity),
    ['CRITICAL', 'WARNING', 'INFO']
  )
  assert.equal(expanded[2].href, '/admin/clients')
})

test('executive-digest-engine: buildPriorityActions returns empty array when there are 0 alerts', () => {
  assert.deepEqual(buildPriorityActions({}), [])
  assert.deepEqual(
    buildPriorityActions({
      fefoLots: [
        { productCode: '1040', status: 'OK', daysRemaining: 45, quantityUnits: 120, locationType: 'FRIGO' },
      ],
      cheques: [{ id: 'CHQ-OK', montant: 3000, status: 'depose', hoursLeft: 12 }],
      danoneDiscrepancies: [
        { id: 'D1', severity: 'CRITICAL', impactDH: 500, resolved: true },
        { id: 'D2', severity: 'OK', impactDH: 0, resolved: false },
      ],
      clotureDeficits: [
        { sellerCode: '105', ecartCaisseDH: 0, ecartStockUnits: 0, ecartStockValueDH: 0 },
      ],
      inactiveClients: [],
      inactiveClientsSummary: { overdueCount: 0, emptySectorsCount: 0, lateSectorsCount: 0 },
    }),
    []
  )
})

test('executive-digest-engine: buildDailyExecutiveDigest computes zero, negative deficit, and positive surplus accurately', () => {
  // 1. All-zero case
  const zeroDigest = buildDailyExecutiveDigest({
    date: '2026-12-26',
    agency: 'Agence Nador',
    totalSalesTTC: 0,
    cashCollected: 0,
    chequesTotal: 0,
    newCreditsTotal: 0,
    truckVarianceDH: 0,
    cashVarianceDH: 0,
    remainingCriticalAlertsCount: 0,
  })
  assert.equal(zeroDigest.dateISO, '2026-12-26')
  assert.equal(zeroDigest.dateFormatted, '26/12/2026')
  assert.equal(zeroDigest.totalSalesTTC, 0)
  assert.equal(zeroDigest.totalVarianceDH, 0)
  assert.equal(zeroDigest.varianceStatus, 'BALANCED')
  assert.equal(zeroDigest.collectionRatePct, 0)
  assert.equal(zeroDigest.remainingCriticalAlertsCount, 0)

  // 2. Negative deficit case (truck shortage + cash shortage)
  const deficitDigest = buildDailyExecutiveDigest({
    date: '2026-12-26',
    agency: '235: BACHAOU MOHAMED',
    totalSalesTTC: 14820,
    cashCollected: 9490,
    chequesTotal: 3150,
    newCreditsTotal: 2030,
    truckVarianceDH: -36.4,
    cashVarianceDH: -150,
    remainingCriticalAlertsCount: 3,
  })
  assert.equal(deficitDigest.totalSalesTTC, 14820)
  assert.equal(deficitDigest.cashCollected, 9490)
  assert.equal(deficitDigest.chequesTotal, 3150)
  assert.equal(deficitDigest.newCreditsTotal, 2030)
  assert.equal(deficitDigest.totalVarianceDH, -186.4)
  assert.equal(deficitDigest.varianceStatus, 'DEFICIT')
  assert.equal(deficitDigest.remainingCriticalAlertsCount, 3)
  assert.equal(deficitDigest.collectionRatePct, 85.29)

  // 3. Positive surplus case (cash surplus offsets smaller truck variance)
  const surplusDigest = buildDailyExecutiveDigest({
    date: '26/12/2026',
    agency: '105: SAID KENCHOUR',
    cashCollected: 12000,
    chequesTotal: 4000,
    newCreditsTotal: 2000,
    truckVarianceDH: -20,
    cashVarianceDH: 75.5,
    remainingCriticalAlertsCount: 1,
  })
  assert.equal(surplusDigest.totalSalesTTC, 18000)
  assert.equal(surplusDigest.totalVarianceDH, 55.5)
  assert.equal(surplusDigest.varianceStatus, 'SURPLUS')
})

test('executive-digest-engine: formatDailyDigestTelegramMessage never outputs NaN/undefined and includes all core fields', () => {
  const dirtyMsg = formatDailyDigestTelegramMessage({
    dateISO: undefined,
    agency: undefined,
    totalSalesTTC: Number.NaN,
    cashCollected: Number.POSITIVE_INFINITY,
    chequesTotal: undefined,
    newCreditsTotal: Number.NaN,
    truckVarianceDH: Number.NaN,
    cashVarianceDH: undefined,
    remainingCriticalAlertsCount: Number.NaN,
  })

  assert.doesNotMatch(dirtyMsg, /\bNaN\b/i)
  assert.doesNotMatch(dirtyMsg, /\bundefined\b/i)
  assert.doesNotMatch(dirtyMsg, /\bnull\b/i)
  assert.match(dirtyMsg, /CA TTC/)
  assert.match(dirtyMsg, /ESPECE/)
  assert.match(dirtyMsg, /CHEQ\/EFF/)
  assert.match(dirtyMsg, /CREDIT/)
  assert.match(dirtyMsg, /0,00 DH/)

  const normalDigest = buildDailyExecutiveDigest({
    date: '2026-12-26',
    agency: '105: SAID KENCHOUR',
    totalSalesTTC: 18450,
    cashCollected: 11450,
    chequesTotal: 4200,
    newCreditsTotal: 2800,
    truckVarianceDH: -36.4,
    cashVarianceDH: -100,
    remainingCriticalAlertsCount: 2,
  })
  const formatted = formatDailyDigestTelegramMessage(normalDigest)

  assert.doesNotMatch(formatted, /\bNaN\b/i)
  assert.doesNotMatch(formatted, /\bundefined\b/i)
  assert.ok(formatted.includes('26/12/2026'))
  assert.ok(formatted.includes('105: SAID KENCHOUR'))
  assert.ok(formatted.includes('18 450,00 DH'))
  assert.ok(formatted.includes('11 450,00 DH'))
  assert.ok(formatted.includes('4 200,00 DH'))
  assert.ok(formatted.includes('2 800,00 DH'))
  assert.ok(formatted.includes('-136,40 DH'))
  assert.ok(formatted.includes('2'))
})

test('executive-digest contract: PriorityActionCenterCard is wired in RoleSmartCockpit and Telegram digest is wired in Clôture', () => {
  const root = process.cwd()
  const cardSrc = fs.readFileSync(
    path.join(root, 'components/admin/PriorityActionCenterCard.tsx'),
    'utf8'
  )
  const cockpitSrc = fs.readFileSync(
    path.join(root, 'components/admin/RoleSmartCockpit.tsx'),
    'utf8'
  )
  const clotureSrc = fs.readFileSync(
    path.join(root, 'app/admin/comptabilite/cloture/page.tsx'),
    'utf8'
  )

  // PriorityActionCenterCard contract
  assert.match(cardSrc, /React\.memo\s*\(/)
  assert.ok(cardSrc.includes('buildPriorityActions'))
  assert.ok(cardSrc.includes('buildDailyExecutiveDigest'))
  assert.ok(cardSrc.includes('formatDailyDigestTelegramMessage'))
  assert.ok(cardSrc.includes('triggerTelegramSmartAlert'))
  assert.ok(cardSrc.includes('📲 إرسال ملخص اليوم إلى Telegram'))

  // RoleSmartCockpit admin integration contract
  assert.ok(cockpitSrc.includes('PriorityActionCenterCard'))
  assert.ok(cockpitSrc.includes('<PriorityActionCenterCard'))

  // Unified Clôture Telegram digest + optional auto-send contract
  assert.ok(clotureSrc.includes('buildDailyExecutiveDigest'))
  assert.ok(clotureSrc.includes('formatDailyDigestTelegramMessage'))
  assert.ok(clotureSrc.includes('triggerTelegramSmartAlert'))
  assert.ok(clotureSrc.includes('📲 ملخص الإغلاق إلى Telegram'))
  assert.ok(clotureSrc.includes('autoSendDigestOnClose'))
})
