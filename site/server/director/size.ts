/** How full the memory of the talk is, and how it is made shorter: by itself where the patron chose, or when they ask. */
import { readFileSync } from 'node:fs';
import { LEAST_WINDOW, type Size } from '../../shared/director.ts';
import { writeWhole } from '../write/atomic.ts';
import { ownFile } from './keep.ts';
import { masked } from './mask.ts';
import type { Heard, Session } from './runner.ts';

/** The largest any model has; the program itself never goes above the limit of its own. */
export const MOST_WINDOW = 1_000_000;
/** Pure. `null`: as the program would do it. */
export const isWindow = (v: unknown, most = MOST_WINDOW): v is number | null => v === null || (Number.isInteger(v) && (v as number) >= LEAST_WINDOW && (v as number) <= most);

/** The window they chose, on this disk: a new start of the program holds to it. */
export interface Chosen { read(): number | undefined; write(tokens: number | null): void }
export function chosenIn(root: string): Chosen {
  const path = ownFile(root, 'compact-at.json');
  return {
    read() {
      try { const { tokens } = JSON.parse(readFileSync(path, 'utf8')) as { tokens?: unknown }; return typeof tokens === 'number' && isWindow(tokens) ? tokens : undefined; } catch { return undefined; }
    },
    write: (tokens) => writeWhole(path, `${JSON.stringify({ tokens })}\n`),
  };
}

const thousands = (n: number) => `${Math.round(n / 1000)}k`;
type Compacted = Extract<Heard, { is: 'compacted' }>;
export const shorterWords = ({ from, to }: Compacted): string => `The director's memory was made shorter${to === undefined ? '' : `: ${thousands(from)} to ${thousands(to)}`}.`;

const EVERY = 30_000;
const PATIENCE = 15_000;
interface Parts {
  chosen: Chosen;
  session(): Session | undefined;
  show(size: Size | undefined): void;
  say(words: string): void;
  now(): number;
  every?: number;
}
export function sizes({ chosen, session, show, say, now, every = EVERY }: Parts) {
  let known: Omit<Size, 'compacting' | 'chosen'> | undefined;
  /** they asked for it: it waits for the end of the turn, or has been handed to the program */
  let asked: 'waits' | 'runs' | undefined;
  let compacting = false;
  let last = -Infinity;
  /** only the newest question is heard */
  let question = 0;

  function tell(): void {
    const at = chosen.read();
    show(known && { ...known, ...(at ? { chosen: at } : {}), ...(compacting || asked ? { compacting: true } : {}) });
  }
  async function look(): Promise<void> {
    const mine = ++question;
    last = now();
    let late: ReturnType<typeof setTimeout> | undefined;
    const size = await Promise.race([session()?.size() ?? Promise.resolve(undefined), new Promise<undefined>((r) => { late = setTimeout(r, PATIENCE, undefined); })]).catch(() => undefined);
    clearTimeout(late);
    if (mine !== question) return;
    known = size;
    tell();
  }
  function begin(): void {
    asked = 'runs';
    tell();
    session()?.compact();
  }
  return {
    /** It works: how full it is may have changed. */
    works(): void { if (now() - last >= every) void look(); },
    /** Its turn is over. `well`: without trouble. True: what they asked for begins now. */
    rests(well = true): boolean {
      const begins = well && asked === 'waits';
      asked = undefined;
      compacting = false;
      if (begins) begin(); else { tell(); void look(); }
      return begins;
    },
    runs: (): boolean => compacting || asked === 'runs',
    /** `working`: a turn runs, and it waits for the end of it. Asked for twice it is done once. */
    ask(working: boolean): void {
      if (asked === 'runs' || compacting) return;
      if (working) { asked = 'waits'; tell(); } else begin();
    },
    hear(h: Extract<Heard, { is: 'compacting' }>): void {
      const failed = asked === 'runs' && h.failed !== undefined;
      compacting = h.on;
      if (failed) { asked = undefined; say(`The director's memory was not made shorter${h.failed ? `: ${masked(h.failed)}` : '.'}`); }
      tell();
    },
    done(h: Compacted): void {
      compacting = false;
      if (asked === 'runs') asked = undefined;
      if (known && h.to !== undefined) known = { ...known, used: h.to };
      tell();
      say(shorterWords(h));
      void look();
    },
    async choose(tokens: number | null): Promise<void> {
      chosen.write(tokens);
      tell();
      // A program that does not take it now takes it when it is next started.
      await session()?.compactAt(tokens).catch((e: Error) => console.error('the size of the memory was not taken:', e.message));
      if (session()) void look();
    },
    gone(): void { question++; known = undefined; asked = undefined; compacting = false; last = -Infinity; tell(); },
  };
}
