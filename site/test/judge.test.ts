/** Judge: which thing is in front, which comes next, and what is said and shown of it. */
import { describe, expect, it } from 'vitest';
import type { Choice, Entry, Media, State } from '../shared/types.ts';
import { threadsOf } from '../shared/threads.ts';
import { choiceOf, type Card } from '../src/deck/cards.ts';
import { frontOf, nextOf, stepped } from '../src/desk/judge/front.ts';
import { judgedOf } from '../src/desk/judge/judged.ts';
import { judgeKeysTold } from '../src/desk/judge/keys.ts';
import { lineOf, questionOf } from '../src/desk/judge/queue.ts';
import { saidBefore } from '../src/desk/judge/said.ts';
import { shownOf, shownOfCard } from '../src/desk/judge/shown.ts';
import { judgedTiles, optionTiles, waitingTiles } from '../src/desk/judge/tiles.ts';
import { indexOf } from '../src/film-index.ts';

const media = (path: string, more: Partial<Media> = {}): Media => ({ path, kind: path.endsWith('.png') ? 'image' : 'video', size: 1, mtime: 1, ...more });
const film = (key: string, file = `${key}.mp4`, scene = 'The quay'): Card => ({ key, type: 'film', thing: 'quay', title: 'The quay', media: media(file), place: '', file, scene, verdictTitle: '', note: '' } as Card);
const choice: Choice = { thing: 'lamp', ts: 5, options: [{ n: 1, note: 'Low. It hangs on the wall.', media: media('one.png') }, { n: 2, note: '', media: media('two.png') }] };
const index = indexOf({ entries: [], choices: [choice], sections: [{ id: 'a', name: 'A', scenes: [{ id: 'harbour', name: 'The harbour', seconds: 60, domain: 'sea', knows: '', shelf: [],
  shots: [{ id: 'quay', name: 'The quay', seconds: 9, state: 'test', line: '', media: [media('quay.mp4')], pieces: [{ name: 'The fog', media: [media('fog.mp4')] }], pages: [] }, { id: 'lamp', name: 'The lamp', seconds: 9, state: 'test', line: '', media: [], pages: [] }] }] }] } as unknown as State);
const cards = choiceOf(choice, index) as Extract<Card, { type: 'choice' }>;

describe('what stands in front', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((key) => film(key));
  it('is the first that waits, and with none the one judged last', () => {
    expect(frontOf([a, b], {})).toEqual({ card: a });
    expect(frontOf([], {}, {}, 'old.mp4')).toEqual({ file: 'old.mp4' });
    expect(frontOf([], {})).toEqual({ file: undefined });
  });
  it('is what the address names: a card, a file that waits, a file judged before, a choice that was answered', () => {
    expect(frontOf([a, b], { card: 'b' }, { card: 'a' })).toEqual({ card: b });
    expect(frontOf([a, b], { file: 'b.mp4' })).toEqual({ card: b });
    expect(frontOf([a, b], { file: 'old.mp4' })).toEqual({ file: 'old.mp4' });
    expect(frontOf([a], { choice: cards })).toEqual({ card: cards });
  });
  it('stays when something new arrives before it, and when its answer came from elsewhere', () => {
    expect(frontOf([c, a, b], {}, { card: 'b', file: 'b.mp4' })).toEqual({ card: b });
    expect(frontOf([c, a], {}, { card: 'b', file: 'b.mp4' })).toEqual({ file: 'b.mp4' });
    expect(frontOf([c], {}, { file: 'old.mp4' })).toEqual({ file: 'old.mp4' });
  });
  it('gives way to the next in the row, after the last to the first', () => {
    expect(['a', 'b', 'c', 'gone'].map((key) => nextOf([a, b, c], key))).toEqual(['b', 'c', 'a', 'a']);
    expect(nextOf([a], 'a')).toBeUndefined();
  });
  it('goes round with J and K', () => {
    expect([stepped([a, b, c], 'c', 1), stepped([a, b, c], 'a', -1), stepped([a, b, c], undefined, 1), stepped([], 'a', 1)]).toEqual(['a', 'c', 'a', undefined]);
  });
});

