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


def build(source, target, text):
    font = TTFont(FONTS / (source + '.woff2'), recalcTimestamp=False)
    cutter = subset.Subsetter()
    cutter.populate(text=text)
    cutter.subset(font)

    # The display font's OFL reserves its original family name for upstream.
    if target == 'mona-sans':
        names = {1: 'LUCK Display', 3: 'LUCKDisplay-Regular', 4: 'LUCK Display Regular',
                 6: 'LUCKDisplay-Regular'}
        for record in font['name'].names:
            if record.nameID in names:
                record.string = names[record.nameID].encode(record.getEncoding())

    data = BytesIO()
    font.save(data)
    data.seek(0)
    missing = set(map(ord, text)) - TTFont(data).getBestCmap().keys()
    if missing:
        raise ValueError(f'{source} lacks characters {sorted(map(chr, missing))}')
    output = FONTS / (target + '-critical.woff2')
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
    latin = set(map(ord, ascii_letters + digits + " /·.,:;!?&'-()©‑–—’“”\u00a0"))
    available = TTFont(FONTS / 'inter-latin.woff2').getBestCmap()
    build('inter-latin', 'inter', ''.join(map(chr, sorted(latin & available.keys()))))
    # Compact navigation shares the title face. Inter supplies the middle dot.
    build('mona-sans-latin', 'mona-sans', ''.join(c for c in nav + titles if ord(c) < 256))
    chinese = nav + titles + affiliation + labels(*FILTERS) + '中共条新闻'
    # Keep FreeType's CJK alignment references consistent with the body font.
    chinese += '进理自对我来'
    build('noto-sans-sc-site', 'noto-sans-sc', ''.join(c for c in chinese if ord(c) >= 0x2e80))
    build('noto-sans-sc-site', 'noto-sans-reader', '正在加载')
