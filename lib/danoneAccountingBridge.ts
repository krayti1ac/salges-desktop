// lib/danoneAccountingBridge.ts
/**
 * SALGES ERP - Pont Comptable Fournisseur Centrale Danone
 * يربط بيانات المطابقة (85 فاتورة + 27 شيكاً بنكياً) مع:
 * 1. تسديدات الموردين (c-fournisseurs / cf-reg)
 * 2. مركز المقاصة والتسوية (c-lettrage / cl-clients & cdl-clients)
 * 3. محفظة الشيكات والبنك الشعبي (c-banques / cc-suivi & cb-ops)
 * 4. كشف حساب المورد التفصيلي (s-tiers-hub / s-tiere)
 */

import {
  INITIAL_SUIVI_DANONE,
  type SuiviInvoiceRecord,
  type SuiviPaymentRecord,
} from '@/lib/danone-suivi-data'
import { safeLocalStorageGetItem, safeLocalStorageSetItem } from '@/lib/safe-storage'

export const DANONE_LETTRAGE_STORAGE_KEY = 'salges_danone_lettrage_state_v1'

export interface SupplierReglementRecord {
  id: string
  codeLettrage: string        // ex: "AA", "AB", ..., "BA"
  refPaiement: string         // ex: "BP_2101583"
  fournisseur: string         // "CENTRALE DANONE"
  depositaire: string         // "AAJJA~4358 /NADOR"
  mode: 'CHÈQUE' | 'EFFET' | 'VIREMENT' | 'ESPÈCE'
  banque: string              // "Banque Populaire (BP)"
  dateOperation: string       // "2026-09-01"
  montantReglement: number    // Montant du chèque (DH)
  montantImpute: number       // Somme des factures lettrées
  resteAImputer: number       // Écart (0.00 DH si rapproché)
  facturesLiees: string[]     // ["26/009205248", ...]
  lettre: boolean             // true = Rapproché / Lettré
}

export interface ExtraitCompteTiersRow {
  id: string
  dateOperation: string
  typePiece: 'FACTURE_ACHAT' | 'REGLEMENT_CHEQUE'
  numeroPiece: string         // N° Facture ou Réf Chèque BP
  libelle: string
  codeLettrage: string
  debit: number               // Montant Facture
  credit: number              // Montant Paiement Chèque
  soldeProgressif: number     // Cumul (Débit - Crédit)
  lettre: boolean
}

export interface DanoneAccountingSummary {
  fournisseur: string
  depositaire: string
  periode: string
  totalDebitFactures: number
  totalCreditPaiements: number
  soldeActuel: number
  tauxLettragePct: number
  reglements: SupplierReglementRecord[]
  factures: Array<SuiviInvoiceRecord & { codeLettrage: string; lettre: boolean }>
  extraitCompte: ExtraitCompteTiersRow[]
}

/**
 * توليد كود مقاصة أبجدي على طريقة MS Access / SAGE (AA, AB, AC ... AZ, BA)
 */
export function generateLettrageCode(index: number): string {
  const first = String.fromCharCode(65 + Math.floor(index / 26))
  const second = String.fromCharCode(65 + (index % 26))
  return `${first}${second}`
}

/**
 * تحميل حالة المقاصة (Lettrage / Délettrage) مع الحفاظ على البيانات الأصلية
 */
