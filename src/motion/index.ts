import type { CSSProperties } from 'react';
import type { Variants } from 'framer-motion';

export const drillVariants: Variants = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 16 }),
  center: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] },
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: -dir * 16,
    transition: { duration: 0.14, ease: [0.4, 0, 1, 1] },
  }),
};

export function staggerStyle(index: number): CSSProperties {
  return { animationDelay: `${Math.min(Math.max(index, 0), 10) * 28}ms` };
}
