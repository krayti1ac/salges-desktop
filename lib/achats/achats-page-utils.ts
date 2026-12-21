import { DANONE_SUPPLIER_CATALOG } from '@/lib/danone-supplier-catalog'
import {
  calculerEmballageAccess,
  rechDom,
  type T32ReceptionDetail,
  type T32ReceptionEntete,
} from '@/lib/msAccessReceptionsEngine'
import {
  getEmballageAbbreviation,
  resolveEmballageDisplayAbbreviation,
  type EmballageRecord,
} from '@/lib/user-emballages'
import type { SharedArticleRecord } from '@/lib/actions/shared-articles'
import type {
  EmballageTracking,
  PurchaseDocumentRecord,
  PurchaseLineRecord,
} from '@/app/api/achats/route'

export type ConsignationType = 'aucun' | 'consignation' | 'deconsignation'
export type AchatsViewMode = 'reception' | 'rendus' | 'rapprochement'
export type AchatsReportType = 'E32' | 'E34' | 'STOCK'
export type RecapModalInitialType =
  | 'article'
  | 'famille'
  | 'gamme'
  | 'etat_receptions'
  | 'comparatif'
  | 'manquants'

export interface DocPrixEmballage {
  prix1: number
  prix2: number
  prix3: number
  prix4: number
  prix5: number
  prix6: number
  prix7: number
}

export interface ActiveEmballageColumn {
  key: keyof EmballageTracking
  slotIndex: number
  code: string
  label: string
  fullName: string
  prix: number
  recusField: string
  manqueField: string
}

export interface CatalogArticleOption {
  codeInterne: string
  refUsine: string
  designation: string
  puBrut: number
  emballageAccess: string
  codeEmballage?: string
  uniteEmb: number
}

export interface AchatsSummaryTotals {
  qte: number
  remise: number
  montant: number
  manque: number
}

export interface AchatsFilteredTotals {
  totalQte: number
  totalRemise: number
  totalMontant: number
  totalBrut: number
}

export interface AchatsFilterState {
  selectedFournisseur: string
  selectedYear: string
  selectedMonth: string
  filterDateDebut: string
  filterDateFin: string
}

export interface ConsignationSummary {
  total: number
  details: Array<{ label: string; qte: number; value: number; type: ConsignationType }>
}

export const EMPTY_EMBALLAGE: EmballageTracking = {
  casier24: 0,
  d40Haut: 0,
  cPlf: 0,
  casierTetra: 0,
  paletteBois: 22,
  cALait: 0,
}

export const DEFAULT_DOC_PRIX_EMBALLAGE: DocPrixEmballage = {
  prix1: 24,
  prix2: 48,
  prix3: 32,
  prix4: 24,
  prix5: 200,
  prix6: 0,
  prix7: 27,
}

export const MONTH_NAMES_FR: Record<string, string> = {
  '01': '01 - Janvier',
  '02': '02 - Février',
  '03': '03 - Mars',
  '04': '04 - Avril',
  '05': '05 - Mai',
  '06': '06 - Juin',
  '07': '07 - Juillet',
  '08': '08 - Août',
  '09': '09 - Septembre',
  '10': '10 - Octobre',
  '11': '11 - Novembre',
  '12': '12 - Décembre',
}

export const EMBALLAGE_COLUMNS = [
  {
    key: 'casier24' as const,
    slotIndex: 1,
    code: '100',
    label: (rechDom('Emballage', 'T02 Emballages', "[CodeEmballage]='100'") as string) || 'CASIER 24',
    recusField: 'QteEmballage1',
    manqueField: 'QteEmballageM1',
  },
  {
    key: 'd40Haut' as const,
    slotIndex: 2,
    code: '200',
    label: (rechDom('Emballage', 'T02 Emballages', "[CodeEmballage]='200'") as string) || 'D40 HAUT',
    recusField: 'QteEmballage2',
    manqueField: 'QteEmballageM2',
  },
  {
    key: 'cPlf' as const,
    slotIndex: 3,
    code: '250',
    label: (rechDom('Emballage', 'T02 Emballages', "[CodeEmballage]='250'") as string) || 'C.PLF',
    recusField: 'QteEmballage3',
    manqueField: 'QteEmballageM3',
  },
  {
    key: 'casierTetra' as const,
    slotIndex: 4,
    code: '251',
    label:
      (rechDom('Emballage', 'T02 Emballages', "[CodeEmballage]='251'") as string) || 'Casier Tetra',
    recusField: 'QteEmballage4',
    manqueField: 'QteEmballageM4',
  },
  {
    key: 'paletteBois' as const,
    slotIndex: 5,
    code: '252',
    label:
      (rechDom('Emballage', 'T02 Emballages', "[CodeEmballage]='252'") as string) ||
      'PALETTE EN BOIS',
    recusField: 'QteEmballage5',
    manqueField: 'QteEmballageM5',
  },
  {
    key: 'cALait' as const,
    slotIndex: 7,
    code: '335',
    label: (rechDom('Emballage', 'T02 Emballages', "[CodeEmballage]='335'") as string) || 'C. A LAIT',
    recusField: 'QteEmballage7',
    manqueField: 'QteEmballageM7',
  },
]

