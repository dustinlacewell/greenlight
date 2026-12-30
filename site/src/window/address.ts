/**
 * A window that lies over a page stands in the address of that page, `?settings=accounts`: Back closes it, and a link can
 * be sent. The page below stays as it is (things/thing.ts takes these parts out of its address).
 */
import { useSyncExternalStore } from 'react';
import { address, go, subscribe } from '../route.ts';

/** `name`: its part of the address. What stands behind it says what the window shows. */
export function windowNamed(name: string) {
  /** The same address with the window at `shows`, or without the window. Pure. */
  function put(url: string, shows?: string): string {
    const cut = url.indexOf('?');
    const page = cut < 0 ? url : url.slice(0, cut);
    const rest = (cut < 0 ? '' : url.slice(cut + 1)).split('&').filter((part) => part && !part.startsWith(`${name}=`));
    if (shows) rest.push(`${name}=${encodeURIComponent(shows)}`);
    return rest.length ? `${page}?${rest.join('&')}` : page;
  }
  /** What is open; nothing while the window is closed. Pure. */
  const read = (url: string): string | undefined => new URLSearchParams(url.includes('?') ? url.slice(url.indexOf('?')) : '').get(name) ?? undefined;
  const opened = () => (history.state as Record<string, boolean> | null)?.[name] === true;
  return {
    put, read,
    open(shows: string): void { if (read(address()) === undefined) go(put(address(), shows), false, { ...history.state, [name]: true }); },
    /** Another one in the place of this: Back does not walk through them. */
    show(shows: string): void { go(put(address(), shows), true, history.state); },
    close(): void {
      if (read(address()) === undefined) return;
      // Opened by a link, it has no page before it to go back to.
      if (opened()) history.back();
      else go(put(address()), true);
    },
    use: (): string | undefined => useSyncExternalStore(subscribe, () => read(address())),
  };
}
