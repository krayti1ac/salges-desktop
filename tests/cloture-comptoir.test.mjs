import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  centimesToDH,
  dhToCentimes,
  recalculerLigneCloture,
  recalculerEnteteCloture,
} from '@/lib/msAccessClotureComptoirEngine.ts'

test('cloture: centimesToDH converts centimes to DH with 2 decimals', () => {
  assert.equal(centimesToDH(12345), 123.45)
  assert.equal(centimesToDH(100), 1)
  assert.equal(centimesToDH(99), 0.99)
  assert.equal(centimesToDH(0), 0)
  assert.equal(centimesToDH(NaN), 0)
  assert.equal(centimesToDH(null), 0)
})

test('cloture: dhToCentimes converts DH to centimes with rounding', () => {
  assert.equal(dhToCentimes(123.45), 12345)
  assert.equal(dhToCentimes(1), 100)
  assert.equal(dhToCentimes(0.01), 1)
  assert.equal(dhToCentimes(0.1 + 0.2), 30) // no floating-point drift
  assert.equal(dhToCentimes(0), 0)
  assert.equal(dhToCentimes(NaN), 0)
})

test('cloture: recalculerLigneCloture computes qteTotal/prixTotal/prixChange', () => {
  const ligne = recalculerLigneCloture({
    id: 'L1', order: 1, refProduit: 'C1010', nomProduit: 'LAIT 500ML',
    prixUnitaire: 10, unite: 12, qteCaisse: 2, qteUnite: 5, change: 1, remisePct: 10,
  })
  assert.equal(ligne.qteTotal, 29)
  assert.equal(ligne.prixTotal, 261) // 29*10*(1-0.1)=261
  assert.equal(ligne.prixChange, 10)  // 1*10
})

test('cloture: recalculerEnteteCloture computes reste and tauxChangePct', () => {
  const entete = recalculerEnteteCloture({
    numeroCommande: 73406, dateCommande: '28/10/2026', codeClient: 'S01', destinataire: 'X',
    codeChauf: 'CH01', traitePar: 'AYOUB', valide: true,
    flouss: 500, sortie: 0, gawoil: 0, farran: 0, avance: 0, factureNador: 1000, factureMeknes: 0,
    lignes: [
      { id: 'L1', order: 1, refProduit: 'A', nomProduit: 'A', prixUnitaire: 10, unite: 10, qteCaisse: 1, qteUnite: 0, change: 0, remisePct: 0 },
      { id: 'L2', order: 2, refProduit: 'B', nomProduit: 'B', prixUnitaire: 20, unite: 5, qteCaisse: 2, qteUnite: 0, change: 1, remisePct: 0 },
    ],
  })
  assert.equal(entete.sousTotala, 300)
  assert.equal(entete.tca, 20)
  assert.equal(entete.totalDecharge, 300 + 20 + 500)
  assert.equal(entete.reste, entete.totalDecharge - 1000)
  assert.equal(entete.tauxChangePct, 2)
})

test('cloture: change ceiling alert - tauxChangePct vs pchangeAutorise', () => {
  const entete = recalculerEnteteCloture({
    numeroCommande: 1, dateCommande: '01/01/2026', codeClient: 'S01', destinataire: 'X',
    codeChauf: 'CH01', traitePar: 'AYOUB', valide: true,
    flouss: 0, sortie: 0, gawoil: 0, farran: 0, avance: 0, factureNador: 1000, factureMeknes: 0,
    pchangeAutorise: 2.0,
    lignes: [
      { id: 'L1', order: 1, refProduit: 'A', nomProduit: 'A', prixUnitaire: 10, unite: 10, qteCaisse: 1, qteUnite: 0, change: 3, remisePct: 0 },
    ],
  })
  assert.equal(entete.tauxChangePct, 3)
  assert.ok(entete.tauxChangePct > entete.pchangeAutorise, 'change ceiling breached')
})
