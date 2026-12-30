/**
 * The line between the site and the program in which the director runs: one line of JSON for each message, over a named
 * pipe (Windows) or a socket file, which only this computer has and no web page can reach. Its name comes from the folder of
 * the production, and only one program can hold it: so one production has one director, whatever number of sites it has.
 *
 * A site and a director's program of different versions talk over it for as long as the director works on. So this
 * form may only grow.
 */
import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import type { Socket } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { News, Point, Said, Standing } from '../../shared/director.ts';
import type { Outside } from '../../../core/formats/outside.ts';
import type { Pair } from '../../shared/models.ts';

export interface SayMore { id: string; pictures?: string[]; on?: Point; /** the message it replies to */ to?: string }
type Soon<T> = T | Promise<T>;
/** What the site sees of the director, whether it runs beside it or, in a test, in the same program. */
export interface Talker {
  say(words: string, more: SayMore): Soon<Said>;
  answer(id: string, yes: boolean, forGood?: boolean): Soon<boolean>;
  stop(): Soon<void>;
  stopOne(id: string): Soon<void>;
  again(): Soon<void>;
  /** in tokens; `null`: where the program would do it by itself */
  compactAt(tokens: number | null): Soon<void>;
  compact(): Soon<void>;
  /** the model and effort of the director, from the next turn on */
  choose(pair: Pair): Soon<void>;
  /** the account it runs on. False: the talk is moving already */
  useAccount(id: string, folder?: string, outside?: Outside): Soon<boolean>;
  stayOnAccount(): Soon<boolean>;
  wake(): void;
  listen(page: (news: News) => void): { standing: Standing; stop(): void };
  /** the site ends; the director goes on */
  end(): void;
}

/** `leave`: end as soon as nothing is in hand; a newer one waits to take its place. */
export type Doing = 'say' | 'answer' | 'stop' | 'stopOne' | 'again' | 'compactAt' | 'compact' | 'choose' | 'useAccount' | 'useOutside' | 'stayOnAccount' | 'leave';
export interface Ask { n: number; do: Doing; with: unknown[] }
export type Tell = { hello: { version: string; standing: Standing } } | { news: News } | { n: number; done?: unknown; error?: string };

export function lineOfProduction(root: string, system = process.platform): string {
  const home = realpathSync(root);
  const name = `greenlight-director-${createHash('sha256').update(system === 'win32' ? home.toLowerCase() : home).digest('hex').slice(0, 16)}`;
  return system === 'win32' ? `\\\\.\\pipe\\${name}` : join(tmpdir(), `${name}.sock`);
}

/** Whole messages out of what comes in pieces; the returned function sends one. */
export function wire<In, Out>(socket: Socket, hear: (message: In) => void): (message: Out) => void {
  let half = '';
  socket.setEncoding('utf8');
  socket.on('data', (piece: string) => {
    const lines = (half + piece).split('\n');
    half = lines.pop()!;
    for (const line of lines) if (line) hear(JSON.parse(line) as In);
  });
  return (message) => { if (socket.writable) socket.write(`${JSON.stringify(message)}\n`); };
}
