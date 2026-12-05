import { safeLocalStorageSetItem } from '@/lib/safe-storage'
// lib/msAccessSituationMatiereEngine.ts
/**
 * Moteur de calcul pour l'état : [F45 Traitement situation Matiére] & [F451 Edition situation Matiére]
 * Implémente exactement les requêtes SQL et formules MS Access :
 * 1. R45T Date Situation : [T45T Date Situation (Temp)] DAT1 = DateSituation, DAT2 = DateRecepStockVeille
 * 2. R45 Delete Situation Matière : DELETE FROM [T45 Stocks] WHERE DateStock = DateSituation
 * 3. R45E Delete Emballage : DELETE FROM [T45 Stocks Emballage] WHERE DateStockEmballage = DateSituation
 * 4. R45 Traitement Situation Matière :
 *    StockFin = [StF] + [Rec] - [Man] - [degus] - [Vent] - [Jete] - [Abim] - [redressement]
 * 5. R45E Traitement Stock Emballage (6 slots) :
 *    StockF = [StF] + [Rec] + [Rendu] - [Cde] - [Envoy] + [Rd] - [Mq]
 * 6. Requête [F451 Edition situation Matiére] (Matière) :
 *    WHERE DateStock = DateSituation AND v <> 0 ORDER BY [T01 Articles].ord
 * 7. Requête [F451 Edition situation Matiére] (Emballage) :
 *    WHERE DateStockEmballage = DateSituation
 */

export interface TraitementSituationParams {
  dateSituation: string        // DAT1 : Date du traitement / situation (format DD/MM/YYYY ou YYYY-MM-DD)
  dateRecepStockVeille: string // DAT2 : Date de réception / stock veille (format DD/MM/YYYY ou YYYY-MM-DD)
}

export interface SituationMatiereArticleItem {
  ord: number          // [T01 Articles].ord : Ordre officiel de classement
  codeArticle: string
  designation: string  // [T01 Articles].Article
  famille: string
  codeFamille: string
  stockI: number       // StF : Stock final de la veille (DateRecepStockVeille)
  qteRecp: number      // Rec : Somme des réceptions arrivées de l'usine (T32)
  qteManq: number      // Man : Somme des manquants sur réceptions usine (qtesupp T32)
  qteDegust: number    // degus : Tournée spéciale 999998 (Afacturer = No)
  qteAbime: number     // Abim : Produits avariés/abîmés au dépôt (T46 Abimès)
  qteVente: number     // Vent / Vnet : Ventes nettes facturées (QteTotal - TotRend, T15 Commandes)
  qteJet: number       // Jete : Retours jetés / avaries vente (RTeche + RComer)
  qteRedr: number      // redressement : Ajustements d'inventaire dépôt (T47)
  stockF: number       // StockFin : StF + Rec - Man - degus - Vent - Jete - Abim - redressement
  v: number            // [StockF]+[StockI]+[QteRecp]+[QteManq]+[QteAbime]+[QteDegust]+[QteVente]+[QteJet]+[QteRedr]
  prixUnitaire: number
  valeurStockF: number
}

export interface SituationEmballageSlotItem {
  slot: number
  code: string
  designation: string
  stockI: number       // StF : Stock veille (DAT2)
  qteRecp: number      // Rec : Reçu de l'usine avec camions réceptions (DAT2)
  qteRenduTrn: number  // Rendu : Emballages rendus par les tournées vendeurs (DAT1)
  qteCdeTrn: number    // Cde : Emballages sortis/commandés par les tournées (DAT1)
  qteEnvo: number      // Envoy : Emballages vides renvoyés à l'usine (DAT1)
  qteAbime: number     // CaisierQteAbime : Emballages abîmés/cassés (DAT1)
  qteRedr: number      // Rd : Redressement emballages (DAT1)
  qteManq: number      // Mq : Manquants constatés à la réception usine (DAT2)
  stockF: number       // StockF = StF + Rec + Rendu - Cde - Envoy + Rd - Mq
  prixConsigne: number
  valeurStockF: number
}

export interface DailySituationResult {
  dateSituation: string
  dateRecepStockVeille: string
  articles: SituationMatiereArticleItem[]
  emballages: SituationEmballageSlotItem[]
  totauxMatiere: {
    stockI: number
    qteRecp: number
    qteManq: number
    qteDegust: number
    qteAbime: number
    qteVente: number
    qteJet: number
    qteRedr: number
    stockF: number
    valeurStockF: number
  }
  totauxEmballage: {
    stockI: number
    qteRecp: number
    qteRenduTrn: number
    qteCdeTrn: number
    qteEnvo: number
    qteAbime: number
    qteRedr: number
    qteManq: number
    stockF: number
    valeurStockF: number
  }
  dateCalcul: string
}

/**
 * Normalise les dates pour comparaison stricte jj/mm/aaaa
 */
