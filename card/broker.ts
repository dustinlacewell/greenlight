/**
 * The broker of one line: the only program that lets somebody on the card. It decides nothing itself: what it hears goes through
 * `step` (core/rules/turns.ts), and what comes back is done here, in that order. When something can't be written down it ends at once,
 * and says so in broker.txt: that is always safe, for a new broker begins with what stands on the disk.
 *
 *     node broker.ts PLACE      started by apart.ts, so that it is nobody's child; ends when nobody has needed it for a while
 */
import { constants, openSync, rmSync } from 'node:fs';
import { createServer, type Socket } from 'node:net';
import { join } from 'node:path';
import type { Whole } from '../core/formats/settings.ts';
import { openProduction } from '../core/production.ts';
import { line as inOrder } from '../core/rules/order.ts';
import { LONGEST, MOST, restForEach, WORTH_A_REST } from '../core/rules/resting.ts';
import { type Effect, EMPTY, type Event, inTheWay, isIdle, type Limits, type Program, type State, step, unseen, type Wish } from '../core/rules/turns.ts';
import { appendLine } from '../core/store/append.ts';
import { mtime } from '../core/store/files.ts';
import { apart } from './apart.ts';
import { clearOldJobs, JobFolder } from './jobs.ts';
import { asLine, eachLine } from './lines.ts';
import { OldLock } from './old-lock.ts';
import { isTicket, logged, Pages } from './pages.ts';
import type { Place } from './place.ts';
import { Presence } from './presence.ts';
import { liftMyself, Lifts } from './priority.ts';
import { type Queue, queueOf } from './settings.ts';
import { thisSystem } from './system.ts';

const GB = 1 << 30;
const TICK = 500, A_KEEPER_COMES = 30_000;
/** Seconds: those who waited with the last broker come back within them; the word to somebody who waits is said again after them; one stays idle so long. */
const GRACE = 3, SAY_AGAIN = 60, LINGER = 30;

const now = (): number => Date.now() / 1000;

class Broker {
  readonly place: Place;
  readonly pages: Pages;
  readonly oldLock?: OldLock;
  readonly system = thisSystem();
  readonly presence = new Presence();
  readonly lifts = new Lifts();
  state: State = EMPTY;
  readonly doors = new Map<number, Socket>();
  /** What was last said to somebody who waits, and when. */
  readonly said = new Map<number, { words: string; at: number }>();
  queue: Pick<Queue, 'seats' | 'share' | 'memory'> = queueOf({ settings: {} as Whole });
  #settingsOf = 0;
  #lastDoor = 0;
  #isLooking = false;
  #neededAt = now();

  constructor(place: Place) {
    this.place = place;
    this.pages = new Pages(place.folder);
    this.oldLock = place.oldLock ? new OldLock(place.oldLock) : undefined;
  }

  // ---- the beginning: what stands on the disk
  begin(): void {
    this.readSettings();
    const waited = this.pages.clearTickets();
    let turn, shut, loaded = { seats: [], rooms: [] } as ReturnType<Pages['loaded']>;
    try {
      turn = this.pages.turn((left) => { this.oldLock?.takeAway(left.ticket, left.lock); this.pages.writeTurn(); });
      loaded = this.pages.loaded();
    } catch (e) { shut = this.#unreadable(e); }
    this.hear({ is: 'begins', at: now(), turn, ...loaded, log: logged(this.place.folder), limits: this.limits(), grace: waited || turn ? GRACE : 0, shut, outside: this.outside(!!turn) });
    clearOldJobs(this.place.folder);
    setInterval(() => this.tick(), TICK);
    this.look();
  }
  #unreadable(e: unknown): string {
    return `${this.pages.turnPage} or loaded.json beside it can not be read (${(e as Error).message}), so nobody can tell who is at work. Look which programs still draw, then delete that page`;
  }

  // ---- hearing and doing
  hear(first: Event): void {
    const events = [first];
    for (let event = events.shift(); event; event = events.shift()) {
      const { state, effects } = step(this.state, event);
      this.state = state;
      for (const effect of effects) events.push(...this.perform(effect));
    }
    this.pages.show(this.state);
    this.lifts.keep([...(this.state.turn?.programs ?? []), ...this.state.seats.flatMap((seat) => seat.programs)].map((p) => p.process));
  }

