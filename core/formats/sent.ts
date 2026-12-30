/** verdicts/sent.md: what was laid before the patron, newest first, and to which place of the film a file belongs (docs/formats/sent-list.md). Pure. */
import { unix, type Read } from './text.ts';

/** `mark`: how the file looked when it was shown, the first 12 signs of its SHA-1. */
export interface Sent { at: string; file: string; mark: string; note: string }

export function readSent(page: string): Read<Sent> {
  const out: Read<Sent> = { items: [], bad: [] };
  for (const line of unix(page).split('\n')) {
    if (!line.startsWith('- ')) continue;
    const m = /^- (\d{4}-\d\d-\d\d \d\d:\d\d) \| `([^`]+)` \| (\w+) \| ([^\n]*)$/.exec(line);
    if (m) out.items.push({ at: m[1], file: m[2], mark: m[3], note: m[4].trim() });
    else out.bad.push(`sent.md: a line is not in its shape: ${line.slice(0, 60)}`);
  }
  return out;
}
export const sent = (page: string): Sent[] => readSent(page).items;
export const sentLine = ({ at, file, mark, note }: Sent): string => `- ${at} | \`${file}\` | ${mark} | ${note}\n`;

/** The page with this line on top of the list, below what stands above it. */
export function withSent(page: string, line: string): string {
  const at = page.indexOf('\n- ');
  const [above, rest] = at < 0 ? [page, ''] : [page.slice(0, at), page.slice(at + 3)];
  return `${above.replace(/\n+$/, '')}\n\n${line}${rest && `- ${rest}`}`;
}

/** AREA/PIECE, AREA or `film`: it follows from where the file lies. `output`: the folder of all pictures and films. */
export function pieceOf(file: string, output: string): string {
  const inside = file.startsWith(`${output}/`) ? file.slice(output.length + 1).split('/') : [];
  return inside.length >= 3 ? `${inside[0]}/${inside[1]}` : inside.length === 2 ? inside[0] : 'film';
}
/** Does this file belong to an area, a piece, or a folder below a piece? */
export const liesIn = (file: string, output: string, where: string): boolean => !!file && (file.startsWith(`${output}/${where}/`) || pieceOf(file, output) === where);
