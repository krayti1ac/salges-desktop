import { safeLocalStorageSetItem } from '@/lib/safe-storage'
// ============================================================================
// MOTEUR MS ACCESS : TABLE [T01 Articles] & FORMULAIRE [F01 Articles]
// ============================================================================
// Requête SQL officielle MS Access (28 colonnes) :
// SELECT [T01 Articles].CodeArticle, [T01 Articles].Article, [T01 Articles].CodeFamille,
//        [T01 Articles].CodeEmballage, [T01 Articles].UniteEmballage, [T01 Articles].UniteVente,
//        [T01 Articles].PrixUnitaireG, [T01 Articles].PrixUnitaire, [T01 Articles].PrixUnitaireRendus,
//        [T01 Articles].PrixUnitaireRendusG, [T01 Articles].TauxTVA, [T01 Articles].CodeSusp,
//        [T01 Articles].PrixAchat, [T01 Articles].Codefournisseur, [T01 Articles].CodeCategorie,
//        [T01 Articles].PrixUnitaireSpecial, [T01 Articles].PrixUnitaireRendusSpecial,
//        [T01 Articles].ord, [T01 Articles].PrixAchatHT, [T01 Articles].Promo,
//        [T01 Articles].Unitepack, [T01 Articles].codebare, [T01 Articles].affichcmd,
//        [T01 Articles].PRest1, [T01 Articles].PRest2, [T01 Articles].TauxResT,
//        [T01 Articles].Naffichcmd, [T01 Articles].NbCaissePallette
// FROM [T01 Articles];
// ============================================================================

export interface T01ArticleRecord {
  CodeArticle: string;               // ex: 'C1601' (fond cyan #00ffff)
  Article: string;                   // ex: 'CREME FRAICHE CL 200G'
  CodeFamille: string;               // ex: 'CREME FRAICHE CL 200G' (lié à [T00 Familles])
  CodeEmballage: string;             // ex: 'Carton', 'CASIER 24', 'Casier Tetra', 'C.PLF2', 'Pack'
  UniteEmballage: number;            // ex: 12
  UniteVente: number;                // Unite Statistique (ex: 1, texte rouge gras)
  PrixUnitaire: number;              // Tarif secteur - Commande (ex: 11.7000 DH)
  PrixUnitaireRendus: number;        // Tarif secteur - Rendus (ex: 11.7000 DH)
  PrixUnitaireG: number;             // Tarif Grossiste - Commande (ex: 11.1735 DH)
  PrixUnitaireRendusG: number;       // Tarif Grossiste - Rendus (ex: 11.1735 DH)
  PrixUnitaireSpecial: number;       // Tarif normal - Commande (ex: 11.7000 DH)
  PrixUnitaireRendusSpecial: number; // Tarif normal - Rendus (ex: 11.7000 DH)
  TauxTVA: number;                   // ex: 0.00 (0,00%), 0.07 (7,00%), 0.20 (20,00%)
  CodeSusp: boolean;                 // Case à cocher Suspendu: (Oui/Non)
  PrixAchat: number;                 // Prix d'achat TTC (ex: 11.7000 DH, texte rouge)
  PrixAchatHT: number;               // Prix d'achat HT (ex: 11.7000 DH)
  Codefournisseur: string;           // ex: 'Centrale laitiére'
  CodeCategorie: string;             // ex: 'Fromage FDD'
  ord: number;                       // Ordre d'affichage (fond jaune #ffff99, ex: 86)
  Promo: boolean;                    // Case à cocher change: / Promo
  Unitepack: number;                 // vendu par unité: (ex: 1)
  codebare: string;                  // ex: '6111999990160' (texte rouge/orange)
  affichcmd: boolean;                // Case à cocher commande: (afficher dans F15 Commandes)
  PRest1: number;                    // %remise (ex: 0.095 pour 9,50%)
  PRest2: number;                    // %promo s achat (ex: 0.154 pour 15,40%)
  TauxResT: number;                  // Rist TTC. (ex: 2.9133 DH)
  Naffichcmd: boolean;               // Non affiché commande / change secondaire
  NbCaissePallette: number;          // Nombre de caisses par palette (ex: 60)
}

