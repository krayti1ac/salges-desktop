import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import {
  computeBalanceGenerale,
  exportBalanceGeneraleCsv,
  computeSellerNetPayroll,
  exportPayrollToCsv,
} from '../lib/comptabilite/balance-and-payroll-engine.ts'

describe('Stage 5: Balance Générale & Fiche de Paie Nette', () => {
  it('regroupe les comptes (5161C35, 60221, 5141B3, 3421, 7111, 4411) et valide isBalanced: true', () => {
    const entries = [
      { compte: '5161C35', libelle: 'Caisse Principale', classe: 5, date: '2026-11-01', debit: 15000, credit: 0 },
      { compte: '60221', libelle: 'Gasoil Camion', classe: 6, date: '2026-11-01', debit: 500, credit: 0 },
      { compte: '5141B3', libelle: 'Banque Attijari', classe: 5, date: '2026-11-02', debit: 10000, credit: 0 },
      { compte: '3421', libelle: 'Clients Crédit', classe: 3, date: '2026-11-02', debit: 4500, credit: 0 },
      { compte: '7111', libelle: 'Ventes Marchandises', classe: 7, date: '2026-11-02', debit: 0, credit: 20000 },
      { compte: '4411', libelle: 'Fournisseur Centrale Danone', classe: 4, date: '2026-11-02', debit: 0, credit: 10000 },
    ]

    const res = computeBalanceGenerale(entries)
    assert.equal(res.isBalanced, true)
    assert.equal(res.ecartEquilibreDh, 0)
    assert.equal(res.totalDebit, 30000)
    assert.equal(res.totalCredit, 30000)
    assert.equal(res.accounts.length, 6)

    const c7111 = res.accounts.find((a) => a.compte === '7111')
    assert.ok(c7111)
    assert.equal(c7111.soldeCrediteur, 20000)
    assert.equal(c7111.soldeDebiteur, 0)

    const c5161 = res.accounts.find((a) => a.compte === '5161C35')
    assert.ok(c5161)
    assert.equal(c5161.soldeDebiteur, 15000)
    assert.equal(c5161.soldeCrediteur, 0)
  })

  it('détecte un déséquilibre comptable et filtre par période/classe', () => {
    const entries = [
      { compte: '5161C35', libelle: 'Caisse', classe: 5, date: '2026-11-01', debit: 1000, credit: 0 },
      { compte: '7111', libelle: 'Ventes', classe: 7, date: '2026-11-05', debit: 0, credit: 850 },
    ]

    const unbalanced = computeBalanceGenerale(entries)
    assert.equal(unbalanced.isBalanced, false)
    assert.equal(unbalanced.ecartEquilibreDh, 150)

    const filteredClass5 = computeBalanceGenerale(entries, { classe: 5 })
    assert.equal(filteredClass5.accounts.length, 1)
    assert.equal(filteredClass5.accounts[0].compte, '5161C35')

    const filteredPeriod = computeBalanceGenerale(entries, { dateFrom: '2026-11-03', dateTo: '2026-11-10' })
    assert.equal(filteredPeriod.accounts.length, 1)
    assert.equal(filteredPeriod.accounts[0].compte, '7111')
  })

  it('exporte la Balance Générale en CSV UTF-8 BOM', () => {
    const res = computeBalanceGenerale([
      { compte: '5161C35', libelle: 'Caisse "Principale"', classe: 5, date: '2026-11-01', debit: 100, credit: 0 },
      { compte: '7111', libelle: 'Ventes', classe: 7, date: '2026-11-01', debit: 0, credit: 100 },
    ])
    const csv = exportBalanceGeneraleCsv(res)
    assert.ok(csv.startsWith('\uFEFF'))
    assert.ok(csv.includes('5161C35'))
    assert.ok(csv.includes('7111'))
    assert.ok(csv.includes('OUI'))
  })

  it('calcule computeSellerNetPayroll, hasHighShortageAlert et gère les cas à zéro', () => {
    const payroll = computeSellerNetPayroll(
      [
        {
          sellerCode: '105',
          sellerName: 'SAID KENCHOUR',
          salaireBase: 4000,
          commissionsVentes: 1200,
          primeObjectif: 500,
          retenueEcartsCloture: 300,
          avancesSalaire: 400,
          retenueAbsences: 100,
          joursTravailles: 24,
          joursRepos: 4,
          joursAbsence: 2,
        },
        {
          sellerCode: '235',
          sellerName: 'BACHAOU MOHAMED',
          salaireBase: 4000,
          commissionsVentes: 800,
          primeObjectif: 0,
          retenueEcartsCloture: 1000, // 25% > 20%
          avancesSalaire: 0,
          retenueAbsences: 0,
          joursTravailles: 26,
          joursRepos: 4,
          joursAbsence: 0,
        },
        {
          sellerCode: '000',
          sellerName: 'VENDEUR ZERO',
          salaireBase: 0,
          commissionsVentes: 0,
          primeObjectif: 0,
          retenueEcartsCloture: 0,
          avancesSalaire: 0,
          retenueAbsences: 0,
          joursTravailles: 0,
          joursRepos: 0,
          joursAbsence: 0,
        },
      ],
      { mois: 11, annee: 2026, seuilAlerteEcartsPct: 20 }
    )

    assert.equal(payroll.length, 3)

    // 4000 + 1200 + 500 - 300 - 400 - 100 = 4900
    assert.equal(payroll[0].netAPayerDh, 4900)
    assert.equal(payroll[0].hasHighShortageAlert, false)
    assert.equal(payroll[0].ecartPctDuSalaireBase, 7.5)

    // 4000 + 800 + 0 - 1000 = 3800, ecart = 25% > 20%
    assert.equal(payroll[1].netAPayerDh, 3800)
    assert.equal(payroll[1].hasHighShortageAlert, true)
    assert.equal(payroll[1].ecartPctDuSalaireBase, 25)

    // Zero case
    assert.equal(payroll[2].netAPayerDh, 0)
    assert.equal(payroll[2].hasHighShortageAlert, false)
    assert.equal(payroll[2].ecartPctDuSalaireBase, 0)

    const csv = exportPayrollToCsv(payroll)
    assert.ok(csv.startsWith('\uFEFF'))
    assert.ok(csv.includes('SAID KENCHOUR'))
    assert.ok(csv.includes('4900.00'))
  })

  it('vérifie le contrat d’intégration UI dans /admin/finance et /admin/commissions', () => {
    const root = process.cwd()
    const financePage = fs.readFileSync(path.join(root, 'app/admin/finance/page.tsx'), 'utf8')
    const commissionsPage = fs.readFileSync(path.join(root, 'app/admin/commissions/page.tsx'), 'utf8')

    assert.ok(financePage.includes('BalanceGeneralePanel'), 'BalanceGeneralePanel doit être intégré dans /admin/finance')
    assert.ok(commissionsPage.includes('SellerPayrollSummaryPanel'), 'SellerPayrollSummaryPanel doit être intégré dans /admin/commissions')
  })
})
