/** The short lines of what stands in view: asked for together, shown when they are there, never waited for. */
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { MOST_ASKS, type Ask, type Lines } from '../../shared/short.ts';
import { production } from '../production.ts';
import { reach } from '../reach.ts';

export type Want = Omit<Ask, 'id'>;
const GATHER = 250;
/** How long until it is asked again while a line is on its way; after the last it is let be. */
const AGAIN = [3_000, 5_000, 10_000, 20_000, 30_000];
/** After "Off" it is not asked for so long. */
const OFF = 60_000;

const got = new Map<string, string>();
/** what stands in view without a line, with how often it was asked */
const open = new Map<string, { want: Want; users: number; tries: number }>();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;
let offUntil = 0;
const tell = () => { for (const f of listeners) f(); };

function soon(ms: number): void {
  timer ??= setTimeout(() => { timer = undefined; void ask(); }, ms);
}
async function ask(): Promise<void> {
  if (Date.now() < offUntil || document.hidden) return;
  const some = [...open.entries()].filter(([, o]) => o.tries < AGAIN.length).slice(0, MOST_ASKS);
  if (!some.length) return;
  for (const [, o] of some) o.tries++;
  let told: Lines;
  try {
    const answer = await reach('short', { asks: some.map(([, o], i) => ({ ...o.want, id: String(i) })) });
    if (!answer.ok) return;
    told = await answer.json() as Lines;
  } catch { return; }
  if (told.off) { offUntil = Date.now() + OFF; return; }
  some.forEach(([mark], i) => {
    const line = told.lines[String(i)];
    if (line) { got.set(mark, line); open.delete(mark); }
  });
  tell();
  const left = [...open.values()].filter((o) => o.tries < AGAIN.length);
  // What has not been asked yet goes at once; what is on its way is looked for later.
  if (left.some((o) => !o.tries)) soon(GATHER);
  else if (told.wait && left.length) soon(AGAIN[Math.min(...left.map((o) => o.tries)) - 1]);
}

/** Another model: what stands here was written by the one before. */
export function forgetLines(): void {
  got.clear();
  offUntil = 0;
  for (const o of open.values()) o.tries = 0;
  tell();
  soon(GATHER);
}

/** Whether the element stands in view. `wanted`: else it is not watched. */
export function useSeen(wanted: boolean): [(el: Element | null) => void, boolean] {
  const [el, setEl] = useState<Element | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!wanted || !el || typeof IntersectionObserver === 'undefined') return;
    const watch = new IntersectionObserver((all) => setSeen(all[all.length - 1].isIntersecting));
    watch.observe(el);
    return () => watch.disconnect();
  }, [wanted, el]);
  return [useCallback((next: Element | null) => setEl(next), []), seen];
}

const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

/** The line for these words, once there is one. It is asked for only while they are in view, and not where nothing is wanted or the site only reads. */
export function useLine(want: Want | undefined, seen: boolean): string | undefined {
  const mark = want && !production.readonly ? JSON.stringify(want) : '';
  const line = useSyncExternalStore(subscribe, () => got.get(mark));
  useEffect(() => {
    if (!mark || !seen || got.has(mark)) return;
    const one = open.get(mark) ?? { want: JSON.parse(mark) as Want, users: 0, tries: 0 };
    one.users++;
    one.tries = 0;
    open.set(mark, one);
    soon(GATHER);
    return () => { if (!--one.users) open.delete(mark); };
  }, [mark, seen, line]);
  return line;
}
