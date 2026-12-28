/** What the patron has not looked at yet. It goes dark when they open it, not when a clock says so. */
import { useCallback, useEffect, useState } from 'react';
import type { State } from '../shared/types.ts';
import type { Index } from './film-index.ts';

const KEY = 'greenlight.seen';
interface Seen { since: number; things: Record<string, number> }

function load(): Seen {
  try {
    const held = JSON.parse(localStorage.getItem(KEY) ?? '') as Seen;
    if (held.since && held.things) return held;
  } catch { /* first visit */ }
  const first = { since: Date.now() - 45 * 60_000, things: {} };
  keep(first);
  return first;
}

const keep = (seen: Seen) => {
  try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch { /* private window */ }
};

/** An answer to their words is new until it has stood before their eyes once. `key` names the answer. */
export function isUnseen(key: string, ts: number): boolean {
  const held = load();
  return ts > Math.max(held.since, held.things[key] ?? 0);
}

/**
 * The mark of one answer, for the element it is written in. It stays as long as that element does; the answer counts
 * as seen when the element has been in sight for a moment, so one below the fold or in a shut list stays new.
 */
export function useUnseen(key: string, ts: number) {
  const [fresh] = useState(() => isUnseen(key, ts));
  const ref = useCallback((el: HTMLElement | null) => {
    if (!el || !fresh) return;
    let wait: ReturnType<typeof setTimeout> | undefined;
    const sight = new IntersectionObserver(([at]) => {
      clearTimeout(wait);
      if (!at.isIntersecting) return;
      wait = setTimeout(() => {
        if (document.visibilityState !== 'visible') return;
        const held = load();
        keep({ ...held, things: { ...held.things, [key]: ts } });
      }, 1200);
    }, { threshold: 0.9 });
    sight.observe(el);
    return () => { clearTimeout(wait); sight.disconnect(); };
  }, [key, ts, fresh]);
  return { fresh, ref };
}

/** The newest moment anything happened to each thing: something said about it, or a new picture. */
export function latest(film: State, index: Index): Map<string, number> {
  const out = new Map<string, number>();
  const note = (id: string, ts: number) => out.set(id, Math.max(out.get(id) ?? 0, ts));
  // News is what they can watch: what was shown to them, or a new picture. The crew's paper lights nothing.
  for (const e of film.entries) if (e.kind === 'shown') for (const id of e.links) note(id, e.ts);
  for (const s of index.shots) for (const m of s.media) note(s.id, m.mtime);
  return out;
}

export function useSeen(film: State, index: Index, open: string) {
  const [seen, setSeen] = useState(load);
  const news = latest(film, index);
  const own = news.get(open) ?? 0;
  const [before, setBefore] = useState<{ id: string; ts: number }>({ id: '', ts: 0 });

  // What was new when the thing was opened stays marked while it is looked at.
  useEffect(() => {
    setSeen((old) => {
      setBefore((b) => (b.id === open ? b : { id: open, ts: Math.max(old.since, old.things[open] ?? 0) }));
      if (own <= (old.things[open] ?? 0)) return old;
      // What is stored is newer: the marks of answers are written there beside these.
      const next = { ...old, things: { ...old.things, ...load().things, [open]: own } };
      keep(next);
      return next;
    });
  }, [open, own]);

  const isNew = useCallback((id: string): boolean => {
    const ids = [...(index.within(id) ?? [])];
    return ids.some((x) => (news.get(x) ?? 0) > Math.max(seen.since, seen.things[x] ?? 0));
  }, [index, news, seen]);
  return { isNew, sinceOpen: before.id === open ? before.ts : Infinity };
}
export type Seenness = ReturnType<typeof useSeen>;
