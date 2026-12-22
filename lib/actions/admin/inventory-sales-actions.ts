'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import {
  toNum,
  asString,
  getTodayRange,
} from './shared-helpers'
import type {
  DepotProduct,
  TruckItem,
  StockMovement,
  AdminSale,
  AdminProduct,
  SalesFilters,
} from '@/lib/types/admin'

export async function getDepotInventory(): Promise<DepotProduct[]> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('products')
    .select('id, code, designation, ref, pu, stock, packaging_qty, category, image_url')
    .order('code', { ascending: true })

  if (error) {
    console.error('Error fetching depot inventory:', error)
    return []
  }

  return (data || []).map((row: Record<string, unknown>) => {
    const stock = toNum(row.stock)
    const packagingQty = toNum(row.packaging_qty, 1)
    return {
      id: asString(row.id),
      code: asString(row.code),
      designation: asString(row.designation),
      ref: row.ref ? asString(row.ref) : null,
      pu: toNum(row.pu),
      stock,
      packaging_qty: packagingQty,
      category: row.category ? asString(row.category) : null,
      image_url: row.image_url ? asString(row.image_url) : null,
      valeur: stock * toNum(row.pu),
      stockColis: Math.floor(stock / packagingQty),
      stockUnites: Math.round((stock % packagingQty) * 100) / 100,
    }
  })
}

export async function getTruckInventoryForSeller(sellerId: string): Promise<TruckItem[]> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('truck_inventory')
    .select(
      `
      id,
      seller_id,
      product_id,
      stock,
      product:products!product_id(
        id,
        code,
        designation,
        ref,
        pu,
        packaging_qty,
        category,
        image_url
      )
    `
    )
    .eq('seller_id', sellerId)
    .order('stock', { ascending: false })

  if (error) {
    console.error('Error fetching truck inventory:', error)
    return []
  }

  return (data || []).map((row: Record<string, unknown>) => {
    const product = row.product as Record<string, unknown> | null
    return {
      id: asString(row.id),
      seller_id: asString(row.seller_id),
      product_id: asString(row.product_id),
      stock: toNum(row.stock),
      product: {
        id: asString(product?.id),
        code: asString(product?.code),
        designation: asString(product?.designation),
        ref: product?.ref ? asString(product?.ref) : null,
        pu: toNum(product?.pu),
        packaging_qty: toNum(product?.packaging_qty, 1),
        category: product?.category ? asString(product?.category) : null,
        image_url: product?.image_url ? asString(product?.image_url) : null,
      },
    }
  })
}

export async function getStockMovements(limit = 200): Promise<StockMovement[]> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('stock_movements')
    .select(
      `
      *,
      product:products!product_id(id, code, designation),
      seller:profiles!seller_id(id, full_name, seller_code)
    `
    )
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('Error fetching stock movements:', error)
    return []
  }

  return (data || []).map((row: Record<string, unknown>) => {
    const product = row.product as Record<string, unknown> | null
    const seller = row.seller as Record<string, unknown> | null
    return {
      id: asString(row.id),
      seller_id: asString(row.seller_id),
      product_id: asString(row.product_id),
      type: asString(row.type) as StockMovement['type'],
      quantity: toNum(row.quantity),
      previous_stock: toNum(row.previous_stock),
      new_stock: toNum(row.new_stock),
      reference_id: row.reference_id ? asString(row.reference_id) : null,
      notes: row.notes ? asString(row.notes) : null,
      created_at: asString(row.created_at),
      product: product
        ? {
            id: asString(product.id),
            code: asString(product.code),
            designation: asString(product.designation),
          }
        : undefined,
      seller: seller
        ? {
            id: asString(seller.id),
            full_name: asString(seller.full_name),
            seller_code: asString(seller.seller_code),
          }
        : undefined,
    }
  })
}

export async function receiveFactoryShipment(items: { productId: string; quantity: number }[], notes?: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  if (!items.length) {
    return { success: false, error: 'Aucun article à recevoir' }
  }

  for (const item of items) {
    if (item.quantity <= 0) {
      return { success: false, error: `Quantité invalide pour le produit ${item.productId}` }
    }

    const { data: product, error: productError } = await supabase
      .from('products')
      .select('id, stock, code, designation, pu')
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

    const { error: movementError } = await supabase
      .from('stock_movements')
      .insert({
        product_id: item.productId,
        type: 'RECEPTION_USINE',
        quantity: item.quantity,
        previous_stock: previousStock,
        new_stock: newStock,
        notes: notes || 'Réception usine Danone',
      })

    if (movementError) {
      console.error('Error recording stock movement:', movementError)
      return { success: false, error: `Échec d'enregistrement du mouvement pour ${product.code}` }
    }
  }

  revalidatePath('/admin/inventory')
  revalidatePath('/admin/loading')

  return { success: true }
}

