// With Node and sharp (tested with 0.34.5), run:
// node tools/build_images.mjs --portraits-only or --wide-news-only
// After a manual replacement, --versions-only updates only the HTML cache keys.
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

// Hash each family separately so text edits and unrelated photos don't
// invalidate already downloaded variants. No image tools needed for this step.
const index = join(root, '../index.html');
const html = readFileSync(index, 'utf8');
const campus = join(root, 'campus');
const photos = readdirSync(campus).filter(name => /-\d+\.(webp|jpg)$/.test(name)).sort();
const families = {home:'aerial', news:'autumn', directions:'arch', results:'sunset', members:'motto'};
const keys = Object.entries(families).map(([key, prefix]) => {
  const hash = createHash('sha256');
  for (const name of photos) {
    if (name.startsWith(prefix + '-')) hash.update(name).update(readFileSync(join(campus, name)));
  }
  return key + ": '" + hash.digest('hex').slice(0, 8) + "'";
});
const pattern = /const revisions = \{[^}]+\};/;
if (!pattern.test(html)) throw Error('Missing cover revisions in index.html');
const updated = html.replace(pattern, 'const revisions = {' + keys.join(', ') + '};');
if (updated !== html) writeFileSync(index, updated);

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
  for (const file of ['gate-1440', 'aerial-3840', 'dome-3840', 'winter-1536', 'portico-1536', 'reflection-3840',
                      'landmark-800', 'avenue-534']) {
    const [name, width] = file.split('-');
    await encode('campus/' + file + '.webp', 'campus/' + name + '-fallback.jpg', width === '3840' ? 1400 : 900, .74, 420);
  }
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
