'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { getSharedFilePath, updateJsonAtomically } from '@/lib/shared-paths'
import type {
  CreateSaleInput,
  Invoice,
  PaymentMethod,
  SaleItemInput,
  SaleItem,
  Client,
  Seller,
} from '@/lib/types/sales'

function toNum(v: unknown, fallback = 0): number {
  const n = typeof v === 'number' ? v : parseFloat(String(v))
  return Number.isFinite(n) ? n : fallback
}

function asRecord(v: unknown): Record<string, unknown> {
  return (v as Record<string, unknown>) || {}
}

function asString(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback
}

async function mirrorSaleToSharedPosSales(invoice: Invoice): Promise<void> {
  try {
    const salesPath = getSharedFilePath('shared-pos-sales.json')
    await updateJsonAtomically<Array<Record<string, any>>>(salesPath, [], (current) => {
      const list = Array.isArray(current) ? current : []
      const ticket = {
        id: invoice.invoice_number,
        saleId: invoice.id,
        sellerCode: invoice.seller.seller_code || '105',
        agency: `${invoice.seller.seller_code || '105'}:${invoice.seller.full_name || 'Desktop'}`,
        clientId: invoice.client.code || invoice.client.id || '999',
        clientCode: invoice.client.code || '999',
        client: invoice.client.name || '#clients divers',
        paymentMode: invoice.payment_method,
        checkNumber: invoice.check_number,
        dueDate: invoice.due_date,
        items: invoice.items.map((mi) => ({
          code: mi.product?.code || mi.product_id,
          ref: mi.product?.ref || null,
          designation: mi.product?.designation || mi.product_id,
          prix: mi.unit_price,
          qte: mi.quantity,
          total: mi.total,
        })),
        grossTotal: invoice.total + invoice.discount,
        exchangeTotal: 0,
        exchangeItems: [],
        total: invoice.total,
        received: invoice.reg_amount,
        balanceDue: invoice.balance_due,
        casiersDelivered: invoice.casiers_delivered ?? 0,
        casiersReturned: invoice.casiers_returned ?? 0,
        createdAt: invoice.created_at,
        source: 'SALGES_Desktop',
      }
      const filtered = list.filter((it) => it?.id !== ticket.id && it?.saleId !== ticket.saleId)
      return [ticket, ...filtered].slice(0, 1000)
    })
  } catch {
    // Non-blocking: shared-pos-sales mirror is best-effort
  }
}

