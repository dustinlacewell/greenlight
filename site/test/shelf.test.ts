/** The shelf of what they love (hearts.md): the order, the menu, and the file that has changed or is gone. */
import { describe, expect, it } from 'vitest';
import type { Entry, Heart, Scene, Shot, State } from '../shared/types.ts';
import { indexOf } from '../src/film-index.ts';
import { onShelf, pieceOf, sceneOfFile, shelved } from '../src/heart/shelf.ts';

const DOOR = 'studio/output/opening/quay-gate/films/door.mp4';
const shot = (id: string, name: string, ...files: string[]): Shot =>
  ({ id, name, seconds: 1, state: 'test', line: '', pages: [], media: files.map((path) => ({ path, kind: 'video', mtime: 7, size: 1 })) });
const scene = (id: string, name: string, domain: string, ...shots: Shot[]): Scene => ({ id, name, seconds: 1, domain, knows: '', shots, shelf: [] });
const shown = { id: 'e', kind: 'shown', who: '', ts: 1, when: '2026-12-26 10:00', body: 'ROPE at full size. Sharp.', links: ['rope'], file: 'studio/output/film/t.mp4' } as Entry;
const film = {
  sections: [{ id: 'one', name: 'One', scenes: [scene('opening', 'The opening', 'opening', shot('quay-gate', 'The quay gate', DOOR)), scene('market', 'Market', 'market'),
    scene('horns', 'The masts', 'music', shot('rope', 'ROPE')), scene('pier', 'The pier', 'music')] }],
  entries: [shown], references: [], choices: [],
} as unknown as State;
const index = indexOf(film);
const heart = (file: string, more: Partial<Heart> = {}): Heart => ({ file, at: '2026-12-27 04:14', copy: `c/${file.length}.x`, same: true, ...more });
const piece = (h: Heart) => pieceOf(h, film, index);

describe('what stands on the shelf', () => {
  const [a, b, c] = ['a.png', 'bb.png', 'ccc.png'].map((f) => heart(f));
  it('stands in the order of the server, and a new one comes on top', () => expect(onShelf([b, c], [a, b, c])).toEqual([a, b, c]));
  it('stays in its place when its heart is taken back, and when it is given again', () => {
    expect(onShelf([a, b, c], [a, c])).toEqual([a, b, c]);
    expect(onShelf([a, b, c], [{ ...b, at: 'later' }, a, c])).toEqual([a, b, c]);
  });
  it('stays in its place too when the heart given again has a copy and the old one had none', () =>
    expect(onShelf([heart('a.png', { copy: undefined }), b], [heart('a.png', { at: 'later' }), b])).toEqual([a, b]));
  it('shows the copy once the file has changed under it', () => expect(onShelf([a, b], [a, { ...b, same: false }])[1].same).toBe(false));
  it('one file loved twice, as it was and as it is, is two pieces', () => {
    const twice = [heart('a.png', { copy: 'c/new.png' }), heart('a.png', { copy: 'c/old.png', same: false })];
    expect(onShelf([], twice)).toEqual(twice);
    expect(onShelf(twice, twice)).toEqual(twice);
  });
});

describe('a piece', () => {
  it('is the file while it looks the same, with the scene said once', () =>
    expect(piece(heart(DOOR))).toMatchObject({ shown: DOOR, mtime: 7, kind: 'video', name: 'The quay gate', place: 'The opening' }));
  it('is its copy once the file has changed or gone, under the name it had', () =>
    expect(piece(heart(DOOR, { same: false, copy: 'c/1.mp4' }))).toMatchObject({ shown: 'c/1.mp4', mtime: 0, name: 'The quay gate' }));
  it('shows nothing where there is no copy either, and still says what it was', () =>
    expect(piece(heart(DOOR, { same: false, copy: undefined }))).toMatchObject({ shown: undefined, kind: 'video', name: 'The quay gate' }));
  it('has the name it was shown with, and no place where it is of no scene', () => {
    expect(piece(heart(shown.file!))).toMatchObject({ name: 'ROPE at full size', place: 'The masts' });
    expect(piece(heart('x/y.wav'))).toMatchObject({ kind: 'audio', place: undefined, scene: undefined });
  });
  it('nobody named goes by its file, and not by the folder it shares with others', () =>
    expect(piece(heart('studio/output/opening/looks/look-4-the-quay-at-dusk.png'))).toMatchObject({ name: 'The quay at dusk', place: 'The opening' }));
  it('they judged has the name of its verdict', () => {
    const said = { id: 'verdict:market:115:Buoy close-up', kind: 'patron', who: '', ts: new Date(2026, 11, 25).getTime(), when: '2026-12-25', title: 'Buoy close-up', body: 'LIKE A REAL TIDE',
      grade: 'loved', links: ['market'], file: 'studio/output/film/market-shed-near-1.png' } as Entry;
    const judged = { ...film, entries: [said] } as State;
    expect(pieceOf(heart(said.file!), judged, indexOf(judged))).toMatchObject({ name: 'Buoy close-up', place: 'Market' });
  });
  it('that the film knows no more is placed by its folders; a word two scenes share places nothing', () => {
    const of = (file: string) => sceneOfFile(file, film, index)?.id;
    expect(of('studio/output/opening/quay-gate/gone.png')).toBe('opening');
    expect(of('studio/output/market/the-window/gone.png')).toBe('market');
    expect(of('studio/output/shots/music/gone.png')).toBeUndefined();
    expect(of('gone.png')).toBeUndefined();
  });
});

describe('the menu', () => {
  const all = [heart('x.png'), heart('areas/market/a.png'), heart(DOOR)].map(piece);
  const names = (asked?: string) => shelved(all, index, asked).pieces.map((p) => p.scene?.id);
  it('names the scenes in the order of the film', () => expect(shelved(all, index).places.map((p) => p.name)).toEqual(['The opening', 'Market', 'Not of one scene']));
  it('shows one scene, or what is of none, or all', () => {
    expect(names('market')).toEqual(['market']);
    expect(names('other')).toEqual([undefined]);
    expect(names()).toEqual([undefined, 'market', 'opening']);
  });
  it('a scene that has none shows all', () => expect(shelved(all, index, 'pier')).toMatchObject({ on: undefined, pieces: all }));
  it('is not there for one scene, nor for nothing', () => {
    expect(shelved(all.slice(1, 2), index, 'market')).toMatchObject({ places: [], pieces: [all[1]] });
    expect(shelved([], index)).toEqual({ places: [], pieces: [] });
  });
});
