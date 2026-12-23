#!/usr/bin/env python3
"""Put each card on the home page in its room, in order, with its for-sale status.

Run from the top of the repository, before tools/build_vault_data.py:   python3 tools/apply_sorting.py

It reads tools/vault-sorting.json (written from the catalogue viewer's export by tools/sorting_from_export.py),
which holds for each catalogue number shown on the site
  room     PAINT, DECO (Decorative Arts), JEWEL (Jewelry & Gemstones) or CURIO (Curiosities)
  home     the one sector the work lives in: FLORA 1000, TERRA 2000, ARCH 3000, POP 4000, FORM 5000,
           PROP 6000, PORT 7000 for a painting; the room itself for anything else
  also     other sectors it relates to (cross-references)
  series   the series it belongs to, in order; a series is drawn as a constellation. The first is where the work
           stands on its sector's plan (the cell of that series); the others reach it by a line
  show     its place in the showcase, 1 first; showcase pieces lead their room
  avail    ask (price on request), keep (not for sale) or sale, with price in dollars
and rewrites index.html so that
  every card says its status as chosen in the catalogue,
  a card carries data-archive only when the work is no longer with the artist (given, sold, lost, scrapped or destroyed),
  each grid marked data-room holds that room's cards, showcase pieces first, and the Archive grid holds the rest.
It can be run again at any time; a second run changes nothing.
Nothing private belongs in vault-sorting.json: no owners' names and no notes.
"""
import json, re, os, html, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def path(*p): return os.path.join(ROOT, *p)
sorting = json.load(open(path('tools', 'vault-sorting.json'), encoding='utf-8'))
page = open(path('index.html'), encoding='utf-8').read()

GONE = re.compile(r'private collection|whereabouts unknown|\blost\b|scrapped|\bsold\b|destroyed', re.I)
CARD = re.compile(r'[ \t]*<figure class="art-card"[^>]*>.*?</figure>\n', re.S)
GRID = re.compile(r'(<div class="art-grid" data-room="(\w+)">\n)((?:[ \t]*<figure class="art-card"[^>]*>.*?</figure>\n)*)', re.S)

TAIL = re.compile(r'\s*·\s*(Price on request|Not for sale|\$[\d,]+)$')
def status_for(s, now):
    """A work still in progress keeps its stage and gains the choice: In progress · finishing · Price on request."""
    a = s.get('avail')
    if not a: return now
    base = TAIL.sub('', now)
    tail = 'Not for sale' if a == 'keep' else ('$' + format(int(s['price']), ',')) if a == 'sale' and s.get('price') else 'Price on request'
    if re.search(r'in progress', base, re.I): return base + ' · ' + tail
    return "Artist's collection · Not for sale" if a == 'keep' else tail

cards = []          # (catalogue number, place among the cards as found, text of the card)
for g in GRID.finditer(page):
    for c in CARD.finditer(g.group(3)):
        text = c.group(0)
        cv = re.search(r'class="art-id">(CV-\d{4})', text)
        if not cv: sys.exit('A card in a room has no catalogue number.')
        cv = cv.group(1)
        if cv not in sorting: sys.exit('No sorting for %s in tools/vault-sorting.json' % cv)
        s = sorting[cv]
        now = html.unescape(re.search(r'data-status="([^"]*)"', text).group(1))
        st = status_for(s, now)
        text = re.sub(r'data-status="[^"]*"', lambda m: 'data-status="%s"' % html.escape(st, quote=True), text, count=1)
        offer = bool(re.search(r'Price on request|Inquire|\$', st))
        text = re.sub(r'<span class="art-status[^"]*">[^<]*</span>',
                      lambda m: '<span class="art-status%s">%s</span>' % (' art-inq' if offer else '', html.escape(st, quote=False)), text, count=1)
        gone = bool(GONE.search(st))
        head = re.match(r'([ \t]*<figure class="art-card")([^>]*)>', text)
        attrs = re.sub(r'\s+data-archive\b', '', head.group(2)) + (' data-archive' if gone else '')
        text = head.group(1) + attrs + '>' + text[head.end():]
        cards.append(dict(cv=cv, n=len(cards), text=text, room='ARCHIVE' if gone else s['room'], show=s.get('show', 0)))

def ordered(room):
    mine = [c for c in cards if c['room'] == room]
    lead = sorted([c for c in mine if c['show']], key=lambda c: (c['show'], c['n']))
    rest = sorted([c for c in mine if not c['show']], key=lambda c: (c['cv'], c['n']))
    return ''.join(c['text'] for c in lead + rest)

page = GRID.sub(lambda g: g.group(1) + ordered(g.group(2)), page)
open(path('index.html'), 'w', encoding='utf-8').write(page)
count = {}
for c in cards: count[c['room']] = count.get(c['room'], 0) + 1
print('%d cards placed: %s' % (len(cards), ', '.join('%s %d' % kv for kv in sorted(count.items()))))
