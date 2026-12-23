#!/usr/bin/env python3
"""Rebuild the data the galaxy and the gallery read.

Run from the top of the repository:   python3 tools/build_vault_data.py

It reads
  index.html                 the cards of every work shown on the home page (title, label, status, images)
  tools/vault-codes.json     each shown work's catalogue codes: class, genre and theme only
  tools/vault-sorting.json   each shown work's room, home sector, cross-references, series, showcase place and
                             for-sale choice (run tools/apply_sorting.py first: it puts the cards in their rooms);
                             the works behind the door take their cross-references and series from it too
  tools/vault-more.json      a short description (alt text) for an extra view named in a card's data-more
  tools/vault-process.json   the pictures chosen for a work, each with a two- or three-word descriptor (tag), a caption
                             and a description: its stages in the making (wip), its references (refs), and close
                             views of the finished piece (detail)
  eighteen-plus.html         the cards of the works behind the door (Classified, 12,000)
  tools/vault-classified-making.json   a descriptor, caption and description for each in-progress picture named in
                             one of those cards' data-more
and writes
  assets/data/vault-works.js        the open galaxy and gallery. Of the works behind the door it carries their number
                             and, for the constellations, one nameless mark for each: the series it belongs to, its
                             size and how far along it is. No title, number, picture or description of them is here.
  assets/data/vault-classified.js   the works behind the door, for the Classified sector's chart and systems. The
                             pages load it only after a visitor has said they are an adult.

Every work is also given the two things a star chart shows of it: sz, its size in four steps (1 small, under
200 square inches; 2 medium, under 500; 3 large, under 1,000; 4 extra large), read from the label, and lv, how far
along it is (0 no longer with the artist, 1 in progress, 2 finishing, 3 needs varnish, 4 done), read from its status.
The order of a work's series in tools/vault-sorting.json matters: the first one is where the work stands on a
sector's plan; the others reach it by a line.

It needs Pillow, to read the size of each picture so the pages can keep its place while it loads.

To add a work: add its card to index.html, its codes to tools/vault-codes.json and its sorting to
tools/vault-sorting.json, run tools/apply_sorting.py, then run this.
Nothing private belongs in these files: no owners' names, notes, descriptors, flags or sources.
"""
import json, re, os, html, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def path(*p): return os.path.join(ROOT, *p)

# ---- what a star chart shows of a work: its size in four steps, and how far along it is ----
PAPER = {'A4': (8.3, 11.7), 'B4': (10.1, 14.3), 'A3': (11.7, 16.5), 'F4': (13.1, 9.5), 'B2': (20.3, 28.7), 'B1': (28.7, 40.6)}
def _inches(text):
    total = 0.0
    for part in text.strip().split():
        if '/' in part:
            a, b = part.split('/'); total += float(a) / float(b)
        else:
            total += float(part)
    return total
def size_step(label, cls):
    """1 small, 2 medium, 3 large, 4 extra large. A painting with no size on its label is drawn medium;
    anything that is not a painting is drawn small."""
    m = re.search(r'(\d+(?: \d+/\d+)?)\s*×\s*(\d+(?: \d+/\d+)?)', label)
    area = None
    if m:
        area = _inches(m.group(1)) * _inches(m.group(2))
    else:
        for name, (x, y) in PAPER.items():
            if re.search(r'\b' + name + r'\b', label):
                area = x * y; break
    if area is None:
        return 2 if cls == 'PTG' else 1
    return 1 if area < 200 else 2 if area < 500 else 3 if area < 1000 else 4
def level(status, wip, archive):
    """0 no longer with the artist, 1 in progress, 2 finishing, 3 needs varnish, 4 done."""
    if archive: return 0
    if re.search(r'needs varnish', status, re.I): return 3
    if re.search(r'finishing', status, re.I): return 2
    return 1 if wip else 4

codes = json.load(open(path('tools', 'vault-codes.json'), encoding='utf-8'))
sorting = json.load(open(path('tools', 'vault-sorting.json'), encoding='utf-8'))
process = json.load(open(path('tools', 'vault-process.json'), encoding='utf-8'))
more_alt = json.load(open(path('tools', 'vault-more.json'), encoding='utf-8'))
page = open(path('index.html'), encoding='utf-8').read()

