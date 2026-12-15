import { useMemo, useState, type CSSProperties } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Award, ChevronLeft, ChevronRight, Library, Play, Plus, Search, Shuffle, X } from 'lucide-react';
import { useTheme } from '../theme/ThemeContext';
import FxPage from '../components/fx/FxPage';
import PageHeader from '../components/ui/PageHeader';
import PageSkeleton from '../components/ui/PageSkeleton';
import EmptyState from '../components/ui/EmptyState';
import SectionLabel from '../components/ui/SectionLabel';
import ProgressRing from '../components/residency/ProgressRing';
import SpecialtyIcon from '../components/residency/SpecialtyIcon';
import { Chevron, Collapse } from '../components/organizare/ui';
import ImportQuizButton from '../components/ImportQuizButton';
import ThemedSelect from '../components/ThemedSelect';
import { ImportQuizFolderDialog } from '../components/residency/RezidentiatFlashcardDialogs';
import { useQuizStore } from '../store/quizStore';
import { useStatsStore } from '../store/statsStore';
import { useRezidentiatOverview } from '../components/residency/useResidencyData';
import { buildBankTree, type BankChapter } from '../lib/rezidentiatBankTree';
import { startQuizMix, startSubchapterSession } from '../lib/quizMixSession';
import { computeQuizProgress, groupChapterQuizzes, type QuizProgressSummary } from '../lib/residencyQuizStats';
import { plural } from '../lib/plural';
import type { QuestionStat, Quiz } from '../types';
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

type SubFilter = 'all' | 'new' | 'wrong' | 'done';
type SubSort = 'default' | 'accuracy' | 'count';

