// Covers and page content have independent cache policies and storage budgets.
const store = 'luck-covers-v1';
const limit = 30_000_000;
const folder = new URL('assets/campus/', self.registration.scope).href;
function family(url) {
  if (typeof url !== 'string' || !url.startsWith(folder)) return;
  return /^(aerial|autumn|arch|sunset|motto)(?:-portrait|-wide)?-\d+\.(?:webp|jpg)\?v=[a-z0-9]{8}$/.exec(url.slice(folder.length))?.[1];
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.destination !== 'image' ||
      request.headers.has('range') || !family(request.url)) return;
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

  // keys() is in insertion order. Keep all sizes of the current revision.
  const entries = [];
  let total = size;
  for (const key of await cache.keys()) {
    const previous = family(key.url) === family(url) && new URL(key.url).search !== new URL(url).search;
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
  if (event.origin !== self.location.origin || !family(url)) return;
  writes = writes.then(() => remember(url)).catch(() => {});
  event.waitUntil(writes);
});

// The shared catalogue limits the second cache to the site's versioned
// stylesheet, previews and PDF reader files. The reader handles PDF ranges.
importScripts('assets/content.js?v=fd2bd34a5b60b0ae');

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
