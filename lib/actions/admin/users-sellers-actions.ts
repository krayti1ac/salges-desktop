'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { getCandidateFilePaths, readJsonSafely } from '@/lib/shared-paths'
import { readUserCredentialsDoc, upsertUserCredentialRecord } from '@/lib/user-credentials-store'
import {
  toNum,
  asString,
  getTodayRange,
  sortAdminUsers,
  FALLBACK_ADMIN_USERS,
  FALLBACK_SELLERS_SELECT,
  FALLBACK_ADMIN_SELLERS,
} from './shared-helpers'
import type {
  SellerForSelect,
  AdminSeller,
  AdminUser,
  PdaPermission,
} from '@/lib/types/admin'

export async function getSellersForSelect(): Promise<SellerForSelect[]> {
  try {
    const supabase = await createClient()

    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, seller_code')
      .not('seller_code', 'is', null)
      .order('seller_code', { ascending: true })

    if (!error && data && data.length > 0) {
      return data.map((row: Record<string, unknown>) => ({
        id: asString(row.id),
        seller_code: asString(row.seller_code),
        full_name: asString(row.full_name),
      }))
    }
  } catch (err) {
    console.error('Error fetching sellers for select:', err)
  }

  for (const p of getCandidateFilePaths('shared-chauffeurs.json')) {
    const raw = await readJsonSafely<any[]>(p, [])
    if (Array.isArray(raw) && raw.length > 0) {
      const activeSellers = raw
        .filter((s: any) => s && s.active !== false && (s.nom || s.name || s.code))
        .map((s: any) => ({
          id: String(s.id || s.code || ''),
          seller_code: String(s.code || s.id || ''),
          full_name: String(s.nom || s.name || s.code || ''),
        }))
      if (activeSellers.length > 0) {
        return activeSellers.sort((a, b) => a.seller_code.localeCompare(b.seller_code, undefined, { numeric: true, sensitivity: 'base' }))
      }
    }
  }

  return [...FALLBACK_SELLERS_SELECT].sort((a, b) => a.seller_code.localeCompare(b.seller_code, undefined, { numeric: true, sensitivity: 'base' }))
}

