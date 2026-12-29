/**
 * Where everything lies on the line: seconds as pixels. Scenes stand a little apart. A scene without a clip and a clip
 * without a film have a width and take no time. Pure.
 */
import type { CutScene } from '../../shared/cut.ts';
import type { FilmTime, Laid } from '../../shared/film-time.ts';

export const GAP = 10;
/** the width of a scene without a clip */
export const HOLLOW = 150;
/** the width of a clip whose film is gone, or whose length is not known yet */
export const GONE = 74;
/** no clip is thinner */
export const LEAST = 6;
/** pixels a second, at the most */
export const MOST = 40;
const FEWEST = .05;
/** where the film has no time yet */
const USUAL = 4;

/** `scene`: the place of its scene in the film. */
export interface Box { laid: Laid; scene: number; x: number; width: number }
export interface Head { scene: CutScene; x: number; width: number; start: number; seconds: number; clips: number; /** of its first film: it gives the scene its colour */ first?: Laid }
export interface Layout { clips: Box[]; scenes: Head[]; seconds: number; width: number }

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

export function layOut(film: FilmTime, scale: number): Layout {
  let x = 0;
  const clips: Box[] = [];
  const scenes = film.scenes.map((s, n): Head => {
    if (n) x += GAP;
    const from = x;
    for (const laid of s.clips) {
      const width = laid.seconds ? Math.max(LEAST, laid.seconds * scale) : GONE;
      clips.push({ laid, scene: n, x, width });
      x += width;
    }
    if (!s.clips.length) x += HOLLOW;
    return { scene: s.scene, x: from, width: x - from, start: s.start, seconds: s.seconds, clips: s.clips.length, first: s.clips.find((c) => c.film) };
  });
  return { clips, scenes, seconds: film.seconds, width: x };
}

/** Pixels a second at which the whole film is as wide as `width`. What can't shrink has its room first. */
export function fitScale(film: FilmTime, width: number): number {
  const clips = film.scenes.flatMap((s) => s.clips);
  const fixed = film.scenes.reduce((n, s, i) => n + (i ? GAP : 0) + (s.clips.length ? 0 : HOLLOW), 0) + clips.filter((c) => !c.seconds).length * GONE;
  let long = clips.filter((c) => c.seconds);
  if (!long.length) return USUAL;
  let room = width - fixed;
  for (;;) {
    const scale = room / long.reduce((n, c) => n + c.seconds, 0);
    const thin = long.filter((c) => c.seconds * scale < LEAST);
    if (!thin.length || thin.length === long.length || scale <= 0) return Math.max(FEWEST, scale);
    room -= thin.length * LEAST;
    long = long.filter((c) => !thin.includes(c));
  }
}

const timed = (l: Layout) => l.clips.filter((b) => b.laid.seconds > 0);
/** The clip that is seen at a time; after the end the last one. */
export function boxAt(l: Layout, time: number): Box | undefined {
  const all = timed(l);
  return all.find((b) => time < b.laid.start + b.laid.seconds - 1e-6) ?? all[all.length - 1];
}
export function xOf(l: Layout, time: number): number {
  const b = boxAt(l, time);
  return b ? b.x + clamp((time - b.laid.start) / b.laid.seconds, 0, 1) * b.width : 0;
}
export function timeAt(l: Layout, x: number): number {
  const b = l.clips.find((c) => x < c.x + c.width) ?? l.clips[l.clips.length - 1];
  return b ? b.laid.start + clamp((x - b.x) / b.width, 0, 1) * b.laid.seconds : 0;
}
/** The second of the clip's own film that is seen at a time. */
export const secondOf = ({ laid }: Box, time: number): number => laid.from + clamp(time - laid.start, 0, Math.max(0, laid.seconds - .04));
/** Where a clip begins, and where the film ends: the places one steps to. */
export const cuts = (l: Layout): number[] => [0, ...timed(l).map((b) => b.laid.start + b.laid.seconds)];

/** The place a hand at x means for a clip: a scene, and the clip it goes before; without one it goes last. */
export function placeAt(l: Layout, x: number): { scene: string; before?: string } | undefined {
  const found = l.scenes.findIndex((s) => x < s.x + s.width + GAP / 2);
  const n = found < 0 ? l.scenes.length - 1 : found;
  if (n < 0) return undefined;
  const before = l.clips.find((b) => b.scene === n && b.x + b.width / 2 >= x);
  return { scene: l.scenes[n].scene.id, ...(before ? { before: before.laid.clip.id } : {}) };
}
/** The scene that a scene in the hand at x goes before; none is the end. */
export const sceneAfter = (l: Layout, x: number): string | undefined => l.scenes.find((s) => s.x + s.width / 2 >= x)?.scene.id;
