/** When a planned event comes: read, said and reckoned. By the clock on the wall of this computer, so 09:00 stays 09:00 when summer time begins. Pure. */
import type { When } from '../../shared/at-work.ts';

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
