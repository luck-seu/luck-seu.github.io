// Run with playwright-core and CHROME_BIN set to a local Chromium executable.
// node tools/measure_performance.mjs [site-root] [runs=5] [--covers-only] > results.json
// --covers-only compares the five covers on three displays plus two direct section links.
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { once } from 'node:events';

const coversOnly = process.argv.includes('--covers-only');
const [site, count] = process.argv.slice(2).filter(arg => arg !== '--covers-only');
const root = resolve(site || fileURLToPath(new URL('..', import.meta.url)));
const runs = Number(count ?? 5);
if (!Number.isInteger(runs) || runs < 1) throw Error('Expected a positive run count');
const types = {'.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript',
  '.svg':'image/svg+xml', '.webp':'image/webp', '.png':'image/png', '.jpg':'image/jpeg',
  '.json':'application/json', '.woff2':'font/woff2'};
const cache = new Map();
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const file = resolve(root, path === '/' ? 'index.html' : '.' + path);
  const ext = extname(file);
  if (!file.startsWith(root + sep) || !types[ext]) return res.writeHead(404).end();
  try {
    const gzip = ['.html', '.css', '.js', '.svg', '.json'].includes(ext);
    if (!cache.has(file)) {
      const bytes = readFileSync(file);
      cache.set(file, gzip ? gzipSync(bytes) : bytes);
    }
    const data = cache.get(file);
    res.writeHead(200, {'Content-Type': types[ext], 'Content-Length': data.length,
      'Cache-Control':'public,max-age=600', ...(gzip && {'Content-Encoding':'gzip'})});
    res.end(data);
  } catch { res.writeHead(404).end(); }
});
const browser = await chromium.launch({executablePath:process.env.CHROME_BIN, headless:true,
  args:['--disable-gpu','--no-zygote']});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const base = 'http://127.0.0.1:' + server.address().port + '/#';
const profile = {mobile: {width:390, height:844, dpr:3}, desktop: {width:1440, height:900, dpr:1}};
if (coversOnly) profile.retina = {width:1440, height:900, dpr:2};
const network = {offline:false, latency:100, downloadThroughput:5e6 / 8, uploadThroughput:2e6 / 8};

async function withPage(device, measure) {
  const {width, height, dpr} = profile[device];
  const mobile = device === 'mobile';
  const page = await browser.newPage({viewport:{width,height}, deviceScaleFactor:dpr,
    isMobile:mobile, hasTouch:mobile, reducedMotion:'no-preference'});
  try {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const cdp = await page.context().newCDPSession(page);
    const result = await measure(page, cdp, mobile);
    if (errors.length) throw Error(errors.join('\n'));
    return result;
  } finally { await page.close(); }
}

async function cold(device, route, lang = 'en') {
  return withPage(device, async (page, cdp) => {
    const covers = new Set();
    const paperImages = new Set();
    let cancelled = 0;
    page.on('request', request => {
      if (request.url().includes('/assets/campus/')) covers.add(request);
      if (request.resourceType() === 'image' && request.url().includes('/assets/papers/')) paperImages.add(request.url());
    });
    page.on('requestfailed', request => {
      if (covers.has(request) && request.failure()?.errorText === 'net::ERR_ABORTED') cancelled++;
    });
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', network);
    // A deferred script may finish after the title is already legible.
    if (route === 'home' || route === 'news') {
      await page.addInitScript(({route, lang}) => {
        localStorage.setItem('luck-lang', lang);
        function checkTitle() {
          const copy = document.querySelector('#page-' + route + '.active .hero-copy');
          if (copy?.checkVisibility({checkVisibilityCSS:true}) && getComputedStyle(copy).opacity >= .85) {
            performance.mark('readable-title');
          } else if (performance.now() < 12000) requestAnimationFrame(checkTitle);
        }
        requestAnimationFrame(checkTitle);
      }, {route, lang});
    }
    await page.goto(base + (route === 'rapid' ? 'home' : route), {waitUntil:'domcontentloaded'});
    const result = await page.evaluate(async route => {
      const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
      const frame = () => new Promise(requestAnimationFrame);
      let start = 0;
      if (route === 'rapid') {
        await pause(160);
        for (const name of ['results','directions','members']) {
          document.querySelector('.footer-links [data-nav="' + name + '"]').click();
          if (name !== 'members') await pause(220);
        }
        start = performance.now();
      }
      function onScreen(el) {
        if (!el?.checkVisibility({checkVisibilityCSS:true, checkOpacity:true})) return false;
        const rect = el.getBoundingClientRect();
        return rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth &&
          rect.width > 0 && rect.height > 0;
      }
      // Keep the opacity timestamp and measure a paint opportunity after decoding.
      async function visible(selector) {
        while (performance.now() - start < 12000) {
          const img = document.querySelector(selector);
          if (img?.complete && img.naturalWidth && img.currentSrc && onScreen(img) &&
              getComputedStyle(img).opacity >= .995) {
            const src = img.currentSrc;
            const visible = Math.round(performance.now() - start);
            await img.decode();
            await frame();
            await frame();
            if (src !== img.currentSrc || !img.matches(selector) || !onScreen(img)) continue;
            const timing = performance.getEntriesByName(src).at(-1);
            return {visible, decodedFrame:Math.round(performance.now() - start), bytes:timing?.encodedBodySize,
              transfer:timing && Math.round(timing.responseEnd - start),
              file:new URL(img.currentSrc).pathname.split('/').pop()};
          }
          await frame();
        }
        throw Error('Image never visible on ' + location.hash + ': ' + selector);
      }
      const sectionImage = route === 'home-research' ? '.research-slide.is-current img' :
        route === 'members-photos' ? '#members-photos .photo-track img' : null;
      const [main, paper] = await Promise.all([
        visible(sectionImage || '.page.active .campus-photo img'),
        route === 'results' || route === 'results-paper' ? visible('.paper-figure img') : null
      ]);
      const title = performance.getEntriesByName('readable-title')[0];
      const fontBytes = performance.getEntriesByType('resource')
        .filter(entry => entry.name.includes('/assets/fonts/'))
        .reduce((sum, entry) => sum + entry.encodedBodySize, 0);
      return {firstFrameMs:main.decodedFrame, firstSource:'full',
        visibleMs:main.visible, decodedFrameMs:main.decodedFrame, transferEndMs:main.transfer, file:main.file, bytes:main.bytes,
        ...(title && {titleMs:Math.round(title.startTime), fontBytes}),
        ...(paper && {firstPaperMs:paper.visible, firstPaperFrameMs:paper.decodedFrame})};
    }, route);
    return {...result, coverRequests:covers.size, cancelledCovers:cancelled, paperImageRequests:paperImages.size};
  });
}

