/** What came of what they said, newest first, and when they see the next thing. Pure. */
import type { Entry, Grade } from '../../shared/types.ts';
import { hours } from '../ui/format.ts';
import { plain } from '../ui/words.ts';
import { inLine } from './cards.ts';

export interface Outcome { id: string; grade?: Grade; theirs: string; ours?: string; link?: string; file?: string; pictures?: string[] }

export function outcomes(entries: Entry[], most: number): Outcome[] {
  return entries.filter((e) => e.kind === 'patron').sort((a, b) => b.ts - a.ts).slice(0, most).map((e) => ({
    id: e.id, grade: e.grade, theirs: e.body || (e.note?.marked ? 'You drew on it.' : e.pictures ? 'You sent a picture.' : ''), link: e.links[0], file: e.file ?? e.note?.file,
    ...(e.pictures ? { pictures: e.pictures } : {}),
    ours: e.came ? plain(e.came.words) : e.note?.done ? plain(e.note.answer || 'Done.') : undefined,
  }));
}

/** An hour that has gone by is not promised again. `dailies`: "21:30". */
export function nextLine(inHand: string, dailies: string, now = new Date()): string {
  if (!inHand) return 'The work goes on.';
  const next = `Next: ${inLine(inHand)}`;
  const m = /^(\d{1,2}):(\d\d)$/.exec(dailies);
  if (!m) return dailies ? `${next}, at ${hours(dailies)}.` : `${next}.`;
  const late = now.getHours() * 60 + now.getMinutes() > +m[1] * 60 + +m[2];
  return late ? `${next}. It was due at ${hours(dailies)}.` : `${next}, at ${hours(dailies)}.`;
}
