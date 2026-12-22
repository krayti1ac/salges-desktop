'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { ALL_SALGES_AGENCIES } from '@/lib/user-agencies'
import { getCandidateFilePaths, readJsonSafely } from '@/lib/shared-paths'
import {
  asString,
  FALLBACK_AGENCIES_DETAILS,
  parseCleanAgencyForAdmin,
} from './shared-helpers'
import type {
  AdminSector,
  AgencyDetails,
} from '@/lib/types/admin'

export async function getAgenciesForSelect(): Promise<{ id: string; code: string; name: string }[]> {
  const byCode = new Map<string, { id: string; code: string; name: string }>()
  const disabledCodes = new Set<string>()

  // 1. Seed from ALL_SALGES_AGENCIES
  ALL_SALGES_AGENCIES.forEach((label, idx) => {
    const parsed = parseCleanAgencyForAdmin({ id: `ag-fallback-${idx}`, nom: label })
    if (parsed) byCode.set(parsed.code.toLowerCase(), parsed)
  })

  // 2. Merge shared-agencies.json
  for (const p of getCandidateFilePaths('shared-agencies.json')) {
    const raw = await readJsonSafely<any[]>(p, [])
    if (Array.isArray(raw) && raw.length > 0) {
      for (const a of raw) {
        if (!a) continue
        const parsed = parseCleanAgencyForAdmin(a)
        if (!parsed) continue
        const key = parsed.code.toLowerCase()
        if (a.active === false) {
          disabledCodes.add(key)
          byCode.delete(key)
          continue
        }
        const ex = byCode.get(key)
        byCode.set(key, {
          id: ex && ex.id.length === 36 && ex.id.includes('-') && parsed.id.startsWith('ag-') ? ex.id : parsed.id,
          code: parsed.code,
          name: parsed.name,
        })
      }
      break
    }
  }

  // 3. Overlay valid Supabase rows (preserving real UUIDs when code matches)
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('agencies')
      .select('id, code, name')
      .order('code', { ascending: true })

    if (!error && data && data.length > 0) {
      for (const row of data as Record<string, unknown>[]) {
        const parsed = parseCleanAgencyForAdmin(row)
        if (!parsed) continue
        const key = parsed.code.toLowerCase()
        if (disabledCodes.has(key)) continue
        const ex = byCode.get(key)
        if (ex) {
          byCode.set(key, { id: asString(row.id) || ex.id, code: ex.code, name: ex.name })
        } else {
          byCode.set(key, { id: asString(row.id) || parsed.id, code: parsed.code, name: parsed.name })
        }
      }
    }
  } catch (err) {
    console.error('Error fetching agencies:', err)
  }

  return Array.from(byCode.values()).sort((a, b) =>
    a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: 'base' })
  )
}

export async function getSectorsForAdmin(): Promise<{ id: string; agency_id: string; code: string; name: string }[]> {
  try {
    const supabase = await createClient()

    const { data, error } = await supabase
      .from('sectors')
      .select('id, agency_id, code, name')
      .order('code', { ascending: true })

    if (!error && data && data.length > 0) {
      return data.map((row: Record<string, unknown>) => ({
        id: asString(row.id),
        agency_id: asString(row.agency_id),
        code: asString(row.code),
        name: asString(row.name),
      }))
    }
  } catch (err) {
    console.error('Error fetching sectors:', err)
  }

  for (const p of getCandidateFilePaths('shared-sectors.json')) {
    const raw = await readJsonSafely<any>(p, null)
    const list = Array.isArray(raw) ? raw : Array.isArray(raw?.sectors) ? raw.sectors : []
    if (list.length > 0) {
      return list
        .filter((s: any) => s && s.active !== false && (s.name || s.nom || s.code))
        .map((s: any) => ({
          id: String(s.id || s.code || ''),
          agency_id: String(s.agency_id || s.agencyId || ''),
          code: String(s.code || s.id || ''),
          name: String(s.name || s.nom || s.code || ''),
        }))
        .sort((a: any, b: any) => a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: 'base' }))
    }
  }

  return []
}

