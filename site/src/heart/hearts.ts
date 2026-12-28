/** What the page reads of the hearts. Pure. */
import type { Heart } from '../../shared/types.ts';

/** The heart of this file as it looks now, or of this copy. */
export const heartOf = (hearts: Heart[], path: string): Heart | undefined => hearts.find((h) => (h.same && h.file === path) || h.copy === path);

/** What the shelf shows: the file, or its copy once it has changed or gone. */
export const shownOf = (h: Heart): string | undefined => (h.same ? h.file : h.copy);

export interface Place { id: string; name: string }
const OTHER: Place = { id: 'other', name: 'Not of one scene' };

/** The rows of the menu: each scene that has a heart, in the order of the film. */
export function placesOf(of: (Place | undefined)[], order: string[]): Place[] {
  const found = new Map(of.flatMap((p) => (p ? [[p.id, p] as const] : [])));
  return [...order.flatMap((id) => found.get(id) ?? []), ...(of.includes(undefined) ? [OTHER] : [])];
}
