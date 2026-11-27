import { T02_EMBALLAGES_ACCESS } from '@/lib/danone-supplier-catalog'

/**
 * محرك مطابقة MS Access للاستلامات والمرتجعات وفوترة المشتريات (appCom2032.mdb / BDCOM.mdb)
 * يطابق 100%:
 * - الجداول: [T32 Receptions Entetes] (53 عموداً) و [T32 Receptions Détails] (16 عموداً)
 * - الاستعلامات: R32 Liste details Commande Agence par article (1 & 2), R32 Liste des Réceptions Detatils, r32 Receptions total
 * - النماذج وأكواد VBA: F32 Commandes Agence (Calcul_Emb_Click, Form_BeforeUpdate, NCommande_AfterUpdate)
 *                     و F32 Rendus Agence (Facturer_Click, Commande201_Click, consigne, deconsignation, NetEmbal)
 */

// ============================================================================
// 1. تعريف جدول الرأس: [T32 Receptions Entetes] (53 عموداً - صفحات 1 إلى 18)
// ============================================================================
export interface T32ReceptionEntete {
  NCommande: string          // Texte (10) - PrimaryKey
  TypeCommande: 'R'          // Texte (1) - ValidationRule: ="R" (R=Commande/Reception Tournée)
  Codefournisseur: string    // Texte (6) - Required
  Datecommande: string       // Date/Heure (Short Date: DD/MM/YYYY)
  CodeChauffeur?: string     // Texte (6) - "1000" Or "800"
  CodeVehicule?: string      // Texte (4)

  // أكواد وأسعار وكميات الأغلفة المستلمة (Reçus 1..7)
  CodeEmballage1: string     // "100" (CASIER 24)
  PrixEmballage1: number     // 24 DH
  QteEmballage1: number

  CodeEmballage2: string     // "200" / "600" (D40 HAUT)
  PrixEmballage2: number     // 48 DH
  QteEmballage2: number

  CodeEmballage3: string     // "250" (C.PLF)
  PrixEmballage3: number     // 32 DH
  QteEmballage3: number

  CodeEmballage4: string     // "251" (Casier Tetra)
  PrixEmballage4: number     // 24 DH
  QteEmballage4: number

  CodeEmballage5: string     // "252" (PALETTE EN BOIS)
  PrixEmballage5: number     // 200 DH
  QteEmballage5: number

  CodeEmballage6: string     // "253"
  PrixEmballage6: number     // 0 DH
  QteEmballage6: number

  CodeEmballage7: string     // "335" (C. A LAIT)
  PrixEmballage7: number     // 27 DH
  QteEmballage7: number

  // كميات الأغلفة المرتجعة للمصنع (Rendus R1..R7)
  QteEmballageR1: number
  QteEmballageR2: number
  QteEmballageR3: number
  QteEmballageR4: number
  QteEmballageR5: number
  QteEmballageR6: number
  QteEmballageR7: number

  // كميات الأغلفة الناقصة (Manque M1..M7)
  QteEmballageM1: number
  QteEmballageM2: number
  QteEmballageM3: number
  QteEmballageM4: number
  QteEmballageM5: number
  QteEmballageM6: number
  QteEmballageM7: number

  // الحقول المالية وحالة المصادقة (ترتيب الأعمدة 41 إلى 52)
  Mntfacture: number         // Monétaire (8)
  Valider: boolean           // Oui/Non (1)
  Mntremise: number          // Monétaire (8)
  TVAA: number               // Entier long (4)
  TauxRemiseT: number        // Entier long (4)
  TauxRemiseHT: number       // Entier long (4)
  TauxRemiseTva: number      // Entier long (4)
  TotalNet: number           // Réel double (8) - مضروب في 100 عند الحفظ في VBA
  Remise: number             // Réel double (8) - مضروب في 100 عند الحفظ في VBA
  TotalValeur: number        // Réel double (8) - مضروب في 100 عند الحفظ في VBA
  NFACTURE: string           // Texte (10)
  PromosT: number            // Réel double (8) - مضروب في 100 عند الحفظ في VBA
}