export function formatRefCode(val?: string): string {
  if (!val) return ''
  const trimmed = val.trim()
  if (/^\d{4,5}$/.test(trimmed)) {
    return `C${trimmed}`
  }
  return trimmed
}

export function resolveLineRef(
  line?: PurchaseLineRecord,
  sharedMap?: Record<string, SharedArticleRecord>
): string {
  if (!line) return ''
  const direct = line.ref?.trim() || line.codeFrns?.trim() || ''
  if (direct) return formatRefCode(direct)
  const found = DANONE_SUPPLIER_CATALOG.find(
    (item) => item.codeInterne === line.articleCode || item.designation === line.articleName
  )
  if (found?.refUsine) return formatRefCode(found.refUsine)
  if (sharedMap) {
    const s =
      sharedMap[line.articleCode] ||
      Object.values(sharedMap).find(
        (v) =>
          (line.articleName &&
            v.designation?.trim().toLowerCase() === line.articleName.trim().toLowerCase()) ||
          (line.articleCode && v.code === line.articleCode)
      )
    if (s?.ref) return formatRefCode(s.ref)
    if (s?.codeFrns) return formatRefCode(s.codeFrns)
  }
  if (line.articleCode) {
    return formatRefCode(line.articleCode)
  }
  return ''
}

export function calcLineQteTotal(line: PurchaseLineRecord): number {
  return (Number(line.qteEmb) || 0) * (Number(line.uniteEmb) || 1) + (Number(line.manque) || 0)
}

export function calcLineMontant(line: PurchaseLineRecord): number {
  return calcLineQteTotal(line) * (Number(line.prixUnitaire) || 0) - (Number(line.remise) || 0)
}

export function computePurchaseLinesSummary(lines: PurchaseLineRecord[]): AchatsSummaryTotals {
  let qte = 0
  let remise = 0
  let montant = 0
  let manque = 0
  for (const l of lines) {
    qte += calcLineQteTotal(l)
    remise += Number(l.remise) || 0
    montant += calcLineMontant(l)
    manque += Number(l.manque) || 0
  }
  return { qte, remise, montant, manque }
}

export function resolveDisplayEmballageName(
  lineEmb: string | undefined,
  allPackagingList: EmballageRecord[]
): string {
  if (!lineEmb) return 'Pack'
  const trimmed = lineEmb.trim()
  const exact = allPackagingList.find((p) => p.nom.toLowerCase() === trimmed.toLowerCase())
  if (exact) return exact.nom
  const trimmedUpper = trimmed.toUpperCase()
  if (trimmedUpper.startsWith('C.PLF') || trimmed === '250') {
    const p3 = allPackagingList.find((p) => p.slotIndex === 3 || p.code === '250')
    if (p3) return p3.nom
  }
  if (trimmedUpper === 'CASIER 24' || trimmed === '100') {
    const p1 = allPackagingList.find((p) => p.slotIndex === 1 || p.code === '100')
    if (p1) return p1.nom
  }
  if (trimmedUpper === 'D40 HAUT' || trimmed === '200' || trimmed === '600') {
    const p2 = allPackagingList.find((p) => p.slotIndex === 2 || p.code === '200')
    if (p2) return p2.nom
  }
  if (trimmedUpper === 'CASIER TETRA' || trimmed === '251') {
    const p4 = allPackagingList.find((p) => p.slotIndex === 4 || p.code === '251')
    if (p4) return p4.nom
  }
  if (trimmedUpper === 'PALETTE EN BOIS' || trimmed === '252') {
    const p5 = allPackagingList.find((p) => p.slotIndex === 5 || p.code === '252')
    if (p5) return p5.nom
  }
  if (trimmedUpper === 'C. A LAIT' || trimmed === '335') {
    const p7 = allPackagingList.find((p) => p.slotIndex === 7 || p.code === '335')
    if (p7) return p7.nom
  }
  return trimmed
}

