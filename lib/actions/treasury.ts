'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { getCandidateFilePaths, readJsonSafely } from '@/lib/shared-paths'
import { DEFAULT_CHARGES } from '@/lib/user-charges'

export interface CaisseFormData {
  caisses: { id: string; name: string; code: string; balance: number }[]
  chargeCategories: string[]
}

async function readSharedFirstArray(filename: string): Promise<any[]> {
  for (const candidate of getCandidateFilePaths(filename)) {
    const raw = await readJsonSafely<any>(candidate, null)
    if (Array.isArray(raw) && raw.length > 0) return raw
    if (raw && typeof raw === 'object') {
      const nested = raw.items || raw.charges || raw.caisses || raw.clients || raw.suppliers || raw.agencies
      if (Array.isArray(nested) && nested.length > 0) return nested
    }
  }
  return []
}

async function getFallbackLettrageData() {
  const [sharedClients, sharedSuppliers] = await Promise.all([
    readSharedFirstArray('shared-clients-data.json'),
    readSharedFirstArray('shared-suppliers.json'),
  ])
  const clients = sharedClients
    .map((c: any) => ({
      id: String(c.id || c.code || ''),
      code: String(c.code || ''),
      name: String(c.name || c.nom || c.code || 'Client'),
    }))
    .filter((c) => c.id && c.name)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
  const suppliers = sharedSuppliers
    .map((s: any) => ({
      id: String(s.id || s.code || ''),
      code: String(s.code || ''),
      name: String(s.name || s.nom || s.code || 'Fournisseur'),
    }))
    .filter((s) => s.id && s.name)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
  return { clients, suppliers }
}

/**
 * Charge les entités pour le lettrage (clients et fournisseurs)
 */
export async function getLettrageFormData(): Promise<{
  clients: { id: string; code: string; name: string }[]
  suppliers: { id: string; code: string; name: string }[]
}> {
  try {
    const supabase = await createClient()
    const [clientsRes, suppliersRes] = await Promise.all([
      supabase.from('clients').select('id, code, name').order('name', { ascending: true }),
      supabase.from('suppliers').select('id, code, name').order('name', { ascending: true }),
    ])
    const dbClients = (clientsRes.data || [])
      .map((c: any) => ({ id: c.id, code: c.code || '', name: c.name }))
      .sort((a: any, b: any) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
    const dbSuppliers = (suppliersRes.data || [])
      .map((s: any) => ({ id: s.id, code: s.code || '', name: s.name }))
      .sort((a: any, b: any) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))

    if (dbClients.length > 0 && dbSuppliers.length > 0) {
      return { clients: dbClients, suppliers: dbSuppliers }
    }
    const fallback = await getFallbackLettrageData()
    return {
      clients: dbClients.length > 0 ? dbClients : fallback.clients,
      suppliers: dbSuppliers.length > 0 ? dbSuppliers : fallback.suppliers,
    }
  } catch (err) {
    console.error('getLettrageFormData error:', err)
    return getFallbackLettrageData()
  }
}

export interface IntercaisseInput {
  fromCaisse: string
  toCaisse: string
  date: string
  amount: number
  pieceNumber?: string
}

export interface RegularisationInput {
  caisseId: string
  type: 'Manque' | 'Ajout'
  date: string
  amount: number
  pieceNumber?: string
  compte?: string
}

export interface ChargeInput {
  caisseId: string
  typeCharge: string
  date: string
  amount: number
  pieceNumber?: string
}

export interface SoldeDepartInput {
  caisseId: string
  date: string
  amount: number
  pieceNumber?: string
}

export interface LettrageInvoiceItem {
  id: string
  pieceNo: string
  date: string
  totalHT: number
  totalTTC: number
  montantRegler: number
  montantARegler: number
  resteARegler: number
  selected: boolean
}

export interface LettragePaymentItem {
  id: string
  reference: string
  mode: string
  date: string
  montant: number
}

