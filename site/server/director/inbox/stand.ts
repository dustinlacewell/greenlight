/** When every maker on a shot sleeps, nobody works there: the director is told who waits for what, once for each such stand. */
import type { BoardRow } from '../../../shared/types.ts';
import type { Began } from '../../at-work/makers.ts';
import { MOST } from '../../news/crew.ts';
import { newsDisk, type NewsDisk } from '../../news/disk.ts';
import { departmentsOf } from '../../news/who.ts';
import type { Box } from './box.ts';
import { step, type Inbox, type Source } from './inbox.ts';
import { QUIET } from '../../base/quiet.ts';

/** Who just fell asleep may be woken in a moment by what the others wrote last. */
const SETTLED = 2 * 60_000;

/** `since`: when it said it sleeps */
export interface Sleep { since: number; waits: string }
export interface Stand { rows: BoardRow[]; began: Began[]; sleeps(job: string): Sleep | undefined }

interface Sleeper extends Sleep { job: string; departments: string[] }
const standWords = (place: string, all: Sleeper[]): string => `[The site: everybody on ${place} sleeps, so nobody works there. This is not from the patron. Who waits for what:\n${
  all.map((s) => `- ${s.departments.join(', ') || 'no department'} (${s.job}): ${s.waits || 'did not say'}`).join('\n')
}\nSee who can go on: a call by @NAME in the feed wakes a sleeper. If there is nothing to do, write only ${QUIET}, which is not shown.]`;

/** A shot is a place of the board with jobs that run; `-` is no place. */
export const standWakes: Source<Stand> = ({ rows, began, sleeps }, now) => {
  const running = rows.filter((r) => !r.closed && r.scene !== '-');
  return [...new Set(running.map((r) => r.scene))].flatMap((place) => {
    const jobs = [...new Set(running.filter((r) => r.scene === place).map((r) => r.who))].sort();
    const all = jobs.flatMap((job): Sleeper[] => {
      const sleep = sleeps(job);
      return sleep && now - sleep.since >= SETTLED ? [{ job, departments: departmentsOf(job, began), ...sleep }] : [];
    });
    if (all.length < jobs.length) return [];
    return [{ id: `stand:${place}:${all.map((s) => `${s.job}@${s.since}`).join(',')}`, from: 'crew', words: standWords(place, all), at: now }];
  });
};

/** A stand is over once one of its sleeps is older than a sleep can be. */
export function goneStands(inbox: Inbox, now: number): string[] {
  return [...Object.keys(inbox.done), ...inbox.failed.map((f) => f.id)]
    .filter((id) => id.startsWith('stand:') && [...id.matchAll(/@(\d+)/g)].some((m) => now - Number(m[1]) >= MOST));
}

/** Asleep as the director's program holds it (news/crew.ts): not woken since, and not too long ago. */
function sleepOf(disk: NewsDisk, job: string, now: number): Sleep | undefined {
  try {
    const { asleep } = disk.marks(job);
    return asleep && disk.handed(job).woke < asleep.since && now - asleep.since < MOST ? asleep : undefined;
  } catch { return undefined; }
}

export async function standTurn(root: string, box: Box, now: number): Promise<void> {
  const disk = newsDisk(root);
  const wakes = standWakes({ rows: disk.board(), began: disk.began(), sleeps: (job) => sleepOf(disk, job, now) }, now);
  const stands = new Set(wakes.map((w) => w.id));
  await box.change((inbox) => {
    const over = inbox.items.filter((i) => i.id.startsWith('stand:') && !stands.has(i.id)).map((i) => i.id);
    const came = step(step(inbox, { is: 'withdrawn', ids: over }), { is: 'came', wakes });
    return step(came, { is: 'forgot', ids: goneStands(came, now) });
  });
}
