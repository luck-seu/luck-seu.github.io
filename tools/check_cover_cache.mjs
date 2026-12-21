// Run with playwright-core and CHROME_BIN pointing to a local Chromium executable.
// node tools/check_cover_cache.mjs [site-root] [--stress]
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { readFile, readdir, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const stress = process.argv.includes('--stress');
const [site] = process.argv.slice(2).filter(arg => arg !== '--stress');
const root = resolve(site || fileURLToPath(new URL('..', import.meta.url)));
const limit = 30_000_000;
const types = {'.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript',
  '.svg':'image/svg+xml', '.webp':'image/webp', '.png':'image/png', '.jpg':'image/jpeg',
  '.json':'application/json', '.woff2':'font/woff2', '.pdf':'application/pdf'};
const requests = [];
const replacements = new Map();
async function catalogue(filename) {
  const source = await readFile(resolve(root, filename), 'utf8');
  return JSON.parse(source.match(/const coverRevisions = (\{[^}]+\});/)[1]);
}
const revisions = await catalogue('index.html');
assert.deepEqual(revisions, await catalogue('cover-sw.js'));
// The old release used one key per family. Only a content hash may replace it.
const legacy = {aerial:'57d937d3', autumn:'d9595ccf', arch:'214ee0b4', sunset:'4c4c410d', motto:'d5f8d620'};
for (const [name, key] of Object.entries(revisions)) {
  if (key === legacy[name.split('-')[0]]) continue;
  const bytes = await readFile(resolve(root, 'assets/campus', name));
  assert.equal(key, createHash('sha256').update(bytes).digest('hex').slice(0, 16));
}
const coverURL = name => base + 'assets/campus/' + name + '?v=' + revisions[name];

// Count network transfers on the server. Playwright routes disable the HTTP cache
// and cannot reliably distinguish responses from a service worker.
const server = createServer(async (req, res) => {
  const url = new URL(req.url, base);
  if (url.pathname === '/_cache') {
    return res.writeHead(200, {'Content-Type':'text/html'}).end('<!doctype html><link rel="icon" href="data:,">');
  }
  const file = resolve(root, url.pathname === '/' ? 'index.html' : '.' + url.pathname);
  const type = types[extname(file)];
  if (!file.startsWith(root + sep) || !type) return res.writeHead(404).end();
  if (url.pathname.startsWith('/assets/campus/')) requests.push(url.href);
  try {
    let data = await readFile(file);
    if (replacements.size && (url.pathname === '/' || url.pathname === '/cover-sw.js')) {
      let source = data.toString();
      for (const {name, to} of replacements.values()) {
        source = source.replace('"' + name + '": "' + revisions[name] + '"', '"' + name + '": "' + to + '"');
      }
      data = Buffer.from(source);
    }
    if (replacements.has(url.href)) data = replacements.get(url.href).body;
    res.writeHead(200, {'Content-Type':type, 'Content-Length':data.length,
      'Cache-Control':url.pathname === '/' ? 'no-store' : 'public, max-age=600'}).end(data);
  } catch { res.writeHead(404).end(); }
});
const launch = {executablePath:process.env.CHROME_BIN, headless:true, args:['--disable-gpu','--no-zygote']};
const browser = await chromium.launch(launch);
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const base = 'http://127.0.0.1:' + server.address().port + '/';
const pages = ['home', 'news', 'directions', 'results', 'members'];
const errors = [];

async function open(context, name, clearHTTP = false) {
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(12000);
  await page.addInitScript(() => {
    const connection = Object.assign(new EventTarget(), {effectiveType:'4g', downlink:20, rtt:50});
    Object.defineProperty(navigator, 'connection', {value:connection});
  });
  if (clearHTTP) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.clearBrowserCache');
    await cdp.detach();
  }
  await page.goto(base + '#' + name);
  return page;
}

async function currentCover(page, name) {
  if (new URL(page.url()).hash !== '#' + name) await page.evaluate(id => { location.hash = id; }, name);
  return page.locator('#page-' + name + '.active .campus-photo img.ready').evaluate(async img => {
    await img.decode();
    return img.currentSrc;
  });
}

