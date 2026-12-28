/**
 * A page that is old renews itself, with no banner: when nothing plays, no word is half typed and no answer is on its
 * way or can still be undone. What is typed and marked is in the phone's storage and comes back with it.
 */
import { useEffect } from 'react';
import { box } from './deck/box.ts';
import { posting } from './api.ts';

/** how long nothing must have been touched, while they look at the page */
export const QUIET = 60_000;

export interface Now {
  playing: boolean;
  /** a field has the cursor, or holds words that are kept nowhere else */
  typing: boolean;
  /** a sheet, the screen after an answer, a film over the whole screen: all would be gone */
  holding: boolean;
  /** an answer can still be undone, or is on its way */
  sending: boolean;
  /** they are not looking, or have only just come back and touched nothing */
  away: boolean;
  quiet: number;
}
export const mayRenew = (s: Now) => !s.playing && !s.typing && !s.holding && !s.sending && (s.away || s.quiet >= QUIET);

/** the built script a page asks for; none in development */
export const scriptOf = (html: string): string | undefined => /<script type="module"[^>]* src="(\/assets\/[\w.-]+\.js)"/.exec(html)?.[1];

const FIELDS = 'textarea, input:not([type]), input[type=text], input[type=url], input[type=number], input[type=search]';

function look(away: boolean, quiet: number): Now {
  const at = document.activeElement;
  return {
    playing: [...document.querySelectorAll<HTMLMediaElement>('video, audio')].some((m) => !m.paused && !m.ended)
      || !!document.querySelector('[data-playing="true"]')
      // a player that has not told yet, and was just touched
      || (!away && at?.tagName === 'IFRAME'),
    typing: !!at?.matches(FIELDS)
      || [...document.querySelectorAll<HTMLInputElement>(FIELDS)].some((f) => f.dataset.kept === undefined && f.value !== f.defaultValue),
    holding: !!document.querySelector('[data-hold]'),
    sending: !!box.held() || box.queue().length > 0 || posting() > 0,
    away, quiet,
  };
}

/** Asks now and then, and at every coming back, whether there is a newer page. */
export function useRenewal(): void {
  useEffect(() => {
    const own = document.querySelector('script[type="module"][src]')?.getAttribute('src');
    let touched = Date.now();
    const touch = () => { touched = Date.now(); };
    async function check(back = false) {
      const state = () => look(document.hidden || back, Date.now() - touched);
      if (!own || !mayRenew(state())) return;
      const since = touched;
      try {
        const newest = scriptOf(await (await fetch('/', { cache: 'no-store' })).text());
        // Asked again: the answer took a while, and a thumb may have come meanwhile.
        if (!newest || newest === own || since !== touched || !mayRenew(state())) return;
        // Once for one version: a page that stays old must not load for ever.
        if (sessionStorage.getItem('greenlight.renewed') === newest) return;
        sessionStorage.setItem('greenlight.renewed', newest);
        location.reload();
      } catch { /* no line: then another time */ }
    }
    const seen = () => void check(!document.hidden);
    const often = setInterval(() => void check(), 20_000);
    const kinds = ['pointerdown', 'keydown', 'input', 'scroll'];
    for (const k of kinds) window.addEventListener(k, touch, { capture: true, passive: true });
    document.addEventListener('visibilitychange', seen);
    return () => {
      clearInterval(often);
      for (const k of kinds) window.removeEventListener(k, touch, { capture: true });
      document.removeEventListener('visibilitychange', seen);
    };
  }, []);
}
