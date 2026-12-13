// @ts-nocheck
/* Rezidențiat → Studiu: planșele lui Iulian, vii pe telefon.
   Datele vin din app/data/planse (făcute de scripts/planse.py din sursele HTML ale planșelor).
   Trei moduri de lucru pe aceeași planșă:
     Citește  — planșa întreagă, cardurile intră pe rând, schemele se desenează când ajungi la ele;
     Tocește  — tot ce e roșu (de tocit) devine bandă ascunsă: îți spui răspunsul, atingi și verifici;
     Esențial — rămân doar roșul, casetele „!” și capcanele, restul se estompează.
   Highlighter: când ajungi în planșă dintr-o grilă greșită, pasajele care răspund la ea sunt evidențiate
   (data/planse-ancore.json, făcut de scripts/ancore-planse.py; format în planse/FORMAT-ANCORE-PLANSE.md).
   Interacțiunile din planșă lucrează direct pe DOM (fără randare completă), ca să nu sară pagina. */
import CATALOG from '../data/planse/catalog.json';
import LEG from '../data/planse-legaturi.json';
import ANC from '../data/planse-ancore.json';
import './planse.css';

const LOADERS = import.meta.glob('../data/planse/*.json');
const MODES = [['cit', 'Citește'], ['toc', 'Tocește'], ['es', 'Esențial']];

