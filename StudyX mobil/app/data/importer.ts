/**
 * Import de grile din fișiere (PDF, Word, text) sau din text lipit, cu parserul desktopului
 * (`@/lib/ai/grileImport` → `grileParser`). Pe telefon nu există chei AI, deci contează doar șabloanele.
 */
import { extractGrileFromFiles, toQuizImportData, type GrileExtractionResult } from '@/lib/ai/grileImport';
import { parseImportedQuiz } from '@/lib/quizImport';
import { useQuizStore } from '@/store/quizStore';
import { useFolderStore } from '@/store/folderStore';
import type { QuizColor } from '@/types';
import { rezRoot } from './model';

export type Extracted = GrileExtractionResult;

export async function readGrile(files: File[], onProgress?: (m: string) => void): Promise<Extracted> {
  return extractGrileFromFiles(files, onProgress);
}

export function textAsFile(text: string): File {
  return new File([text], 'grile-lipite.txt', { type: 'text/plain' });
}

const isUnder = (id: string, rootId: string) => {
  const folders = useFolderStore.getState().folders;
  let f = folders.find((x) => x.id === id);
  while (f) { if (f.id === rootId) return true; f = f.parentId ? folders.find((x) => x.id === f!.parentId) : undefined; }
  return false;
};

/** Salvează grilele citite ca set nou, în folderul ales (ca importul de pe desktop: `parseImportedQuiz`). */
export function saveExtracted(ex: Extracted, title: string, folder: string | null): { id: string; n: number } {
  let folderId: string | null = folder || null;
  if (folder === 'rez') folderId = rezRoot()?.id ?? useFolderStore.getState().addFolder('Rezidențiat', '🩺', 'blue', null);
  const f = useFolderStore.getState().folders.find((x) => x.id === folderId);
  const data = toQuizImportData(title.trim() || 'Grile importate', ex.questions, { category: f?.name ?? 'Importate', color: (f?.color as QuizColor) ?? 'blue' });
  const quiz = parseImportedQuiz(data, folderId);
  quiz.kind = 'quiz';
  const root = rezRoot();
  if (folderId && root && isUnder(folderId, root.id)) quiz.tags = [...(quiz.tags ?? []).filter((t) => t !== 'rezidentiat'), 'rezidentiat'];
  useQuizStore.getState().addQuiz(quiz);
  return { id: quiz.id, n: quiz.questions.length };
}
