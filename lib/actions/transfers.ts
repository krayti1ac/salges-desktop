'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export interface TransferProductItem {
  productId: string
  productCode: string
  productName: string
  packagingQty: number
  cartonsQty: number
  quantity: number
  unitPrice: number
  total: number
  stockSource?: number
  stockDest?: number
}

export interface CreateTransferInput {
  transferNumber: string
  numInterne?: string
  date: string
  sourceAgency: string // 'DEPOT' ou Agency ID
  destAgency: string // 'DEPOT' ou Agency ID
  chauffeur?: string
  matricule?: string
  transportFournisseur?: string
  valeur?: number
  items: {
    productId: string
    packagingQty: number
    cartonsQty: number
    quantity: number
    unitPrice: number
    total: number
  }[]
}

export interface TransferSummary {
  id: string
  transferNumber: string
  numInterne?: string | null
  date: string
  sourceAgency: string
  destAgency: string
  chauffeur?: string | null
  matricule?: string | null
  transportFournisseur?: string | null
  valeur: number
  status: string
  itemsCount: number
  createdAt: string
}

export interface TransferDetail extends TransferSummary {
  items: TransferProductItem[]
}

export interface PreparationItem {
  productId: string
  productCode: string
  productName: string
  packagingQty: number
  totalUnitsRequested: number
  cartonsRequired: number
  looseUnits: number
  depotStockAvailable: number
}

/**
 * Récupère les données de base pour l'écran des transferts :
 * Agences, Catalogue Produits avec Packaging, et Prochain N° de Transfert.
 */
export async function getTransfersFormData() {
  try {
    const supabase = await createClient()

    const [agenciesRes, productsRes, lastTransferRes] = await Promise.all([
      supabase.from('agencies').select('id, code, name').order('code', { ascending: true }),
      supabase.from('products').select('id, code, name, unit_price, stock, packaging_qty, ref').order('name', { ascending: true }),
      supabase.from('transfers').select('transfer_number').order('created_at', { ascending: false }).limit(1),
    ])

    const agencies = (agenciesRes.data || [])
      .map((a: any) => ({
        id: a.id,
        code: a.code || '',
        name: a.name,
        label: `${a.code}:${a.name}`,
      }))
      .sort((a: any, b: any) => a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: 'base' }))

    const products = (productsRes.data || []).map((p: any) => ({
      id: p.id,
      code: p.code || '',
      name: p.name,
      unitPrice: Number(p.unit_price || 0),
      stock: Number(p.stock || 0),
      ref: p.ref || null,
      packagingQty: Number(p.packaging_qty || 1),
    }))

    // Calcul du prochain numéro de transfert (ex: 17309)
    let nextTransferNumber = '17309'
    if (lastTransferRes.data && lastTransferRes.data.length > 0) {
      const lastNum = lastTransferRes.data[0].transfer_number
      const match = (lastNum || '').match(/(\d+)$/)
      if (match) {
        nextTransferNumber = String(parseInt(match[1], 10) + 1)
      } else {
        nextTransferNumber = String(Date.now()).slice(-5)
      }
    }

    return { agencies, products, nextTransferNumber }
  } catch (err) {
    console.error('getTransfersFormData error:', err)
    return { agencies: [], products: [], nextTransferNumber: '17309' }
  }
}

/**
 * Création d'un Bon de Transfert :
 * 1. Déduction du stock source (Dépôt ou Truck Inventory)
 * 2. Ajout au stock destination (Dépôt ou Truck Inventory)
 * 3. Enregistrement des mouvements de stock
 * 4. Insertion du transfert et de ses lignes
 */
