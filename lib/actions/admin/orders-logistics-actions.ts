'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import {
  toNum,
  asString,
} from './shared-helpers'
import type {
  AdminPreOrder,
  AdminExchange,
  AdminReturn,
  AdminTransfer,
  OrderFilters,
  ExchangeFilters,
  TransferFilters,
} from '@/lib/types/admin'

export async function getAdminPreOrders(filters: OrderFilters = {}): Promise<AdminPreOrder[]> {
  const supabase = await createClient()

  let query = supabase
    .from('pre_orders')
    .select(
      `
      *,
      client:clients!client_id(code, name),
      seller:profiles!seller_id(full_name, seller_code),
      truck:profiles!truck_id(full_name, seller_code)
    `
    )
    .order('created_at', { ascending: false })

  if (filters.dateFrom) {
    query = query.gte('created_at', filters.dateFrom)
  }
  if (filters.dateTo) {
    const endDate = new Date(filters.dateTo)
    endDate.setHours(23, 59, 59, 999)
    query = query.lte('created_at', endDate.toISOString())
  }
  if (filters.sellerId) {
    query = query.eq('seller_id', filters.sellerId)
  }
  if (filters.clientId) {
    query = query.eq('client_id', filters.clientId)
  }
  if (filters.status) {
    query = query.eq('status', filters.status)
  }
  if (filters.search) {
    const term = `%${filters.search}%`
    query = query.or(`clients.name.ilike.${term},pre_orders.client_name.ilike.${term}`)
  }

  const { data, error } = await query

  if (error) {
    console.error('Error fetching pre-orders:', error)
    return []
  }

  return (data || []).map((row: Record<string, unknown>) => {
    const client = row.client as Record<string, unknown> | null
    const seller = row.seller as Record<string, unknown> | null
    const truck = row.truck as Record<string, unknown> | null
    const items = (row.items as Record<string, unknown>[] || []).map((item) => ({
      product_id: asString(item.productId),
      product_code: asString(item.productCode) || '-',
      product_designation: asString(item.productDesignation) || '-',
      quantity: toNum(item.quantity),
      unit_price: toNum(item.unitPrice),
      total: toNum(item.total),
    }))

    return {
      id: asString(row.id),
      client_id: asString(row.client_id),
      client_name: asString(row.client_name),
      client_code: client ? asString(client.code) : '-',
      seller_id: row.seller_id ? asString(row.seller_id) : null,
      seller_name: seller ? asString(seller.full_name) : null,
      seller_code: seller ? asString(seller.seller_code) : null,
      items,
      total: toNum(row.total),
      status: asString(row.status) as AdminPreOrder['status'],
      notes: row.notes ? asString(row.notes) : null,
      truck_id: row.truck_id ? asString(row.truck_id) : null,
      truck_name: truck ? asString(truck.full_name) : null,
      created_at: asString(row.created_at),
    }
  })
}

export async function updatePreOrderStatus(id: string, status: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const { error } = await supabase
    .from('pre_orders')
    .update({ status })
    .eq('id', id)

  if (error) {
    console.error('Error updating pre-order status:', error)
    return { success: false, error: 'Erreur lors de la mise à jour' }
  }

  revalidatePath('/admin/orders')
  return { success: true }
}

export async function updatePreOrderItems(id: string, items: { productId: string; quantity: number; unitPrice: number }[]): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const total = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0)

  const mappedItems = items.map((item) => ({
    productId: item.productId,
    productCode: '',
    productDesignation: '',
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    total: item.quantity * item.unitPrice,
  }))

  const { error } = await supabase
    .from('pre_orders')
    .update({ items: mappedItems, total })
    .eq('id', id)

  if (error) {
    console.error('Error updating pre-order items:', error)
    return { success: false, error: 'Erreur lors de la mise à jour' }
  }

  revalidatePath('/admin/orders')
  return { success: true }
}

