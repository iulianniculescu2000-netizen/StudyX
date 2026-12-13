import { useEffect, useState } from 'react';

/** Lansatorul AI: buton de 56px la 24px de colțul din dreapta-jos, mascota depășește cu 8px. */
const LAUNCHER_ZONE = { size: 72, right: 16, bottom: 16 };
const CONTROLS = 'a[href], button, input, select, textarea, summary, [role="button"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"], [tabindex]:not([tabindex="-1"])';

/** True dacă un control al paginii se află sub zona lansatorului (O(1) hit-test, fără reflow pe tot <main>). */
export function launcherCoversControl(_root: ParentNode, viewport: { width: number; height: number }): boolean {
  if (typeof document.elementsFromPoint !== 'function') return false;
  const cx = viewport.width - LAUNCHER_ZONE.right - Math.round(LAUNCHER_ZONE.size / 2);
  const cy = viewport.height - LAUNCHER_ZONE.bottom - Math.round(LAUNCHER_ZONE.size / 2);
  const points: Array<[number, number]> = [
    [cx, cy],
    [viewport.width - LAUNCHER_ZONE.right - 14, cy],
    [cx, viewport.height - LAUNCHER_ZONE.bottom - 14],
  ];
  for (const [x, y] of points) {
    if (x < 0 || y < 0) continue;
    for (const el of document.elementsFromPoint(x, y)) {
      if (el.closest('[data-tutorial="ai-chat-button"]')) continue;
      if (el.matches(CONTROLS) || el.closest(CONTROLS)) return true;
    }
  }
  return false;
}

/**
 * Lansatorul AI plutește deasupra paginii și ar acoperi butoanele din colț (ex. „Joacă”, „Adaugă”).
 * Când sub el apare un control, se retrage la marginea ferestrei (rămâne un colț vizibil) și revine
 * la hover sau la focus. Controlul se reevaluează la scroll și redimensionare, fără reflow global.
 */
export function useLauncherDock(enabled: boolean): boolean {
  const [docked, setDocked] = useState(false);

  useEffect(() => {
    if (!enabled) return undefined;
    let timer: number | null = null;
    const evaluate = () => {
      timer = null;
      const root = document.querySelector('main');
      // În timpul turului butonul rămâne la locul lui: turul îl poate evidenția.
      if (!root || document.querySelector('[data-tour-keyboard-layer]')) { setDocked(false); return; }
      setDocked(launcherCoversControl(root, { width: window.innerWidth, height: window.innerHeight }));
    };
    const schedule = () => {
      if (timer === null) timer = window.setTimeout(evaluate, 180);
    };
    schedule();
    document.addEventListener('scroll', schedule, { capture: true, passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      document.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
    };
  }, [enabled]);

  return enabled && docked;
}
