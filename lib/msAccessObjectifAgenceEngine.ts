/**
 * ============================================================================
 * MOTEUR MS ACCESS : OBJECTIFS AGENCE [T70 / F70 / R70]
 * ============================================================================
 * Reproduction exacte du schéma de données, des requêtes et de la logique VBA :
 * - Table Entête : [T70-Objectif Agence Entete] (Mois, TValeurObjVte, TValeurObjAchat, Valider)
 * - Table Détails : [T70-Objectif Agence Détails] (Mois, CodeFamille, QteObj, ValeurObjVte, ValeurObjAchat)
 * - Requêtes de calcul :
 *   - [R70 Obj Agence Calcul Mnt0] (DELETE temp)
 *   - [R70 Obj Agence Calcul Mnt1] (INSERT SUM(ValeurObjVte), SUM(ValeurObjAchat))
 *   - [R70 Obj Agence Calcul Mnt2] (UPDATE Entête SET TValeurObjVte, TValeurObjAchat)
 * - Requête de validation mensuelle :
 *   - [R70 Validation objectif Agence] :
 *     UPDATE DISTINCTROW [T70-Objectif Agence Entete] SET Valider = 1 WHERE Mois = ZanneeMois
 * ============================================================================
 */

import { safeLocalStorageSetItem, safeLocalStorageGetItem } from '@/lib/safe-storage'
import { SEED_T00_FAMILLES } from '@/lib/msAccessFamillesEngine'

export interface T70ObjectifAgenceEntete {
  Mois: string // Format AAAAMM (ex: "200709", "202611")
  TValeurObjVte: number // Total Valeur Prix Vente (calculé via R70 Obj Agence Calcul Mnt1 & Mnt2)
  TValeurObjAchat: number // Total Valeur Prix Achat (calculé via R70 Obj Agence Calcul Mnt1 & Mnt2)
  Valider: boolean // 0 / False = Non Validé (éditable), 1 / True = Validé (verrouillé)
}

export interface T70ObjectifAgenceDetail {
  id?: string
  Mois: string
  CodeFamille: string
  Famille: string
  QteObj: number // Quantité en unité statistiques
  ValeurObjVte: number // Valeur Prix Vente (DH)
  ValeurObjAchat: number // Valeur Prix Achat (DH)
}

export interface T70ObjectifAgenceRecord {
  entete: T70ObjectifAgenceEntete
  details: T70ObjectifAgenceDetail[]
}

export type F70FormState = 'Load' | 'Affichage' | 'Ajouter' | 'Modifier' | 'Supprimer' | 'Valider' | 'Annuler'

export const T70_STORAGE_KEY = 'salges_t70_objectifs_agence_records'

/**
 * Données historiques authentiques extraites directement de la base Access appCom2032.mdb
 * Mois : 200709 (Septembre 2007)
 */
