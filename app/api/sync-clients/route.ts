import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import {
  getCandidateFilePaths,
  getSharedFilePath,
  readJsonSafely,
  updateJsonAtomically,
} from '@/lib/shared-paths'
import { normalizeCanonicalClientRecord } from '@/lib/canonical-client-normalizer'

type RawClientRecord = Record<string, unknown>

function getClientFilePaths() {
  return getCandidateFilePaths('shared-clients-data.json', 'lib/data/ms_access_clients.json')
}

function mergeClientDynamicOps(
  incoming: RawClientRecord,
  existing?: RawClientRecord
): RawClientRecord {
  if (!existing) return normalizeCanonicalClientRecord(incoming)
  const inTs = incoming.updated_at ? Date.parse(String(incoming.updated_at)) : 0
  const exTs = existing.updated_at ? Date.parse(String(existing.updated_at)) : 0
  if (Number.isFinite(exTs) && exTs > (Number.isFinite(inTs) ? inTs : 0)) {
    return normalizeCanonicalClientRecord({
      ...incoming,
      solde: existing.solde ?? incoming.solde,
      soldeActuel: existing.soldeActuel ?? incoming.soldeActuel,
      balance: existing.balance ?? incoming.balance,
      soldeCasiers: existing.soldeCasiers ?? incoming.soldeCasiers,
      casiers_balance: existing.casiers_balance ?? incoming.casiers_balance,
      last_visit_at: existing.last_visit_at ?? incoming.last_visit_at,
      last_visit_outcome: existing.last_visit_outcome ?? incoming.last_visit_outcome,
      dernierVisite: existing.dernierVisite ?? incoming.dernierVisite,
      latitude: existing.latitude ?? incoming.latitude,
      longitude: existing.longitude ?? incoming.longitude,
      statutMagasin: existing.statutMagasin ?? incoming.statutMagasin,
      shop_status: existing.shop_status ?? incoming.shop_status,
      updated_at: existing.updated_at,
    })
  }
  return normalizeCanonicalClientRecord({
    ...incoming,
    soldeCasiers: incoming.soldeCasiers ?? existing.soldeCasiers ?? 0,
    casiers_balance: incoming.casiers_balance ?? existing.casiers_balance ?? 0,
  })
}

export async function GET() {
  try {
    const paths = getClientFilePaths()
    const rawClients = await readJsonSafely<RawClientRecord[]>(paths, [])
    const clients = Array.isArray(rawClients)
      ? rawClients.map((c) => normalizeCanonicalClientRecord(c))
      : []

    return NextResponse.json({
      success: true,
      clients,
      count: clients.length,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to get clients'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      clients?: RawClientRecord[]
      newClient?: RawClientRecord
      deletedId?: string | number
    }
    const { clients, newClient, deletedId } = body

    const seedPaths = getClientFilePaths()
    const primaryPath = getSharedFilePath('shared-clients-data.json')

    if (!Array.isArray(clients) && !(newClient && newClient.id)) {
      return NextResponse.json({ error: 'No clients or newClient provided' }, { status: 400 })
    }

    const updated = await updateJsonAtomically<RawClientRecord[]>(primaryPath, [], async (current) => {
      const existingList =
        Array.isArray(current) && current.length > 0
          ? current
          : await readJsonSafely<RawClientRecord[]>(seedPaths, [])

      if (newClient && newClient.id) {
        const idx = existingList.findIndex((c) => String(c.id) === String(newClient.id))
        if (idx >= 0) {
          const next = [...existingList]
          next[idx] = mergeClientDynamicOps(newClient, existingList[idx])
          return next
        }
        return [normalizeCanonicalClientRecord(newClient), ...existingList]
      }

      const existingById = new Map<string, RawClientRecord>()
      for (const ex of existingList) {
        if (ex?.id !== undefined) existingById.set(String(ex.id), ex)
      }

      const incomingById = new Set<string>()
      const mergedIncoming = (clients ?? []).map((inc) => {
        const idKey = String(inc?.id ?? '')
        if (idKey) incomingById.add(idKey)
        return mergeClientDynamicOps(inc, existingById.get(idKey))
      })

      // Preserve clients on the server that are not in the incoming push (unless explicitly deleted).
      // This prevents POS-created clients (c- prefixed) from being wiped by a Desktop full sync.
      const preservedFromServer = existingList.filter((ex) => {
        const idKey = String(ex?.id ?? '')
        if (!idKey) return false
        if (deletedId && String(deletedId) === idKey) return false
        return !incomingById.has(idKey)
      })

      return [...preservedFromServer, ...mergedIncoming]
    })

    // Mirror newly created or small updated client batches (using merged canonical record) to Supabase
    if (!process.env.NODE_TEST_CONTEXT && process.env.NEXT_PUBLIC_SUPABASE_URL) {
      const targetIds = new Set<string>()
      if (newClient && newClient.id) {
        targetIds.add(String(newClient.id))
      } else if (Array.isArray(clients) && clients.length > 0 && clients.length <= 25) {
        for (const c of clients) {
          if (c && c.id) targetIds.add(String(c.id))
        }
      }
      const toMirror =
        targetIds.size > 0
          ? updated
              .filter((c) => c && c.id && targetIds.has(String(c.id)))
              .map((c) => normalizeCanonicalClientRecord(c))
          : []
      if (toMirror.length > 0) {
        try {
          const supabase = await createClient()
          await Promise.allSettled(
            toMirror.map((c) =>
              Promise.race([
                supabase.rpc('pos_sync_client', {
                  p_payload: {
                    ext_id: String(c.id),
                    code: c.code ? String(c.code) : String(c.id),
                    name: c.name || c.nomClient || c.societe || c.nom || 'Client',
                    phone: c.phone || c.tel || null,
                    address: c.address || c.adresse || null,
                    sector: c.sectorName || c.secteur || c.sector || null,
                    ice: c.ice || null,
                    fridge_number: c.fridge_number || null,
                    email: c.email || null,
                    prix_type: c.prix_type || c.prixType || 'detail',
                    qr_code: c.qr_code || c.qrCode || null,
                    type: c.type || c.typeClient || 'PROSPECT',
                    balance: Number(c.balance ?? c.soldeActuel ?? c.solde ?? 0),
                    casiers_balance: Number(c.casiers_balance ?? c.soldeCasiers ?? 0),
                    is_active: c.is_active !== false,
                    shop_status: c.shop_status || c.statutMagasin || 'ACTIF',
                    closed_reason: c.closed_reason || c.raisonFermeture || null,
                    latitude: typeof c.latitude === 'number' ? c.latitude : null,
                    longitude: typeof c.longitude === 'number' ? c.longitude : null,
                    visit_frequency: c.visit_frequency || c.visitFrequency || null,
                    visit_days: Array.isArray(c.visit_days) ? c.visit_days : null,
                    notes: c.notes || null,
                    vendeur_code: c.vendeur_code || c.vendeurCode || null,
                    agency_code: c.agency_code || c.agencyCode || null,
                  },
                }),
                new Promise((resolve) => setTimeout(resolve, 1500)),
              ])
            )
          )
        } catch {
          // Offline fallback active
        }
      }
    }

    return NextResponse.json({ success: true, count: updated.length })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save clients'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
