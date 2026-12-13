"""Planșe PDF (A4 colorate, generate de skill-ul planse-rezi-iulian) -> .planse.json (format de import StudyX mobil).

Folosire:  python scripts/pdf-planse.py "<PDF>" <themeId> "<Tema>" "<Capitol>" "<sursa>" <iesire.planse.json>

Extrage pagină cu pagină: antet (titlu, culoare), carduri numerotate (titlu, „carte p.”, etichete), liste (➜ / 1.),
casete (de înțeles / capcană / nu tocești / de tocit), tabele și coloane, „De reținut”. Bold/roșu -> **cuvânt**.
Elementele pe care nu le recunoaște (scheme, săgeți) le trece ca `note` cu marcajul „[SCHEMĂ]”, de refăcut de mână.
Necesită PyMuPDF (pip install pymupdf). Textul vine exact din PDF, nu se inventează nimic.
"""
import json, re, sys
import pymupdf as fitz

GLYPH = '➜'


def hexc(c):
    return '#%02X%02X%02X' % tuple(round(v * 255) for v in c)


def box_kind(fill):
    r, g, b = fill
    if abs(r - g) < .006 and abs(g - b) < .006: return 'skip'
    if g > r and g > b + .03: return 'why'
    if r > g > b and r - b > .07: return 'trap'
    return 'imp'


def spans_of(page):
    out = []
    for b in page.get_text('dict')['blocks']:
        for l in b.get('lines', []):
            for s in l['spans']:
                if not s['text'].strip() and s['text'] != ' ': continue
                x0, y0, x1, y1 = s['bbox']
                out.append(dict(x0=x0, y0=y0, x1=x1, y1=y1, yc=(y0 + y1) / 2, t=s['text'], sz=s['size'],
                                bold='Bold' in s['font'], col=s['color'], glyph=s['text'].strip() == GLYPH))
    return out


def inside(s, r, pad=1.5):
    return s['x0'] >= r[0] - pad and s['x1'] <= r[2] + pad and s['yc'] >= r[1] - pad and s['yc'] <= r[3] + pad


def join_lines(spans):
    out = []
    for L in lines_of(spans) if False else []: pass
    ss = sorted(spans, key=lambda s: (round(s['yc'] / 3), s['x0']))
    parts = []
    prev = None
    for s_ in ss:
        if prev is not None and abs(s_['yc'] - prev['yc']) > 2.6: parts.append((' ', False))
        parts.append((s_['t'], s_['bold'] or s_['col'] == 0xc01e1e)); prev = s_
    return md_join(parts)


def md_join(parts):
    """parts: [(text,bold)] -> text cu **...**"""
    out = []
    cur, curb = '', None
    for t, b in parts:
        if curb is None or b == curb: cur += t; curb = b
        else: out.append((cur, curb)); cur, curb = t, b
    if cur: out.append((cur, curb))
    s = ''
    for t, b in out:
        if b and t.strip():
            lead = t[:len(t) - len(t.lstrip())]; trail = t[len(t.rstrip()):]
            s += lead + '**' + t.strip() + '**' + trail
        else: s += t
    s = s.replace('****', '')
    s = re.sub(r'\*\*([^*]+)\*\*(\s*)\*\*([^*]+)\*\*', r'**\1\2\3**', s)
    return re.sub(r'\s+', ' ', s).strip()


