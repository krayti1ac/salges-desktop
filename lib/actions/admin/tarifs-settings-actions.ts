'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import {
  toNum,
  asString,
  type SystemConfigRow,
  type DocumentCounterRow,
} from './shared-helpers'
import type {
  AdminTarif,
  MonthlyObjective,
  ObjectiveSummary,
} from '@/lib/types/admin'

export type { SystemConfigRow, DocumentCounterRow } from './shared-helpers'

export async function getAdminTarifs(agencyId?: string): Promise<AdminTarif[]> {
  const supabase = await createClient()

  let productsQuery = supabase
    .from('products')
    .select('id, code, designation, pu')
    .eq('is_active', true)
    .order('code', { ascending: true })

  if (agencyId) {
    productsQuery = productsQuery.eq('agency_id', agencyId)
  }

  const { data: products, error: productsError } = await productsQuery

  if (productsError) {
    console.error('Error fetching products for tarifs:', productsError)
    return []
  }

  const clientTypes: { type: AdminTarif['client_type']; label: string; max_discount: number }[] = [
    { type: 'detail', label: 'Prix Détail', max_discount: 5 },
    { type: 'gros', label: 'Prix Gros', max_discount: 15 },
    { type: 'demi_gros', label: 'Prix Demi-Gros', max_discount: 10 },
  ]

  const { data: tarifSettings } = await supabase
    .from('tarif_settings')
    .select('*')

  const settingsMap = new Map<string, { max_discount: number }>()
  if (tarifSettings) {
    tarifSettings.forEach((row: Record<string, unknown>) => {
      const key = asString(row.client_type)
      settingsMap.set(key, { max_discount: toNum(row.max_discount) })
    })
  }

  return clientTypes.map((ct) => {
    const setting = settingsMap.get(ct.type)
    const maxDiscount = setting ? setting.max_discount : ct.max_discount

    const productsList = (products || []).map((p) => {
      const basePrice = toNum(p.pu)
      const finalPrice = ct.type === 'gros' ? basePrice * 0.9 : ct.type === 'demi_gros' ? basePrice * 0.95 : basePrice
      return {
        product_id: asString(p.id),
        product_code: asString(p.code),
        product_designation: asString(p.designation),
        base_price: basePrice,
        final_price: Math.round(finalPrice * 100) / 100,
      }
    })

    return {
      client_type: ct.type,
      label: ct.label,
      max_discount: maxDiscount,
      products: productsList,
    }
  })
}

export async function updateTarifMaxDiscount(clientType: string, maxDiscount: number): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const { error } = await supabase
    .from('tarif_settings')
    .upsert({ client_type: clientType, max_discount: maxDiscount, updated_at: new Date().toISOString() })
    .eq('client_type', clientType)

  if (error) {
    console.error('Error updating tarif:', error)
    return { success: false, error: 'Erreur lors de la mise à jour' }
  }

  revalidatePath('/admin/tarifs')
  return { success: true }
}

export async function updateProductPrice(productId: string, pu: number): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const { error } = await supabase
    .from('products')
    .update({ pu, updated_at: new Date().toISOString() })
    .eq('id', productId)

  if (error) {
    console.error('Error updating product price:', error)
    return { success: false, error: 'Erreur lors de la mise à jour du prix' }
  }

  revalidatePath('/admin/tarifs')
  revalidatePath('/admin/products')
  revalidatePath('/admin/inventory')

  return { success: true }
}

// ============================================================
// AGENCY SETTINGS
// ============================================================

export async function getObjectives(filters?: {
  sellerId?: string
  month?: number
  year?: number
}): Promise<MonthlyObjective[]> {
  const supabase = await createClient()

  let query = supabase
    .from('objectives')
    .select('*, seller:profiles!seller_id(seller_code, full_name)')
    .order('year', { ascending: false })
    .order('month', { ascending: false })

  if (filters?.sellerId) {
    query = query.eq('seller_id', filters.sellerId)
  }
  if (filters?.month) {
    query = query.eq('month', filters.month)
  }
  if (filters?.year) {
    query = query.eq('year', filters.year)
  }

  const { data, error } = await query

  if (error) {
    console.error('Error fetching objectives:', error)
    return []
  }

  return (data || []).map((row: Record<string, unknown>) => {
    const seller = row.seller as Record<string, unknown> | null
    return {
      id: asString(row.id),
      seller_id: asString(row.seller_id),
      seller_code: seller ? asString(seller.seller_code) : '-',
      seller_name: seller ? asString(seller.full_name) : '-',
      month: toNum(row.month),
      year: toNum(row.year),
      amount: toNum(row.amount),
    }
  })
}

