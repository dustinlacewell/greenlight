/** What the plan of the account in use allows in a week, and how that stands to an even pace up to its reset. Pure. */
export interface Allowance { /** in percent */ used: number; /** in epoch milliseconds */ resets: number }
export interface Pace { used: number; /** where an even pace would stand now, in percent */ even: number; /** above 0: used faster than that */ by: number }

const WEEK = 7 * 24 * 3600_000;

/** Nothing once the week is over: the number belongs to the old one. */
export function paceOf({ used, resets }: Allowance, now: number): Pace | undefined {
  const gone = (now - (resets - WEEK)) / WEEK;
  if (!(gone >= 0 && gone < 1)) return undefined;
  const even = gone * 100;
  return { used, even, by: Math.round(used - even) };
}
