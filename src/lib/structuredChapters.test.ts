import { describe, expect, it } from 'vitest';
import {
  buildStructuredBookPages,
  buildStructuredChunks,
  collectExtraStructuredPages,
  formatStructuredBlock,
  formatStructuredPage,
  loadStructuredChapters,
  printedToPdfPageMap,
  unpackStructuredChapters,
  type StructuredChapterJson,
} from './structuredChapters';

describe('structuredChapters', () => {
  it('formats all 6 block types (including heading) cleanly for AI retrieval', () => {
    expect(formatStructuredBlock({ type: 'heading', level: 1, text: 'Sepsisul' })).toBe('# Sepsisul');
    expect(formatStructuredBlock({ type: 'heading', level: 3, text: 'Anamneza' })).toBe('### Anamneza');
    expect(formatStructuredBlock({ type: 'paragraph', text: '  Text clinic.  ' })).toBe('Text clinic.');
    expect(formatStructuredBlock({ type: 'list', ordered: false, items: ['A', 'B'] })).toBe('- A\n- B');
    expect(formatStructuredBlock({ type: 'list', ordered: true, items: ['Unu', 'Doi'] })).toBe('1. Unu\n2. Doi');
    expect(
      formatStructuredBlock({
        type: 'table',
        code: 'Cadranul 8.1',
        title: 'Anamneza',
        headers: ['Categorie', 'Elemente'],
        rows: [['Simptome', 'Febră\nFrisoane']],
      }),
    ).toBe('### Cadranul 8.1: Anamneza\n| Categorie | Elemente |\n| --- | --- |\n| Simptome | Febră / Frisoane |');
    expect(
      formatStructuredBlock({ type: 'callout', code: 'Caseta 1', title: 'De reținut', text: 'Sepsisul este o urgență.' }),
    ).toBe('> **Caseta 1 — De reținut**\n> Sepsisul este o urgență.');
    expect(
      formatStructuredBlock({ type: 'figure_caption', code: 'Fig. 8.1', text: 'Abordarea pacientului.' }),
    ).toBe('**Fig. 8.1:** Abordarea pacientului.');
  });

  it('includes trailing activeSectionPath heading unless first block already matches it', () => {
    expect(
      formatStructuredPage({
        pdfPage: 1,
        bookPage: 151,
        activeSectionPath: ['Sepsis', 'Anamneza'],
        blocks: [{ type: 'paragraph', text: 'Conținut.' }],
      }),
    ).toBe('## Anamneza\n\nConținut.');

    expect(
      formatStructuredPage({
        pdfPage: 1,
        bookPage: 151,
        activeSectionPath: ['Sepsis', 'Anamneza'],
        blocks: [
          { type: 'heading', level: 3, text: 'Anamneza' },
          { type: 'paragraph', text: 'Conținut.' },
        ],
      }),
    ).toBe('### Anamneza\n\nConținut.');
  });

  it('unpacks both single chapters and multi-chapter bundles', () => {
    const ch: StructuredChapterJson = {
      schemaVersion: '1.0',
      book: { preset: 'kumar' },
      chapter: { id: 'c1', title: 'Cap' },
      pages: [],
    };
    expect(unpackStructuredChapters(ch)).toEqual([ch]);
    expect(unpackStructuredChapters({ schemaVersion: '1.0', bundleTitle: 'Pachet', chapters: [ch, ch] })).toHaveLength(2);
  });

  it('maps Kumar printed pages for Cap 8 (151-168) and Cap 9 (172-190) and merges shared boundary pages', () => {
    const map = printedToPdfPageMap('K');
    expect(map.get(151)).toBeGreaterThan(0);
    expect(map.get(157)).toBeGreaterThan(0);
    expect(map.get(172)).toBeGreaterThan(0);
    expect(map.get(190)).toBeGreaterThan(0);

    const targetPdfPage = map.get(157)!;
    const chA: StructuredChapterJson = {
      schemaVersion: '1.0',
      book: { preset: 'kumar' },
      chapter: { id: 'cap8-02', title: 'Recunoaștere' },
      pages: [{ pdfPage: 7, bookPage: 157, blocks: [{ type: 'paragraph', text: 'Prima jumătate p.157.' }] }],
    };
    const chB: StructuredChapterJson = {
      schemaVersion: '1.0',
      book: { preset: 'kumar' },
      chapter: { id: 'cap8-03', title: 'Tratament' },
      pages: [{ pdfPage: 7, bookPage: 157, blocks: [{ type: 'paragraph', text: 'A doua jumătate p.157.' }] }],
    };

    const result = buildStructuredBookPages('K', [chA, chB]);
    expect(result).toHaveLength(targetPdfPage);
    expect(result[targetPdfPage - 1]).toBe('Prima jumătate p.157.\n\nA doua jumătate p.157.');
    expect(result[0]).toBe('');
  });

  it('loads all 11 Kumar chapters, exposes missing-PDF pages (p. 195-202 EAB), and builds prebuilt chunks', async () => {
    const chapters = await loadStructuredChapters('K');
    expect(chapters).toHaveLength(11);
    expect(chapters.some((c) => c.chapter.id === 'kumar-cap8-sepsis-complet')).toBe(true);
    expect(chapters.some((c) => c.chapter.id === 'kumar-cap9-apa-electroliti-eab-complet')).toBe(true);
    expect(chapters.some((c) => c.chapter.id === 'kumar-cap16-hematologie-complet')).toBe(true);
    expect(chapters.some((c) => c.chapter.id === 'kumar-cap30-cardiologie-complet')).toBe(true);

    const extras = collectExtraStructuredPages('K', chapters);
    for (const p of [195, 196, 197, 198, 199, 200, 201, 202]) {
      expect(extras.some((e) => e.printed === p)).toBe(true);
    }

    const pages = buildStructuredBookPages('K', chapters);
    const chunks = buildStructuredChunks('K', chapters, 'Kumar', pages.length);
    expect(chunks.length).toBeGreaterThan(500);
    expect(chunks.some((c) => c.chapter?.includes('Cap. 8') && typeof c.page === 'number' && c.printedPage !== undefined)).toBe(true);
    expect(chunks.some((c) => c.printedPage === 195 && typeof c.page === 'number' && c.page > pages.length)).toBe(true);
  }, 30000);
});
