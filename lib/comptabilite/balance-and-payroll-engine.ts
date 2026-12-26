// lib/comptabilite/balance-and-payroll-engine.ts
// Pure TypeScript — no React / DOM — testable via `node --test`
// SALGES Desktop — Stage 5/5 : Balance Générale comptable + Fiche de Paie Nette

/**
 * Arrondi monétaire à 2 décimales (DH).
 */
export function roundMoney(value: number): number {
  return Number(Math.round((value + Number.EPSILON) * 100) / 100)
}

export function round2(value: number): number {
  return roundMoney(value)
}

/* =========================================================================
   1) BALANCE GÉNÉRALE — Plan Comptable Marocain (classes 1..7)
   ========================================================================= */

export interface JournalEntry {
  compte: string       // ex: "5161C35", "60221", "5141B3", "3421", "7111", "4411"
  libelle: string
  classe: number       // 1..7
  date: string         // ISO YYYY-MM-DD
  debit: number
  credit: number
}

export interface BalanceGeneraleOptions {
  dateFrom?: string    // ISO YYYY-MM-DD, inclusif
  dateTo?: string      // ISO YYYY-MM-DD, inclusif
  classe?: number      // 1..7, undefined = toutes les classes
}

export interface BalanceGeneraleAccount {
  compte: string
  libelle: string
  classe: number
  totalDebit: number
  totalCredit: number
  soldeDebiteur: number
  soldeCrediteur: number
}

export interface BalanceGeneraleResult {
  accounts: BalanceGeneraleAccount[]
  totalDebit: number
  totalCredit: number
  isBalanced: boolean
  ecartEquilibreDh: number
}

function inPeriod(entry: JournalEntry, opts: BalanceGeneraleOptions): boolean {
  const d = entry.date
  if (opts.dateFrom && d < opts.dateFrom) return false
  if (opts.dateTo && d > opts.dateTo) return false
  return true
}

function matchClasse(entry: JournalEntry, opts: BalanceGeneraleOptions): boolean {
  if (opts.classe === undefined) return true
  return entry.classe === opts.classe
}

/**
 * Agrège les écritures comptables par numéro de compte du Plan Comptable Marocain.
 * Calcule soldes débiteur / créditeur, totaux généraux et contrôle d'équilibre.
 */
export function computeBalanceGenerale(
  journalEntries: JournalEntry[],
  options: BalanceGeneraleOptions = {}
): BalanceGeneraleResult {
  const acc = new Map<string, BalanceGeneraleAccount>()

  for (const e of journalEntries) {
    if (!inPeriod(e, options)) continue
    if (!matchClasse(e, options)) continue

    const existing = acc.get(e.compte)
    if (!existing) {
      acc.set(e.compte, {
        compte: e.compte,
        libelle: e.libelle,
        classe: e.classe,
        totalDebit: roundMoney(e.debit),
        totalCredit: roundMoney(e.credit),
        soldeDebiteur: 0,
        soldeCrediteur: 0,
      })
    } else {
      existing.totalDebit = roundMoney(existing.totalDebit + e.debit)
      existing.totalCredit = roundMoney(existing.totalCredit + e.credit)
    }
  }

  // Calcul des soldes débiteur / créditeur par compte
  const accounts: BalanceGeneraleAccount[] = []
  for (const a of acc.values()) {
    const solde = roundMoney(a.totalDebit - a.totalCredit)
    accounts.push({
      ...a,
      soldeDebiteur: solde > 0 ? solde : 0,
      soldeCrediteur: solde < 0 ? -solde : 0,
    })
  }

  // Tri par numéro de compte
  accounts.sort((a, b) => a.compte.localeCompare(b.compte, undefined, { numeric: true }))

  const totalDebit = roundMoney(
    accounts.reduce((s, a) => s + a.totalDebit, 0)
  )
  const totalCredit = roundMoney(
    accounts.reduce((s, a) => s + a.totalCredit, 0)
  )
  const ecartEquilibreDh = roundMoney(totalDebit - totalCredit)
  const isBalanced = Math.abs(ecartEquilibreDh) < 0.005

  return {
    accounts,
    totalDebit,
    totalCredit,
    isBalanced,
    ecartEquilibreDh,
  }
}

/**
 * Export CSV UTF-8 avec BOM de la Balance Générale.
 */
export function exportBalanceGeneraleCsv(result: BalanceGeneraleResult): string {
  const BOM = '\uFEFF'
  const lines: string[] = []
  lines.push('Compte,Libellé,Classe,Total Débit (DH),Total Crédit (DH),Solde Débiteur (DH),Solde Créditeur (DH)')
  for (const a of result.accounts) {
    lines.push(
      `${a.compte},"${a.libelle.replace(/"/g, '""')}",${a.classe},${a.totalDebit.toFixed(2)},${a.totalCredit.toFixed(2)},${a.soldeDebiteur.toFixed(2)},${a.soldeCrediteur.toFixed(2)}`
    )
  }
  lines.push('')
  lines.push(`TOTAUX,,,${result.totalDebit.toFixed(2)},${result.totalCredit.toFixed(2)},,`)
  lines.push(`Écart Équilibre (DH),,,${result.ecartEquilibreDh.toFixed(2)},,,`)
  lines.push(`Équilibré,,,${result.isBalanced ? 'OUI' : 'NON'},,,`)
  return BOM + lines.join('\r\n')
}

