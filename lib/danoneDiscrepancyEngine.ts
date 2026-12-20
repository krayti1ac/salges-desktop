import {
  DANONE_SUPPLIER_CATALOG,
  T02_EMBALLAGES_ACCESS,
  type DanoneSupplierCatalogItem,
} from '@/lib/danone-supplier-catalog'
import {
  computeR32DetailsArticle2,
  evaluateF32RendusAgence,
  nz,
  type T32ReceptionDetail,
  type T32ReceptionEntete,
} from '@/lib/msAccessReceptionsEngine'
import type { SuiviInvoiceRecord, SuiviRapprochementData } from '@/lib/danone-suivi-data'

export const DANONE_DISCREPANCY_TOLERANCE_DH = 0.05
export const DANONE_CRITICAL_AMOUNT_THRESHOLD_DH = 50

export const OFFICIAL_EMBALLAGE_SLOTS = T02_EMBALLAGES_ACCESS.map((slot) => ({
  slotIndex: slot.slotIndex,
  code: slot.codeEmballage,
  designation: slot.designation,
  officialPrice: slot.prixEmballage,
}))

export type DiscrepancyCategory =
  | 'UNIT_PRICE'
  | 'QTY_DISCOUNT'
  | 'TVA'
  | 'EMBALLAGE'
  | 'CHEQUE_LINKING'

export type DiscrepancySeverity = 'OK' | 'WARNING' | 'CRITICAL'

export type ImpactDirection = 'FACTORY_FAVOR' | 'AGENCY_FAVOR' | 'NEUTRAL'

export interface FactoryInvoiceLineComparison {
  codeArticle: string
  designation?: string
  qteTotal: number
  prixUnitaire: number
  tauxRemise?: number
  remiseTotal?: number
  tvaRate?: number
}

export interface FactoryInvoiceEmballages {
  qte1?: number
  qte2?: number
  qte3?: number
  qte4?: number
  qte5?: number
  qte6?: number
  qte7?: number
  qteR1?: number
  qteR2?: number
  qteR3?: number
  qteR4?: number
  qteR5?: number
  qteR6?: number
  qteR7?: number
  prix1?: number
  prix2?: number
  prix3?: number
  prix4?: number
  prix5?: number
  prix6?: number
  prix7?: number
  consignationDH?: number
  deconsignationDH?: number
  netEmbalDH?: number
}

export interface FactoryInvoiceComparison {
  nFacture: string
  dateFacture?: string
  totalHT?: number
  totalTVA?: number
  tva0Base?: number
  tva14Base?: number
  tva20Base?: number
  totalRemise?: number
  totalTTC?: number
  netFacture?: number
  emballages?: FactoryInvoiceEmballages
  lines?: FactoryInvoiceLineComparison[]
}

export interface ReceptionAuditRecord {
  entete: T32ReceptionEntete
  details: T32ReceptionDetail[]
  factoryInvoice?: FactoryInvoiceComparison | null
}

export interface PurchaseDocLineAuditLike {
  articleCode: string
  articleName: string
  prixUnitaire: number
  emballage?: string
  qteEmb: number
  manque?: number
  uniteEmb: number
  qteTotal: number
  remise: number
  montant: number
  tvaRate?: number
}

export interface PurchaseDocAuditLike {
  id?: string
  bonReception: string
  nFacture: string
  fournisseur?: string
  dateAchat?: string
  lines: PurchaseDocLineAuditLike[]
  embRecus?: {
    casier24?: number
    d40Haut?: number
    cPlf?: number
    casierTetra?: number
    paletteBois?: number
    cALait?: number
  }
  embManque?: {
    casier24?: number
    d40Haut?: number
    cPlf?: number
    casierTetra?: number
    paletteBois?: number
    cALait?: number
  }
  prixEmballage?: {
    prix1?: number
    prix2?: number
    prix3?: number
    prix4?: number
    prix5?: number
    prix6?: number
    prix7?: number
  }
  totalRemise?: number
  totalMontant?: number
  factoryInvoice?: FactoryInvoiceComparison | null
}

export interface DanoneDiscrepancyItem {
  id: string
  category: DiscrepancyCategory
  severity: Exclude<DiscrepancySeverity, 'OK'>
  invoiceRef: string
  nCommande?: string
  chequeRef?: string
  dateOperation?: string
  articleCode?: string
  label: string
  detail: string
  expectedAmountDH: number
  invoicedAmountDH: number
  /** Signed impact: invoiced - expected. >0 = overcharge (factory favor), <0 = agency favor */
  impactDH: number
  direction: ImpactDirection
}

export interface DanoneDiscrepancySummary {
  invoicesAuditedCount: number
  paymentsAuditedCount: number
  receptionsAuditedCount: number
  totalDiscrepanciesCount: number
  criticalCount: number
  warningCount: number
  okInvoicesCount: number
  byCategory: Record<DiscrepancyCategory, number>
  /** Signed sum (invoiced - expected): >0 means factory overcharged, <0 means in agency's favor */
  netImpactDH: number
  /** Sum of positive overcharges billed by factory above expected amount (recoverable before cheque) */
  overchargedFactoryFavorDH: number
  /** Sum of favorable differences (expected > invoiced) */
  underchargedAgencyFavorDH: number
  overallStatus: DiscrepancySeverity
  toleranceDH: number
}

export interface DanoneDiscrepancyAuditReport {
  generatedAt: string
  summary: DanoneDiscrepancySummary
  items: DanoneDiscrepancyItem[]
}

export interface DanoneDiscrepancyAuditInput {
  receptions?: ReceptionAuditRecord[]
  purchaseDocs?: PurchaseDocAuditLike[]
  suivi?: SuiviRapprochementData | null
  catalog?: DanoneSupplierCatalogItem[]
  toleranceDH?: number
  criticalThresholdDH?: number
}

