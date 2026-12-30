/**
 * departments/production/open/now.md, kept by the director: the work in hand in plain words for the patron. Pure.
 *   # Now    - until HH:MM | <scene or shot id> | one sentence
 *   # Next   - next | <id> | one sentence
 * A part with a line that is not in its shape, or with no line, is left out: the page then shows it the old way.
 */
import type { Now, NowLine } from '../../shared/types.ts';
import { unix, type Read } from '../../../core/formats/text.ts';

const SHAPE = {
  now: /^- until ([01]?\d|2[0-3]):([0-5]\d) \| *([\w-]+(?:\/[\w-]+)?) *\| *(\S.*)$/,
  next: /^- next \| *([\w-]+(?:\/[\w-]+)?) *\| *(\S.*)$/,
};
const HOUR = 3_600_000;
const plain = (s: string) => s.replace(/[*`]/g, '').trim();

/** The hour as a moment: the one that stands from six hours before the page was written to eighteen after it. */
function moment(hours: number, minutes: number, written: number): number {
  const at = new Date(written);
  at.setHours(hours, minutes, 0, 0);
  if (at.getTime() - written > 18 * HOUR) at.setDate(at.getDate() - 1);
  if (written - at.getTime() > 6 * HOUR) at.setDate(at.getDate() + 1);
  return at.getTime();
}

/** The lines under one heading, up to the next heading. */
const under = (lines: string[], name: string): string[] => {
  const from = lines.findIndex((l) => new RegExp(`^#+\\s*${name}\\s*$`, 'i').test(l));
  if (from < 0) return [];
  const rest = lines.slice(from + 1);
  const end = rest.findIndex((l) => l.startsWith('#'));
  return rest.slice(0, end < 0 ? rest.length : end).map((l) => l.trim()).filter(Boolean);
};

function part(lines: string[], read: (line: string) => NowLine | undefined, bad: string[]): NowLine[] | undefined {
  const all = lines.map((line) => {
    const got = read(line);
    if (!got) bad.push(`now.md: a line is not in its shape: ${line.slice(0, 60)}`);
    return got;
  });
  return all.length && all.every(Boolean) ? (all as NowLine[]) : undefined;
}

/** `written`: when the page was last saved. */
export function readNow(text: string, written: number): Now & Pick<Read<never>, 'bad'> {
  const lines = unix(text).split('\n');
  const bad: string[] = [];
  const making = part(under(lines, 'Now'), (line) => {
    const m = SHAPE.now.exec(line);
    return m ? { id: m[3], words: plain(m[4]), until: moment(+m[1], +m[2], written) } : undefined;
  }, bad);
  const next = part(under(lines, 'Next'), (line) => {
    const m = SHAPE.next.exec(line);
    return m ? { id: m[1], words: plain(m[2]) } : undefined;
  }, bad);
  return { making, next, bad };
}
