/** The planned events on this disk, written by the site and by `greenlight plan` (docs/formats/planned.md): one writer at a time, whole or not at all. */
import { randomBytes } from 'node:crypto';
import type { Planned } from '../../../core/rules/plans.ts';
import { ownFile } from '../base/own-file.ts';
import { DIR } from '../../shared/folders.ts';
import { changePage, readPage, type Format } from '../../../core/store/page.ts';
import { Refused } from '../../../core/refused.ts';
import { added, altered, dropped, isPlan, nextOf, paused, shown } from '../../../core/rules/plans.ts';
import { type Plan } from '../../../core/formats/planned.ts';

export const plansFile = (root: string): string => ownFile(root, DIR.cache, 'planned.json');

const PLANS: Format<Plan[]> = {
  parse: (text) => {
    if (!text) return [];
    try {
      const { events } = JSON.parse(text.replace(/^\uFEFF/, '')) as { events: Plan[] };
      if (Array.isArray(events)) return events;
    } catch { /* said below */ }
    throw new Refused('the page of the planned events cannot be read');
  },
  print: (events) => `${JSON.stringify({ events }, null, 1)}\n`,
};
export const readPlans = (root: string): Plan[] => readPage(plansFile(root), PLANS.parse);
const rewrite = (root: string, change: (plans: Plan[]) => Plan[]): Promise<Plan[]> => changePage(plansFile(root), PLANS, change);

/** What the page sends, by the end of its address. Gives back the event as it stands now; nothing where it was taken away. */
const CHANGES: Record<string, (plans: Plan[], given: Record<string, unknown>, now: number) => Plan[]> = { change: altered, pause: paused, drop: dropped };
export const plansCan = (what: string): boolean => what === 'add' || what in CHANGES;
export async function changePlans(root: string, what: string, given: Record<string, unknown>, now = Date.now()): Promise<Planned | undefined> {
  const id = what === 'add' ? `p-${randomBytes(4).toString('hex')}` : given.id;
  await rewrite(root, (plans) => (what === 'add' ? added(plans, given, id as string, now) : CHANGES[what](plans, given, now)));
  return listPlans(root).find((p) => p.id === id);
}
export const listPlans = (root: string): Planned[] => shown(readPlans(root));

/** Somebody must be there to hand them out. */
export function hasPlans(root: string): boolean {
  try { return readPlans(root).some((p) => isPlan(p) && nextOf(p) !== undefined); } catch { return false; }
}
/** For what hands them out (director/inbox/plans.ts). The very same list where nothing changed: then nobody is kept waiting at the lock. */
export async function rewritePlans(root: string, change: (plans: Plan[]) => Plan[]): Promise<Plan[]> {
  const plans = readPlans(root);
  return change(plans) === plans ? plans : rewrite(root, change);
}
