'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { BASE_SYSTEM_USERS } from '@/lib/user-agencies'
import {
  toNum,
  asString,
  getTodayRange,
} from './shared-helpers'
import type {
  AdminClotureResult,
  AdminClient,
  ClientFinancialStatement,
  AdminCheque,
  TreasuryMovement,
  ExpenseWithSeller,
  SellerCommission,
  CommissionModelOption,
} from '@/lib/types/admin'

export async function validateSellerDailyCloture(
  sellerId: string,
  actualCashReceived: number
): Promise<AdminClotureResult> {
  const receiptNumber = `CLT-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`
  const receiptDate = new Date().toISOString()

  try {
    const supabase = await createClient()
    const { start, end } = getTodayRange()

    const { data: todaySales, error: salesError } = await supabase
      .from('sales')
      .select('total, reg_amount, payment_method')
      .eq('seller_id', sellerId)
      .gte('created_at', start)
      .lte('created_at', end)

    if (!salesError && todaySales) {
      const expectedCash = todaySales
        .filter((s: Record<string, unknown>) => asString(s.payment_method) === 'ESPECE')
        .reduce((sum: number, s: Record<string, unknown>) => sum + toNum(s.reg_amount), 0)

      const difference = actualCashReceived - expectedCash

      const { data: seller } = await supabase
        .from('profiles')
        .select('full_name, seller_code')
        .eq('id', sellerId)
        .maybeSingle()

      return {
        success: true,
        sellerName: seller ? asString(seller.full_name) : 'Inconnu',
        sellerCode: seller ? asString(seller.seller_code) : sellerId,
        actualCashReceived,
        expectedCash,
        difference,
        receiptNumber,
        receiptDate,
      }
    }
  } catch {
    // Offline fallback handled below
  }

  const { computeSellerClotureLiveSnapshot, normalizeSellerCode } = await import('@/lib/operational-loop-service')
  const sellerCode = normalizeSellerCode(sellerId) || '105'
  const snapshot = await computeSellerClotureLiveSnapshot(sellerCode)
  const expectedCash = snapshot.ventesEspeceAttendu
  const difference = actualCashReceived - expectedCash
  const matchedUser = BASE_SYSTEM_USERS.find(
    (u) => (u.sellerCode || u.username) === sellerCode
  )

  return {
    success: true,
    sellerName: matchedUser?.fullName || `Vendeur ${sellerCode}`,
    sellerCode,
    actualCashReceived,
    expectedCash,
    difference,
    receiptNumber,
    receiptDate,
  }
}

export async function getClientsForAdmin(filters: { search?: string; sectorId?: string; sellerId?: string; balanceStatus?: string } = {}): Promise<AdminClient[]> {
  const supabase = await createClient()

  let query = supabase
    .from('clients')
    .select('*, sector:sectors!sector_id(id, code, name), seller:profiles!seller_id(full_name, seller_code)')
    .order('code', { ascending: true })

  if (filters.search) {
    const term = `%${filters.search}%`
    query = query.or(`name.ilike.${term},code.ilike.${term},phone.ilike.${term}`)
  }
  if (filters.sectorId) {
    query = query.eq('sector_id', filters.sectorId)
  }
  if (filters.sellerId) {
    query = query.eq('seller_id', filters.sellerId)
  }

  const { data, error } = await query

  if (error) {
    console.error('Error fetching clients for admin:', error)
    return []
  }

  const rows = (data || []) as Record<string, unknown>[]
  const clientIds = rows.map((row) => asString(row.id))

  const lastSaleMap = new Map<string, string>()
  if (clientIds.length > 0) {
    const { data: lastSales } = await supabase
      .from('sales')
      .select('client_id, created_at')
      .in('client_id', clientIds)
      .order('created_at', { ascending: false })

    if (lastSales) {
      ;(lastSales as Record<string, unknown>[]).forEach((sale) => {
        const cid = asString(sale.client_id)
        if (!lastSaleMap.has(cid)) {
          lastSaleMap.set(cid, asString(sale.created_at))
        }
      })
    }
  }

  let result = rows.map((row) => {
    const sector = row.sector as Record<string, unknown> | null
    const seller = row.seller as Record<string, unknown> | null
    const clientId = asString(row.id)

    return {
      id: clientId,
      code: asString(row.code),
      name: asString(row.name),
      phone: row.phone ? asString(row.phone) : null,
      address: row.address ? asString(row.address) : null,
      sector_id: row.sector_id ? asString(row.sector_id) : null,
      sector_name: sector ? asString(sector.name) : null,
      sector_code: sector ? asString(sector.code) : null,
      prix_type: asString(row.prix_type, 'detail'),
      seller_id: row.seller_id ? asString(row.seller_id) : null,
      seller_name: seller ? asString(seller.full_name) : null,
      seller_code: seller ? asString(seller.seller_code) : null,
      balance: toNum(row.balance),
      is_active: row.is_active === true || row.is_active === 'true',
      last_sale_at: lastSaleMap.get(clientId) || null,
      created_at: asString(row.created_at),
    }
  })

  if (filters.balanceStatus === 'debtors') {
    result = result.filter((c) => c.balance > 0)
  } else if (filters.balanceStatus === 'paid') {
    result = result.filter((c) => c.balance <= 0)
  }

  return result
}