  perform(effect: Effect): Event[] {
    switch (effect.do) {
      case 'tell': this.tell(effect.door, effect.told); return [];
      case 'take': return [this.take(effect.turn)];
      case 'keep': this.pages.writeTurn(effect.turn); return [];
      case 'clear':
        this.oldLock?.takeAway(effect.turn.ticket, effect.turn.lock);
        this.pages.writeTurn();
        return [];
      case 'keep loaded': this.pages.writeLoaded(effect); return [];
      case 'note': this.pages.note(effect.row); return [];
      case 'start':
        apart('keeper.ts', [JSON.stringify(this.place), effect.ticket], this.place.folder);
        setTimeout(() => this.hear({ is: 'late', at: now(), ticket: effect.ticket }), A_KEEPER_COMES).unref();
        return [];
    }
  }

  /** The turn stands on the disk as one that begins, then our lock lies where outsiders look, then it stands there as one that goes on. */
  take(turn: Extract<Effect, { do: 'take' }>['turn']): Event {
    const { ticket } = turn;
    let lock: string | undefined;
    try {
      if (this.oldLock && !this.oldLock.put(ticket, (number) => this.pages.writeTurn({ ...turn, lock: (lock = number) }))) {
        this.pages.writeTurn();
        return { is: 'refused', at: now(), ticket, why: this.#lockOutside() };
      }
      this.pages.writeTurn({ ...turn, is: 'going', lock });
      return { is: 'taken', at: now(), ticket, lock };
    } catch (e) {
      this.oldLock?.takeAway(ticket, lock);
      this.pages.writeTurn(); // if even this fails, we end here
      return { is: 'refused', at: now(), ticket, why: `the turn can not be written down (${(e as Error).message})` };
    }
  }

  tell(door: number, told: Record<string, unknown>): void {
    if (told['turn'] === 'wait' && typeof told['say'] === 'string') {
      const words = told['say'];
      const before = this.said.get(door), at = now();
      if (before?.words === words && at - before.at < SAY_AGAIN) told = { turn: 'wait' };
      else this.said.set(door, { words, at });
    } else if (told['turn']) this.said.delete(door);
    this.doors.get(door)?.write(asLine(told));
  }

  // ---- every half second
  tick(): void {
    if (this.state.shut && this.#canBeReadNow()) throw new Error('What could not be read can be read now: a new broker begins with it.');
    this.readSettings();
    this.hear({ is: 'tick', at: now(), outside: this.outside(!!this.state.turn), limits: this.limits() });
    this.look();
    if (!isIdle(this.state)) this.#neededAt = now();
    else if (now() - this.#neededAt > (this.place.linger ?? LINGER)) this.end();
  }
  #canBeReadNow(): boolean {
    try { this.pages.turn(() => {}); this.pages.loaded(); return true; } catch { return false; }
  }

  /** Programs that stand written down and do not speak with us: does somebody still live there? */
  async look(): Promise<void> {
    if (this.#isLooking) return;
    this.#isLooking = true;
    try {
      for (const program of unseen(this.state)) {
        const lives = await this.#lives(program);
        this.hear(lives === false ? { is: 'dead', at: now(), program } : { is: 'looked', at: now(), program, sure: !!lives });
      }
    } finally { this.#isLooking = false; }
  }

  /** A program that has ended counts as living as long as anything runs that it started. */
  async #lives(program: Program): Promise<boolean | undefined> {
    const lives = await this.system.lives(program);
    if (lives !== false) return lives;
    for (const ticket of ticketsOf(program, this.state)) {
      const left = await this.system.left(ticket, program.process);
      if (!left) return undefined;
      if (left.length) return true;
    }
    return false;
  }

  /** What stands in the way that is not of this line. */
  outside(isOurs: boolean): string | undefined {
    const older = this.pages.olderLine();
    return older ?? (!isOurs && this.oldLock?.number() ? this.#lockOutside() : undefined);
  }
  #lockOutside(): string { return `a program outside this line has made ${this.place.oldLock}. We never take that away`; }

  /** While somebody is writing that page, the last answer holds. */
  readSettings(): void {
    const changed = mtime(this.place.config);
    if (!changed || changed === this.#settingsOf) return;
    try {
      this.queue = queueOf(openProduction(this.place.root, { config: this.place.config }));
      this.#settingsOf = changed;
    } catch { /* next time */ }
  }
  limits(): Limits {
    const { seats, memory } = this.queue;
    return { seats, soft: memory.soft * GB, hard: memory.hard * GB };
  }

  // ---- one connection
  comes(socket: Socket): void {
    const door = ++this.#lastDoor;
    let turn: Promise<void> = Promise.resolve(), me: Program | undefined;
    const next = (act: () => Promise<void> | void): void => { turn = turn.then(act); };
    this.doors.set(door, socket);
    socket.on('error', () => socket.destroy());
    socket.on('close', () => next(() => {
      this.doors.delete(door);
      this.said.delete(door);
      if (me) this.hear({ is: 'closes', at: now(), door });
      void this.look();
    }));
    eachLine(socket, (line) => next(async () => {
      if (!this.doors.has(door)) return;
      const said = messageOf(line);
      if (!said) return void socket.write(asLine({ refused: 'This is no message the line knows.' }));
      if ('hello' in said) {
        me = await this.system.known(said.hello);
        this.hear({ is: 'comes', at: now(), door, program: me, sender: said.sender });
        socket.write(asLine({ hello: me }));
      } else if (me) await this.answer(door, said, me);
    }));
  }

  async answer(door: number, said: Asked, me: Program): Promise<void> {
    const at = now();
    switch (said.ask) {
      case 'turn': return this.hear({ is: 'asks', at, door, wish: said, inside: said.inside });
      case 'send': return this.hear({ is: 'sends', at, door, wish: said, warm: !!said.warm, begun: new JobFolder(this.place.folder, said.ticket).hasBegun });
      case 'seat': return this.hear({ is: 'sits', at, door, wish: said });
      case 'mine': return this.hear({ is: 'mine', at, door, ticket: said.ticket });
      case 'wonder': return this.hear({ is: 'wonders', at, door, ticket: said.ticket, after: said.after });
      case 'done': return this.hear({ is: 'done', at, door, ticket: said.ticket, end: said.end === 'failed' ? 'failed' : 'done', last: said.last });
      case 'room': return this.hear({ is: 'room', at, door, bytes: said.bytes });
      case 'name': {
        const program = await this.system.known(said.process);
        return this.hear({ is: 'names', at, door, ticket: said.ticket, program });
      }
      case 'share': return this.tell(door, this.rest(at));
      case 'trouble': this.pages.stopTheWarmStart(said.words); return this.tell(door, { noted: true });
      case 'above': return this.tell(door, { above: await this.system.above(me.process) });
      case 'status': return this.tell(door, this.status(at));
    }
  }
  /** What a renderer needs for its rest: seconds of it for each second of work, from how much work on, and how much in one go. */
  rest(at: number): Record<string, unknown> {
    const free = this.presence.free(Math.min(MOST, this.queue.share), at);
    return { free, rest: restForEach(free), worth: WORTH_A_REST, longest: LONGEST };
  }
  status(at: number): Record<string, unknown> {
    const { turn, waiting, shut, outside } = this.state;
    const names = ({ who, what, came, guess, behind, ticket }: Wish & { guess: number }) => ({ who, what, came, guess, behind, ticket });
    return {
      broker: process.pid, now: at, shut, outside, turn: turn && ['going', 'left'].includes(turn.is) ? { ...names(turn), since: turn.since, is: turn.is, unsure: turn.unsure } : undefined,
      why: turn?.unsure || shut ? inTheWay(this.state, '') : undefined,
      inside: turn?.within.map(({ who, what }) => ({ who, what })) ?? [], waiting: inOrder(waiting, at).map(names),
    };
  }

  end(): void {
    this.pages.show(this.state);
    process.exit(0);
  }
}

/** The turns and seats that this program belongs to. */
function ticketsOf(program: Program, { turn, seats }: State): string[] {
  const all = [...(turn ? [turn, ...turn.within.map((w) => ({ ticket: w.ticket, programs: [w.program] }))] : []), ...seats];
  return all.filter(({ programs }) => programs.some((p) => p.process === program.process && p.began === program.began)).map(({ ticket }) => ticket);
}

// ---- what may be said to us

type Asked = Wish & { ask: string; inside?: string; warm?: boolean; after?: number; end?: string; last?: number; bytes: number; process: number; words: string };
type Hello = { hello: number; sender?: Program };

/** Everything that is not as it should be is thrown away here, so that `step` only ever sees whole events. */
function messageOf(line: string): Hello | Asked | undefined {
  let m: Record<string, any>;
  try { m = JSON.parse(line); } catch { return undefined; }
  const isNumber = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x), isWhole = (x: unknown) => Number.isInteger(x) && (x as number) > 0;
  if (!m || typeof m !== 'object') return undefined;
  if ('hello' in m) return isWhole(m['hello']) ? { hello: m['hello'], sender: isWhole(m['sender']?.process) ? { process: m['sender'].process, began: m['sender'].began ? String(m['sender'].began) : undefined } : undefined } : undefined;
  const has: Record<string, () => boolean> = {
    turn: () => isWish(m), send: () => isWish(m), seat: () => isWish(m), mine: () => isTicket(m['ticket']), wonder: () => isTicket(m['ticket']), done: () => isTicket(m['ticket']),
    room: () => isNumber(m['bytes']), name: () => isTicket(m['ticket']) && isWhole(m['process']), share: () => true, trouble: () => typeof m['words'] === 'string', above: () => true, status: () => true,
  };
  function isWish(w: Record<string, any>): boolean { return isTicket(w['ticket']) && typeof w['who'] === 'string'; }
  if (!Object.hasOwn(has, m['ask']) || !has[m['ask']]()) return undefined;
  return {
    ...m, what: String(m['what'] ?? ''), behind: !!m['behind'], came: isNumber(m['came']) ? m['came'] : now(), gave: Array.isArray(m['gave']) ? m['gave'].map(String) : [],
    after: isNumber(m['after']) ? m['after'] : undefined, last: isNumber(m['last']) ? m['last'] : undefined, inside: isTicket(m['inside']) ? m['inside'] : undefined,
  } as Asked;
}

// ---- there is only one

/**
 * Two brokers must never listen, so the system itself has to refuse the second: a pipe of Windows and a socket without a file (Linux)
 * can have one listener, and are gone with it. Elsewhere the socket is a file that stays behind, so there a lock goes before it.
 */
const O_EXLOCK = 0x20; // of macOS and the BSDs: open and lock in one step
function onlyOne({ address, folder }: Place): void {
  if (address.startsWith('\0') || process.platform === 'win32') return;
  openSync(join(folder, 'broker.lock'), constants.O_RDWR | constants.O_CREAT | constants.O_NONBLOCK | O_EXLOCK); // stays open as long as we live
  rmSync(address, { force: true });
}

if (import.meta.main) {
  const place = JSON.parse(process.argv[2]) as Place;
  const say = (words: string) => appendLine(join(place.folder, 'broker.txt'), `${new Date().toISOString()} ${process.pid}  ${words}`);
  process.on('uncaughtException', (e) => { say(e.stack ?? String(e)); process.exit(1); });
  process.on('unhandledRejection', (e) => { throw e; });
  try { onlyOne(place); } catch { process.exit(0); }
  liftMyself();
  const server = createServer();
  let broker: Broker | undefined;
  server.on('connection', (socket) => broker!.comes(socket));
  server.on('error', (e: NodeJS.ErrnoException) => { if (e.code !== 'EADDRINUSE') say(String(e)); process.exit(0); });
  server.listen(place.address, () => { broker = new Broker(place); broker.begin(); }); // first the address, then the look at the disk
}
