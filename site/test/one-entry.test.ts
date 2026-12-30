/** One entry for the marks of a card and its words, and what a refused shot counts for. */
import { describe, expect, it } from 'vitest';
import type { Entry, Media, Scene, Shot } from '../shared/types.ts';
import type { Grade } from '../../core/formats/verdicts.ts';
import { foldCards } from '../shared/fold.ts';
import { filled } from '../src/film-index.ts';

const film = (path: string, shownAt: number, grade?: Grade): Media => ({ path, kind: 'video', mtime: 1, size: 1, shownAt, grade });
const shot = (id: string, media: Media[]): Shot => ({ id, name: `The ${id}`, seconds: 30, state: 'test', line: '', media, pages: [], best: media[0] });
const scene = (id: string, name: string, ...shots: Shot[]): Scene => ({ id, name, seconds: 180, domain: 'market', knows: '', shots, shelf: [] });
const entry = (e: Partial<Entry> & Pick<Entry, 'id' | 'kind' | 'ts'>): Entry => ({ who: '', when: '2026-12-26 12:00', body: '', links: ['crossing'], ...e });

const cardNote = (body: string, done = false) => entry({ id: 'note', kind: 'patron', ts: 100_000, body, note: { done, answer: done ? 'Both stay.' : undefined } });
const mark = (n: number, grade: Grade) =>
  entry({ id: `v${n}`, kind: 'patron', ts: 100_000, grade, title: `The crossing: option ${n}`, file: `${n}.mp4` });

describe('the marks of one card and its note', () => {
  it('are one entry in their words', () => {
    const out = foldCards([mark(1, 'liked'), mark(3, 'loved'), cardNote('Judged 3 options: 1 liked, 2 not judged, 3 loved: the swarm')]);
    expect(out.map((e) => [e.body, e.file])).toEqual([['1 liked, 3 loved: the swarm', '3.mp4']]);
  });
  it('keep what came of a mark, and leave a verdict with words of its own', () => {
    const own = entry({ id: 'own', kind: 'patron', ts: 100_000, grade: 'liked', title: 'The crossing: option 1', body: 'good light' });
    const out = foldCards([{ ...mark(1, 'mixed'), came: { words: 'Done.', ts: 5 } }, own, cardNote('Judged 1 options: 1 mixed')]);
    expect(out.map((e) => e.id)).toEqual(['own', 'note']);
    expect(out[1].came?.words).toBe('Done.');
  });
  it('a word on all of them stands alone', () => expect(foldCards([cardNote('About the 3 options: too dark')])[0].body).toBe('too dark'));
  it('a verdict of another day is not part of the card', () => {
    const before = { ...mark(1, 'liked'), ts: 100_000 - 86_400_000 };
    expect(foldCards([before, cardNote('Judged 1 options: 1 liked')])).toHaveLength(2);
  });
});

describe('words on a work and the mark they gave it', () => {
  const word = (id: string, ts: number, body: string, answer?: string) =>
    entry({ id, kind: 'patron', ts, body, links: ['wall'], note: { file: 'a.png', done: !!answer, answer }, again: { page: 'notes', when: '', key: 'wall', said: body } });
  const liked = entry({ id: 'v', kind: 'patron', ts: 30, body: 'The light.', grade: 'liked', file: 'a.png', links: ['opening'], came: { words: 'Kept.', ts: 40 } });
  const shown = (ts: number) => entry({ id: `s${ts}`, kind: 'shown', ts, file: 'a.png' });
  it('are one entry, with the answer to the words', () => {
    const out = foldCards([liked, word('w', 20, 'looks good', 'The film is being made.'), shown(10)]);
    expect(out.map((e) => e.id)).toEqual(['v', 's10']);
    expect(out[0]).toMatchObject({ grade: 'liked', body: 'looks good\nThe light.', links: ['wall', 'opening'], came: { words: 'The film is being made.', ts: 40 } });
  });
  it('words after the mark belong to it too, and are the ones to go on with', () =>
    expect(foldCards([word('w', 50, 'and wider'), liked, shown(10)])).toMatchObject([{ ts: 50, body: 'The light.\nand wider', again: { said: 'and wider' }, came: { words: 'Kept.' } }, {}]));
  it('stay two where it was shown again between them, or where the words are on another work', () => {
    expect(foldCards([liked, shown(25), word('w', 20, 'looks good')])).toHaveLength(3);
    expect(foldCards([{ ...liked, file: 'b.png' }, word('w', 20, 'looks good')])).toHaveLength(2);
  });
});

describe('a shot whose films were refused', () => {
  it('counts for nothing at the desk too', () => {
    expect(filled(scene('s', 'S', shot('a', [film('no.mp4', 1, 'refused')]), shot('b', [film('yes.mp4', 1, 'liked')])))).toBe(30);
  });
});
