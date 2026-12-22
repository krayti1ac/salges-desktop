import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import {
  SALGES_MENU_PERMISSIONS_TREE,
  cloneMenuTree,
  toggleNodeCrud,
  setAllMenuCrudPreset,
  resolveScreenCrudFromMenuTree,
} from '../lib/menu-permissions-tree.ts'
import {
  getDefaultSalgesRoles,
  mergeRolesWithDefaults,
  computeEffectivePermissionsForRoles,
  summarizeRolePermissions,
  setCachedSalgesRoles,
} from '../lib/salges-roles-engine.ts'

test('Default SALGES roles include Admin, Magasin, Finance, Superviseur, Vendeur POS', () => {
  const roles = getDefaultSalgesRoles()
  const ids = roles.map((r) => r.id)
  assert.deepEqual(ids, ['admin', 'magasinier', 'comptable', 'superviseur', 'vendeur_pda'])

  const admin = roles.find((r) => r.id === 'admin')
  const magasin = roles.find((r) => r.id === 'magasinier')
  const finance = roles.find((r) => r.id === 'comptable')

  const adminSum = summarizeRolePermissions(admin)
  const magasinSum = summarizeRolePermissions(magasin)
  const financeSum = summarizeRolePermissions(finance)

  assert.equal(adminSum.viewScreens, adminSum.totalLeafScreens)
  assert.equal(adminSum.deleteScreens, adminSum.totalLeafScreens)
  assert.ok(magasinSum.viewScreens > 0 && magasinSum.viewScreens < adminSum.totalLeafScreens)
  assert.equal(magasinSum.deleteScreens, 0)
  assert.ok(financeSum.viewScreens > 0 && financeSum.viewScreens < adminSum.totalLeafScreens)
})

test('toggleNodeCrud enforces view/edit/delete logical invariants and cascading', () => {
  let tree = setAllMenuCrudPreset(cloneMenuTree(SALGES_MENU_PERMISSIONS_TREE), 'none')

  // Enabling delete on a L3 screen automatically enables edit and view (and bubbles up to L2 & L1)
  tree = toggleNodeCrud(tree, 3, { l1Id: 'achats', l2Id: 'a-bl', l3Id: 'abl-mod' }, 'delete')
  const achats = tree.find((n) => n.id === 'achats')
  const abl = achats.children.find((n) => n.id === 'a-bl')
  const ablMod = abl.children.find((n) => n.id === 'abl-mod')

  assert.equal(ablMod.allowed, true)
  assert.equal(ablMod.canEdit, true)
  assert.equal(ablMod.canDelete, true)
  assert.equal(abl.allowed, true)
  assert.equal(achats.allowed, true)

  // Disabling edit disables delete while preserving view (read-only)
  tree = toggleNodeCrud(tree, 3, { l1Id: 'achats', l2Id: 'a-bl', l3Id: 'abl-mod' }, 'edit')
  const ablModAfterEditOff = tree
    .find((n) => n.id === 'achats')
    .children.find((n) => n.id === 'a-bl')
    .children.find((n) => n.id === 'abl-mod')
  assert.equal(ablModAfterEditOff.allowed, true)
  assert.equal(ablModAfterEditOff.canEdit, false)
  assert.equal(ablModAfterEditOff.canDelete, false)

  // Disabling view disables everything
  tree = toggleNodeCrud(tree, 3, { l1Id: 'achats', l2Id: 'a-bl', l3Id: 'abl-mod' }, 'view')
  const ablModAfterViewOff = tree
    .find((n) => n.id === 'achats')
    .children.find((n) => n.id === 'a-bl')
    .children.find((n) => n.id === 'abl-mod')
  assert.equal(ablModAfterViewOff.allowed, false)
  assert.equal(ablModAfterViewOff.canEdit, false)
  assert.equal(ablModAfterViewOff.canDelete, false)
})

test('resolveScreenCrudFromMenuTree enforces role screen access, edit, and delete', () => {
  const roles = getDefaultSalgesRoles()
  const magasin = roles.find((r) => r.id === 'magasinier')
  const finance = roles.find((r) => r.id === 'comptable')

  // Magasinier can view & edit Achats, cannot delete, and cannot access Comptabilité Caisse or Roles definition
  const magAchats = resolveScreenCrudFromMenuTree(magasin.menuTree, '/admin/achats', '', 'ayoub')
  assert.equal(magAchats.canView, true)
  assert.equal(magAchats.canEdit, true)
  assert.equal(magAchats.canDelete, false)

  const magCaisse = resolveScreenCrudFromMenuTree(magasin.menuTree, '/admin/comptabilite/caisse', '', 'ayoub')
  assert.equal(magCaisse.canView, false)

  const magRoles = resolveScreenCrudFromMenuTree(magasin.menuTree, '/admin/roles', '', 'ayoub')
  assert.equal(magRoles.canView, false)

  // Finance can view & edit Caisse, and read-only on Objectifs
  const finCaisse = resolveScreenCrudFromMenuTree(finance.menuTree, '/admin/comptabilite/caisse', '', 'compta01')
  assert.equal(finCaisse.canView, true)
  assert.equal(finCaisse.canEdit, true)
  assert.equal(finCaisse.canDelete, false)

  const finObj = resolveScreenCrudFromMenuTree(finance.menuTree, '/admin/objectives', '', 'compta01')
  assert.equal(finObj.canView, true)
  assert.equal(finObj.canEdit, false)
  assert.equal(finObj.canDelete, false)

  // Merging Magasin + Finance grants union of both screens
  const combined = computeEffectivePermissionsForRoles(['magasinier', 'comptable'], roles)
  assert.equal(
    resolveScreenCrudFromMenuTree(combined.menuTree, '/admin/achats', '', 'poly01').canView,
    true
  )
  assert.equal(
    resolveScreenCrudFromMenuTree(combined.menuTree, '/admin/comptabilite/caisse', '', 'poly01').canView,
    true
  )
})

