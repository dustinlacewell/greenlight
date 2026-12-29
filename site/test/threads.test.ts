/** What was said becomes threads: the feeds, the patron's own pages, and what was shown to them. */
import { describe, expect, it } from 'vitest';
import { parseFeed } from '../shared/feed.ts';
import { answering, replyHead } from '../shared/said.ts';
import { quoted, saidIn, threadsOf, threadWith } from '../shared/threads.ts';
import type { Entry } from '../shared/types.ts';
import { letterOf } from '../src/threads/send.ts';

const at = (when: string) => Date.parse(when.replace(' ', 'T').padEnd(16, 'T00:00'));
const entry = (e: Partial<Entry> & Pick<Entry, 'id' | 'kind' | 'when'>): Entry => ({ who: '', ts: at(e.when), body: '', links: ['harbour/quay'], ...e });
const line = (e: object) => JSON.stringify({ when: '2027-03-02T14:00:00', what: 'comment', of: 'storm-1', ...e });
const feed = parseFeed([
  line({ id: 'storm-1', who: 'storm', what: 'post', of: undefined, kind: 'previz', file: 'out/wave.mp4', words: 'First pass' }),
  line({ id: 'light-1', who: 'light', when: '2027-03-02T14:01:00', words: 'Darker foot', at: 3 }),
  line({ id: 'sound-1', who: 'sound', when: '2027-03-02T14:02:00', words: 'Later thunder' }),
  line({ id: 'storm-2', who: 'storm', when: '2027-03-02T14:03:00', to: 'light-1', words: 'Yes' }),
  line({ id: 'storm-3', who: 'storm', what: 'took', when: '2027-03-02T14:04:00', of: 'light-1' }),
  'not a line', '',
].join('\n'), ['harbour/quay']);

describe('a post of the crew', () => {
  const [t] = threadsOf([], feed);
  it('has its comments beneath, an answer behind what it answers', () => expect(t.rest.map((s) => s.id)).toEqual(['light-1', 'storm-2', 'sound-1']));
  it('says whose work a comment changed', () => expect(t.rest[0].took).toEqual(['storm']));
  it('a reply to it is a comment in its feed, one to the post itself names nobody', () => {
    const said = { words: 'More', second: 3.2, pictures: [] };
    expect(letterOf(t, t.rest[0], said)).toEqual({ door: 'comment', body: { of: 'storm-1', to: 'light-1', words: 'More', at: 3.2, pictures: [] } });
    expect(letterOf(t, t.first, said).body).toMatchObject({ of: 'storm-1', to: undefined });
  });
  it('has the notes and the showing of the same film in it, not a second thread', () => {
    const all = threadsOf([
      entry({ id: 'sent:2027-03-02 15:00:0', kind: 'shown', when: '2027-03-02 15:00', file: 'out/wave.mp4', body: 'For you' }),
      entry({ id: 'note:2027-03-02 15:10:4', kind: 'patron', when: '2027-03-02 15:10', body: '@3s Too calm', note: { file: 'out/wave.mp4', second: 3, done: false, answer: '' } as Entry['note'] }),
    ], feed);
    expect(all).toHaveLength(1);
    expect(all[0].rest.at(-2)).toMatchObject({ showing: true, words: 'For you' });
    expect(all[0].rest.at(-1)).toMatchObject({ who: 'patron', second: 3 });
  });
});

describe("the patron's own pages", () => {
  const note = (i: number, more: Partial<Entry> = {}, mark: object = {}) => entry({ id: `note:2027-03-02 14:06:${i}`, kind: 'patron', when: '2027-03-02 14:06', body: 'The gull is too clean', note: { done: true, answer: 'Wet feathers now.', ...mark } as Entry['note'], ...more });
  it('a note is the comment, its answer the reply of the director', () => {
    const [t] = threadsOf([note(0, {}, { answered: at('2027-03-02 14:40') })], []);
    expect(saidIn(t).map((s) => [s.who, s.words, s.about])).toEqual([['patron', 'The gull is too clean', undefined], ['director', 'Wet feathers now.', undefined]]);
    expect(t.rest[0].ts).toBe(at('2027-03-02 14:40'));
  });
  it('an old answer has no hour', () => expect(threadsOf([note(0)], [])[0].rest[0].about).toBe('none'));
  it('a verdict keeps its name when a new one comes on top of the page', () => {
    const verdict = (i: number, when: string, file: string) => entry({ id: `verdict:harbour:${i}:Boat`, kind: 'patron', when, body: 'Weight!', grade: 'loved', file, title: 'Boat', came: { words: 'Kept.', ts: 0 } as Entry['came'] });
    const before = saidIn(threadsOf([verdict(0, '2027-03-01 10:00', 'a.mp4')], [])[0]).map((s) => s.id);
    const after = threadsOf([verdict(0, '2027-03-02 10:00', 'b.mp4'), verdict(1, '2027-03-01 10:00', 'a.mp4')], []);
    expect(before.every((id) => threadWith(after, id))).toBe(true);
  });
  it('two at the same minute have two names', () => {
    const ids = threadsOf([note(0), note(1, { body: 'And the rope' })], []).flatMap(saidIn).map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('a reply to an answer stands beneath it, and is a note', () => {
    const [t] = threadsOf([note(0)], []);
    const { door, body } = letterOf(t, t.rest[0], { words: 'Wetter', pictures: [] });
    expect(door).toBe('note');
    const words = (body as { words: string }).words;
    expect(answering(words)).toEqual({ when: '2027-03-02 14:06', begins: 'Wet feathers now.' });
    const [both, none] = threadsOf([note(0), entry({ id: 'note:2027-03-02 16:00:1', kind: 'patron', when: '2027-03-02 16:00', body: words, note: { done: false, answer: '' } as Entry['note'] })], []);
    expect(none).toBeUndefined();
    expect(both.rest.at(-1)).toMatchObject({ words: 'Wetter', to: t.rest[0].id });
    expect(both.rest.at(-1)!.head).toBeUndefined();
  });
  it('a verdict with a day alone stands after what was shown that day', () => {
    const [t] = threadsOf([
      entry({ id: 'sent:2027-03-02 12:00:0', kind: 'shown', when: '2027-03-02 12:00', file: 'a.mp4', body: 'Look' }),
      entry({ id: 'verdict:harbour:0:A', kind: 'patron', when: '2027-03-02', file: 'a.mp4', body: 'Bravo', grade: 'loved' }),
    ], []);
    expect(saidIn(t).map((s) => s.words)).toEqual(['Look', 'Bravo']);
  });
});

it('what is quoted cannot break the line it stands in', () => {
  const begins = quoted('He said "no" -> {then} | left');
  expect(answering(`${replyHead('2027-03-02 14:06', begins)}yes`)).toEqual({ when: '2027-03-02 14:06', begins });
  expect(quoted('word '.repeat(40)).length).toBeLessThanOrEqual(60);
});
