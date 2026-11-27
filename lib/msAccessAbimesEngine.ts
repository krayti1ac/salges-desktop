// lib/msAccessAbimesEngine.ts
/**
 * Moteur de calcul pour : [F46 Abimès] & [F46 Recapitulaif des Abimés] / [Etat des Abimés]
 * Implémente exactement la requête SQL MS Access :
 * SELECT [T01 Articles].ord, [T46 Abimès].CodeArticle, 
 *        Sum([T46 Abimès].Qte) AS SommeDeQte, 
 *        Sum([T46 Abimès].Vqte) AS SommeDeVqte
 * FROM [T46 Abimès] INNER JOIN [T01 Articles] ON [T46 Abimès].CodeArticle = [T01 Articles].CodeArticle
 * WHERE ((([T46 Abimès].DateAbime) Between [Formulaires]![F46 Recapitulaif des Abimés]![Datedebut] And [Formulaires]![F46 Recapitulaif des Abimés]![Datefin]))
 * GROUP BY [T01 Articles].ord, [T46 Abimès].CodeArticle
 * ORDER BY [T01 Articles].ord;
 */

export interface T46AbimeRecord {
  id?: string
  dateAbime: string       // jj/mm/aaaa
  codeArticle: string     // C1010, C1035...
  article: string         // Désignation
  qte: number             // Quantité abîmée (en unité)
  prixUnitaire: number    // Prix unitaire d'achat
  vqte: number            // Valeur = qte * prixUnitaire
  ord: number             // [T01 Articles].ord
  motif?: string          // Cause de l'avarie (casse dépôt, fuite, carton écrasé...)
}

export interface AbimeRecapRow {
  ord: number
  codeArticle: string
  article: string
  sommeDeQte: number      // Sum([T46 Abimès].Qte)
  sommeDeVqte: number     // Sum([T46 Abimès].Vqte)
  prixMoyen: number
}

export interface AbimesSummaryResult {
  dateDebut: string
  dateFin: string
  lignes: AbimeRecapRow[]
  totalQte: number
  totalValeur: number
}

