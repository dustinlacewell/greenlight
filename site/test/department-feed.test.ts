/** What stands in the feed of one department, and that Home's stays as it is. */
import { describe, expect, it } from 'vitest';
import type { Beginning } from '../../core/rules/whose.ts';
import type { Shot } from '../shared/effort.ts';
import type { FeedEvent } from '../shared/feed.ts';
import { dayOf } from '../shared/history.ts';
import type { Entry } from '../shared/types.ts';
import { historyOf } from '../server/model/history/answers.ts';
import { departmentsOf } from '../server/model/history/departments.ts';
import { feedOf, type Told } from '../server/model/history/feed-of.ts';
import type { Back } from '../server/model/history/learned.ts';
import { placesOf } from '../server/model/history/places.ts';
import { rowsOf, type HistoryFacts } from '../server/model/history/rows.ts';
import { storiesOf } from '../server/model/history/stories.ts';
import { readLookBack } from '../server/read/lookback.ts';

const at = (stamp: string) => Date.parse(stamp.replace(' ', 'T'));
const DAY = '2026-12-27';
const OUT = 'studio/output/harbour/pier';
const pic = (name: string, hour: string): Shot => ({ path: `${OUT}/${name}`, kind: 'image', mtime: at(`${DAY} ${hour}`) });
const files = [pic('rope-light/one.png', '10:00'), pic('rope-light/two.png', '10:05'), pic('hull/three.png', '10:10'), pic('hull/shown.png', '10:12')];
const began = (job: string, ...departments: string[]): Beginning => ({ at: at(`${DAY} 09:00`), job, place: 'harbour/pier', departments });
const depts = departmentsOf([{ id: 'light', was: ['weather'] }, { id: 'sound', was: [] }], [began('rope-light', 'weather'), began('hull', 'sound'), began('hum', 'sound')]);
const places = placesOf([{ id: 'harbour', name: 'The harbour', seconds: 0, domain: 'harbour', knows: '', shelf: [], shots: [{ id: 'pier', name: 'The pier', seconds: 0, state: 'planned' as const, line: '', where: ['studio/areas/harbour/pier', OUT] }] }], [], () => true);

const event = (id: string, who: string, over: Partial<FeedEvent> = {}): FeedEvent => ({ id, who, what: 'post', words: 'The wall is dark now.', links: ['pier'], ts: at(`${DAY} 12:00`), ...over });
const comment = (id: string, who: string, of: string, hour: string, words = 'Yes.') => event(id, who, { what: 'comment', of, words, ts: at(`${DAY} ${hour}`) });
const back = (name: string, department: string, changed: string[], said = 'We learned that a rope sags.'): Back => ({
  path: `${name}.md`, ts: at('2026-12-28 09:00'), back: { ...readLookBack(`---\nwhat: x\ndepartment: ${department}\n---\n`), learned: said },
  changed: changed.map((page) => ({ path: page, page, name: page })),
});

function told(events: FeedEvent[] = [], backs: Back[] = [], over: Partial<HistoryFacts> = {}): Told {
  const facts: HistoryFacts = { entries: [], hearts: [], steps: [], talks: [], rooms: [], files, isTry: () => false, shot: (p) => files.find((f) => f.path === p), named: () => [], about: () => undefined, places, depts, ...over };
  return { facts, history: historyOf(facts, rowsOf(facts)), entries: facts.entries, events, backs: () => backs };
}
const names = (t: Told, id: string, day = DAY) => feedOf(t, id).day(day).stories.flatMap((s) => s.beats.map((b) => b.file!.path.split('/').pop()));

