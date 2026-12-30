import { stamp } from '../../../core/formats/times.ts';
import { unix, type Read } from '../../../core/formats/text.ts';
import type { BoardRow } from '../../shared/types.ts';

export interface Board { rows: BoardRow[]; inHand: string; dailies: string; after: string[]; bad: string[] }
const CLOSED = ['taken', 'dropped', 'waits', 'parked'];

const TIME = /^(?:\d{4}-)?\d\d-\d\d \d\d:\d\d$/;
/** The head of the table and the line under it: told by all their cells, for `-` is also a place. */
const heading = (c: string[]): boolean => c.every((x) => /^:?-+:?$/.test(x)) || (['scene', 'place'].includes(c[0]) && !TIME.test(c[3] ?? ''));

const plain = (s: string) => s.replace(/[*`]/g, '').trim();

/** What the board's prose says comes later: after the line of the scene in hand, and the line "After it …". */
function comingAfter(text: string): string[] {
  const then = /^\*\*The scene in hand:[^\n]*?\*\*[ \t]*(Then [^\n]+)$/m.exec(text)?.[1];
  const after = /^\*\*(After it[^*\n]*)\*\*[ \t]*([^\n.]+)/m.exec(text);
  return [then, after && `${after[1]} ${after[2]}`].flatMap((s) => (s ? [plain(s)] : []));
}

/** departments/production/open/board.md: the table of the jobs in hand, and the line about the scene in hand. */
export function readBoard(text: string, now = new Date()): Board {
  const rows: Read<BoardRow> = { items: [], bad: [] };
  for (const line of unix(text).split('\n')) {
    if (!line.startsWith('|')) continue;
    const c = line.trim().replace(/^\||\|$/g, '').split('|').map((x) => x.trim());
    if (heading(c)) continue;
    if (c.length !== 6 || !TIME.test(c[3])) {
      rows.bad.push(`board.md: a row is not in its shape: ${line.slice(0, 60)}`);
      continue;
    }
    const [scene, stage, who, began, limit, due] = c;
    rows.items.push({ scene, stage, who, began: stamp(began, now), limit: Number(/^\d*/.exec(limit)![0]), due, closed: CLOSED.includes(stage) });
  }
  return {
    rows: rows.items,
    inHand: /scene in hand:\s*([^.*]+)/i.exec(text)?.[1].trim() ?? '',
    dailies: /dailies at (\d\d:\d\d)/i.exec(text)?.[1] ?? '',
    after: comingAfter(unix(text)),
    bad: rows.bad,
  };
}
