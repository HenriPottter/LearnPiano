/* Service Worker: legt die gesamte App samt aller Klänge offline ab.
   __VERSION__ und __FILES__ werden beim Bauen eingesetzt (siehe vite.config.ts). */
const CACHE = 'klavierstunde-__VERSION__'
const FILES = __FILES__

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE)
    // Unveränderte Dateien aus einer älteren Version übernehmen, statt sie neu zu laden
    await Promise.all(FILES.map(async (f) => {
      const keep = /(^|\/)(assets|samples|trompete)\//.test(f) ? await caches.match(f, { ignoreVary: true }) : undefined
      if (keep) return c.put(f, keep)
      const r = await fetch(f, { cache: 'reload' })
      if (!r.ok) throw new Error(`${f}: ${r.status}`)
      return c.put(f, r)
    }))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // Die vorige Version bleibt für noch geöffnete Seiten erhalten
    const old = (await caches.keys()).filter((k) => k.startsWith('klavierstunde-') && k !== CACHE)
    await Promise.all(old.slice(0, -1).map((k) => caches.delete(k)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return
  e.respondWith((async () => {
    const c = await caches.open(CACHE)
    if (e.request.mode === 'navigate') return (await c.match('./', { ignoreVary: true })) ?? fetch(e.request)
    return (await c.match(e.request, { ignoreVary: true })) ?? (await caches.match(e.request, { ignoreVary: true })) ?? fetch(e.request)
  })())
})
