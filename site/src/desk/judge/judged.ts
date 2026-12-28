/** What they marked today, one row for each film, the newest mark of each. Pure. */
import type { Entry } from '../../../shared/types.ts';
import type { Judged } from '../../deck/worn.ts';

/** `given`: marks of this page that are still on their way; the film's own words take their place when they say so too. */
export function judgedToday(entries: Entry[], now: number, given: Judged[] = []): Judged[] {
  const today = new Date(now).toDateString();
  const said = entries.flatMap((e): Judged[] => (e.kind === 'patron' && e.grade && e.file
    ? [{ file: e.file, thing: e.links[0] ?? 'film', ts: e.ts, grade: e.grade }] : []));
  const out = new Map<string, Judged>();
  // A written mark knows only its minute: one that is on its way is the newer one within it.
  const later = (j: Judged) => (given.includes(j) ? j.ts : j.ts - 60_000);
  for (const j of [...given, ...said].sort((a, b) => later(b) - later(a))) {
    if (!out.has(j.file) && new Date(j.ts).toDateString() === today) out.set(j.file, j);
  }
  return [...out.values()].sort((a, b) => b.ts - a.ts);
}
