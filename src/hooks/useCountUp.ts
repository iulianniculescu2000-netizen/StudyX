import { useEffect, useRef, useState } from 'react';
import { useAdaptiveMotion } from './useAdaptiveMotion';

export function useCountUp(target: number, duration = 600, from?: number) {
  const { calmMotion } = useAdaptiveMotion();
  const initial = from !== undefined && !calmMotion ? from : target;
  const [value, setValue] = useState(initial);
  const currentValueRef = useRef(initial);

  useEffect(() => {
    if (calmMotion) {
      currentValueRef.current = target;
      setValue(target);
      return;
    }

    const startValue = currentValueRef.current;
    if (startValue === target) return;

    const startTime = Date.now();
    let frame = 0;

    const tick = () => {
      const elapsed = Date.now() - startTime;
      const progress = duration <= 0 ? 1 : Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.round(startValue + eased * (target - startValue));
      currentValueRef.current = next;
      setValue(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [calmMotion, duration, target]);

  return calmMotion ? target : value;
}
