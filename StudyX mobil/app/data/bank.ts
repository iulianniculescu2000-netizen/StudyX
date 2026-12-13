// @ts-nocheck
import { useFolderStore } from '@/store/folderStore';
import { useQuizStore } from '@/store/quizStore';
import { fileDel, fileGet, fileSet } from './files';
import { idbDel, idbGet, idbSet } from './idb';
import { rezRoot } from './model';
import { flushBanks } from './store';

const KEY = (id: string) => `studyx-mobile-bank-${id}`;
export let lastSeeded = 0;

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

export async function purgeBank(profileId: string) {
  try { await idbDel(KEY(profileId)); } catch { /* ignore */ }
  await fileDel(KEY(profileId));
}

export async function seedBank(profileId: string): Promise<number> {
  const bank = (await import('./banca-rez.json')).default as any;
  const st = await loadState(profileId);
  const seenSets = new Set<string>(st.sets);
  const seenQ = new Set<string>(st.q);
  const seenFolders = new Set<string>(st.folders);
  const qs = useQuizStore.getState();
  const fs = useFolderStore.getState();
  const byId = new Map(qs.quizzes.map((q) => [q.id, q]));
  const now = Date.now();
  let added = 0;

  const explNewer = (bank.builtAt ?? 0) > (st.explAt ?? 0);
  const updatedQuestions = new Map<string, any[]>();
  const renamedTitles = new Map<string, string>();

  if (explNewer) {
    for (const s of bank.sets) {
      const cur = byId.get(s.id);
      if (!cur) continue;
      if (s.t0 && s.title !== s.t0 && cur.title === s.t0) renamedTitles.set(cur.id, s.title);
      const qMap = new Map(s.questions.map((q: any) => [q.id, q]));
      let changed = false;
      const nextQs = cur.questions.map((q: any) => {
        const bq = qMap.get(q.id) as any;
        if (!bq || !bq.explanation || q.explanation === bq.explanation) return q;
        const curExpl = q.explanation || '';
        if (curExpl.includes('«') && /De\s+ce\s+(?:e|este)\s+gre[sș]it\s*:/i.test(curExpl)) return q;
        changed = true;
        return { ...q, explanation: bq.explanation };
      });
      if (changed) updatedQuestions.set(cur.id, nextQs);
    }
  }

  const todo = bank.sets
    .map((s: any) => {
      const existing = byId.get(s.id);
      if (!existing && seenSets.has(s.id)) return null;
      const haveQ = new Set((existing?.questions ?? []).map((q: any) => q.id));
      const fresh = s.questions.filter((q: any) => !haveQ.has(q.id) && !seenQ.has(q.id));
      return fresh.length ? { s, existing, fresh } : null;
    })
    .filter((x: any) => !!x);

  lastSeeded = 0;
  if (!todo.length && !updatedQuestions.size && !renamedTitles.size) {
    if (explNewer) await saveState(profileId, { folders: [...seenFolders], sets: [...seenSets], q: [...seenQ], explAt: bank.builtAt ?? now });
    return 0;
  }

  let root = rezRoot();
  if (!root) {
    const rid = fs.addFolder('Rezidențiat', '🩺', 'blue', null);
    root = useFolderStore.getState().folders.find((f) => f.id === rid) ?? null;
  }

  const fMap = new Map<string, any>(bank.folders.map((f: any) => [f.id, f]));
  const ensureFolder = (fid: string): string | null => {
    const cur = useFolderStore.getState().folders.find((f) => f.id === fid);
    const meta = fMap.get(fid);
    const pid = meta?.parentId && meta.parentId !== 'rzbf-root' ? ensureFolder(meta.parentId) ?? root?.id ?? null : root?.id ?? null;
    if (cur) {
      if (meta?.parentId && meta.parentId !== 'rzbf-root' && cur.parentId === root?.id) {
        useFolderStore.getState().updateFolder(cur.id, {
          parentId: pid,
          ...(meta.emoji ? { emoji: meta.emoji } : {}),
          ...(meta.color ? { color: meta.color } : {}),
          ...(meta.name ? { name: meta.name } : {}),
        });
      }
      return fid;
    }
    if (seenFolders.has(fid)) return pid;
    const fObj = { id: fid, name: meta?.name ?? 'Banca de grile', emoji: meta?.emoji ?? '📚', color: meta?.color ?? 'blue', createdAt: now, parentId: pid };
    useFolderStore.getState().restoreFolders([fObj]);
    seenFolders.add(fid);
    return fid;
  };

  for (const f of bank.folders) {
    if (!seenFolders.has(f.id) || useFolderStore.getState().folders.some((x) => x.id === f.id)) ensureFolder(f.id);
  }

  const validSetIds = new Set(bank.sets.map((s: any) => s.id));
  const stale = useQuizStore.getState().quizzes
    .filter((q) => (q.tags ?? []).includes('banca') && q.id.startsWith('rzbs-') && !validSetIds.has(q.id))
    .map((q) => q.id);
  if (stale.length) useQuizStore.getState().bulkDeleteQuizzes(stale);

  const toAdd: any[] = [];
  const touched = new Set<string>();
  for (const { s, existing, fresh } of todo) {
    const meta = fMap.get(s.folderId);
    if (existing) {
      const baseQs = updatedQuestions.get(existing.id) ?? existing.questions;
      touched.add(existing.id);
      useQuizStore.getState().updateQuiz(existing.id, { questions: [...baseQs, ...fresh], updatedAt: now });
    } else {
      toAdd.push({
        id: s.id,
        title: s.title,
        description: 'Banca de grile de Rezidențiat',
        emoji: meta?.emoji ?? '🩺',
        category: meta?.name ?? 'Rezidențiat',
        kind: 'quiz',
        folderId: ensureFolder(s.folderId),
        questions: fresh,
        createdAt: bank.builtAt ?? now,
        updatedAt: bank.builtAt ?? now,
        color: meta?.color ?? 'blue',
        tags: ['rezidentiat', 'banca'],
        penaltyMode: true,
      });
    }
    seenSets.add(s.id);
    fresh.forEach((q: any) => seenQ.add(q.id));
    added += fresh.length;
  }

  for (const [qid, questions] of updatedQuestions) {
    if (!touched.has(qid)) useQuizStore.getState().updateQuiz(qid, { questions, updatedAt: now });
  }
  for (const [qid, title] of renamedTitles) {
    useQuizStore.getState().updateQuiz(qid, { title });
  }
  if (toAdd.length) useQuizStore.getState().addQuizzes(toAdd.reverse());

  await flushBanks();
  await saveState(profileId, { folders: [...seenFolders], sets: [...seenSets], q: [...seenQ], explAt: bank.builtAt ?? now });
  lastSeeded = added;
  return added;
}
