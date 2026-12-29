/** Which take stands for a shot, the film laid out in time, the library, and what plays the whole film. */
import { describe, expect, it } from 'vitest';
import type { Cut, CutClip } from '../shared/cut.ts';
import { clipsOf, filmTime, library, momentAt } from '../shared/film-time.ts';
import { lovedFiles, piecesOf, takeOf, takesOf } from '../shared/takes.ts';
import type { Heart, Media, Scene, Shot } from '../shared/types.ts';
import { reelOf, secondsOf } from '../src/film/reel.ts';

const film = (path: string, shownAt?: number, seconds?: number): Media => ({ path, kind: 'video', mtime: 1, size: 1, shownAt, seconds });
const still = (path: string): Media => ({ path, kind: 'image', mtime: 9, size: 1, shownAt: 9 });
const shot = (id: string, media: Media[] = [], more: Partial<Shot> = {}): Shot => ({ id, name: id, seconds: 99, state: 'test', line: '', media, pages: [], ...more });
const scene = (id: string, ...shots: Shot[]): Scene => ({ id, name: id, seconds: 300, domain: id, knows: '', shots, shelf: [] });
/** A clip by its shot alone, or whole. */
const cut = (sections: Record<string, (string | Omit<CutClip, 'id'>)[]>, stands: Cut['stands'] = {}): Cut => ({ stands,
  sections: Object.entries(sections).map(([id, clips]) => ({ id, name: id, clips: clips.map((c, i) => ({ id: `${id}${i}`, ...(typeof c === 'string' ? { shot: c } : c) })) })) });
const heart = (file: string, same = true): Heart => ({ file, at: '', same });

describe('the takes of a shot', () => {
  const a = shot('a', [film('old.mp4', 1), film('trial.mp4'), still('wall.png'), film('new.mp4', 5), film('fog.mp4', 7)], { pieces: [{ name: 'The fog', media: [film('fog.mp4', 7)] }] });
  const stands = (chosen: string, ...hearts: Heart[]) => takeOf(a, chosen ? { a: chosen } : {}, lovedFiles(hearts))?.path;
  it('are its films that were shown, newest first; all else lies in it as pieces', () => {
    expect(takesOf(a).map((m) => m.path)).toEqual(['new.mp4', 'old.mp4']);
    expect(piecesOf(a).map((p) => [p.media.path, p.name])).toEqual([['fog.mp4', 'The fog'], ['trial.mp4', undefined], ['wall.png', undefined]]);
  });
  it('the newest stands; a heart outweighs it; the choice of the owner outweighs both', () => {
    expect(stands('')).toBe('new.mp4');
    expect(stands('', heart('old.mp4'))).toBe('old.mp4');
    expect(stands('new.mp4', heart('old.mp4'))).toBe('new.mp4');
  });
  it('a heart on a piece, or on a film that was changed since, does not count', () => expect(stands('', heart('fog.mp4'), heart('old.mp4', false))).toBe('new.mp4'));
  it('a choice that is gone, or is no take, is passed over', () => expect([stands('gone.mp4'), stands('fog.mp4')]).toEqual(['new.mp4', 'new.mp4']));
  it('nothing stands where nothing was shown', () => expect(takeOf(shot('b', [film('t.mp4')]), {}, new Set())).toBeUndefined());
});

const scenes = [
  scene('harbour', shot('a', [film('a.mp4', 1, 10)], { pieces: [{ name: 'The fog', media: [film('fog.mp4', undefined, 3)] }] }),
    shot('b', [film('b.mp4', 1, 2.5), film('b2.mp4', 2, 4), film('try.mp4', undefined, 7)]), shot('none'), shot('out', [film('x.mp4', 1, 9)], { state: 'dropped' })),
  scene('sea', shot('c', [film('c.mp4', 1, 6)])),
];