export async function getSellersForAdmin(): Promise<AdminSeller[]> {
  const supabase = await createClient()

  const { data: sellers, error } = await supabase
    .from('profiles')
    .select('id, agency_id, full_name, seller_code, phone, rest_day')
    .not('seller_code', 'is', null)
    .order('seller_code', { ascending: true })

  if (error || !sellers || sellers.length === 0) {
    console.error('Error fetching sellers, using full system fallback:', error)
    return [...FALLBACK_ADMIN_SELLERS].sort((a, b) => a.seller_code.localeCompare(b.seller_code, undefined, { numeric: true, sensitivity: "base" }))
  }

  const sellerIds = sellers.map((s) => s.id)

  const sectorsMap = new Map<string, { id: string; name: string; code: string }[]>()

  if (sellerIds.length > 0) {
    const { data: clients } = await supabase
      .from('clients')
      .select('seller_id, sector_id, sector:sectors!sector_id(id, name, code)')
      .in('seller_id', sellerIds)
      .not('sector_id', 'is', null)

    if (clients) {
      const uniqueSectors = new Map<string, { id: string; name: string; code: string }>()
      clients.forEach((c: Record<string, unknown>) => {
        const sector = c.sector as Record<string, unknown> | null
        if (sector && !uniqueSectors.has(asString(sector.id))) {
          uniqueSectors.set(asString(sector.id), {
            id: asString(sector.id),
            name: asString(sector.name),
            code: asString(sector.code),
          })
        }
        const sid = asString(c.seller_id)
        const sectorId = asString(c.sector_id)
        if (!sectorsMap.has(sid)) {
          sectorsMap.set(sid, [])
        }
        const sectorList = sectorsMap.get(sid)!
        if (!sectorList.find((s) => s.id === sectorId)) {
          sectorList.push({
            id: sectorId,
            name: asString(sector?.name),
            code: asString(sector?.code),
          })
        }
      })
    }
  }

  const { start, end } = getTodayRange()

  const { data: todaySales } = await supabase
    .from('sales')
    .select('seller_id, total, reg_amount, payment_method, created_at')
    .gte('created_at', start)
    .lte('created_at', end)

  const salesBySeller = new Map<string, { invoices: number; revenue: number; cash: number; lastSaleAt: string | null }>()
  if (todaySales) {
    todaySales.forEach((sale: Record<string, unknown>) => {
      const sellerId = asString(sale.seller_id)
      if (!sellerId) return
      const existing = salesBySeller.get(sellerId) || { invoices: 0, revenue: 0, cash: 0, lastSaleAt: null }
      existing.invoices += 1
      existing.revenue += toNum(sale.total)
      if (asString(sale.payment_method) === 'ESPECE') {
        existing.cash += toNum(sale.reg_amount)
      }
      const saleDate = asString(sale.created_at)
      if (!existing.lastSaleAt || saleDate > existing.lastSaleAt) {
        existing.lastSaleAt = saleDate
      }
      salesBySeller.set(sellerId, existing)
    })
  }

  const { data: truckInventories } = await supabase
    .from('truck_inventory')
    .select('seller_id, stock, product:products!product_id(pu)')

  const truckValueBySeller = new Map<string, number>()
  if (truckInventories) {
    truckInventories.forEach((row: Record<string, unknown>) => {
      const sellerId = asString(row.seller_id)
      const product = row.product as Record<string, unknown> | null
      const value = toNum(row.stock) * toNum(product?.pu)
      truckValueBySeller.set(sellerId, (truckValueBySeller.get(sellerId) || 0) + value)
    })
  }

  return sellers.map((seller) => {
    const sellerId = asString(seller.id)
    const stats = salesBySeller.get(sellerId) || { invoices: 0, revenue: 0, cash: 0, lastSaleAt: null }
    const truckValue = truckValueBySeller.get(sellerId) || 0

    let status: AdminSeller['status'] = 'idle'
    if (stats.invoices > 0 && stats.lastSaleAt) {
      const lastSale = new Date(stats.lastSaleAt)
      const hoursSince = (Date.now() - lastSale.getTime()) / (1000 * 60 * 60)
      status = hoursSince < 4 ? 'active' : 'idle'
    }

    const sectors = sectorsMap.get(sellerId) || []

    return {
      id: sellerId,
      agency_id: asString(seller.agency_id),
      full_name: asString(seller.full_name),
      seller_code: asString(seller.seller_code),
      phone: seller.phone ? asString(seller.phone) : null,
      sectors,
      todayInvoices: stats.invoices,
      todayRevenue: stats.revenue,
      todayCash: stats.cash,
      truckStockValue: truckValue,
      lastSaleAt: stats.lastSaleAt,
      status,
      rest_day: typeof (seller as Record<string, unknown>).rest_day === 'number' ? ((seller as Record<string, unknown>).rest_day as number) : 0,
    }
  })
}

export async function getSellerById(id: string): Promise<AdminSeller | null> {
  try {
    const supabase = await createClient()

    const { data: seller, error } = await supabase
      .from('profiles')
      .select('id, agency_id, full_name, seller_code, phone, rest_day')
      .eq('id', id)
      .maybeSingle()

    if (!error && seller) {
      const { data: clients } = await supabase
        .from('clients')
        .select('sector_id, sector:sectors!sector_id(id, name, code)')
        .eq('seller_id', id)
        .not('sector_id', 'is', null)

      const uniqueSectors = new Map<string, { id: string; name: string; code: string }>()
      if (clients) {
        clients.forEach((c: Record<string, unknown>) => {
          const sector = c.sector as Record<string, unknown> | null
          if (sector && !uniqueSectors.has(asString(sector.id))) {
            uniqueSectors.set(asString(sector.id), {
              id: asString(sector.id),
              name: asString(sector.name),
              code: asString(sector.code),
            })
          }
        })
      }

      return {
        id: asString(seller.id),
        agency_id: asString(seller.agency_id),
        full_name: asString(seller.full_name),
        seller_code: asString(seller.seller_code),
        phone: seller.phone ? asString(seller.phone) : null,
        sectors: Array.from(uniqueSectors.values()),
        todayInvoices: 0,
        todayRevenue: 0,
        todayCash: 0,
        truckStockValue: 0,
        lastSaleAt: null,
        status: 'idle',
        rest_day: typeof (seller as Record<string, unknown>).rest_day === 'number' ? ((seller as Record<string, unknown>).rest_day as number) : 0,
      }
    }
  } catch (err) {
    console.warn('Error fetching seller from Supabase, using fallback/credentials store:', err)
  }

  const fbSeller = FALLBACK_ADMIN_SELLERS.find(
    (s) => s.id === id || s.seller_code.toLowerCase() === id.toLowerCase()
  )
  const doc = await readUserCredentialsDoc()
  const cleanId = id.replace(/^usr-sys-/i, '').replace(/^cred-/i, '').toLowerCase()
  const credMatch = Object.values(doc.users || {}).find(
    (u) =>
      u.username.toLowerCase() === cleanId ||
      (u.sellerCode && u.sellerCode.toLowerCase() === cleanId) ||
      (fbSeller && u.username.toLowerCase() === fbSeller.seller_code.toLowerCase())
  )

  if (fbSeller || credMatch) {
    return {
      id: fbSeller?.id || `cred-${credMatch!.username}`,
      agency_id: credMatch?.defaultAgency || fbSeller?.agency_id || '',
      full_name: credMatch?.fullName || fbSeller?.full_name || credMatch?.username || '',
      seller_code: credMatch?.sellerCode || fbSeller?.seller_code || credMatch?.username || '',
      phone: credMatch?.phone ?? fbSeller?.phone ?? null,
      sectors: fbSeller?.sectors || [],
      todayInvoices: fbSeller?.todayInvoices ?? 0,
      todayRevenue: fbSeller?.todayRevenue ?? 0,
      todayCash: fbSeller?.todayCash ?? 0,
      truckStockValue: fbSeller?.truckStockValue ?? 0,
      lastSaleAt: fbSeller?.lastSaleAt ?? null,
      status: fbSeller?.status ?? 'idle',
      rest_day: fbSeller?.rest_day ?? 0,
    }
  }

  return null
}