// ============================================================================
// 2. تعريف جدول التفاصيل: [T32 Receptions Détails] (16 عموداً - صفحات 21 إلى 26)
// ============================================================================
export interface T32ReceptionDetail {
  NCommande: string          // Texte (10) - PK part 1
  CodeArticle: string        // Texte (5)  - PK part 2 (ValidationRule: <>"")
  QteCommandee: number       // Entier long (4) - عدد الصناديق (QteEmb)
  PrixUnitaireC: number      // Monétaire (8) - سعر الشراء للوحدة
  TauxRemise: number         // Monétaire (8) - قيمة التخفيض للوحدة
  Tva: number                // Monétaire (8) - نسبة الضريبة (0, 0.14, 0.20)
  CodeEmballage: string      // Texte (3) - "100", "200", "250", "251", "252", "253", "335"
  UniteEmballage: number     // Entier (2) - سعة الصندوق
  QteTotal: number           // Entier long (4) - إجمالي الوحدات
  qtesupp: number            // Entier long (4) - Manque (+/-) بالوحدات
  RRecup: number             // Entier long (4) - مرتجع استرجاع (R.Recup)
  RComer: number             // Entier long (4) - مرتجع تجاري (R.Comer)
  RTeche: number             // Entier long (4) - مرتجع تقني (R.Tech)
  TotRend: number            // Entier long (4) - إجمالي المرتجع (Tot Rend)
  VTotRend: number           // Monétaire (8) - قيمة المرتجع
  PrixUnitaireVente: number  // Monétaire (8) - سعر البيع للوحدة
}

// ============================================================================
// 3. دوال VBA في النموذج [F32 Commandes Agence] (صفحات 127 إلى 131)
// ============================================================================

/**
 * محاكاة دالة Access Nz(val, fallback)
 */
export function nz(val: number | null | undefined, fallback = 0): number {
  if (val === null || val === undefined || Number.isNaN(Number(val))) {
    return fallback
  }
  return Number(val)
}

/**
 * يطابق الحدث: Private Sub NCommande_AfterUpdate() (صفحة 130، السطور 229-233)
 * If Len([ncommande]) <= 5 Then
 *   ncommande = Format$(Year([Datecommande])) & "/" & Zero(5 - Len([ncommande])) + [ncommande]
 * End If
 */
export function formatNCommandeAfterUpdate(
  rawNCommande: string,
  dateCommande?: string | Date
): string {
  const clean = String(rawNCommande || '').trim()
  if (!clean) return ''
  if (clean.length <= 5 && !clean.includes('/')) {
    const dt = dateCommande ? new Date(dateCommande) : new Date()
    const year = Number.isNaN(dt.getTime()) ? new Date().getFullYear() : dt.getFullYear()
    const padded = clean.padStart(5, '0')
    return `${year}/${padded}`
  }
  return clean
}

/**
 * يطابق الحدث: Private Sub Form_BeforeUpdate(Cancel As Integer) (صفحة 130، السطور 185-202)
 * يثبت أكواد وأسعار الأغلفة الـ 7 الرسمية في ترويسة الاستلام
 */
export function applyDefaultEmballageHeaders<T extends Partial<T32ReceptionEntete>>(entete: T): T {
  return {
    ...entete,
    TypeCommande: 'R',
    CodeEmballage1: '100',
    CodeEmballage2: '200',
    CodeEmballage3: '250',
    CodeEmballage4: '251',
    CodeEmballage5: '252',
    CodeEmballage6: '253',
    CodeEmballage7: '335',
    PrixEmballage1: 24,
    PrixEmballage2: 48,
    PrixEmballage3: 32,
    PrixEmballage4: 24,
    PrixEmballage5: 200,
    PrixEmballage6: 0,
    PrixEmballage7: 27,
  }
}

/**
 * يطابق الحدث: QteCommandée_AfterUpdate و CodeArticle_AfterUpdate في [F32 Commandes Agence SF]
 * (صفحة 146 السطر 23، وصفحة 148 السطر 92)
 * Me.QteTotal = Nz(Me.QteCommandée, 0) * Nz(Me.UniteEmballage, 0) + Nz(Me.qtesupp, 0)
 */
