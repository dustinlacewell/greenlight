/**
 * The lists of the site, in one table, each in the place it belongs to: what the crew knows and owns stands with the
 * departments, what they said and showed with the director. The columns, a phone's tabs and the titles are drawn from it. Pure.
 */
import { RESEARCH } from '../departments/address.ts';
import { production } from '../production.ts';
import type { Route } from '../route.ts';
import type { Here } from '../things/here.tsx';
import { OWNED, TALKS } from './studio/address.ts';

export type CrewShelf = 'known' | 'owned' | 'made' | 'talks' | 'eye';
export type WordShelf = 'said' | 'showed';
export type ShelfId = CrewShelf | WordShelf;
export interface Shelf<Id = ShelfId> { id: Id; to: string; name: string }
/** What a list is given. */
export type PartProps = Here & { route: Route };

export const CREW_SHELVES: Shelf<CrewShelf>[] = [
  { id: 'known', to: RESEARCH, name: 'What we know' },
  { id: 'owned', to: OWNED, name: 'What we own' },
  { id: 'made', to: '/film/made', name: 'How it was made' },
  { id: 'talks', to: TALKS, name: 'All talks' },
  ...(production.bets ? [{ id: 'eye', to: '/words/eye', name: 'Do they know your eye?' } as const] : []),
];
export const WORD_SHELVES: Shelf<WordShelf>[] = [
  { id: 'said', to: '/words', name: 'Your words' },
  { id: 'showed', to: '/words/showed', name: 'What you showed us' },
];

type Asked = Pick<Route, 'view' | 'id'>;
export function crewShelfAt({ view, id }: Asked): CrewShelf | undefined {
  if (view === 'words') return id === 'eye' && production.bets ? 'eye' : undefined;
  if (view === 'made') return 'made';
  if (view === 'studio') return id === 'owned' ? 'owned' : 'talks';
  return view === 'departments' && id === 'research' ? 'known' : undefined;
}
export function wordShelfAt(route: Asked): WordShelf | undefined {
  if (route.view !== 'words' || crewShelfAt(route)) return undefined;
  return route.id === 'showed' ? 'showed' : 'said';
}
export function shelfNamed(route: Asked): string | undefined {
  const on = crewShelfAt(route) ?? wordShelfAt(route);
  return [...CREW_SHELVES, ...WORD_SHELVES].find((s) => s.id === on)?.name;
}

/** The address of the list that stands, without what is only opened beside it. */
export function listAt(url: string): string {
  const [path, search = ''] = url.split('?', 2);
  const query = new URLSearchParams(search);
  for (const beside of ['page', 'part', 'to', 'open', 'called']) query.delete(beside);
  return query.size ? `${path}?${query}` : path;
}
