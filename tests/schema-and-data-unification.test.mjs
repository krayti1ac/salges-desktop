import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import {
  getCanonicalArticlesList,
  resetCanonicalArticlesRegistryCache,
  resolveCanonicalArticle,
} from '../lib/canonical-articles-registry.ts'
import { normalizeCanonicalClientRecord } from '../lib/canonical-client-normalizer.ts'
import { DEFAULT_SYSTEM_AGENCES } from '../lib/user-agencies.ts'
import { getSharedFilePath, readJsonSafely, updateJsonAtomically } from '../lib/shared-paths.ts'

const desktopRoot = path.resolve(import.meta.dirname, '..')
const workspaceRoot = path.resolve(desktopRoot, '..')
const posRoot = workspaceRoot

test('Canonical articles registry resolves priority order and preserves MS Access crate sizes over SQL DEFAULT 1', async () => {
  const tmpRoot = await fsp.mkdtemp(path.join(os.tmpdir(), 'salges-canon-art-'))
  const prevRoot = process.env.SALGES_ROOT_DIR
  process.env.SALGES_ROOT_DIR = tmpRoot
  resetCanonicalArticlesRegistryCache()

  try {
    // 1. Baseline & MS Access catalogs only
    const a1010 = resolveCanonicalArticle('1010')
    assert.equal(a1010.code, '1010')
    assert.equal(a1010.ref, 'C1035')
    assert.equal(a1010.packagingQty, 24)

    const a1040 = resolveCanonicalArticle('1040')
    assert.equal(a1040.code, '1040')
    assert.equal(a1040.ref, 'C1187')
    assert.equal(a1040.packagingQty, 6)

    const aC1192 = resolveCanonicalArticle('C1192')
    assert.equal(aC1192.code, '1041')
    assert.equal(aC1192.ref, 'C1192')
    assert.equal(aC1192.packagingQty, 6)

    assert.equal(resolveCanonicalArticle('C1180').code, '1022')
    const jebli = resolveCanonicalArticle('C1420')
    assert.equal(jebli.code, '1420')
    assert.equal(jebli.ref, 'F9220')
    assert.equal(jebli.packagingQty, 12)

    // 2. Overlay YCOM catalog: must NOT downgrade MS Access crate size (24 -> 12)
    await fsp.writeFile(
      path.join(tmpRoot, 'shared-articles-yocom.json'),
      JSON.stringify([
        { code: '1010', ref: 'C1035', designation: 'LP SALIM ELO 47CL', pu: 3.7, packagingQty: 12, category: 'LP' },
        { code: '1111', ref: 'C1364', designation: 'DANAO 240ML', pu: 3.4858, packagingQty: 24, category: 'BOISSON' },
      ]),
      'utf8'
    )
    assert.equal(resolveCanonicalArticle('1010').packagingQty, 24)
    assert.equal(resolveCanonicalArticle('1111').code, '1111')

    // 3. Overlay Live Articles Screen: keeps MS Access packagingQty > 1 when screen has legacy SQL DEFAULT 1,
    //    and applies Priority 1 override when packaging_qty > 1
    await fsp.writeFile(
      path.join(tmpRoot, 'shared-article-images.json'),
      JSON.stringify({
        '1011': {
          code: '1011',
          ref: 'C1102',
          designation: '1011 LAIT DEMI-ECREME 200ML LIVE',
          pu: 2.3,
          packaging_qty: 1,
          category: 'LAIT',
        },
        '1070': {
          code: '1070',
          ref: 'C1267',
          designation: '1070 DANONE MAX 250G',
          pu: 4.3374,
          packaging_qty: 72,
          category: 'YAOURT',
        },
      }),
      'utf8'
    )

    const a1011 = resolveCanonicalArticle('1011')
    assert.equal(a1011.pu, 2.3)
    assert.equal(a1011.designation, 'LAIT DEMI-ECREME 200ML LIVE')
    assert.equal(a1011.packagingQty, 24)

    const a1070 = resolveCanonicalArticle('1070')
    assert.equal(a1070.pu, 4.3374)
    assert.equal(a1070.packagingQty, 72)

    const list = getCanonicalArticlesList()
    const codes = list.map((x) => x.code)
    assert.equal(new Set(codes).size, codes.length, 'Canonical article codes must be unique')

    // Verify sync-articles & shared-articles wire canonical registry cleanly
    const syncArticlesSrc = fs.readFileSync(
      path.join(desktopRoot, 'app', 'api', 'sync-articles', 'route.ts'),
      'utf8'
    )
    assert.match(syncArticlesSrc, /resolveCanonicalArticle/)
    assert.match(syncArticlesSrc, /DANONE_SUPPLIER_CATALOG/)
    assert.match(syncArticlesSrc, /shared-articles-yocom\.json/)

    const sharedArticlesSrc = fs.readFileSync(
      path.join(desktopRoot, 'lib', 'actions', 'shared-articles.ts'),
      'utf8'
    )
    assert.match(sharedArticlesSrc, /resolveCanonicalArticle/)

    const posTruckPath = path.join(posRoot, 'lib', 'shared-truck-store.ts')
    if (fs.existsSync(posTruckPath)) {
      const posTruckSrc = fs.readFileSync(posTruckPath, 'utf8')
      assert.match(posTruckSrc, /code:\s*'1010'[\s\S]*?packaging_qty:\s*24/)
      assert.match(posTruckSrc, /code:\s*'1070'[\s\S]*?packaging_qty:\s*24/)
      assert.match(posTruckSrc, /code:\s*'1080'[\s\S]*?packaging_qty:\s*24/)
    }
  } finally {
    if (prevRoot === undefined) delete process.env.SALGES_ROOT_DIR
    else process.env.SALGES_ROOT_DIR = prevRoot
    resetCanonicalArticlesRegistryCache()
    await fsp.rm(tmpRoot, { recursive: true, force: true })
  }
})