export function buildActiveEmballageColumns(
  dynamicEmballages: EmballageRecord[],
  docPrixEmballage: DocPrixEmballage
): ActiveEmballageColumn[] {
  const slotMap: Record<number, keyof EmballageTracking> = {
    1: 'casier24',
    2: 'd40Haut',
    3: 'cPlf',
    4: 'casierTetra',
    5: 'paletteBois',
    7: 'cALait',
  }

  if (dynamicEmballages.length > 0) {
    return dynamicEmballages
      .filter((e) => e.active !== false && slotMap[e.slotIndex])
      .map((e) => {
        const key = slotMap[e.slotIndex]!
        const slotPriceKey = `prix${e.slotIndex}` as keyof DocPrixEmballage
        const currentDocPrice = docPrixEmballage[slotPriceKey] ?? e.prix
        return {
          key,
          slotIndex: e.slotIndex,
          code: e.code,
          label: getEmballageAbbreviation(e),
          fullName: e.nom,
          prix: currentDocPrice,
          recusField: `QteEmballage${e.slotIndex}`,
          manqueField: `QteEmballageM${e.slotIndex}`,
        }
      })
  }

  return EMBALLAGE_COLUMNS.map((col) => {
    const slotPriceKey = `prix${col.slotIndex}` as keyof DocPrixEmballage
    return {
      ...col,
      label: resolveEmballageDisplayAbbreviation(col.code, dynamicEmballages, col.label),
      fullName: col.label,
      prix: docPrixEmballage[slotPriceKey] ?? 0,
    }
  })
}

export function resolveEmballageCodeForVba(
  line: PurchaseLineRecord,
  dynamicEmballages: EmballageRecord[],
  catalogEmballageAccess?: string,
  catalogCodeEmballage?: string
): string {
  const emb = String(line.emballage || '').trim()
  const embUpper = emb.toUpperCase()
  if (
    embUpper === 'PACK' ||
    embUpper.startsWith('PACK') ||
    embUpper === 'CARTON' ||
    embUpper.startsWith('CARTON') ||
    embUpper === 'FILM' ||
    embUpper === 'SACHET' ||
    embUpper === 'PERDU' ||
    embUpper === 'NON'
  ) {
    return ''
  }

  const dynamicMatch = dynamicEmballages.find(
    (e) =>
      e.nom.trim().toUpperCase() === embUpper ||
      e.code === emb ||
      (e.lookupCode && e.lookupCode === emb)
  )
  if (dynamicMatch) {
    if (dynamicMatch.typeEmballage === 'PERDU' || dynamicMatch.inclusCalcul === false) {
      return ''
    }
    return dynamicMatch.code
  }

  if (catalogEmballageAccess === 'Pack' || catalogEmballageAccess === 'Carton') {
    return ''
  }
  if (catalogCodeEmballage) return catalogCodeEmballage
  if (embUpper === 'CASIER 24' || embUpper === '100') return '100'
  if (embUpper === 'D40 HAUT' || embUpper === '200' || embUpper === '600') return '200'
  if (embUpper.startsWith('C.PLF') || embUpper === '250') return '250'
  if (embUpper === 'CASIER TETRA' || embUpper === '251') return '251'
  if (embUpper === 'PALETTE EN BOIS' || embUpper === '252') return '252'
  if (embUpper === 'C. A LAIT' || embUpper === '335') return '335'
  return ''
}

/**
 * Compute Reçus / Manque / Consignation packaging tracking from purchase lines,
 * delegating exact VBA slot aggregation to msAccessReceptionsEngine.calculerEmballageAccess.
 */