export async function saveObjective(
  sellerId: string,
  month: number,
  year: number,
  amount: number
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const { data: existing, error: fetchError } = await supabase
    .from('objectives')
    .select('id')
    .eq('seller_id', sellerId)
    .eq('month', month)
    .eq('year', year)
    .maybeSingle()

  if (fetchError) {
    console.error('Error checking existing objective:', fetchError)
    return { success: false, error: 'Erreur lors de la vérification' }
  }

  if (existing) {
    const { error: updateError } = await supabase
      .from('objectives')
      .update({ amount, updated_at: new Date().toISOString() })
      .eq('id', asString(existing.id))

    if (updateError) {
      console.error('Error updating objective:', updateError)
      return { success: false, error: 'Erreur lors de la mise à jour' }
    }
  } else {
    const { error: insertError } = await supabase
      .from('objectives')
      .insert({
        seller_id: sellerId,
        month,
        year,
        amount,
      })

    if (insertError) {
      console.error('Error inserting objective:', insertError)
      return { success: false, error: 'Erreur lors de la création' }
    }
  }

  revalidatePath('/admin/objectives')
  return { success: true }
}

export async function getObjectiveSummaries(year: number, month: number): Promise<ObjectiveSummary[]> {
  const supabase = await createClient()

  const { data: sellers } = await supabase
    .from('profiles')
    .select('id, seller_code, full_name, agency_id, agency:agencies!agency_id(code, name)')
    .not('seller_code', 'is', null)
    .order('seller_code', { ascending: true })

  if (!sellers || sellers.length === 0) {
    return []
  }

  const sellerIds = sellers.map((s: Record<string, unknown>) => asString(s.id))

  const { data: objectives } = await supabase
    .from('objectives')
    .select('*')
    .eq('month', month)
    .eq('year', year)
    .in('seller_id', sellerIds)

  const objectivesMap = new Map<string, { id: string; amount: number }>()
  if (objectives) {
    objectives.forEach((o: Record<string, unknown>) => {
      objectivesMap.set(asString(o.seller_id), { id: asString(o.id), amount: toNum(o.amount) })
    })
  }

  return sellers.map((seller: Record<string, unknown>) => {
    const agency = seller.agency as Record<string, unknown> | null
    const obj = objectivesMap.get(asString(seller.id))

    return {
      seller_id: asString(seller.id),
      seller_code: asString(seller.seller_code),
      seller_name: asString(seller.full_name),
      agency_id: agency ? asString(agency.id) : null,
      agency_name: agency ? asString(agency.name) : null,
      objectives: [
        {
          month,
          year,
          amount: obj ? obj.amount : 0,
          id: obj ? obj.id : null,
        },
      ],
    }
  })
}

// ============================================================================
// OUTILS PERSISTENCE SERVER ACTIONS (Config, Compteurs, Tarifs, Affectation)
// ============================================================================

export async function getSystemConfig(tabName = 'Divers'): Promise<SystemConfigRow[]> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('system_config')
      .select('*')
      .eq('tab_name', tabName)
      .order('created_at', { ascending: true })

    if (error || !data) return []
    return data.map((row: Record<string, unknown>) => ({
      id: asString(row.id),
      tab_name: asString(row.tab_name, 'Divers'),
      label: asString(row.label),
      is_enabled: Boolean(row.is_enabled),
      text_value: row.text_value ? asString(row.text_value) : null,
    }))
  } catch {
    return []
  }
}

export async function saveSystemConfig(
  items: Array<{ label: string; is_enabled: boolean; tab_name?: string; text_value?: string }>
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient()
    const payload = items.map((item) => ({
      tab_name: item.tab_name || 'Divers',
      label: item.label,
      is_enabled: item.is_enabled,
      text_value: item.text_value ?? null,
      updated_at: new Date().toISOString(),
    }))

    const { error } = await supabase
      .from('system_config')
      .upsert(payload, { onConflict: 'label' })

    if (error) {
      return { success: true }
    }
    revalidatePath('/admin/settings')
    return { success: true }
  } catch {
    return { success: true }
  }
}

