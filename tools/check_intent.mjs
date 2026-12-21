// CHROME_BIN=/path/to/chromium node tools/check_intent.mjs
// Hold real image requests so a quick local response cannot hide a scheduling bug.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const server = spawn('python3', ['-B', fileURLToPath(new URL('preview.py', import.meta.url)),
  '--port', '0', '--cache-seconds', '600'], {stdio:['ignore','pipe','ignore']});
const desktop = {width:1440, height:900};
let browser, base;

async function check(test, hash = 'home', viewport = desktop) {
  const page = await browser.newPage({viewport, reducedMotion:'reduce', serviceWorkers:'block'});
  page.setDefaultTimeout(6000);
  const requests = [], errors = [];
  const own = hash === 'members-photos' ? 'motto' : 'aerial';
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    const connection = Object.assign(new EventTarget(), {effectiveType:'4g', downlink:2.4, rtt:100, saveData:false});
    Object.defineProperty(navigator, 'connection', {value:connection, configurable:true});
  });
  await page.route('**/assets/campus/**', async route => {
    const family = new URL(route.request().url()).pathname.split('/').pop().split('-')[0];
    requests.push(family);
    if (hash === 'home' || family === own) await gate;
    await route.continue();
  });
  try {
    await page.goto(base + '#' + hash, {waitUntil:'domcontentloaded'});
    const team = page.locator('.nav-link[data-nav="members"]');
    await test({page, requests, release, team, own});
    assert.deepEqual(errors, []);
    console.log(test.name, hash, viewport.width, 'passed');
  } finally {
    release();
    await page.close();
  }
}

async function quickPassAndSaver({page, requests, team}) {
  await team.hover();
  await page.waitForTimeout(150);
  await page.mouse.move(20, 760);
  await page.waitForTimeout(500);
  assert.deepEqual(requests, ['aerial'], 'A brief pass should not start a second cover');
  await page.evaluate(() => {
    navigator.connection.saveData = true;
    navigator.connection.dispatchEvent(new Event('change'));
  });
  await team.hover();
  await page.waitForTimeout(550);
  await page.mouse.down();
  assert.deepEqual(requests, ['aerial']);
  assert.equal(await page.evaluate(() => campusPhotos.get('members').hasAttribute('src')), false);
}

async function replaceAndLeave({page, requests, team}) {
  await Promise.all([page.waitForRequest('**/campus/motto-*'), team.hover()]);
  const news = page.locator('.nav-link[data-nav="news"]');
  await Promise.all([page.waitForRequest('**/campus/autumn-*'), news.hover()]);
  assert.equal(await page.evaluate(() => campusPhotos.get('members').hasAttribute('src')), false);
  await page.mouse.move(20, 760);
  await page.waitForFunction(() => !campusPhotos.get('news').hasAttribute('src'));
  assert.deepEqual(requests, ['aerial','motto','autumn']);
}

async function hover(state) {
  const {page, team} = state;
  await Promise.all([page.waitForRequest('**/campus/motto-*'), team.hover()]);
  assert.equal(await page.evaluate(() => campusPhotos.get('members').fetchPriority), 'low');
  await press(state);
}

async function press({page, requests, release, team}) {
  await team.hover();
  await page.mouse.down();
  // The press itself must prime Team, before pointerup can commit the route.
  assert.ok(await page.evaluate(() => location.hash === '#home' && !campusPhotos.get('home').complete &&
    campusPhotos.get('members').hasAttribute('src') && campusPhotos.get('members').fetchPriority === 'high'));
  await page.mouse.up();
  await page.locator('#page-members.active').waitFor();
  release();
  await page.locator('#page-members .campus-photo img.ready').waitFor();
  assert.equal(requests.filter(key => key === 'motto').length, 1);
}

async function returnToTop({page, requests, release, own}) {
  await page.waitForLoadState('networkidle');
  const gap = () => page.evaluate(() => -document.querySelector('.page.active .page-hero').getBoundingClientRect().bottom);
  const distance = await gap();
  assert.ok(distance > 0 && !requests.includes(own), 'A section visit should skip its offscreen cover');
  // Land above the anchor but keep the entire header outside the viewport.
  const margin = Math.min(distance / 2, page.viewportSize().height / 3);
  await Promise.all([page.waitForRequest('**/campus/' + own + '-*'), page.mouse.wheel(0, Math.round(margin - distance))]);
  const remaining = await gap();
  assert.ok(remaining > 0 && remaining < page.viewportSize().height);
  await page.mouse.wheel(0, -10000);
  await page.waitForFunction(() => scrollY === 0);
  release();
  await page.locator('.page.active .campus-photo img.ready').waitFor();
  assert.equal(requests.filter(key => key === own).length, 1);
}

