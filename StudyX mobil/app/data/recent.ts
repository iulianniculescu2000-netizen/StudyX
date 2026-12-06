/**
 * Grilele făcute recent, ca să nu fie recomandate din nou o perioadă (implicit 1 oră, reglabil în Setări).
 * Se ține pe profil, în IndexedDB, sub o cheie separată (`studyx-mobile-recent-<profil>`): formatul
 * compatibil cu desktopul (`studyx-p-<profil>-…`) nu se atinge și nu intră în backup.
 */
import { idbDel, idbGet, idbSet } from './idb';
import { fileDel, fileGet, fileSet } from './files';

const KEY = (id: string) => `studyx-mobile-recent-${id}`;
const KEEP_MS = 8 * 86400000; // dincolo de cea mai lungă pauză din Setări (1 săptămână)
let profile: string | null = null;
let done: Record<string, number> = {};
let timer: ReturnType<typeof setTimeout> | undefined;

export async function loadRecent(profileId: string) {
  profile = profileId;
  done = {};
  try {
    let raw: string | null | undefined = null;
    try { raw = await idbGet(KEY(profileId)); } catch { raw = null; }
    if (!raw) raw = await fileGet(KEY(profileId));
    const parsed = raw ? JSON.parse(raw) : {};
    const now = Date.now();
    if (parsed && typeof parsed === 'object') for (const [k, t] of Object.entries(parsed)) if (typeof t === 'number' && now - t < KEEP_MS) done[k] = t;
  } catch { done = {}; }
}

function persist() {
  clearTimeout(timer);
  const id = profile;
  if (!id) return;
  timer = setTimeout(() => { const v = JSON.stringify(done); void idbSet(KEY(id), v).catch(() => {}); void fileSet(KEY(id), v).catch(() => {}); }, 400);
}

export function markDone(quizId: string, questionId: string) { done[`${quizId}:${questionId}`] = Date.now(); persist(); }

/** Momentul în care grila a fost făcută ultima oară, sau 0. */
export const lastDone = (quizId: string, questionId: string) => done[`${quizId}:${questionId}`] ?? 0;

export function clearRecent() { done = {}; persist(); }
export async function purgeRecent(profileId: string) { try { await idbDel(KEY(profileId)); } catch { /* nimic */ } await fileDel(KEY(profileId)); }
