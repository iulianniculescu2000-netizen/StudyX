import { beforeEach, describe, expect, it } from 'vitest';
import { useFolderStore } from '../store/folderStore';
import { useQuizStore } from '../store/quizStore';
import { CURRENT_BANK_TAG, importRezidentiatBank, syncRezidentiatBankMigration } from './rezidentiatBank';
import type { RezidentiatBankInfo } from './rezidentiatBank';
import type { Quiz } from '../types';

const bank = {
  tag: 'rezidentiat-bank:test',
  load: async () => [{
    discipline: 'Chirurgie',
    specialties: [{ specialty: 'Esofag', quizzes: [{ title: 'Test 1', questions: [{ text: 'q', options: [{ text: 'a', isCorrect: true }, { text: 'b', isCorrect: false }] }] }] }],
  }],
} as unknown as RezidentiatBankInfo;

function makeQuiz(id: string, title: string, folderId: string | null, tags: string[]): Quiz {
  return {
    id,
    title,
    description: '',
    emoji: '🩺',
    color: 'blue',
    category: 'Rezidențiat',
    folderId,
    tags,
    createdAt: Date.now(),
    questions: [{
      id: `${id}-q1`,
      text: 'Întrebare test',
      options: [
        { id: 'a', text: 'A', isCorrect: true },
        { id: 'b', text: 'B', isCorrect: false },
      ],
    }],
  };
}

beforeEach(() => {
  localStorage.clear();
  useFolderStore.getState()._hydrate({ folders: [] });
  useQuizStore.getState()._hydrate({ quizzes: [], sessions: [] });
});

describe('importRezidentiatBank', () => {
  it('reuses a root spelled without diacritics instead of creating a second one', async () => {
    const existing = useFolderStore.getState().addFolder('Rezidentiat', '🩺', 'blue', null);
    await importRezidentiatBank(bank);
    const roots = useFolderStore.getState().folders.filter((f) => !f.parentId);
    expect(roots.map((f) => f.id)).toEqual([existing]);
  });

  it('reuses discipline folders that differ only by case or diacritics', async () => {
    const root = useFolderStore.getState().addFolder('Rezidențiat', '🩺', 'blue', null);
    useFolderStore.getState().addFolder('CHIRURGIE', '📚', 'blue', root);
    await importRezidentiatBank(bank);
    const disciplines = useFolderStore.getState().folders.filter((f) => f.parentId === root);
    expect(disciplines).toHaveLength(1);
  });
});

describe('syncRezidentiatBankMigration', () => {
  it('șterge băncile vechi, curăță folderele goale, păstrează grilele proprii/AI și importă noua bancă', async () => {
    const root = useFolderStore.getState().addFolder('Rezidențiat', '🩺', 'blue', null);
    const oldDisc = useFolderStore.getState().addFolder('Chirurgie', '📚', 'blue', root);
    const oldSpec = useFolderStore.getState().addFolder('Esofag', '🩹', 'blue', oldDisc);
    const aiFolder = useFolderStore.getState().addFolder('Grile AI', '✨', 'purple', root);

    useQuizStore.getState()._hydrate({
      quizzes: [
        makeQuiz('old-1', 'Esofag Set 1', oldSpec, ['rezidentiat', 'rezidentiat-bank:lawrence-kumar-v1']),
        makeQuiz('old-2', 'Cardio Modele', oldSpec, ['rezidentiat', 'rezidentiat-bank:modele-grile-v1']),
        makeQuiz('mix-old', 'Mix vechi', oldSpec, ['folder-session:' + oldSpec]),
        makeQuiz('user-1', 'Grilele mele', null, ['facultate']),
        makeQuiz('ai-1', 'Cardio AI', aiFolder, ['rezidentiat', 'ai-studio']),
      ],
      sessions: [],
    });

    const result = await syncRezidentiatBankMigration('prof-test');
    expect(result.removedQuizzes).toBe(2);
    expect(result.removedFolders).toBe(2); // oldSpec + oldDisc
    expect(result.imported?.quizzes).toBe(174);
    expect(result.imported?.questions).toBe(6495);
    // Keep end of test timeout at 15s for 6495-question import

    const remaining = useQuizStore.getState().quizzes;
    expect(remaining.some((q) => q.id === 'old-1' || q.id === 'old-2' || q.id === 'mix-old')).toBe(false);
    expect(remaining.some((q) => q.id === 'user-1')).toBe(true);
    expect(remaining.some((q) => q.id === 'ai-1')).toBe(true);
    expect(remaining.some((q) => q.tags?.includes(CURRENT_BANK_TAG))).toBe(true);

    // A doua rulare este idempotentă
    const second = await syncRezidentiatBankMigration('prof-test');
    expect(second.removedQuizzes).toBe(0);
    expect(second.imported).toBeUndefined();
  }, 15_000);
});