export async function getClientFinancialStatement(clientId: string): Promise<ClientFinancialStatement | null> {
  const supabase = await createClient()

  const { data: client, error: clientError } = await supabase
    .from('clients')
    .select('*, sector:sectors!sector_id(id, code, name), seller:profiles!seller_id(full_name, seller_code)')
    .eq('id', clientId)
    .maybeSingle()

  if (clientError || !client) {
    return null
  }

  const clientRow = client as Record<string, unknown>
  const sector = clientRow.sector as Record<string, unknown> | null
  const seller = clientRow.seller as Record<string, unknown> | null

  const mappedClient: AdminClient = {
    id: asString(clientRow.id),
    code: asString(clientRow.code),
    name: asString(clientRow.name),
    phone: clientRow.phone ? asString(clientRow.phone) : null,
    address: clientRow.address ? asString(clientRow.address) : null,
    sector_id: clientRow.sector_id ? asString(clientRow.sector_id) : null,
    sector_name: sector ? asString(sector.name) : null,
    sector_code: sector ? asString(sector.code) : null,
    prix_type: asString(clientRow.prix_type, 'detail'),
    seller_id: clientRow.seller_id ? asString(clientRow.seller_id) : null,
    seller_name: seller ? asString(seller.full_name) : null,
    seller_code: seller ? asString(seller.seller_code) : null,
    balance: toNum(clientRow.balance),
    is_active: clientRow.is_active === true || clientRow.is_active === 'true',
    last_sale_at: null,
    created_at: asString(clientRow.created_at),
  }

  const { data: sales } = await supabase
    .from('sales')
    .select('id, invoice_number, total, discount, reg_amount, payment_method, check_number, due_date, created_at')
    .eq('client_id', clientId)
    .order('created_at', { ascending: true })

  const invoices = (sales || []).map((sale: Record<string, unknown>) => ({
    id: asString(sale.id),
    invoice_number: asString(sale.invoice_number),
    date: asString(sale.created_at),
    total: toNum(sale.total),
    discount: toNum(sale.discount),
    reg_amount: toNum(sale.reg_amount),
    balance_due: toNum(sale.total) - toNum(sale.reg_amount),
    payment_method: asString(sale.payment_method),
    check_number: sale.check_number ? asString(sale.check_number) : null,
    due_date: sale.due_date ? asString(sale.due_date) : null,
  }))

  const { data: payments } = await supabase
    .from('payments')
    .select('id, amount, date, description, created_at')
    .eq('client_id', clientId)
    .order('date', { ascending: true })

  const mappedPayments = (payments || []).map((p: Record<string, unknown>) => ({
    id: asString(p.id),
    amount: toNum(p.amount),
    date: asString(p.date),
    description: p.description ? asString(p.description) : null,
    created_at: asString(p.created_at),
  }))

  const { data: returns } = await supabase
    .from('returns')
    .select('id, quantity, refund_amount, reason, created_at')
    .eq('client_id', clientId)
    .order('created_at', { ascending: true })

  const mappedReturns = (returns || []).map((r: Record<string, unknown>) => ({
    id: asString(r.id),
    quantity: toNum(r.quantity),
    refund_amount: toNum(r.refund_amount),
    reason: asString(r.reason),
    created_at: asString(r.created_at),
  }))

  let cumulative = 0
  const allItems: { date: string; type: string; amount: number }[] = []

  invoices.forEach((inv) => {
    cumulative += inv.total - inv.discount
    allItems.push({ date: inv.date, type: 'invoice', amount: inv.total - inv.discount })
  })
  mappedPayments.forEach((pay) => {
    cumulative -= pay.amount
    allItems.push({ date: pay.date, type: 'payment', amount: -pay.amount })
  })
  mappedReturns.forEach((ret) => {
    cumulative += ret.refund_amount
    allItems.push({ date: ret.created_at, type: 'return', amount: ret.refund_amount })
  })

  allItems.sort((a, b) => a.date.localeCompare(b.date))

  return {
    client: mappedClient,
    invoices,
    payments: mappedPayments,
    returns: mappedReturns,
    cumulative_balance: cumulative,
  }
}

