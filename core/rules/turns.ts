/**
 * The whole protocol of the line's broker, as one pure function: `step(state, event)` gives the next state and what is to be done
 * (card/README.md). Nothing here knows a file, a clock or a process. site/test/card/every-state.test.ts walks through every state
 * a small line can reach.
 *
 * What it rests on: a program works only after it was told `yours`, and that is told only after the turn has been written down
 * with the numbers of its programs. So whoever reads that page knows who may be at work, whatever has died in between.
 */
import { mayHave, needsTheReserve } from './memory.ts';
import { broken, guess, line, type Row, shouldGive, SHORT, TURNS_WITHOUT_TRUST, trusted, word, WORD_AT_LEAST } from './order.ts';

/** `began`: when the system started it, so that a number used again is not mistaken. Not there: nobody could tell. */
export interface Program { process: number; began?: string }
/** One open connection. `sender`: the command that sent this program. `over`: that one is gone, so nobody wants this any more. */
export interface Door { program: Program; sender?: Program; over?: boolean }
export interface LogRow extends Row { began: number; waited: number; end: string; said?: number }

/** What a program says of the turn it wants. Its name is chosen by the program, so that it can ask for the same one again. */
export interface Wish { ticket: string; who: string; what: string; behind: boolean; came: number; gave: string[]; said?: unknown }
interface Named extends Omit<Wish, 'said'> { guess: number; said?: number }
/** `job`: a command waits, and we start its program. `tries`: so often that did not work. */
export interface Waiting extends Named { door: number; job?: boolean; tries?: number }
export interface Inside { ticket: string; who: string; what: string; program: Program; door?: number }
/**
 * `starting`: we have started a keeper for the job, and it has not come yet. `taking`: is being written down. `going`: they may work.
 * `left`: over, but a program that began inside it still runs. It lasts while one of `programs` lives; `door`: to the first of them;
 * `watch`: to the command that waits for the end; `found`: we only read of it; `unsure`: nobody can tell whether they live.
 */
export interface Turn extends Named {
  is: 'starting' | 'taking' | 'going' | 'left';
  since: number; programs: Program[]; within: Inside[];
  door?: number; watch?: number; job?: boolean; tries?: number; lock?: string; found?: boolean; unsure?: boolean;
}
/** At most so many programs are loaded at once. `watch`: the command whose keeper has not come yet, or that waits for the end. */
export interface Seat { ticket: string; at: number; programs: Program[]; watch?: number; starting?: Waiting & { short: boolean } }
export interface Room { program: Program; bytes: number; reserve: boolean }
export interface Limits { seats: number; soft: number; hard: number }

export interface State {
  now: number;
  /** Nobody is let on before: those who waited with the last broker need a moment to come back, or the order would be lost. */ until: number;
  /** Why nobody is let on: what stands on the disk can't be read. */ shut?: string;
  /** Something outside this line stands in the way: a sentence. */ outside?: string;
  limits: Limits;
  doors: Record<number, Door>;
  waiting: Waiting[];
  turn?: Turn;
  seatless: (Waiting & { short: boolean })[];
  seats: Seat[];
  rooms: Room[];
  log: LogRow[];
}

