// With Node and sharp (tested with 0.34.5), run:
// node tools/build_images.mjs --portraits-only or --wide-news-only
// After a manual replacement, --versions-only refreshes the HTML and worker keys.
// Omit the flag for all images (also requires playwright-core and CHROME_BIN).
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../assets/', import.meta.url));
const photoWidths = [960, 1440, 1920, 2880, 3840];
const mode = process.argv[2];
if (mode && !['--wide-news-only', '--portraits-only', '--versions-only'].includes(mode)) {
  throw Error('Unknown image build option ' + mode);
}
const sharp = mode === '--versions-only' ? null : (await import('sharp')).default;
if (!mode || mode === '--wide-news-only') await buildWideNews();
if (!mode || mode === '--portraits-only') await buildPortraits();
if (!mode) {
  const { chromium } = await import('playwright-core');
  const browser = await chromium.launch({executablePath: process.env.CHROME_BIN});
  try {
    await buildPreviews(browser);
  } finally {
    await browser.close();
  }
}

// Preserve the exact URLs of the last family-versioned release. This snapshot
// is fixed. Every new or edited variant uses its own content hash instead.
const legacy = {
  'aerial-1280.webp': ['59f574d86b7f07f8', '57d937d3'],
  'aerial-1920.webp': ['465dfe58b8c389e7', '57d937d3'],
  'aerial-2880.webp': ['49f5411be7bf33e1', '57d937d3'],
  'aerial-3840.webp': ['b592157d1d8f3339', '57d937d3'],
  'aerial-portrait-1920.webp': ['a44304751c2e927a', '57d937d3'],
  'aerial-portrait-2880.webp': ['72cc60a79166ccfb', '57d937d3'],
  'autumn-1440.webp': ['25ded499fa412e45', 'd9595ccf'],
  'autumn-1920.webp': ['037d04ceedebb47c', 'd9595ccf'],
  'autumn-2880.webp': ['adf729e6b7cd1977', 'd9595ccf'],
  'autumn-3840.webp': ['3bcbc6dff84c3c64', 'd9595ccf'],
  'autumn-5917.jpg': ['ccc47ef159f607a1', 'd9595ccf'],
  'autumn-960.webp': ['2804a78b0374f497', 'd9595ccf'],
  'autumn-wide-1440.webp': ['500ca810d03b3269', 'd9595ccf'],
  'autumn-wide-1920.webp': ['2c70062d534e96b4', 'd9595ccf'],
  'autumn-wide-2880.webp': ['821cc303d0d9f36d', 'd9595ccf'],
  'autumn-wide-3840.webp': ['a3a1e7d06e440e9a', 'd9595ccf'],
  'autumn-wide-6431.jpg': ['a534565e4d8ceb5b', 'd9595ccf'],
  'autumn-wide-960.webp': ['8730e857b80be230', 'd9595ccf'],
  'arch-1440.webp': ['e4a7650e2afeca7a', '214ee0b4'],
  'arch-1920.webp': ['17481da3cc0c5d94', '214ee0b4'],
  'arch-2880.webp': ['cadfa8f443ab878b', '214ee0b4'],
  'arch-3840.webp': ['65fc31dd0fd014c7', '214ee0b4'],
  'arch-6240.jpg': ['17a1275cbaece6fc', '214ee0b4'],
  'arch-960.webp': ['adbc0a3b8adaa07e', '214ee0b4'],
  'sunset-1440.webp': ['97bd6ed41a5e2d24', '4c4c410d'],
  'sunset-2053.jpg': ['f39f141b38e98f78', '4c4c410d'],
  'sunset-960.webp': ['5868b25f879008db', '4c4c410d'],
  'motto-1440.webp': ['c457fd69adc5e45f', 'd5f8d620'],
  'motto-1920.webp': ['f688e8f21b2f1206', 'd5f8d620'],
  'motto-2880.webp': ['e6e556c1969e2331', 'd5f8d620'],
  'motto-3840.webp': ['a657b50e8f39e01c', 'd5f8d620'],
  'motto-5383.jpg': ['fec006d776be87e3', 'd5f8d620'],
  'motto-960.webp': ['adaa50422c11db69', 'd5f8d620']
};
const campus = join(root, 'campus');
const revisions = {};
for (const name of readdirSync(campus).sort()) {
  if (!/^(?:aerial|autumn|arch|sunset|motto)(?:-portrait|-wide)?-\d+\.(?:webp|jpg)$/.test(name)) continue;
  const hash = createHash('sha256').update(readFileSync(join(campus, name))).digest('hex').slice(0, 16);
  revisions[name] = legacy[name]?.[0] === hash ? legacy[name][1] : hash;
}
// Keep the critical path inline. The worker uses the same list to reject
// late writes from tabs showing an older release.
for (const file of ['index.html', 'cover-sw.js']) {
  const path = join(root, '..', file);
  const source = readFileSync(path, 'utf8');
  const pattern = /^( *)const coverRevisions = \{[^}]*\};/m;
  if (!pattern.test(source)) throw Error('Missing cover revisions in ' + file);
  const updated = source.replace(pattern, (_, pad) => pad + 'const coverRevisions = ' +
    JSON.stringify(revisions, null, 2).replaceAll('\n', '\n' + pad) + ';');
  if (source !== updated) writeFileSync(path, updated);
}

