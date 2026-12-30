/**
 * The settings window stands in the address of the page it lies over, `?settings=accounts`: Back closes it, and a link can
 * be sent. The page below stays as it is (things/thing.ts takes this part out of its address).
 */
import { useSyncExternalStore } from 'react';
import { production } from '../production.ts';
import { address, go, subscribe } from '../route.ts';

const NAME = 'settings';
/** The settings change what runs on this computer: a site for reading only has none. */
export const HAS_SETTINGS = !production.readonly;

/** The same address with the window at this category, or without the window. Pure. */
export function withSettings(url: string, category?: string): string {
  const cut = url.indexOf('?');
  const page = cut < 0 ? url : url.slice(0, cut);
  const rest = (cut < 0 ? '' : url.slice(cut + 1)).split('&').filter((part) => part && !part.startsWith(`${NAME}=`));
  if (category) rest.push(`${NAME}=${encodeURIComponent(category)}`);
  return rest.length ? `${page}?${rest.join('&')}` : page;
}
/** Which category is open; nothing while the window is closed. Pure. */
export const settingsIn = (url: string): string | undefined =>
  new URLSearchParams(url.includes('?') ? url.slice(url.indexOf('?')) : '').get(NAME) ?? undefined;

const opened = () => (history.state as { settings?: boolean } | null)?.settings === true;
export function openSettings(category = 'accounts'): void {
  if (settingsIn(address()) === undefined) go(withSettings(address(), category), false, { ...history.state, settings: true });
}
/** Another category in the place of this one: Back does not walk through them. */
export const showCategory = (category: string): void => go(withSettings(address(), category), true, history.state);
export function closeSettings(): void {
  if (settingsIn(address()) === undefined) return;
  // Opened by a link, it has no page before it to go back to.
  if (opened()) history.back();
  else go(withSettings(address()), true);
}

export const useSettings = (): string | undefined => useSyncExternalStore(subscribe, () => (HAS_SETTINGS ? settingsIn(address()) : undefined));
