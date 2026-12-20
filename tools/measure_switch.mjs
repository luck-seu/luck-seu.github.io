// CHROME_BIN=/path/to/chromium node tools/measure_switch.mjs . [runs=5] [scenarios...] > covers.json
// One new Chromium context per visit. Only the warm scenario uses a service
// worker, which can otherwise bypass page-level network emulation.
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { once } from 'node:events';
import { spawn } from 'node:child_process';

const [root, count = '5', ...selection] = process.argv.slice(2);
const runs = Number(count);
const scenarios = ['home', 'homeBack', 'newsBack', 'members', 'warm'];
if (!root || !Number.isInteger(runs) || runs < 1 || selection.some(s => !scenarios.includes(s))) {
  throw Error('Expected site-root [runs] [' + scenarios.join(' ') + ']');
}
const cases = selection.length ? selection : scenarios;
const viewport = {width:1440, height:900};
const network = {offline:false, latency:100, downloadThroughput:300000, uploadThroughput:250000};
const server = spawn('python3', ['-B', resolve(root, 'tools/preview.py'), '--root', resolve(root),
  '--port', '0', '--cache-seconds', '600'], {stdio:['ignore','pipe','ignore']});
let browser, home;

async function populate(context) {
  const page = await context.newPage();
  await page.goto(home, {waitUntil:'networkidle'});
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.waitForFunction(async () => {
    const covers = await (await caches.open('luck-covers-v1')).keys();
    if (covers.length !== 5) return false;
    return new Promise(resolve => {
      const request = indexedDB.open('luck-content-v1');
      request.onsuccess = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('bodies')) { db.close(); return resolve(false); }
        const keys = db.transaction('bodies').objectStore('bodies').getAllKeys();
        keys.onsuccess = () => resolve(keys.result.filter(s => s.endsWith('.webp')).length === 19);
        db.close();
      };
      request.onerror = () => resolve(false);
    });
  }, null, {timeout:10000});
  await page.close();
}

// Run from document start so a cached image painted before DOMContentLoaded
// is measured too. This is a foreground tab, with no hover or synthetic dwell.
function instrument(name) {
  const connection = Object.assign(new EventTarget(), {effectiveType:'4g', downlink:2.4, rtt:100, saveData:false});
  Object.defineProperty(navigator, 'connection', {configurable:true, value:connection});
  const now = () => performance.now();
  const frame = () => new Promise(requestAnimationFrame);
  const delayUntil = deadline => new Promise(resolve => setTimeout(resolve, Math.max(0, deadline - now())));
  const navigate = key => {
    const start = now();
    document.querySelector('.footer-links [data-nav="' + key + '"]').click();
    return start;
  };
  async function ready(key) {
    const selector = '#page-' + key + '.active .campus-photo img.ready';
    const deadline = now() + 15000;
    while (now() < deadline) {
      await frame();
      const image = document.querySelector(selector);
      if (!image?.complete || !image.naturalWidth || !image.currentSrc ||
          !image.checkVisibility({checkOpacity:true, checkVisibilityCSS:true})) continue;
      const bounds = image.getBoundingClientRect();
      if (bounds.bottom <= 0 || bounds.top >= innerHeight || getComputedStyle(image).opacity < .995) continue;
      return {image, time:now()};
    }
    throw Error('No visible cover on ' + key);
  }
  window.coverBenchmark = (async () => {
    const trace = {};
    let target = 'home', start = 0;
    if (name === 'homeBack') {
      await delayUntil(2610);
      if (document.querySelector('#page-home img.ready')) throw Error('Home unexpectedly ready before interruption');
      trace.leaveMs = navigate('members');
      await delayUntil(trace.leaveMs + 350);
      start = navigate('home');
    } else if (name === 'newsBack' || name === 'members') {
      trace.homeMs = (await ready('home')).time;
      await delayUntil(trace.homeMs + 1400);
      trace.leaveMs = navigate('members');
      if (name === 'members') {
        target = 'members';
        start = trace.leaveMs;
      } else {
        await delayUntil(trace.leaveMs + 460);
        target = 'news';
        start = navigate('news');
      }
    }
    trace.startMs = start;
    const {image,time} = await ready(target);
    const file = image.currentSrc;
    await image.decode();
    await frame();
    await frame();
    if (image.currentSrc !== file || !image.closest('.page.active')) throw Error('Cover changed during decoding');
    const visibleMs = Math.round(time - start);
    const decodedFrameMs = Math.round(now() - start);
    for (const key in trace) trace[key] = Math.round(trace[key]);
    return {visibleMs, decodedFrameMs, ...trace, file:new URL(file).pathname.split('/').pop()};
  })();
}

