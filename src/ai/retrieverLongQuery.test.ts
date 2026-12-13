/**
 * Întrebări lungi, în limbaj natural, pe textul structurat din Kumar (.studyx.json), cu vectorii locali.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { embedTextLocal } from './embeddings';
import { rankChunks, type RankableChunk } from './retriever';
import { takePrebuiltChunks } from './pageMarkers';
import { filterRelevantChunks } from '../components/ai-chat/retrievalQuery';
import { bundledBookText } from '../lib/bookText';

const SOURCE = 'Kumar și Clark – Medicină Clinică.pdf';

let CHUNKS: RankableChunk[] = [];

beforeAll(async () => {
  const text = await bundledBookText('K');
  const prebuilt = takePrebuiltChunks(text) ?? [];
  CHUNKS = prebuilt.map((chunk) => ({
    ...chunk,
    topic: 'Kumar',
    source: SOURCE,
    sourceId: 'kumar',
    embedding: embedTextLocal(chunk.text),
  }));
}, 30000);

function search(query: string) {
  return filterRelevantChunks(rankChunks(query, CHUNKS, embedTextLocal(query), null, 5, { rezidentiat: true }));
}

describe('întrebări lungi pe Kumar cu vectori locali', () => {
  it('sepsis: pachetul Sepsis Six și antibioterapia empirică la o oră', () => {
    const results = search('Ce conține pachetul de îngrijiri Sepsis Six și în cât timp se administrează antibioterapia empirică?');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].text).toMatch(/sepsis|antibiot/i);
  });

  it('șoc septic și dezechilibre acido-bazice: întrebările cu multe cuvinte generale găsesc capitolul corect', () => {
    const results = search('Explică-mi șocul septic din Kumar: definiție, disfuncție de organ și tratament');
    expect(results.length).toBeGreaterThanOrEqual(2);
    expect(results.some((chunk) => /septic|sepsis/i.test(chunk.text))).toBe(true);
  });

  it('dezechilibre acido-bazice: acidoza metabolică aduce fragmente din Cap. 9', () => {
    const results = search('Cum se clasifică și cum se evaluează acidoza metabolică cu gaură anionică?');
    expect(results.length).toBeGreaterThan(0);
    expect(results.some((chunk) => /acidoz|anionic/i.test(chunk.text))).toBe(true);
  });

  it('o întrebare fără legătură cu medicina nu primește fragmente', () => {
    expect(search('Spune-mi o glumă')).toEqual([]);
  });
});

describe('cartea numită în întrebare', () => {
  it('„din Kumar”, „Lawrence”, „Sinopsis” sunt recunoscute; două cărți sau niciuna nu aleg nimic', async () => {
    const { bookNamedIn } = await import('./retriever');
    expect(bookNamedIn('Explică-mi guta din Kumar')).toBe('K');
    expect(bookNamedIn('ce spune Lawrence despre hernii')).toBe('L');
    expect(bookNamedIn('în Sinopsisul de medicină')).toBe('S');
    expect(bookNamedIn('compară Kumar și Lawrence')).toBeNull();
    expect(bookNamedIn('tratamentul gutei')).toBeNull();
  });
});
