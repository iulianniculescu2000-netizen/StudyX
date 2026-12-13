// @ts-nocheck
import { useFolderStore } from '@/store/folderStore';
import { useNotesStore } from '@/store/notesStore';
import { useOrganizareStore } from '@/store/organizareStore';
import { useQuizStore } from '@/store/quizStore';
import { useStatsStore } from '@/store/statsStore';
import { useUserStore } from '@/store/userStore';
import { askPersistent, idbDel, idbGet, idbKeys, idbSet } from './idb';
import { fileDel, fileGet, fileKeys, fileSet } from './files';
import { loadRecent, purgeRecent } from './recent';

const SECTIONS = ['quizzes', 'folders', 'stats', 'notes'] as const;
type Section = (typeof SECTIONS)[number];

const keyOf = (profileId: string, sec: string) => `studyx-p-${profileId}-${sec}`;
const CORRUPT_PREFIX = '__corrupt-';

const EMPTY_STATS = {
  questionStats: {},
  streak: { currentStreak: 0, longestStreak: 0, lastStudyDate: '', studyDates: [] },
  totalStudyTime: 0,
};

const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const validQuizzes = (v: unknown) => isObj(v) && Array.isArray(v.quizzes) && Array.isArray(v.sessions);
const validFolders = (v: unknown) => isObj(v) && Array.isArray(v.folders);
const validStats = (v: unknown) => {
  if (!isObj(v)) return false;
  const s = v.streak;
  return !!s && typeof v.questionStats === 'object' && typeof v.totalStudyTime === 'number'
    && typeof s.currentStreak === 'number' && typeof s.longestStreak === 'number'
    && typeof s.lastStudyDate === 'string' && Array.isArray(s.studyDates);
};
const validNotes = (v: unknown) => isObj(v) && isObj(v.notes);
const validAi = (v: unknown) => isObj(v) && Array.isArray(v.knowledgeSources) && Array.isArray(v.libraryFolders);

const VALIDATORS: Record<Section, (v: unknown) => boolean> = {
  quizzes: validQuizzes,
  folders: validFolders,
  stats: validStats,
  notes: validNotes,
};

const issueListeners = new Set<(msg: string) => void>();
export function onStorageIssue(fn: (msg: string) => void) {
  issueListeners.add(fn);
  return () => issueListeners.delete(fn);
}
const notifyIssue = (msg: string) => issueListeners.forEach((fn) => fn(msg));

async function backupCorrupt(k: string, raw: string) {
  try {
    await idbSet(`${k}${CORRUPT_PREFIX}${Date.now()}`, raw);
    notifyIssue('O parte din date nu a putut fi citită. Am păstrat o copie de siguranță și am pornit de la zero pentru ea.');
    return true;
  } catch {
    return false;
  }
}

const rawCache = new Map<string, string>();

async function readSection(profileId: string, sec: string, validate: (v: unknown) => boolean) {
  const k = keyOf(profileId, sec);
  let idbErr: unknown = null;
  let raw: string | null | undefined = null;
  try { raw = (await idbGet(k)) ?? null; } catch (e) { idbErr = e; }

  let fromLs = false;
  let fromFile = false;
  if (raw == null) {
    raw = await fileGet(k);
    fromFile = raw != null;
  }
  if (raw == null && idbErr) throw idbErr;
  if (raw == null) {
    raw = localStorage.getItem(k);
    fromLs = raw != null;
  }
  if (!raw) return null;

  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { parsed = undefined; }
  if (parsed !== undefined && validate(parsed)) {
    rawCache.set(sec, raw);
    if (fromFile && !idbErr) {
      try { await idbSet(k, raw); } catch { /* ignore */ }
    }
    if (fromLs) {
      await idbSet(k, raw);
      localStorage.removeItem(k);
    }
    return parsed as any;
  }
  if (!(await backupCorrupt(k, raw))) {
    throw new Error(`Nu am putut citi „${sec}” și nici nu am putut face o copie.`);
  }
  if (fromLs) localStorage.removeItem(k);
  return null;
}

