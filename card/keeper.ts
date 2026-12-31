/**
 * Waits in the line for one job, starts it, and stays until all that it started has ended, whatever becomes of the command.
 *
 *     node keeper.ts FOLDER apart     starts the keeper as nobody's child, and is gone: `taskkill /T`, and the `timeout` and `kill` of
 *                                     Git for Windows, end a program with all its children, found by the number of the parent
 *     node keeper.ts FOLDER           the keeper. FOLDER: the job's (job.ts)
 *
 * On Windows the job, and all that it started, ends with its keeper. Elsewhere it goes on, and the next holder waits for its group.
 */
import { type ChildProcess, spawn } from 'node:child_process';
import { closeSync, openSync } from 'node:fs';
import { constants, getPriority, setPriority } from 'node:os';
import { appendLine } from '../core/store/append.ts';
import { JobFolder, type Start, type Task } from './job.ts';
import { clock, goInside, inTime, needed, pause, sit, takeTurn } from './line.ts';
import { HOLDS, SITS } from './place.ts';
import { gathered, type System, WINDOWS } from './system.ts';

/** A shell that waits for a word from us, and then becomes the job. If we are gone, it never does. */
const GATE = ['-c', 'read -r go <&3 && exec 3<&- && exec "$@"', 'job'];
const A_MOMENT = 1000, LOOK_AGAIN = 200;
const files = new JobFolder(process.argv[2]), say = (words: string) => void inTime(() => appendLine(files.err, words));
const endsWith = (code: number) => inTime(() => { files.code = code; });

if (process.argv[3]) spawn(process.execPath, [import.meta.filename, files.folder], { cwd: files.folder, stdio: 'ignore', windowsHide: true, detached: true }).unref();
else await keep().catch(async (e: Error) => { say(e.message); await endsWith(files.code ?? 1); }).finally(() => process.exit()); // the helper, and an address we may have, would keep us alive

async function keep(): Promise<void> {
  await inTime(() => { files.keeper = process.pid; });
  if (WINDOWS && getPriority() > constants.priority.PRIORITY_NORMAL) setPriority(constants.priority.PRIORITY_NORMAL); // or a full computer lets the job sit on the card with nothing drawn
  const task = await needed(files.folder, () => files.task), system = await gathered(); // before the job begins, so that nobody escapes, and before we wait, for it takes a moment
  if (!system) throw new Error('Windows does not let us see what a job leaves running, so it was not started.');
  const place = await itsPlace(task, system);
  let code = 1;
  try { if (files.take()) code = await run({ ...task.start, env: { ...task.start.env, ...place.env } }, system, place); } finally { await place.end(code ? 'failed' : 'done'); }
}

/** Where the job stands, once it is its time: what it must know of that, and what gives it back. */
interface Stands { env: Start['env']; names?(child: number): Promise<void>; end(how: 'done' | 'failed'): Promise<void> | void }
async function itsPlace({ place, words, way }: Task, system: System): Promise<Stands> {
  const sits = { [SITS]: place.folder, [HOLDS]: undefined };
  if ('free' in way) return { env: {}, end() {} };
  if ('seat' in way) return { env: sits, end: await sit(place, words, say) };
  const leave = 'inside' in way && await goInside(place, words, way.inside);
  if (leave) return { env: {}, end: leave };
  const turn = await takeTurn(place, words, system, say);
  return { env: { [HOLDS]: `${place.folder}|${turn.ticket}` }, end: turn.end, async names(child) {
    const program = await system.known(child);
    if (program) await turn.names(program, WINDOWS ? undefined : child);
  } };
}

/** Its exit code, when nothing of it runs any more. From the start of the job on nothing in here may throw: the job would end with us. */
async function run(start: Start, system: System, { names }: Stands): Promise<number> {
  const child = await begin(start), ended = endOf(child);
  if (!child.pid) { await endsWith(await ended); return 1; }
  await names?.(child.pid);
  letGo(child);
  const looks = WINDOWS ? setInterval(() => void system.left(child.pid!), A_MOMENT) : undefined; // so that it knows also who will be just ending when the job ends
  const code = await ended;
  clearInterval(looks);
  await untilNothingIsLeft(() => system.left(child.pid!), code);
  return code;
}

/** What the job leaves running may still draw. The command may go before that: if there is more than a moment to wait, it hears why. */
async function untilNothingIsLeft(left: () => Promise<number[]>, code: number): Promise<void> {
  const since = clock();
  for (let still = await left(); still.length; still = await left()) {
    if (files.code === undefined && clock() - since > A_MOMENT) {
      say(`The job has ended, but not all that it started (process ${still.join(', ')}); the line stays shut until then.`);
      await endsWith(code);
    }
    await pause(LOOK_AGAIN);
  }
  if (files.code === undefined) await endsWith(code);
}

/** Elsewhere than on Windows it waits in GATE until the page of the turn names it. */
async function begin({ program, args, verbatim, folder, env }: Start): Promise<ChildProcess> {
  const [out, err] = [await needed(files.out, () => openSync(files.out, 'a')), await needed(files.err, () => openSync(files.err, 'a'))];
  try {
    return WINDOWS
      ? spawn(program, args, { cwd: folder, env, stdio: ['ignore', out, err], windowsHide: true, windowsVerbatimArguments: verbatim })
      : spawn('/bin/sh', [...GATE, program, ...args], { cwd: folder, env, stdio: ['ignore', out, err, 'pipe'], detached: true });
  } finally { closeSync(out); closeSync(err); }
}
function letGo(child: ChildProcess): void {
  const gate = child.stdio[3];
  if (gate && 'end' in gate) gate.on('error', () => {}).end('go\n');
}
function endOf(child: ChildProcess): Promise<number> {
  return new Promise((done) => {
    child.on('error', (e) => { say(e.message); done(1); });
    child.on('exit', (code, signal) => done(code ?? (signal ? -(constants.signals[signal] ?? 1) & 255 : 1)));
  });
}
