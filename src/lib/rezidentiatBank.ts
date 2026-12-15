/**
 * One-time import of real, verified rezidențiat question banks — extracted
 * from the user's own reference books (text + answer cross-referenced,
 * diacritics restored), not AI-generated. Lazily loaded per-bank so none of
 * these multi-MB datasets touch the main bundle.
 *
 * Every bank file shares one schema: an array of disciplines, each holding
 * specialties, each holding quizzes (one per pathology/chapter). Import
 * builds real nested folders for it — Rezidențiat → discipline → specialty —
 * reusing folders across banks (two banks both containing "Cardiologie" land
 * in the SAME specialty folder), so any future bank just needs a new data
 * file in this shape, no new import logic.
 */
import type { Quiz, QuizImportData } from '../types';
import { parseImportedQuiz } from './quizImport';
import { useQuizStore } from '../store/quizStore';
import { useFolderStore } from '../store/folderStore';
import { findRezidentiatRootFolder, REZIDENTIAT_ROOT_NAME } from './rezidentiatRoot';
import { isFolderSessionQuiz } from './rezidentiatOverview';

/** Generic marker on ANY rezidențiat-scoped quiz — every real bank, and AI packs generated in exam style from Residency chapters. */
export const REZIDENTIAT_TAG = 'rezidentiat';

export const CURRENT_BANK_ID = 'banca-rez-v7';
export const CURRENT_BANK_TAG = 'rezidentiat-bank:banca-rez-v7';

interface BankSpecialty {
  specialty: string;
  quizzes: QuizImportData[];
}
interface BankDiscipline {
  discipline: string;
  specialties: BankSpecialty[];
}

export interface RezidentiatBankInfo {
  id: string;
  tag: string;
  label: string;
  sourceLabel: string;
  description: string;
  load: () => Promise<BankDiscipline[]>;
}

export const REZIDENTIAT_BANKS: RezidentiatBankInfo[] = [
  {
    id: CURRENT_BANK_ID,
    tag: CURRENT_BANK_TAG,
    label: 'Banca de grile — Kumar',
    sourceLabel: 'Kumar și Clark — Medicină Clinică',
    description: '6.495 grile de rezidențiat, organizate pe capitole și subcapitole (174 seturi)',
    load: async () => (await import('../data/rezidentiat/banca-rez.json')).default as unknown as BankDiscipline[],
  },
];

/** True for anything that belongs only in the Rezidențiat page, never "Toate grilele" — keep every exclusion filter (QuizList, Sidebar counts, ...) reading this one place. */
export function isRezidentiatQuiz(quiz: Pick<Quiz, 'tags'>): boolean {
  return (quiz.tags ?? []).some((t) => t === REZIDENTIAT_TAG || t.startsWith('rezidentiat-bank:'));
}

export function isBankImported(bank: RezidentiatBankInfo): boolean {
  return useQuizStore.getState().quizzes.some((q) => q.tags?.includes(bank.tag));
}

/** Finds a same-name child folder under `parentId`, or creates one — the reuse that lets two banks share one "Cardiologie" folder instead of duplicating it. */
function findOrCreateFolder(name: string, parentId: string | null, emoji: string): string {
  const { folders, addFolder } = useFolderStore.getState();
  const plainName = (value: string) => value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const existing = folders.find(
    (f) => (f.parentId ?? null) === parentId && plainName(f.name) === plainName(name),
  );
  if (existing) return existing.id;
  return addFolder(name, emoji, 'blue', parentId);
}

export async function importRezidentiatBank(bank: RezidentiatBankInfo): Promise<{ quizzes: number; questions: number }> {
  const disciplines = await bank.load();
  const rootId = findOrCreateFolder(REZIDENTIAT_ROOT_NAME, null, '🩺');

  const created: Quiz[] = [];
  let quizCount = 0;
  let totalQuestions = 0;
  for (const disc of disciplines) {
    const discId = findOrCreateFolder(disc.discipline, rootId, '📚');
    for (const spec of disc.specialties) {
      const specId = findOrCreateFolder(spec.specialty, discId, '🩹');
      for (const quizData of spec.quizzes) {
        const quiz = parseImportedQuiz(quizData, specId);
        // Real exam scoring, not the app's default: -0.25/wrong option, +1/correct.
        quiz.penaltyMode = true;
        quiz.tags = [REZIDENTIAT_TAG, bank.tag];
        quiz.category = spec.specialty;
        created.push(quiz);
        quizCount += 1;
        totalQuestions += quiz.questions.length;
      }
    }
  }
  useQuizStore.getState().addQuizzes(created);
  return { quizzes: quizCount, questions: totalQuestions };
}

