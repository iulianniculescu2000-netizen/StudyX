import {
  getTauriBookSearch,
  type BookPageInput,
  type BookSearchHit,
} from '../desktop/tauriBridge';
import { loadBookPages } from './bookText';
import { topicTitlesForPages } from './curriculum';

export type BundledBookCode = 'K' | 'L' | 'S';

const BUNDLED_BOOK_CODES: readonly BundledBookCode[] = ['K', 'L', 'S'];

let indexInFlight: Promise<void> | null = null;

/**
 * Ensures all bundled books ('K', 'L', 'S') are indexed in the native Rust FTS store.
 * Concurrent calls share a single in-flight promise. No-op outside Tauri.
 */
export function ensureBundledBooksIndexed(): Promise<void> {
  const bridge = getTauriBookSearch();
  if (!bridge) return Promise.resolve();
  if (indexInFlight) return indexInFlight;

  indexInFlight = (async () => {
    try {
      const status = await bridge.bookSearchStatus();
      const pageCountByBook = new Map(
        status.books.map((entry) => [entry.bookCode, entry.pageCount]),
      );

      for (const code of BUNDLED_BOOK_CODES) {
        const count = pageCountByBook.get(code) ?? 0;
        if (count > 0) continue;

        const rawPages = await loadBookPages(code);
        const pages: BookPageInput[] = rawPages.map((body, idx) => {
          const pageNum = idx + 1;
          const heading = topicTitlesForPages(code, pageNum, pageNum).join(' / ');
          return { pageNum, heading, body };
        });

        await bridge.bookSearchIndexPages(code, pages);
      }
    } finally {
      indexInFlight = null;
    }
  })();

  return indexInFlight;
}

/**
 * Queries the native Rust book search index.
 * Returns `null` when running outside Tauri.
 */
export async function searchBooksNative(
  query: string,
  opts?: { bookCode?: BundledBookCode; limit?: number },
): Promise<BookSearchHit[] | null> {
  const bridge = getTauriBookSearch();
  if (!bridge) return null;

  await ensureBundledBooksIndexed();
  return bridge.bookSearchQuery(query, opts?.bookCode, opts?.limit);
}