export async function createSeller(input: {
  full_name: string
  seller_code: string
  phone?: string | null
  agency_id: string
  pin?: string
  password?: string
  role?: 'admin' | 'seller' | 'operator'
  authorizedAgencies?: Record<string, boolean>
  sectors?: string[]
  rest_day?: number
}): Promise<{ success: boolean; error?: string; id?: string }> {
  const cleanName = (input.full_name || '').trim()
  const cleanCode = (input.seller_code || '').trim()

  if (!cleanName || !cleanCode) {
    return { success: false, error: 'Nom et code utilisateur sont requis' }
  }

  const cleanPass = (input.password || input.pin || '').trim() || undefined
  const resolvedRole: 'admin' | 'seller' | 'operator' = input.role || 'seller'
  const resolvedType =
    resolvedRole === 'admin' ? 'ADMIN' : resolvedRole === 'seller' ? 'VENDEUR' : 'OPERATEUR'

  // Always persist in shared credentials store (works both locally and on Vercel Blob)
  await upsertUserCredentialRecord({
    username: cleanCode,
    fullName: cleanName,
    sellerCode: resolvedRole === 'seller' ? cleanCode : undefined,
    role: resolvedRole,
    type: resolvedType,
    defaultAgency: input.agency_id || undefined,
    authorizedAgencies: input.authorizedAgencies,
    phone: input.phone || null,
    password: cleanPass,
    active: true,
    updatedBy: 'desktop-admin',
  })

  let createdId = `usr-sys-${cleanCode.toLowerCase().replace(/[^a-z0-9]/g, '-')}`

  // Best-effort sync to Supabase if configured & reachable
  try {
    const supabase = await createClient()
    const { data: existing, error: checkError } = await supabase
      .from('profiles')
      .select('id')
      .eq('seller_code', cleanCode)
      .maybeSingle()

    if (!checkError && !existing && input.agency_id) {
      const password = cleanPass && cleanPass.length >= 4 ? cleanPass : Math.random().toString(36).slice(-8)
      const { data, error } = await supabase.auth.admin.createUser({
        email: `seller-${cleanCode}@depot.rif`,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: cleanName,
          seller_code: cleanCode,
        },
      })

      if (!error && data?.user) {
        const { error: profileError } = await supabase.from('profiles').insert({
          id: data.user.id,
          agency_id: input.agency_id,
          full_name: cleanName,
          seller_code: cleanCode,
          phone: input.phone || null,
          rest_day: input.rest_day ?? 0,
        })

        if (!profileError) {
          createdId = data.user.id
          if (input.sectors && input.sectors.length > 0) {
            const { data: sectorClients } = await supabase
              .from('clients')
              .select('id')
              .in('sector_id', input.sectors)

            if (sectorClients && sectorClients.length > 0) {
              await supabase
                .from('clients')
                .update({ seller_id: data.user.id })
                .in('id', sectorClients.map((c) => c.id))
            }
          }
        } else {
          await supabase.auth.admin.deleteUser(data.user.id).catch(() => {})
        }
      }
    }
  } catch (err) {
    console.warn('Supabase createSeller skipped/offline (saved in shared store):', err)
  }

  revalidatePath('/admin/users')
  revalidatePath('/admin/sellers')
  return { success: true, id: createdId }
}

