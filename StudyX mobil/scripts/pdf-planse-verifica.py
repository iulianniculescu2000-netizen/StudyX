"""Acoperire: cuvintele din PDF care nu apar în .planse.json (python scripts/pdf-planse-verifica.py <pdf> <json>)."""
import json, re, sys, collections
import pymupdf as fitz
pdf, js = sys.argv[1:3]
d = fitz.open(pdf); j = json.load(open(js, encoding='utf-8'))
def toks(t): return re.findall(r'[\wăâîșțĂÂÎȘȚ%α-ωΑ-Ω]+', t.lower())
def flat(o):
    if isinstance(o, str): return o
    if isinstance(o, list): return ' '.join(flat(x) for x in o)
    if isinstance(o, dict): return ' '.join(flat(v) for v in o.values())
    return ''
inv = [i for i, p in enumerate(d) if 'INVENTAR' in p.get_text()[:200].upper()]
bag = collections.Counter(toks(flat(j['plates'])))
for i, p in enumerate(d):
    if i in inv: continue
    pt = collections.Counter(toks(p.get_text()))
    miss = []
    for w, n in pt.items():
        if bag.get(w, 0) < 1: miss.append(w)
    tot = sum(pt.values()); mis = sum(pt[w] for w in miss)
    print('pagina', i + 1, 'cuvinte', tot, 'lipsă', mis, miss[:25])
if len(sys.argv) > 3:
    skip = {'tocit', 'înțeles', 'tocești', 'înseamnă'}
    for i, p in enumerate(d):
        if i in inv: continue
        for ln in p.get_text().split('\n'):
            ws = [w for w in toks(ln) if bag.get(w, 0) < 1 and w not in skip]
            if ws: print('  p%d: %s  <- %s' % (i + 1, ws, ln.strip()[:110]))