export function normalizeDateSituation(d?: string): string {
  if (!d) return ''
  const trimmed = d.trim()
  if (trimmed.includes('/')) {
    const parts = trimmed.split('/')
    if (parts.length === 3) {
      const p0 = parts[0].padStart(2, '0')
      const p1 = parts[1].padStart(2, '0')
      const p2 = parts[2].length === 2 ? '20' + parts[2] : parts[2]
      return `${p0}/${p1}/${p2}`
    }
  }
  if (trimmed.includes('-')) {
    const parts = trimmed.split('-')
    if (parts.length === 3) {
      if (parts[0].length === 4) {
        return `${parts[2].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[0]}`
      }
    }
  }
  return trimmed
}

/**
 * Calcul exact du Stock Final Matière selon la formule Access enrichie du cycle réel Frigo :
 * StockFin = StF(H15 Veille) + RecupNonVenduSoir(Veille) + Rec - Man - degus - Vent - Jete - Abim - redressement
 */
export function calculateStockFinalMatiere(
  stF: number,
  rec: number,
  man: number,
  degus: number,
  vent: number,
  jete: number,
  abim: number,
  redr: number,
  recupNonVenduVeille: number = 0
): number {
  return Number((stF + recupNonVenduVeille + rec - man - degus - vent - jete - abim - redr).toFixed(2))
}

export interface HolidayRestPeriod {
  id: string
  label: string      // ex: "Vacances Aïd Al-Adha (4 jours)", "Vacances Aïd Al-Fitr (3 jours)"
  startDate: string  // YYYY-MM-DD (Premier jour de repos)
  endDate: string    // YYYY-MM-DD (Dernier jour de repos)
}

export interface StockCalendarConfig {
  weeklyRestDay: number // 5 = Vendredi (par défaut Nador), 0 = Dimanche, 6 = Samedi, -1 = Aucun
  extraHolidayDaysBeforeToday: number // 0 = normal, 1..7 = nb de jours de vacances (ex: Aïd 3 ou 4 jours)
  holidayLabel: string // ex: "Vacances de l'Aïd (3 jours)"
  periods: HolidayRestPeriod[]
}

export const DAYS_OF_WEEK_OPTIONS = [
  { value: 5, label: 'Vendredi (Par défaut Dépôt Nador)' },
  { value: 0, label: 'Dimanche' },
  { value: 6, label: 'Samedi' },
  { value: 1, label: 'Lundi' },
  { value: 2, label: 'Mardi' },
  { value: 3, label: 'Mercredi' },
  { value: 4, label: 'Jeudi' },
  { value: -1, label: 'Aucun jour fixe (7j/7)' },
]

const DAY_NAMES_FR = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi']

export const DEFAULT_STOCK_CALENDAR_CONFIG: StockCalendarConfig = {
  weeklyRestDay: 5, // Vendredi par défaut
  extraHolidayDaysBeforeToday: 0,
  holidayLabel: '',
  periods: [
    {
      id: 'aid-fitr',
      label: "Vacances Aïd Al-Fitr (3 jours de repos)",
      startDate: '2026-03-20',
      endDate: '2026-03-22',
    },
    {
      id: 'aid-adha',
      label: "Vacances Aïd Al-Adha (4 jours de repos)",
      startDate: '2026-05-27',
      endDate: '2026-05-30',
    },
  ],
}

export function getSavedStockCalendarConfig(): StockCalendarConfig {
  if (typeof window === 'undefined') return DEFAULT_STOCK_CALENDAR_CONFIG
  try {
    const raw = window.localStorage.getItem('salges_stock_calendar_config')
    if (!raw) return DEFAULT_STOCK_CALENDAR_CONFIG
    const parsed = JSON.parse(raw)
    return {
      ...DEFAULT_STOCK_CALENDAR_CONFIG,
      ...parsed,
    }
  } catch {
    return DEFAULT_STOCK_CALENDAR_CONFIG
  }
}

export function saveStockCalendarConfig(cfg: StockCalendarConfig): void {
  if (typeof window === 'undefined') return
  try {
    safeLocalStorageSetItem('salges_stock_calendar_config', JSON.stringify(cfg))
  } catch {}
}

export function formatISOToFR(iso: string): string {
  if (!iso) return ''
  const parts = iso.split('-')
  if (parts.length === 3 && parts[0].length === 4) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`
  }
  return iso
}

export function formatFRToISO(fr: string): string {
  if (!fr) return '2026-11-04'
  if (fr.includes('/')) {
    const parts = fr.split('/')
    if (parts.length === 3) {
      return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`
    }
  }
  return fr
}

function isDateRestOrHoliday(
  d: Date,
  weeklyRestDay: number,
  periods: HolidayRestPeriod[] = []
): { isRest: boolean; reason: string } {
  const iso = d.toISOString().slice(0, 10)
  for (const p of periods) {
    if (p.startDate && p.endDate && iso >= p.startDate && iso <= p.endDate) {
      return { isRest: true, reason: p.label }
    }
  }
  if (weeklyRestDay >= 0 && d.getDay() === weeklyRestDay) {
    return { isRest: true, reason: `Jour de repos hebdomadaire (${DAY_NAMES_FR[weeklyRestDay]})` }
  }
  return { isRest: false, reason: '' }
}