export async function recordClientPayment(input: { clientId: string; amount: number; description?: string }): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  if (!input.clientId || input.amount <= 0) {
    return { success: false, error: 'Client et montant valides requis' }
  }

  const { data: client, error: clientError } = await supabase
    .from('clients')
    .select('balance, name')
    .eq('id', input.clientId)
    .maybeSingle()

  if (clientError || !client) {
    return { success: false, error: 'Client introuvable' }
  }

  const newBalance = toNum(client.balance) - toNum(input.amount)

  const { error: updateError } = await supabase
    .from('clients')
    .update({ balance: newBalance, updated_at: new Date().toISOString() })
    .eq('id', input.clientId)

  if (updateError) {
    console.error('Error updating client balance:', updateError)
    return { success: false, error: 'Erreur lors de la mise à jour du solde' }
  }

  const { error: paymentError } = await supabase
    .from('payments')
    .insert({
      client_id: input.clientId,
      amount: toNum(input.amount),
      date: new Date().toISOString(),
      description: input.description || 'Règlement client',
    })

  if (paymentError) {
    console.error('Error recording payment:', paymentError)
    return { success: false, error: 'Erreur lors de l\'enregistrement du paiement' }
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()

  await supabase.from('financial_movements').insert({
    type: 'RECETTE_CLIENT',
    amount: toNum(input.amount),
    description: `Règlement client ${client.name} - ${input.description || ''}`,
    reference_id: input.clientId,
    reference_type: 'client_payment',
    date: new Date().toISOString(),
    seller_id: user?.id || null,
  })

  revalidatePath('/admin/clients')
  revalidatePath('/admin/finance')

  return { success: true }
}

export async function getChequesPortfolio(status?: string): Promise<AdminCheque[]> {
  const supabase = await createClient()

  const query = supabase
    .from('sales')
    .select(
      `
      id,
      invoice_number,
      check_number,
      total,
      reg_amount,
      payment_method,
      due_date,
      created_at,
      client:clients!client_id(id, name, code),
      seller:profiles!seller_id(full_name, seller_code)
    `
    )
    .eq('payment_method', 'CHEQ/EFF')
    .not('check_number', 'is', null)
    .order('created_at', { ascending: false })

  const { data, error } = await query

  if (error) {
    console.error('Error fetching cheques portfolio:', error)
    return []
  }

  const rows = (data || []) as Record<string, unknown>[]

  const chequeStatusMap = new Map<string, { status: string; bank_name: string | null }>()

  const { data: financialMoves } = await supabase
    .from('financial_movements')
    .select('reference_id, type, description, date')
    .eq('reference_type', 'cheque')

  if (financialMoves) {
    ;(financialMoves as Record<string, unknown>[]).forEach((fm) => {
      if (fm.reference_id && fm.type === 'RECETTE_CHEQUE') {
        chequeStatusMap.set(asString(fm.reference_id), { status: 'encashed', bank_name: fm.description ? asString(fm.description) : null })
      } else if (fm.reference_id && fm.type === 'CHEQUE_IMPAYE') {
        chequeStatusMap.set(asString(fm.reference_id), { status: 'bounced', bank_name: null })
      } else if (fm.reference_id && fm.type === 'CHEQUE_DEPOSE') {
        chequeStatusMap.set(asString(fm.reference_id), { status: 'deposited', bank_name: null })
      }
    })
  }

  return rows.map((row) => {
    const client = row.client as Record<string, unknown> | null
    const seller = row.seller as Record<string, unknown> | null
    const saleId = asString(row.id)
    const checkNumber = asString(row.check_number)
    const dueDate = row.due_date ? asString(row.due_date) : null
    const createdDate = asString(row.created_at)

    let status: AdminCheque['status'] = 'in_portfolio'
    const mapped = chequeStatusMap.get(saleId)
    if (mapped) {
      status = mapped.status as AdminCheque['status']
    } else if (dueDate && new Date(dueDate) < new Date()) {
      status = 'in_portfolio'
    }

    return {
      id: saleId,
      check_number: checkNumber,
      bank_name: mapped?.bank_name || null,
      client_id: client ? asString(client.id) : '',
      client_name: client ? asString(client.name) : '-',
      client_code: client ? asString(client.code) : '-',
      seller_id: seller ? asString(seller.id) : '',
      seller_name: seller ? asString(seller.full_name) : '-',
      seller_code: seller ? asString(seller.seller_code) : '-',
      amount: toNum(row.reg_amount),
      received_date: createdDate,
      due_date: dueDate,
      status,
      sale_id: saleId,
      invoice_number: asString(row.invoice_number),
      created_at: createdDate,
    }
  }).filter((c) => {
    if (!status) return true
    return c.status === status
  })
}

