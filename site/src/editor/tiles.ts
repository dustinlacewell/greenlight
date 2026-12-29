/** The library: one tile for each shot there is, by the crew's scenes, with its current version. Tests, parts and older versions lie on the shot's own page. Pure. */
import type { Cut } from '../../shared/cut.ts';
import { currentOf } from '../../shared/takes.ts';
import type { Media, Scene, Shot } from '../../shared/types.ts';

/** `film`: none where nothing was filmed yet. */
export interface Tile { shot: Shot; scene: Scene; film?: Media }

/** In the order of the crew's list. One that was dropped is not there. */
export const tilesOf = (scenes: Scene[], stands: Cut['stands']): Tile[] =>
  scenes.flatMap((scene) => scene.shots.filter((s) => s.state !== 'dropped').map((shot) => ({ shot, scene, film: currentOf(shot, stands) })));

export interface Wanted { words: string; scene: string; only: boolean }
export const EVERY: Wanted = { words: '', scene: '', only: false };
/** `only`: those that do not lie in the film yet. */
export function find(tiles: Tile[], { words, scene, only }: Wanted, inFilm: ReadonlySet<string>): Tile[] {
  const asked = words.trim().toLowerCase();
  return tiles.filter((t) => (!scene || t.scene.id === scene) && !(only && inFilm.has(t.shot.id)) && `${t.shot.name} ${t.scene.name}`.toLowerCase().includes(asked));
}

export interface Shelf { scene: Scene; tiles: Tile[] }
/** Scene by scene; one without a shot is not there. */
export const shelves = (tiles: Tile[]): Shelf[] => [...new Set(tiles.map((t) => t.scene))].map((scene) => ({ scene, tiles: tiles.filter((t) => t.scene === scene) }));
