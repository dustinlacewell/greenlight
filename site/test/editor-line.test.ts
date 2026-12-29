/** The Film page's line: where everything lies, what a hand means there, its marks, sound and colour. */
import { describe, expect, it } from 'vitest';
import type { Cut } from '../shared/cut.ts';
import { filmTime } from '../shared/film-time.ts';
import type { Media, Scene, Shot } from '../shared/types.ts';
import { dropped, edgeMoved, nudged, putAt, sameOrder, sceneNudged, without } from '../src/editor/drop.ts';
import { boxAt, cuts, fitScale, GAP, GONE, HOLLOW, layOut, LEAST, placeAt, sceneAfter, secondOf, timeAt, xOf } from '../src/editor/layout.ts';
import { clock } from '../src/screen/clock.ts';
import { ticks } from '../src/editor/ruler.ts';
import { toneOf } from '../src/screen/tone.ts';
import { bars, heightOf } from '../src/screen/wave.ts';

const shot = (id: string, seconds?: number): Shot => {
  const media: Media[] = seconds === undefined ? [] : [{ path: `${id}.mp4`, kind: 'video', mtime: 1, size: 1, seconds }];
  return { id, name: id, seconds: 0, state: 'test', line: '', media, best: media[0], pages: [] };
};
const crew: Scene[] = [{ id: 'x', name: 'X', seconds: 0, domain: 'x', knows: '', shelf: [], shots: [shot('a', 10), shot('b', 20), shot('c', 1), shot('long', 600), shot('none')] }];
/** Each clip is called as its shot. */
const film = (scenes: Record<string, string>): Cut => ({ stands: {}, scenes: Object.entries(scenes).map(([id, clips]) => ({ id, name: id, clips: clips.split(' ').filter(Boolean).map((c) => ({ id: c, shot: c })) })) });
const time = (cut: Cut) => filmTime(cut, crew);
const told = (cut: Cut) => cut.scenes.map((s) => `${s.id}: ${s.clips.map((c) => c.id).join(' ')}`.trim());
const three = film({ one: 'a b', two: '', three: 'c none' });
const line = layOut(time(three), 10);

describe('the places', () => {
  it('scenes stand apart; an empty one, and a clip whose film is gone, have a width and no time', () => {
    expect(line.clips.map((b) => [b.laid.shot.id, b.x, b.width])).toEqual([['a', 0, 100], ['b', 100, 200], ['c', 320 + HOLLOW, 10], ['none', 330 + HOLLOW, GONE]]);
    expect(line.scenes.map((s) => [s.scene.id, s.x, s.width, s.seconds, s.clips])).toEqual([['one', 0, 300, 30, 2], ['two', 300 + GAP, HOLLOW, 0, 0], ['three', 320 + HOLLOW, 10 + GONE, 1, 2]]);
    expect([line.seconds, line.width]).toEqual([31, 330 + HOLLOW + GONE]);
  });
  it('no clip is too thin to see', () => expect(layOut(time(three), 1).clips[2].width).toBe(LEAST));
  it.each([['three scenes', three, 900], ['a second beside ten minutes', film({ one: 'c long' }), 1300], ['one clip', film({ one: 'c' }), 800]])('the whole film is as wide as the line: %s', (_, cut, width) =>
    expect(layOut(time(cut), fitScale(time(cut), width)).width).toBeCloseTo(width, 3));
  it('sixty clips fit too', () => {
    const many: Cut = { stands: {}, scenes: [{ id: 's', name: 's', clips: Array.from({ length: 60 }, (_, i) => ({ id: `${i}`, shot: ['a', 'b', 'c'][i % 3] })) }] };
    expect(layOut(time(many), fitScale(time(many), 1300)).width).toBeCloseTo(1300, 3);
  });
  it('a time and a place name each other', () => {
    for (const t of [0, 4, 10, 25, 30.5]) expect(timeAt(line, xOf(line, t))).toBeCloseTo(t, 6);
    expect([timeAt(line, -50), timeAt(line, 5000), timeAt(line, 340)]).toEqual([0, 31, 30]);
  });
  it('knows the clip, and the second of its film', () => {
    expect([boxAt(line, 10)?.laid.shot.id, boxAt(line, 99)?.laid.shot.id]).toEqual(['b', 'c']);
    expect(secondOf(boxAt(line, 15)!, 15)).toBe(5);
    expect(cuts(line)).toEqual([0, 10, 30, 31]);
  });
  it('a film without a clip has no place for one, and no time', () => {
    const none = layOut(time(film({})), 4);
    expect([boxAt(none, 0), xOf(none, 3), timeAt(none, 30), placeAt(none, 30)]).toEqual([undefined, 0, 0, undefined]);
    expect(fitScale(time(film({ one: '' })), 900)).toBeGreaterThan(0);
  });
});

