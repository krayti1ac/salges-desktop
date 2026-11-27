'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import type { ProductExchange, Transfer, Expense } from '@/lib/types/sales'

function toNum(v: unknown, fallback = 0): number {
  const n = typeof v === 'number' ? v : parseFloat(String(v))
  return Number.isFinite(n) ? n : fallback
}

async function getEffectiveSellerId(supabase: any, user: any, providedSellerId?: string): Promise<string> {
  if (providedSellerId) return providedSellerId
  if (user?.id) return user.id
  try {
    const { data: profile } = await supabase.from('profiles').select('id').limit(1).maybeSingle()
    if (profile?.id) return profile.id
  } catch {}
  return '11111111-1111-1111-1111-111111111105'
}

export async function createExpense(input: {
  category: string
  amount: number
  date: string
  description?: string
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data, error } = await supabase
    .from('expenses')
    .insert({
      category: input.category,
      amount: toNum(input.amount),
      date: input.date,
      description: input.description || null,
      seller_id: user?.id || null,
    })
    .select('*')
    .single()

  if (error) {
    throw new Error(error.message || 'فشل تسجيل المصروف')
  }

  revalidatePath('/expenses')

  return data as Expense
}

export async function getExpenses() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data, error } = await supabase
    .from('expenses')
    .select('*')
    .eq('seller_id', user?.id || '')
    .order('date', { ascending: false })

  if (error) {
    console.error('Error fetching expenses:', error)
    return []
  }

  return (data as Expense[]) || []
}

export async function createTransfer(input: {
  fromWarehouse: string
  toWarehouse: string
  productId: string
  quantity: number
  type: 'TRANSFERT_IN' | 'TRANSFERT_OUT'
  notes?: string
  sellerId?: string
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const sellerId = await getEffectiveSellerId(supabase, user, input.sellerId)

  if (input.quantity <= 0) {
    return { success: false, error: 'الكمية يجب أن تكون أكبر من صفر' }
  }

  const { data: product, error: productError } = await supabase
    .from('products')
    .select('id, stock, code, designation')
    .eq('id', input.productId)
    .single()

  if (productError || !product) {
    return { success: false, error: 'المنتج غير موجود' }
  }

  // Check truck inventory for seller
  const { data: truckItem } = await supabase
    .from('truck_inventory')
    .select('id, stock')
    .eq('seller_id', sellerId)
    .eq('product_id', input.productId)
    .maybeSingle()

  const previousStock = truckItem ? truckItem.stock : product.stock

  if (input.type === 'TRANSFERT_OUT' && previousStock < input.quantity) {
    return {
      success: false,
      error: `المخزون المتاح (${previousStock}) أقل من الكمية المطلوبة (${input.quantity})`,
    }
  }

  const newStock = input.type === 'TRANSFERT_IN' ? previousStock + input.quantity : Math.max(0, previousStock - input.quantity)

  const { data: transfer, error: transferError } = await supabase
    .from('transfers')
    .insert({
      from_warehouse: input.fromWarehouse,
      to_warehouse: input.toWarehouse,
      product_id: input.productId,
      quantity: input.quantity,
      type: input.type,
      notes: input.notes || null,
      seller_id: sellerId,
    })
    .select('*')
    .single()

  if (transferError) {
    return { success: false, error: 'فشل تسجيل التحويل' }
  }

  // Update truck inventory
  if (truckItem) {
    await supabase
      .from('truck_inventory')
      .update({ stock: newStock, updated_at: new Date().toISOString() })
      .eq('id', truckItem.id)
  } else {
    await supabase.from('truck_inventory').insert({
      seller_id: sellerId,
      product_id: input.productId,
      stock: newStock,
    })
  }

  // Update main product stock as well
  const newProdStock = input.type === 'TRANSFERT_IN' ? Math.max(0, product.stock - input.quantity) : product.stock + input.quantity
  await supabase.from('products').update({ stock: newProdStock }).eq('id', input.productId)

  const { error: movementError } = await supabase
    .from('stock_movements')
    .insert({
      seller_id: sellerId,
      product_id: input.productId,
      type: input.type,
      quantity: input.type === 'TRANSFERT_IN' ? input.quantity : -input.quantity,
      previous_stock: previousStock,
      new_stock: newStock,
      notes: input.type === 'TRANSFERT_IN'
        ? `استلام من ${input.fromWarehouse} إلى ${input.toWarehouse}`
        : `تحويل من ${input.fromWarehouse} إلى ${input.toWarehouse}`,
      reference_id: transfer.id,
    })

  if (movementError) {
    console.error('Error inserting stock movement:', movementError)
  }

  revalidatePath('/transfers')
  revalidatePath('/inventory')

  return { success: true, data: transfer as Transfer }
}

export async function getTransfers() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data, error } = await supabase
    .from('transfers')
    .select('*, products(code, designation)')
    .eq('seller_id', user?.id || '')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching transfers:', error)
    return []
  }

  return (data as Transfer[]) || []
}

