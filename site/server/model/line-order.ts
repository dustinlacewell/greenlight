/** The places in the line of the card as the page shows them (docs/formats/card-line.md). Pure. */
import { type Class, classOf, inOrder as byTurn } from '../../../core/rules/line.ts';

export interface Ticket {
  key: string; who: string; what: string; pid: number; class: Class;
  /** epoch milliseconds */ came: number; since?: number;
}

/** The order is the command's own rule (core/rules/line.ts), which counts in seconds. */
export const inOrder = (tickets: Ticket[], now: number): Ticket[] =>
  byTurn(tickets.map((t) => ({ key: t.key, class: t.class, came: t.came / 1000, own: t })), now / 1000).map((t) => t.own);

/** An older line writes no class, but the seconds it guesses. A program inside the turn of another has a class of its own there, and is no place in the line. */
const CLASSES: unknown[] = ['quick', 'ordinary', 'behind'] satisfies Class[];

/** What a program has written into its place in the line, or into `holder` while it draws. `key`: the name of its ticket. */
export function readTicket(key: string, raw: string): Ticket | undefined {
  try {
    const d = JSON.parse(raw);
    const pid = typeof d.process === 'number' ? d.process : Number(/^\d+-(\d+)-/.exec(key || String(d.ticket ?? ''))?.[1]);
    const its = d.class ?? classOf(d.guess, !!d.behind);
    if (typeof d.who !== 'string' || typeof d.came !== 'number' || !pid || d.over || d.left || !CLASSES.includes(its)) return;
    return { key: key || String(d.ticket), who: d.who, what: String(d.what ?? ''), pid, class: its, came: d.came * 1000, since: typeof d.since === 'number' ? d.since * 1000 : undefined };
  } catch { return; }
}
