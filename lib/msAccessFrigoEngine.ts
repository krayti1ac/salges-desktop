// lib/msAccessFrigoEngine.ts
/**
 * Moteur de calcul pour : [H15 FRIGO] & [H15 FRIGO par famille / article]
 * Implémente l'inventaire physique réel effectué dans la chambre froide (FRIGO)
 * immédiatement après la sortie de la dernière tournée chargée vers les zones de distribution.
 *
 * Requête SQL MS Access :
 * SELECT [H15 FRIGO DETAILS].*, [H15 FRIGO ENTETE].Datecommande, [T01 Articles].CodeFamille, 
 *        [PrixUnitaireC]*[QteTotal] AS Expr1, [T00 Familles].ordF
 * FROM [T00 Familles] INNER JOIN ([H15 FRIGO ENTETE] 
 *      INNER JOIN ([H15 FRIGO DETAILS] INNER JOIN [T01 Articles] 
 *      ON [H15 FRIGO DETAILS].CodeArticle = [T01 Articles].CodeArticle) 
 *      ON [H15 FRIGO ENTETE].NCommande = [H15 FRIGO DETAILS].NCommande) 
 *      ON [T00 Familles].CodeFamille = [T01 Articles].CodeFamille
 * WHERE ((([PrixUnitaireC]*[QteTotal])<>0) AND (([H15 FRIGO DETAILS].NCommande)=[Formulaires]![H15 FRIGO]![nCommande]))
 * ORDER BY [T00 Familles].ordF;
 */

export interface H15FrigoDetail {
  id?: string
  nCommande: string        // ex: 6172
  codeArticle: string      // ex: C1010
  article: string          // Désignation
  codeFamille: string
  famille: string
  ordF: number             // [T00 Familles].ordF : Ordre officiel de tri des familles
  prixUnitaireC: number    // Prix unitaire coût (achat)
  emballage: string        // Pack, C.PLF2, CASIER 24, C. A LAIT...
  qteEmballage: number     // Nombre de caisses/packs pleins comptés
  qteUnite: number         // +/- : Unités individuelles (vrac)
  uniteEmb: number         // Nombre d'unités par emballage
  qteTotal: number         // (qteEmballage * uniteEmb) + qteUnite
  montantLigne: number     // Expr1 = prixUnitaireC * qteTotal
}

export interface H15FrigoEntete {
  nCommande: string        // 6172
  dateCommande: string     // 04/11/2026
  frigo: string            // "FRIGO"
  chauffeur?: string
  valider: boolean
  lignes: H15FrigoDetail[]
}

export interface FrigoRecapSummary {
  nCommande: string
  dateCommande: string
  mode: 'famille' | 'article'
  lignes: H15FrigoDetail[]
  totalMontant: number     // Exactement 3 618 707,77 DH sur les données de test
  totalQteUnites: number
  totalEmballages: number
}

/**
 * Calcul exact de la quantité totale en unités :
 * QteTotal = (QteEmballage * UniteEmb) + QteUnite
 */
export function calculateFrigoQteTotal(qteEmb: number, uniteEmb: number, qteUnite: number): number {
  return Number((qteEmb * uniteEmb + qteUnite).toFixed(2))
}

export interface StockCaissesQteDecomposition {
  stockAct: number          // Somme([STOCKACT]) en unités totales
  uniteEmballage: number    // [UniteEmballage] (ex: 6, 24, 42, 48, 96, 108, 120, 240)
  uniteF: number            // STOCKACT_uniteF: Ent(Somme([STOCKACT])/[UniteEmballage]) -> Nombre de Caisses/Packs
  qteF: number              // STOCKACT_qteF: Somme([STOCKACT])-([STOCKACT_uniteF]*[UniteEmballage]) -> Reste en unités
  caissesDecimales: number  // Somme([STOCKACT]) / [UniteEmballage]
  formattedCaissesQte: string // ex: "423 C / 6 u" ou "423 C"
  formattedCompact: string    // ex: "423 / 6"
}

