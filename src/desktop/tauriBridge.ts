import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';

export interface SearchDocInput {
  docId: string;
  kind: string;
  title: string;
  body: string;
}

export interface FtsSearchHit {
  docId: string;
  kind: string;
  title: string;
  snippet: string;
  score: number;
}

export interface DbStats {
  namespaceCount: number;
  searchDocCount: number;
  dbBytes: number;
  journalMode: string;
}

export interface TauriDbBridge {
  dbFtsUpsert: (profileId: string, docs: SearchDocInput[]) => Promise<number>;
  dbFtsSearch: (profileId: string, query: string, limit?: number) => Promise<FtsSearchHit[]>;
  dbStats: () => Promise<DbStats>;
}

export interface BookPageInput {
  pageNum: number;
  heading: string;
  body: string;
}

export interface BookSearchHit {
  bookCode: string;
  pageNum: number;
  heading: string;
  snippet: string;
  score: number;
}

export interface BookIndexEntry {
  bookCode: string;
  pageCount: number;
  updatedAt: number;
}

export interface BookSearchStatus {
  books: BookIndexEntry[];
  totalPages: number;
}

export interface TauriBookSearchBridge {
  bookSearchIndexPages: (bookCode: string, pages: BookPageInput[]) => Promise<number>;
  bookSearchQuery: (
    query: string,
    bookCode?: string | null,
    limit?: number,
  ) => Promise<BookSearchHit[]>;
  bookSearchStatus: () => Promise<BookSearchStatus>;
}

export interface PdfMetadata {
  pageCount: number;
  title: string | null;
  fileBytes: number;
}

export interface PdfPageText {
  pageNum: number;
  text: string;
}

export interface TauriPdfBridge {
  pdfInspectPath: (filePath: string) => Promise<PdfMetadata>;
  pdfExtractPages: (filePath: string, fromPage?: number, toPage?: number) => Promise<PdfPageText[]>;
}

export interface VectorEntryInput {
  pageNum: number;
  vector?: number[];
  text?: string;
}

export interface HybridSearchHit {
  bookCode: string;
  pageNum: number;
  heading: string;
  snippet: string;
  score: number;
  bm25Rank: number | null;
  vectorRank: number | null;
}

export interface VectorStatus {
  totalVectors: number;
  models: string[];
}

export interface TauriHybridSearchBridge {
  bookVectorUpsert: (
    bookCode: string,
    model: string,
    entries: VectorEntryInput[],
  ) => Promise<number>;
  bookHybridSearch: (
    query: string,
    queryVector?: number[] | null,
    bookCode?: string | null,
    model?: string,
    limit?: number,
  ) => Promise<HybridSearchHit[]>;
  bookVectorStatus: () => Promise<VectorStatus>;
}

const tauriDb: TauriDbBridge = {
  dbFtsUpsert: (profileId, docs) => invoke<number>('db_fts_upsert', { profileId, docs }),
  dbFtsSearch: (profileId, query, limit) =>
    invoke<FtsSearchHit[]>('db_fts_search', { profileId, query, limit }),
  dbStats: () => invoke<DbStats>('db_stats'),
};

export function getTauriDb(): TauriDbBridge | null {
  if (typeof window === 'undefined' || !('__TAURI_INTERNALS__' in window)) {
    return null;
  }
  const api = window.electronAPI as TauriElectronAPI | undefined;
  if (
    api &&
    typeof api.dbFtsUpsert === 'function' &&
    typeof api.dbFtsSearch === 'function' &&
    typeof api.dbStats === 'function'
  ) {
    return {
      dbFtsUpsert: api.dbFtsUpsert,
      dbFtsSearch: api.dbFtsSearch,
      dbStats: api.dbStats,
    };
  }
  return tauriDb;
}

const tauriBookSearch: TauriBookSearchBridge = {
  bookSearchIndexPages: (bookCode, pages) =>
    invoke<number>('book_search_index_pages', { bookCode, pages }),
  bookSearchQuery: (query, bookCode, limit) =>
    invoke<BookSearchHit[]>('book_search_query', {
      query,
      bookCode: bookCode ?? null,
      limit,
    }),
  bookSearchStatus: () => invoke<BookSearchStatus>('book_search_status'),
};

