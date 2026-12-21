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
  buildCompleteClientsTrackingAndScoring,
  getMdfVendeurBreakdown,
  getClientsFrequaMatrix,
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

test('control-ventes: decoupled engine computes scoring, EVR/UGUR breakdown, and frequency matrix from passed archive', () => {
  const sampleArchive = {
    clients: [
      {
        Code: '1445',
        Nom: 'SUPERETTE MED V',
        Vendeur: '105:SAID KENCHOUR',
        secteur: 'ART.N',
        lundi: true,
        mercredi: true,
        Samedi: true,
        DernierVisite: '2026-10-20',
      },
      {
        Code: '1446',
        Nom: 'EPICERIE RIAD',
        Vendeur: '105:SAID KENCHOUR',
        secteur: 'SLW.C',
        mardi: true,
        jeudi: true,
      },
    ],
    frigos: [
      { CodeClient: '1445', code: 'EVR12001501072', frigo: '111504822', TYPE: '2P', Etat: 'bon' },
      { CodeClient: '1446', code: 'UGU2026001', frigo: '998877', TYPE: '1P', Etat: 'non rendu' },
    ],
    actions: [
      {
        ID: 10,
        REFCLIENTS: '1445',
        DATEACTION: '2026-10-15',
        OBSFRIGO: 'THERMOSTAT',
        Localisation: 'https://maps.google.com/?q=35.1741,-2.9287',
        Traité: true,
        PBFRIGO: true,
      },
    ],
    vendeurs: [{ vendeur: '105:SAID KENCHOUR', TelVendeur: '0667650935' }],
  }

  const profile = buildCompleteClientsTrackingAndScoring({ code: '1445' }, sampleArchive)
  assert.equal(profile.modeleMdf, 'EVR 2016 (1ère gén)')
  assert.equal(profile.contratStatus, 'CONTRAT_RENDU')
  assert.equal(profile.Frequance, 3)
  assert.equal(profile.latitude, 35.1741)
  assert.equal(profile.longitude, -2.9287)
  assert.equal(profile.actionsHistory.length, 1)

  const breakdown = getMdfVendeurBreakdown(undefined, sampleArchive)
  assert.equal(breakdown.length, 1)
  assert.equal(breakdown[0].totalFrigos, 2)
  assert.equal(breakdown[0].evr2016, 1)
  assert.equal(breakdown[0].ugur2026, 1)
  assert.equal(breakdown[0].tauxConformite, 50)

  const frequa = getClientsFrequaMatrix(undefined, sampleArchive)
  assert.equal(frequa.length, 1)
  assert.equal(frequa[0].f3, 1)
  assert.equal(frequa[0].f2, 1)
  assert.equal(frequa[0].tauxCouvertureHebdo, 5)
})
