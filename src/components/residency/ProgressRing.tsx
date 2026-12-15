import { useTheme } from '../../theme/ThemeContext';

const DIMS = {
  md: { size: 46, stroke: 5, textClass: 'text-[11px]', boxClass: 'h-[46px] w-[46px]' },
  sm: { size: 34, stroke: 3.5, textClass: 'text-[9.5px]', boxClass: 'h-[34px] w-[34px]' },
} as const;

/**
 * Inel de progres mic, cu procentul în mijloc. Arcul se umple lin când procentul se schimbă (tranziție CSS pe
 * `stroke-dashoffset`, oprită de mișcarea redusă prin regula globală). Procentul se rotunjește și se limita la 0–100.
 */
export default function ProgressRing({
  percent,
  label,
  size = 'md',
}: {
  percent: number;
  label: string;
  size?: 'md' | 'sm';
}) {
  const theme = useTheme();
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  const cfg = DIMS[size];
  const radius = (cfg.size - cfg.stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <div role="img" aria-label={label} className={`relative ${cfg.boxClass} flex-shrink-0`}>
      <svg width={cfg.size} height={cfg.size} viewBox={`0 0 ${cfg.size} ${cfg.size}`} aria-hidden className="-rotate-90">
        <circle cx={cfg.size / 2} cy={cfg.size / 2} r={radius} fill="none" stroke="var(--fill-subtle)" strokeWidth={cfg.stroke} />
        <circle
          cx={cfg.size / 2}
          cy={cfg.size / 2}
          r={radius}
          fill="none"
          stroke={theme.accent}
          strokeWidth={cfg.stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - value / 100)}
          style={{ transition: 'stroke-dashoffset var(--dur-slow) var(--ease-standard)', opacity: value === 0 ? 0 : 1 }}
        />
      </svg>
      <span
        aria-hidden
        className={`absolute inset-0 flex items-center justify-center ${cfg.textClass} font-bold tabular-nums`}
        style={{ color: theme.accentText }}
      >
        {value}%
      </span>
    </div>
  );
}
