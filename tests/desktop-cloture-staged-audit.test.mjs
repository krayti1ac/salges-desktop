import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  extractPosTicketZSnapshot,
  evaluateClientAuditRows,
  evaluateStockAndChangeAudit,
  evaluateFinancialComparison,
  canFinalizeDeskCloture,
  createClotureLogEntry,
  statusColor,
  statusLabel,
} from '@/lib/comptabilite/cloture-audit-utils.ts'

test('desktop-cloture: extractPosTicketZSnapshot reads CLTZ-${sellerCode}-${date} with mode pos_ticket_z', () => {
  const closures = [
    {
      id: 'CLTZ-105-2026-10-17',
      sellerCode: '105',
      sellerName: '105: SAID KENCHOUR',
      dateCloture: '2026-10-17',
      mode: 'pos_ticket_z',
      expectedCash: 12000,
      actualCash: 11950,
      chequesTotal: 4200,
      creditTotal: 2800,
      expensesTotal: 370,
      ecartCaisse: -50,
      ecartStockUnits: 0,
      payload: {
        date: '2026-10-17',
        directSalesTotal: 18000,
        cashCollected: 12000,
        cheques: 4200,
        creditsGranted: 2800,
        dailyExpenses: 370,
        netCashToDeliver: 12000,
        actualCash: 11950,
        discrepancy: -50,
      },
      createdAt: '2026-10-17T16:00:00.000Z',
      status: 'CLOTUREE',
    },
    {
      id: 'CLT-105-20261017',
      sellerCode: '105',
      sellerName: '105: SAID KENCHOUR',
      dateCloture: '2026-10-17',
      mode: 'guichet_moderne',
      expectedCash: 11450,
      actualCash: 11450,
      chequesTotal: 4200,
      creditTotal: 2800,
      expensesTotal: 370,
      ecartCaisse: 0,
      ecartStockUnits: 0,
      payload: {},
      createdAt: '2026-10-17T15:00:00.000Z',
    },
  ]
  const snap = extractPosTicketZSnapshot(closures, '105', '2026-10-17')
  assert.ok(snap, 'snapshot should be found')
  assert.equal(snap.id, 'CLTZ-105-2026-10-17')
  assert.equal(snap.mode, 'pos_ticket_z')
  assert.equal(snap.expectedCash, 12000)
  assert.equal(snap.actualCash, 11950)
  assert.equal(snap.payload.directSalesTotal, 18000)
  assert.equal(snap.payload.cashCollected, 12000)
})

test('desktop-cloture: extractPosTicketZSnapshot returns null when no pos_ticket_z entry', () => {
  const snap = extractPosTicketZSnapshot([], '105', '2026-10-17')
  assert.equal(snap, null)
})

test('desktop-cloture: 3-color classification — blue/red/green', () => {
  assert.equal(statusColor('EXISTE_DEJA'), 'blue')
  assert.equal(statusColor('INCOMPLETE'), 'red')
  assert.equal(statusColor('VALIDE'), 'green')
  assert.equal(statusLabel('EXISTE_DEJA'), 'CLÔTURÉE')
  assert.equal(statusLabel('INCOMPLETE'), 'INCOMPLET')
  assert.equal(statusLabel('VALIDE'), 'VALIDE')
})

test('desktop-cloture: evaluateClientAuditRows marks incomplete clients red', () => {
  const rows = evaluateClientAuditRows([
    { id: '1', name: 'Client A', plafond: 5000, sector: 'Nador', phone: '0661234567' },
    { id: '2', name: 'Client B', plafond: null, sector: 'Nador', phone: '0661234567' },
    { id: '3', name: 'Client C', plafond: 1000, sector: '', phone: '0661234567' },
  ])
  assert.equal(rows[0].status, 'VALIDE')
  assert.equal(rows[0].color, 'green')
  assert.equal(rows[1].status, 'INCOMPLETE')
  assert.equal(rows[1].color, 'red')
  assert.equal(rows[1].hasPlafond, false)
  assert.equal(rows[2].status, 'INCOMPLETE')
  assert.equal(rows[2].hasSector, false)
})