export interface T01PurchaseCalculation {
  montantRemise1: number;     // PrixAchatHT * PRest1 (ex: 11.7000 * 9.50% = 1.1115)
  montantPromoAchat2: number; // PrixAchatHT * PRest2 (ex: 11.7000 * 15.40% = 1.8018)
  ristHT: number;             // montantRemise1 + montantPromoAchat2 (ex: 2.9133)
  ristTTC: number;            // ristHT * (1 + TauxTVA) (ex: 2.9133 DH)
  pAchatNetHT: number;        // PrixAchatHT - ristHT (ex: 8.7867)
  pAchatNetTTC: number;       // PrixAchat - ristTTC (ex: 8.7867)
  ecartGrossistePct: number;  // (PrixUnitaireSpecial - PrixUnitaireG) / PrixUnitaireSpecial * 100 (ex: 4.50%)
  margeSecteurPct: number;    // (PrixUnitaire - pAchatNetTTC) / PrixUnitaire * 100
  margeGrossistePct: number;  // (PrixUnitaireG - pAchatNetTTC) / PrixUnitaireG * 100
}

/**
 * Calcule exactement les remises, ristournes et prix d'achat nets comme dans MS Access (F01 Articles)
 * Exemple vérifié sur C1601 CREME FRAICHE CL 200G :
 * - PrixAchatHT = 11,7000 DH | TauxTVA = 0,00% | PrixAchat TTC = 11,7000 DH
 * - %remise (PRest1) = 9,50% => 11,7000 * 0,095 = 1,1115
 * - %promo s achat (PRest2) = 15,40% => 11,7000 * 0,154 = 1,8018
 * - Rist HT = 1,1115 + 1,8018 = 2,9133
 * - Rist TTC. = 2,9133 DH
 * - PAchat Net HT = 11,7000 - 2,9133 = 8,7867
 * - PAchat Net = 11,7000 - 2,9133 = 8,7867
 */
export function calculateT01ArticleMetrics(rec: T01ArticleRecord): T01PurchaseCalculation {
  const ht = Number(rec.PrixAchatHT) || 0;
  const tva = Number(rec.TauxTVA) || 0;
  const ttc = Number(rec.PrixAchat) || Number((ht * (1 + tva)).toFixed(4));
  const p1 = Number(rec.PRest1) || 0;
  const p2 = Number(rec.PRest2) || 0;

  const montantRemise1 = Number((ht * p1).toFixed(4));
  const montantPromoAchat2 = Number((ht * p2).toFixed(4));
  const ristHT = Number((montantRemise1 + montantPromoAchat2).toFixed(4));
  const ristTTC = Number((ristHT * (1 + tva)).toFixed(4));
  const pAchatNetHT = Number((ht - ristHT).toFixed(4));
  const pAchatNetTTC = Number((ttc - ristTTC).toFixed(4));

  const tarifNormal = Number(rec.PrixUnitaireSpecial) || Number(rec.PrixUnitaire) || 0;
  const tarifGrossiste = Number(rec.PrixUnitaireG) || 0;
  const tarifSecteur = Number(rec.PrixUnitaire) || 0;
  const ecartGrossistePct =
    tarifNormal > 0 ? Number((((tarifNormal - tarifGrossiste) / tarifNormal) * 100).toFixed(2)) : 0;
  const margeSecteurPct =
    tarifSecteur > 0 && pAchatNetTTC > 0
      ? Number((((tarifSecteur - pAchatNetTTC) / tarifSecteur) * 100).toFixed(2))
      : 0;
  const margeGrossistePct =
    tarifGrossiste > 0 && pAchatNetTTC > 0
      ? Number((((tarifGrossiste - pAchatNetTTC) / tarifGrossiste) * 100).toFixed(2))
      : 0;

  return {
    montantRemise1,
    montantPromoAchat2,
    ristHT,
    ristTTC,
    pAchatNetHT,
    pAchatNetTTC,
    ecartGrossistePct,
    margeSecteurPct,
    margeGrossistePct,
  };
}

