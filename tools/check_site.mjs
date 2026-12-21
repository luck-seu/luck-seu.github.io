// Run with playwright-core and CHROME_BIN set to a local Chromium executable.
// node tools/check_site.mjs [site-root]
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = resolve(process.argv[2] || fileURLToPath(new URL('..', import.meta.url)));
const types = {'.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript',
  '.svg':'image/svg+xml', '.webp':'image/webp', '.png':'image/png', '.jpg':'image/jpeg',
  '.json':'application/json', '.woff2':'font/woff2'};
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const file = resolve(root, path === '/' ? 'index.html' : '.' + path);
  const type = types[extname(file)];
  if (!file.startsWith(root + sep) || !type) return res.writeHead(404).end();
  try {
    const data = await readFile(file);
    res.writeHead(200, {'Content-Type': type}).end(data);
  } catch { res.writeHead(404).end(); }
});
const browser = await chromium.launch({executablePath:process.env.CHROME_BIN, headless:true,
  args:['--disable-gpu','--no-zygote']});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const base = 'http://127.0.0.1:' + server.address().port + '/';

async function check(mobile, hash, test) {
  const viewport = mobile ? {width:390,height:844} : {width:1440,height:900};
  const page = await browser.newPage({viewport, deviceScaleFactor:mobile ? 3 : 1,
    isMobile:mobile, hasTouch:mobile, reducedMotion:'reduce', serviceWorkers:'block'});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(8000);
  await page.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
  console.log(viewport.width, hash);
  try {
    const value = await test(page, base + '#' + hash);
    assert.deepEqual(errors, []);
    return value;
  } finally { await page.close(); }
}

// Hold requests until assertions on the intermediate page state have finished.
async function hold(page, pattern, fail = false) {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route(base + pattern, async route => {
    await gate;
    if (fail) await route.abort();
    else await route.continue();
  });
  return release;
}

async function checkFilter(page, kind) {
  await page.locator('#page-results.active #results-' + kind).waitFor();
  for (const selector of ['.nav-link', '.footer-links a']) {
    const current = page.locator(selector + '[aria-current="page"]');
    assert.equal(await current.count(), 1);
    assert.equal(await current.getAttribute('data-nav'), 'results');
  }
  const filters = await page.locator('.filter-btn').evaluateAll(buttons => buttons.map(button =>
    [button.dataset.filter, button.classList.contains('active'), button.getAttribute('aria-pressed')]));
  for (const [name, active, pressed] of filters) {
    assert.equal(active, name === kind, name + ' highlight');
    assert.equal(pressed, String(name === kind), name + ' aria-pressed');
  }
  const visible = await page.locator('[data-results-kind]:visible').evaluateAll(groups =>
    groups.map(group => group.dataset.resultsKind));
  assert.deepEqual([...new Set(visible)], [kind]);
}

async function staticResults(page, url) {
  const kind = url.split('-').at(-1);
  const release = await hold(page, 'script.js*', kind === 'project');
  try {
    await page.goto(url, {waitUntil:'commit'});
    // The deferred script is still pending when the static fallback becomes visible.
    await page.waitForFunction(() => performance.now() > 1200 && !document.documentElement.classList.contains('i18n-boot'));
    await checkFilter(page, kind);
  } finally { release(); }
  await page.waitForLoadState('domcontentloaded');
  await checkFilter(page, kind);
  if (kind === 'award') {
    await page.locator('#results-project').click();
    await checkFilter(page, 'project');
    await page.locator('[data-lang-opt="zh"]').click();
    await page.locator('#results-paper').click();
    await checkFilter(page, 'paper');
    const link = page.locator('#page-results [data-paper="tool-use"] a.paper-link');
    assert.match(await link.getAttribute('href'), /paper=tool-use&lang=zh$/);
    await page.locator('[data-lang-opt="en"]').click();
    assert.match(await link.getAttribute('href'), /paper=tool-use&lang=en$/);
    await page.locator('.figure-zoom').first().click();
    await page.locator('#paperViewer[open] img').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('#paperViewer').waitFor({state:'hidden'});
  } else {
    // No deferred script. Browser history still needs to restore the paper tab.
    await page.evaluate(() => { location.hash = 'results'; });
    await page.locator('#results-paper.active').waitFor();
    await checkFilter(page, 'paper');
  }
}