let activeId: string | null = null;
const broken = new Set<string>();
const lastSaved = new Map<string, string>();
let aiData: { knowledgeSources: any[]; libraryFolders: any[] } = { knowledgeSources: [], libraryFolders: [] };

function snapshotOf(sec: Section) {
  switch (sec) {
    case 'quizzes': return useQuizStore.getState()._snapshot();
    case 'folders': return useFolderStore.getState()._snapshot();
    case 'stats': return useStatsStore.getState()._snapshot();
    case 'notes': return useNotesStore.getState()._snapshot();
  }
}

let writeQueue = Promise.resolve();
const afterLoadHooks: Array<(id: string) => Promise<number>> = [];
const afterPurgeHooks: Array<(id: string) => Promise<void>> = [];

export function onProfileLoaded(fn: (id: string) => Promise<number>) { afterLoadHooks.push(fn); }
export function onProfilePurged(fn: (id: string) => Promise<void>) { afterPurgeHooks.push(fn); }

export async function flushBanks() {
  for (const sec of ['quizzes', 'folders'] as const) {
    await writeSection(sec);
    if (!lastSaved.has(sec)) throw new Error(`salvare eșuată: ${sec}`);
  }
}

async function loadProfile(profileId: string) {
  await writeQueue;
  activeId = null;
  broken.clear();
  lastSaved.clear();
  rawCache.clear();

  const loaded: Record<string, any> = {};
  for (const sec of SECTIONS) {
    try {
      loaded[sec] = await readSection(profileId, sec, VALIDATORS[sec]);
    } catch (err) {
      console.error('[StudyX mobil] citire eșuată', sec, err);
      broken.add(sec);
      loaded[sec] = null;
    }
  }
  try {
    const ai = await readSection(profileId, 'ai', validAi);
    aiData = validAi(ai) ? { knowledgeSources: ai.knowledgeSources, libraryFolders: ai.libraryFolders } : { knowledgeSources: [], libraryFolders: [] };
  } catch {
    aiData = { knowledgeSources: [], libraryFolders: [] };
  }

  useQuizStore.getState()._hydrate(loaded.quizzes ?? { quizzes: [], sessions: [] });
  useFolderStore.getState()._hydrate(loaded.folders ?? { folders: [] });
  useStatsStore.getState()._hydrate(loaded.stats ?? EMPTY_STATS);
  useNotesStore.getState()._hydrate(loaded.notes ?? { notes: {} });

  for (const sec of SECTIONS) {
    lastSaved.set(sec, rawCache.get(sec) ?? JSON.stringify(snapshotOf(sec)));
  }

  await loadRecent(profileId);
  activeId = profileId;

  fileKeys().then(async (keys) => {
    for (const sec of [...SECTIONS, 'ai']) {
      const k = keyOf(profileId, sec);
      if (keys.includes(k) || activeId !== profileId) continue;
      const raw = rawCache.get(sec);
      if (raw) await fileSet(k, raw).catch(() => {});
    }
  });

  if (broken.size) {
    notifyIssue('Nu am putut citi datele profilului. Nu salvez peste ele ca să nu le pierzi.');
  } else {
    for (const fn of afterLoadHooks) {
      try { await fn(profileId); } catch (err) { console.error('[StudyX mobil] pas după încărcare', err); }
    }
  }
}

function writeSection(sec: Section, force = false) {
  const id = activeId;
  if (!id || broken.has(sec)) return writeQueue;
  const raw = JSON.stringify(snapshotOf(sec));
  if (!force && lastSaved.get(sec) === raw) return writeQueue;
  lastSaved.set(sec, raw);
  writeQueue = writeQueue.then(async () => {
    const [rIdb, rFile] = await Promise.allSettled([idbSet(keyOf(id, sec), raw), fileSet(keyOf(id, sec), raw)]);
    if (rIdb.status === 'rejected' && rFile.status === 'rejected') throw rIdb.reason;
    if (rIdb.status === 'rejected') console.warn('[StudyX mobil] IndexedDB a refuzat scrierea; datele sunt în fișier', sec, rIdb.reason);
  }).catch((err) => {
    console.error('[StudyX mobil] salvare eșuată', sec, err);
    lastSaved.delete(sec);
    const msg = /quota/i.test(String(err?.name) + String(err?.message))
      ? 'Telefonul nu mai are spațiu. Modificările NU au fost salvate; eliberează spațiu și fă un backup.'
      : 'Salvarea a eșuat. Modificările sunt doar în memorie.';
    notifyIssue(msg);
  });
  return writeQueue;
}

