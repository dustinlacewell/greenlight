import { readBoard as rowsOf, runs, type Job } from '../../../core/formats/board.ts';
import { unix } from '../../../core/formats/text.ts';
import { stamp } from '../../../core/formats/times.ts';
import type { BoardRow } from '../../shared/types.ts';

export interface Board { rows: BoardRow[]; inHand: string; dailies: string; after: string[]; bad: string[] }

const rowOf = (j: Job, now: Date): BoardRow => ({ scene: j.place, stage: j.stage, who: j.who, began: stamp(j.began, now), limit: j.minutes, due: j.handsOver, closed: !runs(j) });

const plain = (s: string) => s.replace(/[*`]/g, '').trim();

/** What the board's prose says comes later: after the line of the scene in hand, and the line "After it …". */
function comingAfter(text: string): string[] {
  const then = /^\*\*The scene in hand:[^\n]*?\*\*[ \t]*(Then [^\n]+)$/m.exec(text)?.[1];
  const after = /^\*\*(After it[^*\n]*)\*\*[ \t]*([^\n.]+)/m.exec(text);
  return [then, after && `${after[1]} ${after[2]}`].flatMap((s) => (s ? [plain(s)] : []));
}

/** departments/production/open/board.md: the jobs in hand, and the line about the scene in hand. */
export function readBoard(text: string, now = new Date()): Board {
  const { items, bad } = rowsOf(text);
  return {
    rows: items.map((j) => rowOf(j, now)), bad,
    inHand: /scene in hand:\s*([^.*]+)/i.exec(text)?.[1].trim() ?? '',
    dailies: /dailies at (\d\d:\d\d)/i.exec(text)?.[1] ?? '',
    after: comingAfter(unix(text)),
  };
}
