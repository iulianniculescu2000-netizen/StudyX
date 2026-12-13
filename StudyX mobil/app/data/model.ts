// @ts-nocheck
import { useFolderStore } from '@/store/folderStore';
import { useQuizStore } from '@/store/quizStore';
import { accuracyByQuiz, calcNextReview, isDueStat, isWeakStat, useStatsStore } from '@/store/statsStore';

const DAY_MS = 86400000;
const REZ_NAME = 'Rezidențiat';
const REZ_TAG = 'rezidentiat';

const norm = (s: string) => s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const uid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 12);
export const dayStr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function isFlashcardSet(q: any): boolean {
  if (q.kind === 'flashcard') return true;
  if (q.kind === 'quiz') return false;
  const tags = (q.tags ?? []).map((t: string) => t.toLowerCase());
  if (tags.some((t: string) => ['flashcard', 'deck', 'anki', 'atlas', 'foto'].includes(t))) return true;
  const qs = q.questions ?? [];
  return qs.length !== 0 && qs.filter((x: any) => x.options.length <= 1 && !x.multipleCorrect).length > qs.length * 0.7;
}

export function rezRoot(folders = useFolderStore.getState().folders) {
  return folders.find((f) => !f.parentId && norm(f.name) === norm(REZ_NAME)) ?? null;
}

function isUnder(fid: string, rootId: string, folders: any[]): boolean {
  let f = folders.find((x) => x.id === fid);
  while (f) {
    if (f.id === rootId) return true;
    f = f.parentId ? folders.find((x) => x.id === f.parentId) : undefined;
  }
  return false;
}

export function uiFolders() {
  const folders = useFolderStore.getState().folders;
  const root = rezRoot(folders);
  return folders
    .filter((f) => f.id !== root?.id)
    .map((f) => ({
      id: f.id,
      n: f.name,
      e: f.emoji || '📁',
      c: f.color,
      p: f.parentId === root?.id ? 'rez' : f.parentId ?? null,
      s: !!root && isUnder(f.id, root.id, folders) ? 'rez' : 'fac',
    }));
}

const visibleQs = (q: any) => q.questions.filter((x: any) => !x.hidden);

export function uiSets() {
  const { quizzes, sessions } = useQuizStore.getState();
  const qStats = useStatsStore.getState().questionStats;
  const folders = useFolderStore.getState().folders;
  const root = rezRoot(folders);
  const fIds = new Set(folders.map((f) => f.id));
  const accMap = accuracyByQuiz(qStats);
  const sessAt = new Map<string, number>();
  for (const s of sessions) sessAt.set(s.quizId, Math.max(sessAt.get(s.quizId) ?? 0, s.finishedAt ?? s.startedAt));
  const statAt = new Map<string, number>();
  for (const s of Object.values(qStats)) statAt.set(s.quizId, Math.max(statAt.get(s.quizId) ?? 0, s.lastSeen || 0));

  return quizzes
    .filter((q) => !q.archived)
    .map((q) => {
      const fid = q.folderId && fIds.has(q.folderId) ? q.folderId : null;
      const isRez = (!!root && !!fid && isUnder(fid, root.id, folders)) || (q.tags ?? []).some((t) => t === REZ_TAG || t.startsWith('rezidentiat-bank:'));
      return {
        id: q.id,
        f: fid === root?.id ? 'rez' : fid,
        t: q.title || 'Set fără titlu',
        n: visibleQs(q).length,
        p: (accMap.get(q.id) ?? 0) / 100,
        tried: accMap.has(q.id),
        k: isFlashcardSet(q) ? 'c' : 'q',
        rez: isRez,
        at: Math.max(q.updatedAt ?? q.createdAt ?? 0, sessAt.get(q.id) ?? 0, statAt.get(q.id) ?? 0),
        createdAt: q.createdAt ?? 0,
        pin: !!q.pinned,
      };
    });
}

const flattenQs = (qs: any[]) => qs.flatMap((q) => visibleQs(q).map((item: any) => ({ quizId: q.id, q: item, setTitle: q.title })));

export function folderDeepIds(fid: string): Set<string> {
  const folders = useFolderStore.getState().folders;
  const ids = new Set([fid]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const f of folders) {
      if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) {
        ids.add(f.id);
        changed = true;
      }
    }
  }
  return ids;
}

