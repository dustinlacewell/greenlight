/** Each thing they said, beside what came of it. Pure. */
import type { Entry } from '../../../shared/types.ts';
import { saidSomething } from '../../../shared/marked.ts';
import { day } from '../../ui/format.ts';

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

/** Newest first, days parted: "Today", "Yesterday", "Thu 25 Dec". */
export function byDay(pairs: Pair[], now: number): { day: string; pairs: Pair[] }[] {
  const out: { day: string; pairs: Pair[] }[] = [];
  for (const p of pairs) {
    const name = p.e.ts ? day(p.e.ts, now) : 'No day';
    const last = out[out.length - 1];
    if (last?.day === name) last.pairs.push(p);
    else out.push({ day: name, pairs: [p] });
  }
  return out;
}
