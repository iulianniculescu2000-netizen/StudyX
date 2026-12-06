import { Sparkles } from 'lucide-react';
import type { Theme } from '../../theme/themes';

const AI_ORB_KEYFRAMES = `
@keyframes ai-orb-ripple {
  0%, 100% { transform: scale(0.95); opacity: 0.35; }
  50% { transform: scale(1.4); opacity: 0.08; }
}
@keyframes ai-orb-ring {
  0%, 100% { transform: scale(1); opacity: 0.4; }
  50% { transform: scale(1.22); opacity: 0.12; }
}
@keyframes ai-orb-orbit {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
@keyframes ai-orb-spark-a {
  0%, 50%, 100% { opacity: 0.4; }
  25%, 75% { opacity: 0.9; }
}
@keyframes ai-orb-spark-b {
  0%, 50%, 100% { opacity: 0.8; }
  25%, 75% { opacity: 0.3; }
}
@keyframes ai-orb-core {
  0%, 100% { transform: scale(1); opacity: 0.92; }
  50% { transform: scale(1.05); opacity: 1; }
}
.ai-orb-ripple {
  animation: ai-orb-ripple 2.4s ease-in-out infinite;
  will-change: transform, opacity;
}
.ai-orb-ring {
  animation: ai-orb-ring 1.8s ease-in-out 0.3s infinite;
  will-change: transform, opacity;
}
.ai-orb-orbit-a {
  animation: ai-orb-orbit 2.8s linear infinite;
  will-change: transform;
}
.ai-orb-orbit-b {
  animation: ai-orb-orbit 3.4s linear infinite;
  will-change: transform;
}
.ai-orb-spark-a {
  animation: ai-orb-spark-a 2.8s linear infinite;
  will-change: opacity;
}
.ai-orb-spark-b {
  animation: ai-orb-spark-b 3.4s linear infinite;
  will-change: opacity;
}
.ai-orb-core-active {
  animation: ai-orb-core 1.6s ease-in-out infinite;
  will-change: transform, opacity;
}
@media (prefers-reduced-motion: reduce) {
  .ai-orb-ripple,
  .ai-orb-ring,
  .ai-orb-orbit-a,
  .ai-orb-orbit-b,
  .ai-orb-spark-a,
  .ai-orb-spark-b,
  .ai-orb-core-active {
    animation: none !important;
  }
}
`;

/**
 * Synaptic Neural AI Orb: The AI's cognitive visual identity in StudyX.
 * Emits dynamic resonance ripples, synaptic pulse, and floating cognitive sparks
 * while "thinking" or generating answers, and rests serene otherwise.
 */
export default function AIOrb({
  theme,
  size = 28,
  active = false,
  calm = false,
}: {
  theme: Theme;
  size?: number;
  /** Emit the cognitive pulsing rings and synapse sparks (e.g. while thinking/streaming). */
  active?: boolean;
  /** Respect reduced-motion: skip the pulse animation. */
  calm?: boolean;
}) {
  const iconSize = Math.max(11, Math.round(size * 0.48));
  const animateOrb = active && !calm;

  return (
    <div
      style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}
      aria-hidden="true"
    >
      <style>{AI_ORB_KEYFRAMES}</style>

      {/* Outer Resonance Ripple */}
      {animateOrb && (
        <span
          className="ai-orb-ripple"
          style={{
            position: 'absolute',
            inset: -4,
            borderRadius: '50%',
            background: `radial-gradient(circle, ${theme.accent} 0%, transparent 70%)`,
          }}
        />
      )}

      {/* Intermediate Synaptic Ring */}
      {animateOrb && (
        <span
          className="ai-orb-ring"
          style={{
            position: 'absolute',
            inset: -2,
            borderRadius: '50%',
            border: `1.5px solid ${theme.accent}`,
            opacity: 0.35,
          }}
        />
      )}

      {/* Orbiting Synapse Sparks (for medium & large orbs) */}
      {animateOrb && size >= 24 && (
        <>
          <span
            className="ai-orb-orbit-a"
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
            }}
          >
            <span
              className="ai-orb-spark-a"
              style={{
                position: 'absolute',
                top: -2,
                left: '50%',
                width: 3.5,
                height: 3.5,
                marginLeft: -1.75,
                marginTop: -1.75,
                borderRadius: '50%',
                background: '#ec4899',
                boxShadow: 'var(--glow-1)',
              }}
            />
          </span>
          <span
            className="ai-orb-orbit-b"
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
            }}
          >
            <span
              className="ai-orb-spark-b"
              style={{
                position: 'absolute',
                right: -2,
                top: '50%',
                width: 3,
                height: 3,
                marginRight: -1.5,
                marginTop: -1.5,
                borderRadius: '50%',
                background: '#38bdf8',
                boxShadow: 'var(--glow-1)',
              }}
            />
          </span>
        </>
      )}

      {/* Living Neural Core */}
      <div
        className={animateOrb ? 'ai-orb-core-active' : undefined}
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: '50%',
          background: active
            ? `linear-gradient(135deg, ${theme.accent}, #ec4899)`
            : theme.accent,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: active ? 'var(--glow-2)' : 'var(--elev-1)',
        }}
      >
        <Sparkles size={iconSize} color="#fff" />
      </div>
    </div>
  );
}