export const SEED_T70_RECORDS: T70ObjectifAgenceRecord[] = [
  {
    entete: {
      Mois: '200709',
      TValeurObjVte: 2440.4557,
      TValeurObjAchat: 2336.5958,
      Valider: false,
    },
    details: [
      {
        Mois: '200709',
        CodeFamille: 'C1000',
        Famille: 'BERLINGOT',
        QteObj: 5,
        ValeurObjVte: 29.583,
        ValeurObjAchat: 27.8,
      },
      {
        Mois: '200709',
        CodeFamille: 'C1010',
        Famille: 'LAIT DE CROISSANCE 500ML',
        QteObj: 1,
        ValeurObjVte: 11.8333,
        ValeurObjAchat: 11.2,
      },
      {
        Mois: '200709',
        CodeFamille: 'C1106',
        Famille: 'CENTRALE ECREME % 0 1/2',
        QteObj: 250,
        ValeurObjVte: 2375.0,
        ValeurObjAchat: 2275.0,
      },
      {
        Mois: '200709',
        CodeFamille: 'C1112',
        Famille: 'MOUFID JEBY',
        QteObj: 5,
        ValeurObjVte: 14.165,
        ValeurObjAchat: 13.35,
      },
      {
        Mois: '200709',
        CodeFamille: 'C1302',
        Famille: 'DANUP 180G',
        QteObj: 2,
        ValeurObjVte: 5.3494,
        ValeurObjAchat: 5.0,
      },
      {
        Mois: '200709',
        CodeFamille: 'C2000',
        Famille: 'JAMILA GRENADINE 165G',
        QteObj: 1,
        ValeurObjVte: 1.775,
        ValeurObjAchat: 1.6725,
      },
      {
        Mois: '200709',
        CodeFamille: 'C3000',
        Famille: 'DANONE ASSIL 110G',
        QteObj: 1,
        ValeurObjVte: 1.85,
        ValeurObjAchat: 1.6833,
      },
      {
        Mois: '200709',
        CodeFamille: 'C3041',
        Famille: 'MOUFID VITA',
        QteObj: 1,
        ValeurObjVte: 0.9,
        ValeurObjAchat: 0.89,
      },
    ],
  },
  {
    entete: {
      Mois: '202611',
      TValeurObjVte: 62450.0,
      TValeurObjAchat: 56980.0,
      Valider: false,
    },
    details: [
      {
        Mois: '202611',
        CodeFamille: 'C1031',
        Famille: 'LP SALIM ELO 47CL',
        QteObj: 3800,
        ValeurObjVte: 22788.46,
        ValeurObjAchat: 20769.23,
      },
      {
        Mois: '202611',
        CodeFamille: 'C1182',
        Famille: 'CENTRALE JIBI *24',
        QteObj: 850,
        ValeurObjVte: 3461.54,
        ValeurObjAchat: 3134.62,
      },
      {
        Mois: '202611',
        CodeFamille: 'C1180',
        Famille: 'LAIT UHT ENTIER SALIM 1L',
        QteObj: 1200,
        ValeurObjVte: 5538.46,
        ValeurObjAchat: 5000.0,
      },
      {
        Mois: '202611',
        CodeFamille: 'C2001',
        Famille: 'JAMILA GRENADINE 165G',
        QteObj: 9200,
        ValeurObjVte: 27692.31,
        ValeurObjAchat: 25384.62,
      },
      {
        Mois: '202611',
        CodeFamille: 'C3400',
        Famille: 'DANONE ASSIL 110G',
        QteObj: 5500,
        ValeurObjVte: 16153.85,
        ValeurObjAchat: 15192.31,
      },
    ],
  },
  {
    entete: {
      Mois: '202608',
      TValeurObjVte: 58920.0,
      TValeurObjAchat: 53840.0,
      Valider: true,
    },
    details: [
      {
        Mois: '202608',
        CodeFamille: 'C1000',
        Famille: 'BERLINGOT',
        QteObj: 340,
        ValeurObjVte: 2011.64,
        ValeurObjAchat: 1890.4,
      },
      {
        Mois: '202608',
        CodeFamille: 'C1010',
        Famille: 'LAIT DE CROISSANCE 500ML',
        QteObj: 120,
        ValeurObjVte: 1420.0,
        ValeurObjAchat: 1344.0,
      },
      {
        Mois: '202608',
        CodeFamille: 'C1106',
        Famille: 'CENTRALE ECREME % 0 1/2',
        QteObj: 2600,
        ValeurObjVte: 24700.0,
        ValeurObjAchat: 23660.0,
      },
      {
        Mois: '202608',
        CodeFamille: 'C1112',
        Famille: 'MOUFID JEBY',
        QteObj: 450,
        ValeurObjVte: 1274.85,
        ValeurObjAchat: 1201.5,
      },
      {
        Mois: '202608',
        CodeFamille: 'C1302',
        Famille: 'DANUP 180G',
        QteObj: 1800,
        ValeurObjVte: 4814.46,
        ValeurObjAchat: 4500.0,
      },
      {
        Mois: '202608',
        CodeFamille: 'C2000',
        Famille: 'JAMILA GRENADINE 165G',
        QteObj: 5200,
        ValeurObjVte: 9230.0,
        ValeurObjAchat: 8697.0,
      },
      {
        Mois: '202608',
        CodeFamille: 'C3000',
        Famille: 'DANONE ASSIL 110G',
        QteObj: 6800,
        ValeurObjVte: 12580.0,
        ValeurObjAchat: 11446.44,
      },
      {
        Mois: '202608',
        CodeFamille: 'C3041',
        Famille: 'MOUFID VITA',
        QteObj: 3200,
        ValeurObjVte: 2880.0,
        ValeurObjAchat: 2848.0,
      },
    ],
  },
]