function flushAll() {
  SECTIONS.forEach((sec) => { void writeSection(sec); });
  return writeQueue;
}

let dirtyTimer: ReturnType<typeof setTimeout> | undefined;
const dirtySecs = new Set<Section>();
function markDirty(sec: Section) {
  if (!activeId) return;
  dirtySecs.add(sec);
  clearTimeout(dirtyTimer);
  dirtyTimer = setTimeout(() => {
    dirtySecs.forEach((s) => { void writeSection(s); });
    dirtySecs.clear();
  }, 350);
}

const subListeners = new Set<() => void>();
let subQueued = false;
function emitChange() {
  if (subQueued) return;
  subQueued = true;
  queueMicrotask(() => {
    subQueued = false;
    subListeners.forEach((fn) => fn());
  });
}

export function subscribe(fn: () => void) {
  subListeners.add(fn);
  return () => subListeners.delete(fn);
}

let started = false;
export async function startData() {
  if (started) return;
  started = true;
  askPersistent();
  const id = useUserStore.getState().activeProfileId;
  if (id && useUserStore.getState().profiles.some((p) => p.id === id)) {
    await loadProfile(id);
  }
  useQuizStore.subscribe(() => { markDirty('quizzes'); emitChange(); });
  useFolderStore.subscribe(() => { markDirty('folders'); emitChange(); });
  useStatsStore.subscribe(() => { markDirty('stats'); emitChange(); });
  useNotesStore.subscribe(() => { markDirty('notes'); emitChange(); });
  useUserStore.subscribe(emitChange);
  useOrganizareStore.subscribe(emitChange);

  const flush = () => {
    clearTimeout(dirtyTimer);
    dirtySecs.clear();
    void flushAll();
  };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
  });
}

export function activeProfile() {
  const { profiles, activeProfileId } = useUserStore.getState();
  return profiles.find((p) => p.id === activeProfileId) ?? null;
}

export function listProfiles() {
  return useUserStore.getState().profiles;
}

export async function createProfile(username: string) {
  await flushAll();
  useUserStore.getState().setUsername(username.trim());
  const id = useUserStore.getState().activeProfileId;
  if (id) await loadProfile(id);
  emitChange();
}

export async function createProfileFromBackup(backup: any) {
  const prof = backup.profile;
  const { profiles } = useUserStore.getState();
  if (prof && typeof prof.id === 'string' && /^[A-Za-z0-9_-]{4,64}$/.test(prof.id) && !profiles.some((p) => p.id === prof.id)) {
    await flushAll();
    const p = {
      id: prof.id,
      username: (prof.username || 'Profil').trim(),
      gradient: prof.gradient || 'linear-gradient(135deg, #0A84FF, #5E5CE6)',
      createdAt: typeof prof.createdAt === 'number' ? prof.createdAt : Date.now(),
    };
    useUserStore.setState((s) => ({ profiles: [...s.profiles, p], activeProfileId: p.id, username: p.username }));
    await loadProfile(p.id);
    emitChange();
  } else {
    await createProfile((prof && prof.username) || 'Profil');
  }
}

export async function switchProfile(id: string) {
  if (id === activeId) return;
  await flushAll();
  useUserStore.getState().switchProfile(id);
  await loadProfile(id);
  emitChange();
}