export async function createExchange(input: {
  clientId: string
  returnedProductId: string
  returnedQty: number
  replacementProductId: string
  replacementQty: number
  reason?: string
  sellerId?: string
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const sellerId = await getEffectiveSellerId(supabase, user, input.sellerId)

  if (input.returnedQty <= 0 || input.replacementQty <= 0) {
    return { success: false, error: 'الكميات يجب أن تكون أكبر من صفر' }
  }

  const { data: exchange, error: exchangeError } = await supabase
    .from('product_exchanges')
    .insert({
      seller_id: sellerId,
      client_id: input.clientId,
      returned_product_id: input.returnedProductId,
      returned_qty: input.returnedQty,
      replacement_product_id: input.replacementProductId,
      replacement_qty: input.replacementQty,
      reason: input.reason || null,
    })
    .select('*')
    .single()

  if (exchangeError) {
    return { success: false, error: 'فشل تسجيل التبديل' }
  }

  // 1. Deduct replacement product from truck inventory
  const { data: repTruckItem } = await supabase
    .from('truck_inventory')
    .select('id, stock')
    .eq('seller_id', sellerId)
    .eq('product_id', input.replacementProductId)
    .maybeSingle()

  const prevRepStock = repTruckItem ? repTruckItem.stock : 0
  const newRepStock = Math.max(0, prevRepStock - input.replacementQty)

  if (repTruckItem) {
    await supabase
      .from('truck_inventory')
      .update({ stock: newRepStock, updated_at: new Date().toISOString() })
      .eq('id', repTruckItem.id)
  }

  // 2. Record stock movement for exchange deduction
  await supabase.from('stock_movements').insert({
    seller_id: sellerId,
    product_id: input.replacementProductId,
    type: 'ECHANGE',
    quantity: -input.replacementQty,
    previous_stock: prevRepStock,
    new_stock: newRepStock,
    reference_id: exchange.id,
    notes: `تبديل سلع - استبدال بالمنتج (${input.reason || 'إرجاع واستبدال'})`,
  })

  // 3. Add returned product to truck inventory (or damages/returns)
  const { data: retTruckItem } = await supabase
    .from('truck_inventory')
    .select('id, stock')
    .eq('seller_id', sellerId)
    .eq('product_id', input.returnedProductId)
    .maybeSingle()

  const prevRetStock = retTruckItem ? retTruckItem.stock : 0
  const newRetStock = prevRetStock + input.returnedQty

  if (retTruckItem) {
    await supabase
      .from('truck_inventory')
      .update({ stock: newRetStock, updated_at: new Date().toISOString() })
      .eq('id', retTruckItem.id)
  } else {
    await supabase.from('truck_inventory').insert({
      seller_id: sellerId,
      product_id: input.returnedProductId,
      stock: newRetStock,
    })
  }

  revalidatePath('/exchanges')
  revalidatePath('/inventory')

  return { success: true, data: exchange as ProductExchange }
}

export async function getExchanges() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data, error } = await supabase
    .from('product_exchanges')
    .select(
      `
      *,
      returned_product:products!returned_product_id(code, designation),
      replacement_product:products!replacement_product_id(code, designation),
      client:clients!client_id(name, code)
    `
    )
    .eq('seller_id', user?.id || '')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching exchanges:', error)
    return []
  }

  return (data as ProductExchange[]) || []
}

