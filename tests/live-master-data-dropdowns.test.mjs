import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { mergeStringOptions } from '@/lib/master-data-utils'

const rootDir = path.resolve(import.meta.dirname, '..')

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(rootDir, relPath), 'utf8')
}

test('mergeStringOptions deduplicates case-insensitively, trims whitespace, and preserves priority order', () => {
  const merged = mergeStringOptions(
    ['  LAIT  ', 'YAOURT', ''],
    ['lait', 'FROMAGE', '  YAOURT  ', 'BEURRE'],
    '  SpecialClient-01  '
  )

  assert.deepEqual(merged, ['LAIT', 'YAOURT', 'FROMAGE', 'BEURRE', 'SpecialClient-01'])

  const withExistingCurrent = mergeStringOptions(['DEPOT', 'Selouane'], ['DEPOT'], 'depot')
  assert.deepEqual(withExistingCurrent, ['DEPOT', 'Selouane'])
})

test('sync-articles API route merges catalog seeds and families without exposing image blobs', () => {
  const src = readRepoFile('app/api/sync-articles/route.ts')
  assert.match(src, /SEED_T01_ARTICLES/)
  assert.match(src, /SEED_T00_FAMILLES/)
  assert.match(src, /getSharedFilePath\('shared-article-images\.json'\)/)
  assert.match(src, /families:\s*Array\.from\(familySet\)/)
  assert.doesNotMatch(src, /imageUrl\s*:/)
})

test('live master data hooks re-export mergeStringOptions and wire expected storage/API listeners', () => {
  const src = readRepoFile('lib/use-live-master-data.ts')
  for (const hookName of [
    'useLiveSuppliers',
    'useLiveClients',
    'useLiveBanks',
    'useLiveCaisses',
    'useLiveSectors',
    'useLiveEmballages',
    'useLiveAgencies',
    'useLiveVendeurs',
    'useLiveSystemUsers',
    'useLiveArticles',
  ]) {
    assert.ok(src.includes(`export function ${hookName}`), `Missing hook ${hookName}`)
  }
  assert.match(src, /fetch\('\/api\/sync-articles'\)/)
  assert.match(src, /getVendeursList/)

  const useLiveVendeursStart = src.indexOf('export function useLiveVendeurs(')
  assert.ok(useLiveVendeursStart !== -1, 'useLiveVendeurs hook must exist')
  const useLiveVendeursEnd = src.indexOf('\n}', useLiveVendeursStart)
  const useLiveVendeursSlice = src.slice(useLiveVendeursStart, useLiveVendeursEnd !== -1 ? useLiveVendeursEnd + 2 : useLiveVendeursStart + 250)
  assert.match(useLiveVendeursSlice, /getVendeursList\(\)/)
  assert.match(useLiveVendeursSlice, /salges_users_updated/)
  assert.match(useLiveVendeursSlice, /salges_vendeurs_updated/)
  assert.doesNotMatch(useLiveVendeursSlice, /sync-chauffeurs/)
  assert.doesNotMatch(useLiveVendeursSlice, /salges_agences_updated/)
})