export async function assignPreOrderTruck(id: string, sellerId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const { error } = await supabase
    .from('pre_orders')
    .update({ truck_id: sellerId })
    .eq('id', id)

  if (error) {
    console.error('Error assigning truck:', error)
    return { success: false, error: 'Erreur lors de l\'assignation' }
  }

  revalidatePath('/admin/orders')
  return { success: true }
}

export async function createPreparationOrder(preOrderId: string): Promise<{ success: boolean; error?: string; referenceId?: string }> {
  const supabase = await createClient()

  const { data: preOrder, error: preOrderError } = await supabase
    .from('pre_orders')
    .select('*')
    .eq('id', preOrderId)
    .maybeSingle()

  if (preOrderError || !preOrder) {
    return { success: false, error: 'Pré-commande introuvable' }
  }

  const referenceId = `BP-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`

  const { error: updateError } = await supabase
    .from('pre_orders')
    .update({ status: 'VALIDATED', preparation_reference: referenceId })
    .eq('id', preOrderId)

  if (updateError) {
    console.error('Error creating preparation order:', updateError)
    return { success: false, error: 'Erreur lors de la création du bon de préparation' }
  }

  revalidatePath('/admin/orders')
  return { success: true, referenceId }
}

// ============================================================
// EXCHANGES & RETURNS
// ============================================================

export async function getAdminExchanges(filters: ExchangeFilters = {}): Promise<AdminExchange[]> {
  const supabase = await createClient()

  let query = supabase
    .from('product_exchanges')
    .select(
      `
      *,
      returned_product:products!returned_product_id(code, designation),
      replacement_product:products!replacement_product_id(code, designation),
      client:clients!client_id(code, name),
      seller:profiles!seller_id(full_name, seller_code)
    `
    )
    .order('created_at', { ascending: false })

  if (filters.dateFrom) {
    query = query.gte('created_at', filters.dateFrom)
  }
  if (filters.dateTo) {
    const endDate = new Date(filters.dateTo)
    endDate.setHours(23, 59, 59, 999)
    query = query.lte('created_at', endDate.toISOString())
  }
  if (filters.sellerId) {
    query = query.eq('seller_id', filters.sellerId)
  }
  if (filters.type) {
    query = query.eq('type', filters.type)
  }
  if (filters.search) {
    const term = `%${filters.search}%`
    query = query.or(`clients.name.ilike.${term},products.code.ilike.${term}`)
  }

  const { data, error } = await query

  if (error) {
    console.error('Error fetching exchanges:', error)
    return []
  }

  return (data || []).map((row: Record<string, unknown>) => {
    const returnedProduct = row.returned_product as Record<string, unknown> | null
    const replacementProduct = row.replacement_product as Record<string, unknown> | null
    const client = row.client as Record<string, unknown> | null
    const seller = row.seller as Record<string, unknown> | null

    return {
      id: asString(row.id),
      seller_id: asString(row.seller_id),
      seller_name: seller ? asString(seller.full_name) : '-',
      seller_code: seller ? asString(seller.seller_code) : '-',
      client_id: row.client_id ? asString(row.client_id) : null,
      client_name: client ? asString(client.name) : asString(row.client_name),
      client_code: client ? asString(client.code) : '-',
      returned_product_id: asString(row.returned_product_id),
      returned_product_code: returnedProduct ? asString(returnedProduct.code) : '-',
      returned_product_designation: returnedProduct ? asString(returnedProduct.designation) : '-',
      returned_qty: toNum(row.returned_qty),
      replacement_product_id: row.replacement_product_id ? asString(row.replacement_product_id) : null,
      replacement_product_code: replacementProduct ? asString(replacementProduct.code) : null,
      replacement_product_designation: replacementProduct ? asString(replacementProduct.designation) : null,
      replacement_qty: row.replacement_qty ? toNum(row.replacement_qty) : null,
      reason: row.reason ? asString(row.reason) : null,
      type: (asString(row.type) as 'CHANGE' | 'AVOIR') || 'CHANGE',
      created_at: asString(row.created_at),
    }
  })
}

