import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  decomposeStockEnCaissesEtQte,
  recomposeStockDepuisCaissesEtQte,
} from '@/lib/msAccessFrigoEngine.ts'
import {
  joursOuvrablesMoisSansVendredi,
  calculateDistanceKm,
  parseCoordinatesFromUrl,
  SALGES_DEPOT_REF,
} from '@/lib/msAccessControlVentesEngine.ts'

test('frigo: decomposeStockEnCaissesEtQte splits stock into caisses + qte', () => {
  const d = decomposeStockEnCaissesEtQte(966, 6)
  assert.equal(d.stockAct, 966)
  assert.equal(d.uniteEmballage, 6)
  assert.equal(d.uniteF, 161)
  assert.equal(d.qteF, 0)
  assert.equal(d.formattedCaissesQte, '161 C')
})

test('frigo: recomposeStockDepuisCaissesEtQte rounds back', () => {
  assert.equal(recomposeStockDepuisCaissesEtQte(4, 4, 24), 100)
  assert.equal(recomposeStockDepuisCaissesEtQte(161, 0, 6), 966)
})

test('control-ventes: joursOuvrablesMoisSansVendredi excludes Fridays', () => {
  assert.equal(joursOuvrablesMoisSansVendredi('2026-09-01'), 26)
  assert.equal(joursOuvrablesMoisSansVendredi('not-a-date'), 26)
})

test('control-ventes: calculateDistanceKm Haversine from Nador depot', () => {
  const zero = calculateDistanceKm(SALGES_DEPOT_REF.lat, SALGES_DEPOT_REF.lng, SALGES_DEPOT_REF.lat, SALGES_DEPOT_REF.lng)
  assert.equal(zero, 0)
  const near = calculateDistanceKm(SALGES_DEPOT_REF.lat, SALGES_DEPOT_REF.lng, 35.17, -2.95)
  assert.ok(near > 0 && near < 5)
  assert.equal(calculateDistanceKm(35.165578, -2.958782, 0, 0), 0)
})

test('control-ventes: parseCoordinatesFromUrl extracts lat/lng', () => {
  assert.deepEqual(parseCoordinatesFromUrl('https://maps.google.com/?query=35.165578,-2.958782'), { lat: 35.165578, lng: -2.958782 })
  assert.equal(parseCoordinatesFromUrl(''), null)
  assert.equal(parseCoordinatesFromUrl('not coordinates'), null)
})
