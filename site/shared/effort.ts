/** What Now and Cooking are told: an effort, a step of it, a talk about it, the card. Times are epoch milliseconds. */
import type { Entry } from './types.ts';
import type { MediaKind } from '../../core/formats/kinds.ts';

/** `you`: their word is needed. The crew's page may say so too; what counts is a card in Judge (src/now/standing.ts); `next`: begins soon; `paused`: begun and left; `done`: finished. */
export type EffortState = 'you' | 'working' | 'next' | 'paused' | 'done';

export interface Shot { path: string; mtime: number; kind: MediaKind }

/** Somebody who works on it: a row of the board that is still open. */
export interface Hand { key: string; who: string; /** whose job it is */ depts: string[]; does: string; since: number; until?: number; talk?: { path: string; title: string } }

export interface EffortRow {
  id: string;
  name: string;
  state: EffortState;
  now: string;
  until?: number;
  /** the thing of the film their words on it go to; without one they go to the film as a whole */
  thing?: string;
  /** the shots of the film it is about */
  shots: string[];
  /** something last happened */
  at?: number;
  /** its newest picture or film */
  face?: Shot;
  hands: Hand[];
  /** who said the last thing about it, where the board names nobody */
  last?: { who: string; ts: number };
  /** the cards in Judge that are about it, by their keys (shared/waits.ts) */
  waits: string[];
  /** how much lies under each of its tabs */
  has: { media: number; talk: number; words: number };
}

/** One line in the order of time. `who` "You" is the patron. */
export interface Line {
  key: string;
  ts: number;
  what: 'step' | 'shown' | 'said' | 'found';
  who?: string;
  effort?: string;
  words?: string;
  state?: EffortState;
  files: Shot[];
  /** all that there are, where not all are sent along */
  of?: number;
  /** what they said, or what was shown to them, as the film keeps it */
  entry?: Entry;
}

export interface TalkLine {
  path: string;
  title: string;
  /** what the maker said when the work came back, in one sentence */
  came?: string;
  start: number;
  last: number;
  turns: number;
  /** a page on which makers write to each other */
  among?: true;
}
export interface TalkTurn { who: 'director' | 'maker'; /** who of the makers, where the page says it */ name?: string; hour: string; text: string }

export interface Lines { lines: Line[]; /** ask on with this for the ones before */ older?: number }

/** One piece of work of the card. */
export interface CardRow {
  key: string;
  name: string;
  effort?: string;
  since: number;
  face?: Shot;
  done?: number;
  of?: number;
  ready?: number;
}
/** What came off the card: the same job several times in a row is one row. */
export interface CameOut { key: string; name: string; effort?: string; ts: number; seconds: number; face?: Shot; broke?: true }
export interface CardPage { now?: CardRow; /** a program that didn't get in line holds it */ outside?: true; freeSince?: number; waits: CardRow[]; came: CameOut[] }
