/** What is asked of the server, one after the other: the most wanted first, each thing once, and only a few at a time. Pure, but for the asking itself. */
export interface Row {
  /** `rank`: the lower the sooner. Asked again, it only moves forward. */
  want: (key: string, rank: number, ask: () => Promise<void>) => void;
}

export function row(atOnce: number): Row {
  const waiting = new Map<string, { rank: number; ask: () => Promise<void> }>();
  const asked = new Set<string>();
  let running = 0;
  const next = () => {
    while (running < atOnce && waiting.size) {
      const [key, { ask }] = [...waiting].reduce((a, b) => (b[1].rank < a[1].rank ? b : a));
      waiting.delete(key);
      asked.add(key);
      running++;
      void ask().catch(() => {}).finally(() => { running--; next(); });
    }
  };
  return {
    want(key, rank, ask) {
      if (asked.has(key)) return;
      const there = waiting.get(key);
      if (!there) waiting.set(key, { rank, ask }); else there.rank = Math.min(there.rank, rank);
      // Those that are wanted in one breath are weighed against each other first.
      queueMicrotask(next);
    },
  };
}
