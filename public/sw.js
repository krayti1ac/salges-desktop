// SALGES Desktop Service Worker — Network-first & dev-cache cleanup
// Never cache /_next/ chunks cache-first so SSR HTML and Client JS always match.

self.addEventListener("install", () => {
  self.skipWaiting()
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cacheNames = await caches.keys()
        await Promise.all(cacheNames.map((name) => caches.delete(name)))
      } catch {}
      try {
        await self.registration.unregister()
      } catch {}
      try {
        const clientsList = await self.clients.matchAll({ type: "window" })
        for (const client of clientsList) {
          client.navigate(client.url)
        }
      } catch {}
    })()
  )
})