const shuffle = <T>(arr: T[]): T[] => {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

export function itemsFor(src: string, kind: 'q' | 'c') {
  const quizzes = useQuizStore.getState().quizzes.filter((q) => !q.archived);
  const matchKind = (q: any) => (kind === 'c') === isFlashcardSet(q);
  const qStats = useStatsStore.getState().questionStats;
  const exact = quizzes.find((q) => q.id === src);
  if (exact) return { items: flattenQs([exact]), label: exact.title };

  if (src.startsWith('folder:')) {
    const fid = src.slice(7);
    const ids = folderDeepIds(fid);
    const name = useFolderStore.getState().folders.find((f) => f.id === fid)?.name ?? 'Folder';
    return { items: flattenQs(quizzes.filter((q) => q.folderId && ids.has(q.folderId) && matchKind(q))), label: `${name} · tot folderul` };
  }
  if (src === 'fac' || src === 'rez' || src.startsWith('sim:')) {
    const setIds = new Set(uiSets().filter((s) => (src === 'fac' ? !s.rez : s.rez)).map((s) => s.id));
    let items = flattenQs(quizzes.filter((q) => setIds.has(q.id) && matchKind(q)));
    if (src.startsWith('sim:')) items = shuffle(items).slice(0, Number(src.slice(4)) || 50);
    return {
      items,
      label: src.startsWith('sim:') ? `Simulare · ${items.length} grile` : src === 'fac' ? 'Facultate · toate cardurile' : 'Rezidențiat · tot',
    };
  }
  if (src === 'errors' || src.startsWith('err:')) {
    const items = flattenQs(quizzes.filter(matchKind)).filter(({ quizId, q }) => {
      const s = qStats[`${quizId}:${q.id}`];
      return s && isWeakStat(s);
    });
    return {
      items: src.startsWith('err:') ? items.filter(({ quizId, q }) => `${quizId}:${q.id}` === src.slice(4)) : items,
      label: 'Caiet de erori',
    };
  }
  if (src === 'due') {
    const now = Date.now();
    return {
      items: flattenQs(quizzes.filter(matchKind)).filter(({ quizId, q }) => {
        const s = qStats[`${quizId}:${q.id}`];
        return s && isDueStat(s, now);
      }),
      label: kind === 'c' ? 'Sesiune zilnică' : 'Recapitulare la zi',
    };
  }
  return { items: [], label: 'Set' };
}

export const correctIdx = (q: any): number[] => q.options.map((o: any, i: number) => (o.isCorrect ? i : -1)).filter((i: number) => i >= 0);
export const isMulti = (q: any): boolean => !!q.multipleCorrect || correctIdx(q).length > 1;
export const cardBack = (q: any): string => q.options.find((o: any) => o.isCorrect)?.text || q.options[0]?.text || q.explanation || '';

export function recordQuizAnswer(item: any, ok: boolean) {
  useStatsStore.getState().recordAnswer(item.quizId, item.q.id, ok);
}

export function recordCard(item: any, rate: 'hard' | 'good' | 'easy') {
  const key = `${item.quizId}:${item.q.id}`;
  const prev = useStatsStore.getState().questionStats[key];
  useStatsStore.getState().recordAnswer(item.quizId, item.q.id, rate !== 'hard', rate === 'easy' ? 'confident' : undefined, { flashcard: true });
  return { key, prev };
}

export function undoCard(tok: { key: string; prev: any }) {
  useStatsStore.setState((s) => {
    const next = { ...s.questionStats };
    if (tok.prev) next[tok.key] = tok.prev;
    else delete next[tok.key];
    return { questionStats: next };
  });
}

export function cardIntervals(item: any) {
  const stat = useStatsStore.getState().questionStats[`${item.quizId}:${item.q.id}`] ?? {
    questionId: item.q.id, quizId: item.quizId, timesCorrect: 0, timesWrong: 0, lastSeen: 0, nextReview: 0, interval: 0, eFactor: 2.5, consecutiveCorrect: 0,
  };
  const fmt = (ts: number) => {
    const mins = Math.round((ts - Date.now()) / 60000);
    if (mins < 60) return `în ${Math.max(1, mins)} min`;
    const days = Math.round(mins / 1440);
    return days <= 1 ? 'mâine' : `în ${days} zile`;
  };
  return {
    hard: fmt(calcNextReview(stat, false, undefined, { flashcard: true }).nextReview),
    good: fmt(calcNextReview(stat, true, undefined, { flashcard: true }).nextReview),
    easy: fmt(calcNextReview(stat, true, 'confident', { flashcard: true }).nextReview),
  };
}

export function finishQuiz(items: any[], answers: number[][], results: boolean[], startedAt: number, penalty = false) {
  const byQuiz = new Map<string, { answers: Record<string, string[]>; score: number; total: number }>();
  items.forEach((it, idx) => {
    if (results[idx] === undefined) return;
    const entry = byQuiz.get(it.quizId) ?? { answers: {}, score: 0, total: 0 };
    entry.answers[it.q.id] = (answers[idx] ?? []).map((oi) => it.q.options[oi]?.id).filter(Boolean);
    entry.total += 1;
    if (results[idx]) entry.score += 1;
    byQuiz.set(it.quizId, entry);
  });
  const now = Date.now();
  for (const [quizId, entry] of byQuiz) {
    const sub = items.filter((it, idx) => it.quizId === quizId && results[idx] !== undefined);
    const extra: any = {};
    if (penalty) {
      const ev = evaluate(sub, sub.map((it) => answers[items.indexOf(it)]));
      extra.penalizedScore = ev.net;
      if (ev.partialAnswerIds.length) extra.partialAnswers = ev.partialAnswerIds;
    }
    useQuizStore.getState().addSession({
      id: uid(), quizId, answers: entry.answers, startedAt, finishedAt: now, score: entry.score, total: entry.total, mode: penalty ? 'exam' : 'study', ...extra,
    });
  }
  studied(startedAt);
}

export function studied(startedAt: number) {
  useStatsStore.getState().recordStudySession(Math.max(1, Math.round((Date.now() - startedAt) / 1000)));
}

export function createFolder(name: string, emoji: string, color: any, parent: string | null, scope?: string) {
  const fs = useFolderStore.getState();
  let pid = parent;
  if (scope === 'rez' && (!parent || parent === 'rez')) {
    pid = (rezRoot() ?? { id: fs.addFolder(REZ_NAME, '🩺', 'blue', null) }).id;
  }
  return useFolderStore.getState().addFolder(name.trim(), emoji, color, pid || null);
}

function buildDraftQuestions(kind: 'q' | 'c', drafts: any[]) {
  return drafts.map((d) => {
    const orig = d.orig;
    if (kind === 'c') {
      const opt = orig?.options.find((o: any) => o.isCorrect) ?? orig?.options[0];
      return { ...orig ?? {}, id: orig?.id ?? uid(), text: d.text.trim(), options: [{ id: opt?.id ?? uid(), text: d.back.trim(), isCorrect: true }] };
    }
    const opts = d.opts.map((t: string, i: number) => ({ id: orig?.options[i]?.id ?? uid(), text: t.trim(), isCorrect: !!d.ok[i] })).filter((o: any) => o.text);
    const out: any = { ...orig ?? {}, id: orig?.id ?? uid(), text: d.text.trim(), options: opts, multipleCorrect: opts.filter((o: any) => o.isCorrect).length > 1 };
    if (d.expl.trim()) out.explanation = d.expl.trim();
    else delete out.explanation;
    return out;
  });
}

const ensureRezRootId = () => useFolderStore.getState().addFolder(REZ_NAME, '🩺', 'blue', null);
const resolveFolderId = (f: string | null) => (f === 'rez' ? (rezRoot() ?? { id: ensureRezRootId() }).id : f || null);
const isFolderInRez = (fid: string | null) => !!fid && !!rezRoot() && isUnder(fid, rezRoot()!.id, useFolderStore.getState().folders);
const syncRezTag = (tags: string[] | undefined, inRez: boolean) => {
  const base = (tags ?? []).filter((t) => t !== REZ_TAG);
  const next = inRez ? [...base, REZ_TAG] : base;
  return next.length ? next : undefined;
};

export function createSet(kind: 'q' | 'c', title: string, folder: string | null, drafts: any[]) {
  const fid = resolveFolderId(folder);
  const f = useFolderStore.getState().folders.find((x) => x.id === fid);
  const quiz: any = {
    id: uid(),
    title: title.trim() || (kind === 'c' ? 'Carduri noi' : 'Grile noi'),
    description: '',
    emoji: kind === 'c' ? '🃏' : '📝',
    category: f?.name ?? 'General',
    kind: kind === 'c' ? 'flashcard' : 'quiz',
    folderId: fid ?? null,
    questions: buildDraftQuestions(kind, drafts),
    createdAt: Date.now(),
    color: f?.color ?? 'blue',
    ...(isFolderInRez(fid) ? { tags: [REZ_TAG] } : {}),
  };
  useQuizStore.getState().addQuiz(quiz);
  return quiz.id;
}

export function setInfo(id: string) {
  const q = useQuizStore.getState().quizzes.find((x) => x.id === id);
  if (!q) return null;
  const u = uiSets().find((x) => x.id === id);
  return { id, title: q.title, kind: isFlashcardSet(q) ? 'c' : 'q', folder: u?.f ?? null, rez: !!u?.rez, n: visibleQs(q).length };
}

export function setDrafts(id: string) {
  const q = useQuizStore.getState().quizzes.find((x) => x.id === id);
  if (!q) return [];
  const isCard = isFlashcardSet(q);
  return q.questions.map((item) => {
    const opts = item.options.map((o) => o.text);
    while (opts.length < 5) opts.push('');
    const ok = item.options.map((o) => o.isCorrect);
    while (ok.length < opts.length) ok.push(false);
    return { text: item.text, opts, ok, expl: item.explanation ?? '', back: isCard ? cardBack(item) : '', orig: item };
  });
}

export function updateSet(id: string, patch: { title?: string; folder?: string | null; drafts?: any[] }) {
  const q = useQuizStore.getState().quizzes.find((x) => x.id === id);
  if (!q) return;
  const upd: any = {};
  if (patch.title !== undefined) upd.title = patch.title.trim() || q.title;
  if (patch.folder !== undefined) {
    const fid = resolveFolderId(patch.folder);
    upd.folderId = fid;
    upd.tags = syncRezTag(q.tags, isFolderInRez(fid));
  }
  if (patch.drafts) upd.questions = buildDraftQuestions(isFlashcardSet(q) ? 'c' : 'q', patch.drafts);
  useQuizStore.getState().updateQuiz(id, upd);
}

const snapAll = () => ({ quizzes: useQuizStore.getState().quizzes, folders: useFolderStore.getState().folders });
export function restore(snap: any) {
  useFolderStore.setState({ folders: snap.folders });
  useQuizStore.setState({ quizzes: snap.quizzes });
}

export function deleteSet(id: string) {
  const snap = snapAll();
  useQuizStore.setState((s) => ({ quizzes: s.quizzes.filter((q) => q.id !== id) }));
  return snap;
}

const cleanName = (s: string) => norm(s).replace(/\s+/g, ' ').trim();
const parentKey = (p: string | null) => (p === 'rez' ? rezRoot()?.id ?? '__rez-inca-nu__' : p || null);

export function folderNameTaken(name: string, parent: string | null, excludeId?: string) {
  const cn = cleanName(name);
  if (!cn) return false;
  const pk = parentKey(parent);
  return useFolderStore.getState().folders.some((f) => f.id !== excludeId && (f.parentId ?? null) === pk && cleanName(f.name) === cn);
}

export function folderInfo(id: string) {
  const f = uiFolders().find((x) => x.id === id);
  if (!f) return null;
  const ids = folderDeepIds(id);
  const sets = useQuizStore.getState().quizzes.filter((q) => q.folderId && ids.has(q.folderId)).length;
  return { ...f, subfolders: ids.size - 1, sets };
}

export function updateFolderMeta(id: string, meta: { name: string; emoji: string; color: any; parent: string | null }) {
  const name = meta.name.trim();
  if (!name) return 'Scrie un nume pentru folder';
  if (meta.parent && meta.parent !== 'rez' && folderDeepIds(id).has(meta.parent)) return 'Un folder nu poate fi mutat în el însuși';
  if (folderNameTaken(name, meta.parent, id)) return 'Există deja un folder cu acest nume acolo';
  const pid = meta.parent === 'rez' ? resolveFolderId('rez') : meta.parent || null;
  useFolderStore.getState().updateFolder(id, { name, emoji: meta.emoji, color: meta.color, parentId: pid });
  const ids = folderDeepIds(id);
  const inRez = isFolderInRez(id);
  useQuizStore.setState((s) => ({
    quizzes: s.quizzes.map((q) => (q.folderId && ids.has(q.folderId) && (q.tags ?? []).includes(REZ_TAG) !== inRez ? { ...q, tags: syncRezTag(q.tags, inRez) } : q)),
  }));
  return '';
}

export function deleteFolderDeep(id: string) {
  const snap = snapAll();
  const ids = folderDeepIds(id);
  useQuizStore.setState((s) => ({ quizzes: s.quizzes.filter((q) => !(q.folderId && ids.has(q.folderId))) }));
  useFolderStore.setState((s) => ({ folders: s.folders.filter((f) => !ids.has(f.id)) }));
  return snap;
}

export function overview() {
  const st = useStatsStore.getState();
  const quizzes = useQuizStore.getState().quizzes.filter((q) => !q.archived);
  const cardSetIds = new Set(quizzes.filter(isFlashcardSet).map((q) => q.id));
  const validKeys = new Set<string>();
  const qText = new Map<string, { text: string; set: string }>();
  for (const qz of quizzes) {
    for (const q of qz.questions) {
      const k = `${qz.id}:${q.id}`;
      validKeys.add(k);
      qText.set(k, { text: q.text, set: qz.title });
    }
  }
  const now = Date.now();
  const today = dayStr();
  const startToday = new Date();
  startToday.setHours(0, 0, 0, 0);
  let dueCards = 0, dueQuiz = 0, doneToday = 0, quizAnswers = 0, cardReviews = 0, okTotal = 0, ansTotal = 0;
  const weak: any[] = [];
  const byDay = new Map<string, number>();

  for (const [k, s] of Object.entries(st.questionStats)) {
    if (!validKeys.has(k) || s.retired) continue;
    const total = s.timesCorrect + s.timesWrong;
    if (cardSetIds.has(s.quizId)) cardReviews += total;
    else { quizAnswers += total; okTotal += s.timesCorrect; ansTotal += total; }
    if (isDueStat(s, now)) { if (cardSetIds.has(s.quizId)) dueCards++; else dueQuiz++; }
    if (s.lastSeen >= startToday.getTime()) doneToday++;
    if (s.lastSeen) {
      const d = dayStr(new Date(s.lastSeen));
      byDay.set(d, (byDay.get(d) ?? 0) + 1);
    }
    if (isWeakStat(s)) {
      const info = qText.get(k)!;
      weak.push({ key: k, text: info.text, set: info.set, wrong: s.timesWrong, type: s.errorType });
    }
  }
  weak.sort((a, b) => b.wrong - a.wrong);

  const mon = new Date(startToday);
  mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(mon);
    d.setDate(d.getDate() + i);
    const ds = dayStr(d);
    return { d: 'LMMJVSD'[i], v: byDay.get(ds) ?? 0, today: ds === today, future: d.getTime() > now };
  });
  const weekTotal = week.reduce((a, b) => a + b.v, 0);
  const pastDays = week.filter((x) => !x.future).length || 1;
  const weekSess = useQuizStore.getState().sessions
    .filter((s) => (s.finishedAt ?? s.startedAt) >= now - 7 * DAY_MS && s.total > 0)
    .reduce((a, s) => ({ c: a.c + s.score, t: a.t + s.total }), { c: 0, t: 0 });
  const yesterday = dayStr(new Date(now - DAY_MS));
  const perfect = useQuizStore.getState().sessions.some((s) => s.total >= 20 && s.score === s.total);
  const streak = st.streak.currentStreak && (st.streak.lastStudyDate === today || st.streak.lastStudyDate === yesterday) ? st.streak.currentStreak : 0;

  return {
    dueCards, dueQuiz, doneToday, quizAnswers, cardReviews,
    accuracy: ansTotal ? Math.round((okTotal / ansTotal) * 100) : null,
    weekAccuracy: weekSess.t ? Math.round((weekSess.c / weekSess.t) * 100) : null,
    weekAnswered: weekSess.t,
    week, weekTotal,
    weekAvg: Math.round(weekTotal / pastDays),
    yesterday: byDay.get(yesterday) ?? 0,
    weak, streak, longest: st.streak.longestStreak,
    studyDates: new Set(st.streak.studyDates),
    hours: st.totalStudyTime / 3600,
    perfect, sets: quizzes.length,
  };
}

