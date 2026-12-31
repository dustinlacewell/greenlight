/**
 * The makers of one director's program and what reaches them (docs/formats/news.md): news between two steps, the pace
 * when it changes and again while too much is used, and the holding of one that sleeps until something wakes it. Clock and pause are handed in.
 */
import { setTimeout as sleepFor } from 'node:timers/promises';
import type { AtWork } from '../../shared/director.ts';
import type { NewsDisk } from './disk.ts';
import { isHot, paceForDirector, paceState, paceWords, type Pace } from './pace.ts';
import { departmentsOf, namedBy, putAway, runs, type Call } from './who.ts';
import { newsFor, type News } from './words.ts';

export interface Step { agent: string; calls: Call[] }
/** `background`: nobody's turn waits for it */
export interface End { agent: string; background: boolean; signal?: AbortSignal }

export interface Crew {
  /** After a step of a maker: what it is handed with what the step brought. */
  step(step: Step): string | undefined;
  /** A maker ends its turn. One that sleeps is held until something wakes it: the words that do, or nothing when it is let go. */
  ends(end: End): Promise<string | undefined>;
  /** What goes with the next words to the director while too much is used. `step`: after a step of its own, and then only now and then. */
  toDirector(when: 'words' | 'step'): string | undefined;
  /** The list of what is at work, with those marked that sleep. */
  mark(list: AtWork[]): AtWork[];
  /** Lets go of the one, or of all that are held. */
  release(agent?: string): void;
}

export interface CrewParts {
  disk: NewsDisk;
  /** whether a maker may be held now */
  may?(): boolean;
  /** somebody fell asleep, or is no more */
  changed?(): void;
  now?(): number;
  pause?(ms: number, signal?: AbortSignal): Promise<void>;
  /** in ms: how long one is held at most; how long no further call must come before it is woken; how often it is looked */
  most?: number; gather?: number; look?: number;
}

export const MOST = 55 * 60_000;
/** While too much is used, one hears so again after this. */
const AGAIN = 15 * 60_000;
const WOKEN = 'This woke you. Nothing useful to do about it? Sleep again (greenlight feed sleep).';

const pauseFor = (ms: number, signal?: AbortSignal): Promise<void> => sleepFor(ms, undefined, { signal }).catch(() => { /* broken off */ });

