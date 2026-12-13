/* Sistemul de explicații interactive pe 3 straturi (Roast/Hook + De ce e greșit + Cum era corect),
   compatibil și cu formatul intermediar („Greșit [pentru X]: ... Corect [pentru X]: ...”) și cu formatul clasic. */

import { roastForMistake, TOT_PARTIAL as GLUME_PARTIAL, TOT_BINE as GLUME_BINE } from './glume2';

const LET = 'ABCDEFGHIJ';

export interface ParsedLine {
  hook: string;
  whyLabel: string;
  why: string;
  fixLabel: string;
  fix: string;
  plain: string;
  structured: boolean;
}

export interface ExplRow {
  idx: number;
  letter: string;
  ok: boolean;
  rawText: string;
  parsed: ParsedLine;
}

export interface ParsedExplanation {
  rows: Record<number, ExplRow>;
  hasRows: boolean;
  src: string;
  rest: string[];
}

export interface SmartExplOption {
  text: string;
  isCorrect?: boolean;
}

export interface SmartExplQuestion {
  id: string;
  text: string;
  options: SmartExplOption[];
  explanation?: string;
}

export interface RenderSmartExplOpts {
  q: SmartExplQuestion;
  sel: number[];
  cor: number[];
  openMore: boolean;
  toggleAct: string;
  esc: (s: unknown) => string;
  ic: (name: string, size?: number, style?: string) => string;
  plural?: (n: number, singular: string, pluralForm: string) => string;
  planseLinkHTML?: string;
  /** Pastila de verdict (sus în panou) și subsolul panoului (greșeli, set), puse de ecranul de grilă. */
  headHTML?: string;
  footHTML?: string;
  /** Panou fix de jos (ecranul de grilă); altfel panoul e inline (foaia de revizuire). */
  dock?: boolean;
}

const capFirst = (s: string): string => {
  const t = s.trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
};

const splitFixSegment = (
  body: string,
  pattern: RegExp
): { before: string; fixLabel: string; fix: string } | null => {
  const m = body.match(pattern);
  if (!m || m.index === undefined) return null;
  const before = body.slice(0, m.index).trim();
  const rawLabel = m[1].trim();
  const fix = body.slice(m.index + m[0].length).trim();
  const fixLabel = /^corect\b/i.test(rawLabel)
    ? rawLabel.replace(/^corect\b/i, 'Cum era corect')
    : rawLabel.replace(/^cum\s+(?:era|e)\s+corect\b/i, 'Cum era corect');
  return { before, fixLabel, fix };
};

