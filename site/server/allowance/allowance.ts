/** The allowance as the site knows it: asked for when a page wants it, at most every few minutes, and once for all pages. */
import type { Allowance } from '../../../core/rules/pace.ts';

const FRESH = 5 * 60_000;
/** A number that could not be asked for anew is shown for so long. */
const OLD = 60 * 60_000;

/** `keep`: is handed each new answer. `whose`: the account in use; the numbers of another one are forgotten at once. */
export function allowance(ask: () => Promise<Allowance | undefined>, now = Date.now, keep: (known: Allowance) => void = () => {}, whose: () => string = () => '') {
  let known: Allowance | undefined;
  let [asked, answered] = [-Infinity, -Infinity];
  let going: Promise<void> | undefined;
  let of = whose();
  function hold(known: Allowance): void {
    try { keep(known); } catch (e) { console.error('the allowance was not kept:', (e as Error).message); }
  }
  async function look(): Promise<void> {
    try {
      const told = await ask();
      if (whose() !== of) return;
      known = told;
      answered = now();
      if (known) hold(known);
    } catch { /* what was known before holds for a while */ }
    asked = now();
  }
  /** `fresh`: an answer younger than that, in ms, is good enough */
  return async (fresh = FRESH): Promise<Allowance | undefined> => {
    if (whose() !== of) { of = whose(); known = undefined; asked = answered = -Infinity; await going; }
    if (going || now() - asked >= fresh) await (going ??= look().finally(() => { going = undefined; }));
    return now() - answered < OLD ? known : undefined;
  };
}
