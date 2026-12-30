/** Who comes next at something there is only one of. Plain sums on plain data: no files, no clock. All times in seconds. */

import { strip } from '../formats/text.ts';

/** Who has waited this long goes first, however long the job. */
export const PATIENCE = 600;
/** Guessed for a job nobody has run before. */
export const UNKNOWN = 45;
export const SHORT = 30;
export const GIVE_AFTER = 120;
/** So long one job that gives way to all may go on while only others of its kind wait. */
export const BEHIND_FOR = 1200;
/** A maker's own word for the length of a turn counts up to here. */
export const WORD_AT_MOST = 600;
/** Nobody can promise less. */
export const WORD_AT_LEAST = 3;
export const TURNS_WITHOUT_TRUST = 7;

/** One turn that has ended, as it stands in the log. */
export interface Row { who: string; what: string; held: number; end?: string; broken?: boolean }

/** What decides over a place. `behind`: gives way to all others. `gave`: the tickets it has just stood aside for; it comes after those. */
export interface Place { ticket?: string; came: number; guess: number; behind?: boolean; gave?: string[] }

/** One name for all jobs of one sort: numbers do not count. */
export const kind = (who: string, what: string): string => `${who} | ${strip(what.replace(/\p{Nd}[\p{Nd}.:-]*/gu, '#'))}`;

export const middle = (values: number[]): number => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];

/** How long this job will hold: as its last seven turns did, else as its owner's did. A crash teaches nothing about the length. */
export function guess(log: Row[], who: string, what: string): number {
  const ended = log.filter((t) => t.who === who && (t.end ?? 'done') === 'done');
  const last = (rows: Row[]) => rows.slice(-7).map((t) => t.held);
  const same = last(ended.filter((t) => kind(t.who, t.what) === kind(who, what)));
  const own = last(ended);
  return own.length ? Math.max(3, middle(same.length ? same : own)) : UNKNOWN;
}

/** The seconds a maker says their turn will take, or nothing: nothing said, or nothing that makes sense. */
export function word(text: unknown): number | undefined {
  const said = /^\s*\+?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?\s*$/i.test(String(text ?? '')) ? Number(text) : 0;
  return said > 0 && said <= WORD_AT_MOST ? said : undefined;
}

/** Held three times as long as the maker said. */
export const broken = (said: number | undefined, held: number): boolean => !!said && held > 3 * Math.max(said, WORD_AT_LEAST);

/** Does this maker's word count? Not for the seven turns after one that was broken. */
export const trusted = (log: Row[], who: string): boolean =>
  !log.filter((t) => t.who === who).slice(-TURNS_WITHOUT_TRUST).some((t) => t.broken);

/** Short before long, but waiting counts. */
export const urgency = (t: Place, now: number): number => 1 + (now - t.came) / Math.max(3, t.guess);

/** The places in the order of their turns. */
export function line<T extends Place>(places: T[], now: number): T[] {
  const front = new Set(places.filter((t) => !t.behind).map((t) => t.ticket));
  const rank = (t: T): number[] => {
    if (t.behind) return [2, 0, t.came, 0];
    const stoodAside = t.gave?.some((ticket) => front.has(ticket)) ? 1 : 0;
    return now - t.came > PATIENCE ? [stoodAside, 0, t.came, 0] : [stoodAside, 1, -urgency(t, now), t.came];
  };
  const before = (a: number[], b: number[]) => a.map((x, i) => x - b[i]).find((d) => d !== 0) ?? 0;
  return places.map((t) => ({ t, at: rank(t) })).sort((a, b) => before(a.at, b.at)).map((x) => x.t);
}

/**
 * Must the holder let others in after `held` seconds? For programs that can pause between two pictures.
 * `said`: the maker's own word for the length of this turn. `after`: seconds a turn may last while somebody waits.
 */
export function shouldGive(held: number, behind: boolean, waiting: Place[], said?: number, after = GIVE_AFTER): boolean {
  const front = waiting.filter((t) => !t.behind);
  if (!front.length) return behind && waiting.length > 0 && held >= BEHIND_FOR;
  if (behind || broken(said, held) || held >= after) return true;
  return after <= GIVE_AFTER && held >= SHORT && front.some((t) => t.guess <= SHORT);
}