export function accuracyByTopFolder() {
  const folders = uiFolders();
  const sets = uiSets().filter((s) => s.k === 'q' && s.tried);
  const topOf = (fid: string | null) => {
    let f = folders.find((x) => x.id === fid);
    while (f && f.p && f.p !== 'rez') f = folders.find((x) => x.id === f!.p);
    return f ?? null;
  };
  const agg = new Map<string, { n: string; sum: number; c: number }>();
  for (const s of sets) {
    const top = topOf(s.f);
    const name = top ? top.n : s.f === 'rez' ? REZ_NAME : 'Fără folder';
    const cur = agg.get(name) ?? { n: name, sum: 0, c: 0 };
    cur.sum += s.p;
    cur.c += 1;
    agg.set(name, cur);
  }
  return [...agg.values()].map((x) => ({ n: x.n, p: x.sum / x.c })).sort((a, b) => b.p - a.p).slice(0, 6);
}

export function duplicateCount() {
  const counts = new Map<string, number>();
  for (const qz of useQuizStore.getState().quizzes) {
    if (qz.archived) continue;
    for (const q of visibleQs(qz)) {
      const k = norm(q.text).replace(/\s+/g, ' ');
      if (k.length > 12) counts.set(k, (counts.get(k) ?? 0) + 1);
    }
  }
  let dups = 0;
  for (const c of counts.values()) if (c > 1) dups += c - 1;
  return dups;
}

