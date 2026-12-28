/** F fills the screen with the film and its words, not with the film alone (shot/Player.tsx), and ends it. */
import { useEffect, useRef, type RefObject } from 'react';

export function useFull(): RefObject<HTMLDivElement | null> {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key !== 'f' || e.ctrlKey || e.metaKey || e.altKey || new URLSearchParams(location.search).has('open')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      void (document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen())?.catch(() => undefined);
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, []);
  return box;
}
