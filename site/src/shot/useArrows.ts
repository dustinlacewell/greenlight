/** Left and right arrows walk through the versions in the order the page shows them. */
import { useEffect } from 'react';
import type { Media } from '../../shared/types.ts';

export function useArrows(walk: Media[], chosen: string | undefined, onChoose: (path: string) => void) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (/^(INPUT|TEXTAREA|SELECT|VIDEO|AUDIO)$/.test((e.target as HTMLElement).tagName) || document.querySelector('.lightbox')) return;
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      const next = step && walk[walk.findIndex((m) => m.path === chosen) + step];
      if (next) { e.preventDefault(); onChoose(next.path); }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [walk, chosen, onChoose]);
}
