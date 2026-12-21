"""Regenerate the header WOFF2 files after changing page titles or navigation.

Run python3 tools/build_fonts.py with fonttools[woff] installed.
The original body fonts and accompanying OFL notices stay in assets/fonts.
"""
from html import unescape
from io import BytesIO
from pathlib import Path
import re
from string import ascii_letters, digits

from fontTools import subset
from fontTools.ttLib import TTFont


ROOT = Path(__file__).resolve().parents[1]
FONTS = ROOT / 'assets/fonts'
NAV = ('nav.home', 'nav.news', 'nav.directions', 'nav.results', 'nav.members')
FILTERS = ('news.category', 'news.all', 'news.papers', 'news.awards', 'news.year',
           'news.allYears', 'news.empty', 'news.clear')


def build(source, target, text, suffix='critical'):
    font = TTFont(FONTS / (source + '.woff2'), recalcTimestamp=False)
    cutter = subset.Subsetter()
    cutter.populate(text=text)
    cutter.subset(font)

    # The display font's OFL reserves its original family name for upstream.
    if target == 'mona-sans':
        family = 'LUCK Menu Display' if suffix == 'menu' else 'LUCK Display'
        postscript = family.replace(' ', '') + '-Regular'
        names = {1: family, 3: postscript, 4: family + ' Regular', 6: postscript}
        for record in font['name'].names:
            if record.nameID in names:
                record.string = names[record.nameID].encode(record.getEncoding())

    data = BytesIO()
    font.save(data)
    data.seek(0)
    missing = set(map(ord, text)) - TTFont(data).getBestCmap().keys()
    if missing:
        raise ValueError(f'{source} lacks characters {sorted(map(chr, missing))}')
    output = FONTS / f'{target}-{suffix}.woff2'
    output.write_bytes(data.getvalue())
    print(f'{output.name}  {output.stat().st_size} bytes')


if __name__ == '__main__':
    page = (ROOT / 'index.html').read_text(encoding='utf-8')
    script = (ROOT / 'script.js').read_text(encoding='utf-8')
    zh = dict(re.findall(r'data-i18n="([^"]+)">([^<]+)<', page))
    en = dict(re.findall(r"'([\w.]+)'\s*:\s*'([^']*)'", page + script))

    def labels(*keys):
        return ' '.join(unescape(zh[key]) + ' ' + en[key] for key in keys)

    nav = labels(*NAV)
    titles = labels('home.heroTitle')
    affiliation = labels('home.affiliation')
    # English news entries and fixed header text share the same sans face.
    # The first contact address can be visible while a cover is still arriving.
    latin = set(map(ord, ascii_letters + digits + " /·.,:;!?&@'-()©‑–—’“”\u00a0"))
    available = TTFont(FONTS / 'inter-latin.woff2').getBestCmap()
    build('inter-latin', 'inter', ''.join(map(chr, sorted(latin & available.keys()))))
    # Compact navigation shares the title face. Inter supplies the middle dot.
    build('mona-sans-latin', 'mona-sans', ''.join(c for c in nav + titles if ord(c) < 256))
    chinese = nav + titles + affiliation + labels(*FILTERS) + '中共条新闻'
    # Keep FreeType's CJK alignment references consistent with the body font.
    alignment = '进理自对我来'
    chinese += alignment
    build('noto-sans-sc-site', 'noto-sans-sc', ''.join(c for c in chinese if ord(c) >= 0x2e80))
    build('noto-sans-sc-site', 'noto-sans-reader', '正在加载')

    # Only an opened menu needs these faces. Keep whole Latin words together
    # for kerning, but let the existing SC face supply its own characters.
    menu = page.split('id="navLinks"', 1)[1].split('</nav>', 1)[0]
    copy = labels(*re.findall(r'data-i18n="([^"]+)"', menu))
    copy += re.search(r'class="nav-intro"[^>]*>([^<]+)', menu)[1]
    extra = sorted(c for c in set(copy) - set(chinese) if ord(c) >= 0x2e80)
    # Match small-size CJK hinting and the 22ch tagline width (measured using 0).
    build('noto-sans-sc-site', 'noto-sans-sc', ''.join(extra) + alignment + '能', 'menu')
    build('mona-sans-latin', 'mona-sans', ''.join(c for c in copy if ord(c) < 0x2e80) + '0', 'menu')
