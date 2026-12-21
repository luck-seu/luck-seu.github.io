// CHROME_BIN=/path/to/chromium node tools/check_weak.mjs
// Test scheduling decisions independently of transfer speed. Keep requests
// pending at the server boundary to check behavior before and after a load.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const server = spawn('python3', ['-B', fileURLToPath(new URL('preview.py', import.meta.url)),
  '--port', '0', '--cache-seconds', '600'], {stdio:['ignore','pipe','ignore']});
let base, browser;

async function check(kilobytes, test) {
  const page = await browser.newPage({viewport:{width:1440,height:900}, reducedMotion:'reduce', serviceWorkers:'block'});
  const requests = [], images = [], errors = [];
  page.setDefaultTimeout(9000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    requests.push(path);
    // Count image requests and early preload hints. The cache-only fetch
    // for IndexedDB does not download the same file again.
    if (request.resourceType() === 'image' ||
        (request.resourceType() === 'other' && path.endsWith('.webp'))) images.push(path);
  });
  await page.addInitScript(speed => {
    const connection = Object.assign(new EventTarget(), {
      effectiveType:'4g', rtt:100, downlink:speed / 125, saveData:speed === 100
    });
    Object.defineProperty(navigator, 'connection', {configurable:true, value:connection});
  }, kilobytes);
  try {
    await test(page, requests, images);
    assert.deepEqual(errors, []);
    console.log(kilobytes, 'KB/s', test.name, 'passed');
  } finally { await page.close(); }
}

async function hold(page, pattern, fail = false) {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route(pattern, async route => {
    await gate;
    if (fail) await route.abort();
    else await route.continue();
  });
  return release;
}

const covers = files => files.filter(path => path.includes('/campus/')).map(path => path.split('/').pop().split('-')[0]);
const reader = /\/assets\/(?:reader|pdfjs|papers\/pdf)\//;
async function hover(page, selector) {
  await page.locator(selector).first().hover();
  await page.waitForTimeout(400);
}

async function allPhotos(page) {
  await page.waitForFunction(() => {
    const images = [...document.querySelectorAll('#photoTrack img')];
    return images.length === 5 && images.every(img => img.naturalWidth && img.checkVisibility());
  });
}

async function imageQueue(page, requests, images) {
  // Neither a pending script nor a missing idle callback should gate the next cover.
  await page.addInitScript(() => { window.requestIdleCallback = () => 1; });
  const releaseContent = await hold(page, '**/assets/content.js*');
  const releaseHome = await hold(page, '**/campus/aerial-*');
  const releaseNews = await hold(page, '**/campus/autumn-*');
  try {
    await page.goto(base + '#home', {waitUntil:'domcontentloaded'});
    assert.deepEqual(covers(requests), ['aerial']);
    const next = page.waitForRequest('**/campus/autumn-*');
    releaseHome();
    await next;
    assert.deepEqual(covers(requests), ['aerial','autumn']);
    releaseContent();
    await page.waitForLoadState('load');
    assert.deepEqual(covers(requests), ['aerial','autumn'], 'Only one automatic transfer at a time');
  } finally { releaseHome(); releaseNews(); releaseContent(); }
  await page.waitForLoadState('networkidle');
  assert.deepEqual(covers(requests), ['aerial','autumn','arch','sunset','motto']);
  const previews = images.filter(path => path.endsWith('.webp') && !path.includes('/campus/'));
  assert.equal(new Set(previews).size, 19);
  assert.equal(previews.length, 19);
}

async function noOriginalsOrPapers(page, requests) {
  await page.goto(base + '#home');
  await page.locator('#page-home .campus-photo img.ready').waitFor();
  await hover(page, '.nav-link[data-nav="news"]');
  if (await page.evaluate(() => navigator.connection.saveData)) assert.deepEqual(covers(requests), ['aerial']);
  await page.mouse.move(0, 0);
  await page.goto(base + '#members-photos');
  await allPhotos(page);
  await hover(page, '#photoTrack a');
  assert.deepEqual(requests.filter(path => /\/tuanjian\/\d\.(?:jpg|png)$/.test(path)), []);
  await page.goto(base + '#results-paper');
  await page.locator('#page-results .campus-photo img.ready').waitFor();
  await hover(page, '.paper[data-paper="tool-use"] .paper-link');
  await hover(page, '.paper[data-paper="tool-use"] .figure-zoom');
  assert.deepEqual(requests.filter(path => reader.test(path) || /\/papers\/.*\.png$/.test(path)), []);
  if (await page.evaluate(() => navigator.connection.saveData)) assert.deepEqual(covers(requests), ['aerial','sunset']);
}

