import { Link } from 'react-router-dom';
import { ChevronRight, Folder } from 'lucide-react';
import type { CSSProperties } from 'react';
import { useTheme } from '../../theme/ThemeContext';
import { plural } from '../../lib/plural';
import type { BankBook } from '../../lib/rezidentiatBankTree';
import type { BookCode } from '../../lib/curriculum';
import ProgressRing from './ProgressRing';

/** The three base books, in the order they are shown. */
const FOLDERS: Array<{ code: BookCode; title: string; subtitle: string; color: string }> = [
  { code: 'K', title: 'Kumar', subtitle: 'Kumar și Clark · Medicină clinică', color: '#3b82f6' },
  { code: 'S', title: 'Sinopsis', subtitle: 'Sinopsis de medicină', color: '#10b981' },
  { code: 'L', title: 'Lawrence', subtitle: 'Lawrence · Chirurgie', color: '#f59e0b' },
];

/** „Banca de grile” as three folders; a book without questions yet stays visible but inactive. */
export default function BookFolders({ books }: { books: BankBook[] }) {
  const theme = useTheme();
  return (
    <div className="grid gap-4 sm:grid-cols-3" data-testid="book-folders">
      {FOLDERS.map((folder, i) => {
        const book = books.find((b) => b.code === folder.code);
        const questions = book?.questionCount ?? 0;
        const active = questions > 0;
        const body = (
          <>
            <div className="flex items-start justify-between">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-2xl"
                style={{ background: `${folder.color}${active ? '22' : '12'}`, color: folder.color, opacity: active ? 1 : 0.6 }}
              >
                <Folder size={24} strokeWidth={2} aria-hidden />
              </div>
              {active ? <ProgressRing percent={book!.progress} label={`${book!.progress}% parcurs din ${folder.title}`} /> : null}
            </div>
            <div className="mt-4 text-[17px] font-bold" style={{ color: theme.text }}>{folder.title}</div>
            <div className="mt-0.5 text-[12px]" style={{ color: theme.text3 }}>{folder.subtitle}</div>
            <div className="mt-3 flex items-center justify-between text-[12.5px] font-semibold" style={{ color: active ? folder.color : theme.text3 }}>
              <span>{active ? plural(questions, 'grilă', 'grile') : 'Grilele vin curând'}</span>
              {active && <ChevronRight size={15} aria-hidden />}
            </div>
          </>
        );
        const common = 'glass-panel rounded-2xl p-[18px] fx-rise block';
        const style = { '--i': i + 2 } as CSSProperties;
        return active ? (
          <Link key={folder.code} to={`/rezidentiat/banca?carte=${folder.code}`} className={`${common} fx-lift fx-spot press-feedback`} style={style}>
            {body}
          </Link>
        ) : (
          <div key={folder.code} className={common} style={{ ...style, opacity: 0.75 }} aria-disabled="true">
            {body}
          </div>
        );
      })}
    </div>
  );
}
