import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_EMBALLAGE_PRICES,
  computeGroupValuationDH,
} from '@/lib/msAccessEmballageRetourEngine.ts'
import { computeR32DetailsArticle2 } from '@/lib/msAccessReceptionsEngine.ts'

test('emballage: default custody prices for the 7 slots (24,48,32,24,200,0,27)', () => {
  assert.equal(DEFAULT_EMBALLAGE_PRICES.c32, 24)   // slot 1 CASIER 24
  assert.equal(DEFAULT_EMBALLAGE_PRICES.ter, 48)   // slot 2 D40 HAUT
  assert.equal(DEFAULT_EMBALLAGE_PRICES.tHaut, 32) // slot 3 C.PLF / Tetra Haut
  assert.equal(DEFAULT_EMBALLAGE_PRICES.cPois, 24) // slot 4 Casier Tetra
  assert.equal(DEFAULT_EMBALLAGE_PRICES.pa, 200)   // slot 5 PALETTE EN BOIS
  assert.equal(DEFAULT_EMBALLAGE_PRICES.cLait, 27) // slot 7 C. A LAIT
})

test('emballage: computeGroupValuationDH sums custody value', () => {
  const v = computeGroupValuationDH(
    { c32: 1, ter: 1, cPois: 1, tHaut: 1, pa: 1, cLait: 1 },
    DEFAULT_EMBALLAGE_PRICES
  )
  assert.equal(v, 24 + 48 + 24 + 32 + 200 + 27)
})

test('receptions: tax brackets 0% / 14% / 20% route TVA correctly', () => {
  const base = { netQty: 100, QteTotal: 100, TauxRemise: 0, PrixUnitaireVente: 15 }
  const tva0 = computeR32DetailsArticle2({ ...base, Tva: 0, PrixUnitaireC: 10 })
  assert.equal(tva0.TVA0, 1000)
  assert.equal(tva0.TVA14, 0)
  assert.equal(tva0.TVA20, 0)
  assert.equal(tva0.PUNET, 10)

  const tva14 = computeR32DetailsArticle2({ ...base, Tva: 0.14, PrixUnitaireC: 11.4 })
  assert.equal(tva14.TVA14, 1000)
  assert.equal(tva14.TVA0, 0)
  assert.equal(tva14.TVA20, 0)
  assert.equal(tva14.PUNET, 10)

  const tva20 = computeR32DetailsArticle2({ ...base, Tva: 0.2, PrixUnitaireC: 12 })
  assert.equal(tva20.TVA20, 1000)
  assert.equal(tva20.TVA0, 0)
  assert.equal(tva20.TVA14, 0)
  assert.equal(tva20.PUNET, 10)
})
