import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fresh } from './fresh.ts';
import { NOW, studio } from './studio.ts';

const PAGE = 'studio/departments/production/open/pace.md';
const weekSet = (read: (name: string) => string): string => JSON.stringify({ ...JSON.parse(read('greenlight.json')), week: { starts: '2026-11-30 16:00', ends: '2026-12-04 16:00', aim: 90 } });

it('a given number is written below a title, once', async () => {
  const { call, put, read } = studio();
  put('greenlight.json', weekSet(read));
  expect((await call('pace', '20')).out).toBe('20 per cent used, the line stands at 45: under: begin the next thing that is wanted anyway');
  await call('pace', '70');
  expect(read(PAGE).match(/# Pace/g)).toHaveLength(1);
  expect(read(PAGE)).toMatch(/\|---\|\n\| 2026-12-02 16:00 \| 20 % \| 45 % \| under[^\n]*\|\n\| 2026-12-02 16:00 \| 70 % \| 45 % \| over[^\n]*\|\n$/);
});

it('without a number it takes what the site heard, and writes nothing where it heard nothing', async () => {
  const { call, put, read, root } = studio();
  expect(await call('pace')).toMatchObject({ code: 1, err: expect.stringMatching(/^No week is set/) });
  put('greenlight.json', weekSet(read));
  expect(await call('pace')).toMatchObject({ code: 0, out: '45 per cent should be used by now.' });
  expect(existsSync(join(root, PAGE))).toBe(false);
  const at = +new Date(NOW);
  put('cache/greenlight/allowance.json', JSON.stringify({ at, week: { used: 47, resets: at + 3_600_000 } }));
  expect((await call('pace')).out).toMatch(/^The week: 47 % used.*\n47 per cent used, the line stands at 45: on the line$/);
  expect(read(PAGE)).toContain('| 47 % | 45 % | on the line |');
});

describe('what the site heard of the plan', () => {
  const [MINUTE, DAY] = [60_000, 86_400_000];
  async function heard() {
    const made = await fresh();
    const { put, read } = made;
    return {
      ...made,
      hear({ ago = 1, week = 41 as unknown, five = 80 as number | null, ...more } = {}): void {
        const at = Date.now() - ago * MINUTE;
        put('cache/greenlight/allowance.json', JSON.stringify({ at, week: { used: week, resets: at + 3.5 * DAY }, ...(five === null ? {} : { five: { used: five, resets: at + 100 * MINUTE } }), ...more }));
      },
      rows: (): number => read(PAGE).split('\n').filter((row) => row.startsWith('| 2')).length,
    };
  }
  const day = (days: number): string => {
    const d = new Date(Date.now() + days * DAY), two = (n: number): string => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
  };

  it('nobody types a number where the site knows it, and the clock tells it without a new row', async () => {
    const { hear, rows, yes } = await heard();
    hear();
    const said = await yes('pace');
    for (const wanted of ['The week: 41 % used, an even pace stands at 48 %', 'These five hours: 80 % used, an even pace stands at 67 %', 'before the reset',
      '41 per cent used, the line stands at 48: the five hours run out: begin nothing new until ']) expect(said).toContain(wanted);
    expect(rows()).toBe(1);
    const clock = await yes('clock');
    for (const wanted of ['These five hours: 80 % used', 'begin nothing new until']) expect(clock).toContain(wanted);
    expect(rows()).toBe(1);
  });

  it('the week of the settings is the line while it runs, and a typed number goes before', async () => {
    const { hear, settle, yes } = await heard();
    hear({ five: null });
    settle({ week: { starts: day(-1), ends: day(1), aim: 60 } });
    const said = await yes('pace');
    expect(said).toContain('stands at 30 %');
    expect(said).not.toContain('five hours');
    settle({ week: { starts: day(-9), ends: day(-2), aim: 60 } });
    expect(await yes('pace')).toContain('the line stands at 30: over');
    settle({ week: {} });
    hear({ five: 60 });
    expect(await yes('pace', '50')).toContain('50 per cent used, the line stands at 48: on the line');
  });

  it('what is old, broken or over is not believed', async () => {
    const { hear, put, yes, no } = await heard();
    for (const wrong of [{ ago: 21 }, { week: 'much' }, { at: null }, { week: null }]) {
      hear(wrong);
      expect(await no('pace')).toContain('No week is set');
      expect(await yes('clock')).not.toContain('PACE');
    }
    put('cache/greenlight/allowance.json', '{"at":');
    await no('pace');
    hear({ five: null, ago: 5 });
    expect(await yes('pace')).not.toContain('five hours');
  });

  it('without the site the clock asks for the number', async () => {
    const { settle, yes } = await heard();
    settle({ week: { starts: day(-1), ends: day(1) } });
    expect(await yes('pace')).toContain('48 per cent should be used by now.');
    expect(await yes('clock')).toContain('nobody has written it down yet. greenlight pace NUMBER');
  });
});