const migrationStorageKey = (profileId: string) => `studyx:bank-migrated:${profileId}:${CURRENT_BANK_ID}`;

function readMigrationDone(profileId: string): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(migrationStorageKey(profileId)) === '1';
  } catch {
    return false;
  }
}

function writeMigrationDone(profileId: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(migrationStorageKey(profileId), '1');
  } catch {
    // Ignore storage errors in restricted environments
  }
}

/**
 * Elimină automat băncile vechi de grile (ex. `lawrence-kumar-v1`, `modele-grile-v1`)
 * din profilul activ, curăță folderele rămase goale sub „Rezidențiat” și importă
 * noua bancă curentă (`banca-rez-v2`) o singură dată per profil.
 * Grilele create de utilizator, cele generate cu AI și flashcardurile rămân intacte.
 */
export async function syncRezidentiatBankMigration(
  profileId = 'default',
): Promise<{ removedQuizzes: number; removedFolders: number; imported?: { quizzes: number; questions: number } }> {
  const quizStore = useQuizStore.getState();
  const folderStore = useFolderStore.getState();

  const legacyQuizzes = quizStore.quizzes.filter((quiz) =>
    (quiz.tags ?? []).some((t) => t.startsWith('rezidentiat-bank:') && t !== CURRENT_BANK_TAG),
  );
  const legacyIds = new Set(legacyQuizzes.map((q) => q.id));

  // Șterge și sesiunile mixte (`folder-session:*`) ale folderelor care rămân fără niciun set non-legacy.
  const folderHasKeptQuiz = new Set<string>();
  for (const q of quizStore.quizzes) {
    if (!legacyIds.has(q.id) && !isFolderSessionQuiz(q) && q.folderId) {
      folderHasKeptQuiz.add(q.folderId);
    }
  }
  const staleMixIds = quizStore.quizzes
    .filter((q) => isFolderSessionQuiz(q) && q.folderId && !folderHasKeptQuiz.has(q.folderId))
    .map((q) => q.id);

  const toDelete = [...legacyIds, ...staleMixIds];
  if (toDelete.length > 0) {
    quizStore.bulkDeleteQuizzes(toDelete);
  }

  // Curăță bottom-up folderele goale de sub „Rezidențiat” (fără a șterge rădăcina sau foldere cu conținut).
  let removedFolders = 0;
  const root = findRezidentiatRootFolder(folderStore.folders);
  if (root) {
    const insideRoot = new Set<string>([root.id]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const f of useFolderStore.getState().folders) {
        if (f.parentId && insideRoot.has(f.parentId) && !insideRoot.has(f.id)) {
          insideRoot.add(f.id);
          grew = true;
        }
      }
    }

    let pruned = true;
    while (pruned) {
      pruned = false;
      const currentFolders = useFolderStore.getState().folders;
      const currentQuizzes = useQuizStore.getState().quizzes;
      const usedFolderIds = new Set(currentQuizzes.map((q) => q.folderId).filter((id): id is string => !!id));
      const parentIds = new Set(currentFolders.map((f) => f.parentId).filter((id): id is string => !!id));

      for (const folder of currentFolders) {
        if (folder.id === root.id || !insideRoot.has(folder.id)) continue;
        if (!usedFolderIds.has(folder.id) && !parentIds.has(folder.id)) {
          useFolderStore.getState().deleteFolder(folder.id);
          removedFolders += 1;
          pruned = true;
        }
      }
    }
  }

  const currentBank = REZIDENTIAT_BANKS[0];
  let imported: { quizzes: number; questions: number } | undefined;
  const alreadyHasCurrent = currentBank ? isBankImported(currentBank) : true;
  if (currentBank && !alreadyHasCurrent && (!readMigrationDone(profileId) || legacyQuizzes.length > 0)) {
    imported = await importRezidentiatBank(currentBank);
  }
  writeMigrationDone(profileId);

  return { removedQuizzes: legacyQuizzes.length, removedFolders, imported };
}
