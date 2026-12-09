import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, Library, Play, Plus, Search, Shuffle, X } from 'lucide-react';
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
  const overview = useRezidentiatOverview();
  const hydrated = useQuizStore((state) => state._hasHydrated);
  const tree = useMemo(() => buildBankTree(overview), [overview]);
  const [openChapter, setOpenChapter] = useState<number | null>(null);
  const [seenChapters, setSeenChapters] = useState<ReadonlySet<number>>(() => new Set());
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

  if (!hydrated) return <PageSkeleton />;

  return (
    <FxPage className="px-4 py-6 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-4xl space-y-7">
        <PageHeader
          back={{ to: '/rezidentiat', label: 'Rezidențiat' }}
          title="Banca de grile"
          subtitle={`${plural(tree.questionCount, 'grilă', 'grile')} · ${plural(tree.books.length, 'carte', 'cărți')}`}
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

        {filteredBooks.map((book) => (
          <section key={book.code} aria-label={book.name}>
            <div className="mb-2 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <SectionLabel className="mb-0">{book.short}</SectionLabel>
                <div className="px-1 text-[12px]" style={{ color: theme.text3 }}>
                  {book.name} · {plural(book.chapters.length, 'capitol', 'capitole')} · {plural(book.questionCount, 'grilă', 'grile')}
                </div>
              </div>
              <ProgressRing percent={book.progress} label={`${book.progress}% parcurs din ${book.short}`} />
            </div>
            <div className="glass-panel overflow-hidden rounded-2xl">
              {book.chapters.map((node, index) => {
                const isSearching = needle.length > 0;
                const isOpen = isSearching || openChapter === node.chapter.index;
                const isMounted = isSearching || seenChapters.has(node.chapter.index);
                return (
                  <ChapterRow
                    key={node.chapter.index}
                    node={node}
                    first={index === 0}
                    open={isOpen}
                    mounted={isMounted}
                    onToggle={() => {
                      setSeenChapters((seen) => (seen.has(node.chapter.index) ? seen : new Set(seen).add(node.chapter.index)));
                      setOpenChapter((current) => (current === node.chapter.index ? null : node.chapter.index));
                    }}
                  />
                );
              })}
            </div>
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
