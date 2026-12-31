/** What the server tells of the days. Only a day that still goes on is asked for again. */
import { dayOf, type Behind, type DayLine, type DeptFeed, type HistoryDay, type HistoryMedia, type HistoryStories } from '../../shared/history.ts';
import { useAsked } from '../ui/useAsked.ts';

const API = '/api/history';
const goesOn = (day?: string) => day === dayOf(Date.now());
const often = (day?: string) => (goesOn(day) ? { every: 6000 } : { every: 120_000 });

const only = (of?: string) => (of ? `?of=${encodeURIComponent(of)}` : '');

export const useDays = () => useAsked<{ days: DayLine[] }>(API, { every: 30_000 });
/** What one department did. `again`: asked at once when this changes. */
export const useFeedOf = (dept: string, again: unknown) => useAsked<DeptFeed>(`${API}${only(dept)}`, { every: 30_000, again });
export const useDay = (day?: string) => useAsked<HistoryDay>(day && `${API}/${day}`, often(day));
export const useDayMedia = (day?: string) => useAsked<HistoryMedia>(day && `${API}/${day}/media`, often(day));
export const useStories = (day?: string, of?: string) => useAsked<HistoryStories>(day && `${API}/${day}/stories${only(of)}`, often(day));
export const useBehind = (day: string, key: string) => useAsked<Behind>(`${API}/${day}/row?key=${encodeURIComponent(key)}`, often(day));
