// lib/msAccessRedressementEngine.ts
/**
 * Moteur de calcul pour : [F47 Redressement] & [F47 Recapitulaif des Redressement] / [ETAT DE REDRESSEMENT DE STOCK]
 * Implémente exactement la requête SQL MS Access :
 * SELECT [T01 Articles].CodeFamille, 
 *        Sum([T47 Redressement Détails].QteRed) AS Qte, 
 *        Sum([QteRed]*[T47 Redressement Détails]!PrixUnitaire) AS Val, 
 *        Sum([QteRed]*[T01 Articles]!PrixUnitaire) AS Valv
 * FROM [T01 Articles] INNER JOIN ([T47 Redressement  Entetes] INNER JOIN [T47 Redressement Détails] ON [T47 Redressement  Entetes].NBon = [T47 Redressement Détails].NBon) ON [T01 Articles].CodeArticle = [T47 Redressement Détails].CodeArticle
 * WHERE ((([T47 Redressement  Entetes].[CodePersonnel])=[Formulaires]![F47 Recapitulaif des Redressement]![controleur]) 
 *   AND (([T47 Redressement  Entetes].DateRed) Between [Formulaires]![F47 Recapitulaif des Redressement]![Datedebut] And [Formulaires]![F47 Recapitulaif des Redressement]![Datefin])) 
 *    OR ((([T47 Redressement  Entetes].DateRed) Between [Formulaires]![F47 Recapitulaif des Redressement]![Datedebut] And [Formulaires]![F47 Recapitulaif des Redressement]![Datefin]) 
 *   AND (([Formulaires]![F47 Recapitulaif des Redressement]![controleur]) Is Null))
 * GROUP BY [T01 Articles].CodeFamille
 * ORDER BY [T01 Articles].CodeFamille;
 */

export interface T47RedressementDetail {
  id?: string
  nBon: string
  codeArticle: string
  designation: string
  prixUnitaire: number      // Prix d'achat (HT)
  prixUnitaireVente: number // Prix de vente (T01 Articles)
  qteRed: number            // Quantité redressée (positive ou négative)
  codeFamille: string
  famille: string
}

export interface T47RedressementEntete {
  nBon: string
  dateRed: string          // Format DD/MM/YYYY
  codePersonnel: string    // Contrôleur
  nomControleur?: string
  // Emballages associés (6 slots)
  corbielle: number        // C.PLF
  caisier: number          // Caisse D40
  casier32: number         // Casier 24 / 32
  casierTetra: number      // Casier Tetra
  casierSquarer: number    // Palette en bois / Casier Carré
  autreCasier: number      // C. à Lait
  valider: boolean
  lignes: T47RedressementDetail[]
}

export interface RedressementFilterParams {
  dateDebut: string        // jj/mm/aaaa ou yyyy-mm-dd
  dateFin: string          // jj/mm/aaaa ou yyyy-mm-dd
  controleur?: string      // CodePersonnel ou null/vide = tous les contrôleurs
}

export interface RedressementRecapRow {
  codeFamille: string
  famille: string
  qte: number              // Sum([T47 Redressement Détails].QteRed)
  val: number              // Sum([QteRed]*[T47 Redressement Détails]!PrixUnitaire) (Prix Achat)
  valv: number             // Sum([QteRed]*[T01 Articles]!PrixUnitaire) (Prix Vente)
  ecartValeur: number      // valv - val (Marge brute sur redressement)
}

export interface RedressementSummaryResult {
  dateDebut: string
  dateFin: string
  controleur?: string
  lignes: RedressementRecapRow[]
  totalQte: number
  totalVal: number         // Somme([val])
  totalValv: number        // Somme([valv])
  totalEcart: number
}

/**
 * Normalise les dates pour comparaison stricte
 */
