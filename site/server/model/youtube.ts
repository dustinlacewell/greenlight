import type { OnYoutube } from '../../shared/types.ts';
import { production } from '../production.ts';
import { readYoutube, type Upload } from '../read/youtube.ts';
import type { Reader } from '../read/reader.ts';

/** The films that are on YouTube as they are now: a file whose size has changed since the upload is another film. Pure. */
export function onYoutube(uploads: Upload[], sizeOf: (path: string) => number | undefined): Record<string, OnYoutube> {
  return Object.fromEntries(uploads.filter((u) => sizeOf(u.path) === u.size).map(({ path, url, id, view }) => [path, { url, id, view }]));
}

/** Nothing where the production names no list. */
export function uploads(r: Reader, list = production.extras.youtube): Record<string, OnYoutube> | undefined {
  if (!list) return;
  const read = readYoutube(r.text(list));
  r.unread.push(...read.bad);
  return onYoutube(read.items, r.size);
}
