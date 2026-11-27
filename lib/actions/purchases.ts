'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { getSuppliers } from '@/lib/actions/suppliers'
import { getSharedArticlesMap, type SharedArticleRecord } from '@/lib/actions/shared-articles'

export interface PurchaseItemInput {
  productId: string
  cartonsQty: number
  packagingQty: number
  quantity: number
  unitPriceHt: number
  puCharges: number
  tvaRate: number
  remisePercent: number
  totalHt: number
  totalTtc: number
  packagingType?: string
}

export interface CreatePurchaseInput {
  blNumber: string
  date: string
  supplierId: string
  agencyId?: string | null
  totalCharges?: number
  remise?: number
  notes?: string
  items: PurchaseItemInput[]
}

export interface PurchaseSummary {
  id: string
  blNumber: string
  date: string
  supplierId: string
  supplierName: string
  agencyId?: string | null
  agencyName?: string | null
  totalHt: number
  totalTva: number
  totalTtc: number
  totalCharges: number
  remise: number
  netAPayer: number
  status: string
  itemCount: number
  createdAt: string
}

export interface PurchaseProductOption {
  id: string
  code: string
  name: string
  unit_price: number
  ref?: string | null
  packaging_qty?: number
  stock?: number
  supplier_id?: string | null
  supplier_name?: string | null
}

export async function getPurchaseFormData(): Promise<{
  suppliers: any[]
  products: PurchaseProductOption[]
  agencies: Array<{ id: string; code?: string | null; name: string }>
}> {
  try {
    let suppliersList: any[] = []
    try {
      suppliersList = await getSuppliers()
    } catch {}

    // Lien Article -> Fournisseur (défini dans la fiche Articles)
    let sharedMap: Record<string, SharedArticleRecord> = {}
    try {
      sharedMap = await getSharedArticlesMap()
    } catch {}
    const sharedByRef = new Map<string, SharedArticleRecord>()
    for (const rec of Object.values(sharedMap)) {
      if (rec.ref) sharedByRef.set(String(rec.ref).trim(), rec)
    }

    const attachSupplier = (p: any): PurchaseProductOption => {
      const code = String(p.code ?? '').trim()
      const ref = String(p.ref ?? '').trim()
      const rec = sharedMap[code] || (ref ? sharedMap[ref] || sharedByRef.get(ref) : undefined)
      return {
        id: p.id,
        code,
        name: p.name,
        unit_price: Number(p.unit_price || 0),
        ref: p.ref ?? null,
        packaging_qty: Number(p.packaging_qty || 1),
        stock: Number(p.stock || 0),
        supplier_id: rec?.supplierId || p.supplier_id || null,
        supplier_name: rec?.supplierName || null,
      }
    }

    let productsRaw: any[] = []
    let agencies: Array<{ id: string; code?: string | null; name: string }> = []
    try {
      const supabase = await createClient()
      const [productsRes, agenciesRes] = await Promise.all([
        supabase.from('products').select('*').order('name', { ascending: true }),
        supabase.from('agencies').select('id, code, name').order('name', { ascending: true }),
      ])
      productsRaw = productsRes.data || []
      agencies = agenciesRes.data || []
    } catch {}

    let products = productsRaw.map(attachSupplier)

    // Hors-ligne : utiliser le catalogue partagé (articles enregistrés dans la fiche Articles)
    if (products.length === 0) {
      products = Object.values(sharedMap)
        .sort((a, b) => (a.ordre ?? 999999) - (b.ordre ?? 999999))
        .map((rec) => ({
          id: `shared-${rec.code}`,
          code: rec.code,
          name: rec.designation,
          unit_price: Number(rec.pu || 0),
          ref: rec.ref || null,
          packaging_qty: Number(rec.packaging_qty || 1),
          stock: Number(rec.stock || 0),
          supplier_id: rec.supplierId || null,
          supplier_name: rec.supplierName || null,
        }))
    }

    return { suppliers: suppliersList, products, agencies }
  } catch (err) {
    console.error('getPurchaseFormData error:', err)
    return { suppliers: [], products: [], agencies: [] }
  }
}

