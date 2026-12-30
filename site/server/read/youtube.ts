import type { Read } from '../../../core/formats/text.ts';

export interface Upload { path: string; url: string; size: number; id?: string; view?: string }
const HOSTS = ['youtube.com', 'www.youtube.com', 'youtu.be'];
const ID = /^[A-Za-z0-9_-]{11}$/;

/** The address, only if it is https on YouTube. It goes into the page as a link, so nothing else may pass. */
export function youtubeUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return;
  let url: URL;
  try { url = new URL(value); } catch { return; }
  return url.protocol === 'https:' && HOSTS.includes(url.hostname) && !url.port && !url.username && !url.password ? url.href : undefined;
}

function upload(path: string, value: unknown): Upload[] {
  const v = (value ?? {}) as Record<string, unknown>;
  const url = youtubeUrl(v.url);
  if (!url || typeof v.size !== 'number') return [];
  // The player in the page is built from the id alone, so an id of another shape does not count.
  const id = typeof v.id === 'string' && ID.test(v.id) ? v.id : undefined;
  return [{ path, url, size: v.size, id, view: typeof v.view === 'string' ? v.view : undefined }];
}

/** The list (docs/formats/youtube-list.md): film path -> { id, url, size, view }. Missing or half written: no film is on YouTube. */
export function readYoutube(text: string): Read<Upload> {
  if (!text.trim()) return { items: [], bad: [] };
  try {
    const all: unknown = JSON.parse(text.replace(/^\uFEFF/, ''));
    if (!all || typeof all !== 'object' || Array.isArray(all)) throw new Error('not a list by path');
    const items = Object.entries(all).flatMap(([path, v]) => upload(path, v));
    const lost = Object.keys(all).length - items.length;
    return { items, bad: lost ? [`the list of films on YouTube: ${lost} entries passed over`] : [] };
  } catch {
    return { items: [], bad: ['the list of films on YouTube could not be read'] };
  }
}