export async function createReturn(input: {
  clientId?: string
  clientName: string
  productId: string
  quantity: number
  reason: string
  refundAmount: number
  sellerId?: string
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const sellerId = await getEffectiveSellerId(supabase, user, input.sellerId)

  if (input.quantity <= 0) {
    return { success: false, error: 'الكمية يجب أن تكون أكبر من صفر' }
  }

  const { data: returnRecord, error: returnError } = await supabase
    .from('returns')
    .insert({
      client_id: input.clientId || null,
      client_name: input.clientName,
      product_id: input.productId,
      quantity: input.quantity,
      reason: input.reason,
      refund_amount: toNum(input.refundAmount),
      seller_id: sellerId,
    })
    .select('*')
    .single()

  if (returnError) {
    return { success: false, error: 'فشل تسجيل الإرجاع' }
  }

  // 1. Update truck inventory for returned product
  const { data: truckItem } = await supabase
    .from('truck_inventory')
    .select('id, stock')
    .eq('seller_id', sellerId)
    .eq('product_id', input.productId)
    .maybeSingle()

  const prevStock = truckItem ? truckItem.stock : 0
  const newStock = prevStock + input.quantity

  if (truckItem) {
    await supabase
      .from('truck_inventory')
      .update({ stock: newStock, updated_at: new Date().toISOString() })
      .eq('id', truckItem.id)
  } else {
    await supabase.from('truck_inventory').insert({
      seller_id: sellerId,
      product_id: input.productId,
      stock: newStock,
    })
  }

  // 2. Insert stock movement with seller_id
  await supabase.from('stock_movements').insert({
    seller_id: sellerId,
    product_id: input.productId,
    type: 'RETOUR',
    quantity: input.quantity,
    previous_stock: prevStock,
    new_stock: newStock,
    reason: input.reason,
    reference_id: returnRecord.id,
  })

  // 3. Update product warehouse stock if applicable
  const { data: product } = await supabase
    .from('products')
    .select('stock')
    .eq('id', input.productId)
    .maybeSingle()

  if (product) {
    await supabase
      .from('products')
      .update({ stock: product.stock + input.quantity })
      .eq('id', input.productId)
  }

  if (input.clientId) {
    const { data: client, error: clientError } = await supabase
      .from('clients')
      .select('balance')
      .eq('id', input.clientId)
      .single()

    if (!clientError && client) {
      await supabase
        .from('clients')
        .update({ balance: client.balance - toNum(input.refundAmount) })
        .eq('id', input.clientId)
    }
  }

  revalidatePath('/returns')
  revalidatePath('/inventory')

  return { success: true, data: returnRecord }
}

export async function getReturns() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data, error } = await supabase
    .from('returns')
    .select('*, products(code, designation)')
    .eq('seller_id', user?.id || '')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching returns:', error)
    return []
  }

  return data || []
}

export async function getProductsForSelect() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('products')
    .select('id, code, designation, pu, packaging_qty')
    .order('code', { ascending: true })

  if (error) {
    console.error('Error fetching products:', error)
    return []
  }

  return data || []
}

export async function getClientsForSelect(agencyId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('clients')
    .select('id, code, name')
    .eq('agency_id', agencyId)
    .eq('is_active', true)
    .order('code', { ascending: true })

  if (error) {
    console.error('Error fetching clients:', error)
    return []
  }

  return data || []
}

export async function createPreOrder(input: {
  clientId: string
  clientName: string
  items: { productId: string; quantity: number; unitPrice: number; total: number }[]
  total: number
  notes?: string
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: preOrder, error: preOrderError } = await supabase
    .from('pre_orders')
    .insert({
      client_id: input.clientId,
      client_name: input.clientName,
      items: input.items,
      total: input.total,
      status: 'PENDING',
      notes: input.notes || null,
      seller_id: user?.id || null,
    })
    .select('*')
    .single()

  if (preOrderError) {
    return { success: false, error: 'فشل تسجيل الطلبية المسبقة' }
  }

  revalidatePath('/sales/pre-orders')
  revalidatePath('/orders/history')
  revalidatePath('/delivery')

  return { success: true, data: preOrder }
}

export async function getPreOrders() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data, error } = await supabase
    .from('pre_orders')
    .select('*')
    .eq('seller_id', user?.id || '')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching pre-orders:', error)
    return []
  }

  return (data || []) as Array<{
    id: string
    client_id: string
    client_name: string
    items: { productId: string; quantity: number; unitPrice: number; total: number }[]
    total: number
    status: string
    notes: string | null
    seller_id: string | null
    created_at: string
  }>
}

export async function updatePreOrderStatus(id: string, status: string) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('pre_orders')
    .update({ status })
    .eq('id', id)

  if (error) {
    return { success: false, error: 'فشل تحديث حالة الطلبية' }
  }

  revalidatePath('/orders/history')
  revalidatePath('/delivery')

  return { success: true }
}