export async function updateSeller(
  id: string,
  input: {
    seller_code?: string
    full_name?: string
    phone?: string | null
    agency_id?: string | null
    role?: 'admin' | 'seller' | 'operator'
    password?: string
    pin?: string
    authorizedAgencies?: Record<string, boolean>
    sectors?: string[]
    rest_day?: number
  }
): Promise<{ success: boolean; error?: string }> {
  const cleanPass = (input.password || input.pin || '').trim() || undefined

  let resolvedSellerCode = (input.seller_code || '').trim()
  if (!resolvedSellerCode) {
    const fbSeller = FALLBACK_ADMIN_SELLERS.find((s) => s.id === id)
    const fbUser = FALLBACK_ADMIN_USERS.find((u) => u.id === id)
    resolvedSellerCode = fbSeller?.seller_code || fbUser?.seller_code || fbUser?.full_name || ''
  }

  let supabaseProfileFound = false
  try {
    const supabase = await createClient()
    if (!resolvedSellerCode && id && !id.startsWith('usr-sys-') && !id.startsWith('cred-') && !id.startsWith('local-')) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('seller_code, full_name')
        .eq('id', id)
        .maybeSingle()
      if (prof) {
        supabaseProfileFound = true
        resolvedSellerCode = asString(prof.seller_code) || asString(prof.full_name)
      }
    }

    const updates: Record<string, unknown> = {}
    if (input.full_name !== undefined) updates.full_name = input.full_name.trim()
    if (input.phone !== undefined) updates.phone = input.phone || null
    if (input.rest_day !== undefined) updates.rest_day = input.rest_day

    if (Object.keys(updates).length > 0 && !id.startsWith('usr-sys-') && !id.startsWith('cred-') && !id.startsWith('local-')) {
      const { error } = await supabase.from('profiles').update(updates).eq('id', id)
      if (!error) {
        supabaseProfileFound = true
      }
    }

    if (input.sectors !== undefined && supabaseProfileFound) {
      const { data: currentClients } = await supabase
        .from('clients')
        .select('id, sector_id')
        .eq('seller_id', id)

      if (currentClients) {
        const currentSectors = new Set(currentClients.map((c) => c.sector_id).filter(Boolean))
        const newSectors = new Set(input.sectors)

        const toUnassign = currentClients.filter((c) => c.sector_id && !newSectors.has(c.sector_id))
        const toAssign = input.sectors.filter((s) => !currentSectors.has(s))

        if (toUnassign.length > 0) {
          await supabase.from('clients').update({ seller_id: null }).in('id', toUnassign.map((c) => c.id))
        }
        if (toAssign.length > 0) {
          const { data: assignableClients } = await supabase
            .from('clients')
            .select('id, sector_id')
            .in('sector_id', toAssign)

          if (assignableClients) {
            await supabase
              .from('clients')
              .update({ seller_id: id })
              .in('id', assignableClients.map((c) => c.id))
          }
        }
      }
    }
  } catch (err) {
    console.warn('Supabase updateSeller skipped/offline (continuing with shared store):', err)
  }

  const fallbackKey = id.replace(/^usr-sys-/i, '').replace(/^cred-/i, '').replace(/^local-/i, '').trim()
  const finalUsername = resolvedSellerCode || fallbackKey || input.full_name?.trim() || id

  await upsertUserCredentialRecord({
    username: finalUsername,
    fullName: input.full_name?.trim() || undefined,
    sellerCode: input.seller_code?.trim() || resolvedSellerCode || undefined,
    role: input.role,
    defaultAgency: input.agency_id || undefined,
    authorizedAgencies: input.authorizedAgencies,
    phone: input.phone,
    password: cleanPass,
    active: true,
    updatedBy: 'desktop-admin',
  })

  revalidatePath('/admin/users')
  revalidatePath('/admin/sellers')
  return { success: true }
}

export async function getPdaPermissions(profileId: string): Promise<PdaPermission[]> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('pda_permissions')
    .select('*')
    .eq('profile_id', profileId)

  if (error) {
    console.error('Error fetching pda permissions:', error)
    return []
  }

  return (data || []).map((row: Record<string, unknown>) => ({
    id: asString(row.id),
    profile_id: asString(row.profile_id),
    permission_key: asString(row.permission_key),
    is_allowed: row.is_allowed === true || row.is_allowed === 'true',
  }))
}

