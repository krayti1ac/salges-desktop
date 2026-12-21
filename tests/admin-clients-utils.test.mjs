import test from 'node:test'
import assert from 'node:assert/strict'

import {
  buildAccessStatsMap,
  buildClientExportRows,
  computeClientVisitStatsPure,
  computeClientsKpiSummary,
  computeMatchingClosedInSearchCount,
  computeMatchingOtherAgenciesCount,
  computeShopStatusCounts,
  EMPTY_CLIENT_COLUMN_FILTERS,
  filterAndSortClients,
  generateClientGpsShareMessage,
  isClientClosed,
  isClientInAgency,
  parseGpsClientSide,
} from '../lib/clients/admin-clients-utils.ts'

function makeClient(overrides = {}) {
  return {
    id: 'c-1',
    code: '1001',
    qrCode: 'QR1001',
    nom: 'EPICERIE AL AMAL',
    prixType: '1',
    tel: '0661000001',
    adresse: 'Nador Centre',
    ifCode: 'IF01',
    secteur: 'FAT Nador Jadid',
    commerciale: '105:SAID KENCHOUR',
    cin: 'S12345',
    ice: '001122334455667',
    fridge_number: 'UGUR123',
    email: 'amal@test.ma',
    plafond: 5000,
    soldePoint: 20,
    clientComptant: false,
    clientPlafonner: true,
    clientDefaultPOS: false,
    echeanceJours: 15,
    desactRestrictionsGPS: false,
    dateCreation: '01/10/2026',
    selected: false,
    soldeActuel: 2500,
    agence: '105:SAID KENCHOUR',
    latitude: 35.1687,
    longitude: -2.9335,
    statutMagasin: 'ACTIF',
    active: true,
    ...overrides,
  }
}

test('admin-clients-utils: isClientClosed and shop status counts handle active & closed clients', () => {
  const active = makeClient({ id: '1', code: '101', statutMagasin: 'ACTIF', active: true })
  const closedFlag = makeClient({ id: '2', code: '102', statutMagasin: 'FERME', active: false })
  const closedInactive = makeClient({ id: '3', code: '103', active: false })

  assert.equal(isClientClosed(active), false)
  assert.equal(isClientClosed(closedFlag), true)
  assert.equal(isClientClosed(closedInactive), true)
  assert.deepEqual(computeShopStatusCounts([active, closedFlag, closedInactive]), {
    actif: 1,
    ferme: 2,
    total: 3,
  })
})

test('admin-clients-utils: isClientInAgency matches exact, code prefix, and commercial fallback', () => {
  const c1 = makeClient({ agence: '105:SAID KENCHOUR' })
  const c2 = makeClient({ agence: '256:AGHDOUM MOHAMED AMINE' })
  const c3 = makeClient({ agence: '', vendeur: '', commerciale: '027:ABDELAILAH BOUKATCHA' })

  assert.equal(isClientInAgency(c1, '(Toutes les agences)'), true)
  assert.equal(isClientInAgency(c1, '105:SAID KENCHOUR'), true)
  assert.equal(isClientInAgency(c1, '105:OTHER LABEL'), true) // prefix match on 105:
  assert.equal(isClientInAgency(c2, '105:SAID KENCHOUR'), false)
  assert.equal(isClientInAgency(c3, '027:ABDELAILAH BOUKATCHA'), true)
})

