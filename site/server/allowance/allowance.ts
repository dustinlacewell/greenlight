/** The allowance as the site knows it: asked for when a page wants it, at most every few minutes, and once for all pages. */
import type { Allowance } from '../../shared/allowance.ts';

const FRESH = 5 * 60_000;
/** A number that could not be asked for anew is shown for so long. */
const OLD = 60 * 60_000;

export function allowance(ask: () => Promise<Allowance | undefined>, now = Date.now) {
  let known: Allowance | undefined;
  let [asked, answered] = [-Infinity, -Infinity];
  let going: Promise<void> | undefined;
  async function look(): Promise<void> {
    try {
      known = await ask();
      answered = now();
    } catch { /* what was known before holds for a while */ }
    asked = now();
  }
  return async (): Promise<Allowance | undefined> => {
    if (going || now() - asked >= FRESH) await (going ??= look().finally(() => { going = undefined; }));
    return now() - answered < OLD ? known : undefined;
  };
}