export function getTauriBookSearch(): TauriBookSearchBridge | null {
  if (typeof window === 'undefined' || !('__TAURI_INTERNALS__' in window)) {
    return null;
  }
  const api = window.electronAPI as TauriElectronAPI | undefined;
  if (
    api &&
    typeof api.bookSearchIndexPages === 'function' &&
    typeof api.bookSearchQuery === 'function' &&
    typeof api.bookSearchStatus === 'function'
  ) {
    return {
      bookSearchIndexPages: api.bookSearchIndexPages,
      bookSearchQuery: api.bookSearchQuery,
      bookSearchStatus: api.bookSearchStatus,
    };
  }
  return tauriBookSearch;
}

const tauriPdf: TauriPdfBridge = {
  pdfInspectPath: (filePath) => invoke<PdfMetadata>('pdf_inspect_path', { filePath }),
  pdfExtractPages: (filePath, fromPage, toPage) =>
    invoke<PdfPageText[]>('pdf_extract_pages', { filePath, fromPage, toPage }),
};

export function getTauriPdf(): TauriPdfBridge | null {
  if (typeof window === 'undefined' || !('__TAURI_INTERNALS__' in window)) {
    return null;
  }
  const api = window.electronAPI as TauriElectronAPI | undefined;
  if (
    api &&
    typeof api.pdfInspectPath === 'function' &&
    typeof api.pdfExtractPages === 'function'
  ) {
    return {
      pdfInspectPath: api.pdfInspectPath,
      pdfExtractPages: api.pdfExtractPages,
    };
  }
  return tauriPdf;
}

const tauriHybridSearch: TauriHybridSearchBridge = {
  bookVectorUpsert: (bookCode, model, entries) =>
    invoke<number>('book_vector_upsert', { bookCode, model, entries }),
  bookHybridSearch: (query, queryVector, bookCode, model, limit) =>
    invoke<HybridSearchHit[]>('book_hybrid_search', {
      query,
      queryVector: queryVector ?? null,
      bookCode: bookCode ?? null,
      model,
      limit,
    }),
  bookVectorStatus: () => invoke<VectorStatus>('book_vector_status'),
};

export function getTauriHybridSearch(): TauriHybridSearchBridge | null {
  if (typeof window === 'undefined' || !('__TAURI_INTERNALS__' in window)) {
    return null;
  }
  const api = window.electronAPI as TauriElectronAPI | undefined;
  if (
    api &&
    typeof api.bookVectorUpsert === 'function' &&
    typeof api.bookHybridSearch === 'function' &&
    typeof api.bookVectorStatus === 'function'
  ) {
    return {
      bookVectorUpsert: api.bookVectorUpsert,
      bookHybridSearch: api.bookHybridSearch,
      bookVectorStatus: api.bookVectorStatus,
    };
  }
  return tauriHybridSearch;
}

type ElectronAPIBase = NonNullable<Window['electronAPI']>;

interface TauriElectronAPI extends ElectronAPIBase {
  setTheme: (payload: { mode: string; resolved: string; background: string }) => void;
  organizareReadPdf: (root: string, relPath: string) => Promise<ArrayBuffer>;
  organizareListPdfs: (root: string, sub?: string) => Promise<string[]>;
  dbFtsUpsert?: (profileId: string, docs: SearchDocInput[]) => Promise<number>;
  dbFtsSearch?: (profileId: string, query: string, limit?: number) => Promise<FtsSearchHit[]>;
  dbStats?: () => Promise<DbStats>;
  bookSearchIndexPages?: (bookCode: string, pages: BookPageInput[]) => Promise<number>;
  bookSearchQuery?: (
    query: string,
    bookCode?: string | null,
    limit?: number,
  ) => Promise<BookSearchHit[]>;
  bookSearchStatus?: () => Promise<BookSearchStatus>;
  pdfInspectPath?: (filePath: string) => Promise<PdfMetadata>;
  pdfExtractPages?: (
    filePath: string,
    fromPage?: number,
    toPage?: number,
  ) => Promise<PdfPageText[]>;
  bookVectorUpsert?: (
    bookCode: string,
    model: string,
    entries: VectorEntryInput[],
  ) => Promise<number>;
  bookHybridSearch?: (
    query: string,
    queryVector?: number[] | null,
    bookCode?: string | null,
    model?: string,
    limit?: number,
  ) => Promise<HybridSearchHit[]>;
  bookVectorStatus?: () => Promise<VectorStatus>;
}

