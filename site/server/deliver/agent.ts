/** One agent of a room, seen from this side. director/claude.ts has the real one, tests have their own. */
import type { Tokens } from '../../../core/formats/deliverable.ts';

export interface Order {
  folder: string;
  place: string;
  /** as whom it speaks there */
  department: string;
  job: string;
  words: string;
  /** its memory from before; missing: a new one */
  resume?: string;
  /** What it is handed after a step. */
  between(): string | undefined;
}
export type Heard =
  | { is: 'session'; id: string }
  /** any sign of life */
  | { is: 'works' }
  /** its turn is over, and something it started still runs: it goes on by itself when that is done, or when it is told something */
  | { is: 'waits' }
  /** nothing comes after it */
  | { is: 'ends'; how: 'rests' | 'broke'; tokens: Tokens; words: string; trouble?: string; until?: number; lost?: boolean };
export interface Agent { /** false: it has ended meanwhile */ tell(words: string): boolean; /** what it used up until then, where that is known */ end(): Tokens | undefined }
export type RunAgent = (order: Order, hear: (heard: Heard) => void) => Promise<Agent>;