/** Extrage structura pe straturi din partea de după `A · adevărat/fals:`. */
export function parseExplLine(text: string): ParsedLine {
  const raw = String(text || '').trim();
  const empty: ParsedLine = {
    hook: '',
    whyLabel: 'De ce e greșit',
    why: '',
    fixLabel: 'Cum era corect',
    fix: '',
    plain: raw,
    structured: false,
  };
  if (!raw) return empty;

  // 1. Formatul nou cu umor: [Hook] De ce e greșit [...]: ... [Cum era corect [...]: ...]
  const mNew = raw.match(/(?:^|\s)(De\s+ce\s+(?:e|este)\s+gre[sș]it(?:\s*\([^):]{1,50}\))?)\s*:\s*/i);
  if (mNew && mNew.index !== undefined) {
    const hook = raw.slice(0, mNew.index).trim();
    const rawWhyLbl = mNew[1].trim();
    const whyLabel = rawWhyLbl.replace(/^de\s+ce\s+(?:e|este)\s+gre[sș]it/i, 'De ce e greșit');
    const afterWhy = raw.slice(mNew.index + mNew[0].length).trim();

    const fixSplit = splitFixSegment(
      afterWhy,
      /(?:^|(?<=[.!?—–;])\s+|\s+)(Cum\s+(?:era|e)\s+corect(?:\s*\([^):]{1,60}\))?|Corect(?:\s+(?:pentru|la|în|aici)\b[^:.!?]{0,55})?(?:\s*\([^):]{1,50}\))?)\s*:\s*/i
    );

    const why = fixSplit ? fixSplit.before : afterWhy;
    const fixLabel = fixSplit ? fixSplit.fixLabel : 'Cum era corect';
    const fix = fixSplit ? fixSplit.fix : '';

    return {
      hook,
      whyLabel,
      why: capFirst(why),
      fixLabel,
      fix: capFirst(fix),
      plain: '',
      structured: Boolean(why || fix),
    };
  }

  // 2. Formatul intermediar: Greșit [pentru X / aici / (..)]: ... [Corect [pentru X]: ...]
  const mMid = raw.match(
    /^(Gre[sș]it(?:\s+(?:pentru|la|în|aici)\b[^:.!?]{0,65})?(?:\s*\([^):]{1,50}\))?)\s*:\s*/i
  );
  if (mMid) {
    const rawWhyLbl = mMid[1].trim();
    const suffix = rawWhyLbl.replace(/^gre[sș]it\b/i, '').trim();
    const cleanSuffix =
      suffix.startsWith('(') && suffix.endsWith(')') ? suffix.slice(1, -1).trim() : suffix;
    const whyLabel =
      cleanSuffix && !/^aici$/i.test(cleanSuffix) ? `De ce e greșit (${cleanSuffix})` : 'De ce e greșit';
    const afterWhy = raw.slice(mMid[0].length).trim();

    const fixSplit = splitFixSegment(
      afterWhy,
      /(?:^|(?<=[.!?—–;])\s+|\s+)(Cum\s+(?:era|e)\s+corect(?:\s*\([^):]{1,60}\))?|Corect(?:\s+(?:pentru|la|în|aici)\b[^:.!?]{0,65})?(?:\s*\([^):]{1,50}\))?)\s*:\s*/i
    );

    const why = fixSplit ? fixSplit.before : afterWhy;
    let fixLabel = 'Cum era corect';
    if (fixSplit) {
      const rawFix = fixSplit.fixLabel;
      const fixSuf = rawFix.replace(/^cum\s+era\s+corect\b/i, '').trim();
      fixLabel =
        fixSuf && !fixSuf.startsWith('(')
          ? `Cum era corect (${fixSuf})`
          : fixSuf
          ? `Cum era corect ${fixSuf}`
          : 'Cum era corect';
    }
    const fix = fixSplit ? fixSplit.fix : '';

    return {
      hook: '',
      whyLabel,
      why: capFirst(why),
      fixLabel,
      fix: capFirst(fix),
      plain: '',
      structured: Boolean(why || fix),
    };
  }

  // 2b. Caz rar în care există „Cum era corect:” fără prefix explicit „De ce e greșit:”
  const mOnlyFix = splitFixSegment(
    raw,
    /(?:^|(?<=[.!?—–;])\s+|\s+)(Cum\s+(?:era|e)\s+corect(?:\s*\([^):]{1,60}\))?)\s*:\s*/i
  );
  if (mOnlyFix && mOnlyFix.fix) {
    return {
      hook: '',
      whyLabel: 'De ce e greșit',
      why: capFirst(mOnlyFix.before),
      fixLabel: mOnlyFix.fixLabel,
      fix: capFirst(mOnlyFix.fix),
      plain: '',
      structured: true,
    };
  }

  // 3. Formatul clasic
  return empty;
}