export async function purgeProfile(id: string) {
  await purgeRecent(id);
  for (const fn of afterPurgeHooks) await fn(id).catch(() => {});
  const prefix = `studyx-p-${id}-`;
  const cleanPrefix = prefix.replace(/[^A-Za-z0-9_.-]/g, '_');
  for (const k of await fileKeys()) if (k.startsWith(cleanPrefix)) await fileDel(k);
  for (const k of await idbKeys()) if (k.startsWith(prefix)) await idbDel(k);
  const lsKeys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(prefix)) lsKeys.push(k);
  }
  lsKeys.forEach((k) => localStorage.removeItem(k));
}

export async function resetAppAll() {
  clearTimeout(dirtyTimer);
  dirtySecs.clear();
  await writeQueue;
  activeId = null;
  broken.clear();
  lastSaved.clear();
  rawCache.clear();
  aiData = { knowledgeSources: [], libraryFolders: [] };
  const profiles = useUserStore.getState().profiles.slice();
  for (const p of profiles) {
    await purgeProfile(p.id).catch(() => {});
  }
  try {
    for (const k of await idbKeys()) await idbDel(k).catch(() => {});
  } catch { /* ignore */ }
  try {
    for (const k of await fileKeys()) await fileDel(k).catch(() => {});
  } catch { /* ignore */ }
  useQuizStore.getState()._hydrate({ quizzes: [], sessions: [] });
  useFolderStore.getState()._hydrate({ folders: [] });
  useStatsStore.getState()._hydrate(EMPTY_STATS);
  useNotesStore.getState()._hydrate({ notes: {} });
  useUserStore.setState({ profiles: [], activeProfileId: null, username: '' });
  try { localStorage.clear(); } catch { /* ignore */ }
}

export function buildBackup() {
  const id = activeId ?? '';
  const { quizzes, sessions } = useQuizStore.getState();
  const { folders } = useFolderStore.getState();
  const { questionStats, streak, totalStudyTime } = useStatsStore.getState();
  const { notes } = useNotesStore.getState();
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    profile: activeProfile() ?? undefined,
    quizzes,
    sessions,
    folders,
    stats: { questionStats, streak, totalStudyTime },
    notes,
    ai: aiData,
    vault: [],
    organizare: useOrganizareStore.getState().byProfile[id]?.state ?? undefined,
  };
  return {
    filename: `studyx-backup-${new Date().toISOString().split('T')[0]}.json`,
    content: JSON.stringify(payload, null, 2),
  };
}

export function parseBackup(raw: string) {
  let parsed: any;
  try { parsed = JSON.parse(raw); } catch { throw new Error('Fișierul nu este un backup StudyX (JSON invalid).'); }
  if (!isObj(parsed) || parsed.version !== 1) throw new Error('Format nerecunoscut: nu este un backup StudyX.');
  const out: any = { version: 1 };
  if (typeof parsed.exportedAt === 'string') out.exportedAt = parsed.exportedAt;
  if (parsed.quizzes !== undefined) {
    if (!validQuizzes(parsed)) throw new Error('Fișierul are secțiunea de grile coruptă sau incompletă.');
    out.quizzes = parsed.quizzes;
    out.sessions = parsed.sessions;
  }
  if (parsed.folders !== undefined) {
    if (!validFolders(parsed)) throw new Error('Fișierul are secțiunea de foldere coruptă sau incompletă.');
    out.folders = parsed.folders;
  }
  if (parsed.stats !== undefined) {
    if (!validStats(parsed.stats)) throw new Error('Fișierul are secțiunea de statistici coruptă sau incompletă.');
    out.stats = parsed.stats;
  }
  if (parsed.notes !== undefined) {
    if (!validNotes(parsed)) throw new Error('Fișierul are secțiunea de notițe coruptă sau incompletă.');
    out.notes = parsed.notes;
  }
  if (parsed.ai !== undefined) {
    if (!validAi(parsed.ai)) throw new Error('Fișierul are secțiunea de bibliotecă AI coruptă sau incompletă.');
    out.ai = parsed.ai;
  }
  if (parsed.vault !== undefined && !Array.isArray(parsed.vault)) {
    throw new Error('Fișierul are secțiunea de fragmente coruptă.');
  }
  if (parsed.organizare !== undefined) {
    if (!isObj(parsed.organizare)) throw new Error('Fișierul are planul de organizare corupt sau incomplet.');
    out.organizare = parsed.organizare;
  }
  if (out.quizzes && !out.folders) {
    throw new Error('Fișierul conține grile fără foldere; nu le pot restaura separat în siguranță.');
  }
  if (parsed.profile && isObj(parsed.profile)) out.profile = parsed.profile;
  return out;
}

