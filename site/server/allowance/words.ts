/** The allowance in words for the director. Pure. */
import { FIVE_HOURS, forecastOf, paceOf, WEEK, type Used } from '../../shared/allowance.ts';
import type { KeptAllowance } from './file.ts';

const MINUTE = 60_000;
const two = (n: number) => String(n).padStart(2, '0');
/** "21:10", or "Monday 8 March, 09:00" where it is another day */
export function timeOf(then: number, now: number): string {
  const d = new Date(then);
  const hour = `${two(d.getHours())}:${two(d.getMinutes())}`;
  return d.toDateString() === new Date(now).toDateString() ? hour : `${d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}, ${hour}`;
}

/** "62 % used, an even pace would be at 50 %, resets 21:10" */
function standing(one: Used, at: number, length: number): string {
  const pace = paceOf(one, at, length);
  return `${Math.round(one.used)} % used, ${pace ? `an even pace would be at ${Math.round(pace.even)} %, ` : ''}resets ${timeOf(one.resets, at)}`;
}
function full(five: Used, at: number): string {
  const when = forecastOf(five, at);
  if (!when?.before) return '';
  return when.minutes ? `, full at about ${timeOf(at + when.minutes * MINUTE, at)}, before the reset` : ', nothing is left before the reset';
}

/** One line with both numbers, for the words of the hour. */
export const tokensLine = ({ at, week, five }: KeptAllowance): string =>
  `[The site: the tokens of the plan. The week: ${standing(week, at, WEEK)}.${five ? ` The five hours that run now: ${standing(five, at, FIVE_HOURS)}${full(five, at)}.` : ''}]`;

const MUCH = 80;
/** They are nearly used up, and will be before they are reset. */
export const runsOut = ({ at, five }: KeptAllowance): boolean => !!five && five.used >= MUCH && !!forecastOf(five, at)?.before;

export const runsOutWords = (five: Used, at: number, quiet: string): string =>
  `[The site: ${Math.round(five.used)} % of the tokens of these five hours is used${full(five, at)}. They are reset at ${timeOf(five.resets, at)}: begin no new maker until then. This is not from the patron. If there is nothing they need to hear, write only ${quiet}, which is not shown.]`;
