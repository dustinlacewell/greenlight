/** Once in each five hours, when the plan runs out before they are reset, the director is told: it plans the rest of them itself. */
import { readFileSync } from 'node:fs';
import { keptAllowance, type KeptAllowance } from '../allowance/file.ts';
import { runsOut, runsOutWords } from '../allowance/words.ts';
import { writeWhole } from '../write/atomic.ts';
import { QUIET } from './hour.ts';
import { ownFile } from './keep.ts';

const LOOK = 60_000;
/** The time of the reset is told a little differently from one answer to the next. */
const SAME = 3600_000;

/** `told`: the reset of the five hours it was told of last. Pure. */
export const isDue = (now: KeptAllowance, told: number | undefined): boolean => runsOut(now) && !(told !== undefined && Math.abs(now.five!.resets - told) < SAME);

const toldFile = (root: string) => ownFile(root, 'five.json');
function lastTold(root: string): number | undefined {
  try { const { resets } = JSON.parse(readFileSync(toldFile(root), 'utf8')) as { resets?: unknown }; return typeof resets === 'number' ? resets : undefined; } catch { return undefined; }
}

interface Fives { root: string; tell(words: string): void; look?: number; now?: () => number }
/** Returns what ends it. */
export function keepTheFive({ root, tell, look = LOOK, now = Date.now }: Fives): () => void {
  const watch = setInterval(() => {
    const known = keptAllowance(root, now());
    if (!known?.five || !isDue(known, lastTold(root))) return;
    // Written first: what cannot be handed over is not tried again every minute.
    writeWhole(toldFile(root), `${JSON.stringify({ resets: known.five.resets })}\n`);
    tell(runsOutWords(known.five, known.at, QUIET));
  }, look);
  return () => clearInterval(watch);
}