async function buildLocalCaisseFormData(): Promise<CaisseFormData> {
  const [sharedCaisses, sharedAgencies, sharedCharges] = await Promise.all([
    readSharedFirstArray('shared-caisses.json'),
    readSharedFirstArray('shared-agencies.json'),
    readSharedFirstArray('shared-charges.json'),
  ])

  const caisses: { id: string; name: string; code: string; balance: number }[] = []
  for (const c of sharedCaisses) {
    if (c.active === false) continue
    const id = String(c.id || c.codeCompte || c.nom || '')
    const name = String(c.nom || c.name || c.codeCompte || '')
    if (!id || !name) continue
    caisses.push({
      id,
      code: String(c.codeCompte || c.code || id),
      name,
      balance: Number(c.soldeInitial ?? c.balance ?? 0) || 0,
    })
  }
  if (caisses.length === 0) {
    caisses.push({ id: 'CAISSE_CENTRALE', code: 'CC', name: 'Caisse Centrale (Espèces)', balance: 0 })
    for (const a of sharedAgencies) {
      if (a.active === false) continue
      const label = String(a.nom || a.name || a.code || '')
      if (!label) continue
      caisses.push({
        id: String(a.id || label),
        code: String(a.code || ''),
        name: a.code && !label.includes(a.code) ? `${a.code}:${label}` : label,
        balance: 0,
      })
    }
  }

  const chargeSource = sharedCharges.length > 0 ? sharedCharges : DEFAULT_CHARGES
  const chargeCategories = chargeSource
    .filter((ch: any) => ch && ch.active !== false && (ch.nom || ch.name))
    .map((ch: any) => {
      const nom = String(ch.nom || ch.name).trim()
      const compte = String(ch.compte || '').trim()
      return compte && !nom.startsWith(compte) ? `${compte} ${nom}` : nom
    })

  return { caisses, chargeCategories }
}

/**
 * Charge les caisses et leurs soldes actuels
 */
export async function getCaisseFormData(): Promise<CaisseFormData> {
  try {
    const [supabase, localData] = await Promise.all([
      createClient(),
      buildLocalCaisseFormData(),
    ])

    const [agenciesRes, movementsRes] = await Promise.all([
      supabase.from('agencies').select('id, code, name').order('code', { ascending: true }),
      supabase.from('financial_movements').select('type, amount, description, reference_id'),
    ])

    const agencies = agenciesRes.data || []

    const caisses = agencies.length > 0
      ? [
          { id: 'CAISSE_CENTRALE', code: 'CC', name: 'Caisse Centrale (Espèces)', balance: 0 },
          ...agencies.map((a: any) => ({
            id: a.id,
            code: a.code || '',
            name: `${a.code}:${a.name}`,
            balance: 0,
          })),
        ]
      : localData.caisses

    // Calculer les soldes approximatifs à partir des mouvements
    const movements = movementsRes.data || []
    for (const caisse of caisses) {
      let balance = caisse.balance || 0
      for (const m of movements) {
        const amt = Number(m.amount || 0)
        if (m.reference_id === caisse.id || (m.description && m.description.includes(caisse.name))) {
          if (m.type.includes('IN') || m.type.includes('AJOUT') || m.type.includes('RECETTE')) {
            balance += amt
          } else if (m.type.includes('OUT') || m.type.includes('MANQUE') || m.type.includes('CHARGE')) {
            balance -= amt
          }
        }
      }
      caisse.balance = Math.round(balance * 100) / 100
    }

    return { caisses, chargeCategories: localData.chargeCategories }
  } catch (err) {
    console.error('getCaisseFormData error:', err)
    return buildLocalCaisseFormData()
  }
}

/**
 * Transfert intercaisse d'espèces
 */
export async function createIntercaisseTransfer(input: IntercaisseInput): Promise<{ success: boolean; error?: string }> {
  try {
    if (input.amount <= 0) {
      return { success: false, error: 'Montant invalide' }
    }
    if (!input.fromCaisse || !input.toCaisse) {
      return { success: false, error: 'Veuillez sélectionner les deux caisses' }
    }
    if (input.fromCaisse === input.toCaisse) {
      return { success: false, error: 'La caisse source et la caisse destination doivent être différentes' }
    }

    const supabase = await createClient()

    const piece = input.pieceNumber?.trim() || `TRF-CAISSE-${Date.now().toString().slice(-5)}`

    // Mouvement Débit Source
    await supabase.from('financial_movements').insert([
      {
        type: 'TRANSFERT_CAISSE_OUT',
        amount: input.amount,
        description: `Transfert vers ${input.toCaisse} (Pièce: ${piece})`,
        reference_id: input.fromCaisse.startsWith('CAISSE_') ? null : input.fromCaisse,
        reference_type: 'caisse',
        date: input.date || new Date().toISOString(),
      },
      {
        type: 'TRANSFERT_CAISSE_IN',
        amount: input.amount,
        description: `Transfert reçu depuis ${input.fromCaisse} (Pièce: ${piece})`,
        reference_id: input.toCaisse.startsWith('CAISSE_') ? null : input.toCaisse,
        reference_type: 'caisse',
        date: input.date || new Date().toISOString(),
      },
    ])

    revalidatePath('/admin/comptabilite/caisse')
    return { success: true }
  } catch (err) {
    console.error('createIntercaisseTransfer error:', err)
    return { success: false, error: 'Erreur lors du transfert intercaisse' }
  }
}

