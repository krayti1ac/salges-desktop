import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import {
  isMenuItemActive,
  sectionContainsHref,
  resolveSectionFromPath,
  filterMenuSections,
  filterMenuTreeBySearch,
  resolveVisibleTopRoles,
} from '../lib/admin/desktop-shell-utils.ts'
import { getDefaultSalgesRoles } from '../lib/salges-roles-engine.ts'
import { SALGES_MENU_PERMISSIONS_TREE } from '../lib/menu-permissions-tree.ts'

const DummyIcon = () => null

const SAMPLE_SECTIONS = [
  {
    id: 'achats',
    label: 'Achats',
    icon: DummyIcon,
    items: [
      { id: 'a-f32', label: 'Réceptions F32', href: '/admin/achats?mode=consultations' },
    ],
  },
  {
    id: 'stock',
    label: 'Stock',
    icon: DummyIcon,
    items: [
      { id: 'stk-inv', label: 'Inventaire', href: '/admin/inventory?mode=conversion' },
      { id: 'pos-sync-health', label: 'Sync Health', href: '/admin/sync-health' },
    ],
  },
  {
    id: 'outils',
    label: 'Outils',
    icon: DummyIcon,
    items: [
      { id: 'o-telegram', label: 'Telegram', href: '/admin/settings?view=telegram' },
      { id: 'o-caisse', label: 'Caisse', href: '/admin/finance?quick=caisse' },
    ],
  },
  {
    id: 'utilisateurs',
    label: 'Utilisateurs',
    icon: DummyIcon,
    items: [
      { id: 'u-perms', label: 'Permissions', href: '/admin/permissions' },
    ],
  },
]

describe('desktop-shell-utils: active route & query param matching', () => {
  test('isMenuItemActive matches exact path and query params', () => {
    assert.equal(isMenuItemActive('/admin/settings?view=telegram', '/admin/settings', 'view=telegram'), true)
    assert.equal(isMenuItemActive('/admin/settings?view=telegram', '/admin/settings', 'view=achats'), false)
    assert.equal(isMenuItemActive('/admin/inventory?mode=conversion', '/admin/inventory', 'mode=conversion'), true)
    assert.equal(isMenuItemActive('/admin/finance?quick=caisse', '/admin/finance', 'quick=caisse'), true)
    assert.equal(isMenuItemActive('/admin/products', '/admin/products', ''), true)
    assert.equal(isMenuItemActive('/admin/products', '/admin/products', 'tab=1'), false)
  })

  test('sectionContainsHref detects nested items with matching query params', () => {
    assert.equal(sectionContainsHref(SAMPLE_SECTIONS, 'outils', '/admin/settings', 'view=telegram'), true)
    assert.equal(sectionContainsHref(SAMPLE_SECTIONS, 'outils', '/admin/settings', 'view=retours'), false)
    assert.equal(sectionContainsHref(SAMPLE_SECTIONS, 'stock', '/admin/inventory', 'mode=conversion'), true)
  })

  test('resolveSectionFromPath maps routes and POS query params accurately', () => {
    assert.equal(resolveSectionFromPath('/sales/new'), 'pos')
    assert.equal(resolveSectionFromPath('/admin/statistiques', 'view=pos_vente'), 'pos')
    assert.equal(resolveSectionFromPath('/admin/users/edit'), 'utilisateurs')
    assert.equal(resolveSectionFromPath('/admin/sales', 'mode=consultations'), 'ventes')
    assert.equal(resolveSectionFromPath('/admin/exchanges', 'mode=returns'), 'commandes')
    assert.equal(resolveSectionFromPath('/admin/achats', 'mode=consultations'), 'achats')
    assert.equal(resolveSectionFromPath('/admin/inventory', 'mode=conversion'), 'stock')
    assert.equal(resolveSectionFromPath('/admin/affectation', 'view=secteurs'), 'vendeurs')
    assert.equal(resolveSectionFromPath('/admin/settings', 'view=telegram'), 'outils')
    assert.equal(resolveSectionFromPath('/admin'), 'agences')
  })
})

describe('desktop-shell-utils: permission filtering & search', () => {
  test('filterMenuSections prevents unauthorized sections & items from leaking for non-admin', () => {
    const roles = getDefaultSalgesRoles()
    const magasinier = roles.find((r) => r.id === 'magasinier')
    assert.ok(magasinier)
    const filtered = filterMenuSections({
      sections: SAMPLE_SECTIONS,
      allowedSections: ['stock'],
      menuTree: magasinier.menuTree,
      isBypassAdmin: false,
      activeUsername: 'mag01',
      isAr: false,
      arLabels: {},
    })
    assert.equal(filtered.length, 1)
    assert.equal(filtered[0].id, 'stock')
    assert.ok(!filtered[0].items.some((i) => i.href === '/admin/sync-health'))
  })

  test('filterMenuSections allows all sections when admin bypass is active', () => {
    const filtered = filterMenuSections({
      sections: SAMPLE_SECTIONS,
      allowedSections: ['stock'],
      menuTree: SALGES_MENU_PERMISSIONS_TREE,
      isBypassAdmin: true,
      activeUsername: 'admin',
      isAr: true,
      arLabels: { achats: 'المشتريات' },
    })
    assert.equal(filtered.length, 4)
    assert.equal(filtered[0].label, 'المشتريات')
  })

  test('filterMenuTreeBySearch filters recursively by label', () => {
    const tree = [
      {
        id: 'parent',
        label: 'Paramètres',
        children: [
          { id: 'c1', label: 'Telegram Alerts', href: '/admin/settings?view=telegram' },
          { id: 'c2', label: 'Impression', href: '/admin/settings?view=impression' },
        ],
      },
    ]
    const res = filterMenuTreeBySearch(tree, 'telegram')
    assert.equal(res.length, 1)
    assert.equal(res[0].children?.length, 1)
    assert.equal(res[0].children?.[0].id, 'c1')
  })

  test('resolveVisibleTopRoles hides vendeur_pda and respects assigned roles', () => {
    const roles = getDefaultSalgesRoles()
    const adminVisible = resolveVisibleTopRoles(roles, true, ['admin'])
    assert.ok(!adminVisible.some((r) => r.id === 'vendeur_pda'))
    assert.ok(adminVisible.length >= 2)

    const magVisible = resolveVisibleTopRoles(roles, false, ['magasinier'])
    assert.deepEqual(magVisible.map((r) => r.id), ['magasinier'])
  })
})
