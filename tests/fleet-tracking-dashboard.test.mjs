import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import {
  NADOR_DEPOT_COORDS,
  DEFAULT_GEOFENCE_RADIUS_M,
  haversineDistanceMeters,
  evaluateGeofence,
  computeDailyTrackStats,
  computeSectorCoverage,
} from '../lib/fleet/fleet-tracking-engine.ts'

const DESKTOP_ROOT = path.resolve(import.meta.dirname, '..')

test('Fleet Tracking: Engine route stats & geofence calculations', () => {
  const { meters, km } = haversineDistanceMeters(
    NADOR_DEPOT_COORDS.lat,
    NADOR_DEPOT_COORDS.lng,
    NADOR_DEPOT_COORDS.lat + 0.001,
    NADOR_DEPOT_COORDS.lng,
  )
  assert.ok(meters > 90 && meters < 130)
  assert.ok(km > 0.09 && km < 0.13)

  const inside = evaluateGeofence(
    NADOR_DEPOT_COORDS.lat,
    NADOR_DEPOT_COORDS.lng,
    NADOR_DEPOT_COORDS.lat + 0.001,
    NADOR_DEPOT_COORDS.lng,
    DEFAULT_GEOFENCE_RADIUS_M,
  )
  assert.equal(inside.status, 'INSIDE')

  const outside = evaluateGeofence(
    NADOR_DEPOT_COORDS.lat,
    NADOR_DEPOT_COORDS.lng,
    NADOR_DEPOT_COORDS.lat + 0.01,
    NADOR_DEPOT_COORDS.lng,
    DEFAULT_GEOFENCE_RADIUS_M,
  )
  assert.equal(outside.status, 'OUTSIDE')

  const stats = computeDailyTrackStats([
    { latitude: NADOR_DEPOT_COORDS.lat, longitude: NADOR_DEPOT_COORDS.lng, recorded_at: '2026-12-25T08:00:00Z' },
    { latitude: NADOR_DEPOT_COORDS.lat + 0.005, longitude: NADOR_DEPOT_COORDS.lng, recorded_at: '2026-12-25T08:30:00Z' },
    { latitude: NADOR_DEPOT_COORDS.lat + 0.005, longitude: NADOR_DEPOT_COORDS.lng, recorded_at: '2026-12-25T08:35:00Z' },
  ])
  assert.ok(stats.totalDistanceKm > 0.4)
  assert.equal(stats.numStops, 1)
  assert.equal(stats.geofenceCrossings, 1)
  assert.equal(stats.firstPing, '2026-12-25T08:00:00.000Z')
  assert.equal(stats.lastPing, '2026-12-25T08:35:00.000Z')
})

test('Fleet Tracking: Sector coverage & empty sector detection', () => {
  const coverage = computeSectorCoverage(
    [
      { code: 'C1', name: 'Client 1', sector: 'NADOR-CENTRE' },
      { code: 'C2', name: 'Client 2', sector: 'NADOR-CENTRE' },
      { code: 'C3', name: 'Client 3', sector: 'SELOUANE' },
    ],
    new Set(['C1']),
  )
  assert.equal(coverage.totalSectors, 2)
  assert.equal(coverage.coveredSectors, 1)
  assert.deepEqual(coverage.emptySectors, ['SELOUANE'])
  assert.equal(coverage.sectorCoverage['NADOR-CENTRE'].percentage, 50)
  assert.equal(coverage.sectorCoverage['SELOUANE'].percentage, 0)
})

test('Fleet Dashboard: API routes & Traccar fail-open contracts', () => {
  const vehiclesRoute = fs.readFileSync(
    path.join(DESKTOP_ROOT, 'app', 'api', 'admin', 'fleet', 'vehicles', 'route.ts'),
    'utf8',
  )
  assert.match(vehiclesRoute, /export async function GET/)
  assert.match(vehiclesRoute, /export async function POST/)
  assert.match(vehiclesRoute, /export async function PATCH/)
  assert.match(vehiclesRoute, /export async function DELETE/)
  assert.match(vehiclesRoute, /fleet_vehicles/)
  assert.match(vehiclesRoute, /traccar_device_id/)

  const trackingRoute = fs.readFileSync(
    path.join(DESKTOP_ROOT, 'app', 'api', 'admin', 'fleet', 'tracking', 'route.ts'),
    'utf8',
  )
  assert.match(trackingRoute, /export async function GET/)
  assert.match(trackingRoute, /vehicle_gps_pings/)
  assert.match(trackingRoute, /TRACCAR_SERVER_URL/)
  assert.match(trackingRoute, /TRACCAR_API_TOKEN/)
  assert.match(trackingRoute, /status:\s*"disabled"/)
})

test('Fleet Dashboard: Route /admin/fleet registered in permissions tree, menu, roles & palette', () => {
  const tree = fs.readFileSync(path.join(DESKTOP_ROOT, 'lib', 'menu-permissions-tree.ts'), 'utf8')
  assert.match(tree, /id:\s*'pos-fleet-dashboard'/)
  assert.match(tree, /\/admin\/fleet/)

  const menus = fs.readFileSync(path.join(DESKTOP_ROOT, 'lib', 'admin', 'desktop-shell-menus.ts'), 'utf8')
  assert.match(menus, /id:\s*'pos-fleet-dashboard'/)
  assert.match(menus, /href:\s*'\/admin\/fleet'/)

  const roles = fs.readFileSync(path.join(DESKTOP_ROOT, 'lib', 'salges-roles-engine.ts'), 'utf8')
  assert.match(roles, /pos-fleet-dashboard/)

  const palette = fs.readFileSync(path.join(DESKTOP_ROOT, 'components', 'admin', 'CommandPalette.tsx'), 'utf8')
  assert.match(palette, /href:\s*'\/admin\/fleet'/)
})
