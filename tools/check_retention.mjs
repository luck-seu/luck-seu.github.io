// CHROME_BIN=/path/to/chromium node tools/check_retention.mjs [site-root]
// Hold requests at the browser boundary so the tests don't rely on throughput.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const root = resolve(process.argv[2] || fileURLToPath(new URL('..', import.meta.url)));
const server = spawn('python3', ['-B', resolve(root, 'tools/preview.py'),
  '--root', root, '--port', '0', '--cache-seconds', '600'], {stdio:['ignore','pipe','ignore']});
let browser, base;
const families = {home:'aerial', news:'autumn', members:'motto', directions:'arch', results:'sunset'};

async function check(origin, scenario) {
  const page = await browser.newPage({viewport:{width:1440,height:900}, serviceWorkers:'block', reducedMotion:'reduce'});
  page.setDefaultTimeout(5000);
  const errors = [], requests = [];
  page.on('pageerror', e => errors.push(e.message));
  // For the automatic News request, first let Home finish with data saver on.
  // Turning it off after window.load exercises a cancellable Image request.
  await page.addInitScript(saveData => {
    const connection = Object.assign(new EventTarget(), {saveData, downlink:2.4, rtt:100, effectiveType:'4g'});
    Object.defineProperty(navigator, 'connection', {value:connection, configurable:true});
  }, origin === 'news' || scenario === 'saveData');

  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route('**/assets/campus/**', async route => {
    const family = new URL(route.request().url()).pathname.split('/').pop().split('-')[0];
    requests.push(family);
    if (family !== 'aerial' || origin === 'home') await gate;
    await route.continue();
  });
  const visit = key => page.evaluate(key => document.querySelector('.footer-links [data-nav="' + key + '"]').click(), key);
  const pending = key => page.evaluate(key => {
    const img = campusPhotos.get(key);
    return img.hasAttribute('src') && !img.complete;
  }, key);
  const ready = key => page.locator('#page-' + key + '.active .campus-photo img.ready').waitFor();
  const count = key => requests.filter(name => name === families[key]).length;
  try {
    await page.goto(base + '#home', {waitUntil:origin === 'home' ? 'domcontentloaded' : 'load'});
    if (origin === 'news') {
      await page.evaluate(() => {
        navigator.connection.saveData = false;
        navigator.connection.dispatchEvent(new Event('change'));
      });
    }
    await page.waitForFunction(key => campusPhotos.get(key).hasAttribute('src'), origin);
    await page.waitForTimeout(scenario === 'short' ? 100 : 850);
    if (origin === 'home') {
      const competing = await page.evaluate(() => performance.getEntriesByType('resource')
        .filter(r => /content\.js|news-emoji\.woff2/.test(r.name)).map(r => r.name));
      assert.deepEqual(competing, [], 'Ancillary assets competed with the initial home cover');
    }
    assert.equal(count(origin), 1);
    await visit('members');
    await page.waitForTimeout(130);
    assert.ok(await pending('members'), 'Navigation must start the requested cover immediately');
    if (scenario === 'saveData' || scenario === 'short') {
      assert.ok(!await pending(origin), 'An ineligible previous transfer was kept');
      return;
    }
    assert.ok(await pending(origin), origin + ' was discarded before a quick return');
    if (scenario === 'rapid') {
      await visit('directions');
      await page.waitForTimeout(90);
      assert.ok(await pending('directions'));
      assert.ok(!(await pending('home') && await pending('members')), 'Retained more than one old cover');
      return;
    }
    if (scenario === 'expire') {
      await page.waitForTimeout(600);
      assert.ok(!await pending(origin), 'The previous cover survived past its grace period');
      assert.ok(await pending('members'));
      return;
    }
    await visit(origin);
    // Keep the original request blocked beyond the old timeout. Once reclaimed
    // as the foreground image, a stale timer must not abort it.
    await page.waitForTimeout(600);
    assert.ok(await pending(origin));
    assert.equal(count(origin), 1, 'Returning restarted ' + origin);
    release();
    await ready(origin);
    await page.waitForFunction(keys => keys.every(key => {
      const img = campusPhotos.get(key);
      return img.complete && img.naturalWidth;
    }), Object.keys(families));
    const before = requests.length;
    for (const key of ['members', origin, 'directions', 'news', 'home']) {
      await visit(key);
      await ready(key);
    }
    assert.equal(requests.length, before, 'A ready cover was downloaded again');
  } finally {
    release();
    await page.close();
    assert.deepEqual(errors, []);
  }
}

try {
  base = (await once(server.stdout, 'data'))[0].toString().trim();
  browser = await chromium.launch({executablePath:process.env.CHROME_BIN, args:['--disable-gpu','--no-zygote']});
  for (const [origin, scenario] of [['home','return'], ['news','return'], ['home','expire'], ['home','short'], ['home','rapid'], ['home','saveData']]) {
    await check(origin, scenario);
    console.log(origin, scenario, 'passed');
  }
} finally {
  await browser?.close();
  server.kill();
}
