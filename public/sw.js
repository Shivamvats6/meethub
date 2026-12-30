/* BookMe21.com service worker.
 *
 * Deliberately conservative: it makes the app installable and fast, but it NEVER caches
 * anything private. API calls, webhooks, login and installer pages always go to the network.
 *  - built assets (/build/*, hashed file names) and images/icons: cache-first
 *  - page navigations: network-first, falling back to a friendly offline page
 * Bump VERSION to force clients to drop old caches after a release.
 */
const VERSION = 'sp-v1'
const STATIC = `${VERSION}-static`
const OFFLINE_URL = '/offline.html'

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC).then((c) => c.addAll([OFFLINE_URL, '/icons/icon-192.png'])).then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

const NEVER = /^\/([^/]+\/)?(api|webhooks|install|auth|oauth|super|integrations\/[a-z]+\/callback|impersonate)(\/|$)/

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return // fonts etc: leave to the browser
  if (NEVER.test(url.pathname)) return

  // Page loads
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(() => caches.match(OFFLINE_URL).then((r) => r || Response.error())),
    )
    return
  }

  // Static assets
  if (/^\/(build|icons|images)\//.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then((hit) => {
        if (hit) return hit
        return fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(STATIC).then((c) => c.put(req, copy))
          }
          return res
        })
      }),
    )
  }
})
