/** The talk with the director, as it is written down (docs/formats/directors-talk.md) and as the page is told of it. */
import type { AccountNews } from './accounts.ts';
import type { ModelNews } from './models.ts';
import type { Step } from './steps.ts';

/** What a message points at. `thing`: a shot, a scene, a piece or "film". */
export interface Point { thing?: string; file?: string; second?: number }

export interface Said {
  id: string;
  /** "2027-03-02 14:05" */
  at: string;
  who: 'patron' | 'director' | 'site';
  words: string;
  kind?: 'question' | 'answer';
  /** of an answer: the question; of a message: the one it replies to, whose words stand quoted before its own (shared/reply.ts) */
  to?: string;
  /** of an answer: which it was */
  yes?: boolean;
  pictures?: string[];
  on?: Point;
}

/** Something the director may not do before they say yes. `detail`: all of it, as it will be done. */
/** `forGood`: what "and don't ask again" lets through until the director is started anew; missing where it is not offered. */
export interface Asked { id: string; words: string; detail?: string; forGood?: string }
/** `maker`: an agent; else a program the director left running. */
export interface AtWork {
  id: string; what: string; maker: boolean;
  /** the maker that started it; missing: the director, or it isn't known */
  by?: string;
  /** epoch milliseconds */
  since?: number;
  /** what a maker does right now, in a few words */
  doing?: string;
  /** the name it began its job with, where the program itself knows it: under a director from outside, and `doing` is what it did last */
  job?: string;
  /** a maker that sleeps until it is called: it is held, not at work (docs/formats/news.md) */
  asleep?: boolean;
}
export type TroubleKind = 'missing' | 'login' | 'limit' | 'network' | 'busy' | 'program' | 'other';
/** `until`: when the plan is free again, in epoch milliseconds, where that is known. */
export interface Trouble { kind: TroubleKind; words: string; until?: number }

/** How full the memory of the talk is, in tokens. */
export interface Size {
  used: number;
  /** where it is made shorter by itself, some 33,000 before the end of the size that was chosen; missing where that is switched off */
  window?: number;
  /** the size the patron chose; missing: as the program would do it. It holds as soon as nothing is in hand, `window` tells when */
  chosen?: number;
  /** the limit of the model itself, where it is known */
  most?: number;
  model?: string;
  effort?: string;
  /** it is being made shorter now, or will be as soon as the work in hand is done */
  compacting?: boolean;
}
/** The least size the patron may choose, in whole tokens; the most is the limit of the model. */
export const LEAST_WINDOW = 100_000;

/** How things stand now. None of it is kept. */
export interface Standing {
  state: 'asleep' | 'resting' | 'working';
  /** what it does at this moment, in a few words */
  doing?: string;
  /** when the work in hand began, in epoch milliseconds */
  since?: number;
  atWork: AtWork[];
  asked: Asked[];
  trouble?: Trouble;
  /** missing while it is not known: no session runs, or the director's program is of an older version */
  size?: Size;
  /** the model and effort they chose (shared/models.ts); missing from an older version */
  model?: ModelNews;
  /** the account in use (shared/accounts.ts); missing from an older version */
  account?: AccountNews;
  /** a director from outside runs it, under this name (docs/formats/outside.md). `waits`: what was sent is not picked up yet; `away`: since when nothing was heard from it, in epoch milliseconds */
  outside?: { name: string; waits: boolean; away?: number };
}

/** What the page hears. The first of a line holds all of it; `token` goes with everything the page sends. */
export interface News { token?: string; standing?: Standing; said?: Said[]; /** all that was said before is thrown away */ whole?: boolean; /** there is more before it */ earlier?: boolean; /** new ones, and changed ones by the id they had; with older messages, the steps that belong to them */ steps?: Step[] }

export const MOST_WORDS = 20_000;
export const TOKEN_HEADER = 'x-greenlight-token';