describe('the hand', () => {
  it('means a scene, and the clip it goes before', () =>
    expect([10, 60, 290, 350, 5000].map((x) => placeAt(line, x))).toEqual([{ scene: 'one', before: 'a' }, { scene: 'one', before: 'b' }, { scene: 'one' }, { scene: 'two' }, { scene: 'three' }]));
  it('puts a clip, a scene and a shot of the library down', () => {
    const at = (held: Parameters<typeof dropped>[1], x: number) => { const l = layOut(time(without(three, held)), 10); const put = dropped(three, held, l, x); return [told(put.cut), put.id]; };
    expect(at({ kind: 'clip', id: 'a' }, 250)).toEqual([['one: b', 'two: a', 'three: c none'], 'a']);
    expect(at({ kind: 'scene', id: 'three' }, 0)).toEqual([['three: c none', 'one: a b', 'two:'], 'three']);
    expect(at({ kind: 'shot', id: 'a' }, 350)).toEqual([['one: a b', 'two: a-2', 'three: c none'], 'a-2']);
  });
  it('a film without a scene gets one with its first shot', () => expect(told(putAt(film({}), 'a').cut)).toEqual(['new-scene: a']));
  it('a scene goes before the one whose middle is behind the hand', () => expect([sceneAfter(line, 0), sceneAfter(line, 200), sceneAfter(line, 900)]).toEqual(['one', 'two', undefined]));
  it('one place earlier or later, over the edge of a scene too', () => {
    expect([told(nudged(three, 'b', -1)), told(nudged(three, 'b', 1)), told(nudged(three, 'c', -1))]).toEqual([['one: b a', 'two:', 'three: c none'], ['one: a', 'two: b', 'three: c none'], ['one: a b', 'two: c', 'three: none']]);
    expect([nudged(three, 'a', -1), nudged(three, 'none', 1), nudged(three, 'x', 1)]).toEqual([three, three, three]);
    expect([told(sceneNudged(three, 'one', 1)), sceneNudged(three, 'one', -1), sceneNudged(three, 'three', 1)]).toEqual([['two:', 'one: a b', 'three: c none'], three, three]);
  });
  it('tells one order from another', () => expect([sameOrder(three, film({ one: 'a b', two: '', three: 'c none' })), sameOrder(three, film({ one: 'a', two: 'b', three: 'c none' }))]).toEqual([true, false]));
  it('pulls an edge no further than the film, and never past the other', () => {
    const was = { from: 2, to: 8, whole: 10 };
    expect([edgeMoved(was, 'from', 1), edgeMoved(was, 'from', -5), edgeMoved(was, 'from', 50), edgeMoved(was, 'to', 50), edgeMoved(was, 'to', -50)])
      .toEqual([{ from: 3, to: 8 }, { to: 8 }, { from: 7.5, to: 8 }, { from: 2 }, { from: 2, to: 2.5 }]);
  });
});

describe('what is drawn on it', () => {
  it('a mark with its time at each round step, never crowded', () => {
    expect(ticks(10, 13).filter((t) => t.large).map((t) => t.time)).toEqual([0, 5, 10]);
    for (const scale of [.3, 1, 7, 40]) { const [, next] = ticks(4000, scale).filter((t) => t.large); expect(next.time * scale).toBeGreaterThanOrEqual(64); }
    expect([clock(0), clock(67.9), clock(600)]).toEqual(['0:00', '1:07', '10:00']);
  });
  it('sound: quiet is low, loud is high, and nothing is nothing', () => {
    expect([heightOf(0), heightOf(100)]).toEqual([0, 1]);
    expect(heightOf(50)).toBeLessThan(.25);
    expect(bars([0, 100, 0, 0], 0, .1, 3)).toEqual([1, 0, 0]);
  });
  it('the colour of the light in a picture; none for a black one', () => {
    expect(toneOf([250, 100, 0, 255, 2, 2, 2, 255])).toBe('rgb(200 80 0)');
    expect(toneOf([0, 0, 0, 255])).toBeUndefined();
  });
});