export async function processTruckLoading(
  sellerId: string,
  items: { productId: string; quantity: number }[],
  notes?: string
): Promise<{ success: boolean; error?: string; referenceId?: string }> {
  const supabase = await createClient()

  if (!sellerId) {
    return { success: false, error: 'Veuillez sélectionner un camion/vendeur' }
  }

  if (!items.length) {
    return { success: false, error: 'Aucun article à charger' }
  }

  const referenceId = crypto.randomUUID()

  for (const item of items) {
    if (item.quantity <= 0) {
      return { success: false, error: 'Quantité invalide' }
    }

    const { data: product, error: productError } = await supabase
      .from('products')
      .select('id, stock, code, designation, pu')
      .eq('id', item.productId)
      .single()

    if (productError || !product) {
      return { success: false, error: `Produit introuvable: ${item.productId}` }
    }

    const depotStock = toNum(product.stock)
    if (depotStock < item.quantity) {
      return {
        success: false,
        error: `Stock insuffisant pour ${product.code}: disponible ${depotStock}, demandé ${item.quantity}`,
      }
    }

    const _previousDepotStock = depotStock
    const newDepotStock = depotStock - item.quantity

    const { error: depotUpdateError } = await supabase
      .from('products')
      .update({ stock: newDepotStock, updated_at: new Date().toISOString() })
      .eq('id', item.productId)

    if (depotUpdateError) {
      console.error('Error updating depot stock:', depotUpdateError)
      return { success: false, error: `Échec de mise à jour du stock dépôt pour ${product.code}` }
    }

    const { data: existingTruckStock } = await supabase
      .from('truck_inventory')
      .select('id, stock')
      .eq('seller_id', sellerId)
      .eq('product_id', item.productId)
      .maybeSingle()

    const previousTruckStock = existingTruckStock ? toNum(existingTruckStock.stock) : 0
    const newTruckStock = previousTruckStock + item.quantity

    if (existingTruckStock) {
      const { error: truckUpdateError } = await supabase
        .from('truck_inventory')
        .update({ stock: newTruckStock, updated_at: new Date().toISOString() })
        .eq('id', existingTruckStock.id)

      if (truckUpdateError) {
        console.error('Error updating truck stock:', truckUpdateError)
        return { success: false, error: `Échec de mise à jour du stock camion pour ${product.code}` }
      }
    } else {
      const { error: truckInsertError } = await supabase
        .from('truck_inventory')
        .insert({
          seller_id: sellerId,
          product_id: item.productId,
          stock: newTruckStock,
        })

      if (truckInsertError) {
        console.error('Error inserting truck stock:', truckInsertError)
        return { success: false, error: `Échec d'insertion du stock camion pour ${product.code}` }
      }
    }

    const { error: movementError } = await supabase
      .from('stock_movements')
      .insert({
        product_id: item.productId,
        seller_id: sellerId,
        type: 'TRANSFERT_OUT',
        quantity: item.quantity,
        previous_stock: previousTruckStock,
        new_stock: newTruckStock,
        reference_id: referenceId,
        notes: notes || 'Bon de Chargement (Matin)',
      })

    if (movementError) {
      console.error('Error recording stock movement:', movementError)
      return { success: false, error: `Échec d'enregistrement du mouvement pour ${product.code}` }
    }
  }

  revalidatePath('/admin/inventory')
  revalidatePath('/admin/loading')

  return { success: true, referenceId }
}