export function computeEmballagesTrackingFromLines(
  lines: PurchaseLineRecord[],
  dynamicEmballages: EmballageRecord[],
  currentEmbRecus: EmballageTracking,
  currentEmbManque: EmballageTracking
): {
  embRecus: EmballageTracking
  embManque: EmballageTracking
  consignationEmballage: Record<string, { qte: number; type: ConsignationType }>
} {
  const detailsForVba = lines.map((line) => {
    const cat = DANONE_SUPPLIER_CATALOG.find(
      (p) => p.designation === line.articleName || p.refUsine === line.articleCode
    )
    const qteTot = calcLineQteTotal(line)
    return {
      QteTotal: qteTot,
      QteCommandee: Number(line.qteEmb) || 0,
      UniteEmballage: Number(line.uniteEmb) || 1,
      CodeEmballage: resolveEmballageCodeForVba(
        line,
        dynamicEmballages,
        cat?.emballageAccess,
        cat?.codeEmballage
      ),
    }
  })

  const vbaCounts = calculerEmballageAccess(detailsForVba)
  const embRecus: EmballageTracking = {
    casier24: vbaCounts.QteEmballage1,
    d40Haut: vbaCounts.QteEmballage2,
    cPlf: vbaCounts.QteEmballage3,
    casierTetra: vbaCounts.QteEmballage4,
    paletteBois:
      vbaCounts.QteEmballage5 > 0 ? vbaCounts.QteEmballage5 : currentEmbRecus.paletteBois || 22,
    cALait: vbaCounts.QteEmballage7,
  }

  const embManque: EmballageTracking = {
    casier24: 0,
    d40Haut: 0,
    cPlf: 0,
    casierTetra: 0,
    paletteBois: currentEmbManque.paletteBois || 0,
    cALait: 0,
  }
  const consignationEmballage: Record<string, { qte: number; type: ConsignationType }> = {}

  for (const line of lines) {
    const qte = Number(line.qteEmb) || 0
    const m = Number(line.manque) || 0
    const embStr = String(line.emballage || '').trim()
    const matchDynamic = dynamicEmballages.find(
      (e) => e.nom.trim().toUpperCase() === embStr.toUpperCase() || e.code === embStr
    )
    const slot = matchDynamic
      ? matchDynamic.slotIndex
      : line.emballage === 'CASIER 24'
      ? 1
      : line.emballage === 'D40 HAUT'
      ? 2
      : String(line.emballage).startsWith('C.PLF')
      ? 3
      : line.emballage === 'Casier Tetra'
      ? 4
      : line.emballage === 'PALETTE EN BOIS'
      ? 5
      : line.emballage === 'C. A LAIT'
      ? 7
      : 0

    if (slot === 1 && m) embManque.casier24 += m
    else if (slot === 2 && m) embManque.d40Haut += m
    else if (slot === 3 && m) embManque.cPlf += m
    else if (slot === 4 && m) embManque.casierTetra += m
    else if (slot === 5 && m) embManque.paletteBois += m
    else if (slot === 7 && m) embManque.cALait += m

    const danoneItem = DANONE_SUPPLIER_CATALOG.find(
      (p) => p.designation === line.articleName || p.refUsine === line.articleCode
    )
    if (danoneItem && danoneItem.consignation !== 'aucun') {
      const key = matchDynamic?.nom || danoneItem.emballageAccess
      if (!consignationEmballage[key]) {
        consignationEmballage[key] = { qte: 0, type: danoneItem.consignation }
      }
      consignationEmballage[key].qte += qte
    }
  }

  return { embRecus, embManque, consignationEmballage }
}

export function computeConsignationTotal(
  consignationEmballage: Record<string, { qte: number; type: ConsignationType }>,
  docPrixEmballage: DocPrixEmballage,
  dynamicEmballages: EmballageRecord[]
): ConsignationSummary {
  let total = 0
  const details: Array<{ label: string; qte: number; value: number; type: ConsignationType }> = []
  for (const [key, c] of Object.entries(consignationEmballage)) {
    const matchDynamic = dynamicEmballages.find(
      (e) => e.nom.trim().toUpperCase() === key.trim().toUpperCase() || e.code === key
    )
    let unitPrice = 0
    if (matchDynamic) {
      const slotKey = `prix${matchDynamic.slotIndex}` as keyof DocPrixEmballage
      unitPrice = docPrixEmballage[slotKey] ?? matchDynamic.prix
    } else {
      const item = DANONE_SUPPLIER_CATALOG.find((p) => p.emballageAccess === key)
      unitPrice = item?.consignationValue ?? 0
    }
    const value = c.qte * unitPrice
    total += value
    details.push({ label: key, qte: c.qte, value, type: c.type })
  }
  return { total, details }
}