def lines_of(sp):
    """grupează spanuri pe linii (după y), -> [{y, x0, parts, marker}]"""
    sp = sorted(sp, key=lambda s: (round(s['yc'] / 3), s['x0']))
    lines = []
    for s in sorted(sp, key=lambda s: s['yc']):
        for L in lines:
            if abs(L['yc'] - s['yc']) <= 2.6: L['sp'].append(s); break
        else: lines.append(dict(yc=s['yc'], sp=[s]))
    split = []
    for L in lines:
        L['sp'].sort(key=lambda s: s['x0'])
        cur = [L['sp'][0]]
        for s in L['sp'][1:]:
            if s['x0'] - cur[-1]['x1'] > 28 and not s['glyph']:
                split.append(dict(yc=L['yc'], sp=cur)); cur = [s]
            else: cur.append(s)
        split.append(dict(yc=L['yc'], sp=cur))
    lines = split
    res = []
    for L in sorted(lines, key=lambda L: L['yc']):
        L['sp'].sort(key=lambda s: s['x0'])
        marker = None; body = L['sp']
        f = body[0]
        if f['glyph']: marker = 'b'; body = body[1:]
        elif re.fullmatch(r'\d+\.', f['t'].strip()) and f['bold'] and len(body) > 1: marker = 'n'; body = body[1:]
        if not body: continue
        parts = []
        prev = None
        for s in body:
            t = s['t']
            parts.append((t, s['bold'] or s['col'] in (0xc01e1e,) ))
        res.append(dict(yc=L['yc'], x0=body[0]['x0'], x1=max(b_['x1'] for b_ in body), mx=f['x0'], marker=marker, parts=parts, sz=body[0]['sz'],
                        col=body[0]['col'], bold=all(s['bold'] for s in body), text=md_join(parts)))
    return res


def joinw(a, b):
    a2 = a.rstrip('*')
    if a2.endswith('-') and b[:1].islower() and len(a2) > 3 and a2[-2].isalpha(): return a2[:-1] + '-' + b if False else a2 + b
    return a + ' ' + b


def blocks_from_lines(lines, base_x):
    """linii (fără casete) -> blocuri list / p"""
    blocks = []
    cur = None          # lista curentă
    tgt = None          # unde se lipesc liniile de continuare
    tgt_x = 0
    title = None
    prev_y = -99
    for L in lines:
        gap = L['yc'] - prev_y
        prev_y = L['yc']
        if L['marker']:
            ordered = L['marker'] == 'n'
            sub = cur is not None and cur['items'] and L['mx'] > cur['_bx'] + 8
            if not sub:
                if cur is None or bool(cur.get('ordered')) != ordered or title:
                    cur = {'t': 'list', 'items': [], '_bx': L['mx']}
                    if ordered: cur['ordered'] = True
                    if title: cur['title'] = title; title = None
                    blocks.append(cur)
                cur['items'].append(L['text'])
                tgt = ('item', cur); tgt_x = L['x0']
            else:
                it = cur['items'][-1]
                if isinstance(it, str): it = {'md': it, 'sub': []}; cur['items'][-1] = it
                it['sub'].append(L['text'])
                tgt = ('sub', it); tgt_x = L['x0']
            continue
        if tgt and gap < 15 and abs(L['x0'] - tgt_x) <= 7:
            if tgt[0] == 'item':
                it = tgt[1]['items'][-1]
                if isinstance(it, str): tgt[1]['items'][-1] = joinw(it, L['text'])
                else: it['md'] = joinw(it['md'], L['text'])
            else:
                tgt[1]['sub'][-1] = joinw(tgt[1]['sub'][-1], L['text'])
            continue
        if L['bold'] and L['col'] != 0x222222 and len(L['text']) < 90 and not L['text'].rstrip('*').endswith('.'):
            title = L['text'].replace('**', ''); cur = None; tgt = None
            continue
        if title:
            blocks.append({'t': 'p', 'md': '**' + title + '**'}); title = None
        kind = 'note' if L['col'] not in (0x222222,) and not L['bold'] else 'p'
        if blocks and blocks[-1]['t'] == kind and gap < 15:
            blocks[-1]['md'] = joinw(blocks[-1]['md'], L['text'])
        else:
            blocks.append({'t': kind, 'md': L['text']})
        cur = None; tgt = None
    if title: blocks.append({'t': 'p', 'md': '**' + title + '**'})
    for b in blocks: b.pop('_bx', None)
    return blocks


pending_title = [None]
last_y = [0]


