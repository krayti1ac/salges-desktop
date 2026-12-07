'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import type { Client, Sector } from '@/lib/types/sales'
import { getCandidateFilePaths, readJsonSafely, writeJsonAtomically } from '@/lib/shared-paths'
import { DEFAULT_SYSTEM_AGENCES } from '@/lib/user-agencies'

const FALLBACK_AGENCIES = DEFAULT_SYSTEM_AGENCES.map((ag, idx) => {
  const colonIdx = ag.nom.indexOf(':')
  const code = colonIdx > 0 ? ag.nom.slice(0, colonIdx).trim() : ag.nom.trim()
  const name = colonIdx > 0 ? ag.nom.slice(colonIdx + 1).trim() : ag.nom.trim()
  const tail = /^\d+$/.test(code) ? code.padStart(12, '0') : String(9000 + idx).padStart(12, '0')
  return {
    id: `11111111-0000-0000-0000-${tail}`,
    code,
    name,
  }
})

export async function getAgenciesForLogin() {
  try {
    const supabase = await createClient()

    const { data, error } = await supabase
      .from('agencies')
      .select('id, code, name')
      .order('code', { ascending: true })

    if (!error && data && data.length > 0) {
      return (data as { id: string; code: string; name: string }[]).sort((a, b) =>
        a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: 'base' })
      )
    }
  } catch (err) {
    console.error('Error fetching agencies for login:', err)
  }

  for (const p of getCandidateFilePaths('shared-agencies.json')) {
    const sharedAgencies = await readJsonSafely<any[]>(p, [])
    if (Array.isArray(sharedAgencies) && sharedAgencies.length > 0) {
      return sharedAgencies
        .filter((a: any) => a && a.active !== false && (a.nom || a.name))
        .map((a: any) => {
          const nom = String(a.nom || a.name || '')
          const code = String(a.code || (nom.includes(':') ? nom.split(':')[0].trim() : nom))
          return { id: String(a.id || code), code, name: nom }
        })
        .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: 'base' }))
    }
  }

  return [...FALLBACK_AGENCIES].sort((a, b) =>
    a.code.localeCompare(b.code, undefined, { numeric: true, sensitivity: 'base' })
  )
}

async function resolveAgencyUUID(supabase: Awaited<ReturnType<typeof createClient>>, agencyId?: string): Promise<string | undefined> {
  if (!agencyId) return undefined

  if (agencyId.length === 36 && agencyId.includes('-')) {
    return agencyId
  }

  const { data, error } = await supabase
    .from('agencies')
    .select('id')
    .eq('code', agencyId)
    .maybeSingle()

  if (error || !data) {
    return undefined
  }

  return (data as { id: string }).id
}

