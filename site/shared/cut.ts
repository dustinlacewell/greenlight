/**
 * The film as its owner puts it together: one timeline of scenes with clips in them, and which take stands for a shot
 * (docs/formats/cut.md). This file holds the moves; each gives a new order and leaves the old one as it was, so that an
 * undo is the old one. A move that names nothing there changes nothing. Pure.
 */
import type { Scene } from './types.ts';

export interface CutClip {
  id: string;
  shot: string;
  /** the film it is: a take, a piece or a test of the shot. Without it, it follows the take that stands for the shot. */
  file?: string;
  /** seconds of the film it begins and ends at, where it was trimmed */
  from?: number;
  to?: number;
}
export interface CutScene { id: string; name: string; clips: CutClip[] }
export interface Cut {
  scenes: CutScene[];
  /** the take that stands for a shot, where the owner chose one */
  stands: Record<string, string>;
}
/** `stamp`: of the file it was read from. A change is refused when the file has another by then. Empty: no file yet. */
export interface SavedCut extends Cut { stamp: string }

/** What there is before the owner has begun: the scenes of the crew's list, all empty. */
export const firstCut = (scenes: Pick<Scene, 'id' | 'name'>[]): Cut => ({ scenes: scenes.map(({ id, name }) => ({ id, name, clips: [] })), stands: {} });

/** Every film the owner named: the clips that are one of their own, and the takes that were chosen. */
export const filesOf = (cut: Cut): ReadonlySet<string> =>
  new Set([...cut.scenes.flatMap((s) => s.clips.flatMap((c) => c.file ?? [])), ...Object.values(cut.stands)]);

export const clipIn = (cut: Cut, clip: string): CutClip | undefined => cut.scenes.flatMap((s) => s.clips).find((c) => c.id === clip);
const has = (cut: Cut, scene: string): boolean => cut.scenes.some((s) => s.id === scene);

/** `list` with `item` before the one with the id `before`, else last. */
function into<T extends { id: string }>(list: T[], item: T, before?: string): T[] {
  const at = list.findIndex((t) => t.id === before);
  return at < 0 ? [...list, item] : [...list.slice(0, at), item, ...list.slice(at)];
}
const clipsChanged = (cut: Cut, scene: string, change: (clips: CutClip[]) => CutClip[]): Cut =>
  ({ ...cut, scenes: cut.scenes.map((s) => (s.id === scene ? { ...s, clips: change(s.clips) } : s)) });

/** The first of `base`, `base-2`, `base-3` that nothing has. */
function newId(base: string, taken: (id: string) => boolean): string {
  let id = base;
  for (let n = 2; taken(id); n++) id = `${base}-${n}`;
  return id;
}

/* The scenes. */

const LONGEST_NAME = 80;
/** A name as it is kept: one line, no spaces around it. */
export const sceneName = (name: string): string => name.replace(/\s+/g, ' ').trim().slice(0, LONGEST_NAME).trim();

function newScene(cut: Cut, name: string, clips: CutClip[] = []): CutScene {
  const base = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'scene';
  return { id: newId(base, (id) => has(cut, id)), name, clips };
}

export function addScene(cut: Cut, name: string, before?: string): Cut {
  const kept = sceneName(name);
  return kept ? { ...cut, scenes: into(cut.scenes, newScene(cut, kept), before) } : cut;
}

/** A new scene starts at this clip: the clip and those after it in its scene go into it. Nothing where a scene starts there already. */
export function splitScene(cut: Cut, clip: string, name: string): Cut {
  const kept = sceneName(name);
  const n = cut.scenes.findIndex((s) => s.clips.some((c) => c.id === clip));
  const at = n < 0 ? -1 : cut.scenes[n].clips.findIndex((c) => c.id === clip);
  if (!kept || at < 1) return cut;
  const whole = cut.scenes[n];
  const halves = [{ ...whole, clips: whole.clips.slice(0, at) }, newScene(cut, kept, whole.clips.slice(at))];
  return { ...cut, scenes: [...cut.scenes.slice(0, n), ...halves, ...cut.scenes.slice(n + 1)] };
}

export const renameScene = (cut: Cut, scene: string, name: string): Cut =>
  (sceneName(name) ? { ...cut, scenes: cut.scenes.map((s) => (s.id === scene ? { ...s, name: sceneName(name) } : s)) } : cut);