type LegacyRecordPrices = PurchaseDocumentRecord & {
  PrixEmballage1?: number
  PrixEmballage2?: number
  PrixEmballage3?: number
  PrixEmballage4?: number
  PrixEmballage5?: number
  PrixEmballage6?: number
  PrixEmballage7?: number
}

export function extractDocPrixEmballage(rec: PurchaseDocumentRecord): DocPrixEmballage {
  const legacy = rec as LegacyRecordPrices
  if (rec.prixEmballage) {
    return {
      prix1: rec.prixEmballage.prix1 ?? DEFAULT_DOC_PRIX_EMBALLAGE.prix1,
      prix2: rec.prixEmballage.prix2 ?? DEFAULT_DOC_PRIX_EMBALLAGE.prix2,
      prix3: rec.prixEmballage.prix3 ?? DEFAULT_DOC_PRIX_EMBALLAGE.prix3,
      prix4: rec.prixEmballage.prix4 ?? DEFAULT_DOC_PRIX_EMBALLAGE.prix4,
      prix5: rec.prixEmballage.prix5 ?? DEFAULT_DOC_PRIX_EMBALLAGE.prix5,
      prix6: rec.prixEmballage.prix6 ?? DEFAULT_DOC_PRIX_EMBALLAGE.prix6,
      prix7: rec.prixEmballage.prix7 ?? DEFAULT_DOC_PRIX_EMBALLAGE.prix7,
    }
  }
  return {
    prix1: legacy.PrixEmballage1 ?? DEFAULT_DOC_PRIX_EMBALLAGE.prix1,
    prix2: legacy.PrixEmballage2 ?? DEFAULT_DOC_PRIX_EMBALLAGE.prix2,
    prix3: legacy.PrixEmballage3 ?? DEFAULT_DOC_PRIX_EMBALLAGE.prix3,
    prix4: legacy.PrixEmballage4 ?? DEFAULT_DOC_PRIX_EMBALLAGE.prix4,
    prix5: legacy.PrixEmballage5 ?? DEFAULT_DOC_PRIX_EMBALLAGE.prix5,
    prix6: legacy.PrixEmballage6 ?? DEFAULT_DOC_PRIX_EMBALLAGE.prix6,
    prix7: legacy.PrixEmballage7 ?? DEFAULT_DOC_PRIX_EMBALLAGE.prix7,
  }
}