async function paperRequests(page, url) {
  const requested = [];
  page.on('request', r => {
    if (r.resourceType() === 'image' && r.url().includes('/assets/papers/')) requested.push(r.url());
  });
  const release = await hold(page, 'assets/campus/*');
  let early;
  try {
    await page.goto(url, {waitUntil:'domcontentloaded'});
    await checkFilter(page, 'paper');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => {
      const shown = document.querySelectorAll('#page-results .paper-figure:not(.await-cover) img');
      return shown.length && [...shown].every(img => img.complete && img.naturalWidth);
    });
    assert.ok(await page.locator('#page-results .paper-figure.await-cover').count(), 'No previews deferred');
    early = requested.slice().sort();
    assert.ok(early.length === 1, 'Unexpected number of previews before cover: ' + early.length);
  } finally { release(); }
  await page.locator('#page-results .campus-photo img.ready').waitFor();
  await page.locator('#page-results .paper-figure').last().scrollIntoViewIfNeeded();
  await page.waitForFunction(() => [...document.querySelectorAll('#page-results .paper-figure img')].at(-1)?.naturalWidth);
  assert.ok(requested.length > early.length, 'Deferred previews did not load');
  return early;
}

async function newsCover(page, url) {
  const wide = page.viewportSize().width === 1440;
  const requested = [];
  page.on('request', r => {
    if (r.url().startsWith(base + 'assets/campus/')) requested.push(r.url());
  });
  const image = page.locator('#page-news.active .campus-photo img.ready');
  const release = await hold(page, 'assets/campus/autumn-*');
  const hero = page.locator('#page-news .page-hero');
  try {
    await page.goto(url, {waitUntil:'domcontentloaded'});
    await hero.locator('h1').waitFor();
    assert.equal(await hero.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(25, 36, 58)');
    assert.equal(await hero.locator('.campus-photo > *').count(), 1);
    assert.equal(await hero.locator('.campus-photo img').evaluate(el => getComputedStyle(el).opacity), '0');
    assert.equal(await image.count(), 0);
    assert.equal(requested.length, 1, 'Other covers started before News was ready');
  } finally { release(); }
  await image.waitFor();
  assert.equal(await image.evaluate(el => getComputedStyle(el).opacity), '1');
  const src = await image.evaluate(img => img.currentSrc);
  assert.equal(requested[0], src, 'The selected cover has to load first');
  assert.equal(requested.filter(url => url.includes('/autumn-')).length, 1);
  assert.match(new URL(src).pathname, wide ? /\/autumn-wide-\d+\.webp$/ : /\/autumn-\d+\.webp$/);
  if (!wide) return;

  await page.route(base + 'assets/campus/autumn-wide-*', route => route.abort());
  await page.reload();
  await image.waitFor();
  assert.match(await image.evaluate(img => new URL(img.currentSrc).pathname), /\/autumn-\d+\.webp$/);
  assert.equal(requested.filter(url => url.includes('/autumn-')).length, 3, 'A missing wide cover should retry the original once');
}

async function warmNews(page, url) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', {value:{downlink:12,effectiveType:'4g'}, configurable:true});
  });
  const requested = [];
  page.on('request', r => {
    if (r.url().startsWith(base + 'assets/campus/autumn-')) requested.push(r.url());
  });
  const release = await hold(page, 'assets/campus/aerial-*');
  const releaseNews = await hold(page, 'assets/campus/autumn-*');
  await page.goto(url, {waitUntil:'domcontentloaded'});
  await page.evaluate(() => {
    const decode = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = async function () {
      await decode.call(this);
      if (this.currentSrc.includes('/campus/autumn-')) window.warmedNews = this;
    };
  });
  const news = page.locator('.nav-link[data-nav="news"]');
  const touch = await page.locator('#navToggle').isVisible();
  const started = page.waitForRequest(base + 'assets/campus/autumn-*');
  if (touch) {
    await page.locator('#navToggle').tap();
    await news.tap();
  } else await news.hover();
  // A deliberate tap overlaps the home request. A brief hover must not.
  await page.waitForTimeout(160);
  assert.equal(requested.length, touch ? 1 : 0);
  release();
  await started;
  if (!touch) {
    // Move out and back inside the grace period. Keep the same transfer.
    await page.mouse.move(3, 700);
    await page.waitForTimeout(60);
    await news.hover();
    await page.waitForTimeout(150);
  }
  releaseNews();
  await page.waitForFunction(() => window.warmedNews);
  assert.ok(await page.locator('#page-home.active').count());
  if (touch) await news.tap();
  else await news.click();
  const image = page.locator('#page-news.active .campus-photo img.ready');
  assert.ok(await image.evaluate(img => img === window.warmedNews));
  assert.deepEqual(requested, [await image.evaluate(img => img.currentSrc)]);
}