cards = []
for m in re.finditer(r'<figure class="art-card"([^>]*)>(.*?)</figure>', page, re.S):
    attrs, body = m.group(1), m.group(2)
    def g(pat, src=body):
        f = re.search(pat, src, re.S)
        return f.group(1) if f else ''
    shown = g(r'class="art-id">([^<]*)<')
    cv = re.match(r'CV-\d{4}', shown)
    if not cv:
        continue                                   # loose gemstones and other uncatalogued cards
    cv = cv.group(0)
    if cv not in codes:
        sys.exit('No codes for %s in tools/vault-codes.json' % cv)
    if cv not in sorting:
        sys.exit('No sorting for %s in tools/vault-sorting.json' % cv)
    cards.append(dict(cv=cv, id=shown, title=html.unescape(g(r'data-title="([^"]*)"')),
                      meta=html.unescape(g(r'data-meta="([^"]*)"')), status=html.unescape(g(r'data-status="([^"]*)"')),
                      full=g(r'href="([^"]*)"'), thumb=g(r'<img src="([^"]*)"'), alt=html.unescape(g(r'alt="([^"]*)"')),
                      w=int(g(r'width="(\d+)"') or 0), h=int(g(r'height="(\d+)"') or 0), archive='data-archive' in attrs,
                      more=[x for x in g(r'data-more="([^"]*)"').split('|') if x]))

count = {}
for c in cards: count[c['cv']] = count.get(c['cv'], 0) + 1
seen, works = {}, []
os.makedirs(path('assets', 'data'), exist_ok=True)
for c in cards:
    seen[c['cv']] = seen.get(c['cv'], 0) + 1
    key = c['cv'] + ('-%d' % seen[c['cv']] if count[c['cv']] > 1 else '')   # several cards can share one number
    parts = [p.strip() for p in c['meta'].split(' · ')]
    dated = [p for p in parts if re.search(r'\b(19|20)\d\d\b', p)]
    date = dated[-1] if dated else ''
    label = ' · '.join(p for p in parts if p != date) if date else c['meta']
    years = re.findall(r'(?:19|20)\d\d', date)
    code = codes[c['cv']]
    subs = [t.strip() for t in code['theme'].split('+') if t.strip()]
    # one home for each work: its sector, or the Archive once it is no longer with the artist
    srt = sorting[c['cv']]
    arms = ['ARCHIVE'] if c['archive'] else [srt['home']]
    with Image.open(path(c['full'])) as im: fw, fh = im.size      # the full picture's own size
    p = process.get(key, {})
    # the other views a card carries (data-more) are close views of the finished piece too
    views = []
    for n, src in enumerate(c['more'], 2):
        th = src[:-4] + '-thumb.jpg'
        views.append(dict(src=src, thumb=th if os.path.exists(path(th)) else src, tag='View %d' % n,
                          cap='Another view of the piece.', alt=more_alt.get(src, '%s, view %d' % (c['title'], n))))
    works.append(dict(key=key, id=c['id'], title=c['title'], label=label, date=date[:1].upper() + date[1:],
                      year=int(years[-1]) if years else None, status=c['status'],
                      wip=bool(re.search(r'in progress', c['status'], re.I)), archive=c['archive'],
                      full=c['full'], thumb=c['thumb'], alt=c['alt'], w=c['w'], h=c['h'], fw=fw, fh=fh,
                      cls=code['class'], genre=code['genre'], subs=subs, arms=arms, home=srt['home'],
                      also=srt.get('also', []), series=srt.get('series', []), show=srt.get('show', 0), avail=srt.get('avail', ''),
                      sz=size_step(label, code['class']), lv=level(c['status'], bool(re.search(r'in progress', c['status'], re.I)), c['archive']),
                      process=p.get('wip', []), refs=p.get('refs', []), details=p.get('detail', []) + views))