export async function createSale(input: CreateSaleInput): Promise<Invoice> {
  if (!input.items || input.items.length === 0) {
    throw new Error('لا توجد عناصر في الفاتورة')
  }

  const sellerId = input.sellerId || '11111111-1111-1111-1111-111111111105'

  try {
    const supabase = await createClient()

    const pItems = input.items.map((item: SaleItemInput) => ({
      productId: item.productId,
      quantity: item.quantity,
      unitPrice: toNum(item.unitPrice),
      discount: toNum(item.discount, 0),
      totalLine: toNum(item.totalLine, item.quantity * item.unitPrice),
    }))

    const { data: result, error: rpcError } = await supabase.rpc('create_pda_sale', {
      p_seller_id: sellerId,
      p_client_id: input.clientId,
      p_payment_method: input.paymentMethod,
      p_reg_amount: toNum(input.regAmount),
      p_items: pItems,
      p_discount: toNum(input.discount, 0),
      p_check_number: input.checkNumber || null,
      p_due_date: input.dueDate || null,
    })

    if (!rpcError && result) {
      const saleData = result as Record<string, unknown>

      const { data: sale, error: saleError } = await supabase
        .from('sales')
        .select(
          `
          id,
          invoice_number,
          total,
          discount,
          reg_amount,
          payment_method,
          check_number,
          due_date,
          created_at,
          seller:profiles!seller_id(full_name, seller_code, phone),
          client:clients!client_id(id, name, code, phone, ice, address, balance, prix_type, sector:sectors!sector_id(id, code, name))
        `
        )
        .eq('id', saleData.id)
        .single()

      if (!saleError && sale) {
        const { data: items } = await supabase
          .from('sale_items')
          .select(
            `
            id,
            sale_id,
            product_id,
            quantity,
            unit_price,
            discount,
            total,
            product:products!product_id(code, designation, ref)
          `
          )
          .eq('sale_id', saleData.id)

        const sellerRecord = asRecord(sale.seller)
        const mappedSeller: Seller = {
          id: sellerId,
          agency_id: '',
          full_name: asString(sellerRecord.full_name, 'SAID KENCHOUR'),
          seller_code: asString(sellerRecord.seller_code, '105'),
          phone: asString(sellerRecord.phone, '0536 60 00 45'),
        }

        const clientRecord = asRecord(sale.client)
        const sectorRecord = asRecord(clientRecord.sector)
        const mappedClient: Client = {
          id: asString(clientRecord.id) || input.clientId,
          agency_id: '',
          sector_id: asString(sectorRecord.id) || null,
          code: asString(clientRecord.code, '999'),
          name: asString(clientRecord.name, '#clients divers'),
          phone: asString(clientRecord.phone) || null,
          ice: asString(clientRecord.ice) || null,
          address: asString(clientRecord.address) || null,
          balance: toNum(clientRecord.balance),
          prix_type: (asString(clientRecord.prix_type, 'detail') as Client['prix_type']),
          notes: null,
          is_active: true,
          created_at: '',
          updated_at: '',
          sector: sectorRecord.id
            ? {
                id: asString(sectorRecord.id),
                code: asString(sectorRecord.code),
                name: asString(sectorRecord.name),
              }
            : null,
        }

        const mappedItems: SaleItem[] = (items || []).map((item) => {
          const productRecord = asRecord(item.product)
          return {
            id: item.id,
            sale_id: item.sale_id,
            product_id: item.product_id,
            quantity: item.quantity,
            unit_price: toNum(item.unit_price),
            discount: toNum(item.discount, 0),
            total: toNum(item.total),
            product: productRecord.code
              ? {
                  code: asString(productRecord.code),
                  designation: asString(productRecord.designation),
                  ref: asString(productRecord.ref) || null,
                }
              : null,
          }
        })

        const invoice: Invoice = {
          id: sale.id,
          invoice_number: sale.invoice_number,
          header: 'Central Danone *Depositaire Rif *',
          seller: mappedSeller,
          client: mappedClient,
          items: mappedItems,
          payment: {
            method: (sale.payment_method as PaymentMethod) || input.paymentMethod,
            regAmount: toNum(sale.reg_amount),
            checkNumber: asString(sale.check_number) || null,
            dueDate: asString(sale.due_date) || null,
            total: toNum(sale.total),
            balanceDue: toNum(sale.total) - toNum(sale.reg_amount),
          },
          total: toNum(sale.total),
          discount: toNum(sale.discount, 0),
          reg_amount: toNum(sale.reg_amount),
          balance_due: toNum(sale.total) - toNum(sale.reg_amount),
          payment_method: (sale.payment_method as PaymentMethod) || input.paymentMethod,
          check_number: asString(sale.check_number) || null,
          due_date: asString(sale.due_date) || null,
          created_at: sale.created_at,
        }

        revalidatePath('/sales')
        revalidatePath('/sales/new')
        revalidatePath('/invoices')

        await mirrorSaleToSharedPosSales(invoice)

        return invoice
      }
    }
  } catch (err) {
    console.error('Error in createSale Supabase RPC, falling back to local invoice generation:', err)
  }

  // Fallback local invoice generation
  const now = new Date()
  const invoiceNumber = `BL105-${String(Date.now()).slice(-5)}`
  const totalAmount = input.items.reduce((s, it) => s + (it.totalLine || (it.quantity * it.unitPrice)), 0)
  const discount = toNum(input.discount, 0)
  const finalTotal = Math.max(0, totalAmount - discount)
  const regAmount = toNum(input.regAmount, 0)
  const balanceDue = input.paymentMethod === 'CREDIT' ? finalTotal : Math.max(0, finalTotal - regAmount)

  const fallbackClient: Client = {
    id: input.clientId,
    agency_id: '11111111-0000-0000-0000-000000000105',
    sector_id: null,
    code: input.clientId === 'divers' ? '999' : '999',
    name: input.clientId === 'divers' ? '#clients divers زبناء الشاحنة' : 'Client Comptoir',
    phone: null,
    ice: null,
    address: null,
    balance: balanceDue,
    prix_type: 'detail',
    notes: null,
    is_active: true,
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
  }

  const fallbackSeller: Seller = {
    id: sellerId,
    agency_id: '11111111-0000-0000-0000-000000000105',
    full_name: 'SAID KENCHOUR',
    seller_code: '105',
    phone: '0536 60 00 45',
  }

  const invoice: Invoice = {
    id: `sale-${Date.now()}`,
    invoice_number: invoiceNumber,
    header: 'Central Danone *Depositaire Rif *',
    seller: fallbackSeller,
    client: fallbackClient,
    items: input.items.map((it, idx) => ({
      id: `item-${idx}-${Date.now()}`,
      sale_id: `sale-${Date.now()}`,
      product_id: it.productId,
      quantity: it.quantity,
      unit_price: it.unitPrice,
      discount: it.discount,
      total: it.totalLine || (it.quantity * it.unitPrice),
      product: {
        code: it.productId.replace('prod-', '').replace('trk-', ''),
        designation: `Article ${it.productId.replace('prod-', '').replace('trk-', '')}`,
        ref: null,
      },
    })),
    payment: {
      method: input.paymentMethod,
      regAmount,
      checkNumber: input.checkNumber || null,
      dueDate: input.dueDate || null,
      total: finalTotal,
      balanceDue,
    },
    total: finalTotal,
    discount,
    reg_amount: regAmount,
    balance_due: balanceDue,
    payment_method: input.paymentMethod,
    check_number: input.checkNumber || null,
    due_date: input.dueDate || null,
    created_at: now.toISOString(),
  }

  revalidatePath('/sales')
  revalidatePath('/sales/new')
  revalidatePath('/invoices')

  await mirrorSaleToSharedPosSales(invoice)

  return invoice
}

