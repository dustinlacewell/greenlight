/**
 * A turn is an address that a program listens at: the system gives it to one program only, and takes it back when that program ends,
 * however it ends. So nobody has to decide, and nobody has to clean up. Who stands first in the line tries to take it.
 */
import { closeSync, constants, existsSync, fstatSync, openSync, readFileSync, rmSync, writeFileSync, writeSync } from 'node:fs';
import { connect, createServer, type Socket } from 'node:net';
import { join } from 'node:path';
import { fixed, rounded } from '../core/formats/numbers.ts';
import { Refused } from '../core/refused.ts';
import { type Class, inOrder, type Ticket } from '../core/rules/line.ts';
import { appendLine } from '../core/store/append.ts';
import { namesIn, read } from '../core/store/files.ts';
import { inHand } from '../core/store/whole.ts';
import type { Place } from './place.ts';
import { beganOf, type Program, type System, WINDOWS } from './system.ts';

export interface Words { who: string; what: string; class: Class; /** since when it counts as waiting */ came: number }
/** What the holder answers to whoever connects, and what stands in `holder`. `programs`, `group`: while any of these runs, the card may be in use. */
export interface Page extends Words { ticket: string; since: number; process: number; programs: Program[]; group?: number }
export interface LogRow { who: string; what: string; began: number; waited: number; held: number; end?: string }
type Say = (words: string) => void;

