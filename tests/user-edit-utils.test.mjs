import test from 'node:test'
import assert from 'node:assert/strict'

import {
  DEFAULT_QUOTA_ARTICLES,
  DESKTOP_PERMISSION_GROUPS,
  MOBILE_PERMISSION_GROUPS,
  buildQuotaCommandesFromArticles,
  filterPermissionGroups,
  filterUsersTable,
  findUserDuplicates,
  formatUserClientTypeNom,
  getRoleTemplatePreset,
  normalizeAgencySelection,
  recomputeQuotaCommandeRow,
  resolveAccountSystemRole,
  resolveInitialUsersHubTab,
  resolveLeastPrivilegeRoleIds,
  setAllAgenciesSelection,
  setAllPermissionsFlag,
  sortUsersForAdmin,
  togglePermissionGroupFlags,
  validatePasswordPair,
} from '../lib/users/user-edit-utils.ts'

test('resolveInitialUsersHubTab maps valid query params and defaults to profil', () => {
  assert.equal(resolveInitialUsersHubTab('new'), 'new')
  assert.equal(resolveInitialUsersHubTab('menus'), 'menus')
  assert.equal(resolveInitialUsersHubTab('agences'), 'agences')
  assert.equal(resolveInitialUsersHubTab('mobile'), 'mobile')
  assert.equal(resolveInitialUsersHubTab('desktop'), 'desktop')
  assert.equal(resolveInitialUsersHubTab('unknown'), 'profil')
  assert.equal(resolveInitialUsersHubTab(null), 'profil')
})

test('validatePasswordPair accepts empty or matching trimmed values and rejects mismatch', () => {
  assert.deepEqual(validatePasswordPair('', ''), { valid: true, cleanPassword: '' })
  assert.deepEqual(validatePasswordPair('  1234  ', '1234'), { valid: true, cleanPassword: '1234' })

  const mismatch = validatePasswordPair('1234', '5678')
  assert.equal(mismatch.valid, false)
  assert.ok(mismatch.error)

  const partial = validatePasswordPair('1234', '')
  assert.equal(partial.valid, false)
})

test('resolveLeastPrivilegeRoleIds never escalates empty input to admin', () => {
  assert.deepEqual(resolveLeastPrivilegeRoleIds([]), ['vendeur_pda'])
  assert.deepEqual(resolveLeastPrivilegeRoleIds(['', '   ']), ['vendeur_pda'])
  assert.deepEqual(resolveLeastPrivilegeRoleIds(['comptable', 'comptable', 'magasinier']), [
    'comptable',
    'magasinier',
  ])
})

test('resolveAccountSystemRole maps admin, seller, and operator deterministically', () => {
  assert.equal(resolveAccountSystemRole('admin', 'OPERATEUR'), 'admin')
  assert.equal(resolveAccountSystemRole('custom_role', 'ADMIN'), 'admin')
  assert.equal(resolveAccountSystemRole('vendeur_pda', 'OPERATEUR'), 'seller')
  assert.equal(resolveAccountSystemRole('custom_role', 'VENDEUR'), 'seller')
  assert.equal(resolveAccountSystemRole('magasinier', 'MAGASINIER'), 'operator')
  assert.equal(resolveAccountSystemRole('comptable', 'OPERATEUR'), 'operator')
})