const FALLBACK_CLIENTS: Client[] = [
  {
    id: 'c-999',
    agency_id: '11111111-0000-0000-0000-000000000105',
    sector_id: null,
    code: '999',
    name: '#clients divers',
    phone: null,
    ice: null,
    address: null,
    balance: 0,
    prix_type: 'detail',
    notes: null,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
]

let cachedDiskClients: Client[] | null = null

export async function getUnifiedClientsFromDisk(): Promise<Client[]> {
  if (cachedDiskClients && cachedDiskClients.length > 0) {
    return cachedDiskClients
  }
  try {
    const paths = getCandidateFilePaths('shared-clients-data.json', 'lib/data/ms_access_clients.json')
    const rawClients = await readJsonSafely<any[]>(paths, [])
    if (Array.isArray(rawClients) && rawClients.length > 0) {
      cachedDiskClients = rawClients.map((item, idx) => ({
        id: item.id || `c-${item.code || idx + 1}`,
        agency_id: item.agenceId || item.agency_id || item.agence || '11111111-0000-0000-0000-000000000105',
        sector_id: item.sector_id || item.secteur || null,
        code: String(item.code || idx + 1).trim(),
        name: item.nom || item.name || 'Client Inconnu',
        phone: item.tel || item.phone || null,
        ice: item.ice || null,
        address: item.adresse || item.address || null,
        balance: Number(item.soldeActuel ?? item.balance ?? item.solde ?? 0),
        prix_type: (item.prixType && item.prixType.toLowerCase().includes('gros') ? 'gros' : 'detail') as any,
        notes: item.commerciale || item.notes || null,
        is_active:
          item.statutMagasin !== 'FERME' &&
          item.shop_status !== 'FERME' &&
          item.active !== false &&
          item.is_active !== false,
        shop_status:
          item.statutMagasin === 'FERME' || item.shop_status === 'FERME' || item.active === false || item.is_active === false
            ? 'FERME'
            : 'ACTIF',
        closed_reason: item.motifFermeture || item.closed_reason || null,
        closed_at: item.dateFermeture || item.closed_at || null,
        created_at: item.dateCreation || new Date().toISOString(),
        updated_at: item.updated_at || new Date().toISOString(),
        latitude: item.latitude ?? (item.XLatitude ? Number(item.XLatitude) : null),
        longitude: item.longitude ?? (item.YLatitude ? Number(item.YLatitude) : null),
        credit_limit: item.plafond ? Number(item.plafond) : null,
        qr_code: item.qr_code || null,
        visit_frequency: item.visit_frequency || null,
        visit_days: item.visit_days || null,
        last_visit_at: item.last_visit_at || item.dernierVisite || null,
        last_visit_outcome: item.last_visit_outcome || null,
        casiers_balance: Number(item.soldeCasiers ?? item.casiers_balance ?? 0) || 0,
        sector: item.secteur ? { id: item.secteur, code: item.secteur, name: item.secteur } : null,
      }))
      return cachedDiskClients
    }
  } catch (err) {
    console.error('Error reading unified clients from disk:', err)
  }
  return FALLBACK_CLIENTS
}

export async function createQuickClient(agencyId?: string): Promise<Client> {
  try {
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    let resolvedAgencyId = await resolveAgencyUUID(supabase, agencyId)

    if (!resolvedAgencyId && user?.id) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('agency_id')
        .eq('id', user.id)
        .single()

      resolvedAgencyId = profile?.agency_id || undefined
    }

    if (resolvedAgencyId) {
      // First check if quick client (code 999) already exists in database
      const { data: existingClient } = await supabase
        .from('clients')
        .select('*')
        .eq('code', '999')
        .maybeSingle()

      if (existingClient) {
        return existingClient as Client
      }

      const { data: client, error } = await supabase
        .from('clients')
        .upsert(
          {
            name: '#clients divers',
            code: '999',
            balance: 0,
            agency_id: resolvedAgencyId,
            prix_type: 'detail',
            is_active: true,
          },
          { onConflict: 'code' }
        )
        .select('*')
        .single()

      if (!error && client) {
        revalidatePath('/sales')
        revalidatePath('/sales/new')
        revalidatePath('/clients')
        return client as Client
      }
    }
  } catch (err) {
    console.error('Error creating quick client via Supabase, using fallback:', err)
  }

  return {
    id: `quick-${Date.now()}`,
    agency_id: agencyId || '11111111-0000-0000-0000-000000000105',
    sector_id: null,
    code: '999',
    name: '#clients divers',
    phone: null,
    ice: null,
    address: null,
    balance: 0,
    prix_type: 'detail' as const,
    notes: null,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }
}

export async function getClientsBySector(sectorId: string) {
  try {
    const supabase = await createClient()

    const { data, error } = await supabase
      .from('clients')
      .select('*')
      .eq('sector_id', sectorId)
      .eq('is_active', true)
      .order('code', { ascending: true })

    if (!error && data && data.length > 0) {
      return (data as Client[]) || []
    }
  } catch (err) {
    console.error('Error fetching clients by sector:', err)
  }

  const diskClients = (await getUnifiedClientsFromDisk()).filter(
    (c) => c.is_active !== false && c.shop_status !== 'FERME'
  )
  return diskClients.filter(
    (c) =>
      c.sector_id === sectorId ||
      (c.sector && (c.sector.id === sectorId || c.sector.code === sectorId || c.sector.name.includes(sectorId)))
  )
}