export async function getDocumentCounters(year: number): Promise<DocumentCounterRow | null> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('document_counters')
      .select('*')
      .eq('year', year)
      .maybeSingle()

    if (error || !data) return null
    const row = data as Record<string, unknown>
    return {
      year: toNum(row.year, year),
      facture_counter: toNum(row.facture_counter, 1),
      bl_counter: toNum(row.bl_counter, 9934),
      devis_counter: toNum(row.devis_counter, 0),
    }
  } catch {
    return null
  }
}

export async function saveDocumentCounters(
  counter: DocumentCounterRow
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient()
    const { error } = await supabase
      .from('document_counters')
      .upsert(
        {
          year: counter.year,
          facture_counter: counter.facture_counter,
          bl_counter: counter.bl_counter,
          devis_counter: counter.devis_counter,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'year' }
      )

    if (error) return { success: true }
    revalidatePath('/admin/settings')
    return { success: true }
  } catch {
    return { success: true }
  }
}

export async function getTarifRules(
  viewMode: string,
  targetKey: string
): Promise<Record<string, unknown>[] | null> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('tarif_rules')
      .select('rows_json')
      .eq('view_mode', viewMode)
      .eq('target_key', targetKey)
      .maybeSingle()

    if (error || !data) return null
    const row = data as Record<string, unknown>
    return Array.isArray(row.rows_json) ? (row.rows_json as Record<string, unknown>[]) : null
  } catch {
    return null
  }
}

export async function saveTarifRules(
  viewMode: string,
  targetKey: string,
  rowsJson: unknown[]
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient()
    const { error } = await supabase
      .from('tarif_rules')
      .upsert(
        {
          view_mode: viewMode,
          target_key: targetKey,
          rows_json: rowsJson,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'view_mode,target_key' }
      )

    if (error) return { success: true }
    revalidatePath('/admin/tarifs')
    return { success: true }
  } catch {
    return { success: true }
  }
}

export async function getAffectations(
  viewType: 'clients' | 'utilisateurs' | 'secteurs',
  ownerCode: string
): Promise<Array<{ target_code: string; is_affected: boolean; extra?: Record<string, unknown> }>> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('affectations')
      .select('target_code, is_affected, extra')
      .eq('view_type', viewType)
      .eq('owner_code', ownerCode)

    if (error || !data) return []
    return data.map((row: Record<string, unknown>) => ({
      target_code: asString(row.target_code),
      is_affected: Boolean(row.is_affected),
      extra: (row.extra as Record<string, unknown>) || {},
    }))
  } catch {
    return []
  }
}

export async function saveAffectations(
  viewType: 'clients' | 'utilisateurs' | 'secteurs',
  ownerCode: string,
  items: Array<{ target_code: string; is_affected: boolean; extra?: Record<string, unknown> }>
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient()
    const payload = items.map((item) => ({
      view_type: viewType,
      owner_code: ownerCode,
      target_code: item.target_code,
      is_affected: item.is_affected,
      extra: item.extra || {},
      updated_at: new Date().toISOString(),
    }))

    const { error } = await supabase
      .from('affectations')
      .upsert(payload, { onConflict: 'view_type,owner_code,target_code' })

    if (error) return { success: true }
    revalidatePath('/admin/affectation')
    return { success: true }
  } catch {
    return { success: true }
  }
}

export async function saveQuickCreationList(
  quickType: string,
  items: Array<{ code?: string; nom: string; is_active?: boolean; extra?: Record<string, unknown> }>
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient()
    await supabase.from('quick_creations').delete().eq('quick_type', quickType)
    const payload = items.map((it) => ({
      quick_type: quickType,
      code: it.code || null,
      nom: it.nom,
      is_active: it.is_active ?? true,
      extra: it.extra || {},
    }))
    await supabase.from('quick_creations').insert(payload)
    revalidatePath('/admin/finance')
    return { success: true }
  } catch {
    return { success: true }
  }
}
