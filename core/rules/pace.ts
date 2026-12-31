/** How much of the plan's tokens should be used by now, in a week and in five hours, and what follows (docs/formats/pace.md). Pure. */
import type { Heard, Used } from '../formats/allowance.ts';
import { fixed } from '../formats/numbers.ts';
import { clockText, dayText, when } from '../formats/times.ts';
import type { Whole } from '../formats/settings.ts';

export type { Used };
/** The week's numbers. `five`: those of the five hours that run now; missing while none do. */
export interface Allowance extends Used { five?: Used }
export interface Pace { used: number; /** where an even pace would stand now, in percent */ even: number; /** above 0: used faster than that */ by: number }
/** At the pace of these hours so far: in how many minutes all is used, and whether that comes before the reset. */
export interface Forecast { minutes: number; before: boolean }

const HOUR = 3600_000;
export const WEEK = 7 * 24 * HOUR;
export const FIVE_HOURS = 5 * HOUR;
/** Before that the first few steps would speak for five hours. */
const TOO_EARLY = 20 * 60_000;

/** Nothing once that time is over: the number belongs to the old one. */
export function paceOf({ used, resets }: Used, now: number, length = WEEK): Pace | undefined {
  const gone = (now - (resets - length)) / length;
  if (!(gone >= 0 && gone < 1)) return undefined;
  const even = gone * 100;
  return { used, even, by: Math.round(used - even) };
}

/** Nothing in the first 20 minutes, nothing once the hours are over, and nothing where nothing is used. */
export function forecastOf({ used, resets }: Used, now: number, length = FIVE_HOURS): Forecast | undefined {
  const gone = now - (resets - length);
  if (gone < 0 || gone >= length) return undefined;
  if (used >= 100) return { minutes: 0, before: true };
  if (gone < TOO_EARLY || used <= 0) return undefined;
  const left = gone * (100 - used) / used;
  return { minutes: Math.round(left / 60_000), before: left < resets - now };
}

/** So far from the line, in per cent, is still on it. */
const BAND = 5;
/** Per cent of the five hours; the site wakes the director at the same number. */
const MUCH = 80;

/** `week` of greenlight.json, its times read; one without them has none. */
export interface Week { starts?: Date; ends?: Date; from: number; aim: number }

/** The week as the settings write it; a time without its year is one of the year around `now`. */
export const weekAt = ({ starts, ends, from, aim }: Whole['week'], now: Date): Week => ({ starts: when(starts, now), ends: when(ends, now), from, aim });

/** Per cent that should be used at this moment: a straight way from where the count began to the aim. */
const line = (starts: number, ends: number, from: number, aim: number, now: number): number =>
  from + (aim - from) * Math.min(1, Math.max(0, (now - starts) / Math.max(1000, ends - starts)));

/** Where the week should stand now. A week of the settings that is over gives way to the plan's own, where that is known. */
export function wanted({ starts, ends, from, aim }: Week, now: number, resets?: number): number | undefined {
  if (starts && ends && (resets === undefined || now < +ends)) return line(+starts, +ends, from, aim, now);
  return resets === undefined ? undefined : line(resets - WEEK, resets, 0, aim, now);
}
export type Standing = 'under' | 'on' | 'over';
export const standingAt = (used: number, wanted: number): Standing => (used > wanted + BAND ? 'over' : used < wanted - BAND ? 'under' : 'on');
/** The five hours are nearly used up, and will be before they are reset. */
export const runsOut = ({ at, five }: Heard): boolean => !!five && five.used >= MUCH && !!forecastOf(five, at)?.before;

/** The five hours are used clearly faster than they pass, and will be used up before they are reset. */
export const tooFast = ({ at, five }: Heard): boolean => !!five && !!forecastOf(five, at)?.before && (paceOf(five, at, FIVE_HOURS)?.by ?? 0) > BAND;

/** Too much is used, by any of the three. */
export const isOver = (h: Heard, week: Week): boolean => runsOut(h) || tooFast(h) || standingAt(h.week.used, wanted(week, h.at, h.week.resets)!) === 'over';

/* --- as the command says it --- */

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** 21:10, or Mon 8 March 09:00 where it is another day */
export function clock(then: Date, now: Date): string {
  const time = clockText(then).slice(11);
  return dayText(then) === dayText(now) ? time : `${DAYS[then.getDay()]} ${then.getDate()} ${MONTHS[then.getMonth()]} ${time}`;
}

const FOLLOWS: Record<Standing, string> = { over: 'over: begin nothing new, finish what runs', under: 'under: begin the next thing that is wanted anyway', on: 'on the line' };
/** The nearer limit goes first: a week with room left is no use while the five hours run out. */
export function follows(used: number, wanted: number, known?: Heard): string {
  if (known && runsOut(known)) return `the five hours run out: begin nothing new until ${clock(new Date(known.five!.resets), new Date(known.at))}`;
  return FOLLOWS[standingAt(used, wanted)];
}

/** When all is used at the pace so far, if that comes before the reset. */
function fullAt({ used, resets }: Used, now: number): number | undefined {
  const gone = now - (resets - FIVE_HOURS);
  if (used >= 100) return now;
  if (used <= 0 || gone < TOO_EARLY) return undefined;
  const at = now + gone * ((100 - used) / used);
  return at < resets ? at : undefined;
}

/** The week and the five hours, one plain line each: what is used, where an even pace stands, when it is reset, and when all will be used. */
export function spoken({ at, week, five }: Heard, wanted: number): string[] {
  const now = new Date(at);
  const one = (title: string, { used, resets }: Used, even: number) =>
    `${title}: ${fixed(used, 0)} % used, an even pace stands at ${fixed(even, 0)} %, resets ${clock(new Date(resets), now)}`;
  const full = five && fullAt(five, at);
  const end = full === undefined ? '' : full === at ? '; nothing is left before the reset' : `; full at about ${clock(new Date(full), now)}, before the reset`;
  return [one('The week', week, wanted), ...(five ? [one('These five hours', five, line(five.resets - FIVE_HOURS, five.resets, 0, 100, at)) + end] : [])];
}