async function visit(name) {
  const warm = name === 'warm';
  const context = await browser.newContext({viewport, deviceScaleFactor:1, serviceWorkers:warm?'allow':'block'});
  const errors = [];
  context.on('page', p => p.on('pageerror', error => errors.push(error.message)));
  try {
    if (warm) await populate(context);
    const page = await context.newPage();
    const session = await context.newCDPSession(page);
    await session.send('Network.enable');
    if (warm) await session.send('Network.clearBrowserCache');
    await session.send('Network.emulateNetworkConditions', network);
    const resources = new Map();
    let navigation;
    session.on('Network.requestWillBeSent', ({requestId, request, timestamp, type}) => {
      if (type === 'Document') navigation = timestamp;
      const path = new URL(request.url).pathname;
      if (path === '/styles.css' || path.startsWith('/assets/campus/')) {
        resources.set(requestId, {file:path.split('/').pop(), startMs:Math.round((timestamp-navigation)*1000), bodyBytes:0});
      }
    });
    session.on('Network.responseReceived', ({requestId, response}) => {
      const row = resources.get(requestId);
      if (row) row.worker = !!response.fromServiceWorker;
    });
    session.on('Network.dataReceived', ({requestId, dataLength}) => {
      const row = resources.get(requestId);
      if (row) row.bodyBytes += dataLength;
    });
    for (const event of ['loadingFinished','loadingFailed']) {
      session.on('Network.' + event, ({requestId, timestamp, encodedDataLength}) => {
        const row = resources.get(requestId);
        if (!row) return;
        row.endMs = Math.round((timestamp-navigation)*1000);
        row.cancelled = event === 'loadingFailed';
        row.encodedBytes = encodedDataLength;
      });
    }
    await page.addInitScript(instrument, name);
    await page.goto(home, {waitUntil:'domcontentloaded'});
    const result = await page.evaluate(() => window.coverBenchmark);
    if (errors.length) throw Error(errors.join('\n'));
    const records = [...resources.values()];
    const same = records.filter(row => row.file === result.file);
    if (!same.length) throw Error('No transfer observed for ' + result.file);
    const discarded = records.filter(row => row.cancelled);
    return {...result, requests:same.length, targetBytes:same.reduce((n,row)=>n+row.bodyBytes,0),
      discardedBytes:discarded.reduce((n,row)=>n+row.bodyBytes,0), records};
  } finally { await context.close(); }
}

function median(numbers) {
  numbers.sort((a,b)=>a-b);
  const middle = Math.floor(numbers.length/2);
  return (numbers[middle]+numbers[Math.floor((numbers.length-1)/2)])/2;
}
try {
  home = (await once(server.stdout,'data'))[0].toString().trim() + '#home';
  browser = await chromium.launch({executablePath:process.env.CHROME_BIN, args:['--disable-gpu','--no-zygote']});
  const measurements = Object.fromEntries(cases.map(name => [name, []]));
  for (let i=0; i<runs; i++) {
    // Independent cold contexts share no assets. Clear the HTTP cache only
    // after all cold samples in this pass have finished.
    const run = async name => {
      const sample = await visit(name);
      measurements[name].push(sample);
      console.error(i+1, name, sample.visibleMs, sample.decodedFrameMs, sample.requests, sample.targetBytes);
    };
    await Promise.all(cases.filter(n => n !== 'warm').map(run));
    if (cases.includes('warm')) await run('warm');
  }
  const medians = {};
  for (const [name, rows] of Object.entries(measurements)) {
    medians[name] = {};
    for (const metric of ['visibleMs','decodedFrameMs','requests','targetBytes','discardedBytes']) {
      medians[name][metric] = median(rows.map(row => row[metric]));
    }
  }
  console.log(JSON.stringify({browser:browser.version(), viewport, network, runs, medians, measurements}, null, 2));
} finally { await browser?.close(); server.kill(); }
