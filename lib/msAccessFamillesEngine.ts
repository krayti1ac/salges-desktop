import { safeLocalStorageSetItem } from '@/lib/safe-storage'
// ============================================================================
// MOTEUR MS ACCESS : TABLE [T00 Familles] & FORMULAIRE [F00 Famille]
// ============================================================================
// Requête SQL officielle MS Access :
// SELECT [T00 Familles].CodeFamille, [T00 Familles].Famille, [T00 Familles].CodeEmballage,
//        [T00 Familles].PrixUnitaire, [T00 Familles].HTTTC, [T00 Familles].TauxTVA,
//        [T00 Familles].TauxComis, [T00 Familles].Prevision01, [T00 Familles].Prevision02,
//        [T00 Familles].Prevision03, [T00 Familles].Prevision04, [T00 Familles].Prevision05,
//        [T00 Familles].Prevision06, [T00 Familles].Prevision07, [T00 Familles].Prevision08,
//        [T00 Familles].Prevision09, [T00 Familles].Prevision10, [T00 Familles].Prevision11,
//        [T00 Familles].Prevision12, [T00 Familles].UNITé_embalaga, [T00 Familles].ordF,
//        [T00 Familles].CodeSusp
// FROM [T00 Familles];
// ============================================================================

export interface T00FamilleRecord {
  CodeFamille: string;
  Famille: string;
  CodeEmballage: string;
  PrixUnitaire: number;
  HTTTC: 'TTC' | 'HT';
  TauxTVA: number;        // ex: 0.20 pour 20,00% (ou 0.07 / 0.00)
  TauxComis: number;      // ex: 0.017000 (affiché avec 6 décimales)
  Prevision01: number;
  Prevision02: number;
  Prevision03: number;
  Prevision04: number;
  Prevision05: number;
  Prevision06: number;
  Prevision07: number;
  Prevision08: number;
  Prevision09: number;
  Prevision10: number;
  Prevision11: number;
  Prevision12: number;
  UNITé_embalaga: number; // Nombre d'unités par emballage (ex: 24, 42, 48, 96...)
  ordF: number;           // Ordre d'affichage de la famille (ex: 1..48)
  CodeSusp: boolean;      // Case à cocher Susp (Suspendu: Oui/Non)
}

export const T00_EMBALLAGE_OPTIONS: { code: string; uniteDefault: number }[] = [
  { code: 'Casier Tetra', uniteDefault: 24 },
  { code: 'CASIER 24', uniteDefault: 24 },
  { code: 'D40 HAUT', uniteDefault: 40 },
  { code: 'C.PLF2', uniteDefault: 96 },
  { code: 'C.PLF', uniteDefault: 96 },
  { code: 'C. A LAIT', uniteDefault: 52 },
  { code: 'Pack', uniteDefault: 6 },
  { code: 'Carton', uniteDefault: 4 },
  { code: 'PALETTE EN BOIS', uniteDefault: 1 },
];

function createSeedFamille(
  ordF: number,
  CodeFamille: string,
  Famille: string,
  CodeEmballage: string,
  PrixUnitaire: number,
  UNITé_embalaga: number,
  TauxTVA: number = 0.20,
  TauxComis: number = 0.017,
  CodeSusp: boolean = false,
  HTTTC: 'TTC' | 'HT' = 'TTC'
): T00FamilleRecord {
  return {
    CodeFamille,
    Famille,
    CodeEmballage,
    PrixUnitaire,
    HTTTC,
    TauxTVA,
    TauxComis,
    Prevision01: 0,
    Prevision02: 0,
    Prevision03: 0,
    Prevision04: 0,
    Prevision05: 0,
    Prevision06: 0,
    Prevision07: 0,
    Prevision08: 0,
    Prevision09: 0,
    Prevision10: 0,
    Prevision11: 0,
    Prevision12: 0,
    UNITé_embalaga,
    ordF,
    CodeSusp,
  };
}

/**
 * Les 48 fiches authentiques de la table [T00 Familles] (Dépositaire Danone Nador)
 * incluant la fiche exacte C1286 = DANONE MAX 440G (ordF = 48, Casier Tetra, 5,20 DH, TauxComis = 0,017000, TTC, 20,00%)
 */
