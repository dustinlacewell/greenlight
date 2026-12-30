/**
 * What of a line stands on the disk. `turn.json` and `loaded.json` are what a new broker begins with. `holder` and `tickets/` are
 * written for readers only (site/server/read/card-line.ts), `log.txt` has one line of JSON for each turn.
 */
import { closeSync, constants, fstatSync, mkdirSync, openSync, readdirSync, readFileSync, rmSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { fixed, rounded } from '../core/formats/numbers.ts';
import { LOG_KEPT, type LogRow, type Room, type Seat, type State, type Turn } from '../core/rules/turns.ts';
import { appendLine } from '../core/store/append.ts';
import { read } from '../core/store/files.ts';
import { inHand, writeWhole } from '../core/store/whole.ts';
import { answers } from './system.ts';

export interface Loaded { seats: Seat[]; rooms: Room[] }
/** No name of a ticket may lead to another folder. */
export const isTicket = (name: unknown): name is string => typeof name === 'string' && /^[\w-][\w.+-]{0,200}$/.test(name);
export const logOf = (folder: string): string => join(folder, 'log.txt');
export const STOPPED = 'warm-start-stopped.txt';

export class Pages {
  readonly folder: string;
  readonly #tickets = new Map<string, string>();
  #holder?: number;
  #shown = '';

  constructor(folder: string) {
    this.folder = folder;
    mkdirSync(join(folder, 'tickets'), { recursive: true });
  }

  // ---- what a new broker begins with
  get turnPage(): string { return join(this.folder, 'turn.json'); }
  /** The turn that somebody may be working in. One that was never granted, or that is over with nothing left of it, is given to `clear`. */
  turn(clear: (turn: Turn) => void): Turn | undefined {
    const turn = JSON.parse(read(this.turnPage) || '{}') as Partial<Turn>;
    if (!turn.is) return undefined;
    if (!isTicket(turn.ticket) || !Array.isArray(turn.programs) || !Array.isArray(turn.within) || typeof turn.since !== 'number') throw new Error('it is no turn');
    if (turn.is === 'going' || turn.within.length) return turn as Turn;
    clear(turn as Turn);
    return undefined;
  }
  writeTurn(turn?: Turn): void {
    const { door: _, watch: __, unsure: ___, ...lasting } = turn ?? ({} as Turn);
    writeWhole(this.turnPage, `${JSON.stringify(turn ? { ...lasting, within: turn.within.map(({ door: ____, ...inside }) => inside) } : {})}\n`);
  }
  loaded(): Loaded {
    const { seats = [], rooms = [] } = JSON.parse(read(join(this.folder, 'loaded.json')) || '{}') as Partial<Loaded>;
    return { seats, rooms };
  }
  writeLoaded({ seats, rooms }: Loaded): void {
    writeWhole(join(this.folder, 'loaded.json'), `${JSON.stringify({ seats: seats.map(({ watch: _, ...seat }) => seat), rooms })}\n`);
  }

  // ---- the log
  note({ who, what, began, waited, held, end, said, broken }: LogRow): void {
    const tenth = (x: number) => Number(fixed(x, 1));
    appendLine(logOf(this.folder), JSON.stringify({ who, what, began: rounded(began), waited: tenth(waited), held: tenth(held), end, ...(said ? { said, broken } : {}) }));
  }
  stopTheWarmStart(words: string): void {
    const page = join(this.folder, STOPPED);
    if (!read(page)) writeWhole(page, `${words}\n`); // the first one stays: what comes after it is often only its echo
  }

  // ---- for readers
  /**
   * Holds `holder` open. The older line, in Python, then finds it taken on Windows, so the two never draw at once there; and we see
   * whether the older one has it. Gives what is in the way.
   */
  olderLine(): string | undefined {
    const path = join(this.folder, 'holder');
    if (this.#holder !== undefined) return undefined;
    try {
      const { broker, process, left, over } = JSON.parse(read(path).trim() || '{}') as Record<string, unknown>;
      if (!broker && typeof process === 'number' && !left && !over && answers(process)) return this.#older(path);
      this.#holder = openSync(path, constants.O_RDWR | constants.O_CREAT);
      this.#write('{}');
      return undefined;
    } catch (e) {
      if (inHand(e)) return this.#older(path);
      if (e instanceof SyntaxError) return `${path} can not be read, so nobody can tell whether the older line still works there`;
      throw e;
    }
  }
  #older(path: string): string { return `the older line still works here (${path}). It has to end first`; }

  show(state: State): void {
    const { turn } = state;
    this.#write(!turn || turn.is === 'starting' || turn.is === 'taking' ? '{}' : JSON.stringify({ ...plain(turn), since: turn.since, process: turn.programs.at(-1)?.process, ...(turn.is === 'left' ? { left: true } : {}), broker: process.pid }));
    const now = new Map([...state.waiting].map((t) => [`${t.ticket.replace(/\.json$/, '')}.json`, JSON.stringify({ ...plain(t), process: state.doors[t.door]?.program.process, broker: process.pid })]));
    for (const [name, text] of now) if (this.#tickets.get(name) !== text) writeWhole(join(this.folder, 'tickets', name), text);
    for (const name of this.#tickets.keys()) if (!now.has(name)) rmSync(join(this.folder, 'tickets', name), { force: true });
    this.#tickets.clear();
    for (const [name, text] of now) this.#tickets.set(name, text);
  }
  /** What the last broker left there. The tickets of the older line have no `broker`. */
  clearTickets(): boolean {
    const ours = readdirSync(join(this.folder, 'tickets')).filter((name) => { try { return !!JSON.parse(read(join(this.folder, 'tickets', name))).broker; } catch { return name.endsWith('.half'); } });
    for (const name of ours) rmSync(join(this.folder, 'tickets', name), { force: true });
    return ours.length > 0;
  }
  close(): void { if (this.#holder !== undefined) closeSync(this.#holder); this.#holder = undefined; }

  /** In one step, so that nobody reads half of it: blanks cover what was longer. */
  #write(text: string): void {
    if (this.#holder === undefined || text === this.#shown) return;
    const words = Buffer.from(text), size = fstatSync(this.#holder).size;
    writeSync(this.#holder, Buffer.concat([words, Buffer.alloc(Math.max(0, size - words.length), ' ')]), 0, null, 0);
    this.#shown = text;
  }
}

const plain = ({ ticket, who, what, came, guess, behind, gave, said }: Pick<Turn, 'ticket' | 'who' | 'what' | 'came' | 'guess' | 'behind' | 'gave' | 'said'>) => ({ who, what, came, guess, behind, gave, said, ticket });

/** The last turns, the newest last. A line that nobody can read is left out. */
export const logged = (folder: string): LogRow[] => read(logOf(folder)).split('\n').slice(-LOG_KEPT - 1).flatMap((row) => { try { return row ? [JSON.parse(row) as LogRow] : []; } catch { return []; } });