export function normalizeDateRed(d?: string): string {
  if (!d) return ''
  const trimmed = d.trim()
  if (trimmed.includes('/')) {
    const parts = trimmed.split('/')
    if (parts.length === 3) {
      const p0 = parts[0].padStart(2, '0')
      const p1 = parts[1].padStart(2, '0')
      const p2 = parts[2].length === 2 ? '20' + parts[2] : parts[2]
      return `${p2}-${p1}-${p0}`
    }
  }
  return trimmed
}

export function formatDisplayDateRed(d?: string): string {
  if (!d) return ''
  const trimmed = d.trim()
  if (trimmed.includes('-')) {
    const parts = trimmed.split('-')
    if (parts.length === 3 && parts[0].length === 4) {
      return `${parts[2].padStart(2, '0')}/${parts[1].padStart(2, '0')}/${parts[0]}`
    }
  }
  return trimmed
}

/**
 * Contrôleurs réels de Danone Nador
 */
export const CONTROLEURS_DANONE_NADOR = [
  { code: 'CTRL-01', nom: 'MOHAMED EL AMRAOUI' },
  { code: 'CTRL-02', nom: 'HASSAN BOUMEDIENE' },
  { code: 'CTRL-03', nom: 'KARIM BENALI' },
  { code: 'CTRL-04', nom: 'YOUSSEF TAHIRI' },
]

/**
 * Jeu de données initial de référence pour Danone Nador
 */
export const SEED_REDRESSEMENTS_ENTETES: T47RedressementEntete[] = [
  {
    nBon: 'RED-2026-001',
    dateRed: '04/11/2026',
    codePersonnel: 'CTRL-01',
    nomControleur: 'MOHAMED EL AMRAOUI',
    corbielle: 0,
    caisier: 2,
    casier32: 0,
    casierTetra: 0,
    casierSquarer: 1,
    autreCasier: 0,
    valider: true,
    lignes: [
      {
        nBon: 'RED-2026-001',
        codeArticle: 'C1035',
        designation: 'LP SALIM ELO 47CL',
        codeFamille: 'C1035',
        famille: 'LAIT PASTEURISE',
        prixUnitaire: 3.40,
        prixUnitaireVente: 3.70,
        qteRed: 15,
      },
      {
        nBon: 'RED-2026-001',
        codeArticle: 'C1187',
        designation: 'LAIT UHT SALIM 1L',
        codeFamille: 'C1187',
        famille: 'LAIT UHT',
        prixUnitaire: 9.80,
        prixUnitaireVente: 11.00,
        qteRed: 10,
      },
      {
        nBon: 'RED-2026-001',
        codeArticle: 'C2001',
        designation: 'JAMILA GRENADINE',
        codeFamille: 'C2001',
        famille: 'JAMILA',
        prixUnitaire: 2.20,
        prixUnitaireVente: 2.50,
        qteRed: 24,
      },
      {
        nBon: 'RED-2026-001',
        codeArticle: 'C3000',
        designation: 'DANONE ASSIL 110G',
        codeFamille: 'C3000',
        famille: 'ASSIL',
        prixUnitaire: 2.20,
        prixUnitaireVente: 2.50,
        qteRed: 16,
      },
      {
        nBon: 'RED-2026-001',
        codeArticle: 'C6505',
        designation: 'DANETTE CREME CHOCOLA',
        codeFamille: 'C6505',
        famille: 'DANETTE',
        prixUnitaire: 2.20,
        prixUnitaireVente: 2.60,
        qteRed: 12,
      },
    ],
  },
  {
    nBon: 'RED-2026-002',
    dateRed: '03/11/2026',
    codePersonnel: 'CTRL-02',
    nomControleur: 'HASSAN BOUMEDIENE',
    corbielle: 1,
    caisier: 0,
    casier32: 1,
    casierTetra: 0,
    casierSquarer: 0,
    autreCasier: 0,
    valider: true,
    lignes: [
      {
        nBon: 'RED-2026-002',
        codeArticle: 'C1247',
        designation: 'DANONE ASSIRI SACHET 20',
        codeFamille: 'C1247',
        famille: 'YAOURT A BOIRE',
        prixUnitaire: 2.20,
        prixUnitaireVente: 2.50,
        qteRed: 20,
      },
      {
        nBon: 'RED-2026-002',
        codeArticle: 'C3330',
        designation: 'ACTIVIA BRASSE CEREALE',
        codeFamille: 'C3330',
        famille: 'ACTIVIA',
        prixUnitaire: 2.60,
        prixUnitaireVente: 3.00,
        qteRed: 8,
      },
      {
        nBon: 'RED-2026-002',
        codeArticle: 'F9300',
        designation: 'JEBLI',
        codeFamille: 'F9300',
        famille: 'FROMAGE FRAIS',
        prixUnitaire: 13.00,
        prixUnitaireVente: 15.00,
        qteRed: 5,
      },
    ],
  },
]