function SubchapterCard({
  quiz,
  displayTitle,
  stat,
  color,
  questionStats,
}: {
  quiz: Quiz;
  displayTitle: string;
  stat: QuizProgressSummary;
  color: string;
  questionStats: Record<string, QuestionStat>;
}) {
  const theme = useTheme();
  const navigate = useNavigate();

  const statusMeta =
    stat.status === 'done'
      ? { label: 'Complet', bg: '#10b9811f', fg: '#10b981' }
      : stat.status === 'needs_review'
        ? { label: `${plural(stat.wrong, 'greșeală', 'greșeli')}`, bg: '#ef44441f', fg: '#ef4444' }
        : stat.status === 'in_progress'
          ? { label: 'În lucru', bg: `${color}1f`, fg: color }
          : { label: 'Nou', bg: 'var(--fill-subtle)', fg: theme.text3 };

  const launchMode = (mode: 'random25' | 'unseen' | 'wrong') => {
    const id = startSubchapterSession(quiz, mode, questionStats);
    if (id) navigate(`/play/${id}`);
  };

  return (
    <div className="glass-panel fx-lift fx-spot flex flex-col justify-between gap-3 rounded-2xl p-4">
      <Link to={`/quiz/${quiz.id}`} className="focus-ring flex items-start justify-between gap-3 rounded-[10px]">
        <div className="min-w-0 flex-1">
          <div className="line-clamp-2 text-[14px] font-semibold leading-snug" style={{ color: theme.text }}>
            {displayTitle}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px]" style={{ color: theme.text3 }}>
            <span>{plural(stat.total, 'grilă', 'grile')}</span>
            {stat.answered > 0 && <span>· {stat.accuracy}% acuratețe</span>}
            <span
              className="rounded-full px-2 py-0.5 text-[10.5px] font-semibold"
              style={{ background: statusMeta.bg, color: statusMeta.fg }}
            >
              {statusMeta.label}
            </span>
          </div>
        </div>
        <ProgressRing size="sm" percent={stat.progress} label={`${stat.progress}% parcurs din ${displayTitle}`} />
      </Link>

      <div className="space-y-2.5">
        <div className="h-1 w-full overflow-hidden rounded-full" style={{ background: 'var(--fill-subtle)' }}>
          <div
            className="h-full rounded-full"
            style={{
              width: `${stat.progress}%`,
              background: stat.status === 'done' ? '#10b981' : theme.accent,
              transition: 'width var(--dur-slow) var(--ease-standard)',
            }}
          />
        </div>

        {(stat.total > 30 || (stat.unseen > 0 && stat.answered > 0) || stat.wrong > 0) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {stat.total > 30 && (
              <button
                type="button"
                onClick={() => launchMode('random25')}
                className="fine-chip press-feedback focus-ring rounded-full px-2.5 py-1 text-[11.5px] font-medium"
                style={{ color: theme.text2 }}
              >
                25 aleatorii
              </button>
            )}
            {stat.unseen > 0 && stat.answered > 0 && (
              <button
                type="button"
                onClick={() => launchMode('unseen')}
                className="fine-chip press-feedback focus-ring rounded-full px-2.5 py-1 text-[11.5px] font-medium"
                style={{ color: theme.accentText }}
              >
                Neparcurse ({stat.unseen})
              </button>
            )}
            {stat.wrong > 0 && (
              <button
                type="button"
                onClick={() => launchMode('wrong')}
                className="fine-chip press-feedback focus-ring rounded-full px-2.5 py-1 text-[11.5px] font-medium"
                style={{ color: '#ef4444' }}
              >
                Greșite ({stat.wrong})
              </button>
            )}
          </div>
        )}
      </div>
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
  const [subFilter, setSubFilter] = useState<SubFilter>('all');
  const [subSort, setSubSort] = useState<SubSort>('default');
  const questionStats = useStatsStore((state) => state.questionStats);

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
  let selectedMatch: { book: (typeof tree.books)[number]; node: BankChapter; color: string } | null = null;
  if (selectedChapterIdx !== null && !needle) {
    for (const book of tree.books) {
      const idx = book.chapters.findIndex((c) => c.chapter.index === selectedChapterIdx);
      if (idx >= 0) {
        selectedMatch = { book, node: book.chapters[idx], color: CHAPTER_COLORS[idx % CHAPTER_COLORS.length] };
        break;
      }
    }
  }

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
          const statsById = new Map(node.quizzes.map((q) => [q.id, computeQuizProgress(q, questionStats)]));
          const counts = {
            all: node.quizzes.length,
            new: node.quizzes.filter((q) => statsById.get(q.id)!.status === 'new').length,
            wrong: node.quizzes.filter((q) => statsById.get(q.id)!.wrong > 0).length,
            done: node.quizzes.filter((q) => statsById.get(q.id)!.status === 'done').length,
          };
          const filteredList = node.quizzes.filter((q) => {
            const st = statsById.get(q.id)!;
            if (subFilter === 'new') return st.status === 'new';
            if (subFilter === 'wrong') return st.wrong > 0;
            if (subFilter === 'done') return st.status === 'done';
            return true;
          });
          const sortedList =
            subSort === 'default'
              ? filteredList
              : [...filteredList].sort((a, b) => {
                  const sa = statsById.get(a.id)!;
                  const sb = statsById.get(b.id)!;
                  if (subSort === 'accuracy') return sa.accuracy - sb.accuracy;
                  return sb.total - sa.total;
                });
          const groups =
            subFilter === 'all' && subSort === 'default'
              ? groupChapterQuizzes(node.chapter.title, sortedList)
              : [{ label: null, quizzes: sortedList }];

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
                      <SpecialtyIcon name={node.chapter.title} size={24} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider"
                          style={{ background: `${color}18`, color }}
                        >
                          Cap. {node.chapter.number}
                        </span>
                        {node.progress === 100 && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                            style={{ background: '#10b9811f', color: '#10b981' }}
                          >
                            <Award size={12} aria-hidden /> Parcurs 100%
                          </span>
                        )}
                      </div>
                      <h2 className="mt-1.5 text-[18px] font-bold leading-snug" style={{ color: theme.text }}>
                        {node.chapter.title}
                      </h2>
                      <div className="mt-1 text-[12.5px]" style={{ color: theme.text3 }}>
                        {plural(node.quizzes.length, 'subcapitol', 'subcapitole')} · {plural(node.questionCount, 'grilă', 'grile')}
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

              {node.quizzes.length > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrează subcapitolele">
                    {(
                      [
                        ['all', `Toate (${counts.all})`],
                        ['new', `Neîncepute (${counts.new})`],
                        ['wrong', `Cu greșeli (${counts.wrong})`],
                        ['done', `Terminate (${counts.done})`],
                      ] as const
                    ).map(([key, label]) => {
                      const active = subFilter === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setSubFilter(key)}
                          aria-pressed={active}
                          className="fine-chip press-feedback focus-ring rounded-full px-3 py-1 text-[12px] font-semibold"
                          style={{
                            background: active ? theme.accent : undefined,
                            color: active ? '#fff' : theme.text2,
                          }}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  <ThemedSelect
                    size="sm"
                    value={subSort}
                    onChange={(value) => setSubSort(value as SubSort)}
                    options={[
                      { value: 'default', label: 'Ordine implicită' },
                      { value: 'accuracy', label: 'Acuratețe crescătoare' },
                      { value: 'count', label: 'Cele mai multe grile' },
                    ]}
                  />
                </div>
              )}

              {sortedList.length === 0 ? (
                <EmptyState
                  icon={Search}
                  title="Niciun subcapitol pentru filtrul ales."
                  secondary={{ label: 'Arată toate', onClick: () => setSubFilter('all') }}
                />
              ) : (
                <div className="space-y-5">
                  {groups.map((group, gi) => (
                    <div key={group.label ?? `g-${gi}`} className="space-y-2.5">
                      {group.label && <SectionLabel className="mb-1">{group.label}</SectionLabel>}
                      <div className="grid gap-3 sm:grid-cols-2">
                        {group.quizzes.map((quiz) => (
                          <SubchapterCard
                            key={quiz.id}
                            quiz={quiz}
                            displayTitle={shortTitle(quiz.title, node.specialties.find((s) => s.quizzes.includes(quiz))?.name ?? node.chapter.title)}
                            stat={statsById.get(quiz.id)!}
                            color={color}
                            questionStats={questionStats}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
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
                          <SpecialtyIcon name={node.chapter.title} size={22} />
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
                        <span>{plural(node.quizzes.length, 'subcapitol', 'subcapitole')} · {plural(node.questionCount, 'grilă', 'grile')}</span>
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
