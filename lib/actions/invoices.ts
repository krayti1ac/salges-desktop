'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { getCandidateFilePaths, readJsonSafely } from '@/lib/shared-paths'

export interface PendingBL {
  id: string
  blNumber: string
  date: string
  clientId: string
  clientName: string
  clientCode: string
  totalHt: number
  totalTtc: number
  paymentMethod: string
}

export interface InvoiceSummary {
  id: string
  invoiceNumber: string
  date: string
  dueDate?: string | null
  clientId: string
  clientName: string
  agencyId?: string | null
  agencyName?: string | null
  totalHt: number
  totalTva: number
  totalTtc: number
  timbreFiscal: number
  netAPayer: number
  isMarche: boolean
  status: string
  blCount: number
  createdAt: string
}

export interface CreateInvoiceInput {
  invoiceNumber: string
  date: string
  dueDate?: string | null
  clientId: string
  agencyId?: string | null
  blIds: string[]
  isMarche?: boolean
  timbreFiscal?: number
  notes?: string
}

async function getFallbackFacturationData() {
  let sharedClients: any[] = []
  for (const p of getCandidateFilePaths('shared-clients-data.json')) {
    const raw = await readJsonSafely<any>(p, null)
    if (Array.isArray(raw) && raw.length > 0) { sharedClients = raw; break }
  }
  let sharedAgencies: any[] = []
  for (const p of getCandidateFilePaths('shared-agencies.json')) {
    const raw = await readJsonSafely<any>(p, null)
    if (Array.isArray(raw) && raw.length > 0) { sharedAgencies = raw; break }
  }
  const clients = sharedClients
    .map((c: any) => ({
      id: String(c.id || c.code || ''),
      code: String(c.code || ''),
      name: String(c.name || c.nom || c.code || 'Client'),
    }))
    .filter((c) => c.id && c.name)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
  const agencies = sharedAgencies
    .filter((a: any) => a && a.active !== false)
    .map((a: any) => ({
      id: String(a.id || a.nom || ''),
      code: String(a.code || a.nom?.split(':')[0]?.trim() || ''),
      name: String(a.name || a.nom || ''),
    }))
    .filter((a) => a.id && a.name)
    .sort((a, b) => (a.code || a.name).localeCompare(b.code || b.name, undefined, { numeric: true, sensitivity: 'base' }))
  return { clients, agencies, nextInvoiceNumber: '33-260001' }
}

export async function getFacturationFormData(): Promise<{
  clients: { id: string; code: string; name: string }[]
  agencies: { id: string; code: string; name: string }[]
  nextInvoiceNumber: string
}> {
  try {
    const supabase = await createClient()

    const [clientsRes, agenciesRes, lastInvRes] = await Promise.all([
      supabase.from('clients').select('id, code, name').order('name', { ascending: true }),
      supabase.from('agencies').select('id, code, name').order('name', { ascending: true }),
      supabase.from('invoices').select('invoice_number').order('created_at', { ascending: false }).limit(1),
    ])

    let clients = (clientsRes.data || []).map((c: any) => ({
      id: c.id,
      code: c.code || '',
      name: c.name,
    })).sort((a: any, b: any) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))

    let agencies = (agenciesRes.data || []).map((a: any) => ({
      id: a.id,
      code: a.code || '',
      name: a.name,
    })).sort((a: any, b: any) => (a.code || a.name).localeCompare(b.code || b.name, undefined, { numeric: true, sensitivity: 'base' }))

    if (clients.length === 0 || agencies.length === 0) {
      const fallback = await getFallbackFacturationData()
      if (clients.length === 0) clients = fallback.clients
      if (agencies.length === 0) agencies = fallback.agencies
    }

    let nextInvoiceNumber = '33-260001'
    if (lastInvRes.data && lastInvRes.data.length > 0) {
      const lastNum = lastInvRes.data[0].invoice_number
      const match = lastNum.match(/(\d+)$/)
      if (match) {
        const nextVal = parseInt(match[1], 10) + 1
        const prefix = lastNum.slice(0, lastNum.length - match[1].length)
        nextInvoiceNumber = `${prefix}${nextVal}`
      } else {
        nextInvoiceNumber = `FACT-${Date.now().toString().slice(-6)}`
      }
    }

    return { clients, agencies, nextInvoiceNumber }
  } catch (err) {
    console.error('getFacturationFormData error:', err)
    return getFallbackFacturationData()
  }
}