export async function createPurchase(input: CreatePurchaseInput): Promise<{ success: boolean; purchaseId?: string; error?: string }> {
  try {
    if (!input.blNumber?.trim()) {
      return { success: false, error: 'Le numéro de BL est obligatoire' }
    }
    if (!input.supplierId) {
      return { success: false, error: 'Veuillez sélectionner un fournisseur valide' }
    }
    if (!input.items || input.items.length === 0) {
      return { success: false, error: 'Veuillez ajouter au moins une ligne d\'achat' }
    }

    const supabase = await createClient()

    // 1. Calcul des totaux
    const totalHt = input.items.reduce((acc, it) => acc + (it.totalHt || 0), 0)
    const totalTtc = input.items.reduce((acc, it) => acc + (it.totalTtc || 0), 0)
    const totalTva = Math.max(0, totalTtc - totalHt)
    const totalCharges = Number(input.totalCharges || 0)
    const remise = Number(input.remise || 0)
    const netAPayer = Math.max(0, totalTtc + totalCharges - remise)

    // 2. Création de l'entête du BL Achat
    const { data: purchase, error: purchaseErr } = await supabase
      .from('purchases')
      .insert({
        bl_number: input.blNumber.trim(),
        date: input.date || new Date().toISOString().split('T')[0],
        supplier_id: input.supplierId,
        agency_id: input.agencyId || null,
        total_ht: totalHt,
        total_tva: totalTva,
        total_ttc: totalTtc,
        total_charges: totalCharges,
        remise: remise,
        net_a_payer: netAPayer,
        status: 'validated',
        notes: input.notes?.trim() || null,
      })
      .select('id')
      .single()

    if (purchaseErr || !purchase) {
      console.error('Error inserting purchase:', purchaseErr)
      return { success: false, error: purchaseErr?.message || 'Erreur lors de la création de l\'achat' }
    }

    const purchaseId = purchase.id

    // 3. Insertion des lignes d'achats
    const purchaseLines = input.items.map((it) => ({
      purchase_id: purchaseId,
      product_id: it.productId,
      packaging_qty: it.packagingQty || 1,
      cartons_qty: it.cartonsQty || 0,
      quantity: it.quantity || (it.cartonsQty * (it.packagingQty || 1)),
      unit_price_ht: it.unitPriceHt || 0,
      tva_rate: it.tvaRate || 0,
      pu_charges: it.puCharges || 0,
      remise_percent: it.remisePercent || 0,
      total_ht: it.totalHt || 0,
      total_ttc: it.totalTtc || 0,
      packaging_type: it.packagingType || 'CARTON',
    }))

    const { error: linesErr } = await supabase.from('purchase_items').insert(purchaseLines)
    if (linesErr) {
      console.error('Error inserting purchase lines:', linesErr)
      // Nettoyage en cas d'échec
      await supabase.from('purchases').delete().eq('id', purchaseId)
      return { success: false, error: linesErr.message }
    }

    // 4. Mise à jour automatique des stocks (products.stock) et mouvements de stock (stock_movements)
    for (const line of purchaseLines) {
      const { data: prod } = await supabase
        .from('products')
        .select('stock')
        .eq('id', line.product_id)
        .single()

      const currentStock = prod ? Number(prod.stock || 0) : 0
      const newStock = currentStock + Number(line.quantity || 0)

      await supabase
        .from('products')
        .update({ stock: newStock })
        .eq('id', line.product_id)

      await supabase.from('stock_movements').insert({
        product_id: line.product_id,
        change: line.quantity,
        reason: `ACHAT BL: ${input.blNumber.trim()}`,
        reference_id: purchaseId,
      })
    }

    // 5. Mise à jour du solde du fournisseur (Dette fournisseur augmentée)
    const { data: supplierData } = await supabase
      .from('suppliers')
      .select('balance')
      .eq('id', input.supplierId)
      .single()

    if (supplierData) {
      const currentBalance = Number(supplierData.balance || 0)
      await supabase
        .from('suppliers')
        .update({ balance: currentBalance + netAPayer })
        .eq('id', input.supplierId)
    }

    revalidatePath('/admin/achats')
    revalidatePath('/admin/inventory')
    revalidatePath('/admin/fournisseurs')

    return { success: true, purchaseId }
  } catch (err) {
    console.error('createPurchase unexpected error:', err)
    return { success: false, error: 'Une erreur inattendue est survenue lors de l\'enregistrement' }
  }
}

