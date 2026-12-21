// CHROME_BIN=/path/to/chromium node tools/measure_scroll.mjs site-root [runs=5] > scroll.json
// Cold home visits. Times and font traffic are relative to the instant scroll.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const root = process.argv[2];
const runs = Number(process.argv[3] ?? 5);
if (!root || !Number.isInteger(runs) || runs < 1) throw Error('Expected site-root [positive run count]');
const viewport = {width:1440, height:900};
const speeds = [100, 300, 500], languages = ['en', 'zh'], latency = 100;
const server = spawn('python3', ['-B', fileURLToPath(new URL('preview.py', import.meta.url)),
  '--root', root, '--port', '0', '--cache-seconds', '600'], {stdio:['ignore','pipe','ignore']});
let browser, base;

async function measure() {
  const now = () => performance.now();
  const frame = () => new Promise(requestAnimationFrame);
  const shifts = [];
  const observer = new PerformanceObserver(list => shifts.push(...list.getEntries()));
  observer.observe({type:'layout-shift'});
  const section = document.querySelector('#home-research');
  const image = section.querySelector('.research-slide.is-current img');
  const boxes = section.querySelectorAll('h2, .research-tab, .research-media, .is-current .research-caption');
  const positions = () => [...boxes].flatMap(el => {
    const {left, top, right, bottom} = el.getBoundingClientRect();
    return [left, top, right, bottom];
  });
  const distance = (a, b) => Math.max(...a.map((value, i) => Math.abs(value - b[i])));
  await new Promise(resolve => setTimeout(resolve, Math.max(0, 900 - now())));
  const start = now();
  section.scrollIntoView({behavior:'instant', block:'start'});
  const initial = positions();
  let painted, fonts, atPaint, shiftPx = 0, postPaintShiftPx = 0;
  function visible() {
    const r = image.getBoundingClientRect();
    return image.naturalWidth && image.checkVisibility({checkOpacity:true, checkVisibilityCSS:true}) &&
      r.width > 0 && r.height > 0 && r.top < innerHeight && r.bottom > 0 && r.left < innerWidth && r.right > 0;
  }
  async function paint() {
    while (!image.complete || !visible()) await frame();
    await image.decode();
    await frame();
    await frame();
    if (!visible()) throw Error('Blank research image after decode');
    painted = now();
    atPaint = positions();
  }
  async function settleFonts() {
    while (document.documentElement.classList.contains('intro-fonts')) await frame();
    await frame();
    await document.fonts.ready;
    await frame();
    await frame();
    fonts = now();
  }
  async function track() {
    do {
      await frame();
      if (now() - start > 30000) throw Error('Image or full fonts did not arrive');
      const current = positions();
      shiftPx = Math.max(shiftPx, distance(initial, current));
      if (painted) {
        if (!visible()) throw Error('Research image disappeared during font swap');
        postPaintShiftPx = Math.max(postPaintShiftPx, distance(atPaint, current));
      }
    } while (!painted || !fonts);
  }
  await Promise.all([paint(), settleFonts(), track()]);
  shifts.push(...observer.takeRecords());
  observer.disconnect();
  // Maximum layout shift session, with a 1 s gap and 5 s window limit.
  function cls(since) {
    let first = -Infinity, last = -Infinity, total = 0, peak = 0;
    for (const {startTime:t, hadRecentInput, value} of shifts) {
      if (hadRecentInput || t < since) continue;
      if (t - last >= 1000 || t - first >= 5000) { first = t; total = 0; }
      last = t;
      total += value;
      peak = Math.max(peak, total);
    }
    return peak;
  }
  return {start, painted, file:image.currentSrc, fontsReadyMs:Math.round(fonts - start),
    shiftPx, postPaintShiftPx, cls:cls(start), postPaintCls:cls(painted)};
}