async function waitForCache(page, wanted, removed) {
  // Check the resolved cache state, not the truthiness of an async predicate.
  await page.evaluate(async ({wanted, removed}) => {
    const deadline = performance.now() + 10000;
    while (performance.now() < deadline) {
      const cache = await caches.open('luck-covers-v1');
      const urls = (await cache.keys()).map(key => key.url);
      const ready = typeof wanted === 'number' ? urls.length >= wanted : urls.includes(wanted);
      if (ready && !urls.includes(removed)) return;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    throw Error('Cover cache did not reach ' + wanted);
  }, {wanted, removed});
}

async function verifyContents(page, expected) {
  const entries = await page.evaluate(async () => {
    const records = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const key of await cache.keys()) {
        const response = await cache.match(key);
        records.push({url:key.url, bytes:(await response.arrayBuffer()).byteLength});
      }
    }
    return records;
  });
  assert.deepEqual(entries.map(e => e.url).sort(), [...expected].sort(), 'Only current covers belong in cache');
  assert.ok(entries.reduce((sum, e) => sum + e.bytes, 0) <= limit);
  return entries;
}

// Install a new worker between visits without clearing Cache Storage. Explicit
// unregistration keeps the test independent of the browser's update cadence.
async function replaceCover(page, src, body) {
  const url = new URL(src);
  const name = url.pathname.split('/').at(-1);
  assert.equal(src, coverURL(name));
  const to = createHash('sha256').update(body).digest('hex').slice(0, 16);
  url.searchParams.set('v', to);
  replacements.set(url.href, {name, to, body});
  const context = page.context();
  await page.evaluate(async () => (await navigator.serviceWorker.ready).unregister());
  await page.close();
  const setup = await context.newPage();
  await setup.goto(base + '_cache');
  await setup.evaluate(async () => {
    await navigator.serviceWorker.register('cover-sw.js', {updateViaCache:'none'});
    await navigator.serviceWorker.ready;
  });
  await setup.close();
  return url.href;
}

async function rememberImages(page, ...urls) {
  await page.evaluate(async urls => {
    const worker = (await navigator.serviceWorker.ready).active;
    for (const url of urls) {
      const image = new Image();
      image.src = url;
      await image.decode();
      worker.postMessage({cover:url});
    }
  }, urls);
  // The worker serializes writes, so the last key is also a barrier.
  await waitForCache(page, urls.at(-1));
}

// Exercise every resolution in a temporary profile without the site's idle queue.
// A private context can have a much smaller HTTP cache than a normal profile.
async function stressCache() {
  const folder = resolve(root, 'assets/campus');
  const names = (await readdir(folder)).filter(name =>
    /^(aerial|autumn|arch|sunset|motto)(?:-portrait|-wide)?-\d+\.(webp|jpg)$/.test(name));
  const files = await Promise.all(names.map(async name => ({
    url:coverURL(name), bytes:(await stat(resolve(folder, name))).size
  })));
  files.sort((a,b) => b.bytes - a.bytes);
  const context = await chromium.launchPersistentContext('', launch);
  try {
    const page = await context.newPage();
    await page.goto(base + '_cache');
    await page.evaluate(async () => {
      await navigator.serviceWorker.register('cover-sw.js');
      await navigator.serviceWorker.ready;
    });
    const start = requests.length;
    const queue = [];
    let total = 0, peak = 0, misses = 0, evicted = 0;
    for (const file of files) {
      const keys = await page.evaluate(async url => {
        const image = new Image();
        await new Promise((resolve, reject) => {
          image.onload = resolve;
          image.onerror = () => reject(Error('Cannot load ' + url));
          image.src = url;
        });
        (await navigator.serviceWorker.ready).active.postMessage({cover:url});
        for (let i = 0; i < 100; i++) {
          const name = (await caches.keys()).find(key => key.startsWith('luck-covers'));
          if (name) {
            const cache = await caches.open(name);
            if (await cache.match(url)) return (await cache.keys()).map(key => key.url);
          }
          await new Promise(resolve => setTimeout(resolve, 30));
        }
        // Skip only when the browser itself cannot retrieve the HTTP response.
        const response = await fetch(url, {cache:'only-if-cached', mode:'same-origin'}).catch(() => null);
        if (response?.ok) throw Error('Worker missed an available response ' + url);
        return null;
      }, file.url);
      if (!keys) { misses++; continue; }
      queue.push(file);
      total += file.bytes;
      while (total > limit) { total -= queue.shift().bytes; evicted++; }
      assert.deepEqual(keys, queue.map(item => item.url), 'Expected oldest covers to be evicted first');
      peak = Math.max(total, peak);
    }
    assert.deepEqual(requests.slice(start), files.map(item => item.url), 'Unexpected repeated transfer');
    assert.ok(evicted > 0, 'Not enough covers to exercise eviction');
    await verifyContents(page, queue.map(item => item.url));
    console.log('Stress test', {downloads:files.length, misses, evicted, peak, total});
  } finally { await context.close(); }
}

