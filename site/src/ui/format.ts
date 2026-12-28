export { length } from '../../shared/length.ts';

const two = (n: number) => String(n).padStart(2, '0');
/** An hour as they read it, on every page: "12:46 AM". The one place where it is written; it never breaks over two lines. */
const clock = (hours: number, minutes: number) => `${hours % 12 || 12}:${two(minutes)}\u00a0${hours < 12 ? 'AM' : 'PM'}`;
export const hour = (ts: number) => clock(new Date(ts).getHours(), new Date(ts).getMinutes());
/** The crew writes "21:55": every such hour in its words, as they read it. A length ("1:00") and a second in a film ("00:12:04") stay. */
export const hours = (text: string) => text.replace(/(?<![\d:/@.])([01]\d|2[0-3]):([0-5]\d)(?![\d:]|\.\d|[ \u00a0]?[AP]M)/g, (_, h, m) => clock(+h, +m));

export function day(ts: number, now = Date.now()): string {
  const d = new Date(ts);
  const n = new Date(now);
  const days = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime())
    / 86_400_000);
  return days === 0 ? 'Today' : days === 1 ? 'Yesterday' : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}
/** "4:23 PM", "Yesterday 4:23 PM", "Thu 25 Dec" */
export function when(ts: number, hasHour = true): string {
  if (!ts) return 'no date';
  const d = day(ts);
  return !hasHour ? d : d === 'Today' ? hour(ts) : `${d} ${hour(ts)}`;
}
export function span(minutes: number): string {
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${two(minutes % 60)}`;
}
export const base = (path: string) => path.slice(path.lastIndexOf('/') + 1);

/** "1 page", "1,200 pages" */
export const countOf = (n: number, what: string): string => `${n.toLocaleString('en-US')} ${what}${n === 1 ? '' : 's'}`;
