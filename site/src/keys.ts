/**
 * Shift+1 to 7 the places, R a picture or a link (? shows them all), Esc one level up, J and K through the shots,
 * N to write, ctrl+z to take back. At the desk 1 to 4 alone are the marks, and the row of Judge has J and K for itself.
 */
import { useEffect } from 'react';
import type { Index } from './film-index.ts';
import { PLACES, placeOf } from './desk/places.ts';
import { go, type Route } from './route.ts';

export function useKeys(route: Route, index: Index, undo: () => void) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      // The film so far has keys of its own.
      if (route.view === 'play') return;
      const at = e.target as HTMLElement;
      // So has the page of the film (editor/keys.ts), but for the places.
      if (['film', 'scene'].includes(route.view) && !(e.shiftKey && /^Digit[1-9]$/.test(e.code) && !/^(INPUT|TEXTAREA|SELECT)$/.test(at.tagName))) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(at.tagName)) { if (e.key === 'Escape') at.blur(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.lightbox')) return;
      const place = /^Digit[1-9]$/.test(e.code) && e.shiftKey ? PLACES[+e.code.slice(5) - 1] : undefined;
      if (place) { e.preventDefault(); go(place.to); } else if (e.key === 'r') {
        go(route.view === 'shot' || route.view === 'scene' ? `/words/showed?to=${route.id}` : '/words/showed?to=film');
      }
      else if (e.key === 'n') { e.preventDefault(); document.querySelector<HTMLTextAreaElement>('.notebox textarea')?.focus(); }
      else if ((e.key === 'j' || e.key === 'k') && placeOf(route) !== 'judge') {
        const live = index.shots.filter((s) => s.state !== 'dropped');
        const at = live.findIndex((s) => s.id === route.id);
        const next = live[at < 0 ? 0 : (at + (e.key === 'j' ? 1 : live.length - 1)) % live.length];
        if (next) go(`/shot/${encodeURIComponent(next.id)}`);
      } else if (e.key === 'Escape') {
        if (route.view === 'compare') go(`/shot/${encodeURIComponent(route.id)}`);
        else if (route.view === 'shot') go(`/scene/${encodeURIComponent(index.sceneOf(route.id)?.id ?? '')}`);
        else if (['scene', 'section', 'made'].includes(route.view)) go('/film');
        else if (route.view !== 'home') go('/');
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [route, index, undo]);
}