ACR = {'AR', 'LES', 'SAFL', 'APS', 'SPA', 'SA', 'HLA', 'ACR', 'EULAR', 'DAS28', 'T2T', 'AINS', 'CSDMARD', 'BDMARD', 'DMARD', 'HCQ', 'MTX', 'JAK', 'NLRP3', 'PFCD', 'FCB', 'TB', 'HIV', 'BASDAI', 'ACPA', 'FR', 'IRM', 'RX', 'CT', 'VSH', 'PCR', 'ANA', 'MHC', 'TNF', 'IL', 'BII', 'SN', 'GI'}
PROP = set()
STOP = {'CE', 'DE', 'LA', 'ȘI', 'SAU', 'ÎN', 'CU', 'NU', 'UN', 'PE', 'CEL', 'CEA', 'ALE', 'AL', 'DIN', 'FĂRĂ', 'PENTRU'}


def sentence(t):
    toks = re.split(r'(\s+)', t.strip())
    out = []
    for i, w in enumerate(toks):
        if w.isspace() or not w: out.append(w); continue
        core = re.sub(r'[^\wăâîșțĂÂÎȘȚ-]', '', w)
        parts = w.split('-')
        np_ = []
        for p_ in parts:
            c = re.sub(r'[^\wăâîșțĂÂÎȘȚ]', '', p_)
            if re.search(r'\d', c) or c in ACR or len(c) == 1 and c.isupper(): np_.append(p_)
            elif c.lower() in PROP: np_.append(p_.lower().capitalize() if not p_[:1].isupper() or True else p_)
            else: np_.append(p_.lower())
        out.append('-'.join(np_))
    s = ''.join(out)
    return s[:1].upper() + s[1:] if s else s


DEFAULT_T = {'why': 'CE ÎNSEAMNĂ ȘI DE CE', 'trap': 'CAPCANĂ', 'skip': 'NU TOCEȘTI'}


