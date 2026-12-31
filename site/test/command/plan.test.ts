import { expect, it } from 'vitest';
import { studio } from './studio.ts';

const PAGE = 'cache/greenlight/director/planned.json';
const idOf = (out: string): string => /p-[0-9a-f]{8}/.exec(out)![0];

it('plans, changes, pauses and drops one event, and leaves what is none', async () => {
  const { call, put, read } = studio();
  put(PAGE, '{"events": [{"id": "p-broken", "title": "no time"}, null]}');
  const id = idOf((await call('plan', 'add', ' The  renders ', ' Look.\n', '--weekly', 'mon,thu', '09:00')).out);
  expect((await call('plan', 'list')).out).toBe(`${id}  The renders: every Monday and Thursday at 09:00\n    Look.`);
  expect((await call('plan', 'change', id, '--title', 'The renders')).err).toMatch(/^Say what changes/);
  expect((await call('plan', 'change', id, '--hourly')).out).toBe(`Changed: ${id}  The renders: every hour, on the hour\n    Look.`);
  expect((await call('plan', 'pause', id)).out).toBe('Paused: The renders');
  const paused = read(PAGE);
  expect((await call('plan', 'pause', id)).out).toBe('It is paused already.');
  expect(read(PAGE)).toBe(paused);
  expect((await call('plan', 'pause', id, '--off')).out).toBe('Goes on: The renders');
  await call('plan', 'drop', id);
  expect((await call('plan', 'drop', 'p-broken')).out).toBe('Dropped: no time');
  expect(JSON.parse(read(PAGE))).toEqual({ events: [null] });
});

it('refuses a time that is none, two times at once, and too many signs, not too many halves of one', async () => {
  const { call } = studio();
  const add = (...when: string[]) => call('plan', 'add', 'x', 'y', ...when);
  expect((await add('--once', '2026-12-02 16:00')).err).toBe('2026-12-02 16:00 is over.');
  expect((await add('--daily', '9:00')).err).toBe('`9:00` is no time of the day: 09:00');
  expect(await add('--daily', '09:00', '--hourly')).toMatchObject({ code: 2 });
  expect((await call('plan', 'add', '🙂'.repeat(121), 'y', '--hourly')).err).toBe('The title is longer than 120 signs.');
  expect((await call('plan', 'add', '🙂'.repeat(120), 'y', '--hourly')).code).toBe(0);
});

it('never takes a page it cannot read for an empty one', async () => {
  const { call, put, read } = studio();
  put(PAGE, '{"events": [');
  for (const typed of [['list'], ['add', 'x', 'y', '--hourly']]) expect((await call('plan', ...typed)).err).toContain('cannot be read');
  expect(read(PAGE)).toBe('{"events": [');
  put('greenlight.json', '{"paths":{"cache":"pile"}}');
  put('pile/greenlight/director/planned.json', '{');
  expect((await call('plan', 'list')).err).toContain('pile/greenlight/director/planned.json cannot be read');
});

it('a maker may read the list and not plan; the director may, while its call runs', async () => {
  let paused = 0;
  const { call, put } = studio({ env: { CLAUDE_CODE_SESSION_ID: 's' }, pause: async (seconds) => { paused += seconds; } });
  put('cache/greenlight/director/session.json', '{"session": "s"}');
  expect((await call('plan', 'add', 'x', 'y', '--hourly')).err).toMatch(/^Only the patron or the director plans/);
  expect(paused).toBeCloseTo(2);
  expect(await call('plan', 'list')).toMatchObject({ code: 0, err: '' });
  put('cache/greenlight/director/steps.jsonl', `${JSON.stringify({ id: 'a', kind: 'command', asked: 'greenlight plan add' })}\n`);
  expect((await call('plan', 'add', 'x', 'y', '--hourly')).code).toBe(0);
});

it('a second try is told, and goes when its time is over or another is given', async () => {
  const { call, put, read } = studio();
  const [ahead, over] = [+new Date(2099, 2, 2, 16), 1000];
  const lies = (more: object): void => put(PAGE, JSON.stringify({ events: [{ id: 'p-1', title: 'x', words: 'y', when: { every: 'once', on: '2027-03-02', at: '14:00' }, from: 1, tried: true,
    last: { at: ahead, how: 'again', why: 'The limit.' }, ...more }] }));
  const event = (): Record<string, unknown> => JSON.parse(read(PAGE)).events[0];
  lies({ again: ahead });
  const { out } = await call('plan', 'list');
  expect(out).toContain('broke off, comes again 2099-03-02 16:00: The limit.');
  expect(out).not.toContain('over');
  await call('plan', 'pause', 'p-1');
  await call('plan', 'pause', 'p-1', '--off');
  expect(event()['again']).toBe(ahead);
  await call('plan', 'change', 'p-1', '--daily', '09:00');
  for (const gone of ['again', 'tried']) expect(event()).not.toHaveProperty(gone);
  lies({ again: over, paused: true });
  await call('plan', 'pause', 'p-1', '--off');
  for (const gone of ['again', 'tried', 'paused']) expect(event()).not.toHaveProperty(gone);
});

it('names the check of the hour', async () => {
  const { call, put, read } = studio();
  put('greenlight.json', JSON.stringify({ ...JSON.parse(read('greenlight.json')), director: { hour: 'crew/hour.md' } }));
  expect((await call('plan', 'list')).out).toContain('crew/hour.md');
});

it('takes no word of an order for a call of the director, and no call that is over', async () => {
  const env: Record<string, string> = { CLAUDE_CODE_SESSION_ID: 's' };
  const { call, put } = studio({ env });
  const step = (more: object): void => put('cache/greenlight/director/steps.jsonl', `${JSON.stringify({ id: 't', kind: 'command', asked: 'greenlight plan add x y --hourly', ...more })}\n`);
  const code = async (): Promise<number> => (await call('plan', 'add', 'x', 'y', '--hourly')).code;
  put('cache/greenlight/director/session.json', '{"session": "s"}');
  step({ took: 5 });
  expect(await code()).toBe(1);
  step({ kind: 'maker', asked: 'Build `greenlight plan add`.' });
  expect(await code()).toBe(1);
  env['CLAUDE_CODE_SESSION_ID'] = 'another';
  expect(await code()).toBe(0);
});

it.each([['--once', 'tomorrow'], ['--once', '2027-02-30 09:00'], ['--hourly', '60'], ['--daily', '24:00'], ['--weekly', 'mon,xyz', '09:00'], ['--weekly', 't', '09:00'], ['--weekly', '', '09:00']])('no time: %s %s', async (...when) => {
  expect((await studio().call('plan', 'add', 'x', 'y', ...when)).code).toBeGreaterThan(0);
});

it.each([
  [['--once', '2027-03-02 14:01'], 'once, on 2027-03-02 at 14:01'], [['--hourly', '1'], 'every hour, 1 minute past'], [['--weekly', 'thu,Monday', '09:00'], 'every Monday and Thursday at 09:00'],
  [['--weekly', 'mon,tue,sun', '09:00'], 'every Monday, Tuesday and Sunday at 09:00'], [['--weekly', 'workdays', '09:00'], 'Monday to Friday at 09:00'],
])('%j is said in words', async (when, words) => {
  expect((await studio().call('plan', 'add', 'x', 'y', ...when)).out).toContain(`: x, ${words}.`);
});
