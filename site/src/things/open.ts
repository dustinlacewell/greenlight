/**
 * Opens a thing over the page one is on. The page below keeps its address, its scroll and its half typed words; Back
 * closes what is opened, one step at a time.
 */
import { useMemo, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { address, go, subscribe } from '../route.ts';
import { pageOf, thingIn, withThing, type Thing } from './thing.ts';

/** How many things were opened one from the other, since the page. */
interface Step { opened?: number; over?: boolean }
const step = () => history.state as Step | null;
const depth = (): number => step()?.opened ?? 0;

/** Made inside the tap: a phone lets a film sound only then. */
export function open(thing: Thing): void {
  // A thing that came with the link itself has no page before it to go back to. What is opened over it goes back to it.
  const linked = !!thingIn(address()) && depth() === 0;
  flushSync(() => go(withThing(address(), thing), false, { opened: linked ? 0 : depth() + 1, over: true }));
}

/** Another one in the place of this one, such as another version: Back does not walk through them. */
export const swap = (thing: Thing): void => flushSync(() => go(withThing(address(), thing), true, history.state));

/** To the page below, from however deep. */
export function close(): void {
  if (depth() > 0) history.go(-depth());
  else go(pageOf(address()), true);
}

/** One step: to the thing it was opened from, or to the page. */
export function back(): void {
  if (depth() > 0 || step()?.over) history.back();
  else close();
}

export function useOpened(): Thing | undefined {
  const url = useSyncExternalStore(subscribe, address);
  return useMemo(() => thingIn(url), [url]);
}