export const SEED_T00_FAMILLES: T00FamilleRecord[] = [
  createSeedFamille(1, 'C1031', 'LP SALIM ELO 47CL', 'CASIER 24', 3.70, 24, 0.00, 0.012),
  createSeedFamille(2, 'C1104', 'LAIT DEMI-ECREME 200ML', 'Pack', 54.00, 27, 0.00, 0.012),
  createSeedFamille(3, 'C1182', 'CENTRALE JIBI *24', 'Pack', 3.55, 24, 0.20, 0.015),
  createSeedFamille(4, 'C1003', 'LAIT DE CROISSANCE 500ML', 'Pack', 8.36, 6, 0.00, 0.015),
  createSeedFamille(5, 'C1180', 'LAIT UHT ENTIER SALIM 1L', 'Pack', 9.67, 6, 0.00, 0.012),
  createSeedFamille(6, 'C1190', 'LAIT UHT ENTIER SALIM 1L SQUAR', 'Pack', 9.67, 6, 0.00, 0.012),
  createSeedFamille(7, 'C1181', 'LAIT UHT ENTIER SALIM 1/2L', 'Pack', 5.33, 6, 0.00, 0.012),
  createSeedFamille(8, 'C1260', 'DANONE MAX 250G', 'C.PLF2', 4.34, 42, 0.20, 0.017),
  createSeedFamille(9, 'C1220', 'DANUP BUBBLES 240G', 'C.PLF2', 6.94, 40, 0.20, 0.017),
  createSeedFamille(10, 'C1222', 'DANONE A BOIRE 170G', 'C.PLF2', 3.49, 48, 0.20, 0.017),
  createSeedFamille(11, 'C1240', "P'TIT DANUP 130G", 'C.PLF2', 2.64, 48, 0.20, 0.017),
  createSeedFamille(12, 'C1280', 'ACTIMEL PROTECT 100G', 'C.PLF2', 2.60, 42, 0.20, 0.017),
  createSeedFamille(13, 'C1360', 'DANAO 240ML /C24', 'C.PLF2', 3.49, 42, 0.20, 0.017),
  createSeedFamille(14, 'C1245', 'DANONE SACHET 200G', 'C. A LAIT', 2.20, 52, 0.20, 0.017),
  createSeedFamille(15, 'C1460', 'DANONE ASSIRI 440G', 'CASIER 24', 5.20, 24, 0.20, 0.017),
  createSeedFamille(16, 'C8010', 'SALIM RAIBI A BOIRE 440G', 'CASIER 24', 5.30, 24, 0.20, 0.017),
  createSeedFamille(17, 'C2001', 'JAMILA GRENADINE 165G', 'C.PLF2', 2.20, 72, 0.20, 0.017),
  createSeedFamille(18, 'C2040', 'JAMILA ELOPAK 440G', 'CASIER 24', 5.20, 24, 0.20, 0.017),
  createSeedFamille(19, 'C2041', 'JAMILA CUP 220G', 'C.PLF2', 4.34, 40, 0.20, 0.017),
  createSeedFamille(20, 'C2042', 'JAMILA MINI 75G', 'C.PLF2', 1.30, 96, 0.20, 0.017),
  createSeedFamille(21, 'C3400', 'DANONE ASSIL 110G', 'C.PLF2', 2.20, 96, 0.20, 0.017),
  createSeedFamille(22, 'C3420', 'DANONE VELOUTE NATURE 110G', 'C.PLF2', 2.20, 96, 0.20, 0.017),
  createSeedFamille(23, 'C3410', 'DANONE VELOUTE FRUITS 110G', 'C.PLF2', 2.20, 96, 0.20, 0.017),
  createSeedFamille(24, 'C3490', 'DANONE 000% 110G', 'C.PLF2', 2.60, 96, 0.20, 0.017),
  createSeedFamille(25, 'C1470', 'DANONE 000% A BOIRE 240G', 'C.PLF2', 5.16, 42, 0.20, 0.017),
  createSeedFamille(26, 'C3100', 'MOUFID VIT 50G', 'C.PLF2', 0.90, 144, 0.20, 0.017),
  createSeedFamille(27, 'C3330', 'ACTIVIA BRASSE CEREALE 110G', 'C.PLF2', 2.60, 96, 0.20, 0.017),
  createSeedFamille(28, 'C3370', 'ACTIVIA SELECTI 110G', 'C.PLF2', 2.60, 120, 0.20, 0.017),
  createSeedFamille(29, 'C3360', 'ACTIVIA A BOIRE 240G', 'C.PLF2', 5.16, 42, 0.20, 0.017),
  createSeedFamille(30, 'C3375', 'FRUIT DE MON PAYS 110G', 'C.PLF2', 4.30, 60, 0.20, 0.017),
  createSeedFamille(31, 'C5001', 'BEURRE CL 2,5 Kg', 'Carton', 200.00, 4, 0.07, 0.010),
  createSeedFamille(32, 'C5010', 'BEURRE CL 1 Kg', 'Carton', 82.00, 8, 0.07, 0.010),
  createSeedFamille(33, 'C6500', 'DANETTE CREME CHOCOLAT 80G', 'C.PLF2', 2.20, 96, 0.20, 0.017),
  createSeedFamille(34, 'C6520', 'DANETTE FLAN N,CARAMEL 80G', 'C.PLF2', 2.20, 96, 0.20, 0.017),
  createSeedFamille(35, 'C6530', 'DANETTE CREME DESSERT 80G', 'C.PLF2', 2.20, 96, 0.20, 0.017),
  createSeedFamille(36, 'C6535', 'DANETTE FLAN MHALABYA 80G', 'C.PLF2', 2.20, 96, 0.20, 0.017),
  createSeedFamille(37, 'C6560', 'DANETTE PANACOTTA 80G', 'C.PLF2', 2.20, 96, 0.20, 0.017),
  createSeedFamille(38, 'C6540', 'DANETTE TIRAMISU 80G', 'C.PLF2', 2.20, 96, 0.20, 0.017),
  createSeedFamille(39, 'C7030', 'DANINO NATURE SUCRE 40G', 'C.PLF2', 1.33, 240, 0.20, 0.017),
  createSeedFamille(40, 'C7035', 'DANINO FRAISE 40G', 'C.PLF2', 1.33, 240, 0.20, 0.017),
  createSeedFamille(41, 'C7070', 'DANINO FRAISE 80G', 'C.PLF2', 3.04, 108, 0.20, 0.017),
  createSeedFamille(42, 'C7075', 'DANINO A BOIRE 130G', 'C.PLF2', 2.60, 64, 0.20, 0.017),
  createSeedFamille(43, 'C8015', 'SALIM LBEN ELO 47CL', 'CASIER 24', 4.50, 24, 0.00, 0.015),
  createSeedFamille(44, 'C8018', 'SALIM LBEN SACHET 440G', 'CASIER 24', 3.50, 24, 0.00, 0.015),
  createSeedFamille(45, 'C3440', 'FROMAGE FRAIS GERVAIS 80G', 'C.PLF2', 3.04, 108, 0.20, 0.017),
  createSeedFamille(46, 'F9010', 'CDL / CREMIO FROMAGE FONDU', 'Carton', 57.00, 12, 0.20, 0.015),
  createSeedFamille(47, 'F9220', 'JEBLI FROMAGE FRAIS', 'D40 HAUT', 13.00, 12, 0.20, 0.015),
  // Fiche n°48 exacte de la capture MS Access :
  createSeedFamille(48, 'C1286', 'DANONE MAX  440G', 'Casier Tetra', 5.20, 24, 0.20, 0.017, false, 'TTC'),
];