export function crewOf({ disk, may = () => true, changed = () => {}, now = Date.now, pause = pauseFor, most = MOST, gather = 20_000, look = 2000 }: CrewParts): Crew {
  const known = new Map<string, { job: string }>();
  /** by maker: the pace it knows, and when it last heard of it */
  const paces = new Map<string, { state: Pace; told: number }>();
  let toldDirector = -Infinity;
  const held = new Map<string, { waits: string; let: AbortController }>();

  /** What it has not heard, if it belongs to a shot. */
  function unheard(job: string): News | undefined {
    const marks = disk.marks(job);
    if (!marks.follows.length) return undefined;
    const began = disk.began();
    return newsFor(disk.events(), { name: job, departments: departmentsOf(job, began), follows: marks.follows },
      new Set([...marks.told, ...disk.handed(job).told]), (who) => departmentsOf(who, began)[0]);
  }
  const heard = (job: string, ids: string[]) => {
    const { told, woke } = disk.handed(job);
    disk.keep(job, { told: [...new Set([...told, ...ids])], woke });
  };
  const awake = (job: string) => disk.keep(job, { told: disk.handed(job).told, woke: now() });

  function standing() {
    const plan = disk.allowance(now());
    return plan && { plan, state: paceState(plan, disk.week()) };
  }

  /** While too much is used every maker hears it, now and again; the other changes are for those of a shot. */
  function pace(agent: string, ofShot: boolean): string | undefined {
    const it = standing();
    if (!it) return undefined;
    const before = paces.get(agent);
    const changed = before?.state !== it.state;
    const says = isHot(it.state) ? changed || now() - before!.told >= AGAIN : ofShot && !!before && changed;
    paces.set(agent, { state: it.state, told: says || !before ? now() : before.told });
    return says ? paceWords(it.state, it.plan) : undefined;
  }

  /** Who is new: all that stands on the board already is history, a call by its own name is not. */
  function meet(agent: string, job: string): void {
    if (known.get(agent)?.job === job) return;
    known.set(agent, { job });
    const own = new RegExp(`(?<![\\w@])@${job}(?![\\w-])`, 'i');
    heard(job, disk.events().filter((e) => !own.test(e.words)).map((e) => e.id));
  }

  function handedOver(agent: string, one: { job: string }, news: News | undefined): string | undefined {
    const words = [news?.text, pace(agent, true)].filter(Boolean).join('\n\n');
    if (news) heard(one.job, news.ids);
    return words || undefined;
  }

  const sleeping = (job: string) => {
    const { asleep, follows } = disk.marks(job);
    return asleep && follows.length && disk.handed(job).woke < asleep.since && now() - asleep.since < most ? { ...asleep, follows } : undefined;
  };

  /** Its job is put away on the board, or its shot is closed while it waits. */
  function closing(job: string, follows: string[]): () => boolean {
    let ran = false;
    return () => {
      const rows = disk.board();
      const running = runs(follows, rows);
      const over = putAway(job, rows) || (ran && !running);
      ran = ran || running;
      return over;
    };
  }

  /** Until something wakes it, or it is let go. */
  async function hold(agent: string, one: { job: string }, follows: string[], signal: AbortSignal): Promise<string | undefined> {
    const until = now() + most;
    const closed = closing(one.job, follows);
    let called = { many: 0, last: 0, first: 0 };
    while (!signal.aborted && may() && now() < until && !closed()) {
      const news = unheard(one.job);
      const many = news?.wakes.length ?? 0;
      if (many) {
        if (many !== called.many) called = { many, last: now(), first: called.first || now() };
        // Calls that come close together wake it once.
        if (now() - called.last >= gather || now() - called.first >= 3 * gather) return `${handedOver(agent, one, news)}\n\n${WOKEN}`;
      }
      await pause(look, signal);
    }
    return undefined;
  }

  return {
    step({ agent, calls }) {
      const job = namedBy(calls, disk.began(), (name) => disk.marks(name).asleep, now());
      if (job) meet(agent, job);
      const one = known.get(agent);
      if (!one || !disk.marks(one.job).follows.length) return pace(agent, false);
      return handedOver(agent, one, unheard(one.job));
    },
    async ends({ agent, background, signal }) {
      const one = known.get(agent);
      const asleep = one && sleeping(one.job);
      if (!one || !asleep) return undefined;
      // One that cannot be held has ended: nothing would wake it, so it is not asleep.
      if (!background || !may() || signal?.aborted) { awake(one.job); return undefined; }
      const let_ = new AbortController();
      held.set(agent, { waits: asleep.waits, let: let_ });
      changed();
      try {
        return await hold(agent, one, asleep.follows, signal ? AbortSignal.any([signal, let_.signal]) : let_.signal);
      } finally {
        held.delete(agent);
        // Woken or let go of: either way it sleeps no more.
        awake(one.job);
        changed();
      }
    },
    toDirector(when) {
      const it = standing();
      const words = it && paceForDirector(it.state, it.plan);
      if (!words || (when === 'step' && now() - toldDirector < AGAIN)) return undefined;
      toldDirector = now();
      return words;
    },
    mark: (list) => list.map((t) => {
      const one = held.get(t.id);
      return one ? { ...t, asleep: true, doing: one.waits ? `Asleep, waits for ${one.waits}` : 'Asleep' } : t;
    }),
    release(agent) {
      for (const [id, one] of held) if (!agent || id === agent) one.let.abort();
    },
  };
}
