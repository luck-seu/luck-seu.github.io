// Shared by the site, the reader and the service worker. All paths are relative
// to assets/. Regenerate the catalogue with node tools/update_content.mjs.
(() => {
  'use strict';
  const worker = typeof document === 'undefined';
  if (!worker && location.protocol === 'file:') return;
  const root = new URL(worker ? 'assets/' : '.', worker ? self.registration.scope : document.currentScript.src);
  const block = 32768;
  // [SHA-256, file length, first-page runs in blocks (end exclusive)]
  const papers = {
    "knowledge-conflict": ["a6d371c00c432a711a30a6cabcdeec0157fb59f4dfc970af9d2cae9cfac15840",1245079,[[0,1],[26,28],[30,38]]],
    "tool-use": ["8b3568c4f8327660e0657a1a98ff579c2ee8d9582c1a7c817cef99810d38ae1d",4209223,[[0,1],[119,121],[124,129]]],
    "llm-pricing": ["808fa9f3b7096cd5ae37e4b6f701df3519796a433b85d934ec20273072e48b26",1387483,[[0,1],[2,3],[4,22],[42,43]]],
    "aggregation": ["86c80ecfcafcd9e6b60530aafa5057ecdd57c0184e2624a6185f82ddd4e124f6",856480,[[0,4],[20,23],[24,27]]],
    "casugc": ["19206407e63cd437b00dcef81b50f5f2e5d24d65b95cffa8347916c943610e9d",792024,[[0,5],[19,20],[22,25]]],
    "urban": ["a66e8d070a8ae43dc584afa54350764eac6a48a9667fbd3d10729c4703045246",4153279,[[0,2],[4,6],[14,25],[126,127]]],
    "im-poi": ["c4b5b321829a4b686be7602ca4517d0bd6fc2c3df39139e7e48be35088961b06",1917198,[[0,11],[37,39],[48,49],[58,59]]],
    "riding-the-wave": ["b40cabd308201b9b97b67356bcc9e7e329ca8505615ae9337a51c1e1980c9bf0",647177,[[0,9],[14,15],[17,20]]],
    "graph-cleaning": ["e98a3fa02ac3cfbe688b81be40cd26f16b3b167cb6f61c7d4bafd64a74f67cbc",1348715,[[0,1],[22,35],[38,39],[40,42]]],
    "ger-llm": ["40b36e5a62fef6623ed91ce6fc9873f01770919133669065a4a5f6626876cbdd",903124,[[0,7],[21,23],[24,28]]],
    "space": ["1f1cfe079b4e6052f8fb19c11babd6c9bac84db2f35d65a8ec1ce59b26b1dc7b",3852572,[[0,3],[6,18],[20,21],[25,26],[117,118]]],
    "crime": ["dbe93b49f626394ad7d728248225ed60eb3af76750ca58fb4ed7777fa0af076e",5827628,[[0,1],[153,158],[165,166],[170,171],[173,178]]]
  };
  const resources = {
    "pdfjs/build/pdf.min.mjs": "522ad2c83bc8a001",
    "pdfjs/build/pdf.worker.min.mjs": "b4c8353ded0d88d2",
    "pdfjs/web/pdf_viewer.mjs": "ea80bb58e03d4065",
    "pdfjs/web/pdf_viewer.css": "d341eac2069f7f3c",
    "reader/reader.mjs": "12587b59f29b1628",
    "reader/reader.css": "d75c7cf4949a8269",
    "../styles.css": "d8c709c1776e5684",
    "research-4.webp": "83d764127aa89be9",
    "research-3.webp": "b3588ac7812478f3",
    "research-2.webp": "e9f8a74095a7dcea",
    "tuanjian/1-preview.webp": "9c04e42ea00c817b",
    "papers/conflict-preview.webp": "72c61c4185b6c769",
    "papers/optool-preview.webp": "a4f130665d5ae2d5",
    "papers/pricing-preview.webp": "cb7757c8f7e6a4b7",
    "papers/aggbench-preview.webp": "20d85b747eed9597",
    "papers/fcosd-preview.webp": "037955c889a48b7e",
    "papers/casugc-preview.webp": "8f2da46835987584",
    "papers/urban-preview.webp": "4a93e75846e77ca1",
    "papers/im-poi-preview.webp": "c8a9aaea11ca48ce",
    "papers/traffic-preview.webp": "084fcaa23a31b63e",
    "papers/gpu-preview.webp": "25643835cc5547dd",
    "papers/ger-preview.webp": "d5d0cc3972549ac0",
    "tuanjian/2-preview.webp": "da7d2179af2f88ac",
    "tuanjian/3-preview.webp": "bcd757827214ba13",
    "tuanjian/4-preview.webp": "5f6784b15122fa3e",
    "tuanjian/5-preview.webp": "bf16d5aa909112e8"
  };

  const stylesheet = '../styles.css';

  // A transaction covers both the byte counter and evictions, even with two
  // tabs writing simultaneously. Touching an entry only rewrites its metadata.
  const budget = 40_000_000;
  // A hover is a short handoff to a potential new tab, not a permanent read.
  // Reap abandoned handoffs on the next visit too, in case the tab closed.
  const handoff = 90_000;
  let sweepTimer;
  function expire(db) {
    const tx = db.transaction(['entries', 'bodies'], 'readwrite');
    const entries = tx.objectStore('entries');
    const count = entries.get('total');
    let removed = 0;
    const cursor = entries.index('used').openCursor(0);
    cursor.onsuccess = () => {
      const item = cursor.result;
      if (!item) {
        if (removed) entries.put(count.result - removed, 'total');
        return;
      }
      if (item.value.expires <= Date.now()) {
        removed += item.value.size;
        tx.objectStore('bodies').delete(item.primaryKey);
        item.delete();
      }
      item.continue();
    };
  }
  let database;
  async function connect() {
    if (!self.isSecureContext || !self.indexedDB) return;
    return database ??= new Promise(resolve => {
      const request = indexedDB.open('luck-content-v1', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('bodies');
        request.result.createObjectStore('entries').createIndex('used', 'used');
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { clearTimeout(sweepTimer); db.close(); };
        expire(db);
        resolve(db);
      };
      request.onblocked = request.onerror = () => resolve(null);
    });
  }

  async function cache(key, version, data, speculative = false) {
    // Keep storage failures off the critical path, including blocked upgrades.
    try {
      const db = await connect();
      if (!db || data?.byteLength > budget) return;
      return await new Promise(resolve => {
        const tx = db.transaction(['entries', 'bodies'], 'readwrite');
        const entries = tx.objectStore('entries');
        const bodies = tx.objectStore('bodies');
        let result;
        tx.oncomplete = () => resolve(result);
        tx.onabort = () => resolve();
        const row = entries.get(key);
        row.onsuccess = () => {
          const old = row.result;
          const used = Date.now();
          // A verified network response can replace a damaged stylesheet.
          if (old?.version === version && !(data && key === stylesheet)) {
            if (!speculative && used - old.used > 1000) entries.put({version, used, size:old.size}, key);
            if (!data) {
              const read = bodies.get(key);
              read.onsuccess = () => { result = read.result; };
            }
            return;
          }
          if (!data) return;
          const count = entries.get('total');
          count.onsuccess = () => {
            let total = (count.result || 0) - (old?.size || 0) + data.byteLength;
            if (old) entries.delete(key);
            function save() {
              const entry = {version, used, size:data.byteLength};
              if (speculative) {
                entry.used = 0; // Evict unclaimed previews before any viewed content.
                entry.expires = used + handoff;
                clearTimeout(sweepTimer);
                sweepTimer = setTimeout(() => expire(db), handoff + 100);
              }
              entries.put(entry, key);
              entries.put(total, 'total');
              bodies.put(data, key);
            }
            if (total <= budget) return save();
            const oldest = entries.index('used').openCursor();
            oldest.onsuccess = () => {
              const item = oldest.result;
              if (!item) return tx.abort();
              total -= item.value.size;
              bodies.delete(item.primaryKey);
              item.delete();
              if (total <= budget) save();
              else item.continue();
            };
          };
        };
      });
    } catch { /* Ordinary network loading works without storage. */ }
  }

  const files = new Map();
  for (const [name, version] of Object.entries(resources)) {
    const url = new URL(name + '?v=' + version, root).href;
    const type = name.endsWith('.webp') ? 'image/webp' : name.endsWith('.css') ? 'text/css' : 'text/javascript';
    files.set(url, {name, version, type});
  }

  async function matchesVersion(file, data) {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
    const hash = Array.from(digest, n => n.toString(16).padStart(2, '0')).join('');
    return hash.startsWith(file.version);
  }

  async function remember(url, response) {
    const file = files.get(url);
    if (!file || response.status !== 200 || response.redirected ||
        /no-store/i.test(response.headers.get('cache-control'))) return;
    // Local previews serve no-cache so direct stylesheet edits remain visible.
    if (file.name === stylesheet && /no-cache|max-age=0\b/i.test(response.headers.get('cache-control'))) return;
    const type = response.headers.get('content-type')?.split(';')[0];
    if (type !== file.type && !(file.type === 'text/javascript' && type === 'application/javascript')) return;
    const data = await response.arrayBuffer();
    // Verify even successful responses, e.g. when a deployment is still propagating.
    if (await matchesVersion(file, data)) await cache(file.name, file.version, data);
  }

  if (worker) {
    self.luckContent = {
      files, remember,
      async match(url) {
        const file = files.get(url);
        const bytes = await cache(file.name, file.version);
        if (bytes && file.name === stylesheet && !await matchesVersion(file, bytes)) return;
        if (bytes) return new Response(bytes, {headers:{
          'Content-Type':file.type, 'Content-Length':bytes.byteLength
        }});
      }
    };
    return;
  }

  // On the first visit the worker may not control this page yet. Copy only
  // responses that the browser already has. Never download a second copy.
  let copyPreview;
  if (isSecureContext) {
    const seen = new Set();
    function copy(url) {
      if (seen.has(url) || !files.has(url)) return;
      // A controller may have claimed the page since the initial navigation.
      if (performance.getEntriesByName(url).at(-1)?.workerStart) return;
      seen.add(url);
      fetch(url, {mode:'same-origin', cache:'only-if-cached', redirect:'error'})
        .then(response => remember(url, response)).catch(() => {});
    }
    // Detached previews do not bubble load events to the document.
    copyPreview = copy;
    document.addEventListener('load', event => {
      if (event.target instanceof HTMLImageElement) copy(event.target.currentSrc);
    }, true);
    // The deferred helper can arrive after load or after the worker claimed
    // the document. Initial requests are identified by their own timings.
    function copyLoaded() {
      for (const entry of performance.getEntriesByType('resource')) copy(entry.name);
    }
    if (document.readyState === 'complete') copyLoaded();
    else window.addEventListener('load', copyLoaded, {once:true});
  }
  if (location.pathname.endsWith('/reader/index.html')) {
    if (isSecureContext && navigator.serviceWorker) {
      navigator.serviceWorker.register(new URL('../cover-sw.js', root)).catch(() => {});
    }
  }

  const prepared = new Set();
  async function prepareReader(signal) {
    for (const [url, file] of files) {
      if (!/^(reader|pdfjs)\//.test(file.name) || prepared.has(url)) continue;
      if (signal?.aborted || document.hidden) return;
      try {
        const response = await fetch(url, {priority:'low', signal});
        if (!response.ok) continue;
        if (!navigator.serviceWorker?.controller) await remember(url, response);
        else await response.arrayBuffer();
        prepared.add(url);
      } catch { return; }
    }
  }

  // Existing readers may have saved larger ranges for this revision. Read
  // just their keys once per document, without copying or rewriting PDF data.
  async function cachedRanges(path) {
    const db = await connect();
    if (!db) return [];
    return new Promise((resolve, reject) => {
      const keys = IDBKeyRange.bound(path + ':', path + ':\uffff');
      const query = db.transaction('entries').objectStore('entries').getAllKeys(keys);
      query.onerror = () => reject(query.error);
      query.onsuccess = () => resolve(query.result.map(key =>
        key.slice(path.length + 1).split('-').map(Number)));
    });
  }

  // A logical range has the same cache key during hover and in the new tab.
  // A Web Lock also lets the new tab join the in-flight download.
  async function openPaper(id, signal, prefetch = false) {
    if (!Object.hasOwn(papers, id) || (prefetch && !await connect().catch(() => null))) return null;
    const [version, length, runs] = papers[id];
    const path = 'papers/pdf/' + id + '.pdf';
    const url = new URL(path + '?v=' + version, root);
    const requests = new Map();
    const controller = new AbortController();
    const close = () => controller.abort();
    if (signal?.aborted) return null;
    signal?.addEventListener('abort', close, {once:true});
    let full, previous;

    async function load(start, end, onPartial) {
      const key = path + ':' + start + '-' + end;
      const get = async () => {
        let hit = await cache(key, version, undefined, prefetch);
        if (!hit) {
          previous ??= cachedRanges(path).catch(() => []);
          const wider = (await previous).find(([a, b]) => a <= start && end <= b && b - a > end - start);
          if (wider) {
            const [a, b] = wider;
            const bytes = await cache(path + ':' + a + '-' + b, version, undefined, prefetch);
            if (bytes?.byteLength === b - a) hit = bytes.slice(start - a, end - a);
          }
        }
        if (hit?.byteLength === end - start) {
          onPartial?.();
          return new Uint8Array(hit);
        }
        if (controller.signal.aborted) throw controller.signal.reason;
        const response = await fetch(url, {
          headers:{Range:'bytes=' + start + '-' + (end - 1)}, signal:controller.signal,
          priority:prefetch ? 'low' : 'high', redirect:'error'
        });
        if (response.status === 200) {
          // Don't download a whole document speculatively on a non-range host.
          if (prefetch) { close(); return; }
          const body = new Uint8Array(await response.arrayBuffer());
          if (!isPDF(body)) throw Error('Unexpected document response');
          full = body;
          return body.subarray(start, end);
        }
        const expected = 'bytes ' + start + '-' + (end - 1) + '/' + length;
        if (response.status !== 206 || response.headers.get('Content-Range') !== expected ||
            !/^application\/pdf\b/i.test(response.headers.get('Content-Type'))) {
          throw Error('Unexpected PDF range');
        }
        onPartial?.();
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (bytes.length !== end - start || (!start && !isPDF(bytes))) throw Error('Incomplete PDF range');
        if (!/no-store/i.test(response.headers.get('Cache-Control'))) await cache(key, version, bytes.buffer, prefetch);
        return bytes;
      };
      return navigator.locks ? navigator.locks.request('luck:' + key, {signal:controller.signal}, get) : get();
    }

    function isPDF(data) {
      return data[0] === 37 && data[1] === 80 && data[2] === 68 && data[3] === 70 && data[4] === 45;
    }
    function request(start, end, onPartial) {
      if (!requests.has(start)) {
        const task = load(start, end, onPartial);
        requests.set(start, task);
        // Predicted ranges may fail before PDF.js actually asks for them.
        task.catch(() => {});
      }
      return requests.get(start);
    }
    async function read(begin, end) {
      if (full) return full.slice(begin, end);
      const result = new Uint8Array(end - begin);
      const pending = [];
      for (let pos = begin; pos < end;) {
        const chunk = Math.floor(pos / block);
        // Keep ordinary scrolling and search at 64 KiB where both blocks
        // are outside the first page. Never re-request a first-page segment.
        let run = runs.find(([a, b]) => a <= chunk && chunk < b);
        if (!run) {
          const pair = chunk - chunk % 2;
          if (!runs.some(([a,b]) => a < pair + 2 && b > pair)) run = [pair, pair + 2];
        }
        const start = (run ? run[0] : chunk) * block;
        const stop = Math.min(length, (run ? run[1] : chunk + 1) * block);
        const from = pos, to = Math.min(end, stop);
        pending.push(request(start, stop).then(bytes => {
          result.set(bytes.subarray(from - start, to - start), from - begin);
        }));
        pos = to;
      }
      await Promise.all(pending);
      return result;
    }

    try {
      // Wait only for range support in the response headers, not for the body.
      const initial = await request(0, Math.min(length, runs[0][1] * block), () => {
        for (const [a, b] of runs.slice(1)) request(a * block, Math.min(length, b * block));
      });
      if (prefetch) { await Promise.all(requests.values()); return; }
      if (full) return {data:full};
      return {length, rangeChunkSize:block, initialData:initial.slice(), read, close};
    } catch {
      close();
      return null; // The reader retains its ordinary PDF.js URL path.
    }
  }
  self.luckContent = {copyPreview, prepareReader, preparePaper:(id, signal) => openPaper(id, signal, true), openPaper};
})();