export async function createTransferDocument(input: CreateTransferInput): Promise<{ success: boolean; transferId?: string; error?: string }> {
  try {
    if (!input.transferNumber?.trim()) {
      return { success: false, error: 'Numéro de transfert obligatoire' }
    }
    if (!input.sourceAgency) {
      return { success: false, error: 'Veuillez sélectionner l\'agence source' }
    }
    if (!input.destAgency) {
      return { success: false, error: 'Veuillez sélectionner l\'agence destination' }
    }
    if (input.sourceAgency === input.destAgency) {
      return { success: false, error: 'L\'agence source et l\'agence destination doivent être différentes' }
    }
    if (!input.items || input.items.length === 0) {
      return { success: false, error: 'Veuillez ajouter au moins un produit à transférer' }
    }

    const supabase = await createClient()

    // Calcul de la valeur totale si non spécifiée
    const calculatedValeur = input.items.reduce((acc, it) => acc + (it.total || it.quantity * it.unitPrice), 0)
    const finalValeur = input.valeur !== undefined && input.valeur > 0 ? input.valeur : calculatedValeur

    // 1. Insertion de l'entête Transfert
    const { data: transfer, error: transErr } = await supabase
      .from('transfers')
      .insert({
        transfer_number: input.transferNumber.trim(),
        num_interne: input.numInterne?.trim() || null,
        date: input.date || new Date().toISOString().split('T')[0],
        source_agency_id: input.sourceAgency,
        dest_agency_id: input.destAgency,
        from_warehouse: input.sourceAgency === 'DEPOT' ? 'DEPOT CENTRAL' : input.sourceAgency,
        to_warehouse: input.destAgency === 'DEPOT' ? 'DEPOT CENTRAL' : input.destAgency,
        product_id: input.items[0].productId, // compatibilité legacy transfers table
        quantity: input.items.reduce((acc, it) => acc + it.quantity, 0),
        chauffeur: input.chauffeur?.trim() || null,
        matricule: input.matricule?.trim() || null,
        transport_fournisseur: input.transportFournisseur?.trim() || null,
        valeur: finalValeur,
        status: 'valide',
      })
      .select('id')
      .single()

    if (transErr || !transfer) {
      console.error('createTransferDocument header error:', transErr)
      return { success: false, error: transErr?.message || 'Erreur lors de la création du transfert' }
    }

    const transferId = transfer.id

    // 2. Insertion des lignes dans transfer_items
    const transferLines = input.items.map(it => ({
      transfer_id: transferId,
      product_id: it.productId,
      packaging_qty: it.packagingQty || 1,
      cartons_qty: it.cartonsQty || 0,
      quantity: it.quantity,
      unit_price: it.unitPrice,
      total: it.total,
    }))

    const { error: linesErr } = await supabase.from('transfer_items').insert(transferLines)
    if (linesErr) {
      console.error('createTransferDocument lines error:', linesErr)
      await supabase.from('transfers').delete().eq('id', transferId)
      return { success: false, error: linesErr.message }
    }

    // 3. Traitement des stocks et mouvements
    for (const item of input.items) {
      // Déduction Source
      if (input.sourceAgency === 'DEPOT') {
        const { data: prod } = await supabase.from('products').select('stock').eq('id', item.productId).single()
        const currentStock = prod ? Number(prod.stock || 0) : 0
        const newStock = Math.max(0, currentStock - item.quantity)
        await supabase.from('products').update({ stock: newStock }).eq('id', item.productId)
      } else {
        const { data: truckStock } = await supabase
          .from('truck_inventory')
          .select('stock')
          .eq('seller_id', input.sourceAgency)
          .eq('product_id', item.productId)
          .maybeSingle()
        const cur = truckStock ? Number(truckStock.stock || 0) : 0
        const updated = Math.max(0, cur - item.quantity)
        await supabase
          .from('truck_inventory')
          .upsert({ seller_id: input.sourceAgency, product_id: item.productId, stock: updated, updated_at: new Date().toISOString() })
      }

      // Ajout Destination
      if (input.destAgency === 'DEPOT') {
        const { data: prod } = await supabase.from('products').select('stock').eq('id', item.productId).single()
        const currentStock = prod ? Number(prod.stock || 0) : 0
        const newStock = currentStock + item.quantity
        await supabase.from('products').update({ stock: newStock }).eq('id', item.productId)
      } else {
        const { data: truckStock } = await supabase
          .from('truck_inventory')
          .select('stock')
          .eq('seller_id', input.destAgency)
          .eq('product_id', item.productId)
          .maybeSingle()
        const cur = truckStock ? Number(truckStock.stock || 0) : 0
        const updated = cur + item.quantity
        await supabase
          .from('truck_inventory')
          .upsert({ seller_id: input.destAgency, product_id: item.productId, stock: updated, updated_at: new Date().toISOString() })
      }

      // Mouvements de stock
      await supabase.from('stock_movements').insert([
        {
          product_id: item.productId,
          change: -item.quantity,
          reason: `TRANSFERT SORTANT N° ${input.transferNumber}: vers ${input.destAgency}`,
          reference_id: transferId,
        },
        {
          product_id: item.productId,
          change: item.quantity,
          reason: `TRANSFERT ENTRANT N° ${input.transferNumber}: depuis ${input.sourceAgency}`,
          reference_id: transferId,
        },
      ])
    }

    revalidatePath('/admin/transfers')
    revalidatePath('/admin/inventory')
    revalidatePath('/admin/loading')

    return { success: true, transferId }
  } catch (err) {
    console.error('createTransferDocument error:', err)
    return { success: false, error: 'Une erreur inattendue est survenue' }
  }
}

