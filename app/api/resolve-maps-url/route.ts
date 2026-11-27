import { NextResponse } from 'next/server'

const ALLOWED_MAP_HOSTS = new Set([
  'maps.app.goo.gl',
  'goo.gl',
  'maps.google.com',
  'www.google.com',
  'google.com',
  'maps.google.fr',
  'www.google.fr',
  'maps.google.co.ma',
  'www.google.co.ma',
  'waze.com',
  'www.waze.com',
  'ul.waze.com',
  'openstreetmap.org',
  'www.openstreetmap.org',
  'osm.org',
])

function isAllowedMapUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    const host = parsed.hostname.toLowerCase()
    if (
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host === '::1'
    ) {
      return null
    }
    if (!ALLOWED_MAP_HOSTS.has(host)) return null
    return parsed
  } catch {
    return null
  }
}

async function fetchMapUrlWithSafeRedirects(startUrl: URL, maxHops = 5): Promise<{ finalUrl: string; htmlText: string }> {
  let currentUrl = startUrl
  for (let hop = 0; hop <= maxHops; hop++) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 5000)
    try {
      const response = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept-Language': 'fr,ar,en',
        },
      })
      clearTimeout(timer)

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location')
        if (!location) break
        const nextUrl = new URL(location, currentUrl)
        const validated = isAllowedMapUrl(nextUrl.toString())
        if (!validated) {
          throw new Error('Redirection vers un domaine non autorisé')
        }
        currentUrl = validated
        continue
      }

      const htmlText = await response.text()
      return { finalUrl: currentUrl.toString(), htmlText }
    } finally {
      clearTimeout(timer)
    }
  }
  return { finalUrl: currentUrl.toString(), htmlText: '' }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { url?: unknown }
    const rawUrl = typeof body?.url === 'string' ? body.url.trim() : ''
    if (!rawUrl) {
      return NextResponse.json({ success: false, error: 'URL manquante' }, { status: 400 })
    }

    // Try direct regex on the provided string first (also supports raw "lat, lng" inputs)
    const directCoords = extractCoordsFromText(rawUrl)
    if (directCoords) {
      return NextResponse.json({
        success: true,
        latitude: directCoords.lat,
        longitude: directCoords.lng,
        resolvedUrl: rawUrl,
        source: 'direct',
      })
    }

    const validatedUrl = isAllowedMapUrl(rawUrl)
    if (!validatedUrl) {
      return NextResponse.json(
        { success: false, error: 'Domaine ou format de lien GPS non autorisé' },
        { status: 400 }
      )
    }

    // If it's a short URL or link that requires resolving redirects
    let resolvedUrl = validatedUrl.toString()
    try {
      const { finalUrl, htmlText } = await fetchMapUrlWithSafeRedirects(validatedUrl)
      resolvedUrl = finalUrl

      // Try extraction from resolved URL
      let coords = extractCoordsFromText(resolvedUrl)
      if (!coords) {
        // Try extraction from the HTML content (Google Maps meta tags, script tags, schema)
        coords = extractCoordsFromHtml(htmlText)
      }

      if (coords) {
        return NextResponse.json({
          success: true,
          latitude: coords.lat,
          longitude: coords.lng,
          resolvedUrl,
          source: 'redirect',
        })
      }
    } catch (err: unknown) {
      console.warn('Redirect fetch error:', err instanceof Error ? err.message : err)
    }

    return NextResponse.json(
      {
        success: false,
        error: 'Impossible d\'extraire les coordonnées GPS de ce lien',
        resolvedUrl,
      },
      { status: 422 }
    )
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Erreur serveur' },
      { status: 500 }
    )
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const url = searchParams.get('url')
  if (!url) {
    return NextResponse.json({ success: false, error: 'Paramètre ?url= requis' }, { status: 400 })
  }
  return POST(new Request(request.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  }))
}