export function buildT32EnteteFromState(params: {
  bonReception: string
  fournisseur: string
  dateAchat: string
  chauffeur: string
  nFacture: string
  embRecus: EmballageTracking
  embManque: EmballageTracking
  summaryTotals: AchatsSummaryTotals
  docPrixEmballage: DocPrixEmballage
}): T32ReceptionEntete {
  const {
    bonReception,
    fournisseur,
    dateAchat,
    chauffeur,
    nFacture,
    embRecus,
    embManque,
    summaryTotals,
    docPrixEmballage,
  } = params

  return {
    NCommande: bonReception,
    TypeCommande: 'R',
    Codefournisseur: fournisseur,
    Datecommande: dateAchat,
    CodeChauffeur: chauffeur.includes('800') ? '800' : '1000',
    CodeVehicule: 'CAM1',
    CodeEmballage1: '100',
    PrixEmballage1: docPrixEmballage.prix1,
    QteEmballage1: embRecus.casier24 || 0,
    CodeEmballage2: '200',
    PrixEmballage2: docPrixEmballage.prix2,
    QteEmballage2: embRecus.d40Haut || 0,
    CodeEmballage3: '250',
    PrixEmballage3: docPrixEmballage.prix3,
    QteEmballage3: embRecus.cPlf || 0,
    CodeEmballage4: '251',
    PrixEmballage4: docPrixEmballage.prix4,
    QteEmballage4: embRecus.casierTetra || 0,
    CodeEmballage5: '252',
    PrixEmballage5: docPrixEmballage.prix5,
    QteEmballage5: embRecus.paletteBois || 22,
    CodeEmballage6: '253',
    PrixEmballage6: docPrixEmballage.prix6,
    QteEmballage6: 0,
    CodeEmballage7: '335',
    PrixEmballage7: docPrixEmballage.prix7,
    QteEmballage7: embRecus.cALait || 0,
    QteEmballageR1: 0,
    QteEmballageR2: 0,
    QteEmballageR3: 0,
    QteEmballageR4: 0,
    QteEmballageR5: 0,
    QteEmballageR6: 0,
    QteEmballageR7: 0,
    QteEmballageM1: embManque.casier24 || 0,
    QteEmballageM2: embManque.d40Haut || 0,
    QteEmballageM3: embManque.cPlf || 0,
    QteEmballageM4: embManque.casierTetra || 0,
    QteEmballageM5: embManque.paletteBois || 0,
    QteEmballageM6: 0,
    QteEmballageM7: embManque.cALait || 0,
    NFACTURE: nFacture,
    Mntfacture: summaryTotals.montant,
    Mntremise: summaryTotals.remise,
    TVAA: 0,
    TauxRemiseT: 0,
    TauxRemiseHT: 0,
    TauxRemiseTva: 0,
    Valider: true,
    TotalNet: Math.round(summaryTotals.montant * 100),
    Remise: Math.round(summaryTotals.remise * 100),
    TotalValeur: Math.round((summaryTotals.montant + summaryTotals.remise) * 100),
    PromosT: 0,
  }
}

/**
 * Convert PurchaseLineRecord[] into T32ReceptionDetail[] preserving 0% exempt milk VAT strictly:
 * `Tva: cat ? cat.tauxTva : 0.2` (NEVER `cat?.tauxTva || 0.2`).
 */
export function buildT32DetailsFromPurchaseLines(
  lines: PurchaseLineRecord[],
  bonReception: string
): T32ReceptionDetail[] {
  return lines.map((l) => {
    const cat = DANONE_SUPPLIER_CATALOG.find(
      (c) => c.designation === l.articleName || c.codeInterne === l.articleCode
    )
    const qteTot = calcLineQteTotal(l)
    return {
      NCommande: bonReception,
      CodeArticle: l.articleCode,
      QteCommandee: Number(l.qteEmb) || 0,
      PrixUnitaireC: Number(l.prixUnitaire) || 0,
      TauxRemise: cat?.tauxRemiseUnitaire || 0,
      Tva: cat ? cat.tauxTva : 0.2,
      CodeEmballage: cat?.codeEmballage || '100',
      UniteEmballage: Number(l.uniteEmb) || 1,
      QteTotal: qteTot,
      qtesupp: Number(l.manque) || 0,
      RRecup: 0,
      RComer: 0,
      RTeche: 0,
      TotRend: 0,
      VTotRend: 0,
      PrixUnitaireVente: Number(l.prixUnitaire) * 1.15,
    }
  })
}