try {
  const context = await browser.newContext({viewport:{width:1440,height:900}});
  let page = await open(context, 'home');
  const covers = {home:await currentCover(page, 'home')};
  await waitForCache(page, pages.length);
  for (const name of pages.slice(1)) covers[name] = await currentCover(page, name);
  assert.deepEqual([...requests].sort(), Object.values(covers).sort(), 'Expected one download per cover');
  await verifyContents(page, Object.values(covers));
  console.log('First visit and automatic preloading: five downloads, five cached covers');
  await page.close();

  // Simulate a later visit in a new tab with an empty HTTP cache but intact Cache Storage.
  page = await open(context, 'news', true);
  assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller));
  for (const name of ['news','directions','results','members','home']) {
    assert.equal(await currentCover(page, name), covers[name]);
  }
  assert.ok(await page.evaluate(async () => {
    const response = await fetch('assets/papers/pdf/casugc.pdf');
    return response.ok && (await response.blob()).type === 'application/pdf';
  }));
  assert.equal(requests.length, pages.length, 'A cached cover was downloaded again');
  await verifyContents(page, Object.values(covers));
  console.log('Revisit after HTTP cache clear: no cover downloads, no pages, scripts or PDFs cached');

  // A different size of the same photograph must survive a single-file release.
  const sibling = coverURL('autumn-wide-960.webp');
  await rememberImages(page, sibling);
  const oldNews = covers.news;
  const body = await readFile(resolve(root, 'assets/campus/arch-960.webp'));
  const news = await replaceCover(page, oldNews, body);
  const start = requests.length;
  page = await open(context, 'news', true);
  assert.equal(await currentCover(page, 'news'), news);
  await waitForCache(page, news, oldNews);
  covers.news = news;
  const entries = await verifyContents(page, [...Object.values(covers), sibling]);
  assert.equal(entries.find(e => e.url === news).bytes, body.length);
  assert.deepEqual(requests.slice(start), [news]);
  // An older tab may send its success notification after the new version.
  const barrier = coverURL('autumn-960.webp');
  await rememberImages(page, oldNews, barrier);
  await verifyContents(page, [...Object.values(covers), sibling, barrier]);
  console.log('One replacement download, sibling size retained, stale tab ignored');

  const directionsURL = await replaceCover(page, covers.directions, body);
  replacements.get(directionsURL).body = Buffer.from('Invalid WebP');
  page = await open(context, 'directions', true);
  assert.match(new URL(await currentCover(page, 'directions')).pathname, /-fallback\.jpg$/);
  const directions = requests.filter(url => url.includes('/campus/arch-'));
  assert.deepEqual(directions.slice(-2), [directionsURL, base + 'assets/campus/arch-fallback.jpg']);
  await verifyContents(page, [...Object.values(covers), sibling, barrier]);
  replacements.get(directionsURL).body = body;
  await page.close();
  page = await open(context, 'directions', true);
  assert.equal(await currentCover(page, 'directions'), directionsURL);
  await waitForCache(page, directionsURL, covers.directions);
  assert.equal(requests.filter(url => url === directionsURL).length, 2);
  console.log('Invalid image: fallback displayed and repaired image fetched on next visit');
  await context.close();

  replacements.clear();
  const blocked = await browser.newContext({serviceWorkers:'block', viewport:{width:1440,height:900}});
  page = await open(blocked, 'news');
  assert.ok((await currentCover(page, 'news')).includes('/assets/campus/autumn-wide-'));
  assert.equal(await currentCover(page, 'home'), covers.home);
  await blocked.close();
  assert.deepEqual(errors, []);
  console.log('Service worker blocked: normal image loading works');
  if (stress) await stressCache();
} finally {
  server.close();
  await browser.close();
}