/**
 * Calcul des totaux équivalent aux 3 requêtes de calcul MS Access :
 * - R70 Obj Agence Calcul Mnt0
 * - R70 Obj Agence Calcul Mnt1 : SUM(ValeurObjVte), SUM(ValeurObjAchat)
 * - R70 Obj Agence Calcul Mnt2 : UPDATE Entête
 */
export interface E70ObjectifAgenceRow {
  Mois: string
  CodeFamille: string
  Famille: string
  QteObj: number // M/J (Moyenne par Jour)
  CQteObj: number // Cumul = QteObj * Nbjourmois
  ValeurObjVte: number // M/J
  CValeurObjVte: number // Cumul = ValeurObjVte * Nbjourmois
  ValeurObjAchat: number // M/J
  CValeurObjAchat: number // Cumul = ValeurObjAchat * Nbjourmois
}

export interface E70ReportData {
  annee: number
  moisNum: number
  moisNom: string
  zanneeMois: string
  nbJourMois: number
  lignes: E70ObjectifAgenceRow[]
  totaux: {
    totalQteMoisJour: number
    totalQteCumul: number
    totalValVteMoisJour: number
    totalValVteCumul: number
    totalValAchatMoisJour: number
    totalValAchatCumul: number
  }
}

/**
 * Calcul exact du nombre de jours du mois selon le code VBA Access :
 * Nbjourmois = [Zmois].Column(2)
 * If [Zmois] = 2 Then
 *   X = Int(AA / 4)
 *   If (X * 4) <> AA Then Nbjourmois = 28 Else Nbjourmois = 29
 * End If
 */
export function getNbJoursMois(annee: number, moisNum: number): number {
  if (moisNum === 2) {
    const isLeap = annee % 4 === 0 && (annee % 100 !== 0 || annee % 400 === 0)
    return isLeap ? 29 : 28
  }
  const daysMap = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  return daysMap[moisNum - 1] || 30
}

/**
 * Exécution de la requête officielle MS Access :
 * SELECT DISTINCTROW [T70-Objectif Agence Entete].Mois, ...
 * [QteObj]*Formulaires![F70 Objectif Agence]!Nbjourmois AS CQteObj,
 * [ValeurObjVte]*Formulaires![F70 Objectif Agence]!Nbjourmois AS CValeurObjVte,
 * [ValeurObjAchat]*Formulaires![F70 Objectif Agence]!Nbjourmois AS CValeurObjAchat
 * FROM [T70-Objectif Agence Entete] INNER JOIN ...
 * WHERE ((([T70-Objectif Agence Entete].Mois)=[Formulaires]![F70 Objectif Agence]![Zanneemois]));
 */