function round2(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function normalizeTvaRate(raw: number | null | undefined): number {
  const n = nz(raw, 0)
  if (n <= 0) return 0
  return n > 1 ? round2(n / 100) : round2(n)
}

function normalizeRefKey(value: string | null | undefined): string {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
}

function normalizeArticleDesignation(value: string | null | undefined): string {
  return String(value || '')
    .replace(/^\d+\s+/, '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ')
}

export function findDanoneCatalogItem(
  codeOrRef: string | null | undefined,
  designation?: string | null,
  catalog: DanoneSupplierCatalogItem[] = DANONE_SUPPLIER_CATALOG
): DanoneSupplierCatalogItem | undefined {
  const cleanCode = normalizeRefKey(codeOrRef)
  if (cleanCode) {
    const direct = catalog.find(
      (c) =>
        normalizeRefKey(c.codeInterne) === cleanCode ||
        normalizeRefKey(c.refUsine) === cleanCode ||
        (c.altRefUsine && normalizeRefKey(c.altRefUsine) === cleanCode)
    )
    if (direct) return direct
  }
  const normDes = normalizeArticleDesignation(designation)
  if (normDes) {
    return catalog.find((c) => normalizeArticleDesignation(c.designation) === normDes)
  }
  return undefined
}

function resolveDirection(impactDH: number, toleranceDH: number): ImpactDirection {
  if (impactDH > toleranceDH) return 'FACTORY_FAVOR'
  if (impactDH < -toleranceDH) return 'AGENCY_FAVOR'
  return 'NEUTRAL'
}

export function convertPurchaseDocToReceptionAudit(
  doc: PurchaseDocAuditLike,
  catalog: DanoneSupplierCatalogItem[] = DANONE_SUPPLIER_CATALOG
): ReceptionAuditRecord {
  const entete: T32ReceptionEntete = {
    NCommande: doc.bonReception || doc.id || '',
    TypeCommande: 'R',
    Codefournisseur: doc.fournisseur || 'CENTRALE DANONE',
    Datecommande: doc.dateAchat || '',
    CodeEmballage1: '100',
    PrixEmballage1: doc.prixEmballage?.prix1 ?? 24,
    QteEmballage1: doc.embRecus?.casier24 ?? 0,
    CodeEmballage2: '200',
    PrixEmballage2: doc.prixEmballage?.prix2 ?? 48,
    QteEmballage2: doc.embRecus?.d40Haut ?? 0,
    CodeEmballage3: '250',
    PrixEmballage3: doc.prixEmballage?.prix3 ?? 32,
    QteEmballage3: doc.embRecus?.cPlf ?? 0,
    CodeEmballage4: '251',
    PrixEmballage4: doc.prixEmballage?.prix4 ?? 24,
    QteEmballage4: doc.embRecus?.casierTetra ?? 0,
    CodeEmballage5: '252',
    PrixEmballage5: doc.prixEmballage?.prix5 ?? 200,
    QteEmballage5: doc.embRecus?.paletteBois ?? 0,
    CodeEmballage6: '253',
    PrixEmballage6: doc.prixEmballage?.prix6 ?? 0,
    QteEmballage6: 0,
    CodeEmballage7: '335',
    PrixEmballage7: doc.prixEmballage?.prix7 ?? 27,
    QteEmballage7: doc.embRecus?.cALait ?? 0,
    QteEmballageR1: 0,
    QteEmballageR2: 0,
    QteEmballageR3: 0,
    QteEmballageR4: 0,
    QteEmballageR5: 0,
    QteEmballageR6: 0,
    QteEmballageR7: 0,
    QteEmballageM1: doc.embManque?.casier24 ?? 0,
    QteEmballageM2: doc.embManque?.d40Haut ?? 0,
    QteEmballageM3: doc.embManque?.cPlf ?? 0,
    QteEmballageM4: doc.embManque?.casierTetra ?? 0,
    QteEmballageM5: doc.embManque?.paletteBois ?? 0,
    QteEmballageM6: 0,
    QteEmballageM7: doc.embManque?.cALait ?? 0,
    Mntfacture: nz(doc.totalMontant, 0),
    Valider: true,
    Mntremise: nz(doc.totalRemise, 0),
    TVAA: 0,
    TauxRemiseT: 0,
    TauxRemiseHT: 0,
    TauxRemiseTva: 0,
    TotalNet: Math.round(nz(doc.totalMontant, 0) * 100),
    Remise: Math.round(nz(doc.totalRemise, 0) * 100),
    TotalValeur: Math.round(nz(doc.totalMontant, 0) * 100),
    NFACTURE: doc.nFacture || doc.bonReception || '',
    PromosT: 0,
  }

  const details: T32ReceptionDetail[] = (doc.lines || []).map((l) => {
    const cat = findDanoneCatalogItem(l.articleCode, l.articleName, catalog)
    const qteTotal = nz(l.qteTotal, 0)
    const unitRemise = qteTotal > 0 ? nz(l.remise, 0) / qteTotal : 0
    return {
      NCommande: entete.NCommande,
      CodeArticle: l.articleCode,
      QteCommandee: nz(l.qteEmb, 0),
      PrixUnitaireC: nz(l.prixUnitaire, 0),
      TauxRemise: unitRemise,
      Tva: l.tvaRate !== undefined ? normalizeTvaRate(l.tvaRate) : cat ? cat.tauxTva : 0,
      CodeEmballage: cat?.codeEmballage || '',
      UniteEmballage: nz(l.uniteEmb, cat?.uniteEmb || 1),
      QteTotal: qteTotal,
      qtesupp: nz(l.manque, 0),
      RRecup: 0,
      RComer: 0,
      RTeche: 0,
      TotRend: 0,
      VTotRend: 0,
      PrixUnitaireVente: nz(l.prixUnitaire, 0),
    }
  })

  return {
    entete,
    details,
    factoryInvoice: doc.factoryInvoice || null,
  }
}

function getEmballageSlotValues(entete: T32ReceptionEntete) {
  return [
    { slot: 1, code: '100', label: 'CASIER 24', officialPrice: 24, headerPrice: nz(entete.PrixEmballage1, 24), qteRecu: nz(entete.QteEmballage1, 0), qteRendu: nz(entete.QteEmballageR1, 0), qteManque: nz(entete.QteEmballageM1, 0) },
    { slot: 2, code: '200', label: 'D40 HAUT', officialPrice: 48, headerPrice: nz(entete.PrixEmballage2, 48), qteRecu: nz(entete.QteEmballage2, 0), qteRendu: nz(entete.QteEmballageR2, 0), qteManque: nz(entete.QteEmballageM2, 0) },
    { slot: 3, code: '250', label: 'C.PLF', officialPrice: 32, headerPrice: nz(entete.PrixEmballage3, 32), qteRecu: nz(entete.QteEmballage3, 0), qteRendu: nz(entete.QteEmballageR3, 0), qteManque: nz(entete.QteEmballageM3, 0) },
    { slot: 4, code: '251', label: 'Casier Tetra', officialPrice: 24, headerPrice: nz(entete.PrixEmballage4, 24), qteRecu: nz(entete.QteEmballage4, 0), qteRendu: nz(entete.QteEmballageR4, 0), qteManque: nz(entete.QteEmballageM4, 0) },
    { slot: 5, code: '252', label: 'PALETTE EN BOIS', officialPrice: 200, headerPrice: nz(entete.PrixEmballage5, 200), qteRecu: nz(entete.QteEmballage5, 0), qteRendu: nz(entete.QteEmballageR5, 0), qteManque: nz(entete.QteEmballageM5, 0) },
    { slot: 6, code: '253', label: 'AUTRE', officialPrice: 0, headerPrice: nz(entete.PrixEmballage6, 0), qteRecu: nz(entete.QteEmballage6, 0), qteRendu: nz(entete.QteEmballageR6, 0), qteManque: nz(entete.QteEmballageM6, 0) },
    { slot: 7, code: '335', label: 'C. A LAIT', officialPrice: 27, headerPrice: nz(entete.PrixEmballage7, 27), qteRecu: nz(entete.QteEmballage7, 0), qteRendu: nz(entete.QteEmballageR7, 0), qteManque: nz(entete.QteEmballageM7, 0) },
  ]
}

export function auditDanoneDiscrepancies(
  input: DanoneDiscrepancyAuditInput
): DanoneDiscrepancyAuditReport {
  const toleranceDH = input.toleranceDH ?? DANONE_DISCREPANCY_TOLERANCE_DH
  const criticalThresholdDH = input.criticalThresholdDH ?? DANONE_CRITICAL_AMOUNT_THRESHOLD_DH
  const catalog = input.catalog ?? DANONE_SUPPLIER_CATALOG

  const items: DanoneDiscrepancyItem[] = []
  const auditedInvoiceRefs = new Set<string>()
  const discrepancyInvoiceRefs = new Set<string>()
  let seq = 1

  const pushItem = (
    item: Omit<DanoneDiscrepancyItem, 'id' | 'direction' | 'expectedAmountDH' | 'invoicedAmountDH' | 'impactDH'> & {
      expectedAmountDH: number
      invoicedAmountDH: number
      impactDH?: number
    }
  ) => {
    const expected = round2(item.expectedAmountDH)
    const invoiced = round2(item.invoicedAmountDH)
    const impact = round2(item.impactDH !== undefined ? item.impactDH : invoiced - expected)
    if (Math.abs(impact) <= toleranceDH && item.category !== 'CHEQUE_LINKING') {
      return
    }
    const id = `DISC-${String(seq++).padStart(4, '0')}`
    if (item.invoiceRef) {
      auditedInvoiceRefs.add(normalizeRefKey(item.invoiceRef))
      discrepancyInvoiceRefs.add(normalizeRefKey(item.invoiceRef))
    }
    items.push({
      ...item,
      id,
      expectedAmountDH: expected,
      invoicedAmountDH: invoiced,
      impactDH: impact,
      direction: resolveDirection(impact, toleranceDH),
    })
  }

  const allReceptions: ReceptionAuditRecord[] = [
    ...(input.receptions || []),
    ...(input.purchaseDocs || []).map((doc) => convertPurchaseDocToReceptionAudit(doc, catalog)),
  ]

  // ============================================================================
  // A. Audit T32 / F32 Receptions vs Catalog & Optional Factory PDF Invoice
  // ============================================================================
  for (const rec of allReceptions) {
    const { entete, details, factoryInvoice } = rec
    const invoiceRef = String(
      factoryInvoice?.nFacture || entete.NFACTURE || entete.NCommande || 'BL-SANS-REF'
    ).trim()
    const dateOp = factoryInvoice?.dateFacture || entete.Datecommande || ''
    auditedInvoiceRefs.add(normalizeRefKey(invoiceRef))

    const f32Summary = evaluateF32RendusAgence(entete, details)

    // 1..3 Line-level audit (Unit Price, Qty/Discount RT, TVA bracket)
    for (const detail of details) {
      const cat = findDanoneCatalogItem(detail.CodeArticle, undefined, catalog)
      const computed = computeR32DetailsArticle2(detail)
      const netQty = Math.max(0, nz(detail.QteTotal, 0) - nz(computed.TotRend, 0))

      // 1) Unit price vs Danone supplier catalog
      if (cat && netQty > 0) {
        const expectedLineBrut = round2(cat.puBrut * netQty)
        const invoicedLineBrut = round2(nz(detail.PrixUnitaireC) * netQty)
        const priceDiff = round2(invoicedLineBrut - expectedLineBrut)
        if (Math.abs(priceDiff) > toleranceDH) {
          pushItem({
            category: 'UNIT_PRICE',
            severity: Math.abs(priceDiff) >= criticalThresholdDH ? 'CRITICAL' : 'WARNING',
            invoiceRef,
            nCommande: entete.NCommande,
            dateOperation: dateOp,
            articleCode: detail.CodeArticle,
            label: `PU facturé ≠ Catalogue (${detail.CodeArticle} — ${cat.designation})`,
            detail: `PU facturé ${nz(detail.PrixUnitaireC).toFixed(4)} DH vs Catalogue ${cat.puBrut.toFixed(4)} DH × ${netQty} u`,
            expectedAmountDH: expectedLineBrut,
            invoicedAmountDH: invoicedLineBrut,
            impactDH: priceDiff,
          })
        }
      }

      // 2) Quantity coherence & Remise RT vs catalog
      const expectedFormulaQty =
        nz(detail.QteCommandee) * nz(detail.UniteEmballage) + nz(detail.qtesupp)
      if (nz(detail.QteCommandee) > 0 && nz(detail.UniteEmballage) > 0) {
        const qtyDelta = nz(detail.QteTotal) - expectedFormulaQty
        if (qtyDelta !== 0) {
          const puRef = cat ? cat.puBrut : nz(detail.PrixUnitaireC)
          const qtyImpact = round2(qtyDelta * puRef)
          if (Math.abs(qtyImpact) > toleranceDH) {
            pushItem({
              category: 'QTY_DISCOUNT',
              severity: Math.abs(qtyImpact) >= criticalThresholdDH ? 'CRITICAL' : 'WARNING',
              invoiceRef,
              nCommande: entete.NCommande,
              dateOperation: dateOp,
              articleCode: detail.CodeArticle,
              label: `Écart QteTotal (${detail.CodeArticle})`,
              detail: `QteTotal ${nz(detail.QteTotal)} u ≠ formule (${nz(detail.QteCommandee)}×${nz(detail.UniteEmballage)}+${nz(detail.qtesupp)} = ${expectedFormulaQty} u)`,
              expectedAmountDH: round2(expectedFormulaQty * puRef),
              invoicedAmountDH: round2(nz(detail.QteTotal) * puRef),
              impactDH: qtyImpact,
            })
          }
        }
      }

      if (cat && cat.tauxRemiseUnitaire > 0 && netQty > 0) {
        const expectedRT = round2(cat.tauxRemiseUnitaire * netQty)
        const actualRT = round2(nz(detail.TauxRemise) * netQty)
        // Missing discount (actualRT < expectedRT) costs the agency => positive impactDH (factory favor)
        const rtImpact = round2(expectedRT - actualRT)
        if (Math.abs(rtImpact) > toleranceDH) {
          pushItem({
            category: 'QTY_DISCOUNT',
            severity: Math.abs(rtImpact) >= criticalThresholdDH ? 'CRITICAL' : 'WARNING',
            invoiceRef,
            nCommande: entete.NCommande,
            dateOperation: dateOp,
            articleCode: detail.CodeArticle,
            label: `Écart Remise RT (${detail.CodeArticle} — ${cat.designation})`,
            detail: `Remise appliquée ${actualRT.toFixed(2)} DH vs Remise catalogue attendue ${expectedRT.toFixed(2)} DH`,
            expectedAmountDH: expectedRT,
            invoicedAmountDH: actualRT,
            impactDH: rtImpact,
          })
        }
      }

      // 3) TVA bracket audit (0% / 14% / 20%)
      if (cat && netQty > 0) {
        const actualRate = normalizeTvaRate(detail.Tva)
        const expectedRate = normalizeTvaRate(cat.tauxTva)
        if (Math.abs(actualRate - expectedRate) > 0.001) {
          const expectedTvaVal = round2(computed.TotalNetHT * expectedRate)
          const actualTvaVal = round2(computed.TotalNetHT * actualRate)
          const tvaDiff = round2(actualTvaVal - expectedTvaVal)
          if (Math.abs(tvaDiff) > toleranceDH) {
            pushItem({
              category: 'TVA',
              severity: 'CRITICAL',
              invoiceRef,
              nCommande: entete.NCommande,
              dateOperation: dateOp,
              articleCode: detail.CodeArticle,
              label: `Taux TVA erroné (${detail.CodeArticle} — ${cat.designation})`,
              detail: `TVA appliquée ${(actualRate * 100).toFixed(0)}% (${actualTvaVal.toFixed(2)} DH) ≠ barème officiel ${(expectedRate * 100).toFixed(0)}% (${expectedTvaVal.toFixed(2)} DH)`,
              expectedAmountDH: expectedTvaVal,
              invoicedAmountDH: actualTvaVal,
              impactDH: tvaDiff,
            })
          }
        }
      }
    }

    // 4) Emballage & Pallet custody audit (7 official slots: 24, 48, 32, 24, 200, 0, 27 DH)
    const slots = getEmballageSlotValues(entete)
    for (const s of slots) {
      const netQty = s.qteRecu - s.qteRendu
      if (s.headerPrice !== s.officialPrice && (s.qteRecu > 0 || s.qteRendu > 0)) {
        const expectedVal = round2(netQty * s.officialPrice)
        const headerVal = round2(netQty * s.headerPrice)
        const diff = round2(headerVal - expectedVal)
        if (Math.abs(diff) > toleranceDH) {
          pushItem({
            category: 'EMBALLAGE',
            severity: 'CRITICAL',
            invoiceRef,
            nCommande: entete.NCommande,
            dateOperation: dateOp,
            label: `Tarif consigne ${s.label} (Code ${s.code}) non conforme`,
            detail: `Tarif ${s.headerPrice} DH ≠ tarif officiel ${s.officialPrice} DH sur solde net ${netQty} (${s.qteRecu} reçus - ${s.qteRendu} rendus)`,
            expectedAmountDH: expectedVal,
            invoicedAmountDH: headerVal,
            impactDH: diff,
          })
        }
      }

      if (s.qteManque > 0 && s.officialPrice > 0) {
        const manqueVal = round2(s.qteManque * s.officialPrice)
        if (manqueVal > toleranceDH) {
          pushItem({
            category: 'EMBALLAGE',
            severity: 'CRITICAL',
            invoiceRef,
            nCommande: entete.NCommande,
            dateOperation: dateOp,
            label: `Manque emballage ${s.label} (${s.qteManque} × ${s.officialPrice} DH)`,
            detail: `${s.qteManque} unité(s) manquante(s) déclarée(s) sur ${s.label} (Code ${s.code}) = ${manqueVal.toFixed(2)} DH de consigne à régulariser`,
            expectedAmountDH: 0,
            invoicedAmountDH: manqueVal,
            impactDH: manqueVal,
          })
        }
      }
    }

    // 5) Direct Reception vs Factory PDF Invoice comparison (if supplied)
    if (factoryInvoice) {
      // Compare factory lines vs reception lines
      if (Array.isArray(factoryInvoice.lines) && factoryInvoice.lines.length > 0) {
        for (const fLine of factoryInvoice.lines) {
          const recLine = details.find(
            (d) => normalizeRefKey(d.CodeArticle) === normalizeRefKey(fLine.codeArticle)
          )
          const cat = findDanoneCatalogItem(fLine.codeArticle, fLine.designation, catalog)
          if (!recLine) {
            const ghostVal = round2(nz(fLine.qteTotal) * nz(fLine.prixUnitaire))
            if (Math.abs(ghostVal) > toleranceDH) {
              pushItem({
                category: 'QTY_DISCOUNT',
                severity: 'CRITICAL',
                invoiceRef,
                nCommande: entete.NCommande,
                dateOperation: dateOp,
                articleCode: fLine.codeArticle,
                label: `Article facturé absent de la réception (${fLine.codeArticle})`,
                detail: `Facture usine inclut ${fLine.qteTotal} u × ${fLine.prixUnitaire.toFixed(4)} DH non réceptionnées`,
                expectedAmountDH: 0,
                invoicedAmountDH: ghostVal,
                impactDH: ghostVal,
              })
            }
            continue
          }

          // Factory PU vs Reception PU
          const puDiffDH = round2((nz(fLine.prixUnitaire) - nz(recLine.PrixUnitaireC)) * nz(fLine.qteTotal))
          if (Math.abs(puDiffDH) > toleranceDH) {
            pushItem({
              category: 'UNIT_PRICE',
              severity: Math.abs(puDiffDH) >= criticalThresholdDH ? 'CRITICAL' : 'WARNING',
              invoiceRef,
              nCommande: entete.NCommande,
              dateOperation: dateOp,
              articleCode: fLine.codeArticle,
              label: `PU Facture Usine ≠ BL Réception (${fLine.codeArticle})`,
              detail: `Facture usine ${nz(fLine.prixUnitaire).toFixed(4)} DH vs BL ${nz(recLine.PrixUnitaireC).toFixed(4)} DH × ${fLine.qteTotal} u`,
              expectedAmountDH: round2(nz(recLine.PrixUnitaireC) * nz(fLine.qteTotal)),
              invoicedAmountDH: round2(nz(fLine.prixUnitaire) * nz(fLine.qteTotal)),
              impactDH: puDiffDH,
            })
          }

          // Factory Qty vs Reception Qty
          const qtyDelta = nz(fLine.qteTotal) - nz(recLine.QteTotal)
          if (qtyDelta !== 0) {
            const qtyDiffDH = round2(qtyDelta * nz(recLine.PrixUnitaireC))
            if (Math.abs(qtyDiffDH) > toleranceDH) {
              pushItem({
                category: 'QTY_DISCOUNT',
                severity: 'CRITICAL',
                invoiceRef,
                nCommande: entete.NCommande,
                dateOperation: dateOp,
                articleCode: fLine.codeArticle,
                label: `Quantité Facture Usine ≠ Réception (${fLine.codeArticle})`,
                detail: `Facturé ${fLine.qteTotal} u vs Réceptionné ${recLine.QteTotal} u (écart ${qtyDelta > 0 ? '+' : ''}${qtyDelta} u)`,
                expectedAmountDH: round2(nz(recLine.QteTotal) * nz(recLine.PrixUnitaireC)),
                invoicedAmountDH: round2(nz(fLine.qteTotal) * nz(recLine.PrixUnitaireC)),
                impactDH: qtyDiffDH,
              })
            }
          }

          // Factory TVA rate vs Catalog/Reception TVA rate
          if (fLine.tvaRate !== undefined) {
            const fRate = normalizeTvaRate(fLine.tvaRate)
            const expRate = cat ? normalizeTvaRate(cat.tauxTva) : normalizeTvaRate(recLine.Tva)
            if (Math.abs(fRate - expRate) > 0.001) {
              const lineHT = round2(nz(fLine.qteTotal) * nz(fLine.prixUnitaire) - nz(fLine.remiseTotal))
              const tvaImpact = round2(lineHT * (fRate - expRate))
              if (Math.abs(tvaImpact) > toleranceDH) {
                pushItem({
                  category: 'TVA',
                  severity: 'CRITICAL',
                  invoiceRef,
                  nCommande: entete.NCommande,
                  dateOperation: dateOp,
                  articleCode: fLine.codeArticle,
                  label: `TVA Facture Usine ≠ Barème (${fLine.codeArticle})`,
                  detail: `Facture usine ${(fRate * 100).toFixed(0)}% vs attendu ${(expRate * 100).toFixed(0)}% sur HT ${lineHT.toFixed(2)} DH`,
                  expectedAmountDH: round2(lineHT * expRate),
                  invoicedAmountDH: round2(lineHT * fRate),
                  impactDH: tvaImpact,
                })
              }
            }
          }
        }
      }

      // Compare Factory total TVA vs Reception computed TVA
      if (factoryInvoice.totalTVA !== undefined) {
        const tvaDiff = round2(nz(factoryInvoice.totalTVA) - f32Summary.totalTVA)
        if (Math.abs(tvaDiff) > toleranceDH) {
          pushItem({
            category: 'TVA',
            severity: 'CRITICAL',
            invoiceRef,
            nCommande: entete.NCommande,
            dateOperation: dateOp,
            label: `Total TVA Facture Usine ≠ Calcul F32 (0% / 14% / 20%)`,
            detail: `TVA facture ${nz(factoryInvoice.totalTVA).toFixed(2)} DH vs F32 ${f32Summary.totalTVA.toFixed(2)} DH (TVA14=${f32Summary.montantTVA14.toFixed(2)}, TVA20=${f32Summary.montantTVA20.toFixed(2)})`,
            expectedAmountDH: f32Summary.totalTVA,
            invoicedAmountDH: nz(factoryInvoice.totalTVA),
            impactDH: tvaDiff,
          })
        }
      }

      // Compare Factory Emballages (Consignation / Déconsignation / NetEmbal / Pallets 200 DH)
      if (factoryInvoice.emballages) {
        const fEmb = factoryInvoice.emballages
        const billedNetEmbal =
          fEmb.netEmbalDH !== undefined
            ? nz(fEmb.netEmbalDH)
            : fEmb.consignationDH !== undefined || fEmb.deconsignationDH !== undefined
              ? nz(fEmb.consignationDH) - nz(fEmb.deconsignationDH)
              : (nz(fEmb.qte1) - nz(fEmb.qteR1)) * nz(fEmb.prix1, 24) +
                (nz(fEmb.qte2) - nz(fEmb.qteR2)) * nz(fEmb.prix2, 48) +
                (nz(fEmb.qte3) - nz(fEmb.qteR3)) * nz(fEmb.prix3, 32) +
                (nz(fEmb.qte4) - nz(fEmb.qteR4)) * nz(fEmb.prix4, 24) +
                (nz(fEmb.qte5) - nz(fEmb.qteR5)) * nz(fEmb.prix5, 200) +
                (nz(fEmb.qte6) - nz(fEmb.qteR6)) * nz(fEmb.prix6, 0) +
                (nz(fEmb.qte7) - nz(fEmb.qteR7)) * nz(fEmb.prix7, 27)

        const embDiff = round2(billedNetEmbal - f32Summary.NetEmbal)
        if (Math.abs(embDiff) > toleranceDH) {
          const palletNote =
            fEmb.qte5 !== undefined && fEmb.qte5 !== nz(entete.QteEmballage5)
              ? ` (Palettes 200 DH: facturées ${fEmb.qte5} vs réception ${nz(entete.QteEmballage5)})`
              : ''
          pushItem({
            category: 'EMBALLAGE',
            severity: 'CRITICAL',
            invoiceRef,
            nCommande: entete.NCommande,
            dateOperation: dateOp,
            label: `Écart Consignation / NetEmbal Usine vs F32`,
            detail: `NetEmbal facturé ${billedNetEmbal.toFixed(2)} DH ≠ F32 ${f32Summary.NetEmbal.toFixed(2)} DH${palletNote}`,
            expectedAmountDH: f32Summary.NetEmbal,
            invoicedAmountDH: billedNetEmbal,
            impactDH: embDiff,
          })
        }
      }
    }
  }

  // ============================================================================
  // B. Audit Suivi Danone (Cheque Linking, Duplicate Invoices, Cross-Match)
  // ============================================================================
  const suivi = input.suivi
  let paymentsAuditedCount = 0

  if (suivi) {
    const invoices = Array.isArray(suivi.invoices) ? suivi.invoices : []
    const payments = Array.isArray(suivi.payments) ? suivi.payments : []
    paymentsAuditedCount = payments.length

    const paymentByRef = new Map(payments.map((p) => [normalizeRefKey(p.refPaiement), p]))
    const invoicesByCheque = new Map<string, SuiviInvoiceRecord[]>()
    const invoiceCounts = new Map<string, SuiviInvoiceRecord[]>()

    for (const inv of invoices) {
      const invKey = normalizeRefKey(inv.factureFormatee || inv.factureNumero)
      if (!invKey) continue
      auditedInvoiceRefs.add(invKey)

      const dupList = invoiceCounts.get(invKey) || []
      dupList.push(inv)
      invoiceCounts.set(invKey, dupList)

      const chqKey = normalizeRefKey(inv.refPaiement)
      if (!chqKey) {
        pushItem({
          category: 'CHEQUE_LINKING',
          severity: 'CRITICAL',
          invoiceRef: inv.factureFormatee || inv.factureNumero,
          dateOperation: inv.dateOperation,
          label: `Facture sans référence de chèque (${inv.factureFormatee})`,
          detail: `Facture de ${nz(inv.montantFacture).toFixed(2)} DH non rattachée à un règlement chèque BP`,
          expectedAmountDH: 0,
          invoicedAmountDH: nz(inv.montantFacture),
          impactDH: nz(inv.montantFacture),
        })
      } else {
        const list = invoicesByCheque.get(chqKey) || []
        list.push(inv)
        invoicesByCheque.set(chqKey, list)

        if (!paymentByRef.has(chqKey)) {
          pushItem({
            category: 'CHEQUE_LINKING',
            severity: 'CRITICAL',
            invoiceRef: inv.factureFormatee || inv.factureNumero,
            chequeRef: inv.refPaiement,
            dateOperation: inv.dateOperation,
            label: `Chèque introuvable dans le relevé (${inv.refPaiement})`,
            detail: `La facture ${inv.factureFormatee} référence le chèque ${inv.refPaiement} absent de la liste des paiements`,
            expectedAmountDH: 0,
            invoicedAmountDH: nz(inv.montantFacture),
            impactDH: nz(inv.montantFacture),
          })
        }
      }

      if (inv.statut === 'Écart') {
        pushItem({
          category: 'CHEQUE_LINKING',
          severity: 'CRITICAL',
          invoiceRef: inv.factureFormatee || inv.factureNumero,
          chequeRef: inv.refPaiement || undefined,
          dateOperation: inv.dateOperation,
          label: `Facture marquée en Écart (${inv.factureFormatee})`,
          detail: inv.observations || `Statut "Écart" signalé sur le suivi fournisseur`,
          expectedAmountDH: nz(inv.montantPaiement),
          invoicedAmountDH: nz(inv.montantFacture),
          impactDH: round2(nz(inv.montantFacture) - nz(inv.montantPaiement)),
        })
      }
    }

    // 1) Duplicate invoice numbers
    for (const [, dupGroup] of invoiceCounts.entries()) {
      if (dupGroup.length > 1) {
        const first = dupGroup[0]
        const extraTotal = round2(
          dupGroup.slice(1).reduce((acc, row) => acc + nz(row.montantFacture), 0)
        )
        pushItem({
          category: 'CHEQUE_LINKING',
          severity: 'CRITICAL',
          invoiceRef: first.factureFormatee || first.factureNumero,
          chequeRef: first.refPaiement || undefined,
          dateOperation: first.dateOperation,
          label: `Numéro de facture dupliqué (${first.factureFormatee} × ${dupGroup.length})`,
          detail: `Risque de double paiement: la facture apparaît ${dupGroup.length} fois (surplus ${extraTotal.toFixed(2)} DH)`,
          expectedAmountDH: nz(first.montantFacture),
          invoicedAmountDH: round2(nz(first.montantFacture) + extraTotal),
          impactDH: extraTotal,
        })
      }
    }

    // 2) Cheque amount vs sum of its linked invoices
    for (const pmt of payments) {
      const chqKey = normalizeRefKey(pmt.refPaiement)
      const linked = invoicesByCheque.get(chqKey) || []
      const sumLinked = round2(linked.reduce((acc, row) => acc + nz(row.montantFacture), 0))
      const chequeAmount = round2(nz(pmt.montantPaiementReleve))
      const diff = round2(chequeAmount - sumLinked)

      if (Math.abs(diff) > toleranceDH) {
        pushItem({
          category: 'CHEQUE_LINKING',
          severity: 'CRITICAL',
          invoiceRef: linked[0]?.factureFormatee || pmt.factures?.[0] || pmt.refPaiement,
          chequeRef: pmt.refPaiement,
          dateOperation: pmt.dateOperation,
          label: `Montant chèque ${pmt.refPaiement} ≠ Somme des factures`,
          detail: `Chèque ${chequeAmount.toFixed(2)} DH vs somme des ${linked.length} facture(s) ${sumLinked.toFixed(2)} DH (écart ${diff > 0 ? '+' : ''}${diff.toFixed(2)} DH)`,
          expectedAmountDH: sumLinked,
          invoicedAmountDH: chequeAmount,
          impactDH: diff,
        })
      } else if (linked.length === 0 && chequeAmount > toleranceDH) {
        pushItem({
          category: 'CHEQUE_LINKING',
          severity: 'WARNING',
          invoiceRef: pmt.refPaiement,
          chequeRef: pmt.refPaiement,
          dateOperation: pmt.dateOperation,
          label: `Chèque sans facture rattachée (${pmt.refPaiement})`,
          detail: `Règlement de ${chequeAmount.toFixed(2)} DH sans aucune facture associée dans le suivi`,
          expectedAmountDH: 0,
          invoicedAmountDH: chequeAmount,
          impactDH: chequeAmount,
        })
      }
    }

    // 3) Cross-match live receptions with suivi invoices by NFACTURE / factureFormatee
    if (allReceptions.length > 0 && invoices.length > 0) {
      const suiviByRef = new Map<string, SuiviInvoiceRecord>()
      for (const inv of invoices) {
        const k1 = normalizeRefKey(inv.factureFormatee)
        const k2 = normalizeRefKey(inv.factureNumero)
        if (k1) suiviByRef.set(k1, inv)
        if (k2) suiviByRef.set(k2, inv)
      }

      for (const rec of allReceptions) {
        const k1 = normalizeRefKey(rec.entete.NFACTURE)
        const k2 = normalizeRefKey(rec.entete.NCommande)
        const matchedInv = (k1 && suiviByRef.get(k1)) || (k2 && suiviByRef.get(k2))
        if (!matchedInv) continue

        const f32 = evaluateF32RendusAgence(rec.entete, rec.details)
        const expectedNet =
          rec.details.length > 0 ? round2(f32.NetFacture) : round2(nz(rec.entete.Mntfacture))
        const invoicedNet = round2(nz(matchedInv.montantFacture))
        const diff = round2(invoicedNet - expectedNet)

        if (Math.abs(diff) > toleranceDH) {
          pushItem({
            category: 'CHEQUE_LINKING',
            severity: 'CRITICAL',
            invoiceRef: matchedInv.factureFormatee,
            nCommande: rec.entete.NCommande,
            chequeRef: matchedInv.refPaiement || undefined,
            dateOperation: matchedInv.dateOperation,
            label: `Écart Montant Relevé Danone vs Réception F32 (${matchedInv.factureFormatee})`,
            detail: `Relevé Danone ${invoicedNet.toFixed(2)} DH ≠ NetFacture F32 ${expectedNet.toFixed(2)} DH (écart ${diff > 0 ? '+' : ''}${diff.toFixed(2)} DH)`,
            expectedAmountDH: expectedNet,
            invoicedAmountDH: invoicedNet,
            impactDH: diff,
          })
        }
      }
    }
  }

  // Sort items: CRITICAL first, then largest financial impact
  items.sort((a, b) => {
    if (a.severity !== b.severity) {
      return a.severity === 'CRITICAL' ? -1 : 1
    }
    return Math.abs(b.impactDH) - Math.abs(a.impactDH)
  })

  const byCategory: Record<DiscrepancyCategory, number> = {
    UNIT_PRICE: 0,
    QTY_DISCOUNT: 0,
    TVA: 0,
    EMBALLAGE: 0,
    CHEQUE_LINKING: 0,
  }

  let criticalCount = 0
  let warningCount = 0
  let netImpactDH = 0
  let overchargedFactoryFavorDH = 0
  let underchargedAgencyFavorDH = 0

  for (const it of items) {
    byCategory[it.category] += 1
    if (it.severity === 'CRITICAL') criticalCount += 1
    else warningCount += 1

    netImpactDH = round2(netImpactDH + it.impactDH)
    if (it.impactDH > toleranceDH) {
      overchargedFactoryFavorDH = round2(overchargedFactoryFavorDH + it.impactDH)
    } else if (it.impactDH < -toleranceDH) {
      underchargedAgencyFavorDH = round2(underchargedAgencyFavorDH + Math.abs(it.impactDH))
    }
  }

  const invoicesAuditedCount = auditedInvoiceRefs.size
  const okInvoicesCount = Math.max(0, invoicesAuditedCount - discrepancyInvoiceRefs.size)
  const overallStatus: DiscrepancySeverity =
    criticalCount > 0 ? 'CRITICAL' : warningCount > 0 ? 'WARNING' : 'OK'

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      invoicesAuditedCount,
      paymentsAuditedCount,
      receptionsAuditedCount: allReceptions.length,
      totalDiscrepanciesCount: items.length,
      criticalCount,
      warningCount,
      okInvoicesCount,
      byCategory,
      netImpactDH,
      overchargedFactoryFavorDH,
      underchargedAgencyFavorDH,
      overallStatus,
      toleranceDH,
    },
    items,
  }
}