export async function updateChequeStatus(id: string, newStatus: 'deposited' | 'encashed' | 'bounced' | 'in_portfolio'): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const { data: sale, error: saleError } = await supabase
    .from('sales')
    .select('check_number, reg_amount, client_id, client:clients!client_id(name), payment_method')
    .eq('id', id)
    .maybeSingle()

  if (saleError || !sale) {
    return { success: false, error: 'Vente introuvable' }
  }

  const saleRow = sale as Record<string, unknown>
  const checkNumber = asString(saleRow.check_number)
  const regAmount = toNum(saleRow.reg_amount)
  const client = saleRow.client as Record<string, unknown> | null

  if (!checkNumber) {
    return { success: false, error: 'Cette vente n\'a pas de numéro de chèque' }
  }

  const existingMove = await supabase
    .from('financial_movements')
    .select('id, type')
    .eq('reference_id', id)
    .eq('reference_type', 'cheque')
    .maybeSingle()

  const existingType = existingMove.data ? (existingMove.data as Record<string, unknown>).type as string : null

  if (existingType) {
    await supabase
      .from('financial_movements')
      .update({ type: newStatus === 'encashed' ? 'RECETTE_CHEQUE' : newStatus === 'bounced' ? 'CHEQUE_IMPAYE' : 'CHEQUE_DEPOSE' })
      .eq('id', (existingMove.data as Record<string, unknown>).id)
  } else {
    const moveType = newStatus === 'encashed' ? 'RECETTE_CHEQUE' : newStatus === 'bounced' ? 'CHEQUE_IMPAYE' : 'CHEQUE_DEPOSE'
    await supabase.from('financial_movements').insert({
      type: moveType,
      amount: regAmount,
      description: newStatus === 'encashed' ? `Chèque ${checkNumber} encaissé` : newStatus === 'bounced' ? `Chèque ${checkNumber} rejeté` : `Chèque ${checkNumber} déposé`,
      reference_id: id,
      reference_type: 'cheque',
      date: new Date().toISOString(),
    })
  }

  if (newStatus === 'encashed') {
    const { data: currentClient } = await supabase
      .from('clients')
      .select('balance')
      .eq('id', saleRow.client_id)
      .maybeSingle()

    if (currentClient) {
      const newBalance = toNum((currentClient as Record<string, unknown>).balance) - regAmount
      await supabase.from('clients').update({ balance: newBalance, updated_at: new Date().toISOString() }).eq('id', saleRow.client_id)
    }

    await supabase.from('payments').insert({
      client_id: saleRow.client_id,
      amount: regAmount,
      date: new Date().toISOString(),
      description: `Encaissement chèque ${checkNumber} - Facture ${asString(saleRow.invoice_number)}`,
    })
  }

  if (newStatus === 'bounced') {
    const { data: currentClient } = await supabase
      .from('clients')
      .select('balance')
      .eq('id', saleRow.client_id)
      .maybeSingle()

    if (currentClient) {
      const currentBalance = toNum((currentClient as Record<string, unknown>).balance)
      await supabase.from('clients').update({ balance: currentBalance + regAmount, updated_at: new Date().toISOString() }).eq('id', saleRow.client_id)
    }

    const saleId = id
    try {
      await supabase.from('payments').insert({
        client_id: saleRow.client_id,
        amount: -regAmount,
        date: new Date().toISOString(),
        description: `Rejet chèque ${checkNumber} - Facture ${asString(saleRow.invoice_number)}`,
      })
    } catch {}
  }

  revalidatePath('/admin/cheques')
  revalidatePath('/admin/clients')
  revalidatePath('/admin/finance')

  return { success: true }
}