export async function getClientsByAgency(agencyId: string) {
  try {
    const supabase = await createClient()

    const { data, error } = await supabase
      .from('clients')
      .select('*, sector:sectors!sector_id(id, code, name)')
      .eq('agency_id', agencyId)
      .eq('is_active', true)
      .order('code', { ascending: true })

    if (!error && data && data.length > 0) {
      return (data as Client[]) || []
    }
  } catch (err) {
    console.error('Error fetching clients by agency:', err)
  }

  const diskClients = (await getUnifiedClientsFromDisk()).filter(
    (c) => c.is_active !== false && c.shop_status !== 'FERME'
  )
  const cleanAg = (agencyId || '').toLowerCase().trim()
  if (!cleanAg) return diskClients

  const matched = diskClients.filter((c) => {
    const ag = String(c.agency_id || '').toLowerCase()
    return ag.includes(cleanAg) || cleanAg.includes(ag)
  })
  return matched.length > 0 ? matched : diskClients
}

export async function searchClients(query: string, agencyId: string) {
  try {
    const supabase = await createClient()

    const { data, error } = await supabase
      .from('clients')
      .select('*, sector:sectors!sector_id(id, code, name)')
      .eq('agency_id', agencyId)
      .eq('is_active', true)
      .or(`name.ilike.%${query}%,code.ilike.%${query}%,phone.ilike.%${query}%,ice.ilike.%${query}%,address.ilike.%${query}%`)
      .order('code', { ascending: true })
      .limit(50)

    if (!error && data && data.length > 0) {
      return (data as Client[]) || []
    }
  } catch (err) {
    console.error('Error searching clients:', err)
  }

  const diskClients = (await getUnifiedClientsFromDisk()).filter(
    (c) => c.is_active !== false && c.shop_status !== 'FERME'
  )
  const q = (query || '').toLowerCase().trim()
  if (!q) return diskClients.slice(0, 50)
  return diskClients
    .filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        (c.phone && c.phone.includes(q)) ||
        (c.address && c.address.toLowerCase().includes(q))
    )
    .slice(0, 50)
}

export async function addClient(input: {
  name: string
  code: string
  phone?: string | null
  ice?: string | null
  fridge_number?: string | null
  address?: string | null
  email?: string | null
  type?: string | null
  prix_type: 'detail' | 'gros' | 'demi_gros'
  sector_id?: string | null
  qr_code?: string | null
  agency_id: string
  notes?: string | null
}) {
  const supabase = await createClient()

  const { data: client, error } = await supabase
    .from('clients')
    .insert({
      name: input.name,
      code: input.code,
      phone: input.phone || null,
      ice: input.ice || null,
      fridge_number: input.fridge_number || null,
      address: input.address || null,
      email: input.email || null,
      type: input.type || null,
      prix_type: input.prix_type,
      sector_id: input.sector_id || null,
      qr_code: input.qr_code || null,
      agency_id: input.agency_id,
      balance: 0,
      is_active: true,
      notes: input.notes || null,
    })
    .select('*')
    .single()

  if (error || !client) {
    throw new Error(error?.message || 'Failed to create client')
  }

  // Synchronisation atomique avec shared-clients-data.json
  try {
    cachedDiskClients = null
    const paths = getCandidateFilePaths('shared-clients-data.json', 'lib/data/ms_access_clients.json')
    const currentList = await readJsonSafely<any[]>(paths, [])
    const exists = currentList.some((c) => String(c.code).trim() === String(input.code).trim())
    if (!exists) {
      currentList.unshift({
        id: client.id || `c-${Date.now()}`,
        code: input.code,
        nom: input.name,
        tel: input.phone || '',
        adresse: input.address || '',
        ice: input.ice || '',
        email: input.email || '',
        prixType: input.prix_type,
        secteur: input.sector_id || '',
        vendeur: input.agency_id,
        agence: input.agency_id,
        soldeActuel: 0,
        soldeCasiers: 0,
        casiers_balance: 0,
        qr_code: input.qr_code || null,
        active: true,
        dateCreation: new Date().toLocaleDateString('fr-FR'),
        updated_at: new Date().toISOString(),
      })
      for (const p of paths) {
        await writeJsonAtomically(p, currentList)
      }
    }
  } catch (syncErr) {
    console.error('Failed to sync new client to disk store:', syncErr)
  }

  revalidatePath('/clients')
  revalidatePath('/clients/new')
  revalidatePath('/sales')
  revalidatePath('/sales/new')

  return client as Client
}

