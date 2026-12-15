import { useQuizStore } from '../store/quizStore';
import type { Folder, QuestionStat, Quiz } from '../types';
import { REZIDENTIAT_TAG } from './rezidentiatBank';
import { isFolderSessionQuiz, quizMixId } from './rezidentiatOverview';
import { isFlashcardDeck } from './deckKind';
import { playableQuestions } from './bankDedup';

/**
 * Builds one combined session out of several quizzes (e.g. every test of a
 * specialty) and returns its id, ready to play.
 *
 * The session keeps a stable id per folder and is refreshed in place on a repeat
 * run, so the answers given in it stay attributable (the Rezidențiat overview
 * counts them toward the specialty's progress) instead of being orphaned each
 * time a new copy replaced the old one.
 */
export function startQuizMix(
  folder: Pick<Folder, 'id' | 'name' | 'emoji' | 'color'>,
  sets: Quiz[],
  options: { title?: string; residency?: boolean } = {},
): string | null {
  const questions = sets.filter((quiz) => !isFolderSessionQuiz(quiz) && !isFlashcardDeck(quiz)).flatMap((quiz) => playableQuestions(quiz));
  if (questions.length === 0) return null;

  const { quizzes, addQuiz, updateQuiz, deleteQuiz } = useQuizStore.getState();
  const id = quizMixId(folder.id);
  const sessionTag = `folder-session:${folder.id}`;
  const now = Date.now();

  // Earlier versions gave every run a random id; drop those so only one session per folder remains.
  for (const stale of quizzes.filter((quiz) => quiz.id !== id && quiz.tags?.includes(sessionTag))) {
    deleteQuiz(stale.id, { keepImages: true });
  }

  const fields = {
    title: options.title ?? `${folder.name} — sesiune completă`,
    description: `Combină ${sets.length} seturi, ${questions.length} întrebări.`,
    questions,
    updatedAt: now,
    // Same marking as the source tests: an exam-style bank keeps its −0.25/wrong-option scoring.
    penaltyMode: sets.length > 0 && sets.every((quiz) => quiz.penaltyMode),
  };

  if (quizzes.some((quiz) => quiz.id === id)) {
    updateQuiz(id, fields);
  } else {
    addQuiz({
      id,
      emoji: folder.emoji,
      category: folder.name,
      kind: 'quiz',
      folderId: folder.id,
      color: folder.color,
      createdAt: now,
      shuffleQuestions: true,
      shuffleAnswers: false,
      // Rezidențiat sessions stay out of "Toate grilele", like the tests they combine.
      tags: options.residency ? [sessionTag, REZIDENTIAT_TAG] : [sessionTag],
      ...fields,
    });
  }
  return id;
}

/**
 * Pornește o sesiune rapidă dintr-un subcapitol mare: 25 de grile aleatorii, doar cele neparcurse
 * sau doar cele greșite anterior. Păstrează un ID stabil per (quiz, mod) și atribuie statisticile.
 */
export function startSubchapterSession(
  quiz: Quiz,
  mode: 'random25' | 'unseen' | 'wrong',
  questionStats: Record<string, QuestionStat>,
): string | null {
  const pool = playableQuestions(quiz);
  let filtered = pool;
  if (mode === 'unseen') {
    filtered = pool.filter((q) => {
      const st = questionStats[q.id];
      return !st || ((st.timesCorrect ?? 0) + (st.timesWrong ?? 0) === 0 && !st.lastSeen);
    });
  } else if (mode === 'wrong') {
    filtered = pool.filter((q) => {
      const st = questionStats[q.id];
      return !!st && (st.timesWrong ?? 0) > 0 && (st.consecutiveCorrect ?? 0) === 0;
    });
  } else if (mode === 'random25') {
    const copy = [...pool];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    filtered = copy.slice(0, 25);
  }

  if (filtered.length === 0) return null;

  const { quizzes, addQuiz, updateQuiz } = useQuizStore.getState();
  const id = `mix-sub-${quiz.id}-${mode}`;
  const sessionTag = `folder-session:${quiz.folderId ?? quiz.id}`;
  const now = Date.now();
  const modeLabel = mode === 'random25' ? '25 aleatorii' : mode === 'unseen' ? 'neparcurse' : 'greșite';
  const fields = {
    title: `${quiz.title} — ${modeLabel}`,
    description: `${filtered.length} grile selectate din ${quiz.title}.`,
    questions: filtered,
    updatedAt: now,
    penaltyMode: quiz.penaltyMode,
  };

  if (quizzes.some((q) => q.id === id)) {
    updateQuiz(id, fields);
  } else {
    addQuiz({
      id,
      emoji: quiz.emoji,
      category: quiz.category,
      kind: 'quiz',
      folderId: quiz.folderId ?? null,
      color: quiz.color,
      createdAt: now,
      shuffleQuestions: mode === 'random25',
      shuffleAnswers: false,
      tags: [sessionTag, REZIDENTIAT_TAG],
      ...fields,
    });
  }
  return id;
}
