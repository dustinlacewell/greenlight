/**
 * /element/ID?from=harbour%2Ffirst-boat&from=harbour-fog: the page of an element, and where one came to it from, the
 * outermost first; a shot can only be the first. It makes the way back above the title. Pure.
 */
import type { Index } from '../film-index.ts';

export const ELEMENTS = '/elements';

/** `file`: the version on the screen. */
export function elementAddress(id: string, from: string[] = [], file?: string): string {
  const query = [...from.map((f) => `from=${encodeURIComponent(f)}`), ...(file === undefined ? [] : [`v=${encodeURIComponent(file)}`])].join('&');
  return `/element/${encodeURIComponent(id)}${query && `?${query}`}`;
}

/** The `from` of an address as far as it says something: known ids, each once, not the page itself, and nothing before a shot. */
export function chainOf(index: Index, id: string, from: string[]): string[] {
  const known = from.filter((f, i) => f !== id && from.indexOf(f) === i && index.versioned(f));
  const shot = known.findLastIndex((f) => index.shot(f));
  return shot < 0 ? known : known.slice(shot);
}

export interface Step { name: string; to: string }

/** The way back above the title, the outermost first. A shot shows its scene. */
export function wayBack(index: Index, id: string, from: string[] = []): Step[] {
  const sceneOf = (shot: string): Step[] => { const scene = index.sceneOf(shot); return scene ? [{ name: scene.name, to: index.href(scene.id) }] : []; };
  if (index.shot(id)) return sceneOf(id);
  const chain = chainOf(index, id, from);
  const steps = chain.map((at, i) => ({ name: index.nameOf(at), to: index.shot(at) ? index.href(at) : elementAddress(at, chain.slice(0, i)) }));
  return chain.length && index.shot(chain[0]) ? [...sceneOf(chain[0]), ...steps] : [{ name: 'Elements', to: ELEMENTS }, ...steps];
}

/** The `from` of what is opened out of the page of `id`: the way to here, and here. */
export const fromHere = (index: Index, id: string, from: string[]): string[] => (index.shot(id) ? [id] : [...chainOf(index, id, from), id]);

/** The page of what uses this element. An element one came through is gone back to, by the way one took to it. */
export function userAddress(index: Index, user: string, from: string[]): string {
  if (index.shot(user)) return index.href(user);
  const at = from.indexOf(user);
  return elementAddress(user, at < 0 ? [] : from.slice(0, at));
}