export type Event = { at: number } & (
  /** A new broker has read what stood on the disk. `grace`: seconds. */
  | { is: 'begins'; turn?: Turn; seats: Seat[]; rooms: Room[]; log: LogRow[]; limits: Limits; grace: number; shut?: string; outside?: string }
  | { is: 'comes'; door: number; program: Program; sender?: Program }
  | { is: 'closes'; door: number }
  /** `inside`: the turn in which this program was started, or the ticket of another that began inside it. */
  | { is: 'asks'; door: number; wish: Wish; inside?: string }
  /** A command wants a job started. `warm`: it takes its turns itself, and needs a seat. `begun`: it has been started already. */
  | { is: 'sends'; door: number; wish: Wish; warm: boolean; begun: boolean }
  /** The keeper names the job that it has started. `stays`: its job is over, and has left this one running. */
  | { is: 'names'; door: number; ticket: string; program: Program; stays?: boolean }
  | { is: 'late'; ticket: string }
  | { is: 'taken'; ticket: string; lock?: string }
  | { is: 'refused'; ticket: string; why: string }
  /** Who has this turn comes back, or the keeper is here that we have started for it. */
  | { is: 'mine'; door: number; ticket: string }
  /** May I go on? `after`: seconds a turn may last while somebody waits. */
  | { is: 'wonders'; door: number; ticket: string; after?: number }
  /** `last`: when it truly worked for the last time, if that is not now. */
  | { is: 'done'; door: number; ticket: string; end: 'done' | 'failed'; last?: number }
  | { is: 'sits'; door: number; wish: Wish }
  | { is: 'room'; door: number; bytes: number }
  | { is: 'dead'; program: Program }
  /** Somebody looked. `sure`: it lives. Else nobody can tell. */
  | { is: 'looked'; program: Program; sure: boolean }
  | { is: 'tick'; outside?: string; limits?: Limits }
);

export type Told =
  | { turn: 'yours'; inside: boolean; since: number } | { turn: 'wait' } | { turn: 'no' | 'over' | 'began' } | { turn: 'ended'; end: string } | { turn: 'failed' }
  | { ours: boolean; give: string[]; waits: boolean; over: boolean } | { done: true } | { noted: true } | { seat: boolean } | { room: boolean };
export type Effect =
  | { do: 'tell'; door: number; told: Told & { say?: string } }
  /** Write the turn down as one that goes on, then say `taken` or `refused`. */ | { do: 'take'; turn: Turn }
  /** Write down what has changed in it. */ | { do: 'keep'; turn: Turn }
  /** It is over: nothing stands there any more. */ | { do: 'clear'; turn: Turn }
  | { do: 'keep loaded'; seats: Seat[]; rooms: Room[] }
  | { do: 'start'; ticket: string; warm: boolean }
  | { do: 'note'; row: LogRow };

export const LOG_KEPT = 2500;
const TRIES = 3;

export const EMPTY: State = { now: 0, until: 0, limits: { seats: 1, soft: 0, hard: 0 }, doors: {}, waiting: [], seatless: [], seats: [], rooms: [], log: [] };

/** The same program? Where nobody could tell when one of them began, the number must do: it is then believed to live rather than to be dead. */
export const same = (a: Program, b: Program): boolean => a.process === b.process && (!a.began || !b.began || a.began === b.began);
const has = (programs: Program[], p: Program): boolean => programs.some((q) => same(p, q));

export function step(before: State, event: Event): { state: State; effects: Effect[] } {
  const line_ = new Line(before, event.at);
  line_.hear(event);
  line_.seatTheNext();
  line_.letInTheNext();
  return { state: line_.s, effects: line_.effects };
}

/** Programs that stand written down and have no open connection to us: somebody must look whether they live. */
export function unseen(s: State): Program[] {
  const here = Object.values(s.doors);
  const groups = [...(s.turn ? [s.turn.programs, ...s.turn.within.map((w) => [w.program])] : []), ...s.seats.map((t) => t.programs), ...s.rooms.map((r) => [r.program]), ...here.flatMap((d) => (d.sender && !d.over ? [[d.sender]] : []))];
  return groups.filter((g) => !g.some((p) => here.some((d) => same(d.program, p)))).flat().filter((p, i, all) => all.findIndex((q) => same(p, q)) === i);
}

/** Does anybody still need the broker? */
export const isIdle = (s: State): boolean => !s.turn && !Object.keys(s.doors).length && !s.seats.length && !s.rooms.length;