export function normalizeDateAbime(d?: string): string {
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

/**
 * Données réelles Danone Nador de référence pour les abîmés
 */
export const SEED_ABIMES_RECORDS: T46AbimeRecord[] = [
  { id: 'ab-1', dateAbime: '04/11/2026', ord: 1, codeArticle: 'C1010', article: 'LAIT DE CROISSANCE 500ML', qte: 1, prixUnitaire: 7.20, vqte: 7.20, motif: 'Fuite bouchon à la manutention' },
  { id: 'ab-2', dateAbime: '04/11/2026', ord: 2, codeArticle: 'C1035', article: 'LP SALIM ELO 47CL', qte: 8, prixUnitaire: 3.40, vqte: 27.20, motif: 'Sachet percé en caisse' },
  { id: 'ab-3', dateAbime: '04/11/2026', ord: 3, codeArticle: 'C1116', article: 'CENTRALE JIBI', qte: 2, prixUnitaire: 3.55, vqte: 7.10, motif: 'Déchirure opercule' },
  { id: 'ab-4', dateAbime: '04/11/2026', ord: 4, codeArticle: 'C1187', article: 'LAIT UHT SALIM 1L', qte: 5, prixUnitaire: 9.80, vqte: 49.00, motif: 'Écrasement brique transport' },
  { id: 'ab-5', dateAbime: '04/11/2026', ord: 5, codeArticle: 'C1189', article: 'LAIT UHT ENTIER SALIM 1/2L', qte: 2, prixUnitaire: 5.60, vqte: 11.20, motif: 'Carton humide' },
  { id: 'ab-6', dateAbime: '04/11/2026', ord: 6, codeArticle: 'C1192', article: 'LAIT UHT ENTIER SALIM 1L', qte: 4, prixUnitaire: 10.10, vqte: 40.40, motif: 'Coin écorné' },
  { id: 'ab-7', dateAbime: '04/11/2026', ord: 7, codeArticle: 'C1229', article: 'DANUP BUBBLES', qte: 1, prixUnitaire: 6.90, vqte: 6.90, motif: 'Bouteille fissurée' },
  { id: 'ab-8', dateAbime: '04/11/2026', ord: 8, codeArticle: 'C1244', article: "P'TIT DANUP 130 G", qte: 6, prixUnitaire: 2.70, vqte: 16.20, motif: 'Caisse tombée' },
  { id: 'ab-9', dateAbime: '04/11/2026', ord: 9, codeArticle: 'C1247', article: 'DANONE ASSIRI SACHET 20', qte: 15, prixUnitaire: 2.20, vqte: 33.00, motif: 'Perforation sachets' },
  { id: 'ab-10', dateAbime: '04/11/2026', ord: 10, codeArticle: 'C1267', article: 'DANONE MAX 250G', qte: 3, prixUnitaire: 4.60, vqte: 13.80, motif: 'Déformation pot' },
  { id: 'ab-11', dateAbime: '04/11/2026', ord: 11, codeArticle: 'C1280', article: 'ACTIMEL 100G', qte: 2, prixUnitaire: 3.25, vqte: 6.50, motif: 'Opercule décollé' },
  { id: 'ab-12', dateAbime: '04/11/2026', ord: 12, codeArticle: 'C1286', article: 'DANONE MAX 440G', qte: 3, prixUnitaire: 5.20, vqte: 15.60, motif: 'Choc chargement' },
  { id: 'ab-13', dateAbime: '04/11/2026', ord: 13, codeArticle: 'C1303', article: 'DANONE A BOIRE 170 g', qte: 10, prixUnitaire: 2.80, vqte: 28.00, motif: 'Écrasement palette' },
  { id: 'ab-14', dateAbime: '04/11/2026', ord: 14, codeArticle: 'C1362', article: 'DANAO 240 ML', qte: 2, prixUnitaire: 4.35, vqte: 8.70, motif: 'Bouteille percée' },
  { id: 'ab-15', dateAbime: '04/11/2026', ord: 15, codeArticle: 'C1401', article: 'ASSIRI TETRA 440G', qte: 5, prixUnitaire: 5.15, vqte: 25.75, motif: 'Casier coincé' },
  { id: 'ab-16', dateAbime: '04/11/2026', ord: 16, codeArticle: 'C2001', article: 'JAMILA GRENADINE', qte: 18, prixUnitaire: 2.20, vqte: 39.60, motif: 'Corbeille cassée' },
  { id: 'ab-17', dateAbime: '04/11/2026', ord: 17, codeArticle: 'C3000', article: 'DANONE ASSIL 110G', qte: 22, prixUnitaire: 2.20, vqte: 48.40, motif: 'Rangée de pots écrasée' },
  { id: 'ab-18', dateAbime: '04/11/2026', ord: 18, codeArticle: 'C3330', article: 'ACTIVIA BRASSE CEREALE', qte: 8, prixUnitaire: 2.60, vqte: 20.80, motif: 'Chute de paquet' },
  { id: 'ab-19', dateAbime: '04/11/2026', ord: 19, codeArticle: 'C6505', article: 'DANETTE CREME CHOCOLA', qte: 7, prixUnitaire: 2.20, vqte: 15.40, motif: 'Pot fendu' },
  { id: 'ab-20', dateAbime: '04/11/2026', ord: 20, codeArticle: 'C6528', article: 'DANETTE FLAN N,CARAMEL', qte: 11, prixUnitaire: 2.20, vqte: 24.20, motif: 'Écrasement' },
  { id: 'ab-21', dateAbime: '04/11/2026', ord: 21, codeArticle: 'C7033', article: 'DANINO FRAISE 40G', qte: 12, prixUnitaire: 1.35, vqte: 16.20, motif: 'Barquette ouverte' },
  { id: 'ab-22', dateAbime: '04/11/2026', ord: 22, codeArticle: 'F9300', article: 'JEBLI', qte: 3, prixUnitaire: 13.00, vqte: 39.00, motif: 'Couvercle détaché' },
]

/**
 * Exécute la requête SQL MS Access [F46 Recapitulaif des Abimés] :
 */
export function executeAbimesRecapQuery(
  rawRecords: T46AbimeRecord[] = SEED_ABIMES_RECORDS,
  dateDebut: string = '01/11/2026',
  dateFin: string = '04/11/2026'
): AbimesSummaryResult {
  const deb = normalizeDateAbime(dateDebut)
  const fin = normalizeDateAbime(dateFin)

  const recordsFiltres = rawRecords.filter((r) => {
    const dStr = normalizeDateAbime(r.dateAbime)
    return (!deb || dStr >= deb) && (!fin || dStr <= fin)
  })

  // GROUP BY [T01 Articles].ord, [T46 Abimès].CodeArticle
  const groupMap = new Map<string, AbimeRecapRow>()

  recordsFiltres.forEach((r) => {
    const key = r.codeArticle
    const existing = groupMap.get(key)
    const q = Number(r.qte || 0)
    const v = Number(r.vqte || q * r.prixUnitaire)

    if (!existing) {
      groupMap.set(key, {
        ord: r.ord || 999,
        codeArticle: r.codeArticle,
        article: r.article,
        sommeDeQte: q,
        sommeDeVqte: v,
        prixMoyen: q > 0 ? v / q : r.prixUnitaire,
      })
    } else {
      existing.sommeDeQte += q
      existing.sommeDeVqte += v
      existing.prixMoyen = existing.sommeDeQte > 0 ? existing.sommeDeVqte / existing.sommeDeQte : existing.prixMoyen
    }
  })

  const lignes = Array.from(groupMap.values()).sort((a, b) => a.ord - b.ord)
  const totalQte = lignes.reduce((acc, c) => acc + c.sommeDeQte, 0)
  const totalValeur = Number(lignes.reduce((acc, c) => acc + c.sommeDeVqte, 0).toFixed(2))

  return {
    dateDebut,
    dateFin,
    lignes,
    totalQte,
    totalValeur,
  }
}