export function calcDetailQteTotal(
  qteCommandee: number | null | undefined,
  uniteEmballage: number | null | undefined,
  qtesupp: number | null | undefined
): number {
  return nz(qteCommandee, 0) * nz(uniteEmballage, 0) + nz(qtesupp, 0)
}

/**
 * يطابق حرفياً الحدث: Private Sub Calcul_Emb_Click() في [F32 Commandes Agence]
 * (صفحات 127-129، السطور 61-164)
 * يحسب عدد الصناديق لكل كود غلاف مع قاعدة PremierEnreg:
 * - في السطر الأول: sup = UniteEmballage / 2
 * - في الأسطر التالية: sup = (UniteEmballage / 2) - 1
 * - إذا كان الباقي rest >= sup يضاف صندوق كامل (+1)
 */
export interface CalculEmballageResult {
  QteEmballage1: number // Code "100" (NBCorb - CASIER 24)
  QteEmballage2: number // Code "200" / "600" (NBCaisse - D40 HAUT)
  QteEmballage3: number // Code "250" (NBCasier - C.PLF)
  QteEmballage4: number // Code "251" (NBCasier4 - Casier Tetra)
  QteEmballage5: number // Code "252" (NBCasier5 - PALETTE EN BOIS)
  QteEmballage6: number // Code "253" (NBCasier6)
  QteEmballage7: number // Code "335" (NBCasier7 - C. A LAIT)
}

export function calculerEmballageAccess(
  details: Array<Pick<T32ReceptionDetail, 'QteTotal' | 'UniteEmballage' | 'CodeEmballage'>>
): CalculEmballageResult {
  let NBCorb = 0
  let NBCaisse = 0
  let NBCasier = 0
  let NBCasier4 = 0
  let NBCasier5 = 0
  let NBCasier6 = 0
  let NBCasier7 = 0

  if (!details || details.length === 0) {
    return {
      QteEmballage1: 0,
      QteEmballage2: 0,
      QteEmballage3: 0,
      QteEmballage4: 0,
      QteEmballage5: 0,
      QteEmballage6: 0,
      QteEmballage7: 0,
    }
  }

  let premierEnreg = true

  for (const rt of details) {
    const qteTotal = nz(rt.QteTotal, 0)
    const uniteEmb = nz(rt.UniteEmballage, 0)

    const nb = uniteEmb > 0 ? Math.trunc(qteTotal / uniteEmb) : 0
    const rest = uniteEmb > 0 ? qteTotal - nb * uniteEmb : 0

    // فرق حساب sup بين السطر الأول والأسطر الموالية كما في VBA السطور 107-111
    const sup = premierEnreg ? nz(uniteEmb / 2, 0) : nz(uniteEmb / 2 - 1, 0)

    const code = String(rt.CodeEmballage || '').trim()
    if (code) {
      const extra = rest >= sup ? 1 : 0
      switch (code) {
        case '100':
          NBCorb += nb + extra
          break
        case '200':
        case '600':
          NBCaisse += nb + extra
          break
        case '250':
          NBCasier += nb + extra
          break
        case '251':
          NBCasier4 += nb + extra
          break
        case '252':
          NBCasier5 += nb + extra
          break
        case '253':
          NBCasier6 += nb + extra
          break
        case '335':
          NBCasier7 += nb + extra
          break
      }
    }

    premierEnreg = false
  }

  return {
    QteEmballage1: NBCorb,
    QteEmballage2: NBCaisse,
    QteEmballage3: NBCasier,
    QteEmballage4: NBCasier4,
    QteEmballage5: NBCasier5,
    QteEmballage6: NBCasier6,
    QteEmballage7: NBCasier7,
  }
}

/**
 * يطابق الاستعلام: del_produits_reception (صفحة 30، ويستدعى في Valider_Click صفحة 225)
 * DELETE FROM [T32 Receptions Détails] WHERE QteTotal = 0 AND TotRend = 0
 */
export function filterNonZeroReceptionLines<T extends Pick<T32ReceptionDetail, 'QteTotal' | 'TotRend'>>(
  lines: T[]
): T[] {
  return lines.filter((l) => nz(l.QteTotal, 0) !== 0 || nz(l.TotRend, 0) !== 0)
}

