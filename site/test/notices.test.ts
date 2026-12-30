/** Events in, notifications out: when the bell rings for the patron, what folds into one row, and what is read. */
import { describe, expect, it } from 'vitest';
import { firstMarks, marked, noticesOf, unreadIn, unseen, type Told } from '../shared/notices.ts';
import type { Said, Thread } from '../shared/threads.ts';
import type { Waiting } from '../shared/types.ts';
import { leadOf } from '../src/bell/lead.ts';
import { directorLines } from '../server/read/director.ts';
import { indexOf } from '../src/film-index.ts';
import type { State } from '../shared/types.ts';

const said = (id: string, who: string, ts: number, words = id, more: Partial<Said> = {}): Said => ({ id, who, ts, words, ...more });
const thread = (first: Said, ...rest: Said[]): Thread => ({ id: first.id, links: ['harbour/quay'], file: 'wave.mp4', first, rest });
const told = (more: Partial<Told>) => noticesOf({ threads: [], waiting: [], name: 'the owner', marks: { since: 0, read: {} }, ...more });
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

it('each message of the director counts for the menu until it was seen', () => {
  const lines = [1, 2, 3].map((ts) => ({ id: `d-${ts}`, ts }));
  expect(unseen(lines, { since: 1, read: {} }).map((m) => m.id)).toEqual(['d-2', 'd-3']);
  expect(unseen(lines, { since: 1, read: { 'd-2': 2, 'd-3': 3 } })).toEqual([]);
});

it('the talk with the director is read, and what is broken or of another kind is passed over', () => {
  const page = [{ id: 'd-1', at: '2027-03-02 14:05', who: 'director', words: 'Hello' }, { id: 'p-1', at: '2027-03-02 14:06', who: 'patron', words: 'Yes' }, { at: 'x' }, { id: 'd-2', at: '2027-03-02 14:07', who: 'director', kind: 'question', words: 'Go?' }].map((m) => JSON.stringify(m)).join('\n');
  expect(directorLines(`${page}\nbroken`).map((m) => m.id)).toEqual(['d-1', 'd-2']);
  expect(directorLines('')).toEqual([]);
});

it('a row leads to the page of its shot or element, also with a file that lies on no shelf there, and else to its thread', () => {
  const index = indexOf({ entries: [], sections: [{ id: 's', name: 'S', scenes: [{ id: 'harbour', name: 'The harbour', shots: [{ id: 'harbour/quay', name: 'The quay', media: [] }] }] }],
    elements: [{ id: 'harbour-fog', name: 'Harbour fog', media: [] }] } as unknown as State);
  const row = { ring: 'answer' as const, words: 'Mended.', said: 'a-1', file: 'old/try.png', second: 4 };
  expect(leadOf({ ...row, links: ['harbour/quay'] }, index)).toBe('/shot/harbour%2Fquay?v=old%2Ftry.png&t=4&said=a-1');
  expect(leadOf({ ...row, links: ['harbour'] }, index)).toBe('/notifications/a-1');
  expect(leadOf({ ...row, links: ['harbour-fog'] }, index)).toBe('/element/harbour-fog?v=old%2Ftry.png&t=4&said=a-1');
  expect(leadOf({ ...row, links: ['harbour-fog', 'harbour/quay'] }, index)).toContain('/shot/harbour%2Fquay?');
});

describe('an answer that brings a new film', () => {
  const film = (path: string) => ({ path, kind: 'video', mtime: 1, size: 1 });
  const index = indexOf({ entries: [], sections: [{ id: 's', name: 'S', scenes: [{ id: 'harbour', name: 'The harbour', shots: [
    { id: 'harbour/sea', name: 'The sea', media: [film('out/sea/wave-2.mp4')] }, { id: 'harbour/quay', name: 'The quay', media: [film('out/quay/wave-1.mp4'), film('out/quay/wave-2.mp4')] }] }] }],
    elements: [] } as unknown as State);
  const lead = (words: string, more = {}) => leadOf({ ring: 'answer', words, said: 'a-1', file: 'out/quay/wave-1.mp4', second: 4, links: ['harbour/quay'], ...more }, index);
  it('leads to that film, on the page it belongs to', () => {
    expect(lead('Slower now: wave-2.mp4. Then wave-1.mp4 goes.')).toBe('/shot/harbour%2Fquay?v=out%2Fquay%2Fwave-2.mp4&said=a-1');
    expect(lead('See `out/sea/wave-2.mp4`.')).toBe('/shot/harbour%2Fsea?v=out%2Fsea%2Fwave-2.mp4&said=a-1');
  });
  it('and to the old one where it names none, or none that is known', () => {
    const old = '/shot/harbour%2Fquay?v=out%2Fquay%2Fwave-1.mp4&t=4&said=a-1';
    expect(['Slower now.', 'wave-1.mp4 stays.', 'In ave-2.mp4.', 'wave-9.mp4 is coming.'].map((words) => lead(words))).toEqual(Array(4).fill(old));
  });
});
