/** What runs the director, seen from this side: words go in, news come out. claude.ts is Claude Code, outside.ts an agent somewhere else; tests have their own. */
import type { From } from '../../../core/formats/outside.ts';
import type { AtWork, Size } from '../../shared/director.ts';
import type { Pair } from '../../shared/models.ts';
import type { Crew } from '../news/crew.ts';

export interface Order {
  folder: string;
  /** what is said to it before all else */
  instructions: string;
  /** a session to go on with */
  resume?: string;
  /** empty: Claude Code's own choice */
  model?: string;
  /** missing: the program's own choice */
  effort?: string;
  /** nobody is asked whether it may: a safety check of Claude Code decides, and what does not pass is not done */
  neverAsks?: boolean;
  /** the folder of the account it runs on; missing: the login Claude Code finds by itself */
  account?: string;
  /** the window of the talk's memory, in tokens: near its end it is made shorter by itself. Missing: the program's own choice. A session keeps the one it was started with */
  compactAt?: number;
  /** what reaches its makers between their steps, and holds those that sleep (docs/formats/news.md) */
  crew?: Crew;
  /** what is said to it as it stands by now, for one whose memory is no session of ours */
  anew?(): string;
  /** the file in which one from outside notes its calls */
  journal?: string;
}

export type Heard =
  | { is: 'session'; id: string }
  | { is: 'works' }
  /** it thinks: no step runs, and nothing is being written yet. `anew`: it has just taken up all that was handed to it */
  | { is: 'thinks'; anew?: boolean }
  /** it writes: to the patron, or, with `tool`, what that step will need. A long page takes minutes */
  | { is: 'writes'; tool?: string }
  | { is: 'says'; words: string }
  /** `by`: the job of the maker whose step it is; only from outside, where all come in one line */
  | { is: 'does'; id: string; tool: string; input: Record<string, unknown>; by?: string }
  /** a step brought something back. `beside`: it goes on in the background, and the same `id` comes once more at its end */
  | { is: 'did'; id: string; wrong: boolean; text: string; beside?: boolean }
  /** the memory of the talk is being made shorter, or no more; `failed`: why it could not be, or empty */
  | { is: 'compacting'; on: boolean; failed?: string }
  /** in tokens */
  | { is: 'compacted'; from: number; to?: number }
  | { is: 'atWork'; list: AtWork[] }
  /** It waits until `answer` is called, or until the same `id` is withdrawn. */
  | { is: 'asks'; id: string; tool: string; input: Record<string, unknown>; maker: boolean; outside?: string;
    /** what "and don't ask again" would let through, in words; missing where that is not offered */ forGood?: string;
    answer(yes: boolean, forGood?: boolean): void }
  | { is: 'withdrawn'; id: string }
  /** the line to Claude is broken, and it tries again by itself */
  | { is: 'retries'; error: string; text: string; until?: number }
  /** only from outside. `waits`: what was sent is not picked up yet. `away`: since when nothing was heard from it, in epoch milliseconds */
  | { is: 'outside'; waits: boolean; away?: number }
  | { is: 'rests' }
  /** the turn broke off. `until`: when the plan is free again, in epoch milliseconds */
  | { is: 'trouble'; error: string; text: string; until?: number }
  /** the program is gone. Nothing comes after it */
  | { is: 'ended'; text: string };

export interface Session {
  /** `from`: whose words these are; only one from outside is told it apart */
  send(words: string, from?: From): void;
  /** breaks off what it does now; its makers go on */
  stop(): Promise<void>;
  stopOne(id: string): Promise<void>;
  /** does not wait any longer for the step that runs now: it goes on beside the talk, and tells when it is done */
  letGo(): Promise<void>;
  /** how full its memory is */
  size(): Promise<Omit<Size, 'chosen' | 'compacting'> | undefined>;
  /** another model and effort for what it answers from now on; the talk goes on. Without an effort: the one the model has by itself */
  use(pair: Pair): Promise<void>;
  /** makes the memory shorter, once what it has in hand is done */
  compact(): void;
  end(): void;
}
/** Fails when the program itself is not here. */
export type Runner = (order: Order, hear: (heard: Heard) => void) => Promise<Session>;