// ============================================================
// SELLER COMMISSIONS
// ============================================================

export async function getSellerCommissions(sellerId: string): Promise<SellerCommission[]> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('seller_commissions')
    .select(
      `
      *,
      product:products!product_id(code, designation)
    `
    )
    .eq('seller_id', sellerId)
    .order('product:code', { ascending: true })

  if (error) {
    console.error('Error fetching seller commissions:', error)
    return []
  }

  return (data || []).map((row: Record<string, unknown>) => {
    const product = row.product as Record<string, unknown> | null
    return {
      id: asString(row.id),
      seller_id: asString(row.seller_id),
      product_id: asString(row.product_id),
      product_code: product ? asString(product.code) : '-',
      product_designation: product ? asString(product.designation) : '-',
      gain: toNum(row.gain),
      gain_percent: toNum(row.gain_percent),
      erreur: row.erreur ? asString(row.erreur) : null,
    }
  })
}

export async function getCommissionModels(): Promise<CommissionModelOption[]> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('profiles')
    .select('id, seller_code, full_name')
    .not('seller_code', 'is', null)
    .order('seller_code', { ascending: true })

  if (error || !data) {
    console.error('Error fetching commission models:', error)
    return []
  }

  return data.map((row: Record<string, unknown>) => ({
    seller_id: asString(row.id),
    seller_code: asString(row.seller_code),
    seller_name: asString(row.full_name),
  }))
}

export async function saveSellerCommission(input: {
  sellerId: string
  productId: string
  gain: number
  gain_percent: number
  erreur?: string | null
}): Promise<{ success: boolean; error?: string; id?: string }> {
  const supabase = await createClient()

  const { data: existing, error: fetchError } = await supabase
    .from('seller_commissions')
    .select('id')
    .eq('seller_id', input.sellerId)
    .eq('product_id', input.productId)
    .maybeSingle()

  if (fetchError) {
    console.error('Error checking existing commission:', fetchError)
    return { success: false, error: 'Erreur lors de la vérification' }
  }

  const payload = {
    seller_id: input.sellerId,
    product_id: input.productId,
    gain: input.gain,
    gain_percent: input.gain_percent,
    erreur: input.erreur || null,
    updated_at: new Date().toISOString(),
  }

  if (existing) {
    const { error: updateError } = await supabase
      .from('seller_commissions')
      .update(payload)
      .eq('id', asString(existing.id))

    if (updateError) {
      console.error('Error updating commission:', updateError)
      return { success: false, error: 'Erreur lors de la mise à jour' }
    }

    revalidatePath('/admin/commissions')
    return { success: true, id: asString(existing.id) }
  }

  const { data, error: insertError } = await supabase
    .from('seller_commissions')
    .insert(payload)
    .select('id')
    .single()

  if (insertError || !data) {
    console.error('Error inserting commission:', insertError)
    return { success: false, error: insertError?.message || 'Erreur lors de la création' }
  }

  revalidatePath('/admin/commissions')
  return { success: true, id: data.id as string }
}

export async function deleteSellerCommission(id: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const { error } = await supabase
    .from('seller_commissions')
    .delete()
    .eq('id', id)

  if (error) {
    console.error('Error deleting commission:', error)
    return { success: false, error: 'Erreur lors de la suppression' }
  }

  revalidatePath('/admin/commissions')
  return { success: true }
}

export async function copyCommissionsFromModel(
  sourceSellerId: string,
  targetSellerId: string
): Promise<{ success: boolean; error?: string; copied?: number }> {
  const supabase = await createClient()

  const { data: sourceCommissions, error: sourceError } = await supabase
    .from('seller_commissions')
    .select('*')
    .eq('seller_id', sourceSellerId)

  if (sourceError) {
    console.error('Error fetching source commissions:', sourceError)
    return { success: false, error: 'Erreur lors de la récupération du modèle' }
  }

  if (!sourceCommissions || sourceCommissions.length === 0) {
    return { success: false, error: 'Aucune commission trouvée pour ce modèle' }
  }

  const { error: deleteError } = await supabase
    .from('seller_commissions')
    .delete()
    .eq('seller_id', targetSellerId)

  if (deleteError) {
    console.error('Error clearing target commissions:', deleteError)
    return { success: false, error: 'Erreur lors de la suppression des anciennes commissions' }
  }

  const rows = sourceCommissions.map((row: Record<string, unknown>) => ({
    seller_id: targetSellerId,
    product_id: asString(row.product_id),
    gain: toNum(row.gain),
    gain_percent: toNum(row.gain_percent),
    erreur: row.erreur ? asString(row.erreur) : null,
  }))

  const { error: insertError } = await supabase
    .from('seller_commissions')
    .insert(rows)

  if (insertError) {
    console.error('Error inserting copied commissions:', insertError)
    return { success: false, error: 'Erreur lors de la copie des commissions' }
  }

  revalidatePath('/admin/commissions')
  return { success: true, copied: rows.length }
}