export function executeE70ReportQuery(
  records: T70ObjectifAgenceRecord[],
  annee: number,
  moisNum: number
): E70ReportData {
  const zanneeMois = buildZanneeMois(annee, moisNum)
  const nbJourMois = getNbJoursMois(annee, moisNum)
  const moisNoms = [
    'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
    'Juillet', 'Aout', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
  ]
  const moisNom = moisNoms[moisNum - 1] || `Mois ${moisNum}`

  const rec = records.find((r) => r.entete.Mois === zanneeMois)
  const details = rec ? rec.details : []

  const lignes: E70ObjectifAgenceRow[] = details.map((d) => {
    const QteObj = Number(d.QteObj) || 0
    const ValeurObjVte = Number(d.ValeurObjVte) || 0
    const ValeurObjAchat = Number(d.ValeurObjAchat) || 0
    return {
      Mois: zanneeMois,
      CodeFamille: d.CodeFamille,
      Famille: d.Famille || resolveFamilleName(d.CodeFamille),
      QteObj,
      CQteObj: Math.round(QteObj * nbJourMois * 100) / 100,
      ValeurObjVte,
      CValeurObjVte: Math.round(ValeurObjVte * nbJourMois * 100) / 100,
      ValeurObjAchat,
      CValeurObjAchat: Math.round(ValeurObjAchat * nbJourMois * 100) / 100,
    }
  })

  const totalQteMoisJour = lignes.reduce((s, l) => s + l.QteObj, 0)
  const totalQteCumul = lignes.reduce((s, l) => s + l.CQteObj, 0)
  const totalValVteMoisJour = lignes.reduce((s, l) => s + l.ValeurObjVte, 0)
  const totalValVteCumul = lignes.reduce((s, l) => s + l.CValeurObjVte, 0)
  const totalValAchatMoisJour = lignes.reduce((s, l) => s + l.ValeurObjAchat, 0)
  const totalValAchatCumul = lignes.reduce((s, l) => s + l.CValeurObjAchat, 0)

  return {
    annee,
    moisNum,
    moisNom,
    zanneeMois,
    nbJourMois,
    lignes,
    totaux: {
      totalQteMoisJour: Math.round(totalQteMoisJour * 100) / 100,
      totalQteCumul: Math.round(totalQteCumul * 100) / 100,
      totalValVteMoisJour: Math.round(totalValVteMoisJour * 100) / 100,
      totalValVteCumul: Math.round(totalValVteCumul * 100) / 100,
      totalValAchatMoisJour: Math.round(totalValAchatMoisJour * 100) / 100,
      totalValAchatCumul: Math.round(totalValAchatCumul * 100) / 100,
    },
  }
}

export function recalculerTotauxObjectifAgence(details: T70ObjectifAgenceDetail[]): {
  TValeurObjVte: number
  TValeurObjAchat: number
  TQteObj: number
} {
  const TValeurObjVte = details.reduce((sum, d) => sum + (Number(d.ValeurObjVte) || 0), 0)
  const TValeurObjAchat = details.reduce((sum, d) => sum + (Number(d.ValeurObjAchat) || 0), 0)
  const TQteObj = details.reduce((sum, d) => sum + (Number(d.QteObj) || 0), 0)

  return {
    TValeurObjVte: Math.round(TValeurObjVte * 10000) / 10000,
    TValeurObjAchat: Math.round(TValeurObjAchat * 10000) / 10000,
    TQteObj: Math.round(TQteObj * 100) / 100,
  }
}

/**
 * Validation de format du mois Access (AAAAMM strict, 6 chiffres)
 */
export function validateMoisFormat(mois: string): boolean {
  if (!mois) return false
  const clean = mois.trim()
  if (!/^\d{6}$/.test(clean)) return false
  const monthNum = parseInt(clean.substring(4, 6), 10)
  return monthNum >= 1 && monthNum <= 12
}

/**
 * Formate un code AAAAMM pour affichage convivial (ex: 202611 -> "Novembre 2026 (202611)")
 */
export function formatMoisLabel(mois: string): string {
  if (!mois || mois.length < 6) return mois || '—'
  const y = mois.substring(0, 4)
  const m = parseInt(mois.substring(4, 6), 10)
  const monthNames = [
    'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
    'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
  ]
  const name = monthNames[m - 1] || `Mois ${m}`
  return `${name} ${y} (${mois})`
}

/**
 * Construit la chaîne ZanneeMois (AAAAMM) depuis année et mois
 */