export async function getSaleById(id: string): Promise<Invoice | null> {
  const supabase = await createClient()

  const { data: sale, error: saleError } = await supabase
    .from('sales')
    .select(
      `
      id,
      invoice_number,
      total,
      discount,
      reg_amount,
      payment_method,
      check_number,
      due_date,
      created_at,
      seller:profiles!seller_id(full_name, seller_code, phone),
      client:clients!client_id(id, name, code, phone, ice, address, balance, prix_type, sector:sectors!sector_id(id, code, name))
    `
    )
    .eq('id', id)
    .single()

  if (saleError || !sale) {
    return null
  }

  const { data: items, error: itemsError } = await supabase
    .from('sale_items')
    .select(
      `
      id,
      sale_id,
      product_id,
      quantity,
      unit_price,
      discount,
      total,
      product:products!product_id(code, designation, ref)
    `
    )
    .eq('sale_id', id)

  if (itemsError) {
    throw new Error(itemsError.message)
  }

  const sellerRecord = asRecord(sale.seller)
  const mappedSeller: Seller = {
    id: '',
    agency_id: '',
    full_name: asString(sellerRecord.full_name),
    seller_code: asString(sellerRecord.seller_code),
    phone: asString(sellerRecord.phone) || null,
  }

  const clientRecord = asRecord(sale.client)
  const sectorRecord = asRecord(clientRecord.sector)
  const mappedClient: Client = {
    id: asString(clientRecord.id) || '',
    agency_id: '',
    sector_id: asString(sectorRecord.id) || null,
    code: asString(clientRecord.code),
    name: asString(clientRecord.name),
    phone: asString(clientRecord.phone) || null,
    ice: asString(clientRecord.ice) || null,
    address: asString(clientRecord.address) || null,
    balance: toNum(clientRecord.balance),
    prix_type: (asString(clientRecord.prix_type, 'detail') as Client['prix_type']),
    notes: null,
    is_active: true,
    created_at: '',
    updated_at: '',
    sector: sectorRecord.id
      ? {
          id: asString(sectorRecord.id),
          code: asString(sectorRecord.code),
          name: asString(sectorRecord.name),
        }
      : null,
  }

  const mappedItems: SaleItem[] = (items || []).map((item) => {
    const productRecord = asRecord(item.product)
    return {
      id: item.id,
      sale_id: item.sale_id,
      product_id: item.product_id,
      quantity: item.quantity,
      unit_price: toNum(item.unit_price),
      discount: toNum(item.discount, 0),
      total: toNum(item.total),
      product: productRecord.id
        ? {
            code: asString(productRecord.code),
            designation: asString(productRecord.designation),
            ref: asString(productRecord.ref) || null,
          }
        : null,
    }
  })

  const invoice: Invoice = {
    id: sale.id,
    invoice_number: sale.invoice_number,
    header: 'Central Danone *Depositaire Rif *',
    seller: mappedSeller,
    client: mappedClient,
    items: mappedItems,
    payment: {
      method: sale.payment_method as PaymentMethod,
      regAmount: toNum(sale.reg_amount),
      checkNumber: asString(sale.check_number) || null,
      dueDate: asString(sale.due_date) || null,
      total: toNum(sale.total),
      balanceDue: toNum(sale.total) - toNum(sale.reg_amount),
    },
    total: toNum(sale.total),
    discount: toNum(sale.discount, 0),
    reg_amount: toNum(sale.reg_amount),
    balance_due: toNum(sale.total) - toNum(sale.reg_amount),
    payment_method: sale.payment_method as PaymentMethod,
    check_number: asString(sale.check_number) || null,
    due_date: asString(sale.due_date) || null,
    created_at: sale.created_at,
  }

  return invoice
}

