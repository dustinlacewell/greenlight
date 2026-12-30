import { expect, it } from 'vitest';
import { studio } from './studio.ts';

const BOARD = 'studio/departments/production/open/board.md';

it('a job is put on the board, goes on, is put down and is taken', async () => {
  const { call, read } = studio();
  expect(await call('board', 'add', 'rope-light', 'harbour/first-boat', '30', 'a  rope |', 'in the wind')).toMatchObject({
    code: 0, out: 'rope-light is on the board. The first line of its brief: greenlight begin rope-light harbour/first-boat DEPARTMENT',
  });
  expect(read(BOARD)).toMatch(/\| harbour\/first-boat \| at work \| rope-light \| 2026-12-02 16:00 \| 30 \| a rope \/ in the wind \|\n$/);
  expect((await call('board')).out).toContain('rope-light at harbour/first-boat, at work, 0 of 30 minutes: a rope / in the wind');
  await call('board', 'rope-light', 'parked');
  expect((await call('board')).out).toContain('rope-light at harbour/first-boat, parked: a rope / in the wind');
  await call('board', 'rope-light', 'taken');
  expect((await call('board')).out).not.toContain('rope-light');
});

it('says how late a job is, and who sleeps', async () => {
  const { call, put } = studio();
  await call('board', 'add', 'rope-light', '-', '5', 'the production itself');
  put('cache/greenlight/feed/rope-light.json', JSON.stringify({ asleep: { since: '2026-12-02T15:30:00', waits: 'the hull' } }));
  expect((await call('board')).out).toContain('at work, asleep, waits for the hull');
  const late = studio({ now: () => new Date('2026-12-02T17:00:00') });
  late.put(BOARD, '| harbour | at work | rope | 2026-12-02 16:00 | 20 | x |\n| harbour | at work | hull | 2026-12-02 17:30 | 20 | y |\n');
  expect((await late.call('board')).out).toBe('rope at harbour, at work, LATE by 40 minutes: x\nhull at harbour, at work, begins in 30 minutes: y');
});

it('says no', async () => {
  const { call } = studio();
  const no = async (...typed: string[]) => { const { code, err } = await call('board', ...typed); expect(code).toBe(1); return err; };
  expect(await no('add', 'Rope', 'harbour', '5', 'x')).toBe('greenlight board add JOB AREA/PIECE MINUTES "what it hands over"');
  expect(await no('add', 'rope', 'nowhere', '5', 'x')).toMatch(/^There is no area or piece `nowhere`\./);
  expect(await no('rope', 'taken')).toBe('`rope` is not on the board.');
  await call('board', 'add', 'rope', 'harbour', '5', 'x');
  expect(await no('add', 'rope', 'harbour', '5', 'x')).toBe('`rope` stands on the board already. A name is never used twice.');
});
