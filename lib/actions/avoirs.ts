'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { validateReturnAgainstPolicy } from '@/lib/return-policy-server'
import type { ReturnViolation } from '@/lib/return-policy'

export interface ClientAvoirFormData {
  clients: {
    id: string
    code: string
    name: string
    phone?: string | null
    balance: number
    sector?: string | null
  }[]
  products: {
    id: string
    code: string
    name: string
    unitPrice: number
    stock: number
    ref?: string | null
    packagingQty: number
    tva?: number
  }[]
  agencies: {
    id: string
    code: string
    name: string
  }[]
  nextAvoirNumber: string
}

export interface ClientAvoirLineInput {
  productId: string
  productCode?: string | null
  productName?: string | null
  category?: string | null
  packagingQty: number
  cartonsQty: number
  quantity: number // total pieces (cartonsQty * packagingQty)
  unitPrice: number
  remisePercent?: number
  tva?: number
  totalHt: number
  totalTtc: number
}

export interface CreateClientAvoirInput {
  avoirNumber: string
  date: string
  clientId: string
  clientCode?: string | null
  agencyId?: string | null
  sellerCode?: string | null
  blRef?: string | null
  motif?: string | null
  items: ClientAvoirLineInput[]
  totalHt: number
  totalTva: number
  totalTtc: number
}

export interface ClientAvoirSummary {
  id: string
  avoirNumber: string
  date: string
  clientId: string
  clientName: string
  clientCode: string
  clientSector?: string | null
  agencyId?: string | null
  agencyName?: string | null
  blRef?: string | null
  totalHt: number
  totalTva: number
  totalTtc: number
  status: string
  motif?: string | null
  itemsCount: number
  createdAt: string
}

export interface ClientAvoirDetail {
  id: string
  avoirNumber: string
  date: string
  clientId: string
  clientName: string
  clientCode: string
  agencyId?: string | null
  agencyName?: string | null
  blRef?: string | null
  totalHt: number
  totalTva: number
  totalTtc: number
  status: string
  motif?: string | null
  items: {
    id: string
    productId: string
    productCode: string
    productName: string
    packagingQty: number
    cartonsQty: number
    quantity: number
    unitPrice: number
    total: number
  }[]
}

/**
 * Charge les données initiales pour le formulaire d'Avoir Client :
 * Clients, Produits avec packaging_qty, Agences, et Numéro suggéré.
 */
export async function getClientAvoirsFormData(): Promise<ClientAvoirFormData> {
  try {
    const supabase = await createClient()

    const [clientsRes, prodsRes, agenciesRes, avoirsRes] = await Promise.all([
      supabase.from('clients').select('id, code, name, phone, balance, sector').order('name', { ascending: true }),
      supabase.from('products').select('id, code, name, unit_price, stock, ref, packaging_qty').order('name', { ascending: true }),
      supabase.from('agencies').select('id, code, name').order('name', { ascending: true }),
      supabase.from('client_avoirs').select('avoir_number').order('created_at', { ascending: false }).limit(1),
    ])

    const clients = (clientsRes.data || []).map((c: any) => ({
      id: c.id,
      code: c.code || '',
      name: c.name,
      phone: c.phone || null,
      balance: Number(c.balance || 0),
      sector: c.sector || null,
    })).sort((a: any, b: any) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))

    const products = (prodsRes.data || []).map((p: any) => ({
      id: p.id,
      code: p.code || '',
      name: p.name,
      unitPrice: Number(p.unit_price || 0),
      stock: Number(p.stock || 0),
      ref: p.ref || null,
      packagingQty: Number(p.packaging_qty || 1),
      tva: 0,
    }))

    const agencies = (agenciesRes.data || []).map((a: any) => ({
      id: a.id,
      code: a.code || '',
      name: a.name,
    })).sort((a: any, b: any) => (a.code || a.name).localeCompare(b.code || b.name, undefined, { numeric: true, sensitivity: 'base' }))

    // Détermination du prochain numéro d'avoir (style YCOM: 33-XXXX ou AV-XXXX)
    let nextAvoirNumber = '33-261'
    if (avoirsRes.data && avoirsRes.data.length > 0) {
      const lastNum = avoirsRes.data[0].avoir_number
      const match = lastNum.match(/(\d+)$/)
      if (match) {
        const nextVal = parseInt(match[1], 10) + 1
        const prefix = lastNum.slice(0, lastNum.length - match[1].length)
        nextAvoirNumber = `${prefix}${nextVal}`
      } else {
        nextAvoirNumber = `AV-${Date.now().toString().slice(-5)}`
      }
    }

    return { clients, products, agencies, nextAvoirNumber }
  } catch (err) {
    console.error('getClientAvoirsFormData error:', err)
    return { clients: [], products: [], agencies: [], nextAvoirNumber: '33-001' }
  }
}

