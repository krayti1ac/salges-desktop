import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

import {
  classifySellerActivity,
  getSellerColor,
  matchesAgencyFilter,
  matchClientsWithTracking,
  parseValidCoordinate,
} from "../lib/fleet/fleet-map-presenter.ts"

const DESKTOP_ROOT = path.resolve(import.meta.dirname, "..")

test("fleet-map-presenter: classifies ONLINE, IDLE, and OFFLINE seller activity", () => {
  const now = Date.parse("2026-12-25T12:00:00Z")
  assert.equal(classifySellerActivity("2026-12-25T11:52:00Z", now).status, "ONLINE")
  assert.equal(classifySellerActivity("2026-12-25T11:15:00Z", now).status, "IDLE")
  assert.equal(classifySellerActivity("2026-12-25T09:00:00Z", now).status, "OFFLINE")
  assert.equal(classifySellerActivity(null, now).status, "OFFLINE")
})

test("fleet-map-presenter: matches agency codes across code-only and full labels", () => {
  assert.equal(matchesAgencyFilter("027:ABDELAILAH BOUKATCHA", "027"), true)
  assert.equal(matchesAgencyFilter("027", "027:ABDELAILAH BOUKATCHA"), true)
  assert.equal(matchesAgencyFilter("105:SAID KENCHOUR", "027"), false)
  assert.equal(matchesAgencyFilter("105:SAID KENCHOUR", "ALL"), true)
})

test("fleet-map-presenter: validates GPS coordinates and rejects (0,0) / out-of-range", () => {
  assert.deepEqual(parseValidCoordinate("35.165", "-2.958"), { lat: 35.165, lng: -2.958 })
  assert.equal(parseValidCoordinate(0, 0), null)
  assert.equal(parseValidCoordinate(95, 10), null)
  assert.equal(parseValidCoordinate("abc", "-2.9"), null)
})

test("fleet-map-presenter: matches clients with visits (INSIDE, OUTSIDE, proximity, UNVISITED) and nearest seller", () => {
  const result = matchClientsWithTracking({
    rawClients: [
      {
        id: "1",
        code: "C100",
        nom: "Epicerie Atlas",
        secteur: "NADOR-CENTRE",
        vendeur: "105:SAID",
        tel: "0600000001",
        latitude: 35.1655,
        longitude: -2.9587,
      },
      {
        id: "2",
        code: "C200",
        nom: "Superette Rif",
        secteur: "NADOR-CENTRE",
        vendeur: "105:SAID",
        latitude: 35.1755,
        longitude: -2.9587,
      },
      {
        id: "3",
        code: "C300",
        nom: "Boulangerie Selouane",
        secteur: "SELOUANE",
        vendeur: "105:SAID",
        latitude: 35.09,
        longitude: -2.94,
      },
      {
        id: "4",
        code: "C400",
        nom: "Client Sans GPS",
        secteur: "SELOUANE",
        vendeur: "105:SAID",
      },
    ],
    pings: [
      {
        id: "p1",
        seller_code: "105",
        seller_name: "SAID",
        vehicle_id: null,
        agency_code: "105",
        event_type: "SALE",
        latitude: 35.1656,
        longitude: -2.9587,
        client_code: "C100",
        geofence_distance_m: 12,
        geofence_status: "INSIDE",
        source: "PDA",
        is_offline: false,
        recorded_at: "2026-12-25T10:00:00Z",
      },
      {
        id: "p2",
        seller_code: "105",
        seller_name: "SAID",
        vehicle_id: null,
        agency_code: "105",
        event_type: "VISIT",
        latitude: 35.1656,
        longitude: -2.9587,
        client_code: "C200",
        geofence_distance_m: 1100,
        geofence_status: "OUTSIDE",
        source: "PDA",
        is_offline: false,
        recorded_at: "2026-12-25T10:10:00Z",
      },
    ],
    latestPositions: {
      "105||none": {
        id: "p2",
        seller_code: "105",
        seller_name: "SAID",
        vehicle_id: null,
        agency_code: "105",
        event_type: "VISIT",
        latitude: 35.1656,
        longitude: -2.9587,
        geofence_distance_m: null,
        geofence_status: "UNKNOWN",
        source: "PDA",
        is_offline: false,
        recorded_at: "2026-12-25T10:10:00Z",
      },
    },
    geofenceRadiusM: 250,
  })

  assert.equal(result.summary.totalClients, 4)
  assert.equal(result.summary.geolocatedClients, 3)
  assert.equal(result.summary.missingGpsClients, 1)
  assert.equal(result.summary.visitedInsideCount, 1)
  assert.equal(result.summary.visitedOutsideCount, 1)
  assert.equal(result.summary.unvisitedCount, 1)
  assert.equal(result.summary.coverageRatePct, 67)
  assert.equal(result.summary.geofenceCompliancePct, 50)
  assert.deepEqual(result.sectors, ["NADOR-CENTRE", "SELOUANE"])

  const c100 = result.clients.find((c) => c.code === "C100")
  const c200 = result.clients.find((c) => c.code === "C200")
  const c300 = result.clients.find((c) => c.code === "C300")
  assert.equal(c100?.status, "VISITED_INSIDE")
  assert.equal(c200?.status, "VISITED_OUTSIDE")
  assert.equal(c300?.status, "UNVISITED")
  assert.equal(c300?.nearestSellerCode, "105")
  assert.ok((c300?.nearestSellerDistanceM ?? 0) > 5000)

  assert.match(getSellerColor("105"), /^#/)
})

test("LiveReplayMap: fixes Leaflet fitBounds bug and uses non-reloading postMessage updates with client pins", () => {
  const src = fs.readFileSync(
    path.join(DESKTOP_ROOT, "components", "admin", "fleet", "LiveReplayMap.tsx"),
    "utf8"
  )
  assert.doesNotMatch(src, /bounds\.fitBounds/)
  assert.match(src, /map\.fitBounds/)
  assert.match(src, /fleet-map-ready/)
  assert.match(src, /fleet-update/)
  assert.match(src, /google_hybrid/)
  assert.match(src, /VISITED_INSIDE/)
  assert.match(src, /VISITED_OUTSIDE/)
  assert.match(src, /UNVISITED/)
})
