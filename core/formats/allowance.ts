/** `cache/greenlight/allowance.json`: how much of the plan's tokens is used, as the site last heard it (docs/formats/allowance.md). Pure. */
import { isGroup, jsonOf } from './json.ts';

/** `used` in percent, `resets` in epoch milliseconds. */
export interface Used { used: number; resets: number }
/** `five`: those of the five hours that run now; missing while none do. */
export interface Heard { at: number; week: Used; five?: Used }

/** older than that it says nothing of now */
const OLD = 20 * 60_000;

/** Nothing once it is reset: the number belongs to the old one. */
function usedOf(v: unknown, now: number): Used | undefined {
  if (!isGroup(v)) return undefined;
  const { used, resets } = v as unknown as Used;
  return Number.isFinite(used) && Number.isFinite(resets) && resets > now ? { used, resets } : undefined;
}
/** Nothing where the page says nothing of now. */
export function readHeard(page: string, now: number): Heard | undefined {
  const given = jsonOf(page);
  if (!isGroup(given) || typeof given.at !== 'number' || Math.abs(now - given.at) > OLD) return undefined;
  const [week, five] = [usedOf(given.week, now), usedOf(given.five, now)];
  return week && { at: given.at, week, ...(five ? { five } : {}) };
}
