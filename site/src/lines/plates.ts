/** How the pictures of one line stand: one large, several in a grid; and what a line of finds says. Pure. */
import type { Line, Shot } from '../../shared/effort.ts';
import { splitSaid } from '../../shared/said.ts';

const MOST = 6;
export interface Plates { shown: Shot[]; /** not in sight here */ more: number; wide: 1 | 2 | 3 }

export function platesOf({ files, of = files.length }: Pick<Line, 'files' | 'of'>): Plates {
  const shown = files.slice(0, MOST);
  return { shown, more: Math.max(0, of - shown.length), wide: of <= 1 ? 1 : of === 2 || of === 4 ? 2 : 3 };
}

/** "6 new pictures", "1 new film"; where one knows who made them, "Made 6 pictures." */
export function foundWords({ files, who, of = files.length }: Pick<Line, 'files' | 'of' | 'who'>): string {
  const counted = (n: number, one: string, many: string) => (who ? `Made ${n === 1 ? `a ${one}` : `${n} ${many}`}.` : `${n} new ${n === 1 ? one : many}`);
  const films = files.filter((f) => f.kind === 'video').length;
  if (films === files.length) return counted(of, 'film', 'films');
  return films ? counted(of, 'file', 'pictures and films') : counted(of, 'picture', 'pictures');
}

/** The words of a line as they are read: what they said without the head the site itself wrote before it. A find nobody is known for has none, its name says it. */
export function wordsOf(line: Line): string | undefined {
  if (line.what === 'found') return line.who && foundWords(line);
  if (line.what !== 'said') return line.words;
  const body = line.entry?.body ?? '';
  return splitSaid(body).said || body || undefined;
}
