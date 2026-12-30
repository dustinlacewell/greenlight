/** One job, from the command that sends it to its exit code. The job outlives this command, and the line stays shut until it has ended by itself. */
import { closeSync, openSync, readSync } from 'node:fs';
import { join } from 'node:path';
import type { Wish } from '../core/rules/turns.ts';
import { Refused } from '../core/refused.ts';
import { apart } from './apart.ts';
import { type Answer, Line } from './connect.ts';
import { type Job, JobFolder } from './jobs.ts';
import { answers } from './system.ts';
import { HOLDS, LINE, type Place, SENDER, SITS } from './place.ts';

type Env = Record<string, string | undefined>;
/** How the job stands to the line: it gets a turn; it sits on a seat and takes its turns itself; or whoever started us has one of the two. */
export type Way = { turn: true } | { seat: true } | { inside: string } | { free: true };
export interface Told { out(bytes: Uint8Array): Promise<void>; err(bytes: Uint8Array): Promise<void>; say(words: string): void }

let count = 0;
/** The names stand in the order of coming, and nobody else has the same (site/server/model/line-order.ts reads the number of the program from it). */
export const newTicket = (): string => `${(BigInt(Date.now()) * 1_000_000n).toString().padStart(20, '0')}-${process.pid}-${count++}.json`;

export async function sendJob(place: Place, wish: Omit<Wish, 'ticket' | 'came' | 'gave'>, job: Job, way: Way, told: Told): Promise<number> {
  const ticket = newTicket(), line = new Line(place), files = new JobFolder(place.folder, ticket), came = Date.now() / 1000;
  const whole = { ...wish, ticket, came, gave: [] };
  await line.say(() => ({ ask: 'status' }), () => true); // now we know who we are
  files.lay({ ...job, env: { ...job.env, ...about(place, line, ticket, way) } });
  const reader = follow(files, told);
  const stop = stoppedByHand(() => {
    if (files.hasBegun) return told.say(`The job goes on until it ends by itself (process ${files.process}); the line stays shut until then.`);
    files.remove(); // the broker sees that we are gone, and nobody starts it any more
    process.exit(130);
  });
  try {
    if ('turn' in way || 'seat' in way) {
      const ended = line.say(() => ({ ask: 'send', ...whole, warm: 'seat' in way }), (answer) => heard(answer, told));
      let isOver = false;
      await Promise.race([ended, itsCode(files, () => isOver)]).finally(() => { isOver = true; }); // the line may stay shut longer, for what the job has left running
    }
    else await besideTheLine(line, place, whole, way, files, told);
    await reader.toTheEnd();
    const { code } = files;
    if (code === undefined) told.say('The job has ended without a word: its program was ended from outside.');
    files.remove();
    return code ?? 1;
  } finally { stop(); reader.stop(); line.close(); }
}

/** What the job needs in its environment to know where it stands. */
function about(place: Place, line: Line, ticket: string, way: Way): Env {
  const known = { [LINE]: JSON.stringify({ ...place, node: process.execPath, open: join(import.meta.dirname, 'open.ts') }), [SENDER]: JSON.stringify(line.me) };
  if ('seat' in way) return { ...known, [SITS]: place.folder, [HOLDS]: undefined };
  return 'free' in way ? known : { ...known, [HOLDS]: `${place.folder}|${ticket}` };
}

function heard({ turn, say }: Answer, told: Told): true | undefined {
  if (say) told.say(say);
  if (turn === 'failed') throw new Refused('The job could not be started. What went wrong stands beside the line, in broker.txt.');
  return turn === 'ended' || undefined;
}

/** We stand inside a turn that goes on for as long as we do, so its line is shut, and the job begins at once. */
async function besideTheLine(line: Line, place: Place, wish: Wish, way: Way, files: JobFolder, told: Told): Promise<void> {
  const ours = `${wish.ticket}+`;
  if ('inside' in way) await line.say(() => ({ ask: 'turn', ...wish, ticket: ours, inside: way.inside }), (answer) => heard(answer, told) ?? (answer['turn'] === 'yours' || undefined));
  apart('keeper.ts', [JSON.stringify(place), wish.ticket, 'inside' in way ? ours : '-'], place.folder);
  await itsEnd(files);
  if ('inside' in way) await line.say(() => ({ ask: 'done', ticket: ours }), (answer) => answer['done']);
}
async function itsCode(files: JobFolder, isOver: () => boolean): Promise<void> {
  while (files.code === undefined && !isOver()) await pause(200);
  await pause(1000); // mostly the broker says it sooner, and then the turn is written down too
}
/** It has written its code, or its program is gone without one. */
async function itsEnd(files: JobFolder): Promise<void> {
  const since = Date.now();
  for (let goneSince = 0; files.code === undefined; await pause(100)) {
    if (!files.hasBegun) { if (Date.now() - since > A_KEEPER_COMES) throw new Refused('The job could not be started.'); continue; }
    const number = Number(files.process);
    if (!number || answers(number)) goneSince = 0;
    else if (Date.now() - (goneSince ||= Date.now()) > A_LAST_WORD) return;
  }
}
const A_KEEPER_COMES = 60_000, A_LAST_WORD = 5000;
const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

// ---- what the job writes, told as it comes
function follow(files: JobFolder, told: Told) {
  const streams = ([[files.out, told.out], [files.err, told.err]] as const).map(([path, tell]) => ({ file: openSync(path, 'r'), tell, at: 0 }));
  const part = Buffer.alloc(1 << 16);
  let isOver = false;
  const once = async (): Promise<void> => {
    for (const s of streams) {
      for (let n = readSync(s.file, part, 0, part.length, s.at); n > 0; n = readSync(s.file, part, 0, part.length, s.at)) {
        s.at += n;
        await s.tell(Uint8Array.prototype.slice.call(part, 0, n));
      }
    }
  };
  const all = (async () => { while (!isOver) { await once(); await pause(100); } await once(); })().finally(() => { for (const { file } of streams) closeSync(file); });
  all.catch(() => {}); // whoever waits for the end hears of it
  return {
    async toTheEnd(): Promise<void> { isOver = true; await all; },
    stop(): void { isOver = true; },
  };
}

/** While we wait, somebody who types Ctrl-C hears what that does. Afterwards whoever listened before listens again. */
function stoppedByHand(act: () => void): () => void {
  const before = process.listeners('SIGINT');
  process.removeAllListeners('SIGINT').on('SIGINT', act);
  return () => { process.off('SIGINT', act); for (const one of before) process.on('SIGINT', one as () => void); };
}