// ============================================================================
// 4. الاستعلامات الحسابية: R32 Liste details Commande Agence par article (1 & 2)
// ============================================================================

/**
 * يطابق استعلام: [R32 Liste details Commande Agence par article] (صفحة 52)
 * RemiseHT = [TauxRemise]*([qtetotal]-[TOTrend])/(1+[TVA])
 * MntHT    = ([qtetotal]-[TOTrend])*([PrixUnitaireC]-[TauxRemise])/(1+[tva])
 */
export interface R32ArticleDetailView1 extends T32ReceptionDetail {
  RemiseHT: number
  MntHT: number
}

export function computeR32DetailsArticle1(line: T32ReceptionDetail): R32ArticleDetailView1 {
  const totRend =
    nz(line.TotRend, 0) || nz(line.RRecup, 0) + nz(line.RComer, 0) + nz(line.RTeche, 0)
  const netQty = nz(line.QteTotal, 0) - totRend
  const divisor = 1 + nz(line.Tva, 0)

  const RemiseHT = (nz(line.TauxRemise, 0) * netQty) / divisor
  const MntHT = (netQty * (nz(line.PrixUnitaireC, 0) - nz(line.TauxRemise, 0))) / divisor

  return {
    ...line,
    TotRend: totRend,
    RemiseHT,
    MntHT,
  }
}

/**
 * يطابق استعلام: [R32 Liste details Commande Agence par article2] (صفحة 60)
 * يحسب كافة أعمدة الضرائب (TVA0, TVA14, TVA20) والخصومات (R3, RemiseHTnew, RPromos, RT, R95ttc, promosttc)
 * وتكلفة الشراء (CAchat) وسعر المبيعات (CVent)
 */
export interface R32ArticleDetailView2 extends R32ArticleDetailView1 {
  TVAVal: number
  TVA0: number
  TVA14: number
  TVA20: number
  PUNET: number
  TotalNetHT: number
  PU: number
  TotalBrutHT: number
  RemiseHTnew: number
  R3: number
  RPromos: number
  RT: number
  R95ttc: number
  remisettc: number
  promosttc: number
  CAchat: number
  CVent: number
}

export function computeR32DetailsArticle2(line: T32ReceptionDetail): R32ArticleDetailView2 {
  const totRend =
    nz(line.TotRend, 0) || nz(line.RRecup, 0) + nz(line.RComer, 0) + nz(line.RTeche, 0)
  const qteTotal = nz(line.QteTotal, 0)
  const netQty = qteTotal - totRend
  const prixUnitaireC = nz(line.PrixUnitaireC, 0)
  const tauxRemise = nz(line.TauxRemise, 0)
  const tva = nz(line.Tva, 0)
  const divisor = 1 + tva

  const PUNET = (prixUnitaireC - tauxRemise) / divisor
  const PU = prixUnitaireC / divisor
  const MntHT = (netQty * (prixUnitaireC - tauxRemise)) / divisor
  const TVAVal = MntHT * tva

  const isTva0 = Math.abs(tva - 0) < 0.0001
  const isTva14 = Math.abs(tva - 0.14) < 0.0001
  const isTva20 = Math.abs(tva - 0.2) < 0.0001

  const TVA0 = isTva0 ? netQty * PUNET : 0
  const TVA14 = isTva14 ? netQty * PUNET : 0
  const TVA20 = isTva20 ? netQty * PUNET : 0

  const TotalNetHT = netQty * PUNET
  const TotalBrutHT = netQty * PU
  const RemiseHT = (tauxRemise * netQty) / divisor

  const R3 = ((prixUnitaireC * netQty) / divisor) * (3 / 100)
  const RemiseHTnew = nz(RemiseHT, 0) - R3
  const RPromos = RemiseHT - RemiseHTnew - R3
  const RT = RemiseHT - RemiseHTnew

  const R95ttc = prixUnitaireC * qteTotal * (9.5 / 100)
  const remisettc = tauxRemise * qteTotal
  const promosttc = nz(remisettc, 0) - nz(R95ttc, 0)

  const CAchat = qteTotal * prixUnitaireC
  const CVent = qteTotal * nz(line.PrixUnitaireVente, 0)

  return {
    ...line,
    TotRend: totRend,
    RemiseHT,
    MntHT,
    TVAVal,
    TVA0,
    TVA14,
    TVA20,
    PUNET,
    TotalNetHT,
    PU,
    TotalBrutHT,
    RemiseHTnew,
    R3,
    RPromos,
    RT,
    R95ttc,
    remisettc,
    promosttc,
    CAchat,
    CVent,
  }
}

