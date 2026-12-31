import { expect, it } from 'vitest';
import { follow } from '../../../command/feeds.ts';
import { openProduction } from '../../../core/production.ts';
import { NOW, studio } from './studio.ts';

const PLACE = 'harbour/first-boat';
const FEED = `studio/areas/${PLACE}/room/feed.jsonl`;
const MARKS = (who: string): string => `cache/greenlight/feed/${who}.json`;

it('a post stands in the feed and in the talk, and its maker is told of a comment once', async () => {
  const { call, read, put } = studio();
  put(FEED, '');
  expect((await call('feed', 'post', PLACE, 'keel', 'test', '-', 'The keel now sinks into mud.', '--touches', 'sound,light')).out).toBe('posted: keel-1');
  expect(read(`studio/areas/${PLACE}/room/talk.md`)).toContain('**16:00 keel:** posted a test. The keel now sinks into mud. (keel-1)\n');
  await call('feed', 'comment', 'bell', 'keel-1', 'heavier, please', '--at', '2.5');
  expect((await call('feed', 'waiting', 'keel')).out).toBe('bell commented on your test "The keel now sinks into mud."  [keel-1]');
  expect((await call('feed', 'waiting', 'keel')).out).toBe('Nothing waits for you.');
  expect((await call('feed', 'open', 'keel', 'bell-1')).out).toContain('- bell at second 2.5: heavier, please  [bell-1]\nDid one of them');
  expect((await call('feed', 'took', 'keel', 'bell-1')).out).toBe('noted: bell changed your work');
  expect((await call('feed', 'open', 'keel', 'keel-1')).out).toContain('[bell-1]  keel took it');
  expect(JSON.parse(read(MARKS('keel'))).opened).toEqual(['bell-1', 'keel-1']);
});

it('what waits is shown beside the answer of any command, once, to who is named in the shell', async () => {
  const { call, put } = studio({ env: { GREENLIGHT_ME: 'keel' } });
  put(FEED, '');
  await call('feed', 'post', PLACE, 'keel', 'test', '-', 'The keel now sinks into mud.');
  const answered = await call('feed', 'comment', 'bell', 'keel-1', 'heavier, please');
  expect(answered.out).toBe('bell-1, under keel-1');
  expect(answered.err).toBe('\n--- keel, this waits for you. Open one: greenlight feed open keel ID\nbell commented on your test "The keel now sinks into mud."  [keel-1]');
  expect((await call('clock')).err).toBe('');
});

it('who comes to a piece is not told what their department was called for elsewhere before', async () => {
  const { call, put, read, root } = studio();
  put(FEED, '');
  await call('feed', 'post', PLACE, 'keel', 'test', '-', 'Can @sound make the mud heavier?');
  const desk = { production: openProduction(root), now: () => new Date(NOW) };
  await follow(desk, 'sound-2', 'lighthouse/lamp-room', ['sound']);
  expect(JSON.parse(read(MARKS('sound-2')))).toMatchObject({ follows: ['lighthouse/lamp-room'], names: ['sound'], told: { 'keel-1': +new Date(NOW) / 1000 } });
  expect((await call('feed', 'waiting', 'sound-2')).out).toBe('Nothing waits for you.');
});

it('says no', async () => {
  const { call } = studio();
  expect(await call('feed', 'follow', 'patron', PLACE)).toMatchObject({ code: 1 });
  expect(await call('feed', 'post', PLACE, 'keel', 'test', '-', 'too short')).toMatchObject({ code: 1 });
  expect(await call('feed', 'comment', 'bell', 'nobody-1', 'x')).toMatchObject({ code: 1, err: 'Nobody posted nobody-1.' });
  expect(await call('feed', 'post', PLACE, 'keel', 'test', '-', 'five words in a row', '--touches', 'nobody')).toMatchObject({ code: 1 });
});

it('a fault in the feed stops no command', async () => {
  const env: Record<string, string> = { GREENLIGHT_ME: 'keel' };
  const { call, put } = studio({ env });
  put(FEED, '');
  await call('feed', 'follow', 'keel', PLACE);
  for (const broken of ['not json', '[]', '{"told": 7}']) {
    put(MARKS('keel'), broken);
    expect((await call('clock')).code).toBe(0);
  }
  env['GREENLIGHT_ME'] = '../no name';
  expect((await call('clock')).code).toBe(0);
});
