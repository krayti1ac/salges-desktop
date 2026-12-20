import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { SHARED_DATA_FILES as desktopSharedFiles } from '../lib/shared-paths.ts'
import {
  SALGES_MENU_PERMISSIONS_TREE,
  cloneMenuTree,
  toggleLevel1,
  toggleLevel2,
  isSectionAllowedByMenuTree,
  isSubMenuAllowedByMenuTree,
} from '../lib/menu-permissions-tree.ts'

test('Desktop and POS SHARED_DATA_FILES stay in exact parity', async () => {
  const posSharedPathsFile = path.resolve(import.meta.dirname, '../../lib/shared-paths.ts')
  if (fs.existsSync(posSharedPathsFile)) {
    const { SHARED_DATA_FILES: posSharedFiles } = await import(
      pathToFileURL(posSharedPathsFile).href
    )
    assert.deepEqual([...desktopSharedFiles], [...posSharedFiles])
  }
  for (const requiredFile of [
    'shared-emballages-saisie.json',
    'shared-loading-requests.json',
    'shared-permissions.json',
    'shared-system-settings.json',
    'shared-achats-commandes.json',
    'shared-achats-avoirs.json',
    'shared-ventes-commandes.json',
    'shared-ventes-devis.json',
    'shared-pos-sales.json',
    'shared-commandes-tournees.json',
    'shared-truck-inventory.json',
    'shared-stock-daily.json',
    'shared-clotures-vendeurs.json',
    'shared-charges.json',
    'shared-operations-bancaires.json',
    'shared-remarques-visites.json',
    'shared-client-types.json',
  ]) {
    assert.ok(desktopSharedFiles.includes(requiredFile), `Missing ${requiredFile}`)
  }
})

test('Menu permissions tree enforces section & submenu visibility while protecting admin', () => {
  let customTree = cloneMenuTree(SALGES_MENU_PERMISSIONS_TREE)
  customTree = toggleLevel1(customTree, 'comptabilite')
  customTree = toggleLevel2(customTree, 'ventes', 'v-avoirs')

  assert.equal(isSectionAllowedByMenuTree(customTree, 'comptabilite', 'vendeur01'), false)
  assert.equal(isSectionAllowedByMenuTree(customTree, 'ventes', 'vendeur01'), true)
  assert.equal(
    isSubMenuAllowedByMenuTree(customTree, 'v-avoirs', '/admin/ventes/avoirs', 'vendeur01'),
    false
  )

  // Admin account remains unrestricted
  assert.equal(isSectionAllowedByMenuTree(customTree, 'comptabilite', 'admin'), true)
  assert.equal(
    isSubMenuAllowedByMenuTree(customTree, 'v-avoirs', '/admin/ventes/avoirs', 'ADMIN'),
    true
  )
})

test('POS system-settings and master-data APIs require seller session & legacy import path redirects cleanly', () => {
  for (const posApi of [
    '../app/api/sync-system-settings/route.ts',
    '../app/api/sync-charges/route.ts',
    '../app/api/sync-remarques/route.ts',
    '../app/api/sync-client-types/route.ts',
  ]) {
    const resolvedPosApi = path.resolve(posApi)
    if (!fs.existsSync(resolvedPosApi)) continue
    const src = fs.readFileSync(resolvedPosApi, 'utf8')
    assert.match(src, /requireSellerSessionApi\s*\(\)/, `${posApi} must enforce requireSellerSessionApi()`)
  }

  const redirectPage = fs.readFileSync(
    path.resolve('app/admin/tools/access-migration/page.tsx'),
    'utf8'
  )
  assert.match(redirectPage, /redirect\(['"]\/admin\/tools\/data-import['"]\)/)

  const migrationLib = fs.readFileSync(path.resolve('lib/actions/migration.ts'), 'utf8')
  const logsSection = migrationLib.slice(migrationLib.indexOf('export async function executeRealMigration'))
  for (const legacyToken of ['CONTROL VENTES.accdb', 'Base Access', 'T_Clients', 'T_lISTEMDF', 'T00ACTIONS', 'T_vendeur', 'tblRegions']) {
    assert.ok(!logsSection.includes(legacyToken), `Legacy log token still present: ${legacyToken}`)
  }
})
