/** The planned events on this disk, written by the site and by `greenlight plan` (docs/formats/planned.md): one writer at a time, whole or not at all. */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Planned } from '../../shared/at-work.ts';
import { fullUntil } from '../allowance/file.ts';
import { ownFile } from '../director/keep.ts';
import { locked, writeWhole } from '../write/atomic.ts';
import { Refused } from '../write/ops.ts';
import { added, altered, dropped, ended, isPlan, nextOf, paused, shown, takeDue, type Broke, type Due, type Plan } from './plans.ts';

export const plansFile = (root: string): string => ownFile(root, 'planned.json');

/** A page that is there and cannot be read is never taken for an empty one, or the next change would wipe it out. */
function read(root: string): Plan[] {
  let text: string;
  try { text = readFileSync(plansFile(root), 'utf8'); } catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') return []; throw e; }
  try {
    const { events } = JSON.parse(text.replace(/^\uFEFF/, '')) as { events: Plan[] };
    if (Array.isArray(events)) return events;
  } catch { /* said below */ }
  throw new Refused(`the page of the planned events cannot be read: ${plansFile(root)}`);
}
function rewrite(root: string, change: (plans: Plan[]) => Plan[]): void {
  locked(plansFile(root), () => {
    const old = read(root);
    const next = change(old);
    if (next !== old) writeWhole(plansFile(root), `${JSON.stringify({ events: next }, null, 1)}\n`);
  });
}

/** What the page sends, by the end of its address. Gives back the event as it stands now; nothing where it was taken away. */
const CHANGES: Record<string, (plans: Plan[], given: Record<string, unknown>, now: number) => Plan[]> = { change: altered, pause: paused, drop: dropped };
export const plansCan = (what: string): boolean => what === 'add' || what in CHANGES;
export function changePlans(root: string, what: string, given: Record<string, unknown>, now = Date.now()): Planned | undefined {
  const id = what === 'add' ? `p-${randomBytes(4).toString('hex')}` : given.id;
  rewrite(root, (plans) => (what === 'add' ? added(plans, given, id as string, now) : CHANGES[what](plans, given, now)));
  return listPlans(root).find((p) => p.id === id);
}
export const listPlans = (root: string): Planned[] => shown(read(root));

/** Somebody must be there to hand them out. */
export function hasPlans(root: string): boolean {
  try { return read(root).some((p) => isPlan(p) && nextOf(p) !== undefined); } catch { return false; }
}
/** Written down as handed out before anybody has them: whoever asks after that gets nothing, in this program or in another. */
export function handOut(root: string, now: number): Due[] {
  // Nearly always nothing is due: then nobody is kept waiting at the lock.
  const plans = read(root);
  if (takeDue(plans, now).plans === plans) return [];
  let due: Due[] = [];
  rewrite(root, (plans) => { const taken = takeDue(plans, now); due = taken.due; return taken.plans; });
  return due;
}
export function turnEnded(root: string, now: number, broke?: Broke): void {
  if (!read(root).some((p) => p.last?.how === 'handed')) return;
  const known = broke?.kind === 'limit' && !(broke.until && broke.until > now) ? { ...broke, until: fullUntil(root, now) } : broke;
  rewrite(root, (plans) => ended(plans, now, known));
}
