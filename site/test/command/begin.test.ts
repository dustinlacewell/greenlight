import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { studio } from './studio.ts';

const PIECE = 'harbour/first-boat';
const BEGUN = 'studio/departments/production/open/begun.md';
const COPY = 'cache/greenlight/begin/boat.txt';
const titles = (text: string): string[] => [...text.matchAll(/^===== (.*) =====$/gm)].map((m) => m[1]);

it('hands the maker the vision, the place, their words and the department, in this order, and keeps a copy', async () => {
  const { call, read, put } = studio();
  put('studio/masters/boat.md', '# Boat\nplaces: film\n\n## Must be there\n1. a hull\n');
  put('studio/departments/production/open/look-backs/old.md', '- [ ] sound: hear the rope\n- [ ] sound and light: for two\n');
  const { code, out } = await call('begin', 'boat', PIECE, 'sound');
  expect(code).toBe(0);
  const text = out.slice(out.indexOf('\n\n') + 2);
  expect(out).toMatch(new RegExp(`^${text.split(/\s+/).filter(Boolean).length} words\\.`));
  expect(read(COPY)).toBe(`${text}\n`);
  const wanted = ['THE VISION: the-work', 'THE WAY THROUGH harbour', 'WHAT IS WON HERE AND MUST STAY', 'WHAT STANDS ALREADY', 'THE MASTER boat',
    'WHAT THE OWNER SAID HERE, NEWEST FIRST', 'NOTES OF THE OWNER, NEWEST FIRST (open every picture that is named)', `THE PIECE ${PIECE}`, 'YOUR DEPARTMENT: sound',
    'OTHERS ASK THIS OF YOUR DEPARTMENT', 'THE BOARD OF YOUR SHOT', 'BEFORE YOU BEGIN', 'BEFORE YOU HAND IN'];
  expect(titles(text).filter((title) => wanted.includes(title))).toEqual(wanted);
  expect(text).toContain('hear the rope  (asked by old)');
  expect(text).not.toContain('for two');
});

it('writes down who began, lays the empty journal, and lets no name be used twice', async () => {
  const { call, read, root } = studio();
  await call('begin', 'boat', PIECE, 'sound', 'light');
  expect(read(BEGUN).endsWith(`- 2026-12-02 16:00 | boat | ${PIECE} | sound light\n`)).toBe(true);
  expect(read('studio/departments/light/journal.md')).toContain('# Journal of light\n\nNOBODY HAS WRITTEN HERE YET.');
  expect(JSON.parse(read('cache/greenlight/feed/boat.json'))).toMatchObject({ follows: [PIECE], names: ['light', 'sound'] });
  expect((await call('begin', 'boat', PIECE, 'sound')).code).toBe(0);
  expect((await call('begin', 'boat', 'harbour', 'sound')).err).toBe(`\`boat\` was the name of a job at ${PIECE}. A name is never used twice.`);
  expect(existsSync(join(root, 'studio/departments/motion/journal.md'))).toBe(false);
});

it('writes nothing where it says no', async () => {
  const { call, read, put } = studio();
  const before = read(BEGUN);
  expect((await call('begin', 'boat', PIECE, 'sound', 'puppets')).err).toContain('No department puppets. There are: camera, ');
  put('studio/vision/the-work.md', '# The work\n\nFILL THIS IN\n');
  expect((await call('begin', 'boat', PIECE, 'sound')).err).toContain('Nobody has said yet what this film is.');
  expect(read(BEGUN)).toBe(before);
  expect((await call('begin', 'house', '-', 'production')).code).toBe(0);
});