export function createPlanse(x) {
  const { esc, ic, P, save, render, push, toast, plural, buzz, S, scr, head, emo, fGlyph, suggest, itemsByKeys, weakKeys, startItems, cut, cur } = x;
  const T = {}; // teme încărcate
  const loading = {};
  if (!P.pl || typeof P.pl !== 'object') P.pl = {};
  const st = id => (P.pl[id] ||= { read: {}, known: {}, last: 0, gr: null });
  const mode = () => (MODES.some(m => m[0] === P.plMode) ? P.plMode : 'cit');
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches || scr.classList.contains('lite');

  function load(id) {
    if (T[id] || loading[id]) return T[id];
    const k = Object.keys(LOADERS).find(p => p.endsWith('/' + id + '.json'));
    if (!k) return null;
    loading[id] = LOADERS[k]().then(m => { T[id] = m.default || m; loading[id] = null; render(); })
      .catch(() => { loading[id] = null; toast('Nu am putut deschide planșele'); });
    return null;
  }
  const grad = c => `linear-gradient(135deg,${c[0]} 0%,${c[1]} 100%)`;
  const prog = (id, total) => { const s = st(id); const r = Object.keys(s.read).length, k = Object.keys(s.known).length; return { r, k, total, p: total ? Math.round(r / total * 100) : 0 } };
  const loader = () => `<div class="pl-load"><span class="spin"></span>Deschid planșele…</div>`;



  /* ---------- legătura cu grilele din banca de Rezidențiat ---------- */
  const LQ = id => (LEG[id] && LEG[id].q) || {};
  const KEY_TO_TOPIC = new Map();
  Object.keys(LEG).forEach(id => { Object.keys(LQ(id)).forEach(k => KEY_TO_TOPIC.set(k, id)); });
  const topicOfKey = k => KEY_TO_TOPIC.get(k);
  /* ---------- ancore: ce pasaj din planșă răspunde la fiecare grilă ---------- */
  const anchorsOf = (id, k) => ((ANC[id] && ANC[id][k]) || ANC[k] || []).filter(a => a && a.t && a.p != null);
  /** Planșa către care duce grila: cea a primului pasaj sigur, altfel cea din legături. */
  function targetOf(id, k) {
    const a = anchorsOf(id, k).find(z => z.k !== 'x'); const l = LEG[id].q[k];
    return a ? +a.p : l[0];
  }
  const plInfo = (id, i) => (LEG[id] && LEG[id].plates && LEG[id].plates[i]) || null;
  /** Rând din explicația unei grile: „Învață din planșa N”. */
  function qLink(quizId, qid, ok) {
    const k = quizId + ':' + qid; const id = topicOfKey(k); if (!id) return '';
    const i = targetOf(id, k); const p = plInfo(id, i); if (!p) return '';
    const s = st(id); const hl = anchorsOf(id, k).some(a => +a.p === i);
    return `<button class="pl-qlink press ${ok ? 'soft' : ''}" data-act="plFromQ" data-v="${esc(id)}" data-p="${i}" data-k="${esc(k)}">
      <span class="pl-num" style="--c:${(CATALOG.find(c => c.id === id) || { col: ['#6B4C9A'] }).col[0]}">${esc(p.n)}</span>
      <span style="flex:1;min-width:0;text-align:left"><b>Vezi în planșa ${esc(p.n)}</b><small>${esc(cut(p.title, 46))} · carte p. ${esc(p.pages)}${hl ? ' · pasajul e evidențiat' : ''}${s.known && s.known[i] ? ' · ai învățat-o' : ''}</small></span>${ic('right', 16)}</button>`;
  }
  /** Buton compact în bara de jos a grilei, lângă „Următoarea” / „Verifică”, care deschide planșa potrivită. */
  function qBtn(quizId, qid, ok, noHl = false) {
    const k = quizId + ':' + qid; const id = topicOfKey(k); if (!id) return '';
    const i = targetOf(id, k); const p = plInfo(id, i); if (!p) return '';
    const hl = !noHl && anchorsOf(id, k).some(a => +a.p === i);
    return `<button class="btn ghost pl-qbtn press ${ok ? '' : 'hl'}" data-act="plFromQ" data-v="${esc(id)}" data-p="${i}" data-k="${esc(k)}"${noHl ? ' data-nohl="1"' : ''} aria-label="${noHl ? 'Vezi' : ok ? 'Recitește' : 'Învață'} din planșa ${esc(p.n)}">${ic('bookopen', 16)}<span>Planșa ${esc(p.n)}</span>${hl ? '<i class="pl-hldot" aria-hidden="true"></i>' : ''}</button>`;
  }
  /** Greșelile tale recente care au planșă potrivită. */
  function weakLinked(max) {
    const ks = (weakKeys() || []).filter(k => topicOfKey(k)).slice(0, max || 3);
    return itemsByKeys(ks).map(it => ({ it, k: it.quizId + ':' + it.q.id }));
  }
  function mistakesHTML() {
    const L = weakLinked(3); if (!L.length) return '';
    return `<div class="sec"><div class="h2" style="font-size:16px">Din greșelile tale</div><span class="xs mut b">${plural(L.length, 'grilă', 'grile')}</span></div>
      <div class="stack">${L.map(({ it, k }) => { const id = topicOfKey(k); const i = targetOf(id, k); const p = plInfo(id, i); return `<div class="glass press pl-mis" data-act="plFromQ" data-v="${esc(id)}" data-p="${i}" data-k="${esc(k)}"><div class="pl-mis-q">${esc(cut(it.q.text, 110))}</div><div class="row" style="gap:8px;margin-top:8px"><span class="pl-chip">${ic('book', 12)}Planșa ${esc(p.n)}${anchorsOf(id, k).length ? ' · evidențiat' : ''}</span><span class="xs mut" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.title)}</span><span class="mut">${ic('right', 16)}</span></div></div>`; }).join('')}</div>`;
  }
  /** În lista de seturi a unei teme de grile: planșele legate de grilele ei (sau '' dacă nu există). */
  function forSets(setIds) {
    const ids = new Set(setIds); const found = [];
    Object.keys(LEG).forEach(id => {
      const n = Object.keys(LQ(id)).filter(k => ids.has(k.split(':')[0])).length;
      const c = CATALOG.find(o => o.id === id);
      if (n && c) found.push({ c, n });
    });
    if (!found.length) return '';
    return `<div class="sec"><div class="h2" style="font-size:16px">Planșe pentru grilele astea</div></div>
      <div class="stack">${found.map(({ c, n }) => { const pr = prog(c.id, c.n); return `<div class="glass press row pl-grbtn" data-act="plTopic" data-v="${esc(c.id)}"><span class="pl-num" style="--c:${c.col[0]}">${ic('bookopen', 17)}</span><div style="flex:1;min-width:0"><div class="b">${esc(c.title)}</div><div class="xs mut">${plural(c.n, 'planșă', 'planșe')} · ${plural(n, 'grilă legată', 'grile legate')}${pr.r ? ` · ${pr.r} văzute` : ''}</div></div><span class="mut">${ic('right', 18)}</span></div>`; }).join('')}</div>`;
  }
  /** Grilele din bancă legate de o planșă, jos în planșă. */
  function bankFoot(id, i) {
    const keys = (LEG[id] && LEG[id].p && LEG[id].p[i]) || []; if (!keys.length) return '';
    return `<div class="glass press row pl-grbtn" data-act="plBank" data-v="${esc(id)}" data-p="${i}" style="margin-top:12px"><div class="tile g7">${ic('target', 16)}</div><div style="flex:1;min-width:0"><div class="b">Grile din banca ta</div><div class="xs mut">${plural(keys.length, 'grilă legată', 'grile legate')} de planșa aceasta · le faci acum</div></div><span class="mut">${ic('right', 18)}</span></div>`;
  }

  /* ---------- Carte › Capitol › Temă (aceeași organizare ca la grile și flashcarduri) ---------- */
  const BOOKS = [
    { id: 'kumar', re: /kumar/i, n: 'Kumar și Clark', sub: 'Medicină clinică', ic: 'bookopen', bg: 'linear-gradient(135deg,#2563eb 0%,#4f46e5 55%,#7c3aed 100%)', sh: 'rgba(59,130,246,.55)' },
    { id: 'lawrence', re: /lawrence/i, n: 'Lawrence', sub: 'Chirurgie generală', ic: 'scalpel', bg: 'linear-gradient(135deg,#e11d48 0%,#ea580c 100%)', sh: 'rgba(225,29,72,.5)' },
  ];
  const slug = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const parts = c => { const [a, b] = String(c.sub || '').split('·').map(s => s.trim()); return { carte: a || '', cap: b || 'Alte teme' }; };
  const bookOf = c => (BOOKS.find(b => b.re.test(parts(c).carte)) || BOOKS[0]).id;
  const topicsOf = (bid, cs) => CATALOG.filter(c => bookOf(c) === bid && (!cs || slug(parts(c).cap) === cs));
  const chaptersOf = bid => { const m = new Map(); topicsOf(bid).forEach(c => { const n = parts(c).cap; (m.get(n) || m.set(n, []).get(n)).push(c); }); return [...m].map(([n, cs]) => ({ n, s: slug(n), cs })); };
  const fobj = n => { const s = suggest(n) || { e: '📁', c: 'blue' }; return { id: 'plc-' + slug(n), n, e: s.e, c: s.c }; };
  const FC = { blue: '#3b82f6', purple: '#8b5cf6', pink: '#ec4899', red: '#ef4444', orange: '#f97316', green: '#22c55e', teal: '#14b8a6' };
  const sumProg = cs => cs.reduce((a, c) => { const p = prog(c.id, c.n); a.r += p.r; a.k += p.k; a.n += c.n; return a; }, { r: 0, k: 0, n: 0 });
  const pills = a => `<div class="row" style="gap:7px;flex-wrap:wrap;margin-bottom:4px">${a.map(z => `<span class="pill ${z[1] || ''}">${z[0]}</span>`).join('')}</div>`;
  const folderCard = (f, act, v, p, meta, pr, soon, title) => { const col = FC[f.c] || FC.blue; return `<div class="glass folder-card press ${soon ? 'soon' : ''}" style="--fc:${col}" data-act="${act}" data-v="${esc(v)}" data-p="${esc(p || '')}">${emo(f)}<div class="b folder-title">${esc(title || f.n)}</div><div class="xs mut">${meta}</div>${pr && pr.n ? `<div class="bar fbar" style="height:4px;margin-top:9px"><i style="width:${pr.r ? Math.max(3, Math.round(pr.r / pr.n * 100)) : 0}%;background:${col}"></i></div><div class="fprog"><div class="fprog-txt">${pr.r ? `${pr.r} din ${pr.n} văzute${pr.k ? ` · ${pr.k} învățate` : ''}` : '<span style="opacity:.7">Neînceput</span>'}</div></div>` : ''}</div>`; };

  function bookView(bid) {
    const b = BOOKS.find(o => o.id === bid) || BOOKS[0]; const chs = chaptersOf(b.id);
    const all = topicsOf(b.id); const pr = sumProg(all);
    return `${head(esc(b.n), 'Rezidențiat · Studiu')}${pills([[plural(chs.length, 'capitol', 'capitole')], [plural(all.reduce((a, c) => a + c.n, 0), 'planșă', 'planșe'), 'acc']])}
      <div class="sec"><div class="h2" style="font-size:16px">Capitole</div></div>
      ${chs.length ? `<div class="grid2">${chs.map(ch => { const s = sumProg(ch.cs); return folderCard(fobj(ch.n), 'plChap', b.id, ch.s, `${plural(ch.cs.length, 'temă', 'teme')} · ${plural(s.n, 'planșă', 'planșe')}`, s); }).join('')}</div>`
      : `<div class="glass" style="padding:20px 18px;text-align:center"><div class="b">Planșe în curând</div><div class="sm mut" style="margin-top:5px;line-height:1.45">Planșele pentru această carte apar aici imediat ce sunt gata. Grilele tale se leagă singure de ele.</div></div>`}`;
  }
  function chapView(key) {
    const [bid, cs] = String(key).split(':'); const b = BOOKS.find(o => o.id === bid) || BOOKS[0];
    const ch = chaptersOf(b.id).find(o => o.s === cs); if (!ch) return head('Studiu', 'Rezidențiat');
    const f = fobj(ch.n); const s = sumProg(ch.cs);
    return `${head(`<span class="hico" style="--fc:${FC[f.c] || FC.blue}">${fGlyph(f, 18)}</span>${esc(ch.n)}`, `Rezidențiat · Studiu › ${esc(b.n)}`)}
      ${pills([[plural(ch.cs.length, 'temă', 'teme')], [plural(s.n, 'planșă', 'planșe'), 'acc']])}
      <div class="sec"><div class="h2" style="font-size:16px">Teme</div></div>
      <div class="grid2">${ch.cs.map(c => { const pr = prog(c.id, c.n); return folderCard(fobj(ch.n), 'plTopic', c.id, '', `${plural(c.plates, 'planșă', 'planșe')} · carte p. ${esc(c.book)}${c.hot ? ` · ${c.hot}× picat` : ''}`, { r: pr.r, k: pr.k, n: c.n }, false, c.title); }).join('')}</div>`;
  }

  /* ---------- Rezidențiat → Studiu ---------- */
  function segHTML() {
    const cont = CATALOG.map(c => ({ c, s: st(c.id) })).filter(o => Object.keys(o.s.read).length && Object.keys(o.s.read).length < o.c.n);
    const topic = c => {
      const pr = prog(c.id, c.n);
      return `<div class="book-card press pl-book" style="background:${grad(c.col)};box-shadow:0 16px 32px -16px ${c.col[0]}" data-act="plTopic" data-v="${esc(c.id)}">
        <div class="row sb" style="align-items:flex-start"><div class="book-badge">${ic('heart', 24)}</div><span class="book-pill">${esc(c.sub)}</span></div>
        <div style="margin-top:14px"><div class="book-title">${esc(c.title)}</div>
        <div class="book-meta">${plural(c.plates, 'planșă', 'planșe')} · carte p. ${esc(c.book)}${c.hot ? ` · ${c.hot}× picat` : ''}</div></div>
        <div class="book-bar"><i style="width:${pr.r ? Math.max(3, pr.p) : 0}%"></i></div>
        <div class="fprog on-dark"><div class="fprog-txt">${pr.r ? `${pr.r} din ${c.n} văzute${pr.k ? ` · ${pr.k} învățate` : ''}` : 'Neînceput'}</div></div>
      </div>`;
    };
    return `<div class="sec" style="margin-top:2px"><div class="h2" style="font-size:16px">Biblioteca de planșe</div><span class="xs mut b">${plural(CATALOG.length, 'temă', 'teme')}</span></div>
      <div class="stack" style="gap:12px">${BOOKS.map(b => { const ts = topicsOf(b.id), chs = chaptersOf(b.id), s = sumProg(ts); return `<div class="book-card press" style="background:${b.bg};box-shadow:0 16px 32px -16px ${b.sh}" data-act="plBook" data-v="${b.id}"><div class="row sb" style="align-items:flex-start"><div class="book-badge">${ic(b.ic, 24)}</div><span class="book-pill">${esc(b.sub)}</span></div><div style="margin-top:14px"><div class="book-title">${esc(b.n)}</div><div class="book-meta">${ts.length ? `${plural(chs.length, 'capitol', 'capitole')} · ${plural(s.n, 'planșă', 'planșe')}` : 'planșe în curând'}</div></div>${ts.length ? `<div class="book-bar"><i style="width:${s.r ? Math.max(3, Math.round(s.r / s.n * 100)) : 0}%"></i></div><div class="fprog on-dark"><div class="fprog-txt">${s.r ? `${s.r} din ${s.n} văzute${s.k ? ` · ${s.k} învățate` : ''}` : 'Neînceput'}</div></div>` : ''}</div>`; }).join('')}</div>
      ${cont.length ? `<div class="sec"><div class="h2" style="font-size:16px">Continuă</div></div><div class="stack">${cont.map(({ c, s }) => `<div class="glass press row" style="padding:11px 14px;gap:12px" data-act="plOpen" data-v="${esc(c.id)}" data-p="${s.last || 0}"><span class="pl-num" style="--c:${c.col[0]}">${s.last + 1}</span><div style="flex:1;min-width:0"><div class="b">${esc(c.title)}</div><div class="sm mut">Planșa ${s.last + 1} din ${c.n}</div></div><span class="mut">${ic('right', 18)}</span></div>`).join('')}</div>` : ''}
      ${mistakesHTML()}
      <div class="glass pl-intro" style="margin-top:14px">
        <div class="pl-intro-t">${ic('bookopen', 18)}<b>Planșe vii</b></div>
        <div class="sm mut">Planșele tale din PDF, pe telefon. Le citești, le tocești sau rămâi doar cu esențialul.</div>
        <div class="pl-legend"><span><i class="lg-r"></i>de tocit</span><span><i class="lg-w"></i>de înțeles</span><span><i class="lg-g"></i>nu tocești</span></div>
      </div>
      <div class="pl-soon sm mut">Temele noi apar aici pe măsură ce sunt gata, iar grilele legate de ele se leagă singure.</div>`;
  }

  /* ---------- tema: lista planșelor ---------- */
  function topicView(id) {
    const c = CATALOG.find(o => o.id === id); if (!c) return head('Planșe', 'Studiu');
    const t = load(id);
    const pr = prog(id, c.n);
    const s = st(id);
    const list = t ? t.pages.map((p, i) => {
      const done = s.known[i], seen = s.read[i];
      const gq = ((LEG[id] && LEG[id].p && LEG[id].p[i]) || []).length;
      return `<div class="glass press pl-row ${done ? 'done' : ''}" data-act="plOpen" data-v="${esc(id)}" data-p="${i}" style="--c:${p.col[0]};--cl:${p.col[3]}">
        <span class="pl-num">${esc(p.n)}</span>
        <div style="flex:1;min-width:0"><div class="b pl-rt">${esc(p.title)}</div>
        <div class="xs mut pl-rs">${esc((p.sub.match(/carte p\. [\d–-]+/) || [''])[0])}${p.figs ? ` · ${plural(p.figs, 'schemă', 'scheme')}` : ''}${p.reds ? ` · ${p.reds} de tocit` : ''}</div></div>
        ${gq ? `<span class="pl-nq" title="${plural(gq, 'grilă legată', 'grile legate')}">${ic('target', 11)}${gq}</span>` : ''}
        ${p.hot.length ? `<span class="pl-hot">${ic('flame', 12)}${p.hot.length}</span>` : ''}
        <span class="pl-st">${done ? ic('check', 15) : seen ? '<i class="pl-dot"></i>' : ''}</span>
      </div>`;
    }).join('') : loader();
    const g = s.gr;
    return `${head(esc(c.title), 'Studiu · ' + esc(parts(c).carte) + ' › ' + esc(parts(c).cap))}
      <div class="pl-hero" style="background:${grad(c.col)}">
        <div style="flex:1;min-width:0"><div class="pl-hero-n">${pr.r}<small>/${c.n}</small></div><div class="pl-hero-l">planșe văzute</div>
        <div class="pl-hero-l" style="margin-top:6px">${pr.k} învățate · carte p. ${esc(c.book)}</div></div>
        <div class="pl-hero-ring"><svg viewBox="0 0 36 36" width="74" height="74"><circle cx="18" cy="18" r="15.5" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="3.4"/><circle cx="18" cy="18" r="15.5" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-dasharray="${(pr.k / c.n * 97.4).toFixed(1)} 97.4" transform="rotate(-90 18 18)"/></svg><b>${c.n ? Math.round(pr.k / c.n * 100) : 0}%</b></div>
      </div>
      ${(() => { const n = Object.keys(LQ(id)).length; return n ? `<div class="glass press row pl-grbtn" data-act="plBankTopic" data-v="${esc(id)}"><div class="tile g7">${ic('target', 16)}</div><div style="flex:1;min-width:0"><div class="b">Grile din banca ta</div><div class="xs mut">${plural(n, 'grilă legată', 'grile legate')} de planșele temei · le faci acum</div></div><span class="mut">${ic('right', 18)}</span></div>` : ''; })()}
      ${t && t.grile.length ? `<div class="glass press row pl-grbtn" data-act="plGrile" data-v="${esc(id)}"><div class="tile g7">${ic('target', 16)}</div><div style="flex:1;min-width:0"><div class="b">Grile reale din temă</div><div class="xs mut">${plural(t.grile.length, 'grilă', 'grile')} din examenele 2021–2025${g ? ` · ultima dată ${g.ok}/${g.n}` : ''}</div></div><span class="mut">${ic('right', 18)}</span></div>` : ''}
      <div class="sec"><div class="h2" style="font-size:16px">Planșele</div><span class="xs mut b">${ic('flame', 11)} = a picat la examen</span></div>
      <div class="stack pl-list">${list}</div>`;
  }

  /* ---------- planșa ---------- */
  function plateView(key) {
    const [id, si] = String(key).split(':'); const i = +si || 0;
    const t = load(id);
    const c = CATALOG.find(o => o.id === id) || { title: '' };
    if (!t) return `${head(esc(c.title), 'Studiu')}${loader()}`;
    const p = t.pages[i]; if (!p) return head(esc(c.title), 'Studiu');
    const s = st(id); if (s.last !== i) { s.last = i; save(); }
    const m = mode(), n = t.pages.length, known = !!s.known[i];
    return `<div class="pl-top">
        <button class="iconbtn glass press" data-act="back" aria-label="Înapoi">${ic('left', 19)}</button>
        <div class="crumb" style="flex:1;min-width:0">${esc(c.title)} · ${i + 1} din ${n}</div>
        <button class="iconbtn glass press" data-act="plGo" data-v="${i - 1}" aria-label="Planșa anterioară" ${i ? '' : 'disabled'}>${ic('left', 17)}</button>
        <button class="iconbtn glass press" data-act="plGo" data-v="${i + 1}" aria-label="Planșa următoare" ${i < n - 1 ? '' : 'disabled'}>${ic('right', 17)}</button>
      </div>
      <div class="pl-head" style="--c:${p.col[0]};--cd:${p.col[1]}">
        <span class="pl-hn">${esc(p.n)}</span>
        <div style="min-width:0"><div class="pl-ht">${esc(p.title)}</div><div class="pl-hs">${esc(p.sub)}</div></div>
      </div>
      <div class="pl-bar">
        <div class="mode-seg pl-seg three" style="--mi:${MODES.findIndex(o => o[0] === m)}"><span class="mode-pill"></span>${MODES.map(([k, l]) => `<button class="${k === m ? 'on' : ''}" data-act="plMode" data-v="${k}">${l}</button>`).join('')}</div>
        <div class="pl-tocbar"><span class="pl-cnt"></span><button class="link rez" data-act="plReveal">Arată tot</button><div class="pl-tocprog"><i></i></div></div>
        <div class="pl-rprog"><i id="pl-rprog-i"></i></div>
      </div>
      <div class="pl-paper m-${m}" style="--c:${p.col[0]};--cd:${p.col[1]};--cm:${p.col[2]};--cl:${p.col[3]}" data-plate="${esc(id)}:${i}">${p.html}<div class="pl-end"></div></div>
      <div class="pl-foot">
        ${bankFoot(id, i)}
        ${i < n - 1 ? (() => { const np = t.pages[i + 1]; return `<button class="glass press row pl-next-card" data-act="plGo" data-v="${i + 1}" style="--c:${np.col[0]}"><span class="pl-num">${esc(np.n)}</span><span style="flex:1;min-width:0;text-align:left"><small class="xs mut b" style="display:block">Planșa următoare</small><b class="pl-next-t">${esc(np.title)}</b></span><span class="mut">${ic('right', 18)}</span></button>`; })() : ''}
        <div class="pl-dots">${t.pages.map((q, j) => `<button class="${j === i ? 'on' : ''} ${s.known[j] ? 'k' : s.read[j] ? 'r' : ''}" data-act="plGo" data-v="${j}" aria-label="Planșa ${esc(q.n)}" style="--c:${q.col[0]}"></button>`).join('')}</div>
      </div>${hlBar(id, i)}`;
  }

  /* ---------- highlighter: bara de jos ---------- */
  const hlOn = (id, i) => S.plHl && S.plHl.id === id && S.plHl.i === i;
  function hlBar(id, i) {
    if (!hlOn(id, i)) return '';
    const h = S.plHl;
    return `<div class="pl-hlbar glass" data-hl="1">
      <span class="pl-hl-ico"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l-6 6v3h9l3-3"/><path d="M22 12l-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/></svg></span>
      <div class="pl-hl-tx"><b>Pasajul grilei tale</b><span class="pl-hl-q">${esc(cut(h.text || '', 90))}</span><small class="pl-hl-st"></small></div>
      <div class="pl-hl-ctl">
        <button class="pl-hl-b" data-act="plHlStep" data-v="-1" aria-label="Pasajul anterior"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg></button>
        <span class="pl-hl-n"></span>
        <button class="pl-hl-b" data-act="plHlStep" data-v="1" aria-label="Pasajul următor"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg></button>
        <button class="pl-hl-b pl-hl-f on" data-act="plHlFocus" aria-label="Estompează restul planșei" title="Estompează restul"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/></svg></button>
        <button class="pl-hl-b" data-act="plHlOff" aria-label="Închide evidențierea"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18M6 6l12 12"/></svg></button>
      </div></div>`;
  }

  /* text plat al planșei (fără diacritice, fără majuscule, spații comprimate), cu hartă înapoi spre nodurile DOM */
  const nch = c => { const d = c.normalize('NFD').charAt(0).toLowerCase(); return d || c; };
  const normQ = t => { let o = '', sp = false; for (const c of String(t)) { if (/\s/.test(c)) { sp = true; continue; } if (sp && o) o += ' '; sp = false; o += nch(c); } return o; };
  function flat(paper) {
    const w = document.createTreeWalker(paper, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement && n.parentElement.closest('svg,.pl-end,.pl-hlbar,script,style') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    let s = '', map = [], prevBlk = null, n;
    const BL = 'li,p,td,th,div,h3,h4,tr,figcaption';
    while ((n = w.nextNode())) {
      const blk = n.parentElement.closest(BL);
      const t = n.nodeValue;
      let first = true;
      for (let k = 0; k < t.length; k++) {
        const c = t[k];
        if (/\s/.test(c)) { if (s && s[s.length - 1] !== ' ') { s += ' '; map.push(null); } continue; }
        if (first && blk !== prevBlk && s && s[s.length - 1] !== ' ') { s += ' '; map.push(null); }
        first = false;
        const d = nch(c); s += d; map.push([n, k]); for (let z = 1; z < d.length; z++) map.push([n, k]);
      }
      if (t.trim()) prevBlk = blk;
    }
    return { s, map };
  }
  /** Caută pasajul; „început … sfârșit” = tot ce e între ele. Dacă planșa s-a schimbat puțin, încearcă și începutul/sfârșitul. */
  function findSpan(F, text) {
    const parts = String(text).split(/\s*…\s*|\s*\.\.\.\s*/).map(normQ).filter(Boolean);
    if (!parts.length) return null;
    const a = parts[0], b = parts.length > 1 ? parts[parts.length - 1] : null;
    let i = F.s.indexOf(a);
    if (i >= 0) {
      if (!b) return [i, i + a.length];
      const j = F.s.indexOf(b, i + a.length); if (j >= 0) return [i, j + b.length];
      return [i, i + a.length];
    }
    // plasă de siguranță: începutul și sfârșitul, pe cuvinte întregi
    const whole = parts.join(' ');
    if (whole.length < 24) return null;
    const head = whole.slice(0, 30).replace(/\s\S*$/, ''), tail = whole.slice(-26).replace(/^\S*\s/, '');
    const h = head.length > 12 ? F.s.indexOf(head) : -1; if (h < 0) return null;
    const t2 = tail.length > 10 ? F.s.indexOf(tail, h) : -1;
    return t2 >= 0 && t2 - h < whole.length * 2 + 80 ? [h, t2 + tail.length] : [h, Math.min(F.s.length, h + Math.min(whole.length, 90))];
  }
  function wrapSpans(paper, spans) {
    // spans: [{s,e,a,k}] în coordonate plate; le unim ca să nu se calce
    const F = spans.F; const list = spans.filter(z => z.s < z.e).sort((x, y) => x.s - y.s);
    const merged = [];
    list.forEach(z => { const l = merged[merged.length - 1]; if (l && z.s <= l.e) { l.e = Math.max(l.e, z.e); if (z.k === 'ok') l.k = 'ok'; } else merged.push({ ...z }); });
    const byNode = new Map();
    merged.forEach(z => {
      let s = z.s, e = z.e; while (s < e && !F.map[s]) s++; while (e > s && !F.map[e - 1]) e--;
      let cur = null;
      for (let q = s; q < e; q++) {
        const m = F.map[q]; if (!m) { cur = null; continue; }
        if (cur && cur.n === m[0] && cur.b === m[1]) { cur.b = m[1] + 1; continue; }
        cur = { n: m[0], a: m[1], b: m[1] + 1, z }; (byNode.get(m[0]) || byNode.set(m[0], []).get(m[0])).push(cur);
      }
    });
    byNode.forEach(segs => {
      segs.sort((x, y) => y.a - x.a).forEach(sg => {
        const r = document.createRange(); r.setStart(sg.n, sg.a); r.setEnd(sg.n, sg.b);
        const mk = document.createElement('mark'); mk.className = 'pl-hl' + (sg.z.k === 'x' ? ' x' : '') + (sg.z.weak ? ' weak' : '');
        mk.dataset.a = String(sg.z.a); mk.dataset.o = sg.z.o || '';
        try { r.surroundContents(mk); } catch (e) { /* segment neutilizabil */ }
      });
    });
  }
  function unwrapMarks(paper) {
    paper.querySelectorAll('mark.pl-hl').forEach(m => { const p = m.parentNode; while (m.firstChild) p.insertBefore(m.firstChild, m); p.removeChild(m); p.normalize(); });
    paper.querySelectorAll('.pl-card-hl,.pl-dim').forEach(c => c.classList.remove('pl-card-hl', 'pl-dim'));
    paper.classList.remove('hl-focus', 'pl-hlon');
  }
  let hlGroups = [];
  /** Evidențiază pasajele grilei în planșa deschisă. */
  function applyHL(view, paper, id, i) {
    const h = S.plHl; if (!h || h.id !== id || h.i !== i) return;
    const bar = view.querySelector('.pl-hlbar'); if (!bar) return;
    if (paper.querySelector('mark.pl-hl')) return;
    const anc = anchorsOf(id, h.key).filter(a => +a.p === i);
    const F = flat(paper); const spans = []; spans.F = F;
    anc.forEach((a, n) => { const sp = findSpan(F, a.t); if (sp) spans.push({ s: sp[0], e: sp[1], a: n, k: a.k === 'x' ? 'x' : 'ok', o: a.o, weak: !!a.weak }); });
    wrapSpans(paper, spans);
    const marks = [...paper.querySelectorAll('mark.pl-hl')];
    const ids = [...new Set(marks.map(m => m.dataset.a))].sort((x, y) => +x - +y);
    // ordinea de citire: cum apar în pagină
    hlGroups = []; marks.forEach(m => { let g = hlGroups.find(z => z.a === m.dataset.a); if (!g) hlGroups.push(g = { a: m.dataset.a, els: [], o: m.dataset.o, x: m.classList.contains('x'), weak: m.classList.contains('weak') }); g.els.push(m); });
    marks.forEach((m, n) => m.style.setProperty('--d', (Math.min(n, 8) * 70) + 'ms'));
    // ca să se vadă textul: Citește, cu „gray” deschis și zona de tocit dezvăluită
    paper.classList.remove('m-toc', 'm-es'); paper.classList.add('m-cit', 'pl-hlon', 'hl-focus');
    const seg = view.querySelector('.pl-seg'); if (seg) { seg.style.setProperty('--mi', '0'); seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === 'cit')); }
    marks.forEach(m => { const g = m.closest('.gray'); if (g) g.classList.remove('fold'); });
    let note = '';
    if (!hlGroups.length) {
      // fără pasaj exact: arată secțiunea din carte (după pagina din explicație)
      const pg = h.pg; const cards = [...paper.querySelectorAll('.card')].filter(c => { const bk = c.querySelector(':scope>h3 .bk'); const m = bk && bk.textContent.match(/(\d+)(?:\s*[–-]\s*(\d+))?/); return m && pg && +m[1] <= pg && pg <= +(m[2] || m[1]); });
      cards.forEach(c => c.classList.add('pl-card-hl'));
      if (cards.length) { hlGroups = [{ a: 'c', els: [cards[0]], card: true }]; note = 'Nu am un pasaj exact · secțiunea din carte p. ' + (pg + (LEG[id].off || 0)); }
      else { note = 'Nu am găsit pasajul exact. Planșa e cea potrivită, citește-o pe toată.'; paper.classList.remove('hl-focus'); }
    }
    const focusOn = paper.classList.contains('hl-focus');
    paper.querySelectorAll(':scope > .card, .cols2 > .card').forEach(c => {
      const keep = !focusOn || c.classList.contains('pl-card-hl') || !!c.querySelector('mark.pl-hl');
      c.classList.toggle('pl-dim', !keep);
    });
    h.step = 0; setStep(view, 0, true, note);
    // desenarea pasajelor, când ajung în ecran
    const go = m => m.classList.add('go');
    if (reduced()) marks.forEach(go);
    else { const io2 = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io2.unobserve(e.target); go(e.target); } }), { root: view, threshold: .1 }); marks.forEach(m => io2.observe(m)); }
    const first = hlGroups[0] && hlGroups[0].els[0];
    if (first) setTimeout(() => { try { first.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) { first.scrollIntoView(); } }, reduced() ? 0 : 420);
  }
  function setStep(view, n, silent, note) {
    const bar = view.querySelector('.pl-hlbar'); if (!bar) return;
    const N = hlGroups.length; const h = S.plHl; if (h) h.step = n;
    view.querySelectorAll('mark.pl-hl.cur').forEach(m => m.classList.remove('cur'));
    const g = hlGroups[n];
    if (g) { g.els.forEach(m => m.classList.add('cur')); if (!silent) { try { g.els[0].scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' }); } catch (e) { g.els[0].scrollIntoView(); } } }
    bar.classList.toggle('one', N <= 1);
    const nn = bar.querySelector('.pl-hl-n'); if (nn) nn.textContent = N > 1 ? `${n + 1} / ${N}` : '';
    const stx = bar.querySelector('.pl-hl-st');
    if (stx) stx.textContent = note || (g ? (g.x ? 'Aici scrie altceva decât varianta greșită' : g.o ? `Varianta ${g.o}${g.weak ? ' · pasaj probabil' : ''}` : (g.weak ? 'Pasaj probabil' : 'Pasajul care răspunde')) : '');
    bar.classList.toggle('empty', !g);
  }

  /* ---------- grilele reale ale temei ---------- */
  function grileView(id) {
    const t = load(id); const c = CATALOG.find(o => o.id === id) || { title: '' };
    if (!t) return `${head('Grile reale', esc(c.title))}${loader()}`;
    const G = (S.plg && S.plg.id === id) ? S.plg : (S.plg = { id, i: 0, sel: [], done: false, res: [] });
    const L = 'ABCDE';
    if (G.i >= t.grile.length) {
      const ok = G.res.filter(Boolean).length;
      return `${head('Grile reale', esc(c.title))}<div class="glass pl-gend"><div class="pl-gscore">${ok}<small>/${t.grile.length}</small></div><div class="b">${ok === t.grile.length ? 'Perfect. Tema e a ta.' : ok >= t.grile.length * .7 ? 'Bine. Recitește planșele cu greșeli.' : 'Mai treci o dată prin planșe, în modul Tocește.'}</div>
        <div class="grid2" style="margin-top:16px;display:grid;grid-template-columns:1fr 1fr;gap:10px"><button class="btn sec2" data-act="plGrRestart">Din nou</button><button class="btn" data-act="back">Gata</button></div></div>`;
    }
    const g = t.grile[G.i]; const cor = g.o.map((o, k) => o.ok ? k : -1).filter(k => k >= 0); const multi = cor.length > 1 || g.tip === 'CM';
    const cls = k => { if (!G.done) return G.sel.includes(k) ? 'sel' : ''; const c2 = cor.includes(k), x2 = G.sel.includes(k); return c2 && x2 ? 'right' : !c2 && x2 ? 'wrong' : c2 ? 'miss' : '' };
    return `${head('Grile reale', esc(c.title))}
      <div class="pl-gprog"><i style="width:${(G.i / t.grile.length * 100).toFixed(1)}%"></i></div>
      <div class="glass pl-gq">
        <div class="row sb"><span class="pl-gtag">${esc(g.an)} · ${esc(g.tip)}${g.sigur ? '' : ' · atribuire probabilă'}</span><span class="xs mut b">${G.i + 1} / ${t.grile.length}</span></div>
        <div class="pl-gtxt">${esc(g.q)}</div>
        <div class="xs mut b">${multi ? 'Complement multiplu · 2–4 variante' : 'Complement simplu · o variantă'}</div>
        <div class="pl-gopts">${g.o.map((o, k) => `<button class="pl-go ${cls(k)}" data-act="plGrOpt" data-v="${k}" ${G.done ? 'disabled' : ''}><b>${L[k]}</b><span>${esc(o.t)}</span></button>`).join('')}</div>
      </div>
      <button class="btn" style="width:100%;margin-top:14px" data-act="${G.done ? 'plGrNext' : 'plGrCheck'}" ${G.done || G.sel.length ? '' : 'disabled'}>${G.done ? (G.res[G.i] ? 'Corect · mai departe' : `Corect: ${cor.map(k => L[k]).join(', ')} · mai departe`) : 'Verifică'}</button>`;
  }

  /* ---------- după randare: animații, Tocește, zoom pe scheme ---------- */
  let io = null;
  function bind(c) {
    if (io) { io.disconnect(); io = null; }
    if (!c || c.v !== 'plate') return;
    const view = scr.querySelector('.view.current'); const paper = view && view.querySelector('.pl-paper');
    if (!paper || paper.dataset.bound) return; paper.dataset.bound = '1';
    const [id, si] = paper.dataset.plate.split(':'); const i = +si;
    // cardurile de primul nivel intră pe rând, schemele se desenează când apar
    const cards = [...paper.querySelectorAll('.card')];
    const figs = [...paper.querySelectorAll('svg.fig')];
    const anim = !reduced();
    if (anim) {
      cards.forEach(el => el.classList.add('pl-pre'));
      figs.forEach(prepFig);
      io = new IntersectionObserver(es => es.forEach(e => {
        if (!e.isIntersecting) return; const el = e.target; io.unobserve(el);
        if (el.classList.contains('pl-end')) { markRead(id, i); return; }
        if (el.tagName === 'svg') playFig(el); else el.classList.add('pl-in');
      }), { root: view, rootMargin: '0px 0px -8% 0px', threshold: .08 });
      cards.forEach(el => io.observe(el)); figs.forEach(el => io.observe(el));
    } else {
      io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); markRead(id, i); } }), { root: view });
    }
    const end = paper.querySelector('.pl-end'); if (end) io.observe(end);
    // casetele „nu tocești” stau strânse, se deschid la atingere
    paper.querySelectorAll('.gray').forEach(g => g.classList.add('fold'));
    paper.addEventListener('click', e => {
      const r = e.target.closest('.r');
      if (r && paper.classList.contains('m-toc') && !r.classList.contains('rev')) { r.classList.add('rev'); buzz(true); countToc(); return; }
      const g = e.target.closest('.gray'); if (g) { g.classList.toggle('fold'); return; }
      const f = e.target.closest('svg.fig'); if (f) { zoom(f); return; }
    });
    swipeNav(paper, id, i);
    // Indicator subtil de progres la derulare (GPU-cheap scaleX)
    const rprog = view.querySelector('#pl-rprog-i');
    if (rprog && !view.dataset.plScroll) {
      view.dataset.plScroll = '1';
      let raf = 0;
      const updProg = () => {
        raf = 0;
        const max = Math.max(1, view.scrollHeight - view.clientHeight);
        const pct = Math.min(1, Math.max(0, view.scrollTop / max));
        rprog.style.transform = `scaleX(${pct.toFixed(4)})`;
      };
      view.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(updProg); }, { passive: true });
      updProg();
    }
    // Badge discret „Zoom” pe schemele SVG
    figs.forEach(svg => {
      if (svg.parentElement && !svg.parentElement.classList.contains('pl-fig-wrap')) {
        const w = document.createElement('div'); w.className = 'pl-fig-wrap';
        svg.parentNode.insertBefore(w, svg); w.appendChild(svg);
        const bd = document.createElement('span'); bd.className = 'pl-fig-badge';
        bd.innerHTML = `${ic('search', 11)}<span>Zoom</span>`;
        w.appendChild(bd);
      }
    });
    countToc();
    if (hlOn(id, i)) applyHL(view, paper, id, i);
  }
  function markRead(id, i) { const s = st(id); if (!s.read[i]) { s.read[i] = 1; save(); } }
  function countToc() {
    const view = scr.querySelector('.view.current'); if (!view) return;
    const paper = view.querySelector('.pl-paper'); const cnt = view.querySelector('.pl-cnt'); if (!paper || !cnt) return;
    const all = paper.querySelectorAll('.r').length, rev = paper.querySelectorAll('.r.rev').length;
    cnt.textContent = all ? `${rev} din ${all} verificate` : 'Planșa nu are text de tocit';
    const bar = view.querySelector('.pl-tocprog i');
    if (bar) bar.style.transform = `scaleX(${all ? (rev / all).toFixed(4) : '0'})`;
    if (all && rev === all && paper.classList.contains('m-toc') && !paper.dataset.tocDone) { paper.dataset.tocDone = '1'; toast('Ai trecut prin tot roșul planșei'); }
  }
  function prepFig(svg) {
    svg.classList.add('pl-fig-pre');
    svg.querySelectorAll('path,line,polyline').forEach(el => {
      let L = 0; try { L = el.getTotalLength(); } catch (e) { L = 0; }
      if (L > 4) { el.style.strokeDasharray = `${L}`; el.style.strokeDashoffset = `${L}`; el.dataset.len = L; }
    });
  }
  function playFig(svg) {
    svg.classList.add('pl-fig-in');
    const parts = [...svg.querySelectorAll('rect,circle,ellipse,text,polygon')];
    parts.forEach((el, k) => { el.style.animationDelay = `${Math.min(900, k * 28)}ms`; });
    svg.querySelectorAll('[data-len]').forEach((el, k) => {
      el.style.transition = `stroke-dashoffset .9s cubic-bezier(.3,.7,.2,1) ${250 + Math.min(1100, k * 60)}ms`;
      requestAnimationFrame(() => { el.style.strokeDashoffset = '0'; });
      setTimeout(() => { el.style.strokeDasharray = ''; el.style.strokeDashoffset = ''; el.style.transition = ''; }, 2600 + k * 60);
    });
  }
  function zoom(svg) {
    const ml = document.getElementById('sx-modal-layer'); if (!ml) return;
    const box = document.createElement('div'); box.className = 'pl-zoom';
    const cl = svg.cloneNode(true); cl.classList.remove('pl-fig-pre', 'pl-fig-in');
    cl.querySelectorAll('[style]').forEach(el => { el.style.strokeDasharray = ''; el.style.strokeDashoffset = ''; el.style.animationDelay = ''; });
    box.innerHTML = `<div class="pl-zbar"><span>Schema mărită</span><div class="pl-zctl"><button type="button" class="pl-zb" data-z="-" aria-label="Micșorează">−</button><button type="button" class="pl-zb" data-z="1" aria-label="Reset zoom">1×</button><button type="button" class="pl-zb" data-z="+" aria-label="Mărește">+</button></div><button class="iconbtn" data-z="x" aria-label="Închide">${ic('x', 20)}</button></div><div class="pl-zin"><div class="pl-zstage"></div></div>`;
    const stage = box.querySelector('.pl-zstage');
    const zin = box.querySelector('.pl-zin');
    stage.appendChild(cl);
    let scale = 1, tx = 0, ty = 0, lastTap = 0;
    const clampScale = s => Math.min(3.5, Math.max(0.8, s));
    const applyT = (anim = false) => {
      stage.style.transition = anim ? 'transform .2s cubic-bezier(.22,1,.36,1)' : 'none';
      stage.style.transform = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) scale(${scale.toFixed(3)})`;
      const btn1 = box.querySelector('[data-z="1"]');
      if (btn1) btn1.textContent = `${scale.toFixed(1).replace(/\.0$/, '')}×`;
    };
    const resetT = () => { scale = 1; tx = 0; ty = 0; applyT(true); };
    box.querySelector('[data-z="-"]').onclick = () => { scale = clampScale(scale - 0.5); if (scale <= 1) { tx = 0; ty = 0; } applyT(true); };
    box.querySelector('[data-z="1"]').onclick = resetT;
    box.querySelector('[data-z="+"]').onclick = () => { scale = clampScale(scale + 0.5); applyT(true); };
    let mode = '', sx = 0, sy = 0, stx = 0, sty = 0, pDist = 0, pScale = 1;
    const dist = ts => Math.hypot(ts[0].clientX - ts[1].clientX, ts[0].clientY - ts[1].clientY);
    zin.addEventListener('touchstart', e => {
      if (e.touches.length === 2) { mode = 'pinch'; pDist = dist(e.touches); pScale = scale; }
      else if (e.touches.length === 1) {
        const now = Date.now();
        if (now - lastTap < 280) { lastTap = 0; if (scale > 1.15) resetT(); else { scale = 2.1; applyT(true); } return; }
        lastTap = now; mode = 'pan'; sx = e.touches[0].clientX; sy = e.touches[0].clientY; stx = tx; sty = ty;
      }
    }, { passive: true });
    zin.addEventListener('touchmove', e => {
      if (mode === 'pinch' && e.touches.length === 2) {
        if (e.cancelable) e.preventDefault();
        scale = clampScale(pScale * (dist(e.touches) / Math.max(1, pDist)));
        applyT(false);
      } else if (mode === 'pan' && e.touches.length === 1 && scale > 1.02) {
        if (e.cancelable) e.preventDefault();
        tx = stx + (e.touches[0].clientX - sx);
        ty = sty + (e.touches[0].clientY - sy);
        applyT(false);
      }
    }, { passive: false });
    zin.addEventListener('touchend', () => { mode = ''; if (scale <= 1.02) { scale = 1; tx = 0; ty = 0; applyT(true); } }, { passive: true });
    const close = () => { box.classList.add('out'); setTimeout(() => box.remove(), 200); };
    box.querySelector('[data-z="x"]').onclick = close;
    ml.appendChild(box);
  }
  function swipeNav(paper, id, i) {
    let sx = 0, sy = 0, dx = 0, dy = 0, on = false, pill = null;
    const t = T[id];
    const hidePill = () => { if (pill) { pill.remove(); pill = null; } };
    paper.addEventListener('touchstart', e => { const tc = e.touches[0]; if (!tc || e.touches.length > 1) { on = false; return; } on = true; sx = tc.clientX; sy = tc.clientY; dx = dy = 0; }, { passive: true });
    paper.addEventListener('touchmove', e => {
      const tc = e.touches[0]; if (!on || !tc) return;
      dx = tc.clientX - sx; dy = tc.clientY - sy;
      if (e.target.closest && e.target.closest('.tw')) return;
      if (Math.abs(dx) > 24 && Math.abs(dx) > Math.abs(dy) * 1.4 && t) {
        const nextIdx = i + (dx < 0 ? 1 : -1);
        if (nextIdx >= 0 && nextIdx < t.pages.length) {
          if (!pill) { pill = document.createElement('div'); pill.className = 'pl-swipe-pill'; document.body.appendChild(pill); }
          const nextP = t.pages[nextIdx];
          pill.classList.toggle('right', dx < 0);
          pill.classList.toggle('ready', Math.abs(dx) > 80);
          pill.textContent = dx < 0 ? `Planșa ${nextP.n} →` : `← Planșa ${nextP.n}`;
          pill.style.opacity = String(Math.min(1, (Math.abs(dx) - 24) / 56));
        } else hidePill();
      } else hidePill();
    }, { passive: true });
    const end = e => {
      hidePill();
      if (!on) return; on = false;
      if (e.target && e.target.closest && e.target.closest('.tw')) return;
      if (Math.abs(dx) > 80 && Math.abs(dx) > Math.abs(dy) * 1.6) goPlate(id, i + (dx < 0 ? 1 : -1));
    };
    paper.addEventListener('touchend', end, { passive: true });
    paper.addEventListener('touchcancel', () => { on = false; hidePill(); }, { passive: true });
  }
  function goPlate(id, j) {
    const t = T[id]; if (!t || j < 0 || j >= t.pages.length) return;
    S.plHl = null; hlGroups = [];
    const top = S.stack[S.stack.length - 1]; const cur = top && top.v === 'plate' ? +String(top.p).split(':')[1] : -1;
    if (top && top.v === 'plate') S.stack[S.stack.length - 1] = { v: 'plate', p: `${id}:${j}` }; else S.stack.push({ v: 'plate', p: `${id}:${j}` });
    S.anim = j < cur ? 'pop' : 'push'; S.sheet = null; render();
  }

  let peekTarget = null;
  function closePeek() {
    peekTarget = null;
    const el = document.getElementById('sx-pl-peek');
    if (!el) return;
    el.classList.add('out');
    setTimeout(() => el.remove(), reduced() ? 0 : 210);
  }
  function renderPeekBody(el, id, i) {
    const body = el.querySelector('.pl-peek-body');
    const titleEl = el.querySelector('.pl-peek-t');
    const t = T[id];
    const c = CATALOG.find(o => o.id === id) || { title: '' };
    if (!t) {
      if (body) body.innerHTML = loader();
      return;
    }
    const p = t.pages[i];
    if (!p) { closePeek(); return; }
    if (titleEl) titleEl.innerHTML = `<b>Planșa ${esc(p.n)} · ${esc(p.title)}</b><small>${esc(c.title)} · ${esc(p.sub)}</small>`;
    if (body) {
      body.innerHTML = `<div class="pl-paper m-cit" style="--c:${p.col[0]};--cd:${p.col[1]};--cm:${p.col[2]};--cl:${p.col[3]}" data-plate="${esc(id)}:${i}">${p.html}<div class="pl-end"></div></div>${hlBar(id, i)}`;
      const paper = body.querySelector('.pl-paper');
      if (paper) {
        paper.querySelectorAll('.gray').forEach(g => g.classList.remove('fold'));
        paper.addEventListener('click', ev => { const f = ev.target.closest('svg.fig'); if (f) zoom(f); });
        if (hlOn(id, i)) applyHL(body, paper, id, i);
      }
    }
  }
  function openPeek(id, i) {
    const ml = scr || document.getElementById('sx-modal-layer');
    if (!ml) { push('plate', `${id}:${i}`); return; }
    peekTarget = { id, i };
    const old = document.getElementById('sx-pl-peek');
    if (old) old.remove();
    const c = CATALOG.find(o => o.id === id) || { title: 'Planșă' };
    const wrap = document.createElement('div');
    wrap.className = 'pl-peek-scrim';
    wrap.id = 'sx-pl-peek';
    wrap.innerHTML = `<div class="pl-peek-sheet" role="dialog" aria-label="Previzualizare planșă">
      <div class="pl-peek-head">
        <div class="pl-peek-grab"><i></i></div>
        <div class="pl-peek-row">
          <div class="pl-peek-t"><b>Planșa ${i + 1}</b><small>${esc(c.title)}</small></div>
          <button type="button" class="pl-peek-full press" data-act="plPeekFull">${ic('bookopen', 14)}<span>Deschide toată planșa</span></button>
          <button type="button" class="pl-peek-x press" data-act="plPeekClose" aria-label="Închide">${ic('x', 17)}</button>
        </div>
      </div>
      <div class="pl-peek-body"></div>
    </div>`;
    wrap.addEventListener('click', ev => { if (ev.target === wrap) closePeek(); });
    const sheet = wrap.querySelector('.pl-peek-sheet');
    const headEl = wrap.querySelector('.pl-peek-head');
    const bodyEl = wrap.querySelector('.pl-peek-body');
    let sy = 0, dy = 0, lastY = 0, lastT = 0, vy = 0, dragOn = false, armed = false;
    const startPeek = (ev, fromHead) => {
      if (ev.touches.length !== 1 || ev.target.closest('button')) return;
      if (!fromHead && bodyEl && bodyEl.scrollTop > 2) return;
      armed = true; dragOn = fromHead; sy = lastY = ev.touches[0].clientY; dy = 0; vy = 0; lastT = Date.now();
      if (dragOn) sheet.classList.add('dragging');
    };
    const movePeek = ev => {
      if (!armed || ev.touches.length !== 1) return;
      const cy = ev.touches[0].clientY, d = cy - sy;
      if (!dragOn) {
        if (d > 10 && (!bodyEl || bodyEl.scrollTop <= 2)) { dragOn = true; sy = cy; sheet.classList.add('dragging'); }
        else if (d < -6) { armed = false; return; }
        else return;
      }
      const now = Date.now(); vy = (cy - lastY) / Math.max(1, now - lastT); lastY = cy; lastT = now;
      dy = Math.max(0, cy - sy);
      sheet.style.transform = `translateY(${dy.toFixed(1)}px)`;
      if (dy > 4 && ev.cancelable) ev.preventDefault();
    };
    const endPeek = () => {
      if (!armed) return; armed = false;
      if (!dragOn) return; dragOn = false; sheet.classList.remove('dragging');
      if (dy > 75 || (vy > 0.45 && dy > 28)) closePeek();
      else sheet.style.transform = '';
    };
    headEl.addEventListener('touchstart', ev => startPeek(ev, true), { passive: true });
    if (bodyEl) bodyEl.addEventListener('touchstart', ev => startPeek(ev, false), { passive: true });
    sheet.addEventListener('touchmove', movePeek, { passive: false });
    sheet.addEventListener('touchend', endPeek, { passive: true });
    sheet.addEventListener('touchcancel', endPeek, { passive: true });
    ml.appendChild(wrap);
    if (T[id]) {
      renderPeekBody(wrap, id, i);
    } else {
      renderPeekBody(wrap, id, i);
      const k = Object.keys(LOADERS).find(p => p.endsWith('/' + id + '.json'));
      if (k) {
        LOADERS[k]().then(m => {
          T[id] = m.default || m;
          const live = document.getElementById('sx-pl-peek');
          if (live) renderPeekBody(live, id, i);
        }).catch(() => toast('Nu am putut deschide planșele'));
      }
    }
  }

  /* ---------- acțiuni ---------- */
  function act(a, v, p, t) {
    switch (a) {
      case 'plBook': push('plbook', v); return true;
      case 'plChap': push('plchap', `${v}:${p}`); return true;
      case 'plTopic': push('pltopic', v); return true;
      case 'plPeekClose': closePeek(); return true;
      case 'plPeekFull': {
        const h = S.plHl;
        const tgt = peekTarget || (h ? { id: h.id, i: h.i } : null);
        closePeek();
        if (tgt) { load(tgt.id); push('plate', `${tgt.id}:${tgt.i}`); }
        return true;
      }
      case 'plFromQ': {
        load(v);
        const noHl = !!(t && t.dataset && t.dataset.nohl === '1');
        const k = !noHl && t && t.dataset ? t.dataset.k : '';
        const idx = +p || 0;
        peekTarget = { id: v, i: idx };
        if (k) {
          const its = itemsByKeys([k]); const q = its && its[0] && its[0].q;
          const m = q && String(q.explanation || '').match(/Sursa:\s*Kumar, p\. (\d+)/);
          S.plHl = { id: v, key: k, i: idx, text: q ? q.text : '', pg: m ? +m[1] - (LEG[v].off || 0) : 0, step: 0 };
        } else { S.plHl = null; hlGroups = []; }
        if (cur && cur().v === 'quiz') { openPeek(v, idx); return true; }
        push('plate', `${v}:${idx}`); return true;
      }
      case 'plHlStep': {
        const peek = document.getElementById('sx-pl-peek');
        const view = (peek && peek.querySelector('.pl-peek-body')) || scr.querySelector('.view.current');
        if (!view || !hlGroups.length) return true;
        const h = S.plHl; const n = ((h ? h.step : 0) + (+v) + hlGroups.length) % hlGroups.length; setStep(view, n, false); return true;
      }
      case 'plHlFocus': {
        const peek = document.getElementById('sx-pl-peek');
        const paper = (peek && peek.querySelector('.pl-paper')) || scr.querySelector('.view.current .pl-paper');
        if (!paper) return true;
        const on = paper.classList.toggle('hl-focus'); t.classList.toggle('on', on);
        paper.querySelectorAll(':scope > .card, .cols2 > .card').forEach(c => {
          const keep = !on || c.classList.contains('pl-card-hl') || !!c.querySelector('mark.pl-hl');
          c.classList.toggle('pl-dim', !keep);
        });
        return true;
      }
      case 'plHlOff': {
        const peek = document.getElementById('sx-pl-peek');
        if (peek) { closePeek(); return true; }
        const view = scr.querySelector('.view.current'); const paper = view && view.querySelector('.pl-paper');
        if (paper) unwrapMarks(paper);
        const bar = view && view.querySelector('.pl-hlbar'); S.plHl = null; hlGroups = [];
        if (bar) { bar.classList.add('out'); setTimeout(() => bar.remove(), 220); }
        return true;
      }
      case 'plBank': {
        const keys = (LEG[v] && LEG[v].p && LEG[v].p[+p]) || []; const its = itemsByKeys(keys); const pi = plInfo(v, +p);
        startItems(its, `Grile · Planșa ${pi ? pi.n : +p + 1}`, 'planse'); return true;
      }
      case 'plBankTopic': {
        const keys = Object.keys(LQ(v)); const c = CATALOG.find(o => o.id === v);
        startItems(itemsByKeys(keys), `Grile · ${c ? c.title : 'temă'}`, 'planse'); return true;
      }
      case 'plOpen': S.plHl = null; load(v); push('plate', `${v}:${+p || 0}`); return true;
      case 'plGo': { const top = S.stack[S.stack.length - 1]; if (!top || top.v !== 'plate') return true; goPlate(String(top.p).split(':')[0], +v); return true; }
      case 'plMode': {
        P.plMode = v; save();
        const view = scr.querySelector('.view.current'); const paper = view && view.querySelector('.pl-paper');
        if (paper) { MODES.forEach(([k]) => paper.classList.toggle('m-' + k, k === v)); }
        if (view) { const seg = view.querySelector('.pl-seg'); seg.style.setProperty('--mi', String(MODES.findIndex(o => o[0] === v))); seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v)); }
        if (v === 'toc') countToc();
        return true;
      }
      case 'plReveal': {
        const paper = scr.querySelector('.view.current .pl-paper'); if (!paper) return true;
        const rs = paper.querySelectorAll('.r'); const all = [...rs].every(r => r.classList.contains('rev'));
        rs.forEach(r => r.classList.toggle('rev', !all)); paper.dataset.tocDone = all ? '' : '1';
        t.textContent = all ? 'Arată tot' : 'Ascunde din nou'; countToc(); return true;
      }
      case 'plKnown': {
        const top = S.stack[S.stack.length - 1]; const id = String(top.p).split(':')[0]; const s = st(id); const i = +v;
        if (s.known[i]) delete s.known[i]; else { s.known[i] = 1; s.read[i] = 1; buzz(true); }
        save(); render(); if (s.known[i]) toast('Planșă învățată'); return true;
      }
      case 'plGrile': S.plg = { id: v, i: 0, sel: [], done: false, res: [] }; push('plquiz', v); return true;
      case 'plGrOpt': {
        const G = S.plg; const g = T[G.id].grile[G.i]; const k = +v; if (G.done) return true;
        const multi = g.o.filter(o => o.ok).length > 1 || g.tip === 'CM';
        G.sel = multi ? (G.sel.includes(k) ? G.sel.filter(z => z !== k) : [...G.sel, k]) : [k];
        render(); return true;
      }
      case 'plGrCheck': {
        const G = S.plg; const g = T[G.id].grile[G.i];
        const ok = g.o.every((o, k) => !!o.ok === G.sel.includes(k)); G.done = true; G.res[G.i] = ok; buzz(ok); render(); return true;
      }
      case 'plGrNext': {
        const G = S.plg; G.i++; G.sel = []; G.done = false;
        if (G.i >= T[G.id].grile.length) { st(G.id).gr = { ok: G.res.filter(Boolean).length, n: T[G.id].grile.length, at: Date.now() }; save(); }
        S.anim = 'push'; render(); return true;
      }
      case 'plGrRestart': S.plg = { id: S.plg.id, i: 0, sel: [], done: false, res: [] }; render(); return true;
    }
    return false;
  }

  function searchHTML(query) {
    const nq = normQ(query).trim();
    if (!nq) return '';
    const tokens = nq.split(' ').filter(Boolean);
    const topics = CATALOG.filter(c => {
      const hay = normQ(`${c.title} ${c.sub || ''}`);
      return tokens.every(tk => hay.includes(tk));
    });
    const plates = [];
    for (const id of Object.keys(LEG)) {
      const c = CATALOG.find(o => o.id === id);
      const col = c ? c.col[0] : '#6B4C9A';
      const list = (LEG[id] && LEG[id].plates) || [];
      for (let idx = 0; idx < list.length; idx++) {
        const p = list[idx];
        const hay = normQ(`${p.title} ${p.n} ${p.pages || ''} ${c ? c.title : ''}`);
        if (tokens.every(tk => hay.includes(tk))) {
          plates.push({ id, idx, p, c, col });
          if (plates.length >= 30) break;
        }
      }
      if (plates.length >= 30) break;
    }
    if (!topics.length && !plates.length) {
      return `<div class="glass" style="padding:20px 18px;text-align:center"><div class="b">Nicio planșă găsită</div><div class="sm mut" style="margin-top:5px">Încearcă alt cuvânt (ex. ECG, criterii, tratament).</div></div>`;
    }
    return `${topics.length ? `<div class="sec"><div class="h2" style="font-size:16px">Teme</div><span class="xs mut b">${topics.length}</span></div><div class="stack">${topics.map(c => `<div class="glass press row" style="padding:11px 14px" data-act="plTopic" data-v="${esc(c.id)}"><span class="pl-num" style="--c:${c.col[0]}">${ic('bookopen', 16)}</span><div style="flex:1;min-width:0"><div class="b" style="font-size:14px;line-height:1.25">${esc(c.title)}</div><div class="xs mut">${esc(c.sub || '')} · ${plural(c.n, 'planșă', 'planșe')}</div></div><span class="mut">${ic('right', 17)}</span></div>`).join('')}</div>` : ''}
      ${plates.length ? `<div class="sec"><div class="h2" style="font-size:16px">Planșe</div><span class="xs mut b">${plates.length}${plates.length === 30 ? '+' : ''}</span></div><div class="stack">${plates.map(({ id, idx, p, c, col }) => `<div class="glass press row" style="padding:11px 14px" data-act="plOpen" data-v="${esc(id)}" data-p="${idx}"><span class="pl-num" style="--c:${col}">${esc(p.n)}</span><div style="flex:1;min-width:0"><div class="b" style="font-size:14px;line-height:1.25;overflow-wrap:anywhere">${esc(p.title)}</div><div class="xs mut">${c ? esc(c.title) + ' · ' : ''}carte p. ${esc(p.pages || '')}</div></div><span class="mut">${ic('right', 17)}</span></div>`).join('')}</div>` : ''}`;
  }

  return { segHTML, searchHTML, bookView, chapView, topicView, plateView, grileView, bind, act, qLink, qBtn, forSets, count: CATALOG.length };
}
