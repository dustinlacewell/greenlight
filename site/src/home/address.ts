/** Where Home stands, and Home from a day on: /?day=2026-12-27. Pure. */
import { isDay } from '../../shared/history.ts';
import type { Route } from '../route.ts';

export const HOME = '/';
export const homeFrom = (day?: string): string => (day ? `${HOME}?day=${day}` : HOME);
export const dayAsked = ({ query }: Pick<Route, 'query'>): string | undefined => {
  const day = query.get('day') ?? '';
  return isDay(day) ? day : undefined;
};
