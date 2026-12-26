import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import {
  FLEET_DOCUMENT_DEFINITIONS,
  buildFleetDocumentsTelegramPayload,
  classifyDocumentExpiry,
  evaluateFleetDocuments,
  exportFleetDocumentsToCsv,
} from '../lib/fleet/fleet-documents-engine.ts'

const desktopRoot = path.resolve(import.meta.dirname, '..')
const posRoot = path.resolve(desktopRoot, '..')

test('classifyDocumentExpiry: handles all 5 statuses and UTC boundary edges (0, 15, 16, 30, 31)', () => {
  const today = '2026-06-01'

  // MISSING
  assert.deepEqual(classifyDocumentExpiry(null, today), {
    status: 'MISSING',
    daysRemaining: null,
    expiryDate: null,
  })
  assert.deepEqual(classifyDocumentExpiry('', today), {
    status: 'MISSING',
    daysRemaining: null,
    expiryDate: null,
  })
  assert.deepEqual(classifyDocumentExpiry('not-a-date', today), {
    status: 'MISSING',
    daysRemaining: null,
    expiryDate: null,
  })

  // EXPIRED: daysRemaining <= 0 (including 0 and negative)
  const expPast = classifyDocumentExpiry('2026-05-27', today)
  assert.equal(expPast.status, 'EXPIRED')
  assert.equal(expPast.daysRemaining, -5)

  const expZero = classifyDocumentExpiry('2026-06-01', today)
  assert.equal(expZero.status, 'EXPIRED')
  assert.equal(expZero.daysRemaining, 0)

  // CRITICAL: 1 <= daysRemaining <= 15
  const crit1 = classifyDocumentExpiry('2026-06-02', today)
  assert.equal(crit1.status, 'CRITICAL')
  assert.equal(crit1.daysRemaining, 1)

  const crit15 = classifyDocumentExpiry('2026-06-16', today)
  assert.equal(crit15.status, 'CRITICAL')
  assert.equal(crit15.daysRemaining, 15)

  // WARNING: 16 <= daysRemaining <= 30
  const warn16 = classifyDocumentExpiry('2026-06-17', today)
  assert.equal(warn16.status, 'WARNING')
  assert.equal(warn16.daysRemaining, 16)

  const warn30 = classifyDocumentExpiry('2026-07-01', today)
  assert.equal(warn30.status, 'WARNING')
  assert.equal(warn30.daysRemaining, 30)

  // OK: daysRemaining > 30
  const ok31 = classifyDocumentExpiry('2026-07-02', today)
  assert.equal(ok31.status, 'OK')
  assert.equal(ok31.daysRemaining, 31)
})

test('evaluateFleetDocuments: computes counts, sorts alerts by severity & daysRemaining, and resolves vehicleWorstStatus', () => {
  const today = '2026-06-01'
  const vehicles = [
    {
      id: 'v1',
      matricule: '1001-A-48',
      label: 'Camion Nador 1',
      vehicle_type: 'CAMION_FRIGO',
      agency_code: 'NADOR',
      assurance_expiry_date: '2026-05-20', // EXPIRED (-12)
      visite_technique_expiry_date: '2026-06-10', // CRITICAL (+9)
      vignette_expiry_date: '2026-06-25', // WARNING (+24)
      agrement_frigo_expiry_date: '2026-09-01', // OK (+92)
      vidange_next_date: null, // MISSING
      documents_notes: 'Assurance à renouveler',
    },
    {
      id: 'v2',
      matricule: '2002-B-48',
      label: 'Fourgon Selouane',
      vehicle_type: 'FOURGON',
      agency_code: 'NADOR',
      assurance_expiry_date: '2026-06-05', // CRITICAL (+4)
      visite_technique_expiry_date: '2026-10-01', // OK
      vignette_expiry_date: '2026-10-01', // OK
      agrement_frigo_expiry_date: null, // MISSING
      vidange_next_date: '2026-08-15', // OK
    },
    {
      id: 'v3',
      matricule: '3003-C-48',
      label: 'Camion Neuf',
      vehicle_type: 'CAMION_FRIGO',
      assurance_expiry_date: null,
      visite_technique_expiry_date: null,
      vignette_expiry_date: null,
      agrement_frigo_expiry_date: null,
      vidange_next_date: null,
    },
  ]

  assert.equal(FLEET_DOCUMENT_DEFINITIONS.length, 5)

  const summary = evaluateFleetDocuments(vehicles, today)
  assert.equal(summary.totalVehicles, 3)
  assert.equal(summary.expiredCount, 1)
  assert.equal(summary.criticalCount, 2)
  assert.equal(summary.warningCount, 1)
  assert.equal(summary.okCount, 4)
  assert.equal(summary.missingCount, 7)

  // Worst status per vehicle
  assert.equal(summary.vehicleWorstStatus.v1, 'EXPIRED')
  assert.equal(summary.vehicleWorstStatus.v2, 'CRITICAL')
  assert.equal(summary.vehicleWorstStatus.v3, 'MISSING')

  // Alerts sorted: EXPIRED (-12) -> CRITICAL (+4) -> CRITICAL (+9) -> WARNING (+24)
  assert.deepEqual(
    summary.alerts.map((a) => `${a.matricule}:${a.documentType}:${a.status}:${a.daysRemaining}`),
    [
      '1001-A-48:ASSURANCE:EXPIRED:-12',
      '2002-B-48:ASSURANCE:CRITICAL:4',
      '1001-A-48:VISITE_TECHNIQUE:CRITICAL:9',
      '1001-A-48:VIGNETTE:WARNING:24',
    ]
  )

  // Telegram payload includes EXPIRED & CRITICAL only (3 urgent), severity critical
  const tg = buildFleetDocumentsTelegramPayload(summary)
  assert.equal(tg.type, 'FLEET_DOCUMENTS')
  assert.equal(tg.severity, 'critical')
  assert.equal(tg.urgentCount, 3)
  assert.match(tg.title, /1 expiré\(s\), 2 critique\(s\)/)
  assert.match(tg.message, /1001-A-48/)
  assert.match(tg.message, /2002-B-48/)
  assert.doesNotMatch(tg.message, /Vignette/) // WARNING is not in urgent Telegram block

  // CSV export starts with UTF-8 BOM and contains vehicle rows & notes
  const csv = exportFleetDocumentsToCsv(vehicles, today)
  assert.equal(csv.charCodeAt(0), 0xfeff)
  assert.match(csv, /Matricule;Véhicule;Type;Agence;Statut Global/)
  assert.match(csv, /1001-A-48;Camion Nador 1;CAMION_FRIGO;NADOR;EXPIRED;2026-05-20;EXPIRE \(-12j\)/)
  assert.match(csv, /Assurance à renouveler/)
})

