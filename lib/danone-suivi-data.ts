import rawSuivi from './danone-suivi-09-2026.json'

export interface SuiviInvoiceRecord {
  id: string
  dateOperation: string
  rawDate: string
  clientCode: string
  annee: string
  factureNumero: string
  factureFormatee: string
  montantFacture: number
  paiementInclus: boolean
  montantPaiement: number
  modePaiement: string
  refPaiement: string
  banque: string
  observations: string
  statut: 'Réglée' | 'En attente' | 'Écart'
}

export interface SuiviPaymentRecord {
  id: string
  refPaiement: string
  mode: string
  banque: string
  dateOperation: string
  totalFactures: number
  invoicesCount: number
  factures: string[]
  montantPaiementReleve: number
  ecart: number
  statut: string
}

export interface SuiviRapprochementData {
  depositaire: string
  periode: string
  fournisseur: string
  totalFacturesCount: number
  totalMontantFacture: number
  totalMontantPaiement: number
  soldeCloture: number
  paymentsCount: number
  payments: SuiviPaymentRecord[]
  invoices: SuiviInvoiceRecord[]
}

export const INITIAL_SUIVI_DANONE: SuiviRapprochementData = rawSuivi as unknown as SuiviRapprochementData

