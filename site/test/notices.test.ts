/** Events in, notifications out: when the bell rings for the patron, what folds into one row, and what is read. */
import { describe, expect, it } from 'vitest';
import { firstMarks, marked, noticesOf, unreadIn, type DirectorLine, type Told } from '../shared/notices.ts';
import type { Said, Thread } from '../shared/threads.ts';
import type { Waiting } from '../shared/types.ts';
import { unreadMessages } from '../src/bell/lead.ts';
import { directorLines } from '../server/read/director.ts';

const said = (id: string, who: string, ts: number, words = id, more: Partial<Said> = {}): Said => ({ id, who, ts, words, ...more });
const thread = (first: Said, ...rest: Said[]): Thread => ({ id: first.id, links: ['harbour/quay'], file: 'wave.mp4', first, rest });
const told = (more: Partial<Told>) => noticesOf({ threads: [], waiting: [], director: [], name: 'the owner', marks: { since: 0, read: {} }, ...more });
const rings = (...threads: Thread[]) => told({ threads }).map((n) => [n.said, n.ring]);

describe('it rings for', () => {
  it('an answer to their comment, and leads to that very comment at its second', () => {
    const [n] = told({ threads: [thread(said('storm-1', 'storm', 1), said('patron-1', 'patron', 2, 'Why?', { second: 47 }), said('storm-2', 'storm', 3, 'So', { to: 'patron-1' }))] });
    expect(n).toMatchObject({ ring: 'answer', who: ['storm'], thread: 'storm-1', said: 'storm-2', second: 47, unread: true });
  });
  it('a comment in a thread they spoke in, from then on', () => expect(rings(thread(said('storm-1', 'storm', 1), said('light-1', 'light', 2), said('patron-1', 'patron', 3), said('sound-1', 'sound', 4)))).toEqual([['sound-1', 'comment']]));
  it('their name', () => {
    expect(rings(thread(said('storm-1', 'storm', 1, 'Look, @patron: here')))).toEqual([['storm-1', 'name']]);
    expect(rings(thread(said('storm-1', 'storm', 1, '@owner here')))).toEqual([['storm-1', 'name']]);
  });
  it('a film that newly waits, but not for an idea', () => {
    const waiting = [{ type: 'film', file: 'a.mp4', thing: 'harbour/quay', ts: 5, detail: 'The boat' }, { type: 'concept', thing: 'x', ts: 6, detail: '' }] as unknown as Waiting[];
    expect(told({ waiting }).map((n) => [n.ring, n.file])).toEqual([['waits', 'a.mp4']]);
  });
});

describe('it never rings for', () => {
  it('makers among themselves', () => expect(rings(thread(said('storm-1', 'storm', 1), said('light-1', 'light', 2), said('storm-2', 'storm', 3, 'x', { to: 'light-1' })))).toEqual([]));
  it('their own words, a showing, or a name inside another', () => expect(rings(thread(said('patron-1', 'patron', 1, '@patron'), said('sent', 'director', 2, 'x', { showing: true })), thread(said('storm-1', 'storm', 1, 'mail@patron.org and @patron-saint')))).toEqual([]));
});

describe('several of one kind on one thing', () => {
  const t = thread(said('patron-1', 'patron', 1), said('a-1', 'a', 2, 'one', { to: 'patron-1' }), said('b-1', 'b', 3, 'two', { to: 'patron-1' }));
  it('are one row, with the newest in front', () => expect(told({ threads: [t] })).toMatchObject([{ said: 'b-1', who: ['b', 'a'], count: 2 }]));
  it('what is read is not folded with what is not', () => {
    const rows = told({ threads: [t], marks: { since: 2, read: {} } });
    expect(rows.map((n) => [n.said, n.unread])).toEqual([['b-1', true], ['a-1', false]]);
    expect(unreadIn(rows)).toBe(1);
  });
  it('of the director stand in one row until the patron writes, and lead to the first', () => {
    const director: DirectorLine[] = [{ id: 'd-1', ts: 1, words: 'One', turn: 0 }, { id: 'd-2', ts: 2, words: 'Two', turn: 0 }, { id: 'd-4', ts: 4, words: 'Three', turn: 1 }, { id: 'd-5', ts: 5, words: 'Shall I?', turn: 1, asks: true }];
    expect(told({ director }).map((n) => [n.ring, n.said, n.count, n.words])).toEqual([['asks', 'd-5', 1, 'Shall I?'], ['message', 'd-4', 1, 'Three'], ['message', 'd-1', 2, 'Two']]);
  });
});

describe('what is read', () => {
  const old = thread(said('note', 'patron', 1), said('note:answer', 'director', 1, 'Done', { to: 'note', about: 'none' }));
  it('on the first day is all that stands there', () => expect(unreadIn(told({ threads: [old], marks: firstMarks([old], 10) }))).toBe(0));
  it('an answer without an hour rings until it was read itself', () => {
    expect(unreadIn(told({ threads: [old], marks: { since: 10, read: {} } }))).toBe(1);
    expect(unreadIn(told({ threads: [old], marks: marked({ since: 10, read: {} }, [{ key: 'note:answer', ts: 1 }]) }))).toBe(0);
  });
  it('stays short: the oldest go, and all from before them is read', () => {
    const many = marked({ since: 0, read: { 'x:answer': 1 } }, Array.from({ length: 2100 }, (_, i) => ({ key: `k${i}`, ts: i + 1 })));
    expect(Object.keys(many.read)).toHaveLength(2001);
    expect(many.since).toBe(100);
    expect(many.read['x:answer']).toBe(1);
  });
});

it('each unseen message of the director counts for the menu, a row of two as two', () => {
  const director: DirectorLine[] = [{ id: 'd-1', ts: 1, words: 'One', turn: 0 }, { id: 'd-2', ts: 2, words: 'Two', turn: 1 }, { id: 'd-3', ts: 3, words: 'Three', turn: 1 }, { id: 'd-4', ts: 4, words: 'Shall I?', turn: 1, asks: true }];
  expect(unreadMessages(told({ director, marks: { since: 1, read: {} } }))).toBe(3);
  expect(unreadMessages(told({ director, marks: { since: 1, read: { 'd-2': 2, 'd-3': 3, 'd-4': 4 } } }))).toBe(0);
});

it('the talk with the director is read, and what is broken or of another kind is passed over', () => {
  const page = [{ id: 'd-1', at: '2027-03-02 14:05', who: 'director', words: 'Hello' }, { id: 'p-1', at: '2027-03-02 14:06', who: 'patron', words: 'Yes' }, { at: 'x' }, { id: 'd-2', at: '2027-03-02 14:07', who: 'director', kind: 'question', words: 'Go?' }].map((m) => JSON.stringify(m)).join('\n');
  expect(directorLines(`${page}\nbroken`).map((m) => [m.id, m.turn, m.asks])).toEqual([['d-1', 0, undefined], ['d-2', 1, true]]);
  expect(directorLines('')).toEqual([]);
});
