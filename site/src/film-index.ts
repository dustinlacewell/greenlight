/** Questions the page asks of the film. Pure. */
import type { Entry, Scene, Shot, State } from '../shared/types.ts';
import { foldCards } from '../shared/fold.ts';
import { counts } from './film/standing.ts';

export interface Index {
  scenes: Scene[];
  shots: Shot[];
  scene: (id: string) => Scene | undefined;
  shot: (id: string) => Shot | undefined;
  sceneOf: (shot: string) => Scene | undefined;
  /** the id and all below it */
  within: (id: string) => Set<string> | undefined;
  talk: (id: string) => Entry[];
  nameOf: (id: string) => string;
  href: (id: string) => string;
  /** the shot a file was made for, also where it lies under one of its subjects */
  shotWithFile: (path: string) => Shot | undefined;
}

export function indexOf(film: State): Index {
  const entries = foldCards(film.entries);
  const scenes = film.sections.flatMap((s) => s.scenes);
  const shots = scenes.flatMap((c) => c.shots);
  const scene = (id: string) => scenes.find((c) => c.id === id);
  const shot = (id: string) => shots.find((s) => s.id === id);
  /** The crew's file has a layer above its scenes. Its words stay on it, but no page names it: it is the film. */
  const above = (id: string) => film.sections.find((s) => s.id === id);
  const within = (id: string): Set<string> | undefined => {
    if (id === 'film') return undefined;
    const sec = above(id);
    if (sec) return new Set([id, ...sec.scenes.flatMap((c) => [c.id, ...c.shots.map((s) => s.id)])]);
    return new Set([id, ...(scene(id)?.shots.map((s) => s.id) ?? [])]);
  };
  return {
    scenes, shots, scene, shot, within,
    sceneOf: (id) => scenes.find((c) => c.shots.some((s) => s.id === id)),
    talk: (id) => {
      const ids = within(id);
      return ids ? entries.filter((e) => e.links.some((l) => ids.has(l))) : entries;
    },
    nameOf: (id) => (id === 'film' || above(id) ? 'the film' : (shot(id)?.name ?? scene(id)?.name ?? id)),
    href: (id) => (shot(id) ? `/shot/${encodeURIComponent(id)}` : scene(id) ? `/scene/${encodeURIComponent(id)}` : '/film'),
    shotWithFile: (path) => shots.find((s) => [s, ...(s.pieces ?? [])].some(({ media }) => media.some((m) => m.path === path))),
  };
}

/** Seconds of a scene that its shots stand for. A dropped shot stands for nothing, and neither does a refused one. */
export const filled = (scene: Scene): number =>
  Math.min(scene.seconds, scene.shots.filter(counts).reduce((n, s) => n + s.seconds, 0));
