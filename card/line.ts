/**
 * A turn is an address that a program listens at: the system gives it to one program only, and takes it back when that program ends,
 * however it ends. So nobody has to decide, and nobody has to clean up. Who stands first in the line tries to take it.
 */
import { closeSync, constants, fstatSync, openSync, readFileSync, rmSync, writeSync } from 'node:fs';
import { connect, createServer, type Socket } from 'node:net';
import { join } from 'node:path';
import { fixed, rounded } from '../core/formats/numbers.ts';
import { type Class, inOrder, type Ticket } from '../core/rules/line.ts';
import { appendLine } from '../core/store/append.ts';
import { namesIn, read } from '../core/store/files.ts';
import type { Place } from './place.ts';
import { beganOf, type Program, type System, WINDOWS } from './system.ts';

export interface Words { who: string; what: string; class: Class; /** since when it counts as waiting */ came: number }
/** What the holder answers to whoever connects, and what stands in `holder`. `programs`, `group`: while any of these runs, the card may be in use. */
export interface Page extends Words { ticket: string; since: number; process: number; programs: Program[]; group?: number }
export interface LogRow { who: string; what: string; began: number; waited: number; held: number; end?: string }
type Say = (words: string) => void;

/** Milliseconds: between two looks at the folder; between two tries while a holder is just ending; and so long nobody waits for a first one that does not come. */
const LOOK = 500, SOON = 20, A_SLEEPER = 20_000;
export const now = (): number => Date.now() / 1000;
export const pause = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

// ---- the address
/** Nothing: somebody else has it. Else what gives it back. `answer`: told to everybody who connects. */
function listen(address: string, answer: () => string): Promise<(() => Promise<void>) | undefined> {
  return new Promise((done, fail) => {
    const open = new Set<Socket>(), server = createServer((socket) => {
      open.add(socket.on('error', () => {}).on('close', () => open.delete(socket)));
      socket.write(answer());
    });
    server.on('error', (e: NodeJS.ErrnoException) => (e.code === 'EADDRINUSE' ? done(undefined) : fail(e)));
    if (!isOurs(address)) return done(undefined);
    server.listen(address, () => done(() => new Promise((gone) => { server.close(() => gone()); for (const socket of open) socket.destroy(); })));
  });
}
/** Elsewhere than on Windows and Linux the address is a file that stays behind, so there the system's lock on another one goes before it: only who has that may take the dead one's away. */
const O_EXLOCK = 0x20, locks = new Map<string, number>(); // of macOS and the BSDs: open and lock in one step
function isOurs(address: string): boolean {
  if (WINDOWS || address.startsWith('\0')) return true;
  try { locks.set(address, locks.get(address) ?? openSync(`${address}.lock`, constants.O_RDWR | constants.O_CREAT | constants.O_NONBLOCK | O_EXLOCK)); } catch { return false; }
  rmSync(address, { force: true });
  return true;
}

/** Whoever has the address now: hears who it is, and at once when it lets go or dies. */
class Holder {
  page?: Page;
  readonly address: string;
  #socket?: Socket;
  #wake = (): void => {};
  constructor(address: string) { this.address = address; }