export async function getPendingBLs(filters?: {
  clientId?: string
  agencyId?: string
  startDate?: string
  endDate?: string
}): Promise<PendingBL[]> {
  try {
    const supabase = await createClient()

    let query = supabase
      .from('sales')
      .select(`
        id,
        bl_number,
        sale_date,
        total,
        total_ht,
        total_tva,
        payment_method,
        client_id,
        clients:client_id ( id, code, name )
      `)
      .or('is_invoiced.is.null,is_invoiced.eq.false')
      .order('sale_date', { ascending: false })

    if (filters?.clientId && filters.clientId !== 'ALL') {
      query = query.eq('client_id', filters.clientId)
    }
    if (filters?.startDate) {
      query = query.gte('sale_date', filters.startDate)
    }
    if (filters?.endDate) {
      query = query.lte('sale_date', filters.endDate)
    }

    const { data, error } = await query

    if (error) {
      console.error('getPendingBLs error:', error)
      return []
    }

    return (data || []).map((row: any) => {
      const totalTtc = Number(row.total || 0)
      const totalHt = row.total_ht ? Number(row.total_ht) : Math.round((totalTtc / 1.2) * 100) / 100
      return {
        id: row.id,
        blNumber: row.bl_number || `BL-${row.id.slice(0, 8)}`,
        date: row.sale_date ? new Date(row.sale_date).toISOString().split('T')[0] : '',
        clientId: row.client_id,
        clientName: row.clients?.name || 'Client Inconnu',
        clientCode: row.clients?.code || '',
        totalHt: totalHt,
        totalTtc: totalTtc,
        paymentMethod: row.payment_method || 'credit',
      }
    })
  } catch (err) {
    console.error('getPendingBLs error:', err)
    return []
  }
}

export async function createInvoice(input: CreateInvoiceInput): Promise<{ success: boolean; invoiceId?: string; error?: string }> {
  try {
    if (!input.invoiceNumber?.trim()) {
      return { success: false, error: 'Numéro de facture obligatoire' }
    }
    if (!input.clientId) {
      return { success: false, error: 'Veuillez sélectionner un client' }
    }
    if (!input.blIds || input.blIds.length === 0) {
      return { success: false, error: 'Veuillez sélectionner au moins un Bon de Livraison (BL) à facturer' }
    }

    const supabase = await createClient()

    // 1. Récupération des BLs sélectionnés pour sommer les montants réels
    const { data: salesToInvoice, error: salesErr } = await supabase
      .from('sales')
      .select('id, total, total_ht, total_tva')
      .in('id', input.blIds)

    if (salesErr || !salesToInvoice || salesToInvoice.length === 0) {
      return { success: false, error: 'Erreur lors de la récupération des BLs sélectionnés' }
    }

    const totalTtc = salesToInvoice.reduce((acc, s) => acc + Number(s.total || 0), 0)
    const totalHt = salesToInvoice.reduce((acc, s) => {
      const ht = s.total_ht ? Number(s.total_ht) : (Number(s.total || 0) / 1.2)
      return acc + ht
    }, 0)
    const totalTva = Math.max(0, totalTtc - totalHt)
    const timbreFiscal = Number(input.timbreFiscal || 0)
    const netAPayer = totalTtc + timbreFiscal

    // 2. Création de la facture
    const { data: inv, error: invErr } = await supabase
      .from('invoices')
      .insert({
        invoice_number: input.invoiceNumber.trim(),
        date: input.date || new Date().toISOString().split('T')[0],
        due_date: input.dueDate || null,
        client_id: input.clientId,
        agency_id: input.agencyId || null,
        total_ht: Math.round(totalHt * 100) / 100,
        total_tva: Math.round(totalTva * 100) / 100,
        total_ttc: Math.round(totalTtc * 100) / 100,
        timbre_fiscal: timbreFiscal,
        net_a_payer: Math.round(netAPayer * 100) / 100,
        is_marche: !!input.isMarche,
        status: 'validee',
        notes: input.notes?.trim() || null,
      })
      .select('id')
      .single()

    if (invErr || !inv) {
      console.error('Error creating invoice:', invErr)
      return { success: false, error: invErr?.message || 'Erreur lors de la création de la facture' }
    }

    const invoiceId = inv.id

    // 3. Liaison des BLs à cette facture (Marquage comme facturé)
    const { error: linkErr } = await supabase
      .from('sales')
      .update({
        invoice_id: invoiceId,
        is_invoiced: true,
      })
      .in('id', input.blIds)

    if (linkErr) {
      console.error('Error linking sales to invoice:', linkErr)
      await supabase.from('invoices').delete().eq('id', invoiceId)
      return { success: false, error: 'Erreur lors de la liaison des BLs' }
    }

    revalidatePath('/admin/ventes/facturation')
    revalidatePath('/admin/sales')

    return { success: true, invoiceId }
  } catch (err) {
    console.error('createInvoice error:', err)
    return { success: false, error: 'Une erreur inattendue est survenue lors de la facturation' }
  }
}

