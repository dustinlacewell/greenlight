import { describe, expect, it } from 'vitest';
import type { Choice, Entry, State } from '../shared/types.ts';
import { indexOf } from '../src/film-index.ts';
import type { Card } from '../src/deck/cards.ts';
import { cardWith, factsOf, nameOfFile, spokenOf, versionsOf } from '../src/things/file-facts.ts';
import { entryWith } from '../src/things/said-facts.ts';
import { fileThing, pageOf, talkThing, thingIn, withThing } from '../src/things/thing.ts';

describe('an opened thing in the address', () => {
  const clip = fileThing('studio/output/film/a b&c=1#x.mp4', { at: 12.54 });
  it('comes back as it went in, with its second', () => {
    expect(clip.kind).toBe('clip');
    expect(thingIn(withThing('/', clip))).toEqual({ ...clip, at: 12.5 });
    expect(thingIn(withThing('/shot/door?v=x.png', fileThing('a.png')))).toEqual({ kind: 'picture', of: 'a.png' });
  });
  it('leaves the page it is opened over as it was', () => {
    for (const page of ['/', '/shot/door', '/?at=choice%3Adoor%3A1', '/words?to=door&x=1']) expect(pageOf(withThing(page, clip))).toBe(page);
  });
  it('takes the place of the one before it', () => {
    expect(withThing(withThing('/', clip), fileThing('b.wav'))).toBe('/?open=sound:b.wav');
  });
  it('a talk is opened at its hour, a remark by its id', () => {
    expect(thingIn(withThing('/crew', talkThing('studio/record/12-26/a.md', '14:05')))).toEqual({ kind: 'talk', of: 'studio/record/12-26/a.md', at: 845 });
    const id = 'verdict:market:66:From nets: into the & rest?';
    expect(thingIn(withThing('/', { kind: 'verdict', of: id }))).toEqual({ kind: 'verdict', of: id });
  });
  it('keeps the name its page knows, and a page without it is as it was', () => {
    const named = fileThing('a.mp4', { name: 'The grip & the turn?' });
    expect(thingIn(withThing('/thrown?x=1', named))).toEqual(named);
    expect(pageOf(withThing('/thrown?x=1', named))).toBe('/thrown?x=1');
    expect(withThing(withThing('/', named), fileThing('b.wav'))).toBe('/?open=sound:b.wav');
  });
  it('a page alone, and words that name nothing, open nothing', () => {
    for (const url of ['/', '/?at=x', '/?open=', '/?open=house:x', '/?open=clip:']) expect(thingIn(url)).toBeUndefined();
  });
});

const shown = (file: string, ts: number, body = ''): Entry => ({ id: file, kind: 'shown', who: 'director', ts, when: '', body, file, links: ['door'] });
const mine = (id: string, ts: number, more: Partial<Entry> = {}): Entry =>
  ({ id, kind: 'patron', who: 'patron', ts, when: '2026-12-26 18:00', body: id, links: ['door'], ...more });
const entries = [
  shown('old.mp4', 1, 'The door at night. Look at the left side.'), shown('one.mp4', 5, 'Option 1: Low. Bands of doors.'), shown('two.mp4', 5, 'Option 2'),
  mine('good', 2, { file: 'old.mp4', grade: 'liked' }), mine('None of the 2: too flat', 6),
  mine('it is too dark', 3), mine('of a day', 3, { when: '2026-12-26' }), mine('1 liked: the folds', 7, { file: 'one.mp4', note: { done: false } as Entry['note'] }),
];
const film = { entries, choices: [{ thing: 'door', ts: 5, options: [{ n: 1, note: '', media: { path: 'one.mp4' } }, { n: 2, note: '', media: { path: 'two.mp4' } }] }],
  waiting: [], asks: [], references: [{ page: 'r.md', thing: 'door', line: 'Rust like this', picture: 'rust.png', ts: 1, mtime: 9 }], sections: [{ id: 's', name: 'Stone', scenes: [{ id: 'opening', name: 'The opening', shelf: [], shots: [
    { id: 'door', name: 'The door', media: [{ path: 'old.mp4', kind: 'video', mtime: 1, size: 1 }] }] }] }] } as unknown as State;
const index = indexOf(film);

describe('the layer of the crew above the scenes', () => {
  it('is named nowhere: it is the film', () => expect([index.nameOf('s'), index.href('s'), index.nameOf('opening')]).toEqual(['the film', '/film', 'The opening']));
  it('keeps the words that were said of it', () => expect(index.within('s')).toEqual(new Set(['s', 'opening', 'door'])));
});

describe('what the film says of a file', () => {
  it('is called by the words it was shown with, else by its place', () => {
    expect(nameOfFile('old.mp4', index)).toBe('The door at night');
    expect(nameOfFile('one.mp4', index)).toBe('Option 1: Low');
    expect(nameOfFile('two.mp4', index)).toBe('Option 2');
    expect(nameOfFile('never-shown.mp4', index)).toBe('A film');
    expect(factsOf('never-shown.mp4', film, index, 'The grip').name).toBe('The grip');
  });
  it('words are about the file they name, or about what was last shown before them, a choice as a whole', () => {
    const about = (id: string) => spokenOf(entries.find((e) => e.id === id)!, index, film.choices as Choice[]);
    expect(about('good')).toEqual(['old.mp4']);
    expect(about('None of the 2: too flat')).toEqual(['one.mp4', 'two.mp4']);
    expect(about('it is too dark')).toEqual(['old.mp4']);
    expect(about('of a day')).toEqual([]);
    expect(about('1 liked: the folds')).toEqual(['one.mp4', 'two.mp4']);
  });
  it('the other versions, newest first, without the one in front', () => {
    expect(versionsOf('door', index, ['one.mp4']).map((m) => m.path)).toEqual(['two.mp4', 'old.mp4']);
  });
  it('all of it together', () => {
    const facts = factsOf('old.mp4', film, index);
    expect([facts.thing, facts.media.grade, facts.said.map((e) => e.id), facts.versions.map((m) => m.path)])
      .toEqual(['door', 'liked', ['it is too dark', 'good'], ['one.mp4', 'two.mp4']]);
  });
  it('a picture they brought is called by their words and belongs to what they brought it for', () => {
    expect(factsOf('rust.png', film, index)).toMatchObject({ name: 'Rust like this', thing: 'door', versions: [], media: { mtime: 9 } });
  });
  it('waits on its own card, or on that of its choice', () => {
    const cards = [{ key: 'c', type: 'choice', options: [{ media: { path: 'one.mp4' } }] }, { key: 'f', type: 'film', file: 'old.mp4' }] as unknown as Card[];
    expect(['one.mp4', 'old.mp4', 'two.mp4'].map((f) => cardWith(f, cards)?.key)).toEqual(['c', 'f', undefined]);
  });
});

describe('a remark by its id', () => {
  const at = (id: string) => ({ id }) as Entry;
  it('is found again when the pages before it have grown', () => {
    const now = [at('verdict:market:67:From nets'), at('verdict:garden:66:From nets'), at('note:2026-12-26 23:32:5')];
    expect(entryWith('verdict:market:66:From nets', now)?.id).toBe('verdict:market:67:From nets');
    expect(entryWith('note:2026-12-26 23:32:5', now)?.id).toBe('note:2026-12-26 23:32:5');
    expect(entryWith('note:2026-12-26 23:32:6', now)).toBeUndefined();
  });
});
