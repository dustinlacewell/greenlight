/** The rows of the bell, and what has been read. What is read here is read at once, and told to the server in one go. */
import { useLayoutEffect, useSyncExternalStore } from 'react';
import { noticesOf, unreadIn, type Notice, type ReadMarks, type ReadRequest } from '../../shared/notices.ts';
import type { State } from '../../shared/types.ts';
import { post } from '../api.ts';
import { production } from '../production.ts';
import { DIRECTORS_PAGE, isDirectors } from './lead.ts';
import { threadsIn } from '../threads/useThreads.ts';
import { subscribe as subscribeRoute } from '../route.ts';
import { useHere } from '../things/here.tsx';

type Read = ReadRequest['read'];
/** read here, and not yet in what the server sends */
let here: Record<string, number> = {};
let toTell: Read = [];
let wait: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

async function tell(): Promise<void> {
  wait = undefined;
  const now = toTell;
  toTell = [];
  // Not told now, it is told with the next.
  try { await post('read', { read: now }); } catch { toTell = [...now, ...toTell]; }
}
export function read(rows: Read): void {
  const fresh = rows.filter((r) => !(r.key in here));
  if (!fresh.length || production.readonly) return;
  here = { ...here, ...Object.fromEntries(fresh.map((r) => [r.key, r.ts])) };
  toTell.push(...fresh);
  wait ??= setTimeout(() => void tell(), 250);
  for (const f of listeners) f();
}

interface Told { rows: Notice[]; count: number; unread: Set<string> }
let last: { film: State; here: object; told: Told } | undefined;
function toldBy(film: State): Told {
  if (last?.film === film && last.here === here) return last.told;
  const marks: ReadMarks = { since: film.bell.since, read: { ...film.bell.read, ...here } };
  const rows = noticesOf({ threads: threadsIn(film), waiting: film.waiting, director: film.director, name: production.patron, marks });
  const told = { rows, count: unreadIn(rows), unread: new Set(rows.filter((n) => n.unread).flatMap((n) => n.tells.map((t) => t.key))) };
  last = { film, here, told };
  return told;
}

export function useNotices(): Told & { read: typeof read } {
  const { film } = useHere();
  useSyncExternalStore(subscribe, () => here);
  return { ...toldBy(film), read };
}

/** On the director's own page nothing rings for what stands before their eyes: it is read as it comes. */
export function useDirectorRead(): void {
  const { rows } = useNotices();
  const there = useSyncExternalStore(subscribeRoute, () => location.pathname === DIRECTORS_PAGE);
  useLayoutEffect(() => {
    if (!there) return;
    const look = () => { if (document.visibilityState === 'visible') read(rows.filter((n) => n.unread && isDirectors(n)).flatMap((n) => n.tells)); };
    look();
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, [there, rows]);
}
