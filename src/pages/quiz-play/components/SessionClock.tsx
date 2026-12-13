import { useEffect, useState, type CSSProperties } from 'react';
import { Clock } from 'lucide-react';

interface SessionClockProps {
  startedAt: number;
  className?: string;
  style?: CSSProperties;
}

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Leaf clock component that owns its own 1s tick interval, so study-mode
 * elapsed time updates without re-rendering the entire QuizPlaySession tree.
 */
export default function SessionClock({ startedAt, className = '', style }: SessionClockProps) {
  const [elapsed, setElapsed] = useState(() => Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));

  useEffect(() => {
    const tick = () => setElapsed(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [startedAt]);

  return (
    <span className={`inline-flex items-center gap-1.5 tabular-nums ${className}`} style={style} aria-label={`Timp scurs ${formatClock(elapsed)}`}>
      <Clock size={13} aria-hidden="true" />
      <span>{formatClock(elapsed)}</span>
    </span>
  );
}