export function prepareItems(items: any[], shuffleQ: boolean) {
  const qMap = new Map(useQuizStore.getState().quizzes.map((q) => [q.id, q]));
  const mapped = items.map((it) => (qMap.get(it.quizId)?.shuffleAnswers ? { ...it, q: { ...it.q, options: shuffle(it.q.options) } } : it));
  return shuffleQ ? shuffle(mapped) : mapped;
}

export const setWantsShuffle = (id: string) => !!useQuizStore.getState().quizzes.find((q) => q.id === id)?.shuffleQuestions;
export const isPenaltySet = (id: string) => !!useQuizStore.getState().quizzes.find((q) => q.id === id)?.penaltyMode;

export function judgeQuestion(q: any, sel: number[]) {
  const cor = correctIdx(q);
  if (!sel.length) return 'wrong';
  if (sel.length === cor.length && cor.every((i) => sel.includes(i))) return 'correct';
  if (sel.some((i) => !cor.includes(i))) return 'wrong';
  return 'partial';
}

export function evaluate(items: any[], answers: number[][]) {
  let net = 0;
  let score = 0;
  const partialAnswerIds: string[] = [];
  items.forEach((it, idx) => {
    const sel = answers[idx];
    if (!sel || !sel.length) return;
    const cor = correctIdx(it.q);
    const v = judgeQuestion(it.q, sel);
    if (v === 'correct') { score += 1; net += 1; }
    else {
      if (v === 'partial') partialAnswerIds.push(it.q.id);
      const wrongCount = sel.filter((i) => !cor.includes(i)).length;
      net -= wrongCount * 0.25;
    }
  });
  return { net: Math.max(0, Math.round(net * 100) / 100), score, partialAnswerIds, max: items.length };
}

