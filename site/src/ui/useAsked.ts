/**
 * What the server says at an address, asked again every so often and only while the page is looked at. What was heard
 * last stands at once when one comes back, and stays until the new has come. `again`: ask at once when this changes.
 */
import { useEffect, useRef, useState } from 'react';

interface Heard { tag: string; got: unknown }
const heard = new Map<string, Heard>();
const KEEP = 60;

function hold(url: string, next: Heard) {
  heard.delete(url);
  heard.set(url, next);
  if (heard.size > KEEP) heard.delete(heard.keys().next().value!);
}

/** `none`: there is nothing at this address. `lost`: the server did not answer. */
export interface Asked<T> { got?: T; lost: boolean; none: boolean }

export function useAsked<T>(url: string | undefined, { every, again }: { every?: number; again?: unknown } = {}): Asked<T> {
  const [, told] = useState(0);
  const [state, setState] = useState<{ url?: string; lost: boolean; none: boolean }>({ lost: false, none: false });
  const ask = useRef<() => void>(undefined);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    let due: ReturnType<typeof setTimeout> | undefined;
    ask.current = async () => {
      clearTimeout(due);
      if (document.hidden) return;
      try {
        const answer = await fetch(url);
        if (!alive) return;
        if (answer.status !== 404 && !answer.ok) throw new Error(String(answer.status));
        const tag = answer.headers.get('etag') ?? '';
        const got = answer.ok ? await answer.json() : undefined;
        if (!alive) return;
        const before = heard.get(url);
        if (got && (!before || !tag || before.tag !== tag)) { hold(url, { tag, got }); told((n) => n + 1); }
        setState((s) => (s.url === url && !s.lost && s.none === !got ? s : { url, lost: false, none: !got }));
      } catch { if (alive) setState({ url, lost: true, none: false }); }
      if (alive && every) { clearTimeout(due); due = setTimeout(() => ask.current?.(), every); }
    };
    const seen = () => { if (!document.hidden) ask.current?.(); };
    ask.current();
    document.addEventListener('visibilitychange', seen);
    return () => { alive = false; ask.current = undefined; clearTimeout(due); document.removeEventListener('visibilitychange', seen); };
  }, [url, every]);
  const first = useRef(true);
  useEffect(() => { if (first.current) first.current = false; else ask.current?.(); }, [again]);
  const mine = state.url === url;
  return { got: url ? heard.get(url)?.got as T | undefined : undefined, lost: mine && state.lost, none: mine && state.none };
}