export function moveScene(cut: Cut, scene: string, before?: string): Cut {
  const it = cut.scenes.find((s) => s.id === scene);
  return !it || scene === before ? cut : { ...cut, scenes: into(cut.scenes.filter((s) => s !== it), it, before) };
}

/** With its clips. The shots and their films are where they were: in the library. */
export const removeScene = (cut: Cut, scene: string): Cut => ({ ...cut, scenes: cut.scenes.filter((s) => s.id !== scene) });

/* The clips. */

/** A new clip in a scene, before another clip of it, else last. The same shot or film may be there already. */
export function putClip(cut: Cut, { shot, file }: Pick<CutClip, 'shot' | 'file'>, scene: string, before?: string): Cut {
  const id = newId(shot, (taken) => !!clipIn(cut, taken));
  return clipsChanged(cut, scene, (clips) => into(clips, { id, shot, ...(file ? { file } : {}) }, before));
}

export const takeOut = (cut: Cut, clip: string): Cut =>
  ({ ...cut, scenes: cut.scenes.map((s) => (s.clips.some((c) => c.id === clip) ? { ...s, clips: s.clips.filter((c) => c.id !== clip) } : s)) });

/** Within its scene or into another, before another clip, else last. */
export function moveClip(cut: Cut, clip: string, scene: string, before?: string): Cut {
  const it = clipIn(cut, clip);
  if (!it || !has(cut, scene) || clip === before) return cut;
  return clipsChanged(takeOut(cut, clip), scene, (clips) => into(clips, it, before));
}

const changed = (cut: Cut, clip: string, change: (c: CutClip) => CutClip): Cut =>
  ({ ...cut, scenes: cut.scenes.map((s) => (s.clips.some((c) => c.id === clip) ? { ...s, clips: s.clips.map((c) => (c.id === clip ? change(c) : c)) } : s)) });

const toMillis = (seconds: number): number => Math.round(seconds * 1000) / 1000;
/** The second it begins at and the one it ends at; without either it runs from the film's start, or to its end. One that would have no length is not made. */
export function trimClip(cut: Cut, clip: string, { from, to }: Pick<CutClip, 'from' | 'to'>): Cut {
  const [start, end] = [toMillis(Math.max(0, from ?? 0)), to === undefined ? undefined : toMillis(to)];
  if (!Number.isFinite(start) || (end !== undefined && !(end > start && Number.isFinite(end)))) return cut;
  return changed(cut, clip, ({ id, shot, file }) => ({ id, shot, ...(file ? { file } : {}), ...(start ? { from: start } : {}), ...(end === undefined ? {} : { to: end }) }));
}

/** Another film of its shot; without one it follows the take that stands. A trim was of the old film, and goes with it. */
export const chooseFilm = (cut: Cut, clip: string, file?: string): Cut =>
  changed(cut, clip, (c) => (c.file === file ? c : { id: c.id, shot: c.shot, ...(file ? { file } : {}) }));

export const chooseTake = (cut: Cut, shot: string, take: string): Cut => ({ ...cut, stands: { ...cut.stands, [shot]: take } });

/* What was before. */

export const same = (a: Cut, b: Cut): boolean =>
  JSON.stringify(a.scenes) === JSON.stringify(b.scenes) && JSON.stringify(Object.entries(a.stands).sort()) === JSON.stringify(Object.entries(b.stands).sort());

/** `past`: the orders before this one, the last one last. `next`: those that were taken back, the first to come first. */
export interface History { now: Cut; past: Cut[]; next: Cut[] }
const MOST_PAST = 200;
export const begin = (now: Cut): History => ({ now, past: [], next: [] });
/** A move that changed nothing is no step. */
export const step = (h: History, to: Cut): History => (same(h.now, to) ? h : { now: to, past: [...h.past, h.now].slice(-MOST_PAST), next: [] });
export const undo = (h: History): History => (h.past.length ? { now: h.past[h.past.length - 1], past: h.past.slice(0, -1), next: [h.now, ...h.next] } : h);
export const redo = (h: History): History => (h.next.length ? { now: h.next[0], past: [...h.past, h.now], next: h.next.slice(1) } : h);