function escapeCsvCell(val: string | number | undefined | null): string {
  const s = String(val ?? '').replace(/\r?\n/g, ' ')
  if (s.includes(';') || s.includes('"')) {
    return `"${s.replace(/"/g, '""')}"`
  }
  return s
}

export function exportDiscrepanciesToCsv(report: DanoneDiscrepancyAuditReport): string {
  const header = [
    'ID',
    'Gravité',
    'Catégorie',
    'N° Facture',
    'N° BL / Commande',
    'Réf. Chèque BP',
    'Date',
    'Article',
    'Libellé',
    'Attendu (DH)',
    'Facturé (DH)',
    'Écart (DH)',
    'Sens',
    'Détail',
  ].join(';')

  const rows = report.items.map((it) =>
    [
      it.id,
      it.severity,
      it.category,
      it.invoiceRef,
      it.nCommande || '',
      it.chequeRef || '',
      it.dateOperation || '',
      it.articleCode || '',
      it.label,
      it.expectedAmountDH.toFixed(2),
      it.invoicedAmountDH.toFixed(2),
      it.impactDH.toFixed(2),
      it.direction === 'FACTORY_FAVOR'
        ? 'Surfacturation Usine'
        : it.direction === 'AGENCY_FAVOR'
          ? 'Faveur Agence'
          : 'Neutre',
      it.detail,
    ]
      .map(escapeCsvCell)
      .join(';')
  )

  return '\uFEFF' + [header, ...rows].join('\n')
}

