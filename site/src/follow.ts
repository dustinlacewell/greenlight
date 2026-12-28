/**
 * Keeps the page's film as the server has it. It comes in two parts (shared/split.ts): the first is shown as soon as
 * it is here, the long words follow when the pictures in sight have come. Nothing is fetched twice for one version.
 */
import { standsAlone } from '../shared/early.ts';
import { join, type Words } from '../shared/split.ts';
import type { State } from '../shared/types.ts';
import { picturesStand } from './ui/picturesStand.ts';

type Part<T> = T & { v: string };

async function get<T>(path: string): Promise<Part<T>> {
  const answer = await fetch(path);
  if (!answer.ok) throw new Error(String(answer.status));
  return (await answer.json()) as Part<T>;
}

export function follow(show: (film: State) => void, lost: (is: boolean) => void): () => void {
  let held = '';
  let alive = true;
  let busy = false;
  let again = false;
  let events: EventSource | undefined;

  async function fetchFilm(): Promise<void> {
    // A day's own pictures have the line first.
    if (!held && standsAlone(location.pathname)) await picturesStand();
    const first = await get<State>('/api/state');
    if (!held && alive) {
      show(first);
      await picturesStand();
    }
    const words = await get<Words>('/api/words');
    const version = `${first.v} ${words.v}`;
    if (alive && version !== held) {
      held = version;
      show(join(first, words));
    }
  }
  /** One fetch at a time; what changes meanwhile is fetched after it. */
  async function load(): Promise<void> {
    if (busy) { again = true; return; }
    busy = true;
    try {
      do { again = false; await fetchFilm(); } while (again && alive);
      if (alive) lost(false);
    } catch {
      if (alive) lost(true);
    }
    busy = false;
  }
  function listen(): void {
    if (!alive) return;
    events = new EventSource('/api/events');
    events.onopen = () => lost(false);
    events.onmessage = (e) => { if (e.data !== held) void load(); };
    events.onerror = () => lost(true);
  }
  // A phone that wakes up may have a dead line without knowing it.
  const wake = () => { if (!document.hidden) void load(); };
  document.addEventListener('visibilitychange', wake);
  void load().finally(listen);
  return () => { alive = false; events?.close(); document.removeEventListener('visibilitychange', wake); };
}