function scoreOfficial(q: any, sel: number[] | undefined) {
  const len = q.options.length;
  const cor = correctIdx(q);
  const multi = isMulti(q);
  if (!multi) return { pts: sel && sel.length === 1 && cor.length === 1 && sel[0] === cor[0] ? 4 : 0, max: 4, multi };
  const max = len || 5;
  if (!sel || sel.length < 2 || sel.length > max - 1) return { pts: 0, max, multi };
  let pts = 0;
  for (let i = 0; i < len; i++) if (cor.includes(i) === sel.includes(i)) pts++;
  return { pts, max, multi };
}

export function officialScore(items: any[], answers: number[][]) {
  let pts = 0, max = 0, cs = 0, cm = 0;
  const per = items.map((it, idx) => {
    const s = scoreOfficial(it.q, answers[idx]);
    pts += s.pts; max += s.max;
    if (s.multi) cm++; else cs++;
    return s;
  });
  const grade = max ? Math.round(((10 * pts) / max) * 100) / 100 : 0;
  return { pts, max, cs, cm, grade, per };
}

export const setErrorType = (it: any, type: any) => useStatsStore.getState().setErrorType(`${it.quizId}:${it.q.id}`, type);
export const errorTypeOf = (it: any) => useStatsStore.getState().questionStats[`${it.quizId}:${it.q.id}`]?.errorType;
export const togglePin = (id: string) => useQuizStore.getState().togglePin(id);
export const toggleArchive = (id: string) => useQuizStore.getState().toggleArchive(id);
export const duplicateSet = (id: string) => useQuizStore.getState().duplicateQuiz(id);
export function setFlags(id: string) {
  const q = useQuizStore.getState().quizzes.find((x) => x.id === id);
  return { pinned: !!q?.pinned, archived: !!q?.archived, shuffleQuestions: !!q?.shuffleQuestions, shuffleAnswers: !!q?.shuffleAnswers };
}
export const setOption = (id: string, key: string, val: boolean) => useQuizStore.getState().updateQuiz(id, { [key]: val });