test('normalizeAgencySelection and setAllAgenciesSelection keep agency code keys in sync', () => {
  const initial = { '105:SAID KENCHOUR': false, '105': false }
  const toggled = normalizeAgencySelection(initial, '105:SAID KENCHOUR')
  assert.equal(toggled['105:SAID KENCHOUR'], true)
  assert.equal(toggled['105'], true)
  assert.equal(initial['105:SAID KENCHOUR'], false, 'must remain immutable')

  const toggledOff = normalizeAgencySelection(toggled, '105:SAID KENCHOUR')
  assert.equal(toggledOff['105:SAID KENCHOUR'], false)
  assert.equal(toggledOff['105'], false)

  const allOn = setAllAgenciesSelection({}, ['027:ABDELAILAH BOUKATCHA', '105:SAID KENCHOUR'], true)
  assert.equal(allOn['027:ABDELAILAH BOUKATCHA'], true)
  assert.equal(allOn['027'], true)
  assert.equal(allOn['105:SAID KENCHOUR'], true)
  assert.equal(allOn['105'], true)

  const allOff = setAllAgenciesSelection(allOn, ['027:ABDELAILAH BOUKATCHA', '105:SAID KENCHOUR'], false)
  assert.equal(allOff['027'], false)
  assert.equal(allOff['105'], false)
})

test('setAllPermissionsFlag and togglePermissionGroupFlags update group flags immutably', () => {
  const base = { a: true, b: false, c: true }
  assert.deepEqual(setAllPermissionsFlag(base, false), { a: false, b: false, c: false })
  assert.deepEqual(setAllPermissionsFlag(base, true), { a: true, b: true, c: true })

  // Group ['a', 'b'] is not all active -> turns all on
  const turnedOn = togglePermissionGroupFlags(base, ['a', 'b'])
  assert.deepEqual(turnedOn, { a: true, b: true, c: true })

  // Group ['a', 'b'] is now all active -> turns all off while preserving 'c'
  const turnedOff = togglePermissionGroupFlags(turnedOn, ['a', 'b'])
  assert.deepEqual(turnedOff, { a: false, b: false, c: true })
})

test('filterPermissionGroups respects active sub-tab and overrides with search query', () => {
  const singleTab = filterPermissionGroups(MOBILE_PERMISSION_GROUPS, '', 'mob-payments')
  assert.equal(singleTab.length, 1)
  assert.equal(singleTab[0].id, 'mob-payments')

  // Search overrides selected sub-tab and matches key/label/desc
  const searchByKey = filterPermissionGroups(DESKTOP_PERMISSION_GROUPS, 'validationChequesCS', 'desk-roles')
  assert.equal(searchByKey.length, 1)
  assert.equal(searchByKey[0].id, 'desk-finance')
  assert.equal(searchByKey[0].items.length, 1)
  assert.equal(searchByKey[0].items[0].key, 'validationChequesCS')

  // Search by group title returns all items in that group
  const searchByGroup = filterPermissionGroups(DESKTOP_PERMISSION_GROUPS, 'Verrouillages', 'all')
  assert.equal(searchByGroup.length, 1)
  assert.equal(searchByGroup[0].id, 'desk-locks')
  assert.equal(searchByGroup[0].items.length, 5)
})

test('sortUsersForAdmin puts admin first with numeric sort and filterUsersTable filters by role & query', () => {
  const sample = [
    { username: '088', fullName: 'Said Nador', type: 'VENDEUR', defaultAgency: '105:SAID KENCHOUR', role: 'seller' },
    { username: '002', fullName: 'Karim', type: 'MAGASINIER', defaultAgency: '027:ABDELAILAH', role: 'operator' },
    { username: 'admin', fullName: 'Administrateur', type: 'ADMIN', defaultAgency: '027:ABDELAILAH', role: 'admin' },
    { username: '010', fullName: 'Youssef', type: 'VENDEUR', defaultAgency: '105:SAID KENCHOUR', role: 'seller' },
  ]

  const sorted = sortUsersForAdmin(sample)
  assert.deepEqual(
    sorted.map((u) => u.username),
    ['admin', '002', '010', '088']
  )

  const sellersOnly = filterUsersTable(sorted, '', 'VENDEUR')
  assert.deepEqual(
    sellersOnly.map((u) => u.username),
    ['010', '088']
  )

  const searchAgency = filterUsersTable(sorted, 'said nador', 'ALL')
  assert.deepEqual(
    searchAgency.map((u) => u.username),
    ['088']
  )
})

