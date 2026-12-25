import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import {
  DEFAULT_AUDIT_LOG_LIMIT,
  MAX_AUDIT_LOG_LIMIT,
  buildAuditLogCsv,
  computeAuditLogSummary,
  filterAuditEvents,
  formatAuditMetadata,
  normalizeAuditLogDateRange,
  parseAuditLogSearchParams,
} from '../lib/audit/field-audit-dashboard.ts'
import { FIELD_AUDIT_ACTION_TYPES } from '../lib/audit/field-audit-engine.ts'
import { resolveScreenCrudFromMenuTree } from '../lib/menu-permissions-tree.ts'
import { getDefaultSalgesRoles } from '../lib/salges-roles-engine.ts'

const rootDir = path.resolve(import.meta.dirname, '..')

const makeEvent = (overrides = {}) => ({
  id: 'evt-1',
  seller_code: '105',
  seller_name: 'SAID KENCHOUR',
  agency_code: 'NADOR',
  action_type: 'SALE_CREATED',
  severity: 'INFO',
  entity_type: 'sale',
  entity_id: '123',
  amount: 100.5,
  summary: 'Vente enregistrée',
  metadata: {},
  is_offline: false,
  occurred_at: '2026-12-20T10:00:00.000Z',
  synced_at: '2026-12-20T10:00:05.000Z',
  ...overrides,
})

const resolveSiblingPosRoot = () => {
  const candidates = [
    path.resolve(rootDir, '..'),
    path.resolve(rootDir, '..', 'SALGES_pos'),
  ]
  for (const dir of candidates) {
    if (
      dir !== rootDir &&
      fs.existsSync(path.join(dir, 'lib', 'fefo-engine.ts')) &&
      fs.existsSync(path.join(dir, 'lib', 'shared-paths.ts'))
    ) {
      return dir
    }
  }
  return null
}

test('field-audit: date range normalization handles date-only boundaries in UTC', () => {
  const normalized = normalizeAuditLogDateRange({
    dateFrom: '2026-12-20',
    dateTo: '2026-12-21',
  })
  assert.equal(normalized.dateFrom, '2026-12-20T00:00:00.000Z')
  assert.equal(normalized.dateTo, '2026-12-21T23:59:59.999Z')
})

test('field-audit: filterAuditEvents applies seller, agency, action, severity, search, date, and limit filters', () => {
  const events = [
    makeEvent({
      id: 'a',
      seller_code: '105',
      agency_code: 'NADOR',
      action_type: 'SALE_CREATED',
      severity: 'INFO',
      summary: 'Vente enregistrée',
      occurred_at: '2026-12-20T10:00:00.000Z',
    }),
    makeEvent({
      id: 'b',
      seller_code: '105',
      agency_code: 'NADOR',
      action_type: 'SALE_EDITED',
      severity: 'WARNING',
      summary: 'Modification de prix',
      occurred_at: '2026-12-20T11:00:00.000Z',
      is_offline: true,
    }),
    makeEvent({
      id: 'c',
      seller_code: '205',
      seller_name: 'OTHER SELLER',
      agency_code: 'CASABLANCA',
      action_type: 'CART_CLEARED',
      severity: 'CRITICAL',
      summary: 'Panier vidé',
      occurred_at: '2026-12-21T09:00:00.000Z',
      is_offline: true,
    }),
  ]

  assert.equal(filterAuditEvents(events, { sellerCode: '105' }).length, 2)
  assert.equal(filterAuditEvents(events, { agencyCode: 'CASABLANCA' }).length, 1)
  assert.equal(filterAuditEvents(events, { actionType: 'SALE_EDITED' }).length, 1)
  assert.equal(filterAuditEvents(events, { severity: 'CRITICAL' }).length, 1)
  assert.equal(filterAuditEvents(events, { search: 'panier' }).length, 1)
  assert.equal(filterAuditEvents(events, { search: 'SAID' }).length, 2)
  assert.equal(
    filterAuditEvents(events, { dateFrom: '2026-12-21', dateTo: '2026-12-21' }).length,
    1
  )
  assert.equal(filterAuditEvents(events, { limit: 1 }).length, 1)
  assert.equal(filterAuditEvents(events, { limit: 0 }).length, 0)
  assert.equal(filterAuditEvents(events, { actionType: 'UNKNOWN' }).length, 0)
})

