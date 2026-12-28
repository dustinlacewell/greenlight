/**
 * One name for one thing that is sent, kept until the server has said yes: the same words sent again after a failure
 * carry the same name, and the server writes them once.
 */
import { newId } from './deck/new-id.ts';

const KEY = 'greenlight.tries';
const HOUR = 3600_000;
const MOST = 20;
type Tries = Record<string, { id: string; at: number }>;

/** Those still worth keeping, the newest last. Pure. */
export const living = (all: Tries, now: number): Tries =>
  Object.fromEntries(Object.entries(all).filter(([, t]) => now - t.at < HOUR).slice(-MOST));

let spare: Tries = {};
function all(): Tries {
  try { return living(JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? spare, Date.now()); } catch { return living(spare, Date.now()); }
}
function put(next: Tries): void {
  spare = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* kept in the page */ }
}

export function tryOf(what: string): string {
  const known = all();
  const id = known[what]?.id ?? newId();
  put(living({ ...known, [what]: { id, at: Date.now() } }, Date.now()));
  return id;
}
export function tried(what: string): void {
  const { [what]: _, ...others } = all();
  put(others);
}
