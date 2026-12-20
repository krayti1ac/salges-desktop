import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  generateLettrageCode,
  loadDanoneAccountingState,
} from '@/lib/danoneAccountingBridge.ts'
import { INITIAL_SUIVI_DANONE } from '@/lib/danone-suivi-data.ts'

test('danone: generateLettrageCode produces AA..BA', () => {
  assert.equal(generateLettrageCode(0), 'AA')
  assert.equal(generateLettrageCode(1), 'AB')
  assert.equal(generateLettrageCode(25), 'AZ')
  assert.equal(generateLettrageCode(26), 'BA')
})

test('danone: 85 invoices match 27 cheques, total 16,167,476.21 DH, closing balance 0.00', () => {
  assert.equal(INITIAL_SUIVI_DANONE.totalFacturesCount, 85)
  assert.equal(INITIAL_SUIVI_DANONE.paymentsCount, 27)
  assert.equal(INITIAL_SUIVI_DANONE.totalMontantFacture, 16167476.21)
  assert.equal(INITIAL_SUIVI_DANONE.soldeCloture, 0)
  assert.equal(INITIAL_SUIVI_DANONE.invoices.length, 85)
  assert.equal(INITIAL_SUIVI_DANONE.payments.length, 27)
  for (const inv of INITIAL_SUIVI_DANONE.invoices) {
    assert.ok(inv.refPaiement, `invoice ${inv.factureFormatee} has no payment ref`)
    assert.notEqual(inv.statut, 'Écart')
  }
  for (const p of INITIAL_SUIVI_DANONE.payments) {
    assert.ok(p.factures && p.factures.length > 0, `payment ${p.refPaiement} has no linked invoices`)
  }
})

test('danone: loadDanoneAccountingState reconciles to zero balance', () => {
  const s = loadDanoneAccountingState()
  assert.equal(s.totalDebitFactures, 16167476.21)
  assert.equal(s.totalCreditPaiements, 16167476.21)
  assert.equal(s.soldeActuel, 0)
  const unletteredPay = s.reglements.filter((r) => !r.lettre)
  assert.equal(unletteredPay.length, 0)
  const unletteredInv = s.factures.filter((f) => !f.lettre)
  assert.equal(unletteredInv.length, 0)
})