export async function processTruckUnloading(
  sellerId: string,
  items: { productId: string; quantity: number }[],
  notes?: string
): Promise<{ success: boolean; error?: string; referenceId?: string }> {
  const supabase = await createClient()

  if (!sellerId) {
    return { success: false, error: 'Veuillez sélectionner un camion/vendeur' }
  }

  if (!items.length) {
    return { success: false, error: 'Aucun article à décharger' }
  }

  const referenceId = crypto.randomUUID()

  for (const item of items) {
    if (item.quantity <= 0) {
      return { success: false, error: 'Quantité invalide' }
    }

    const { data: product, error: productError } = await supabase
      .from('products')
      .select('id, stock, code, designation, pu')
      .eq('id', item.productId)
      .single()

    if (productError || !product) {
      return { success: false, error: `Produit introuvable: ${item.productId}` }
    }

    const { data: truckStock } = await supabase
      .from('truck_inventory')
      .select('id, stock')
      .eq('seller_id', sellerId)
      .eq('product_id', item.productId)
      .maybeSingle()

    if (!truckStock) {
      return {
        success: false,
        error: `Produit ${product.code} introuvable dans le camion`,
      }
    }

    const previousTruckStock = toNum(truckStock.stock)
    if (previousTruckStock < item.quantity) {
      return {
        success: false,
        error: `Stock camion insuffisant pour ${product.code}: disponible ${previousTruckStock}, demandé ${item.quantity}`,
      }
    }

    const newTruckStock = previousTruckStock - item.quantity

    const { error: truckUpdateError } = await supabase
      .from('truck_inventory')
      .update({ stock: newTruckStock, updated_at: new Date().toISOString() })
      .eq('id', truckStock.id)

    if (truckUpdateError) {
      console.error('Error updating truck stock:', truckUpdateError)
      return { success: false, error: `Échec de mise à jour du stock camion pour ${product.code}` }
    }

    const previousDepotStock = toNum(product.stock)
    const newDepotStock = previousDepotStock + item.quantity

    const { error: depotUpdateError } = await supabase
      .from('products')
      .update({ stock: newDepotStock, updated_at: new Date().toISOString() })
      .eq('id', item.productId)

    if (depotUpdateError) {
      console.error('Error updating depot stock:', depotUpdateError)
      return { success: false, error: `Échec de mise à jour du stock dépôt pour ${product.code}` }
    }

    const { error: movementError } = await supabase
      .from('stock_movements')
      .insert({
        product_id: item.productId,
        seller_id: sellerId,
        type: 'TRANSFERT_IN',
        quantity: item.quantity,
        previous_stock: previousTruckStock,
        new_stock: newTruckStock,
        reference_id: referenceId,
        notes: notes || 'Bon de Déchargement (Soir)',
      })

    if (movementError) {
      console.error('Error recording stock movement:', movementError)
      return { success: false, error: `Échec d'enregistrement du mouvement pour ${product.code}` }
    }
  }

  revalidatePath('/admin/inventory')
  revalidatePath('/admin/loading')

  return { success: true, referenceId }
}

export async function adjustInventory(
  items: { productId: string; actualStock: number }[],
  reason?: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  if (!items.length) {
    return { success: false, error: 'Aucun article à ajuster' }
  }

  for (const item of items) {
    if (item.actualStock < 0) {
      return { success: false, error: 'Stock ne peut pas être négatif' }
    }

    const { data: product, error: productError } = await supabase
      .from('products')
      .select('id, stock, code, designation, pu')
      .eq('id', item.productId)
      .single()

    if (productError || !product) {
      return { success: false, error: `Produit introuvable: ${item.productId}` }
    }

    const previousStock = toNum(product.stock)
    const difference = item.actualStock - previousStock

    if (difference === 0) continue

    const { error: updateError } = await supabase
      .from('products')
      .update({ stock: item.actualStock, updated_at: new Date().toISOString() })
      .eq('id', item.productId)

    if (updateError) {
      console.error('Error adjusting stock:', updateError)
      return { success: false, error: `Échec d'ajustement pour ${product.code}` }
    }

    const { error: movementError } = await supabase
      .from('stock_movements')
      .insert({
        product_id: item.productId,
        type: 'AJUSTEMENT',
        quantity: Math.round(difference * 100) / 100,
        previous_stock: previousStock,
        new_stock: item.actualStock,
        notes: reason || 'Ajustement inventaire manuel',
      })

    if (movementError) {
      console.error('Error recording adjustment movement:', movementError)
      return { success: false, error: `Échec d'enregistrement de l'ajustement pour ${product.code}` }
    }
  }

  revalidatePath('/admin/inventory')
  revalidatePath('/admin/loading')

  return { success: true }
}