/**
 * Création d'un Bon d'Avoir Client :
 * 1. Enregistre l'avoir dans `client_avoirs`
 * 2. Enregistre les lignes dans `client_avoir_items`
 * 3. Réintègre le stock dans `products.stock` et enregistre le mouvement dans `stock_movements`
 * 4. Décrémente la dette du client (`clients.balance`)
 */
export async function createClientAvoir(
  input: CreateClientAvoirInput
): Promise<{ success: boolean; avoirId?: string; error?: string; violations?: ReturnViolation[] }> {
  try {
    if (!input.avoirNumber?.trim()) {
      return { success: false, error: 'Numéro d\'avoir obligatoire' }
    }
    if (!input.clientId) {
      return { success: false, error: 'Veuillez sélectionner un client' }
    }
    if (!input.items || input.items.length === 0) {
      return { success: false, error: 'Veuillez ajouter au moins un produit à l\'avoir' }
    }

    const supabase = await createClient()

    // Contrôle Politique Retours (Règles 1..5 : ratio client, cumul mensuel, plafond vendeur, exclusions, dérogation)
    let resolvedClientCode = input.clientCode || null
    if (!resolvedClientCode) {
      const { data: clRow } = await supabase
        .from('clients')
        .select('code')
        .eq('id', input.clientId)
        .maybeSingle()
      resolvedClientCode = clRow?.code || null
    }

    let resolvedSellerCode = input.sellerCode || null
    if (!resolvedSellerCode && input.agencyId) {
      const { data: agRow } = await supabase
        .from('agencies')
        .select('code')
        .eq('id', input.agencyId)
        .maybeSingle()
      resolvedSellerCode = agRow?.code || null
    }

    const missingMetaIds = input.items
      .filter((it) => !it.productCode || !it.productName)
      .map((it) => it.productId)
    const prodMetaMap = new Map<string, { code: string; name: string }>()
    if (missingMetaIds.length > 0) {
      const { data: pRows } = await supabase
        .from('products')
        .select('id, code, name')
        .in('id', missingMetaIds)
      for (const p of pRows || []) {
        prodMetaMap.set(p.id, { code: p.code || '', name: p.name || '' })
      }
    }

    const { evaluation } = await validateReturnAgainstPolicy({
      clientId: input.clientId,
      clientCode: resolvedClientCode,
      sellerCode: resolvedSellerCode,
      pendingReturnAmountDH: Number(input.totalTtc || 0),
      referenceDate: input.date,
      items: input.items.map((it) => {
        const meta = prodMetaMap.get(it.productId)
        return {
          code: it.productCode || meta?.code || it.productId,
          designation: it.productName || meta?.name || '',
          category: it.category || null,
          quantity: it.quantity,
          amountDH: it.totalTtc,
        }
      }),
    })

    if (!evaluation.allowed) {
      return {
        success: false,
        error: evaluation.violations.map((v) => v.messageFr).join(' | '),
        violations: evaluation.violations,
      }
    }

    // 1. Insertion de l'entête Avoir
    const { data: avoir, error: avoirErr } = await supabase
      .from('client_avoirs')
      .insert({
        avoir_number: input.avoirNumber.trim(),
        date: input.date || new Date().toISOString().split('T')[0],
        client_id: input.clientId,
        agency_id: input.agencyId || null,
        bl_ref: input.blRef?.trim() || null,
        total_ht: Number(input.totalHt || 0),
        total_tva: Number(input.totalTva || 0),
        total_ttc: Number(input.totalTtc || 0),
        motif: input.motif?.trim() || null,
        status: 'valide',
      })
      .select('id')
      .single()

    if (avoirErr || !avoir) {
      console.error('createClientAvoir header error:', avoirErr)
      return { success: false, error: avoirErr?.message || 'Erreur lors de la création de l\'avoir' }
    }

    const avoirId = avoir.id

    // 2. Insertion des lignes d'avoir
    const avoirLines = input.items.map(it => ({
      avoir_id: avoirId,
      product_id: it.productId,
      packaging_qty: it.packagingQty || 1,
      cartons_qty: it.cartonsQty || 0,
      quantity: it.quantity,
      unit_price: it.unitPrice,
      total: it.totalTtc,
    }))

    const { error: linesErr } = await supabase.from('client_avoir_items').insert(avoirLines)
    if (linesErr) {
      console.error('createClientAvoir lines error:', linesErr)
      await supabase.from('client_avoirs').delete().eq('id', avoirId)
      return { success: false, error: linesErr.message }
    }

    // 3. Réintégration des quantités dans les stocks et log des mouvements
    for (const line of input.items) {
      const { data: prod } = await supabase
        .from('products')
        .select('stock')
        .eq('id', line.productId)
        .single()

      const currentStock = prod ? Number(prod.stock || 0) : 0
      const newStock = currentStock + Number(line.quantity || 0)

      await supabase
        .from('products')
        .update({ stock: newStock })
        .eq('id', line.productId)

      await supabase.from('stock_movements').insert({
        product_id: line.productId,
        change: line.quantity,
        reason: `AVOIR CLIENT: ${input.avoirNumber.trim()}`,
        reference_id: avoirId,
      })
    }

    // 4. Décrémentation du solde (dette) du client
    const { data: clientData } = await supabase
      .from('clients')
      .select('balance')
      .eq('id', input.clientId)
      .single()

    if (clientData) {
      const currentBalance = Number(clientData.balance || 0)
      const newBalance = currentBalance - Number(input.totalTtc || 0)
      await supabase
        .from('clients')
        .update({ balance: newBalance })
        .eq('id', input.clientId)
    }

    revalidatePath('/admin/ventes/avoirs')
    revalidatePath('/admin/clients')
    revalidatePath('/admin/products')

    return { success: true, avoirId }
  } catch (err) {
    console.error('createClientAvoir unexpected error:', err)
    return { success: false, error: 'Une erreur inattendue est survenue' }
  }
}

