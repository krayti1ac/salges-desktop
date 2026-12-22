import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const rootDir = path.resolve(import.meta.dirname, '..')

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(rootDir, relPath), 'utf8')
}

test('backup restore aligns storage keys and dispatches unified cross-screen events', () => {
  const src = readRepoFile('lib/salges-backup-service.ts')
  assert.match(src, /suppliers:\s*'salges_fournisseurs'/)
  assert.match(src, /emballages:\s*'salges_quick_emballages'/)
  assert.match(src, /caisses:\s*'salges_quick_caisses'/)
  assert.match(src, /clients:\s*'salges_clients_data'/)
  assert.match(src, /safeLocalStorageSetItem\('salges_clients_list'/)

  for (const eventName of [
    'salges_agences_updated',
    'salges_fournisseurs_updated',
    'salges_suppliers_updated',
    'salges_clients_updated',
    'salges_articles_updated',
    'salges_familles_updated',
    'salges_users_updated',
    'salges_vendeurs_updated',
    'salges_system_params_updated',
  ]) {
    assert.ok(src.includes(eventName), `Backup restore should dispatch ${eventName}`)
  }
})

test('supplier stores and consumers unify salges_fournisseurs_updated and salges_suppliers_updated', () => {
  for (const relPath of [
    'lib/user-suppliers.ts',
    'app/admin/fournisseurs/page.tsx',
    'app/admin/statistiques/achats/page.tsx',
    'hooks/useF32RecapController.ts',
    'lib/use-live-master-data.ts',
  ]) {
    const src = readRepoFile(relPath)
    assert.match(src, /salges_fournisseurs_updated/, `${relPath} missing salges_fournisseurs_updated`)
    assert.match(src, /salges_suppliers_updated/, `${relPath} missing salges_suppliers_updated`)
  }
  const f32ModalSrc = readRepoFile('components/achats/F32RecapReceptionsModal.tsx')
  assert.match(f32ModalSrc, /useF32RecapController\(/, 'F32RecapReceptionsModal must delegate to useF32RecapController')
})

test('clients and affectation synchronize salges_clients_data and salges_clients_list with events', () => {
  const userClients = readRepoFile('lib/user-clients.ts')
  assert.match(userClients, /safeLocalStorageSetItem\('salges_clients_list'/)
  assert.match(userClients, /safeLocalStorageGetItem\('salges_clients_list'\)/)

  const clientsPage = [
    readRepoFile('app/admin/clients/page.tsx'),
    readRepoFile('hooks/useAdminClientsController.ts'),
  ].join('\n')
  assert.match(clientsPage, /safeLocalStorageSetItem\('salges_clients_data'/)
  assert.match(clientsPage, /salges_clients_updated/)

  const affectationPage = readRepoFile('app/admin/affectation/page.tsx')
  assert.match(affectationPage, /safeLocalStorageSetItem\('salges_clients_data'/)
  assert.match(affectationPage, /salges_clients_updated/)
  assert.match(affectationPage, /salges_affectations_updated/)
  assert.match(affectationPage, /salges_sectors_updated/)
})

test('articles, families, POS caisse, and sales consultations stay coordinated', () => {
  const masterData = readRepoFile('lib/use-live-master-data.ts')
  assert.match(masterData, /export function notifyArticlesUpdated/)

  const productsPage = readRepoFile('app/admin/products/page.tsx')
  assert.match(productsPage, /ArticlesCatalogWorkspace/)
  assert.match(productsPage, /screenMode="commerce"/)

  const achatsStockPage = readRepoFile('app/admin/products/achats-stock/page.tsx')
  assert.match(achatsStockPage, /ArticlesCatalogWorkspace/)
  assert.match(achatsStockPage, /screenMode="achats_stock"/)

  const articlesWorkspace = readRepoFile('components/admin/ArticlesCatalogWorkspace.tsx')
  assert.match(articlesWorkspace, /notifyArticlesUpdated/)
  assert.match(articlesWorkspace, /salges_familles_updated/)

  const marquesModal = readRepoFile('components/admin/MarquesModal.tsx')
  assert.match(marquesModal, /salges_marques_updated/)
  assert.match(marquesModal, /salges_familles_updated/)

  const posNewPage = readRepoFile('app/sales/new/page.tsx')
  assert.match(posNewPage, /\/api\/sync-articles/)
  assert.doesNotMatch(posNewPage, /\/api\/products\b/)
  assert.match(posNewPage, /salges_articles_updated/)
  assert.match(posNewPage, /salges_pos_sales_updated/)

  const adminSalesModule = [
    readRepoFile('app/admin/sales/page.tsx'),
    readRepoFile('hooks/useAdminSalesController.ts'),
  ].join('\n')
  assert.match(adminSalesModule, /\/api\/sync-pos-sales/)
  assert.match(adminSalesModule, /salges_pos_sales_updated/)

  const promosPage = readRepoFile('app/admin/promotions/page.tsx')
  assert.match(promosPage, /salges_promotions_updated/)
})

test('users, shell agencies, finance lists, and banques comptabilite emit and listen to live events', () => {
  const usersPage = readRepoFile('app/admin/users/page.tsx')
  assert.match(usersPage, /salges_users_updated/)
  assert.match(usersPage, /salges_vendeurs_updated/)

  const usersEditPage = readRepoFile('app/admin/users/edit/page.tsx')
  const usersEditController = readRepoFile('hooks/useUserEditController.ts')
  assert.match(usersEditPage, /useUserEditController\(/)
  const usersEditCombined = `${usersEditPage}\n${usersEditController}`
  assert.match(usersEditCombined, /safeLocalStorageSetItem\(USERS_STORAGE_KEY/)
  assert.match(usersEditCombined, /salges_users_updated/)
  assert.match(usersEditCombined, /salges_vendeurs_updated/)

  const shell = [
    readRepoFile('components/admin/SalgesDesktopShell.tsx'),
    readRepoFile('hooks/useDesktopShellController.ts'),
    readRepoFile('components/admin/shell/ChangeAgencyModal.tsx'),
  ].join('\n')
  assert.match(shell, /salges_agences_updated/)
  assert.match(shell, /salges_user_agencies_updated/)
  assert.match(shell, /availableAgenciesList\.map/)

  const chargesPage = readRepoFile('app/admin/finance/charges/page.tsx')
  assert.match(chargesPage, /salges_charges_updated/)

  const opsBanquePage = readRepoFile('app/admin/finance/operations-bancaires/page.tsx')
  assert.match(opsBanquePage, /salges_ops_banque_updated/)

  const remarquesPage = readRepoFile('app/admin/finance/remarques-visites/page.tsx')
  assert.match(remarquesPage, /salges_remarques_updated/)

  const comptabiliteBanques = readRepoFile('app/admin/comptabilite/banques/page.tsx')
  assert.match(comptabiliteBanques, /salges_quick_ops_banque/)
  assert.match(comptabiliteBanques, /salges_quick_charges/)
  assert.match(comptabiliteBanques, /salges_ops_banque_updated/)
  assert.match(comptabiliteBanques, /salges_charges_updated/)
})

test('packaging abbreviations standardize the 6 consigned codes (C24, D40, C.PLF, TETRA, PA, CAL) across JSON, T02 defaults, UI, and email formatters', () => {
  const sharedPath = path.resolve(rootDir, '..', 'shared-emballages.json')
  if (fs.existsSync(sharedPath)) {
    const sharedList = JSON.parse(fs.readFileSync(sharedPath, 'utf8'))
    const bySlot = new Map(sharedList.map((row) => [row.slotIndex, row.abreviation]))
    assert.equal(bySlot.get(1), 'C24')
    assert.equal(bySlot.get(2), 'D40')
    assert.equal(bySlot.get(3), 'C.PLF')
    assert.equal(bySlot.get(4), 'TETRA')
    assert.equal(bySlot.get(5), 'PA')
    assert.equal(bySlot.get(7), 'CAL')
  }

  const userEmballagesSrc = readRepoFile('lib/user-emballages.ts')
  for (const abbr of ['C24', 'D40', 'C.PLF', 'TETRA', 'PA', 'CAL']) {
    assert.ok(userEmballagesSrc.includes(`abreviation: '${abbr}'`), `Missing default abreviation '${abbr}' in lib/user-emballages.ts`)
    assert.ok(userEmballagesSrc.includes(`return '${abbr}'`), `Missing fallback abbreviation '${abbr}' in getDefaultEmballageAbbreviation`)
  }
  assert.ok(!userEmballagesSrc.includes("abreviation: 'PALETTE'"), "Stale 'PALETTE' default must use 'PA'")
  assert.ok(!userEmballagesSrc.includes("abreviation: 'C.LAIT'"), "Stale 'C.LAIT' default must use 'CAL'")

  const subViewsSrc = readRepoFile('components/admin/FGeneralEmballageSubViews.tsx')
  for (const token of ["short: 'C24'", "short: 'D40'", "short: 'C.PLF'", "short: 'TETRA'", "short: 'PA'", "short: 'CAL'"]) {
    assert.ok(subViewsSrc.includes(token), `Missing standardized column definition: ${token}`)
  }
  for (const staleToken of ["short: 'PALETTE'", "short: 'C.LAIT'", "short: 'TER'", "short: 'C_POIS'", "short: 'C_LAIT'", "pa: 'PALETTE'", "cLait: 'C.LAIT'"]) {
    assert.ok(!subViewsSrc.includes(staleToken), `Stale abbreviation still present in FGeneralEmballageSubViews.tsx: ${staleToken}`)
  }

  const saisieSrc = readRepoFile('components/admin/FGeneralEmballageSaisieForm.tsx')
  assert.ok(saisieSrc.includes('getDynamicEmballageColDefs('), 'FGeneralEmballageSaisieForm must compute dynamic column definitions from T02')
  assert.ok(saisieSrc.includes('getColShortMap(emballageCols)'), 'FGeneralEmballageSaisieForm must derive live colShort abbreviations from T02')

  const controleSrc = readRepoFile('components/admin/F33EtatControleEmballagesVidesAccessForm.tsx')
  assert.ok(controleSrc.includes('s.t02Slot === slot'), 'F33 must resolve ConsigneSlotMeta via t02Slot')
  assert.ok(controleSrc.includes("slotAbbr(5, '252', 'PA')"))
  assert.ok(controleSrc.includes("slotAbbr(7, '335', 'CAL')"))
  assert.ok(!controleSrc.includes("slotAbbr(5, '252', 'PALETTE')"))
  assert.ok(!controleSrc.includes("slotAbbr(7, '335', 'C.LAIT')"))

  const recapSrc = [
    readRepoFile('components/achats/F32RecapReceptionsModal.tsx'),
    readRepoFile('hooks/useF32RecapController.ts'),
  ].join('\n')
  assert.ok(recapSrc.includes('s.t02Slot === slot'), 'F32 must resolve ConsigneSlotMeta via t02Slot')
  assert.ok(recapSrc.includes("slotAbbr(5, '252', 'PA')"))
  assert.ok(recapSrc.includes("slotAbbr(7, '335', 'CAL')"))
  assert.ok(!recapSrc.includes("slotAbbr(5, '252', 'PALETTE')"))
  assert.ok(!recapSrc.includes("slotAbbr(7, '335', 'C.LAIT')"))

  const loadingSrc = [
    readRepoFile('app/admin/loading/page.tsx'),
    readRepoFile('hooks/useLoadingController.ts'),
    readRepoFile('components/admin/loading/R15BonChargementView.tsx'),
  ].join('\n')
  assert.ok(!loadingSrc.includes("|| 'PALETTE'"), "loading module fallback must use 'PA'")
  assert.ok(!loadingSrc.includes("|| 'C.LAIT'"), "loading module fallback must use 'CAL'")
  assert.ok(loadingSrc.includes("|| 'PA'"), "R15BonChargementView fallback must use 'PA'")
  assert.ok(loadingSrc.includes("|| 'CAL'"), "loading module fallback must use 'CAL'")

  const engineFile = fs.readdirSync(path.join(rootDir, 'lib')).find((name) => name.endsWith('EmballageRetourEngine.ts'))
  assert.ok(engineFile, 'Expected packaging return engine file in lib/')
  const engineSrc = readRepoFile(path.posix.join('lib', engineFile))
  const emailSection = engineSrc.slice(engineSrc.indexOf('export function formatBonEmailBody'))
  for (const expectedCall of [
    "labelFor(1, '100', 'C24', 'CASIER 24')",
    "labelFor(2, '200', 'D40', 'D40 HAUT')",
    "labelFor(3, '250', 'C.PLF', 'C.PLF')",
    "labelFor(4, '251', 'TETRA', 'Casier Tetra')",
    "labelFor(7, '335', 'CAL', 'C. A LAIT')",
    "labelFor(5, '252', 'PA', 'PALETTE EN BOIS')",
  ]) {
    assert.ok(emailSection.includes(expectedCall), `Missing dynamic email label call: ${expectedCall}`)
  }
  assert.ok(!emailSection.includes("'PALETTE'"), "formatBonEmailBody must use 'PA' instead of 'PALETTE'")
  assert.ok(!emailSection.includes("'C.LAIT'"), "formatBonEmailBody must use 'CAL' instead of 'C.LAIT'")
  assert.doesNotMatch(emailSection, /\b(TER|C_POIS|C_LAIT)\b/)
})
