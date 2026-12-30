/** What a shot opens on, and is known by on every tile: the newest version they were shown that they did not refuse. */
import { describe, expect, it } from 'vitest';
import type { Choice, Media, Scene, Shot } from '../shared/types.ts';
import type { Grade } from '../../core/formats/verdicts.ts';
import { frontOf, opensOn, sceneFront } from '../src/film/front.ts';

const of = (path: string, shownAt?: number, grade?: Grade): Media =>
  ({ path, kind: /mp4$/.test(path) ? 'video' : /wav$/.test(path) ? 'audio' : 'image', mtime: shownAt ?? 9e12, size: 1, shownAt, grade });
const shot = (id: string, media: Media[], more: Partial<Shot> = {}): Shot =>
  ({ id, name: id, seconds: 30, state: 'test', line: '', media, pages: [], best: media[0], ...more });
const scene = (...shots: Shot[]): Scene => ({ id: 's', name: 'S', seconds: 180, domain: '', knows: '', shots, shelf: [] });
const refusedWhole = (thing: string, ...files: string[]) =>
  ({ thing, refused: true, options: files.map((f) => ({ media: of(f) })) }) as unknown as Choice;

const dune = shot('law-of-the-dune', [
  of('3.mp4', 1798334100000), of('2.mp4', 1798334100000), of('1.mp4', 1798334100000),
  of('the-oar/3.mp4', 1798343700000), of('the-oar/2.mp4', 1798343700000), of('composed/1.mp4', 1798351200000, 'refused'),
  of('timber-near-to-far.png', 1798354860000, 'liked'), of('keepers-wall-timber.mp4', 1798358160000, 'loved'),
  of('timber-before-after.png', 1798359000000, 'liked'), of('timber-turned-to-the-gloss.png', 1798359540000, 'loved'),
  of('trial.mp4'),
], { best: of('trial.mp4') });
const horns = shot('horns', [of('mast-climb-1.mp4', 1798287480000, 'mixed'), of('compare.png', 1798292700000, 'loved')]);
const SAME = Date.parse('2026-12-26T19:15');
const door = shot('quay-gate', [of('films/notch.mp4', SAME), of('films/twice.mp4', SAME), of('films/edge.mp4', SAME, 'loved'),
  of('sails-into-fog.mp4', SAME - 1, 'liked')]);

describe('what a shot opens on', () => {
  it('is the newest they were shown, however old an unjudged film is', () => {
    expect(opensOn(dune)?.path).toBe('timber-turned-to-the-gloss.png');
    expect(opensOn(horns)?.path).toBe('compare.png');
  });
  it('is the better judged one of those shown at one time', () => expect(opensOn(door)?.path).toBe('films/edge.mp4'));
  it('is one they loved later, out of a choice they had refused whole', () =>
    expect(frontOf({ choices: [refusedWhole('quay-gate', 'films/notch.mp4', 'films/twice.mp4', 'films/edge.mp4')] }, door)?.path).toBe('films/edge.mp4'));
  it('is a new film without a verdict before an older one they loved', () =>
    expect(opensOn(shot('a', [of('old.mp4', 1, 'loved'), of('new.mp4', 2)]))?.path).toBe('new.mp4'));
  it('is never a refused one while another was shown', () =>
    expect(opensOn(shot('a', [of('yes.mp4', 1, 'mixed'), of('no.mp4', 2, 'refused')]))?.path).toBe('yes.mp4'));
  it('takes the options of a choice they refused whole for refused', () => {
    const a = shot('a', [of('yes.mp4', 1, 'liked'), of('one.mp4', 2), of('two.mp4', 2)]);
    expect(frontOf({ choices: [refusedWhole('a', 'one.mp4', 'two.mp4')] }, a)?.path).toBe('yes.mp4');
    expect(frontOf({ choices: [refusedWhole('b', 'one.mp4', 'two.mp4')] }, a)?.path).toBe('one.mp4');
  });
  it('is the newest shown when all were refused', () =>
    expect(opensOn(shot('a', [of('1.mp4', 1, 'refused'), of('2.mp4', 2, 'refused'), of('trial.mp4')]))?.path).toBe('2.mp4'));
  it('is no sound alone', () => expect(opensOn(shot('a', [of('a.png', 1), of('hum.wav', 2)]))?.path).toBe('a.png'));
  it('falls back to a liked film, the pick, then the best, where nothing was shown', () => {
    const media = [of('best.png'), of('pick.png'), of('liked.mp4', undefined, 'liked')];
    expect(opensOn(shot('a', media, { pick: 'pick.png' }))?.path).toBe('liked.mp4');
    expect(opensOn(shot('a', media.slice(0, 2), { pick: 'pick.png' }))?.path).toBe('pick.png');
    expect(opensOn(shot('a', media.slice(0, 2)))?.path).toBe('best.png');
    expect(opensOn(shot('a', []))).toBeUndefined();
  });
});

describe('what a scene is known by', () => {
  const none = { choices: [] };
  it('is the newest front among its shots', () =>
    expect(sceneFront(none, scene(horns, dune, door))?.path).toBe('timber-turned-to-the-gloss.png'));
  it('is one they were shown before one they were not', () =>
    expect(sceneFront(none, scene(shot('a', [of('trial.png')]), shot('b', [of('seen.png', 1)])))?.path).toBe('seen.png'));
  it('passes over a shot that was refused or dropped, while there is another', () => {
    const no = shot('no', [of('no.mp4', 9, 'refused')]);
    const gone = shot('gone', [of('gone.mp4', 10)], { state: 'dropped' });
    expect(sceneFront(none, scene(no, gone, shot('b', [of('b.png', 1)])))?.path).toBe('b.png');
    expect(sceneFront(none, scene(no))?.path).toBe('no.mp4');
  });
});