async function buildWideNews() {
  const source = join(root, 'campus/autumn-5917.jpg');
  const output = join(root, 'campus/autumn-wide-');
  // Two generated margins, stored left then right. Never overlay the photograph.
  const edges = sharp(join(root, '../tools/autumn-edges.webp'));
  const {width, height} = await sharp(source).metadata();
  const margin = (await edges.metadata()).width / 2;
  const strip = left => edges.clone().extract({left, top: 0, width: margin, height}).png().toBuffer();
  const {data, info} = await sharp(source)
    .extend({left: margin, right: margin, top: 0, bottom: 0})
    .composite([
      {input: await strip(0), left: 0, top: 0},
      {input: await strip(margin), left: width + margin, top: 0}
    ]).raw().toBuffer({resolveWithObject: true});
  const master = sharp(data, {raw: info}).removeAlpha();
  const center = await master.clone().extract({left: margin, top: 0, width, height}).raw().toBuffer();
  if (!center.equals(await sharp(source).raw().toBuffer())) throw Error('News photo changed before encoding');
  for (const size of photoWidths) {
    await master.clone().resize(size).webp({quality: 93, effort: 5, smartSubsample: true})
      .toFile(output + size + '.webp');
  }
  await master.jpeg({quality: 94, mozjpeg: true}).toFile(output + info.width + '.jpg');
}

async function buildPortraits() {
  // Keep the full 3:5 view at the 48% focal point, plus a few pixels for filtering.
  for (const [size, height] of [[1920, 600], [2880, 900]]) {
    const source = readFileSync(join(root, 'campus/aerial-' + size + '.webp'));
    const visible = height * 3 / 5;
    const left = Math.floor((size - visible) * .48) - 3;
    const width = visible + 7;
    const region = {left, top: 0, width, height};
    const pixels = await sharp(source).extract(region).raw().toBuffer();
    // Preserve the original canvas geometry. Rescaling a narrower canvas rounds
    // CSS object-fit to different device pixels on fractional screen sizes.
    const result = await sharp(pixels, {raw: {width, height, channels: 3}})
      .extend({left, right: size - width - left, top: 0, bottom: 0})
      .webp({lossless: true, quality: 100, effort: 6}).toBuffer();
    const decoded = await sharp(result).extract(region).raw().toBuffer();
    if (!pixels.equals(decoded) || result.length >= source.length) {
      throw Error('Expected a smaller, pixel-identical portrait for aerial-' + size);
    }
    writeFileSync(join(root, 'campus/aerial-portrait-' + size + '.webp'), result);
  }
}

async function buildPreviews(browser) {
  const backups = {};
  const page = await browser.newPage({offline: true});

  async function encode(source, output, width, quality, backupWidth) {
    const mime = source.endsWith('.png') ? 'png' : source.endsWith('.jpg') ? 'jpeg' : 'webp';
    const input = 'data:image/' + mime + ';base64,' + readFileSync(join(root, source)).toString('base64');
    const [preview, backup] = await page.evaluate(async ({input, output, width, quality, backupWidth}) => {
      const image = new Image();
      image.src = input;
      await image.decode();

      function resize(limit, type, q) {
        const canvas = document.createElement('canvas');
        canvas.width = Math.min(limit, image.naturalWidth);
        canvas.height = Math.round(canvas.width * image.naturalHeight / image.naturalWidth);
        const ctx = canvas.getContext('2d', {alpha: false});
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        const url = canvas.toDataURL('image/' + type, q);
        if (!url.startsWith('data:image/' + type + ';base64,')) throw Error('Unsupported format ' + type);
        return url;
      }
      return [resize(width, output.endsWith('.jpg') ? 'jpeg' : 'webp', quality),
              backupWidth && resize(backupWidth, 'jpeg', .59)];
    }, {input, output, width, quality, backupWidth});

    writeFileSync(join(root, output), Buffer.from(preview.split(',')[1], 'base64'));
    if (!backup) return;
    const key = source.startsWith('campus/') ? output : source;
    (backups[dirname(key)] ??= {})[basename(key)] = backup;
  }
  for (const file of readdirSync(join(root, 'papers')).sort()) {
    if (!file.endsWith('-preview.png') && file !== 'fcosd.png') continue;
    const name = file.replace(/(-preview)?\.png$/, '-preview.webp');
    await encode('papers/' + file, 'papers/' + name, 1550, .91, 440);
  }
  for (const i of [2, 3, 4]) {
    await encode('research-' + i + '.jpg', 'research-' + i + '.webp', 1200, i === 2 ? .88 : .92, 400);
  }
  await encode('campus/aerial-3840.webp', 'campus/aerial-fallback.jpg', 1400, .74, 420);
  // Derive each cover directly from the original. Only the JPEG fallback needs a backup.
  for (const [file, widths] of [
    ['arch-6240.jpg', photoWidths], ['motto-5383.jpg', photoWidths], ['autumn-5917.jpg', photoWidths],
    // The original sunset JPEG is smaller than its 1920px WebP.
    ['sunset-2053.jpg', [960, 1440]]
  ]) {
    const source = 'campus/' + file;
    const base = 'campus/' + file.split('-')[0] + '-';
    for (const width of widths) {
      await encode(source, base + width + '.webp', width, .93);
    }
    await encode(source, base + 'fallback.jpg', 1440, .87, 420);
  }
  for (const file of ['1.jpg', '2.jpg', '3.jpg', '4.jpg', '5.png']) {
    await encode('tuanjian/' + file, 'tuanjian/' + file[0] + '-preview.webp', 960, .86, 320);
  }
  const logo = 'luck-logo-compact.svg';
  backups['.'][logo] = 'data:image/svg+xml;base64,' + readFileSync(join(root, logo)).toString('base64');
  for (const [directory, images] of Object.entries(backups)) {
    writeFileSync(join(root, directory, 'fallbacks.json'), JSON.stringify(images, null, 1) + '\n');
  }
}
