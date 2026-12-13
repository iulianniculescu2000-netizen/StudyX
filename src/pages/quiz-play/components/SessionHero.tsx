import { useState } from 'react';
import ProgressBar from '../../../components/fx/ProgressBar';
import { motion, AnimatePresence, type Transition } from 'framer-motion';
import { useBack } from '../../../hooks/useBack';
import { ChevronLeft, Keyboard, Zap, Eye, GraduationCap, Timer } from 'lucide-react';
import type { Quiz } from '../../../types';
import type { Theme } from '../../../theme/themes';
import { dur, ease } from '../../../theme/motion';
import type { QuizPlayLayout } from '../layout';
import SegmentedProgressBar from '../SegmentedProgressBar';
import TourHelpButton from '../../../tutorial/TourHelpButton';
import SessionClock from './SessionClock';
import StreakBadge from './StreakBadge';

interface SessionHeroProps {
  quiz: Quiz;
  theme: Theme;
  layout: QuizPlayLayout;
  mobile: boolean;
  calmMotion: boolean;
  pageTransition: Transition;
  modeLabel: string;
  examMode: boolean;
  timedMode: boolean;
  examMinutes: number;
  examSecondsLeft: number;
  startedAt: number;
  questionTimer: number;
  autoAdvance: boolean;
  focusMode: boolean;
  isMultiple: boolean;
  currentIdx: number;
  total: number;
  answerStreak: number;
  progress: number;
  /** One entry per question, for the mobile segmented progress bar. */
  segments: Array<{ done: boolean; current: boolean }>;
  onToggleAuto: () => void;
  onToggleFocus: () => void;
  onPrevious: () => void;
}

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Slim top bar: back, title, counter, essential chips, streak, isolated clock, and compact controls. */
export default function SessionHero({
  quiz, theme, mobile, calmMotion, pageTransition, modeLabel, examMode, timedMode, examMinutes, examSecondsLeft,
  startedAt, questionTimer, autoAdvance, focusMode, isMultiple, currentIdx, total, answerStreak,
  progress, segments, onToggleAuto, onToggleFocus, onPrevious,
}: SessionHeroProps) {
  const [showKeys, setShowKeys] = useState(false);
  const goBack = useBack(`/quiz/${quiz.id}`);

  const controlStyle = (active = false) => ({
    background: active ? `${theme.accent}20` : theme.surface2,
    border: `1px solid ${active ? `${theme.accent}45` : theme.border}`,
    color: active ? theme.accentText : theme.text2,
  });

  return (
    <motion.div
      data-tutorial="quiz-session-controls"
      initial={calmMotion ? false : { opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={pageTransition}
      className="glass-panel mb-4 overflow-hidden rounded-2xl px-3.5 py-2.5 sm:px-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Left: Back, title, counter, and essential mode chips */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <button
            type="button"
            onClick={goBack}
            title="Înapoi la detalii"
            aria-label="Înapoi la detalii"
            className="fine-chip press-feedback focus-ring inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold"
            style={{ background: theme.surface2, color: theme.text2 }}
          >
            <ChevronLeft size={14} aria-hidden="true" />
            <span className="hidden sm:inline">Înapoi</span>
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="max-w-[220px] truncate text-[14px] font-bold sm:text-[15px] lg:max-w-[300px]" style={{ color: theme.text }}>
                {quiz.emoji} {quiz.title}
              </h1>
              <span className="rounded-full px-2 py-0.5 text-[10.5px] font-bold tabular-nums" style={{ background: theme.surface2, color: theme.text3 }}>
                Întrebarea {currentIdx + 1} din {total}
              </span>
              {isMultiple && (
                <span className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider" style={{ background: `${theme.accent}18`, color: theme.accentText }}>
                  Răspunsuri multiple
                </span>
              )}
              {quiz.penaltyMode && (
                <span className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider" style={{ background: `${theme.danger}16`, color: theme.danger }}>
                  Punctaj oficial Rezidențiat
                </span>
              )}
              {examMode && (
                <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider" style={{ background: `${theme.accent2}18`, color: theme.accent2 }}>
                  <GraduationCap size={11} aria-hidden="true" /> {modeLabel}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Streak, clock/timers, and compact session controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          {!examMode && <StreakBadge streak={answerStreak} calmMotion={calmMotion} theme={theme} />}

          {examMinutes > 0 ? (
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums"
              style={{ background: `${theme.warning}18`, color: theme.warning }}
            >
              <Timer size={12} aria-hidden="true" />
              <span>Timp rămas</span>
              <span>{formatClock(examSecondsLeft)}</span>
            </span>
          ) : timedMode ? (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums"
              style={{
                background: questionTimer <= 10 ? `${theme.danger}18` : `${theme.warning}18`,
                color: questionTimer <= 10 ? theme.danger : theme.warning,
              }}
            >
              <Timer size={12} aria-hidden="true" />
              {questionTimer}s
            </span>
          ) : !examMode ? (
            <SessionClock
              startedAt={startedAt}
              className="rounded-full px-2.5 py-1 text-[11px] font-semibold"
              style={{ background: theme.surface2, color: theme.text3 }}
            />
          ) : null}

          {!examMode && (
            <button
              type="button"
              onClick={onToggleAuto}
              title={autoAdvance ? 'Dezactivează auto-avansarea' : 'Activează auto-avansarea'}
              className="press-feedback focus-ring inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-bold uppercase tracking-wider"
              style={controlStyle(autoAdvance)}
            >
              <Zap size={12} fill={autoAdvance ? 'currentColor' : 'none'} aria-hidden="true" />
              Auto
            </button>
          )}

          {currentIdx > 0 && (
            <button
              type="button"
              onClick={onPrevious}
              title="Revino la întrebarea anterioară"
              className="press-feedback focus-ring inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-bold uppercase tracking-wider"
              style={controlStyle()}
            >
              <ChevronLeft size={12} aria-hidden="true" />
              Anterior
            </button>
          )}

          {!mobile && (
            <button
              type="button"
              onClick={() => setShowKeys((v) => !v)}
              title="Scurtături tastatură"
              aria-expanded={showKeys}
              className="press-feedback focus-ring inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-bold uppercase tracking-wider"
              style={controlStyle(showKeys)}
            >
              <Keyboard size={12} aria-hidden="true" />
              <span className="hidden md:inline">Taste</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleFocus}
            title={focusMode ? 'Ieși din Modul Focus' : 'Intră în Modul Focus'}
            className="press-feedback focus-ring inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[10.5px] font-bold uppercase tracking-wider"
            style={controlStyle(focusMode)}
          >
            <Eye size={12} aria-hidden="true" />
            <span className="hidden sm:inline">Focus</span>
          </button>

          <TourHelpButton tour="quizSession" label="Ghid pentru rezolvarea unei grile" />
        </div>
      </div>

      {/* Integrated thin progress track */}
      <div className="mt-2.5">
        {mobile && total > 1 && total <= 24 ? (
          <SegmentedProgressBar segments={segments} />
        ) : (
          <ProgressBar
            percent={progress}
            heightClass="h-1.5"
            track={theme.surface2}
            color={theme.accent}
            transition={{ duration: dur.base, ease: ease.standard }}
            label="Progres sesiune"
          />
        )}
      </div>

      <AnimatePresence>
        {showKeys && (
          <motion.div
            initial={calmMotion ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mt-2.5 flex flex-wrap gap-1.5 border-t pt-2.5"
            style={{ borderColor: theme.border }}
          >
            {['1-5 / A-E selectează opțiunea', 'Enter / Space confirmă sau continuă', '← revine la întrebarea anterioară', 'H deschide indiciul'].map((hint) => (
              <span
                key={hint}
                className="rounded-full px-2.5 py-1 text-[10px] font-semibold"
                style={{ background: theme.surface2, color: theme.text3 }}
              >
                {hint}
              </span>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