/** Milliseconds: between two looks at the folder; between two tries while a holder is just ending; so long nobody waits for a first one that does not come; and so long we wait for a file that somebody has in hand. */
const LOOK = 500, SOON = 20, A_SLEEPER = 20_000, IN_HAND = 5000;
/** The time of day, for what others read. Somebody may set it back, so whatever we wait for is measured by `clock`, in milliseconds. */
export const now = (): number => Date.now() / 1000;
export const clock = (): number => performance.now();
export const pause = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
/** On Windows somebody else, like a scanner, may keep a file shut for seconds. Nothing: it could not be done. It never throws, so nothing that a turn needs is left out after it. */
export async function inTime<T>(act: () => T): Promise<T | undefined> {
  for (const end = clock() + IN_HAND; ; await pause(SOON)) {
    try { return act(); } catch (e) { if (!inHand(e) || clock() > end) return undefined; }
  }
}
/** What a job can't begin without. */
export async function needed<T>(path: string, act: () => T): Promise<T> {
  const found = await inTime(act);
  if (found === undefined) throw new Refused(`${path} can't be read, so the job was not started.`);
  return found;
}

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
  /** Once: who is it? Null: somebody who has not answered for `most` milliseconds. */
  async ask(most: number): Promise<Page | null | undefined> {
    let isThere;
    for (const end = clock() + most; (isThere = await this.rest()) && !this.page && clock() < end;);
    this.close();
    return this.page ?? (isThere ? null : undefined);
  }
  close(): void { this.#socket?.destroy(); }

  #call(): Socket {
    let text = '', isThere = false;
    const socket = connect(this.address);
    socket.setEncoding('utf8').on('connect', () => { isThere = true; }).on('error', () => {});
    socket.on('data', (part) => { text += part; if (text.endsWith('\n')) { this.page = pageIn(text) as Page; this.#wake(); } });
    socket.on('close', () => {
      this.#socket = undefined;
      if (isThere) this.#wake(); else setTimeout(() => this.#wake(), SOON);
    });
    return socket;
  }
}
export const holderOf = ({ address }: Place, most = Infinity): Promise<Page | null | undefined> => new Holder(address).ask(most);

/** Nothing: nobody can read it. After a loss of power there may be anything in it. */
function pageIn(text?: string): Partial<Page> | undefined {
  try {
    const page = JSON.parse(text!.trim() || '{}') as Partial<Page>;
    return page.constructor === Object && [{ process: 0, ...page }, ...page.programs?.slice() ?? []].every((one) => Number.isInteger(one.process)) ? page : undefined;
  } catch { return undefined; }
}

// ---- the tickets
/** libuv, uv/win.h: a file that the system deletes when the program that made it ends; and one that nobody else has open. */
const TEMPORARY = 0x40, ALONE = 0x10000000;
const ticketsOf = ({ folder }: Place): string => join(folder, 'tickets');
let count = 0;

/** Gives its name, and what takes it away again. `kind`: a class, or `inside`: works in a turn that somebody else holds. */
function lay(folder: string, kind: Class | 'inside', words: Words): { key: string; close(): void } {
  const key = `${kind}-${String(Math.round(words.came * 1e6)).padStart(17, '0')}000-${process.pid}-${WINDOWS ? 0 : beganOf(process.pid)}-${count++}.json`, path = join(folder, key);
  const file = openSync(path, constants.O_CREAT | constants.O_EXCL | constants.O_RDWR | (WINDOWS ? TEMPORARY : 0));
  const close = () => { closeSync(file); if (!WINDOWS) rmSync(path, { force: true }); };
  try { writeSync(file, JSON.stringify({ ...words, process: process.pid })); } catch (e) { close(); throw e; }
  return { key, close };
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
  try { closeSync(openSync(path, constants.O_RDWR | TEMPORARY | ALONE)); return false; } catch (e) { return (e as NodeJS.ErrnoException).code === 'EBUSY'; } // its program has it. EPERM: it has gone, but somebody still reads it
}

/** Until `take` gives something. It hears who stands before us: nobody, too, if they have slept while something was free. `holders`: who may have it; `wait` is called before we rest. */
async function inTheLine<T>(folder: string, words: Words, holders: Holder[], take: (before: Ticket[]) => Promise<T | undefined>, wait: (before: number) => void): Promise<{ key: string; got: T }> {
  const { key, close } = lay(folder, words.class, words);
  try {
    for (let heldAt = clock(); ;) {
      const line = inOrder(living(folder), now()), before = line.slice(0, Math.max(0, line.findIndex((t) => t.key === key)));
      const got = await take(clock() - heldAt > A_SLEEPER ? [] : before);
      if (got) return { key, got };
      wait(before.length);
      if ((await Promise.all(holders.map((one) => one.rest()))).every(Boolean)) heldAt = clock();
    }
  } finally { close(); for (const one of holders) one.close(); }
}

/** Who waits, the next one first. */
export const waiting = (line: Place): (Words & { process: number })[] => inOrder(living(ticketsOf(line)), now()).flatMap(({ key }) => {
  try { return [JSON.parse(readFileSync(join(ticketsOf(line), key), 'utf8'))]; } catch { return []; } // it has just gone
});

// ---- a turn
/** `ticket`: its name, for what runs inside it. */
export interface Turn { ticket: string; /** what else must have ended before the next one may begin */ names(job: Program, group?: number): Promise<void>; end(how: 'done' | 'failed'): Promise<void> }

export async function takeTurn(line: Place, words: Words, system: System, say: Say): Promise<Turn> {
  const other = new Holder(line.address), tell = differs(say);
  const page: Page = { ...words, ticket: '', since: now(), process: process.pid, programs: system.us };
  const { key, got: leave } = await inTheLine(ticketsOf(line), words, [other], async (before) => (before.length ? undefined : listen(line.address, () => `${JSON.stringify(page)}\n`)), (before) => {
    if (before > 0) tell(`waiting, ${before} before us in the line`);
    else if (other.page) tell(`waiting for ${other.page.who}: ${other.page.what}`);
  });
  page.ticket = key;
  try { await untilTheLastIsGone(line, system, tell); } catch (e) { await leave(); throw e; }
  const began = clock();
  page.since = now();
  if (!await writePage(line, page)) tell(`nobody can write ${join(line.folder, 'holder')}, so the next one does not know what to wait for if we die`);
  return {
    ticket: key,
    async names(job, group) { Object.assign(page, { process: job.process, programs: [...page.programs, job], group }); await writePage(line, page); },
    async end(how) {
      if (!await writePage(line)) try { writeFileSync(over(line, key), ''); } catch { /* the next one waits until our program has ended */ }
      const gone = leave();
      await note(line, page, how, (clock() - began) / 1000); // never before: nobody waits for a log
      await gone;
    },
  };
}
const differs = (say: Say): Say => { let last = ''; return (words) => { if (words !== last) say(last = words); }; };

/** We have the address, but who had it before may have died, and what it had started may still draw. And so may who works inside a turn that has ended. */
async function untilTheLastIsGone(line: Place, system: System, tell: Say): Promise<void> {
  const path = join(line.folder, 'holder'), found = pageIn(await inTime(() => (existsSync(path) ? readFileSync(path, 'utf8') : '')));
  if (!found) tell(`nobody can read ${path}, so we wait only for what works inside a turn`);
  const last = !found || existsSync(over(line, found.ticket)) ? {} : found, who = last.who ?? 'the one before us';
  const programs = (last.programs ?? (last.process ? [{ process: last.process }] : [])).filter((p) => p.process !== process.pid);
  for (let left; (left = await system.running(programs, last.group)).length; await pause(SOON)) tell(`waiting: the turn of ${who} is over, but not all that it started has ended (process ${left.join(', ')})`);
  if (last.since) await note(line, last, 'died', 0);
  while (living(ticketsOf(line), true).length) { tell(`waiting: a program still works inside the turn of ${who}`); await pause(LOOK); }
}

/** For the next holder and for the site. Only the holder writes it, in one step, over what stands there: blanks cover what was longer. True: done. */
const writePage = (line: Place, page?: Page): Promise<true | undefined> => inTime(() => {
  const words = Buffer.from(JSON.stringify(page ?? {})), file = openSync(join(line.folder, 'holder'), constants.O_RDWR | constants.O_CREAT);
  try { writeSync(file, Buffer.concat([words, Buffer.alloc(Math.max(0, fstatSync(file).size - words.length), ' ')]), 0, null, 0); } finally { closeSync(file); }
  for (const name of namesIn(line.folder)) if (name.startsWith('over-')) try { rmSync(join(line.folder, name)); } catch { /* it names a turn that nobody asks for any more */ }
  return true;
});
/** Says that this turn is over where its page could not be emptied. A new file: nobody can have it in hand. */
const over = ({ folder }: Place, ticket?: string): string => join(folder, `over-${ticket}`);

/** `held`, in seconds: 0 for a turn that was cut off, for nobody knows how long it was. */
const note = ({ folder }: Place, { who = '', what = '', came = 0, since = 0 }: Partial<Page>, end: string, held: number): Promise<void> => inTime(() => {
  const tenth = (x: number) => Number(fixed(Math.max(0, x), 1));
  appendLine(join(folder, 'log.txt'), JSON.stringify({ who, what, began: rounded(since), waited: tenth(since - came), held: tenth(held), end } satisfies LogRow));
});
/** The last turns, the newest last. A line that nobody can read is left out. */
export const logged = ({ folder }: Pick<Place, 'folder'>, most = 2500): LogRow[] => read(join(folder, 'log.txt')).split('\n').filter(Boolean).slice(-most).flatMap((row) => { try { return [JSON.parse(row) as LogRow]; } catch { return []; } });

// ---- beside the turn
/** For a program that somebody started in their turn, `outer`: the line stays shut for it until it is given back. Nothing: that turn is over. */
export async function goInside(line: Place, words: Words, outer: string): Promise<(() => void) | undefined> {
  const { close } = lay(ticketsOf(line), 'inside', words); // before the question: who takes the address after the answer sees it
  if ((await holderOf(line))?.ticket === outer) return close;
  close();
}

/** One of the seats: the same thing, so many times. The last one is kept for quick turns, which would else wait long behind programs that only stand ready, whoever stands before them. */
export async function sit(line: Place, words: Words, say: Say): Promise<() => Promise<void>> {
  const most = words.class === 'quick' ? line.seats : Math.max(1, line.seats - 1), tell = differs(say);
  const seats = Array.from({ length: most }, (_, k) => new Holder(`${line.address}-seat-${k}`));
  const take = async (before: Ticket[]) => {
    const first = !before.length ? 0 : most > 1 && words.class === 'quick' && before.every((t) => t.class !== 'quick') ? most - 1 : most;
    for (const { address } of seats.slice(first)) { const leave = await listen(address, () => ''); if (leave) return leave; }
  };
  return (await inTheLine(join(line.folder, 'seats'), words, seats, take, () => tell(`waiting for one of ${line.seats} seats`))).got;
}
