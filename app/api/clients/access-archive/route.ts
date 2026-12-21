import { NextRequest, NextResponse } from 'next/server'
import MS_ACCESS_CLIENTS_RAW from '@/lib/data/ms_access_clients.json'

type RawArchiveClient = Record<string, unknown>

const CACHE_CONTROL_HEADER = 'private, max-age=300, stale-while-revalidate=3600'

const ALL_ARCHIVE_CLIENTS: RawArchiveClient[] = Array.isArray(MS_ACCESS_CLIENTS_RAW)
  ? (MS_ACCESS_CLIENTS_RAW as RawArchiveClient[])
  : []

const COMPACT_ARCHIVE_CLIENTS = ALL_ARCHIVE_CLIENTS.map((c) => ({
  id: c.id ?? '',
  code: c.code ?? '',
  qrCode: c.qrCode ?? '',
  nom: c.nom ?? '',
  tel: c.tel ?? '',
  adresse: c.adresse ?? '',
  cin: c.cin ?? '',
  secteur: c.secteur ?? '',
  prixType: c.prixType ?? '',
  vendeur: c.vendeur ?? '',
  agence: c.agence ?? '',
  commerciale: c.commerciale ?? '',
  soldeActuel: c.soldeActuel ?? 0,
  statutMagasin: c.statutMagasin ?? 'ACTIF',
  active: c.active ?? true,
}))

const BY_CODE_MAP = new Map<string, RawArchiveClient>()
const SECTEURS_SET = new Set<string>()
const COMMERCIAUX_SET = new Set<string>()

for (const c of ALL_ARCHIVE_CLIENTS) {
  const codeKey = String(c.code ?? '').trim()
  if (codeKey && !BY_CODE_MAP.has(codeKey)) {
    BY_CODE_MAP.set(codeKey, c)
  }
  const idKey = String(c.id ?? '').trim()
  if (idKey && !BY_CODE_MAP.has(idKey)) {
    BY_CODE_MAP.set(idKey, c)
  }
  if (typeof c.secteur === 'string' && c.secteur.trim()) {
    SECTEURS_SET.add(c.secteur.trim())
  }
  if (typeof c.commerciale === 'string' && c.commerciale.trim()) {
    COMMERCIAUX_SET.add(c.commerciale.trim())
  }
  if (typeof c.vendeur === 'string' && c.vendeur.trim()) {
    COMMERCIAUX_SET.add(c.vendeur.trim())
  }
}

const ARCHIVE_SECTEURS = Array.from(SECTEURS_SET).sort((a, b) =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
)
const ARCHIVE_COMMERCIAUX = Array.from(COMMERCIAUX_SET).sort((a, b) =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
)

function jsonCached(body: unknown) {
  return NextResponse.json(body, {
    headers: {
      'Cache-Control': CACHE_CONTROL_HEADER,
    },
  })
}

/**
 * Server-only endpoint serving the MS Access clients archive (`lib/data/ms_access_clients.json`).
 * Keeping the JSON import exclusively inside this Route Handler prevents the 2.47 MB dataset
 * from being bundled into any browser JS chunk while allowing Vercel Output File Tracing
 * to package it automatically.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const codeParam = searchParams.get('code')?.trim()
  const mode = (searchParams.get('mode') || 'full').trim().toLowerCase()

  if (codeParam) {
    const client = BY_CODE_MAP.get(codeParam) || null
    return jsonCached({
      success: true,
      mode: 'single',
      client,
      clients: client ? [client] : [],
      count: client ? 1 : 0,
    })
  }

  if (mode === 'meta') {
    return jsonCached({
      success: true,
      mode: 'meta',
      count: ALL_ARCHIVE_CLIENTS.length,
      meta: {
        secteurs: ARCHIVE_SECTEURS,
        commerciaux: ARCHIVE_COMMERCIAUX,
      },
    })
  }

  if (mode === 'compact') {
    return jsonCached({
      success: true,
      mode: 'compact',
      clients: COMPACT_ARCHIVE_CLIENTS,
      count: COMPACT_ARCHIVE_CLIENTS.length,
    })
  }

  return jsonCached({
    success: true,
    mode: 'full',
    clients: ALL_ARCHIVE_CLIENTS,
    count: ALL_ARCHIVE_CLIENTS.length,
    meta: {
      secteurs: ARCHIVE_SECTEURS,
      commerciaux: ARCHIVE_COMMERCIAUX,
    },
  })
}
