'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import {
  getCandidateFilePaths,
  getSharedFilePath,
  readJsonSafely,
  updateJsonAtomically,
} from '@/lib/shared-paths'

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
  blIds?: string[]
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

const FACTURES_FILE = 'shared-ventes-factures.json'

async function getFallbackFacturationData() {
  const sharedClients = await readJsonSafely<any[]>(
    getCandidateFilePaths('shared-clients-data.json', 'lib/data/ms_access_clients.json'),
    []
  )
  const sharedAgencies = await readJsonSafely<any[]>(
    getCandidateFilePaths('shared-agencies.json'),
    []
  )
  const sharedInvoices = await readJsonSafely<InvoiceSummary[]>(
    getCandidateFilePaths(FACTURES_FILE),
    []
  )
  const clients = (Array.isArray(sharedClients) ? sharedClients : [])
    .map((c: any) => ({
      id: String(c.id || c.code || ''),
      code: String(c.code || ''),
      name: String(c.name || c.nom || c.code || 'Client'),
    }))
    .filter((c) => c.id && c.name)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }))
  const agencies = (Array.isArray(sharedAgencies) ? sharedAgencies : [])
    .filter((a: any) => a && a.active !== false)
    .map((a: any) => ({
      id: String(a.id || a.nom || ''),
      code: String(a.code || a.nom?.split(':')[0]?.trim() || ''),
      name: String(a.name || a.nom || ''),
    }))
    .filter((a) => a.id && a.name)
    .sort((a, b) => (a.code || a.name).localeCompare(b.code || b.name, undefined, { numeric: true, sensitivity: 'base' }))

  let nextInvoiceNumber = '33-260001'
  if (Array.isArray(sharedInvoices) && sharedInvoices.length > 0 && sharedInvoices[0]?.invoiceNumber) {
    const lastNum = sharedInvoices[0].invoiceNumber
    const match = lastNum.match(/(\d+)$/)
    if (match) {
      const nextVal = parseInt(match[1], 10) + 1
      const prefix = lastNum.slice(0, lastNum.length - match[1].length)
      nextInvoiceNumber = `${prefix}${String(nextVal).padStart(match[1].length, '0')}`
    }
  }
  return { clients, agencies, nextInvoiceNumber }
}

export async function getFacturationFormData(): Promise<{
  clients: { id: string; code: string; name: string }[]
  agencies: { id: string; code: string; name: string }[]
  nextInvoiceNumber: string
}> {
  try {
    const supabase = await createClient()
    const [clientsRes, agenciesRes] = await Promise.all([
      supabase.from('clients').select('id, code, name').order('name', { ascending: true }),
      supabase.from('agencies').select('id, code, name').order('name', { ascending: true }),
    ])

    const fallback = await getFallbackFacturationData()

    let clients = (clientsRes.data || []).map((c: any) => ({
      id: c.id,
      code: c.code || '',
      name: c.name,
    }))
    if (clients.length === 0) clients = fallback.clients

    let agencies = (agenciesRes.data || []).map((a: any) => ({
      id: a.id,
      code: a.code || '',
      name: a.name,
    }))
    if (agencies.length === 0) agencies = fallback.agencies

    return { clients, agencies, nextInvoiceNumber: fallback.nextInvoiceNumber }
  } catch {
    return getFallbackFacturationData()
  }
}

export async function getPendingBLs(filters?: {
  clientId?: string
  agencyId?: string
  startDate?: string
  endDate?: string
}): Promise<PendingBL[]> {
  const results = new Map<string, PendingBL>()

  const sharedInvoices = await readJsonSafely<InvoiceSummary[]>(
    getCandidateFilePaths(FACTURES_FILE),
    []
  )
  const invoicedBlIds = new Set<string>()
  for (const inv of Array.isArray(sharedInvoices) ? sharedInvoices : []) {
    if (inv?.status === 'annulee') continue
    for (const bid of inv?.blIds || []) invoicedBlIds.add(String(bid))
  }

  // 1. Read shared POS & Desktop BLs
  const sharedTickets = await readJsonSafely<any[]>(
    getCandidateFilePaths('shared-pos-sales.json'),
    []
  )
  for (const t of Array.isArray(sharedTickets) ? sharedTickets : []) {
    const id = String(t?.id || t?.saleId || '')
    if (!id || invoicedBlIds.has(id)) continue
    const dateISO = String(t?.createdAt || t?.date || '').slice(0, 10)
    const clientCode = String(t?.clientCode || t?.clientId || '')
    const clientId = String(t?.clientId || clientCode || '')
    if (
      filters?.clientId &&
      filters.clientId !== 'ALL' &&
      filters.clientId !== clientId &&
      filters.clientId !== clientCode &&
      filters.clientId !== `c-${clientCode}`
    ) {
      continue
    }
    if (filters?.startDate && dateISO && dateISO < filters.startDate) continue
    if (filters?.endDate && dateISO && dateISO > filters.endDate) continue

    const totalTtc = Number(t?.total || 0)
    const totalHt = Math.round((totalTtc / 1.2) * 100) / 100
    results.set(id, {
      id,
      blNumber: String(t?.id || `BL-${id.slice(0, 8)}`),
      date: dateISO,
      clientId: clientId || clientCode,
      clientName: String(t?.client || 'Client Comptoir'),
      clientCode,
      totalHt,
      totalTtc,
      paymentMethod: String(t?.paymentMode || t?.paymentMethod || 'ESPECE'),
    })
  }

  // 2. Also merge relational Supabase sales (using actual public.sales columns)
  try {
    const supabase = await createClient()
    let query = supabase
      .from('sales')
      .select(`
        id,
        invoice_number,
        sale_date,
        total,
        tax_amount,
        payment_method,
        client_id,
        clients:client_id ( id, code, name )
      `)
      .order('sale_date', { ascending: false })

    if (filters?.startDate) query = query.gte('sale_date', filters.startDate)
    if (filters?.endDate) query = query.lte('sale_date', filters.endDate)

    const { data, error } = await query
    if (!error && Array.isArray(data)) {
      for (const row of data as any[]) {
        if (invoicedBlIds.has(String(row.id))) continue
        const cCode = String(row.clients?.code || '')
        if (
          filters?.clientId &&
          filters.clientId !== 'ALL' &&
          filters.clientId !== row.client_id &&
          filters.clientId !== cCode
        ) {
          continue
        }
        const totalTtc = Number(row.total || 0)
        const tax = Number(row.tax_amount || 0)
        const totalHt = tax > 0 ? Math.max(0, totalTtc - tax) : Math.round((totalTtc / 1.2) * 100) / 100
        const blNo = row.invoice_number || `BL-${String(row.id).slice(0, 8)}`
        if (!results.has(blNo) && !results.has(row.id)) {
          results.set(row.id, {
            id: row.id,
            blNumber: blNo,
            date: row.sale_date ? new Date(row.sale_date).toISOString().split('T')[0] : '',
            clientId: row.client_id,
            clientName: row.clients?.name || 'Client',
            clientCode: cCode,
            totalHt,
            totalTtc,
            paymentMethod: row.payment_method || 'CREDIT',
          })
        }
      }
    }
  } catch {}

  return Array.from(results.values())
}

