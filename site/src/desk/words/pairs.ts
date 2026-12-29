/** Each thing they said, beside what came of it. Pure. */
import type { Entry } from '../../../shared/types.ts';
import { saidSomething } from '../../../shared/marked.ts';

export interface Pair {
  e: Entry;
  /** what the crew did or answered, where it did */
  answer?: string;
  /** nothing has come of it yet */
  open: boolean;
}

export function pairsOf(entries: Entry[]): Pair[] {
  return entries.filter((e) => e.kind === 'patron' && saidSomething(e)).sort((a, b) => b.ts - a.ts).map((e) => {
    const answer = e.came?.words ?? (e.note?.done ? e.note.answer || 'Done.' : undefined);
    return { e, answer, open: answer === undefined };
  });
}
