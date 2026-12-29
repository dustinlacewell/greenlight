/** What was sent and is not yet written down at the server. It stands in the browser, so that a closed page loses nothing. */
import { useSyncExternalStore } from 'react';
import type { Point } from '../../shared/director.ts';
import { keep, kept } from '../deck/kept.ts';

export interface Outgoing { id: string; words: string; /** the message it replies to */ to?: string; on?: Point; pictures?: string[]; wrong?: string }
const NAME = 'director.outbox';
let all: Outgoing[] = kept<Outgoing[]>(NAME, []);
const listeners = new Set<() => void>();
function put(next: Outgoing[]): void {
  all = next;
  keep(NAME, next.length ? next : undefined);
  for (const f of listeners) f();
}
export const outbox = {
  all: () => all,
  add: (one: Outgoing) => put([...all, one]),
  drop: (id: string) => put(all.filter((o) => o.id !== id)),
  mark: (id: string, wrong?: string) => put(all.map((o) => (o.id === id ? { ...o, wrong } : o))),
};
const listen = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const useOutbox = () => useSyncExternalStore(listen, outbox.all);

/** The name of a message, made here so that sent twice it is written once. */
export const messageId = () => `m-${[...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
