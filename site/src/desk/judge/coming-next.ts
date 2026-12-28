/** A line of the director's page as Judge tells it when nothing waits: the name the patron knows, and an honest hour. Pure. */
import type { NowLine } from '../../../shared/types.ts';
import type { Index } from '../../film-index.ts';
import { hour } from '../../ui/format.ts';

/** No name where there is none: an id is never shown. */
export interface ComingNext { name?: string; words: string; when?: string; late?: boolean }

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const nameFor = (id: string, index: Index): string | undefined => {
  if (id === 'film') return 'The whole film';
  const name = index.nameOf(id);
  return name === id && !index.shot(id) && !index.scene(id) ? undefined : cap(name);
};

/** An hour is never told as if it were to come once it has gone: past by half an hour, the work is late. */
export function whenDue(until: number, now: number): { when: string; late: boolean } {
  if (now <= until) return { when: `until ${hour(until)}`, late: false };
  return { when: now - until > 30 * 60_000 ? 'running late' : 'due now', late: true };
}

export const comingNext = (line: NowLine, now: number, index: Index): ComingNext =>
  ({ name: nameFor(line.id, index), words: line.words, ...(line.until === undefined ? {} : whenDue(line.until, now)) });