async function idleQueue(page, url) {
  await page.addInitScript(() => {
    const connection = Object.assign(new EventTarget(), {effectiveType:'4g', downlink:12, rtt:80, saveData:true});
    Object.defineProperty(navigator, 'connection', {value:connection});
  });
  const requests = [];
  page.on('request', r => {
    if (r.url().startsWith(base + 'assets/campus/')) requests.push(new URL(r.url()).pathname.split('/').pop().split('-')[0]);
  });
  const releaseNews = await hold(page, 'assets/campus/autumn-*');
  const releaseTeam = await hold(page, 'assets/campus/motto-*');
  try {
    await page.goto(url);
    await page.waitForTimeout(300);
    assert.deepEqual(requests, ['aerial'], 'No speculative data in data saver mode');
    const first = page.waitForRequest(base + 'assets/campus/autumn-*');
    await page.evaluate(() => {
      navigator.connection.saveData = false;
      navigator.connection.dispatchEvent(new Event('change'));
    });
    await first;
    await page.waitForTimeout(150);
    assert.deepEqual(requests, ['aerial','autumn'], 'Only one background request at a time');
    const last = page.waitForRequest(base + 'assets/campus/motto-*');
    releaseNews();
    await last;
    // Switching between ready pages must not cancel a different idle transfer.
    for (const id of ['news','directions','results','members']) {
      await page.evaluate(id => document.querySelector('.nav-link[data-nav="' + id + '"]').click(), id);
      if (id !== 'members') await page.locator('#page-' + id + '.active .campus-photo img.ready').waitFor();
    }
    releaseTeam();
    await page.locator('#page-members.active .campus-photo img.ready').waitFor();
    assert.deepEqual(requests, ['aerial','autumn','arch','sunset','motto']);
  } finally { releaseNews(); releaseTeam(); }
}

async function photoAnchor(page, url) {
  const resources = [];
  page.on('request', r => {
    if (r.resourceType() === 'image' && !r.url().endsWith('.svg')) resources.push(r.url());
  });
  await page.goto(url);
  const first = page.locator(new URL(url).hash + ' img').first();
  await first.evaluate(img => img.decode());
  const source = await first.evaluate(img => img.currentSrc);
  assert.equal(resources[0], source);
  assert.equal(resources.filter(resource => resource === source).length, 1);
  const skipped = new URL(url).hash === '#members-photos' ? 'motto-' : 'aerial-';
  assert.ok(!resources.some(resource => resource.includes('/campus/' + skipped)), 'Requested an offscreen header');
}

async function researchRotation(page, url) {
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto(url);
  const desktop = page.viewportSize().width > 740;
  if (desktop) await page.mouse.move(900, 450);
  await page.locator('#home-research').evaluate(el => el.scrollIntoView({block:'center', behavior:'instant'}));
  const waitForClock = state => page.waitForFunction(expected =>
    document.querySelector('.research-tab[aria-selected=true] .research-timer')
      .getAnimations()[0]?.playState === expected, state);
  await waitForClock('running');
  if (desktop) {
    // The section scrolled under the mouse. Only moving it should pause the clock.
    assert.ok(await page.locator('#researchPanel:hover').count());
    await page.mouse.move(905, 450);
    await waitForClock('paused');
    await page.mouse.move(10, 450);
    await waitForClock('running');
  }
  // Leave and return within one frame, without an intervening observer callback.
  await page.evaluate(() => {
    document.querySelector('.footer-links [data-nav="news"]').click();
    location.hash = 'home-research';
  });
  await page.locator('#page-home.active #home-research.in-view').waitFor();
  await waitForClock('running');
  await page.locator('.research-tab[aria-selected=true] .research-timer').evaluate(el => {
    const clock = el.getAnimations()[0];
    clock.currentTime = clock.effect.getTiming().duration - 100;
  });
  await page.locator('.research-preview[href="#dir-bigdata"]').waitFor();
  await waitForClock('running');
  await page.emulateMedia({reducedMotion:'reduce'});
  await waitForClock('paused');
}