export function buildAllT32Receptions(records: PurchaseDocumentRecord[]): T32ReceptionEntete[] {
  return records.map((r) => {
    const prix = extractDocPrixEmballage(r)
    return {
      NCommande: r.bonReception,
      TypeCommande: 'R' as const,
      Codefournisseur: r.fournisseur,
      Datecommande: r.dateAchat,
      CodeChauffeur: (r.chauffeur || '').includes('800') ? '800' : '1000',
      CodeVehicule: 'CAM1',
      CodeEmballage1: '100',
      PrixEmballage1: prix.prix1,
      QteEmballage1: r.embRecus?.casier24 || 0,
      CodeEmballage2: '200',
      PrixEmballage2: prix.prix2,
      QteEmballage2: r.embRecus?.d40Haut || 0,
      CodeEmballage3: '250',
      PrixEmballage3: prix.prix3,
      QteEmballage3: r.embRecus?.cPlf || 0,
      CodeEmballage4: '251',
      PrixEmballage4: prix.prix4,
      QteEmballage4: r.embRecus?.casierTetra || 0,
      CodeEmballage5: '252',
      PrixEmballage5: prix.prix5,
      QteEmballage5: r.embRecus?.paletteBois || 22,
      CodeEmballage6: '253',
      PrixEmballage6: prix.prix6,
      QteEmballage6: 0,
      CodeEmballage7: '335',
      PrixEmballage7: prix.prix7,
      QteEmballage7: r.embRecus?.cALait || 0,
      QteEmballageR1: 0,
      QteEmballageR2: 0,
      QteEmballageR3: 0,
      QteEmballageR4: 0,
      QteEmballageR5: 0,
      QteEmballageR6: 0,
      QteEmballageR7: 0,
      QteEmballageM1: r.embManque?.casier24 || 0,
      QteEmballageM2: r.embManque?.d40Haut || 0,
      QteEmballageM3: r.embManque?.cPlf || 0,
      QteEmballageM4: r.embManque?.casierTetra || 0,
      QteEmballageM5: r.embManque?.paletteBois || 0,
      QteEmballageM6: 0,
      QteEmballageM7: r.embManque?.cALait || 0,
      NFACTURE: r.nFacture,
      Mntfacture: r.totalMontant,
      Mntremise: r.totalRemise,
      TVAA: 0,
      TauxRemiseT: 0,
      TauxRemiseHT: 0,
      TauxRemiseTva: 0,
      Valider: true,
      TotalNet: Math.round((r.totalMontant || 0) * 100),
      Remise: Math.round((r.totalRemise || 0) * 100),
      TotalValeur: Math.round(((r.totalMontant || 0) + (r.totalRemise || 0)) * 100),
      PromosT: 0,
    }
  })
}