export const T01_CATEGORIES_OPTIONS = [
  'Fromage FDD',
  'Lait Frais',
  'Lait UHT',
  'Yaourt Frais',
  'Yaourt à Boire',
  'Dessert Lacté',
  'Beurre & Crème',
  'Jus & Boissons',
];

export const T01_FOURNISSEURS_OPTIONS = [
  'Centrale laitiére',
  'Danone Maroc',
  'Fromagerie des Doukkala (FDD)',
  'Bledina Maroc',
];

export const T01_PROMO_ACHAT_PRESETS = [
  0.0,
  0.02,
  0.035,
  0.05,
  0.075,
  0.10,
  0.125,
  0.154, // 15,40% exact de la capture C1601
  0.18,
  0.20,
];

function makeSeedT01(
  ord: number,
  CodeArticle: string,
  Article: string,
  CodeFamille: string,
  CodeCategorie: string,
  CodeEmballage: string,
  UniteEmballage: number,
  PrixUnitaire: number,
  TauxTVA: number = 0.0,
  PRest1: number = 0.095,
  PRest2: number = 0.0,
  affichcmd: boolean = true,
  CodeSusp: boolean = false,
  codebare: string = '6111242100015'
): T01ArticleRecord {
  const PrixUnitaireG = Number((PrixUnitaire * (1 - 0.045)).toFixed(4));
  const PrixAchat = PrixUnitaire;
  const PrixAchatHT = TauxTVA > 0 ? Number((PrixAchat / (1 + TauxTVA)).toFixed(4)) : PrixAchat;
  const ristHT = Number((PrixAchatHT * (PRest1 + PRest2)).toFixed(4));
  const ristTTC = Number((ristHT * (1 + TauxTVA)).toFixed(4));

  return {
    CodeArticle,
    Article,
    CodeFamille,
    CodeEmballage,
    UniteEmballage,
    UniteVente: 1,
    PrixUnitaire,
    PrixUnitaireRendus: PrixUnitaire,
    PrixUnitaireG,
    PrixUnitaireRendusG: PrixUnitaireG,
    PrixUnitaireSpecial: PrixUnitaire,
    PrixUnitaireRendusSpecial: PrixUnitaire,
    TauxTVA,
    CodeSusp,
    PrixAchat,
    PrixAchatHT,
    Codefournisseur: 'Centrale laitiére',
    CodeCategorie,
    ord,
    Promo: false,
    Unitepack: 1,
    codebare,
    affichcmd,
    PRest1,
    PRest2,
    TauxResT: ristTTC,
    Naffichcmd: !affichcmd,
    NbCaissePallette: 60,
  };
}

/**
 * Catalogue officiel [T01 Articles] incluant l'enregistrement exact C1601 de la capture MS Access
 * (CREME FRAICHE CL 200G, ord: 86, Carton, 12, 11,7000 DH, Grossiste 11,1735 DH, %remise 9,50%, %promo 15,40%, PAchat Net 8,7867)
 */