  /** Until it is gone, but not for long. False: nobody is there, so somebody will soon be. */
  async rest(): Promise<boolean> {
    this.#socket ??= this.#call();
    const woken = new Promise<void>((done) => { this.#wake = done; });
    await Promise.race([woken, pause(LOOK)]);
    return !!this.#socket;
  }
  /** Once: who is it? */
  async ask(): Promise<Page | undefined> {
    while (await this.rest() && !this.page); // it may not have answered yet
    this.close();
    return this.page;
  }
  close(): void { this.#socket?.destroy(); }

  #call(): Socket {
    let text = '', isThere = false;
    const socket = connect(this.address);
    socket.setEncoding('utf8').on('connect', () => { isThere = true; }).on('error', () => {});
    socket.on('data', (part) => { text += part; if (text.endsWith('\n')) { this.page = JSON.parse(text) as Page; this.#wake(); } });
    socket.on('close', () => {
      this.#socket = undefined;
      if (isThere) this.#wake(); else setTimeout(() => this.#wake(), SOON);
    });
    return socket;
  }
}
export const holderOf = ({ address }: Place): Promise<Page | undefined> => new Holder(address).ask();

// ---- the tickets
/** libuv, uv/win.h: a file that the system deletes when the program that made it ends; and one that nobody else has open. */
const TEMPORARY = 0x40, ALONE = 0x10000000;
const ticketsOf = ({ folder }: Place): string => join(folder, 'tickets');
let count = 0;

/** Gives its name, and what takes it away again. `kind`: a class, or `inside`: works in a turn that somebody else holds. */
function lay(folder: string, kind: Class | 'inside', words: Words): { key: string; close(): void } {
  const key = `${kind}-${String(Math.round(words.came * 1e6)).padStart(17, '0')}000-${process.pid}-${WINDOWS ? 0 : beganOf(process.pid)}-${count++}.json`, path = join(folder, key);
  const file = openSync(path, constants.O_CREAT | constants.O_EXCL | constants.O_RDWR | (WINDOWS ? TEMPORARY : 0));
  writeSync(file, JSON.stringify({ ...words, process: process.pid }));
  return { key, close() { closeSync(file); if (!WINDOWS) rmSync(path, { force: true }); } };
}
/** The living tickets. One whose program has ended lies there only elsewhere than on Windows, or after a loss of power, and is taken away. */
function living(folder: string, isInside = false): Ticket[] {
  return namesIn(folder).flatMap((key) => {
    const [, kind, came, number, began] = /^(\w+)-(\d+)-(\d+)-(\w+)-\d+\.json$/.exec(key) ?? [];
    return came && (kind === 'inside') === isInside && lives(join(folder, key), Number(number), began) ? [{ key, class: kind as Class, came: Number(came) / 1e9 }] : [];
  });
}
function lives(path: string, number: number, began: string): boolean {
  if (!WINDOWS) { if (beganOf(number) === began) return true; rmSync(path, { force: true }); return false; }
  try { closeSync(openSync(path, constants.O_RDWR | TEMPORARY | ALONE)); return false; } catch (e) { return (e as NodeJS.ErrnoException).code !== 'ENOENT'; }
}

/** Until `take` gives something. Only the first in the line tries, unless it sleeps. `rest`: until something may have changed; false: nobody has it. */
async function inTheLine<T>(folder: string, words: Words, take: () => Promise<T | undefined>, rest: (before: number) => Promise<boolean>): Promise<{ key: string; got: T }> {
  const { key, close } = lay(folder, words.class, words);
  try {
    for (let heldAt = Date.now(); ;) {
      const before = inOrder(living(folder), now()).findIndex((t) => t.key === key);
      const got = before <= 0 || Date.now() - heldAt > A_SLEEPER ? await take() : undefined;
      if (got) return { key, got };
      if (await rest(before)) heldAt = Date.now();
    }
  } finally { close(); }
}

/** Who waits, the next one first. */
export const waiting = (line: Place): (Words & { process: number })[] => inOrder(living(ticketsOf(line)), now()).flatMap(({ key }) => {
  try { return [JSON.parse(readFileSync(join(ticketsOf(line), key), 'utf8'))]; } catch { return []; } // it has just gone
});

// ---- a turn
/** `ticket`: its name, for what runs inside it. */
export interface Turn { ticket: string; /** what else must have ended before the next one may begin */ names(job: Program, group?: number): void; end(how: 'done' | 'failed'): Promise<void> }

export async function takeTurn(line: Place, words: Words, system: System, say: Say): Promise<Turn> {
  const other = new Holder(line.address), tell = differs(say);
  const page: Page = { ...words, ticket: '', since: now(), process: process.pid, programs: system.us };
  const { key, got: leave } = await inTheLine(ticketsOf(line), words, () => listen(line.address, () => `${JSON.stringify(page)}\n`), (before) => {
    if (before > 0) tell(`waiting, ${before} before us in the line`);
    else if (other.page) tell(`waiting for ${other.page.who}: ${other.page.what}`);
    return other.rest();
  });
  other.close();
  page.ticket = key;
  await untilTheLastIsGone(line, system, tell);
  const write = () => writePage(line, page);
  page.since = now();
  write();
  return {
    ticket: key,
    names(job, group) { Object.assign(page, { process: job.process, programs: [...page.programs, job], group }); write(); },
    async end(how) { writePage(line); note(line, page, how); await leave(); },
  };
}
const differs = (say: Say): Say => { let last = ''; return (words) => { if (words !== last) say(last = words); }; };

/** We have the address, but who had it before may have died, and what it had started may still draw. And so may who works inside a turn that has ended. */
async function untilTheLastIsGone(line: Place, system: System, tell: Say): Promise<void> {
  const last = JSON.parse(read(join(line.folder, 'holder')).trim() || '{}') as Partial<Page>, programs = last.programs ?? (last.process ? [{ process: last.process }] : []);
  for (let left; (left = await system.running(programs, last.group)).length; await pause(SOON)) tell(`waiting: the turn of ${last.who} is over, but not all that it started has ended (process ${left.join(', ')})`);
  if (last.since) note(line, last as Page, 'died');
  while (living(ticketsOf(line), true).length) { tell(`waiting: a program still works inside the turn of ${last.who ?? 'the one before us'}`); await pause(LOOK); }
}

/** For the next holder and for the site. Only the holder writes it, in one step, over what stands there: blanks cover what was longer. */
function writePage({ folder }: Place, page?: Page): void {
  const path = join(folder, 'holder'), words = Buffer.from(JSON.stringify(page ?? {})), file = openSync(path, constants.O_RDWR | constants.O_CREAT);
  try { writeSync(file, Buffer.concat([words, Buffer.alloc(Math.max(0, fstatSync(file).size - words.length), ' ')]), 0, null, 0); } finally { closeSync(file); }
}

/** A turn that was cut off: nobody knows how long it was. */
function note({ folder }: Place, { who, what, came, since }: Page, end: string): void {
  const tenth = (x: number) => Number(fixed(Math.max(0, x), 1));
  appendLine(join(folder, 'log.txt'), JSON.stringify({ who, what, began: rounded(since), waited: tenth(since - came), held: end === 'died' ? 0 : tenth(now() - since), end } satisfies LogRow));
}
/** The last turns, the newest last. A line that nobody can read is left out. */
export const logged = ({ folder }: Pick<Place, 'folder'>, most = 2500): LogRow[] => read(join(folder, 'log.txt')).split('\n').filter(Boolean).slice(-most).flatMap((row) => { try { return [JSON.parse(row) as LogRow]; } catch { return []; } });

// ---- beside the turn
/** For a program that somebody started in their turn, `outer`: the line stays shut for it until it is given back. Nothing: that turn is over. */
export async function goInside(line: Place, words: Words, outer: string): Promise<(() => void) | undefined> {
  const { close } = lay(ticketsOf(line), 'inside', words); // before the question: who takes the address after the answer sees it
  if ((await holderOf(line))?.ticket === outer) return close;
  close();
}

/** One of the seats: the same thing, so many times. The last one is kept for quick turns, which would else wait long behind programs that only stand ready. */
export async function sit(line: Place, words: Words, say: Say): Promise<() => Promise<void>> {
  const most = words.class === 'quick' ? line.seats : Math.max(1, line.seats - 1), tell = differs(say);
  const take = async () => { for (let k = 0; k < most; k++) { const leave = await listen(`${line.address}-seat-${k}`, () => ''); if (leave) return leave; } };
  return (await inTheLine(join(line.folder, 'seats'), words, take, async () => { tell(`waiting for one of ${line.seats} seats`); await pause(LOOK); return true; })).got;
}