async function newsAnchor(page, url) {
  await page.goto(url);
  const entry = page.locator('#page-news.active #news-tool-use');
  await entry.waitFor();
  assert.ok(await entry.evaluate(el => el.getBoundingClientRect().top < innerHeight));
  assert.match(await entry.locator('.paper-link').getAttribute('href'), /paper=tool-use&lang=en$/);
  await page.evaluate(() => { location.hash = 'news-retired-post'; });
  await page.locator('#page-news.active .campus-photo img.ready').waitFor();
  await page.waitForFunction(() => !scrollY);
}

async function navigate(page, url) {
  await page.route(base + 'assets/campus/arch-*.webp*', r => r.abort());
  await page.goto(url);
  const preview = page.locator('#newsStack .news-preview-link').first();
  const anchor = await preview.getAttribute('href');
  await preview.click();
  await page.locator('#page-news.active ' + anchor).waitFor();
  assert.equal(new URL(page.url()).hash, anchor);
  await page.locator('[data-news-type="award"]').click();
  const awards = page.locator('#newsList .news-entry:visible');
  const year = await awards.first().evaluate(el => el.closest('[data-year]').dataset.year);
  await page.selectOption('#newsYear', year);
  assert.ok(await awards.count());
  assert.ok(await awards.evaluateAll((rows, y) => rows.every(el =>
    el.dataset.kind.split(' ').includes('award') && el.closest('[data-year]').dataset.year === y), year));
  await page.goBack();
  await page.locator('#page-news.active [data-news-type="award"][aria-pressed="true"]').waitFor();
  assert.equal(await page.locator('#newsYear').inputValue(), 'all');

  const visit = names => page.evaluate(names => {
    for (const name of names) document.querySelector('.footer-links [data-nav="' + name + '"]').click();
  }, names);
  const fonts = [];
  page.on('request', r => {
    if (r.resourceType() === 'font') fonts.push(new URL(r.url()).pathname);
  });
  await visit(['results', 'directions', 'members']);
  await page.locator('#page-members.active .campus-photo img.ready').waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert.ok(!fonts.some(path => path.endsWith('/noto-sans-sc-site.woff2')),
    'Switching between English pages loaded the full Chinese font');
  assert.equal(await page.locator('.page.active').count(), 1);
  const names = page.locator('#page-members [data-name-en]');
  assert.ok(await names.count());
  await page.locator('[data-lang-opt="zh"]').click();
  assert.ok(await names.evaluateAll(list => list.every(el => /\p{Script=Han}/u.test(el.textContent))));
  await page.locator('[data-lang-opt="en"]').click();
  assert.ok(await names.evaluateAll(list => list.every(el => el.textContent === el.dataset.nameEn)));
  await visit(['directions']);
  const image = page.locator('#page-directions.active .campus-photo img.ready');
  await image.waitFor();
  assert.match(await image.evaluate(img => img.currentSrc), /-fallback\.jpg$/);
}

try {
  for (const mobile of [false, true]) {
    for (const kind of ['award', 'project']) await check(mobile, 'results-' + kind, staticResults);
    const initial = await check(mobile, 'results', paperRequests);
    assert.deepEqual(await check(mobile, 'results-paper', paperRequests), initial);
    await check(mobile, 'news', newsCover);
    await check(mobile, 'home', warmNews);
    await check(mobile, 'home', idleQueue);
    await check(mobile, 'home-research', photoAnchor);
    await check(mobile, 'home', researchRotation);
    await check(mobile, 'members-photos', photoAnchor);
    await check(mobile, 'news-tool-use', newsAnchor);
    await check(mobile, 'home-news', navigate);
  }
  console.log('Site checks passed');
} finally {
  server.close();
  await browser.close();
}
