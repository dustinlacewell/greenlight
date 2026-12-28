/** Which of the things they said a link means. Pure. */
import type { Entry } from '../../shared/types.ts';
import type { Thing } from './thing.ts';

export const saidThing = (e: Entry): Thing => ({ kind: e.note ? 'note' : 'verdict', of: e.id });

/** A verdict is numbered by its place in the pages, which moves as pages grow: then its page and title tell. */
const unnumbered = (id: string) => id.replace(/^(verdict:[^:]+):\d+:/, '$1:');

export const entryWith = (id: string, entries: Entry[]): Entry | undefined =>
  entries.find((e) => e.id === id) ?? entries.find((e) => unnumbered(e.id) === unnumbered(id));