export async function getAdminReturns(filters: { dateFrom?: string; dateTo?: string; sellerId?: string; search?: string } = {}): Promise<AdminReturn[]> {
  const supabase = await createClient()

  let query = supabase
    .from('returns')
    .select(
      `
      *,
      product:products!product_id(code, designation),
      seller:profiles!seller_id(full_name, seller_code)
    `
    )
    .order('created_at', { ascending: false })

  if (filters.dateFrom) {
    query = query.gte('created_at', filters.dateFrom)
  }
  if (filters.dateTo) {
    const endDate = new Date(filters.dateTo)
    endDate.setHours(23, 59, 59, 999)
    query = query.lte('created_at', endDate.toISOString())
  }
  if (filters.sellerId) {
    query = query.eq('seller_id', filters.sellerId)
  }
  if (filters.search) {
    const term = `%${filters.search}%`
    query = query.or(`client_name.ilike.${term},products.code.ilike.${term}`)
  }

  const { data, error } = await query

  if (error) {
    console.error('Error fetching returns:', error)
    return []
  }

  return (data || []).map((row: Record<string, unknown>) => {
    const product = row.product as Record<string, unknown> | null
    const seller = row.seller as Record<string, unknown> | null

    return {
      id: asString(row.id),
      client_id: row.client_id ? asString(row.client_id) : null,
      client_name: asString(row.client_name),
      product_id: asString(row.product_id),
      product_code: product ? asString(product.code) : '-',
      product_designation: product ? asString(product.designation) : '-',
      quantity: toNum(row.quantity),
      reason: asString(row.reason),
      refund_amount: toNum(row.refund_amount),
      seller_id: row.seller_id ? asString(row.seller_id) : null,
      seller_name: seller ? asString(seller.full_name) : null,
      created_at: asString(row.created_at),
    }
  })
}

export async function createReturnFromDamaged(items: { productId: string; quantity: number; reason: string }[], notes?: string): Promise<{ success: boolean; error?: string; referenceId?: string }> {
  const supabase = await createClient()

  if (!items.length) {
    return { success: false, error: 'Aucun article à retourner' }
  }

  const referenceId = `BRU-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`

  for (const item of items) {
    if (item.quantity <= 0) {
      return { success: false, error: 'Quantité invalide' }
    }

    const { data: product, error: productError } = await supabase
      .from('products')
      .select('id, stock, code, designation')
      .eq('id', item.productId)
      .single()

    if (productError || !product) {
      return { success: false, error: `Produit introuvable: ${item.productId}` }
    }

    const previousStock = toNum(product.stock)
    const newStock = previousStock + item.quantity

    const { error: updateError } = await supabase
      .from('products')
      .update({ stock: newStock, updated_at: new Date().toISOString() })
      .eq('id', item.productId)

    if (updateError) {
      console.error('Error updating stock:', updateError)
      return { success: false, error: `Échec de mise à jour du stock pour ${product.code}` }
    }

    const { error: returnError } = await supabase
      .from('returns')
      .insert({
        client_name: 'Retour Usine - Tonalité/Casse',
        product_id: item.productId,
        quantity: item.quantity,
        reason: item.reason,
        refund_amount: 0,
        notes: notes || `Bon de Retour Usine ${referenceId}`,
      })

    if (returnError) {
      console.error('Error creating return:', returnError)
      return { success: false, error: `Échec de création du retour pour ${product.code}` }
    }

    const { error: movementError } = await supabase
      .from('stock_movements')
      .insert({
        product_id: item.productId,
        type: 'RETOUR',
        quantity: item.quantity,
        previous_stock: previousStock,
        new_stock: newStock,
        reference_id: referenceId,
        notes: `Bon de Retour Usine Danone - ${item.reason}`,
      })

    if (movementError) {
      console.error('Error recording movement:', movementError)
    }
  }

  revalidatePath('/admin/exchanges')
  revalidatePath('/admin/inventory')

  return { success: true, referenceId }
}

// ============================================================
// TRANSFERS
// ============================================================