export function archivedSets() {
  const accMap = accuracyByQuiz(useStatsStore.getState().questionStats);
  return useQuizStore.getState().quizzes
    .filter((q) => q.archived)
    .map((q) => ({ id: q.id, f: q.folderId ?? null, t: q.title, n: visibleQs(q).length, p: (accMap.get(q.id) ?? 0) / 100, tried: accMap.has(q.id), k: isFlashcardSet(q) ? 'c' : 'q', rez: false, at: q.updatedAt ?? q.createdAt }));
}

export function renameProfile(id: string, name: string) {
  const n = name.trim();
  if (n) useUserStore.setState((s) => ({ profiles: s.profiles.map((p) => (p.id === id ? { ...p, username: n } : p)), username: s.activeProfileId === id ? n : s.username }));
}
export const deleteProfile = (id: string) => useUserStore.getState().removeProfile(id);

export function folderProgressIndex() {
  const qStats = useStatsStore.getState().questionStats;
  const map = new Map<string, { total: number; tried: number; ok: number; ans: number }>();
  for (const qz of useQuizStore.getState().quizzes) {
    if (qz.archived || !qz.folderId || isFlashcardSet(qz)) continue;
    const cur = map.get(qz.folderId) ?? { total: 0, tried: 0, ok: 0, ans: 0 };
    for (const q of visibleQs(qz)) {
      cur.total++;
      const s = qStats[`${qz.id}:${q.id}`];
      if (!s || s.retired) continue;
      const ans = s.timesCorrect + s.timesWrong;
      if (ans > 0) { cur.tried++; cur.ok += s.timesCorrect; cur.ans += ans; }
    }
    map.set(qz.folderId, cur);
  }
  return map;
}

