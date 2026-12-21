import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { INITIAL_SUIVI_DANONE } from '../lib/danone-suivi-data.ts'
import { applyDefaultEmballageHeaders } from '../lib/msAccessReceptionsEngine.ts'
import {
  DANONE_DISCREPANCY_TOLERANCE_DH,
  OFFICIAL_EMBALLAGE_SLOTS,
  auditDanoneDiscrepancies,
  buildDanoneDiscrepancyTelegramPayload,
  exportDiscrepanciesToCsv,
} from '../lib/danoneDiscrepancyEngine.ts'

const rootDir = path.resolve(import.meta.dirname, '..')

function makeCleanReception(overrides = {}) {
  const entete = applyDefaultEmballageHeaders({
    NCommande: '2026/00101',
    TypeCommande: 'R',
    Codefournisseur: 'CENTRALE DANONE',
    Datecommande: '15/09/2026',
    QteEmballage1: 10,
    QteEmballage2: 0,
    QteEmballage3: 0,
    QteEmballage4: 0,
    QteEmballage5: 22,
    QteEmballage6: 0,
    QteEmballage7: 0,
    QteEmballageR1: 10,
    QteEmballageR2: 0,
    QteEmballageR3: 0,
    QteEmballageR4: 0,
    QteEmballageR5: 22,
    QteEmballageR6: 0,
    QteEmballageR7: 0,
    QteEmballageM1: 0,
    QteEmballageM2: 0,
    QteEmballageM3: 0,
    QteEmballageM4: 0,
    QteEmballageM5: 0,
    QteEmballageM6: 0,
    QteEmballageM7: 0,
    Mntfacture: 888,
    Valider: true,
    Mntremise: 0,
    TVAA: 0,
    TauxRemiseT: 0,
    TauxRemiseHT: 0,
    TauxRemiseTva: 0,
    TotalNet: 88800,
    Remise: 0,
    TotalValeur: 88800,
    NFACTURE: '26/009299001',
    PromosT: 0,
    ...(overrides.entete || {}),
  })

  const details = overrides.details || [
    {
      NCommande: entete.NCommande,
      CodeArticle: '1010', // LP SALIM ELO 47CL: puBrut=3.70, tva=0, uniteEmb=24
      QteCommandee: 10,
      PrixUnitaireC: 3.7,
      TauxRemise: 0,
      Tva: 0,
      CodeEmballage: '100',
      UniteEmballage: 24,
      QteTotal: 240,
      qtesupp: 0,
      RRecup: 0,
      RComer: 0,
      RTeche: 0,
      TotRend: 0,
      VTotRend: 0,
      PrixUnitaireVente: 4.0,
    },
  ]

  return {
    entete,
    details,
    factoryInvoice: overrides.factoryInvoice || null,
  }
}

test('danone-discrepancy: clean invoice (0.00 DH) and September reference dataset (85 invoices x 27 cheques = 16,167,476.21 DH) report OK', () => {
  assert.deepEqual(
    OFFICIAL_EMBALLAGE_SLOTS.map((s) => s.officialPrice),
    [24, 48, 32, 24, 200, 0, 27]
  )

  const cleanReport = auditDanoneDiscrepancies({
    receptions: [makeCleanReception()],
    suivi: INITIAL_SUIVI_DANONE,
  })

  assert.equal(cleanReport.summary.overallStatus, 'OK')
  assert.equal(cleanReport.summary.totalDiscrepanciesCount, 0)
  assert.equal(cleanReport.summary.criticalCount, 0)
  assert.equal(cleanReport.summary.warningCount, 0)
  assert.equal(cleanReport.summary.netImpactDH, 0)
  assert.equal(cleanReport.summary.paymentsAuditedCount, 27)
  assert.equal(cleanReport.summary.invoicesAuditedCount, 86) // 85 suivi + 1 clean reception
  assert.equal(cleanReport.summary.okInvoicesCount, 86)
  assert.equal(INITIAL_SUIVI_DANONE.totalMontantFacture, 16167476.21)
})