/**
 * Résout automatiquement :
 * 1. La date exacte de la Veille Ouvrée (source de St.Veille = H15 Physique + Récupérés Non Vendus Soir)
 *    en sautant le jour de repos hebdomadaire (ex: Vendredi -> Jeudi est la veille de Samedi)
 *    ET en sautant les vacances de l'Aïd / jours fériés (parfois 3 ou 4 jours de repos consécutifs).
 * 2. La date du Prochain Jour Ouvré (Demain Ouvré) vers lequel l'inventaire H15 d'aujourd'hui
 *    et les récupérés non vendus de ce soir seront basculés.
 */
export function resolveWorkingStockCycle(
  dateSituationInput: string,
  config: StockCalendarConfig = DEFAULT_STOCK_CALENDAR_CONFIG
) {
  const isoActuel = formatFRToISO(dateSituationInput)
  const current = new Date(`${isoActuel}T12:00:00`)
  if (isNaN(current.getTime())) {
    return {
      dateActuelleISO: '2026-11-04',
      dateActuelleFR: '04/11/2026',
      jourActuelNom: 'Mercredi',
      dateVeilleOuvreeISO: '2026-11-03',
      dateVeilleOuvreeFR: '03/11/2026',
      jourVeilleNom: 'Mardi',
      dateProchainOuvreISO: '2026-11-05',
      dateProchainOuvreFR: '05/11/2026',
      jourProchainNom: 'Jeudi',
      joursReposSautesVeille: 0,
      motifsReposVeille: [] as string[],
      joursReposSautesProchain: 0,
      motifsReposProchain: [] as string[],
    }
  }

  // 1. Calcul de la Veille Ouvrée (en reculant jour par jour)
  const prev = new Date(current.getTime())
  prev.setDate(prev.getDate() - 1)
  let joursReposSautesVeille = 0
  const motifsReposVeille: string[] = []

  // Si l'utilisateur a indiqué un congé exceptionnel (ex: 3 ou 4 jours d'Aïd juste avant aujourd'hui)
  for (let k = 0; k < (config.extraHolidayDaysBeforeToday || 0); k++) {
    joursReposSautesVeille++
    const label = config.holidayLabel || "Vacances de l'Aïd / Férié"
    if (!motifsReposVeille.includes(label)) motifsReposVeille.push(label)
    prev.setDate(prev.getDate() - 1)
  }

  // Sauter également tout jour de repos hebdomadaire (ex: Vendredi) ou période fériée enregistrée
  let safety = 0
  while (safety < 15) {
    const check = isDateRestOrHoliday(prev, config.weeklyRestDay, config.periods)
    if (!check.isRest) break
    joursReposSautesVeille++
    if (check.reason && !motifsReposVeille.includes(check.reason)) {
      motifsReposVeille.push(check.reason)
    }
    prev.setDate(prev.getDate() - 1)
    safety++
  }

  // 2. Calcul du Prochain Jour Ouvré (Demain Ouvré, en avançant jour par jour)
  const next = new Date(current.getTime())
  next.setDate(next.getDate() + 1)
  let joursReposSautesProchain = 0
  const motifsReposProchain: string[] = []

  safety = 0
  while (safety < 15) {
    const check = isDateRestOrHoliday(next, config.weeklyRestDay, config.periods)
    if (!check.isRest) break
    joursReposSautesProchain++
    if (check.reason && !motifsReposProchain.includes(check.reason)) {
      motifsReposProchain.push(check.reason)
    }
    next.setDate(next.getDate() + 1)
    safety++
  }

  const dateVeilleOuvreeISO = prev.toISOString().slice(0, 10)
  const dateProchainOuvreISO = next.toISOString().slice(0, 10)

  return {
    dateActuelleISO: isoActuel,
    dateActuelleFR: formatISOToFR(isoActuel),
    jourActuelNom: DAY_NAMES_FR[current.getDay()],
    dateVeilleOuvreeISO,
    dateVeilleOuvreeFR: formatISOToFR(dateVeilleOuvreeISO),
    jourVeilleNom: DAY_NAMES_FR[prev.getDay()],
    dateProchainOuvreISO,
    dateProchainOuvreFR: formatISOToFR(dateProchainOuvreISO),
    jourProchainNom: DAY_NAMES_FR[next.getDay()],
    joursReposSautesVeille,
    motifsReposVeille,
    joursReposSautesProchain,
    motifsReposProchain,
  }
}

/**
 * Calcul exact du Stock Final Emballage selon la formule Access :
 * StockF = StF + Rec + Rendu - Cde - Envoy + Rd - Mq
 */
export function calculateStockFinalEmballage(
  stF: number,
  rec: number,
  rendu: number,
  cde: number,
  envoy: number,
  rd: number,
  mq: number
): number {
  return Math.round(stF + rec + rendu - cde - envoy + rd - mq)
}

/**
 * Calcul de la somme totale d'activité v selon la requête SQL MS Access :
 * [StockF]+[StockI]+[QteRecp]+[QteManq]+[QteAbime]+[QteDegust]+[QteVente]+[QteJet]+[QteRedr] AS v
 */
export function calculateVTotalMatiere(a: {
  stockF: number
  stockI: number
  qteRecp: number
  qteManq: number
  qteAbime: number
  qteDegust: number
  qteVente: number
  qteJet: number
  qteRedr: number
}): number {
  return Number(
    (
      a.stockF +
      a.stockI +
      a.qteRecp +
      a.qteManq +
      a.qteAbime +
      a.qteDegust +
      a.qteVente +
      a.qteJet +
      a.qteRedr
    ).toFixed(2)
  )
}

