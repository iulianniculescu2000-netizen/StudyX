import { basePlan } from './curriculum';
import { parsePageRange, parsePrintedPages, type BookCode } from './bookPages';

export type StructuredBlock =
  | { id?: string; type: 'heading'; level?: number; text: string }
  | { id?: string; type: 'paragraph'; text: string }
  | { id?: string; type: 'list'; ordered?: boolean; items: string[] }
  | { id?: string; type: 'table'; code?: string; title?: string; headers?: string[]; rows: string[][] }
  | { id?: string; type: 'callout'; code?: string; title?: string; text: string }
  | { id?: string; type: 'figure_caption'; code?: string; text: string };

export interface StructuredPage {
  pdfPage: number;
  bookPage: number;
  citation?: string;
  activeSectionPath?: string[];
  blocks: StructuredBlock[];
}

export interface StructuredChapterJson {
  schemaVersion: string;
  book: {
    preset: 'kumar' | 'lawrence' | 'sinopsis';
    name?: string;
    citationName?: string;
  };
  chapter: {
    id: string;
    title: string;
    chapterNumber?: string;
    bookPageStart?: number;
    bookPageEnd?: number;
  };
  pages: StructuredPage[];
}

export interface StructuredChapterBundle {
  schemaVersion: string;
  bundleTitle?: string;
  chapters: StructuredChapterJson[];
}

export type StructuredChapterFile = StructuredChapterJson | StructuredChapterBundle;

const PRESET_TO_BOOK: Record<'kumar' | 'lawrence' | 'sinopsis', BookCode> = {
  kumar: 'K',
  lawrence: 'L',
  sinopsis: 'S',
};

const CHAPTER_LOADERS = import.meta.glob<{ default: StructuredChapterFile }>(
  '../data/rezidentiat/chapters/**/*.json',
);

const chapterCache = new Map<BookCode, Promise<StructuredChapterJson[]>>();

function cleanCell(value: string): string {
  return value.replace(/\r?\n+/g, ' / ').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
}

/** Unpacks either a single-chapter JSON or a multi-chapter bundle (`{ chapters: [...] }`). */
export function unpackStructuredChapters(data: StructuredChapterFile): StructuredChapterJson[] {
  if ('chapters' in data && Array.isArray(data.chapters)) {
    return data.chapters;
  }
  return [data as StructuredChapterJson];
}

/** Formats a single typed block from a structured chapter JSON into clean Markdown/text for AI retrieval. */
export function formatStructuredBlock(block: StructuredBlock): string {
  switch (block.type) {
    case 'heading': {
      const level = Math.min(4, Math.max(1, block.level ?? 2));
      return `${'#'.repeat(level)} ${block.text.trim()}`;
    }

    case 'paragraph':
      return block.text.trim();

    case 'list':
      return block.items
        .map((item, idx) => `${block.ordered ? `${idx + 1}.` : '-'} ${item.trim()}`)
        .filter((line) => line.length > 2)
        .join('\n');

    case 'table': {
      const heading = [block.code, block.title].filter(Boolean).join(': ');
      const headers = (block.headers ?? []).map(cleanCell);
      const rows = block.rows.map((row) => row.map(cleanCell));
      const lines: string[] = [];
      if (heading) lines.push(`### ${heading}`);
      if (headers.length > 0) {
        lines.push(`| ${headers.join(' | ')} |`);
        lines.push(`| ${headers.map(() => '---').join(' | ')} |`);
      }
      for (const row of rows) {
        lines.push(`| ${row.join(' | ')} |`);
      }
      return lines.join('\n');
    }

    case 'callout': {
      const header = [block.code, block.title].filter(Boolean).join(' — ');
      const body = block.text.trim();
      if (!header) return `> ${body}`;
      return `> **${header}**\n> ${body}`;
    }

    case 'figure_caption':
      return block.code ? `**${block.code}:** ${block.text.trim()}` : block.text.trim();
  }
}

/** Formats a single structured page, preserving its trailing section heading and all typed blocks. */
export function formatStructuredPage(page: StructuredPage): string {
  const parts: string[] = [];
  const heading = page.activeSectionPath?.at(-1)?.trim();
  const firstBlock = page.blocks[0];
  const firstIsSameHeading =
    firstBlock?.type === 'heading' &&
    heading !== undefined &&
    firstBlock.text.trim().toLowerCase() === heading.toLowerCase();

  if (heading && !firstIsSameHeading) parts.push(`## ${heading}`);
  for (const block of page.blocks) {
    const formatted = formatStructuredBlock(block);
    if (formatted) parts.push(formatted);
  }
  return parts.join('\n\n').trim();
}