test('desktop-cloture: evaluateStockAndChangeAudit colors discrepancies red', () => {
  const result = evaluateStockAndChangeAudit([
    { code: '1022', designation: 'CENTRALE JIBI', stockMatin: 480, ventesBL: 384, avoirs: 12, stockSoir: 108 },
    { code: '1010', designation: 'LP SALIM', stockMatin: 720, ventesBL: 600, avoirs: 0, stockSoir: 110 },
  ])
  assert.equal(result.lines[0].ecartUnits, 0)
  assert.equal(result.lines[0].color, 'green')
  assert.equal(result.lines[1].ecartUnits, 10)
  assert.equal(result.lines[1].color, 'red')
  assert.equal(result.hasDiscrepancy, true)
  assert.equal(result.status, 'INCOMPLETE')
})

test('desktop-cloture: evaluateFinancialComparison detects phone vs desk mismatch', () => {
  const snap = {
    id: 'CLTZ-105-2026-10-17',
    sellerCode: '105',
    sellerName: '105: SAID KENCHOUR',
    dateCloture: '2026-10-17',
    mode: 'pos_ticket_z',
    expectedCash: 12000,
    actualCash: 11950,
    chequesTotal: 4200,
    creditTotal: 2800,
    expensesTotal: 370,
    ecartCaisse: -50,
    ecartStockUnits: 0,
    payload: {
      date: '2026-10-17',
      directSalesTotal: 18000,
      cashCollected: 12000,
      cheques: 4200,
      creditsGranted: 2800,
      dailyExpenses: 370,
      netCashToDeliver: 12000,
      actualCash: 11950,
      discrepancy: -50,
    },
    createdAt: '2026-10-17T16:00:00.000Z',
  }
  const desk = {
    especes: 12000,
    cheques: 4200,
    credits: 2800,
    depenses: 370,
    recette: 11900, // mismatch
    difference: -100, // mismatch
    directSalesTotal: 18000,
    actualCash: 11950,
  }
  const result = evaluateFinancialComparison(snap, desk)
  assert.equal(result.hasMismatch, true)
  assert.equal(result.status, 'INCOMPLETE')
  assert.equal(result.color, 'red')
})

test('desktop-cloture: canFinalizeDeskCloture blocks on existing closure (blue)', () => {
  const r = canFinalizeDeskCloture({ hasExistingClosure: true, hasIncomplete: false, incompleteCount: 0 })
  assert.equal(r.allowed, false)
  assert.equal(r.requiresOverride, true)
  assert.match(r.reason || '', /CLÔTURÉE/)
})

test('desktop-cloture: canFinalizeDeskCloture blocks on incomplete without override', () => {
  const r = canFinalizeDeskCloture({ hasExistingClosure: false, hasIncomplete: true, incompleteCount: 2 })
  assert.equal(r.allowed, false)
  assert.equal(r.requiresOverride, true)
})

test('desktop-cloture: canFinalizeDeskCloture allows override with written reason', () => {
  const r = canFinalizeDeskCloture({
    hasExistingClosure: false,
    hasIncomplete: true,
    incompleteCount: 2,
    overrideReason: 'Justification administrative',
  })
  assert.equal(r.allowed, true)
  assert.equal(r.requiresOverride, true)
})

test('desktop-cloture: canFinalizeDeskCloture allows when clean', () => {
  const r = canFinalizeDeskCloture({ hasExistingClosure: false, hasIncomplete: false, incompleteCount: 0 })
  assert.equal(r.allowed, true)
  assert.equal(r.requiresOverride, false)
})

import { readFileSync } from 'node:fs'

test('desktop-cloture: page.tsx imports and uses staged audit components & utils', () => {
  const src = readFileSync('app/admin/comptabilite/cloture/page.tsx', 'utf8')
  assert.match(src, /ClotureStagedAuditBar/)
  assert.match(src, /ClotureClientQuickValidateModal/)
  assert.match(src, /ClotureAuditLogPanel/)
  assert.match(src, /cloture-audit-utils/)
})
