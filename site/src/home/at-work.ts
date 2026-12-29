/** What the list "At work now" says of a piece: who, what they do this minute, since when. Pure. */
import type { EffortRow } from '../../shared/effort.ts';
import { groupsOf, lastAt, makersNamed, type Group } from '../now/words.ts';

export interface Working { who?: string; does: string; when: string }

export function workingOn(row: EffortRow, now = Date.now()): Working {
  if (row.state !== 'working' || !row.hands.length) return { does: row.now, when: lastAt(row.at, now) };
  const newest = row.hands.reduce((a, b) => (b.since > a.since ? b : a));
  return { who: makersNamed(row.hands), does: newest.does || row.now, when: `since ${lastAt(newest.since, now)}` };
}

/** What stands open: what needs their word, and what is worked on. The rest is one line each until it is pressed. */
export function atWork(rows: EffortRow[]): { you: EffortRow[]; working: EffortRow[]; folded: Group[] } {
  const groups = groupsOf(rows);
  const of = (state: Group['state']) => groups.find((g) => g.state === state)?.rows ?? [];
  return { you: of('you'), working: of('working'), folded: groups.filter((g) => !['you', 'working'].includes(g.state)) };
}

/** "5 paused" */
export const foldName = ({ state, rows }: Group): string => `${rows.length} ${state === 'next' ? 'next' : state === 'paused' ? 'paused' : 'finished'}`;