export async function getAdminTransfers(filters: TransferFilters = {}): Promise<AdminTransfer[]> {
  const supabase = await createClient()

  let query = supabase
    .from('transfers')
    .select(
      `
      *,
      product:products!product_id(code, designation),
      seller:profiles!seller_id(full_name, seller_code)
    `
    )
    .order('created_at', { ascending: false })

  if (filters.dateFrom) {
    query = query.gte('created_at', filters.dateFrom)
  }
  if (filters.dateTo) {
    const endDate = new Date(filters.dateTo)
    endDate.setHours(23, 59, 59, 999)
    query = query.lte('created_at', endDate.toISOString())
  }
  if (filters.sellerId) {
    query = query.eq('seller_id', filters.sellerId)
  }
  if (filters.status) {
    query = query.eq('status', filters.status)
  }
  if (filters.search) {
    const term = `%${filters.search}%`
    query = query.or(`products.code.ilike.${term},profiles.full_name.ilike.${term}`)
  }

  const { data, error } = await query

  if (error) {
    console.error('Error fetching transfers:', error)
    return []
  }

  return (data || []).map((row: Record<string, unknown>) => {
    const product = row.product as Record<string, unknown> | null
    const seller = row.seller as Record<string, unknown> | null
    const fromWarehouse = asString(row.from_warehouse)
    const toWarehouse = asString(row.to_warehouse)
    const fromType = fromWarehouse.startsWith('DEPOT') || fromWarehouse.includes('Dépôt') ? 'DEPOT' : 'CAMION'
    const toType = toWarehouse.startsWith('DEPOT') || toWarehouse.includes('Dépôt') ? 'DEPOT' : 'CAMION'

    return {
      id: asString(row.id),
      seller_id: asString(row.seller_id),
      seller_name: seller ? asString(seller.full_name) : '-',
      seller_code: seller ? asString(seller.seller_code) : '-',
      from_warehouse: asString(row.from_warehouse),
      from_warehouse_type: fromType,
      to_warehouse: asString(row.to_warehouse),
      to_warehouse_type: toType,
      product_id: asString(row.product_id),
      product_code: product ? asString(product.code) : '-',
      product_designation: product ? asString(product.designation) : '-',
      quantity: toNum(row.quantity),
      notes: row.notes ? asString(row.notes) : null,
      status: (asString(row.status) as 'PENDING' | 'APPROVED' | 'REJECTED') || 'PENDING',
      created_at: asString(row.created_at),
    }
  })
}

