const STATIC_CACHE_NAME = "pdamaroc-static-v1"
const DYNAMIC_CACHE_NAME = "pdamaroc-dynamic-v1"
const IMAGE_CACHE_NAME = "pdamaroc-images-v1"

const STATIC_ASSETS = [
  "/",
  "/manifest.json",
  "/offline.html",
]

const STATIC_EXTENSIONS = [
  ".js",
  ".css",
  ".woff",
  ".woff2",
  ".ttf",
  ".png",
  ".jpg",
  ".svg",
  ".ico",
]

const FONT_PATTERNS = [
  /\/_next\/static\/.*\.(woff|woff2|ttf)$/,
  /\/fonts\/.*/,
]

const IMAGE_PATTERNS = [
  /\/_next\/image\?url=.*/,
  /\.(png|jpg|jpeg|gif|webp|avif|svg)$/,
]

const API_PATTERN = /^\/api\//

function isFontRequest(url: string): boolean {
  return FONT_PATTERNS.some((p) => p.test(url))
}

function isImageRequest(url: string): boolean {
  return IMAGE_PATTERNS.some((p) => p.test(url))
}

function isStaticAsset(url: string): boolean {
  if (isFontRequest(url) || isImageRequest(url)) return true
  return STATIC_EXTENSIONS.some((ext) => url.endsWith(ext))
}

async function cacheStaticAssets(): Promise<void> {
  const cache = await caches.open(STATIC_CACHE_NAME)
  for (const asset of STATIC_ASSETS) {
    try {
      await cache.add(asset)
    } catch {
      console.warn(`[SW] Failed to cache static asset: ${asset}`)
    }
  }
}

async function matchCacheOrNetwork(
  request: Request,
  cacheName: string
): Promise<Response> {
  const cached = await caches.match(request)
  if (cached) return cached

  try {
    const response = await fetch(request.clone())
    if (response.ok) {
      const cache = await caches.open(cacheName)
      cache.put(request, response.clone())
    }
    return response
  } catch {
    return new Response("Offline", { status: 503, statusText: "Service Unavailable" })
  }
}

self.addEventListener("install", (event: ExtendableEvent) => {
  event.waitUntil(
    (async () => {
      await cacheStaticAssets()
      await self.skipWaiting()
    })()
  )
})

self.addEventListener("activate", (event: ExtendableEvent) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys()
      await Promise.all(
        cacheNames
          .filter(
            (name) =>
              name !== STATIC_CACHE_NAME &&
              name !== DYNAMIC_CACHE_NAME &&
              name !== IMAGE_CACHE_NAME
          )
          .map((name) => caches.delete(name))
      )
      await self.clients.claim()
    })()
  )
})

self.addEventListener("fetch", (event: FetchEvent) => {
  const { request } = event
  const url = new URL(request.url)

  if (API_PATTERN.test(url.pathname)) {
    event.respondWith(handleApiRequest(request))
    return
  }

  if (isImageRequest(url.pathname)) {
    event.respondWith(handleImageRequest(request))
    return
  }

  if (isFontRequest(url.pathname)) {
    event.respondWith(handleFontRequest(request))
    return
  }

  if (isStaticAsset(url.pathname)) {
    event.respondWith(handleStaticRequest(request))
    return
  }

  event.respondWith(
    (async () => {
      try {
        const response = await fetch(request)
        if (response.ok) {
          const cache = await caches.open(DYNAMIC_CACHE_NAME)
          cache.put(request, response.clone())
        }
        return response
      } catch {
        const cached = await caches.match(request)
        if (cached) return cached
        return caches.match("/offline.html") || new Response("Offline", { status: 503 })
      }
    })()
  )
})

async function handleApiRequest(request: Request): Promise<Response> {
  try {
    const response = await fetch(request.clone())
    if (response.ok) {
      const cache = await caches.open(DYNAMIC_CACHE_NAME)
      cache.put(request, response.clone())
    }
    return response
  } catch {
    return new Response(
      JSON.stringify({
        offline: true,
        message: "Connexion indisponible. Opération enregistrée hors ligne.",
      }),
      {
        status: 503,
        statusText: "Service Unavailable",
        headers: { "Content-Type": "application/json" },
      }
    )
  }
}

async function handleImageRequest(request: Request): Promise<Response> {
  return matchCacheOrNetwork(request, IMAGE_CACHE_NAME)
}

async function handleFontRequest(request: Request): Promise<Response> {
  return matchCacheOrNetwork(request, STATIC_CACHE_NAME)
}

async function handleStaticRequest(request: Request): Promise<Response> {
  return matchCacheOrNetwork(request, STATIC_CACHE_NAME)
}

self.addEventListener("sync", (event: ExtendableEvent) => {
  if (event.tag === "sync-pending-sales") {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(DYNAMIC_CACHE_NAME)
        const requests = await cache.keys()
        const saleRequests = requests.filter((r) => r.url.includes("/api/sales"))
        for (const request of saleRequests) {
          try {
            const response = await fetch(request)
            if (response.ok) {
              await cache.delete(request)
            }
          } catch {
            console.warn("[SW] Background sync failed for pending sale")
          }
        }
      })()
    )
  }
})

self.addEventListener("message", (event: ExtendableMessageEvent) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting()
  }
  if (event.data && event.data.type === "CACHE_URLS") {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(STATIC_CACHE_NAME)
        const urls = event.data.urls as string[]
        await Promise.all(urls.map((url) => cache.add(url).catch(() => {})))
      })()
    )
  }
})

export {}
