// @ts-nocheck
import { useFolderStore } from '@/store/folderStore';
import { useQuizStore } from '@/store/quizStore';
import { fileDel, fileGet, fileSet } from './files';
import { idbDel, idbGet, idbSet } from './idb';
import { rezRoot } from './model';
import { flushBanks } from './store';

const KEY = (id: string) => `studyx-mobile-cardbank-${id}`;

async function loadState(profileId: string) {
  let raw: string | null | undefined = null;
  try { raw = await idbGet(KEY(profileId)); } catch { raw = null; }
  if (!raw) raw = await fileGet(KEY(profileId));
  try {
    const p = raw ? JSON.parse(raw) : null;
    if (p && Array.isArray(p.decks) && Array.isArray(p.c) && Array.isArray(p.folders)) return p;
  } catch { /* ignore */ }
  return { folders: [], decks: [], c: [] };
}

async function saveState(profileId: string, state: any) {
  const raw = JSON.stringify(state);
  await Promise.allSettled([idbSet(KEY(profileId), raw), fileSet(KEY(profileId), raw)]);
}

export async function purgeCardBank(profileId: string) {
  try { await idbDel(KEY(profileId)); } catch { /* ignore */ }
  await fileDel(KEY(profileId));
}

const toQuestion = (c: any) => ({
  id: c.id,
  text: c.front,
  options: [{ id: `${c.id}-a`, text: c.back, isCorrect: true }],
  ...(c.source ? { explanation: `Sursa: ${c.source}` } : {}),
});

export async function seedCardBank(profileId: string): Promise<number> {
  const bank = (await import('./banca-carduri.json')).default as any;
  if (!bank.decks?.length) return 0;

  const st = await loadState(profileId);
  const seenDecks = new Set<string>(st.decks);
  const seenCards = new Set<string>(st.c);
  const seenFolders = new Set<string>(st.folders);
  const byId = new Map(useQuizStore.getState().quizzes.map((q) => [q.id, q]));
  const builtAt = bank.builtAt ?? Date.now();

  const todo = bank.decks
    .map((d: any) => {
      const existing = byId.get(d.id);
      if (!existing && seenDecks.has(d.id)) return null;
      const haveC = new Set((existing?.questions ?? []).map((q: any) => q.id));
      const fresh = d.cards.filter((c: any) => !haveC.has(c.id) && !seenCards.has(c.id));
      return fresh.length ? { d, existing, fresh } : null;
    })
    .filter((x: any) => !!x);

  if (!todo.length) return 0;

  const root = rezRoot();
  const fMap = new Map<string, any>((bank.folders ?? []).map((f: any) => [f.id, f]));
  const ensureFolder = (fid: string): string | null => {
    const folders = useFolderStore.getState().folders;
    if (folders.some((f) => f.id === fid)) return fid;
    const meta = fMap.get(fid);
    if (!meta) return root?.id ?? null;
    const pid = folders.some((f) => f.id === meta.parentId) ? meta.parentId : meta.parentId ? ensureFolder(meta.parentId) : root?.id ?? null;
    if (seenFolders.has(fid)) return pid;
    useFolderStore.getState().restoreFolders([{
      id: fid,
      name: meta.name,
      emoji: meta.emoji ?? '🃏',
      color: meta.color ?? 'pink',
      createdAt: Date.now(),
      parentId: pid,
    }]);
    seenFolders.add(fid);
    return fid;
  };

  let added = 0;
  const toAdd: any[] = [];
  for (const { d, existing, fresh } of todo) {
    const qs = fresh.map(toQuestion);
    if (existing) {
      useQuizStore.getState().updateQuiz(existing.id, { questions: [...existing.questions, ...qs], updatedAt: Date.now() });
    } else {
      const fid = ensureFolder(d.folderId);
      const f = useFolderStore.getState().folders.find((x) => x.id === fid);
      toAdd.push({
        id: d.id,
        title: d.title,
        description: 'Flashcarduri de Rezidențiat',
        emoji: '🃏',
        category: f?.name ?? 'Rezidențiat',
        kind: 'flashcard',
        folderId: fid,
        questions: qs,
        createdAt: builtAt,
        updatedAt: builtAt,
        color: f?.color ?? 'pink',
        tags: ['rezidentiat', 'banca-carduri'],
      });
    }
    seenDecks.add(d.id);
    fresh.forEach((c: any) => seenCards.add(c.id));
    added += fresh.length;
  }

  if (toAdd.length) useQuizStore.getState().addQuizzes(toAdd.reverse());
  await flushBanks();
  await saveState(profileId, { folders: [...seenFolders], decks: [...seenDecks], c: [...seenCards] });
  return added;
}
