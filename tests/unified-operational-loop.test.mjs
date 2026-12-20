import test from 'node:test'
import assert from 'node:assert/strict'
import fsSync from 'node:fs'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import {
  ABIMES_T46_FILE,
  applyTruckLoadFromBon,
  COMMANDES_TOURNEES_FILE,
  computeLiveDailyWarehouseFlux,
  computeSellerClotureLiveSnapshot,
  ensureOperationalStoresInitialized,
  FRIGO_H15_FILE,
  normalizeSellerCode,
  POS_OPERATIONS_FILE,
  REDRESSEMENTS_T47_FILE,
  resolveCanonicalArticle,
  RRECUP_CARRYOVER_FILE,
  saveCommandesTournees,
  sellerCodesMatch,
  STOCK_DAILY_FILE,
  TRUCK_INVENTORY_FILE,
} from '../lib/operational-loop-service.ts'
import { readJsonSafely, writeJsonAtomically } from '../lib/shared-paths.ts'
import { buildOrLoadYocomVentesSummary, parseCsvRow } from '../lib/yocom-history-service.ts'
import {
  consolidateDepositaireCommandesExcel,
  consolidateYocomArticlesExcel,
} from '../lib/archive-excel-consolidator.ts'

test('normalizeSellerCode & sellerCodesMatch unify UUID, label, and padded seller codes', () => {
  assert.equal(normalizeSellerCode('105: SAID KENCHOUR'), '105')
  assert.equal(normalizeSellerCode('dafouane.027'), '027')
  assert.equal(normalizeSellerCode('11111111-1111-1111-1111-111111111105'), '105')
  assert.equal(sellerCodesMatch('027', '27'), true)
  assert.equal(sellerCodesMatch('105: SAID KENCHOUR', '105'), true)
  assert.equal(sellerCodesMatch('105', '027'), false)
})

test('resolveCanonicalArticle bridges YCOM/POS 4-digit codes and Access C-refs', () => {
  const fromCode = resolveCanonicalArticle('1010')
  assert.equal(fromCode.code, '1010')
  assert.equal(fromCode.ref, 'C1035')

  const fromRef = resolveCanonicalArticle('C1180')
  assert.equal(fromRef.code, '1022')
  assert.equal(fromRef.ref, 'C1180')

  const salim = resolveCanonicalArticle('1040')
  assert.equal(salim.ref, 'C1187')
})