test('normalizeCanonicalClientRecord synchronizes synonymous fields and duplicate client JSON files are removed', () => {
  const activeClient = normalizeCanonicalClientRecord({
    id: 'c-100',
    code: '100',
    nom: 'EPICERIE TEST',
    balance: 250.5,
    casiers_balance: 4,
    last_visit_at: '2026-12-01T10:00:00Z',
  })
  assert.equal(activeClient.soldeActuel, 250.5)
  assert.equal(activeClient.solde, 250.5)
  assert.equal(activeClient.balance, 250.5)
  assert.equal(activeClient.soldeCasiers, 4)
  assert.equal(activeClient.casiers_balance, 4)
  assert.equal(activeClient.statutMagasin, 'ACTIF')
  assert.equal(activeClient.shop_status, 'ACTIF')
  assert.equal(activeClient.active, true)
  assert.equal(activeClient.is_active, true)
  assert.equal(activeClient.dernierVisite, '2026-12-01T10:00:00Z')

  const closedClient = normalizeCanonicalClientRecord({
    id: 'c-101',
    code: '101',
    nom: 'EPICERIE FERMEE',
    solde: 80,
    statutMagasin: 'FERME',
  })
  assert.equal(closedClient.soldeActuel, 80)
  assert.equal(closedClient.balance, 80)
  assert.equal(closedClient.shop_status, 'FERME')
  assert.equal(closedClient.active, false)
  assert.equal(closedClient.is_active, false)

  if (fs.existsSync(path.join(workspaceRoot, 'shared-clients-data.json'))) {
    assert.equal(fs.existsSync(path.join(workspaceRoot, 'shared-clients-data.json')), true)
  }
  assert.equal(fs.existsSync(path.join(desktopRoot, 'shared-clients-data.json')), false)
  assert.equal(fs.existsSync(path.join(desktopRoot, 'shared-clients-data.json.bak')), false)
  assert.equal(fs.existsSync(path.join(desktopRoot, 'lib', 'data', 'ms_access_clients.json.bak')), false)
  assert.equal(fs.existsSync(path.join(desktopRoot, 'lib', 'data', 'ms_access_clients.json')), true)

  const userClientsSrc = fs.readFileSync(path.join(desktopRoot, 'lib', 'user-clients.ts'), 'utf8')
  const parentIdx = userClientsSrc.indexOf("path.resolve(cwd, '..', 'shared-clients-data.json')")
  const localIdx = userClientsSrc.indexOf("path.join(cwd, 'shared-clients-data.json')")
  assert.ok(parentIdx !== -1 && localIdx !== -1 && parentIdx < localIdx, 'Parent root shared-clients-data.json must take priority')

  const syncClientRoutes = [path.join(desktopRoot, 'app', 'api', 'sync-clients', 'route.ts')]
  const posSyncClientsRoute = path.join(posRoot, 'app', 'api', 'sync-clients', 'route.ts')
  if (fs.existsSync(posSyncClientsRoute)) {
    syncClientRoutes.push(posSyncClientsRoute)
  }
  for (const routeFile of syncClientRoutes) {
    const src = fs.readFileSync(routeFile, 'utf8')
    assert.match(src, /normalizeCanonicalClientRecord/)
  }
})