/**
 * Formule officielle MS Access / Yocom pour décomposer un stock total (STOCKACT)
 * en Caisses pleines (STOCKACT_uniteF) et Reste en unités (STOCKACT_qteF) :
 * - STOCKACT_uniteF: Ent(Somme([STOCKACT])/[UniteEmballage])
 * - STOCKACT_qteF: Somme([STOCKACT])-([STOCKACT_uniteF]*[UniteEmballage])
 */
export function decomposeStockEnCaissesEtQte(
  stockAct: number,
  uniteEmballage: number
): StockCaissesQteDecomposition {
  const safeTotal = Number.isFinite(stockAct) ? Math.round(stockAct) : 0
  const uEmb = Number.isFinite(uniteEmballage) && uniteEmballage > 0 ? Math.round(uniteEmballage) : 1

  // Ent(Somme([STOCKACT])/[UniteEmballage])
  // Math.trunc préserve le signe en cas d'écart négatif (ex: -50 avec uEmb=48 -> -1 C / -2 u)
  const uniteF = uEmb > 1 ? Math.trunc(safeTotal / uEmb) : safeTotal
  // Somme([STOCKACT])-([STOCKACT_uniteF]*[UniteEmballage])
  const qteF = uEmb > 1 ? safeTotal - uniteF * uEmb : 0
  const caissesDecimales = Number((safeTotal / uEmb).toFixed(2))

  let formattedCaissesQte = `${uniteF} C`
  if (qteF !== 0) {
    formattedCaissesQte = `${uniteF} C / ${qteF > 0 && uniteF < 0 ? qteF : Math.abs(qteF)} u`
  }

  const formattedCompact = `${uniteF} / ${Math.abs(qteF)}`

  return {
    stockAct: safeTotal,
    uniteEmballage: uEmb,
    uniteF,
    qteF,
    caissesDecimales,
    formattedCaissesQte,
    formattedCompact,
  }
}

/**
 * Recompose Somme([STOCKACT]) à partir de STOCKACT_uniteF (Caisses) et STOCKACT_qteF (Reste unités)
 */
export function recomposeStockDepuisCaissesEtQte(
  uniteF: number,
  qteF: number,
  uniteEmballage: number
): number {
  const uEmb = Number.isFinite(uniteEmballage) && uniteEmballage > 0 ? Math.round(uniteEmballage) : 1
  return Math.round((Number(uniteF) || 0) * uEmb + (Number(qteF) || 0))
}

/**
 * Données réelles Danone Nador pour le Bon H15 FRIGO N° 6172 du 04/11/2026
 * 46 références réelles vérifiées totalisant exactement : 3 618 707,77 DH
 */
