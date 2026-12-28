/** The name of a day over the first thing of it: "Today", "Yesterday", "Fri 25 Dec". */
import type { ReactNode } from 'react';
import { day } from '../ui/format.ts';

export function dayHeads<T>(all: T[], key: (t: T) => string, ts: (t: T) => number): Record<string, ReactNode> {
  const out: Record<string, ReactNode> = {};
  let last = '';
  for (const t of all) {
    const name = ts(t) ? day(ts(t)) : 'No day';
    if (name !== last) out[key(t)] = <h3 className="day-head">{name}</h3>;
    last = name;
  }
  return out;
}