def convert_page(page, idx):
    W, H = page.rect.width, page.rect.height
    sp = spans_of(page)
    dr = page.get_drawings()
    # antet
    head = [d for d in dr if d['fill'] and d['fill'] != (1.0, 1.0, 1.0) and d['rect'].y0 < 40 and d['rect'].width > 400 and d['rect'].height > 50]
    color = hexc(head[0]['fill']) if head else '#3D706B'
    hr = head[0]['rect'] if head else fitz.Rect(28, 23, 567, 95)
    hsp = [s for s in sp if inside(s, hr)]
    num = [s for s in hsp if s['sz'] >= 14.5 and re.fullmatch(r'\d+', s['t'].strip())]
    title_sp = [s for s in hsp if s['sz'] >= 12.5 and s['col'] == 0xffffff and s['t'].strip() != '✓' and not re.fullmatch(r'\d+', s['t'].strip())]
    title = re.sub(r'\s+', ' ', ' '.join(s['t'].strip() for s in sorted(title_sp, key=lambda s: (round(s['yc'] / 3), s['x0'])))).strip()
    sub_sp = [s for s in hsp if 8 <= s['sz'] <= 9 and s['col'] == 0xffffff and s['x0'] > 80]
    sub = re.sub(r'\s+', ' ', ' '.join(s['t'].strip() for s in sorted(sub_sp, key=lambda s: (round(s['yc'] / 3), s['x0'])))).strip()
    # carduri
    cards = [d['rect'] for d in dr if d['fill'] and d['color'] and d['fill'] == (1.0, 1.0, 1.0) and d['color'] != (1.0, 1.0, 1.0)
             and d['rect'].width > 200 and d['rect'].height > 40 and d['rect'].y0 > 90]
    cards = [c for c in cards if not any(o != c and o.contains(c) for o in cards)]
    cards.sort(key=lambda r: (round(r.y0 / 6), r.x0))
    dark = None
    sections = []
    used = set()
    for cr in cards:
        hdr = [d for d in dr if d['fill'] and d['rect'].y0 >= cr.y0 - 1 and d['rect'].y0 <= cr.y0 + 3 and d['rect'].height > 18 and d['rect'].height < 44
               and d['rect'].width > cr.width - 6 and d['rect'].x0 >= cr.x0 - 3 and d['rect'].x1 <= cr.x1 + 3 and d['fill'] != (1.0, 1.0, 1.0)]
        hrect = hdr[0]['rect'] if hdr else fitz.Rect(cr.x0, cr.y0, cr.x1, cr.y0 + 23)
        if hdr and dark is None: dark = hexc(hdr[0]['fill'])
        # etichete în antetul cardului
        hs = [s for s in sp if inside(s, hrect)]
        for s in hs: used.add(id(s))
        pills = [d for d in dr if d['fill'] and d['color'] == (1.0, 1.0, 1.0) and d['fill'] != (1.0, 1.0, 1.0) and inside_r(d['rect'], hrect)]
        pill_txt = []
        for pr in pills:
            t = ' '.join(s['t'] for s in hs if inside(s, pr['rect'], 2))
            if t.strip(): pill_txt.append(t.strip())
        tt = [s for s in hs if s['col'] == 0xffffff and s['sz'] > 8.5 and s['sz'] < 12]
        ptxt = [s for s in hs if 'carte p.' in s['t']]
        pg = re.search(r'carte p\.\s*([\d–\-, ]+)', ' '.join(s['t'] for s in ptxt))
        stitle = re.sub(r'\s+', ' ', ' '.join(s['t'].strip() for s in sorted(tt, key=lambda s: (round(s['yc'] / 3), s['x0'])))).strip()
        body = fitz.Rect(cr.x0, hrect.y1, cr.x1, cr.y1)
        sec = convert_body(page, sp, dr, body, used)
        item = {'title': stitle, 'page': (pg.group(1).strip() if pg else ''), 'blocks': sec}
        tags = [p for p in pill_txt if p.startswith('picat')]
        if tags: item['tag'] = ', '.join(tags)
        sections.append(item)
    # casete libere (între carduri) -> lipite la cardul de deasupra, în aceeași coloană
    fb = {}
    for d in dr:
        r = d['rect']
        if d['fill'] and d['fill'] != (1.0, 1.0, 1.0) and r.height > 25 and r.width > 140 and len(d['items']) > 1 and not thin(r) and r.y0 > 95 and r.y1 < 775            and not any(c.intersects(r) for c in cards) and box_kind(d['fill']) != 'skip' or (d['fill'] == (0.95, 0.95, 0.95) and False):
            fb[(round(r.x0), round(r.y0), round(r.y1))] = (r, d['fill'])
    for k, (r, fill) in sorted(fb.items(), key=lambda kv: kv[1][0].y0):
        if any(abs(r.y0 - q.y0) < 2 and abs(r.y1 - q.y1) < 2 and r != q and q.width > r.width for q, _ in fb.values()): continue
        above = [i for i, c in enumerate(cards) if c.y1 <= r.y0 + 2 and c.x0 < r.x1 and c.x1 > r.x0]
        if not above: continue
        i = max(above, key=lambda i: cards[i].y1)
        sections[i]['blocks'].append(box_block(sp, ('box', r, fill), used))
    # notă gri înainte de primul card (ex. „Ecografia în SA”)
    ntop = [d['rect'] for d in dr if d['fill'] and .93 < d['fill'][0] < .97 and abs(d['fill'][0] - d['fill'][1]) < .006 and abs(d['fill'][1] - d['fill'][2]) < .006 and d['rect'].width > 480 and 15 < d['rect'].height < 70
            and d['rect'].y0 > 90 and not any(c.contains(d['rect']) for c in cards) and not thin(d['rect'])]
    if ntop and sections:
        r = sorted(ntop, key=lambda r: r.y0)[0]
        ts = [s for s in sp if inside(s, r, 2)]
        for s in ts: used.add(id(s))
        lab = [s for s in ts if s['bold'] and s['sz'] < 8 and s['col'] == 0x7a7a7a]
        rest = [s for s in ts if s not in lab]
        lt = sentence(' '.join(s['t'].strip() for s in lab))
        md = join_lines(rest)
        sections[0]['blocks'].insert(0, {'t': 'note', 'md': ((lt + ': ') if lt else '') + md})
    # recap
    recap = []
    last_card_y = max((c.y1 for c in cards), default=400)
    tiles = [d['rect'] for d in dr if d['fill'] and d['fill'] != (1.0, 1.0, 1.0) and d['rect'].y0 >= last_card_y - 4 and 35 < d['rect'].height < 65 and 85 < d['rect'].width < 165
             and not any(c.contains(d['rect']) for c in cards)]
    seen = set()
    for r in sorted(tiles, key=lambda r: r.x0):
        if any(abs(r.y0 - q.y0) < 4 and min(r.x1, q.x1) - max(r.x0, q.x0) > 40 for q in seen): continue
        seen.add(r)
        ts = [s for s in sp if inside(s, r, 2) and id(s) not in used]
        if not ts: continue
        ln = lines_of(ts)
        lab = [s for s in ts if s['sz'] < 8 and s['bold']]
        t = ' '.join(s['t'].strip() for s in sorted(lab, key=lambda s: (s['yc'], s['x0'])))
        rest = [s for s in ts if s not in lab]
        md = join_lines(rest)
        recap.append({'t': sentence(t), 'md': md})
    pages = re.findall(r'carte p\.\s*([\d–\-]+)', sub) or [sections[0]['page'] if sections else '']
    return dict(n=idx + 1, title=title, sub=sub, pages=pages[0].replace('–', '-') if pages else '', color=color, dark=dark or color,
                sections=sections, recap=recap)


