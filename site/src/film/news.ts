/** The newest thing about a scene that they can watch or that was said to them. The crew's paper is never it. Pure. */
import type { Entry } from '../../shared/types.ts';
import { when } from '../ui/format.ts';
import { plain } from '../ui/words.ts';

export function news(entries: Entry[]): string {
  const theirs = entries.filter((e) => e.kind === 'shown' || (e.kind === 'patron' && e.note?.done && e.note.answer))
    .sort((a, b) => b.ts - a.ts)[0];
  if (!theirs) return '';
  return theirs.kind === 'shown' ? `Shown to you ${when(theirs.ts)}: ${plain(theirs.body)}` : `Answer to your note: ${plain(theirs.note!.answer!)}`;
}