export const STORAGE_KEY_T00_FAMILLES = 'salges_t00_familles_v1';

export function loadSavedT00OverridesFromStorage(): T00FamilleRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_T00_FAMILLES);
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

export function loadT00FamillesFromStorage(): T00FamilleRecord[] {
  const saved = loadSavedT00OverridesFromStorage();
  return saved.length > 0 ? saved : SEED_T00_FAMILLES;
}

export function saveT00FamillesToStorage(records: T00FamilleRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    safeLocalStorageSetItem(STORAGE_KEY_T00_FAMILLES, JSON.stringify(records));
    const famNames = Array.from(
      new Set(
        records
          .filter((r) => !r.CodeSusp && r.Famille && r.Famille.trim() !== '#')
          .map((r) => r.Famille.trim())
      )
    );
    if (famNames.length > 0) {
      safeLocalStorageSetItem('salges_familles', JSON.stringify(famNames));
    }
    window.dispatchEvent(new CustomEvent('salges_familles_updated', { detail: records }));
    window.dispatchEvent(new Event('storage'));
    void fetch('/api/sync-articles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ famillesT00: records, families: famNames }),
    }).catch(() => {});
  } catch {
    // ignore
  }
}

export function formatPrixUnitaireAccess(val: number): string {
  return `${(Number(val) || 0).toFixed(2).replace('.', ',')} DH`;
}

export function formatTauxComisAccess(val: number): string {
  return (Number(val) || 0).toFixed(6).replace('.', ',');
}

export function formatTauxTVAAccess(val: number): string {
  const pct = (Number(val) || 0) <= 1 ? (Number(val) || 0) * 100 : Number(val) || 0;
  return `${pct.toFixed(2).replace('.', ',')}%`;
}

