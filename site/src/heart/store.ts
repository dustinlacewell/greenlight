/** The hearts as the page shows them: what the server sent, and over it the taps that are on their way. */
import { useSyncExternalStore } from 'react';
import type { Heart } from '../../shared/types.ts';
import { post } from '../api.ts';
import { heartOf } from './hearts.ts';
import { settledBy, type Tap } from './pending.ts';

const NOT_SAVED = 'Your heart was not saved. Please try again.';

let hearts: Heart[] = [];
let taps = new Map<string, Tap>();
let said = '';
let hushing: ReturnType<typeof setTimeout> | undefined;
const sending = new Set<string>();
const listeners = new Set<() => void>();
const tell = () => { for (const f of listeners) f(); };
const listen = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

const onServer = (path: string) => !!heartOf(hearts, path);
const isOn = (path: string) => taps.get(path)?.on ?? onServer(path);

/** With every state that comes. */
export function feed(next: Heart[] = []): void {
  hearts = next;
  taps = settledBy(taps, onServer, Date.now());
  tell();
}

export function say(words: string): void {
  clearTimeout(hushing);
  said = words;
  if (words) hushing = setTimeout(() => say(''), 6000);
  tell();
}

/** One request at a time for a piece; a tap made meanwhile is sent after it. */
async function send(path: string): Promise<void> {
  if (sending.has(path)) return;
  sending.add(path);
  for (let tap = taps.get(path); tap && tap.taken === undefined; tap = taps.get(path)) {
    const sent = tap;
    const saved = await post('heart', { file: path, on: sent.on }).then(() => true, () => false);
    if (taps.get(path) !== sent) continue;
    if (saved) taps.set(path, { on: sent.on, taken: Date.now() });
    else { taps.delete(path); say(NOT_SAVED); }
  }
  sending.delete(path);
  tell();
}

/** It fills at once and is saved behind that. */
export function press(path: string): void {
  taps.set(path, { on: !isOn(path) });
  tell();
  void send(path);
}

export const useHeart = (path = ''): boolean => useSyncExternalStore(listen, () => isOn(path), () => isOn(path));
export const useUnsaved = (): string => useSyncExternalStore(listen, () => said, () => said);
