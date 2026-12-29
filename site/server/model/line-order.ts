/** Who comes next on the card, as `greenlight` reckons it (src/greenlight/core/order.py): the page shows the same order. Pure. */
export interface Ticket {
  key: string; who: string; what: string; pid: number;
  /** epoch milliseconds */ came: number; since?: number;
  /** about so many seconds it will hold the card */ guess: number;
  /** gives way to all others */ behind: boolean;
  /** the tickets it has just stood aside for */ gave: string[];
}

const PATIENCE = 600_000;
const SHORTEST = 3;

export function inOrder(tickets: Ticket[], now: number): Ticket[] {
  const front = new Set(tickets.filter((t) => !t.behind).map((t) => t.key));
  const rank = (t: Ticket): number[] => {
    if (t.behind) return [2, 0, t.came, 0];
    const waited = now - t.came;
    const aside = t.gave.some((k) => front.has(k)) ? 1 : 0;
    return waited > PATIENCE ? [aside, 0, t.came, 0] : [aside, 1, -waited / 1000 / Math.max(SHORTEST, t.guess), t.came];
  };
  return tickets.map((t) => ({ t, r: rank(t) }))
    .sort((a, b) => { const i = a.r.findIndex((x, k) => x !== b.r[k]); return i < 0 ? 0 : a.r[i] - b.r[i]; }).map((x) => x.t);
}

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
