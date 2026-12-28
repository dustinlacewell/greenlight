import { describe, expect, it } from 'vitest';
import { news } from '../src/film/news.ts';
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

describe('the line under a scene', () => {
  it('is something to watch or said to them, never the crew’s paper', () => {
    const paper = { kind: 'maker', ts: at(26, 17), body: 'the look back', links: [] } as any;
    const gate = { kind: 'director', ts: at(26, 18), body: '1. yes', links: [] } as any;
    expect(news([paper, gate])).toBe('');
    expect(news([paper, gate, shown('a', at(26, 9))])).toContain('moment a');
  });
});
