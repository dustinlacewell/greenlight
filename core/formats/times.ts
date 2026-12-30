/** The time as all pages write it: 2027-03-02 14:05, by the clock on the wall of this computer. Pure: whoever asks brings the time of now. */
import { strip } from './text.ts';

const MINUTE = 60_000;
const DAY = 86_400_000;
const two = (n: number) => String(n).padStart(2, '0');

export const dayText = (d: Date): string => `${String(d.getFullYear()).padStart(4, '0')}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
/** "2027-03-02 14:05" */
export const clockText = (d: Date): string => `${dayText(d)} ${two(d.getHours())}:${two(d.getMinutes())}`;
/** "2027-03-02T14:05:09", as the feeds have it */
export const secondsText = (d: Date): string => `${clockText(d).replace(' ', 'T')}:${two(d.getSeconds())}`;

/** The time of these numbers, or nothing where the calendar has no such day. */
function moment(year: number, month: number, day: number, hour: number, minute: number): Date | undefined {
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > new Date(Date.UTC(2000 + (year % 400), month, 0)).getUTCDate() || hour > 23 || minute > 59) return undefined;
  const at = new Date(2000, month - 1, day, hour, minute);
  at.setFullYear(year, month - 1, day);
  return at;
}

/** Reads a time that is nothing else. One without a year is the newest such day; a job may be planned up to a day ahead. */
export function when(text: string, now: Date): Date | undefined {
  const short = /^(\d\d)-(\d\d) (\d\d):(\d\d)$/.exec(strip(text));
  if (short) {
    const [month, day, hour, minute] = short.slice(1).map(Number);
    const at = moment(now.getFullYear(), month, day, hour, minute);
    return at && at.getTime() > now.getTime() + DAY ? moment(now.getFullYear() - 1, month, day, hour, minute) : at;
  }
  const m = /^(\d{4})-(\d\d?)-(\d\d?)\s+(\d\d?):(\d\d?)$/.exec(strip(text));
  return m ? moment(+m[1], +m[2], +m[3], +m[4], +m[5]) : undefined;
}

/** The first time in a text: "2026-12-26 16:05", "2026-12-26" or "12-26 16:05" (year of `now`). NaN if there is none. */
export function stamp(text: string, now: Date = new Date()): number {
  const m = /(?:(\d{4})-)?(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d))?/.exec(text);
  if (!m) return NaN;
  const at = (year: number) => new Date(year, +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0)).getTime();
  if (m[1]) return at(+m[1]);
  const t = at(now.getFullYear());
  return t > now.getTime() + DAY ? at(now.getFullYear() - 1) : t;
}

/** Whole minutes that have truly gone by, also over the night in which the clocks are changed. */
export const minutesBetween = (earlier: Date, later: Date): number => Math.floor((later.getTime() - earlier.getTime()) / MINUTE);
/** Whole days since the beginning of a day like 2027-03-02, by the calendar. */
export function daysSince(day: string, now: Date): number {
  const [y, m, d] = day.split('-').map(Number);
  return Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(y, m - 1, d)) / DAY);
}