export async function getTruckLoadingHistory(sellerId?: string): Promise<StockMovement[]> {
  const supabase = await createClient()

  let query = supabase
    .from('stock_movements')
    .select(
      `
      *,
      product:products!product_id(id, code, designation, pu),
      seller:profiles!seller_id(id, full_name, seller_code)
    `
    )
    .in('type', ['TRANSFERT_OUT', 'TRANSFERT_IN'])
    .order('created_at', { ascending: false })
    .limit(200)

  if (sellerId) {
    query = query.eq('seller_id', sellerId)
  }

  const { data, error } = await query

  if (error) {
    console.error('Error fetching truck loading history:', error)
    return []
  }

  return (data || []).map((row: Record<string, unknown>) => {
    const product = row.product as Record<string, unknown> | null
    const seller = row.seller as Record<string, unknown> | null
    return {
      id: asString(row.id),
      seller_id: asString(row.seller_id),
      product_id: asString(row.product_id),
      type: asString(row.type) as StockMovement['type'],
      quantity: toNum(row.quantity),
      previous_stock: toNum(row.previous_stock),
      new_stock: toNum(row.new_stock),
      reference_id: row.reference_id ? asString(row.reference_id) : null,
      notes: row.notes ? asString(row.notes) : null,
      created_at: asString(row.created_at),
      product: product
        ? {
            id: asString(product.id),
            code: asString(product.code),
            designation: asString(product.designation),
            pu: toNum(product.pu),
          }
        : undefined,
      seller: seller
        ? {
            id: asString(seller.id),
            full_name: asString(seller.full_name),
            seller_code: asString(seller.seller_code),
          }
        : undefined,
    }
  })
}

export async function getSellerTodaySales(sellerId: string): Promise<{ totalUnits: number; totalValue: number }> {
  const supabase = await createClient()
  const { start, end } = getTodayRange()

  const { data: sales, error: salesError } = await supabase
    .from('sales')
    .select('id')
    .eq('seller_id', sellerId)
    .gte('created_at', start)
    .lte('created_at', end)

  if (salesError || !sales || sales.length === 0) {
    return { totalUnits: 0, totalValue: 0 }
  }

  const saleIds = sales.map((s) => s.id)

  const { data: saleItems, error: itemsError } = await supabase
    .from('sale_items')
    .select('quantity, total')
    .in('sale_id', saleIds)

  if (itemsError || !saleItems) {
    return { totalUnits: 0, totalValue: 0 }
  }

  const totalUnits = saleItems.reduce((sum, item) => sum + toNum(item.quantity), 0)
  const totalValue = saleItems.reduce((sum, item) => sum + toNum(item.total), 0)

  return { totalUnits, totalValue }
}