/**
 * Recherche et consultation des transferts
 */
export async function searchTransfers(filters?: {
  sourceAgency?: string
  destAgency?: string
  startDate?: string
  endDate?: string
  transferNumber?: string
}): Promise<TransferSummary[]> {
  try {
    const supabase = await createClient()

    let query = supabase
      .from('transfers')
      .select(`
        id,
        transfer_number,
        num_interne,
        date,
        source_agency_id,
        dest_agency_id,
        chauffeur,
        matricule,
        transport_fournisseur,
        valeur,
        status,
        created_at,
        transfer_items ( count )
      `)
      .order('date', { ascending: false })

    if (filters?.sourceAgency && filters.sourceAgency !== 'ALL') {
      query = query.eq('source_agency_id', filters.sourceAgency)
    }
    if (filters?.destAgency && filters.destAgency !== 'ALL') {
      query = query.eq('dest_agency_id', filters.destAgency)
    }
    if (filters?.startDate) {
      query = query.gte('date', filters.startDate)
    }
    if (filters?.endDate) {
      query = query.lte('date', filters.endDate)
    }
    if (filters?.transferNumber?.trim()) {
      query = query.ilike('transfer_number', `%${filters.transferNumber.trim()}%`)
    }

    const { data, error } = await query

    if (error) {
      console.error('searchTransfers error:', error)
      return []
    }

    return (data || []).map((row: any) => ({
      id: row.id,
      transferNumber: row.transfer_number || `TR-${row.id.slice(0, 6)}`,
      numInterne: row.num_interne || null,
      date: row.date ? new Date(row.date).toISOString().split('T')[0] : '',
      sourceAgency: row.source_agency_id || 'DEPOT',
      destAgency: row.dest_agency_id || 'DEPOT',
      chauffeur: row.chauffeur || null,
      matricule: row.matricule || null,
      transportFournisseur: row.transport_fournisseur || null,
      valeur: Number(row.valeur || 0),
      status: row.status || 'valide',
      itemsCount: row.transfer_items?.[0]?.count || 0,
      createdAt: row.created_at,
    }))
  } catch (err) {
    console.error('searchTransfers error:', err)
    return []
  }
}

/**
 * Détails complets d'un transfert avec ses lignes
 */
export async function getTransferDetails(transferId: string): Promise<TransferDetail | null> {
  try {
    const supabase = await createClient()

    const { data: header, error: headErr } = await supabase
      .from('transfers')
      .select('*')
      .eq('id', transferId)
      .single()

    if (headErr || !header) return null

    const { data: items, error: itemsErr } = await supabase
      .from('transfer_items')
      .select(`
        id,
        product_id,
        packaging_qty,
        cartons_qty,
        quantity,
        unit_price,
        total,
        products:product_id ( code, name )
      `)
      .eq('transfer_id', transferId)

    if (itemsErr) return null

    return {
      id: header.id,
      transferNumber: header.transfer_number || `TR-${header.id.slice(0, 6)}`,
      numInterne: header.num_interne,
      date: header.date,
      sourceAgency: header.source_agency_id || 'DEPOT',
      destAgency: header.dest_agency_id || 'DEPOT',
      chauffeur: header.chauffeur,
      matricule: header.matricule,
      transportFournisseur: header.transport_fournisseur,
      valeur: Number(header.valeur || 0),
      status: header.status || 'valide',
      itemsCount: items ? items.length : 0,
      createdAt: header.created_at,
      items: (items || []).map((it: any) => ({
        productId: it.product_id,
        productCode: it.products?.code || '',
        productName: it.products?.name || '',
        packagingQty: Number(it.packaging_qty || 1),
        cartonsQty: Number(it.cartons_qty || 0),
        quantity: Number(it.quantity || 0),
        unitPrice: Number(it.unit_price || 0),
        total: Number(it.total || 0),
      })),
    }
  } catch (err) {
    console.error('getTransferDetails error:', err)
    return null
  }
}

/**
 * Supprime un transfert et annule ses mouvements de stock
 */