test('VENDEUR comes exclusively from UTILISATEUR and TOURNEE exclusively from AGENCE', async () => {
  const store = new Map()
  const prevWindow = globalThis.window
  const prevLocalStorage = globalThis.localStorage
  const prevCustomEvent = globalThis.CustomEvent

  const mockStorage = {
    getItem(key) {
      return store.has(key) ? store.get(key) : null
    },
    setItem(key, value) {
      store.set(key, String(value))
    },
    removeItem(key) {
      store.delete(key)
    },
    clear() {
      store.clear()
    },
  }

  class MockCustomEvent {
    constructor(type, init = {}) {
      this.type = type
      this.detail = init.detail
    }
  }

  globalThis.localStorage = mockStorage
  globalThis.CustomEvent = MockCustomEvent
  globalThis.window = {
    localStorage: mockStorage,
    dispatchEvent() {
      return true
    },
  }

  try {
    const {
      getAllSystemUsers,
      getAllSystemAgencies,
      getTourneesFromAgencies,
      markClientAgenciesHydrated,
    } = await import('../lib/user-agencies.ts')
    const { getVendeursList } = await import('../lib/user-vendeurs.ts')
    const { safeLocalStorageRemoveItem } = await import('../lib/safe-storage.ts')

    markClientAgenciesHydrated()

    mockStorage.setItem(
      'salges_quick_agences',
      JSON.stringify([
        {
          id: 'ag-t901',
          nom: 'T901:TOURNEE TEST AGENCE',
          ste: '1',
          minCommande: '0',
          active: true,
          agencyType: 'camion',
        },
        {
          id: 'ag-t902',
          nom: 'T902:TOURNEE INACTIVE AGENCE',
          ste: '1',
          minCommande: '0',
          active: false,
          agencyType: 'camion',
        },
        {
          id: 'ag-dep1',
          nom: 'DEPOT RECEPTION TEST',
          ste: '1',
          minCommande: '0',
          active: true,
          isDepot: true,
          isAchat: true,
          agencyType: 'depot_achats',
        },
      ])
    )
    mockStorage.setItem(
      'salges_users_list',
      JSON.stringify([
        {
          id: 'u-v901',
          username: 'VENDEUR TEST',
          fullName: 'VENDEUR TEST UTILISATEUR',
          role: 'seller',
          type: 'VENDEUR',
          sellerCode: '901',
          defaultAgency: '01:SIEGE',
          active: true,
        },
        {
          id: 'u-v902-inactive',
          username: 'VENDEUR INACTIF',
          fullName: 'VENDEUR INACTIF',
          role: 'seller',
          type: 'VENDEUR',
          sellerCode: '902',
          active: false,
        },
        {
          id: 'u-op',
          username: 'OPERATEUR COLON',
          fullName: 'OPERATEUR AVEC COLON',
          role: 'operator',
          type: 'OPERATEUR',
          defaultAgency: '999:AGENCE OPERATEUR',
          active: true,
        },
        {
          id: 'u-mag',
          username: 'MAGASINIER COLON',
          fullName: 'MAGASINIER TEST',
          role: 'magasinier',
          type: 'MAGASINIER',
          defaultAgency: '888:DEPOT MAGASIN',
          active: true,
        },
        {
          id: 'u-admin',
          username: 'ADMIN COLON',
          fullName: 'ADMIN TEST',
          role: 'admin',
          type: 'ADMIN',
          defaultAgency: '777:SIEGE ADMIN',
          active: true,
        },
        {
          id: 'u-compta',
          username: 'COMPTABLE COLON',
          fullName: 'COMPTABLE TEST',
          role: 'comptable',
          type: 'COMPTABLE',
          defaultAgency: '666:COMPTA AGENCE',
          active: true,
        },
      ])
    )

    try {
      const agencies = getAllSystemAgencies()
      assert.ok(agencies.includes('T901:TOURNEE TEST AGENCE'))

      const users = getAllSystemUsers()
      assert.ok(
        !users.some((u) => u.sellerCode === 'T901' || u.defaultAgency === 'T901:TOURNEE TEST AGENCE'),
        'getAllSystemUsers must not fabricate VENDEUR users from AGENCE'
      )

      const vendeurs = getVendeursList()
      const vendeurCodes = vendeurs.map((v) => v.code)
      const vendeurUsernames = vendeurs.map((v) => v.nom)
      assert.ok(vendeurCodes.includes('901'), 'Active VENDEUR from UTILISATEUR must be present')
      assert.ok(!vendeurCodes.includes('902'), 'Inactive VENDEUR must be excluded')
      assert.ok(
        !vendeurCodes.includes('999') && !vendeurUsernames.includes('OPERATEUR COLON'),
        'OPERATEUR with ":" in defaultAgency must not leak into VENDEUR list'
      )
      assert.ok(
        !vendeurCodes.includes('888') && !vendeurUsernames.includes('MAGASINIER COLON'),
        'MAGASINIER with ":" in defaultAgency must not leak into VENDEUR list'
      )
      assert.ok(
        !vendeurCodes.includes('777') && !vendeurUsernames.includes('ADMIN COLON'),
        'ADMIN with ":" in defaultAgency must not leak into VENDEUR list'
      )
      assert.ok(
        !vendeurCodes.includes('666') && !vendeurUsernames.includes('COMPTABLE COLON'),
        'COMPTABLE with ":" in defaultAgency must not leak into VENDEUR list'
      )
      assert.ok(
        !vendeurs.some((v) => v.displayLabel.includes('TOURNEE TEST AGENCE')),
        'AGENCE entries must never appear in getVendeursList'
      )

      const tournees = getTourneesFromAgencies()
      assert.ok(
        tournees.some((t) => t.codeTournee === 'T901'),
        'TOURNEE must come from AGENCE table (salges_quick_agences)'
      )
      assert.ok(
        !tournees.some((t) => t.codeTournee === 'T902'),
        'Inactive AGENCE entry must not appear as active TOURNEE'
      )
      assert.ok(
        !tournees.some((t) => t.codeTournee === 'DEPOT RECEPTION TEST'),
        'Reception-only AGENCE entry must not appear in TOURNEE list'
      )
      assert.ok(
        !tournees.some((t) => t.codeTournee === '901' || t.tournee.includes('VENDEUR TEST UTILISATEUR')),
        'UTILISATEUR VENDEUR entries must not leak into TOURNEE list'
      )
    } finally {
      safeLocalStorageRemoveItem('salges_quick_agences')
      safeLocalStorageRemoveItem('salges_users_list')
    }
  } finally {
    if (prevWindow === undefined) delete globalThis.window
    else globalThis.window = prevWindow
    if (prevLocalStorage === undefined) delete globalThis.localStorage
    else globalThis.localStorage = prevLocalStorage
    if (prevCustomEvent === undefined) delete globalThis.CustomEvent
    else globalThis.CustomEvent = prevCustomEvent
  }
})