/** Parsează întregul câmp `q.explanation` pe variante A–J, sursă și linii libere. */
export function parseExplanation(raw: string): ParsedExplanation {
  const lines = String(raw || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const rows: Record<number, ExplRow> = {};
  let src = '';
  const rest: string[] = [];

  for (const l of lines) {
    const m = l.match(/^([A-J])\s*·\s*(adev[aă]rat|fals)(?:\s*:\s*(.*))?$/i);
    if (m) {
      const letter = m[1].toUpperCase();
      const idx = LET.indexOf(letter);
      const ok = /^adev/i.test(m[2]);
      const rawText = (m[3] || '').trim();
      if (idx >= 0) {
        rows[idx] = {
          idx,
          letter,
          ok,
          rawText,
          parsed: parseExplLine(rawText),
        };
      }
      continue;
    }
    if (/^Sursa\s*:/i.test(l)) {
      src = l.replace(/^Sursa\s*:\s*/i, '').trim();
      continue;
    }
    rest.push(l);
  }

  return {
    rows,
    hasRows: Object.keys(rows).length > 0,
    src,
    rest,
  };
}

type RowKind = 'wrong' | 'miss' | 'right' | 'other';

/** Un citat „Cum era corect” rămas fără corp (citatul exact din carte a fost scos din banca din APK:
 *  „Cartea notează că .”) sau prea scurt nu se afișează deloc. */
export function usableFix(fix: string): string {
  const t = String(fix || '').trim();
  if (!t) return '';
  const core = t.replace(/[\s.!?:;,]+$/g, '');
  if (core.length < 14) return '';
  if (/(?:^|[\s:])\.$/.test(t)) return '';
  if (/\b(?:că|ca|de|cu|pe|la|în|și|sau|care|faptul|anume|adică|precum|dintre|din|a|al|ale|un|o)$/i.test(core)) return '';
  return t;
}

/** Înălțimea fișei urmează fața vizibilă (fără spațiu gol sub textul scurt). */
const fitFisa = (el: Element): void => {
  const f = el.querySelector('.fisa-front') as HTMLElement | null;
  const b = el.querySelector('.fisa-back') as HTMLElement | null;
  const i = el.querySelector('.fisa-in') as HTMLElement | null;
  if (!f || !b || !i) return;
  const h = el.classList.contains('flipped') ? b.offsetHeight : f.offsetHeight;
  if (h > 0) i.style.setProperty('--fh', h + 'px');
};

/** Întoarcerea fișelor la atingere (direcția „Fișe”). */
if (typeof document !== 'undefined' && !(window as unknown as { __fisaToggle?: boolean }).__fisaToggle) {
  (window as unknown as { __fisaToggle?: boolean }).__fisaToggle = true;
  document.addEventListener('click', (e) => {
    const t = e.target as Element | null;
    const f = t && t.closest ? t.closest('[data-fisa]') : null;
    if (!f) return;
    f.classList.add('touched');
    const on = !f.classList.contains('flipped');
    f.classList.toggle('flipped', on);
    f.setAttribute('aria-pressed', String(on));
    fitFisa(f);
  });
}

/** Mânerul panoului: click alternează full ↔ peek, iar tragerea în jos cu degetul îl coboară sau îl ascunde complet. */
if (typeof document !== 'undefined' && !(window as unknown as { __expHandle?: boolean }).__expHandle) {
  (window as unknown as { __expHandle?: boolean }).__expHandle = true;
  const setDockClosed = (dk: HTMLElement, closed: boolean) => {
    dk.classList.toggle('closed', closed);
    if (closed) dk.classList.remove('peek');
    const view = dk.closest('.view');
    if (view) {
      view.querySelectorAll('.exp-on').forEach((el) => el.classList.toggle('exp-clear', closed));
      const pill = view.querySelector('[data-exp-reopen]') as HTMLElement | null;
      if (pill) pill.classList.toggle('show', closed);
    }
  };

  let dragJustEnded = 0;
  document.addEventListener('click', (e) => {
    const t = e.target as Element | null;
    const reopen = t && t.closest ? t.closest('[data-exp-reopen]') : null;
    if (reopen) {
      const view = reopen.closest('.view');
      const dk = view && (view.querySelector('[data-dock]') as HTMLElement | null);
      if (dk) {
        dk.style.transform = '';
        setDockClosed(dk, false);
      }
      return;
    }
    const closeBtn = t && t.closest ? t.closest('[data-exp-close]') : null;
    if (closeBtn) {
      const dk = closeBtn.closest('[data-dock]') as HTMLElement | null;
      if (dk) setDockClosed(dk, true);
      return;
    }
    const h = t && t.closest ? t.closest('[data-exp-h]') : null;
    const dk = h && (h.closest('[data-dock]') as HTMLElement | null);
    if (!h || !dk || Date.now() - dragJustEnded < 260) return;
    if (dk.classList.contains('closed')) { setDockClosed(dk, false); return; }
    const peek = dk.classList.toggle('peek');
    h.setAttribute('aria-expanded', String(!peek));
  });

  // Tragere 1:1 cu degetul pe mâner, antet (.exp-vp) sau din capătul de sus al foii (.exp-sheet scrollTop === 0)
  let dragDk: HTMLElement | null = null;
  let sy = 0, dy = 0, st0 = 0, active = false;
  document.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    const t = e.target as Element | null;
    const dk = t && t.closest ? (t.closest('[data-dock]') as HTMLElement | null) : null;
    if (!t || !dk || dk.classList.contains('closed')) return;
    const onHandle = !!t.closest('[data-exp-h], .exp-vp, .exp-bub');
    const sheet = dk.querySelector('.exp-sheet') as HTMLElement | null;
    const atTop = !sheet || sheet.scrollTop <= 2;
    if (!onHandle && !atTop) return;
    dragDk = dk;
    sy = e.touches[0].clientY;
    dy = 0;
    st0 = Date.now();
    active = onHandle;
  }, { passive: true });

  document.addEventListener('touchmove', (e) => {
    if (!dragDk || e.touches.length !== 1) return;
    const curY = e.touches[0].clientY;
    const delta = curY - sy;
    if (!active) {
      if (delta > 10) active = true;
      else if (delta < -6) { dragDk = null; return; }
      else return;
    }
    dy = delta;
    dragDk.classList.add('dragging');
    const shift = dy < 0 ? Math.max(-44, dy * 0.35) : dy;
    dragDk.style.transform = `translateY(${shift.toFixed(1)}px)`;
    if (dy > 0 && e.cancelable) e.preventDefault();
  }, { passive: false });

  const endDrag = () => {
    if (!dragDk) return;
    const dk = dragDk;
    dragDk = null;
    dk.classList.remove('dragging');
    dk.style.transform = '';
    if (!active) return;
    const dt = Date.now() - st0;
    const fastDown = dy > 52 && dt < 280;
    const wasPeek = dk.classList.contains('peek');
    if (dy > 115 || (wasPeek && dy > 48) || fastDown) {
      setDockClosed(dk, true);
      dragJustEnded = Date.now();
    } else if (dy > 42 && !wasPeek) {
      dk.classList.add('peek');
      dragJustEnded = Date.now();
    } else if (dy < -32 && wasPeek) {
      dk.classList.remove('peek');
      dragJustEnded = Date.now();
    }
    active = false;
  };
  document.addEventListener('touchend', endDrag, { passive: true });
  document.addEventListener('touchcancel', endDrag, { passive: true });

  // fișa variantei bifate greșit se întoarce singură după ~1,7 s (nu și cu „reduce motion”)
  const reduce = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const arm = (root: ParentNode) => {
    root.querySelectorAll('.fisa:not([data-fit])').forEach((el) => {
      el.setAttribute('data-fit', '1');
      fitFisa(el);
    });
    root.querySelectorAll('.fisa[data-auto]:not([data-armed])').forEach((el) => {
      el.setAttribute('data-armed', '1');
      if (reduce()) return;
      window.setTimeout(() => {
        if (el.isConnected && !el.classList.contains('touched')) {
          el.classList.add('flipped');
          el.setAttribute('aria-pressed', 'true');
          fitFisa(el);
        }
      }, 1700);
    });
  };
  new MutationObserver((ms) => {
    for (const m of ms) if (m.addedNodes.length) { arm(document); break; }
  }).observe(document.body, { childList: true, subtree: true });
}

