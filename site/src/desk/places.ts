/**
 * The places, in one table: the desk's bar, the phone's foot, the keys and the help are drawn from it. A new place is
 * one row here and its page in desk/Desk.tsx and app.tsx. What lies in the Library: library/rows.ts. Pure.
 */
import type { IconName } from '../deck/icons.tsx';
import type { Route } from '../route.ts';
import { DEPARTMENTS } from '../departments/address.ts';
import { DIRECTOR } from '../director/address.ts';
import { HOME } from '../home/address.ts';
import { production } from '../production.ts';
import { OWNED, TALKS } from './studio/address.ts';

export type Place = 'home' | 'judge' | 'departments' | 'cooking' | 'film' | 'library' | 'director';

export interface PlaceRow {
  id: Place;
  to: string;
  name: string;
  /** at the foot of a phone, where the whole name has no room */
  short?: string;
  icon: IconName;
  /** what one does there */
  title: string;
  /** how the number beside its name reads: something needs them, or something is new */
  badge?: 'needs' | 'news';
}

export const PLACES: PlaceRow[] = [
  { id: 'home', to: HOME, name: 'Home', icon: 'home', title: 'What is being worked on now, and what happened, newest first' },
  { id: 'judge', to: '/judge', name: 'Judge', icon: 'eye', title: 'Look at one film and say what it is', badge: 'needs' },
  { id: 'departments', to: DEPARTMENTS, name: 'Departments', short: 'Crew', icon: 'crew', title: 'Who does which part of the work, how they think, and what they found out' },
  { id: 'cooking', to: '/cooking', name: 'Cooking', icon: 'cook', title: 'What the graphics card draws now, what waits for it, and what came out today' },
  { id: 'film', to: '/film', name: 'Film', icon: 'film', title: 'Put the film together: its scenes, and the shots in them' },
  { id: 'library', to: '/library', name: 'Library', icon: 'books', title: 'What you love, your words, how it was made, what we know, every talk', badge: 'news' },
  { id: 'director', to: DIRECTOR, name: 'Director', icon: 'words', title: 'Talk with the director of this film' },
];

export const placeRow = (id: Place): PlaceRow => PLACES.find((p) => p.id === id)!;

/** A page among others that belong together, a tab at their top. The first is the one their own address opens. */
export interface PageRow { id: string; to: string; name: string }
const BETS: PageRow = { id: 'eye', to: '/words/eye', name: 'Do they know your eye?' };
export const PARTS: Record<'words' | 'studio', PageRow[]> = {
  words: [{ id: '', to: '/words', name: 'What you said' }, { id: 'showed', to: '/words/showed', name: 'What you showed us' },
    ...(production.bets ? [BETS] : [])],
  studio: [{ id: 'owned', to: OWNED, name: 'What we own' },
    { id: 'talks', to: TALKS, name: 'All talks' }],
};

const AT: Partial<Record<Route['view'], Place>> = {
  home: 'home', work: 'home', days: 'home', day: 'home', judge: 'judge', choose: 'judge', departments: 'departments', cooking: 'cooking', library: 'library', words: 'library', studio: 'library', made: 'library', hearts: 'library', director: 'director',
};
export const placeOf = (route: Pick<Route, 'view'>): Place => AT[route.view] ?? 'film';

/** The page behind a row of the Library that stands; the first of its tabs where the address names none. */
export function pageOf(route: Pick<Route, 'view' | 'id'>): Pick<PageRow, 'id' | 'name'> | undefined {
  if (route.view === 'made') return { id: 'made', name: 'How it was made' };
  if (route.view === 'notifications') return { id: 'notifications', name: 'Notifications' };
  if (route.view === 'hearts') return { id: 'hearts', name: 'What you love' };
  const pages = route.view === 'words' || route.view === 'studio' ? PARTS[route.view] : undefined;
  return pages?.find((p) => p.id === route.id) ?? pages?.[0];
}