export async function updatePdaPermissions(
  profileId: string,
  permissions: { permission_key: string; is_allowed: boolean }[]
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()

  const { error: deleteError } = await supabase
    .from('pda_permissions')
    .delete()
    .eq('profile_id', profileId)

  if (deleteError) {
    console.error('Error clearing pda permissions:', deleteError)
    return { success: false, error: 'Erreur lors de la mise à jour des permissions' }
  }

  if (permissions.length > 0) {
    const rows = permissions.map((p) => ({
      profile_id: profileId,
      permission_key: p.permission_key,
      is_allowed: p.is_allowed,
      updated_at: new Date().toISOString(),
    }))

    const { error: insertError } = await supabase.from('pda_permissions').insert(rows)

    if (insertError) {
      console.error('Error inserting pda permissions:', insertError)
      return { success: false, error: 'Erreur lors de l\'enregistrement des permissions' }
    }
  }

  revalidatePath('/admin/users')
  return { success: true }
}

export async function getUsersForAdmin(): Promise<AdminUser[]> {
  let baseUsers: AdminUser[] = [...FALLBACK_ADMIN_USERS]

  try {
    const supabase = await createClient()

    const { data, error } = await supabase
      .from('profiles')
      .select('id, agency_id, full_name, phone, seller_code, created_at, agency:agencies!agency_id(code, name)')
      .order('full_name', { ascending: true })

    if (!error && data && data.length > 0) {
      const dbUsers: AdminUser[] = data.map((row: Record<string, unknown>) => {
        const agency = row.agency as Record<string, unknown> | null
        const email = row.email ? asString(row.email) : null
        const role = (row.seller_code ? 'seller' : 'operator') as 'admin' | 'seller' | 'operator'

        return {
          id: asString(row.id),
          agency_id: row.agency_id ? asString(row.agency_id) : null,
          agency_name: agency ? asString(agency.name) : null,
          agency_code: agency ? asString(agency.code) : null,
          full_name: asString(row.full_name),
          email,
          phone: row.phone ? asString(row.phone) : null,
          seller_code: row.seller_code ? asString(row.seller_code) : null,
          role,
          is_active: true,
          created_at: asString(row.created_at),
        }
      })
      const seen = new Set(dbUsers.map((u) => (u.seller_code || u.full_name).toLowerCase()))
      const merged = [...dbUsers]
      for (const fb of FALLBACK_ADMIN_USERS) {
        const key = (fb.seller_code || fb.full_name).toLowerCase()
        if (!seen.has(key)) {
          merged.push(fb)
          seen.add(key)
        }
      }
      baseUsers = merged
    }
  } catch (err) {
    console.error('Error fetching users for admin:', err)
  }

  // Merge shared credential records (works across Desktop, POS, Local & Vercel Blob)
  try {
    const doc = await readUserCredentialsDoc()
    const mergedMap = new Map<string, AdminUser>()
    for (const u of baseUsers) {
      const key = (u.seller_code || u.full_name).trim().toLowerCase()
      if (key) mergedMap.set(key, { ...u })
    }

    for (const rec of Object.values(doc.users || {})) {
      if (!rec || !rec.username) continue
      const key = (rec.sellerCode || rec.username).trim().toLowerCase()
      const existing = mergedMap.get(key) || mergedMap.get(rec.username.trim().toLowerCase())
      const agencyCode = rec.defaultAgency ? rec.defaultAgency.split(':')[0]?.trim() || null : existing?.agency_code || null
      if (existing) {
        existing.full_name = rec.fullName || existing.full_name
        existing.phone = rec.phone !== undefined ? rec.phone : existing.phone
        existing.role = rec.role || existing.role
        existing.seller_code = rec.sellerCode || existing.seller_code
        existing.agency_name = rec.defaultAgency || existing.agency_name
        existing.agency_code = agencyCode
        existing.is_active = rec.active !== false
      } else {
        mergedMap.set(key, {
          id: `cred-${rec.username.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
          agency_id: rec.defaultAgency || null,
          agency_name: rec.defaultAgency || null,
          agency_code: agencyCode,
          full_name: rec.fullName || rec.username,
          email: `${rec.username.toLowerCase()}@salges.ma`,
          phone: rec.phone || null,
          seller_code: rec.sellerCode || (rec.role === 'seller' ? rec.username : null),
          role: rec.role || 'seller',
          is_active: rec.active !== false,
          created_at: rec.updatedAt || new Date().toISOString(),
        })
      }
    }

    return sortAdminUsers(Array.from(mergedMap.values()))
  } catch {
    return sortAdminUsers(baseUsers)
  }
}

// ============================================================
// OBJECTIVES
// ============================================================