export async function getInvoices(filters?: {
  clientId?: string
  startDate?: string
  endDate?: string
  invoiceNumber?: string
}): Promise<InvoiceSummary[]> {
  try {
    const supabase = await createClient()

    let query = supabase
      .from('invoices')
      .select(`
        id,
        invoice_number,
        date,
        due_date,
        client_id,
        agency_id,
        total_ht,
        total_tva,
        total_ttc,
        timbre_fiscal,
        net_a_payer,
        is_marche,
        status,
        created_at,
        clients:client_id ( name ),
        agencies:agency_id ( name ),
        sales ( count )
      `)
      .order('date', { ascending: false })

    if (filters?.clientId && filters.clientId !== 'ALL') {
      query = query.eq('client_id', filters.clientId)
    }
    if (filters?.startDate) {
      query = query.gte('date', filters.startDate)
    }
    if (filters?.endDate) {
      query = query.lte('date', filters.endDate)
    }
    if (filters?.invoiceNumber?.trim()) {
      query = query.ilike('invoice_number', `%${filters.invoiceNumber.trim()}%`)
    }

    const { data, error } = await query

    if (error) {
      console.error('getInvoices error:', error)
      return []
    }

    return (data || []).map((row: any) => ({
      id: row.id,
      invoiceNumber: row.invoice_number,
      date: row.date,
      dueDate: row.due_date,
      clientId: row.client_id,
      clientName: row.clients?.name || 'Client inconnu',
      agencyId: row.agency_id,
      agencyName: row.agencies?.name || null,
      totalHt: Number(row.total_ht || 0),
      totalTva: Number(row.total_tva || 0),
      totalTtc: Number(row.total_ttc || 0),
      timbreFiscal: Number(row.timbre_fiscal || 0),
      netAPayer: Number(row.net_a_payer || 0),
      isMarche: !!row.is_marche,
      status: row.status || 'validee',
      blCount: row.sales?.[0]?.count || 0,
      createdAt: row.created_at,
    }))
  } catch (err) {
    console.error('getInvoices error:', err)
    return []
  }
}

export async function cancelInvoice(invoiceId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient()

    // 1. Libération des BLs liés
    await supabase
      .from('sales')
      .update({
        invoice_id: null,
        is_invoiced: false,
      })
      .eq('invoice_id', invoiceId)

    // 2. Suppression de la facture
    const { error: delErr } = await supabase.from('invoices').delete().eq('id', invoiceId)
    if (delErr) {
      return { success: false, error: delErr.message }
    }

    revalidatePath('/admin/ventes/facturation')
    revalidatePath('/admin/sales')

    return { success: true }
  } catch (err) {
    console.error('cancelInvoice error:', err)
    return { success: false, error: 'Erreur lors de l\'annulation de la facture' }
  }
}
