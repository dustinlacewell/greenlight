/** What of the work that goes on belongs to a department, and what its head says it is on. Pure. */
import type { EffortRow } from '../../../shared/effort.ts';
import type { Doing } from '../../../server/departments/shapes.ts';
import { workingOn } from '../../home/at-work.ts';
import { when } from '../../ui/format.ts';

/** The pieces it works on now, each only with its own hands. */
export const workOf = (rows: EffortRow[], dept: string): EffortRow[] => rows.flatMap((row) => {
  const hands = row.state === 'working' ? row.hands.filter((h) => h.depts.includes(dept)) : [];
  return hands.length ? [{ ...row, hands }] : [];
});

const newest = (row: EffortRow): number => Math.max(...row.hands.map((h) => h.since));

/** One line. `live`: somebody is at work on it. */
export function onNow(work: EffortRow[], doing?: Doing): { says: string; live: boolean } | undefined {
  if (work.length) {
    const row = work.reduce((a, b) => (newest(b) > newest(a) ? b : a));
    return { says: `${row.name}: ${workingOn(row).does}`, live: true };
  }
  if (!doing) return;
  const how = doing.kind === 'next' ? 'Next' : doing.at ? `Last, ${when(doing.at).replace('Yesterday', 'yesterday')}` : 'Last';
  return { says: `${how}: ${doing.says}`, live: false };
}
