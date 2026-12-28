/** Puts what stands on its own between the messages of a talk, each at its moment. Pure. */
export interface Between<T> { ts: number; key: string; node: T }
export type Item<M, T> = { ts?: number; m: M; i: number } | Between<T>;

export function interleave<M extends { ts?: number }, T>(messages: M[], between: Between<T>[]): Item<M, T>[] {
  const waiting = [...between].sort((a, b) => a.ts - b.ts);
  const out: Item<M, T>[] = [];
  messages.forEach((m, i) => {
    while (waiting.length && m.ts !== undefined && waiting[0].ts < m.ts) out.push(waiting.shift()!);
    out.push({ ts: m.ts, m, i });
  });
  return [...out, ...waiting];
}
