/** The parts of the Library, in one table: its column, a phone's list, the titles of the pages and the places are drawn from it. Pure. */
import { RESEARCH } from '../departments/address.ts';
import { OWNED, TALKS } from '../desk/studio/address.ts';
import { production } from '../production.ts';
import type { Route } from '../route.ts';

export type ShelfId = 'hearts' | 'said' | 'showed' | 'eye' | 'made' | 'owned' | 'known' | 'talks';
export interface Shelf { id: ShelfId; to: string; name: string }

export const SHELVES: Shelf[] = [
  { id: 'hearts', to: '/hearts', name: 'What you love' },
  { id: 'said', to: '/words', name: 'Your words' },
  { id: 'showed', to: '/words/showed', name: 'What you showed us' },
  ...(production.bets ? [{ id: 'eye', to: '/words/eye', name: 'Do they know your eye?' } as const] : []),
  { id: 'made', to: '/film/made', name: 'How it was made' },
  { id: 'owned', to: OWNED, name: 'What we own' },
  { id: 'known', to: RESEARCH, name: 'What we know' },
  { id: 'talks', to: TALKS, name: 'All talks' },
];

export const shelfRow = (id: ShelfId): Shelf => SHELVES.find((s) => s.id === id)!;

/** The part an address opens; none where it is no page of the Library. The Library itself opens the first. */
export function shelfAt({ view, id }: Pick<Route, 'view' | 'id'>): ShelfId | undefined {
  if (view === 'library' || view === 'hearts') return 'hearts';
  if (view === 'words') return id === 'showed' || (id === 'eye' && production.bets) ? id : 'said';
  if (view === 'made') return 'made';
  if (view === 'studio') return id === 'owned' ? 'owned' : 'talks';
  return view === 'departments' && id === 'research' ? 'known' : undefined;
}

/** The address of the list that stands, without what is only opened beside it. */
export function listAt(url: string): string {
  const [path, search = ''] = url.split('?', 2);
  const query = new URLSearchParams(search);
  for (const beside of ['page', 'part', 'to', 'open', 'called']) query.delete(beside);
  return query.size ? `${path}?${query}` : path;
}