/** Why this one does not have its turn yet. */
export function inTheWay(s: State, ticket: string): string {
  const place = line(s.waiting, s.now).findIndex((t) => t.ticket === ticket), t = s.turn;
  if (place > 0) return `waiting, ${place} before us in the line`;
  if (s.shut) return `waiting: ${s.shut}`;
  if (t?.is === 'left') return `waiting: the turn of ${t.who} is over, but a program that it started still runs${t.within.length ? ` (${t.within[0].who})` : ''}`;
  if (t?.unsure) return `waiting: nobody can tell whether the program of ${t.who} still runs (process ${t.programs[0]?.process}), so the line stays shut`;
  if (t) return `waiting for ${t.who}: ${t.what}`;
  if (s.outside) return `waiting: ${s.outside}`;
  return 'waiting';
}

/** One step under way: `s` is a copy that is changed in place. */
class Line {
  readonly s: State;
  readonly effects: Effect[] = [];

  constructor(before: State, at: number) {
    this.s = {
      ...before, now: at, doors: { ...before.doors }, waiting: [...before.waiting], seatless: [...before.seatless], seats: [...before.seats], rooms: [...before.rooms],
      turn: before.turn && { ...before.turn, programs: [...before.turn.programs], within: [...before.turn.within] },
    };
  }

  hear(e: Event): void {
    switch (e.is) {
      case 'begins': return this.#begin(e);
      case 'comes': this.s.doors[e.door] = { program: e.program, sender: e.sender }; return;
      case 'closes': return this.#close(e.door);
      case 'asks': return this.#ask(e.door, e.wish, e.inside);
      case 'sends': return this.#send(e.door, e.wish, e.warm, e.begun);
      case 'names': return this.#nameJob(e.door, e.ticket, e.program, !!e.stays);
      case 'late': return this.#late(e.ticket);
      case 'taken': return this.#taken(e.ticket, e.lock);
      case 'refused': return this.#refused(e.ticket, e.why);
      case 'mine': return this.#mine(e.door, e.ticket);
      case 'wonders': return this.#mayGoOn(e.door, e.ticket, e.after);
      case 'done': return this.#done(e.door, e.ticket, e.end, e.last);
      case 'sits': return this.#sit(e.door, e.wish);
      case 'room': return this.#room(e.door, e.bytes);
      case 'dead': return this.#dead(e.program);
      case 'looked': if (this.s.turn && has(this.s.turn.programs, e.program)) this.s.turn.unsure = !e.sure || undefined; return;
      case 'tick': return this.#tick(e.outside, e.limits);
    }
  }

  // ---- who comes next
  letInTheNext(): void {
    const { s } = this;
    if (s.turn || s.shut || s.outside || s.now < s.until) return;
    const [next] = line(s.waiting, s.now);
    if (!next) return;
    s.waiting = s.waiting.filter((t) => t !== next);
    const { door, job, tries, ...words } = next;
    if (job) {
      s.turn = { ...words, is: 'starting', since: s.now, programs: [], within: [], watch: door, job, tries };
      this.effects.push({ do: 'start', ticket: next.ticket, warm: false });
    } else {
      s.turn = { ...words, is: 'taking', since: s.now, programs: [s.doors[door].program], within: [], door };
      this.effects.push({ do: 'take', turn: s.turn });
    }
  }

