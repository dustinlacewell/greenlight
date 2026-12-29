/** How long ago, as the social sites say it: "just now", "5 min", "3 h"; then the day. Pure. */
import { day } from './format.ts';

export function ago(ts: number, now = Date.now()): string {
  const minutes = Math.floor((now - ts) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h`;
  return day(ts, now);
}
