import { useMemo, useState, type CSSProperties } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Folder, FolderOpen, Library, Play, Plus, Search, Shuffle, X } from 'lucide-react';
import { useTheme } from '../theme/ThemeContext';
import FxPage from '../components/fx/FxPage';
import PageHeader from '../components/ui/PageHeader';
import PageSkeleton from '../components/ui/PageSkeleton';
import EmptyState from '../components/ui/EmptyState';
import SectionLabel from '../components/ui/SectionLabel';
import ProgressRing from '../components/residency/ProgressRing';
import { Chevron, Collapse } from '../components/organizare/ui';
import ImportQuizButton from '../components/ImportQuizButton';
import { ImportQuizFolderDialog } from '../components/residency/RezidentiatFlashcardDialogs';
import { useQuizStore } from '../store/quizStore';
import { useRezidentiatOverview } from '../components/residency/useResidencyData';
import { buildBankTree, type BankChapter } from '../lib/rezidentiatBankTree';
import { startQuizMix } from '../lib/quizMixSession';
import { plural } from '../lib/plural';
import type { SpecialtyOverview } from '../lib/rezidentiatOverview';

const CHAPTER_COLORS = ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899', '#06b6d4', '#6366f1', '#14b8a6'];

const fold = (value: string) =>
  value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

/** „Cardiologie — Test 3” devine „Test 3”: capitolul e deja titlul de deasupra. */
function shortTitle(title: string, name: string): string {
  const stripped = title.replace(name, '').replace(/^[\s—–:-]+/, '').trim();
  return stripped || title;
}

function ChapterRow({ node, open, mounted, onToggle, first }: { node: BankChapter; open: boolean; mounted: boolean; onToggle: () => void; first: boolean }) {
  const theme = useTheme();
  const navigate = useNavigate();
  const next = node.quizzes[0];
  const single = node.specialties.length === 1 ? node.specialties[0] : null;
  return (
    <div style={{ borderTop: first ? undefined : '1px solid var(--hairline)' }}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="fine-row flex w-full items-center gap-3 px-4 py-3 text-left"
        style={{ borderRadius: 0 }}
      >
        <div className="min-w-0 flex-1">
          <div className="truncate text-[14.5px] font-semibold" style={{ color: theme.text }}>{node.chapter.label}</div>
          <div className="text-[12px]" style={{ color: theme.text3 }}>
            {plural(node.quizzes.length, 'set', 'seturi')} · {plural(node.questionCount, 'grilă', 'grile')}
          </div>
        </div>
        <span className="text-[12.5px] font-semibold tabular-nums" style={{ color: theme.text3 }}>{node.progress}%</span>
        <Chevron open={open} />
      </button>
      <Collapse open={open}>
        {/* Mounted at the first opening, then kept: closing animates instead of vanishing. */}
        {mounted && (
        <div className="px-4 pb-3.5" inert={!open || undefined}>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {next && (
              <Link
                to={`/quiz/${next.id}`}
                className="press-feedback flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold text-white hover:brightness-110"
                style={{ background: theme.accent }}
              >
                <Play size={13} aria-hidden /> {node.answered === 0 ? 'Începe' : 'Continuă'}
              </Link>
            )}
            {single && node.quizzes.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  const id = startQuizMix(single.folder, node.quizzes, { title: `${node.chapter.title} — sesiune completă`, residency: true });
                  if (id) navigate(`/play/${id}`);
                }}
                className="fine-chip press-feedback flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-medium"
                style={{ color: theme.text2 }}
              >
                <Shuffle size={13} aria-hidden /> Joacă tot
              </button>
            )}
          </div>
          <div className="overflow-hidden rounded-[14px]" style={{ background: 'var(--fill-subtle)' }}>
            {node.quizzes.map((quiz, index) => (
              <Link
                key={quiz.id}
                to={`/quiz/${quiz.id}`}
                className="fine-row flex items-center gap-3 px-3.5 py-2.5"
                style={{
                  borderRadius: 0,
                  borderTop: index === 0 ? undefined : '1px solid var(--hairline)',
                  contentVisibility: 'auto',
                  containIntrinsicSize: '0 54px',
                }}
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13.5px] font-semibold" style={{ color: theme.text }}>
                    {shortTitle(quiz.title, node.specialties.find((s) => s.quizzes.includes(quiz))?.name ?? node.chapter.title)}
                  </div>
                  <div className="text-[12px]" style={{ color: theme.text3 }}>{plural(quiz.questions.length, 'grilă', 'grile')}</div>
                </div>
                <ChevronRight size={15} aria-hidden style={{ color: theme.text3 }} />
              </Link>
            ))}
          </div>
        </div>
        )}
      </Collapse>
    </div>
  );
}