export function loadDanoneAccountingState(): DanoneAccountingSummary {
  let unlettredRefs: string[] = []
  if (typeof window !== 'undefined') {
    const saved = safeLocalStorageGetItem(DANONE_LETTRAGE_STORAGE_KEY)
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed.unlettredRefs)) {
          unlettredRefs = parsed.unlettredRefs
        }
      } catch {}
    }
  }

  const unlettredSet = new Set(unlettredRefs)
  const refToLettrageCode = new Map<string, string>()

  const reglements: SupplierReglementRecord[] = INITIAL_SUIVI_DANONE.payments.map(
    (pmt: SuiviPaymentRecord, idx: number) => {
      const code = generateLettrageCode(idx)
      const isLettre = !unlettredSet.has(pmt.refPaiement)
      if (isLettre) {
        refToLettrageCode.set(pmt.refPaiement, code)
      }

      return {
        id: pmt.id,
        codeLettrage: isLettre ? code : '',
        refPaiement: pmt.refPaiement,
        fournisseur: INITIAL_SUIVI_DANONE.fournisseur,
        depositaire: INITIAL_SUIVI_DANONE.depositaire,
        mode: 'CHÈQUE',
        banque: pmt.banque,
        dateOperation: pmt.dateOperation,
        montantReglement: pmt.montantPaiementReleve,
        montantImpute: isLettre ? pmt.totalFactures : 0,
        resteAImputer: isLettre ? pmt.ecart : pmt.montantPaiementReleve,
        facturesLiees: isLettre ? pmt.factures : [],
        lettre: isLettre,
      }
    }
  )

  const factures = INITIAL_SUIVI_DANONE.invoices.map((inv: SuiviInvoiceRecord) => {
    const code = refToLettrageCode.get(inv.refPaiement) || ''
    return {
      ...inv,
      codeLettrage: code,
      lettre: Boolean(code),
    }
  })

  // بناء كشف حساب المورد التراكمي (Extrait de Compte Tiers) مرتباً بالتاريخ
  const rawMovements: Omit<ExtraitCompteTiersRow, 'soldeProgressif'>[] = []

  factures.forEach((f) => {
    rawMovements.push({
      id: `mvt-fac-${f.id}`,
      dateOperation: f.dateOperation,
      typePiece: 'FACTURE_ACHAT',
      numeroPiece: f.factureFormatee,
      libelle: `Facture Achat Danone N° ${f.factureFormatee} (${f.observations})`,
      codeLettrage: f.codeLettrage,
      debit: f.montantFacture,
      credit: 0,
      lettre: f.lettre,
    })
  })

  reglements.forEach((r) => {
    rawMovements.push({
      id: `mvt-reg-${r.id}`,
      dateOperation: r.dateOperation,
      typePiece: 'REGLEMENT_CHEQUE',
      numeroPiece: r.refPaiement,
      libelle: `Règlement Chèque ${r.banque} N° ${r.refPaiement} (${r.facturesLiees.length} fact.)`,
      codeLettrage: r.codeLettrage,
      debit: 0,
      credit: r.montantReglement,
      lettre: r.lettre,
    })
  })

  rawMovements.sort((a, b) => {
    if (a.dateOperation !== b.dateOperation) {
      return a.dateOperation.localeCompare(b.dateOperation)
    }
    // في نفس اليوم: الفواتير أولاً ثم الشيك المسدد لها
    return a.typePiece === 'FACTURE_ACHAT' ? -1 : 1
  })

  let runningSolde = 0
  const extraitCompte: ExtraitCompteTiersRow[] = rawMovements.map((m) => {
    runningSolde = Number((runningSolde + m.debit - m.credit).toFixed(2))
    return {
      ...m,
      soldeProgressif: runningSolde,
    }
  })

  const lettredCount = factures.filter((f) => f.lettre).length
  const tauxLettragePct =
    factures.length > 0 ? Math.round((lettredCount / factures.length) * 100) : 100

  return {
    fournisseur: INITIAL_SUIVI_DANONE.fournisseur,
    depositaire: INITIAL_SUIVI_DANONE.depositaire,
    periode: INITIAL_SUIVI_DANONE.periode,
    totalDebitFactures: INITIAL_SUIVI_DANONE.totalMontantFacture,
    totalCreditPaiements: INITIAL_SUIVI_DANONE.totalMontantPaiement,
    soldeActuel: INITIAL_SUIVI_DANONE.soldeCloture,
    tauxLettragePct,
    reglements,
    factures,
    extraitCompte,
  }
}

/**
 * فك ارتباط مقاصة شيك (Délettrage) أو إعادة ربطه (Lettrage)
 */
export function toggleDanonePaymentLettrage(refPaiement: string): DanoneAccountingSummary {
  if (typeof window !== 'undefined') {
    let unlettredRefs: string[] = []
    const saved = safeLocalStorageGetItem(DANONE_LETTRAGE_STORAGE_KEY)
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed.unlettredRefs)) {
          unlettredRefs = parsed.unlettredRefs
        }
      } catch {}
    }

    if (unlettredRefs.includes(refPaiement)) {
      unlettredRefs = unlettredRefs.filter((r) => r !== refPaiement)
    } else {
      unlettredRefs.push(refPaiement)
    }

    safeLocalStorageSetItem(
      DANONE_LETTRAGE_STORAGE_KEY,
      JSON.stringify({ unlettredRefs, updatedAt: new Date().toISOString() })
    )

    // إرسال إشعار لحظي لتحديث كافة الشاشات المفتوحة
    window.dispatchEvent(
      new CustomEvent('salges_danone_lettrage_updated', {
        detail: { refPaiement, unlettredRefs },
      })
    )
  }
  return loadDanoneAccountingState()
}

