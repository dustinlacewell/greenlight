/** Which version of a shot is current, the film laid out in time, and what plays the whole film. */
import { describe, expect, it } from 'vitest';
import type { Cut, CutClip } from '../shared/cut.ts';
import { clipsOf, filmTime, momentAt } from '../shared/film-time.ts';
import { currentOf, takesOf } from '../shared/takes.ts';
import type { Media, Scene, Shot } from '../shared/types.ts';
import { best } from '../server/model/best.ts';
import { reelOf, secondsOf } from '../src/film/reel.ts';

const film = (path: string, shownAt?: number, seconds?: number): Media => ({ path, kind: 'video', mtime: 1, size: 1, shownAt, seconds });
const still = (path: string): Media => ({ path, kind: 'image', mtime: 9, size: 1, shownAt: 9 });
const shot = (id: string, media: Media[] = [], more: Partial<Shot> = {}): Shot => ({ id, name: id, seconds: 99, state: 'test', line: '', media, best: best(media), pages: [], ...more });
const scene = (id: string, ...shots: Shot[]): Scene => ({ id, name: id, seconds: 300, domain: id, knows: '', shots, shelf: [] });
/** A clip by its shot alone, or whole. */
const cut = (scenes: Record<string, (string | Omit<CutClip, 'id'>)[]>, stands: Cut['stands'] = {}): Cut => ({ stands,
  scenes: Object.entries(scenes).map(([id, clips]) => ({ id, name: id, clips: clips.map((c, i) => ({ id: `${id}${i}`, ...(typeof c === 'string' ? { shot: c } : c) })) })) });

describe('the versions of a shot', () => {
  const media = [film('old.mp4', 1), film('trial.mp4'), film('new.mp4', 5), film('fog.mp4', 7)];
  const pieces = [{ name: 'The fog', media: [film('fog.mp4', 7)] }];
  const a = shot('a', media, { pieces, best: media[2] });
  const now = (of: Shot, chosen?: string) => currentOf(of, chosen ? { a: chosen } : {})?.path;
  it('are its films that were shown, newest first; a part of it is none', () => expect(takesOf(a).map((m) => m.path)).toEqual(['new.mp4', 'old.mp4']));
  it('the best is current until the owner chooses another; a choice that is gone is passed over', () =>
    expect([now(a), now(a, 'old.mp4'), now(a, 'gone.mp4')]).toEqual(['new.mp4', 'old.mp4', 'new.mp4']));
  it('where the best is a picture, the newest film that was shown and not refused', () => {
    const refused = { ...film('refused.mp4', 8), grade: 'refused' as const };
    expect(now(shot('a', [still('wall.png'), refused, ...media], { pieces, best: still('wall.png') }))).toBe('new.mp4');
  });
  it('none where there is only a picture', () => expect(now(shot('a', [still('wall.png')]))).toBeUndefined());
});

const scenes = [
  scene('harbour', shot('a', [film('a.mp4', 1, 10)], { pieces: [{ name: 'The fog', media: [film('fog.mp4', undefined, 3)] }] }),
    shot('b', [film('b.mp4', 1, 2.5), film('b2.mp4', 2, 4), film('sheet.mp4', undefined, 7)]), shot('none'), shot('out', [film('x.mp4', 1, 9)], { state: 'dropped' })),
  scene('sea', shot('c', [film('c.mp4', 1, 6)])),
];

describe('the film in time', () => {
  const time = filmTime(cut({ one: ['c', 'none', 'b'], empty: [], two: ['gone', { shot: 'a', from: 2, to: 9 }, 'out', 'b'] }), scenes);
  it('each scene and each clip has its start and its length; what is gone is passed over', () => {
    expect(time.scenes.map((s) => [s.scene.id, s.start, s.seconds])).toEqual([['one', 0, 10], ['empty', 10, 0], ['two', 10, 11]]);
    expect(clipsOf(time).map((c) => [c.shot.id, c.scene, c.start, c.seconds])).toEqual([['c', 'one', 0, 6], ['none', 'one', 6, 0], ['b', 'one', 6, 4], ['a', 'two', 10, 7], ['b', 'two', 17, 4]]);
    expect([time.seconds, time.unsure]).toEqual([21, false]);
  });
  const one = (clip: Omit<CutClip, 'id'>, stands?: Cut['stands']) => clipsOf(filmTime(cut({ one: [clip] }, stands), scenes)).map((c) => [c.film?.path, c.from, c.seconds])[0];
  it('a clip is the current version of its shot, wherever it lies', () => {
    expect([one({ shot: 'b' }), one({ shot: 'b' }, { b: 'b.mp4' })]).toEqual([['b2.mp4', 0, 4], ['b.mp4', 0, 2.5]]);
    expect(one({ shot: 'b', from: 1, to: 4 }, { b: 'b.mp4' })).toEqual(['b.mp4', 1, 1.5]);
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

describe('what plays the whole film', () => {
  const reel = (order: Cut, stamp: string) => reelOf({ cut: { ...order, stamp } }, scenes);
  it('follows the owner\'s order, only what is filmed in it, and as it was trimmed', () => {
    const made = reel(cut({ one: ['c', 'none'], two: [{ shot: 'b', from: 1, to: 2 }, 'c'] }, { b: 'b.mp4' }), '1');
    expect(made.clips.map((c) => [c.media.path, c.part])).toEqual([['c.mp4', undefined], ['b.mp4', { from: 1, to: 2 }], ['c.mp4', undefined]]);
    expect(secondsOf(made)).toBe(13);
  });
  it('plays the crew\'s order while the owner has made none', () =>
    expect(reel(cut({ harbour: [], sea: [] }), '').clips.map((c) => c.media.path)).toEqual(['a.mp4', 'b2.mp4', 'c.mp4']));
});