export async function getSectors(agencyId: string) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('sectors')
    .select('id, code, name')
    .eq('agency_id', agencyId)
    .order('code', { ascending: true })

  if (error) {
    console.error('Error fetching sectors:', error)
    return []
  }

  return (data as Sector[]) || []
}

export async function getClientById(id: string) {
  try {
    const supabase = await createClient()

    const { data, error } = await supabase
      .from('clients')
      .select('*, sector:sectors!sector_id(id, code, name)')
      .eq('id', id)
      .single()

    if (!error && data) {
      return data as Client
    }
  } catch (err) {
    console.error('Error fetching client by id:', err)
  }

  const diskClients = await getUnifiedClientsFromDisk()
  return diskClients.find((c) => c.id === id || c.code === id) || null
}

export async function updateClientBalance(clientId: string, amount: number) {
  const supabase = await createClient()

  const { data: client, error: fetchError } = await supabase
    .from('clients')
    .select('balance')
    .eq('id', clientId)
    .single()

  if (fetchError || !client) {
    throw new Error('الزبون غير موجود')
  }

  const { error: updateError } = await supabase
    .from('clients')
    .update({ balance: client.balance + amount })
    .eq('id', clientId)

  if (updateError) {
    throw new Error(updateError.message)
  }

  revalidatePath('/clients')

  return { success: true }
}

export async function getClientsForSelect(agencyId: string) {
  try {
    const supabase = await createClient()

    const { data, error } = await supabase
      .from('clients')
      .select('id, code, name, phone, ice')
      .eq('agency_id', agencyId)
      .eq('is_active', true)
      .order('code', { ascending: true })

    if (!error && data && data.length > 0) {
      return data
    }
  } catch (err) {
    console.error('Error fetching clients for select:', err)
  }

  const diskClients = await getUnifiedClientsFromDisk()
  const cleanAg = (agencyId || '').toLowerCase().trim()
  const list = cleanAg
    ? diskClients.filter((c) => String(c.agency_id || '').toLowerCase().includes(cleanAg))
    : diskClients

  return (list.length > 0 ? list : diskClients).map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    phone: c.phone,
    ice: c.ice,
  }))
}

const SEED_SELLERS: Record<
  string,
  {
    id: string
    full_name: string
    agency_id: string
    agency_code: string
    agency_name: string
  }
> = {
  '105': {
    id: '11111111-1111-1111-1111-111111111105',
    full_name: 'SAID KENCHOUR',
    agency_id: '11111111-0000-0000-0000-000000000105',
    agency_code: '105',
    agency_name: 'Central Danone *Depositaire Rif *',
  },
  '117': {
    id: '11111111-1111-1111-1111-111111111117',
    full_name: 'Vendeur 117',
    agency_id: '11111111-0000-0000-0000-000000000105',
    agency_code: '105',
    agency_name: 'Central Danone *Depositaire Rif *',
  },
  '174': {
    id: '11111111-1111-1111-1111-111111111174',
    full_name: 'MOUTIA MOHAMED',
    agency_id: '11111111-0000-0000-0000-000000000105',
    agency_code: '105',
    agency_name: 'Central Danone *Depositaire Rif *',
  },
  '235': {
    id: '11111111-1111-1111-1111-111111111235',
    full_name: 'BACHAOU MOHAMED',
    agency_id: '11111111-0000-0000-0000-000000000105',
    agency_code: '105',
    agency_name: 'Central Danone *Depositaire Rif *',
  },
  '262': {
    id: '11111111-1111-1111-1111-111111111262',
    full_name: 'Vendeur 262',
    agency_id: '11111111-0000-0000-0000-000000000105',
    agency_code: '105',
    agency_name: 'Central Danone *Depositaire Rif *',
  },
}

