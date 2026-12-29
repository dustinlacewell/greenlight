/** The page's only way to the server. The state is fetched anew when the server says it changed. */
import { useEffect, useState } from 'react';
import type { State } from '../shared/types.ts';
import { thumbUrl } from '../shared/thumb.ts';
import { follow } from './follow.ts';
import { feed } from './heart/store.ts';
import { bringUploads } from './shot/away.ts';
import { bring, settle } from './pictures/bring.ts';
import { reach } from './reach.ts';
import { tried, tryOf } from './tries.ts';

export function useFilm(): { film?: State; lost: boolean } {
  const [film, setFilm] = useState<State>();
  const [lost, setLost] = useState(false);
  useEffect(() => follow((next) => { feed(next.hearts); bringUploads(next.youtube); setFilm(next); }, setLost), []);
  return { film, lost };
}

let onWay = 0;
/** how many changes are on their way to the server */
export const posting = () => onWay;

const WORDS = ['note', 'comment', 'verdict', 'reference'];

/** Words go after the pictures they name, and under one name until they have arrived. */
export async function post<T = unknown>(path: 'op' | 'note' | 'comment' | 'read' | 'verdict' | 'reference' | 'heart' | 'cut' | 'folder', body: unknown): Promise<T> {
  if (!WORDS.includes(path)) return send(path, body);
  const pictures = (body as { pictures?: string[] }).pictures ?? [];
  const what = `${path} ${JSON.stringify(body)}`;
  const came = pictures.length ? { pictures: await bring(pictures) } : {};
  const data = await send<T>(path, { ...(body as object), ...came, try: tryOf(what) });
  tried(what);
  settle(pictures);
  return data;
}

async function send<T>(path: string, body: unknown): Promise<T> {
  onWay++;
  const answer = await reach(path, body).finally(() => { onWay--; });
  const data = await answer.json().catch(() => ({}));
  if (!answer.ok) throw new Error((data as { error?: string }).error ?? `the server said ${answer.status}`);
  return data as T;
}

export { thumbUrl };
const q = (path: string) => encodeURIComponent(path);
export const fileUrl = (path: string, v?: number) => `/api/file?p=${q(path)}${v ? `&v=${v}` : ''}`;
/** One still cut out of a sheet, with as many dots as it has there, up to `width`. */
export const cutUrl = (path: string, { x, y, w, h }: { x: number; y: number; w: number; h: number }, v?: number, width = 1280) =>
  `${thumbUrl(path, v, width)}&cell=${x},${y},${w},${h}`;