describe('the film in time', () => {
  const time = filmTime(cut({ one: ['c', 'none', 'b'], empty: [], two: ['gone', { shot: 'a', from: 2, to: 9 }, 'out', 'b'] }), scenes);
  it('each section and each clip has its start and its length; what is gone is passed over', () => {
    expect(time.sections.map((s) => [s.section.id, s.start, s.seconds])).toEqual([['one', 0, 10], ['empty', 10, 0], ['two', 10, 11]]);
    expect(clipsOf(time).map((c) => [c.shot.id, c.section, c.start, c.seconds])).toEqual([['c', 'one', 0, 6], ['none', 'one', 6, 0], ['b', 'one', 6, 4], ['a', 'two', 10, 7], ['b', 'two', 17, 4]]);
    expect([time.seconds, time.unsure]).toEqual([21, false]);
  });
  const one = (clip: Omit<CutClip, 'id'>, stands?: Cut['stands']) => clipsOf(filmTime(cut({ one: [clip] }, stands), scenes)).map((c) => [c.film?.path, c.from, c.seconds])[0];
  it('a clip follows the take that stands, or is the film it was given: a take, a piece or a test', () => {
    expect(one({ shot: 'b' }, { b: 'b.mp4' })).toEqual(['b.mp4', 0, 2.5]);
    expect(one({ shot: 'b', file: 'b2.mp4' }, { b: 'b.mp4' })).toEqual(['b2.mp4', 0, 4]);
    expect([one({ shot: 'a', file: 'fog.mp4' }), one({ shot: 'b', file: 'try.mp4' })]).toEqual([['fog.mp4', 0, 3], ['try.mp4', 0, 7]]);
    expect(one({ shot: 'b', file: 'gone.mp4' })).toEqual([undefined, 0, 0]);
  });
  it('a trim stops at the end of the film, and one outside it counts for nothing', () => {
    expect([one({ shot: 'b', from: 1 }), one({ shot: 'b', to: 3 }), one({ shot: 'b', from: 1, to: 60 }), one({ shot: 'b', from: 5, to: 6 })])
      .toEqual([['b2.mp4', 1, 3], ['b2.mp4', 0, 3], ['b2.mp4', 1, 3], ['b2.mp4', 0, 4]]);
  });
  it('says so while the length of a film is not read', () => {
    const unread = [scene('s', shot('n', [film('n.mp4', 1)]))];
    expect(filmTime(cut({ one: ['n'] }), unread)).toMatchObject({ seconds: 0, unsure: true });
    expect(filmTime(cut({ one: [{ shot: 'n', from: 1, to: 3 }] }), unread)).toMatchObject({ seconds: 2, unsure: false });
  });
  it('knows the clip and the second of its film at a time', () => {
    const at = (t: number) => { const m = momentAt(time, t); return m && [m.laid.shot.id, m.second]; };
    expect([0, 5.5, 6, 9.5, 10, 16, 17].map(at)).toEqual([['c', 0], ['c', 5.5], ['b', 0], ['b', 3.5], ['a', 2], ['a', 8], ['b', 0]]);
    expect([at(-3), at(21), at(500)]).toEqual([['c', 0], ['b', 4], ['b', 4]]);
    expect(momentAt(filmTime(cut({ one: ['none'] }), scenes), 0)).toBeUndefined();
  });
});

it('the library has every shot there is, in the order of the list, and says how often it is used', () =>
  expect(library(cut({ one: ['b', 'c'], two: ['b', 'gone'] }), scenes).map((l) => [l.shot.id, l.clips])).toEqual([['a', 0], ['b', 2], ['none', 0], ['c', 1]]));

describe('what plays the whole film', () => {
  const reel = (order: Cut, stamp: string) => reelOf({ cut: { ...order, stamp }, hearts: [] }, scenes);
  it('follows the owner\'s order, only what stands in it, and as it was trimmed', () => {
    const made = reel(cut({ one: ['c', 'none'], two: [{ shot: 'b', from: 1, to: 2 }, 'c'] }, { b: 'b.mp4' }), '1');
    expect(made.clips.map((c) => [c.media.path, c.part])).toEqual([['c.mp4', undefined], ['b.mp4', { from: 1, to: 2 }], ['c.mp4', undefined]]);
    expect(secondsOf(made)).toBe(13);
  });
  it('plays the crew\'s order while the owner has made none', () =>
    expect(reel(cut({ harbour: [], sea: [] }), '').clips.map((c) => c.media.path)).toEqual(['a.mp4', 'b2.mp4', 'c.mp4']));
});