export function backupSummary(b: any) {
  return {
    sets: b.quizzes?.length ?? 0,
    folders: b.folders?.length ?? 0,
    answered: Object.keys(b.stats?.questionStats ?? {}).length,
    name: b.profile?.username,
    date: b.exportedAt,
  };
}

export async function applyBackup(b: any) {
  const id = activeId;
  if (!id) throw new Error('Creează sau alege întâi un profil.');
  await flushAll();
  try { await idbSet(`studyx-mobile-inainte-de-import-${id}`, buildBackup().content); } catch { /* ignore */ }
  broken.clear();
  if (b.quizzes) useQuizStore.setState((s) => ({ ...s, quizzes: b.quizzes, sessions: b.sessions ?? s.sessions }));
  if (b.folders) useFolderStore.setState((s) => ({ ...s, folders: b.folders }));
  if (b.stats) useStatsStore.getState()._hydrate(b.stats);
  if (b.notes) useNotesStore.setState((s) => ({ ...s, notes: b.notes }));
  if (b.ai) {
    aiData = { knowledgeSources: b.ai.knowledgeSources, libraryFolders: b.ai.libraryFolders };
    try { await idbSet(keyOf(id, 'ai'), JSON.stringify(aiData)); } catch { /* ignore */ }
  }
  if (b.organizare) {
    useOrganizareStore.getState().setState(id, b.organizare);
    try { localStorage.removeItem(`rezi-plan-v7:${id}`); } catch { /* ignore */ }
  }
  SECTIONS.forEach((sec) => { void writeSection(sec, true); });
  await writeQueue;
  emitChange();
}

const updatedAtOf = (q: any) => q.updatedAt ?? q.createdAt ?? 0;

function mergeStreaks(a: any, b: any) {
  const dates = [...new Set([...(a.studyDates ?? []), ...(b.studyDates ?? [])])].sort().slice(-365);
  const set = new Set(dates);
  const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const last = dates[dates.length - 1] ?? '';
  let cur = 0;
  if (last) {
    const [y, m, d] = last.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    while (set.has(fmt(dt))) { cur += 1; dt.setDate(dt.getDate() - 1); }
  }
  return { currentStreak: cur, longestStreak: Math.max(a.longestStreak ?? 0, b.longestStreak ?? 0, cur), lastStudyDate: last, studyDates: dates };
}