describe('the feed of a department', () => {
  it('has the posts of its jobs, also of those begun under its old name', () => {
    const t = told([event('rope-light-1', 'rope-light'), event('hull-1', 'hull'), event('nobody-1', 'nobody')]);
    expect([feedOf(t, 'light').whole().posts, feedOf(t, 'sound').whole().posts]).toEqual([['rope-light-1'], ['hull-1']]);
  });
  it('tells what its jobs made and nobody has put up, by the piece, and nothing of others', () => {
    const t = told([event('hull-1', 'hull', { file: files[2].path })]);
    expect(names(t, 'light').sort()).toEqual(['one.png', 'two.png']);
    expect(names(t, 'sound')).toEqual(['shown.png']);
    expect(feedOf(t, 'light').whole().days).toMatchObject([{ day: DAY, posts: 1 }]);
  });
  it('has a day only where something stands in it', () => {
    const t = told(files.map((f, i) => event(`hull-${i}`, 'hull', { file: f.path, ts: at('2026-12-29 12:00') })));
    expect(feedOf(t, 'sound').whole().days.map((d) => [d.day, d.posts])).toEqual([['2026-12-29', 4]]);
    expect(feedOf(t, 'light').whole().days).toEqual([]);
  });
  it('has a file of its own that was only shown, for which no job has a post', () => {
    const shown: Entry = { id: 'shown:1', kind: 'shown', who: 'director', ts: at(`${DAY} 13:00`), when: `${DAY} 13:00`, body: 'Rough', links: ['pier'], file: files[3].path };
    const t = told([], [], { entries: [shown] });
    expect(feedOf(t, 'sound').whole().posts).toHaveLength(1);
    expect(feedOf(t, 'light').whole().posts).toEqual([]);
  });
  it('has what others said to it only where it answered afterwards', () => {
    const asks = event('hull-1', 'hull', { touches: ['light'] });
    expect(feedOf(told([asks]), 'light').whole().posts).toEqual([]);
    expect(feedOf(told([asks, comment('c1', 'rope-light', 'hull-1', '12:05')]), 'light').whole().posts).toEqual(['hull-1']);
    const before = [event('hull-1', 'hull'), comment('c1', 'rope-light', 'hull-1', '12:05'), comment('c2', 'hum', 'hull-1', '12:10', 'And @light?')];
    expect(feedOf(told(before), 'light').whole().posts).toEqual([]);
    expect(feedOf(told([...before, comment('c3', 'rope-light', 'hull-1', '12:15')]), 'light').whole().posts).toEqual(['hull-1']);
  });
  it('says once for each look-back what it learned, and only where a page of its own changed', () => {
    const page = (id: string, name: string) => `studio/departments/${id}/handbook/${name}.md`;
    const t = told([], [back('a', 'light', [page('light', 'ropes'), page('light', 'knots'), page('sound', 'bells')]), back('b', 'light', [page('sound', 'bells')]), back('c', 'sound', []), back('d', 'weather', [page('light', 'fog')], '')]);
    const { learned } = feedOf(t, 'light').day('2026-12-28');
    expect(learned!.map((l) => [l.path, l.changed.map((c) => c.path)])).toEqual([['a.md', [page('light', 'ropes'), page('light', 'knots')]]]);
    expect(feedOf(t, 'light').whole().days[0]).toMatchObject({ day: '2026-12-28', posts: 1 });
    expect(feedOf(t, 'sound').whole().days.map((d) => d.day)).toEqual([DAY]);
  });
  it('knows the newest of its works they loved', () => {
    const hearts = files.slice(0, 3).map((f, i) => ({ file: f.path, at: `${DAY} 1${i}:30`, same: true }));
    expect(feedOf(told([], [], { hearts }), 'light').whole().loved.map((s) => s.path)).toEqual([files[1].path, files[0].path]);
  });
});

it('Home is told all of a day as before, without a word of departments', () => {
  const { facts, history } = told([], [back('a', 'light', ['studio/departments/light/handbook/ropes.md'])]);
  const all = storiesOf(facts, history, DAY);
  expect(all.learned).toBeUndefined();
  expect(all.stories.map((s) => [s.name, s.beats.map((b) => b.file!.path)])).toEqual([['The pier', files.map((f) => f.path)]]);
  expect(dayOf(files[0].mtime)).toBe(DAY);
});
