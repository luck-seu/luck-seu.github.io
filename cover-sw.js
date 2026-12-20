// Only versioned header photographs. Documents, scripts, PDFs, other sites on
// the same origin and unversioned fallbacks retain their normal HTTP behavior.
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
