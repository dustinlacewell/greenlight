/** Where one stands in the departments, as the address says it, and Esc one step up. */
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { dayAsked } from '../home/address.ts';
import { address, go, subscribe } from '../route.ts';
import { pageOf } from '../things/thing.ts';
import { above, isKeeps, parseAt, searchAt, type At } from './address.ts';

export interface Stands { at: At; /** what is sought */ words: string; url: string; /** the list of its parts */ keeps: boolean; /** the day its feed begins at */ day?: string }

export function useStands(): Stands {
  const url = useSyncExternalStore(subscribe, () => pageOf(address()));
  return useMemo(() => {
    const [path, search = ''] = url.split('?', 2);
    const query = new URLSearchParams(search);
    return { url, at: parseAt(path), keeps: isKeeps(path), day: dayAsked({ query }), words: query.get('q')?.trim() ?? '' };
  }, [url]);
}

/** Before the desk's own Esc leaves the place. */
export function useStepUp({ at, words }: Stands): void {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('.lightbox, .help, .thing') || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) return;
      const to = words ? searchAt('', at.dept ?? (at.part === 'list' ? undefined : 'research')) : above(at);
      if (!to) return;
      e.stopImmediatePropagation();
      go(to);
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, [at, words]);
}
