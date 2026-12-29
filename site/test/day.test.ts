import { describe, expect, it } from 'vitest';
import { shownSince } from '../src/film/shown-since.ts';

const at = (day: number, hour: number) => new Date(2026, 11, day, hour).getTime();
const shown = (file: string, ts: number, links: string[] = ['door']) => ({ id: file, kind: 'shown', file, ts, body: `beat ${file}`, links }) as any;

describe('what came of their words', () => {
  const about = new Set(['door']);
  const mine = (when: string, ts: number) => ({ kind: 'patron', when, ts }) as any;
  it('is the newest thing shown about the same thing after them', () => {
    const all = [shown('a', at(26, 9)), shown('b', at(26, 12)), shown('c', at(26, 13), ['cave'])];
    expect(shownSince(mine('2026-12-26 10:00', at(26, 10)), all, about)?.file).toBe('b');
  });
  it('claims nothing of the same day when the words have no hour', () => {
    expect(shownSince(mine('2026-12-26', at(26, 0)), [shown('a', at(26, 9))], about)).toBeUndefined();
    expect(shownSince(mine('2026-12-26', at(26, 0)), [shown('b', at(27, 9))], about)?.file).toBe('b');
  });
});
