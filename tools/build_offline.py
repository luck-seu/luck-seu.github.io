"""Build a static ZIP for double-click offline reading: python3 tools/build_offline.py [output.zip]."""
import base64
import csv
import hashlib
import json
from pathlib import Path
import sys
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'assets'
CAMPUS = ASSETS / 'campus'
READER = ASSETS / 'reader'
PDFJS = ASSETS / 'pdfjs'
PAPERS = ASSETS / 'papers/pdf'


def encode(data):
    return base64.b64encode(data).decode('ascii')


def offline_html(path):
    # file: uses bundled Blob modules, with no HTTP cache or range requests.
    return ''.join(line for line in path.read_text(encoding='utf-8').splitlines(keepends=True)
                   if 'rel="modulepreload"' not in line and 'content.js' not in line)


def build(out):
    # Keep the original PDFs for direct links, downloads and print. file: blocks fetch()
    # and ES module requests, so supply lazy, local-only copies in the ZIP as well.
    with (PAPERS / 'sources.csv').open(encoding='utf-8') as manifest:
        papers = list(csv.DictReader(manifest))
    # Each active cover has a JPEG fallback. Keep its entire family, including
    # portrait and wide variants, without copying retired photos from the repo.
    backups = json.loads((CAMPUS / 'fallbacks.json').read_text(encoding='utf-8'))
    covers = tuple(name.removesuffix('fallback.jpg') for name in backups)
    skip = {READER / 'index.html', READER / 'reader.mjs', ASSETS / 'content.js',
            ASSETS / 'jiahui-jin.jpg', ASSETS / 'luck-logo.png', ASSETS / 'luck-logo.svg'}
    with ZipFile(out, 'w', compression=ZIP_DEFLATED, compresslevel=4) as archive:
        for path in sorted(ASSETS.rglob('*')):
            if not path.is_file() or path in skip:
                continue
            if path.parent == CAMPUS and path.suffix in {'.jpg', '.webp'} and not path.name.startswith(covers):
                continue
            archive.write(path, path.relative_to(ROOT))
        for filename in ('.nojekyll', 'script.js', 'styles.css'):
            archive.write(ROOT / filename, filename)
        index = offline_html(ROOT / 'index.html')
        archive.writestr('index.html', index.replace('<html ', '<html data-offline ', 1))

        reader = offline_html(READER / 'index.html')
        start = reader.index('<script type="module" src="reader.mjs')
        end = reader.index('</script>', start)
        code = (READER / 'reader.mjs').read_text(encoding='utf-8')
        archive.writestr('assets/reader/index.html', reader[:start] + '<script type="module">' + code + reader[end:])

        modules = [PDFJS / 'build/pdf.min.mjs', PDFJS / 'build/pdf.worker.min.mjs', PDFJS / 'web/pdf_viewer.mjs']
        resources = [p for folder in ('standard_fonts', 'wasm', 'iccs') for p in (PDFJS / folder).iterdir()
                     if p.is_file() and not p.name.startswith('LICENSE')]
        files = {p.name: encode(p.read_bytes()) for p in sorted(modules + resources)}
        archive.writestr('assets/reader/offline/pdfjs.js', 'window.offlineReader=' + json.dumps(files) + ';')
        for row in papers:
            path = PAPERS / row['filename']
            data = path.read_bytes()
            if not data.startswith(b'%PDF-') or hashlib.sha256(data).hexdigest() != row['sha256']:
                raise ValueError(f'Invalid PDF or checksum mismatch: {path.name}')
            archive.writestr(f'assets/reader/offline/papers/{path.stem}.js', 'window.offlinePaper="' + encode(data) + '";')
    print(f'{out}: {len(papers)} PDFs, {sum(int(row["pages"]) for row in papers)} pages')


if __name__ == '__main__':
    build(Path(sys.argv[1]) if len(sys.argv) > 1 else Path('LUCK-site.zip'))