export function rezUntried() {
  const qStats = useStatsStore.getState().questionStats;
  const rezIds = new Set(uiSets().filter((s) => s.rez && s.k === 'q').map((s) => s.id));
  let total = 0, untried = 0;
  for (const qz of useQuizStore.getState().quizzes) {
    if (!rezIds.has(qz.id)) continue;
    for (const q of visibleQs(qz)) {
      total++;
      const s = qStats[`${qz.id}:${q.id}`];
      if (!s || s.retired || s.timesCorrect + s.timesWrong === 0) untried++;
    }
  }
  return { total, untried };
}

const dedupKey = (t: string) => norm(t).replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 160);
function poolForFolders(folders?: string[] | null) {
  const quizzes = useQuizStore.getState().quizzes.filter((q) => !q.archived && !isFlashcardSet(q));
  let match: (q: any) => boolean;
  if (folders && folders.length) {
    const ids = new Set<string>();
    folders.forEach((f) => folderDeepIds(f).forEach((id) => ids.add(id)));
    match = (q) => !!q.folderId && ids.has(q.folderId);
  } else {
    const rezIds = new Set(uiSets().filter((s) => s.rez && s.k === 'q').map((s) => s.id));
    match = (q) => rezIds.has(q.id);
  }
  const seen = new Set<string>();
  const out: any[] = [];
  for (const qz of quizzes.filter(match)) {
    for (const q of visibleQs(qz)) {
      const k = dedupKey(q.text);
      if (k && !seen.has(k)) { seen.add(k); out.push({ quizId: qz.id, q, setTitle: qz.title }); }
    }
  }
  return out;
}

function mixCsCm(items: any[], limit: number) {
  const cs = items.filter((it) => !isMulti(it.q));
  const cm = items.filter((it) => isMulti(it.q));
  const cap = Math.min(limit, items.length);
  let nCs = Math.min(Math.round(cap * 0.25), cs.length);
  const nCm = Math.min(cap - nCs, cm.length);
  nCs = Math.min(cap - nCm, cs.length);
  return [...cs.slice(0, nCs), ...cm.slice(0, nCm)];
}

export function comboItems(opts: { folders?: string[] | null; type?: 'mix' | 'cs' | 'cm'; filter?: 'all' | 'new' | 'wrong' | 'weak'; n?: number }) {
  let pool = poolForFolders(opts.folders);
  if (opts.type === 'cs') pool = pool.filter((it) => !isMulti(it.q));
  if (opts.type === 'cm') pool = pool.filter((it) => isMulti(it.q));
  const statOf = (it: any) => useStatsStore.getState().questionStats[`${it.quizId}:${it.q.id}`];
  if (opts.filter === 'new') pool = pool.filter((it) => { const s = statOf(it); return !s || s.retired || s.timesCorrect + s.timesWrong === 0; });
  if (opts.filter === 'wrong') pool = pool.filter((it) => { const s = statOf(it); return !!s && !s.retired && (isWeakStat(s) || s.timesWrong > 0); });
  let items: any[];
  if (opts.filter === 'weak') {
    const ranked = pool.map((it) => ({ it, s: statOf(it) })).filter((x) => x.s && !x.s.retired && x.s.timesCorrect + x.s.timesWrong > 0);
    ranked.sort((a, b) => a.s.timesCorrect / (a.s.timesCorrect + a.s.timesWrong) - b.s.timesCorrect / (b.s.timesCorrect + b.s.timesWrong) || b.s.timesWrong - a.s.timesWrong);
    const sorted = ranked.map((x) => x.it);
    items = opts.n ? sorted.slice(0, opts.n) : sorted;
    if (opts.type === 'mix' && opts.n) items = shuffle(mixCsCm(sorted, opts.n));
  } else {
    const shuf = shuffle(pool);
    items = opts.n ? (opts.type === 'mix' ? shuffle(mixCsCm(shuf, opts.n)) : shuf.slice(0, opts.n)) : shuf;
  }
  return { items, count: pool.length };
}

