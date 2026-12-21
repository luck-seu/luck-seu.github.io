// CHROME_BIN=/path/to/chromium node tools/measure_menu.mjs site-root [runs=5] > menu.json
// Fresh contexts isolate font transfers. Compare the same menu gesture across revisions.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';

const [root, count = '5'] = process.argv.slice(2);
const runs = Number(count);
if (!root || !Number.isInteger(runs) || runs < 1) throw Error('Expected site-root [positive run count]');
const speeds = [100, 300, 500], latency = 100;
const phone = {viewport:{width:390,height:844}, deviceScaleFactor:3, isMobile:true, hasTouch:true};
const desktop = {viewport:{width:1440,height:900}, deviceScaleFactor:1};
const server = spawn('python3', ['-B', fileURLToPath(new URL('preview.py', import.meta.url)),
  '--root', root, '--port', '0', '--cache-seconds', '600'], {stdio:['ignore','pipe','ignore']});
let base, browser;

async function visit(speed, lang, scenario) {
  const mobile = scenario !== 'hover';
  const context = await browser.newContext({...(mobile ? phone : desktop), serviceWorkers:'block'});
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline:false, latency, downloadThroughput:speed * 1000, uploadThroughput:250000
    });
    await page.addInitScript(({speed, lang, latency}) => {
      localStorage.setItem('luck-lang', lang);
      const connection = Object.assign(new EventTarget(), {
        downlink:speed * .008, rtt:latency, effectiveType:speed < 150 ? '3g' : '4g', saveData:false
      });
      Object.defineProperty(navigator, 'connection', {value:connection, configurable:true});
    }, {speed, lang, latency});
    await page.goto(base + '#home', {waitUntil:'domcontentloaded'});
    await page.waitForTimeout(300);
    const team = page.locator('.nav-link[data-nav="members"]');
    const menu = page.locator('#navToggle');
    await page.evaluate(() => {
      performance.mark('start');
      document.addEventListener('pointerdown', () => performance.mark('press'), true);
    });
    if (mobile) await menu.tap();
    else await team.hover();
    await page.waitForTimeout(900);
    const home = scenario === 'menu';
    if (home) await menu.tap();
    else if (mobile) {
      await team.tap(); // First tap reveals the submenu.
      await page.waitForTimeout(250);
      await team.tap();
    } else {
      await page.mouse.down();
      await page.mouse.up();
    }
    const row = await page.evaluate(async home => {
      const frame = () => new Promise(requestAnimationFrame);
      const key = home ? 'home' : 'members';
      let img;
      do {
        await frame();
        img = document.querySelector('#page-' + key + '.active .campus-photo img.ready');
        if (performance.now() > 30000) throw Error('Cover timeout');
      } while (!img?.naturalWidth || !img.checkVisibility({checkOpacity:true}));
      await img.decode();
      await frame();
      await frame();
      const press = performance.getEntriesByName('press').at(-1).startTime;
      const start = performance.getEntriesByName('start')[0].startTime;
      const end = performance.now();
      const files = performance.getEntriesByType('resource');
      const fonts = files.filter(r => /(-menu|-latin|-site)\.woff2/.test(r.name) &&
        r.startTime >= start && (home || r.startTime < press));
      const requests = files.filter(r => r.name === img.currentSrc && r.transferSize);
      if (requests.length !== 1 || !img.naturalWidth || !img.checkVisibility({checkOpacity:true})) {
        throw Error('Expected one visible cover transfer');
      }
      return {
        decodedFrameMs:Math.round(end - (home ? 0 : press)), pressMs:Math.round(press),
        transferEndMs:Math.round(requests[0].responseEnd - (home ? 0 : press)),
        menuMs:Math.round(start), requestMs:Math.round(requests[0].startTime),
        file:new URL(img.currentSrc).pathname.split('/').at(-1), bytes:requests[0].encodedBodySize,
        fontBytes:fonts.reduce((n,r) => n + r.encodedBodySize, 0),
        fonts:fonts.map(r => new URL(r.name).pathname.split('/').at(-1))
      };
    }, home);
    if (errors.length) throw Error(errors.join('\n'));
    return row;
  } finally { await context.close(); }
}

try {
  base = (await once(server.stdout, 'data'))[0].toString().trim();
  browser = await chromium.launch({executablePath:process.env.CHROME_BIN, args:['--disable-gpu','--no-zygote']});
  const samples = {}, medians = {};
  for (const speed of speeds) {
    for (let i = 0; i < runs; i++) {
      await Promise.all(['en','zh'].flatMap(lang => ['menu','hover','tap'].map(async scenario => {
        const name = [speed,lang,scenario].join('/');
        const row = await visit(speed, lang, scenario);
        (samples[name] ??= []).push(row);
        console.error(i + 1, name, row.decodedFrameMs, row.fontBytes);
      })));
    }
  }
  for (const [key, rows] of Object.entries(samples)) {
    medians[key] = {};
    for (const metric of ['decodedFrameMs','transferEndMs','fontBytes','pressMs','menuMs','requestMs']) {
      const sorted = rows.map(row => row[metric]).sort((a,b) => a - b);
      medians[key][metric] = (sorted[Math.floor((runs - 1) / 2)] + sorted[Math.floor(runs / 2)]) / 2;
    }
  }
  console.log(JSON.stringify({browser:browser.version(), phone, desktop, latency, speeds, runs, medians, samples}, null, 2));
} finally {
  await browser?.close();
  server.kill();
}
