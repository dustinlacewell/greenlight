/** What the server can say about a film or a sound before it is played. Asked once, and told to all who wait for it. */
import { useEffect, useState } from 'react';

const held = new Map<string, unknown>();
const asked = new Map<string, Promise<void>>();

function ask(url: string): Promise<void> {
  let going = asked.get(url);
  if (!going) {
    going = fetch(url).then(async (a) => {
      if (!a.ok) throw new Error(String(a.status));
      held.set(url, await a.json());
    }).catch(() => { asked.delete(url); });
    asked.set(url, going);
  }
  return going;
}

export function useFacts<T>(door: 'film' | 'wave', path: string | undefined): T | undefined {
  const url = path ? `/api/${door}?p=${encodeURIComponent(path)}` : '';
  const [, told] = useState(0);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    void ask(url).then(() => { if (alive) told((n) => n + 1); });
    return () => { alive = false; };
  }, [url]);
  return held.get(url) as T | undefined;
}
