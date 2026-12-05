/* global self, caches, VERSION, PRECACHE */
/*
 * FloodWatch service worker (built into dist/sw.js; VERSION and PRECACHE are added at build time).
 *
 * After one visit the app opens with no network at all:
 *  - pages: the saved app shell is shown at once and refreshed in the background for next time;
 *  - /assets/*: file names change with their content, so a saved copy is always right (cache first);
 *  - fonts and images: saved the first time they are downloaded.
 * API data is not cached here; the app keeps its own saved copy (see src/api/client.ts).
 */
const SHELL = 'fw-shell-' + VERSION
const ASSETS = 'fw-assets-v1'
const RUNTIME = 'fw-runtime-v1'
const MAX_ASSETS = 120
const MAX_RUNTIME = 60
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'api.fontshare.com', 'cdn.fontshare.com']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(names.filter((name) => name.startsWith('fw-shell-') && name !== SHELL).map((name) => caches.delete(name)))
      await self.clients.claim()
    })(),
  )
})

/** Keeps a cache to its newest `max` entries. */
async function trim(name, max) {
  const cache = await caches.open(name)
  const keys = await cache.keys()
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map((key) => cache.delete(key)))
}

async function cacheFirst(event, name, max) {
  /* Look in every cache: the first screen's files were saved in the shell cache at install. */
  const hit = await caches.match(event.request)
  if (hit) return hit
  const cache = await caches.open(name)
  const response = await fetch(event.request)
  if (response.ok) {
    event.waitUntil(cache.put(event.request, response.clone()).then(() => trim(name, max)))
  }
  return response
}

async function staleWhileRevalidate(event, name, max) {
  const cache = await caches.open(name)
  const hit = await cache.match(event.request)
  const network = fetch(event.request).then((response) => {
    if (response.ok) return cache.put(event.request, response.clone()).then(() => trim(name, max)).then(() => response)
    return response
  })
  if (hit) {
    event.waitUntil(network.catch(() => undefined))
    return hit
  }
  return network
}

const OFFLINE_PAGE =
  '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>FloodWatch</title><body style="font:16px/1.5 system-ui,sans-serif;padding:24px;color:#0f172a">' +
  '<h1>FloodWatch</h1><p>You are offline and this page has not been saved yet.</p>' +
  '<p>In a flood emergency call <a href="tel:1122">1122</a>.</p></body>'

/** Any page of the app is the same index.html; the router picks the page in the browser. */
async function page(event) {
  const cache = await caches.open(SHELL)
  const saved = await cache.match('/')
  const network = fetch(event.request).then((response) => {
    if (response.ok && response.type === 'basic' && (response.headers.get('content-type') || '').includes('text/html')) {
      return cache.put('/', response.clone()).then(() => response)
    }
    return response
  })
  if (saved) {
    event.waitUntil(network.catch(() => undefined))
    return saved
  }
  return network.catch(() => new Response(OFFLINE_PAGE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }))
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)

  if (request.mode === 'navigate' && url.origin === self.location.origin) {
    event.respondWith(page(event))
  } else if (url.origin === self.location.origin && url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(event, ASSETS, MAX_ASSETS))
  } else if (url.origin === self.location.origin && url.pathname.startsWith('/images/')) {
    event.respondWith(cacheFirst(event, RUNTIME, MAX_RUNTIME))
  } else if (FONT_HOSTS.includes(url.hostname)) {
    event.respondWith(staleWhileRevalidate(event, RUNTIME, MAX_RUNTIME))
  }
})