function otherHref(specialty: SpecialtyOverview): string {
  return specialty.loose ? `/rezidentiat/${specialty.folder.id}` : `/rezidentiat/${specialty.folder.parentId}?s=${specialty.folder.id}`;
}

/** „Banca de grile”: folderele Kumar și Lawrence, în fiecare capitolele cărții cu seturile de grile ale capitolului. */
export default function ResidencyBank() {
  const theme = useTheme();
  const navigate = useNavigate();
  const overview = useRezidentiatOverview();
  const hydrated = useQuizStore((state) => state._hasHydrated);
  const fullTree = useMemo(() => buildBankTree(overview), [overview]);
  // /rezidentiat/banca?carte=K opens one book's folder (from the three folders on the Rezidențiat page).
  const [searchParams, setSearchParams] = useSearchParams();
  const bookFilter = searchParams.get('carte');
  const capitolParam = searchParams.get('capitol');
  const selectedChapterIdx = capitolParam !== null && /^\d+$/.test(capitolParam) ? Number(capitolParam) : null;
  const openSubfolder = (index: number | null) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (index === null) next.delete('capitol');
      else next.set('capitol', String(index));
      return next;
    });
  };
  const tree = useMemo(() => {
    if (bookFilter !== 'K' && bookFilter !== 'L' && bookFilter !== 'S') return fullTree;
    const books = fullTree.books.filter((book) => book.code === bookFilter);
    return { ...fullTree, books, other: [], questionCount: books.reduce((sum, book) => sum + book.questionCount, 0) };
  }, [fullTree, bookFilter]);
  const [choosingFolder, setChoosingFolder] = useState(false);
  const [importFolder, setImportFolder] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const needle = fold(query);
  const filteredBooks = useMemo(() => {
    if (!needle) return tree.books;
    return tree.books
      .map((book) => {
        const chapters = book.chapters
          .map((node) => {
            const chapterMatches = fold(node.chapter.label).includes(needle);
            if (chapterMatches) return node;
            const matchingQuizzes = node.quizzes.filter((q) => fold(q.title).includes(needle));
            if (matchingQuizzes.length === 0) return null;
            return {
              ...node,
              quizzes: matchingQuizzes,
              questionCount: matchingQuizzes.reduce((s, q) => s + q.questions.length, 0),
            };
          })
          .filter((node): node is BankChapter => !!node);
        if (chapters.length === 0) return null;
        return { ...book, chapters };
      })
      .filter((b): b is NonNullable<typeof b> => !!b);
  }, [tree.books, needle]);

  const filteredOther = useMemo(() => {
    if (!needle) return tree.other;
    return tree.other.filter(
      (s) => fold(s.name).includes(needle) || s.quizzes.some((q) => fold(q.title).includes(needle)),
    );
  }, [tree.other, needle]);

  const singleBook = bookFilter && tree.books.length === 1 ? tree.books[0] : null;
  const selectedMatch = useMemo(() => {
    if (selectedChapterIdx === null || needle) return null;
    for (const book of tree.books) {
      const idx = book.chapters.findIndex((c) => c.chapter.index === selectedChapterIdx);
      if (idx >= 0) return { book, node: book.chapters[idx], color: CHAPTER_COLORS[idx % CHAPTER_COLORS.length] };
    }
    return null;
  }, [selectedChapterIdx, needle, tree.books]);

  if (!hydrated) return <PageSkeleton />;

  return (
    <FxPage className="px-4 py-6 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-4xl space-y-7">
        <PageHeader
          back={{ to: '/rezidentiat', label: 'Rezidențiat' }}
          title={singleBook ? singleBook.short : 'Banca de grile'}
          subtitle={singleBook
            ? `${singleBook.name} · ${plural(singleBook.chapters.length, 'capitol', 'capitole')} · ${plural(singleBook.questionCount, 'grilă', 'grile')}`
            : `${plural(tree.questionCount, 'grilă', 'grile')} · ${plural(tree.books.length, 'carte', 'cărți')}`}
          actions={(
            <button
              type="button"
              onClick={() => setChoosingFolder(true)}
              className="press-feedback flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold"
              style={{ color: theme.accentText, background: `${theme.accent}1F`, outline: `1px solid ${theme.accent}55` }}
            >
              <Plus size={15} strokeWidth={2.4} aria-hidden /> Adaugă grilele tale
            </button>
          )}
        />
        <ImportQuizFolderDialog
          open={choosingFolder}
          onClose={() => setChoosingFolder(false)}
          onChosen={(folderId) => { setChoosingFolder(false); setImportFolder(folderId); }}
        />
        {importFolder && <ImportQuizButton hideTrigger open targetFolderId={importFolder} onClose={() => setImportFolder(null)} />}

        {(tree.books.length > 0 || tree.other.length > 0) && (
          <div className="glass-panel flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5">
            <Search size={16} aria-hidden style={{ color: theme.text3, flexShrink: 0 }} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Caută capitol sau set de grile…"
              aria-label="Caută capitol sau set de grile"
              className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:opacity-60"
              style={{ color: theme.text }}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Șterge căutarea"
                className="fine-chip flex h-6 w-6 items-center justify-center rounded-full"
                style={{ color: theme.text3 }}
              >
                <X size={13} aria-hidden />
              </button>
            )}
          </div>
        )}

        {tree.books.length === 0 && tree.other.length === 0 && (
          <EmptyState icon={Library} title="Banca de grile e goală." primary={{ label: 'Înapoi la Rezidențiat', to: '/rezidentiat' }} />
        )}

        {needle && filteredBooks.length === 0 && filteredOther.length === 0 && (
          <EmptyState icon={Search} title="Niciun set nu se potrivește căutării." secondary={{ label: 'Șterge filtrul', onClick: () => setQuery('') }} />
        )}

        {selectedMatch ? (() => {
          const { book, node, color } = selectedMatch;
          const next = node.quizzes[0];
          const single = node.specialties.length === 1 ? node.specialties[0] : null;
          return (
            <section aria-label={node.chapter.title} className="space-y-4">
              <button
                type="button"
                onClick={() => openSubfolder(null)}
                className="fine-chip press-feedback focus-ring inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-semibold"
                style={{ color: theme.accentText, background: `${theme.accent}15` }}
              >
                <ChevronLeft size={15} aria-hidden /> Înapoi la {book.short}
              </button>

              <div className="glass-panel rounded-2xl p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 items-start gap-3.5">
                    <div
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
                      style={{ background: `${color}22`, color }}
                    >
                      <FolderOpen size={24} strokeWidth={2} aria-hidden />
                    </div>
                    <div className="min-w-0">
                      <span
                        className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider"
                        style={{ background: `${color}18`, color }}
                      >
                        Cap. {node.chapter.number}
                      </span>
                      <h2 className="mt-1.5 text-[18px] font-bold leading-snug" style={{ color: theme.text }}>
                        {node.chapter.title}
                      </h2>
                      <div className="mt-1 text-[12.5px]" style={{ color: theme.text3 }}>
                        {plural(node.quizzes.length, 'set', 'seturi')} · {plural(node.questionCount, 'grilă', 'grile')}
                      </div>
                    </div>
                  </div>
                  <ProgressRing percent={node.progress} label={`${node.progress}% parcurs din ${node.chapter.title}`} />
                </div>

                {(next || (single && node.quizzes.length > 1)) && (
                  <div className="mt-4 flex flex-wrap items-center gap-2.5">
                    {next && (
                      <Link
                        to={`/quiz/${next.id}`}
                        className="press-feedback flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold text-white hover:brightness-110"
                        style={{ background: theme.accent }}
                      >
                        <Play size={13} aria-hidden /> {node.answered === 0 ? 'Începe' : 'Continuă'}
                      </Link>
                    )}
                    {single && node.quizzes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          const id = startQuizMix(single.folder, node.quizzes, { title: `${node.chapter.title} — sesiune completă`, residency: true });
                          if (id) navigate(`/play/${id}`);
                        }}
                        className="fine-chip press-feedback flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium"
                        style={{ color: theme.text2 }}
                      >
                        <Shuffle size={13} aria-hidden /> Joacă tot
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {node.quizzes.map((quiz) => (
                  <Link
                    key={quiz.id}
                    to={`/quiz/${quiz.id}`}
                    className="glass-panel fx-lift fx-spot press-feedback flex items-center justify-between gap-3 rounded-2xl p-4"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[14px] font-semibold" style={{ color: theme.text }}>
                        {shortTitle(quiz.title, node.specialties.find((s) => s.quizzes.includes(quiz))?.name ?? node.chapter.title)}
                      </div>
                      <div className="mt-0.5 text-[12px]" style={{ color: theme.text3 }}>
                        {plural(quiz.questions.length, 'grilă', 'grile')}
                      </div>
                    </div>
                    <ChevronRight size={16} aria-hidden style={{ color: theme.text3, flexShrink: 0 }} />
                  </Link>
                ))}
              </div>
            </section>
          );
        })() : filteredBooks.map((book) => (
          <section key={book.code} aria-label={book.name}>
            {!singleBook && (
              <div className="mb-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <SectionLabel className="mb-0">{book.short}</SectionLabel>
                  <div className="px-1 text-[12px]" style={{ color: theme.text3 }}>
                    {book.name} · {plural(book.chapters.length, 'capitol', 'capitole')} · {plural(book.questionCount, 'grilă', 'grile')}
                  </div>
                </div>
                <ProgressRing percent={book.progress} label={`${book.progress}% parcurs din ${book.short}`} />
              </div>
            )}
            {needle ? (
              <div className="glass-panel overflow-hidden rounded-2xl">
                {book.chapters.map((node, index) => (
                  <ChapterRow
                    key={node.chapter.index}
                    node={node}
                    first={index === 0}
                    open
                    mounted
                    onToggle={() => { setQuery(''); openSubfolder(node.chapter.index); }}
                  />
                ))}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2" data-testid="chapter-subfolders">
                {book.chapters.map((node, index) => {
                  const color = CHAPTER_COLORS[index % CHAPTER_COLORS.length];
                  return (
                    <button
                      key={node.chapter.index}
                      type="button"
                      onClick={() => openSubfolder(node.chapter.index)}
                      className="glass-panel fx-lift fx-spot press-feedback fx-rise rounded-2xl p-5 text-left"
                      style={{ '--i': index } as CSSProperties}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div
                          className="flex h-11 w-11 items-center justify-center rounded-2xl"
                          style={{ background: `${color}22`, color }}
                        >
                          <Folder size={22} strokeWidth={2} aria-hidden />
                        </div>
                        <ProgressRing percent={node.progress} label={`${node.progress}% parcurs din ${node.chapter.title}`} />
                      </div>
                      <div className="mt-3.5 text-[11px] font-bold uppercase tracking-wider" style={{ color }}>
                        Capitolul {node.chapter.number}
                      </div>
                      <div className="mt-1 line-clamp-2 text-[16px] font-bold leading-snug" style={{ color: theme.text }}>
                        {node.chapter.title}
                      </div>
                      <div className="mt-3 flex items-center justify-between text-[12.5px] font-semibold" style={{ color: theme.text3 }}>
                        <span>{plural(node.quizzes.length, 'set', 'seturi')} · {plural(node.questionCount, 'grilă', 'grile')}</span>
                        <ChevronRight size={15} aria-hidden style={{ color }} />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        ))}

        {filteredOther.length > 0 && (
          <section aria-label="Grilele tale și alte seturi">
            <SectionLabel className="mb-2">Grilele tale și alte seturi</SectionLabel>
            <div className="glass-panel overflow-hidden rounded-2xl">
              {filteredOther.map((specialty, index) => (
                <Link
                  key={specialty.folder.id}
                  to={otherHref(specialty)}
                  className="fine-row flex items-center gap-3 px-4 py-3"
                  style={{ borderRadius: 0, borderTop: index === 0 ? undefined : '1px solid var(--hairline)' }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-semibold" style={{ color: theme.text }}>{specialty.name}</div>
                    <div className="text-[12px]" style={{ color: theme.text3 }}>
                      {plural(specialty.quizzes.length, 'set', 'seturi')} · {plural(specialty.questionCount, 'grilă', 'grile')}
                    </div>
                  </div>
                  <span className="text-[12.5px] font-semibold tabular-nums" style={{ color: theme.text3 }}>{specialty.progress}%</span>
                  <ChevronRight size={16} aria-hidden style={{ color: theme.text3 }} />
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </FxPage>
  );
}