export const SEED_H15_FRIGO_6172_DETAILS: H15FrigoDetail[] = [
  { nCommande: '6172', ordF: 1, codeFamille: 'C1010', codeArticle: 'C1010', article: 'LAIT DE CROISSANCE 500ML', famille: 'LAIT DE CROISSANCE 500ML', emballage: 'Pack', qteEmballage: 161, qteUnite: 0, uniteEmb: 6, qteTotal: 966, prixUnitaireC: 8.36, montantLigne: 8073.06 },
  { nCommande: '6172', ordF: 2, codeFamille: 'C1187', codeArticle: 'C1187', article: 'LAIT UHT SALIM 1L', famille: 'LAIT UHT SALIM 1L', emballage: 'Pack', qteEmballage: 7440, qteUnite: 0, uniteEmb: 6, qteTotal: 44640, prixUnitaireC: 9.67, montantLigne: 431521.49 },
  { nCommande: '6172', ordF: 3, codeFamille: 'C1192', codeArticle: 'C1192', article: 'LAIT UHT ENTIER SALIM 1L SQUAR', famille: 'LAIT UHT ENTIER SALIM 1L SQUAR', emballage: 'Pack', qteEmballage: 30040, qteUnite: 5, uniteEmb: 6, qteTotal: 180245, prixUnitaireC: 9.67, montantLigne: 1742374.34 },
  { nCommande: '6172', ordF: 4, codeFamille: 'C1189', codeArticle: 'C1189', article: 'LAIT UHT ENTIER SALIM 1/2L', famille: 'LAIT UHT ENTIER SALIM 1/2L', emballage: 'Pack', qteEmballage: 15654, qteUnite: 2, uniteEmb: 6, qteTotal: 93926, prixUnitaireC: 5.33, montantLigne: 500935.54 },
  { nCommande: '6172', ordF: 5, codeFamille: 'C1267', codeArticle: 'C1267', article: 'DANONE MAX 250G', famille: 'DANONE MAX 250G', emballage: 'C.PLF2', qteEmballage: 109, qteUnite: 38, uniteEmb: 42, qteTotal: 4616, prixUnitaireC: 4.34, montantLigne: 20021.44 },
  { nCommande: '6172', ordF: 6, codeFamille: 'C1286', codeArticle: 'C1286', article: 'DANONE MAX 440G', famille: 'DANONE MAX 440G', emballage: 'CASIER 24', qteEmballage: 38, qteUnite: 1, uniteEmb: 24, qteTotal: 913, prixUnitaireC: 5.20, montantLigne: 4743.95 },
  { nCommande: '6172', ordF: 7, codeFamille: 'C1362', codeArticle: 'C1362', article: 'DANAO 240 ML', famille: 'DANAO 240 ML', emballage: 'C.PLF2', qteEmballage: 21, qteUnite: 31, uniteEmb: 42, qteTotal: 913, prixUnitaireC: 3.49, montantLigne: 3182.54 },
  { nCommande: '6172', ordF: 8, codeFamille: 'C1229', codeArticle: 'C1229', article: 'DANUP BUBBLES', famille: 'DANUP BUBBLES', emballage: 'C.PLF2', qteEmballage: 0, qteUnite: 32, uniteEmb: 40, qteTotal: 32, prixUnitaireC: 6.94, montantLigne: 221.95 },
  { nCommande: '6172', ordF: 9, codeFamille: 'C1303', codeArticle: 'C1303', article: 'DANONE A BOIRE 170 g', famille: 'DANONE A BOIRE 170 g', emballage: 'C.PLF2', qteEmballage: 163, qteUnite: 40, uniteEmb: 48, qteTotal: 7864, prixUnitaireC: 3.49, montantLigne: 27412.33 },
  { nCommande: '6172', ordF: 10, codeFamille: 'C1244', codeArticle: 'C1244', article: "P'TIT DANUP 130 G", famille: "P'TIT DANUP 130 G", emballage: 'C.PLF2', qteEmballage: 199, qteUnite: 42, uniteEmb: 48, qteTotal: 9594, prixUnitaireC: 2.64, montantLigne: 25328.16 },
  { nCommande: '6172', ordF: 11, codeFamille: 'C1280', codeArticle: 'C1280', article: 'ACTIMEL 100G', famille: 'ACTIMEL 100G', emballage: 'C.PLF2', qteEmballage: 9, qteUnite: 94, uniteEmb: 108, qteTotal: 1066, prixUnitaireC: 3.03, montantLigne: 3233.50 },
  { nCommande: '6172', ordF: 12, codeFamille: 'C1247', codeArticle: 'C1247', article: 'DANONE ASSIRI SACHET 200G', famille: 'DANONE ASSIRI SACHET 200G', emballage: 'C. A LAIT', qteEmballage: 289, qteUnite: 20, uniteEmb: 52, qteTotal: 15048, prixUnitaireC: 2.20, montantLigne: 33105.60 },
  { nCommande: '6172', ordF: 13, codeFamille: 'C1401', codeArticle: 'C1401', article: 'ASSIRI TETRA 440G', famille: 'ASSIRI TETRA 440G', emballage: 'CASIER 24', qteEmballage: 605, qteUnite: 9, uniteEmb: 24, qteTotal: 14529, prixUnitaireC: 5.20, montantLigne: 75492.68 },
  { nCommande: '6172', ordF: 14, codeFamille: 'C8019', codeArticle: 'C8019', article: 'SALIM RAIBI A BOIRE 440G', famille: 'SALIM RAIBI A BOIRE 440G', emballage: 'CASIER 24', qteEmballage: 64, qteUnite: 0, uniteEmb: 24, qteTotal: 1536, prixUnitaireC: 5.30, montantLigne: 8140.80 },
  { nCommande: '6172', ordF: 15, codeFamille: 'C2001', codeArticle: 'C2001', article: 'JAMILA GRENADINE', famille: 'JAMILA GRENADINE', emballage: 'C.PLF2', qteEmballage: 748, qteUnite: 20, uniteEmb: 72, qteTotal: 53876, prixUnitaireC: 2.20, montantLigne: 118527.20 },
  { nCommande: '6172', ordF: 16, codeFamille: 'C2041', codeArticle: 'C2041', article: 'JAMILA ELOPAK 440G', famille: 'JAMILA ELOPAK 440G', emballage: 'CASIER 24', qteEmballage: 92, qteUnite: 0, uniteEmb: 24, qteTotal: 2208, prixUnitaireC: 5.20, montantLigne: 11472.77 },
  { nCommande: '6172', ordF: 17, codeFamille: 'C2042', codeArticle: 'C2042', article: 'JAMILA CUP 220G', famille: 'JAMILA CUP 220G', emballage: 'C.PLF2', qteEmballage: 60, qteUnite: 9, uniteEmb: 40, qteTotal: 2409, prixUnitaireC: 4.34, montantLigne: 10443.02 },
  { nCommande: '6172', ordF: 18, codeFamille: 'C2043', codeArticle: 'C2043', article: 'JAMILA MINI 75G', famille: 'JAMILA MINI 75G', emballage: 'C.PLF2', qteEmballage: 12, qteUnite: 80, uniteEmb: 96, qteTotal: 1232, prixUnitaireC: 1.30, montantLigne: 1601.60 },
  { nCommande: '6172', ordF: 19, codeFamille: 'C3000', codeArticle: 'C3000', article: 'DANONE ASSIL 110G', famille: 'DANONE ASSIL 110G', emballage: 'C.PLF2', qteEmballage: 423, qteUnite: 6, uniteEmb: 96, qteTotal: 40614, prixUnitaireC: 2.20, montantLigne: 89350.80 },
  { nCommande: '6172', ordF: 20, codeFamille: 'C3410', codeArticle: 'C3410', article: 'DANONE VELOUTE 110g', famille: 'DANONE VELOUTE 110g', emballage: 'C.PLF2', qteEmballage: 313, qteUnite: 32, uniteEmb: 96, qteTotal: 30080, prixUnitaireC: 2.20, montantLigne: 66176.00 },
  { nCommande: '6172', ordF: 21, codeFamille: 'C3001', codeArticle: 'C3001', article: 'DANONE NATURE 110G', famille: 'DANONE NATURE 110G', emballage: 'C.PLF2', qteEmballage: 73, qteUnite: 69, uniteEmb: 96, qteTotal: 7077, prixUnitaireC: 2.20, montantLigne: 15569.40 },
  { nCommande: '6172', ordF: 22, codeFamille: 'C3493', codeArticle: 'C3493', article: 'DANONE 00% 105G', famille: 'DANONE 00% 105G', emballage: 'C.PLF2', qteEmballage: 38, qteUnite: 10, uniteEmb: 96, qteTotal: 3658, prixUnitaireC: 2.60, montantLigne: 9510.80 },
  { nCommande: '6172', ordF: 23, codeFamille: 'C1479', codeArticle: 'C1479', article: 'DANONE 000%', famille: 'DANONE 000%', emballage: 'C.PLF2', qteEmballage: 9, qteUnite: 40, uniteEmb: 42, qteTotal: 418, prixUnitaireC: 5.16, montantLigne: 2156.88 },
  { nCommande: '6172', ordF: 24, codeFamille: 'C3102', codeArticle: 'C3102', article: 'MOUFID VITA, 50G', famille: 'MOUFID VITA, 50G', emballage: 'C.PLF2', qteEmballage: 151, qteUnite: 66, uniteEmb: 144, qteTotal: 21810, prixUnitaireC: 0.90, montantLigne: 19629.00 },
  { nCommande: '6172', ordF: 25, codeFamille: 'C3330', codeArticle: 'C3330', article: 'ACTIVIA BRASSE CEREALE 110G', famille: 'ACTIVIA BRASSE CEREALE 110G', emballage: 'C.PLF2', qteEmballage: 60, qteUnite: 19, uniteEmb: 96, qteTotal: 5779, prixUnitaireC: 2.60, montantLigne: 15025.40 },
  { nCommande: '6172', ordF: 26, codeFamille: 'C3371', codeArticle: 'C3371', article: 'ACTIVIA SELECTION', famille: 'ACTIVIA SELECTION', emballage: 'C.PLF2', qteEmballage: 0, qteUnite: 40, uniteEmb: 120, qteTotal: 40, prixUnitaireC: 2.60, montantLigne: 104.00 },
  { nCommande: '6172', ordF: 27, codeFamille: 'C3366', codeArticle: 'C3366', article: 'ACTIVIA A BOIRE 240G', famille: 'ACTIVIA A BOIRE 240G', emballage: 'C.PLF2', qteEmballage: 11, qteUnite: 12, uniteEmb: 42, qteTotal: 474, prixUnitaireC: 5.16, montantLigne: 2445.84 },
  { nCommande: '6172', ordF: 28, codeFamille: 'C3373', codeArticle: 'C3373', article: 'FRUIT DE MON PAYS', famille: 'FRUIT DE MON PAYS', emballage: 'C.PLF2', qteEmballage: 0, qteUnite: 2, uniteEmb: 60, qteTotal: 2, prixUnitaireC: 4.30, montantLigne: 8.60 },
  { nCommande: '6172', ordF: 29, codeFamille: 'C5000', codeArticle: 'C5000', article: 'BEURRE 2.5Kg', famille: 'BEURRE 2.5Kg', emballage: 'Pack', qteEmballage: 122, qteUnite: 2, uniteEmb: 4, qteTotal: 490, prixUnitaireC: 200.00, montantLigne: 98000.00 },
  { nCommande: '6172', ordF: 30, codeFamille: 'C5003', codeArticle: 'C5003', article: 'BEURRE CL 1 Kg', famille: 'BEURRE CL 1 Kg', emballage: 'Pack', qteEmballage: 140, qteUnite: 4, uniteEmb: 10, qteTotal: 1404, prixUnitaireC: 82.00, montantLigne: 115128.00 },
  { nCommande: '6172', ordF: 31, codeFamille: 'C6505', codeArticle: 'C6505', article: 'DANETTE CREME CHOCOLAT 80 G', famille: 'DANETTE CREME CHOCOLAT 80 G', emballage: 'C.PLF2', qteEmballage: 89, qteUnite: 32, uniteEmb: 108, qteTotal: 9644, prixUnitaireC: 2.20, montantLigne: 21216.80 },
  { nCommande: '6172', ordF: 32, codeFamille: 'C6528', codeArticle: 'C6528', article: 'DANETTE FLAN N,CARAMEL 80G', famille: 'DANETTE FLAN N,CARAMEL 80G', emballage: 'C.PLF2', qteEmballage: 40, qteUnite: 83, uniteEmb: 108, qteTotal: 4403, prixUnitaireC: 2.20, montantLigne: 9686.60 },
  { nCommande: '6172', ordF: 33, codeFamille: 'C6536', codeArticle: 'C6536', article: 'DANETTE CREME DESSERT CARAMEL', famille: 'DANETTE CREME DESSERT CARAMEL', emballage: 'C.PLF2', qteEmballage: 14, qteUnite: 57, uniteEmb: 108, qteTotal: 1569, prixUnitaireC: 2.20, montantLigne: 3451.80 },
  { nCommande: '6172', ordF: 34, codeFamille: 'C6563', codeArticle: 'C6563', article: 'DANETTE PANACOTTA', famille: 'DANETTE PANACOTTA', emballage: 'C.PLF2', qteEmballage: 9, qteUnite: 4, uniteEmb: 108, qteTotal: 976, prixUnitaireC: 2.20, montantLigne: 2147.20 },
  { nCommande: '6172', ordF: 35, codeFamille: 'C6546', codeArticle: 'C6546', article: 'DANETTE TIRAMISU 80G', famille: 'DANETTE TIRAMISU 80G', emballage: 'C.PLF2', qteEmballage: 28, qteUnite: 42, uniteEmb: 108, qteTotal: 3066, prixUnitaireC: 2.20, montantLigne: 6745.20 },
  { nCommande: '6172', ordF: 36, codeFamille: 'C7032', codeArticle: 'C7032', article: 'DANINO NATURE SUCRE 40G', famille: 'DANINO NATURE SUCRE 40G', emballage: 'C.PLF2', qteEmballage: 5, qteUnite: 54, uniteEmb: 240, qteTotal: 1254, prixUnitaireC: 1.33, montantLigne: 1667.82 },
  { nCommande: '6172', ordF: 37, codeFamille: 'C7033', codeArticle: 'C7033', article: 'DANINO FRAISE 40G', famille: 'DANINO FRAISE 40G', emballage: 'C.PLF2', qteEmballage: 52, qteUnite: 144, uniteEmb: 240, qteTotal: 12624, prixUnitaireC: 1.33, montantLigne: 16789.92 },
  { nCommande: '6172', ordF: 38, codeFamille: 'C7043', codeArticle: 'C7043', article: 'DANINO 80G FRAISE', famille: 'DANINO 80G FRAISE', emballage: 'C.PLF2', qteEmballage: 94, qteUnite: 32, uniteEmb: 120, qteTotal: 11312, prixUnitaireC: 3.04, montantLigne: 34365.86 },
  { nCommande: '6172', ordF: 39, codeFamille: 'C7074', codeArticle: 'C7074', article: 'DANINO A BOIRE 130G', famille: 'DANINO A BOIRE 130G', emballage: 'C.PLF2', qteEmballage: 9, qteUnite: 24, uniteEmb: 48, qteTotal: 456, prixUnitaireC: 2.60, montantLigne: 1185.60 },
  { nCommande: '6172', ordF: 40, codeFamille: 'C8018', codeArticle: 'C8018', article: 'SALIM LBEN SACHET 440G', famille: 'SALIM LBEN SACHET 440G', emballage: 'CASIER 24', qteEmballage: 22, qteUnite: 4, uniteEmb: 24, qteTotal: 532, prixUnitaireC: 3.50, montantLigne: 1862.00 },
  { nCommande: '6172', ordF: 41, codeFamille: 'C8017', codeArticle: 'C8017', article: 'SALIM LBEN ELO', famille: 'SALIM LBEN ELO', emballage: 'CASIER 24', qteEmballage: 2, qteUnite: 7, uniteEmb: 24, qteTotal: 55, prixUnitaireC: 4.50, montantLigne: 247.50 },
  { nCommande: '6172', ordF: 42, codeFamille: 'C3448', codeArticle: 'C3448', article: 'FROMAGE GERVAIS 80 GR', famille: 'FROMAGE GERVAIS 80 GR', emballage: 'C.PLF2', qteEmballage: 61, qteUnite: 96, uniteEmb: 120, qteTotal: 7416, prixUnitaireC: 3.04, montantLigne: 22529.81 },
  { nCommande: '6172', ordF: 43, codeFamille: 'F9013', codeArticle: 'F9013', article: 'CDL 96P', famille: 'CDL 96P', emballage: 'Pack', qteEmballage: 1, qteUnite: 3, uniteEmb: 6, qteTotal: 9, prixUnitaireC: 57.00, montantLigne: 513.00 },
  { nCommande: '6172', ordF: 44, codeFamille: 'F9039', codeArticle: 'F9039', article: 'CREMIO 96P', famille: 'CREMIO 96P', emballage: 'Pack', qteEmballage: 67, qteUnite: 5, uniteEmb: 6, qteTotal: 407, prixUnitaireC: 48.00, montantLigne: 19536.00 },
  { nCommande: '6172', ordF: 45, codeFamille: 'F9058', codeArticle: 'F9058', article: 'CREMIO CARRE 40P', famille: 'CREMIO CARRE 40P', emballage: 'Pack', qteEmballage: 1, qteUnite: 4, uniteEmb: 16, qteTotal: 20, prixUnitaireC: 32.00, montantLigne: 640.00 },
  { nCommande: '6172', ordF: 46, codeFamille: 'F9300', codeArticle: 'F9300', article: 'JEBLI', famille: 'JEBLI', emballage: 'Pack', qteEmballage: 110, qteUnite: 2, uniteEmb: 12, qteTotal: 1322, prixUnitaireC: 13.00, montantLigne: 17186.00 },
]

