import { Check, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Option } from '../../../types';
import type { Theme } from '../../../theme/themes';
import type { ParsedExplanation } from '../../../lib/explanationBreakdown';

interface Props {
  parsed: ParsedExplanation;
  /** Options in the ORIGINAL order, so letters match the letters used in the explanation. */
  options: Option[];
  /** Options in the DISPLAYED (possibly shuffled) order, so badges match OptionList A–E. */
  displayedOptions?: Option[];
  singleColumn?: boolean;
  theme: Theme;
  footer?: ReactNode;
}

/** The bank's per-option explanation: one card per option, verdict first. */
export default function ExplanationBreakdown({ parsed, options, displayedOptions, singleColumn = false, theme, footer }: Props) {
  const mappedRows = parsed.rows
    .map((row) => {
      const origIdx = row.letter.charCodeAt(0) - 65;
      const origOpt = options[origIdx];
      const displayIdx = displayedOptions && origOpt
        ? displayedOptions.findIndex((o) => o.id === origOpt.id)
        : -1;
      const displayLetter = displayIdx >= 0 ? String.fromCharCode(65 + displayIdx) : row.letter;
      const sortIdx = displayIdx >= 0 ? displayIdx : origIdx;
      return { row, optionText: origOpt?.text, displayLetter, sortIdx };
    })
    .sort((a, b) => a.sortIdx - b.sortIdx);

  return (
    <div className="mb-4 rounded-2xl p-4" style={{ background: `${theme.accent}0C`, border: `1px solid ${theme.accent}25` }} data-testid="explanation-breakdown">
      <div className="mb-3 text-xs font-black uppercase tracking-widest" style={{ color: theme.accentText }}>Explicație pe variante</div>
      <div className={singleColumn ? 'space-y-2.5' : 'grid gap-3 lg:grid-cols-2'}>
        {mappedRows.map(({ row, optionText, displayLetter }) => {
          const ok = row.verdict === 'adevarat';
          const tone = ok ? theme.success : theme.danger;
          return (
            <div key={row.letter} className="rounded-xl p-3" style={{ background: `${tone}0F`, border: `1px solid ${tone}33` }}>
              <div className="flex items-start gap-2">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black" style={{ background: tone, color: '#fff' }}>
                  {displayLetter}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider" style={{ color: tone }}>
                    {ok ? <Check size={12} /> : <X size={12} />}{ok ? 'Adevărat' : 'Fals'}
                  </div>
                  {optionText && <div className="mt-0.5 text-[13px] font-semibold" style={{ color: theme.text }}>{optionText}</div>}
                </div>
              </div>
              {(ok || !row.why) && row.claim && (
                <p className="mt-2 text-[13px] leading-relaxed" style={{ color: theme.text2 }}>{row.claim}</p>
              )}
              {row.why && (
                <p className="mt-2 text-[13px] leading-relaxed" style={{ color: theme.text2 }}>
                  <span className="font-semibold" style={{ color: theme.danger }}>De ce e greșit: </span>{row.why}
                </p>
              )}
              {row.correct && (
                <p className="mt-1.5 text-[13px] leading-relaxed" style={{ color: theme.text2 }}>
                  <span className="font-semibold" style={{ color: theme.success }}>Cum era corect: </span>{row.correct}
                </p>
              )}
            </div>
          );
        })}
      </div>
      {(parsed.source || footer) && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {parsed.source && <span className="text-[12px] font-semibold" style={{ color: theme.text3 }}>Sursa: {parsed.source}</span>}
          {footer}
        </div>
      )}
    </div>
  );
}