// ============================================================================
// 5. حسابات نموذج [F32 Rendus Agence] واستعلام [R32 Liste des Réceptions Detatils]
// ============================================================================

export interface F32RendusAgenceSummary {
  // مجاميع الأغلفة القياسية (صفحات 154، 156، 176)
  consigne: number          // إجمالي العهدة المستلمة
  deconsignation: number    // إجمالي العهدة المرتجعة
  NetEmbal: number          // صافي الأغلفة = consigne - deconsignation

  // مجاميع الأغلفة البديلة في التبويب الثاني (Texte241, Texte239, Texte242, Texte243 - صفحات 208-211)
  consigneAlt40: number     // باستعمال 40 DH للغلاف 2
  deconsignationAlt40: number
  NetEmbalAlt40: number
  ecartEmballage2Value: number // (QteEmballage2 - QteEmballageR2) * PrixEmballage2

  // مجاميع الأسطر من النموذج الفرعي [F32 Rendus Agence SF] (صفحات 202-220)
  TVA0t: number
  TVA14t: number
  TVA20T: number
  montantTVA14: number      // TVA14t * 0.14 (Texte224)
  montantTVA20: number      // TVA20T * 0.20 (Texte226)
  totalTVA: number          // Texte86
  totalRemiseHT: number     // Texte92
  totalBrutHT: number       // Texte96
  totalNetHT: number        // Texte98
  totalTTC: number          // Texte100 / Mnt
  RTT: number               // مجموع RT
  promosttct: number        // مجموع promosttc
  CAchatt: number           // Sum(CAchat)
  CVentt: number            // Sum(CVent)
  margeBrute: number        // CVentt - CAchatt

  // صافي الفاتورة النهائي (صفحات 177، 197، 198)
  NetFacture: number        // Mnt + NetEmbal
  Texte178: number          // Mnt + NetEmbal - remisenet
}

