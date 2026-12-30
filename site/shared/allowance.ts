/** What the plan of the account in use allows, in a week and in five hours, and how that stands to an even pace up to each reset. Pure. */
export interface Used { /** in percent */ used: number; /** in epoch milliseconds */ resets: number }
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