test('Supabase migrations are unified and synced between Desktop and POS without loose SQL files in lib/db/migrations', () => {
  const deskMigrationsDir = path.join(desktopRoot, 'supabase', 'migrations')
  const posMigrationsDir = path.join(posRoot, 'supabase', 'migrations')

  const deskMigrations = fs.readdirSync(deskMigrationsDir).filter((f) => f.endsWith('.sql')).sort()
  if (fs.existsSync(posMigrationsDir)) {
    const posMigrations = fs.readdirSync(posMigrationsDir).filter((f) => f.endsWith('.sql')).sort()
    assert.deepEqual(deskMigrations, posMigrations)
  }
  assert.ok(deskMigrations.includes('20261101_ms_access_t32_receptions.sql'))
  assert.ok(deskMigrations.includes('20261203_consolidate_duplicate_schema.sql'))

  const consolidationSql = fs.readFileSync(
    path.join(deskMigrationsDir, '20261203_consolidate_duplicate_schema.sql'),
    'utf8'
  )
  for (const token of [
    'trg_sync_products_columns',
    'trg_normalize_sales_payment_method',
    'VIEW public.seller_clotures',
    'VIEW public.client_visit_logs',
    'VIEW public.v_unified_achats_receptions',
  ]) {
    assert.ok(consolidationSql.includes(token), `Consolidation SQL missing ${token}`)
  }

  const deskLooseSql = fs.readdirSync(path.join(desktopRoot, 'lib', 'db', 'migrations')).filter((f) => f.endsWith('.sql'))
  assert.deepEqual(deskLooseSql, [])
  const posLooseDir = path.join(posRoot, 'lib', 'db', 'migrations')
  if (fs.existsSync(posLooseDir)) {
    const posLooseSql = fs.readdirSync(posLooseDir).filter((f) => f.endsWith('.sql'))
    assert.deepEqual(posLooseSql, [])
  }
})

test('Agency fallbacks derive from DEFAULT_SYSTEM_AGENCES, EMBALAGE2025 exposes live helpers, and sync-pos-operations mirrors to Supabase', async () => {
  const clientsActionSrc = fs.readFileSync(path.join(desktopRoot, 'lib', 'actions', 'clients.ts'), 'utf8')
  assert.match(clientsActionSrc, /DEFAULT_SYSTEM_AGENCES/)
  assert.doesNotMatch(clientsActionSrc, /UTILISATEUR 088/)
  assert.doesNotMatch(clientsActionSrc, /AGENCE 301/)
  assert.ok(DEFAULT_SYSTEM_AGENCES.some((ag) => ag.nom.startsWith('105:')))

  const emballageEngineSrc = fs.readFileSync(
    path.join(desktopRoot, 'lib', 'msAccessEmballageRetourEngine.ts'),
    'utf8'
  )
  assert.match(emballageEngineSrc, /export function getLiveEmballagePriceMap/)
  assert.match(emballageEngineSrc, /getEmballagesTable\(\)/)
  assert.match(emballageEngineSrc, /export function getLiveEmballageConvoyeurs/)
  assert.match(emballageEngineSrc, /getChauffeursList\(\)/)

  const opsRouteSrc = fs.readFileSync(path.join(desktopRoot, 'app', 'api', 'sync-pos-operations', 'route.ts'), 'utf8')
  assert.match(opsRouteSrc, /pos_field_operations/)
  assert.match(opsRouteSrc, /mirrorPosOperationsToSupabase/)

  // Verify shared-pos-operations persistence round-trip via shared-paths
  const tmpRoot = await fsp.mkdtemp(path.join(os.tmpdir(), 'salges-pos-ops-'))
  const prevRoot = process.env.SALGES_ROOT_DIR
  process.env.SALGES_ROOT_DIR = tmpRoot
  try {
    const opsPath = getSharedFilePath('shared-pos-operations.json')
    await updateJsonAtomically(opsPath, [], (cur) => [
      ...cur,
      {
        id: 'OP-TEST-1',
        opType: 'EXPENSE',
        sellerCode: '105',
        amount: 55,
        date: '2026-12-03',
        createdAt: '2026-12-03T10:00:00Z',
      },
    ])
    const saved = await readJsonSafely(opsPath, [])
    assert.equal(saved.length, 1)
    assert.equal(saved[0].id, 'OP-TEST-1')
  } finally {
    if (prevRoot === undefined) delete process.env.SALGES_ROOT_DIR
    else process.env.SALGES_ROOT_DIR = prevRoot
    await fsp.rm(tmpRoot, { recursive: true, force: true })
  }
})