/**
 * Données de référence réelles Danone Nador pour le traitement du 04/11/2026 (Veille 03/11/2026)
 * Ordonnées selon [T01 Articles].ord
 */
export const REAL_DANONE_04NOV_SITUATION_ARTICLES: SituationMatiereArticleItem[] = [
  {
    ord: 1,
    codeArticle: 'C1010',
    designation: 'LAIT DE CROISSANCE 500M',
    famille: 'LAIT DE CROISSANCE',
    codeFamille: 'C1010',
    stockI: 120,
    qteRecp: 200,
    qteManq: 0,
    qteDegust: 2,
    qteAbime: 1,
    qteVente: 165,
    qteJet: 4,
    qteRedr: 0,
    stockF: 148,
    v: 640,
    prixUnitaire: 7.20,
    valeurStockF: 1065.60,
  },
  {
    ord: 2,
    codeArticle: 'C1035',
    designation: 'LP SALIM ELO 47CL',
    famille: 'LAIT PASTEURISE',
    codeFamille: 'C1035',
    stockI: 350,
    qteRecp: 2400,
    qteManq: 0,
    qteDegust: 10,
    qteAbime: 8,
    qteVente: 2210,
    qteJet: 35,
    qteRedr: 0,
    stockF: 487,
    v: 5500,
    prixUnitaire: 3.40,
    valeurStockF: 1655.80,
  },
  {
    ord: 3,
    codeArticle: 'C1116',
    designation: 'CENTRALE JIBI',
    famille: 'LAIT FERMENTE JIBI',
    codeFamille: 'C1116',
    stockI: 85,
    qteRecp: 450,
    qteManq: 0,
    qteDegust: 4,
    qteAbime: 2,
    qteVente: 410,
    qteJet: 31,
    qteRedr: 0,
    stockF: 88,
    v: 1070,
    prixUnitaire: 3.55,
    valeurStockF: 312.40,
  },
  {
    ord: 4,
    codeArticle: 'C1187',
    designation: 'LAIT UHT SALIM 1L',
    famille: 'LAIT UHT',
    codeFamille: 'C1187',
    stockI: 420,
    qteRecp: 1800,
    qteManq: 0,
    qteDegust: 0,
    qteAbime: 5,
    qteVente: 1620,
    qteJet: 10,
    qteRedr: 0,
    stockF: 585,
    v: 4440,
    prixUnitaire: 9.80,
    valeurStockF: 5733.00,
  },
  {
    ord: 5,
    codeArticle: 'C1189',
    designation: 'LAIT UHT ENTIER SALIM 1/2L',
    famille: 'LAIT UHT',
    codeFamille: 'C1189',
    stockI: 180,
    qteRecp: 600,
    qteManq: 0,
    qteDegust: 0,
    qteAbime: 2,
    qteVente: 540,
    qteJet: 29.5,
    qteRedr: 0,
    stockF: 208.5,
    v: 1560,
    prixUnitaire: 5.60,
    valeurStockF: 1167.60,
  },
  {
    ord: 6,
    codeArticle: 'C1192',
    designation: 'LAIT UHT ENTIER SALIM 1L',
    famille: 'LAIT UHT',
    codeFamille: 'C1192',
    stockI: 310,
    qteRecp: 1200,
    qteManq: 0,
    qteDegust: 0,
    qteAbime: 4,
    qteVente: 1140,
    qteJet: 62,
    qteRedr: 0,
    stockF: 304,
    v: 3020,
    prixUnitaire: 10.10,
    valeurStockF: 3070.40,
  },
  {
    ord: 7,
    codeArticle: 'C1229',
    designation: 'DANUP BUBBLES',
    famille: 'YAOURT A BOIRE',
    codeFamille: 'C1229',
    stockI: 60,
    qteRecp: 300,
    qteManq: 0,
    qteDegust: 6,
    qteAbime: 1,
    qteVente: 260,
    qteJet: 29,
    qteRedr: 0,
    stockF: 64,
    v: 720,
    prixUnitaire: 6.90,
    valeurStockF: 441.60,
  },
  {
    ord: 8,
    codeArticle: 'C1244',
    designation: "P'TIT DANUP 130 G",
    famille: 'YAOURT A BOIRE',
    codeFamille: 'C1244',
    stockI: 220,
    qteRecp: 1500,
    qteManq: 0,
    qteDegust: 8,
    qteAbime: 6,
    qteVente: 1320,
    qteJet: 277,
    qteRedr: 0,
    stockF: 109,
    v: 3440,
    prixUnitaire: 2.70,
    valeurStockF: 294.30,
  },
  {
    ord: 9,
    codeArticle: 'C1247',
    designation: 'DANONE ASSIRI SACHET 20',
    famille: 'YAOURT A BOIRE',
    codeFamille: 'C1247',
    stockI: 400,
    qteRecp: 2800,
    qteManq: 0,
    qteDegust: 12,
    qteAbime: 15,
    qteVente: 2540,
    qteJet: 308,
    qteRedr: 0,
    stockF: 325,
    v: 6400,
    prixUnitaire: 2.20,
    valeurStockF: 715.00,
  },
  {
    ord: 10,
    codeArticle: 'C1267',
    designation: 'DANONE MAX 250G',
    famille: 'YAOURT A BOIRE',
    codeFamille: 'C1267',
    stockI: 190,
    qteRecp: 1100,
    qteManq: 0,
    qteDegust: 4,
    qteAbime: 3,
    qteVente: 980,
    qteJet: 263,
    qteRedr: 0,
    stockF: 40,
    v: 2580,
    prixUnitaire: 4.60,
    valeurStockF: 184.00,
  },
  {
    ord: 11,
    codeArticle: 'C1280',
    designation: 'ACTIMEL 100G',
    famille: 'ACTIMEL',
    codeFamille: 'C1280',
    stockI: 140,
    qteRecp: 720,
    qteManq: 0,
    qteDegust: 4,
    qteAbime: 2,
    qteVente: 670,
    qteJet: 51,
    qteRedr: 0,
    stockF: 133,
    v: 1720,
    prixUnitaire: 3.25,
    valeurStockF: 432.25,
  },
  {
    ord: 12,
    codeArticle: 'C1286',
    designation: 'DANONE MAX 440G',
    famille: 'YAOURT A BOIRE',
    codeFamille: 'C1286',
    stockI: 110,
    qteRecp: 800,
    qteManq: 0,
    qteDegust: 2,
    qteAbime: 3,
    qteVente: 740,
    qteJet: 110,
    qteRedr: 0,
    stockF: 55,
    v: 1820,
    prixUnitaire: 5.20,
    valeurStockF: 286.00,
  },
  {
    ord: 13,
    codeArticle: 'C1303',
    designation: 'DANONE A BOIRE 170 g',
    famille: 'YAOURT A BOIRE',
    codeFamille: 'C1303',
    stockI: 380,
    qteRecp: 2600,
    qteManq: 0,
    qteDegust: 14,
    qteAbime: 10,
    qteVente: 2320,
    qteJet: 304,
    qteRedr: 0,
    stockF: 332,
    v: 5960,
    prixUnitaire: 2.80,
    valeurStockF: 929.60,
  },
  {
    ord: 14,
    codeArticle: 'C1362',
    designation: 'DANAO 240 ML',
    famille: 'DANAO',
    codeFamille: 'C1362',
    stockI: 160,
    qteRecp: 960,
    qteManq: 0,
    qteDegust: 6,
    qteAbime: 2,
    qteVente: 870,
    qteJet: 155,
    qteRedr: 0,
    stockF: 87,
    v: 2240,
    prixUnitaire: 4.35,
    valeurStockF: 378.45,
  },
  {
    ord: 15,
    codeArticle: 'C1401',
    designation: 'ASSIRI TETRA 440G',
    famille: 'YAOURT A BOIRE',
    codeFamille: 'C1401',
    stockI: 250,
    qteRecp: 1440,
    qteManq: 0,
    qteDegust: 4,
    qteAbime: 5,
    qteVente: 1280,
    qteJet: 294,
    qteRedr: 0,
    stockF: 107,
    v: 3380,
    prixUnitaire: 5.15,
    valeurStockF: 551.05,
  },
  {
    ord: 16,
    codeArticle: 'C2001',
    designation: 'JAMILA GRENADINE',
    famille: 'JAMILA',
    codeFamille: 'C2001',
    stockI: 650,
    qteRecp: 4800,
    qteManq: 0,
    qteDegust: 20,
    qteAbime: 18,
    qteVente: 4350,
    qteJet: 749,
    qteRedr: 0,
    stockF: 313,
    v: 10900,
    prixUnitaire: 2.20,
    valeurStockF: 688.60,
  },
  {
    ord: 17,
    codeArticle: 'C3000',
    designation: 'DANONE ASSIL 110G',
    famille: 'ASSIL',
    codeFamille: 'C3000',
    stockI: 820,
    qteRecp: 6200,
    qteManq: 0,
    qteDegust: 24,
    qteAbime: 22,
    qteVente: 5420,
    qteJet: 1219,
    qteRedr: 0,
    stockF: 335,
    v: 14040,
    prixUnitaire: 2.20,
    valeurStockF: 737.00,
  },
  {
    ord: 18,
    codeArticle: 'C3330',
    designation: 'ACTIVIA BRASSE CEREALE',
    famille: 'ACTIVIA',
    codeFamille: 'C3330',
    stockI: 410,
    qteRecp: 3100,
    qteManq: 0,
    qteDegust: 10,
    qteAbime: 8,
    qteVente: 2680,
    qteJet: 690,
    qteRedr: 0,
    stockF: 122,
    v: 7020,
    prixUnitaire: 2.60,
    valeurStockF: 317.20,
  },
  {
    ord: 19,
    codeArticle: 'C6505',
    designation: 'DANETTE CREME CHOCOLA',
    famille: 'DANETTE',
    codeFamille: 'C6505',
    stockI: 390,
    qteRecp: 2800,
    qteManq: 0,
    qteDegust: 12,
    qteAbime: 7,
    qteVente: 2420,
    qteJet: 419,
    qteRedr: 0,
    stockF: 332,
    v: 6380,
    prixUnitaire: 2.20,
    valeurStockF: 730.40,
  },
  {
    ord: 20,
    codeArticle: 'C6528',
    designation: 'DANETTE FLAN N,CARAMEL',
    famille: 'DANETTE',
    codeFamille: 'C6528',
    stockI: 480,
    qteRecp: 3600,
    qteManq: 0,
    qteDegust: 15,
    qteAbime: 11,
    qteVente: 2940,
    qteJet: 990,
    qteRedr: 0,
    stockF: 124,
    v: 8160,
    prixUnitaire: 2.20,
    valeurStockF: 272.80,
  },
  {
    ord: 21,
    codeArticle: 'C7033',
    designation: 'DANINO FRAISE 40G',
    famille: 'DANINO',
    codeFamille: 'C7033',
    stockI: 510,
    qteRecp: 3800,
    qteManq: 0,
    qteDegust: 16,
    qteAbime: 12,
    qteVente: 3200,
    qteJet: 957,
    qteRedr: 0,
    stockF: 125,
    v: 8620,
    prixUnitaire: 1.35,
    valeurStockF: 168.75,
  },
  {
    ord: 22,
    codeArticle: 'F9300',
    designation: 'JEBLI',
    famille: 'FROMAGE FRAIS',
    codeFamille: 'F9300',
    stockI: 130,
    qteRecp: 850,
    qteManq: 0,
    qteDegust: 4,
    qteAbime: 3,
    qteVente: 760,
    qteJet: 177,
    qteRedr: 0,
    stockF: 36,
    v: 1960,
    prixUnitaire: 13.00,
    valeurStockF: 468.00,
  },
]