def thin(r):
    return min(r.width, r.height) <= 1.6


def inside_r(r, h):
    return r.x0 >= h.x0 - 1 and r.x1 <= h.x1 + 1 and r.y0 >= h.y0 - 2 and r.y1 <= h.y1 + 2


def thin(r):
    return min(r.width, r.height) <= 1.6


def convert_body(page, sp, dr, body, used):
    """conținutul unui card: casete, tabele, scheme, liste"""
    mine = [s for s in sp if inside(s, body) and id(s) not in used]
    cand = [d for d in dr if d['rect'].x0 >= body.x0 - 14 and d['rect'].x1 <= body.x1 + 2 and d['rect'].y0 >= body.y0 - 1 and d['rect'].y1 <= body.y1 + 2]
    regions = []
    boxes = {}
    for d in cand:
        r = d['rect']
        if d['fill'] and d['fill'] != (1.0, 1.0, 1.0) and r.height > 25 and r.width > 140 and len(d['items']) > 1 and d['items'][0][0] in ('re', 'l') and not thin(r):
            boxes[(round(r.x0), round(r.y0), round(r.y1))] = (r, d['fill'])
    for k, (r, fill) in sorted(boxes.items(), key=lambda kv: kv[1][0].y0):
        if any(abs(r.y0 - q.y0) < 2 and abs(r.y1 - q.y1) < 2 and r != q and q.width > r.width for q, _ in boxes.values()): continue
        regions.append(('box', r, fill))
    heads = [d['rect'] for d in cand if d['fill'] and 10 < d['rect'].height < 26 and d['rect'].width > 15 and min(d['fill']) > .84 and max(d['fill']) < .995
             and len(d['items']) == 1 and d['items'][0][0] == 're' and not thin(d['rect']) and d['rect'].y0 > body.y0 + 2
             and not any(r.contains(d['rect']) for k, r, *_ in regions)]
    if heads:
        hs = sorted(heads, key=lambda r: (round(r.y0), r.x0))
        done = set()
        for h in hs:
            if round(h.y0) in done: continue
            row = [q for q in hs if abs(q.y0 - h.y0) < 2]
            if len(row) == 1 and row[0].width > 300:
                hsp_ = sorted([s_ for s_ in mine if inside(s_, row[0], 2)], key=lambda s_: s_['x0'])
                starts = []
                for s_ in hsp_:
                    if not starts or s_['x0'] - starts[-1][1] > 6: starts.append([s_['x0'], s_['x1']])
                    else: starts[-1][1] = max(starts[-1][1], s_['x1'])
                if len(starts) >= 2:
                    xs = [a_[0] - 4 for a_ in starts] + [row[0].x1]
                    row = [fitz.Rect(xs[i_], row[0].y0, xs[i_ + 1], row[0].y1) for i_ in range(len(starts))]
            if len(row) < 2: continue
            done.add(round(h.y0))
            x0, x1 = min(q.x0 for q in row), max(q.x1 for q in row)
            lines_y = [d['rect'].y1 for d in cand if d['fill'] and thin(d['rect']) and d['rect'].width > 20 and d['rect'].height <= 1.6 and d['rect'].x0 >= x0 - 1 and d['rect'].x1 <= x1 + 1 and d['rect'].y0 >= h.y0]
            bottom = max(lines_y + [h.y1])
            regions.append(('table', fitz.Rect(x0 - 1, h.y0, x1 + 1, bottom + 1), row, sorted(set(round(y) for y in lines_y))))
    tiles = [d for d in cand if d['type'] == 'fs' and d['color'] and d['color'] != (1.0, 1.0, 1.0) and d['fill'] and 60 < d['rect'].width < 545 and 16 < d['rect'].height < 75
             and not any(x[1].intersects(d['rect']) for x in regions)]
    arrows = [d for d in cand if (d['type'] == 's' and max(d['rect'].width, d['rect'].height) > 6) or (d['type'] == 'f' and d['fill'] and d['fill'] != (1.0, 1.0, 1.0) and len(d['items']) == 3 and d['items'][0][0] == 'l' and d['rect'].width < 14 and d['rect'].height < 14 and d['rect'].width > 3)]
    if tiles and not arrows:
        seenr = []
        for d in sorted(tiles, key=lambda d: (round(d['rect'].y0 / 8), d['rect'].x0)):
            if any(abs(d['rect'].x0 - q.x0) < 3 and abs(d['rect'].y0 - q.y0) < 3 for q in seenr): continue
            seenr.append(d['rect'])
            regions.append(('tile', d['rect'], d['fill']))
    def nonreg(d):
        return not any(x[1].intersects(d['rect']) for x in regions)
    shapes = [d['rect'] for d in cand if nonreg(d) and (d['type'] == 's' or not thin(d['rect'])) and (
        (d['type'] == 's')
        or (d['type'] == 'fs' and d['color'] and d['color'] != (1.0, 1.0, 1.0) and d['rect'].width < 300 and d['rect'].height < 120)
        or (d['type'] == 'f' and d['fill'] and d['fill'] != (1.0, 1.0, 1.0) and d['rect'].width < 140 and d['rect'].height < 120 and d['rect'].width > 3
            and (len(d['items']) >= 3 or max(d['fill']) - min(d['fill']) > .3) and not (abs(d['fill'][0] - d['fill'][1]) < .01 and abs(d['fill'][1] - d['fill'][2]) < .01 and d['fill'][0] > .7)))]
    bars = [d for d in cand if d['type'] == 'f' and d['fill'] and max(d['fill']) - min(d['fill']) > .3 and not thin(d['rect']) and d['rect'].width < 140 and len(d['items']) == 1 and d['items'][0][0] == 're' and d['rect'].width > 3 and nonreg(d)]
    if len(shapes) >= 2 and (arrows or len(bars) >= 3):
        # grupează formele apropiate în scheme separate
        groups_ = []
        for r in sorted(shapes, key=lambda r: r.y0):
            for gi_, g in enumerate(groups_):
                if r.intersects(g + (-60, -30, 60, 30)): groups_[gi_] = g | r; break
            else: groups_.append(fitz.Rect(r))
        merged = True
        while merged:
            merged = False
            for i_ in range(len(groups_)):
                for j_ in range(i_ + 1, len(groups_)):
                    if groups_[i_].intersects(groups_[j_] + (-60, -30, 60, 30)):
                        groups_[i_] |= groups_[j_]; del groups_[j_]; merged = True; break
                if merged: break
        for u in groups_:
            if u.width < 40 and u.height < 20: continue
            u = fitz.Rect(max(u.x0 - 20, body.x0), max(u.y0 - 24, body.y0), min(u.x1 + 20, body.x1), min(u.y1 + 24, body.y1))
            if not any(x[0] != 'box' and x[1].intersects(u) for x in regions):
                regions.append(('diag', u, None))
    regions.sort(key=lambda t: t[1].y0)

    def owner(s):
        for i, rg in enumerate(regions):
            if inside(s, rg[1], 3): return i
        return None
    flow = [s for s in mine if owner(s) is None]
    fl = lines_of(flow)
    base_x = min([L['x0'] for L in fl if L['marker']] or [body.x0 + 22])
    side = []
    if base_x > body.x0 + 100:
        side = [L for L in fl if L['x1'] < base_x - 4 and not L['marker']]
        fl = [L for L in fl if L not in side]
    isfull = lambda rg: rg[0] in ('box', 'table') or rg[1].width > .8 * body.width
    fullr = [rg for rg in regions if isfull(rg)]
    bounds = [(rg[1].y0, rg[1].y1) for rg in fullr]
    groups = {}
    for L in fl:
        groups.setdefault(sum(1 for b in bounds if L['yc'] > b[1]), []).append(L)
    res = []
    def emit(rg):
        if rg[0] == 'box': return (rg[1].y0, box_block(sp, rg, used))
        if rg[0] == 'tile': return (rg[1].y0 + rg[1].x0 / 1000., tile_block(sp, rg, used))
        if rg[0] == 'table': return (rg[1].y0, table_block(sp, rg, used))
        return (rg[1].y0, diag_block(sp, rg, used))
    for i in range(len(fullr) + 1):
        if i in groups: res.append((groups[i][0]['yc'], blocks_from_lines(groups[i], base_x)))
        if i < len(fullr): res.append(emit(fullr[i]))
    if side:
        res.append((side[0]['yc'] - 0.7, {'t': 'note', 'md': '[Schemă, etichetele în ordinea citirii] ' + ' · '.join(L['text'] for L in sorted(side, key=lambda L: (round(L['yc'] / 7), L['x0'])))}))
    for rg in regions:
        if not isfull(rg):
            y_, b_ = emit(rg)
            res.append((y_ - 0.5, b_))
    for s in mine: used.add(id(s))
    res.sort(key=lambda x: x[0])
    blocks = []
    for y, b in res: blocks += b if isinstance(b, list) else [b]
    merged_, tag_ = [], '[Schemă, etichetele în ordinea citirii] '
    for b in blocks:
        if b['t'] == 'note' and b['md'].startswith(tag_):
            prev_ = [m for m in merged_ if m['t'] == 'note' and m['md'].startswith(tag_)]
            if prev_: prev_[0]['md'] += ' · ' + b['md'][len(tag_):]; continue
        merged_.append(b)
    return merged_