async function visit(speed, lang) {
  // Freeze automatic rotation so late font swaps are measured on the same slide.
  const context = await browser.newContext({viewport, serviceWorkers:'block', reducedMotion:'reduce'});
  try {
    const page = await context.newPage();
    const errors = [], requests = new Map();
    page.on('pageerror', error => errors.push(error.message));
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Performance.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline:false, latency, downloadThroughput:speed * 1000, uploadThroughput:250000
    });
    cdp.on('Network.requestWillBeSent', ({requestId, request, timestamp, type}) => {
      if (type === 'Fetch') return; // Exclude the cache-only copy used for future visits.
      const name = new URL(request.url).pathname.split('/').pop();
      const font = /^(inter-latin|mona-sans-latin|noto-sans-sc-site)\.woff2$/.test(name);
      if (font || /^research-4\.(webp|jpg)$/.test(name)) {
        requests.set(requestId, {name, font, url:request.url, timestamp, chunks:[]});
      }
    });
    // WOFF2 is served as-is. Count partial transfers, including fonts still in flight.
    cdp.on('Network.dataReceived', ({requestId, timestamp, dataLength}) => {
      requests.get(requestId)?.chunks.push({timestamp, dataLength});
    });
    await page.addInitScript(({speed, latency, lang}) => {
      localStorage.setItem('luck-lang', lang);
      const connection = Object.assign(new EventTarget(), {downlink:speed * .008, rtt:latency,
        effectiveType:speed < 150 ? '3g' : '4g', saveData:false});
      Object.defineProperty(navigator, 'connection', {value:connection, configurable:true});
    }, {speed, latency, lang});
    await page.goto(base + '#home', {waitUntil:'domcontentloaded'});
    const {start, painted, file, ...result} = await page.evaluate(measure);
    const {metrics} = await cdp.send('Performance.getMetrics');
    const origin = metrics.find(m => m.name === 'NavigationStart').value;
    const ms = ts => 1000 * (ts - origin);
    const during = ts => ms(ts) >= start && ms(ts) <= painted;
    const rows = [...requests.values()];
    const fonts = rows.filter(r => r.font), images = rows.filter(r => !r.font);
    if (errors.length) throw Error(errors.join('\n'));
    if (images.length !== 1 || images[0].url !== file || images[0].name !== 'research-4.webp') {
      throw Error('Unexpected research requests: ' + images.map(r => r.name));
    }
    if (!fonts.length || new Set(fonts.map(r => r.name)).size !== fonts.length) {
      throw Error('Missing or duplicate body fonts: ' + fonts.map(r => r.name));
    }
    const bytes = chunks => chunks.reduce((sum, c) => sum + c.dataLength, 0);
    const chunks = fonts.flatMap(r => r.chunks);
    return {scrollMs:Math.round(start), decodedFrameMs:Math.round(painted - start),
      imageRequests:images.length, imageBytes:bytes(images[0].chunks),
      imageRequestMs:Math.round(ms(images[0].timestamp) - start),
      firstFontMs:Math.round(ms(fonts[0].timestamp) - start),
      fontRequestsBeforeFrame:fonts.filter(r => during(r.timestamp)).length,
      fontBytesBeforeFrame:bytes(chunks.filter(c => during(c.timestamp))),
      fontRequests:fonts.length, fontBytes:bytes(chunks), ...result};
  } finally { await context.close(); }
}

try {
  base = await Promise.race([once(server.stdout, 'data').then(([data]) => data.toString().trim()),
    once(server, 'exit').then(() => { throw Error('Preview server failed to start'); })]);
  browser = await chromium.launch({executablePath:process.env.CHROME_BIN, args:['--disable-gpu','--no-zygote']});
  const samples = {}, medians = {};
  await Promise.all(speeds.map(async speed => {
    for (let i = 1; i <= runs; i++) {
      for (const lang of languages) {
        const key = speed + '/' + lang;
        const row = await visit(speed, lang);
        (samples[key] ??= []).push(row);
        console.error(i, key, JSON.stringify(row));
      }
    }
  }));
  for (const [key, rows] of Object.entries(samples)) {
    medians[key] = {};
    for (const field of Object.keys(rows[0])) {
      const sorted = rows.map(r => r[field]).sort((a,b) => a - b);
      medians[key][field] = (sorted[Math.floor((runs-1)/2)] + sorted[Math.floor(runs/2)]) / 2;
    }
  }
  console.log(JSON.stringify({browser:browser.version(), viewport, latency, speeds, languages,
    reducedMotion:'reduce', runs, medians, samples}, null, 2));
} finally {
  server.kill();
  await browser?.close();
}
