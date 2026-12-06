import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, BookOpen, ChevronRight, Layers, Play, Search, X } from 'lucide-react';
import { useTheme } from '../../theme/ThemeContext';
import { useFolderStore } from '../../store/folderStore';
import { useQuizStore } from '../../store/quizStore';
import { useStatsStore } from '../../store/statsStore';
import { findRezidentiatRootFolder } from '../../lib/rezidentiatRoot';
import { isFlashcardDeck } from '../../lib/deckKind';
import { plural } from '../../lib/plural';
import { useAdaptiveMotion } from '../../hooks/useAdaptiveMotion';
import { drillVariants, staggerStyle } from '../../motion';
import type { Folder, Quiz, QuizColor } from '../../types';

const ACCENT_HEX: Record<QuizColor, string> = {
  blue: '#3B82F6',
  purple: '#8B5CF6',
  green: '#10B981',
  orange: '#F59E0B',
  pink: '#EC4899',
  red: '#EF4444',
  teal: '#14B8A6',
};

const BOOK_GRADIENTS: Record<string, string> = {
  kumar: 'linear-gradient(135deg, #2563EB 0%, #4F46E5 55%, #7C3AED 100%)',
  lawrence: 'linear-gradient(135deg, #EA580C 0%, #F97316 55%, #FB7185 100%)',
};

function bookGradient(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes('lawrence') || lower.includes('chirurg')) return BOOK_GRADIENTS.lawrence;
  return BOOK_GRADIENTS.kumar;
}

function bookSubtitle(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes('lawrence') || lower.includes('chirurg')) return 'Chirurgie generală · capitole și grile';
  return 'Medicină clinică · capitole, grile și flashcarduri';
}

interface Props {
  /** 'quiz' arată grilele (implicit în Rezidențiat), 'flashcard' arată pachetele de flashcarduri din același arbore. */
  mode?: 'quiz' | 'flashcard';
}