describe('what was judged', () => {
  const minute = new Date(2026, 11, 27, 2, 39).getTime();
  const entry = (more: Partial<Entry>): Entry => ({ id: 'e', kind: 'patron', who: 'patron', ts: minute, when: '', body: '', links: [], ...more });
  const grades = (entries: Entry[], given = [{ file: 'a.mp4', thing: 'a', ts: minute + 40_000, grade: 'loved' as const }]) => judgedOf(entries, given).map((r) => [r.file, r.grade]);
  it('is one row for each file, its newest mark, of any day, the newest first', () => {
    expect(grades([entry({ grade: 'mixed', file: 'a.mp4' }), entry({ ts: minute - 86_400_000, grade: 'liked', file: 'b.mp4' }), entry({ ts: minute + 60_000, grade: 'refused', file: 'a.mp4' })], []))
      .toEqual([['a.mp4', 'refused'], ['b.mp4', 'liked']]);
  });
  it('has the mark that was just given, before the film\'s words say it, and once', () => {
    expect(grades([])).toEqual([['a.mp4', 'loved']]);
    expect(grades([entry({ grade: 'mixed', file: 'a.mp4' })])).toEqual([['a.mp4', 'loved']]);
    expect(grades([entry({ ts: minute + 120_000, grade: 'refused', file: 'a.mp4' })])).toEqual([['a.mp4', 'refused']]);
  });
});

describe('what is shown of it', () => {
  const idea = { key: 'idea:lamp', type: 'idea', thing: 'lamp', title: 'The lamp', text: 'It goes out.' } as Extract<Card, { type: 'idea' }>;
  const question = { key: 'question:q', type: 'question', thing: 'film', title: 'Day or night?', id: 'q', answers: [{ text: 'Day' }, { text: 'Night' }], ours: 1 } as Extract<Card, { type: 'question' }>;
  it('a film has its scene, its shot with this very version, and what the crew wrote', () => {
    expect(shownOf({ media: media('quay.mp4'), file: 'quay.mp4', thing: 'quay', name: 'The quay', note: 'Slower now.', card: '', place: '', verdictTitle: '' }, index))
      .toMatchObject({ name: 'The quay', to: expect.stringMatching(/\?v=quay\.mp4$/), scene: { name: 'The harbour' }, note: 'Slower now.', screen: { media: { path: 'quay.mp4' } } });
  });
  it('a choice has the option in front, called by its number', () => {
    expect(shownOfCard(cards, index, cards.options[0])).toMatchObject({ screen: { title: 'Option 1: Low', media: { path: 'one.png' } }, note: 'Option 1: Low. It hangs on the wall.' });
    expect(shownOfCard(cards, index, cards.options[1])).toMatchObject({ screen: { title: 'Option 2' }, note: 'Option 2' });
  });
  it('an idea and a question without a picture are their words, and with one they stand beside it', () => {
    expect(shownOfCard(idea, index)).toMatchObject({ words: 'It goes out.', name: 'The lamp' });
    expect(shownOfCard({ ...idea, media: media('i.png') }, index)).toMatchObject({ note: 'It goes out.', screen: { media: { path: 'i.png' } } });
    expect(shownOfCard(question, index)).toMatchObject({ words: 'Day or night?', name: 'The whole film' });
    expect([questionOf(question), questionOf({ ...question, media: media('q.png') })]).toEqual(['Which one?', 'Day or night?']);
  });
});

describe('the shelf', () => {
  it('says under a card only what is not asked of every one', () => {
    const row = [film('a'), cards];
    expect(row.map((c) => lineOf(c, row))).toEqual([undefined, 'Pick among 2']);
    expect(waitingTiles(row).map((t) => [t.id, t.media?.path])).toEqual([['a', 'a.mp4'], [cards.key, 'one.png']]);
  });
  it('numbers the options and shows the mark that is pressed', () => {
    expect(optionTiles(cards.options, ['loved', undefined]).map((t) => [t.badge, t.name, t.wears])).toEqual([['1', 'Low', 'loved'], ['2', 'Option 2', null]]);
  });
  it('calls it by the subject it tries, also where the mark was given to its scene', () =>
    expect(judgedTiles([{ file: 'fog.mp4', thing: 'harbour', ts: 1, grade: 'liked' }], index)[0]!.name).toBe('The fog'));
  it('calls what was judged by its shot', () => expect(judgedTiles([{ file: 'quay.mp4', thing: 'quay', ts: 1, grade: 'liked' }], index)).toMatchObject([{ name: 'The quay', wears: 'liked' }]));
});

describe('what the owner said before', () => {
  const entry = (id: string, more: Partial<Entry>): Entry => ({ id, kind: 'patron', who: 'patron', ts: 1, when: '2026-12-26 10:00', body: id, links: ['quay'], ...more });
  it('leaves out talk of the crew alone', () => {
    const posts = threadsOf([entry('mine', {}), entry('theirs', { kind: 'shown', who: 'keeper', ts: 2, file: 'x.mp4' })], []);
    expect(saidBefore(posts, 'quay').flatMap((t) => t.links)).toEqual(['quay']);
    expect(saidBefore(posts, 'film')).toEqual([]);
  });
});

describe('the keys', () => {
  it('tell of nothing that changes something, where nothing may be changed', () => {
    expect(judgeKeysTold(true).flat()).not.toContain('Enter');
    expect(judgeKeysTold(false).flat()).toContain('Enter');
  });
});
