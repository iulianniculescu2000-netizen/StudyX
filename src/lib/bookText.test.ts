import { describe, expect, it } from 'vitest';
import { pageHoldingExcerpt } from './bookText';

describe('bundledBookText (exclusiv din pachetele structurate .studyx.json)', () => {
  it('întoarce fragmentele structurate pentru Kumar (Cap. 8–9), cu pagini mapate și curățate', async () => {
    const { bundledBookText, loadBookPages } = await import('./bookText');
    const { takePrebuiltChunks, PAGE_MARK } = await import('../ai/pageMarkers');
    const pages = await loadBookPages('K');
    expect(pages.length).toBeGreaterThan(0);

    const text = await bundledBookText('K');
    expect(text).not.toContain(PAGE_MARK);
    expect(text).toBe(text.trim());

    const chunks = takePrebuiltChunks(text);
    expect(chunks).not.toBeNull();
    expect(chunks!.length).toBeGreaterThan(20);
    expect(chunks!.some((chunk) => chunk.text.toLowerCase().includes('sepsis'))).toBe(true);
    expect(chunks!.some((chunk) => chunk.chapter?.includes('Cap. 9'))).toBe(true);
    // o singură dată: a doua cerere nu mai găsește nimic
    expect(takePrebuiltChunks(text)).toBeNull();
  }, 30000);

  it('întoarce gol pentru cărțile fără pachete structurate adăugate încă (Lawrence, Sinopsis)', async () => {
    const { bundledBookText, loadBookPages } = await import('./bookText');
    await expect(loadBookPages('L')).resolves.toEqual([]);
    await expect(loadBookPages('S')).resolves.toEqual([]);
    await expect(bundledBookText('L')).resolves.toBe('');
    await expect(bundledBookText('S')).resolves.toBe('');
  });

  it('extraPageAt rezolvă paginile din pachetele Kumar absente din PDF (de ex. EAB)', async () => {
    const { extraPageAt, loadBookPages } = await import('./bookText');
    const base = (await loadBookPages('K')).length;
    await expect(extraPageAt('K', base)).resolves.toBeNull();
    const firstExtra = await extraPageAt('K', base + 1);
    expect(firstExtra).not.toBeNull();
    expect(typeof firstExtra!.printed).toBe('number');
    expect(firstExtra!.text.trim().length).toBeGreaterThan(50);
    await expect(extraPageAt('K', 9999)).resolves.toBeNull();
    await expect(extraPageAt('L', 1)).resolves.toBeNull();
  }, 30000);
});

describe('pageHoldingExcerpt', () => {
  const pages = ['Introducere în artrite și alte boli.', 'Metotrexatul este tratamentul de fond de referință în poliartrita reumatoidă.', 'Alte medicamente.'];
  it('alege pagina din interval care conține textul', () => {
    expect(pageHoldingExcerpt(pages, 1, 3, 'tratamentul de fond de referință în poliartrita')).toBe(2);
  });
  it('rămâne la prima pagină fără potrivire sau fără interval', () => {
    expect(pageHoldingExcerpt(pages, 1, 3, 'text care nu apare nicăieri aici')).toBe(1);
    expect(pageHoldingExcerpt(pages, 2, 2, 'tratamentul de fond de referință')).toBe(2);
  });
});