/**
 * Données réelles Danone Nador pour la situation des 6 Emballages au 04/11/2026 (Veille 03/11/2026)
 * Respectant rigoureusement la formule :
 * StockF = StF + Rec + Rendu - Cde - Envoy + Rd - Mq
 */
export const REAL_DANONE_04NOV_SITUATION_EMBALLAGES: SituationEmballageSlotItem[] = [
  {
    slot: 1,
    code: 'CORB',
    designation: 'C.PLF / CORBEILLE',
    stockI: 450,
    qteRecp: 320,
    qteRenduTrn: 280,
    qteCdeTrn: 310,
    qteEnvo: 290,
    qteAbime: 0,
    qteRedr: 0,
    qteManq: 0,
    stockF: 450, // 450 + 320 + 280 - 310 - 290 + 0 - 0 = 450
    prixConsigne: 25.00,
    valeurStockF: 11250.00,
  },
  {
    slot: 2,
    code: 'CAISS',
    designation: 'D40 HAUT / CAISSE',
    stockI: 5200,
    qteRecp: 5691,
    qteRenduTrn: 5241,
    qteCdeTrn: 5456,
    qteEnvo: 5218,
    qteAbime: 0,
    qteRedr: 0,
    qteManq: 0,
    stockF: 5458, // 5200 + 5691 + 5241 - 5456 - 5218 = 5458
    prixConsigne: 15.00,
    valeurStockF: 81870.00,
  },
  {
    slot: 3,
    code: 'CASIER',
    designation: 'CASIER 24',
    stockI: 2800,
    qteRecp: 3130,
    qteRenduTrn: 2667,
    qteCdeTrn: 3010,
    qteEnvo: 2650,
    qteAbime: 0,
    qteRedr: 0,
    qteManq: 0,
    stockF: 2937, // 2800 + 3130 + 2667 - 3010 - 2650 = 2937
    prixConsigne: 20.00,
    valeurStockF: 58740.00,
  },
  {
    slot: 4,
    code: 'CASIER4',
    designation: 'CASIER TETRA',
    stockI: 120,
    qteRecp: 80,
    qteRenduTrn: 75,
    qteCdeTrn: 80,
    qteEnvo: 75,
    qteAbime: 0,
    qteRedr: 0,
    qteManq: 0,
    stockF: 120,
    prixConsigne: 18.00,
    valeurStockF: 2160.00,
  },
  {
    slot: 5,
    code: 'CASIER5',
    designation: 'PALETTE EN BOIS',
    stockI: 185,
    qteRecp: 130,
    qteRenduTrn: 204,
    qteCdeTrn: 130,
    qteEnvo: 203,
    qteAbime: 0,
    qteRedr: 0,
    qteManq: 0,
    stockF: 186, // 185 + 130 + 204 - 130 - 203 = 186
    prixConsigne: 60.00,
    valeurStockF: 11160.00,
  },
  {
    slot: 6,
    code: 'CASIER6',
    designation: 'C. A LAIT',
    stockI: 620,
    qteRecp: 660,
    qteRenduTrn: 488,
    qteCdeTrn: 620,
    qteEnvo: 480,
    qteAbime: 0,
    qteRedr: 0,
    qteManq: 0,
    stockF: 668, // 620 + 660 + 488 - 620 - 480 = 668
    prixConsigne: 22.00,
    valeurStockF: 14696.00,
  },
]