def tile_block(sp, rg, used):
    r = rg[1]
    ts = [s_ for s_ in sp if inside(s_, r, 2) and id(s_) not in used]
    for s_ in ts: used.add(id(s_))
    L = lines_of(ts)
    md = ''
    for l in L: md = joinw(md, l['text']) if md else l['text']
    return {'t': 'imp', 'md': md}


def diag_block(sp, rg, used):
    r = rg[1]
    ts = [s_ for s_ in sp if inside(s_, r, 3) and id(s_) not in used]
    for s_ in ts: used.add(id(s_))
    rows = []
    for L in lines_of(ts):
        if rows and abs(rows[-1][0] - L['yc']) < 7: rows[-1][1].append(L)
        else: rows.append([L['yc'], [L]])
    txt = []
    for _, ls in rows:
        ls.sort(key=lambda l: l['x0'])
        txt.append(' '.join(l['text'] for l in ls) if len(ls) == 1 else ' · '.join(l['text'] for l in ls))
    return {'t': 'note', 'md': '[Schemă, etichetele în ordinea citirii] ' + ' · '.join(txt)}


def box_block(sp, rg, used):
    _, r, fill = rg
    kind = box_kind(fill)
    ts = [s for s in sp if inside(s, r, 2)]
    lab = [s for s in ts if s['bold'] and s['sz'] < 8.4 and s['yc'] < r.y0 + 20 and s['col'] != 0x222222]
    # imp / casete fără etichetă
    if kind == 'imp' or not lab:
        label = ''
    else: label = ' '.join(s['t'].strip() for s in sorted(lab, key=lambda s: (s['yc'], s['x0'])))
    rest = [s for s in ts if s not in lab and not s['glyph']]
    for s in ts: used.add(id(s))
    L = lines_of([s for s in ts if s not in lab])
    if any(l['marker'] for l in L):
        pending_title[0] = None
        bl = blocks_from_lines(L, min(l['x0'] for l in L if l['marker']))
        return {'t': 'box-list', 'kind': kind, 'label': label, 'blocks': bl}
    md = ''
    for l in L: md = joinw(md, l['text']) if md else l['text']
    md = re.sub(r'\s+', ' ', md)
    b = {'t': kind, 'md': md}
    if kind in DEFAULT_T and label and label.upper() != DEFAULT_T[kind]: b['title'] = sentence(label)
    return b


