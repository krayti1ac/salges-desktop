import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import {
  STALE_HEARTBEAT_CRITICAL_MS,
  classifySyncHealthRow,
  compareSemverVersions,
  computeSyncHealthSummary,
  resolveLatestPosVersionFromRows,
} from '../lib/sync-health-engine.ts'
import { resolveScreenCrudFromMenuTree } from '../lib/menu-permissions-tree.ts'
import { getDefaultSalgesRoles } from '../lib/salges-roles-engine.ts'

const rootDir = path.resolve(import.meta.dirname, '..')

test('sync-health: classifies healthy, warning, critical, and outdated statuses accurately', () => {
  const nowMs = Date.parse('2026-12-20T18:00:00.000Z')
  const latestVersion = '3.0.452'

  const base = {
    seller_code: '105',
    seller_name: 'SAID KENCHOUR',
    agency_code: 'NADOR',
    app_version: '3.0.452',
    pending_sales_count: 0,
    syncing_sales_count: 0,
    failed_sales_count: 0,
    last_sync_at: '2026-12-20T17:50:00.000Z',
    last_heartbeat_at: '2026-12-20T17:55:00.000Z',
    last_error: null,
    is_online: true,
    device_info: 'Android PDA',
    updated_at: '2026-12-20T17:55:00.000Z',
  }

  // 1. Healthy
  const healthy = classifySyncHealthRow(base, { latestVersion, nowMs })
  assert.equal(healthy.status, 'healthy')
  assert.equal(healthy.isActiveToday, true)
  assert.equal(healthy.isOutdated, false)
  assert.equal(healthy.isStale, false)

  // 2. Warning (pending offline invoices)
  const warningPending = classifySyncHealthRow(
    { ...base, seller_code: '027', pending_sales_count: 3 },
    { latestVersion, nowMs }
  )
  assert.equal(warningPending.status, 'warning')
  assert.equal(warningPending.hasPending, true)

  // 3. Critical (failed sales > 0)
  const criticalFailed = classifySyncHealthRow(
    { ...base, seller_code: '235', failed_sales_count: 2, last_error: 'HTTP 401' },
    { latestVersion, nowMs }
  )
  assert.equal(criticalFailed.status, 'critical')
  assert.equal(criticalFailed.hasFailed, true)

  // 4. Critical (disconnected > 4 hours)
  const staleHeartbeatIso = new Date(nowMs - STALE_HEARTBEAT_CRITICAL_MS - 60_000).toISOString()
  const criticalStale = classifySyncHealthRow(
    { ...base, seller_code: '301', last_heartbeat_at: staleHeartbeatIso },
    { latestVersion, nowMs }
  )
  assert.equal(criticalStale.status, 'critical')
  assert.equal(criticalStale.isStale, true)

  // 5. Outdated (older version, otherwise healthy)
  const outdated = classifySyncHealthRow(
    { ...base, seller_code: '402', app_version: '3.0.440' },
    { latestVersion, nowMs }
  )
  assert.equal(outdated.status, 'outdated')
  assert.equal(outdated.isOutdated, true)

  // KPI aggregation
  const summary = computeSyncHealthSummary([
    healthy,
    warningPending,
    criticalFailed,
    criticalStale,
    outdated,
  ])
  assert.equal(summary.totalDevices, 5)
  assert.equal(summary.totalPendingSales, 3)
  assert.equal(summary.totalFailedSales, 2)
  assert.equal(summary.outdatedDevicesCount, 1)
  assert.equal(summary.criticalDevicesCount, 2)
  assert.equal(summary.warningDevicesCount, 1)
  assert.equal(summary.healthyDevicesCount, 1)
  assert.equal(summary.activeTodayCount, 5)
})

test('sync-health: semver comparison and latest version resolution work reliably', () => {
  assert.equal(compareSemverVersions('3.0.451', '3.0.452'), -1)
  assert.equal(compareSemverVersions('3.0.452', '3.0.452'), 0)
  assert.equal(compareSemverVersions('3.1.0', '3.0.999'), 1)
  assert.equal(
    resolveLatestPosVersionFromRows([
      { app_version: '3.0.440' },
      { app_version: '3.0.452' },
      { app_version: '3.0.448' },
    ]),
    '3.0.452'
  )
})

test('sync-health: RBAC grants admin, superviseur, and comptable while restricting magasinier', () => {
  const roles = getDefaultSalgesRoles()
  const byId = new Map(roles.map((r) => [r.id, r]))

  assert.equal(
    resolveScreenCrudFromMenuTree(byId.get('admin').menuTree, '/admin/sync-health', '', 'admin').canView,
    true
  )
  assert.equal(
    resolveScreenCrudFromMenuTree(byId.get('superviseur').menuTree, '/admin/sync-health', '', 'sup01').canView,
    true
  )
  assert.equal(
    resolveScreenCrudFromMenuTree(byId.get('comptable').menuTree, '/admin/sync-health', '', 'compta01').canView,
    true
  )
  assert.equal(
    resolveScreenCrudFromMenuTree(byId.get('magasinier').menuTree, '/admin/sync-health', '', 'mag01').canView,
    false
  )
})

test('sync-health: Desktop shell, CommandPalette, header meta, API, and UI page are wired', () => {
  const shellSrc = [
    fs.readFileSync(path.join(rootDir, 'components', 'admin', 'SalgesDesktopShell.tsx'), 'utf8'),
    fs.readFileSync(path.join(rootDir, 'lib', 'admin', 'desktop-shell-menus.ts'), 'utf8'),
  ].join('\n')
  assert.match(shellSrc, /id:\s*'pos-sync-health'/)
  assert.match(shellSrc, /href:\s*'\/admin\/sync-health'/)

  const paletteSrc = fs.readFileSync(
    path.join(rootDir, 'components', 'admin', 'CommandPalette.tsx'),
    'utf8'
  )
  assert.match(paletteSrc, /href:\s*'\/admin\/sync-health'/)

  const tplSrc = fs.readFileSync(path.join(rootDir, 'lib', 'salges-ui-template.ts'), 'utf8')
  assert.match(tplSrc, /\/admin\/sync-health/)

  const apiSrc = fs.readFileSync(
    path.join(rootDir, 'app', 'api', 'sync-health', 'route.ts'),
    'utf8'
  )
  assert.match(apiSrc, /pos_sync_health/)
  assert.match(apiSrc, /shared-sync-health\.json/)

  const pageSrc = fs.readFileSync(
    path.join(rootDir, 'app', 'admin', 'sync-health', 'page.tsx'),
    'utf8'
  )
  assert.match(pageSrc, /\/api\/sync-health/)
  assert.match(pageSrc, /triggerTelegramSmartAlert/)
  assert.match(pageSrc, /\/admin\/comptabilite\/cloture/)
})
