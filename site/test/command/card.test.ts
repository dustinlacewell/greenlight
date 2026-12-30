import { expect, it } from 'vitest';
import { studio } from './studio.ts';

const LOG = 'cache/greenlight/queue/card/log.txt';

it('tells the last thirty turns', async () => {
  const { call, put } = studio();
  expect(await call('card', 'log')).toEqual({ code: 0, out: '', err: '' });
  const began = +new Date('2026-12-02T15:00:00') / 1000;
  const row = (who: string, more: object = {}) => JSON.stringify({ who, what: 'a still', began, waited: 2.5, held: 61, ...more });
  put(LOG, [...Array.from({ length: 30 }, (_, k) => row(`maker-${k}`)), row('light', { said: 5, broken: true, end: 'failed' })].join('\n'));
  const { out } = await call('card', 'log');
  expect(out.split('\n')).toHaveLength(30);
  expect(out).toMatch(/^02 Dec 15:00 {2}maker-1, a still: waited 2 s, held 61 s, done\n/);
  expect(out).toMatch(/light, a still: waited 2 s, held 61 s, failed; said 5 s and held far longer$/);
});

it('refuses a call that lacks something before anybody is asked', async () => {
  const { call } = studio();
  for (const typed of [['run'], ['run', 'light', '--', 'python'], ['send', 'light', 'a still'], ['watch', '--line', 'editor'], ['draw'], []]) {
    expect(await call('card', ...typed)).toMatchObject({ code: 2, out: '', err: expect.stringContaining('More: greenlight help card') });
  }
  expect(await call('card', 'run', 'light', 'a still', '--')).toEqual({ code: 1, out: '', err: 'greenlight card run WHO "what" -- COMMAND' });
  expect(await call('card', 'send', 'light', 'a still', 'no/such.py')).toMatchObject({ code: 1, out: '', err: expect.stringContaining('no/such.py') });
});

it('freezes a program and only looks at it', async () => {
  const { call, put, read } = studio();
  put('studio/tools/tide.py', 'print("in")\n');
  const { code, out, err } = await call('card', 'send', 'light', 'a still', 'studio/tools/tide.py', '--only-look');
  expect({ code, err }).toEqual({ code: 0, err: '' });
  expect(out).toMatch(/^copy: \S+$/);
  expect(read(`${out.slice('copy: '.length)}/studio/tools/tide.py`)).toBe('print("in")\n');
});