export async function getAdminSectors(agencyId?: string): Promise<AdminSector[]> {
  const supabase = await createClient()

  let query = supabase
    .from('sectors')
    .select('id, agency_id, code, name')
    .order('code', { ascending: true })

  if (agencyId) {
    query = query.eq('agency_id', agencyId)
  }

  const { data: sectors, error: sectorsError } = await query

  if (sectorsError) {
    console.error('Error fetching sectors:', sectorsError)
    return []
  }

  const sectorIds = (sectors || []).map((s) => s.id)

  const clientsBySector = new Map<string, number>()
  if (sectorIds.length > 0) {
    const { data: clients } = await supabase
      .from('clients')
      .select('sector_id')
      .in('sector_id', sectorIds)
      .eq('is_active', true)

    if (clients) {
      clients.forEach((c: Record<string, unknown>) => {
        const sid = asString(c.sector_id)
        clientsBySector.set(sid, (clientsBySector.get(sid) || 0) + 1)
      })
    }
  }

  const sectorIdsWithSellers = sectorIds.length > 0 ? sectorIds : []
  const sellerBySector = new Map<string, { seller_id: string; seller_name: string; seller_code: string }>()

  if (sectorIdsWithSellers.length > 0) {
    const { data: clientsWithSellers } = await supabase
      .from('clients')
      .select('sector_id, seller:profiles!seller_id(id, full_name, seller_code)')
      .in('sector_id', sectorIdsWithSellers)
      .not('seller_id', 'is', null)
      .limit(1000)

    if (clientsWithSellers) {
      const seen = new Map<string, boolean>()
      clientsWithSellers.forEach((c: Record<string, unknown>) => {
        const sid = asString(c.sector_id)
        if (!seen.has(sid)) {
          const seller = c.seller as Record<string, unknown> | null
          if (seller) {
            sellerBySector.set(sid, {
              seller_id: asString(seller.id),
              seller_name: asString(seller.full_name),
              seller_code: asString(seller.seller_code),
            })
          }
          seen.set(sid, true)
        }
      })
    }
  }

  return (sectors || []).map((sector) => {
    const sectorId = asString(sector.id)
    const sellerInfo = sellerBySector.get(sectorId)
    return {
      id: sectorId,
      agency_id: asString(sector.agency_id),
      code: asString(sector.code),
      name: asString(sector.name),
      visit_days: [],
      seller_id: sellerInfo?.seller_id || null,
      seller_name: sellerInfo?.seller_name || null,
      seller_code: sellerInfo?.seller_code || null,
      clients_count: clientsBySector.get(sectorId) || 0,
    }
  })
}

export async function createSector(input: {
  agency_id?: string
  code: string
  name: string
  visit_days?: string[]
}): Promise<{ success: boolean; error?: string; id?: string }> {
  const supabase = await createClient()

  let agencyId = input.agency_id?.trim()
  if (!agencyId) {
    const { data: defaultAgency } = await supabase.from('agencies').select('id').limit(1).maybeSingle()
    if (defaultAgency) {
      agencyId = (defaultAgency as { id: string }).id
    }
  }

  if (!input.code.trim() || !input.name.trim() || !agencyId) {
    return { success: false, error: 'Code, nom et agence sont requis' }
  }

  const { data, error } = await supabase
    .from('sectors')
    .insert({
      agency_id: agencyId,
      code: input.code.trim(),
      name: input.name.trim(),
    })
    .select('id')
    .single()

  if (error || !data) {
    console.error('Error creating sector:', error)
    return { success: false, error: error?.message || 'Erreur lors de la création' }
  }

  revalidatePath('/admin/sectors')
  revalidatePath('/admin/clients')

  return { success: true, id: data.id as string }
}