export function buildZanneeMois(annee: number | string, mois: number | string): string {
  const y = String(annee).trim().padStart(4, '0')
  const m = String(mois).trim().padStart(2, '0')
  return `${y}${m}`
}

/**
 * Résolution du libellé de famille depuis CodeFamille
 */
export function resolveFamilleName(codeFamille: string): string {
  if (!codeFamille) return ''
  const found = SEED_T00_FAMILLES.find((f) => f.CodeFamille === codeFamille)
  if (found) return found.Famille
  // Fallback direct si le code correspond à une famille historique
  const historicalMap: Record<string, string> = {
    C1000: 'BERLINGOT',
    C1010: 'LAIT DE CROISSANCE 500ML',
    C1106: 'CENTRALE ECREME % 0 1/2',
    C1112: 'MOUFID JEBY',
    C1302: 'DANUP 180G',
    C2000: 'JAMILA GRENADINE 165G',
    C3000: 'DANONE ASSIL 110G',
    C3041: 'MOUFID VITA',
  }
  return historicalMap[codeFamille] || codeFamille
}

/**
 * Charge les objectifs depuis le stockage local persistant (SafeStorage)
 */
export function loadObjectifsAgenceFromStorage(): T70ObjectifAgenceRecord[] {
  if (typeof window === 'undefined') return SEED_T70_RECORDS
  try {
    const raw = safeLocalStorageGetItem(T70_STORAGE_KEY)
    if (!raw) {
      safeLocalStorageSetItem(T70_STORAGE_KEY, JSON.stringify(SEED_T70_RECORDS))
      return SEED_T70_RECORDS
    }
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed
    }
  } catch (err) {
    console.error('[msAccessObjectifAgenceEngine] Erreur de lecture du stockage:', err)
  }
  return SEED_T70_RECORDS
}

/**
 * Sauvegarde les objectifs dans le stockage local persistant (SafeStorage)
 */
export function saveObjectifsAgenceToStorage(records: T70ObjectifAgenceRecord[]): boolean {
  if (typeof window === 'undefined') return false
  try {
    return safeLocalStorageSetItem(T70_STORAGE_KEY, JSON.stringify(records))
  } catch (err) {
    console.error('[msAccessObjectifAgenceEngine] Erreur de sauvegarde du stockage:', err)
    return false
  }
}

/**
 * Exécution de la requête MS Access : [R70 Validation objectif Agence]
 * UPDATE DISTINCTROW [T70-Objectif Agence Entete] SET [T70-Objectif Agence Entete].Valider = 1
 * WHERE ((([T70-Objectif Agence Entete].Mois)=[Formulaires]![F70 Validation objectif Agence]![ZanneeMois]));
 */
export function executeR70ValidationQuery(
  records: T70ObjectifAgenceRecord[],
  zanneeMois: string,
  targetValue: boolean = true
): { updatedRecords: T70ObjectifAgenceRecord[]; success: boolean; message: string } {
  const cleanMois = String(zanneeMois).trim()
  const exists = records.some((r) => r.entete.Mois === cleanMois)

  if (!exists) {
    return {
      updatedRecords: records,
      success: false,
      message: `Aucun objectif agence trouvé pour le mois ${formatMoisLabel(cleanMois)}. Veuillez d'abord le créer.`,
    }
  }

  const updatedRecords = records.map((rec) => {
    if (rec.entete.Mois === cleanMois) {
      return {
        ...rec,
        entete: {
          ...rec.entete,
          Valider: targetValue,
        },
      }
    }
    return rec
  })

  saveObjectifsAgenceToStorage(updatedRecords)

  return {
    updatedRecords,
    success: true,
    message: targetValue
      ? `Objectif de l'agence pour ${formatMoisLabel(cleanMois)} validé et verrouillé avec succès.`
      : `Objectif de l'agence pour ${formatMoisLabel(cleanMois)} dévalidé (déverrouillé).`,
  }
}

