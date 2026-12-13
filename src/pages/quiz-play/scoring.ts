import type { Question } from '../../types';
import { evaluateSelection, getCorrectOptionIds, isCorrectSelection } from './helpers';

export type AnswerMap = Record<string, string[]>;

/** Fully correct count + ids of questions answered partially right (multi-select, nothing wrong picked). */
export function scoreAnswers(questions: Question[], answers: AnswerMap): { score: number; partialAnswerIds: string[] } {
  let score = 0;
  const partialAnswerIds: string[] = [];
  for (const q of questions) {
    const selected = answers[q.id] ?? [];
    const correctIds = getCorrectOptionIds(q.options);
    if (isCorrectSelection(selected, correctIds)) score += 1;
    if (evaluateSelection(selected, correctIds) === 'partial') partialAnswerIds.push(q.id);
  }
  return { score, partialAnswerIds };
}

/**
 * Official Rezidențiat scoring (all-or-nothing, no negative marking):
 *  - complement simplu (one correct option): 4 points
 *  - complement multiplu (several correct options): 5 points
 * A question counts only when the selected set equals the correct set exactly.
 * Nullified questions (material not read yet) are excluded from both the points and the maximum.
 */
export const SIMPLE_POINTS = 4;
export const MULTIPLE_POINTS = 5;

export function questionPoints(q: Question): number {
  return getCorrectOptionIds(q.options).length > 1 ? MULTIPLE_POINTS : SIMPLE_POINTS;
}

export function officialScore(
  questions: Question[],
  answers: AnswerMap,
  nullifiedIds: ReadonlySet<string> = new Set(),
): { points: number; maxPoints: number } {
  let points = 0;
  let maxPoints = 0;
  for (const q of questions) {
    if (nullifiedIds.has(q.id)) continue;
    maxPoints += questionPoints(q);
    const selected = answers[q.id] ?? [];
    if (selected.length > 0 && isCorrectSelection(selected, getCorrectOptionIds(q.options))) points += questionPoints(q);
  }
  return { points, maxPoints };
}