function extractCoordsFromText(text: string): { lat: number; lng: number } | null {
  if (!text) return null

  // 1. Google Maps /@lat,lng
  const atMatch = text.match(/@(-?\d+\.\d{3,}),(-?\d+\.\d{3,})/)
  if (atMatch) {
    return { lat: parseFloat(atMatch[1]), lng: parseFloat(atMatch[2]) }
  }

  // 2. Query param ?q=lat,lng or ?query=lat,lng or ?ll=lat,lng or ?destination=lat,lng
  const qMatch = text.match(/[?&](?:q|query|ll|destination|center)=(?:loc:)?(-?\d+\.\d{3,})[,+](-?\d+\.\d{3,})/)
  if (qMatch) {
    return { lat: parseFloat(qMatch[1]), lng: parseFloat(qMatch[2]) }
  }

  // 3. Google Maps data format: !3d<lat>!4d<lng>
  const dataMatch = text.match(/!3d(-?\d+\.\d{3,})!4d(-?\d+\.\d{3,})/)
  if (dataMatch) {
    return { lat: parseFloat(dataMatch[1]), lng: parseFloat(dataMatch[2]) }
  }

  // 4. OpenStreetMap ?mlat=...&mlon=... or #map=zoom/lat/lng
  const osmMatch = text.match(/[?&]mlat=(-?\d+\.\d{3,})&mlon=(-?\d+\.\d{3,})/)
  if (osmMatch) {
    return { lat: parseFloat(osmMatch[1]), lng: parseFloat(osmMatch[2]) }
  }
  const osmHashMatch = text.match(/#map=\d+\/(-?\d+\.\d{3,})\/(-?\d+\.\d{3,})/)
  if (osmHashMatch) {
    return { lat: parseFloat(osmHashMatch[1]), lng: parseFloat(osmHashMatch[2]) }
  }

  // 5. Waze: ?ll=lat,lng or ?lat=...&lon=...
  const wazeMatch = text.match(/[?&]lat=(-?\d+\.\d{3,})&lon=(-?\d+\.\d{3,})/)
  if (wazeMatch) {
    return { lat: parseFloat(wazeMatch[1]), lng: parseFloat(wazeMatch[2]) }
  }

  // 6. DMS format: e.g. 35°10'07.3"N 2°56'00.6"W or 35° 10' 7.3" N, 2° 56' 0.6" W
  const dmsRegex = /(\d{1,2})[°\s]+(\d{1,2})['\s]+([\d.]+)?["\s]*([NSEWnsew])\s*[,;\s]\s*(\d{1,3})[°\s]+(\d{1,2})['\s]+([\d.]+)?["\s]*([NSEWnsew])/
  const dmsMatch = text.match(dmsRegex)
  if (dmsMatch) {
    const latDeg = parseFloat(dmsMatch[1])
    const latMin = parseFloat(dmsMatch[2])
    const latSec = parseFloat(dmsMatch[3] || '0')
    const latDir = dmsMatch[4].toUpperCase()

    const lngDeg = parseFloat(dmsMatch[5])
    const lngMin = parseFloat(dmsMatch[6])
    const lngSec = parseFloat(dmsMatch[7] || '0')
    const lngDir = dmsMatch[8].toUpperCase()

    let lat = latDeg + latMin / 60 + latSec / 3600
    if (latDir === 'S') lat = -lat

    let lng = lngDeg + lngMin / 60 + lngSec / 3600
    if (lngDir === 'W') lng = -lng

    return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) }
  }

  // 7. Raw lat, lng in text: e.g. "35.16870, -2.93350"
  const rawMatch = text.match(/(-?\d{1,2}\.\d{3,})\s*[,;\s]\s*(-?\d{1,3}\.\d{3,})/)
  if (rawMatch) {
    const lat = parseFloat(rawMatch[1])
    const lng = parseFloat(rawMatch[2])
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { lat, lng }
    }
  }

  return null
}

function extractCoordsFromHtml(html: string): { lat: number; lng: number } | null {
  if (!html) return null

  // Meta og:image or twitter:image containing lat,lng
  const imgMatch = html.match(/center=(-?\d+\.\d{3,})%2C(-?\d+\.\d{3,})/)
  if (imgMatch) {
    return { lat: parseFloat(imgMatch[1]), lng: parseFloat(imgMatch[2]) }
  }

  // JSON-LD or meta itemprop
  const metaLat = html.match(/itemprop="latitude"\s+content="(-?\d+\.\d{3,})"/)
  const metaLng = html.match(/itemprop="longitude"\s+content="(-?\d+\.\d{3,})"/)
  if (metaLat && metaLng) {
    return { lat: parseFloat(metaLat[1]), lng: parseFloat(metaLng[1]) }
  }

  // Google Maps initial state js array window.APP_INITIALIZATION_STATE
  const initStateMatch = html.match(/\[null,null,(-?\d+\.\d{4,}),(-?\d+\.\d{4,})\]/)
  if (initStateMatch) {
    return { lat: parseFloat(initStateMatch[1]), lng: parseFloat(initStateMatch[2]) }
  }

  return null
}
