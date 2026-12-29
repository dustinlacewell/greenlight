/** What the browser is told to fetch together with the page itself, before the page's own code has come. */
import { setTimeout as after } from 'node:timers/promises';
import type { Shot } from '../../shared/effort.ts';
import { firstAsked, standsAlone } from '../../shared/early.ts';
import { newAddress } from '../../shared/old-addresses.ts';
import { thumbUrl } from '../../shared/thumb.ts';

/** The page itself never waits long for a picture's name: without it the browser asks a little later. */
const PATIENCE = 40;

/** `topOf`: the picture on top of a day's page. */
export async function earlyLinks(url: URL, topOf: (day: string) => Promise<Shot | undefined>): Promise<string> {
  const day = standsAlone(url.pathname) && !url.search ? /^\/day\/([^/]+)$/.exec(newAddress(url.pathname))?.[1] : undefined;
  const top = day && await Promise.race([topOf(day).catch(() => undefined), after(PATIENCE, undefined)]);
  return [`<${firstAsked(url.pathname)}>; rel=preload; as=fetch; crossorigin`,
    ...(top && top.kind !== 'audio' ? [`<${thumbUrl(top.path, top.mtime)}>; rel=preload; as=image; fetchpriority=high`] : [])].join(', ');
}