async function recentPages(page, requests, images) {
  const visits = ['members','results','news','home','members','results','members','results','members'];
  await page.goto(base + '#home');
  await page.evaluate(keys => {
    if (localStorage.getItem('luck-recent-pages')) throw Error('Passive visits must not count');
    for (const key of keys) {
      const link = document.querySelector('.footer-links [data-nav="' + key + '"]');
      link.click();
      link.click(); // Reopening a section in the same page must not count twice.
    }
  }, visits);
  const history = () => page.evaluate(() => JSON.parse(localStorage.getItem('luck-recent-pages')));
  assert.deepEqual(await history(), visits.slice(-8));
  await page.goto('about:blank');
  // Keep the browsing preference but remove both HTTP and in-memory images.
  const session = await page.context().newCDPSession(page);
  await session.send('Network.clearBrowserCache');
  await session.detach();
  requests.length = images.length = 0;
  await page.goto(base + '#home', {waitUntil:'networkidle'});
  assert.deepEqual(covers(requests), ['aerial','autumn','arch','sunset','motto']);
  const previews = images.filter(url => url.endsWith('.webp') && !url.includes('/campus/'));
  assert.deepEqual(previews.slice(0, 5), [1,2,3,4,5].map(i => '/assets/tuanjian/' + i + '-preview.webp'));
  assert.equal(new Set(previews).size, 19);
  // A pre-load hint can finish before window.load. The real slide may then
  // appear as a second logical request served from memory without a transfer.
  const transfers = await page.evaluate(() => performance.getEntriesByType('resource')
    .filter(entry => entry.transferSize > 0)
    .map(entry => new URL(entry.name).pathname)
    .filter(path => path.endsWith('.webp') && !path.includes('/campus/')));
  assert.deepEqual(transfers.sort(), [...new Set(previews)].sort(), 'Each preview must transfer exactly once');
  assert.deepEqual(await history(), visits.slice(-8));
}

async function fallbackOrder(page, requests, images, blocked = false) {
  await page.addInitScript(blocked => {
    if (blocked) {
      Object.defineProperty(window, 'localStorage', {get() { throw new Error('Storage disabled'); }});
    } else {
      localStorage.setItem('luck-recent-pages', '["members"]');
    }
  }, blocked);
  await page.goto(base + '#home', {waitUntil:'networkidle'});
  assert.equal(images.find(url => url.endsWith('.webp') && !url.includes('/campus/')), '/assets/research-4.webp');
  await page.evaluate(() => document.querySelector('.footer-links [data-nav="results"]').click());
}

async function gallery(page, requests, images, fail = false) {
  const release = await hold(page, '**/tuanjian/1-preview.webp*', fail);
  try {
    await page.goto(base + '#members-photos', {waitUntil:'domcontentloaded'});
    await page.waitForTimeout(800);
    assert.deepEqual(images.filter(path => path.includes('/tuanjian/')), ['/assets/tuanjian/1-preview.webp']);
  } finally { release(); }
  await allPhotos(page);
  assert.ok(!covers(requests).includes('motto'), 'The anchor should skip its own header');
}

async function galleryFailure(page, requests, images) {
  await gallery(page, requests, images, true);
}

async function results(page, requests) {
  const release = await hold(page, '**/campus/sunset-*');
  try {
    await page.goto(base + '#results', {waitUntil:'domcontentloaded'});
    await page.waitForTimeout(800);
    assert.deepEqual(covers(requests), ['sunset']);
    assert.deepEqual(requests.filter(path => path.includes('/papers/')), []);
    await page.locator('.paper-figure').last().scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.querySelectorAll('.paper-figure img')].at(-1).naturalWidth);
    await page.evaluate(() => {
      for (const id of ['members','directions','results']) {
        document.querySelector('.footer-links [data-nav="' + id + '"]').click();
      }
    });
  } finally { release(); }
  await page.locator('#page-results.active .campus-photo img.ready').waitFor();
  await page.waitForFunction(() => document.querySelector('.paper-figure img').naturalWidth);
  assert.deepEqual(requests.filter(path => reader.test(path)), []);
}

async function phoneGallery(page, requests) {
  await page.setViewportSize({width:390,height:844});
  await page.goto(base + '#members-photos');
  await page.waitForFunction(() => [...document.querySelectorAll('#photoTrack img')]
    .slice(0,3).every(img => img.complete && img.naturalWidth));
  assert.ok(!requests.some(path => path.includes('/tuanjian/5-preview')));
  await page.locator('#photoTrack a').last().scrollIntoViewIfNeeded();
  await allPhotos(page);
}

