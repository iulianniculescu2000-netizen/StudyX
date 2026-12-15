import { describe, expect, it } from 'vitest';
import type { QuestionStat, Quiz } from '../types';
import { computeQuizProgress, groupChapterQuizzes } from './residencyQuizStats';

function makeQuiz(id: string, title: string, qCount: number): Quiz {
  return {
    id,
    title,
    description: '',
    emoji: '🩺',
    color: 'blue',
    category: 'Cardiologie',
    createdAt: 1,
    questions: Array.from({ length: qCount }, (_, i) => ({
      id: `${id}-q${i + 1}`,
      text: `Întrebare ${i + 1}`,
      options: [
        { id: 'a', text: 'A', isCorrect: true },
        { id: 'b', text: 'B', isCorrect: false },
      ],
    })),
  };
}

describe('computeQuizProgress', () => {
  it('întoarce status new când nu există statistici', () => {
    const quiz = makeQuiz('q1', 'Valva mitrală', 4);
    const res = computeQuizProgress(quiz, {});
    expect(res).toEqual({
      total: 4,
      answered: 0,
      correct: 0,
      wrong: 0,
      unseen: 4,
      progress: 0,
      accuracy: 0,
      status: 'new',
    });
  });

  it('calculează progresul, acuratețea și marchează needs_review la greșeli necorectate', () => {
    const quiz = makeQuiz('q1', 'Valva mitrală', 4);
    const stats: Record<string, QuestionStat> = {
      'q1-q1': { questionId: 'q1-q1', quizId: 'q1', timesCorrect: 2, timesWrong: 0, lastSeen: 10, nextReview: 20, interval: 1, consecutiveCorrect: 2 },
      'q1-q2': { questionId: 'q1-q2', quizId: 'q1', timesCorrect: 0, timesWrong: 1, lastSeen: 10, nextReview: 20, interval: 1, consecutiveCorrect: 0 },
    };
    const res = computeQuizProgress(quiz, stats);
    expect(res.answered).toBe(2);
    expect(res.unseen).toBe(2);
    expect(res.wrong).toBe(1);
    expect(res.progress).toBe(50);
    expect(res.accuracy).toBe(67);
    expect(res.status).toBe('needs_review');
  });

  it('marchează done când toate întrebările au fost făcute fără greșeli active', () => {
    const quiz = makeQuiz('q1', 'Valva mitrală', 2);
    const stats: Record<string, QuestionStat> = {
      'q1-q1': { questionId: 'q1-q1', quizId: 'q1', timesCorrect: 1, timesWrong: 0, lastSeen: 10, nextReview: 20, interval: 1, consecutiveCorrect: 1 },
      'q1-q2': { questionId: 'q1-q2', quizId: 'q1', timesCorrect: 1, timesWrong: 1, lastSeen: 10, nextReview: 20, interval: 1, consecutiveCorrect: 1 },
    };
    const res = computeQuizProgress(quiz, stats);
    expect(res.progress).toBe(100);
    expect(res.status).toBe('done');
  });
});

describe('groupChapterQuizzes', () => {
  it('grupează capitolele mari de Cardiologie în secțiuni tematice', () => {
    const titles = [
      'Angina pectorala',
      'Sindroamele coronariene acute',
      'Valva aortica',
      'Valvulopatii - valva mitrala',
      'Fibrilatia atriala',
      'Flutterul atrial',
      'Bradicardii (BAV)',
      'Miocardita',
      'Pericardita acuta',
    ];
    const quizzes = titles.map((t, i) => makeQuiz(`c${i}`, t, 10));
    const groups = groupChapterQuizzes('Cardiologie', quizzes);
    expect(groups.length).toBeGreaterThanOrEqual(3);
    expect(groups.map((g) => g.label)).toContain('Coronaropatie & SCA');
    expect(groups.map((g) => g.label)).toContain('Aritmii & Conducere');
  });

  it('lasă un singur grup fără etichetă pentru capitolele mici', () => {
    const quizzes = [makeQuiz('r1', 'Artrita reumatoidă', 10), makeQuiz('r2', 'LES', 10)];
    const groups = groupChapterQuizzes('Reumatologie', quizzes);
    expect(groups).toHaveLength(1);
    expect(groups[0].label).toBeNull();
  });
});
