/** What lies on a shot's page: its versions with their numbers, and the working material by subject. */
import { describe, expect, it } from 'vitest';
import { shotVersions } from '../shared/takes.ts';
import type { Media, Shot } from '../shared/types.ts';
import { beside, firstOf, nameOf, shelfOf } from '../src/shot/page/shelf.ts';
import { shownOf } from '../src/room/lying.ts';

const media = (path: string, mtime: number, more: Partial<Media> = {}): Media =>
  ({ path, mtime, size: 1, kind: path.endsWith('.mp4') ? 'video' : path.endsWith('.wav') ? 'audio' : 'image', ...more });
const shotOf = (list: Media[], more: Partial<Shot> = {}): Shot => ({ id: 'boat', name: 'The boat', seconds: 0, state: 'test', line: '', pages: [], media: list, ...more });

const first = media('out/tilt-1.mp4', 1, { shownAt: 90 });
const second = media('out/tilt-2.mp4', 2, { shownAt: 20 });
const third = media('out/tilt-3.mp4', 3, { shownAt: 30, grade: 'refused' });
const own = media('out/rope.mp4', 4);

describe('the versions of a shot', () => {
  const told = (shot: Shot, stands = {}) => shotVersions(shot, stands).map((v) => `${v.media.path.slice(4)} ${v.n}${v.current ? ' current' : ''}`);
  it('have the numbers of the order they were made in, whenever they were shown, and stand newest first', () =>
    expect(told(shotOf([first, second, third]))).toEqual(['tilt-3.mp4 3', 'tilt-2.mp4 2', 'tilt-1.mp4 1 current']));
  it('have the chosen one as the current one', () => expect(told(shotOf([first, second]), { boat: second.path })).toEqual(['tilt-2.mp4 2 current', 'tilt-1.mp4 1']));
  it('have the current one among them though it was never shown', () => expect(told(shotOf([first, own], { best: own }))).toEqual(['rope.mp4 2 current', 'tilt-1.mp4 1']));
  it('are none where no film was shown and none is current', () => expect(told(shotOf([own]))).toEqual([]));
});

describe('the shelf', () => {
  const fog = [media('fog/a.mp4', 5), media('fog/b.mp4', 7), media('fog/low_fog.jpg', 6)];
  const shelf = shelfOf(shotOf([first, own, media('out/test-b.mp4', 9), media('out/boat-study.png', 8), media('out/creak.wav', 2), ...fog], { pieces: [{ name: 'The fog', media: fog }, { name: 'Empty', media: [] }] }), {});
  it('has the working material by subject, newest first, each thing once, and no subject with nothing in it', () =>
    expect(shelf.work.map((s) => [s.name, ...s.things.map((t) => t.name)])).toEqual([
      ['The fog', 'Test 2', 'Low fog', 'Test 1'], ['Tests', 'Test 2', 'Test 1'], ['Stills', 'Boat study'], ['Sounds', 'Creak']]));
  it('says of a test alone what it tries', () => expect(shelf.all.map((t) => t.title)).toEqual(['Version 1', 'The fog, test 2', 'Low fog', 'The fog, test 1', 'Test 2', 'Test 1', 'Boat study', 'Creak']));
  it('opens at the current version, else at the first thing one can see', () => {
    expect(firstOf(shelf)?.media).toBe(first);
    expect(firstOf(shelfOf(shotOf([media('a.wav', 1), media('b.png', 2)]), {}))?.name).toBe('B');
    expect(firstOf(shelfOf(shotOf([]), {}))).toBeUndefined();
  });
  it('is walked thing by thing, past the sounds, and ends where it ends', () => {
    expect(beside(shelf, first.path, 1)?.title).toBe('The fog, test 2');
    expect(beside(shelf, first.path, -1)).toBeUndefined();
    expect(beside(shelf, 'out/boat-study.png', 1)).toBeUndefined();
  });
  it('reads the name of a file', () => expect(nameOf('a/b/boat-shed__2.final.jpg')).toBe('Boat shed 2.final'));
  it('shows two rows of a subject, and never hides a single one', () => expect([4, 10, 11, 12, 160].map((n) => shownOf(n, 5))).toEqual([4, 10, 11, 10, 10]));
});