export const SEED_H15_FRIGO_6172_ENTETE: H15FrigoEntete = {
  nCommande: '6172',
  dateCommande: '04/11/2026',
  frigo: 'FRIGO',
  chauffeur: '',
  valider: true,
  lignes: SEED_H15_FRIGO_6172_DETAILS,
}

/**
 * Exécute la requête SQL MS Access [H15 FRIGO] :
 * Filtre les lignes pour lesquelles [PrixUnitaireC]*[QteTotal] <> 0 et trie par [T00 Familles].ordF
 */
export function executeH15FrigoQuery(
  rawEntete: H15FrigoEntete = SEED_H15_FRIGO_6172_ENTETE,
  mode: 'famille' | 'article' = 'famille'
): FrigoRecapSummary {
  const lignes = (rawEntete.lignes || [])
    .filter((l) => Math.abs(l.prixUnitaireC * l.qteTotal) > 0.0001)
    .sort((a, b) => {
      if (mode === 'famille') {
        return a.ordF - b.ordF
      }
      return a.codeArticle.localeCompare(b.codeArticle)
    })

  const totalMontant = Number(
    lignes.reduce((acc, cur) => acc + cur.montantLigne, 0).toFixed(2)
  )
  const totalQteUnites = lignes.reduce((acc, cur) => acc + cur.qteTotal, 0)
  const totalEmballages = lignes.reduce((acc, cur) => acc + cur.qteEmballage, 0)

  return {
    nCommande: rawEntete.nCommande,
    dateCommande: rawEntete.dateCommande,
    mode,
    lignes,
    totalMontant,
    totalQteUnites,
    totalEmballages,
  }
}