test('buildFleetDocumentsTelegramPayload: returns info payload when no expired or critical documents exist', () => {
  const summary = evaluateFleetDocuments(
    [
      {
        id: 'v-ok',
        matricule: '9999-Z-48',
        label: 'Camion Conforme',
        assurance_expiry_date: '2026-12-31',
        visite_technique_expiry_date: '2026-12-31',
        vignette_expiry_date: '2026-12-31',
        agrement_frigo_expiry_date: '2026-12-31',
        vidange_next_date: '2026-12-31',
      },
    ],
    '2026-06-01'
  )
  const tg = buildFleetDocumentsTelegramPayload(summary)
  assert.equal(tg.severity, 'info')
  assert.equal(tg.urgentCount, 0)
  assert.match(tg.title, /conformes/i)
})

test('contract: /admin/fleet integration, fail-open API handling, and identical SQL migration across desktop and pos', () => {
  const desktopMig = path.join(
    desktopRoot,
    'supabase',
    'migrations',
    '20261227_fleet_vehicle_documents.sql'
  )
  const posMig = path.join(
    posRoot,
    'supabase',
    'migrations',
    '20261227_fleet_vehicle_documents.sql'
  )

  assert.equal(fs.existsSync(desktopMig), true, 'Desktop SQL migration must exist')
  assert.equal(fs.existsSync(posMig), true, 'POS SQL migration must exist')

  const desktopSql = fs.readFileSync(desktopMig, 'utf8')
  const posSql = fs.readFileSync(posMig, 'utf8')
  assert.equal(desktopSql, posSql, 'SQL migration must be byte-for-byte identical in both repos')
  assert.doesNotMatch(desktopSql, /\bDROP\b/i, 'Additive migration must never contain DROP')
  for (const col of [
    'assurance_expiry_date',
    'visite_technique_expiry_date',
    'vignette_expiry_date',
    'agrement_frigo_expiry_date',
    'vidange_next_date',
    'documents_notes',
  ]) {
    assert.match(desktopSql, new RegExp(col))
  }

  const routeSrc = fs.readFileSync(
    path.join(desktopRoot, 'app', 'api', 'admin', 'fleet', 'vehicles', 'route.ts'),
    'utf8'
  )
  assert.match(routeSrc, /assurance_expiry_date/)
  assert.match(routeSrc, /isMissingDocumentColumnError/)

  const managerSrc = fs.readFileSync(
    path.join(desktopRoot, 'components', 'admin', 'fleet', 'VehicleManager.tsx'),
    'utf8'
  )
  assert.match(managerSrc, /FleetDocumentsAlertsCard/)
  assert.match(managerSrc, /documents_notes/)

  const cardSrc = fs.readFileSync(
    path.join(desktopRoot, 'components', 'admin', 'fleet', 'FleetDocumentsAlertsCard.tsx'),
    'utf8'
  )
  assert.match(cardSrc, /React\.memo/)
  assert.match(cardSrc, /triggerTelegramSmartAlert/)
  assert.match(cardSrc, /exportFleetDocumentsToCsv/)

  const fleetPageSrc = fs.readFileSync(
    path.join(desktopRoot, 'app', 'admin', 'fleet', 'page.tsx'),
    'utf8'
  )
  assert.match(fleetPageSrc, /VehicleManager/)
})