test('mergeRolesWithDefaults preserves custom roles and system role edits', () => {
  const defaults = getDefaultSalgesRoles()
  const customRole = {
    ...defaults[1],
    id: 'auditeur_lecture',
    code: 'SALGES_AUDITEUR',
    name: 'SALGES Auditeur',
    isSystem: false,
    menuTree: setAllMenuCrudPreset(cloneMenuTree(SALGES_MENU_PERMISSIONS_TREE), 'readonly'),
  }
  const merged = mergeRolesWithDefaults([customRole])
  assert.equal(merged.length, defaults.length + 1)
  const aud = merged.find((r) => r.id === 'auditeur_lecture')
  assert.ok(aud)
  assert.equal(aud.isSystem, false)
  const sum = summarizeRolePermissions(aud)
  assert.equal(sum.viewScreens, sum.totalLeafScreens)
  assert.equal(sum.editScreens, 0)
  assert.equal(sum.deleteScreens, 0)
})

test('computeEffectivePermissionsForRoles never escalates unknown or empty roleIds to admin', () => {
  const defaults = getDefaultSalgesRoles()
  for (const unknownIds of [[], ['deleted_custom_role']]) {
    const eff = computeEffectivePermissionsForRoles(unknownIds, defaults)
    assert.notEqual(eff.primaryRole.id, 'admin')
    assert.ok(!eff.roleIds.includes('admin'))
    const rolesScreen = resolveScreenCrudFromMenuTree(eff.menuTree, '/admin/roles', '', 'user01')
    assert.equal(rolesScreen.canView, false)
    assert.equal(rolesScreen.canDelete, false)
  }
})

test('setCachedSalgesRoles supports silent hydration and shell/users listeners do not refetch in a loop', () => {
  const prevWindow = globalThis.window
  const prevLocalStorage = globalThis.localStorage
  const prevCustomEvent = globalThis.CustomEvent
  const storage = new Map()
  const events = []

  globalThis.localStorage = {
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => {
      storage.set(k, String(v))
    },
    removeItem: (k) => {
      storage.delete(k)
    },
  }
  globalThis.CustomEvent = class {
    constructor(type, init) {
      this.type = type
      this.detail = init?.detail
    }
  }
  globalThis.window = {
    localStorage: globalThis.localStorage,
    dispatchEvent: (ev) => {
      events.push(ev.type)
      return true
    },
  }

  try {
    const defaults = getDefaultSalgesRoles()
    setCachedSalgesRoles(defaults, { silent: true })
    assert.deepEqual(events, [])
    setCachedSalgesRoles(defaults)
    assert.deepEqual(events, ['salges_roles_updated'])
  } finally {
    globalThis.window = prevWindow
    globalThis.localStorage = prevLocalStorage
    globalThis.CustomEvent = prevCustomEvent
  }

  const rootDir = path.resolve(import.meta.dirname, '..')
  const shellSrc = [
    fs.readFileSync(path.join(rootDir, 'components', 'admin', 'SalgesDesktopShell.tsx'), 'utf8'),
    fs.readFileSync(path.join(rootDir, 'hooks', 'useDesktopShellController.ts'), 'utf8'),
  ].join('\n')
  assert.match(shellSrc, /setCachedSalgesRoles\(merged,\s*\{\s*silent:\s*true\s*\}\)/)
  assert.doesNotMatch(shellSrc, /const onRolesUpdated = \(\) => \{[^}]*loadDefinedRoles\(\)/)

  const usersEditPageSrc = fs.readFileSync(
    path.join(rootDir, 'app', 'admin', 'users', 'edit', 'page.tsx'),
    'utf8'
  )
  const usersEditControllerSrc = fs.readFileSync(
    path.join(rootDir, 'hooks', 'useUserEditController.ts'),
    'utf8'
  )
  assert.match(usersEditPageSrc, /useUserEditController\(/)
  const usersEditSrc = `${usersEditPageSrc}\n${usersEditControllerSrc}`
  assert.match(usersEditSrc, /setCachedSalgesRoles\(merged,\s*\{\s*silent:\s*true\s*\}\)/)
  assert.doesNotMatch(usersEditSrc, /const onRolesUpdated = \(\) => \{[^}]*fetchRoles\(\)/)
})
