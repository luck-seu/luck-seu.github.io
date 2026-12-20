// CHROME_BIN=/path/to/chromium node tools/measure_weak.mjs [site-root] [runs=3] > weak.json
// Requires playwright-core and python3. Times in ms, decimal KB/s, one fresh context per cold visit.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const root = process.argv[2] || fileURLToPath(new URL('..', import.meta.url));
const runs = Number(process.argv[3] ?? 3);
if (!Number.isInteger(runs) || runs < 1) throw Error('Expected a positive run count');
const speeds = [100, 200, 300, 500, 1250];
const viewport = {width:1440, height:900};
const latency = 100;
const paths = {home:'#home', photos:'#members-photos', pdf:'assets/reader/index.html?paper=tool-use&lang=zh'};
const server = spawn('python3', ['-B', fileURLToPath(new URL('preview.py', import.meta.url)),
  '--root', root, '--port', '0', '--cache-seconds', '600'], {stdio:['ignore','pipe','ignore']});
let browser, base;

async function visit(speed, route) {
  // A worker's own fetches may bypass page-level throttling. Enable workers
  // only for the PDF test that also exercises a real warm second tab.
  const context = await browser.newContext({viewport, serviceWorkers:route === 'pdf' ? 'allow' : 'block'});
  const errors = [];
  async function measure() {
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline:false, latency, downloadThroughput:speed * 1000, uploadThroughput:250000
    });
    await page.addInitScript(({speed, latency, route}) => {
      const connection = Object.assign(new EventTarget(), {
        downlink:speed * .008, rtt:latency, effectiveType:speed < 150 ? '3g' : '4g', saveData:false
      });
      Object.defineProperty(navigator, 'connection', {value:connection, configurable:true});
      if (route !== 'home') return;
      // The title can become readable before DOMContentLoaded.
      requestAnimationFrame(function check() {
        const title = document.querySelector('#page-home.active .hero-copy');
        if (title?.checkVisibility({checkVisibilityCSS:true}) && getComputedStyle(title).opacity >= .85) {
          requestAnimationFrame(() => requestAnimationFrame(() => performance.mark('titlePaint')));
        } else if (performance.now() < 30000) requestAnimationFrame(check);
      });
    }, {speed, latency, route});
    await page.goto(base + paths[route], {waitUntil:'domcontentloaded'});
    return page.evaluate(async route => {
      const frame = () => new Promise(requestAnimationFrame);
      const now = () => Math.round(performance.now());
      function visible(el) {
        if (!el?.checkVisibility({checkVisibilityCSS:true, checkOpacity:true})) return false;
        const r = el.getBoundingClientRect();
        return r.top < innerHeight && r.bottom > 0 && r.left < innerWidth && r.right > 0;
      }
      async function painted(selector) {
        while (now() < 40000) {
          const el = document.querySelector(selector);
          if (visible(el) && (el.naturalWidth || el.tagName === 'CANVAS' && el.width &&
              document.querySelector('#status').hidden) && getComputedStyle(el).opacity >= .995) {
            if (el.decode) await el.decode();
            await frame();
            await frame();
            if (visible(el)) return now();
          }
          await frame();
        }
        throw Error('Not visible: ' + selector);
      }
      if (route === 'photos') {
        const times = await Promise.all([1,2,3,4,5].map(i => painted('#photoTrack a:nth-child(' + i + ') img')));
        return {firstMs:times[0], allMs:Math.max(...times)};
      }
      if (route === 'pdf') {
        const firstMs = await painted('.page[data-page-number="1"] canvas');
        const requests = performance.getEntriesByType('resource').filter(r => r.name.includes('/tool-use.pdf'));
        return {firstMs, requests:requests.length, pdfBytes:requests.reduce((n, r) => n + r.encodedBodySize, 0)};
      }
      const coverMs = await painted('#page-home.active .campus-photo img.ready');
      const titleMs = Math.round(performance.getEntriesByName('titlePaint')[0].startTime);
      // Immediate switch with no hover or intentional dwell to warm the news image.
      const start = now();
      document.querySelector('.footer-links a[data-nav="news"]').click();
      const newsMs = await painted('#page-news.active .campus-photo img.ready') - start;
      return {titleMs, coverMs, newsMs};
    }, route);
  }
  try {
    const result = await measure();
    if (route === 'pdf') {
      const repeat = await measure();
      result.repeatMs = repeat.firstMs;
      result.repeatRequests = repeat.requests;
    }
    if (errors.length) throw Error(errors.join('\n'));
    return result;
  } finally { await context.close(); }
}

try {
  base = await Promise.race([once(server.stdout, 'data').then(([data]) => data.toString().trim()),
    once(server, 'exit').then(() => { throw Error('Preview server failed to start'); })]);
  browser = await chromium.launch({executablePath:process.env.CHROME_BIN, args:['--disable-gpu','--no-zygote']});
  const samples = {}, medians = {};
  await Promise.all(speeds.map(async speed => {
    for (let i = 1; i <= runs; i++) {
      for (const route of Object.keys(paths)) {
        const key = speed + '/' + route;
        const row = await visit(speed, route);
        (samples[key] ??= []).push(row);
        console.error(i, key, JSON.stringify(row));
      }
    }
  }));
  for (const [key, rows] of Object.entries(samples)) {
    medians[key] = {};
    for (const field of Object.keys(rows[0])) {
      const sorted = rows.map(r => r[field]).sort((a,b) => a-b);
      medians[key][field] = (sorted[Math.floor((runs-1)/2)] + sorted[Math.floor(runs/2)]) / 2;
    }
  }
  console.log(JSON.stringify({browser:browser.version(), viewport, latency, speeds, runs, medians, samples}, null, 2));
} finally {
  server.kill();
  await browser?.close();
}
