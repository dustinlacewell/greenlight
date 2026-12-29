/** The shelf of what they love: what stands on it, in which order, and what each piece is called. Pure. */
import { DIR, inAnyArea } from '../../shared/folders.ts';
import type { Heart, State } from '../../shared/types.ts';
import type { Index } from '../film-index.ts';
import { kindOfPath } from '../shot/kind.ts';
import { calledOf, factsOf } from '../things/file-facts.ts';
import { placesOf, shownOf, type Place } from './hearts.ts';

/** Two that both look as the file does now are one, though the first was given before copies were kept. */
const isIt = (a: Heart, b: Heart) => a.file === b.file && ((a.same && b.same) || (a.copy === b.copy && (a.at === b.at || a.same === b.same)));

/** What stands stays where it is while the page is open, also when its heart is taken back; what is new comes on top. */
export const onShelf = (stood: Heart[], now: Heart[]): Heart[] => [
  ...now.filter((h) => !stood.some((s) => isIt(s, h))),
  ...stood.map((s) => { const h = now.find((n) => isIt(s, n)); return h ? { ...h, at: s.at } : s; }),
];

/** The scene a file belongs to; where the film does not know the file any more, by the folders it lay in. */
export function sceneOfFile(file: string, film: State, index: Index): Place | undefined {
  const { thing } = factsOf(file, film, index);
  const known = index.scene(thing) ?? index.sceneOf(thing);
  if (known) return known;
  const folders = file.split('/').slice(0, -1);
  for (const f of [...folders].reverse()) {
    const scene = index.sceneOf(f) ?? index.scene(f);
    if (scene) return scene;
  }
  const domain = inAnyArea(file)?.split('/')[0];
  const ofDomain = index.scenes.filter((s) => s.domain === domain);
  return ofDomain.length === 1 ? ofDomain[0] : undefined;
}

export interface Piece {
  key: string;
  /** the file, or its copy; none where neither is left */
  shown?: string;
  /** when the film knows it, the time it was written */
  mtime: number;
  kind: 'video' | 'image' | 'audio';
  name: string;
  /** its scene, where the name does not say it already */
  place?: string;
  scene?: Place;
}

export function pieceOf(h: Heart, film: State, index: Index): Piece {
  const { media } = factsOf(h.file, film, index);
  const name = calledOf(h.file, index);
  const found = sceneOfFile(h.file, film, index);
  const scene = found && { id: found.id, name: found.name };
  // The scene is said once.
  const own = scene && name.startsWith(`${scene.name} · `) ? name.slice(scene.name.length + 3) : name;
  return { key: `${h.copy ?? h.file}|${h.at}`, shown: shownOf(h), mtime: h.same ? media.mtime : 0, kind: kindOfPath(h.file), name: own,
    place: scene && scene.name !== own ? scene.name : undefined, scene };
}

export interface Shelved { pieces: Piece[]; /** the menu; empty where there is nothing to choose */ places: Place[]; /** the one that is chosen */ on?: string }

/** All of them, or those of one scene. A scene that has none is not chosen. */
export function shelved(all: Piece[], index: Index, asked?: string): Shelved {
  const places = placesOf(all.map((p) => p.scene), index.scenes.map((s) => s.id));
  if (places.length < 2) return { pieces: all, places: [] };
  const on = places.find((p) => p.id === asked)?.id;
  return { pieces: on ? all.filter((p) => (p.scene?.id ?? places[places.length - 1].id) === on) : all, places, on };
}