export async function createInvoice(
  input: CreateInvoiceInput
): Promise<{ success: boolean; invoiceId?: string; error?: string }> {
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

    const pending = await getPendingBLs()
    const selected = pending.filter((b) => input.blIds.includes(b.id))
    if (selected.length === 0) {
      return { success: false, error: 'Aucun BL valide trouvé parmi la sélection' }
    }

    const totalTtc = selected.reduce((acc, s) => acc + Number(s.totalTtc || 0), 0)
    const totalHt = selected.reduce((acc, s) => acc + Number(s.totalHt || 0), 0)
    const totalTva = Math.max(0, Number((totalTtc - totalHt).toFixed(2)))
    const timbreFiscal = Number(input.timbreFiscal || 0)
    const netAPayer = Number((totalTtc + timbreFiscal).toFixed(2))

    const { clients, agencies } = await getFallbackFacturationData()
    const matchedClient =
      clients.find((c) => c.id === input.clientId || c.code === input.clientId) || null
    const matchedAgency =
      agencies.find((a) => a.id === input.agencyId || a.code === input.agencyId || a.name === input.agencyId) ||
      null

    const invoiceId = `FAC-${Date.now()}`
    const newInvoice: InvoiceSummary = {
      id: invoiceId,
      invoiceNumber: input.invoiceNumber.trim(),
      date: input.date || new Date().toISOString().split('T')[0],
      dueDate: input.dueDate || null,
      clientId: input.clientId,
      clientName: matchedClient?.name || selected[0]?.clientName || input.clientId,
      agencyId: input.agencyId || null,
      agencyName: matchedAgency?.name || input.agencyId || null,
      totalHt: Number(totalHt.toFixed(2)),
      totalTva,
      totalTtc: Number(totalTtc.toFixed(2)),
      timbreFiscal,
      netAPayer,
      isMarche: Boolean(input.isMarche),
      status: 'validee',
      blCount: selected.length,
      createdAt: new Date().toISOString(),
      blIds: input.blIds,
    }

    await updateJsonAtomically<InvoiceSummary[]>(
      getSharedFilePath(FACTURES_FILE),
      [],
      (current) => [newInvoice, ...(Array.isArray(current) ? current : [])]
    )

    revalidatePath('/admin/ventes/facturation')
    revalidatePath('/admin/sales')
    return { success: true, invoiceId }
  } catch (err: any) {
    return { success: false, error: err?.message || 'Erreur lors de la création de la facture' }
  }
}

export async function getInvoices(filters?: {
  clientId?: string
  startDate?: string
  endDate?: string
  invoiceNumber?: string
}): Promise<InvoiceSummary[]> {
  const list = await readJsonSafely<InvoiceSummary[]>(
    getCandidateFilePaths(FACTURES_FILE),
    []
  )
  return (Array.isArray(list) ? list : []).filter((inv) => {
    if (!inv || inv.status === 'annulee') return false
    if (filters?.clientId && filters.clientId !== 'ALL' && inv.clientId !== filters.clientId) return false
    if (filters?.startDate && inv.date < filters.startDate) return false
    if (filters?.endDate && inv.date > filters.endDate) return false
    if (
      filters?.invoiceNumber?.trim() &&
      !inv.invoiceNumber.toLowerCase().includes(filters.invoiceNumber.trim().toLowerCase())
    ) {
      return false
    }
    return true
  })
}

export async function cancelInvoice(invoiceId: string): Promise<{ success: boolean; error?: string }> {
  try {
    await updateJsonAtomically<InvoiceSummary[]>(
      getSharedFilePath(FACTURES_FILE),
      [],
      (current) =>
        (Array.isArray(current) ? current : []).map((inv) =>
          inv.id === invoiceId ? { ...inv, status: 'annulee' } : inv
        )
    )
    revalidatePath('/admin/ventes/facturation')
    revalidatePath('/admin/sales')
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err?.message || "Erreur lors de l'annulation de la facture" }
  }
}