async function readerPriority(page, requests) {
  await page.goto(base + '#results-paper');
  const last = page.locator('.paper-figure img').last();
  const lastURL = new URL(await last.getAttribute('srcset'), base).pathname;
  // Keep the document pending even on a fast loopback connection.
  const release = await hold(page.context(), '**/pdf/tool-use.pdf*');
  const [readerPage] = await Promise.all([
    page.waitForEvent('popup'),
    page.locator('.paper[data-paper="tool-use"] .paper-link').evaluate(a => a.click())
  ]);
  try {
    await page.locator('.paper-figure').last().scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    assert.ok(!requests.includes(lastURL), 'Background list competed with the reader');
  } finally { release(); }
  await readerPage.waitForFunction(() => document.querySelector('#status')?.hidden);
  await readerPage.close();
  await page.bringToFront();
  await page.waitForFunction(() => [...document.querySelectorAll('.paper-figure img')].at(-1).naturalWidth);
  assert.ok(requests.includes(lastURL), 'Did not resume on return from the reader');
}

async function scrollBeforeCover(page, requests, images) {
  const releaseHome = await hold(page, '**/campus/aerial-*');
  const releaseSlide = await hold(page, '**/research-4.webp*');
  try {
    await page.goto(base + '#home', {waitUntil:'domcontentloaded'});
    await page.evaluate(() => document.querySelector('#home-research').scrollIntoView({behavior:'instant'}));
    await page.waitForTimeout(200);
    assert.ok(images.includes('/assets/research-4.webp'));
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('intro-fonts')), true);
    assert.ok(!requests.some(path => path.endsWith('-latin.woff2')));
    // Stalling the first image must never keep full fonts blocked indefinitely.
    await page.waitForFunction(() => document.documentElement.classList.contains('body-fonts'), null, {timeout:1800});
    releaseSlide();
    await page.waitForFunction(() => document.querySelectorAll('.research-slide img')[1].naturalWidth);
    assert.deepEqual(covers(requests), ['aerial']);
    assert.ok(!images.includes('/assets/research-2.webp'));
  } finally { releaseSlide(); releaseHome(); }
}

async function carouselPriority(page, requests, images) {
  // If a header stalls, the visible carousel must still be able to rotate.
  const release = await hold(page, '**/campus/autumn-*');
  try {
    await page.goto(base + '#home-research', {waitUntil:'domcontentloaded'});
    await page.waitForFunction(() => [...document.querySelectorAll('.research-slide img')]
      .every(img => img.complete && img.naturalWidth));
    const order = images.filter(path => path.endsWith('.webp'));
    assert.deepEqual(order.slice(0, 3), ['/assets/research-4.webp','/assets/research-3.webp','/assets/research-2.webp']);
    assert.ok(!covers(requests).includes('aerial'));
  } finally { release(); }
}

async function navigationPriority(page, requests) {
  const releaseNews = await hold(page, '**/campus/autumn-*');
  const releaseTeam = await hold(page, '**/campus/motto-*');
  try {
    const news = page.waitForRequest('**/campus/autumn-*');
    await page.goto(base + '#home', {waitUntil:'domcontentloaded'});
    await news;
    const link = page.locator('.nav-link[data-nav="members"]');
    const transfer = page.waitForRequest('**/campus/motto-*');
    await link.hover();
    await transfer;
    assert.deepEqual(covers(requests), ['aerial','autumn','motto']);
    await link.click();
    releaseTeam();
    await page.locator('#page-members.active .campus-photo img.ready').waitFor();
    assert.equal(covers(requests).filter(key => key === 'motto').length, 1);
  } finally { releaseNews(); releaseTeam(); }
}

async function previewLimit(page, requests, images) {
  const papers = () => images.filter(path => path.includes('/papers/'));
  // Force an early preload, then hold it past the page's own load event.
  const releaseContent = await hold(page, '**/assets/content.js*');
  const release = await hold(page, '**/papers/*-preview.webp*');
  try {
    const first = page.waitForRequest('**/papers/*-preview.webp*');
    await page.goto(base + '#news', {waitUntil:'domcontentloaded'});
    await first;
    releaseContent();
    await page.waitForLoadState('load');
    const speed = await page.evaluate(() => navigator.connection.downlink * 125);
    const count = speed < 200 ? 1 : speed > 1000 ? 3 : 2;
    await page.waitForTimeout(150);
    assert.equal(papers().length, count);
    assert.equal(new Set(papers()).size, count);
    assert.equal(covers(requests).length, 5);
  } finally { releaseContent(); release(); }
  await page.waitForLoadState('networkidle');
  assert.equal(papers().length, 11);
  assert.equal(new Set(papers()).size, 11);
}

