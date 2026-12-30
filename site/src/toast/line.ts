/**
 * The connection, told once for the whole page however many lines it holds to the server. A line that comes back within
 * a moment was never lost for who is looking: a server that starts anew, a phone that wakes.
 */
import type { Toasts } from './toasts.ts';

const KEY = 'line';
export const GRACE = 1500;

export function makeLine(toasts: Toasts) {
  const lost = new Set<string>();
  let waits: ReturnType<typeof setTimeout> | undefined;
  /** it was told that the line is gone, also if they put that away */
  let told = false;

  /** `closed`: nobody listens on that line any more, which says nothing about the server */
  return function line(of: string, is: 'open' | 'lost' | 'closed'): void {
    if (is === 'lost') lost.add(of); else lost.delete(of);
    if (lost.size) {
      if (told || waits) return;
      waits = setTimeout(() => {
        waits = undefined;
        told = true;
        toasts.tell(KEY, { words: 'Offline. Reconnecting…', kind: 'waits', stands: true });
      }, GRACE);
      return;
    }
    clearTimeout(waits);
    waits = undefined;
    if (!told) return;
    told = false;
    if (is === 'open') toasts.tell(KEY, { words: 'Back online' }); else toasts.drop(KEY);
  };
}