export function buildDanoneDiscrepancyTelegramPayload(report: DanoneDiscrepancyAuditReport): {
  title: string
  message: string
  severity: 'critical' | 'warning' | 'info'
} {
  const { summary, items } = report
  const topLines = items
    .slice(0, 4)
    .map(
      (it) =>
        `• [${it.category}] ${it.invoiceRef}: ${it.impactDH > 0 ? '+' : ''}${it.impactDH.toFixed(2)} DH (${it.label})`
    )
    .join(' | ')

  return {
    severity:
      summary.criticalCount > 0 ? 'critical' : summary.warningCount > 0 ? 'warning' : 'info',
    title:
      summary.criticalCount > 0
        ? `🚨 Audit Danone: ${summary.criticalCount} écart(s) critique(s) avant chèque`
        : summary.warningCount > 0
          ? `⚠️ Audit Danone: ${summary.warningCount} alerte(s) de facturation`
          : `✅ Audit Danone: 0 écart sur ${summary.invoicesAuditedCount} facture(s)`,
    message:
      summary.totalDiscrepanciesCount > 0
        ? `Factures auditées: ${summary.invoicesAuditedCount} · Surfacturation usine: ${summary.overchargedFactoryFavorDH.toFixed(2)} DH · Faveur agence: ${summary.underchargedAgencyFavorDH.toFixed(2)} DH · Impact net: ${summary.netImpactDH > 0 ? '+' : ''}${summary.netImpactDH.toFixed(2)} DH. ${topLines}`
        : `Contrôle conforme (tolérance ≤ ${summary.toleranceDH.toFixed(2)} DH) sur ${summary.invoicesAuditedCount} facture(s) et ${summary.paymentsAuditedCount} chèque(s).`,
  }
}