async function interiorFonts(page, requests) {
  await page.addInitScript(() => localStorage.setItem('luck-lang', 'zh'));
  const release = await hold(page, '**/campus/motto-*');
  const body = files => files.filter(path => /\/(?:noto-sans-sc-site|inter-latin|mona-sans-latin)\.woff2$/.test(path));
  try {
    await page.goto(base + '#members', {waitUntil:'domcontentloaded'});
    await page.locator('#membersTitle').waitFor();
    assert.deepEqual(body(requests), []);
    assert.ok(!requests.includes('/assets/content.js'), 'The cache helper competed with the Team cover');
  } finally { release(); }
  await page.locator('#page-members .campus-photo img.ready').waitFor();
  await page.waitForFunction(() => !!window.luckContent);
  await page.evaluate(() => document.fonts.ready);
  assert.ok(body(requests).some(path => path.endsWith('/noto-sans-sc-site.woff2')));
}

async function collapsedToolbar(page) {
  await page.addInitScript(() => {
    // Model a collapsed toolbar without changing the CSS small viewport.
    const match = window.matchMedia.bind(window);
    window.matchMedia = query => query === '(height:100svh)' ? {matches:false} : match(query);
    Object.defineProperty(window, 'innerHeight', {value:820});
  });
}

async function mobileToolbar(page, requests) {
  await page.setViewportSize({width:390,height:720});
  await collapsedToolbar(page);
  const release = await hold(page, '**/styles.css*');
  try {
    const first = page.waitForRequest('**/campus/aerial-portrait-2880.webp*');
    await page.goto(base + '#home', {waitUntil:'commit'});
    await first;
  } finally { release(); }
  await page.waitForLoadState('load');
  await page.waitForFunction(() => ['home','news','directions','results','members']
    .every(key => campusPhotos.get(key).naturalWidth));
  for (const key of ['news','directions','results','members']) {
    await page.evaluate(key => document.querySelector('.footer-links [data-nav="' + key + '"]').click(), key);
    await page.locator('#page-' + key + ' .campus-photo img.ready').waitFor();
  }
  assert.deepEqual(covers(requests), ['aerial','autumn','arch','sunset','motto']);
}

async function toolbarFallback(page, requests) {
  // A zero measurement in the head should wait for the body. Here innerHeight
  // would select 2880px while the actual cover only needs 1920px.
  await page.setViewportSize({width:390,height:550});
  await collapsedToolbar(page);
  await page.addInitScript(() => {
    const {get} = Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight');
    Object.defineProperty(Element.prototype, 'clientHeight', {get() {
      if (!document.body && this.style?.height === '100svh') return 0;
      return get.call(this);
    }});
  });
  await page.goto(base + '#home');
  await page.locator('#page-home .campus-photo img.ready').waitFor();
  assert.deepEqual(requests.filter(path => path.includes('/campus/aerial-')), ['/assets/campus/aerial-1920.webp']);
}

async function changingSpeed(page, requests) {
  const change = (speed, saveData = false) => page.evaluate(([speed, saveData]) => {
    Object.assign(navigator.connection, {downlink:speed / 125, saveData});
    navigator.connection.dispatchEvent(new Event('change'));
  }, [speed, saveData]);
  const release = await hold(page, '**/campus/autumn-*');
  try {
    const first = page.waitForRequest('**/campus/autumn-*');
    await page.goto(base + '#home', {waitUntil:'domcontentloaded'});
    await first;
    await change(1250, true);
    release();
    await page.waitForTimeout(300);
    assert.deepEqual(covers(requests), ['aerial','autumn']);
    const last = page.waitForResponse('**/campus/motto-*');
    await change(750);
    await last;
    assert.deepEqual([...new Set(covers(requests))], ['aerial','autumn','arch','sunset','motto']);
  } finally { release(); }
}

try {
  base = (await once(server.stdout, 'data'))[0].toString().trim();
  browser = await chromium.launch({executablePath:process.env.CHROME_BIN, args:['--disable-gpu','--no-zygote']});
  for (const speed of [100,300,500]) await check(speed, noOriginalsOrPapers);
  await check(300, imageQueue);
  await check(300, recentPages);
  await check(300, fallbackOrder);
  await check(300, function blockedStorage(...args) { return fallbackOrder(...args, true); });
  await check(300, gallery);
  await check(300, galleryFailure);
  await check(300, results);
  await check(100, phoneGallery);
  await check(300, readerPriority);
  await check(300, changingSpeed);
  await check(300, scrollBeforeCover);
  await check(300, carouselPriority);
  await check(300, navigationPriority);
  for (const speed of [150, 300, 1500]) await check(speed, previewLimit);
  await check(300, interiorFonts);
  await check(300, mobileToolbar);
  await check(300, toolbarFallback);
} finally {
  await browser?.close();
  server.kill();
}
