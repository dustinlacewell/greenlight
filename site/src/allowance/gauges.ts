/** What a meter of the five hours and of the week says: how much is used, where an even pace would stand, and the reset. Pure. */
import { FIVE_HOURS, forecastOf, paceOf, type Used } from '../../shared/allowance.ts';
import { hour } from '../ui/format.ts';

export interface Gauge { name: string; /** of a hundred */ used: number; /** of a hundred: where it is made shorter by itself, or an even pace would stand */ mark?: number; /** beneath the meter */ value: string; /** it says something they should know now */ warns: boolean; /** all of it, for the pointer and for who hears the page */ title: string }

const HOUR = 3600_000;
const left = (ms: number): string => {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  return minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
};
const paced = (used: number, even: number) => `${Math.round(used)} % is used, an even pace would be at ${Math.round(even)} %.`;

export function ofFive(five: Used | undefined, now: number): Gauge | undefined {
  const pace = five && paceOf(five, now, FIVE_HOURS);
  if (!pace) return undefined;
  const when = forecastOf(five, now);
  const full = when?.before ? (when.minutes ? `Full at ${hour(now + when.minutes * 60_000)}` : `Full until ${hour(five.resets)}`) : undefined;
  return {
    name: '5 hours', used: pace.used, mark: pace.even, warns: !!full, value: full ?? left(five.resets - now),
    title: `Five hours: ${paced(pace.used, pace.even)} ${full && when!.minutes ? `At this pace it is full at ${hour(now + when!.minutes * 60_000)}. ` : ''}Resets ${hour(five.resets)}.`,
  };
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function ofWeek(week: Used | undefined, now: number): Gauge | undefined {
  const pace = week && paceOf(week, now);
  if (!pace) return undefined;
  const day = DAYS[new Date(week.resets).getDay()];
  return {
    name: 'Week', used: pace.used, mark: pace.even, warns: pace.used >= 100, value: week.resets - now < 20 * HOUR ? hour(week.resets) : day,
    title: `The week: ${paced(pace.used, pace.even)} Resets ${day} ${hour(week.resets)}.`,
  };
}