// Real font cache on ordinary reopens. Separate runs intercept broken fonts
// and an unfinished destination to exercise both fallback paths.
async function checkMenu(lang, mobile, scenario = 'normal') {
  const fail = scenario === 'fallback';
  const slow = scenario === 'slow';
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const page = await browser.newPage({viewport:mobile ? {width:390, height:844} : desktop,
    isMobile:mobile, hasTouch:mobile, reducedMotion:'reduce', serviceWorkers:'block'});
  page.setDefaultTimeout(6000);
  const fonts = [], errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (request.resourceType() === 'font') fonts.push(new URL(request.url()).pathname.split('/').pop());
  });
  const menu = () => fonts.filter(name => name.endsWith('-menu.woff2'));
  const body = () => fonts.filter(name => /^(inter-latin|mona-sans-latin|noto-sans-sc-site)\.woff2$/.test(name));
  const settle = () => page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await document.fonts.ready;
  });
  const team = page.locator('.nav-link[data-nav="members"]');
  const toggle = page.locator('#navToggle');
  const open = async () => {
    if (mobile) {
      await toggle.tap();
      await team.tap();
    } else await team.hover();
    await page.locator('#navMembers .nav-options').waitFor();
    await settle();
  };
  try {
    if (fail) await page.route(/-menu\.woff2(?:\?|$)/, route => route.abort());
    if (slow) await page.route('**/campus/motto-*', async route => {
      await gate;
      await route.continue();
    });
    await page.addInitScript(l => localStorage.setItem('luck-lang', l), lang);
    await page.goto(base + '#home');
    await settle();
    assert.deepEqual(menu(), [], 'Closed navigation requested menu fonts');
    await open();
    assert.deepEqual(body(), [], 'Opening navigation requested full body fonts');
    if (lang === 'zh') assert.ok(menu().includes('noto-sans-sc-menu.woff2'));
    if (mobile) assert.ok(menu().includes('mona-sans-menu.woff2'));
    if (scenario === 'normal') {
      const first = menu();
      await page.keyboard.press('Escape');
      assert.equal(await team.getAttribute('aria-expanded'), 'false');
      if (mobile) {
        assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
        await open();
      } else {
        await team.press('ArrowDown');
        await page.locator('#navMembers a:focus').waitFor();
        await settle();
      }
      assert.deepEqual(menu(), first, 'Reopening navigation downloaded a font twice');
      if (mobile) {
        const other = lang === 'zh' ? 'en' : 'zh';
        for (const language of [other, lang]) {
          await page.locator('[data-lang-opt="' + language + '"]').tap();
          await settle();
          assert.equal(await team.getAttribute('aria-expanded'), 'true');
          assert.equal(await page.locator('html').getAttribute('data-lang'), language);
        }
      }
      assert.equal(new Set(menu()).size, menu().length);
      assert.deepEqual(body(), [], 'Menu interaction enabled full body fonts');
    }
    if (mobile) await team.tap();
    else await team.click();
    if (slow) {
      await page.locator('html.body-fonts.cover-pending').waitFor({timeout:2300});
      await settle();
      assert.deepEqual(body(), ['noto-sans-sc-site.woff2'], 'Already available Latin glyphs should be reused');
      release();
    }
    await page.locator('#page-members.active .campus-photo img.ready').waitFor();
    await settle();
    assert.equal(await page.locator('html.cover-pending').count(), 0);
    assert.ok(body().includes('inter-latin.woff2'), 'Body fonts did not resume on Team');
    if (lang === 'zh') assert.ok(body().includes('noto-sans-sc-site.woff2'));
    assert.deepEqual(errors, []);
    console.log('menu', lang, mobile ? 'touch' : 'hover + keyboard', scenario, 'passed');
  } finally {
    release();
    await page.close();
  }
}

try {
  base = (await once(server.stdout, 'data'))[0].toString().trim();
  browser = await chromium.launch({executablePath:process.env.CHROME_BIN, args:['--disable-gpu','--no-zygote']});
  for (const test of [quickPassAndSaver, replaceAndLeave, hover, press]) await check(test);
  for (const viewport of [desktop, {width:390, height:844}]) {
    for (const hash of ['members-photos','home-research']) await check(returnToTop, hash, viewport);
  }
  await checkMenu('zh', false);
  for (const lang of ['zh', 'en']) await checkMenu(lang, true);
  for (const scenario of ['fallback','slow']) await checkMenu('zh', true, scenario);
} finally { await browser?.close(); server.kill(); }
