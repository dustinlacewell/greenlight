/** What runs the director, seen from this side: words go in, news come out. claude.ts is the true one; tests have their own. */
import type { AtWork } from '../../shared/director.ts';

export interface Order {
  folder: string;
  /** what is said to it before all else */
  instructions: string;
  /** a session to go on with */
  resume?: string;
  /** empty: Claude Code's own choice */
  model?: string;
  /** nobody is asked whether it may: a safety check of Claude Code decides, and what does not pass is not done */
  neverAsks?: boolean;
}

export type Heard =
  | { is: 'session'; id: string }
  | { is: 'works' }
  /** it thinks: no step runs, and nothing is being written yet. `anew`: it has just taken up all that was handed to it */
  | { is: 'thinks'; anew?: boolean }
  /** it writes: to the patron, or, with `tool`, what that step will need. A long page takes minutes */
  | { is: 'writes'; tool?: string }
  | { is: 'says'; words: string }
  | { is: 'does'; tool: string; input: Record<string, unknown> }
  | { is: 'atWork'; list: AtWork[] }
  /** It waits until `answer` is called, or until the same `id` is withdrawn. */
  | { is: 'asks'; id: string; tool: string; input: Record<string, unknown>; maker: boolean; outside?: string;
    /** what "and don't ask again" would let through, in words; missing where that is not offered */ forGood?: string;
    answer(yes: boolean, forGood?: boolean): void }
  | { is: 'withdrawn'; id: string }
  /** the line to Claude is broken, and it tries again by itself */
  | { is: 'retries'; error: string; text: string; until?: number }
  | { is: 'rests' }
  /** the turn broke off. `until`: when the plan is free again, in epoch milliseconds */
  | { is: 'trouble'; error: string; text: string; until?: number }
  /** the program is gone. Nothing comes after it */
  | { is: 'ended'; text: string };

export interface Session {
  send(words: string): void;
  /** breaks off what it does now; its makers go on */
  stop(): Promise<void>;
  stopOne(id: string): Promise<void>;
  /** does not wait any longer for the step that runs now: it goes on beside the talk, and tells when it is done */
  letGo(): Promise<void>;
  end(): void;
}
/** Fails when the program itself is not here. */
export type Runner = (order: Order, hear: (heard: Heard) => void) => Promise<Session>;
