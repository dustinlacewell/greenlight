/** What a command is, and all it may touch. Each file of commands/ exports one as its default. */
import type { Production } from '../core/production.ts';
import type { Declared, Given } from './args.ts';
import type { Run } from './programs.ts';

/** Everything outside of the program. A test hands in its own. */
export interface World {
  now(): Date;
  /** for a command that waits: count what was paused, for `now` may stand still */
  pause(seconds: number): Promise<unknown>;
  env: Record<string, string | undefined>;
  /** where the caller stands */
  folder: string;
  /** one or more lines of the answer; without words an empty one */
  say(words?: string): void;
  /** the same, beside the answer: it stays out of files and pipes */
  warn(words: string): void;
  run: Run;
  /** all that is piped in, for an answer that is not typed */
  input(): Promise<string>;
}
/** The world, and the production the caller stands in. */
export interface Desk extends World { production: Production }

/** What the shell is given. Nothing is 0; 1 is a no. */
type Leaves = number | void;
interface Told<D extends Declared> {
  /** the help page below its first sentence, which stands in list.ts */
  about: string;
  takes: D;
}
export interface Command<D extends Declared = any> extends Told<D> {
  /** it also works where no production is */
  anywhere: boolean;
  /** `behind`: what stood behind ` -- `, a command of the caller's own; only where `takesACommand` */
  run(desk: Desk, args: Given<D>, behind: string[]): Leaves | Promise<Leaves>;
  takesACommand?: boolean;
}

export const command = <D extends Declared>(c: Omit<Command<D>, 'anywhere'>): Command<D> => ({ ...c, anywhere: false });
export const commandAnywhere = <D extends Declared>(c: Told<D> & { run(world: World, args: Given<D>, behind: string[]): Leaves | Promise<Leaves> }): Command<D> =>
  ({ ...c, anywhere: true });
