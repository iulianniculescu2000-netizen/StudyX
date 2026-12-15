import { useTheme } from '../../theme/ThemeContext';

/** Micro-ilustrație SVG curată pentru faza de simulări cronometrate (țintă + cronometru). */
export function SimulationsIllustration() {
  const theme = useTheme();
  return (
    <svg width="52" height="52" viewBox="0 0 52 52" fill="none" aria-hidden className="flex-shrink-0">
      <rect x="2" y="2" width="48" height="48" rx="14" fill="var(--accent-soft)" />
      <circle cx="26" cy="27" r="14" stroke={theme.accent} strokeWidth="2" opacity="0.3" />
      <circle cx="26" cy="27" r="9.5" stroke={theme.accent} strokeWidth="2" opacity="0.6" />
      <circle cx="26" cy="27" r="4" fill={theme.accent} />
      <path d="M22 10h8M26 10v3" stroke={theme.accentText} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Micro-ilustrație SVG curată pentru ultima săptămână de menținere (lună + stele discrete). */
export function MaintenanceIllustration() {
  const theme = useTheme();
  return (
    <svg width="52" height="52" viewBox="0 0 52 52" fill="none" aria-hidden className="flex-shrink-0">
      <rect x="2" y="2" width="48" height="48" rx="14" fill="var(--accent-soft)" />
      <path
        d="M31.5 16.5a11.5 11.5 0 1 0 7 19.5A10 10 0 0 1 31.5 16.5Z"
        fill={theme.accent}
        opacity="0.22"
        stroke={theme.accentText}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path d="M35 16l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2Z" fill={theme.accentText} />
    </svg>
  );
}
