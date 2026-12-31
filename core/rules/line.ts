/** Who comes next at something there is only one of. Plain sums on plain data: no files, no clock. All times in seconds. Its twin stands in card/client/greenlight_card.py. */

export type Class = 'quick' | 'ordinary' | 'behind';
/** `key`: its name in the folder of the line, which nobody else has. */
export interface Ticket { key: string; class: Class; came: number }

/** Whoever says that their turn takes at most so long goes before the others. */
export const QUICK = 30;
/** An ordinary ticket that has waited so long stands with the quick ones, or an unending row of those would shut it out for ever. */
export const PATIENCE = 600;

/** `said`: the seconds a maker says their turn will take, as they typed it: a plain number, for the two languages read all others differently. */
export function classOf(said: unknown, behind = false): Class {
  const seconds = /^[\d.eE+ -]+$/.test(`${said}`) ? Number(said) : 0;
  return behind ? 'behind' : seconds > 0 && seconds <= QUICK ? 'quick' : 'ordinary';
}

/** Also for a ticket far ahead of the clock: it came before somebody set that back. */
const rank = (t: Ticket, now: number): number => (t.class === 'behind' ? 2 : t.class === 'quick' || Math.abs(now - t.came) >= PATIENCE ? 0 : 1);

/** The highest class first, and in it the one that came first. */
export const inOrder = <T extends Ticket>(tickets: readonly T[], now: number): T[] =>
  tickets.toSorted((a, b) => rank(a, now) - rank(b, now) || a.came - b.came || (a.key < b.key ? -1 : 1));