test('Desktop and POS lib/user-agencies.ts isolate UTILISATEUR from AGENCE consistently', async () => {
  const fs = await import('node:fs')
  const path = await import('node:path')
  const { fileURLToPath } = await import('node:url')

  const here = path.dirname(fileURLToPath(import.meta.url))
  const desktopSrc = readRepoFile('lib/user-agencies.ts')
  const posPath = [
    path.resolve(here, '../../SALGES_pos/lib/user-agencies.ts'),
    path.resolve(here, '../../lib/user-agencies.ts'),
  ].find((p) => fs.existsSync(p))

  const targets = [['Desktop', desktopSrc]]
  if (posPath) {
    targets.push(['POS', fs.readFileSync(posPath, 'utf8')])
  }

  for (const [label, src] of targets) {
    const start = src.indexOf('export function getAllSystemUsers()')
    assert.ok(start !== -1, `${label} must define getAllSystemUsers()`)
    const fnBody = src.slice(start, start + 2500)
    assert.doesNotMatch(
      fnBody,
      /getAllSystemAgencies\s*\(/,
      `${label} getAllSystemUsers() must not read getAllSystemAgencies() to synthesize VENDEUR users`
    )
    assert.match(fnBody, /salges_users_list/, `${label} getAllSystemUsers() must read UTILISATEUR (salges_users_list)`)
  }

  const desktopTourneesStart = desktopSrc.indexOf('export function getTourneesFromAgencies()')
  assert.ok(desktopTourneesStart !== -1)
  const desktopTourneesBody = desktopSrc.slice(desktopTourneesStart, desktopTourneesStart + 1200)
  assert.match(desktopTourneesBody, /getSalesTourneeAgencies\s*\(|getAgenciesTable\s*\(/)
})

test('admin pages and modals consume live master data hooks rather than static-only selects', () => {
  const checkedFiles = [
    ['app/admin/commissions/page.tsx', /useLiveAgencies\(\)/, /comercModelOptions/],
    ['app/sales/new/page.tsx', /useLiveAgencies\(\)/, /useLiveClients\(/],
    ['app/admin/cheques/page.tsx', /useLiveSystemUsers\(\)/, /selectedYear/],
    ['app/admin/exchanges/page.tsx', /useLiveAgencies\(\)/, /useLiveArticles\(\)/],
    ['app/admin/inventory/page.tsx', /useAdminInventoryController\(/, /InventoryTable/],
    ['hooks/useAdminInventoryController.ts', /useLiveArticles\(\)/, /mInvArticleOptions/],
    ['app/admin/production/page.tsx', /useLiveAgencies\(\)/, /finishedProductsOptions/],
    ['app/admin/services/page.tsx', /useLiveArticles\(\)/, /familleOptions/],
    ['app/admin/situations/page.tsx', /useLiveAgencies\(\)/, /useLiveCaisses\(\)/],
    ['app/admin/loading/page.tsx', /useLoadingController\(/, /LoadingTopToolbar/],
    ['hooks/useLoadingController.ts', /useLiveArticles\(\)/, /vehiculeOptions/],
    ['app/admin/users/edit/page.tsx', /useUserEditController\(/, /UserConfigModals/],
    ['hooks/useUserEditController.ts', /useLiveAgencies\(\)/, /liveFamilyOptions/],
    ['app/admin/tarifs/page.tsx', /useLiveClients\(/, /useLiveArticles\(\)/],
    ['app/admin/statistiques/achats/page.tsx', /useLiveSuppliers\(/, /useLiveArticles\(\)/],
    ['app/admin/statistiques/ventes/page.tsx', /useLiveClients\(/, /useLiveVendeurs\(\)/],
    ['components/achats/F46AbimesModal.tsx', /useLiveArticles\(\)/, /availableArticles/],
    ['components/achats/F47RedressementModal.tsx', /useLiveSystemUsers\(\)/, /controleursOptions/],
    ['components/achats/H15FrigoModal.tsx', /useLiveAgencies\(\)/, /frigoOptions/],
    ['components/admin/T01ArticlesAccessForm.tsx', /useLiveEmballages\(\)/, /useLiveSuppliers\(/],
  ]

  for (const [relPath, firstPattern, secondPattern] of checkedFiles) {
    const src = readRepoFile(relPath)
    assert.match(src, firstPattern, `${relPath} should match ${firstPattern}`)
    assert.match(src, secondPattern, `${relPath} should match ${secondPattern}`)
  }
})

test('Fournisseur dropdowns read from unified table and react cleanly to mutations without ghost hardcoded rows', async () => {
  const store = new Map()
  const prevWindow = globalThis.window
  const prevLocalStorage = globalThis.localStorage
  const prevCustomEvent = globalThis.CustomEvent
  const prevFetch = globalThis.fetch

  const mockStorage = {
    getItem(key) {
      return store.has(key) ? store.get(key) : null
    },
    setItem(key, value) {
      store.set(key, String(value))
    },
    removeItem(key) {
      store.delete(key)
    },
    clear() {
      store.clear()
    },
  }

  class MockCustomEvent {
    constructor(type, init = {}) {
      this.type = type
      this.detail = init.detail
    }
  }

  globalThis.localStorage = mockStorage
  globalThis.CustomEvent = MockCustomEvent
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ success: true }) })
  globalThis.window = {
    localStorage: mockStorage,
    dispatchEvent() {
      return true
    },
  }

  try {
    const {
      getSuppliersList,
      getPurchaseSuppliers,
      saveSuppliersList,
      resolveDisplaySupplier,
      markClientSuppliersHydrated,
    } = await import('../lib/user-suppliers.ts')
    const { safeLocalStorageRemoveItem } = await import('../lib/safe-storage.ts')

    markClientSuppliersHydrated()

    try {
      saveSuppliersList([
        {
          id: 'sup-test-1',
          code: 'TST01',
          name: 'FOURNISSEUR UNIFIE TEST',
          nom: 'Fournisseur Unifié Test',
          active: true,
          isAchat: true,
          balance: 0,
        },
        {
          id: 'sup-test-inactive',
          code: 'TST02',
          name: 'FOURNISSEUR INACTIF TEST',
          nom: 'Fournisseur Inactif Test',
          active: false,
          isAchat: true,
          balance: 0,
        },
      ])

      const allUnified = getSuppliersList()
      assert.deepEqual(
        allUnified.map((s) => s.nom),
        ['Fournisseur Unifié Test', 'Fournisseur Inactif Test']
      )
      assert.ok(
        !allUnified.some((s) => s.name.includes('DANONE') || s.name.includes('FROMAGERIES BEL')),
        'Unified supplier table must not inject unstored defaults when table is saved'
      )

      const purchaseList = getPurchaseSuppliers()
      assert.deepEqual(
        purchaseList.map((s) => s.nom),
        ['Fournisseur Unifié Test']
      )
      assert.equal(resolveDisplaySupplier(''), 'Fournisseur Unifié Test')
      assert.equal(resolveDisplaySupplier('TST01'), 'Fournisseur Unifié Test')
      assert.equal(resolveDisplaySupplier('FOURNISSEUR UNIFIE TEST'), 'Fournisseur Unifié Test')
      assert.equal(resolveDisplaySupplier('HISTORIQUE ARCHIVE'), 'HISTORIQUE ARCHIVE')

      // Explicitly emptying the table must stay empty rather than reverting to DEFAULT_SUPPLIERS
      saveSuppliersList([])
      assert.deepEqual(getSuppliersList(), [])
      assert.deepEqual(getPurchaseSuppliers(), [])
      assert.equal(resolveDisplaySupplier(''), '')
    } finally {
      safeLocalStorageRemoveItem('salges_fournisseurs')
    }
  } finally {
    if (prevWindow === undefined) delete globalThis.window
    else globalThis.window = prevWindow
    if (prevLocalStorage === undefined) delete globalThis.localStorage
    else globalThis.localStorage = prevLocalStorage
    if (prevCustomEvent === undefined) delete globalThis.CustomEvent
    else globalThis.CustomEvent = prevCustomEvent
    if (prevFetch === undefined) delete globalThis.fetch
    else globalThis.fetch = prevFetch
  }
})

test('Single unified fournisseur source contract across backend actions and all fournisseur UI screens', () => {
  const actionsSuppliersSrc = readRepoFile('lib/actions/suppliers.ts')
  assert.doesNotMatch(actionsSuppliersSrc, /data_suppliers\.json/)
  assert.match(actionsSuppliersSrc, /getSharedFilePath\('shared-suppliers\.json'\)/)
  assert.match(actionsSuppliersSrc, /writeJsonAtomically/)

  const adminFournSrc = readRepoFile('app/admin/fournisseurs/page.tsx')
  assert.doesNotMatch(adminFournSrc, /INITIAL_DEFAULT_SUPPLIERS/)
  assert.match(adminFournSrc, /saveSuppliersListAsync/)
  assert.match(adminFournSrc, /salges_fournisseurs_updated/)
  assert.match(adminFournSrc, /salges_suppliers_updated/)

  const screenContracts = [
    ['app/admin/achats/facturation/page.tsx', [/useLiveSuppliers\(/], [/FROMAGERIES BEL/]],
    ['app/admin/achats/importation/page.tsx', [/useLiveSuppliers\(/], [/DANONE INTERNATIONALE/]],
    ['app/admin/comptabilite/delettrage/page.tsx', [/useLiveSuppliers\(/], [/FOURNISSEURS_LIST/]],
    ['app/admin/comptabilite/lettrage/page.tsx', [/useLiveSuppliers\(/], [/DANONE_MAIN/]],
    [
      'app/admin/comptabilite/fournisseurs/page.tsx',
      [/getSuppliersList\(/, /salges_fournisseurs_updated/, /salges_suppliers_updated/],
      [/DANONE_FOURNISSEURS/],
    ],
    ['app/admin/situations/page.tsx', [/useLiveSuppliers\(/], [/COMPTES_FOURNISSEURS/]],
    [
      'app/admin/cheques/page.tsx',
      [/getSuppliersList\(/, /salges_fournisseurs_updated/, /salges_suppliers_updated/],
      [/FOURNISSEURS_LIST/],
    ],
    [
      'app/admin/statistiques/achats/page.tsx',
      [/useLiveSuppliers\(/, /effectiveSuppliers\.map/, /salges_suppliers_updated/, /salges_fournisseurs_updated/],
      [],
    ],
    [
      'app/admin/achats/page.tsx',
      [/useAchatsController\(/],
      [/useState<string>\('Centrale laitiére'\)/, /p\.fournisseur \|\| 'Centrale laitiére'/],
    ],
    [
      'hooks/useAchatsController.ts',
      [/getPurchaseSuppliers\(/, /salges_suppliers_updated/, /salges_fournisseurs_updated/],
      [/useState<string>\('Centrale laitiére'\)/, /p\.fournisseur \|\| 'Centrale laitiére'/],
    ],
    [
      'app/admin/achats/avoirs/page.tsx',
      [/getPurchaseSuppliers\(/, /salges_suppliers_updated/],
      [/useState<string>\('CENTRALE DANONE'\)/],
    ],
    [
      'app/admin/achats/commandes/page.tsx',
      [/getPurchaseSuppliers\(/, /salges_suppliers_updated/],
      [/useState\('CENTRALE DANONE'\)/],
    ],
    [
      'components/admin/ArticlesCatalogWorkspace.tsx',
      [/getSuppliersList\(/, /salges_fournisseurs_updated/, /salges_suppliers_updated/],
      [],
    ],
    ['components/achats/F32ReceptionParMoisModal.tsx', [/useLiveSuppliers\(/], [/<option value="Centrale laitiére">/]],
    ['components/achats/F32RendusAgenceView.tsx', [/useLiveSuppliers\(/, /<select[\s\S]*Codefournisseur/], []],
    ['components/achats/F32RecapReceptionsModal.tsx', [/F32RecapContextParameters/], []],
    ['components/achats/f32-recap/F32RecapHeaderAndFilters.tsx', [/sup\.nom \|\| sup\.name/, /\(Archivé\)/], []],
    [
      'components/admin/F18JournalDesVentesAccessForm.tsx',
      [/useLiveSuppliers\(/],
      [/FROMAGERIE DES DOUKKALA/, /CENTRALE LAITIERE/],
    ],
    ['components/admin/T01ArticlesAccessForm.tsx', [/useLiveSuppliers\(/], [/T01_FOURNISSEURS_OPTIONS/]],
    ['app/admin/transfers/page.tsx', [/useLiveSuppliers\(/, /<select[\s\S]*transportFournisseur/, /<select[\s\S]*bruSupplier/], []],
  ]

  for (const [relPath, requiredPatterns, forbiddenPatterns] of screenContracts) {
    const src = readRepoFile(relPath)
    for (const pattern of requiredPatterns) {
      assert.match(src, pattern, `${relPath} must match ${pattern}`)
    }
    for (const pattern of forbiddenPatterns) {
      assert.doesNotMatch(src, pattern, `${relPath} must not contain ${pattern}`)
    }
  }
})

test('Commerce and Achats-Stock article screens maintain strict domain column separation', async () => {
  const { COMMERCE_TABLE_COLUMNS, ACHATS_STOCK_TABLE_COLUMNS } = await import(
    '../lib/articles-catalog-data.ts'
  )
  const commerceIds = new Set(COMMERCE_TABLE_COLUMNS.map((c) => c.id))
  const achatsStockIds = new Set(ACHATS_STOCK_TABLE_COLUMNS.map((c) => c.id))

  for (const forbidden of ['PA', 'TVA', 'Marge2', 'PMP', 'Stock', 'StockMin', 'Fournisseur']) {
    assert.equal(commerceIds.has(forbidden), false, `Commerce table must hide ${forbidden}`)
  }
  for (const required of ['Fournisseur', 'PA', 'TVA', 'Marge2', 'PMP', 'Stock', 'StockMin']) {
    assert.equal(achatsStockIds.has(required), true, `Achats/Stock table must include ${required}`)
  }
  for (const forbidden of ['PrixVente', 'PrixMin', 'POSName', 'CodeBarre', 'QTenPromo']) {
    assert.equal(achatsStockIds.has(forbidden), false, `Achats/Stock table must hide ${forbidden}`)
  }
})

test('fr/ar translation leaves stored table data untouched in both directions and rejects tbody data cells', async () => {
  const { pathToFileURL } = await import('node:url')
  const { translateFrToAr, translateArToFr } = await import('../lib/i18n/fr-ar-dictionary.ts')
  const candidatePosDicts = [
    path.resolve(rootDir, '../SALGES_pos/lib/i18n/fr-ar-dictionary.ts'),
    path.resolve(rootDir, '../lib/i18n/fr-ar-dictionary.ts'),
  ]
  const posDictPath = candidatePosDicts.find((p) => fs.existsSync(p))
  const posDict = posDictPath ? await import(pathToFileURL(posDictPath).href) : null
  const posTranslateFrToAr = posDict?.translateFrToAr
  const posTranslateArToFr = posDict?.translateArToFr

  const frenchTableData = [
    'YAOURT',
    'LAIT',
    'FROMAGE',
    '1010 LP SALIM ELO 47CL',
    'CENTRALE DANONE',
    'FROMAGERIES BEL',
    '105: SAID KENCHOUR',
    'Épicerie Al Amal',
    'S01 - Nador Centre',
    'Beni Enssar',
    'DEPOT CENTRAL',
    'DEPOT BOUZAZAR',
    'C. A LAIT',
    'Banque Populaire Nador',
  ]

  for (const val of frenchTableData) {
    assert.equal(
      translateFrToAr(val),
      val,
      `Desktop: Stored French table data "${val}" must remain unchanged in Arabic mode`
    )
    if (posTranslateFrToAr) {
      assert.equal(
        posTranslateFrToAr(val),
        val,
        `POS: Stored French table data "${val}" must remain unchanged in Arabic mode`
      )
    }
  }

  const arabicAndBilingualTableData = [
    'بقالة الأمل',
    'حليب سليم',
    'BOUTIQUE حانوت',
    'CAFE مقهى',
    'SUPERETTE سوبيرمارشي',
    'AROUIT Per02 وزاج',
    'imad talhaoui لديه ثلاجة كبيرة',
    'ART.N: شارع الحسن الثاني',
    'لم تزره منذ 14 يوم',
    'صندوق التوفير',
  ]

  for (const val of arabicAndBilingualTableData) {
    assert.equal(
      translateArToFr(val),
      val,
      `Desktop: Stored Arabic/bilingual table data "${val}" must remain unchanged in French mode`
    )
    if (posTranslateArToFr) {
      assert.equal(
        posTranslateArToFr(val),
        val,
        `POS: Stored Arabic/bilingual table data "${val}" must remain unchanged in French mode`
      )
    }
  }

  // Standard UI chrome labels must still translate cleanly in both directions
  assert.equal(translateFrToAr('Enregistrer'), 'حفظ')
  assert.equal(translateFrToAr('Fournisseur * :'), 'المورد * :')
  assert.equal(translateArToFr('حفظ'), 'Enregistrer')
  assert.equal(translateArToFr('التاريخ'), 'Date')
  if (posTranslateFrToAr && posTranslateArToFr) {
    assert.equal(posTranslateFrToAr('Enregistrer'), 'حفظ')
    assert.equal(posTranslateFrToAr('Fournisseur * :'), 'المورد * :')
    assert.equal(posTranslateArToFr('حفظ'), 'Enregistrer')
    assert.equal(posTranslateArToFr('التاريخ'), 'Date')
  }

  const desktopCtx = readRepoFile('lib/context/LanguageContext.tsx')
  assert.match(desktopCtx, /parentEl\.closest\("tbody"\)/)
  assert.match(desktopCtx, /!parentEl\.closest\("button"\)/)
  assert.match(desktopCtx, /!parentEl\.closest\("td\[colspan\]"\)/)

  const posCtxPath = [
    path.resolve(rootDir, '../SALGES_pos/lib/context/LanguageContext.tsx'),
    path.resolve(rootDir, '../lib/context/LanguageContext.tsx'),
  ].find((p) => fs.existsSync(p))
  if (posCtxPath) {
    const posCtx = fs.readFileSync(posCtxPath, 'utf8')
    assert.match(posCtx, /parentEl\.closest\("tbody"\)/)
    assert.match(posCtx, /!parentEl\.closest\("button"\)/)
    assert.match(posCtx, /!parentEl\.closest\("td\[colspan\]"\)/)
  }

  const emballageSubViews = readRepoFile('components/admin/FGeneralEmballageSubViews.tsx')
  assert.doesNotMatch(emballageSubViews, /col\.labelAr/)
})

test('New master tables (charges, ops-banque, remarques, client-types) persist, emit live events, and wire all dropdown screens', async () => {
  const financeScreens = [
    ['app/admin/finance/charges/page.tsx', [/saveChargesListAsync/, /salges_charges_updated/]],
    ['app/admin/finance/operations-bancaires/page.tsx', [/saveOpsBanqueAndModesAsync/, /salges_ops_banque_updated/, /salges_payment_modes_updated/]],
    ['app/admin/finance/remarques-visites/page.tsx', [/saveRemarquesAndAvariesAsync/, /salges_remarques_updated/, /salges_motifs_avaries_updated/]],
    ['app/admin/finance/types-clients/page.tsx', [/saveClientTypesListAsync/, /salges_client_types_updated/]],
    ['app/admin/finance/page.tsx', [/\/admin\/finance\/types-clients/]],
  ]
  for (const [relPath, patterns] of financeScreens) {
    const src = readRepoFile(relPath)
    for (const pattern of patterns) {
      assert.match(src, pattern, `${relPath} must match ${pattern}`)
    }
  }

  // Zero hardcoded placeholder options remain in Tarifs & wired screens use live hooks + Gérer ↗ links
  const tarifsSrc = readRepoFile('app/admin/tarifs/page.tsx')
  assert.doesNotMatch(tarifsSrc, /<option value="s">s<\/option>/)
  assert.match(tarifsSrc, /useLiveClientTypes\(/)
  assert.match(tarifsSrc, /\/admin\/finance\/types-clients/)

  const wiredContracts = [
    ['app/admin/comptabilite/caisse/page.tsx', [/useLiveCharges\(/, /useLiveCaisses\(/, /useLiveBanks\(/, /useLiveClients\(/, /useLiveSuppliers\(/]],
    ['app/admin/ventes/facturation/page.tsx', [/useLivePaymentModes\(/, /useLiveClients\(/, /useLiveAgencies\(/]],
    ['components/admin/FicheTarifsModal.tsx', [/useLiveClientTypes\(/, /useLiveArticles\(/]],
    ['app/admin/clients/page.tsx', [/useAdminClientsController\(/]],
    ['hooks/useAdminClientsController.ts', [/useLiveClientTypes\(/, /useLiveSectors\(/, /saveClientTypesListAsync/]],
    ['app/admin/affectation/page.tsx', [/useLiveClientTypes\(/]],
    ['app/admin/statistiques/ventes/page.tsx', [/useLiveClientTypes\(/]],
    ['app/admin/users/edit/page.tsx', [/useUserEditController\(/]],
    ['hooks/useUserEditController.ts', [/useLiveClientTypes\(/]],
    ['app/admin/exchanges/page.tsx', [/useLiveMotifsAvaries\(/]],
    ['app/admin/achats/avoirs/page.tsx', [/useLiveMotifsAvaries\(/]],
    ['app/admin/transfers/page.tsx', [/useLiveMotifsAvaries\(/]],
    ['app/admin/ventes/commandes/page.tsx', [/useLiveRemarques\(/, /useLivePaymentModes\(/]],
    ['app/admin/achats/facturation/page.tsx', [/useLivePaymentModes\(/]],
    ['app/admin/comptabilite/clients/page.tsx', [/useLivePaymentModes\(/]],
    ['app/admin/comptabilite/fournisseurs/page.tsx', [/useLivePaymentModes\(/]],
    ['app/admin/comptabilite/impaye/page.tsx', [/useLivePaymentModes\(/]],
    ['app/admin/ventes/avoirs/page.tsx', [/useLiveSystemUsers\(/]],
  ]
  for (const [relPath, patterns] of wiredContracts) {
    const src = readRepoFile(relPath)
    for (const pattern of patterns) {
      assert.match(src, pattern, `${relPath} must match ${pattern}`)
    }
  }

  const posBaseDir = [
    path.resolve(rootDir, '../SALGES_pos'),
    path.resolve(rootDir, '..'),
  ].find((dir) => fs.existsSync(path.join(dir, 'app', 'expenses', 'page.tsx')))

  if (posBaseDir) {
    for (const [posRelPath, regex] of [
      ['app/expenses/page.tsx', /\/api\/sync-charges/],
      ['app/exchanges/page.tsx', /\/api\/sync-remarques/],
      ['app/clients/new/page.tsx', /\/api\/sync-client-types/],
      ['app/(dashboard)/returns/page.tsx', /\/api\/sync-remarques/],
    ]) {
      const posSrc = fs.readFileSync(path.resolve(posBaseDir, posRelPath), 'utf8')
      assert.match(posSrc, regex, `SALGES_pos/${posRelPath} must match ${regex}`)
    }
  }

  // Test CRUD & live event emission in node for the 4 new modules
  const prevWindow = globalThis.window
  const prevLocalStorage = globalThis.localStorage
  const prevCustomEvent = globalThis.CustomEvent
  const prevFetch = globalThis.fetch

  const store = new Map()
  const eventsDispatched = []
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)) },
    removeItem: (k) => { store.delete(k) },
  }
  globalThis.CustomEvent = class {
    constructor(type, init) {
      this.type = type
      this.detail = init?.detail
    }
  }
  globalThis.window = {
    dispatchEvent: (ev) => { eventsDispatched.push(ev.type) },
  }
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ success: true }) })

  try {
    const { saveChargesListAsync, getChargesList } = await import('../lib/user-charges.ts')
    const { saveOpsBanqueAndModesAsync, getOpsBanqueList, getPaymentModesList } = await import('../lib/user-ops-banque.ts')
    const { saveRemarquesAndAvariesAsync, getRemarquesList, getMotifsAvariesList } = await import('../lib/user-remarques.ts')
    const { saveClientTypesListAsync, getClientTypesList } = await import('../lib/user-client-types.ts')

    await saveChargesListAsync([{ id: 'ch-test', nom: 'Test Carburant', compte: '6022', isChargeAchat: true, active: true }])
    assert.equal(getChargesList()[0].nom, 'Test Carburant')

    await saveOpsBanqueAndModesAsync({ operations: ['OP TEST'], paymentModes: ['MODE TEST'] })
    assert.deepEqual(getOpsBanqueList(), ['OP TEST'])
    assert.deepEqual(getPaymentModesList(), ['MODE TEST'])

    await saveRemarquesAndAvariesAsync({ visiteRemarques: ['Visite Test'], motifsAvaries: ['Motif Test'] })
    assert.deepEqual(getRemarquesList(), ['Visite Test'])
    assert.deepEqual(getMotifsAvariesList(), ['Motif Test'])

    await saveClientTypesListAsync([{ id: 'ct-t', code: 'TEST', nom: 'Client Test', nomAr: 'تجريبي', tarifTier: 'gros', active: true }])
    assert.equal(getClientTypesList()[0].nom, 'Client Test')

    for (const evName of [
      'salges_charges_updated',
      'salges_ops_banque_updated',
      'salges_payment_modes_updated',
      'salges_remarques_updated',
      'salges_motifs_avaries_updated',
      'salges_client_types_updated',
    ]) {
      assert.ok(eventsDispatched.includes(evName), `Missing event dispatch: ${evName}`)
    }
  } finally {
    if (prevWindow === undefined) delete globalThis.window
    else globalThis.window = prevWindow
    if (prevLocalStorage === undefined) delete globalThis.localStorage
    else globalThis.localStorage = prevLocalStorage
    if (prevCustomEvent === undefined) delete globalThis.CustomEvent
    else globalThis.CustomEvent = prevCustomEvent
    if (prevFetch === undefined) delete globalThis.fetch
    else globalThis.fetch = prevFetch
  }
})
