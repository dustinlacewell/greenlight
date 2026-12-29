/** What is said of a bet, and which lines stand where a choice is made. Pure. */
import type { Bets, OpenBet, Outcome } from '../../../server/model/bets.ts';

export const OUTCOMES: Record<Outcome, string> = { hit: 'Hit', half: 'Half', missed: 'Missed' };

export const betKey = (b: { shot: string; ts: number }) => `${b.shot}|${b.ts}`;

export const betName = (b: OpenBet) => b.options.find((o) => o.n === b.bet)!.name;

/** The choices that may still open before their eyes: every one on offer that is not told yet, and every sealed bet. */
export function toWaitFor(bets: Bets, choices: { thing: string; ts: number }[]): string[] {
  const told = new Set(bets.open.map(betKey));
  return [...choices.map((c) => betKey({ shot: c.thing, ts: c.ts })).filter((k) => !told.has(k)), ...bets.sealed.map(betKey)];
}

export interface Lines {
  /** a bet stands on the choice in front, not told */
  sealed: boolean;
  /** the choice in front, already answered */
  here?: OpenBet;
  /** one that opened while the page stood: they chose just now */
  opened?: OpenBet;
}

/** `at`: the choice in front. `waited`: see toWaitFor. `shut`: those they put away. */
export function linesFor(bets: Bets, at: { shot: string; ts: number } | undefined, waited: ReadonlySet<string>, shut: ReadonlySet<string>): Lines {
  const front = at && betKey(at);
  return {
    sealed: bets.sealed.some((b) => betKey(b) === front),
    here: bets.open.find((b) => betKey(b) === front),
    opened: bets.open.find((b) => betKey(b) !== front && waited.has(betKey(b)) && !shut.has(betKey(b))),
  };
}
