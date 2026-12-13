import { describe, expect, it } from 'vitest';
import { officialScore, scoreAnswers } from './scoring';
import type { Question } from '../../types';

const q = (id: string, correct: string[], all = ['a', 'b', 'c', 'd']): Question => ({
  id,
  text: id,
  options: all.map((o) => ({ id: o, text: o, isCorrect: correct.includes(o) })),
});

describe('scoreAnswers', () => {
  it('counts fully correct and lists partial answers', () => {
    const qs = [q('1', ['a']), q('2', ['a', 'b']), q('3', ['a', 'b']), q('4', ['a'])];
    const res = scoreAnswers(qs, { 1: ['a'], 2: ['a'], 3: ['a', 'c'], 4: [] });
    expect(res).toEqual({ score: 1, partialAnswerIds: ['2'] });
  });

  it('treats missing answers as unanswered', () => {
    expect(scoreAnswers([q('1', ['a'])], {})).toEqual({ score: 0, partialAnswerIds: [] });
  });
});

describe('officialScore', () => {
  it('4 points for a simple question, 5 for a multiple one, no penalty', () => {
    const qs = [q('1', ['a']), q('2', ['a', 'b']), q('3', ['a'])];
    expect(officialScore(qs, { 1: ['a'], 2: ['a', 'b'], 3: ['b', 'c'] })).toEqual({ points: 9, maxPoints: 13 });
  });

  it('a partially right multiple answer earns nothing', () => {
    expect(officialScore([q('1', ['a', 'b'])], { 1: ['a'] })).toEqual({ points: 0, maxPoints: 5 });
  });

  it('nullified questions are excluded from points and maximum', () => {
    const qs = [q('1', ['a']), q('2', ['a', 'b'])];
    expect(officialScore(qs, { 1: ['a'] }, new Set(['2']))).toEqual({ points: 4, maxPoints: 4 });
    expect(officialScore(qs, {}, new Set(['1', '2']))).toEqual({ points: 0, maxPoints: 0 });
  });
});
