/** J and K go down and up the row. */
import { useEffect, useRef } from 'react';

export function useQueueKeys(step: (by: number) => void) {
  const now = useRef(step);
  now.current = step;
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector('.help')) return;
      if (e.key === 'j') now.current(1);
      else if (e.key === 'k') now.current(-1);
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
}