const FTAG: Record<RowKind, string> = {
  wrong: 'Fals · ai bifat',
  miss: 'Corect · ai ratat',
  right: 'Corect · ai bifat',
  other: 'Fals',
};

const hashStr = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const partialMissedHook = (qid: string, rightL: string[], missL: string[]): string => {
  const r = rightL.join(', ');
  const m = missL.join(', ');
  const sg = missL.length === 1;
  const tpl = [
    `Ai nimerit ${r}, dar ai lăsat ${m} pe dinafară — fix când erai la un pas de punctaj maxim!`,
    `${r} — bravo! Păcat că ai trecut pe lângă ${m} ca pe lângă un semn de STOP.`,
    `Fără nicio capcană bifată (${r} curat!), dar ${m} ți-${sg ? 'a' : 'au'} scăpat printre degete.`,
    `Jumătate de victorie: ${r} ${rightL.length === 1 ? 'e bun' : 'sunt bune'}, dar ${m} aștept${sg ? 'a' : 'au'} și ${sg ? 'ea' : 'ele'} o bifă!`,
    `Aproape! Ai luat ${r}, dar comisia de Rezidențiat zâmbește că ai uitat de ${m}.`,
    `${r} e bun, felicitări. ${m} ${sg ? 'a rămas nebifat' : 'au rămas nebifate'}, probabil din modestie.`,
    `Ai fost economic: ${r} da, ${m} nu. La examen punctele nu se dau pe bază de intenție.`,
    `Ai bifat ${r} cu încredere, apoi ți s-a terminat cerneala taman înainte de ${m}.`,
    `Un pic de curaj în plus și luai tot. ${m} te aștepta${sg ? '' : 'u'} chiar acolo, nebifat${sg ? '' : 'e'}.`,
    `${r} corect, ${m} uitat. Genul de grilă la care te simți geniu și pierzi punctul din milimetri.`,
    `Pe jumătate stăpân pe situație: ${r} în buzunar, ${m} lăsat${sg ? '' : 'e'} pe masă ca bacșiș pentru comisie.`,
  ];
  return tpl[hashStr(qid + ':' + r + ':' + m) % tpl.length];
};

