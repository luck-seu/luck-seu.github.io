// Optional maintenance after changing styles.css, papers, reader code or non-cover images.
// node tools/update_content.mjs [--check]  (Node 22+, no website build step)
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
const path = name => new URL('../' + name, import.meta.url);
const text = name => readFileSync(path(name), 'utf8');
const digest = data => createHash('sha256').update(data).digest('hex');
const version = name => digest(readFileSync(path(name))).slice(0, 16);
function update(name, content) {
  if (text(name) === content) return;
  if (process.argv.includes('--check')) throw Error('Stale content catalogue in ' + name);
  writeFileSync(path(name), content);
}

// Only the operator list is requested. No canvas, rasterization or PDF edits.
globalThis.DOMMatrix ??= class {};
const pdfjs = await import('../assets/pdfjs/build/pdf.min.mjs');
pdfjs.GlobalWorkerOptions.workerSrc = './pdf.worker.min.mjs';
const block = 32768;
const papers = {};
for (const row of text('assets/papers/pdf/sources.csv').trim().split(/\r?\n/).slice(1)) {
  const [file, , , sha] = row.split(',');
  const bytes = new Uint8Array(readFileSync(path('assets/papers/pdf/' + file)));
  if (digest(bytes) !== sha) throw Error('Check sources.csv for ' + file);
  const ranges = new pdfjs.PDFDataRangeTransport(bytes.length, bytes.slice(0, block));
  const chunks = new Set([0]);
  ranges.requestDataRange = (start, end) => {
    for (let i = start / block; i * block < end; ++i) chunks.add(i);
    queueMicrotask(() => ranges.onDataRange(start, bytes.slice(start, end)));
  };
  const task = pdfjs.getDocument({range:ranges, rangeChunkSize:block, disableAutoFetch:true, disableStream:true, verbosity:0});
  const doc = await task.promise;
  const page = await doc.getPage(1);
  await page.getOperatorList();
  await task.destroy();
  const runs = [];
  for (const i of [...chunks].sort((a,b) => a-b)) {
    if (runs.at(-1)?.[1] === i) runs.at(-1)[1]++;
    else runs.push([i, i + 1]);
  }
  papers[file.slice(0, -4)] = [sha, bytes.length, runs];
}

const resources = {};
const mark = name => name + '?v=' + (resources[name] = version('assets/' + name));
const modules = /(pdfjs\/(?:build|web)\/[a-z._]+\.(?:mjs|css))(?:\?v=\w+)?/g;
const reader = 'assets/reader/';
update(reader + 'reader.mjs', text(reader + 'reader.mjs').replace(modules, (_, name) => mark(name)));
const readerHtml = text(reader + 'index.html')
  .replace(modules, (_, name) => mark(name))
  .replace(/(reader\.(?:mjs|css))(?:\?v=\w+)?/g, (_, name) => mark('reader/' + name).slice(7));
const index = text('index.html')
  .replace(/href="styles\.css(?:\?v=[\w-]+)?"/, () => 'href="' + mark('../styles.css').slice(3) + '"')
  .replace(/assets\/((?:papers\/[a-z0-9-]+-preview|tuanjian\/\d-preview|research-\d)\.webp)(?:\?v=\w+)?/g,
    (_, name) => 'assets/' + mark(name));
const literal = values => '{\n' + Object.entries(values).map(([name, value]) =>
  '    ' + JSON.stringify(name) + ': ' + JSON.stringify(value)).join(',\n') + '\n  }';
update('assets/content.js', text('assets/content.js')
  .replace(/const block = \d+;/, 'const block = ' + block + ';')
  .replace(/const papers = \{[^}]*\};/, 'const papers = ' + literal(papers) + ';')
  .replace(/const resources = \{[^}]*\};/, 'const resources = ' + literal(resources) + ';'));
const script = 'content.js?v=' + version('assets/content.js');
for (const [file, source] of [['index.html', index], [reader + 'index.html', readerHtml], ['cover-sw.js', text('cover-sw.js')]]) {
  update(file, source.replace(/content\.js(?:\?v=\w+)?/g, script));
}