export function evaluateF32RendusAgence(
  entete: T32ReceptionEntete,
  rawDetails: T32ReceptionDetail[]
): F32RendusAgenceSummary {
  const h = applyDefaultEmballageHeaders(entete)

  // 1. حساب العهدة (consigne) واسترجاع العهدة (deconsignation) وصافي الأغلفة (NetEmbal)
  const consigne =
    nz(h.QteEmballage1) * nz(h.PrixEmballage1) +
    nz(h.QteEmballage2) * nz(h.PrixEmballage2) +
    nz(h.QteEmballage3) * nz(h.PrixEmballage3) +
    nz(h.QteEmballage4) * nz(h.PrixEmballage4) +
    nz(h.QteEmballage5) * nz(h.PrixEmballage5) +
    nz(h.QteEmballage6) * nz(h.PrixEmballage6) +
    nz(h.QteEmballage7) * nz(h.PrixEmballage7)

  const deconsignation =
    nz(h.QteEmballageR1) * nz(h.PrixEmballage1) +
    nz(h.QteEmballageR2) * nz(h.PrixEmballage2) +
    nz(h.QteEmballageR3) * nz(h.PrixEmballage3) +
    nz(h.QteEmballageR4) * nz(h.PrixEmballage4) +
    nz(h.QteEmballageR5) * nz(h.PrixEmballage5) +
    nz(h.QteEmballageR6) * nz(h.PrixEmballage6) +
    nz(h.QteEmballageR7) * nz(h.PrixEmballage7)

  const NetEmbal = consigne - deconsignation

  // الحساب البديل في Texte241 / Texte239 / Texte242 (حيث يعوض PrixEmballage2 بـ 40 درهم)
  const consigneAlt40 =
    nz(h.QteEmballage1) * nz(h.PrixEmballage1) +
    nz(h.QteEmballage2) * 40 +
    nz(h.QteEmballage3) * nz(h.PrixEmballage3) +
    nz(h.QteEmballage4) * nz(h.PrixEmballage4) +
    nz(h.QteEmballage5) * nz(h.PrixEmballage5) +
    nz(h.QteEmballage6) * nz(h.PrixEmballage6) +
    nz(h.QteEmballage7) * nz(h.PrixEmballage7)

  const deconsignationAlt40 =
    nz(h.QteEmballageR1) * nz(h.PrixEmballage1) +
    nz(h.QteEmballageR2) * 40 +
    nz(h.QteEmballageR3) * nz(h.PrixEmballage3) +
    nz(h.QteEmballageR4) * nz(h.PrixEmballage4) +
    nz(h.QteEmballageR5) * nz(h.PrixEmballage5) +
    nz(h.QteEmballageR6) * nz(h.PrixEmballage6) +
    nz(h.QteEmballageR7) * nz(h.PrixEmballage7)

  const NetEmbalAlt40 = consigneAlt40 - deconsignationAlt40
  const ecartEmballage2Value = (nz(h.QteEmballage2) - nz(h.QteEmballageR2)) * nz(h.PrixEmballage2)

  // 2. تجميع أسطر النموذج الفرعي [F32 Rendus Agence SF]
  const computedLines = rawDetails.map(computeR32DetailsArticle2)

  let TVA0t = 0
  let TVA14t = 0
  let TVA20T = 0
  let totalTVA = 0
  let totalRemiseHT = 0
  let totalBrutHT = 0
  let totalNetHT = 0
  let RTT = 0
  let promosttct = 0
  let CAchatt = 0
  let CVentt = 0

  for (const row of computedLines) {
    TVA0t += row.TVA0
    TVA14t += row.TVA14
    TVA20T += row.TVA20
    totalTVA += row.TVAVal
    totalRemiseHT += row.RemiseHT
    totalBrutHT += row.TotalBrutHT
    totalNetHT += row.TotalNetHT
    RTT += row.RT
    promosttct += row.promosttc
    CAchatt += row.CAchat
    CVentt += row.CVent
  }

  const montantTVA14 = TVA14t * 0.14
  const montantTVA20 = TVA20T * 0.2
  const totalTTC = totalNetHT + totalTVA
  const NetFacture = totalTTC + NetEmbal
  const Texte178 = totalTTC + NetEmbal - totalRemiseHT

  return {
    consigne,
    deconsignation,
    NetEmbal,
    consigneAlt40,
    deconsignationAlt40,
    NetEmbalAlt40,
    ecartEmballage2Value,
    TVA0t,
    TVA14t,
    TVA20T,
    montantTVA14,
    montantTVA20,
    totalTVA,
    totalRemiseHT,
    totalBrutHT,
    totalNetHT,
    totalTTC,
    RTT,
    promosttct,
    CAchatt,
    CVentt,
    margeBrute: CVentt - CAchatt,
    NetFacture,
    Texte178,
  }
}

/**
 * يطابق الحدث: Private Sub Facturer_Click() و Private Sub Commande201_Click()
 * في النموذج [F32 Rendus Agence] (صفحات 222-224، السطور 48-112)
 */
export function facturerReceptionAccess(
  entete: T32ReceptionEntete,
  details: T32ReceptionDetail[],
  lockValidation = true
): T32ReceptionEntete {
  const summary = evaluateF32RendusAgence(entete, details)

  return {
    ...entete,
    Mntfacture: Number(summary.NetFacture.toFixed(4)),
    Mntremise: Number(summary.totalRemiseHT.toFixed(4)),
    TotalNet: Math.round(summary.totalNetHT * 100),
    Remise: Math.round(summary.totalRemiseHT * 100),
    TotalValeur: Math.round(summary.totalTTC * 100),
    PromosT: Math.round(summary.promosttct * 100),
    NFACTURE:
      !entete.NFACTURE || String(entete.NFACTURE).trim() === '' || String(entete.NFACTURE) === '0'
        ? entete.NCommande
        : entete.NFACTURE,
    Valider: lockValidation ? true : entete.Valider,
  }
}