export async function deleteTransfer(transferId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient()

    const { data: transfer } = await supabase.from('transfers').select('*').eq('id', transferId).single()
    if (!transfer) return { success: false, error: 'Transfert introuvable' }

    const { data: items } = await supabase.from('transfer_items').select('*').eq('transfer_id', transferId)

    // Reversal des stocks
    if (items && items.length > 0) {
      for (const item of items) {
        // Remise du stock à la source
        if (transfer.source_agency_id === 'DEPOT') {
          const { data: prod } = await supabase.from('products').select('stock').eq('id', item.product_id).single()
          const cur = prod ? Number(prod.stock || 0) : 0
          await supabase.from('products').update({ stock: cur + Number(item.quantity || 0) }).eq('id', item.product_id)
        } else {
          const { data: truckStock } = await supabase
            .from('truck_inventory')
            .select('stock')
            .eq('seller_id', transfer.source_agency_id)
            .eq('product_id', item.product_id)
            .maybeSingle()
          const cur = truckStock ? Number(truckStock.stock || 0) : 0
          await supabase
            .from('truck_inventory')
            .upsert({ seller_id: transfer.source_agency_id, product_id: item.product_id, stock: cur + Number(item.quantity || 0) })
        }

        // Déduction du stock de la destination
        if (transfer.dest_agency_id === 'DEPOT') {
          const { data: prod } = await supabase.from('products').select('stock').eq('id', item.product_id).single()
          const cur = prod ? Number(prod.stock || 0) : 0
          await supabase.from('products').update({ stock: Math.max(0, cur - Number(item.quantity || 0)) }).eq('id', item.product_id)
        } else {
          const { data: truckStock } = await supabase
            .from('truck_inventory')
            .select('stock')
            .eq('seller_id', transfer.dest_agency_id)
            .eq('product_id', item.product_id)
            .maybeSingle()
          const cur = truckStock ? Number(truckStock.stock || 0) : 0
          await supabase
            .from('truck_inventory')
            .upsert({ seller_id: transfer.dest_agency_id, product_id: item.product_id, stock: Math.max(0, cur - Number(item.quantity || 0)) })
        }
      }
    }

    const { error: delErr } = await supabase.from('transfers').delete().eq('id', transferId)
    if (delErr) {
      return { success: false, error: delErr.message }
    }

    revalidatePath('/admin/transfers')
    revalidatePath('/admin/inventory')

    return { success: true }
  } catch (err) {
    console.error('deleteTransfer error:', err)
    return { success: false, error: 'Erreur lors de la suppression' }
  }
}

/**
 * Préparation de chargement des camions (Pick-List):
 * Analyse les commandes / pré-commandes en attente de livraison pour un vendeur/date
 * et calcule exactement le nombre de cartons et unités à charger depuis le dépôt central.
 */
export async function getPreparationLoadingList(targetDate?: string): Promise<PreparationItem[]> {
  try {
    const supabase = await createClient()

    // Récupérer les produits du catalogue
    const { data: prods } = await supabase
      .from('products')
      .select('id, code, name, stock, packaging_qty')
      .order('name', { ascending: true })

    if (!prods) return []

    // Récupérer les pré-commandes ou commandes planifiées pour cette date
    const dateStr = targetDate || new Date().toISOString().split('T')[0]
    const { data: preOrders } = await supabase
      .from('pre_orders')
      .select('id, items')
      .eq('delivery_date', dateStr)

    const quantitiesMap: Record<string, number> = {}

    if (preOrders && preOrders.length > 0) {
      for (const po of preOrders) {
        if (Array.isArray(po.items)) {
          for (const item of po.items) {
            const pId = item.productId || item.product_id
            const qty = Number(item.quantity || 0)
            if (pId && qty > 0) {
              quantitiesMap[pId] = (quantitiesMap[pId] || 0) + qty
            }
          }
        }
      }
    }

    // Mapper les résultats avec calcul des cartons et vrac
    return prods.map((p: any) => {
      const pkg = Number(p.packaging_qty || 1)
      const requested = quantitiesMap[p.id] || 0
      const cartons = pkg > 1 ? Math.floor(requested / pkg) : requested
      const loose = pkg > 1 ? requested % pkg : 0

      return {
        productId: p.id,
        productCode: p.code || '',
        productName: p.name,
        packagingQty: pkg,
        totalUnitsRequested: requested,
        cartonsRequired: cartons,
        looseUnits: loose,
        depotStockAvailable: Number(p.stock || 0),
      }
    })
  } catch (err) {
    console.error('getPreparationLoadingList error:', err)
    return []
  }
}

