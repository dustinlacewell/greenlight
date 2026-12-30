/**
 * Every place has an address: /shot/harbour%2Ffirst-boat, /director, /cooking; a page of a place stands under it: /departments/research,
 * /work/harbour-first-boat/media. Back works, and a link can be sent.
 */
import { useSyncExternalStore } from 'react';
import { newAddress } from '../shared/old-addresses.ts';
import { pageOf } from './things/thing.ts';

export interface Route {
  view: 'home' | 'work' | 'days' | 'day' | 'judge' | 'departments' | 'cooking' | 'film' | 'scene' | 'shot' | 'compare' | 'choose' | 'play' | 'made' | 'words' | 'studio' | 'hearts' | 'notifications' | 'director' | 'elements' | 'element';
  id: string;
  /** the tab of an effort, or of a day */
  part?: string;
  query: URLSearchParams;
}

const listeners = new Set<() => void>();
export const subscribe = (f: () => void) => {
  listeners.add(f);
  window.addEventListener('popstate', f);
  return () => { listeners.delete(f); window.removeEventListener('popstate', f); };
};

export const address = () => location.pathname + location.search;

export function go(url: string, replace = false, state: unknown = null): void {
  history[replace ? 'replaceState' : 'pushState'](state, '', url);
  for (const f of listeners) f();
}

export function parse(path: string, search: string): Route {
  const [a = '', b = '', c = ''] = newAddress(path).split('/').filter(Boolean).map(decodeURIComponent);
  const query = new URLSearchParams(search);
  if (a === 'shot' && b) return { view: c === 'compare' ? 'compare' : 'shot', id: b, query };
  if (a === 'element' && b) return { view: a, id: b, query };
  if (a === 'elements') return { view: a, id: '', query };
  if (a === 'choose' && b) return { view: 'choose', id: b, query };
  if (a === 'scene' && b) return { view: a, id: b, query };
  if (a === 'play') return { view: 'play', id: '', query };
  if (a === 'film' && b === 'made') return { view: 'made', id: '', query };
  if (a === 'words') return { view: 'words', id: b, query };
  if (a === 'notifications') return { view: a, id: b, query };
  if (a === 'studio') return { view: 'studio', id: b, query };
  if (!a) return { view: 'home', id: '', query };
  if (a === 'work' || a === 'day') return { view: b ? a : 'home', id: b, part: c || undefined, query };
  if (a === 'days') return { view: a, id: '', query };
  // What stands open there is read by the departments themselves (departments/address.ts).
  if (a === 'departments') return { view: a, id: b, query };
  if (a === 'judge' || a === 'cooking' || a === 'hearts' || a === 'director') return { view: a, id: '', query };
  return { view: 'film', id: 'film', query };
}

/** The page. What is opened over it is not part of it: opening and closing leave the page as it stands. */
export function useRoute(): Route {
  const url = useSyncExternalStore(subscribe, () => pageOf(address()));
  const cut = url.indexOf('?');
  return cut < 0 ? parse(url, '') : parse(url.slice(0, cut), url.slice(cut));
}