export const MSG_RECEPTION_DEJA_VALIDEE = "Cette réception est déjà validée, modification impossible !"
export const MSG_NCOMMANDE_INVALIDE = "N° de Commande invalide !"

export const EMBALLAGE_DEFAULTS_BEFORE_UPDATE = {
  CodeEmballage1: '100',
  PrixEmballage1: 24,
  CodeEmballage2: '200',
  PrixEmballage2: 48,
  CodeEmballage3: '250',
  PrixEmballage3: 32,
  CodeEmballage4: '251',
  PrixEmballage4: 24,
  CodeEmballage5: '252',
  PrixEmballage5: 200,
  CodeEmballage6: '253',
  PrixEmballage6: 0,
  CodeEmballage7: '335',
  PrixEmballage7: 27,
} as const

/**
 * مطابقة دالة MS Access RechDom / DLookUp:
 * =RechDom("Emballage"; "T02 Emballages"; "[CodeEmballage]='100'")
 * DLookUp("Emballage", "T02 Emballages", "[CodeEmballage]='100'")
 */
export function rechDom(
  expr: 'Emballage' | 'PrixEmballage',
  domain: 'T02 Emballages',
  criteria: string
): string | number {
  const match = criteria.match(/['"](\w+)['"]/) || criteria.match(/=(\w+)/)
  const code = match ? match[1] : ''
  const record = T02_EMBALLAGES_ACCESS.find(
    (e) => e.codeEmballage === code || e.lookupCode === code
  )
  if (!record) return ''
  return expr === 'PrixEmballage' ? record.prixEmballage : record.designation
}

/* ============================================================================
 * 8. وحدة أمان وأحداث الشاشة الميدانية من VBA (Module: Gestion Écran & Navigation)
 * يطابق 100% دوال VBA:
 * - NavigationEnregistrement(frm, Direction)
 * - ActivationBouttons(frm, Mode)
 * - ConfigurerSuppressions(frm, Etat)
 * - ActivationChamps(frm, Mode)
 * - PreparationEcran2(frm, Etat)
 * - FermerFormulaire(frm)
 * ============================================================================ */

export type ModeMajType = 'Affichage' | 'Création' | 'Modification' | 'Suppression'
export type EtatPreparation = 'Load' | 'Ajouter' | 'Modifier' | 'Supprimer' | 'Valider' | 'Annuler'
export type NavigationDirection = 'Premier' | 'Precedent' | 'Suivant' | 'Dernier'

export interface FormButtonsState {
  ajouter: boolean
  modifier: boolean
  supprimer: boolean
  premier: boolean
  precedent: boolean
  suivant: boolean
  dernier: boolean
  fermer: boolean
  imprimer: boolean
  valider: boolean
  annuler: boolean
  calculEmb: boolean
}

export interface FormFieldsState {
  codeLocked: boolean        // Tag="Code" (NCommande / Réf)
  generalLocked: boolean     // الحقول العادية
  listeRechLocked: boolean   // Tag="ListeRech" (rech fac / rech com)
  subformDeleteAllowed: boolean // الحذف داخل الجدول الفرعي
}

export interface EcranPreparationResult {
  modeMaj: ModeMajType
  isEditing: boolean
  buttons: FormButtonsState
  fields: FormFieldsState
  warningMessage?: string
  cancelAction?: boolean
}

/**
 * Public Sub NavigationEnregistrement(frm As Form, Direction As String)
 */
export function navigationEnregistrement(
  currentIndex: number,
  totalRecords: number,
  direction: NavigationDirection
): number {
  if (totalRecords <= 0) return 0
  switch (direction) {
    case 'Premier':
      return 0
    case 'Precedent':
      return Math.max(0, currentIndex - 1)
    case 'Suivant':
      return Math.min(totalRecords - 1, currentIndex + 1)
    case 'Dernier':
      return Math.max(0, totalRecords - 1)
    default:
      return currentIndex
  }
}

/**
 * Public Sub ActivationBouttons(frm As Form, Mode As Boolean)
 * Mode = True -> وضع العرض (Affichage / Not Editing)
 * Mode = False -> وضع التعديل / الإنشاء (Édition / Création)
 */
export function activationBouttons(isDisplayMode: boolean): FormButtonsState {
  return {
    ajouter: isDisplayMode,
    modifier: isDisplayMode,
    supprimer: isDisplayMode,
    premier: isDisplayMode,
    precedent: isDisplayMode,
    suivant: isDisplayMode,
    dernier: isDisplayMode,
    fermer: isDisplayMode,
    imprimer: isDisplayMode,
    valider: !isDisplayMode,
    annuler: !isDisplayMode,
    calculEmb: !isDisplayMode,
  }
}

/**
 * Public Sub ConfigurerSuppressions(frm As Form, Etat As String)
 * Formulaire principal : interdiction totale de suppression
 * Les suppressions dans les sous-formulaires ne sont autorisées que pendant la création ou la modification
 */
export function configurerSuppressions(etat: EtatPreparation): {
  allowMainFormDeletion: boolean
  subDeleteAllowed: boolean
} {
  return {
    allowMainFormDeletion: false, // دائماً ممنوع في النموذج الرئيسي
    subDeleteAllowed: etat === 'Ajouter' || etat === 'Modifier',
  }
}

/**
 * Public Sub ActivationChamps(frm As Form, Mode As Boolean)
 */
export function activationChamps(modeMaj: ModeMajType, isEditing: boolean): FormFieldsState {
  const isDisplayMode = !isEditing
  const suppressions = configurerSuppressions(
    modeMaj === 'Création' ? 'Ajouter' : modeMaj === 'Modification' ? 'Modifier' : 'Load'
  )

  return {
    // Tag = "Code" : Déverrouillé seulement en création
    codeLocked: modeMaj !== 'Création',
    // الحقول العادية مقفلة في العرض ومفتوحة في التحرير
    generalLocked: isDisplayMode,
    // ListeParNuméro Or Tag = "ListeRech" : مقفولة أثناء التعديل
    listeRechLocked: isEditing,
    // الحذف داخل الجدول الفرعي
    subformDeleteAllowed: suppressions.subDeleteAllowed,
  }
}

/**
 * Public Sub PreparationEcran2(frm As Form, Etat As String)
 * ماكينة حالات الشاشة الكاملة المطابقة لـ MS Access 100%
 */
export function preparationEcran2(
  etat: EtatPreparation,
  recordCount: number,
  currentIndex: number
): EcranPreparationResult {
  const currentRecordExists = recordCount > 0 && currentIndex >= 0 && currentIndex < recordCount

  switch (etat) {
    case 'Load':
      return {
        modeMaj: 'Affichage',
        isEditing: false,
        buttons: activationBouttons(true),
        fields: activationChamps('Affichage', false),
      }

    case 'Ajouter':
      return {
        modeMaj: 'Création',
        isEditing: true,
        buttons: activationBouttons(false),
        fields: activationChamps('Création', true),
      }

    case 'Modifier':
      if (!currentRecordExists) {
        return {
          modeMaj: 'Affichage',
          isEditing: false,
          buttons: activationBouttons(true),
          fields: activationChamps('Affichage', false),
          warningMessage: 'Aucun enregistrement à modifier.',
          cancelAction: true,
        }
      }
      return {
        modeMaj: 'Modification',
        isEditing: true,
        buttons: activationBouttons(false),
        fields: activationChamps('Modification', true),
      }

    case 'Supprimer':
      return {
        modeMaj: 'Suppression',
        isEditing: false,
        buttons: activationBouttons(true),
        fields: activationChamps('Affichage', false),
        warningMessage: "La suppression est désactivée par l'administration.",
        cancelAction: true,
      }

    case 'Valider':
      return {
        modeMaj: 'Affichage',
        isEditing: false,
        buttons: activationBouttons(true),
        fields: activationChamps('Affichage', false),
      }

    case 'Annuler':
      return {
        modeMaj: 'Affichage',
        isEditing: false,
        buttons: activationBouttons(true),
        fields: activationChamps('Affichage', false),
      }

    default:
      return {
        modeMaj: 'Affichage',
        isEditing: false,
        buttons: activationBouttons(true),
        fields: activationChamps('Affichage', false),
      }
  }
}