/** Maps printed book page numbers (`bookPage`) to 1-based compiled PDF page indices from `basePlan()`. */
export function printedToPdfPageMap(book: BookCode): Map<number, number> {
  const map = new Map<number, number>();
  for (const topic of basePlan().topics) {
    if (topic.book !== book) continue;
    const printed = parsePrintedPages(topic.src);
    const pdf = parsePageRange(topic.pdf);
    if (!printed || !pdf) continue;

    const printedLen = printed.last - printed.first;
    const pdfLen = pdf.last - pdf.first;
    if (printedLen === pdfLen) {
      for (let offset = 0; offset <= printedLen; offset += 1) {
        map.set(printed.first + offset, pdf.first + offset);
      }
    } else {
      map.set(printed.first, pdf.first);
      map.set(printed.last, pdf.last);
    }
  }
  return map;
}

/**
 * Overlays structured chapter pages onto the book's base `pages.json` array.
 * Sub-chapters that share a boundary printed page (e.g. p. 157, 177, 181) are merged in order.
 * Pages without a structured JSON match keep their original text as fallback.
 */
export function applyStructuredChapters(
  book: BookCode,
  basePages: readonly string[],
  chapters: readonly StructuredChapterJson[],
): string[] {
  if (chapters.length === 0) return [...basePages];
  const out = [...basePages];
  const pageMap = printedToPdfPageMap(book);
  const grouped = new Map<number, string[]>();

  for (const chapter of chapters) {
    for (const page of chapter.pages) {
      const pdfPage = pageMap.get(page.bookPage);
      if (!pdfPage || pdfPage < 1 || pdfPage > out.length) continue;
      const formatted = formatStructuredPage(page);
      if (!formatted) continue;
      const existing = grouped.get(pdfPage);
      if (!existing) {
        grouped.set(pdfPage, [formatted]);
      } else if (!existing.includes(formatted)) {
        existing.push(formatted);
      }
    }
  }

  for (const [pdfPage, parts] of grouped.entries()) {
    out[pdfPage - 1] = parts.join('\n\n');
  }
  return out;
}

/**
 * Returns formatted pages whose printed `bookPage` is missing from the compiled PDF
 * (e.g., Kumar Cap. 9 EAB p. 195–202) so `bookText.ts` can still index them for AI retrieval.
 */
export function collectExtraStructuredPages(
  book: BookCode,
  chapters: readonly StructuredChapterJson[],
): Array<{ printed: number; text: string }> {
  if (chapters.length === 0) return [];
  const pageMap = printedToPdfPageMap(book);
  const grouped = new Map<number, string[]>();

  for (const chapter of chapters) {
    for (const page of chapter.pages) {
      if (pageMap.has(page.bookPage)) continue;
      const formatted = formatStructuredPage(page);
      if (!formatted) continue;
      const existing = grouped.get(page.bookPage);
      if (!existing) {
        grouped.set(page.bookPage, [formatted]);
      } else if (!existing.includes(formatted)) {
        existing.push(formatted);
      }
    }
  }

  return Array.from(grouped.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([printed, parts]) => ({ printed, text: parts.join('\n\n') }));
}

/** Lazily loads all structured chapter JSONs belonging to a book (`K` / `L` / `S`), cached per book. */
export function loadStructuredChapters(book: BookCode): Promise<StructuredChapterJson[]> {
  const cached = chapterCache.get(book);
  if (cached) return cached;

  const promise = Promise.all(
    Object.entries(CHAPTER_LOADERS).map(async ([path, loader]) => {
      const mod = await loader();
      const raw = mod.default ?? (mod as unknown as StructuredChapterFile);
      const pathBook: BookCode | undefined = path.includes('/kumar/')
        ? 'K'
        : path.includes('/lawrence/')
          ? 'L'
          : path.includes('/sinopsis/')
            ? 'S'
            : undefined;
      return unpackStructuredChapters(raw).filter((ch) => {
        const presetBook = ch?.book?.preset ? PRESET_TO_BOOK[ch.book.preset] : undefined;
        return (presetBook ?? pathBook) === book;
      });
    }),
  ).then((groups) => groups.flat());

  chapterCache.set(book, promise);
  promise.catch(() => chapterCache.delete(book));
  return promise;
}
