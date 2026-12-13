import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Flame, Zap } from 'lucide-react';
import type { Theme } from '../../../theme/themes';
import { dur, ease } from '../../../theme/motion';
import { burstAt } from '../../../lib/fxConfetti';

interface StreakBadgeProps {
  streak: number;
  calmMotion: boolean;
  theme: Theme;
}

/**
 * In-session combo badge shown in the top bar once the user reaches 2+ correct answers in a row.
 * Triggers a discreet particle burst from its own coordinates every 5x milestone (5, 10, 15...).
 */
export default function StreakBadge({ streak, calmMotion, theme }: StreakBadgeProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (calmMotion || streak < 5 || streak % 5 !== 0) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;
    burstAt(rect.left + rect.width / 2, rect.top + rect.height / 2);
  }, [streak, calmMotion]);

  if (streak < 2) return null;

  const isSuper = streak >= 10;
  const isHot = streak >= 5;
  const tone = isSuper ? theme.accent2 : theme.warning;

  return (
    <motion.div
      ref={ref}
      key={streak}
      initial={calmMotion ? false : { scale: 0.85, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: dur.fast, ease: ease.emphasized }}
      data-testid="streak-badge"
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-wider"
      style={{
        background: `${tone}1F`,
        border: `1px solid ${tone}45`,
        color: tone,
      }}
      title={`${streak} răspunsuri corecte la rând`}
    >
      {isSuper ? (
        <Zap size={12} fill="currentColor" aria-hidden="true" />
      ) : (
        <Flame size={12} fill="currentColor" className={!calmMotion && isHot ? 'animate-streak-fire' : undefined} aria-hidden="true" />
      )}
      <span className="tabular-nums">{streak}x</span>
      {!isHot && <span className="hidden sm:inline font-bold">la rând</span>}
    </motion.div>
  );
}