export function planMerge(b: any) {
  const id = activeId;
  const qs = useQuizStore.getState();
  const byId = new Map(qs.quizzes.map((q) => [q.id, q]));
  let setsNew = 0, setsUpdated = 0, setsKept = 0;
  const mergedQuizzes = qs.quizzes.slice();
  for (const q of b.quizzes ?? []) {
    const cur = byId.get(q.id);
    if (cur) {
      if (updatedAtOf(q) > updatedAtOf(cur)) {
        mergedQuizzes[mergedQuizzes.findIndex((x) => x.id === q.id)] = q;
        setsUpdated += 1;
      } else setsKept += 1;
    } else {
      mergedQuizzes.unshift(q);
      setsNew += 1;
    }
  }
  const sessIds = new Set(qs.sessions.map((s) => s.id));
  const newSessions = (b.sessions ?? []).filter((s: any) => !sessIds.has(s.id));
  const curFolders = useFolderStore.getState().folders;
  const fIds = new Set(curFolders.map((f) => f.id));
  const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
  const rez = curFolders.find((f) => !f.parentId && norm(f.name) === 'rezidentiat');
  const remap = new Map<string, string>();
  for (const f of b.folders ?? []) {
    if (rez && !f.parentId && norm(f.name) === 'rezidentiat' && f.id !== rez.id) remap.set(f.id, rez.id);
  }
  const mapPid = (pid?: string | null) => (pid && remap.get(pid)) ?? pid ?? null;
  if (remap.size) {
    for (let i = 0; i < mergedQuizzes.length; i++) {
      if (mergedQuizzes[i].folderId && remap.has(mergedQuizzes[i].folderId!)) {
        mergedQuizzes[i] = { ...mergedQuizzes[i], folderId: mapPid(mergedQuizzes[i].folderId) };
      }
    }
  }
  const newFolders = (b.folders ?? []).filter((f: any) => !fIds.has(f.id) && !remap.has(f.id))
    .map((f: any) => (remap.size ? { ...f, parentId: mapPid(f.parentId) } : f));
  const st = useStatsStore.getState();
  const mergedQStats = { ...st.questionStats };
  let statsNewer = 0;
  for (const [k, v] of Object.entries<any>(b.stats?.questionStats ?? {})) {
    const cur = mergedQStats[k];
    if (!cur || (v.lastSeen ?? 0) > (cur.lastSeen ?? 0)) { mergedQStats[k] = v; statsNewer += 1; }
  }
  const mergedNotes = { ...useNotesStore.getState().notes };
  let notesNew = 0, notesConflict = 0;
  for (const [k, v] of Object.entries<string>(b.notes ?? {})) {
    if (mergedNotes[k] === undefined) { mergedNotes[k] = v; notesNew += 1; }
    else if (mergedNotes[k] !== v) notesConflict += 1;
  }
  return {
    setsNew, setsUpdated, setsKept,
    foldersNew: newFolders.length, sessionsNew: newSessions.length, statsNewer, notesNew, notesConflict,
    apply: async () => {
      if (!id) throw new Error('Creează sau alege întâi un profil.');
      await flushAll();
      const snap = buildBackup().content;
      try { await idbSet(`studyx-mobile-inainte-de-unire-${id}`, snap); } catch { /* ignore */ }
      const prev = {
        quizzes: qs.quizzes, sessions: qs.sessions, folders: curFolders,
        stats: st._snapshot(), notes: useNotesStore.getState().notes,
      };
      useFolderStore.setState({ folders: [...curFolders, ...newFolders] });
      useQuizStore.setState({ quizzes: mergedQuizzes, sessions: [...newSessions, ...qs.sessions] });
      useStatsStore.setState({
        questionStats: mergedQStats,
        streak: b.stats ? mergeStreaks(st.streak, b.stats.streak) : st.streak,
        totalStudyTime: Math.max(st.totalStudyTime, b.stats?.totalStudyTime ?? 0),
      });
      useNotesStore.setState({ notes: mergedNotes });
      if (b.ai && !aiData.knowledgeSources.length && b.ai.knowledgeSources.length) {
        aiData = { knowledgeSources: b.ai.knowledgeSources, libraryFolders: b.ai.libraryFolders };
        try { await idbSet(keyOf(id, 'ai'), JSON.stringify(aiData)); } catch { /* ignore */ }
      }
      if (b.organizare && !useOrganizareStore.getState().byProfile[id]?.state) {
        useOrganizareStore.getState().setState(id, b.organizare);
      }
      SECTIONS.forEach((sec) => { void writeSection(sec, true); });
      await writeQueue;
      emitChange();
      return {
        undo: async () => {
          useFolderStore.setState({ folders: prev.folders });
          useQuizStore.setState({ quizzes: prev.quizzes, sessions: prev.sessions });
          useStatsStore.getState()._hydrate(prev.stats);
          useNotesStore.setState({ notes: prev.notes });
          SECTIONS.forEach((sec) => { void writeSection(sec, true); });
          await writeQueue;
          emitChange();
        },
      };
    },
  };
}