test('admin-clients-utils: parseGpsClientSide extracts coordinates from Google Maps, OSM, Waze, DMS, and raw text', () => {
  assert.deepEqual(
    parseGpsClientSide('https://www.google.com/maps/@35.16870,-2.93350,17z'),
    { lat: 35.1687, lng: -2.9335, source: 'Google Maps (@lat,lng)' }
  )
  assert.deepEqual(
    parseGpsClientSide('https://maps.google.com/?q=35.0741,-2.9467'),
    { lat: 35.0741, lng: -2.9467, source: 'Lien Google Maps / WhatsApp' }
  )
  assert.deepEqual(
    parseGpsClientSide('https://maps.google.com/data=!3d35.0112!4d-3.0182'),
    { lat: 35.0112, lng: -3.0182, source: 'Google Maps Embed' }
  )
  assert.deepEqual(
    parseGpsClientSide('https://www.openstreetmap.org/?mlat=35.1742&mlon=-2.9284'),
    { lat: 35.1742, lng: -2.9284, source: 'OpenStreetMap' }
  )
  assert.deepEqual(
    parseGpsClientSide('https://waze.com/ul?lat=34.9721&lon=-3.1523'),
    { lat: 34.9721, lng: -3.1523, source: 'Waze' }
  )
  const dms = parseGpsClientSide(`35°10'07.3"N 2°56'00.6"W`)
  assert.ok(dms && Math.abs(dms.lat - 35.168694) < 0.001 && Math.abs(dms.lng - -2.9335) < 0.001)
  assert.deepEqual(parseGpsClientSide('Position: 35.1687, -2.9335'), {
    lat: 35.1687,
    lng: -2.9335,
    source: 'Coordonnées GPS Brutes',
  })
  assert.equal(parseGpsClientSide('no coords here'), null)
})

test('admin-clients-utils: filterAndSortClients, cross-agency counts, KPIs, and export rows', () => {
  const statsMap = buildAccessStatsMap([
    { Code: '1001', Nom: 'EPICERIE AL AMAL', DernierVisite: '2026-10-20', lundi: true, mercredi: true, Samedi: true },
  ])
  const getVisitStats = (c) => computeClientVisitStatsPure(c, statsMap, false)

  const list = [
    makeClient({ id: '1', code: '200', nom: 'ZINA MARKET', soldeActuel: 6500, plafond: 5000, agence: '105:SAID KENCHOUR' }),
    makeClient({ id: '2', code: '1001', nom: 'EPICERIE AL AMAL', soldeActuel: 1200, plafond: 5000, agence: '105:SAID KENCHOUR' }),
    makeClient({ id: '3', code: '300', nom: 'CLOSED SHOP', statutMagasin: 'FERME', active: false, agence: '105:SAID KENCHOUR' }),
    makeClient({ id: '4', code: '400', nom: 'OTHER AGENCE AMAL', agence: '256:AGHDOUM MOHAMED AMINE', latitude: undefined, longitude: undefined }),
  ]

  // Active clients in agency 105 sorted numerically by code asc
  const filtered = filterAndSortClients(list, {
    shopStatusFilter: 'ACTIF',
    selectedAgence: '105:SAID KENCHOUR',
    searchQuery: '',
    searchSecteur: '',
    searchVendeur: '',
    mdfFilter: 'all',
    columnFilters: EMPTY_CLIENT_COLUMN_FILTERS,
    sortState: { columnId: 'code', direction: 'asc' },
    getVisitStats,
  })
  assert.deepEqual(
    filtered.map((c) => c.code),
    ['200', '1001']
  )

  // Search closed in active view + search in other agencies
  assert.equal(computeMatchingClosedInSearchCount(list.slice(0, 3), 'ACTIF', 'closed'), 1)
  assert.equal(computeMatchingOtherAgenciesCount(list, '105:SAID KENCHOUR', 'amal', null), 1)

  // KPI summary
  const kpi = computeClientsKpiSummary(list)
  assert.equal(kpi.total, 4)
  assert.equal(kpi.actifs, 3)
  assert.equal(kpi.fermes, 1)
  assert.equal(kpi.overLimitCount, 1)
  assert.equal(kpi.withGpsCount, 3)

  // Export rows & GPS share message
  const exportRows = buildClientExportRows([list[1]], getVisitStats)
  assert.equal(exportRows[0].Code, '1001')
  assert.equal(exportRows[0].FrequenceHebdo, 3)
  assert.equal(exportRows[0].DernierVisite, '20/10/2026')
  const msg = generateClientGpsShareMessage({
    nom: 'EPICERIE AL AMAL',
    code: '1001',
    lat: 35.1687,
    lng: -2.9335,
  })
  assert.ok(msg.includes('https://www.google.com/maps?q=35.1687,-2.9335'))
})
