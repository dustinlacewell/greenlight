import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { follow } from '../../../command/feeds.ts';
import { openProduction } from '../../../core/production.ts';
import { fresh } from './fresh.ts';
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

describe.each([['the usual folders', 'studio/areas'], ['pieces that lie elsewhere', 'slate']])('in a fresh production, %s', (_, where) => {
  const page = `${where}/${PLACE}/room/feed.jsonl`;
  async function begun() {
    const made = await fresh();
    if (where === 'slate') made.settle({ paths: { areas: 'slate' } });
    await made.piece();
    return {
      ...made,
      async post(who = 'motion-1', words = 'The fall stands in grey now.'): Promise<string> {
        return /posted: (\S+)/.exec(await made.yes('feed', 'post', PLACE, who, 'test', made.put('studio/output/harbour/first-boat/grey.png', 'x'), words))![1];
      },
    };
  }

  it('a post, comments and an answer reach whom they are for', async () => {
    const { yes, no, post } = await begun();
    expect(await post()).toBe('motion-1-1');
    expect(await yes('room', PLACE, 'read')).toContain('posted a test: studio/output/harbour/first-boat/grey.png');
    await yes('feed', 'comment', 'sound-1', 'motion-1-1', 'It lands twice', '--at', 2.5);
    expect(await yes('feed', 'waiting', 'motion-1')).toContain('sound-1 commented on your test grey.png');
    await yes('feed', 'comment', 'motion-1', 'motion-1-1', 'Once now', '--to', 'sound-1-1');
    expect(await yes('feed', 'waiting', 'sound-1')).toContain('answered you');
    await yes('feed', 'comment', 'light-1', 'motion-1-2', 'Better'); // a comment named in place of the post
    await yes('feed', 'took', 'motion-1', 'sound-1-1');
    const seen = await yes('feed', 'open', 'motion-1', 'motion-1-1');
    expect(seen).toContain('- sound-1 at second 2.5: It lands twice  [sound-1-1]  motion-1 took it');
    expect(seen).toContain('- light-1 to motion-1-2: Better');
    await no('feed', 'comment', 'light-1', 'motion-1-1', 'To whom?', '--to', 'nobody-3');
  });

  it('refuses what helps nobody, and says whom a post touches and what it asks', async () => {
    const { yes, no, post, put, read } = await begun();
    await post();
    expect(await no('feed', 'comment', 'patron', 'motion-1-1', 'I like it')).toContain('Only the patron');
    await no('feed', 'post', 'harbour/nowhere', 'light-1', 'test', '-', 'One line that is long enough.');
    await no('feed', 'post', PLACE, 'light-1', 'test', 'gone.png', 'One line that is long enough.');
    await no('feed', 'post', PLACE, 'light-1', 'question', '-', ' ');
    put(page, '');
    for (const short of ['first falls', 'grey']) expect(await no('feed', 'post', PLACE, 'motion-1', 'test', '-', short)).toContain('too short');
    expect(await no('feed', 'post', PLACE, 'motion-1', 'test', '-', 'The rope is wet now.', '--touches', 'nobody')).toContain('No department nobody');
    await yes('feed', 'post', PLACE, 'motion-1', 'test', '-', 'The rope is wet now.', '--touches', 'sound,light', '--asks', 'Does it creak?');
    expect(JSON.parse(read(page))).toMatchObject({ touches: ['sound', 'light'], asks: 'Does it creak?' });
    expect(await yes('feed', 'open', 'sound-1', 'motion-1-1')).toContain('Touches: sound, light\nAsks: Does it creak?');
  });

  it('who sleeps is not late until it speaks or is woken', async () => {
    const { yes, put, post, handed } = await begun();
    expect(await handed('rope-sound', PLACE, 'sound')).toContain('THE BOARD OF YOUR SHOT');
    await yes('board', 'add', 'rope-sound', PLACE, 0, 'the creak');
    expect(await yes('feed', 'sleep', 'rope-sound', PLACE, 'the camera')).toContain('End your turn now');
    for (const typed of ['board', 'clock']) expect(await yes(typed)).toContain('asleep, waits for the camera');
    await post('rope-sound');
    expect(await yes('board')).not.toContain('asleep');
    await yes('feed', 'sleep', 'rope-sound', PLACE);
    expect(await yes('board')).toContain('asleep');
    put('cache/greenlight/news/rope-sound.json', JSON.stringify({ told: [], woke: '2999-01-01T00:00:00' }));
    expect(await yes('board')).not.toContain('asleep');
  });

  it('who begins follows, and hears once: beneath a command, between its steps, or not at all once it leaves', async () => {
    const { yes, env, put, post } = await begun();
    await yes('begin', 'rope-sound', PLACE, 'sound');
    const first = await post('motion-1', '@sound does the rope sing now?');
    env['GREENLIGHT_ME'] = 'rope-sound';
    const said = await yes('heard');
    for (const wanted of ['--- rope-sound, this waits for you', 'motion-1 posted a test and calls you']) expect(said).toContain(wanted);
    expect(await yes('heard')).not.toContain('waits for you');
    delete env['GREENLIGHT_ME'];
    const second = await post('motion-1', '@sound and does it creak now?');
    put('cache/greenlight/news/rope-sound.json', JSON.stringify({ told: [first, second] }));
    expect(await yes('feed', 'waiting', 'rope-sound')).toContain('Nothing waits');
    await yes('feed', 'leave', 'rope-sound', PLACE);
    await post('motion-1', 'Here is another one of them.');
    expect(await yes('feed', 'waiting', 'rope-sound')).toContain('Nothing waits');
  });

  it('their comment wakes the director once and reaches the maker', async () => {
    const { yes, no, call, post, put, read } = await begun();
    await post();
    await call('watch', '--wait', 0);
    put(page, `${read(page)}${JSON.stringify({ id: 'patron-1', when: '2027-03-02T14:05:00', who: 'patron', what: 'comment', of: 'motion-1-1', words: 'Let it fall slower.', at: 2.5, pictures: ['studio/vision/marks/a.png'] })}\n`);
    expect(await yes('watch', '--wait', 0)).toContain("under motion-1's test grey.png at second 2.5: Let it fall slower. {picture studio/vision/marks/a.png}");
    await no('watch', '--wait', 0);
    expect(await yes('feed', 'waiting', 'motion-1')).toContain('patron commented on your test');
    expect(await yes('feed', 'open', 'motion-1', 'motion-1-1')).toContain('Let it fall slower.');
  });

  it('the look-back shows what was never opened', async () => {
    const { yes, call, post } = await begun();
    await yes('begin', 'boat-fall', PLACE, 'motion');
    await post('boat-fall');
    await yes('feed', 'comment', 'light-1', 'boat-fall-1', 'The lamp is late');
    await call('look-back', 'boat-fall');
    expect((await call('look-back', 'boat-fall')).said).toContain('light-1 on grey.png: The lamp is late');
    await yes('feed', 'open', 'boat-fall', 'boat-fall-1');
    expect((await call('look-back', 'boat-fall')).said).not.toContain('The lamp is late');
  });

  it('many programs at once lose no line, and no name is given twice', async () => {
    const { root, read } = await begun();
    const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GREENLIGHT_')));
    const codes = await Promise.all(['light-1', 'light-1', 'sound-1', 'sound-1'].map((who) => new Promise((done, fail) => {
      spawn(process.execPath, [join(import.meta.dirname, '../post-one.ts'), PLACE, who, '3'], { cwd: root, env, stdio: ['ignore', 'ignore', 'inherit'], windowsHide: true }).on('error', fail).on('exit', done);
    })));
    expect(codes).toEqual([0, 0, 0, 0]);
    const ids = read(page).trimEnd().split('\n').map((line) => JSON.parse(line).id);
    expect(ids.sort()).toEqual(['light-1', 'sound-1'].flatMap((who) => [1, 2, 3, 4, 5, 6].map((k) => `${who}-${k}`)));
  });
});