const partialWrongPrefix = (qid: string, rightL: string[], wrongL: string[], missL: string[]): string => {
  const r = rightL.join(', ');
  const w = wrongL.join(', ');
  const tail = missL.length ? ` (și ai ratat ${missL.join(', ')})` : '';
  const tpl = [
    `${r} — bine! Dar la ${w} ai călcat pe bec${tail}:`,
    `Pe ${r} ai mers la sigur, dar ${w} te-a tras în jos${tail}:`,
    `${r} a fost bun, apoi ai decis să-ți dai singur cu piciorul: ${w}${tail}:`,
    `Ai început frumos cu ${r}, dar ${w} a stricat tot spectacolul${tail}:`,
    `Cu ${r} ai impresionat, cu ${w} ai dezamăgit tot amfiteatrul${tail}:`,
    `Ai avut ${r} pe tavă și ai adăugat ${w} din pură dorință de aventură${tail}:`,
    `Aproape! ${r} ${rightL.length === 1 ? 'e bun' : 'sunt bune'}, păcat că ai pus și ${w}${tail}:`,
  ];
  return tpl[hashStr('pw:' + qid + ':' + w) % tpl.length];
};

const fallbackWrongHook = (qid: string, wrongL: string[], corL: string[]): string => {
  const w = wrongL.join(', ');
  const c = corL.join(', ');
  const tpl = [
    `Ai bifat ${w}, dar cheia era ${c}. Întoarce fișa ${wrongL[0]} ca să vezi capcana!`,
    `${w} te-a tras în cursă — corect era ${c}. Vezi pe spatele fișei de ce!`,
    `Ai bifat ${w} cu o încredere demnă de o cauză mai bună. Cheia: ${c}. Întoarce fișa și fă pace cu realitatea.`,
    `${w}? Curajos. Greșit, dar curajos. Răspunsul era ${c}, iar fișa îți explică de ce.`,
    `Se pare că ${w} ți s-a părut familiar. Normal, e capcana lui ${c}. Fișa îți arată cum să n-o mai calci.`,
    `Comisia ți-ar mulțumi pentru ${w}, e punctul ei preferat de tăiat. Corect era ${c}.`,
    `Ai ales ${w} de parcă ar fi fost reducere. Corect era ${c}. Întoarce fișa și învață din păcate.`,
  ];
  return tpl[hashStr('fw:' + qid + ':' + w) % tpl.length];
};

/** Explicația unei grile ca panou cu fișe: balonul cu replica, apoi fiecare variantă e o fișă
 *  care se întoarce la atingere și arată de ce e adevărată sau falsă. */