export default function ResidencyBooksExplorer({ mode = 'quiz' }: Props) {
  const theme = useTheme();
  const navigate = useNavigate();
  const { calmMotion } = useAdaptiveMotion();
  const folders = useFolderStore((s) => s.folders);
  const quizzes = useQuizStore((s) => s.quizzes);
  const questionStats = useStatsStore((s) => s.questionStats);

  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [query, setQuery] = useState('');

  const root = useMemo(() => findRezidentiatRootFolder(folders), [folders]);

  const activeItems = useMemo(
    () => quizzes.filter((q) => !q.archived && (mode === 'flashcard' ? isFlashcardDeck(q) : !isFlashcardDeck(q))),
    [quizzes, mode],
  );

  const childrenByParent = useMemo(() => {
    const map = new Map<string, Folder[]>();
    for (const f of folders) {
      if (!f.parentId) continue;
      const list = map.get(f.parentId) ?? [];
      list.push(f);
      map.set(f.parentId, list);
    }
    return map;
  }, [folders]);

  const itemsByFolder = useMemo(() => {
    const map = new Map<string, Quiz[]>();
    for (const q of activeItems) {
      if (!q.folderId) continue;
      const list = map.get(q.folderId) ?? [];
      list.push(q);
      map.set(q.folderId, list);
    }
    return map;
  }, [activeItems]);

  const subtreeStats = useMemo(() => {
    const cache = new Map<string, { sets: number; items: number; answered: number }>();
    const compute = (fid: string): { sets: number; items: number; answered: number } => {
      const hit = cache.get(fid);
      if (hit) return hit;
      let sets = 0;
      let items = 0;
      let answered = 0;
      for (const q of itemsByFolder.get(fid) ?? []) {
        sets += 1;
        items += q.questions.length;
        for (const question of q.questions) {
          const st = questionStats[question.id];
          if (st && (st.timesCorrect > 0 || st.timesWrong > 0)) answered += 1;
        }
      }
      for (const child of childrenByParent.get(fid) ?? []) {
        const sub = compute(child.id);
        sets += sub.sets;
        items += sub.items;
        answered += sub.answered;
      }
      const res = { sets, items, answered };
      cache.set(fid, res);
      return res;
    };
    for (const f of folders) compute(f.id);
    return cache;
  }, [folders, itemsByFolder, childrenByParent, questionStats]);

  const bookFolders = useMemo(() => {
    if (!root) return [];
    const direct = childrenByParent.get(root.id) ?? [];
    return direct.filter((f) => {
      const lower = f.name.toLowerCase();
      return lower.includes('kumar') || lower.includes('lawrence') || f.id.startsWith('rzbf-book');
    });
  }, [root, childrenByParent]);

  const folderMap = useMemo(() => new Map(folders.map((f) => [f.id, f])), [folders]);

  const breadcrumb = useMemo(() => {
    const trail: Folder[] = [];
    let cur = selectedFolderId ? folderMap.get(selectedFolderId) : undefined;
    while (cur && cur.id !== root?.id) {
      trail.unshift(cur);
      cur = cur.parentId ? folderMap.get(cur.parentId) : undefined;
    }
    return trail;
  }, [selectedFolderId, folderMap, root]);

  const currentFolder = selectedFolderId ? folderMap.get(selectedFolderId) ?? null : null;
  const currentSubfolders = useMemo(
    () => (currentFolder ? (childrenByParent.get(currentFolder.id) ?? []) : []),
    [currentFolder, childrenByParent],
  );
  const currentItems = useMemo(
    () => (currentFolder ? (itemsByFolder.get(currentFolder.id) ?? []) : []),
    [currentFolder, itemsByFolder],
  );

  const normalizedQuery = query.trim().toLowerCase();
  const searchMatches = useMemo(() => {
    if (!normalizedQuery || !root) return [];
    const rezIds = new Set<string>();
    const collect = (fid: string) => {
      rezIds.add(fid);
      for (const c of childrenByParent.get(fid) ?? []) collect(c.id);
    };
    collect(root.id);
    return activeItems
      .filter((q) => q.folderId && rezIds.has(q.folderId))
      .filter((q) => {
        const folderName = q.folderId ? folderMap.get(q.folderId)?.name ?? '' : '';
        return q.title.toLowerCase().includes(normalizedQuery) || folderName.toLowerCase().includes(normalizedQuery);
      })
      .slice(0, 24);
  }, [normalizedQuery, root, childrenByParent, activeItems, folderMap]);

  const openFolder = (fid: string) => {
    setDirection(1);
    setSelectedFolderId(fid);
  };

  const goBack = () => {
    if (!currentFolder) return;
    setDirection(-1);
    if (currentFolder.parentId && currentFolder.parentId !== root?.id) {
      setSelectedFolderId(currentFolder.parentId);
    } else {
      setSelectedFolderId(null);
    }
  };

  const itemHref = (q: Quiz) => (mode === 'flashcard' ? `/flashcards/session/${q.id}?mode=all` : `/quiz/${q.id}`);
  const itemUnit = mode === 'flashcard' ? ['card', 'carduri'] as const : ['grilă', 'grile'] as const;

  if (bookFolders.length === 0) return null;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {currentFolder && (
            <button
              type="button"
              onClick={goBack}
              className="fine-chip press-feedback inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-semibold"
              style={{ color: theme.text }}
            >
              <ArrowLeft size={14} /> Înapoi
            </button>
          )}
          <div className="flex items-center gap-1.5 truncate text-[13px] font-semibold" style={{ color: theme.text2 }}>
            <button
              type="button"
              onClick={() => { setDirection(-1); setSelectedFolderId(null); }}
              className="hover:underline"
              style={{ color: currentFolder ? theme.text3 : theme.text }}
            >
              {mode === 'flashcard' ? 'Carduri pe cărți' : 'Cărțile de Rezidențiat'}
            </button>
            {breadcrumb.map((crumb, idx) => (
              <span key={crumb.id} className="inline-flex items-center gap-1.5 truncate">
                <ChevronRight size={13} style={{ color: theme.text3 }} />
                <button
                  type="button"
                  onClick={() => { setDirection(-1); setSelectedFolderId(crumb.id); }}
                  className="truncate hover:underline"
                  style={{ color: idx === breadcrumb.length - 1 ? theme.text : theme.text3 }}
                >
                  {crumb.name}
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className="relative w-full sm:w-64">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" style={{ color: theme.text3 }} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={mode === 'flashcard' ? 'Caută pachet sau temă…' : 'Caută capitol sau set…'}
            className="w-full rounded-full py-1.5 pl-8 pr-8 text-[13px] outline-none"
            style={{
              background: 'var(--fill-subtle)',
              color: theme.text,
              border: '1px solid var(--hairline)',
            }}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Șterge căutarea"
              className="absolute right-2.5 top-1/2 -translate-y-1/2"
              style={{ color: theme.text3 }}
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {normalizedQuery ? (
        <div className="glass-panel overflow-hidden rounded-2xl">
          {searchMatches.length === 0 ? (
            <div className="px-5 py-8 text-center text-[13.5px]" style={{ color: theme.text3 }}>
              Nu am găsit niciun rezultat pentru „{query}”.
            </div>
          ) : (
            searchMatches.map((q, idx) => (
              <Link
                key={q.id}
                to={itemHref(q)}
                className="flex items-center gap-3.5 px-4 py-3 transition-colors hover:bg-[var(--hover-fill)]"
                style={{ borderTop: idx > 0 ? '1px solid var(--hairline)' : undefined }}
              >
                <span className="text-lg">{q.emoji || (mode === 'flashcard' ? '🃏' : '🩺')}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-semibold" style={{ color: theme.text }}>{q.title}</div>
                  <div className="truncate text-[12px]" style={{ color: theme.text3 }}>
                    {q.folderId ? folderMap.get(q.folderId)?.name : q.category} · {plural(q.questions.length, itemUnit[0], itemUnit[1])}
                  </div>
                </div>
                <Play size={14} style={{ color: theme.accentText }} />
              </Link>
            ))
          )}
        </div>
      ) : (
        <motion.div
          key={selectedFolderId ?? 'books-root'}
          custom={direction}
          variants={calmMotion ? undefined : drillVariants}
          initial={calmMotion ? false : 'enter'}
          animate="center"
        >
          {!currentFolder ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {bookFolders.map((book, idx) => {
                const stats = subtreeStats.get(book.id) ?? { sets: 0, items: 0, answered: 0 };
                const chapters = (childrenByParent.get(book.id) ?? []).length;
                const progress = stats.items > 0 ? Math.round((stats.answered / stats.items) * 100) : 0;
                return (
                  <button
                    key={book.id}
                    type="button"
                    onClick={() => openFolder(book.id)}
                    style={{
                      ...staggerStyle(idx),
                      background: bookGradient(book.name),
                      boxShadow: 'var(--elev-2)',
                    }}
                    className="fx-rise fx-lift press-feedback group relative overflow-hidden rounded-2xl p-5 text-left text-white"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider">
                        {mode === 'flashcard' ? <Layers size={12} /> : <BookOpen size={12} />}
                        {chapters > 0 ? plural(chapters, 'capitol', 'capitole') : 'Pregătit'}
                      </span>
                      <ChevronRight size={18} className="opacity-80 transition-transform group-hover:translate-x-0.5" />
                    </div>
                    <div className="mt-4 text-[20px] font-extrabold tracking-tight">{book.name}</div>
                    <div className="mt-1 text-[12.5px] text-white/80">{bookSubtitle(book.name)}</div>
                    <div className="mt-4 flex items-center justify-between text-[12px] font-semibold text-white/90">
                      <span>
                        {stats.items > 0
                          ? `${plural(stats.items, itemUnit[0], itemUnit[1])} · ${plural(stats.sets, mode === 'flashcard' ? 'pachet' : 'set', mode === 'flashcard' ? 'pachete' : 'seturi')}`
                          : 'Capitole pregătite pentru import'}
                      </span>
                      {stats.items > 0 && <span>{progress}%</span>}
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/20">
                      <div
                        className="h-full rounded-full bg-white transition-transform duration-300"
                        style={{ width: `${Math.max(progress, stats.items > 0 ? 3 : 0)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-5">
              {currentSubfolders.length > 0 && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {currentSubfolders.map((sub, idx) => {
                    const stats = subtreeStats.get(sub.id) ?? { sets: 0, items: 0, answered: 0 };
                    const progress = stats.items > 0 ? Math.round((stats.answered / stats.items) * 100) : 0;
                    const borderColor = ACCENT_HEX[sub.color] ?? ACCENT_HEX.blue;
                    const hasContent = stats.items > 0 || (childrenByParent.get(sub.id)?.length ?? 0) > 0;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => openFolder(sub.id)}
                        style={{
                          ...staggerStyle(idx),
                          borderTop: `3px solid ${borderColor}`,
                          opacity: hasContent ? 1 : 0.72,
                        }}
                        className="glass-panel fx-rise card-lift press-feedback flex flex-col justify-between rounded-2xl p-4 text-left"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xl leading-none">{sub.emoji || '📚'}</span>
                          <ChevronRight size={15} style={{ color: theme.text3 }} />
                        </div>
                        <div className="mt-2.5 line-clamp-2 text-[14.5px] font-bold leading-snug" style={{ color: theme.text }}>
                          {sub.name}
                        </div>
                        <div className="mt-3">
                          <div className="flex items-center justify-between text-[11.5px] font-medium" style={{ color: theme.text3 }}>
                            <span>
                              {stats.items > 0
                                ? `${plural(stats.items, itemUnit[0], itemUnit[1])} · ${plural(stats.sets, mode === 'flashcard' ? 'pachet' : 'set', mode === 'flashcard' ? 'pachete' : 'seturi')}`
                                : 'În pregătire'}
                            </span>
                            {stats.items > 0 && <span>{progress}%</span>}
                          </div>
                          {stats.items > 0 && (
                            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full" style={{ background: 'var(--fill-subtle)' }}>
                              <div
                                className="h-full rounded-full"
                                style={{ width: `${Math.max(progress, 3)}%`, background: borderColor }}
                              />
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {currentItems.length > 0 && (
                <div className="glass-panel overflow-hidden rounded-2xl">
                  {currentItems.map((q, idx) => {
                    let done = 0;
                    for (const question of q.questions) {
                      const st = questionStats[question.id];
                      if (st && (st.timesCorrect > 0 || st.timesWrong > 0)) done += 1;
                    }
                    const pct = q.questions.length > 0 ? Math.round((done / q.questions.length) * 100) : 0;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => navigate(itemHref(q))}
                        className="press-feedback flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-[var(--hover-fill)]"
                        style={{ borderTop: idx > 0 ? '1px solid var(--hairline)' : undefined }}
                      >
                        <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl text-base" style={{ background: 'var(--fill-subtle)' }}>
                          {q.emoji || (mode === 'flashcard' ? '🃏' : '🩺')}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[14.5px] font-semibold" style={{ color: theme.text }}>{q.title}</div>
                          <div className="mt-0.5 text-[12px]" style={{ color: theme.text3 }}>
                            {plural(q.questions.length, itemUnit[0], itemUnit[1])} · {pct}% parcurs
                          </div>
                        </div>
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-semibold text-white"
                          style={{ background: theme.accent }}
                        >
                          <Play size={12} /> {mode === 'flashcard' ? 'Repetă' : 'Deschide'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {currentSubfolders.length === 0 && currentItems.length === 0 && (
                <div className="glass-panel rounded-2xl px-5 py-8 text-center text-[13.5px]" style={{ color: theme.text3 }}>
                  Nu există încă {mode === 'flashcard' ? 'pachete de flashcarduri' : 'seturi de grile'} în acest capitol.
                </div>
              )}
            </div>
          )}
        </motion.div>
      )}
    </section>
  );
}