export async function approveTransfer(id: string, approved: boolean): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const { data: transfer, error: transferError } = await supabase
    .from('transfers')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (transferError || !transfer) {
    return { success: false, error: 'Transfert introuvable' }
  }

  const transferRow = transfer as Record<string, unknown>
  const productId = asString(transferRow.product_id)
  const quantity = toNum(transferRow.quantity)
  const fromType = asString(transferRow.from_warehouse_type)
  const toType = asString(transferRow.to_warehouse_type)
  const sellerId = asString(transferRow.seller_id)

  if (approved) {
    const { data: product, error: productError } = await supabase
      .from('products')
      .select('id, stock')
      .eq('id', productId)
      .single()

    if (productError || !product) {
      return { success: false, error: 'Produit introuvable' }
    }

    const previousStock = toNum(product.stock)

    if (fromType === 'DEPOT' && toType === 'CAMION') {
      if (previousStock < quantity) {
        return { success: false, error: 'Stock dépôt insuffisant' }
      }
      const newStock = previousStock - quantity

      const { error: productUpdateError } = await supabase
        .from('products')
        .update({ stock: newStock, updated_at: new Date().toISOString() })
        .eq('id', productId)

      if (productUpdateError) {
        return { success: false, error: 'Échec de mise à jour du stock produit' }
      }

      const { data: existingTruck } = await supabase
        .from('truck_inventory')
        .select('id, stock')
        .eq('seller_id', sellerId)
        .eq('product_id', productId)
        .maybeSingle()

      const previousTruckStock = existingTruck ? toNum(existingTruck.stock) : 0
      const newTruckStock = previousTruckStock + quantity

      if (existingTruck) {
        await supabase.from('truck_inventory').update({ stock: newTruckStock }).eq('id', existingTruck.id)
      } else {
        await supabase.from('truck_inventory').insert({ seller_id: sellerId, product_id: productId, stock: newTruckStock })
      }

      await supabase.from('stock_movements').insert({
        product_id: productId,
        seller_id: sellerId,
        type: 'TRANSFERT_OUT',
        quantity,
        previous_stock: previousStock,
        new_stock: newStock,
        reference_id: id,
        notes: `Transfert Dépôt → Camion approuvé`,
      })
    } else if (fromType === 'CAMION' && toType === 'DEPOT') {
      const { data: truckStock } = await supabase
        .from('truck_inventory')
        .select('id, stock')
        .eq('seller_id', sellerId)
        .eq('product_id', productId)
        .maybeSingle()

      if (!truckStock) {
        return { success: false, error: 'Stock camion introuvable' }
      }

      const previousTruckStock = toNum(truckStock.stock)
      if (previousTruckStock < quantity) {
        return { success: false, error: 'Stock camion insuffisant' }
      }
      const newTruckStock = previousTruckStock - quantity
      const newDepotStock = previousStock + quantity

      await supabase.from('truck_inventory').update({ stock: newTruckStock }).eq('id', truckStock.id)
      await supabase.from('products').update({ stock: newDepotStock, updated_at: new Date().toISOString() }).eq('id', productId)

      await supabase.from('stock_movements').insert({
        product_id: productId,
        seller_id: sellerId,
        type: 'TRANSFERT_IN',
        quantity,
        previous_stock: previousTruckStock,
        new_stock: newTruckStock,
        reference_id: id,
        notes: `Transfert Camion → Dépôt approuvé`,
      })
    } else if (fromType === 'CAMION' && toType === 'CAMION') {
      const { data: sourceTruck } = await supabase
        .from('truck_inventory')
        .select('id, stock')
        .eq('seller_id', sellerId)
        .eq('product_id', productId)
        .maybeSingle()

      if (!sourceTruck) {
        return { success: false, error: 'Stock camion source introuvable' }
      }

      const previousSourceStock = toNum(sourceTruck.stock)
      if (previousSourceStock < quantity) {
        return { success: false, error: 'Stock camion source insuffisant' }
      }
      const newSourceStock = previousSourceStock - quantity

      await supabase.from('truck_inventory').update({ stock: newSourceStock }).eq('id', sourceTruck.id)

      const destSellerId = asString(transferRow.to_warehouse).replace('Camion:', '').replace('camion:', '').trim()
      const { data: destTruck } = await supabase
        .from('truck_inventory')
        .select('id, stock')
        .eq('seller_id', destSellerId)
        .eq('product_id', productId)
        .maybeSingle()

      const previousDestStock = destTruck ? toNum(destTruck.stock) : 0
      const newDestStock = previousDestStock + quantity

      if (destTruck) {
        await supabase.from('truck_inventory').update({ stock: newDestStock }).eq('id', destTruck.id)
      } else {
        await supabase.from('truck_inventory').insert({ seller_id: destSellerId, product_id: productId, stock: newDestStock })
      }

      await supabase.from('stock_movements').insert({
        product_id: productId,
        seller_id: sellerId,
        type: 'TRANSFERT_OUT',
        quantity,
        previous_stock: previousSourceStock,
        new_stock: newSourceStock,
        reference_id: id,
        notes: `Transfert Camion → Camion approuvé`,
      })
    }
  }

  const { error: updateError } = await supabase
    .from('transfers')
    .update({ status: approved ? 'APPROVED' : 'REJECTED' })
    .eq('id', id)

  if (updateError) {
    console.error('Error updating transfer status:', updateError)
    return { success: false, error: 'Erreur lors de la mise à jour du statut' }
  }

  revalidatePath('/admin/transfers')
  revalidatePath('/admin/inventory')

  return { success: true }
}

// ============================================================
// SECTORS
// ============================================================
