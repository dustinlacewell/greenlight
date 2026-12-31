/** Home: where its addresses lead, what stands in its feed, the windows of the film, and who is at work. */
import { describe, expect, it } from 'vitest';
import type { EffortRow } from '../shared/effort.ts';
import type { Beat, LookedBack, Story } from '../shared/history.ts';
import { newAddress } from '../shared/old-addresses.ts';
import type { Thread } from '../shared/threads.ts';
import type { Media, Scene, Shot } from '../shared/types.ts';
import { dayAsked, homeFrom } from '../src/home/address.ts';
import { atWork, foldName, workingOn } from '../src/home/at-work.ts';
import { byDay, daysIn, filesIn, itemsOf, NO_DATE } from '../src/home/posts.ts';
import { learnedWords } from '../src/home/LearnedPost.tsx';
import { comeBack, leave } from '../src/home/place.ts';
import { parse } from '../src/route.ts';

const at = (day: number, h = 12, m = 0) => new Date(2026, 11, day, h, m).getTime();

describe('addresses from before', () => {
  it('open the page that has taken their place', () => {
    expect(['/now', '/now/', '/now/first-boat/media', '/history', '/history/2026-12-27/hours', '/shot/a', '/'].map(newAddress))
      .toEqual(['/', '/', '/work/first-boat/media', '/days', '/day/2026-12-27/hours', '/shot/a', '/']);
    expect(parse('/history/2026-12-27/media', '?kind=video')).toMatchObject({ view: 'day', id: '2026-12-27', part: 'media' });
    expect(parse('/now/first-boat', '')).toMatchObject({ view: 'work', id: 'first-boat' });
  });
  it('leave a day of no name out', () => {
    expect(dayAsked(parse('/', '?day=2026-12-27'))).toBe('2026-12-27');
    expect([homeFrom('2026-12-27'), homeFrom(), dayAsked(parse('/', '?day=soon'))]).toEqual(['/?day=2026-12-27', '/', undefined]);
  });
});

const thread = (id: string, ts: number, file?: string): Thread => ({ id, links: ['pier'], file, first: { id, who: 'maker', ts, words: 'x' }, rest: [] });
const beat = (ts: number, path: string, kind: Media['kind'] = 'image'): Beat => ({ ts, who: 'maker', file: { path, mtime: ts, kind }, answers: [], row: 'r' });
const story = (id: string, ...beats: Beat[]) => ({ id, name: id, beats }) as unknown as Story;

describe('the feed', () => {
  const threads = [thread('b', at(28, 9), 'b.png'), thread('a', at(27, 9)), thread('old', 0)];
  it('goes by days, the newest first, and what has no date stands last', () => {
    expect(daysIn(byDay(threads), [{ day: '2026-12-28' }, { day: '2026-12-26' }])).toEqual(['2026-12-28', '2026-12-27', '2026-12-26', NO_DATE]);
    expect(daysIn(byDay(threads), [], '2026-12-27')).toEqual(['2026-12-27', NO_DATE]);
  });
  it('tells what was made and not put up as one post of its piece, and nothing twice', () => {
    const made = story('pier', beat(at(28, 8), 'one.png'), beat(at(28, 10), 'two.png'), beat(at(28, 11), 'b.png'), beat(at(28, 12), 'hum.wav', 'audio'));
    const items = itemsOf([threads[0]], { stories: [made, story('net', beat(at(28, 7), 'b.png'))] }, filesIn(threads));
    expect(items.map((i) => i.id)).toEqual(['story:pier', 'b']);
    expect('made' in items[0] && items[0].made.map((b) => b.file!.path)).toEqual(['one.png', 'two.png']);
  });
  it('tells what a department learned at its hour, in its own words', () => {
    const back: LookedBack = { path: 'back.md', ts: at(28, 10), said: 'We learned that oak bends when it is wet.', changed: [] };
    expect(itemsOf([threads[0]], { stories: [story('pier', beat(at(28, 11), 'one.png'))], learned: [back] }, filesIn(threads)).map((i) => i.id)).toEqual(['story:pier', 'learned:back.md', 'b']);
    expect([back.said, 'We have learned: Oak bends.', 'Oak bends.'].map(learnedWords)).toEqual(['oak bends when it is wet.', 'Oak bends.', 'Oak bends.']);
  });
  it('stands where one left it, each feed by itself', () => {
    leave(undefined, { days: 3, many: {}, top: 900 });
    leave('sound', { from: '2026-12-27', days: 2, many: {}, top: 400 });
    expect([comeBack(undefined).top, comeBack('sound', '2026-12-27').top, comeBack('sound').top, comeBack('light').top]).toEqual([900, 400, 0, 0]);
  });
});

describe('at work now', () => {
  const row = (id: string, state: EffortRow['state'], more: Partial<EffortRow> = {}): EffortRow =>
    ({ id, name: id, state, now: `${id} goes on`, shots: [], hands: [], waits: [], has: { media: 0, talk: 0, words: 0 }, ...more });
  it('says who does what since when, and the page of efforts where the board names nobody', () => {
    const hands = [{ key: '1', who: 'Wall maker', depts: ['timber'], does: 'the wall', since: at(28, 9) }, { key: '2', who: 'Door maker', depts: ['light', 'timber'], does: 'the door', since: at(28, 10) }];
    expect(workingOn(row('pier', 'working', { hands }), at(28, 11))).toEqual({ who: 'Wall maker and Door maker', does: 'the door', when: 'since 10:00\u00a0AM' });
    expect(workingOn(row('net', 'working', { at: at(28, 8) }), at(28, 11))).toEqual({ does: 'net goes on', when: '8:00\u00a0AM' });
  });
  it('folds what rests', () => {
    const { you, working, folded } = atWork([row('a', 'paused'), row('b', 'working'), row('c', 'paused'), row('d', 'you'), row('e', 'done')]);
    expect([you, working].map((g) => g.map((r) => r.id))).toEqual([['d'], ['b']]);
    expect(folded.map(foldName)).toEqual(['2 paused', '1 finished']);
  });
});