/**
 * Régularisation caisse (Écart en manque ou en ajout)
 */
export async function createCaisseRegularisation(input: RegularisationInput): Promise<{ success: boolean; error?: string }> {
  try {
    if (input.amount <= 0) {
      return { success: false, error: 'Montant invalide' }
    }
    if (!input.caisseId) {
      return { success: false, error: 'Veuillez sélectionner une caisse' }
    }

    const supabase = await createClient()
    const piece = input.pieceNumber?.trim() || `REG-${Date.now().toString().slice(-5)}`
    const moveType = input.type === 'Manque' ? 'REGUL_CAISSE_MANQUE' : 'REGUL_CAISSE_AJOUT'

    await supabase.from('financial_movements').insert({
      type: moveType,
      amount: input.amount,
      description: `Régularisation (${input.type}) - Compte: ${input.compte || 'Écart Caisse'} (Pièce: ${piece})`,
      reference_id: input.caisseId.startsWith('CAISSE_') ? null : input.caisseId,
      reference_type: 'caisse',
      date: input.date || new Date().toISOString(),
    })

    revalidatePath('/admin/comptabilite/caisse')
    return { success: true }
  } catch (err) {
    console.error('createCaisseRegularisation error:', err)
    return { success: false, error: 'Erreur lors de la régularisation' }
  }
}

/**
 * Saisie charge / décaissement
 */
export async function createCaisseCharge(input: ChargeInput): Promise<{ success: boolean; error?: string }> {
  try {
    if (input.amount <= 0) {
      return { success: false, error: 'Montant invalide' }
    }

    const supabase = await createClient()
    const piece = input.pieceNumber?.trim() || `CHG-${Date.now().toString().slice(-5)}`

    // Enregistrement dans expenses
    await supabase.from('expenses').insert({
      category: input.typeCharge,
      amount: input.amount,
      date: input.date || new Date().toISOString().split('T')[0],
      description: `Décaissement Pièce: ${piece}`,
    })

    // Enregistrement dans financial_movements
    await supabase.from('financial_movements').insert({
      type: 'CHARGE_DECAISSEMENT',
      amount: input.amount,
      description: `Charge: ${input.typeCharge} (Pièce: ${piece})`,
      reference_id: input.caisseId.startsWith('CAISSE_') ? null : input.caisseId,
      reference_type: 'caisse',
      date: input.date || new Date().toISOString(),
    })

    revalidatePath('/admin/comptabilite/caisse')
    revalidatePath('/admin/expenses')
    return { success: true }
  } catch (err) {
    console.error('createCaisseCharge error:', err)
    return { success: false, error: 'Erreur lors de l\'enregistrement de la charge' }
  }
}

/**
 * Solde de départ d'une caisse
 */
export async function createSoldeDepart(input: SoldeDepartInput): Promise<{ success: boolean; error?: string }> {
  try {
    if (input.amount < 0) {
      return { success: false, error: 'Montant invalide' }
    }

    const supabase = await createClient()
    const piece = input.pieceNumber?.trim() || `DEP-${Date.now().toString().slice(-5)}`

    await supabase.from('financial_movements').insert({
      type: 'SOLDE_DEPART',
      amount: input.amount,
      description: `Solde de départ caisse (Pièce: ${piece})`,
      reference_id: input.caisseId.startsWith('CAISSE_') ? null : input.caisseId,
      reference_type: 'caisse',
      date: input.date || new Date().toISOString(),
    })

    revalidatePath('/admin/comptabilite/caisse')
    return { success: true }
  } catch (err) {
    console.error('createSoldeDepart error:', err)
    return { success: false, error: 'Erreur lors de l\'initialisation du solde de départ' }
  }
}

/**
 * Récupère les factures / BLs non lettrés
 */
