/** The places in the line of the card as the page shows them (docs/formats/card-line.md). Pure. */
import { line } from '../../../core/rules/order.ts';

export interface Ticket {
  key: string; who: string; what: string; pid: number;
  /** epoch milliseconds */ came: number; since?: number;
  /** about so many seconds it will hold the card */ guess: number;
  /** gives way to all others */ behind: boolean;
  /** the tickets it has just stood aside for */ gave: string[];
}

/** The order is the command's own rule (core/rules/order.ts), which counts in seconds. */
export const inOrder = (tickets: Ticket[], now: number): Ticket[] =>
  line(tickets.map((t) => ({ ticket: t.key, came: t.came / 1000, guess: t.guess, behind: t.behind, gave: t.gave, own: t })), now / 1000).map((p) => p.own);

/** What a program has written into its place in the line, or into `holder` while it draws. `key`: the name of its ticket. */
export function readTicket(key: string, raw: string): Ticket | undefined {
  try {
    const d = JSON.parse(raw);
    const pid = typeof d.process === 'number' ? d.process : Number(/^\d+-(\d+)-/.exec(key || String(d.ticket ?? ''))?.[1]);
    if (typeof d.who !== 'string' || typeof d.came !== 'number' || !pid || d.over || d.left) return;
    return {
      key: key || String(d.ticket), who: d.who, what: String(d.what ?? ''), pid, came: d.came * 1000, since: typeof d.since === 'number' ? d.since * 1000 : undefined,
      guess: typeof d.guess === 'number' ? d.guess : 45, behind: !!d.behind, gave: Array.isArray(d.gave) ? d.gave.map(String) : [],
    };
  } catch { return; }
}
