/** Planned events (docs/formats/planned.md): when one comes, read, said and reckoned. By the clock on the wall of this computer, so 09:00 stays 09:00 when summer time begins. Pure. */
import { Refused } from '../refused.ts';
import { jsonOf, jsonText } from './json.ts';
import { unix } from './text.ts';
import { clockText, when as timeOf } from './times.ts';

/** Monday is 1, Sunday is 7. `at`: "09:00", by the clock of the computer the site runs on. */
export type When =
  | { every: 'once'; on: string; at: string }
  | { every: 'hour'; minute: number }
  | { every: 'day'; at: string }
  | { every: 'week'; days: number[]; at: string };

/** `handed`: the director was given it, and the end of that turn was not seen, or not yet. `done`: that turn has ended. `again`: it broke off, and comes once more. `failed`: it broke off too often, and is not tried again. */
export interface LastRun { at: number; /** the time it was due */ due?: number; how: 'handed' | 'done' | 'again' | 'failed'; /** the site was off when it was due */ late?: boolean; /** why it broke off */ why?: string }

/** As it lies on the disk. `from`: only times after it count; it is set anew by each run, each change of the time and each new start after a pause.
 *  `again`: written before the inbox, for a turn that broke off: it comes once more then, before any other time. */
export interface Plan { id: string; title: string; words: string; when: When; from: number; paused?: boolean; last?: LastRun; again?: number }

export const MOST_TITLE = 120;
export const MOST_PLAN_WORDS = 4000;
export const MOST_PLANS = 100;

const HOUR = 3600_000;
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const WORKDAYS = '1,2,3,4,5';

const clockOf = (v: unknown): [number, number] | undefined => {
  const m = typeof v === 'string' && /^([01]\d|2[0-3]):([0-5]\d)$/.exec(v);
  return m ? [+m[1], +m[2]] : undefined;
};
function dayOf(v: unknown): [number, number, number] | undefined {
  const m = typeof v === 'string' && /^(\d{4})-(\d\d)-(\d\d)$/.exec(v);
  if (!m) return undefined;
  const [y, mo, d] = [+m[1], +m[2] - 1, +m[3]];
  const day = new Date(y, mo, d);
  return day.getMonth() === mo && day.getDate() === d ? [y, mo, d] : undefined;
}

/** What was given, looked at before it is believed. Nothing: it is no time. */
export function readWhen(v: unknown): When | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const { every, on, at, minute, days } = v as Record<string, unknown>;
  if (every === 'hour') return Number.isInteger(minute) && (minute as number) >= 0 && (minute as number) < 60 ? { every, minute: minute as number } : undefined;
  if (!clockOf(at)) return undefined;
  if (every === 'day') return { every, at: at as string };
  if (every === 'once') return dayOf(on) ? { every, on: on as string, at: at as string } : undefined;
  if (every !== 'week' || !Array.isArray(days) || !days.length || !days.every((d) => Number.isInteger(d) && d >= 1 && d <= 7)) return undefined;
  return { every, days: [...new Set(days as number[])].sort(), at: at as string };
}

/** The first time after `after`, in epoch milliseconds. A time that the clocks jump over comes that much later; one that comes twice counts once. */
export function nextAfter(when: When, after: number): number | undefined {
  if (when.every === 'hour') {
    const now = new Date(after);
    const began = after - ((now.getMinutes() * 60 + now.getSeconds()) * 1000 + now.getMilliseconds());
    const then = began + when.minute * 60_000;
    return then > after ? then : then + HOUR;
  }
  const [h, m] = clockOf(when.at)!;
  if (when.every === 'once') {
    const then = new Date(...dayOf(when.on)!, h, m).getTime();
    return then > after ? then : undefined;
  }
  const from = new Date(after);
  // A week and a day: today's time may be over already.
  for (let k = 0; k <= 7; k++) {
    const then = new Date(from.getFullYear(), from.getMonth(), from.getDate() + k, h, m);
    if (then.getTime() > after && (when.every === 'day' || when.days.includes(then.getDay() || 7))) return then.getTime();
  }
  return undefined;
}