test('danone-discrepancy: detects unit price variance, TVA bracket error, and RT discount gap', () => {
  const rec = makeCleanReception({
    details: [
      {
        NCommande: '2026/00101',
        CodeArticle: '1010', // catalog puBrut=3.70, tva=0%
        QteCommandee: 10,
        PrixUnitaireC: 3.95, // +0.25 DH * 240 = +60.00 DH (CRITICAL >= 50)
        TauxRemise: 0,
        Tva: 0,
        CodeEmballage: '100',
        UniteEmballage: 24,
        QteTotal: 240,
        qtesupp: 0,
        RRecup: 0,
        RComer: 0,
        RTeche: 0,
        TotRend: 0,
        VTotRend: 0,
        PrixUnitaireVente: 4.0,
      },
      {
        NCommande: '2026/00101',
        CodeArticle: '1270', // BEURRE CL 2.5Kg: puBrut=220, tva=14%
        QteCommandee: 2,
        PrixUnitaireC: 220,
        TauxRemise: 0,
        Tva: 0.2, // Wrong 20% instead of 14% -> +6% on 1760 DH = +105.60 DH
        CodeEmballage: '',
        UniteEmballage: 4,
        QteTotal: 8,
        qtesupp: 0,
        RRecup: 0,
        RComer: 0,
        RTeche: 0,
        TotRend: 0,
        VTotRend: 0,
        PrixUnitaireVente: 235,
      },
      {
        NCommande: '2026/00101',
        CodeArticle: '1040', // SALIM 1L ENTIER: puBrut=10.10, tauxRemiseUnitaire=1.5655
        QteCommandee: 10,
        PrixUnitaireC: 10.1,
        TauxRemise: 0, // Missing RT = 1.5655 * 60 = 93.93 DH
        Tva: 0,
        CodeEmballage: '',
        UniteEmballage: 6,
        QteTotal: 60,
        qtesupp: 0,
        RRecup: 0,
        RComer: 0,
        RTeche: 0,
        TotRend: 0,
        VTotRend: 0,
        PrixUnitaireVente: 10.5,
      },
    ],
  })

  const report = auditDanoneDiscrepancies({ receptions: [rec] })
  assert.equal(report.summary.overallStatus, 'CRITICAL')
  assert.equal(report.summary.byCategory.UNIT_PRICE, 1)
  assert.equal(report.summary.byCategory.TVA, 1)
  assert.equal(report.summary.byCategory.QTY_DISCOUNT, 1)

  const puItem = report.items.find((i) => i.category === 'UNIT_PRICE')
  assert.equal(puItem.impactDH, 60)
  assert.equal(puItem.direction, 'FACTORY_FAVOR')

  const tvaItem = report.items.find((i) => i.category === 'TVA')
  assert.equal(tvaItem.severity, 'CRITICAL')
  assert.equal(tvaItem.impactDH, 88) // TotalNetHT = 1760/1.2 = 1466.67; 20% (293.33) - 14% (205.33) = 88.00 DH

  const rtItem = report.items.find((i) => i.category === 'QTY_DISCOUNT')
  assert.equal(rtItem.impactDH, 93.93)
})

test('danone-discrepancy: detects 22 wooden pallets (22 x 200 DH = 4,400 DH) consignation discrepancy', () => {
  const rec = makeCleanReception({
    factoryInvoice: {
      nFacture: '26/009299001',
      emballages: {
        qte1: 10,
        qteR1: 10,
        qte5: 22, // Factory forgot to deduct 22 returned pallets -> +4,400 DH overcharge
        qteR5: 0,
      },
    },
  })

  const report = auditDanoneDiscrepancies({ receptions: [rec] })
  assert.equal(report.summary.overallStatus, 'CRITICAL')
  assert.equal(report.summary.byCategory.EMBALLAGE, 1)

  const embItem = report.items.find((i) => i.category === 'EMBALLAGE')
  assert.equal(embItem.severity, 'CRITICAL')
  assert.equal(embItem.expectedAmountDH, 0)
  assert.equal(embItem.invoicedAmountDH, 4400)
  assert.equal(embItem.impactDH, 4400)
  assert.equal(embItem.direction, 'FACTORY_FAVOR')
})

test('danone-discrepancy: detects duplicate invoice number and cheque sum shortfall', () => {
  const firstInv = INITIAL_SUIVI_DANONE.invoices[0]
  const firstPmt = INITIAL_SUIVI_DANONE.payments[0]

  const mutatedSuivi = {
    ...INITIAL_SUIVI_DANONE,
    invoices: [
      ...INITIAL_SUIVI_DANONE.invoices,
      { ...firstInv, id: 'DUP-TEST-1' }, // Duplicate invoice number
    ],
    payments: INITIAL_SUIVI_DANONE.payments.map((p, idx) =>
      idx === 1
        ? { ...p, montantPaiementReleve: Number((p.montantPaiementReleve - 250).toFixed(2)) }
        : p
    ),
  }

  const report = auditDanoneDiscrepancies({ suivi: mutatedSuivi })
  assert.equal(report.summary.overallStatus, 'CRITICAL')
  assert.ok(report.summary.byCategory.CHEQUE_LINKING >= 2)
  assert.ok(
    report.items.some((i) => i.label.includes('dupliqué') && i.invoiceRef === firstInv.factureFormatee)
  )
  assert.ok(
    report.items.some(
      (i) => i.chequeRef === INITIAL_SUIVI_DANONE.payments[1].refPaiement && i.impactDH === -250
    )
  )
  assert.ok(firstPmt.refPaiement.length > 0)
})