export async function searchPurchases(filters: {
  startDate?: string
  endDate?: string
  supplierId?: string
  blNumber?: string
}): Promise<PurchaseSummary[]> {
  try {
    const supabase = await createClient()

    let query = supabase
      .from('purchases')
      .select(`
        id,
        bl_number,
        date,
        supplier_id,
        agency_id,
        total_ht,
        total_tva,
        total_ttc,
        total_charges,
        remise,
        net_a_payer,
        status,
        created_at,
        suppliers:supplier_id ( name ),
        agencies:agency_id ( name ),
        purchase_items ( count )
      `)
      .order('date', { ascending: false })

    if (filters.startDate) {
      query = query.gte('date', filters.startDate)
    }
    if (filters.endDate) {
      query = query.lte('date', filters.endDate)
    }
    if (filters.supplierId && filters.supplierId !== 'ALL') {
      query = query.eq('supplier_id', filters.supplierId)
    }
    if (filters.blNumber?.trim()) {
      query = query.ilike('bl_number', `%${filters.blNumber.trim()}%`)
    }

    const { data, error } = await query

    if (error) {
      console.error('searchPurchases error:', error)
      return []
    }

    return (data || []).map((row: any) => ({
      id: row.id,
      blNumber: row.bl_number,
      date: row.date,
      supplierId: row.supplier_id,
      supplierName: row.suppliers?.name || 'Fournisseur inconnu',
      agencyId: row.agency_id,
      agencyName: row.agencies?.name || null,
      totalHt: Number(row.total_ht || 0),
      totalTva: Number(row.total_tva || 0),
      totalTtc: Number(row.total_ttc || 0),
      totalCharges: Number(row.total_charges || 0),
      remise: Number(row.remise || 0),
      netAPayer: Number(row.net_a_payer || 0),
      status: row.status || 'validated',
      itemCount: row.purchase_items?.[0]?.count || 0,
      createdAt: row.created_at,
    }))
  } catch (err) {
    console.error('searchPurchases error:', err)
    return []
  }
}

export async function deletePurchase(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient()

    // 1. Récupération des lignes et du total pour annuler les stocks et le solde
    const { data: purchase, error: pErr } = await supabase
      .from('purchases')
      .select('id, net_a_payer, supplier_id, purchase_items(product_id, quantity)')
      .eq('id', id)
      .single()

    if (pErr || !purchase) {
      return { success: false, error: 'Achat introuvable' }
    }

    // 2. Annulation du stock
    const items = (purchase as any).purchase_items || []
    for (const it of items) {
      const { data: prod } = await supabase
        .from('products')
        .select('stock')
        .eq('id', it.product_id)
        .single()

      if (prod) {
        const restored = Math.max(0, Number(prod.stock || 0) - Number(it.quantity || 0))
        await supabase.from('products').update({ stock: restored }).eq('id', it.product_id)
      }
    }

    // 3. Annulation du solde fournisseur
    const { data: sup } = await supabase
      .from('suppliers')
      .select('balance')
      .eq('id', purchase.supplier_id)
      .single()

    if (sup) {
      const newBal = Math.max(0, Number(sup.balance || 0) - Number(purchase.net_a_payer || 0))
      await supabase.from('suppliers').update({ balance: newBal }).eq('id', purchase.supplier_id)
    }

    // 4. Suppression de l'achat
    const { error: delErr } = await supabase.from('purchases').delete().eq('id', id)
    if (delErr) {
      return { success: false, error: delErr.message }
    }

    revalidatePath('/admin/achats')
    revalidatePath('/admin/inventory')
    revalidatePath('/admin/fournisseurs')

    return { success: true }
  } catch (err) {
    console.error('deletePurchase error:', err)
    return { success: false, error: 'Erreur lors de la suppression de l\'achat' }
  }
}