/**
 * Recherche et consultation des Avoirs Clients
 */
export async function searchClientAvoirs(filters?: {
  clientId?: string
  agencyId?: string
  startDate?: string
  endDate?: string
  avoirNumber?: string
  searchText?: string
}): Promise<ClientAvoirSummary[]> {
  try {
    const supabase = await createClient()

    let query = supabase
      .from('client_avoirs')
      .select(`
        id,
        avoir_number,
        date,
        bl_ref,
        total_ht,
        total_tva,
        total_ttc,
        status,
        motif,
        created_at,
        client_id,
        agency_id,
        clients:client_id ( name, code, sector ),
        agencies:agency_id ( name ),
        client_avoir_items ( count )
      `)
      .order('date', { ascending: false })

    if (filters?.clientId && filters.clientId !== 'ALL' && filters.clientId !== 'SS') {
      query = query.eq('client_id', filters.clientId)
    }
    if (filters?.agencyId && filters.agencyId !== 'ALL') {
      query = query.eq('agency_id', filters.agencyId)
    }
    if (filters?.startDate) {
      query = query.gte('date', filters.startDate)
    }
    if (filters?.endDate) {
      query = query.lte('date', filters.endDate)
    }
    if (filters?.avoirNumber?.trim()) {
      query = query.ilike('avoir_number', `%${filters.avoirNumber.trim()}%`)
    }

    const { data, error } = await query

    if (error) {
      console.error('searchClientAvoirs error:', error)
      return []
    }

    let results: ClientAvoirSummary[] = (data || []).map((row: any) => ({
      id: row.id,
      avoirNumber: row.avoir_number,
      date: row.date,
      clientId: row.client_id,
      clientName: row.clients?.name || 'Client Inconnu',
      clientCode: row.clients?.code || '',
      clientSector: row.clients?.sector || null,
      agencyId: row.agency_id,
      agencyName: row.agencies?.name || null,
      blRef: row.bl_ref || null,
      totalHt: Number(row.total_ht || 0),
      totalTva: Number(row.total_tva || 0),
      totalTtc: Number(row.total_ttc || 0),
      status: row.status || 'valide',
      motif: row.motif || null,
      itemsCount: row.client_avoir_items?.[0]?.count || 0,
      createdAt: row.created_at,
    }))

    if (filters?.searchText?.trim()) {
      const search = filters.searchText.toLowerCase().trim()
      results = results.filter(
        a =>
          a.avoirNumber.toLowerCase().includes(search) ||
          a.clientName.toLowerCase().includes(search) ||
          a.clientCode.toLowerCase().includes(search) ||
          (a.blRef && a.blRef.toLowerCase().includes(search))
      )
    }

    return results
  } catch (err) {
    console.error('searchClientAvoirs error:', err)
    return []
  }
}