def table_block(sp, rg, used):
    _, r, row, ys = rg
    cols = sorted(row, key=lambda h: h.x0)
    heads = []
    for h in cols:
        ts = [s for s in sp if inside(s, h, 2)]
        heads.append(md_join([(s['t'], False) for s in sorted(ts, key=lambda s: (round(s['yc'] / 3), s['x0']))]).replace('**', ''))
        for s in ts: used.add(id(s))
    hb = row[0].y1
    inner = [y for y in ys if y > hb + 2 and y < r.y1 - 2]
    edges = [hb] + inner + [r.y1 + 1]
    rows = []
    anyb = False
    for a_, b_ in zip(edges, edges[1:]):
        cells = []
        for h in cols:
            ts = [s for s in sp if s['x0'] >= h.x0 - 1 and s['x1'] <= h.x1 + 1 and s['yc'] > a_ and s['yc'] < b_ and id(s) not in used]
            for s in ts: used.add(id(s))
            cells.append(lines_of(ts))
        if not any(cells): continue
        rows.append(cells)
        anyb = anyb or any(l['marker'] for c in cells for l in c)
    if len(rows) == 1 and anyb:
        out = []
        for h, c in zip(heads, rows[0]):
            out.append({'title': h, 'items': [l['text'] for l in c]})
        return {'t': 'cols', 'cols': out}
    def cell(c):
        return ' '.join(l['text'] for l in c)
    return {'t': 'table', 'head': heads, 'rows': [[cell(c) for c in cells] for cells in rows]}