export async function updateSector(id: string, input: {
  code?: string
  name?: string
  visit_days?: string[]
}): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const updates: Record<string, unknown> = {}
  if (input.code !== undefined) updates.code = input.code.trim()
  if (input.name !== undefined) updates.name = input.name.trim()

  if (Object.keys(updates).length === 0) {
    return { success: false, error: 'Aucune modification à apporter' }
  }

  const { error } = await supabase.from('sectors').update(updates).eq('id', id)

  if (error) {
    console.error('Error updating sector:', error)
    return { success: false, error: 'Erreur lors de la mise à jour' }
  }

  revalidatePath('/admin/sectors')
  revalidatePath('/admin/clients')

  return { success: true }
}

export async function deleteSector(id: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const { error } = await supabase.from('sectors').delete().eq('id', id)

  if (error) {
    console.error('Error deleting sector:', error)
    return { success: false, error: 'Erreur lors de la suppression' }
  }

  revalidatePath('/admin/sectors')
  revalidatePath('/admin/clients')

  return { success: true }
}

export async function moveClientsToSector(clientIds: string[], sectorId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  if (!clientIds.length) {
    return { success: false, error: 'Aucun client sélectionné' }
  }

  const { error } = await supabase
    .from('clients')
    .update({ sector_id: sectorId })
    .in('id', clientIds)

  if (error) {
    console.error('Error moving clients:', error)
    return { success: false, error: 'Erreur lors du déplacement des clients' }
  }

  revalidatePath('/admin/sectors')
  revalidatePath('/admin/clients')

  return { success: true }
}

// ============================================================
// TARIFS
// ============================================================

export async function getAgenciesForAdmin(): Promise<AgencyDetails[]> {
  const byCode = new Map<string, AgencyDetails>()
  const disabledCodes = new Set<string>()

  // 1. Seed from fallback details + ALL_SALGES_AGENCIES
  for (const ag of FALLBACK_AGENCIES_DETAILS) {
    const parsed = parseCleanAgencyForAdmin(ag)
    if (!parsed) continue
    byCode.set(parsed.code.toLowerCase(), { ...ag, code: parsed.code, name: parsed.name })
  }
  ALL_SALGES_AGENCIES.forEach((label, idx) => {
    const parsed = parseCleanAgencyForAdmin({ id: `ag-fallback-${idx}`, nom: label })
    if (!parsed) return
    const key = parsed.code.toLowerCase()
    if (!byCode.has(key)) {
      byCode.set(key, {
        id: parsed.id,
        code: parsed.code,
        name: parsed.name,
        phone: null,
        address: null,
        header1: null,
        header2: null,
        header3: null,
        header4: null,
        header5: null,
        footer1: null,
        footer2: null,
        footer3: null,
        statut: 'Actif',
        active: true,
        is_active: true,
      })
    }
  })

  // 2. Merge shared-agencies.json
  for (const p of getCandidateFilePaths('shared-agencies.json')) {
    const raw = await readJsonSafely<any[]>(p, [])
    if (Array.isArray(raw) && raw.length > 0) {
      for (const a of raw) {
        if (!a) continue
        const parsed = parseCleanAgencyForAdmin(a)
        if (!parsed) continue
        const key = parsed.code.toLowerCase()
        if (a.active === false) {
          disabledCodes.add(key)
          byCode.delete(key)
          continue
        }
        const ex = byCode.get(key)
        byCode.set(key, {
          ...(ex || {
            phone: null,
            address: null,
            header1: null,
            header2: null,
            header3: null,
            header4: null,
            header5: null,
            footer1: null,
            footer2: null,
            footer3: null,
            statut: 'Actif',
          }),
          id: ex && ex.id.length === 36 && ex.id.includes('-') && parsed.id.startsWith('ag-') ? ex.id : parsed.id,
          code: parsed.code,
          name: parsed.name,
          active: true,
          is_active: true,
        })
      }
      break
    }
  }

  // 3. Overlay valid Supabase rows (skip corrupted "ag-N" rows)
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('agencies')
      .select('*')
      .order('code', { ascending: true })

    if (!error && data && data.length > 0) {
      for (const row of data as Record<string, unknown>[]) {
        const parsed = parseCleanAgencyForAdmin(row)
        if (!parsed) continue
        const key = parsed.code.toLowerCase()
        if (disabledCodes.has(key)) continue
        const ex = byCode.get(key)
        byCode.set(key, {
          id: asString(row.id) || ex?.id || parsed.id,
          code: ex ? ex.code : parsed.code,
          name: ex ? ex.name : parsed.name,
          phone: row.phone ? asString(row.phone) : ex?.phone ?? null,
          address: row.address ? asString(row.address) : ex?.address ?? null,
          header1: row.header1 ? asString(row.header1) : ex?.header1 ?? null,
          header2: row.header2 ? asString(row.header2) : ex?.header2 ?? null,
          header3: row.header3 ? asString(row.header3) : ex?.header3 ?? null,
          header4: row.header4 ? asString(row.header4) : ex?.header4 ?? null,
          header5: row.header5 ? asString(row.header5) : ex?.header5 ?? null,
          footer1: row.footer1 ? asString(row.footer1) : ex?.footer1 ?? null,
          footer2: row.footer2 ? asString(row.footer2) : ex?.footer2 ?? null,
          footer3: row.footer3 ? asString(row.footer3) : ex?.footer3 ?? null,
          statut: row.statut ? asString(row.statut) : ex?.statut ?? 'Actif',
          active: Boolean(row.is_active ?? row.active ?? true),
          is_active: Boolean(row.is_active ?? row.active ?? true),
        })
      }
    }
  } catch (err) {
    console.error('Error fetching agencies for admin:', err)
  }

  return Array.from(byCode.values()).sort((a, b) =>
    a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: 'base' })
  )
}