export async function getAdminSales(filters: SalesFilters = {}): Promise<AdminSale[]> {
  const supabase = await createClient()

  let query = supabase
    .from('sales')
    .select(
      `
      id,
      invoice_number,
      seller_id,
      client_id,
      total,
      discount,
      reg_amount,
      payment_method,
      check_number,
      due_date,
      created_at,
      client:clients!client_id(code, name, sector_id, sector:sectors!sector_id(code, name)),
      seller:profiles!seller_id(full_name, seller_code),
      sale_items(
        product_id,
        quantity,
        unit_price,
        discount,
        total,
        product:products!product_id(code, designation, ref)
      )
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
  if (filters.paymentMethod) {
    query = query.eq('payment_method', filters.paymentMethod)
  }
  if (filters.search) {
    const term = `%${filters.search}%`
    query = query.or(`invoice_number.ilike.${term},clients.name.ilike.${term}`)
  }

  const { data, error } = await query

  if (error) {
    console.error('Error fetching admin sales:', error)
    return []
  }

  return (data || []).map((row: Record<string, unknown>) => {
    const client = row.client as Record<string, unknown> | null
    const seller = row.seller as Record<string, unknown> | null
    const clientSector = client?.sector as Record<string, unknown> | null
    const items = (row.sale_items as Record<string, unknown>[] || []).map((item) => {
      const product = item.product as Record<string, unknown> | null
      return {
        product_id: asString(item.product_id),
        product_code: asString(product?.code),
        product_designation: asString(product?.designation),
        product_ref: product?.ref ? asString(product.ref) : null,
        quantity: toNum(item.quantity),
        unit_price: toNum(item.unit_price),
        discount: toNum(item.discount),
        total: toNum(item.total),
      }
    })

    const total = toNum(row.total)
    const discount = toNum(row.discount)
    const regAmount = toNum(row.reg_amount)

    return {
      id: asString(row.id),
      invoice_number: asString(row.invoice_number),
      created_at: asString(row.created_at),
      seller_id: asString(row.seller_id),
      seller_name: asString(seller?.full_name),
      seller_code: asString(seller?.seller_code),
      client_id: asString(row.client_id),
      client_name: asString(client?.name),
      client_code: asString(client?.code),
      sector_id: clientSector ? asString(clientSector.id) : null,
      sector_name: clientSector ? asString(clientSector.name) : null,
      total,
      discount,
      reg_amount: regAmount,
      balance_due: Math.max(0, total - regAmount),
      payment_method: asString(row.payment_method) as AdminSale['payment_method'],
      check_number: row.check_number ? asString(row.check_number) : null,
      due_date: row.due_date ? asString(row.due_date) : null,
      items,
    }
  })
}

export async function getProductsForSelect(): Promise<{ id: string; code: string; designation: string }[]> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('products')
    .select('id, code, designation')
    .order('code', { ascending: true })

  if (error) {
    console.error('Error fetching products:', error)
    return []
  }

  return (data || []).map((row: Record<string, unknown>) => ({
    id: asString(row.id),
    code: asString(row.code),
    designation: asString(row.designation),
  }))
}

export async function getProductsForAdmin(): Promise<AdminProduct[]> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('products')
    .select('id, code, designation, ref, pu, packaging_qty, category, image_url, agency_id, stock, is_active, created_at')
    .order('code', { ascending: true })

  if (error) {
    console.error('Error fetching products:', error)
    return []
  }

  return (data || []).map((row: Record<string, unknown>) => ({
    id: asString(row.id),
    code: asString(row.code),
    designation: asString(row.designation),
    ref: row.ref ? asString(row.ref) : null,
    pu: toNum(row.pu),
    packaging_qty: toNum(row.packaging_qty, 1),
    category: row.category ? asString(row.category) : null,
    image_url: row.image_url ? asString(row.image_url) : null,
    agency_id: asString(row.agency_id),
    stock: toNum(row.stock),
    is_active: row.is_active === true || row.is_active === 'true',
    created_at: asString(row.created_at),
  }))
}

export async function saveProduct(input: {
  id?: string
  code: string
  designation: string
  ref?: string | null
  pu: number
  packaging_qty: number
  category?: string | null
  image_url?: string | null
  stock?: number
  is_active?: boolean
}): Promise<{ success: boolean; error?: string; id?: string }> {
  const supabase = await createClient()

  if (!input.code.trim() || !input.designation.trim() || input.pu < 0) {
    return { success: false, error: 'Code, désignation et prix sont requis' }
  }

  const payload = {
    code: input.code.trim(),
    designation: input.designation.trim(),
    ref: input.ref || null,
    pu: input.pu,
    packaging_qty: Math.max(1, input.packaging_qty),
    category: input.category || null,
    image_url: input.image_url || null,
    stock: input.stock ?? 0,
    is_active: input.is_active ?? true,
    updated_at: new Date().toISOString(),
  }

  if (input.id) {
    const { error } = await supabase.from('products').update(payload).eq('id', input.id)
    if (error) {
      console.error('Error updating product:', error)
      return { success: false, error: error.message || 'Erreur lors de la mise à jour' }
    }
    revalidatePath('/admin/products')
    revalidatePath('/admin/inventory')
    return { success: true, id: input.id }
  }

  const { data, error } = await supabase.from('products').insert(payload).select('id').single()

  if (error || !data) {
    console.error('Error creating product:', error)
    return { success: false, error: error?.message || 'Erreur lors de la création' }
  }

  revalidatePath('/admin/products')
  revalidatePath('/admin/inventory')

  return { success: true, id: data.id as string }
}

export async function deleteProduct(id: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const { error } = await supabase.from('products').update({ is_active: false, updated_at: new Date().toISOString() }).eq('id', id)

  if (error) {
    console.error('Error deleting product:', error)
    return { success: false, error: 'Erreur lors de la suppression' }
  }

  revalidatePath('/admin/products')
  revalidatePath('/admin/inventory')

  return { success: true }
}