test('field-audit: computeAuditLogSummary counts severities, offline events, and cart clears', () => {
  const events = [
    makeEvent({ id: 'a', severity: 'CRITICAL', is_offline: true, action_type: 'CART_CLEARED' }),
    makeEvent({ id: 'b', severity: 'WARNING', is_offline: true }),
    makeEvent({ id: 'c', severity: 'INFO', is_offline: false }),
  ]
  const summary = computeAuditLogSummary(events)
  assert.deepEqual(summary, {
    total: 3,
    critical: 1,
    warning: 1,
    info: 1,
    offline: 2,
    cartCleared: 1,
  })
})

test('field-audit: buildAuditLogCsv emits UTF-8 BOM and safely escapes quotes, commas, and newlines', () => {
  const event = makeEvent({
    id: 'csv-1',
    summary: 'Line one, "quoted"\nnewline',
    metadata: { note: 'a, "b"' },
  })

  const csv = buildAuditLogCsv([event])
  assert.ok(csv.startsWith('\uFEFF'), 'CSV must start with a UTF-8 BOM')
  assert.ok(
    csv.includes('"Line one, ""quoted""\nnewline"'),
    'CSV must double quotes and wrap fields containing delimiters/newlines',
  )
  assert.match(csv, /ID,Seller Code,Seller Name,Agency Code,Action Type,Severity,Entity Type,Entity ID,Amount,Summary,Is Offline,Occurred At,Synced At,Metadata\r\n/)
  assert.ok(csv.endsWith('\r\n'))

  const noBom = buildAuditLogCsv([event], { bom: false })
  assert.ok(!noBom.startsWith('\uFEFF'))
  assert.ok(noBom.startsWith('ID,Seller Code'))
})

test('field-audit: formatAuditMetadata redacts sensitive keys and serializes nested values', () => {
  const entries = formatAuditMetadata({
    password: 'hunter2',
    apiKey: 'abc',
    nested: { a: 1 },
    flag: true,
    nil: null,
  })
  const map = Object.fromEntries(entries.map((entry) => [entry.key, entry.value]))

  assert.equal(map.password, '[REDACTED]')
  assert.equal(map.apiKey, '[REDACTED]')
  assert.equal(map.flag, 'true')
  assert.equal(map.nil, '')
  assert.equal(map.nested, '{"a":1}')
  assert.deepEqual(formatAuditMetadata(null), [])
})

test('field-audit: parseAuditLogSearchParams defaults to 200 and caps at 1000', () => {
  const defaults = parseAuditLogSearchParams(new URLSearchParams())
  assert.equal(defaults.limit, DEFAULT_AUDIT_LOG_LIMIT)
  assert.equal(defaults.dateFrom, undefined)
  assert.equal(defaults.sellerCode, undefined)
  assert.equal(defaults.agencyCode, undefined)
  assert.equal(defaults.actionType, undefined)
  assert.equal(defaults.severity, undefined)
  assert.equal(defaults.search, undefined)

  const capped = parseAuditLogSearchParams(new URLSearchParams('limit=5000'))
  assert.equal(capped.limit, MAX_AUDIT_LOG_LIMIT)

  const invalid = parseAuditLogSearchParams(new URLSearchParams('limit=abc'))
  assert.equal(invalid.limit, DEFAULT_AUDIT_LOG_LIMIT)

  const record = parseAuditLogSearchParams({
    dateFrom: '2026-12-20',
    sellerCode: '105',
    agencyCode: 'NADOR',
    actionType: 'SALE_CREATED',
    severity: 'WARNING',
    search: 'panier',
    limit: '50',
  })
  assert.deepEqual(record, {
    dateFrom: '2026-12-20',
    dateTo: undefined,
    sellerCode: '105',
    agencyCode: 'NADOR',
    actionType: 'SALE_CREATED',
    severity: 'WARNING',
    search: 'panier',
    limit: 50,
  })
})

test('field-audit: all action types are defined and stable', () => {
  assert.deepEqual([...FIELD_AUDIT_ACTION_TYPES], [
    'SALE_CREATED',
    'SALE_EDITED',
    'SALE_DELETED',
    'CART_CLEARED',
    'PAYMENT_RECORDED',
    'PAYMENT_EDITED',
    'CLIENT_CREATED',
    'CLIENT_EDITED',
    'PRICE_OVERRIDE',
    'DISCOUNT_APPLIED',
    'CREDIT_LIMIT_BLOCKED',
    'CLOTURE_SUBMITTED',
  ])
})