test('findUserDuplicates detects global and company/agency duplicates case-insensitively', () => {
  const users = [
    { username: '088', fullName: '088', type: 'VENDEUR', defaultAgency: '105:SAID KENCHOUR', role: 'seller' },
    { username: 'Admin', fullName: 'Admin', type: 'ADMIN', defaultAgency: '027:DEPOT', role: 'admin' },
  ]
  const agMaps = {
    '088': { '105:SAID KENCHOUR': true },
    Admin: { '027:DEPOT': true },
  }
  const getMap = (u) => agMaps[u] || {}

  const sameCompany = findUserDuplicates(users, ' 088 ', ['105:SAID KENCHOUR'], getMap)
  assert.equal(sameCompany.cleanUsername, '088')
  assert.equal(sameCompany.globalDuplicate?.username, '088')
  assert.equal(sameCompany.companyDuplicate?.username, '088')

  const otherCompany = findUserDuplicates(users, 'admin', ['105:SAID KENCHOUR'], getMap)
  assert.equal(otherCompany.globalDuplicate?.username, 'Admin')
  assert.equal(otherCompany.companyDuplicate, null)

  const unique = findUserDuplicates(users, '099', ['105:SAID KENCHOUR'], getMap)
  assert.equal(unique.globalDuplicate, null)
  assert.equal(unique.companyDuplicate, null)
})

test('getRoleTemplatePreset applies strict least-privilege defaults for retail sellers and full rights for admin', () => {
  const detail = getRoleTemplatePreset('VENDEUR_DETAIL')
  assert.equal(detail.posType, 'VENDEUR')
  assert.equal(detail.mobilePerms.suppTicket, false)
  assert.equal(detail.mobilePerms.credit, false)
  assert.equal(detail.desktopPerms.userAdmin, false)
  assert.equal(detail.desktopPerms.bloquerRegEffetCheque, true)
  assert.equal(detail.allowAllMenus, false)

  const magasinier = getRoleTemplatePreset('MAGASINIER')
  assert.equal(magasinier.desktopPerms.validerPrepaChargement, true)
  assert.equal(magasinier.desktopPerms.transfertAllAgencies, true)
  assert.equal(magasinier.menuRoleKey, 'magasinier')

  const comptable = getRoleTemplatePreset('COMPTABLE')
  assert.equal(comptable.desktopPerms.allCaisses, true)
  assert.equal(comptable.desktopPerms.allBanques, true)
  assert.equal(comptable.desktopPerms.validationChequesCS, true)
  assert.equal(comptable.desktopPerms.userAdmin, false)

  const admin = getRoleTemplatePreset('ADMIN')
  assert.equal(admin.allowAllMenus, true)
  assert.equal(admin.desktopPerms.userAdmin, true)
  assert.equal(admin.desktopPerms.bloquerModifBLOld, false)
})

test('quota helpers and client type bilingual formatter work cleanly', () => {
  assert.equal(DEFAULT_QUOTA_ARTICLES.length, 101)
  const laitCmds = buildQuotaCommandesFromArticles(DEFAULT_QUOTA_ARTICLES, 'LAIT')
  assert.ok(laitCmds.length > 5)
  assert.ok(laitCmds.every((c) => c.famille === 'LAIT' && c.quota === '0' && c.consomme === 0))

  const row = { ...laitCmds[0], consomme: 12 }
  const updated = recomputeQuotaCommandeRow(row, '50')
  assert.equal(updated.quota, '50')
  assert.equal(updated.reste, 38)

  assert.equal(formatUserClientTypeNom('SAKA (Tabac)', false), 'SAKA (Tabac)')
  assert.equal(formatUserClientTypeNom('SAKA (Tabac)', true), 'SAKA بائع الدخان')
  assert.equal(formatUserClientTypeNom('CUSTOM_TYPE', true), 'CUSTOM_TYPE')
})
