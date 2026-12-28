/**
 * The film filling the phone, turned sideways. The button that asks for it stands in a head, the film lies far below
 * in a card or a page: the film in front says here that it can be turned. Whether they asked for it, or closed it, stands
 * here too, so that the next option of a choice comes up the same way.
 */
import { useSyncExternalStore } from 'react';

let front: (() => void) | undefined;
let asked = false;
/** closed while the phone is still sideways */
let shut = false;
const listeners = new Set<() => void>();
const changed = () => { for (const f of listeners) f(); };
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => { listeners.delete(f); };
};

export function ask(on: boolean): void {
  asked = on;
  if (on) shut = false;
  changed();
}
export function close(sideways: boolean): void {
  asked = false;
  shut = sideways;
  changed();
}

export function offerTurn(turn: () => void): () => void {
  front = turn;
  changed();
  return () => {
    if (front !== turn) return;
    front = undefined;
    changed();
    // No film is left in front (another one takes its place at once): the next one does not start out turned.
    setTimeout(() => { if (!front) close(false); }, 0);
  };
}

export const useAsked = () => useSyncExternalStore(subscribe, () => asked);
export const useShut = () => useSyncExternalStore(subscribe, () => shut);
/** what turns the film in front; nothing where there is none */
export const useTurn = () => useSyncExternalStore(subscribe, () => front);