test('field-audit: RBAC grants audit log to admin, superviseur, and comptable only', () => {
  const roles = new Map(getDefaultSalgesRoles().map((role) => [role.id, role]))

  const canView = (roleId) =>
    resolveScreenCrudFromMenuTree(
      roles.get(roleId)?.menuTree,
      '/admin/audit-log',
      '',
      roleId,
    ).canView

  assert.equal(canView('admin'), true)
  assert.equal(canView('superviseur'), true)
  assert.equal(canView('comptable'), true)
  assert.equal(canView('vendeur_pda'), false)
  assert.equal(canView('magasinier'), false)
})

test('field-audit: menus, palette, template, API, and page are wired to /admin/audit-log', () => {
  const menusSrc = fs.readFileSync(
    path.join(rootDir, 'lib', 'admin', 'desktop-shell-menus.ts'),
    'utf8',
  )
  assert.match(menusSrc, /id:\s*'pos-audit-log'/)
  assert.match(menusSrc, /href:\s*'\/admin\/audit-log'/)

  const permissionsSrc = fs.readFileSync(
    path.join(rootDir, 'lib', 'menu-permissions-tree.ts'),
    'utf8',
  )
  assert.match(permissionsSrc, /pos-audit-log/)
  assert.match(permissionsSrc, /\/admin\/audit-log/)

  const rolesSrc = fs.readFileSync(
    path.join(rootDir, 'lib', 'salges-roles-engine.ts'),
    'utf8',
  )
  assert.match(rolesSrc, /'pos-audit-log'/)

  const paletteSrc = fs.readFileSync(
    path.join(rootDir, 'components', 'admin', 'CommandPalette.tsx'),
    'utf8',
  )
  assert.match(paletteSrc, /href:\s*'\/admin\/audit-log'/)
  assert.match(paletteSrc, /ClipboardList/)

  const templateSrc = fs.readFileSync(
    path.join(rootDir, 'lib', 'salges-ui-template.ts'),
    'utf8',
  )
  assert.match(templateSrc, /\/admin\/audit-log/)

  const pageSrc = fs.readFileSync(
    path.join(rootDir, 'app', 'admin', 'audit-log', 'page.tsx'),
    'utf8',
  )
  assert.match(pageSrc, /\/api\/admin\/audit-log/)
  assert.match(pageSrc, /buildAuditLogCsv/)
  assert.match(pageSrc, /DEFAULT_AUDIT_LOG_LIMIT/)

  const apiSrc = fs.readFileSync(
    path.join(rootDir, 'app', 'api', 'admin', 'audit-log', 'route.ts'),
    'utf8',
  )
  assert.match(apiSrc, /pos_field_audit_log/)
  assert.match(apiSrc, /is_offline/)
  assert.match(apiSrc, /CART_CLEARED/)
  assert.match(apiSrc, /countWith/)
  assert.match(apiSrc, /summarySource:\s*"page"/)
})

test('field-audit: migration and engine stay consistent with the POS sibling when present', (t) => {
  const migrationPath = path.join(
    rootDir,
    'supabase',
    'migrations',
    '20261225_pos_field_audit_log.sql',
  )
  assert.ok(fs.existsSync(migrationPath), 'Desktop audit migration must exist')
  const migration = fs.readFileSync(migrationPath, 'utf8')
  for (const required of [
    'pos_field_audit_log',
    'seller_code',
    'occurred_at',
    'is_offline',
    'CART_CLEARED',
  ]) {
    assert.ok(migration.includes(required), `Migration missing ${required}`)
  }

  const posRoot = resolveSiblingPosRoot()
  if (!posRoot) {
    t.skip('Sibling salges-pos repository not present (standalone CI mode)')
    return
  }

  const desktopEngine = fs.readFileSync(
    path.join(rootDir, 'lib', 'audit', 'field-audit-engine.ts'),
    'utf8',
  )
  const posEngine = fs.readFileSync(
    path.join(posRoot, 'lib', 'audit', 'field-audit-engine.ts'),
    'utf8',
  )
  assert.equal(
    desktopEngine.replace(/\r\n/g, '\n'),
    posEngine.replace(/\r\n/g, '\n'),
    'Audit engine must stay byte-identical between Desktop and POS',
  )

  const posMigration = path.join(
    posRoot,
    'supabase',
    'migrations',
    '20261225_pos_field_audit_log.sql',
  )
  if (fs.existsSync(posMigration)) {
    assert.equal(
      fs.readFileSync(migrationPath, 'utf8'),
      fs.readFileSync(posMigration, 'utf8'),
      'Audit migration must stay identical between Desktop and POS',
    )
  }
})