export const SEED_T01_ARTICLES: T01ArticleRecord[] = [
  makeSeedT01(1, 'C1031', 'LP SALIM ELO 47CL', 'LP SALIM ELO 47CL', 'Lait Frais', 'CASIER 24', 24, 3.70, 0.0, 0.08, 0.0, true, false, '6111242101031'),
  makeSeedT01(2, 'C1104', 'LAIT DEMI-ECREME 200ML', 'LAIT DEMI-ECREME 200ML', 'Lait UHT', 'Pack', 27, 2.00, 0.0, 0.08, 0.0, true, false, '6111242101104'),
  makeSeedT01(3, 'C1182', 'CENTRALE JIBI *24 VANILLE', 'CENTRALE JIBI *24', 'Lait UHT', 'Pack', 24, 3.55, 0.20, 0.095, 0.0, true, false, '6111242101182'),
  makeSeedT01(4, 'C1003', 'LAIT DE CROISSANCE 500ML', 'LAIT DE CROISSANCE 500ML', 'Lait UHT', 'Pack', 6, 8.36, 0.0, 0.095, 0.0, true, false, '6111242101003'),
  makeSeedT01(5, 'C1180', 'LAIT UHT ENTIER SALIM 1L', 'LAIT UHT ENTIER SALIM 1L', 'Lait UHT', 'Pack', 6, 9.67, 0.0, 0.08, 0.0, true, false, '6111242101180'),
  makeSeedT01(6, 'C1190', 'LAIT UHT ENTIER SALIM 1L SQUAR', 'LAIT UHT ENTIER SALIM 1L SQUAR', 'Lait UHT', 'Pack', 6, 9.67, 0.0, 0.08, 0.0, true, false, '6111242101190'),
  makeSeedT01(7, 'C1181', 'LAIT UHT ENTIER SALIM 1/2L', 'LAIT UHT ENTIER SALIM 1/2L', 'Lait UHT', 'Pack', 6, 5.33, 0.0, 0.08, 0.0, true, false, '6111242101181'),
  makeSeedT01(8, 'C1260', 'DANONE MAX FRUITS ROUGES 250G', 'DANONE MAX 250G', 'Yaourt Frais', 'C.PLF2', 42, 4.34, 0.20, 0.095, 0.0, true, false, '6111242101260'),
  makeSeedT01(9, 'C1286', 'DANONE MAX Péche 440G', 'DANONE MAX  440G', 'Yaourt Frais', 'CASIER 24', 24, 5.20, 0.20, 0.095, 0.0, true, false, '6111242101286'),
  makeSeedT01(10, 'C1229', 'DANUP BUBBLES BLUBERRRY VANILLE', 'DANUP BUBBLES 240G', 'Yaourt à Boire', 'C.PLF2', 40, 6.94, 0.20, 0.095, 0.0, true, false, '6111242101229'),
  makeSeedT01(11, 'C1222', 'DANONE A BOIRE VANILLE 170G', 'DANONE A BOIRE 170G', 'Yaourt à Boire', 'C.PLF2', 48, 3.49, 0.20, 0.095, 0.0, true, false, '6111242101222'),
  makeSeedT01(12, 'C1240', "P'TIT DANUP FRAISE 130G", "P'TIT DANUP 130G", 'Yaourt à Boire', 'C.PLF2', 48, 2.64, 0.20, 0.095, 0.0, true, false, '6111242101240'),
  makeSeedT01(13, 'C1360', 'DANAO PECHE ABRICOT 240ML /C24', 'DANAO 240ML /C24', 'Jus & Boissons', 'C.PLF2', 42, 3.49, 0.20, 0.095, 0.0, true, false, '6111242101360'),
  makeSeedT01(14, 'C1245', 'DANONE SACHET FRAISE 200G', 'DANONE SACHET 200G', 'Yaourt Frais', 'C. A LAIT', 52, 2.20, 0.20, 0.095, 0.0, true, false, '6111242101245'),
  makeSeedT01(15, 'C1460', 'DANONE ASSIRI FRAISE 440G', 'DANONE ASSIRI 440G', 'Yaourt à Boire', 'CASIER 24', 24, 5.20, 0.20, 0.095, 0.0, true, false, '6111242101460'),
  makeSeedT01(16, 'C8010', 'SALIM RAIBI A BOIRE VANILLE 440G', 'SALIM RAIBI A BOIRE 440G', 'Yaourt à Boire', 'CASIER 24', 24, 5.30, 0.20, 0.095, 0.0, true, false, '6111242108010'),
  makeSeedT01(17, 'C2001', 'JAMILA GRENADINE', 'JAMILA GRENADINE 165G', 'Yaourt à Boire', 'C.PLF2', 72, 2.20, 0.20, 0.095, 0.0, true, false, '6111242102001'),
  makeSeedT01(18, 'C2040', 'JAMILA ELOPAK 440G', 'JAMILA ELOPAK 440G', 'Yaourt à Boire', 'CASIER 24', 24, 5.20, 0.20, 0.095, 0.0, true, false, '6111242102040'),
  makeSeedT01(19, 'C2041', 'JAMILA CUP 220G', 'JAMILA CUP 220G', 'Yaourt Frais', 'C.PLF2', 40, 4.34, 0.20, 0.095, 0.0, true, false, '6111242102041'),
  makeSeedT01(20, 'C3400', 'DANONE ASSIL BANANE 110G', 'DANONE ASSIL 110G', 'Yaourt Frais', 'C.PLF2', 96, 2.20, 0.20, 0.095, 0.0, true, false, '6111242103400'),
  makeSeedT01(21, 'C3420', 'DANONE VELOUTE NATURE 110G', 'DANONE VELOUTE NATURE 110G', 'Yaourt Frais', 'C.PLF2', 96, 2.20, 0.20, 0.095, 0.0, true, false, '6111242103420'),
  makeSeedT01(22, 'C3410', 'DANONE VELOUTE FRAISE 110G', 'DANONE VELOUTE FRUITS 110G', 'Yaourt Frais', 'C.PLF2', 96, 2.20, 0.20, 0.095, 0.0, true, false, '6111242103410'),
  makeSeedT01(23, 'C3490', 'DANONE 000% CERISE', 'DANONE 000% 110G', 'Yaourt Frais', 'C.PLF2', 96, 2.60, 0.20, 0.095, 0.0, true, false, '6111242103490'),
  makeSeedT01(24, 'C1470', 'DANONE 000% POMME-KIWI', 'DANONE 000% A BOIRE 240G', 'Yaourt à Boire', 'C.PLF2', 42, 5.16, 0.20, 0.095, 0.0, true, false, '6111242101470'),
  makeSeedT01(25, 'C3100', 'MOUFID VIT VANILLE 50G', 'MOUFID VIT 50G', 'Yaourt Frais', 'C.PLF2', 144, 0.90, 0.20, 0.095, 0.0, true, false, '6111242103100'),
  makeSeedT01(26, 'C3330', 'ACTIVIA BRASSE CEREALE 110G', 'ACTIVIA BRASSE CEREALE 110G', 'Yaourt Frais', 'C.PLF2', 96, 2.60, 0.20, 0.095, 0.0, true, false, '6111242103330'),
  makeSeedT01(27, 'C3370', 'ACTIVIA SELECTI ANANAS PASSION', 'ACTIVIA SELECTI 110G', 'Yaourt Frais', 'C.PLF2', 120, 2.60, 0.20, 0.095, 0.0, true, false, '6111242103370'),
  makeSeedT01(28, 'C3360', 'ACTIVIA A BOIRE 240G NATU SUCR', 'ACTIVIA A BOIRE 240G', 'Yaourt à Boire', 'C.PLF2', 42, 5.16, 0.20, 0.095, 0.0, true, false, '6111242103360'),
  makeSeedT01(29, 'C3375', 'FRUIT DE MON PAYS FRAISE', 'FRUIT DE MON PAYS 110G', 'Yaourt Frais', 'C.PLF2', 60, 4.30, 0.20, 0.095, 0.0, true, false, '6111242103375'),
  makeSeedT01(30, 'C5001', 'BEURRE CL 2,5 Kg', 'BEURRE CL 2,5 Kg', 'Beurre & Crème', 'Carton', 4, 200.00, 0.07, 0.095, 0.0, true, false, '6111242105001'),
  makeSeedT01(31, 'C6500', 'DANETTE CREME CHOCOLAT 80G', 'DANETTE CREME CHOCOLAT 80G', 'Dessert Lacté', 'C.PLF2', 96, 2.20, 0.20, 0.095, 0.0, true, false, '6111242106500'),
  makeSeedT01(32, 'C7070', 'DANINO FRAISE 80 G', 'DANINO FRAISE 80G', 'Fromage FDD', 'C.PLF2', 108, 3.04, 0.20, 0.095, 0.0, true, false, '6111242107070'),
  makeSeedT01(33, 'F9010', 'CDL 96P', 'CDL / CREMIO FROMAGE FONDU', 'Fromage FDD', 'Carton', 12, 57.00, 0.20, 0.095, 0.0, true, false, '6111242109010'),
  makeSeedT01(34, 'F9220', 'JEBLI', 'JEBLI FROMAGE FRAIS', 'Fromage FDD', 'D40 HAUT', 12, 13.00, 0.20, 0.095, 0.0, true, false, '6111242109220'),
  // Fiche exacte de la capture MS Access (media_1794044679079_fc6d0470.png) :
  {
    CodeArticle: 'C1601',
    Article: 'CREME FRAICHE CL 200G',
    CodeFamille: 'CREME FRAICHE CL 200G',
    CodeEmballage: 'Carton',
    UniteEmballage: 12,
    UniteVente: 1,
    PrixUnitaire: 11.7000,
    PrixUnitaireRendus: 11.7000,
    PrixUnitaireG: 11.1735,
    PrixUnitaireRendusG: 11.1735,
    PrixUnitaireSpecial: 11.7000,
    PrixUnitaireRendusSpecial: 11.7000,
    TauxTVA: 0.0,
    CodeSusp: true, // Suspendu coché dans la capture
    PrixAchat: 11.7000,
    PrixAchatHT: 11.7000,
    Codefournisseur: 'Centrale laitiére',
    CodeCategorie: 'Fromage FDD',
    ord: 86,
    Promo: false,
    Unitepack: 1,
    codebare: '6111999990160',
    affichcmd: false,
    PRest1: 0.095, // 9,50% => 1,1115
    PRest2: 0.154, // 15,40% => 1,8018
    TauxResT: 2.9133, // Rist TTC. = 2,9133 DH
    Naffichcmd: false,
    NbCaissePallette: 60,
  },
];

