import { NextRequest, NextResponse } from 'next/server'
import accessRawData from '@/lib/data/access_control_ventes.json'

const CACHE_CONTROL_HEADER = 'private, max-age=300, stale-while-revalidate=3600'

type RawRecord = Record<string, unknown>

interface ControlVentesArchivePayload {
  frigos: RawRecord[]
  vendeurs: RawRecord[]
  actions: RawRecord[]
  clients: RawRecord[]
}

const raw = (accessRawData || {}) as Partial<ControlVentesArchivePayload>

const ARCHIVE_DATA: ControlVentesArchivePayload = {
  frigos: Array.isArray(raw.frigos) ? raw.frigos : [],
  vendeurs: Array.isArray(raw.vendeurs) ? raw.vendeurs : [],
  actions: Array.isArray(raw.actions) ? raw.actions : [],
  clients: Array.isArray(raw.clients) ? raw.clients : [],
}

const ARCHIVE_COUNTS = {
  frigos: ARCHIVE_DATA.frigos.length,
  vendeurs: ARCHIVE_DATA.vendeurs.length,
  actions: ARCHIVE_DATA.actions.length,
  clients: ARCHIVE_DATA.clients.length,
}

const VALID_SECTIONS = new Set<keyof ControlVentesArchivePayload>([
  'frigos',
  'vendeurs',
  'actions',
  'clients',
])

function jsonPrivateCached(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': CACHE_CONTROL_HEADER,
    },
  })
}

/**
 * Server-only endpoint serving the MS Access CONTROL VENTES archive (`lib/data/access_control_ventes.json`).
 * Keeps the 720 KB dataset (281 KB minified chunk) completely out of browser JS bundles while allowing
 * Vercel Output File Tracing to package it cleanly and protecting customer/GPS data via `Cache-Control: private`.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const mode = (searchParams.get('mode') || 'full').trim().toLowerCase()
  const sectionParam = searchParams.get('section')?.trim().toLowerCase()

  if (mode === 'meta') {
    return jsonPrivateCached({
      success: true,
      mode: 'meta',
      counts: ARCHIVE_COUNTS,
    })
  }

  if (sectionParam) {
    if (!VALID_SECTIONS.has(sectionParam as keyof ControlVentesArchivePayload)) {
      return jsonPrivateCached(
        {
          success: false,
          error: `Unknown section "${sectionParam}". Expected one of: frigos, vendeurs, actions, clients.`,
        },
        400
      )
    }
    const section = sectionParam as keyof ControlVentesArchivePayload
    const items = ARCHIVE_DATA[section]
    return jsonPrivateCached({
      success: true,
      mode: 'section',
      section,
      items,
      count: items.length,
    })
  }

  return jsonPrivateCached({
    success: true,
    mode: 'full',
    data: ARCHIVE_DATA,
    counts: ARCHIVE_COUNTS,
  })
}
