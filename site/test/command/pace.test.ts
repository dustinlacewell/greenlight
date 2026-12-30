import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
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
