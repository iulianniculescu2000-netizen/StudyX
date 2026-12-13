/**
 * Măsurarea căutării în cărțile de bază pe fragmentele structurate `.studyx.json` disponibile în repo,
 * cu vectorii locali (exact calea `rankChunks` + `filterRelevantChunks`).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { embedTextLocal } from '../embeddings';
import { rankChunks, type RankableChunk } from '../retriever';
import { takePrebuiltChunks } from '../pageMarkers';
import { filterRelevantChunks } from '../../components/ai-chat/retrievalQuery';
import { bundledBookText } from '../../lib/bookText';
import { BUNDLED_BOOK_NAMES } from '../../lib/bundledBookNames';
import type { BookCode } from '../../lib/curriculum';
import { BOOK_SEARCH_CASES, type BookSearchCase } from './bookSearchCases';

const BOOKS: Array<{ code: BookCode; id: string; name: string }> = [
  { code: 'K', id: 'kumar', name: BUNDLED_BOOK_NAMES.kumar },
  { code: 'L', id: 'lawrence', name: BUNDLED_BOOK_NAMES.lawrence },
  { code: 'S', id: 'sinopsis', name: BUNDLED_BOOK_NAMES.sinopsis },
];

const SOURCE_ID: Record<BookCode, string> = { K: 'kumar', L: 'lawrence', S: 'sinopsis' };
const TOP_K = 5;

let CHUNKS: RankableChunk[] = [];
let availableCases: BookSearchCase[] = [];

beforeAll(async () => {
  const loaded: RankableChunk[] = [];
  for (const book of BOOKS) {
    const text = await bundledBookText(book.code);
    if (!text) continue;
    const prebuilt = takePrebuiltChunks(text) ?? [];
    for (const chunk of prebuilt) {
      loaded.push({
        ...chunk,
        topic: book.id,
        source: book.name,
        sourceId: book.id,
        embedding: embedTextLocal(chunk.text),
      });
    }
  }
  CHUNKS = loaded;

  availableCases = BOOK_SEARCH_CASES.filter((c) => {
    const sid = SOURCE_ID[c.book];
    return CHUNKS.some(
      (chunk) =>
        chunk.sourceId === sid &&
        typeof chunk.page === 'number' &&
        c.pages.some((p) => p >= chunk.page! && p <= (chunk.pageEnd ?? chunk.page!)),
    );
  });
}, 30000);

function rankOfAnswer(testCase: BookSearchCase): number {
  const results = filterRelevantChunks(rankChunks(testCase.query, CHUNKS, embedTextLocal(testCase.query), null, TOP_K, { rezidentiat: true }));
  const accepted: Array<[string, number[]]> = [
    [SOURCE_ID[testCase.book], testCase.pages],
    ...Object.entries(testCase.alt ?? {}).map(([book, pages]): [string, number[]] => [SOURCE_ID[book as BookCode], pages ?? []]),
  ];
  const index = results.findIndex((chunk) => {
    if (typeof chunk.page !== 'number') return false;
    const start = chunk.page;
    const end = chunk.pageEnd ?? start;
    return accepted.some(([sourceId, pages]) => chunk.sourceId === sourceId && pages.some((page) => page >= start && page <= end));
  });
  return index + 1;
}

describe('măsurarea căutării în cărțile structurate', () => {
  it('indexează fragmentele disponibile și răspunde cu acuratețe la cazurile acoperite', () => {
    expect(CHUNKS.length).toBeGreaterThan(20);
    if (availableCases.length === 0) return;
    const ranks = availableCases.map(rankOfAnswer);
    const hits = ranks.filter((r) => r > 0).length / ranks.length;
    expect(hits).toBeGreaterThanOrEqual(0.75);
  });
});
