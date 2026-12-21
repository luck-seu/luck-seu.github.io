// Covers and page content have independent cache policies and storage budgets.
const store = 'luck-covers-v1';
const limit = 30_000_000;
const folder = new URL('assets/campus/', self.registration.scope).href;
// Generated with the page by node tools/build_images.mjs --versions-only.
// Older tabs can keep loading their URLs, but cannot evict newer images.
const coverRevisions = {
  "aerial-1280.webp": "57d937d3",
  "aerial-1920.webp": "57d937d3",
  "aerial-2880.webp": "57d937d3",
  "aerial-3840.webp": "57d937d3",
  "aerial-portrait-1920.webp": "57d937d3",
  "aerial-portrait-2880.webp": "57d937d3",
  "arch-1440.webp": "214ee0b4",
  "arch-1920.webp": "214ee0b4",
  "arch-2880.webp": "214ee0b4",
  "arch-3840.webp": "214ee0b4",
  "arch-6240.jpg": "214ee0b4",
  "arch-960.webp": "214ee0b4",
  "autumn-1440.webp": "d9595ccf",
  "autumn-1920.webp": "d9595ccf",
  "autumn-2880.webp": "d9595ccf",
  "autumn-3840.webp": "d9595ccf",
  "autumn-5917.jpg": "d9595ccf",
  "autumn-960.webp": "d9595ccf",
  "autumn-wide-1440.webp": "d9595ccf",
  "autumn-wide-1920.webp": "d9595ccf",
  "autumn-wide-2880.webp": "d9595ccf",
  "autumn-wide-3840.webp": "d9595ccf",
  "autumn-wide-6431.jpg": "d9595ccf",
  "autumn-wide-960.webp": "d9595ccf",
  "motto-1440.webp": "d5f8d620",
  "motto-1920.webp": "d5f8d620",
  "motto-2880.webp": "d5f8d620",
  "motto-3840.webp": "d5f8d620",
  "motto-5383.jpg": "d5f8d620",
  "motto-960.webp": "d5f8d620",
  "sunset-1440.webp": "4c4c410d",
  "sunset-2053.jpg": "4c4c410d",
  "sunset-960.webp": "4c4c410d"
};
const covers = new Set(Object.entries(coverRevisions).map(([name, version]) => folder + name + '?v=' + version));

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.destination !== 'image' ||
      request.headers.has('range') || !covers.has(request.url)) return;
  event.respondWith(caches.match(request, {cacheName: store}).catch(() => null)
    .then(hit => hit || fetch(request)));
});

// The page notifies us only after a successful image load, including the
// initial navigation before this worker existed. Never fetch again to save it.
async function remember(url) {
  const cache = await caches.open(store);
  if (await cache.match(url)) return;
  const response = await fetch(url, {mode: 'same-origin', cache: 'only-if-cached', redirect: 'error'});
  const size = Number(response.headers.get('content-length'));
  if (response.status !== 200 || !(size > 0 && size <= limit) ||
      !/^image\/(webp|jpeg)\b/i.test(response.headers.get('content-type')) ||
      /no-store/i.test(response.headers.get('cache-control'))) return;

  // keys() is in insertion order. Replacing one file preserves its other sizes.
  const path = new URL(url).pathname;
  const entries = [];
  let total = size;
  for (const key of await cache.keys()) {
    const previous = new URL(key.url).pathname === path;
    const bytes = Number((await cache.match(key))?.headers.get('content-length'));
    if (previous || !bytes) {
      await cache.delete(key);
    } else {
      entries.push({key, bytes});
      total += bytes;
    }
  }
  for (const {key, bytes} of entries) {
    if (total <= limit) break;
    await cache.delete(key);
    total -= bytes;
  }
  await cache.put(url, response);
}

// Serialize writes from different tabs so eviction always sees a consistent
// inventory. Private browsing, quota limits and HTTP-cache misses are benign.
let writes = Promise.resolve();
self.addEventListener('message', event => {
  const url = event.data?.cover;
  if (event.origin !== self.location.origin || !covers.has(url)) return;
  writes = writes.then(() => remember(url)).catch(() => {});
  event.waitUntil(writes);
});

// The shared catalogue limits the second cache to the site's versioned
// stylesheet, previews and PDF reader files. The reader handles PDF ranges.
importScripts('assets/content.js?v=27ec4af53bd62801');

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

const originals = new Map();
const originalPath = new URL('assets/', self.registration.scope).href;
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = request.url;
  if (request.method !== 'GET' || request.headers.has('range') || request.cache === 'only-if-cached') return;
  if (luckContent.files.has(url)) {
    // Only the main CSS link lives outside assets/. Respect explicit reloads.
    const stylesheet = !url.startsWith(originalPath);
    if (stylesheet && (request.destination !== 'style' ||
        ['reload', 'no-store', 'no-cache'].includes(request.cache))) return;
    let lookup = luckContent.match(url).catch(() => null);
    if (stylesheet) {
      // A blocked storage read must never stall the first paint.
      let timer;
      const timeout = new Promise(resolve => { timer = setTimeout(resolve, 50); });
      lookup = Promise.race([lookup, timeout]).finally(() => clearTimeout(timer));
    }
    const result = lookup.then(async hit => {
      if (hit) return {response:hit};
      const response = await fetch(request);
      return {response, saved:luckContent.remember(url, response.clone()).catch(() => {})};
    });
    event.respondWith(result.then(({response}) => response));
    event.waitUntil(result.then(({saved}) => saved).catch(() => {}));
    return;
  }
  // A new tab can join an in-progress image hover. Keep originals in memory
  // only while they are loading. Leave other navigations and HTML untouched.
  if (!url.startsWith(originalPath)) return;
  const name = url.slice(originalPath.length);
  if (!/^(?:tuanjian\/[1-5]\.(?:jpg|png)|research-[234]\.jpg|papers\/[a-z0-9-]+\.png)$/.test(name)) return;
  const pending = originals.get(url);
  if (pending) {
    event.respondWith(pending.then(response => response.clone()).catch(() => fetch(request)));
  } else if (request.destination === 'image') {
    const response = fetch(request);
    originals.set(url, response);
    event.respondWith(response.then(value => value.clone()));
    event.waitUntil(response.then(async value => {
      await value.clone().arrayBuffer();
    }).catch(() => {}).finally(() => originals.delete(url)));
  }
});
