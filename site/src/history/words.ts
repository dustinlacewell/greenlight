/** How History says a day, a row and a number. Pure. */
import { dayOf, startOf, type DayLine, type HistoryPlace, type HistoryRow } from '../../shared/history.ts';
import type { MediaKind } from '../../../core/formats/kinds.ts';
import { hour } from '../ui/format.ts';

const daysAgo = (day: string, now: number) => Math.round((startOf(dayOf(now)) - startOf(day)) / 86_400_000);
const date = (day: string, weekday: 'long' | 'short') => new Date(startOf(day)).toLocaleDateString('en-GB', { weekday, day: 'numeric', month: 'long' }).replace(',', '');

/** "Saturday 27 December" */
export const dayName = (day: string): string => date(day, 'long');
/** "Today", "Yesterday"; nothing for the days before. */
export const nearName = (day: string, now = Date.now()): string | undefined => ['Today', 'Yesterday'][daysAgo(day, now)];

const some = (n: number, one: string, many = `${one}s`) => (n ? [`${n} ${n === 1 ? one : many}`] : []);
export const muchIn = (d: Pick<DayLine, 'talks' | 'media' | 'posts'>): string => [...some(d.posts ?? 0, 'post'), ...some(d.talks, 'talk'), ...some(d.media, 'picture or film', 'pictures and films')].join(', ') || 'Little is left of this day';

/** The hours of a row: a talk lasts, the rest happens; of an old mark only the day is known. */
export const hoursOf = (r: Pick<HistoryRow, 'ts' | 'end' | 'hourless' | 'what'>): string =>
  (r.hourless ? '' : r.end && r.end - r.ts > 60_000 && ['room', 'order'].includes(r.what) ? `${hour(r.ts)} to ${hour(r.end)}` : hour(r.ts));

const THINGS: Record<MediaKind, [string, string]> = { image: ['picture', 'pictures'], video: ['film', 'films'], audio: ['sound', 'sounds'] };
/** "12 new pictures", "1 new film", "9 new files" where they are of several kinds. */
export function newThings(r: Pick<HistoryRow, 'count' | 'files'>): string {
  const n = r.count ?? r.files.length;
  const kinds = [...new Set(r.files.map((f) => f.kind))];
  const words = kinds.length === 1 ? THINGS[kinds[0]] : ['picture or film', 'pictures and films'];
  return `${n} new ${words[n === 1 ? 0 : 1]}`;
}

/** Who a row begins with. */
export const whoOf = (r: HistoryRow): string => (r.what === 'made' ? newThings(r) : r.what === 'order' ? (r.count ? `Director to ${r.count} makers` : 'Director to a maker') : r.who);
/** How many of what lie behind it, where one row stands for several. */
export function behindOf(r: HistoryRow): string | undefined {
  if (!r.count || r.count < 2) return;
  if (r.what === 'room') return `${r.count} messages`;
  if (r.what === 'order') return `${r.count} talks`;
  return r.what === 'said' ? `${r.count} remarks` : undefined;
}

/** The innermost place, as the name a row stands under. */
export const placeName = (ids: string[], places: HistoryPlace[]): string | undefined => places.find((p) => p.id === ids[ids.length - 1])?.name;

export interface PlaceGroup { name: string; places: HistoryPlace[] }
/** The menu of shots: each scene with what lies in it. */
export const groupsOf = (places: HistoryPlace[]): PlaceGroup[] =>
  places.filter((p) => !p.scene).map((scene) => ({ name: scene.name, places: [scene, ...places.filter((p) => p.scene === scene.id)] }));

interface Belongs { places: string[]; depts?: string[] }
export const chosen = <T extends Belongs>(all: T[], shot?: string, dept?: string): T[] =>
  all.filter((x) => (!shot || x.places.includes(shot)) && (!dept || x.depts?.includes(dept)));

/** A sound has no picture to know it by, so it goes by the name of its file: "Hall tone 3". */
export function soundName(path: string): string {
  const words = path.slice(path.lastIndexOf('/') + 1).replace(/\.\w+$/, '').replace(/[-_]+/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}
