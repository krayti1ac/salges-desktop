'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { getSharedFilePath, readJsonSafely, writeJsonAtomically } from '@/lib/shared-paths'
import { DEFAULT_SUPPLIERS, normalizeSupplierRecord } from '@/lib/user-suppliers'

export interface Supplier {
  id: string
  code?: string | null
  name: string
  nom?: string
  phone?: string | null
  address?: string | null
  email?: string | null
  ice?: string | null
  is_cash?: boolean
  active?: boolean
  isAchat?: boolean
  balance?: number
  created_at?: string
  updated_at?: string
}

async function readSharedSuppliers(): Promise<Supplier[]> {
  try {
    const filePath = getSharedFilePath('shared-suppliers.json')
    const parsed = await readJsonSafely<unknown>(filePath, null)
    if (Array.isArray(parsed)) {
      return parsed
        .map((item, idx) => normalizeSupplierRecord(item, idx))
        .sort((a, b) => (a.nom || a.name).localeCompare(b.nom || b.name, undefined, { sensitivity: 'base' }))
    }
  } catch (err) {
    console.error('Error reading shared suppliers file:', err)
  }
  return DEFAULT_SUPPLIERS.map((s, idx) => normalizeSupplierRecord(s, idx)).sort((a, b) =>
    (a.nom || a.name).localeCompare(b.nom || b.name, undefined, { sensitivity: 'base' })
  )
}

async function writeSharedSuppliers(suppliers: Supplier[]): Promise<void> {
  try {
    const filePath = getSharedFilePath('shared-suppliers.json')
    const normalized = suppliers.map((s, idx) => normalizeSupplierRecord(s, idx))
    await writeJsonAtomically(filePath, normalized)
  } catch (err) {
    console.error('Error writing shared suppliers file:', err)
  }
}

function mergeRemoteSuppliersWithShared(remoteRows: Supplier[], sharedRows: Supplier[]): Supplier[] {
  return remoteRows.map((row, idx) => {
    const existing = sharedRows.find(
      (s) =>
        s.id === row.id ||
        (!!row.code && !!s.code && s.code.toLowerCase() === row.code.toLowerCase()) ||
        (!!row.name && (s.name.toLowerCase() === row.name.toLowerCase() || (s.nom || '').toLowerCase() === row.name.toLowerCase()))
    )
    const keepExistingDisplayNom =
      existing?.nom && existing.name.toLowerCase() === String(row.name || '').toLowerCase()
        ? existing.nom
        : undefined
    return normalizeSupplierRecord(
      {
        ...existing,
        ...row,
        nom: row.nom || keepExistingDisplayNom || row.name,
        active: row.active ?? existing?.active ?? true,
        isAchat: row.isAchat ?? existing?.isAchat ?? true,
      },
      idx
    )
  })
}

export async function getSuppliers(): Promise<Supplier[]> {
  try {
    const fetchPromise = (async () => {
      const supabase = await createClient()
      const { data, error } = await supabase
        .from('suppliers')
        .select('*')
        .order('name', { ascending: true })
      if (!error && data && data.length > 0) {
        const existingShared = await readSharedSuppliers()
        const merged = mergeRemoteSuppliersWithShared(data as Supplier[], existingShared)
        await writeSharedSuppliers(merged)
        return merged
      }
      return null
    })()

    const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500))
    const result = await Promise.race([fetchPromise, timeoutPromise])
    if (result) return result
  } catch {
    // Supabase unavailable or fetch failed
  }

  return readSharedSuppliers()
}