export function whenWords(when: When): string {
  if (when.every === 'once') return `once, on ${when.on} at ${when.at}`;
  if (when.every === 'hour') return when.minute ? `every hour, ${when.minute} ${when.minute === 1 ? 'minute' : 'minutes'} past` : 'every hour, on the hour';
  if (when.every === 'day' || when.days.length === 7) return `every day at ${when.at}`;
  if (when.days.join() === WORKDAYS) return `Monday to Friday at ${when.at}`;
  const names = when.days.map((d) => DAYS[d - 1]);
  return `every ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]} at ${when.at}`;
}

/** The page of the events. Nothing where it cannot be read: it is never taken for an empty one. */
export function readPlanned(text: string): Plan[] | undefined {
  if (!text) return [];
  const events = (jsonOf(unix(text)) as { events?: Plan[] } | null | undefined)?.events;
  return Array.isArray(events) ? events : undefined;
}
export const plannedText = (events: Plan[]): string => `${jsonText({ events }, { indent: 1 })}\n`;

/* --- as somebody types it: `09:00`, `mon,thu`, `2027-03-02 14:00` --- */

function clock(text: string): string {
  if (!clockOf(text)) throw new Refused(`\`${text}\` is no time of the day: 09:00`);
  return text;
}
export function once(text: string, now: Date): When {
  const then = /^\d{4}-/.test(text) ? timeOf(text, now) : undefined;
  if (!then) throw new Refused(`\`${text}\` is no day and time: 2027-03-02 14:00`);
  if (then <= now) throw new Refused(`${text} is over.`);
  const [on, at] = clockText(then).split(' ');
  return { every: 'once', on, at };
}
export function hourly(minute: number): When {
  if (minute < 0 || minute >= 60) throw new Refused('A minute is 0 to 59.');
  return { every: 'hour', minute };
}
export const daily = (text: string): When => ({ every: 'day', at: clock(text) });
/** `days`: `mon,thu`, whole names, or `workdays` */
export function weekly(days: string, text: string): When {
  const given = days.split(',').map((d) => d.trim().toLowerCase()).filter(Boolean);
  if (given.join() === 'workdays') return { every: 'week', days: [1, 2, 3, 4, 5], at: clock(text) };
  const found = given.map((d) => (d.length < 3 ? 0 : DAYS.findIndex((name) => name.toLowerCase().startsWith(d)) + 1));
  if (!found.length || found.includes(0)) throw new Refused(`\`${days}\` are no days of the week: mon,thu or workdays`);
  return { every: 'week', days: [...new Set(found)].sort(), at: clock(text) };
}

/** One event for the list of the command. Nothing where it is none that can be read. */
export function planLine(event: unknown): string | undefined {
  const { id, title, words, paused, last, again, ...e } = (event ?? {}) as Plan;
  const when = readWhen(e.when);
  if (!when || typeof id !== 'string' || typeof title !== 'string' || typeof words !== 'string') return undefined;
  const time = (ms: number) => clockText(new Date(ms));
  let said = `${id}  ${title}: ${whenWords(when)}`;
  if (paused) said += '; paused';
  else if (when.every === 'once' && last && again === undefined) said += '; over';
  if (last) {
    const why = last.why ?? 'no reason known';
    const how = { done: 'done', handed: 'handed over', failed: `broke off: ${why}`, again: `broke off, comes again${again === undefined ? '' : ` ${time(again)}`}: ${why}` }[last.how];
    if (!how) return undefined;
    said += `; last ${time(last.at)}, ${how}${last.late ? ', late' : ''}`;
  }
  return `${said}\n${words.split('\n').map((row) => `    ${row}`).join('\n')}`;
}