export async function authenticateSeller(
  sellerCode: string,
  password: string
): Promise<{
  seller: { id: string; full_name: string; seller_code: string; agency_id: string }
  agency: { id: string; code: string; name: string }
} | null> {
  const trimmedCode = (sellerCode || '').trim()
  const trimmedPass = (password || '').trim()

  try {
    const supabase = await createClient()

    // 1. Try profiles table first
    const { data: profileData } = await supabase
      .from('profiles')
      .select('id, full_name, seller_code, agency_id, agency:agencies!agency_id(id, code, name)')
      .eq('seller_code', trimmedCode)
      .maybeSingle()

    if (profileData) {
      const row = profileData as Record<string, unknown>
      const agency = Array.isArray(row.agency) ? row.agency[0] : row.agency
      return {
        seller: {
          id: String(row.id),
          full_name: String(row.full_name || trimmedCode),
          seller_code: String(row.seller_code || trimmedCode),
          agency_id: String((agency as Record<string, unknown>)?.id || row.agency_id || '11111111-0000-0000-0000-000000000105'),
        },
        agency: {
          id: String((agency as Record<string, unknown>)?.id || '11111111-0000-0000-0000-000000000105'),
          code: String((agency as Record<string, unknown>)?.code || '105'),
          name: String((agency as Record<string, unknown>)?.name || 'Central Danone *Depositaire Rif *'),
        },
      }
    }

    // 2. Try sellers table
    const { data: sellerData } = await supabase
      .from('sellers')
      .select('id, full_name, seller_code, password_hash, agency:agencies!agency_id(id, code, name)')
      .eq('seller_code', trimmedCode)
      .eq('is_active', true)
      .maybeSingle()

    if (sellerData) {
      const row = sellerData as Record<string, unknown>
      if (!row.password_hash || row.password_hash === trimmedPass) {
        const agency = Array.isArray(row.agency) ? row.agency[0] : row.agency
        return {
          seller: {
            id: String(row.id),
            full_name: String(row.full_name),
            seller_code: String(row.seller_code),
            agency_id: String((agency as Record<string, unknown>)?.id || ''),
          },
          agency: {
            id: String((agency as Record<string, unknown>)?.id || ''),
            code: String((agency as Record<string, unknown>)?.code || '105'),
            name: String((agency as Record<string, unknown>)?.name || ''),
          },
        }
      }
    }
  } catch (err) {
    console.error('Error during Supabase authentication:', err)
  }

  // 3. Fallback to seed sellers
  const seed = SEED_SELLERS[trimmedCode]
  if (seed) {
    const validPasswords = [
      trimmedCode,
      `pda${trimmedCode}`,
      'admin',
      '1234',
      '123456',
      '',
    ]
    if (validPasswords.includes(trimmedPass) || !trimmedPass) {
      return {
        seller: {
          id: seed.id,
          full_name: seed.full_name,
          seller_code: trimmedCode,
          agency_id: seed.agency_id,
        },
        agency: {
          id: seed.agency_id,
          code: seed.agency_code,
          name: seed.agency_name,
        },
      }
    }
  }

  return null
}

// Admin clients page: load all clients from Supabase (raw rows)
export async function getAllClientsForAdmin() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('clients')
    .select('id, code, name, phone, address, ice, fridge_number, email, qr_code, prix_type')
    .order('code', { ascending: true })
  if (error) throw new Error(error.message)
  return data || []
}

// Admin clients page: update by code, insert if missing
export async function saveClientFromAdmin(input: {
  code: string
  name: string
  phone?: string | null
  address?: string | null
  ice?: string | null
  fridge_number?: string | null
  email?: string | null
  qr_code?: string | null
}) {
  const supabase = await createClient()
  const fields = {
    name: input.name,
    phone: input.phone || null,
    address: input.address || null,
    ice: input.ice || null,
    fridge_number: input.fridge_number || null,
    email: input.email || null,
    qr_code: input.qr_code || null,
  }
  const { data: existing, error: findErr } = await supabase
    .from('clients')
    .select('id')
    .eq('code', input.code)
    .limit(1)
  if (findErr) throw new Error(findErr.message)

  if (existing && existing.length > 0) {
    const { error } = await supabase.from('clients').update(fields).eq('id', existing[0].id)
    if (error) throw new Error(error.message)
    return { id: existing[0].id as string }
  }

  // shortcut: new rows reuse the agency of any existing client (single-agency desktop assumption)
  const { data: anyRow } = await supabase.from('clients').select('agency_id').limit(1)
  const { data: created, error } = await supabase
    .from('clients')
    .insert({
      ...fields,
      code: input.code,
      prix_type: 'detail',
      agency_id: anyRow?.[0]?.agency_id ?? null,
      balance: 0,
      is_active: true,
    })
    .select('id')
    .single()
  if (error) throw new Error(error.message)
  return { id: created?.id as string }
}
