import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  buildDetailFromCatalogArticle,
  calculerEmballagesCommande,
  calculerRendusSynthese,
  recalculerTotauxDetail,
  T01_ARTICLES_COMMANDE_CATALOG,
} from '@/lib/msAccessCommandesTourneesEngine.ts'

const art = T01_ARTICLES_COMMANDE_CATALOG[0]

test('commandes-tournees: typtrn N/G/S selects the right unit price', () => {
  const n = buildDetailFromCatalogArticle(art, 'CMD1', 'N')
  const g = buildDetailFromCatalogArticle(art, 'CMD1', 'G')
  const s = buildDetailFromCatalogArticle(art, 'CMD1', 'S')
  assert.equal(n.prixUnitaireC, art.prixUnitaire)
  assert.equal(g.prixUnitaireC, art.prixUnitaireG)
  assert.equal(s.prixUnitaireC, art.prixUnitaireSpecial)
})

test('commandes-tournees: calculerEmballagesCommande sums 7 packaging slots', () => {
  const lignes = [
    { codeEmballage: 'CASIER 24', qteCommandee: 3 },
    { codeEmballage: 'D40 HAUT', qteCommandee: 2 },
    { codeEmballage: 'C.PLF', qteCommandee: 1 },
    { codeEmballage: 'CASIER TETRA', qteCommandee: 4 },
    { codeEmballage: 'PALETTE EN BOIS', qteCommandee: 1 },
    { codeEmballage: 'C. A LAIT', qteCommandee: 5 },
  ]
  const r = calculerEmballagesCommande(lignes)
  assert.equal(r.qteEmballage1, 3)
  assert.equal(r.qteEmballage2, 2)
  assert.equal(r.qteEmballage3, 1)
  assert.equal(r.qteEmballage4, 4)
  assert.equal(r.qteEmballage5, 1)
  assert.equal(r.qteEmballage6, 5)
  assert.equal(r.qteEmballage7, 0)
  assert.equal(r.totalDepart, 16)
})

test('commandes-tournees: totRend = rRecup + rTech + rComer', () => {
  const d = recalculerTotauxDetail({
    qteCommandee: 10, uniteEmballage: 6, qtesupp: 0,
    prixUnitaireC: 9.67, prixUnitaireNormal: 9.67, prixUnitaireAchat: 0, prixUnitaireR: 8.0,
    rRecup: 2, rTech: 1, rComer: 3, modifie: false,
  })
  assert.equal(d.qteTotal, 60)
  assert.equal(d.totRend, 6)
  assert.equal(d.vTotRend, 48)
  assert.equal(d.recupVal, 2 * 9.67)
})

test('commandes-tournees: calculerRendusSynthese computes ecatT/ecatv/netAPayer', () => {
  const bon = {
    nCommande: 'CMD1', typtrn: 'N', mntCred: 100, mntRegle: 50,
    qteEmballage1: 10, qteEmballageR1: 3,
    qteEmballage2: 5, qteEmballageR2: 1,
    qteEmballage3: 0, qteEmballage4: 0, qteEmballage5: 0, qteEmballage6: 0, qteEmballage7: 0,
    lignes: [
      { chargement: 1000, vTotRend: 200, recupVal: 0 },
      { chargement: 500, vTotRend: 100, recupVal: 0 },
    ],
  }
  const r = calculerRendusSynthese(bon)
  assert.equal(r.ecart1, 7)
  assert.equal(r.ecart2, 4)
  assert.equal(r.ecatT, 11)
  assert.equal(r.ecatv, 440)
  assert.equal(r.totalChargement, 1500)
  assert.equal(r.totalVTotRend, 300)
  assert.equal(r.montantArticle, 1200)
  assert.equal(r.netAPayer, 1200 + 440 - 100 - 50)
})
