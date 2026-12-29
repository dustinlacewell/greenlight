/**
 * The layer over the page. The page below stays mounted and stands still: it takes no key, no click and no focus, and
 * what played there stops. When the layer goes, the focus is where it was.
 */
import { createContext, useEffect, useLayoutEffect, useState, type RefObject } from 'react';
import { back } from './open.ts';

/** Whose keys a player listens to: the opened thing's, else the page's. */
export const KeysFrom = createContext<RefObject<HTMLElement | null> | null>(null);

const YOUTUBE = 'https://www.youtube-nocookie.com';

function hush(page: HTMLElement): void {
  for (const m of page.querySelectorAll<HTMLMediaElement>('video, audio')) m.pause();
  for (const f of page.querySelectorAll<HTMLIFrameElement>(`iframe[src^="${YOUTUBE}"]`)) {
    f.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }), YOUTUBE);
  }
}

/** The page stands still for as long as the layer that calls this is there. */
export function useStillPage(dialog: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const page = document.getElementById('root')!;
    const was = document.activeElement as HTMLElement | null;
    hush(page);
    page.inert = true;
    dialog.current?.focus({ preventScroll: true });
    return () => {
      page.inert = false;
      if (was && page.contains(was)) was.focus({ preventScroll: true });
    };
  }, [dialog]);
}

/**
 * While something is opened the keys are for it alone. Set up with the site itself, before any page listens, so that
 * this one is asked first.
 */
export function useKeyGuard(dialog: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const first = (e: KeyboardEvent) => {
      const opened = dialog.current;
      if (!opened) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); back(); return; }
      if (opened.contains(e.target as Node)) return;
      // The focus was lost, as when a button that had it is gone: the key is still for what is opened.
      e.preventDefault();
      e.stopImmediatePropagation();
      opened.focus({ preventScroll: true });
      opened.dispatchEvent(new KeyboardEvent('keydown', e));
    };
    window.addEventListener('keydown', first, true);
    return () => window.removeEventListener('keydown', first, true);
  }, [dialog]);
}

/** The box the layer is drawn in, beside the page and not inside it. Keys that were for the layer end there. */
export function useBeside(): HTMLElement {
  const [box] = useState(() => document.createElement('div'));
  useLayoutEffect(() => {
    const last = (e: Event) => e.stopPropagation();
    document.body.append(box);
    box.addEventListener('keydown', last);
    return () => {
      box.removeEventListener('keydown', last);
      box.remove();
    };
  }, [box]);
  return box;
}