function listenSync<T>(eventName: string, handler: (payload: T) => void): () => void {
  let disposed = false;
  let unlisten: (() => void) | undefined;
  void listen<T>(eventName, (event) => {
    if (!disposed) handler(event.payload);
  }).then((fn) => {
    if (disposed) fn();
    else unlisten = fn;
  });
  return () => {
    disposed = true;
    unlisten?.();
  };
}

if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window && !window.electronAPI) {
  document.documentElement.dataset.shell = 'tauri';

  const win = getCurrentWindow();
  const droppedPathsByName = new Map<string, string>();

  void win.onDragDropEvent((event) => {
    if (event.payload.type === 'drop' || event.payload.type === 'enter') {
      for (const fullPath of event.payload.paths) {
        const name = fullPath.split(/[\\/]/).pop();
        if (name) droppedPathsByName.set(name, fullPath);
      }
    }
  });

  let currentZoom = (() => {
    try {
      const raw = Number(localStorage.getItem('studyx_zoom_factor') || '1');
      return Number.isFinite(raw) && raw > 0 ? raw : 1;
    } catch {
      return 1;
    }
  })();

  const api: TauriElectronAPI = {
    // Window controls
    minimize: () => {
      void win.minimize();
    },
    maximize: () => {
      void win.toggleMaximize();
    },
    close: () => {
      void win.close();
    },
    destroy: () => {
      void invoke('destroy_window');
    },
    isMaximized: () => win.isMaximized(),
    onMaximized: (cb) => {
      let disposed = false;
      let unlisten: (() => void) | undefined;
      void win
        .onResized(() => {
          if (disposed) return;
          void win.isMaximized().then((maximized) => {
            if (!disposed) cb(maximized);
          });
        })
        .then((fn) => {
          if (disposed) fn();
          else unlisten = fn;
        });
      return () => {
        disposed = true;
        unlisten?.();
      };
    },

    // Zoom
    getZoomFactor: () => currentZoom,
    setZoomFactor: (factor) => {
      if (typeof factor !== 'number' || !Number.isFinite(factor) || factor <= 0) return;
      currentZoom = factor;
      try {
        localStorage.setItem('studyx_zoom_factor', String(factor));
      } catch {
        /* ignore */
      }
      void invoke('set_zoom_factor', { factor });
    },

    // Theme & ready
    setTheme: (payload) => {
      const p = payload as { mode?: string; resolved?: string } | undefined;
      const isDark = p?.resolved
        ? p.resolved !== 'light'
        : p?.mode === 'dark' || document.documentElement.dataset.theme === 'dark';
      void invoke('set_theme', { isDark });
    },
    appReady: () => {
      void invoke('app_ready');
    },
    isElectron: true,

    // Dialogs & files
    openJsonFiles: () => invoke('open_json_files'),
    openImageFile: () => invoke('open_image_file'),
    readOCRPath: (path) => invoke('read_ocr_path', { filePath: path }),
    openPdfFile: () => invoke('open_pdf_file'),
    getPathForFile: (file) => droppedPathsByName.get(file.name) ?? '',
    readPdfPath: (path) => invoke('read_pdf_path', { filePath: path }),
    readPdfBuffer: (buffer) =>
      invoke('read_pdf_buffer', { buffer: Array.from(new Uint8Array(buffer)) }),
    openDocxFile: () => invoke('open_docx_file'),
    readDocxPath: (path) => invoke('read_docx_path', { filePath: path }),
    saveFile: (opts) =>
      invoke('save_file', { defaultPath: opts?.defaultPath, content: opts?.content }),
    saveCsvFile: (opts) =>
      invoke('save_csv_file', { defaultPath: opts?.defaultPath, content: opts?.content }),

    // Organizare
    organizarePickRoot: () => invoke('organizare_pick_root'),
    organizareOpen: (root, relPath) => invoke('organizare_open', { root, relPath }),
    organizareReadPdf: (root, relPath) =>
      invoke<ArrayBuffer>('organizare_read_pdf', { root, relPath }),
    organizareListPdfs: (root, sub) => invoke<string[]>('organizare_list_pdfs', { root, sub }),
    organizareResolveRoot: (root, expected) =>
      invoke('organizare_resolve_root', { root, expected }),
    organizareDetectRoot: (expected) => invoke('organizare_detect_root', { expected }),
    organizareRootGet: (profileId) => invoke('organizare_root_get', { profileId }),
    organizareRootSet: (profileId, root) => invoke('organizare_root_set', { profileId, root }),

    // Updater
    updaterCheck: () => invoke('updater_check'),
    updaterDownload: (manifest) => invoke('updater_download', { manifest }),
    updaterRestart: () => {
      void invoke('updater_restart');
    },
    updaterInstallDownloaded: (installerPath) =>
      invoke('updater_install_downloaded', { installerPath }),
    updaterGetVersion: () => invoke('updater_get_version'),
    onUpdateProgress: (cb) =>
      listenSync<{ percent: number; file: string; received?: number; total?: number }>(
        'updater:progress',
        cb,
      ),

    // Security / Notify / Lifecycle / Storage
    setContentProtection: (enabled) => invoke('set_content_protection', { enabled }),
    notify: (opts) => invoke('notify_show', { title: opts?.title, body: opts?.body }),
    hardReset: () => invoke('hard_reset'),
    autoBackup: (data, kind) => invoke('auto_backup', { data, kind }),
    storageSave: (profileId, namespace, serialized) =>
      invoke('storage_save', { profileId, namespace, serialized }),
    storageLoad: (profileId, namespace) => invoke('storage_load', { profileId, namespace }),
    storageDeleteProfile: (profileId) => invoke('storage_delete_profile', { profileId }),
    ...tauriDb,
    ...tauriBookSearch,
    ...tauriPdf,
    ...tauriHybridSearch,
    onAppClose: (cb) => listenSync<void>('app:request-close', () => cb()),

    // Copilot
    copilotStatus: (options) => invoke('copilot_status', { options: options ?? {} }),
    copilotStream: async (payload, onDelta) => {
      const requestId = typeof payload?.requestId === 'string' ? payload.requestId : '';
      const hasCallback = Boolean(requestId && typeof onDelta === 'function');
      let unlisten: (() => void) | undefined;
      if (hasCallback && onDelta) {
        unlisten = await listen<{ requestId?: string; type?: string; deltaContent?: string }>(
          'copilot:stream-event',
          (event) => {
            const data = event.payload;
            if (!data || data.requestId !== requestId) return;
            if (data.type === 'delta' && typeof data.deltaContent === 'string') {
              try {
                onDelta(data.deltaContent);
              } catch {
                // ignore callback failure
              }
            }
          },
        );
      }
      try {
        return await invoke('copilot_stream', { payload });
      } finally {
        unlisten?.();
      }
    },
    copilotAbort: (requestId) => invoke('copilot_abort', { requestId }),
    copilotSwitchAccount: (accountKey) => invoke('copilot_switch_account', { accountKey }),
    copilotLoginStart: () => invoke('copilot_login_start'),
    copilotLoginCancel: () => invoke('copilot_login_cancel'),
    copilotLoginOpenPage: () => invoke('copilot_login_open_page'),
    copilotOnLoginEvent: (cb) =>
      listenSync<{ type?: string; error?: string }>('copilot:login-event', (data) => {
        if (!data || (data.type !== 'done' && data.type !== 'error')) return;
        try {
          cb({ type: data.type, ...(typeof data.error === 'string' ? { error: data.error } : {}) });
        } catch {
          // ignore callback failure
        }
      }),
    copilotDisconnect: () => invoke('copilot_disconnect'),
  };

  window.electronAPI = api;
}
