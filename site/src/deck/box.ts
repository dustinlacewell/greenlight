/** The one outbox of this phone: its storage, its way to the server, and the moments at which it sends. */
import { useEffect, useSyncExternalStore } from 'react';
import type { Reply } from '../../shared/types.ts';
import { bring, settle, sweepPictures } from '../pictures/bring.ts';
import { outbox, type Store } from './outbox.ts';

export { newId } from './new-id.ts';

const KEY = 'greenlight.replies';
export const UNDO_MS = 10_000;

/** Storage that is full or shut off must not stop a tap: then it is held in the page. */
let spare: string | null = null;
const store: Store = {
  get: () => { try { return localStorage.getItem(KEY) ?? spare; } catch { return spare; } },
  set: (value) => { spare = value; try { localStorage.setItem(KEY, value); } catch { /* kept in the page */ } },
};

const picturesOf = (r?: Reply): string[] => [...(r?.pictures ?? []), ...(r?.drawn ?? []).flatMap((d) => d.pictures ?? [])];

/** The words name only pictures that the server has. */
async function withPictures(reply: Reply): Promise<Reply> {
  const came = new Set(await bring(picturesOf(reply)));
  const those = (ids?: string[]) => ids?.filter((id) => came.has(id));
  return { ...reply, pictures: those(reply.pictures), drawn: reply.drawn?.map((d) => ({ ...d, pictures: those(d.pictures) })) };
}

/** `keepalive`: the request lives on when the page is closed. */
async function send(whole: Reply): Promise<boolean> {
  const pictures = picturesOf(whole);
  const reply = pictures.length ? await withPictures(whole) : whole;
  const answer = await fetch('/api/answer', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(reply),
    keepalive: true, signal: AbortSignal.timeout(30_000) });
  const has = answer.ok && ((await answer.json()) as { done?: string }).done === reply.id;
  if (has) settle(pictures.filter((id) => !picturesOf(box.held()).includes(id)));
  return has;
}

const listeners = new Set<() => void>();
let version = 0;
export const box = outbox(store, send, () => {
  version++;
  for (const f of listeners) f();
  // While Undo stands its pictures are on their way already, so that Send is short.
  void bring(picturesOf(box.held())).catch(() => {});
});
/** Cards answered since the page was opened: gone at once, before the server's words say so. */
export const answered = new Set<string>();

/** Renders again when the outbox changes. */
export const useBox = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, () => version);

/** Sends what is left from before, and sends again whenever there is a chance. Used once, by the app. */
export function useSending() {
  useEffect(() => {
    void sweepPictures(store.get() ?? '');
    box.release();
    void box.flush();
    const seen = () => { if (document.hidden) void box.leave(); else void box.flush(); };
    const leave = () => void box.leave();
    const again = () => void box.flush();
    document.addEventListener('visibilitychange', seen);
    window.addEventListener('pagehide', leave);
    window.addEventListener('online', again);
    const timer = setInterval(again, 8_000);
    return () => {
      document.removeEventListener('visibilitychange', seen);
      window.removeEventListener('pagehide', leave);
      window.removeEventListener('online', again);
      clearInterval(timer);
    };
  }, []);
}

/** A card of options is whole when it is sent: it is held, so that Undo takes all of it back, and then it goes. */
export function sendCard(reply: Reply): void {
  box.hold(reply);
  answered.add(reply.card);
  setTimeout(() => box.release(reply.id), UNDO_MS);
}
/** a card that Judge is to put in front, when an address asked for it */
export const wanted = { card: '' };