/**
 * Exécute la requête SQL MS Access :
 * [F47 Recapitulaif des Redressement] / [ETAT DE REDRESSEMENT DE STOCK]
 */
export function executeRedressementRecapQuery(
  rawEntetes: T47RedressementEntete[] = SEED_REDRESSEMENTS_ENTETES,
  filter: RedressementFilterParams
): RedressementSummaryResult {
  const deb = normalizeDateRed(filter.dateDebut)
  const fin = normalizeDateRed(filter.dateFin)
  const ctrlFilter = filter.controleur?.trim() || ''

  // Filtrage des entêtes éligibles selon les critères WHERE :
  // DateRed Between Datedebut And Datefin AND (CodePersonnel = controleur OR controleur Is Null)
  const entetesEligibles = rawEntetes.filter((e) => {
    const dStr = normalizeDateRed(e.dateRed)
    const dateMatches = (!deb || dStr >= deb) && (!fin || dStr <= fin)
    const ctrlMatches = !ctrlFilter || e.codePersonnel === ctrlFilter || e.nomControleur === ctrlFilter
    return dateMatches && ctrlMatches
  })

  // Aggrégation par [T01 Articles].CodeFamille
  const groupMap = new Map<string, RedressementRecapRow>()

  entetesEligibles.forEach((e) => {
    (e.lignes || []).forEach((l) => {
      const key = l.codeFamille || 'DIVERS'
      const existing = groupMap.get(key)
      const qte = Number(l.qteRed || 0)
      const puAchat = Number(l.prixUnitaire || 0)
      const puVente = Number(l.prixUnitaireVente || puAchat)
      const valLigne = qte * puAchat
      const valvLigne = qte * puVente

      if (!existing) {
        groupMap.set(key, {
          codeFamille: key,
          famille: l.famille || key,
          qte,
          val: valLigne,
          valv: valvLigne,
          ecartValeur: valvLigne - valLigne,
        })
      } else {
        existing.qte += qte
        existing.val += valLigne
        existing.valv += valvLigne
        existing.ecartValeur += (valvLigne - valLigne)
      }
    })
  })

  // Conversion en tableau et tri par CodeFamille (ORDER BY [T01 Articles].CodeFamille)
  const lignes = Array.from(groupMap.values()).sort((a, b) =>
    a.codeFamille.localeCompare(b.codeFamille)
  )

  const totalQte = lignes.reduce((acc, c) => acc + c.qte, 0)
  const totalVal = Number(lignes.reduce((acc, c) => acc + c.val, 0).toFixed(2))
  const totalValv = Number(lignes.reduce((acc, c) => acc + c.valv, 0).toFixed(2))
  const totalEcart = Number((totalValv - totalVal).toFixed(2))

  return {
    dateDebut: formatDisplayDateRed(filter.dateDebut),
    dateFin: formatDisplayDateRed(filter.dateFin),
    controleur: filter.controleur,
    lignes,
    totalQte,
    totalVal,
    totalValv,
    totalEcart,
  }
}