# ---- the works behind the door: the same record for each, from the room's own cards ----
room = open(path('eighteen-plus.html'), encoding='utf-8').read()
making = json.load(open(path('tools', 'vault-classified-making.json'), encoding='utf-8'))
ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']
behind, seen = [], {}
for m in re.finditer(r'<figure class="art-card"([^>]*)>(.*?)</figure>', room, re.S):
    attrs, body = m.group(1), m.group(2)
    def g(pat, src=body):
        f = re.search(pat, src, re.S)
        return f.group(1) if f else ''
    shown = g(r'class="art-id">([^<]*)<')
    cv = re.match(r'CV-\d{4}', shown)
    if not cv:
        sys.exit('A card in eighteen-plus.html has no catalogue number: %s' % html.unescape(g(r'data-title="([^"]*)"')))
    cv = cv.group(0)
    seen[cv] = seen.get(cv, 0) + 1
    key = cv + ('-%d' % seen[cv] if seen[cv] > 1 else '')
    if cv in count: key += '-18'     # a work with a view in the open rooms too: this one is its view behind the door
    title, meta, status = (html.unescape(g(r'data-%s="([^"]*)"' % k)) for k in ('title', 'meta', 'status'))
    parts = [p.strip() for p in meta.split(' · ')]
    dated = [p for p in parts if re.search(r'\b(19|20)\d\d\b', p)]
    date = dated[-1] if dated else ''
    label = ' · '.join(p for p in parts if p != date) if date else meta
    years = re.findall(r'(?:19|20)\d\d', date)
    full, thumb = g(r'href="([^"]*)"'), g(r'<img data-src="([^"]*)"')
    with Image.open(path(full)) as im: fw, fh = im.size
    # the other pictures a card carries are stages in the making when their names say so, and views of the piece otherwise
    stages, views = [], []
    for src in [x for x in g(r'data-more="([^"]*)"').split('|') if x]:
        th = src[:-4] + '-thumb.jpg'
        pic = dict(src=src, thumb=th if os.path.exists(path(th)) else src)
        if '-making-' in src:
            d = making.get(src, {})
            pic.update(tag=d.get('tag', 'Earlier state'), cap=d.get('cap', 'The work at an earlier stage.'),
                       alt=d.get('alt', '%s at an earlier stage' % title))
            stages.append(pic)
        else:
            pic.update(tag='View %d' % (len(views) + 2), cap='Another view of the piece.', alt='%s, view %d' % (title, len(views) + 2))
            views.append(pic)
    behind.append(dict(key=key, id=shown, title=title, label=label, date=date[:1].upper() + date[1:],
                       year=int(years[-1]) if years else None, status=status,
                       wip=bool(re.search(r'in progress', status, re.I)), archive='data-archive' in attrs,
                       full=full, thumb=thumb, alt=html.unescape(g(r'alt="([^"]*)"')),
                       w=int(g(r'width="(\d+)"') or 0), h=int(g(r'height="(\d+)"') or 0), fw=fw, fh=fh,
                       cls=codes.get(cv, {}).get('class', 'PTG'), genre='', subs=[], arms=['CLASSIFIED'], also=sorting.get(cv, {}).get('also', []),
                       series=sorting.get(cv, {}).get('series', []),
                       sz=size_step(label, codes.get(cv, {}).get('class', 'PTG')), lv=level(status, bool(re.search(r'in progress', status, re.I)), 'data-archive' in attrs),
                       process=stages, refs=[], details=views))
js = json.dumps(behind, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
with open(path('assets', 'data', 'vault-classified.js'), 'w', encoding='utf-8') as f:
    f.write("/* Chrysanthemum Vault: the works behind the door (Classified, 12,000).\n"
            "   Made by tools/build_vault_data.py from the cards in eighteen-plus.html. A page loads this file only after\n"
            "   a visitor has said they are 18 or older; until then it knows nothing of these works but how many there are. */\n"
            "window.VAULT_CLASSIFIED_WORKS=" + js + ";\n")
print('%d works written to assets/data/vault-classified.js' % len(behind))

# ---- one nameless mark for each work behind the door, for the open pages' constellations ----
marks = sorted((dict(s=b['series'], z=b['sz'], l=b['lv']) for b in behind), key=lambda m: (json.dumps(m['s'], ensure_ascii=False), m['z'], m['l']))
js = json.dumps(works, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
with open(path('assets', 'data', 'vault-works.js'), 'w', encoding='utf-8') as f:
    f.write("/* Chrysanthemum Vault: the works shown in the galaxy and the gallery.\n"
            "   Made by tools/build_vault_data.py from the home page's cards, the public part of the catalogue codes\n"
            "   (class, genre, theme) and each work's sorting. Owner names, notes, descriptors, flags and sources are not here. */\n"
            "window.VAULT_WORKS=" + js + ";\n"
            "/* how many works stand behind the door (Classified, 12,000) */\n"
            "window.VAULT_CLASSIFIED=%d;\n"
            "/* one nameless mark for each of them, so a series can be drawn whole: the series it belongs to (s), its size (z)\n"
            "   and how far along it is (l). They are in no order that says which work is which. */\n"
            "window.VAULT_CLASSIFIED_STARS=%s;\n" % (len(behind), json.dumps(marks, ensure_ascii=False, separators=(',', ':'))))
print('%d works written to assets/data/vault-works.js' % len(works))
