// CHROME_BIN=/path/to/chromium node tools/measure_content.mjs [site-root] [runs=5] [--photos|--pdf] > timings.json
// Requires playwright-core and python3. Each profile runs in an independent browser context.
import {chromium} from 'playwright-core';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';

const tests = process.argv.includes('--photos') ? ['photos'] : process.argv.includes('--pdf') ? ['pdf', 'intent'] : ['photos','pdf','intent'];
const [site, count] = process.argv.slice(2).filter(arg => !arg.startsWith('--'));
const root = site || fileURLToPath(new URL('..', import.meta.url));
const runs = Number(count ?? 5);
if (!Number.isInteger(runs) || runs < 1) throw Error('Expected a positive run count');
const devices = {
  mobile: {viewport:{width:390,height:844}, deviceScaleFactor:3, isMobile:true, hasTouch:true},
  desktop: {viewport:{width:1440,height:900}, deviceScaleFactor:1}
};
const network = {offline:false, latency:100, downloadThroughput:625000, uploadThroughput:250000};
const paper = 'tool-use';
const dwellMs = 2200;
const samples = {}, medians = {};
const server = spawn('python3', ['-B', fileURLToPath(new URL('preview.py', import.meta.url)),
  '--root', root, '--port', '0', '--cache-seconds', '600'], {stdio:['ignore','pipe','ignore']});
let browser, base;

async function tab(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const dev = await context.newCDPSession(page);
  await dev.send('Network.enable');
  await dev.send('Network.emulateNetworkConditions', network);
  return page;
}

async function photos(page) {
  await page.goto(base + '#members-photos', {waitUntil:'domcontentloaded'});
  return page.evaluate(async () => {
    const frame = () => new Promise(requestAnimationFrame);
    const images = [...document.querySelectorAll('#photoTrack img')];
    if (images.length !== 5) throw Error('Expected five group photos');
    const painted = images.map(async img => {
      while (!img.complete || !img.naturalWidth || !img.checkVisibility()) {
        if (performance.now() > 15000) throw Error('Photo did not load: ' + img.src);
        await frame();
      }
      await img.decode();
      await frame();
      await frame();
      return Math.round(performance.now());
    });
    const firstMs = await painted[0];
    // Offscreen images may be display:none while their links reserve the layout.
    const positions = images.map(img => img.parentElement.getBoundingClientRect().top);
    if (positions[0] >= innerHeight) throw Error('Browser did not scroll to the gallery');
    const row = positions.filter(y => Math.abs(positions[0] - y) < 2).length;
    const screen = positions.filter(y => y < innerHeight).length;
    const ready = await Promise.all(painted.slice(0, screen));
    return {firstMs, rowMs:Math.max(...ready.slice(0, row)), screenMs:Math.max(...ready)};
  });
}

async function pdf(page, href = base + 'assets/reader/index.html?paper=' + paper + '&lang=zh') {
  let ranges = 0;
  page.on('response', response => { if (response.status() === 206) ranges++; });
  await page.goto(href, {waitUntil:'domcontentloaded'});
  const firstMs = await page.evaluate(async () => {
    const frame = () => new Promise(requestAnimationFrame);
    const status = document.querySelector('#status');
    while (!status.hidden || !document.querySelector('.page[data-page-number="1"] canvas')?.width) {
      if (performance.now() > 15000 || !document.querySelector('#original').hidden) {
        throw Error('No first page: ' + status.textContent);
      }
      await frame();
    }
    await frame();
    await frame();
    return Math.round(performance.now());
  });
  return {firstMs, ranges};
}

function record(device, test, value) {
  const key = device + '/' + test;
  (samples[key] ??= []).push(value);
  console.error(samples[key].length, key, JSON.stringify(value));
}

async function run(device) {
  for (const test of tests) {
    const context = await browser.newContext(devices[device]);
    const errors = [];
    context.on('page', p => p.on('pageerror', error => errors.push(error.message)));
    try {
      const page = await tab(context);
      if (test === 'intent') {
        await page.goto(base + '#results-paper');
        const link = page.locator('.paper[data-paper="' + paper + '"] .paper-link');
        await link.scrollIntoViewIfNeeded();
        if (device === 'mobile') await link.focus();
        else await link.hover();
        await page.waitForTimeout(dwellMs);
        // New tab is throttled before navigation; do not measure an unthrottled popup.
        record(device, test, await pdf(await tab(context), await link.evaluate(a => a.href)));
      } else {
        const measure = test === 'photos' ? photos : pdf;
        record(device, test + '-cold', await measure(page));
        await page.waitForTimeout(500);
        record(device, test + '-repeat', await measure(await tab(context)));
      }
      if (errors.length) throw Error(errors.join('\n'));
    } finally {
      await context.close();
    }
  }
}

try {
  base = await Promise.race([once(server.stdout, 'data').then(([data]) => data.toString().trim()),
    once(server, 'exit').then(() => { throw Error('Preview server failed to start'); })]);
  browser = await chromium.launch({executablePath:process.env.CHROME_BIN, headless:true,
    args:['--disable-gpu','--no-zygote']});
  for (let i = 0; i < runs; i++) await Promise.all(Object.keys(devices).map(run));
  for (const [key, records] of Object.entries(samples)) {
    medians[key] = {};
    for (const field of Object.keys(records[0])) {
      const sorted = records.map(row => row[field]).sort((a,b) => a-b);
      medians[key][field] = (sorted[Math.floor((runs-1)/2)] + sorted[Math.floor(runs/2)]) / 2;
    }
  }
  console.log(JSON.stringify({browser:browser.version(), devices, network, runs, paper, dwellMs, medians, samples}, null, 2));
} finally {
  server.kill();
  await browser?.close();
}