/**
 * Retourne [UniteEmballage] et le type d'emballage (Pack, C.PLF2, CASIER 24, C. A LAIT)
 * pour un article donné afin d'appliquer :
 * - STOCKACT_uniteF: Ent(Somme([STOCKACT])/[UniteEmballage])
 * - STOCKACT_qteF: Somme([STOCKACT])-([STOCKACT_uniteF]*[UniteEmballage])
 */
export function getUniteEmballageForArticle(
  codeArticle: string,
  designation: string = ''
): { uniteEmb: number; emballage: string } {
  const code = (codeArticle || '').trim().toUpperCase()
  const found = SEED_H15_FRIGO_6172_DETAILS.find(
    (d) => d.codeArticle.toUpperCase() === code
  )
  if (found) {
    return { uniteEmb: found.uniteEmb, emballage: found.emballage }
  }
  const upperDes = designation.toUpperCase()
  if (upperDes.includes('UHT') || upperDes.includes('PACK') || upperDes.includes('CROISSANCE')) {
    return { uniteEmb: 6, emballage: 'Pack' }
  }
  if (upperDes.includes('440G') || upperDes.includes('LBEN') || upperDes.includes('RAIBI')) {
    return { uniteEmb: 24, emballage: 'CASIER 24' }
  }
  if (upperDes.includes('DANINO') && upperDes.includes('40G')) {
    return { uniteEmb: 240, emballage: 'C.PLF2' }
  }
  if (upperDes.includes('DANETTE') || upperDes.includes('ACTIMEL')) {
    return { uniteEmb: 108, emballage: 'C.PLF2' }
  }
  if (upperDes.includes('ASSIL') || upperDes.includes('VELOUTE') || upperDes.includes('NATURE 110')) {
    return { uniteEmb: 96, emballage: 'C.PLF2' }
  }
  return { uniteEmb: 48, emballage: 'C.PLF2' }
}

