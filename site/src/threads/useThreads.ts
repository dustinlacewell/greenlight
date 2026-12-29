/** The threads of the film as the page has it; put together once for each state that comes. */
import { threadsOf, type Thread } from '../../shared/threads.ts';
import type { State } from '../../shared/types.ts';
import type { Index } from '../film-index.ts';

const held = new WeakMap<State, Thread[]>();
export function threadsIn(film: State): Thread[] {
  let threads = held.get(film);
  if (!threads) held.set(film, threads = threadsOf(film.entries, film.feed));
  return threads;
}

/** Those of a shot, of a scene with its shots, or of the whole film. */
export function threadsAbout(film: State, index: Index, thing: string): Thread[] {
  const ids = index.within(thing);
  return ids ? threadsIn(film).filter((t) => t.links.some((l) => ids.has(l))) : threadsIn(film);
}
