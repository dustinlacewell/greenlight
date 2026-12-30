/**
 * What the site says in passing, in one place for all pages. A toast has a key: said again under the same key it changes
 * its words where it lies and is never there twice. It goes by itself when it was seen long enough, and a standing one
 * when what it tells of is over. Without React and without a page: Toasts.tsx draws it.
 */
export type Kind = 'done' | 'wrong' | 'waits';
export interface Told {
  words: string;
  /** done: a plain fact, also the default; wrong: it did not work; waits: it goes on by itself */
  kind?: Kind;
  act?: { name: string; do: () => void };
  /** it stays until `drop` */
  stands?: boolean;
}
export interface Toast extends Told { key: string; kind: Kind; /** on its way out, still drawn */ going?: boolean }

/** how long one is read, in ms: more where something can be pressed or went wrong */
const READ = { short: 4000, act: 7000, wrong: 9000 };
export const LEAVES = 180;
const MOST = 3;

const timeOf = (t: Told) => (t.kind === 'wrong' ? READ.wrong : t.act ? READ.act : READ.short);

export function makeToasts() {
  let list: readonly Toast[] = [];
  let held = false;
  const clocks = new Map<string, { left: number; since: number; timer?: ReturnType<typeof setTimeout> }>();
  const listeners = new Set<() => void>();
  const set = (next: readonly Toast[]) => { list = next; for (const f of listeners) f(); };

  const stopClock = (key: string) => { clearTimeout(clocks.get(key)?.timer); clocks.delete(key); };
  function run(key: string): void {
    const clock = clocks.get(key);
    if (!clock || held) return;
    clock.since = Date.now();
    clock.timer = setTimeout(() => drop(key), clock.left);
  }

  function tell(key: string, told: Told): void {
    const toast: Toast = { ...told, key, kind: told.kind ?? 'done' };
    stopClock(key);
    const here = list.some((t) => t.key === key && !t.going);
    const next = here ? list.map((t) => (t.key === key ? toast : t)) : [...list.filter((t) => t.key !== key), toast];
    // The oldest that would go anyway makes room.
    const over = next.filter((t) => !t.going).length > MOST ? next.find((t) => !t.going && !t.stands && t.key !== key) : undefined;
    set(next);
    if (!told.stands) { clocks.set(key, { left: timeOf(told), since: 0 }); run(key); }
    if (over) drop(over.key);
  }

  function drop(key: string): void {
    const gone = list.find((t) => t.key === key);
    if (!gone || gone.going) return;
    stopClock(key);
    const going = { ...gone, going: true };
    set(list.map((t) => (t === gone ? going : t)));
    setTimeout(() => { if (list.includes(going)) set(list.filter((t) => t !== going)); }, LEAVES);
  }

  /** Under the pointer, or behind another tab, no time passes. */
  function hold(is: boolean): void {
    if (is === held) return;
    held = is;
    for (const [key, clock] of clocks) {
      if (!is) { run(key); continue; }
      clearTimeout(clock.timer);
      clock.left = Math.max(1500, clock.left - (Date.now() - clock.since));
    }
  }

  return {
    tell, drop, hold,
    list: () => list,
    has: (key: string) => list.some((t) => t.key === key && !t.going),
    listen: (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; },
  };
}
export type Toasts = ReturnType<typeof makeToasts>;

export const toasts = makeToasts();
