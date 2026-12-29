/** The parts in their groups: what the film uses, and what waits to be used; or what one scene has. Pure. */
import type { Shelf, ShelfPart } from '../../../server/read/studio-shapes.ts';
import type { Place } from '../../heart/hearts.ts';

export interface Owned { groups: { name: string; parts: ShelfPart[] }[]; /** the menu; empty where there is nothing to choose */ places: Place[]; on?: string; count: number }

export function ownedIn(shelf: Shelf | undefined, asked?: string): Owned {
  const { parts = [], scenes = [] } = shelf ?? {};
  const places = scenes.filter((s) => parts.some((p) => p.scenes.includes(s.id)));
  const on = places.find((s) => s.id === asked);
  const some = on ? parts.filter((p) => p.scenes.includes(on.id)) : parts;
  const groups = [{ name: on ? `Used in ${on.name}` : 'Used in the film', parts: some.filter((p) => p.scenes.length) }, { name: 'Not used yet', parts: some.filter((p) => !p.scenes.length) }];
  return { groups: groups.filter((g) => g.parts.length), places, on: on?.id, count: some.length };
}