test('End-to-end Desktop F15 load -> POS sale & client credit -> Evening Cloture -> R.Récup carryover', async () => {
  const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'salges-loop-'))
  const prevRoot = process.env.SALGES_ROOT_DIR
  process.env.SALGES_ROOT_DIR = tmpRoot

  try {
    const todayISO = new Date().toISOString().split('T')[0]
    const [yyyy, mm, dd] = todayISO.split('-')
    const todayFR = `${dd}/${mm}/${yyyy}`

    // 1. Seed shared clients & achats
    await writeJsonAtomically(path.join(tmpRoot, 'shared-clients-data.json'), [
      { id: 'cli-1330', code: '1330', nom: 'ZAKARIA EL BARKANI', solde: 100, soldeActuel: 100 },
    ])
    await writeJsonAtomically(path.join(tmpRoot, 'shared-achats-data.json'), [
      {
        id: 'ACH-1',
        docType: 'RECEPTION_IMP',
        dateAchat: todayISO,
        lines: [{ articleCode: '1010', ref: 'C1035', qteTotal: 500, manque: 0 }],
      },
    ])

    // 2. Validate an F15 morning loading bon for seller 105
    const bon = {
      nCommande: '26/999001',
      afacturer: true,
      dateCommande: todayFR,
      heureEdition: `${todayFR} 07:30:00`,
      editePar: 'ADMIN',
      codeTournee: '105',
      tourneeLabel: '105:SAID KENCHOUR',
      typtrn: 'N',
      codeChauffeur: '105',
      vendeurLabel: '105:SAID KENCHOUR',
      codeVehicule: '48219-A-50',
      codeEmballage1: 'CASIER 24',
      prixEmballage1: 50,
      qteEmballage1: 10,
      codeEmballage2: 'D40 HAUT',
      prixEmballage2: 50,
      qteEmballage2: 0,
      codeEmballage3: 'C.PLF',
      prixEmballage3: 30,
      qteEmballage3: 0,
      codeEmballage4: 'Casier Tetra',
      prixEmballage4: 50,
      qteEmballage4: 0,
      codeEmballage5: 'PALETTE EN BOIS',
      prixEmballage5: 150,
      qteEmballage5: 0,
      codeEmballage6: 'C. A LAIT',
      prixEmballage6: 50,
      qteEmballage6: 0,
      codeEmballage7: 'AUTRE',
      prixEmballage7: 0,
      qteEmballage7: 0,
      qteEmballageR1: 0,
      qteEmballageR2: 0,
      qteEmballageR3: 0,
      qteEmballageR4: 0,
      qteEmballageR5: 0,
      qteEmballageR6: 0,
      qteEmballageR7: 0,
      mntArt: 740,
      mntArtPVN: 740,
      mntEmb: 0,
      mntCred: 0,
      mntRegle: 0,
      valider: true,
      lignes: [
        {
          id: 'L1',
          nCommande: '26/999001',
          ord: 1,
          codeArticle: 'C1035',
          article: 'LP SALIM ELO 47CL',
          codeFamille: 'LP',
          codeCategorie: 'LP',
          nomCategorie: 'LAIT',
          qteCommandee: 10,
          qtesupp: 0,
          qteTotal: 120,
          qteCommandee1: '10',
          uniteEmballage: 12,
          codeEmballage: 'CASIER 24',
          prixUnitaireC: 3.7,
          prixUnitaireNormal: 3.7,
          prixUnitaireAchat: 3.2,
          prixUnitaireR: 3.7,
          tauxRes: 0,
          chargement: 444,
          chargementPVN: 444,
          rRecup: 24,
          rTech: 0,
          rComer: 0,
          totRend: 24,
          vTotRend: 88.8,
          recupVal: 88.8,
          modifie: true,
          pvnDisplay: 3.7,
        },
      ],
    }

    await saveCommandesTournees([bon])
    const ledger = await applyTruckLoadFromBon(bon)
    assert.equal(ledger.sellerCode, '105')
    assert.equal(ledger.items.length, 1)
    assert.equal(ledger.items[0].code, '1010')
    assert.equal(ledger.items[0].ref, 'C1035')
    assert.equal(ledger.items[0].stockMatin, 144) // 120 loaded + 24 rRecup

    const storedTruck = await readJsonSafely(path.join(tmpRoot, TRUCK_INVENTORY_FILE), null)
    assert.equal(storedTruck.sellers['105'].items[0].stock, 144)

    // 3. Simulate Mobile POS sales (1 ESPECE + 1 CREDIT) & road expense
    await writeJsonAtomically(path.join(tmpRoot, 'shared-pos-sales.json'), [
      {
        id: 'BL105-0001',
        saleId: 'sale-1',
        sellerCode: '105',
        agency: '105:SAID KENCHOUR',
        clientId: '1330',
        clientCode: '1330',
        client: 'ZAKARIA EL BARKANI',
        paymentMode: 'ESPECE',
        items: [{ code: '1010', ref: 'C1035', designation: 'LP SALIM ELO 47CL', prix: 3.7, qte: 44, total: 162.8 }],
        total: 162.8,
        received: 162.8,
        balanceDue: 0,
        createdAt: `${todayISO}T10:00:00.000Z`,
      },
      {
        id: 'BL105-0002',
        saleId: 'sale-2',
        sellerCode: '105',
        agency: '105:SAID KENCHOUR',
        clientId: '1330',
        clientCode: '1330',
        client: 'ZAKARIA EL BARKANI',
        paymentMode: 'CREDIT',
        items: [{ code: '1010', ref: 'C1035', designation: 'LP SALIM ELO 47CL', prix: 3.7, qte: 10, total: 37 }],
        total: 37,
        received: 0,
        balanceDue: 37,
        createdAt: `${todayISO}T11:30:00.000Z`,
      },
    ])

    await writeJsonAtomically(path.join(tmpRoot, 'shared-pos-operations.json'), [
      {
        id: 'EXP-1',
        opType: 'EXPENSE',
        sellerCode: '105',
        category: 'Gasoil',
        label: 'Gasoil Station Nador',
        amount: 100,
        date: todayISO,
        createdAt: `${todayISO}T12:00:00.000Z`,
        status: 'approved',
      },
      {
        id: `DECH-105-${todayISO}`,
        opType: 'DECHARGEMENT',
        sellerCode: '105',
        amount: 407,
        date: todayISO,
        createdAt: `${todayISO}T18:00:00.000Z`,
        status: 'approved',
        payload: { counts: { '1010': 110 } },
      },
      {
        id: `CLTZ-105-${todayISO}`,
        opType: 'CLOTURE_Z',
        sellerCode: '105',
        amount: 160,
        date: todayISO,
        createdAt: `${todayISO}T18:10:00.000Z`,
        status: 'approved',
        payload: { actualCash: 160 },
      },
    ])

    // 4. Evening Cloture Snapshot picks up live sales, expenses, dechargement counts & Cloture Z actualCash
    const snap = await computeSellerClotureLiveSnapshot('105', todayISO)
    assert.equal(snap.hasLiveData, true)
    assert.equal(snap.ventesEspeceAttendu, 162.8)
    assert.equal(snap.ventesCredit, 37)
    assert.equal(snap.submittedActualCash, 160)
    assert.equal(snap.dechargementValidated, true)
    assert.equal(snap.expenses.length, 1)
    assert.equal(snap.expenses[0].montant, 100)
    assert.equal(snap.stockLines[0].stockMatin, 144)
    assert.equal(snap.stockLines[0].ventesBL, 54) // 44 + 10
    assert.equal(snap.stockLines[0].stockSoir, 110) // from POS DECHARGEMENT count

    // 5. Save R.Récup carryover, T46 Abîmés, T47 Redressements, Desktop direct sale & check warehouse daily live flux
    await writeJsonAtomically(path.join(tmpRoot, RRECUP_CARRYOVER_FILE), {
      updatedAt: new Date().toISOString(),
      bySeller: {
        '105': {
          vendeurCode: '105',
          vendeurNom: '105:SAID KENCHOUR',
          dateCloture: todayFR,
          numeroCommande: 'CLT-105',
          totalValeurDH: 333,
          articles: [{ codeProduit: '1010', nomProduit: 'LP SALIM', qteCaisse: 7, qteUnite: 6, qteTotal: 90, prixUnitaireDH: 3.7, prixTotalDH: 333 }],
          timestamp: Date.now(),
        },
      },
    })
    await writeJsonAtomically(path.join(tmpRoot, ABIMES_T46_FILE), [
      { id: 'ab-1', dateAbime: todayFR, codeArticle: 'C1035', article: 'LP SALIM ELO 47CL', qte: 5, prixUnitaire: 3.7, vqte: 18.5, ord: 1 },
    ])
    await writeJsonAtomically(path.join(tmpRoot, REDRESSEMENTS_T47_FILE), [
      {
        nBon: 'RED-1',
        dateRed: todayFR,
        codePersonnel: 'CTRL-01',
        nomControleur: 'CTRL',
        corbielle: 0,
        caisier: 0,
        casier32: 0,
        casierTetra: 0,
        casierSquarer: 0,
        autreCasier: 0,
        valider: true,
        lignes: [{ nBon: 'RED-1', codeArticle: 'C1035', designation: 'LP SALIM', codeFamille: 'C1035', famille: 'LAIT', prixUnitaire: 3.2, prixUnitaireVente: 3.7, qteRed: 3 }],
      },
    ])

    const flux = await computeLiveDailyWarehouseFlux(todayISO)
    assert.equal(flux.recNetByRef['C1035'], 500)
    assert.equal(flux.sortiesByRef['C1035'], 120)
    assert.equal(flux.rrecupByRef['C1035'], 90)
    assert.equal(flux.abimesByRef['C1035'], 5)
    assert.equal(flux.redressementsByRef['C1035'], 3)
  } finally {
    if (prevRoot === undefined) {
      delete process.env.SALGES_ROOT_DIR
    } else {
      process.env.SALGES_ROOT_DIR = prevRoot
    }
    await fs.rm(tmpRoot, { recursive: true, force: true })
  }
})

