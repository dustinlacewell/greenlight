/**
 * The places, in one table: the desk's bar, the phone's foot, the keys and the help are drawn from it. A new place is
 * one row here and its page in desk/Desk.tsx and app.tsx. The lists inside a place: shelves.ts. Pure.
 */
import type { IconName } from '../deck/icons.tsx';
import { KEYS_ON_TRIAL } from '../console/trial.ts';
import type { Route } from '../route.ts';
import { DEPARTMENTS } from '../departments/address.ts';
import { DIRECTOR } from '../director/address.ts';
import { HEARTS } from '../heart/address.ts';
import { HOME } from '../home/address.ts';
import { crewShelfAt, shelfNamed } from './shelves.ts';

export type Place = 'home' | 'judge' | 'departments' | 'cooking' | 'film' | 'loved' | 'director';

export interface PlaceRow {
  id: Place;
  to: string;
  name: string;
  /** at the foot of a phone, where the whole name has no room */
  short?: string;
  icon: IconName;
  /** what one does there */
  title: string;
  /** a number beside its name says how much there waits for them */
  counts?: boolean;
}

export const PLACES: PlaceRow[] = [
  { id: 'home', to: HOME, name: 'Home', icon: 'home', title: 'What is being worked on now, and what happened, newest first' },
  { id: 'director', to: DIRECTOR, name: 'Director', icon: 'words', title: 'Talk with the director of this film' },
  { id: 'judge', to: '/judge', name: 'Judge', icon: 'eye', title: 'Look at one film and say what it is', counts: true },
  { id: 'departments', to: DEPARTMENTS, name: 'Departments', short: 'Crew', icon: 'crew', title: 'Who does which part of the work, what they know and own, and how the shots were made' },
  { id: 'film', to: '/film', name: 'Film', icon: 'film', title: 'Put the film together: its scenes, and the shots in them' },
  { id: 'loved', to: HEARTS, name: 'Loved', icon: 'heart', title: 'Everything you gave a heart, newest first' },
  { id: 'cooking', to: '/cooking', name: 'Cooking', icon: 'cook', title: 'What the graphics card draws now, what waits for it, and what came out today' },
];

/** Whether the menu, the foot of the phone and the bell are the ones made of keys (src/console). */
export const OF_KEYS = KEYS_ON_TRIAL;

export const placeRow = (id: Place): PlaceRow => PLACES.find((p) => p.id === id)!;

/** A page among others that belong together, a tab at their top. The first is the one their own address opens. */
export interface PageRow { id: string; to: string; name: string }

const AT: Partial<Record<Route['view'], Place>> = {
  home: 'home', work: 'home', days: 'home', day: 'home', judge: 'judge', choose: 'judge', departments: 'departments', cooking: 'cooking', hearts: 'loved', director: 'director', words: 'director',
};
export const placeOf = (route: Pick<Route, 'view' | 'id'>): Place => (crewShelfAt(route) ? 'departments' : AT[route.view] ?? 'film');

/** What the page is called where that is not the name of its place. */
export function pageNamed(route: Pick<Route, 'view' | 'id'>): string | undefined {
  if (route.view === 'notifications') return 'Notifications';
  return shelfNamed(route);
}
