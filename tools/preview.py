"""Loopback preview with image and PDF ranges. Run: python3 tools/preview.py [--port 5500]."""
import argparse
import gzip
import hashlib
import json
import mimetypes
import re
from functools import lru_cache
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

PUBLIC = {'index.html', 'script.js', 'styles.css', 'cover-sw.js'}
TYPES = {'.mjs': 'text/javascript', '.js': 'text/javascript', '.wasm': 'application/wasm',
         '.webp': 'image/webp', '.pdf': 'application/pdf', '.woff2': 'font/woff2'}
TEXT = {'.html', '.css', '.js', '.mjs', '.json', '.svg'}


@lru_cache(maxsize=128)
def strong_etag(file, revision):
    # Reuse the digest for successive ranges of the same file revision.
    return '"' + hashlib.sha256(file.read_bytes()).hexdigest() + '"'


def single_range(header, size):
    """Inclusive offsets. Unsupported/multiple ranges fall back to the entire document."""
    pair = re.fullmatch(r'bytes=(\d{0,18})-(\d{0,18})', header.strip())
    if not pair or not any(pair.groups()):
        return None
    start, end = pair.groups()
    if not start:
        return max(0, size - int(end)), size - 1
    return int(start), min(int(end) + 1 if end else size, size) - 1


class Preview(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        root = self.server.root
        try:
            path = unquote(urlsplit(self.path).path)
            file = (root / ('index.html' if path == '/' else path[1:])).resolve()
            name = file.relative_to(root).as_posix()
            if (name not in PUBLIC and not name.startswith('assets/')) or not file.is_file():
                return self.send_error(404)
            stat = file.stat()
            size = stat.st_size
            mime = TYPES.get(file.suffix) or mimetypes.guess_type(file)[0] or 'application/octet-stream'
            ranges = file.suffix == '.pdf' or (mime.startswith('image/') and file.suffix not in TEXT)
            etag = strong_etag(file, (stat.st_mtime_ns, stat.st_ctime_ns, size)) if ranges else None
        except (ValueError, OSError, RuntimeError):
            return self.send_error(404)
        part = None
        if ranges and self.command == 'GET' and self.headers.get('If-Range', etag) == etag:
            part = single_range(self.headers.get('Range', ''), size)
        first, last = part or (0, size - 1)
        invalid = part and (last < first or first >= size)
        status = 416 if invalid else 206 if part else 200
        if getattr(self.server, 'trace_covers', False) and name.startswith('assets/campus/'):
            # The HTTP cache can issue a Range request hidden behind a logical 200.
            print(json.dumps(dict(sample=self.headers.get('X-Luck-Sample'), file=file.name,
                                  range=self.headers.get('Range'), ifRange=self.headers.get('If-Range'),
                                  status=status, first=first, last=last, size=size)), flush=True)
        self.send_response(status)
        if ranges:
            self.send_header('Accept-Ranges', 'bytes')
            self.send_header('ETag', etag)
        if invalid:
            self.send_header('Content-Range', f'bytes */{size}')
            self.send_header('Content-Length', '0')
            self.end_headers()
            return
        self.send_header('Content-Type', mime + ('; charset=utf-8' if mime.startswith('text/') else ''))
        self.send_header('Cache-Control', self.server.cache)
        if part:
            self.send_header('Content-Range', f'bytes {first}-{last}/{size}')
        remaining = last - first + 1
        compressed = None
        if file.suffix in TEXT:
            self.send_header('Vary', 'Accept-Encoding')
            if 'gzip' in [v.strip() for v in self.headers.get('Accept-Encoding', '').split(',')]:
                compressed = gzip.compress(file.read_bytes(), compresslevel=6, mtime=0)
                self.send_header('Content-Encoding', 'gzip')
                remaining = len(compressed)
        self.send_header('Content-Length', str(remaining))
        self.end_headers()
        if self.command == 'HEAD':
            return
        try:
            if compressed is not None:
                return self.wfile.write(compressed)
            with file.open('rb') as source:
                source.seek(first)
                while remaining:
                    data = source.read(min(65536, remaining))
                    if not data:
                        break
                    self.wfile.write(data)
                    remaining -= len(data)
        except (BrokenPipeError, ConnectionResetError):
            self.close_connection = True  # PDF.js may cancel the first full response after its headers.


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=5500)
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument('--cache-seconds', type=int, default=0, help='Use a public HTTP cache lifetime for benchmarks.')
    parser.add_argument('--trace-covers', action='store_true', help='Log cover requests as JSON lines after the URL.')
    args = parser.parse_args()
    with ThreadingHTTPServer(('127.0.0.1', args.port), Preview) as server:
        server.root = args.root.resolve(strict=True)
        server.trace_covers = args.trace_covers
        server.cache = f'public, max-age={args.cache_seconds}' if args.cache_seconds > 0 else 'no-cache'
        print(f'http://127.0.0.1:{server.server_port}/', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