export async function getTreasuryMovements(startDate?: string, endDate?: string): Promise<TreasuryMovement[]> {
  const supabase = await createClient()

  let query = supabase
    .from('financial_movements')
    .select('*')
    .order('date', { ascending: true })

  if (startDate) {
    query = query.gte('date', `${startDate}T00:00:00`)
  }
  if (endDate) {
    query = query.lte('date', `${endDate}T23:59:59`)
  }

  const { data, error } = await query

  if (error) {
    console.error('Error fetching treasury movements:', error)
    return []
  }

  const rows = (data || []) as Record<string, unknown>[]
  let cumulative = 0

  return rows.map((row) => {
    const amount = toNum(row.amount)
    cumulative += amount
    return {
      id: asString(row.id),
      type: asString(row.type ?? ''),
      amount,
      description: row.description ? asString(row.description) : null,
      reference_id: row.reference_id ? asString(row.reference_id) : null,
      reference_type: row.reference_type ? asString(row.reference_type) : null,
      date: asString(row.date ?? ''),
      created_at: asString(row.created_at ?? ''),
      solde: cumulative,
      category: row.category ? asString(row.category) : undefined,
      seller_name: row.seller_name ? asString(row.seller_name) : undefined,
    }
  })
}

export async function getExpensesForAdmin(startDate?: string, endDate?: string): Promise<ExpenseWithSeller[]> {
  const supabase = await createClient()

  let query = supabase
    .from('expenses')
    .select('*, seller:profiles!seller_id(full_name, seller_code)')
    .order('date', { ascending: false })

  if (startDate) {
    query = query.gte('date', startDate)
  }
  if (endDate) {
    query = query.lte('date', endDate)
  }

  const { data, error } = await query

  if (error) {
    console.error('Error fetching expenses for admin:', error)
    return []
  }

  return (data || []).map((row: Record<string, unknown>) => {
    const seller = row.seller as Record<string, unknown> | null
    return {
      id: asString(row.id),
      category: asString(row.category),
      amount: toNum(row.amount),
      date: asString(row.date),
      description: row.description ? asString(row.description) : null,
      created_at: asString(row.created_at),
      seller_id: row.seller_id ? asString(row.seller_id) : null,
      seller_name: seller ? asString(seller.full_name) : null,
      seller_code: seller ? asString(seller.seller_code) : null,
      approved: row.approved === true || row.approved === 'true' ? true : row.approved === false || row.approved === 'false' ? false : null,
    }
  })
}

export async function approveExpense(id: string, approved: boolean): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const { error } = await supabase
    .from('expenses')
    .update({ approved })
    .eq('id', id)

  if (error) {
    console.error('Error approving expense:', error)
    return { success: false, error: 'Erreur lors de la mise à jour' }
  }

  revalidatePath('/admin/finance')

  return { success: true }
}

export async function recordExpense(input: {
  category: string
  amount: number
  date: string
  description?: string
  seller_id?: string | null
}): Promise<{ success: boolean; error?: string; id?: string }> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('expenses')
    .insert({
      category: input.category,
      amount: toNum(input.amount),
      date: input.date,
      description: input.description || null,
      seller_id: input.seller_id || null,
    })
    .select('id')
    .single()

  if (error || !data) {
    return { success: false, error: error?.message || 'Erreur lors de l\'enregistrement de la dépense' }
  }

  await supabase.from('financial_movements').insert({
    type: 'DEPENSE',
    amount: -toNum(input.amount),
    description: input.description || input.category,
    date: new Date(input.date).toISOString(),
    seller_id: input.seller_id || null,
    category: input.category,
  })

  revalidatePath('/admin/finance')
  revalidatePath('/admin/reports')

  return { success: true, id: data.id as string }
}

// ============================================================
// ORDERS - Pré-commandes
// ============================================================
