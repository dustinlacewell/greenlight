/** Which films are on YouTube, as the server last said it, for every player of the page. */
import { useSyncExternalStore } from 'react';
import type { Media, OnYoutube } from '../../shared/types.ts';
import { production } from '../production.ts';
import { showing, type Showing } from './showing.ts';

let uploads: Record<string, OnYoutube> = {};
const listeners = new Set<() => void>();
const listen = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

/** With every state that comes. */
export function bringUploads(next: Record<string, OnYoutube> = {}): void {
  uploads = next;
  for (const f of listeners) f();
}

export const showingNow = (m: Media): Showing => showing(m.kind, production.away, uploads[m.path]);
/** The same, and drawn anew when a film comes onto YouTube. */
export function useShowing(): (m: Media) => Showing {
  useSyncExternalStore(listen, () => uploads, () => uploads);
  return showingNow;
}