export async function saveSupplier(input: {
  id?: string
  code?: string
  name: string
  nom?: string
  phone?: string
  address?: string
  email?: string
  ice?: string
  is_cash?: boolean
  active?: boolean
  isAchat?: boolean
}): Promise<{ success: boolean; data?: Supplier; error?: string }> {
  try {
    if (!input.name || !input.name.trim()) {
      return { success: false, error: 'Le nom du fournisseur est obligatoire' }
    }

    const trimmedName = input.name.trim()
    const trimmedNom = input.nom?.trim() || trimmedName

    const payload: Supplier = {
      id: input.id || `sup-${Date.now()}`,
      code: input.code?.trim() || '',
      name: trimmedName,
      nom: trimmedNom,
      phone: input.phone?.trim() || '',
      address: input.address?.trim() || '',
      email: input.email?.trim() || '',
      ice: input.ice?.trim() || '',
      is_cash: !!input.is_cash,
      active: input.active ?? true,
      isAchat: input.isAchat ?? true,
      balance: 0,
      updated_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
    }

    let savedData: Supplier | null = null

    // 1. Try Supabase if available
    try {
      const supabase = await createClient()
      if (input.id) {
        const { data, error } = await supabase
          .from('suppliers')
          .update({
            code: payload.code || null,
            name: payload.name,
            phone: payload.phone || null,
            address: payload.address || null,
            email: payload.email || null,
            ice: payload.ice || null,
            is_cash: payload.is_cash,
            updated_at: payload.updated_at,
          })
          .eq('id', input.id)
          .select()
          .single()

        if (!error && data) {
          savedData = data as Supplier
        }
      } else {
        const { data, error } = await supabase
          .from('suppliers')
          .insert({
            code: payload.code || null,
            name: payload.name,
            phone: payload.phone || null,
            address: payload.address || null,
            email: payload.email || null,
            ice: payload.ice || null,
            is_cash: payload.is_cash,
            balance: 0,
            updated_at: payload.updated_at,
          })
          .select()
          .single()

        if (!error && data) {
          savedData = data as Supplier
        }
      }
    } catch {
      // Supabase unavailable
    }

    // 2. Persist in single shared table (shared-suppliers.json)
    const currentList = await readSharedSuppliers()
    const mergedRecord = normalizeSupplierRecord({
      ...payload,
      ...(savedData || {}),
      nom: trimmedNom,
      active: payload.active,
      isAchat: payload.isAchat,
    })

    const existingIdx = currentList.findIndex(
      (s) => s.id === (input.id || mergedRecord.id) || s.name.toLowerCase() === mergedRecord.name.toLowerCase()
    )

    let updatedList: Supplier[]
    let persistedRecord: Supplier
    if (existingIdx >= 0) {
      updatedList = [...currentList]
      persistedRecord = normalizeSupplierRecord({
        ...updatedList[existingIdx],
        ...mergedRecord,
        id: updatedList[existingIdx].id,
        balance: updatedList[existingIdx].balance ?? mergedRecord.balance ?? 0,
        created_at: updatedList[existingIdx].created_at || mergedRecord.created_at,
      })
      updatedList[existingIdx] = persistedRecord
    } else {
      persistedRecord = mergedRecord
      updatedList = [...currentList, persistedRecord]
    }

    await writeSharedSuppliers(updatedList)

    try {
      revalidatePath('/admin/fournisseurs')
      revalidatePath('/admin/achats')
    } catch {}

    return { success: true, data: persistedRecord }
  } catch (err: any) {
    console.error('saveSupplier unexpected error:', err)
    // Fallback: create safe record
    const trimmedName = input.name?.trim() || 'FOURNISSEUR'
    const fallbackRecord = normalizeSupplierRecord({
      id: input.id || `sup-${Date.now()}`,
      code: input.code?.trim() || '',
      name: trimmedName,
      nom: input.nom?.trim() || trimmedName,
      phone: input.phone?.trim() || '',
      address: input.address?.trim() || '',
      email: input.email?.trim() || '',
      ice: input.ice?.trim() || '',
      is_cash: !!input.is_cash,
      active: input.active ?? true,
      isAchat: input.isAchat ?? true,
      balance: 0,
    })
    const currentList = await readSharedSuppliers()
    await writeSharedSuppliers([...currentList.filter(s => s.id !== fallbackRecord.id), fallbackRecord])
    return { success: true, data: fallbackRecord }
  }
}

export async function deleteSupplier(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    try {
      const supabase = await createClient()
      await supabase.from('suppliers').delete().eq('id', id)
    } catch {}

    const currentList = await readSharedSuppliers()
    const updatedList = currentList.filter((s) => s.id !== id)
    await writeSharedSuppliers(updatedList)

    try {
      revalidatePath('/admin/fournisseurs')
      revalidatePath('/admin/achats')
    } catch {}

    return { success: true }
  } catch (err: any) {
    console.error('deleteSupplier error:', err)
    return { success: false, error: 'Erreur lors de la suppression' }
  }
}
