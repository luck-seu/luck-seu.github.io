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
  const requests = [], errors = [];
  page.setDefaultTimeout(9000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => requests.push(new URL(request.url()).pathname));
  await page.addInitScript(speed => {
    const connection = Object.assign(new EventTarget(), {
      effectiveType:'4g', rtt:100, downlink:speed / 125, saveData:speed === 100
    });
    Object.defineProperty(navigator, 'connection', {configurable:true, value:connection});
  }, kilobytes);
  try {
    await test(page, requests);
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

async function noSpeculation(page, requests) {
  await page.goto(base + '#home');
  await page.locator('#page-home .campus-photo img.ready').waitFor();
  await hover(page, '.nav-link[data-nav="news"]');
  assert.deepEqual(covers(requests), ['aerial']);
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
  assert.deepEqual(covers(requests), ['aerial','sunset']);
}

async function gallery(page, requests, fail = false) {
  const release = await hold(page, '**/tuanjian/1-preview.webp*', fail);
  try {
    await page.goto(base + '#members-photos', {waitUntil:'domcontentloaded'});
    await page.waitForTimeout(800);
    assert.deepEqual(requests.filter(path => path.includes('/tuanjian/')), ['/assets/tuanjian/1-preview.webp']);
  } finally { release(); }
  await allPhotos(page);
  assert.deepEqual(covers(requests), []);
}

async function galleryFailure(page, requests) {
  await gallery(page, requests, true);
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

async function changingSpeed(page, requests) {
  const change = (speed, saveData = false) => page.evaluate(([speed, saveData]) => {
    Object.assign(navigator.connection, {downlink:speed / 125, saveData});
    navigator.connection.dispatchEvent(new Event('change'));
  }, [speed, saveData]);
  await page.goto(base + '#home');
  await page.waitForTimeout(600);
  assert.deepEqual(covers(requests), ['aerial']);
  const first = page.waitForResponse('**/campus/autumn-*');
  await change(750);
  await first;
  await page.waitForTimeout(600);
  assert.deepEqual(covers(requests), ['aerial','autumn']);
  await change(1250, true);
  await page.waitForTimeout(600);
  assert.deepEqual(covers(requests), ['aerial','autumn']);
  const last = page.waitForResponse('**/campus/motto-*');
  await change(1250);
  await last;
  assert.deepEqual(covers(requests), ['aerial','autumn','arch','sunset','motto']);
}

try {
  base = (await once(server.stdout, 'data'))[0].toString().trim();
  browser = await chromium.launch({executablePath:process.env.CHROME_BIN, args:['--disable-gpu','--no-zygote']});
  for (const speed of [100,300,500]) await check(speed, noSpeculation);
  await check(300, gallery);
  await check(300, galleryFailure);
  await check(300, results);
  await check(100, phoneGallery);
  await check(300, readerPriority);
  await check(300, changingSpeed);
} finally {
  await browser?.close();
  server.kill();
}