  #taken(ticket: string, lock?: string): void {
    const t = this.s.turn;
    if (t?.ticket !== ticket || t.is !== 'taking') return;
    [t.is, t.lock] = ['going', lock];
    this.#tell(t.door, { turn: 'yours', inside: false, since: t.since });
    this.#tell(t.watch, { turn: 'began' });
  }

  /** It could not be written down, or somebody outside was quicker: back into the line. */
  #refused(ticket: string, why: string): void {
    const t = this.s.turn;
    if (t?.ticket !== ticket || t.is !== 'taking') return;
    this.s.turn = undefined;
    this.s.outside = why;
    if (t.job) this.#tell(t.door, { turn: 'no' });
    this.#backIntoTheLine(t, t.job ? t.watch : t.door);
  }

  #backIntoTheLine(t: Turn, door: number | undefined): void {
    const { ticket, who, what, behind, came, gave, guess: g, said, job, tries } = t;
    if (door !== undefined && this.s.doors[door]) this.s.waiting.push({ ticket, who, what, behind, came, gave, guess: g, said, door, job, tries });
  }

  // ---- asking for a turn
  #ask(door: number, wish: Wish, inside?: string): void {
    const { s } = this, d = s.doors[door], t = s.turn;
    if (!d) return;
    if (t?.ticket === wish.ticket && has(t.programs, d.program) && t.is !== 'left') { // it stands written down, and the word of it was lost
      t.door = door;
      if (t.is === 'going') this.#yours(t, door);
      return;
    }
    if (d.over) return this.#tell(door, { turn: 'over' });
    const known = t?.within.some((w) => w.ticket === wish.ticket && same(w.program, d.program)); // the line stays shut for it, so it must not wait in that line
    const began = !!inside && ((t?.is === 'going' && t.ticket === inside) || !!t?.within.some((w) => w.ticket === inside));
    if (t && (known || began)) {
      t.within = [...t.within.filter((w) => w.ticket !== wish.ticket), { ticket: wish.ticket, who: wish.who, what: wish.what, program: d.program, door }];
      this.effects.push({ do: 'keep', turn: t });
      return this.#tell(door, { turn: 'yours', inside: true, since: t.since });
    }
    this.#wait(door, wish);
  }

  #wait(door: number, wish: Wish, job?: boolean): void {
    const { s } = this, { named, say } = this.#named(wish);
    s.waiting = [...s.waiting.filter((w) => w.ticket !== wish.ticket), { ...named, door, job }];
    if (say) this.#tell(door, { turn: 'wait', say });
  }

  /** How long this turn will take: as its maker says, if their word counts, else as the last ones took. */
  #named(wish: Wish): { named: Named; say?: string } {
    const { ticket, who, what, behind, came, gave } = wish, said = word(wish.said), { log } = this.s;
    const base = { ticket, who, what, behind, came, gave };
    if (said && trusted(log, who)) return { named: { ...base, guess: Math.max(said, WORD_AT_LEAST), said } };
    const say = said && `${said} seconds does not count now: ${who} held far longer than they said, within their last ${TURNS_WITHOUT_TRUST} turns`;
    return { named: { ...base, guess: guess(log, who, what) }, say: say || undefined };
  }

  #yours(t: Turn, door: number): void {
    [t.door, t.found, t.unsure] = [door, undefined, undefined];
    this.#tell(door, { turn: 'yours', inside: false, since: t.since });
  }

  /**
   * Who comes back to a new broker, or by a new connection, while its turn goes on; and the keeper of a job that is to begin.
   * One that comes too late, or as a second one, is sent away: it has not begun anything yet.
   */
  #mine(door: number, ticket: string): void {
    const { s } = this, t = s.turn, d = s.doors[door], seat = s.seats.find((x) => x.ticket === ticket);
    if (!d) return;
    if (t?.ticket === ticket && has(t.programs, d.program)) {
      t.door = door;
      if (t.is === 'going') this.#yours(t, door);
    } else if (t?.ticket === ticket && t.is === 'starting') {
      Object.assign(t, { is: 'taking', since: s.now, programs: [d.program], door });
      this.effects.push({ do: 'take', turn: t });
    } else if (t?.within.some((w) => w.ticket === ticket && same(w.program, d.program))) {
      t.within = t.within.map((w) => (w.ticket === ticket ? { ...w, door } : w));
      this.#tell(door, { turn: 'yours', inside: true, since: t.since });
    } else if (seat && (seat.starting || has(seat.programs, d.program))) {
      if (seat.starting) this.#seated({ ...seat, starting: undefined, programs: [d.program] });
      this.#tell(door, { turn: 'yours', inside: false, since: s.now });
      this.#tell(seat.watch, { turn: 'began' });
    } else this.#tell(door, { turn: 'no' });
  }

  // ---- while it goes on
  #mayGoOn(door: number, ticket: string, after?: number): void {
    const { s } = this, t = s.turn, d = s.doors[door];
    if (!d) return;
    const holds = t?.is === 'going' && t.ticket === ticket && has(t.programs, d.program), inside = t?.is === 'going' && t.within.some((w) => w.ticket === ticket);
    const waiting = holds ? line(s.waiting, s.now) : [];
    const give = t && shouldGive(s.now - t.since, t.behind, waiting, t.said, after) ? waiting.map((w) => w.ticket) : [];
    this.#tell(door, { ours: holds || inside, give, waits: waiting.length > 0, over: !!d.over });
  }

  #done(door: number, ticket: string, end: 'done' | 'failed', last?: number): void {
    const { s } = this, t = s.turn, d = s.doors[door];
    if (!d) return;
    if (t?.ticket === ticket && has(t.programs, d.program)) this.#finish(t, end, last);
    if (t?.within.some((w) => w.ticket === ticket)) { t.within = t.within.filter((w) => w.ticket !== ticket); this.#afterOneLeft(t); }
    [s.waiting, s.seatless] = [s.waiting.filter((w) => w.ticket !== ticket), s.seatless.filter((w) => w.ticket !== ticket)];
    this.#standUp((seat) => (seat.ticket === ticket && has(seat.programs, d.program) ? [] : seat.programs), end);
    this.#tell(door, { done: true });
  }

  /** The turn is over. The line opens when nothing that began inside it runs any more. */
  #finish(t: Turn, end: string, last?: number): void {
    const { s } = this;
    if (t.is === 'going') {
      const row: LogRow = { who: t.who, what: t.what, began: t.since, waited: t.since - t.came, held: t.found ? 0 : s.now - t.since, end };
      if (t.said) Object.assign(row, { said: t.said, broken: broken(t.said, end === 'died' ? 0 : (last ?? s.now) - t.since) });
      this.effects.push({ do: 'note', row });
      s.log = [...s.log, row].slice(-LOG_KEPT);
    }
    [t.is, t.programs, t.door] = ['left', [], undefined];
    this.#tell(t.watch, { turn: 'ended', end });
    this.#afterOneLeft(t);
  }

  #afterOneLeft(t: Turn): void {
    const over = t.is === 'left' && !t.within.length;
    if (over) this.s.turn = undefined;
    this.effects.push({ do: over ? 'clear' : 'keep', turn: t });
  }

  // ---- jobs that we start
  #send(door: number, wish: Wish, warm: boolean, begun: boolean): void {
    const { s } = this, d = s.doors[door];
    if (!d) return;
    const t = s.turn?.ticket === wish.ticket ? s.turn : s.seats.find((seat) => seat.ticket === wish.ticket);
    if (t) t.watch = door;
    if (t) return this.#tell(door, { turn: 'began' });
    if (begun) return this.#tell(door, { turn: 'ended', end: 'gone' }); // a job that has begun stands written down as long as it runs
    if (!warm) return this.#wait(door, wish, true);
    s.seatless.push({ ...this.#named(wish).named, door, job: true, short: isShort(wish) });
  }

  #nameJob(door: number, ticket: string, program: Program, stays: boolean): void {
    const { s } = this, t = s.turn, seat = s.seats.find((x) => x.ticket === ticket), inside = t?.within.find((w) => w.ticket === ticket);
    if (t && (inside || (stays && t.ticket === ticket))) {
      const { who, what } = inside ?? t, name = stays ? `${ticket}+${program.process}` : ticket;
      t.within.push({ ticket: name, who, what, program });
      this.effects.push({ do: 'keep', turn: t });
    } else if (t?.ticket === ticket && !has(t.programs, program)) { t.programs.push(program); this.effects.push({ do: 'keep', turn: t }); }
    if (seat && !has(seat.programs, program)) this.#seated({ ...seat, programs: [...seat.programs, program] });
    this.#tell(door, { noted: true });
  }

  /** The keeper has not come. Once more, but not for ever. */
  #late(ticket: string): void {
    const { s } = this, t = s.turn, seat = s.seats.find((x) => x.ticket === ticket && x.starting);
    if (t?.ticket === ticket && t.is === 'starting') {
      s.turn = undefined;
      if ((t.tries ?? 0) + 1 < TRIES) this.#backIntoTheLine({ ...t, tries: (t.tries ?? 0) + 1 }, t.watch);
      else this.#tell(t.watch, { turn: 'failed' });
    } else if (seat?.starting) {
      const again = seat.starting, tries = (again.tries ?? 0) + 1;
      s.seats = s.seats.filter((x) => x !== seat);
      if (!s.doors[again.door]) return;
      if (tries < TRIES) s.seatless.push({ ...again, tries });
      else this.#tell(again.door, { turn: 'failed' });
    }
  }

  // ---- connections and programs that end
  /** A closed connection ends no turn: only the program's own word does, or its death, and somebody looks for that now. */
  #close(door: number): void {
    const { s } = this, t = s.turn;
    delete s.doors[door];
    [s.waiting, s.seatless] = [s.waiting.filter((w) => w.door !== door), s.seatless.filter((w) => w.door !== door)];
    if (t?.is === 'starting' && t.watch === door) s.turn = undefined; // stopped before it began
    if (s.seats.some((x) => x.starting && x.watch === door)) s.seats = s.seats.filter((x) => !x.starting || x.watch !== door);
    if (!t) return;
    if (t.door === door) t.door = undefined;
    if (t.watch === door) t.watch = undefined;
    t.within = t.within.map((w) => (w.door === door ? { ...w, door: undefined } : w));
  }

  #dead(p: Program): void {
    const { s } = this, t = s.turn, alive = (q: Program) => !same(p, q);
    if (t && has(t.programs, p)) {
      t.programs = t.programs.filter(alive);
      if (t.programs.length) this.effects.push({ do: 'keep', turn: t });
      else this.#finish(t, 'died');
    }
    if (t && s.turn === t && t.within.some((w) => same(p, w.program))) { t.within = t.within.filter((w) => alive(w.program)); this.#afterOneLeft(t); }
    [s.waiting, s.seatless] = [s.waiting, s.seatless].map((all) => all.filter((w) => !s.doors[w.door] || alive(s.doors[w.door].program))) as [Waiting[], State['seatless']];
    this.#standUp((seat) => seat.programs.filter(alive), 'died');
    if (s.rooms.some((r) => same(p, r.program))) { s.rooms = s.rooms.filter((r) => alive(r.program)); this.#keepLoaded(); }
    for (const [door, d] of Object.entries(s.doors)) if (d.sender && same(d.sender, p)) this.#notWanted(+door, d);
  }

  /** The command that sent this program is gone: it ends by itself, in the line or before its next launch. */
  #notWanted(door: number, d: Door): void {
    const { s } = this;
    s.doors[door] = { ...d, over: true };
    if (![...s.waiting, ...s.seatless].some((w) => w.door === door)) return;
    [s.waiting, s.seatless] = [s.waiting.filter((w) => w.door !== door), s.seatless.filter((w) => w.door !== door)];
    this.#tell(door, { turn: 'over' });
  }

  // ---- seats: first come, first seated
  #sit(door: number, wish: Wish): void {
    const { s } = this, d = s.doors[door];
    if (!d) return;
    if (s.seats.some((x) => has(x.programs, d.program))) return this.#tell(door, { seat: true });
    s.seatless = [...s.seatless.filter((w) => w.ticket !== wish.ticket), { ...this.#named(wish).named, door, short: isShort(wish) }];
  }

  /** The last seat is kept for short turns, and those don't stand in the line for seats: a short one would otherwise wait long behind programs that only stand ready. */
  seatTheNext(): void {
    const { s } = this, count = Math.max(1, s.limits.seats);
    if (s.now < s.until) return;
    s.seatless.sort((a, b) => a.came - b.came);
    for (const w of [...s.seatless]) {
      const open = w.short ? count : w === s.seatless[0] ? Math.max(1, count - 1) : 0;
      const at = Array.from({ length: open }, (_, k) => k).find((k) => !s.seats.some((x) => x.at === k));
      if (at === undefined) continue;
      s.seatless = s.seatless.filter((x) => x !== w);
      if (w.job) {
        s.seats.push({ ticket: w.ticket, at, programs: [], watch: w.door, starting: w });
        this.effects.push({ do: 'start', ticket: w.ticket, warm: true });
      } else {
        this.#seated({ ticket: w.ticket, at, programs: [s.doors[w.door].program] });
        this.#tell(w.door, { seat: true });
      }
    }
  }

  #seated(seat: Seat): void {
    this.s.seats = [...this.s.seats.filter((x) => x.ticket !== seat.ticket), seat];
    this.#keepLoaded();
  }

  /** `left`: which of its programs still sit there. */
  #standUp(left: (seat: Seat) => Program[], end: string): void {
    const { s } = this, after = s.seats.map((seat) => (seat.starting ? seat : { ...seat, programs: left(seat) }));
    if (after.every((seat, i) => seat.programs.length === s.seats[i].programs.length)) return;
    s.seats = after.filter((seat) => seat.starting || seat.programs.length);
    this.#keepLoaded();
    for (const seat of after) if (!seat.starting && !seat.programs.length) this.#tell(seat.watch, { turn: 'ended', end });
  }

  // ---- memory: who finds no room waits OUTSIDE its turn, so no turn ever waits inside itself
  #room(door: number, wants: number): void {
    const { s } = this, d = s.doors[door];
    if (!d) return;
    const mine = s.rooms.find((r) => same(r.program, d.program)) ?? { program: d.program, bytes: 0, reserve: false };
    const rest = s.rooms.filter((r) => r !== mine), others = rest.reduce((sum, r) => sum + r.bytes, 0), { soft, hard } = s.limits;
    let { reserve } = mine;
    if (!mayHave(wants, mine.bytes, others, soft, hard, () => (reserve = !rest.some((r) => r.reserve)))) return this.#tell(door, { room: false });
    s.rooms = [...rest, { ...mine, bytes: wants, reserve: reserve && needsTheReserve(wants, others, soft) }];
    this.#keepLoaded();
    this.#tell(door, { room: true });
  }

  #keepLoaded(): void {
    this.effects.push({ do: 'keep loaded', seats: this.s.seats.filter((x) => !x.starting), rooms: this.s.rooms });
  }

  // ---- the beginning, and the clock
  #begin(e: Event & { is: 'begins' }): void {
    Object.assign(this.s, {
      ...EMPTY, now: e.at, until: e.at + e.grace, shut: e.shut, outside: e.outside, limits: e.limits, log: e.log, rooms: e.rooms,
      turn: e.turn && { ...e.turn, door: undefined, watch: undefined, found: true, within: e.turn.within.map((w) => ({ ...w, door: undefined })) },
      seats: e.seats.map((x) => ({ ...x, watch: undefined })),
    });
  }

  #tick(outside?: string, limits?: Limits): void {
    const { s } = this;
    s.outside = outside;
    s.limits = limits ?? s.limits;
    for (const w of s.waiting) this.#tell(w.door, { turn: 'wait', say: inTheWay(s, w.ticket) });
    for (const w of s.seatless) this.#tell(w.door, { turn: 'wait', say: `waiting for one of ${s.limits.seats} seats` });
  }

  #tell(door: number | undefined, told: Told & { say?: string }): void {
    if (door !== undefined && this.s.doors[door]) this.effects.push({ do: 'tell', door, told });
  }
}

const isShort = (wish: Wish): boolean => (word(wish.said) ?? Infinity) <= SHORT;