export function buildExam(n: number, folders: string[] | null = null) {
  const pool = shuffle(poolForFolders(folders));
  const items = shuffle(mixCsCm(pool, n));
  return { items, minutes: Math.round(items.length * 1.2), available: pool.length };
}
export const simItems = buildExam;

export const simAvailable = (folders: string[] | null = null) => poolForFolders(folders).length;

export function submitExam(items: any[], answers: number[][]) {
  const res: boolean[] = [];
  const part: boolean[] = [];
  items.forEach((it, idx) => {
    const sel = answers[idx];
    if (!sel || !sel.length) return;
    const v = judgeQuestion(it.q, sel);
    res[idx] = v === 'correct';
    part[idx] = v === 'partial';
    recordQuizAnswer(it, v === 'correct');
  });
  return { res, part };
}

export function weakKeysRanked(): string[] {
  const qStats = useStatsStore.getState().questionStats;
  const quizzes = useQuizStore.getState().quizzes.filter((q) => !q.archived && !isFlashcardSet(q));
  const valid = new Set<string>();
  for (const qz of quizzes) for (const q of visibleQs(qz)) valid.add(`${qz.id}:${q.id}`);
  const now = Date.now();
  const entries = Object.entries(qStats).filter(([k, s]) => valid.has(k) && !s.retired && isWeakStat(s));
  const recent = (s: any) => now - (s.lastSeen || 0) < 2 * DAY_MS;
  entries.sort(([, a], [, b]) => Number(recent(b)) - Number(recent(a)) || (recent(a) ? (b.lastSeen || 0) - (a.lastSeen || 0) : (a.nextReview || 0) - (b.nextReview || 0)));
  return entries.map(([k]) => k);
}

export function itemsByKeys(keys: string[]) {
  const byId = new Map(useQuizStore.getState().quizzes.map((q) => [q.id, q]));
  const out: any[] = [];
  for (const k of keys) {
    const i = k.indexOf(':');
    const qz = byId.get(k.slice(0, i));
    const q = qz?.questions.find((x) => x.id === k.slice(i + 1));
    if (qz && q && !q.hidden) out.push({ quizId: qz.id, q, setTitle: qz.title });
  }
  return out;
}

export function isStillWeak(key: string): boolean {
  const s = useStatsStore.getState().questionStats[key];
  return !!s && !s.retired && isWeakStat(s);
}

export function lastChoice(quizId: string, q: any): number[] {
  const sessions = useQuizStore.getState().sessions;
  for (let i = sessions.length - 1; i >= 0; i--) {
    const s = sessions[i];
    if (s.quizId !== quizId || !s.answers) continue;
    const ans = s.answers[q.id];
    if (ans && ans.length) return ans.map((id) => q.options.findIndex((o: any) => o.id === id)).filter((idx: number) => idx >= 0);
  }
  return [];
}

export const statFor = (key: string) => useStatsStore.getState().questionStats[key];

export function folderCardIndex() {
  const qStats = useStatsStore.getState().questionStats;
  const now = Date.now();
  const map = new Map<string, { total: number; seen: number; due: number }>();
  for (const qz of useQuizStore.getState().quizzes) {
    if (qz.archived || !qz.folderId || !isFlashcardSet(qz)) continue;
    const cur = map.get(qz.folderId) ?? { total: 0, seen: 0, due: 0 };
    for (const q of visibleQs(qz)) {
      cur.total++;
      const s = qStats[`${qz.id}:${q.id}`];
      if (s && !s.retired && s.timesCorrect + s.timesWrong !== 0) {
        cur.seen++;
        if (isDueStat(s, now)) cur.due++;
      }
    }
    map.set(qz.folderId, cur);
  }
  return map;
}