/**
 * Détails complets d'un avoir client
 */
export async function getClientAvoirDetails(avoirId: string): Promise<ClientAvoirDetail | null> {
  try {
    const supabase = await createClient()

    const { data: header, error: headErr } = await supabase
      .from('client_avoirs')
      .select(`
        id,
        avoir_number,
        date,
        bl_ref,
        total_ht,
        total_tva,
        total_ttc,
        status,
        motif,
        client_id,
        agency_id,
        clients:client_id ( name, code ),
        agencies:agency_id ( name )
      `)
      .eq('id', avoirId)
      .single()

    if (headErr || !header) return null

    const { data: items, error: itemsErr } = await supabase
      .from('client_avoir_items')
      .select(`
        id,
        product_id,
        packaging_qty,
        cartons_qty,
        quantity,
        unit_price,
        total,
        products:product_id ( name, code )
      `)
      .eq('avoir_id', avoirId)

    if (itemsErr) return null

    return {
      id: header.id,
      avoirNumber: header.avoir_number,
      date: header.date,
      clientId: header.client_id,
      clientName: (header as any).clients?.name || '',
      clientCode: (header as any).clients?.code || '',
      agencyId: header.agency_id,
      agencyName: (header as any).agencies?.name || null,
      blRef: header.bl_ref,
      totalHt: Number(header.total_ht || 0),
      totalTva: Number(header.total_tva || 0),
      totalTtc: Number(header.total_ttc || 0),
      status: header.status,
      motif: header.motif,
      items: (items || []).map((it: any) => ({
        id: it.id,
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
    console.error('getClientAvoirDetails error:', err)
    return null
  }
}

/**
 * Annule ou supprime un Avoir Client :
 * 1. Déduit le stock qui avait été réintégré
 * 2. Ré-augmente la dette du client
 * 3. Supprime l'avoir et ses lignes
 */
export async function deleteClientAvoir(avoirId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient()

    // 1. Récupération des données avant suppression
    const { data: avoir } = await supabase
      .from('client_avoirs')
      .select('id, avoir_number, client_id, total_ttc')
      .eq('id', avoirId)
      .single()

    if (!avoir) {
      return { success: false, error: 'Avoir introuvable' }
    }

    const { data: items } = await supabase
      .from('client_avoir_items')
      .select('product_id, quantity')
      .eq('avoir_id', avoirId)

    // 2. Déduction du stock réintégré
    if (items && items.length > 0) {
      for (const item of items) {
        const { data: prod } = await supabase
          .from('products')
          .select('stock')
          .eq('id', item.product_id)
          .single()

        const currentStock = prod ? Number(prod.stock || 0) : 0
        const newStock = Math.max(0, currentStock - Number(item.quantity || 0))

        await supabase
          .from('products')
          .update({ stock: newStock })
          .eq('id', item.product_id)

        await supabase.from('stock_movements').insert({
          product_id: item.product_id,
          change: -Number(item.quantity || 0),
          reason: `ANNULATION AVOIR: ${avoir.avoir_number}`,
          reference_id: avoirId,
        })
      }
    }

    // 3. Ré-augmentation de la dette du client
    if (avoir.client_id) {
      const { data: clientData } = await supabase
        .from('clients')
        .select('balance')
        .eq('id', avoir.client_id)
        .single()

      if (clientData) {
        const currentBalance = Number(clientData.balance || 0)
        const newBalance = currentBalance + Number(avoir.total_ttc || 0)
        await supabase
          .from('clients')
          .update({ balance: newBalance })
          .eq('id', avoir.client_id)
      }
    }

    // 4. Suppression de l'avoir (cascade sur client_avoir_items)
    const { error: delErr } = await supabase.from('client_avoirs').delete().eq('id', avoirId)
    if (delErr) {
      return { success: false, error: delErr.message }
    }

    revalidatePath('/admin/ventes/avoirs')
    revalidatePath('/admin/clients')
    revalidatePath('/admin/products')

    return { success: true }
  } catch (err) {
    console.error('deleteClientAvoir error:', err)
    return { success: false, error: 'Erreur lors de la suppression de l\'avoir' }
  }
}

