#!/usr/bin/env python3
"""Bring the sorting made in the catalogue viewer into tools/vault-sorting.json.

Run from the top of the repository, before tools/apply_sorting.py and tools/build_vault_data.py:

    python3 tools/sorting_from_export.py "/path/to/Chrysanthemum Vault notes 2026-12-23.json"
    python3 tools/sorting_from_export.py export.json --rename "Old name=New name"

The viewer's export holds two things: the artist's private notes, and a block called "sorting" with one entry for
every work in the catalogue. This reads only the sorting block, only for the works already in
tools/vault-sorting.json (the works the site shows), and keeps only what the site uses:

  room     PAINT, DECO, JEWEL or CURIO
  home     the one sector the work lives in
  also     the other sectors it relates to
  series   the series it belongs to, in the artist's order; the first is where the work stands
  show     its place in the showcase
  avail    ask, keep or sale, with price

Nothing else is carried over: no notes, no titles, no file names, no owners' names. The export itself is private and
must never be added to the repository.

--rename changes a series' name on the way in, for a name the artist has changed since the export was made.
It prints what changed, so the change can be read before it is committed.
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILE = os.path.join(ROOT, 'tools', 'vault-sorting.json')
ROOM = {'Painting': 'PAINT', 'Decorative Arts': 'DECO', 'Jewelry & Gemstones': 'JEWEL', 'Curiosities': 'CURIO'}
SECTOR = {'1000': 'FLORA', '2000': 'TERRA', '3000': 'ARCH', '4000': 'POP', '5000': 'FORM', '6000': 'PROP', '7000': 'PORT',
          '8000': 'DECO', '9000': 'JEWEL', '10,000': 'CURIO'}
FIELDS = ('room', 'home', 'also', 'series', 'show', 'avail', 'price')


def sector(text):
    number = text.split(' ')[0]
    if number not in SECTOR:
        sys.exit('The export names a sector this tool does not know: %r' % text)
    return SECTOR[number]


def entry(v, rename):
    if v['room'] not in ROOM:
        sys.exit('The export names a room this tool does not know: %r' % v['room'])
    room = ROOM[v['room']]
    e = {'room': room, 'home': sector(v['sector']) if room == 'PAINT' and v['sector'] else room}
    also = [a for a in (sector(a) for a in v['alsoRelatesTo']) if a != e['home']]
    if also:
        e['also'] = also
    series = []
    for name in v['series']:
        name = rename.get(name, name)
        if name not in series:          # two names renamed to one leave it once, where the first stood
            series.append(name)
    if series:
        e['series'] = series
    if v['showcase'] not in ('', None):
        e['show'] = int(v['showcase'])
    a = v['availability']
    if a == 'Price on request':
        e['avail'] = 'ask'
    elif a == 'Not for sale':
        e['avail'] = 'keep'
    elif a:
        m = re.match(r'\$?([\d,]+)$', a)
        if not m:
            sys.exit('The export has a for-sale choice this tool does not know: %r' % a)
        e['avail'] = 'sale'
        e['price'] = int(m.group(1).replace(',', ''))
    return e


def main(argv):
    args, rename = [], {}
    it = iter(argv)
    for a in it:
        if a == '--rename':
            pair = next(it, '')
            if '=' not in pair:
                sys.exit('--rename takes "Old name=New name"')
            old, new = pair.split('=', 1)
            rename[old.strip()] = new.strip()
        else:
            args.append(a)
    if len(args) != 1:
        sys.exit(__doc__)
    export = json.load(open(args[0], encoding='utf-8'))['sorting']
    now = json.load(open(FILE, encoding='utf-8'))
    new = {}
    for cv in now:
        if cv not in export:
            sys.exit('The export has no entry for %s, which the site shows.' % cv)
        new[cv] = entry(export[cv], rename)
    changed = {f: [cv for cv in now if now[cv].get(f) != new[cv].get(f)] for f in FIELDS}
    open(FILE, 'w', encoding='utf-8').write(json.dumps(new, ensure_ascii=False, indent=0, separators=(',', ':')))
    names = sorted({s for e in new.values() for s in e.get('series', [])})
    print('%d works read. Changed: %s.' % (len(new), ', '.join('%s on %d' % (f, len(changed[f])) for f in FIELDS if changed[f]) or 'nothing'))
    for cv in changed['home']:
        print('  %s moves from %s to %s' % (cv, now[cv].get('home'), new[cv].get('home')))
    print('%d series: %s' % (len(names), ', '.join(names)))
    for old in rename:
        if not any(old in v['series'] for v in export.values()):
            print('  note: no work in the export carries the series %r' % old)


if __name__ == '__main__':
    main(sys.argv[1:])