export function buildAllAvailableCatalogItems(
  sharedArticlesMap: Record<string, SharedArticleRecord>,
  records: PurchaseDocumentRecord[]
): CatalogArticleOption[] {
  const map = new Map<string, CatalogArticleOption>()

  for (const item of DANONE_SUPPLIER_CATALOG) {
    map.set(item.designation, {
      codeInterne: item.codeInterne,
      refUsine: item.refUsine,
      designation: item.designation,
      puBrut: item.puBrut,
      emballageAccess: item.emballageAccess,
      codeEmballage: item.codeEmballage,
      uniteEmb: item.uniteEmb,
    })
  }

  for (const s of Object.values(sharedArticlesMap)) {
    if (!s.designation) continue
    const existing = map.get(s.designation)
    const refUsine = formatRefCode(s.ref || s.codeFrns || s.code || existing?.refUsine || '')
    map.set(s.designation, {
      codeInterne: s.code || existing?.codeInterne || '',
      refUsine,
      designation: s.designation,
      puBrut: s.pu || existing?.puBrut || 0,
      emballageAccess: existing?.emballageAccess || 'Pack',
      codeEmballage: existing?.codeEmballage,
      uniteEmb: s.packaging_qty || existing?.uniteEmb || 24,
    })
  }

  for (const r of records) {
    for (const l of r.lines || []) {
      if (l.articleName && !map.has(l.articleName)) {
        const refUsine = formatRefCode(l.ref || l.codeFrns || l.articleCode || '')
        map.set(l.articleName, {
          codeInterne: l.articleCode || '',
          refUsine,
          designation: l.articleName,
          puBrut: l.prixUnitaire || 0,
          emballageAccess: l.emballage || 'Pack',
          uniteEmb: l.uniteEmb || 24,
        })
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => a.designation.localeCompare(b.designation))
}

export function filterPurchaseRecords(
  records: PurchaseDocumentRecord[],
  filters: AchatsFilterState
): PurchaseDocumentRecord[] {
  return records.filter((rec) => {
    if (filters.selectedFournisseur !== 'ALL') {
      const frn = (rec.fournisseur || '').trim().toLowerCase()
      const target = filters.selectedFournisseur.trim().toLowerCase()
      if (frn !== target && !frn.includes(target) && !target.includes(frn)) {
        return false
      }
    }
    if (filters.selectedYear !== 'ALL') {
      const y = (rec.dateAchat || '').split('-')[0]
      if (y !== filters.selectedYear) return false
    }
    if (filters.selectedMonth !== 'ALL') {
      const m = (rec.dateAchat || '').split('-')[1]
      if (m !== filters.selectedMonth) return false
    }
    if (filters.filterDateDebut && (rec.dateAchat || '') < filters.filterDateDebut) {
      return false
    }
    if (filters.filterDateFin && (rec.dateAchat || '') > filters.filterDateFin) {
      return false
    }
    return true
  })
}

export function computeFilteredRecordsTotals(
  filteredRecords: PurchaseDocumentRecord[]
): AchatsFilteredTotals {
  let totalQte = 0
  let totalRemise = 0
  let totalMontant = 0
  let totalBrut = 0
  for (const r of filteredRecords) {
    totalQte += r.totalQte || 0
    totalRemise += r.totalRemise || 0
    totalMontant += r.totalMontant || 0
    totalBrut += (r.totalMontant || 0) + (r.totalRemise || 0)
  }
  return { totalQte, totalRemise, totalMontant, totalBrut }
}

export function buildFilteredAchatsExcelRows(
  filteredRecords: PurchaseDocumentRecord[],
  filteredTotals: AchatsFilteredTotals,
  resolveSupplier: (val: string) => string,
  resolveChauffeur: (val: string) => string,
  formatDateFn: (val: string) => string
): Array<Record<string, string | number>> {
  const rows: Array<Record<string, string | number>> = filteredRecords.map((rec) => {
    const montantBrut = (rec.totalMontant || 0) + (rec.totalRemise || 0)
    return {
      Type: String(rec.docType || 'RECEPTION'),
      'N Bon Reception': rec.bonReception || '',
      'N Facture': rec.nFacture || '',
      Fournisseur: resolveSupplier(rec.fournisseur),
      Chauffeur: resolveChauffeur(rec.chauffeur),
      Date: formatDateFn(rec.dateAchat),
      'Montant Brut (DH)': montantBrut,
      'Total Remise (DH)': rec.totalRemise || 0,
      'Montant Net (DH)': rec.totalMontant || 0,
    }
  })

  rows.push({
    Type: 'TOTAL',
    'N Bon Reception': `${filteredRecords.length} document(s)`,
    'N Facture': '',
    Fournisseur: '',
    Chauffeur: '',
    Date: '',
    'Montant Brut (DH)': filteredTotals.totalBrut,
    'Total Remise (DH)': filteredTotals.totalRemise,
    'Montant Net (DH)': filteredTotals.totalMontant,
  })

  return rows
}

export function resolveDocTypeFromRoute(
  menuNodeId: string,
  channelParam: string | null,
  modeParam: string | null
): PurchaseDocumentRecord['docType'] {
  if (channelParam === 'avoirs' || menuNodeId.startsWith('aav-')) return 'AVOIR_FOURN'
  if (menuNodeId.startsWith('afact-')) return 'FACTURE_ACHAT'
  if (channelParam === 'commandes' || menuNodeId.startsWith('acmd-')) return 'BC_FOURN'
  if (modeParam === 'importation' || menuNodeId.includes('imp')) return 'RECEPTION_IMP'
  return 'BL_ACHAT'
}

export function mapF32DetailsToPurchaseLines(
  details: T32ReceptionDetail[],
  dynamicEmballages: EmballageRecord[]
): PurchaseLineRecord[] {
  return details.map((d) => ({
    id: `L-${d.CodeArticle}`,
    articleCode: d.CodeArticle,
    articleName:
      DANONE_SUPPLIER_CATALOG.find((c) => c.codeInterne === d.CodeArticle)?.designation ||
      d.CodeArticle,
    prixUnitaire: d.PrixUnitaireC,
    emballage: (() => {
      const pkg = dynamicEmballages.find((e) => e.code === d.CodeEmballage)
      if (pkg) return pkg.nom
      if (d.CodeEmballage === '200') return 'D40 HAUT'
      if (d.CodeEmballage === '250') return 'C.PLF'
      if (d.CodeEmballage === '251') return 'Casier Tetra'
      if (d.CodeEmballage === '335') return 'C. A LAIT'
      return 'CASIER 24'
    })(),
    qteEmb: d.QteCommandee,
    manque: d.qtesupp || 0,
    uniteEmb: d.UniteEmballage,
    qteTotal: d.QteTotal,
    remise: Number((d.TauxRemise * d.QteTotal).toFixed(2)),
    montant: Number((d.PrixUnitaireC * d.QteTotal - d.TauxRemise * d.QteTotal).toFixed(2)),
  }))
}
