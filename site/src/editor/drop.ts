/** What the hand makes of the film: a clip, a scene or a shot of the library, put down at a place on the line. Pure; the moves are shared/cut.ts. */
import { addScene, moveClip, moveScene, putClip, removeScene, takeOut, type Cut } from '../../shared/cut.ts';
import { placeAt, sceneAfter, type Layout } from './layout.ts';

export const NEW_SCENE = 'New scene';
/** What is in the hand. `shot`: one of the library, that goes into the film. */
export type Held = { kind: 'clip'; id: string } | { kind: 'scene'; id: string } | { kind: 'shot'; id: string };

/** The film without what is in the hand: its place is looked for there. */
export const without = (cut: Cut, held: Held): Cut => (held.kind === 'clip' ? takeOut(cut, held.id) : held.kind === 'scene' ? removeScene(cut, held.id) : cut);

const newest = (was: Cut, next: Cut): string | undefined => {
  const had = new Set(was.scenes.flatMap((s) => s.clips.map((c) => c.id)));
  return next.scenes.flatMap((s) => s.clips).find((c) => !had.has(c.id))?.id;
};
/** A shot at a place, and the id of its clip there. A film without a scene gets one. */
export function putAt(cut: Cut, shot: string, at?: { scene: string; before?: string }): { cut: Cut; id: string } {
  const ready = cut.scenes.length ? cut : addScene(cut, NEW_SCENE);
  const next = putClip(ready, shot, at?.scene ?? ready.scenes[ready.scenes.length - 1].id, at?.before);
  return { cut: next, id: newest(cut, next)! };
}

/** `lying`: the line without what is in the hand. `id`: what lies there now. */
export function dropped(cut: Cut, held: Held, lying: Layout, x: number): { cut: Cut; id: string } {
  if (held.kind === 'scene') return { cut: moveScene(cut, held.id, sceneAfter(lying, x)), id: held.id };
  const at = placeAt(lying, x);
  if (held.kind === 'shot') return putAt(cut, held.id, at);
  return { cut: at ? moveClip(cut, held.id, at.scene, at.before) : cut, id: held.id };
}

const order = (cut: Cut) => cut.scenes.flatMap((s) => [`scene ${s.id}`, ...s.clips.map((c) => c.id)]);
export const sameOrder = (a: Cut, b: Cut): boolean => order(a).join('\n') === order(b).join('\n');

/** One place earlier or later: past the next clip, or over the edge into the next scene. The same film where there is no place. */
export function nudged(cut: Cut, clip: string, by: -1 | 1): Cut {
  const n = cut.scenes.findIndex((s) => s.clips.some((c) => c.id === clip));
  if (n < 0) return cut;
  const { id, clips } = cut.scenes[n];
  const at = clips.findIndex((c) => c.id === clip);
  if (by < 0) return at > 0 ? moveClip(cut, clip, id, clips[at - 1].id) : n > 0 ? moveClip(cut, clip, cut.scenes[n - 1].id) : cut;
  return at < clips.length - 1 ? moveClip(cut, clip, id, clips[at + 2]?.id) : cut.scenes[n + 1] ? moveClip(cut, clip, cut.scenes[n + 1].id, cut.scenes[n + 1].clips[0]?.id) : cut;
}
/** A scene one place earlier or later. */
export function sceneNudged(cut: Cut, scene: string, by: -1 | 1): Cut {
  const n = cut.scenes.findIndex((s) => s.id === scene);
  if (n + by < 0 || n + by >= cut.scenes.length) return cut;
  return moveScene(cut, scene, cut.scenes[by < 0 ? n - 1 : n + 2]?.id);
}

const LEAST_SECONDS = .5;
/** The seconds a trimmed clip has when its edge is moved by `by` seconds: never outside its film, never too short to see. */
export function edgeMoved({ from, to, whole }: { from: number; to: number; whole: number }, side: 'from' | 'to', by: number): { from?: number; to?: number } {
  const next = side === 'from' ? { from: Math.max(0, Math.min(to - LEAST_SECONDS, from + by)), to } : { from, to: Math.min(whole, Math.max(from + LEAST_SECONDS, to + by)) };
  return { ...(next.from > 0.001 ? { from: next.from } : {}), ...(next.to < whole - 0.001 ? { to: next.to } : {}) };
}