// Trace the opening only. A desktop hover starts after a 90 ms dwell.
async function motion(device) {
  return withPage(device, async (page, cdp, mobile) => {
    await page.goto(base + 'home');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(600);
    let layouts = 0;
    cdp.on('Tracing.dataCollected', ({value}) => {
      layouts += value.filter(e => e.name === 'Layout' && e.ph === 'X').length;
    });
    await cdp.send('Tracing.start', {categories:'devtools.timeline', transferMode:'ReportEvents'});
    const opener = page.locator(mobile ? '#navToggle' : '.nav-link[data-nav="results"]');
    if (mobile) await opener.tap();
    else await opener.hover();
    await page.waitForTimeout(700);
    const done = once(cdp, 'Tracing.tracingComplete');
    await cdp.send('Tracing.end');
    await done;
    if (await opener.getAttribute('aria-expanded') !== 'true') throw Error('Menu failed to open');
    await page.keyboard.press('Escape');
    if (!mobile) await page.mouse.move(1, 1);
    await page.waitForTimeout(500);
    await cdp.send('Emulation.setCPUThrottlingRate', {rate:4});
    const frames = await page.evaluate(async () => {
      const frame = () => new Promise(requestAnimationFrame);
      async function p95(update) {
        let prev = await frame();
        const samples = [];
        for (let i = 1; i <= 80; i++) {
          update?.(i / 80);
          const now = await frame();
          samples.push(now - prev);
          prev = now;
        }
        return +samples.sort((a,b) => a-b)[Math.ceil(samples.length * .95) - 1].toFixed(2);
      }
      const y = document.getElementById('home-research').getBoundingClientRect().top + scrollY - 96;
      const scrollP95Ms = await p95(f => scrollTo({top:y*f, behavior:'instant'}));
      await new Promise(resolve => setTimeout(resolve, 300));
      // Skip the idle part of the five-second clock, keeping its real finish handler and transition.
      const clock = document.getAnimations().find(a => a.effect.target?.matches('.research-timer'));
      if (clock?.playState !== 'running') throw Error('Research clock did not start');
      const slide = document.querySelector('.research-slide.is-current');
      clock.currentTime = clock.effect.getTiming().duration - 180;
      const rotationP95Ms = await p95();
      if (slide.classList.contains('is-current')) throw Error('Automatic rotation failed');
      return {scrollP95Ms, rotationP95Ms};
    });
    return {menuLayouts:layouts, ...frames};
  });
}

const output = {browser:browser.version(), profile, network, runs, medians:{}, samples:{}};
async function runCases(device, cases, run) {
  for (const test of cases) {
    const [route, lang] = test.split(':');
    const key = device + '/' + test;
    const value = await (route === 'motion' ? motion(device) : cold(device, route, lang));
    (output.samples[key] ??= []).push(value);
    console.error(run, key, JSON.stringify(value));
  }
}
try {
  for (let i=0; i<runs; i++) {
    if (coversOnly) {
      // Each device runs in a fresh context with its own network emulation.
      const covers = ['home','news','directions','results','members'];
      const sections = [...covers,'home-research','members-photos'];
      await Promise.all(Object.keys(profile).map(device =>
        runCases(device, device === 'retina' ? covers : sections, i+1)));
      continue;
    }
    for (const device of Object.keys(profile)) {
      const routes = ['home','news','directions','results','results-paper','members','home-research','rapid'];
      const cases = device === 'mobile' ? [...routes,'home:zh','news:zh','motion'] : [...routes,'motion'];
      await runCases(device, cases, i+1);
    }
  }
  for (const [key, samples] of Object.entries(output.samples)) {
    output.medians[key] = {};
    for (const field of Object.keys(samples[0])) {
      if (typeof samples[0][field] !== 'number') continue;
      const values = samples.map(s => s[field]).sort((a,b) => a-b);
      output.medians[key][field] = (values[Math.floor((runs-1)/2)] + values[Math.floor(runs/2)]) / 2;
    }
  }
  console.log(JSON.stringify(output, null, 2));
} finally {
  await browser.close();
  server.close();
}