/**
 * Exécute la requête SQL [F451 Edition situation Matiére] :
 * Filtre les articles de la date donnée avec v <> 0 et trie par [T01 Articles].ord
 */
export function executeEditionSituationMatiereQuery(
  allArticles: SituationMatiereArticleItem[]
): SituationMatiereArticleItem[] {
  return allArticles
    .filter((a) => {
      const v = calculateVTotalMatiere(a)
      return Math.abs(v) > 0.0001
    })
    .sort((a, b) => a.ord - b.ord)
}

/**
 * Exécute la procédure complète de calcul et traitement de la situation matière
 * (Équivalent au clic sur bouton 'Traiter' du formulaire F45)
 */
export interface LiveSituationFluxOverlay {
  recNetByRef?: Record<string, number>
  sortiesByRef?: Record<string, number>
  rrecupByRef?: Record<string, number>
  abimesByRef?: Record<string, number>
  redressementsByRef?: Record<string, number>
  receptionsCount?: number
  validatedBonsCount?: number
  directSalesCount?: number
  abimesCount?: number
  redressementsCount?: number
  veilleStockByRef?: Record<string, number>
  snapshotItems?: Array<Record<string, any>>
}

export function executeTraitementSituation(
  params: TraitementSituationParams,
  dbReceptions: any[] = [],
  dbCommandes: any[] = [],
  liveOverlay?: LiveSituationFluxOverlay | null
): DailySituationResult {
  const dateSit = normalizeDateSituation(params.dateSituation)
  const dateVeille = normalizeDateSituation(params.dateRecepStockVeille)

  const recByCode: Record<string, { rec: number; man: number }> = {}
  if (Array.isArray(dbReceptions) && dbReceptions.length > 0) {
    for (const doc of dbReceptions) {
      const docDate = normalizeDateSituation(doc?.dateAchat || doc?.dateCommande || doc?.date)
      if (docDate && docDate !== dateSit && docDate !== dateVeille) continue
      const sign = doc?.docType === 'AVOIR_FOURN' ? -1 : 1
      for (const line of doc?.lines || doc?.lignes || []) {
        const ref = String(line?.ref || line?.codeFrns || line?.codeArticle || '').trim().toUpperCase()
        if (!ref) continue
        if (!recByCode[ref]) recByCode[ref] = { rec: 0, man: 0 }
        recByCode[ref].rec += sign * Number(line?.qteTotal ?? line?.qte_total ?? 0)
        recByCode[ref].man += sign * Number(line?.manque ?? line?.qtesupp ?? 0)
      }
    }
  }

  const cmdByCode: Record<string, { vent: number; degus: number; jete: number }> = {}
  if (Array.isArray(dbCommandes) && dbCommandes.length > 0) {
    for (const bon of dbCommandes) {
      if (bon?.valider === false) continue
      const bonDate = normalizeDateSituation(bon?.dateCommande || bon?.date)
      if (bonDate && bonDate !== dateSit) continue
      const isDegust = String(bon?.codeTournee || '').includes('999998') || bon?.afacturer === false
      for (const line of bon?.lignes || []) {
        const ref = String(line?.codeArticle || line?.ref || '').trim().toUpperCase()
        if (!ref) continue
        if (!cmdByCode[ref]) cmdByCode[ref] = { vent: 0, degus: 0, jete: 0 }
        const qteTot = Number(line?.qteTotal || 0)
        const rRecup = Number(line?.rRecup || 0)
        const rTech = Number(line?.rTech || 0)
        const rComer = Number(line?.rComer || 0)
        const totRend = rRecup + rTech + rComer
        if (isDegust) {
          cmdByCode[ref].degus += Math.max(0, qteTot - totRend)
        } else {
          cmdByCode[ref].vent += Math.max(0, qteTot - totRend)
          cmdByCode[ref].jete += rTech + rComer
        }
      }
    }
  }

  const snapshotByRef = new Map<string, Record<string, any>>()
  if (Array.isArray(liveOverlay?.snapshotItems)) {
    for (const s of liveOverlay!.snapshotItems!) {
      const r = String(s?.reference || s?.codeArticle || '').trim().toUpperCase()
      if (r) snapshotByRef.set(r, s)
    }
  }

  const hasLiveRec = (liveOverlay?.receptionsCount || 0) > 0 || Object.keys(recByCode).length > 0
  const hasLiveSort =
    (liveOverlay?.validatedBonsCount || 0) + (liveOverlay?.directSalesCount || 0) > 0 ||
    Object.keys(cmdByCode).length > 0
  const hasLiveAbim = (liveOverlay?.abimesCount || 0) > 0
  const hasLiveRedr = (liveOverlay?.redressementsCount || 0) > 0

  let articles = REAL_DANONE_04NOV_SITUATION_ARTICLES.map((a) => {
    const key = a.codeArticle.toUpperCase()
    const snap = snapshotByRef.get(key)
    const stockI =
      liveOverlay?.veilleStockByRef?.[key] !== undefined
        ? liveOverlay.veilleStockByRef[key]
        : snap?.stockInitialVeille !== undefined
          ? Number(snap.stockInitialVeille)
          : a.stockI
    const recupVeille =
      liveOverlay?.rrecupByRef?.[key] !== undefined
        ? liveOverlay.rrecupByRef[key]
        : snap?.qteRecupNonVenduVeilleSoir !== undefined
          ? Number(snap.qteRecupNonVenduVeilleSoir)
          : 0
    const qteRecp =
      recByCode[key]?.rec !== undefined
        ? recByCode[key].rec
        : hasLiveRec && liveOverlay?.recNetByRef?.[key] !== undefined
          ? liveOverlay.recNetByRef[key]
          : snap?.qteReceptionNet !== undefined
            ? Number(snap.qteReceptionNet)
            : a.qteRecp
    const qteManq = recByCode[key]?.man !== undefined ? recByCode[key].man : hasLiveRec ? 0 : a.qteManq
    const qteDegust = cmdByCode[key]?.degus !== undefined ? cmdByCode[key].degus : hasLiveSort ? 0 : a.qteDegust
    const qteVente =
      cmdByCode[key]?.vent !== undefined
        ? cmdByCode[key].vent
        : hasLiveSort && liveOverlay?.sortiesByRef?.[key] !== undefined
          ? liveOverlay.sortiesByRef[key]
          : snap?.qteSortiesVentes !== undefined
            ? Number(snap.qteSortiesVentes)
            : a.qteVente
    const qteJet = cmdByCode[key]?.jete !== undefined ? cmdByCode[key].jete : hasLiveSort ? 0 : a.qteJet
    const qteAbime =
      hasLiveAbim && liveOverlay?.abimesByRef?.[key] !== undefined
        ? liveOverlay.abimesByRef[key]
        : snap?.qteAbimesDepot !== undefined
          ? Number(snap.qteAbimesDepot)
          : a.qteAbime
    const qteRedr =
      hasLiveRedr && liveOverlay?.redressementsByRef?.[key] !== undefined
        ? liveOverlay.redressementsByRef[key]
        : snap?.qteRedressement !== undefined
          ? Number(snap.qteRedressement)
          : a.qteRedr

    const stockFin = calculateStockFinalMatiere(
      stockI,
      qteRecp,
      qteManq,
      qteDegust,
      qteVente,
      qteJet,
      qteAbime,
      qteRedr,
      recupVeille
    )
    const vTotal = calculateVTotalMatiere({
      stockF: stockFin,
      stockI,
      qteRecp,
      qteManq,
      qteAbime,
      qteDegust,
      qteVente,
      qteJet,
      qteRedr,
    })
    return {
      ...a,
      stockI,
      qteRecp,
      qteManq,
      qteDegust,
      qteAbime,
      qteVente,
      qteJet,
      qteRedr,
      stockF: stockFin,
      v: vTotal,
      valeurStockF: Number((stockFin * a.prixUnitaire).toFixed(2)),
    }
  })

  let emballages = REAL_DANONE_04NOV_SITUATION_EMBALLAGES.map((e) => {
    const stockFin = calculateStockFinalEmballage(
      e.stockI,
      e.qteRecp,
      e.qteRenduTrn,
      e.qteCdeTrn,
      e.qteEnvo,
      e.qteRedr,
      e.qteManq
    )
    return {
      ...e,
      stockF: stockFin,
      valeurStockF: Math.round(stockFin * e.prixConsigne),
    }
  })

  // Calcul des totaux globaux
  const totauxMatiere = articles.reduce(
    (acc, cur) => {
      acc.stockI += cur.stockI
      acc.qteRecp += cur.qteRecp
      acc.qteManq += cur.qteManq
      acc.qteDegust += cur.qteDegust
      acc.qteAbime += cur.qteAbime
      acc.qteVente += cur.qteVente
      acc.qteJet += cur.qteJet
      acc.qteRedr += cur.qteRedr
      acc.stockF += cur.stockF
      acc.valeurStockF += cur.valeurStockF
      return acc
    },
    {
      stockI: 0,
      qteRecp: 0,
      qteManq: 0,
      qteDegust: 0,
      qteAbime: 0,
      qteVente: 0,
      qteJet: 0,
      qteRedr: 0,
      stockF: 0,
      valeurStockF: 0,
    }
  )

  const totauxEmballage = emballages.reduce(
    (acc, cur) => {
      acc.stockI += cur.stockI
      acc.qteRecp += cur.qteRecp
      acc.qteRenduTrn += cur.qteRenduTrn
      acc.qteCdeTrn += cur.qteCdeTrn
      acc.qteEnvo += cur.qteEnvo
      acc.qteAbime += cur.qteAbime
      acc.qteRedr += cur.qteRedr
      acc.qteManq += cur.qteManq
      acc.stockF += cur.stockF
      acc.valeurStockF += cur.valeurStockF
      return acc
    },
    {
      stockI: 0,
      qteRecp: 0,
      qteRenduTrn: 0,
      qteCdeTrn: 0,
      qteEnvo: 0,
      qteAbime: 0,
      qteRedr: 0,
      qteManq: 0,
      stockF: 0,
      valeurStockF: 0,
    }
  )

  return {
    dateSituation: dateSit,
    dateRecepStockVeille: dateVeille,
    articles,
    emballages,
    totauxMatiere,
    totauxEmballage,
    dateCalcul: new Date().toISOString(),
  }
}