export function renderSmartExpl(opts: RenderSmartExplOpts): string {
  const { q, sel, cor, esc, ic, planseLinkHTML, headHTML = '', footHTML = '', dock = false } = opts;
  const grab = dock
    ? `<button type="button" class="exp-grab" data-exp-h aria-label="Mărește sau micșorează panoul"><i></i></button>`
    : `<div class="exp-grab"><i></i></div>`;
  const parsed = parseExplanation(String(q.explanation || ''));

  if (!parsed.hasRows) {
    const body = q.explanation
      ? `<span class="exptxt">${esc(q.explanation)}</span>`
      : `<span class="mut">Setul nu are explicație pentru această întrebare.</span>`;
    return `<div class="exp-sheet">${grab}${headHTML}${body}${planseLinkHTML || ''}${footHTML}</div>`;
  }

  const optCount = Array.isArray(q.options) ? q.options.length : 0;
  const hooks: string[] = [];
  const cards: string[] = [];
  const rightL: string[] = [];
  const missL: string[] = [];
  const wrongL: string[] = [];
  const corL: string[] = [];
  let n = 0;
  let autoSet = false;

  for (let i = 0; i < optCount; i++) {
    const isCor = cor.includes(i);
    const isSel = sel.includes(i);
    const L = LET[i] || String(i + 1);
    const row = parsed.rows[i];
    const optText = q.options[i] ? String(q.options[i].text || '').trim() : '';
    const p = row ? row.parsed : null;
    const rawText = row ? row.rawText : '';
    const kind: RowKind = !isCor && isSel ? 'wrong' : isCor && !isSel ? 'miss' : isCor && isSel ? 'right' : 'other';
    if (isCor) corL.push(L);
    if (kind === 'right') rightL.push(L);
    else if (kind === 'miss') missL.push(L);
    else if (kind === 'wrong') wrongL.push(L);
    if (kind === 'wrong' && p && p.hook) hooks.push(p.hook);
    const why = p && p.structured ? p.why : rawText;
    const fix = p && p.structured ? usableFix(p.fix) : '';
    const lt = kind === 'wrong' ? 'bad' : kind === 'miss' ? 'miss' : kind === 'right' ? 'ok' : '';
    const back = why || fix
      ? `${why ? `<p>${esc(why)}</p>` : ''}${fix ? `<div class="exp-fix"><span>Cum era corect</span>${esc(fix)}</div>` : ''}`
      : `<p class="mut">${isCor ? 'Varianta este corectă conform sursei indicate mai jos.' : 'Fără detalii suplimentare în set pentru această variantă.'}</p>`;
    cards.push(`<button type="button" class="fisa k-${kind}" data-fisa aria-pressed="false" style="--fd:${n++}"${(kind === 'wrong' || (kind === 'miss' && !wrongL.length)) && !autoSet && (autoSet = true) ? ' data-auto' : ''} aria-label="Varianta ${L}: atinge ca să vezi de ce">
  <span class="fisa-in">
    <span class="fisa-f fisa-front"><span class="exp-lt ${lt}">${L}</span><span class="fisa-tx"><span class="fisa-tag">${FTAG[kind]}</span><span class="fisa-opt">${esc(optText)}</span></span><span class="fisa-turn">${ic('refresh', 14)}</span></span>
    <span class="fisa-f fisa-back"><span class="exp-lt ${lt}">${L}</span><span class="fisa-tx"><span class="fisa-tag">${isCor ? 'De ce e corect' : 'De ce e fals'}</span>${back}</span></span>
  </span>
</button>`);
  }

  const isPartial = rightL.length > 0 && (wrongL.length > 0 || missL.length > 0);
  const isAllOk = !wrongL.length && !missL.length && rightL.length > 0;
  const gh = hashStr('gl:' + q.id);
  const bubLines: string[] = [];
  if (isPartial && wrongL.length > 0) {
    bubLines.push(partialWrongPrefix(q.id, rightL, wrongL, missL));
    if (hooks.length) bubLines.push(hooks[0]);
    else bubLines.push(GLUME_PARTIAL[(gh >>> 3) % GLUME_PARTIAL.length]);
  } else if (isPartial && missL.length > 0) {
    bubLines.push(partialMissedHook(q.id, rightL, missL));
    if (gh % 2 === 0) bubLines.push(GLUME_PARTIAL[(gh >>> 3) % GLUME_PARTIAL.length]);
  } else if (hooks.length) {
    bubLines.push(...hooks.slice(0, 2));
  } else if (wrongL.length > 0) {
    bubLines.push(roastForMistake({ id: q.id, qText: q.text, sel, cor, isPartial: false }));
    bubLines.push(fallbackWrongHook(q.id, wrongL, corL));
  } else if (isAllOk && gh % 3 === 0) {
    bubLines.push(GLUME_BINE[(gh >>> 3) % GLUME_BINE.length]);
  }

  const { rest, src } = parsed;
  const bubCls = isAllOk ? ' is-ok' : isPartial ? ' is-part' : '';
  const sarc = bubLines.length
    ? `<div class="exp-bub${bubCls}" role="note"><span class="exp-ava">SX</span><div class="exp-bub-t">${bubLines.slice(0, 2).map((h) => `<p>${esc(h)}</p>`).join('')}</div></div>`
    : '';
  const chip = src.replace(/^([^,]+),\s*p\.?\s*/i, '$1 · p. ');
  return `${sarc}<div class="exp-sheet">
  ${grab}
  ${headHTML}
  <div class="exp-hint">${ic('refresh', 13)}Atinge o fișă ca s-o întorci</div>
  <div class="fise">${cards.join('')}</div>
  ${rest.length ? `<div class="exptxt" style="margin-top:10px">${esc(rest.join('\n'))}</div>` : ''}
  ${src ? `<div class="exp-src">${ic('book', 13)}${esc(chip)}</div>` : ''}
  ${planseLinkHTML || ''}
  ${footHTML}
</div>`;
}