test('danone-discrepancy: respects rounding tolerance (<= 0.05 DH ignored, 0.06 DH flagged)', () => {
  // 0.04 DH difference on 240 units (~0.0001667 DH/unit -> 888.04 vs 888.00) must be ignored
  const withinTolerance = makeCleanReception({
    details: [
      {
        NCommande: '2026/00101',
        CodeArticle: '1010',
        QteCommandee: 10,
        PrixUnitaireC: 3.7 + 0.04 / 240,
        TauxRemise: 0,
        Tva: 0,
        CodeEmballage: '100',
        UniteEmballage: 24,
        QteTotal: 240,
        qtesupp: 0,
        RRecup: 0,
        RComer: 0,
        RTeche: 0,
        TotRend: 0,
        VTotRend: 0,
        PrixUnitaireVente: 4.0,
      },
    ],
  })
  const okRep = auditDanoneDiscrepancies({ receptions: [withinTolerance] })
  assert.equal(okRep.summary.toleranceDH, DANONE_DISCREPANCY_TOLERANCE_DH)
  assert.equal(okRep.summary.totalDiscrepanciesCount, 0)
  assert.equal(okRep.summary.overallStatus, 'OK')

  // 0.08 DH difference (> 0.05 DH) MUST be flagged as WARNING
  const aboveTolerance = makeCleanReception({
    details: [
      {
        NCommande: '2026/00101',
        CodeArticle: '1010',
        QteCommandee: 10,
        PrixUnitaireC: 3.7 + 0.08 / 240,
        TauxRemise: 0,
        Tva: 0,
        CodeEmballage: '100',
        UniteEmballage: 24,
        QteTotal: 240,
        qtesupp: 0,
        RRecup: 0,
        RComer: 0,
        RTeche: 0,
        TotRend: 0,
        VTotRend: 0,
        PrixUnitaireVente: 4.0,
      },
    ],
  })
  const warnRep = auditDanoneDiscrepancies({ receptions: [aboveTolerance] })
  assert.equal(warnRep.summary.totalDiscrepanciesCount, 1)
  assert.equal(warnRep.summary.overallStatus, 'WARNING')
  assert.equal(warnRep.items[0].impactDH, 0.08)

  // CSV export & Telegram summary formatting
  const csv = exportDiscrepanciesToCsv(warnRep)
  assert.ok(csv.startsWith('\uFEFFID;Gravité;Catégorie'))
  assert.ok(csv.includes('UNIT_PRICE'))
  const tg = buildDanoneDiscrepancyTelegramPayload(warnRep)
  assert.equal(tg.severity, 'warning')
  assert.ok(tg.message.includes('0.08'))
})

test('danone-discrepancy: DanoneSuiviRapprochementView and achats/page.tsx integrate audit, filters, CSV, F32 jump, and Telegram', () => {
  const rapSrc = fs.readFileSync(
    path.join(rootDir, 'components', 'achats', 'DanoneSuiviRapprochementView.tsx'),
    'utf8'
  )
  assert.match(rapSrc, /auditDanoneDiscrepancies/)
  assert.match(rapSrc, /exportDiscrepanciesToCsv/)
  assert.match(rapSrc, /triggerTelegramSmartAlert/)
  assert.match(rapSrc, /onOpenInvoiceInF32/)
  assert.match(rapSrc, /EMBALLAGE/)
  assert.match(rapSrc, /PRIX_TVA/)

  const achatsPageSrc = fs.readFileSync(
    path.join(rootDir, 'app', 'admin', 'achats', 'page.tsx'),
    'utf8'
  )
  const achatsSecondarySrc = fs.readFileSync(
    path.join(rootDir, 'components', 'admin', 'achats', 'AchatsSecondaryModes.tsx'),
    'utf8'
  )
  assert.match(achatsPageSrc, /useAchatsController\(/)
  const achatsSrc = `${achatsPageSrc}\n${achatsSecondarySrc}`
  assert.match(achatsSrc, /auditDanoneDiscrepancies/)
  assert.match(achatsSrc, /purchaseDocs=\{records\}/)
  assert.match(achatsSrc, /triggerTelegramSmartAlert/)
})