export async function getSales() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('sales')
    .select(
      `
      id,
      invoice_number,
      total,
      discount,
      reg_amount,
      payment_method,
      check_number,
      due_date,
      created_at,
      client:clients!client_id(name, code),
      seller:profiles!seller_id(full_name)
    `
    )
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error fetching sales:', error)
    return []
  }

  return data || []
}

export async function getSalesHistory(startDate?: string, endDate?: string) {
  const supabase = await createClient()

  let query = supabase
    .from('sales')
    .select(
      `
      id,
      invoice_number,
      total,
      created_at,
      client:clients!client_id(name, code, address, notes),
      seller:profiles!seller_id(full_name, seller_code)
    `
    )
    .order('created_at', { ascending: false })

  if (startDate) {
    query = query.gte('created_at', `${startDate}T00:00:00`)
  }
  if (endDate) {
    query = query.lte('created_at', `${endDate}T23:59:59`)
  }

  const { data, error } = await query

  if (error) {
    console.error('Error fetching sales history:', error)
    return []
  }

  return data || []
}

export async function getFinancialMovements(startDate?: string, endDate?: string) {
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
    console.error('Error fetching financial movements:', error)
    return []
  }

  const rows = (data || []) as Record<string, unknown>[]
  let cumulative = 0
  return rows.map((row) => {
    const amount = toNum(row.amount)
    cumulative += amount
    return {
      id: String(row.id),
      type: String(row.type ?? ''),
      amount,
      description: row.description ? String(row.description) : null,
      reference_id: row.reference_id ? String(row.reference_id) : null,
      reference_type: row.reference_type ? String(row.reference_type) : null,
      date: String(row.date ?? ''),
      created_at: String(row.created_at ?? ''),
      solde: cumulative,
    }
  })
}