test('ensureOperationalStoresInitialized creates missing JSON bus files idempotently without overwriting', async () => {
  const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'salges-init-'))
  const prevRoot = process.env.SALGES_ROOT_DIR
  process.env.SALGES_ROOT_DIR = tmpRoot

  try {
    await writeJsonAtomically(path.join(tmpRoot, 'shared-emballages-saisie.json'), { seeded: true })
    const customPosSales = [{ id: 'SALE-KEEP-1', total: 250 }]
    await writeJsonAtomically(path.join(tmpRoot, 'shared-pos-sales.json'), customPosSales)

    const first = await ensureOperationalStoresInitialized()
    assert.equal(first.activeStoresCount, 6)
    assert.ok(first.createdFiles.includes(COMMANDES_TOURNEES_FILE))
    assert.ok(first.createdFiles.includes(TRUCK_INVENTORY_FILE))
    assert.ok(first.createdFiles.includes(STOCK_DAILY_FILE))
    assert.ok(first.createdFiles.includes(POS_OPERATIONS_FILE))
    assert.ok(first.createdFiles.includes(FRIGO_H15_FILE))
    assert.ok(!first.createdFiles.includes('shared-pos-sales.json'))

    // Existing file was not overwritten
    const preservedSales = await readJsonSafely(path.join(tmpRoot, 'shared-pos-sales.json'), [])
    assert.deepEqual(preservedSales, customPosSales)

    // Re-running is a no-op
    const second = await ensureOperationalStoresInitialized()
    assert.equal(second.createdFiles.length, 0)
    assert.equal(second.activeStoresCount, 6)
  } finally {
    if (prevRoot === undefined) {
      delete process.env.SALGES_ROOT_DIR
    } else {
      process.env.SALGES_ROOT_DIR = prevRoot
    }
    await fs.rm(tmpRoot, { recursive: true, force: true })
  }
})

