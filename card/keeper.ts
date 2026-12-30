/**
 * Starts one job and stays with it until its end, whatever becomes of the command and of the broker.
 *
 *     node keeper.ts PLACE TICKET              the broker has started us: the turn, or the seat, is ours once we have said `mine`
 *     node keeper.ts PLACE TICKET INSIDE       in the turn of somebody who has it already
 *     node keeper.ts PLACE TICKET -            neither turn nor seat: whoever started us sits on one
 *
 * The job writes into files, so nobody has to be there to read. On Windows the system ends it with us, if ever somebody ends us,
 * and all that it has started (nodejs.org/api/child_process.html); elsewhere it only begins once the broker knows its number.
 * What the job leaves running may still draw. So the turn, or the seat, stays ours until that has ended too.
 */
import { type ChildProcess, spawn } from 'node:child_process';
import { closeSync, openSync } from 'node:fs';
import { constants } from 'node:os';
import { appendLine } from '../core/store/append.ts';
import { Line } from './connect.ts';
import { type Job, JobFolder } from './jobs.ts';
import { LINE, type Place } from './place.ts';
import { liftMyself } from './priority.ts';
import { thisSystem } from './system.ts';

const WINDOWS = process.platform === 'win32';
const [placed, ticket, inside] = process.argv.slice(2);
const place = JSON.parse(placed) as Place;
const [line, files, system, isFree] = [new Line(place, Infinity), new JobFolder(place.folder, ticket), thisSystem(true), inside === '-'];
const A_MOMENT = 1000, LOOK_AGAIN = 500;

async function keep(): Promise<void> {
  process.env[LINE] ??= placed; // from here on we are part of the job
  const canWatch = isFree || await system.gather(process.pid, ticket); // before the job begins, so that nobody escapes
  if (!isFree && !await isOurs()) return;
  const job = files.take();
  files.begins();
  if (!canWatch) appendLine(files.err, 'Windows does not let us see what a job leaves running, so it was not started.');
  const { code, number } = job && canWatch ? await run(job) : { code: 1 };
  if (number && !isFree) await untilNothingIsLeft(number, () => files.ends(code));
  else files.ends(code);
  if (!isFree) await line.say(() => ({ ask: 'done', ticket, end: code ? 'failed' : 'done' }), (answer) => answer['done']);
}

function isOurs(): Promise<boolean> {
  const wish = { ticket, who: 'a job', what: '', inside };
  return line.say(() => (inside ? { ask: 'turn', ...wish } : { ask: 'mine', ticket }), ({ turn }) => (turn === 'yours' ? true : turn === 'no' || turn === 'over' ? false : undefined));
}

/** Its exit code, and the number it had. */
async function run(job: Job): Promise<{ code: number; number?: number }> {
  const child = begin(job), ended = endOf(child);
  if (child.pid) {
    files.begins(child.pid);
    await name(child.pid);
    letGo(child);
  }
  return { code: await ended, number: child.pid };
}
const name = async (number: number): Promise<void> => {
  if (!isFree) await line.say(() => ({ ask: 'name', ticket, process: number }), (answer) => answer['noted']);
};

/** Until all that the job started has ended. `tell`: the command may go; if there is more than a moment to wait, it hears why, and goes before that. */
async function untilNothingIsLeft(number: number, tell: () => void): Promise<void> {
  const since = Date.now();
  for (let isTold = false; ; await pause(isTold ? LOOK_AGAIN : 50)) {
    const left = (await system.left(ticket, number))?.filter((one) => one !== process.pid);
    if (left && !left.length) return isTold ? undefined : tell();
    if (isTold || Date.now() - since < A_MOMENT) continue;
    appendLine(files.err, `The job has ended, but not all that it started${left ? ` (process ${left.join(', ')})` : ''}; the line stays shut until then.`);
    tell();
    isTold = true;
  }
}
const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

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

liftMyself();
await keep();
line.close();
system.end();
