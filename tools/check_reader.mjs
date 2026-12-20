// CHROME_BIN=/path/to/chromium node tools/check_reader.mjs [extracted-offline-zip-folder]
// Requires playwright-core and python3. All HTTP requests target a temporary loopback server.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';

const manifest = await readFile(new URL('../assets/papers/pdf/sources.csv', import.meta.url), 'utf8');
const papers = manifest.trim().split(/\r?\n/).slice(1).map(line => {
  const [file, count] = line.split(',');
  return [file.replace(/\.pdf$/, ''), Number(count)];
});
const server = spawn('python3', ['-B', fileURLToPath(new URL('preview.py', import.meta.url)),
  '--port', '0', '--cache-seconds', '600'], {stdio:['ignore', 'pipe', 'ignore']});
const reader = 'assets/reader/index.html?paper=';
const sample = 'tool-use';
const errors = [];
let browser, base;

async function open(context, url) {
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror', e => errors.push(e.message));
  const downloads = [];
  page.on('response', r => {
    if (new URL(r.url()).pathname.endsWith('.pdf')) downloads.push([r.status(), r.request().headers().range]);
  });
  await page.goto(url);
  await page.waitForFunction(() => document.querySelector('#status').hidden ||
    !document.querySelector('#original').hidden);
  assert.equal(await page.isHidden('#status'), true, 'Could not render ' + url);
  await page.locator('.page[data-page-number="1"] canvas').waitFor();
  assert.equal(await page.getAttribute('#fit', 'aria-pressed'), 'true');
  return {page, downloads};
}

async function controls(page) {
  const zoom = await page.textContent('#percentage');
  await page.click('#more');
  assert.notEqual(await page.textContent('#percentage'), zoom);
  await page.click('#fit');
  await page.click('#rotate');
  await page.waitForFunction(() => {
    const first = document.querySelector('.page');
    return first.offsetWidth > first.offsetHeight;
  });
  await page.click('#thumbnails');
  await page.locator('#sidebar button canvas').first().waitFor();
  await page.click('#thumbnails');
  await page.click('#search');
  await page.fill('#query', 'tool');
  await page.press('#query', 'Enter');
  await page.waitForFunction(() => /\/[1-9]/.test(document.getElementById('matches').textContent));
}

async function fallback(mode) {
  const context = await browser.newContext({serviceWorkers:'block'});
  const file = await readFile(new URL('../assets/papers/pdf/' + sample + '.pdf', import.meta.url));
  let partial = 0, full = 0;
  await context.route('**/*.pdf*', async route => {
    const range = route.request().headers().range;
    if (range && mode === 'late failure') {
      if (!partial++) return route.continue();
      return route.fulfill({status:503});
    }
    full++;
    return route.fulfill({status:200, contentType:'application/pdf', body:file});
  });
  const {page} = await open(context, base + reader + sample);
  assert.equal(full, 1, mode + ' should download only one complete response');
  if (mode === 'late failure') assert.ok(partial > 1);
  await page.close();
  await context.close();
}

try {
  base = (await once(server.stdout, 'data'))[0].toString().trim();
  browser = await chromium.launch({executablePath:process.env.CHROME_BIN, args:['--disable-gpu','--no-zygote']});
  const context = await browser.newContext({viewport:{width:1440, height:900}});
  for (const [id, count] of papers) {
    const {page, downloads} = await open(context, base + reader + id + '&lang=zh');
    assert.equal(await page.textContent('#pages'), '/ ' + count);
    assert.equal(await page.getAttribute('#download', 'download'), id + '.pdf');
    if (id === sample) {
      // On localhost the viewer may have requested an adjacent page by
      // now. Check just the three first-page requests issued by openPaper.
      const ranges = downloads.slice(0, 3).map(([,range]) => range.slice(6).split('-').map(Number));
      const bytes = ranges.reduce((n, [a, b]) => n + b - a + 1, 0);
      assert.equal(ranges.length, 3, 'Expected three coalesced ranges for Tool-Use');
      assert.ok(bytes <= 256 * 1024, 'Tool-Use first page exceeded 256 KiB');
    }
    await page.fill('#pageNumber', String(count));
    await page.press('#pageNumber', 'Enter');
    await page.locator('.page[data-page-number="' + count + '"] canvas').waitFor();
    assert.ok(downloads.length && downloads.every(([status]) => status === 206), id + ' did not use ranges');
    const ranges = downloads.map(([,range]) => range.slice(6).split('-').map(Number)).sort((a,b) => a[0] - b[0]);
    assert.ok(ranges.every(([start], i) => !i || ranges[i-1][1] < start), id + ' overlapping ranges');
    console.log(id, 'pages 1 and', count, 'ok,', downloads.length, 'ranges');
    await page.close();
  }
  // A new reader must still render from persisted data without the HTTP cache.
  const session = await context.newCDPSession(await context.newPage());
  await session.send('Network.clearBrowserCache');
  const {page, downloads} = await open(context, base + reader + sample + '&lang=en');
  assert.deepEqual(downloads, [], 'The first page should be cached');
  await controls(page);
  await context.close();
  await fallback('no range support');
  await fallback('late failure');
  if (process.argv[2]) {
    const path = pathToFileURL(resolve(process.argv[2], 'assets/reader/index.html'));
    const offline = await browser.newContext({offline:true});
    const {page} = await open(offline, path.href + '?paper=' + sample + '&lang=en');
    await controls(page);
    await offline.close();
  }
  assert.deepEqual(errors, []);
  console.log('Reader checks passed.');
} finally {
  await browser?.close();
  server.kill();
}