export async function getAgencyById(id: string): Promise<AgencyDetails | null> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('agencies')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (error || !data) {
    return null
  }

  const row = data as Record<string, unknown>
  return {
    id: asString(row.id),
    code: asString(row.code),
    name: asString(row.name),
    phone: row.phone ? asString(row.phone) : null,
    address: row.address ? asString(row.address) : null,
    header1: row.header1 ? asString(row.header1) : null,
    header2: row.header2 ? asString(row.header2) : null,
    footer1: row.footer1 ? asString(row.footer1) : null,
    footer2: row.footer2 ? asString(row.footer2) : null,
    quartier: row.quartier ? asString(row.quartier) : null,
    logo_url: row.logo_url ? asString(row.logo_url) : null,
    cachet_url: row.cachet_url ? asString(row.cachet_url) : null,
    created_at: asString(row.created_at),
    updated_at: asString(row.updated_at),
  }
}

export async function updateAgency(
  id: string,
  input: {
    name?: string
    phone?: string | null
    address?: string | null
    header1?: string | null
    header2?: string | null
    footer1?: string | null
    footer2?: string | null
    quartier?: string | null
    logo_url?: string | null
    cachet_url?: string | null
  }
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const updates: Record<string, unknown> = {}
  if (input.name !== undefined) updates.name = input.name.trim()
  if (input.phone !== undefined) updates.phone = input.phone || null
  if (input.address !== undefined) updates.address = input.address || null
  if (input.header1 !== undefined) updates.header1 = input.header1 || null
  if (input.header2 !== undefined) updates.header2 = input.header2 || null
  if (input.footer1 !== undefined) updates.footer1 = input.footer1 || null
  if (input.footer2 !== undefined) updates.footer2 = input.footer2 || null
  if (input.quartier !== undefined) updates.quartier = input.quartier || null
  if (input.logo_url !== undefined) updates.logo_url = input.logo_url || null
  if (input.cachet_url !== undefined) updates.cachet_url = input.cachet_url || null

  if (Object.keys(updates).length === 0) {
    return { success: false, error: 'Aucune modification à apporter' }
  }

  updates.updated_at = new Date().toISOString()

  const { error } = await supabase.from('agencies').update(updates).eq('id', id)

  if (error) {
    console.error('Error updating agency:', error)
    return { success: false, error: 'Erreur lors de la mise à jour' }
  }

  revalidatePath('/admin/settings/agency')
  revalidatePath('/admin')

  return { success: true }
}

// ============================================================
// PDA PERMISSIONS
// ============================================================
