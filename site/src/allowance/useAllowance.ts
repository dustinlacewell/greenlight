/** Asks the site again every few minutes, and when the page comes back into sight. One question for all who show it. */
import { useSyncExternalStore } from 'react';
import type { Allowance } from '../../../core/rules/pace.ts';

const EVERY = 5 * 60_000;
export interface Known { allowance?: Allowance; /** when it was told, in epoch milliseconds */ at: number }

let known: Known = { at: 0 };
const heard = new Set<() => void>();
let beat: ReturnType<typeof setInterval> | undefined;

async function look(): Promise<void> {
  if (document.hidden) return;
  try {
    const answer = await fetch('/api/allowance');
    if (!answer.ok) return;
    known = { ...(await answer.json() as Pick<Known, 'allowance'>), at: Date.now() };
    heard.forEach((tell) => tell());
  } catch { /* the site is away: the rail says so */ }
}
function listen(tell: () => void): () => void {
  heard.add(tell);
  if (!beat) {
    beat = setInterval(look, EVERY);
    document.addEventListener('visibilitychange', look);
    if (Date.now() - known.at > EVERY) void look();
  }
  return () => {
    heard.delete(tell);
    if (heard.size) return;
    clearInterval(beat);
    beat = undefined;
    document.removeEventListener('visibilitychange', look);
  };
}
export const useAllowance = (): Known => useSyncExternalStore(listen, () => known, () => known);
