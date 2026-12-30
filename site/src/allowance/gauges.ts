/** What a bar of the five hours and of the week shows, and what its tip says: the numbers, an even pace, and the reset. Pure. */
import { FIVE_HOURS, forecastOf, paceOf, type Used } from '../../shared/allowance.ts';
import { tipOf } from '../console/tip/tip.ts';
import { hour } from '../ui/format.ts';

export interface Gauge { name: string; /** of a hundred; missing: not known */ used?: number; /** it says something they should know now */ warns: boolean; /** all it knows (console/tip/tip.ts) */ tip: string }

/** from here on a bar asks for them */
export const NEARLY = 85;
const asks = ({ used, even }: { used: number; even: number }) => used >= NEARLY || used > even;

const DAY = 24 * 3600_000;
const left = (ms: number): string => {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  if (ms > DAY) return `${Math.floor(minutes / 1440)} d ${Math.floor(minutes % 1440 / 60)} h`;
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
};
const share = (n: number) => `${Math.round(n)} %`;
const unknown = (name: string, tip: string): Gauge => ({ name, warns: false, tip: tipOf(tip, 'Not known yet') });

export function ofFive(five: Used | undefined, now: number): Gauge {
  const pace = five && paceOf(five, now, FIVE_HOURS);
  if (!pace) return unknown('5 hours', 'Five hours');
  const when = forecastOf(five, now);
  const full = when?.before ? (when.minutes ? ['Full at this pace', hour(now + when.minutes * 60_000)] : ['Full', `until ${hour(five.resets)}`]) as [string, string] : undefined;
  return {
    name: '5 hours', used: pace.used, warns: asks(pace) || !!full,
    tip: tipOf('Five hours', ['Used', share(pace.used)], ['Even pace', share(pace.even)], full, ['Resets', `${hour(five.resets)}, in ${left(five.resets - now)}`]),
  };
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export function ofWeek(week: Used | undefined, now: number): Gauge {
  const pace = week && paceOf(week, now);
  if (!pace) return unknown('Week', 'The week');
  return {
    name: 'Week', used: pace.used, warns: asks(pace),
    tip: tipOf('The week', ['Used', share(pace.used)], ['Even pace', share(pace.even)], ['Resets', `${DAYS[new Date(week.resets).getDay()]} ${hour(week.resets)}, in ${left(week.resets - now)}`]),
  };
}
