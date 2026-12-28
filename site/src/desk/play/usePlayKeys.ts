/** Space plays and stops, the arrows step, Esc goes back. They come before the keys of the page (keys.ts). */
import { useEffect } from 'react';

export function usePlayKeys({ toggle, step, back }: { toggle: () => void; step: (by: number) => void; back: () => void }) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.help, .lightbox') || new URLSearchParams(location.search).has('open')) return;
      const deed = { ' ': toggle, ArrowRight: () => step(1), ArrowLeft: () => step(-1), Escape: back }[e.key];
      if (!deed) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      deed();
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, [toggle, step, back]);
}