def main():
    pdf, tid, theme, chapter, source, out = sys.argv[1:7]
    d = fitz.open(pdf)
    for p in d:
        for ln in p.get_text().split(chr(10)):
            if ln != ln.upper():
                for w in re.findall(r'[A-ZĂÂÎȘȚ][A-ZĂÂÎȘȚ0-9]+', ln):
                    if w not in STOP: ACR.add(w)
            for m in re.finditer(r'(?<=[a-zăâîșț,] )([A-ZĂÂÎȘȚ][a-zăâîșț]{3,})', ln): PROP.add(m.group(1).lower())
    plates = []
    for i, p in enumerate(d):
        if 'INVENTAR' in p.get_text().upper(): continue
        pl = convert_page(p, len(plates))
        if 'INVENTAR' in pl['title'].upper(): continue
        pl['title'] = sentence(pl['title'])
        for sec in pl['sections']: sec['title'] = sentence(sec['title'])
        plates.append(pl)
    def clean(o):
        if isinstance(o, str): return re.sub(r'\*\* \*\*', ' ', o).replace('****', '')
        if isinstance(o, list): return [clean(x) for x in o]
        if isinstance(o, dict): return {k: clean(v) for k, v in o.items()}
        return o
    plates = clean(plates)
    json.dump(dict(format='studyx-planse', themeId=tid, theme=theme, book='Kumar', chapter=chapter, source=source, plates=plates),
              open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(out, len(plates), 'planșe')


if __name__ == '__main__':
    main()