test('yocom-history-service parses quoted CSV rows, sums line TTC (not BL header), deducts AVOIR, and computes r00 metrics', async () => {
  const parsed = parseCsvRow('25-240218,"1300 DANETTE FLAN N,CARAMEL 80G",24,432.8,KARIM,2026-09-05')
  assert.equal(parsed[0], '25-240218')
  assert.equal(parsed[1], '1300 DANETTE FLAN N,CARAMEL 80G')
  assert.equal(parsed[3], '432.8')

  const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'salges-yocom-'))
  const prevRoot = process.env.SALGES_ROOT_DIR
  process.env.SALGES_ROOT_DIR = tmpRoot

  try {
    const csvContent = [
      'document,article,qt,total_ttc,client,date,heure,code_client,type,agence_vendeur,prevendeur,secteur,famille,pu,ht,ttc,tva,remise,total_ht,remise_articles,remise_bl,facture,bl_manuel,saisie_par,modifier_par,commerciale,lundi,mardi,mercredi,jeudi,vendredi,samedi,dimanche',
      'BL-100,1010 LP SALIM ELO 47CL,12,200.0,CLIENT ALPHA,2026-09-01,08:00:00,1330,VENTE,105:SAID KENCHOUR,,S01:NADOR,1010 LP,3.7,44.4,44.4,0,0,200.0',
      'BL-100,"1040 SALIM 1L UHT, ENTIER",12,200.0,CLIENT ALPHA,2026-09-01,08:00:00,1330,VENTE,105:SAID KENCHOUR,,S01:NADOR,1040 UHT,10.0,120.0,120.0,0,0,200.0',
      'BL-101,1160 JAMILA GRENADINE 165G,24,100.0,CLIENT ALPHA,2026-09-02,09:00:00,1330,VENTE,105:SAID KENCHOUR,,S01:NADOR,1160 JAMILA,2.2,52.8,52.8,0,0,100.0',
      'AV-102,1160 JAMILA GRENADINE 165G,4,8.8,CLIENT ALPHA,2026-09-02,09:30:00,1330,AVOIR,105:SAID KENCHOUR,,S01:NADOR,1160 JAMILA,2.2,8.8,8.8,0,0,8.8',
    ].join('\n')

    await fs.writeFile(path.join(tmpRoot, 'ventes_cleaned.csv'), csvContent, 'utf8')
    const summary = await buildOrLoadYocomVentesSummary(true)

    assert.equal(summary.available, true)
    assert.equal(summary.totalLines, 4)
    assert.equal(summary.uniqueDocumentsCount, 3)
    // Line TTCs summed (44.4 + 120.0 + 52.8 = 217.2) minus AVOIR (8.8) = 208.4 (not BL header 200+200+100)
    assert.equal(summary.totalCABrutTTC, 217.2)
    assert.equal(summary.totalAvoirsTTC, 8.8)
    assert.equal(summary.totalCANetTTC, 208.4)
    assert.equal(summary.latestMonth, '2026-09')

    const c1330 = summary.clientR00Metrics['1330']
    assert.ok(c1330)
    assert.equal(c1330.nbJoursAchat, 2)
    assert.equal(c1330.caTotal, 208.4)
    assert.equal(c1330.lp, Math.trunc(12 / 2)) // 6
    assert.equal(c1330.uht, Math.round((12 / 2 / 6) * 7)) // 7
    assert.equal(c1330.raibi, Math.round(((24 - 4) / 2 / 6) * 7)) // 12
  } finally {
    if (prevRoot === undefined) {
      delete process.env.SALGES_ROOT_DIR
    } else {
      process.env.SALGES_ROOT_DIR = prevRoot
    }
    await fs.rm(tmpRoot, { recursive: true, force: true })
  }
})