/* =========================================================================
   2) FICHE DE PAIE NETTE — Vendeurs / Chauffeurs
   ========================================================================= */

export interface SellerPayrollInput {
  sellerCode: string
  sellerName: string
  salaireBase: number
  commissionsVentes: number
  primeObjectif: number
  retenueEcartsCloture: number
  avancesSalaire: number
  retenueAbsences: number
  joursTravailles: number
  joursRepos: number
  joursAbsence: number
}

export interface PayrollOptions {
  mois?: number
  annee?: number
  seuilAlerteEcartsPct?: number  // default 20 (% du salaire de base)
}

export interface SellerPayrollResult {
  sellerCode: string
  sellerName: string
  mois: number
  annee: number
  salaireBase: number
  commissionsVentes: number
  primeObjectif: number
  retenueEcartsCloture: number
  avancesSalaire: number
  retenueAbsences: number
  netAPayerDh: number
  joursTravailles: number
  joursRepos: number
  joursAbsence: number
  hasHighShortageAlert: boolean
  ecartPctDuSalaireBase: number
}

const DEFAULT_MOIS = new Date().getMonth() + 1
const DEFAULT_ANNEE = new Date().getFullYear()
const DEFAULT_SEUIL_ECARTS_PCT = 20

/**
 * Calcule la fiche de paie mensuelle nette pour chaque vendeur/chauffeur :
 * netAPayerDh = roundMoney(salaireBase + commissionsVentes + primeObjectif
 *   - retenueEcartsCloture - avancesSalaire - retenueAbsences)
 *
 * Alerte hasHighShortageAlert si retenueEcartsCloture > seuil % du salaire de base.
 */
export function computeSellerNetPayroll(
  sellers: SellerPayrollInput[],
  options: PayrollOptions = {}
): SellerPayrollResult[] {
  const seuil = options.seuilAlerteEcartsPct ?? DEFAULT_SEUIL_ECARTS_PCT
  const mois = options.mois ?? DEFAULT_MOIS
  const annee = options.annee ?? DEFAULT_ANNEE

  return sellers.map((s) => {
    const salaireBase = roundMoney(s.salaireBase)
    const commissionsVentes = roundMoney(s.commissionsVentes)
    const primeObjectif = roundMoney(s.primeObjectif)
    const retenueEcartsCloture = roundMoney(s.retenueEcartsCloture)
    const avancesSalaire = roundMoney(s.avancesSalaire)
    const retenueAbsences = roundMoney(s.retenueAbsences)

    const brut = roundMoney(
      salaireBase + commissionsVentes + primeObjectif
    )
    const totalRetenu = roundMoney(
      retenueEcartsCloture + avancesSalaire + retenueAbsences
    )
    const netAPayerDh = roundMoney(brut - totalRetenu)

    const ecartPctDuSalaireBase =
      salaireBase > 0
        ? roundMoney((retenueEcartsCloture / salaireBase) * 100)
        : 0
    const hasHighShortageAlert =
      salaireBase > 0 && ecartPctDuSalaireBase > seuil

    return {
      sellerCode: s.sellerCode,
      sellerName: s.sellerName,
      mois,
      annee,
      salaireBase,
      commissionsVentes,
      primeObjectif,
      retenueEcartsCloture,
      avancesSalaire,
      retenueAbsences,
      netAPayerDh,
      joursTravailles: s.joursTravailles,
      joursRepos: s.joursRepos,
      joursAbsence: s.joursAbsence,
      hasHighShortageAlert,
      ecartPctDuSalaireBase,
    }
  })
}

/**
 * Export CSV UTF-8 avec BOM de la paie vendeurs.
 */
export function exportPayrollToCsv(results: SellerPayrollResult[]): string {
  const BOM = '\uFEFF'
  const lines: string[] = []
  lines.push(
    'Code Vendeur,Nom,Mois,Année,Salaire Base (DH),Commissions Ventes (DH),Prime Objectif (DH),Retenue Écarts Clôture (DH),Avances Salaire (DH),Retenue Absences (DH),Net à Payer (DH),Jours Travaillés,Jours Repos,Jours Absence,Écart % Salaire,Alerte Écarts Élevés'
  )
  for (const r of results) {
    lines.push(
      `${r.sellerCode},"${r.sellerName.replace(/"/g, '""')}",${r.mois},${r.annee},${r.salaireBase.toFixed(2)},${r.commissionsVentes.toFixed(2)},${r.primeObjectif.toFixed(2)},${r.retenueEcartsCloture.toFixed(2)},${r.avancesSalaire.toFixed(2)},${r.retenueAbsences.toFixed(2)},${r.netAPayerDh.toFixed(2)},${r.joursTravailles},${r.joursRepos},${r.joursAbsence},${r.ecartPctDuSalaireBase.toFixed(2)},${r.hasHighShortageAlert ? 'OUI' : 'NON'}`
    )
  }
  return BOM + lines.join('\r\n')
}
