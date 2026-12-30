/**
 * Starts one job and stays with it until its end, whatever becomes of the command and of the broker.
 *
 *     node keeper.ts PLACE TICKET              the broker has started us: the turn, or the seat, is ours once we have said `mine`
 *     node keeper.ts PLACE TICKET INSIDE       in the turn of somebody who has it already
 *     node keeper.ts PLACE TICKET -            neither turn nor seat: whoever started us sits on one
 *
 * The job writes into files, so nobody has to be there to read. On Windows the system ends it with us, if ever somebody ends us
 * (nodejs.org/api/child_process.html); elsewhere it only begins once the broker knows its number.
 */
import { type ChildProcess, spawn } from 'node:child_process';
import { closeSync, openSync } from 'node:fs';
import { constants } from 'node:os';
import { appendLine } from '../core/store/append.ts';
import { Line } from './connect.ts';
import { type Job, JobFolder } from './jobs.ts';
import type { Place } from './place.ts';
import { liftMyself } from './priority.ts';
import { thisSystem } from './system.ts';

const WINDOWS = process.platform === 'win32';
const [placed, ticket, inside] = process.argv.slice(2);
const place = JSON.parse(placed) as Place;
const [line, files, isFree] = [new Line(place, Infinity), new JobFolder(place.folder, ticket), inside === '-'];

async function keep(): Promise<void> {
  if (!isFree && !await isOurs()) return;
  const job = files.take();
  files.begins();
  const code = job ? await run(job) : 1;
  files.ends(code);
  if (!isFree) await line.say(() => ({ ask: 'done', ticket, end: code ? 'failed' : 'done' }), (answer) => answer['done']);
}

function isOurs(): Promise<boolean> {
  const wish = { ticket, who: 'a job', what: '', inside };
  return line.say(() => (inside ? { ask: 'turn', ...wish } : { ask: 'mine', ticket }), ({ turn }) => (turn === 'yours' ? true : turn === 'no' || turn === 'over' ? false : undefined));
}

/** Its exit code. */
async function run(job: Job): Promise<number> {
  const child = begin(job), ended = endOf(child);
  if (child.pid) {
    files.begins(child.pid);
    await name(child.pid);
    letGo(child);
  }
  const code = await ended;
  if (child.pid && !isFree) for (const left of await leftBy(child.pid, code)) await name(left, true);
  return code;
}
const name = async (number: number, stays = false): Promise<void> => {
  if (!isFree) await line.say(() => ({ ask: 'name', ticket, process: number, stays }), (answer) => answer['noted']);
};

/** Elsewhere than on Windows a shell waits for a word from us, and then becomes the job; if we are gone, it ends. */
const GATE = ['-c', 'read -r go <&3 && exec 3<&- && exec "$@"', 'job'];
function begin({ program, args, verbatim, folder, env }: Job): ChildProcess {
  const [out, err] = [openSync(files.out, 'a'), openSync(files.err, 'a')];
  try {
    return WINDOWS
      ? spawn(program, args, { cwd: folder, env, stdio: ['ignore', out, err], windowsHide: true, windowsVerbatimArguments: verbatim })
      : spawn('/bin/sh', [...GATE, program, ...args], { cwd: folder, env, stdio: ['ignore', out, err, 'pipe'], detached: true });
  } finally { closeSync(out); closeSync(err); }
}
function letGo(child: ChildProcess): void {
  const gate = child.stdio[3];
  if (gate && 'end' in gate) { gate.on('error', () => {}); gate.end('go\n'); }
}

function endOf(child: ChildProcess): Promise<number> {
  return new Promise((done) => {
    child.on('error', (e) => { appendLine(files.err, String(e.message)); done(1); });
    child.on('exit', (code, signal) => done(code ?? (signal ? -signalNumber(signal) & 255 : 1)));
  });
}
const signalNumber = (name_: NodeJS.Signals): number => constants.signals[name_] ?? 1;

/** A job that was ended from outside may have left a program running that still draws. To look costs Windows most of a second, so we look there only when something went wrong. */
async function leftBy(number: number, code: number): Promise<number[]> {
  if (WINDOWS && !code) return [];
  const system = thisSystem();
  try { return await system.leftBy(number); } finally { system.end(); }
}

liftMyself();
await keep();
line.close();