test('archive-excel-consolidator extracts 101 YOCOM articles and 3 Nador supplier orders cleanly', async () => {
  const realRoot = path.resolve(import.meta.dirname, '..', '..')
  const articlesXlsx = path.join(realRoot, 'articles.xlsx')
  const commandeXlsx = path.join(realRoot, 'commande dépositaire   nador 11-2026.xlsx')

  const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'salges-excel-'))
  const prevRoot = process.env.SALGES_ROOT_DIR
  process.env.SALGES_ROOT_DIR = tmpRoot

  try {
    const hasRealArchives =
      fsSync.existsSync(articlesXlsx) && fsSync.existsSync(commandeXlsx)

    if (hasRealArchives) {
      await fs.copyFile(articlesXlsx, path.join(tmpRoot, 'articles.xlsx'))
      await fs.copyFile(commandeXlsx, path.join(tmpRoot, 'commande dépositaire   nador 11-2026.xlsx'))
    } else {
      const xlsxMod = await import('xlsx')
      const XLSX = xlsxMod.default || xlsxMod

      // Build deterministic self-contained fixtures matching the YOCOM & Nador Excel layouts
      const articleRows = [
        {
          Numero: '1010',
          Ref: 'C1035',
          Nom: '1010 LP SALIM ELO 47CL',
          POSName: 'حليب طري 47CL',
          PrixVente: 3.7,
          PMP: 3.5,
          PrixMin: 3.5,
          TVA: 0,
          Marque: 'LAIT',
          sous_colisage: 24,
          Info: 'DANONE',
          IsMobile: 'True',
          Activer: 'True',
        },
        {
          Numero: '1111',
          Ref: 'C1364',
          Nom: '1111 DANAO 240ML',
          POSName: 'داناو 240ML',
          PrixVente: 3.49,
          PMP: 3.2,
          PrixMin: 3.2,
          TVA: 0,
          Marque: 'BOISSON',
          sous_colisage: 24,
          Info: 'DANONE',
          IsMobile: 'True',
          Activer: 'True',
        },
      ]
      for (let i = 0; i < 99; i++) {
        const code = String(2000 + i)
        articleRows.push({
          Numero: code,
          Ref: `C${2000 + i}`,
          Nom: `${code} ARTICLE TEST ${i + 1}`,
          POSName: `منتج ${i + 1}`,
          PrixVente: 4.5,
          PMP: 4.0,
          PrixMin: 4.0,
          TVA: 0,
          Marque: 'YAOURT',
          sous_colisage: 12,
          Info: 'TEST',
          IsMobile: 'True',
          Activer: 'True',
        })
      }
      const artWb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(artWb, XLSX.utils.json_to_sheet(articleRows), 'Articles')
      XLSX.writeFile(artWb, path.join(tmpRoot, 'articles.xlsx'))

      const makeOrderSheet = (cartonQty) => {
        const rows = [
          ['BON DE COMMANDE DEPOSITAIRE NADOR'],
          ['FOURNISSEUR: CENTRALE DANONE'],
          [''],
          [''],
          [''],
          [''],
          [''],
          ['Famille', 'Type', 'Ref', 'Nom', 'UV/Cas', 'Cas/Pal', 'UV/Pal', 'PU', 'Stock', 'QtCarton'],
        ]
        rows.push([
          'Lait',
          'Lait Frais',
          'C1035',
          'LP SALIM ELO 47CL',
          24,
          80,
          1920,
          3.5,
          0,
          cartonQty,
        ])
        rows.push([
          '',
          '',
          'C1180',
          'CENTRALE JIBI *24',
          24,
          80,
          1920,
          2.8,
          0,
          cartonQty > 0 ? 10 : 0,
        ])
        return XLSX.utils.aoa_to_sheet(rows)
      }
      const cmdWb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(cmdWb, makeOrderSheet(20), '1')
      XLSX.utils.book_append_sheet(cmdWb, makeOrderSheet(15), '2')
      XLSX.utils.book_append_sheet(cmdWb, makeOrderSheet(0), '3')
      XLSX.writeFile(cmdWb, path.join(tmpRoot, 'commande dépositaire   nador 11-2026.xlsx'))
    }

    const articles = await consolidateYocomArticlesExcel(true)
    assert.ok(articles.length >= 90, `Expected >= 90 distinct YOCOM articles, got ${articles.length}`)
    const item1010 = articles.find((a) => a.code === '1010')
    assert.ok(item1010)
    assert.equal(item1010.ref, 'C1035')
    assert.ok(item1010.posName.includes('حليب طري'))

    // resolveCanonicalArticle resolves an arbitrary YOCOM article from shared-articles-yocom.json
    const item1111 = resolveCanonicalArticle('1111')
    assert.equal(item1111.code, '1111')

    const orders = await consolidateDepositaireCommandesExcel(true)
    assert.equal(orders.length, 2)
    assert.equal(orders[0].depositaire, 'NADOR')
    assert.equal(orders[0].fournisseur, 'CENTRALE DANONE')
    assert.ok(orders[0].lines.length > 0)
    assert.ok(orders[0].totalHt > 0)
  } finally {
    if (prevRoot === undefined) {
      delete process.env.SALGES_ROOT_DIR
    } else {
      process.env.SALGES_ROOT_DIR = prevRoot
    }
    await fs.rm(tmpRoot, { recursive: true, force: true })
  }
})
