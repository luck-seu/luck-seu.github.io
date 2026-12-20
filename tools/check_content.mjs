// CHROME_BIN=/path/to/chromium node tools/check_content.mjs
// Count server transfers, including those initiated by the service worker.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const server = spawn('python3', ['-B', fileURLToPath(new URL('preview.py', import.meta.url)),
  '--port', '0', '--cache-seconds', '600']);
let browser, log = '';
const errors = [];
server.stderr.on('data', chunk => { log += chunk; });
const count = pattern => log.match(pattern)?.length || 0;
const pictures = /GET \/assets\/tuanjian\/\d-preview\.webp/g;
const originals = /GET \/assets\/tuanjian\/\d\.(jpg|png)/g;
const modules = /GET \/assets\/(pdfjs|reader)\/\S+\.(mjs|css)/g;
const papers = /GET \/assets\/papers\/pdf\/\S+\.pdf/g;
async function clearHTTP(page) {
  const session = await page.context().newCDPSession(page);
  await session.send('Network.clearBrowserCache');
  await session.detach();
}
async function gallery(page, base) {
  await page.goto(base + '#members-photos');
  await page.waitForFunction(() => [...document.querySelectorAll('#photoTrack img')].every(i => i.naturalWidth));
}
async function inventory(page) {
  return page.evaluate(async () => {
    const db = await new Promise(resolve => {
      const open = indexedDB.open('luck-content-v1');
      open.onsuccess = () => resolve(open.result);
    });
    const tx = db.transaction(['bodies','entries']);
    const keys = tx.objectStore('bodies').getAllKeys();
    const bodies = tx.objectStore('bodies').getAll();
    const total = tx.objectStore('entries').get('total');
    await new Promise(resolve => { tx.oncomplete = resolve; });
    db.close();
    return {keys:keys.result, total:total.result, sum:bodies.result.reduce((n, a) => n + a.byteLength, 0)};
  });
}
try {
  const base = (await once(server.stdout, 'data'))[0].toString().trim();
  browser = await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--disable-gpu','--no-zygote']});
  const context = await browser.newContext({viewport:{width:1440, height:900}});
  context.setDefaultTimeout(10000);
  context.on('page', page => page.on('pageerror', e => errors.push(e.message)));
  await context.addInitScript(() => Object.defineProperty(navigator, 'connection', {
    configurable:true, value:Object.assign(new EventTarget(), {effectiveType:'4g',downlink:12,rtt:40})
  }));

  const page = await context.newPage();
  await gallery(page, base);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  const expected = await page.evaluate(() => [...new Set([...document.querySelectorAll('.page img[loading][srcset]')]
    .map(img => img.srcset.split('?')[0].slice('assets/'.length)))].sort());
  const displays = /GET \/assets\/(?:research-\d|tuanjian\/\d-preview|papers\/[a-z0-9-]+-preview)\.webp/g;
  for (let i = 0; i < 100 && (await inventory(page)).keys.length < expected.length; i++) {
    await page.waitForTimeout(50);
  }
  assert.deepEqual((await inventory(page)).keys.sort(), expected);
  assert.equal(count(displays), expected.length, 'Shared images should transfer only once');
  assert.equal(count(pictures), 5);
  assert.equal(count(originals), 0);
  assert.equal(count(papers), 0);
  await clearHTTP(page);
  const repeat = await context.newPage();
  await gallery(repeat, base);
  assert.equal(count(pictures), 5, 'Gallery downloaded again after clearing HTTP cache');
  const link = repeat.locator('#photoTrack a').first();
  const warm = repeat.waitForResponse(r => r.url().endsWith('/tuanjian/1.jpg'));
  await link.hover();
  await warm;
  const [original] = await Promise.all([repeat.waitForEvent('popup'), link.click()]);
  await original.waitForFunction(() => document.images[0]?.naturalWidth);
  await original.close();
  assert.equal(count(originals), 1, 'Expected one transfer of the chosen original');
  await repeat.close();
  console.log('Gallery: five previews, no repeat traffic and one original');

  await page.goto(base + '#results-paper');
  const paper = page.locator('.paper[data-paper="tool-use"] .paper-link');
  await paper.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => performance.getEntriesByType('resource')
    .filter(e => /\.(mjs|css)\?v=/.test(e.name) && /\/(pdfjs|reader)\//.test(e.name)).length >= 6);
  assert.equal(count(papers), 0, 'An idle visit downloaded a paper');
  assert.equal(count(displays), expected.length, 'Display images were downloaded again after clearing HTTP cache');
  await paper.hover();
  await page.waitForFunction(() => performance.getEntriesByType('resource')
    .filter(e => e.name.includes('/tool-use.pdf')).length >= 3);
  await page.waitForTimeout(200);
  assert.equal(count(papers), 3, 'Unexpected PDF transfer on hover');
  assert.equal(count(modules), 6);
  await clearHTTP(page);
  const [reader] = await Promise.all([page.waitForEvent('popup'), paper.click()]);
  await reader.waitForFunction(() => document.querySelector('#status')?.hidden);
  assert.equal(count(papers), 3, 'The new tab repeated a PDF request');
  assert.equal(count(modules), 6, 'Reader modules not served from persistent storage');
  await reader.close();
  await page.bringToFront();
  await page.waitForLoadState('networkidle');
  const {keys, total, sum} = await inventory(page);
  assert.equal(total, sum);
  assert.ok(total < 40_000_000);
  assert.ok(keys.every(k => /\.webp$|\.pdf:\d+-\d+$|\.(mjs|css)$/.test(k)));
  console.log('Reader: hover reused after clearing HTTP cache.', keys.length, 'entries,', sum, 'bytes');
  // Fill this isolated profile to exactly 40 MB. The next new preview
  // should evict only the old fixture, preserving current entries.
  await page.evaluate(async total => {
    const db = await new Promise(resolve => {
      const open = indexedDB.open('luck-content-v1');
      open.onsuccess = () => resolve(open.result);
    });
    const tx = db.transaction(['entries', 'bodies'], 'readwrite');
    const meta = tx.objectStore('entries');
    // Simulate one missing preview now that every page has been warmed.
    const missing = 'research-4.webp';
    const entry = await new Promise(resolve => {
      const request = meta.get(missing);
      request.onsuccess = () => resolve(request.result);
    });
    meta.delete(missing);
    tx.objectStore('bodies').delete(missing);
    const size = 40_000_000 - total + entry.size;
    meta.put({size, version:'older', used:1}, 'old');
    meta.put(40_000_000, 'total');
    tx.objectStore('bodies').put(new ArrayBuffer(size), 'old');
    await new Promise(resolve => { tx.oncomplete = resolve; });
    db.close();
  }, total);
  assert.equal((await inventory(page)).sum, 40_000_000);
  await page.bringToFront();
  await page.goto(base + '#dir-agent');
  await page.waitForFunction(() => document.querySelector('#dir-agent img')?.naturalWidth);
  await page.waitForTimeout(200);
  const final = await inventory(page);
  assert.equal(final.sum, final.total);
  assert.ok(final.total < 40_000_000 && !final.keys.includes('old'));
  assert.ok(keys.every(key => final.keys.includes(key)));
  assert.ok(final.keys.includes('research-4.webp'));
  console.log('40 MB limit: evicted oldest fixture and retained recent entries.');
  await context.close();
  log = '';

  const blocked = await browser.newContext({serviceWorkers:'block'});
  const slow = await blocked.newPage();
  await slow.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', {configurable:true, value:Object.assign(new EventTarget(), {saveData:true})});
    Object.defineProperty(window, 'indexedDB', {get(){throw new DOMException('Blocked', 'SecurityError');}});
  });
  await slow.goto(base + '#results-paper');
  await slow.locator('.paper[data-paper="tool-use"] .paper-link').hover();
  await slow.waitForTimeout(350);
  assert.equal(count(papers), 0);
  assert.equal(count(modules), 0);
  await slow.goto(base + 'assets/reader/index.html?paper=tool-use');
  await slow.waitForFunction(() => document.querySelector('#status')?.hidden);
  assert.deepEqual(errors, []);
  console.log('Data saver: no speculative PDF or modules. Reader works without local storage.');
} finally {
  await browser?.close();
  server.kill();
}
