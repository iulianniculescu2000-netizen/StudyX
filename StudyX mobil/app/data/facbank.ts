// @ts-nocheck
import { useFolderStore } from '@/store/folderStore';
import { useQuizStore } from '@/store/quizStore';
import { fileDel, fileGet, fileSet } from './files';
import { idbDel, idbGet, idbSet } from './idb';
import { flushBanks } from './store';

const KEY = (id: string) => `studyx-mobile-facbank-${id}`;
export let lastSeededFac = 0;

async function loadState(profileId: string) {
  let raw: string | null | undefined = null;
  try { raw = await idbGet(KEY(profileId)); } catch { raw = null; }
  if (!raw) raw = await fileGet(KEY(profileId));
  try {
    const p = raw ? JSON.parse(raw) : null;
    if (p && Array.isArray(p.sets) && Array.isArray(p.q) && Array.isArray(p.folders)) return p;
  } catch { /* ignore */ }
  return { folders: [], sets: [], q: [] };
}

async function saveState(profileId: string, state: any) {
  const raw = JSON.stringify(state);
  await Promise.allSettled([idbSet(KEY(profileId), raw), fileSet(KEY(profileId), raw)]);
}

export async function purgeFacBank(profileId: string) {
  try { await idbDel(KEY(profileId)); } catch { /* ignore */ }
  await fileDel(KEY(profileId));
}

export async function seedFacBank(profileId: string): Promise<number> {
  const bank = (await import('./banca-fac.json')).default as any;
  lastSeededFac = 0;
  const st = await loadState(profileId);
  const seenSets = new Set<string>(st.sets);
  const seenQ = new Set<string>(st.q);
  const seenFolders = new Set<string>(st.folders);
  const byId = new Map(useQuizStore.getState().quizzes.map((q) => [q.id, q]));
  const fMap = new Map<string, any>((bank.folders ?? []).map((f: any) => [f.id, f]));

  const todo = bank.sets
    .map((s: any) => {
      const existing = byId.get(s.id);
      if (!existing && seenSets.has(s.id)) return null;
      const haveQ = new Set((existing?.questions ?? []).map((q: any) => q.id));
      const fresh = s.questions.filter((q: any) => !haveQ.has(q.id) && !seenQ.has(q.id));
      return fresh.length ? { s, existing, fresh } : null;
    })
    .filter((x: any) => !!x);

  if (!todo.length) return 0;

  const ensureFolder = (fid: string): string | null => {
    if (useFolderStore.getState().folders.some((f) => f.id === fid)) return fid;
    if (seenFolders.has(fid)) return null;
    const meta = fMap.get(fid);
    if (!meta) return null;
    useFolderStore.getState().restoreFolders([{
      id: fid,
      name: meta.name,
      emoji: meta.emoji ?? '📚',
      color: meta.color ?? 'teal',
      createdAt: Date.now(),
      parentId: null,
    }]);
    seenFolders.add(fid);
    return fid;
  };

  const builtAt = bank.builtAt ?? Date.now();
  let added = 0;
  const toAdd: any[] = [];
  for (const { s, existing, fresh } of todo) {
    if (existing) {
      useQuizStore.getState().updateQuiz(existing.id, { questions: [...existing.questions, ...fresh], updatedAt: Date.now() });
    } else {
      const fid = ensureFolder(s.folderId);
      const meta = fMap.get(s.folderId);
      toAdd.push({
        id: s.id,
        title: s.title,
        description: 'Medicina de recuperare (Facultate)',
        emoji: s.kind === 'flashcard' ? '🃏' : meta?.emoji ?? '🦽',
        category: meta?.name ?? 'Facultate',
        kind: s.kind,
        folderId: fid,
        questions: fresh,
        createdAt: builtAt,
        updatedAt: builtAt,
        color: meta?.color ?? 'teal',
        tags: ['facultate', 'banca-fac'],
      });
    }
    seenSets.add(s.id);
    fresh.forEach((q: any) => seenQ.add(q.id));
    added += fresh.length;
  }

  if (toAdd.length) useQuizStore.getState().addQuizzes(toAdd.reverse());
  await flushBanks();
  await saveState(profileId, { folders: [...seenFolders], sets: [...seenSets], q: [...seenQ] });
  lastSeededFac = added;
  return added;
}