export const STORAGE_KEY_T01_ARTICLES = 'salges_t01_articles_v1';

export function loadSavedT01OverridesFromStorage(): T01ArticleRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_T01_ARTICLES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export function loadT01ArticlesFromStorage(): T01ArticleRecord[] {
  const saved = loadSavedT01OverridesFromStorage();
  return saved.length > 0 ? saved : SEED_T01_ARTICLES;
}

export function saveT01ArticlesToStorage(
  records: T01ArticleRecord[],
  changedRecord?: T01ArticleRecord
): void {
  if (typeof window === 'undefined') return;
  try {
    safeLocalStorageSetItem(STORAGE_KEY_T01_ARTICLES, JSON.stringify(records));
    window.dispatchEvent(new CustomEvent('salges_articles_updated', { detail: records }));
    window.dispatchEvent(new Event('storage'));
    const toSync = changedRecord ? [changedRecord] : records;
    void fetch('/api/sync-articles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ articles: toSync }),
    }).catch(() => {});
  } catch {
    // ignore
  }
}

export function formatDH4(val: number): string {
  return `${(Number(val) || 0).toFixed(4).replace('.', ',')} DH`;
}

export function formatNum4(val: number): string {
  return (Number(val) || 0).toFixed(4).replace('.', ',');
}

export function formatPct2(val: number): string {
  const pct = Math.abs(val) <= 1 ? (Number(val) || 0) * 100 : Number(val) || 0;
  return `${pct.toFixed(2).replace('.', ',')}%`;
}