export async function getLettrageInvoices(clientId?: string, type: 'client' | 'fournisseur' = 'client'): Promise<LettrageInvoiceItem[]> {
  try {
    const supabase = await createClient()

    if (type === 'client') {
      let query = supabase
        .from('sales')
        .select('id, bl_number, invoice_id, total, total_ht, sale_date, created_at')
        .or('is_reconciled.is.null,is_reconciled.eq.false')
        .order('created_at', { ascending: false })

      if (clientId && clientId !== 'ALL') {
        query = query.eq('client_id', clientId)
      }

      const { data, error } = await query
      if (error) {
        console.error('getLettrageInvoices sales error:', error)
        return []
      }

      return (data || []).map((row: any) => {
        const ttc = Number(row.total || 0)
        const ht = row.total_ht ? Number(row.total_ht) : Math.round((ttc / 1.2) * 100) / 100
        return {
          id: row.id,
          pieceNo: row.bl_number || `BL-${row.id.slice(0, 8)}`,
          date: row.sale_date ? new Date(row.sale_date).toISOString().split('T')[0] : '',
          totalHT: ht,
          totalTTC: ttc,
          montantRegler: 0,
          montantARegler: ttc,
          resteARegler: ttc,
          selected: false,
        }
      })
    } else {
      // Fournisseurs
      let query = supabase
        .from('purchases')
        .select('id, bl_number, total_ttc, total_ht, date')
        .or('is_reconciled.is.null,is_reconciled.eq.false')
        .order('date', { ascending: false })

      if (clientId && clientId !== 'ALL') {
        query = query.eq('supplier_id', clientId)
      }

      const { data, error } = await query
      if (error) {
        console.error('getLettrageInvoices purchases error:', error)
        return []
      }

      return (data || []).map((row: any) => {
        const ttc = Number(row.total_ttc || 0)
        const ht = Number(row.total_ht || 0)
        return {
          id: row.id,
          pieceNo: row.bl_number || `ACH-${row.id.slice(0, 8)}`,
          date: row.date ? new Date(row.date).toISOString().split('T')[0] : '',
          totalHT: ht,
          totalTTC: ttc,
          montantRegler: 0,
          montantARegler: ttc,
          resteARegler: ttc,
          selected: false,
        }
      })
    }
  } catch (err) {
    console.error('getLettrageInvoices error:', err)
    return []
  }
}

/**
 * Récupère les règlements disponibles pour lettrage
 */
export async function getLettragePayments(clientId?: string, type: 'client' | 'fournisseur' = 'client'): Promise<LettragePaymentItem[]> {
  try {
    const supabase = await createClient()

    if (type === 'client') {
      const { data, error } = await supabase
        .from('sales')
        .select('id, check_number, payment_method, reg_amount, created_at')
        .neq('payment_method', 'CREDIT')
        .gt('reg_amount', 0)
        .or('is_reconciled.is.null,is_reconciled.eq.false')
        .order('created_at', { ascending: false })

      if (error) {
        console.error('getLettragePayments error:', error)
        return []
      }

      return (data || []).map((row: any) => ({
        id: row.id,
        reference: row.check_number ? `CHQ: ${row.check_number}` : `RÈGL: ${row.payment_method}`,
        mode: row.payment_method || 'ESPECE',
        date: row.created_at ? new Date(row.created_at).toISOString().split('T')[0] : '',
        montant: Number(row.reg_amount || 0),
      }))
    }

    return []
  } catch (err) {
    console.error('getLettragePayments error:', err)
    return []
  }
}

/**
 * Exécute le lettrage entre pièces et règlements
 */
export async function reconcileLettrage(input: {
  invoiceIds: string[]
  paymentIds: string[]
  totalAmount: number
  type?: 'client' | 'fournisseur'
}): Promise<{ success: boolean; lettrageCode?: string; error?: string }> {
  try {
    if (!input.invoiceIds.length) {
      return { success: false, error: 'Aucune pièce sélectionnée pour le lettrage' }
    }

    const supabase = await createClient()
    const lettrageCode = `LET-${String.fromCharCode(65 + Math.floor(Math.random() * 26))}${Date.now().toString().slice(-4)}`

    // Insertion du lettrage
    await supabase.from('reconciliations').insert({
      lettrage_code: lettrageCode,
      total_amount: input.totalAmount,
      type: input.type === 'fournisseur' ? 'FOURNISSEUR' : 'CLIENT',
    })

    // Marquer les factures/ventes
    if (input.type === 'fournisseur') {
      await supabase
        .from('purchases')
        .update({ is_reconciled: true, lettrage_code: lettrageCode })
        .in('id', input.invoiceIds)
    } else {
      await supabase
        .from('sales')
        .update({ is_reconciled: true, lettrage_code: lettrageCode })
        .in('id', input.invoiceIds)
    }

    revalidatePath('/admin/comptabilite/lettrage')
    revalidatePath('/admin/sales')
    return { success: true, lettrageCode }
  } catch (err) {
    console.error('reconcileLettrage error:', err)
    return { success: false, error: 'Erreur lors du lettrage' }
  }
}
