/** What the system knows of programs: which still run, and what a job has left running. On Windows only windows.ps1 can tell. */
import { execFileSync, spawn } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

export const WINDOWS = process.platform === 'win32';
/** `began`: when the system started it, so that a number used again is not mistaken. Not there: nobody could tell. */
export interface Program { process: number; began?: string }
/** What a keeper needs. `us`: as long as one of these runs, something of our job may. A program runs until it has ended for good, with all it had on the card. */
export interface System {
  us: Program[];
  /** Nothing: it has ended. */ known(number: number): Promise<Program | undefined>;
  /** Which of these still run. `group`: the job's, elsewhere than on Windows. */ running(programs: Program[], group?: number): Promise<number[]>;
  /** All that this job of ours started, however far down, and that still runs. */ left(job: number): Promise<number[]>;
}

/** Does any program have this number? No proof on Windows that one has ended for good. */
export function answers(number: number): boolean {
  try { process.kill(number, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code !== 'ESRCH'; }
}

/** From now on, all that we start belongs together. Nothing: that can't be had here. */
export async function gathered(): Promise<System | undefined> {
  if (!WINDOWS) return {
    us: [{ process: process.pid, began: beganOf(process.pid) }], running: async (programs, group) => stillRun(programs, group), left: async (job) => groupOf(job),
    async known(number) { const began = beganOf(number); return began ? { process: number, began } : undefined; },
  };
  const ask = helper(), said = await ask(`gather ${process.pid}`) as { us: Program[] } | null;
  const known = async (number: number) => { const began = await ask(`began ${number}`) as string | null; return began ? { process: number, began } : undefined; };
  return said ? {
    ...said, known,
    async running(programs) {
      const all = await Promise.all(programs.map(async (p) => ({ its: p.began, now: await known(p.process) })));
      return all.flatMap(({ its, now }) => (now && (its ?? now.began) === now.began ? [now.process] : []));
    },
    left: async () => (await ask('left') as number[] | null ?? []).filter((one) => one !== process.pid),
  } : undefined;
}

/** windows.ps1, hidden: a line is a question, a line is its answer. It has no time limit, for it ends after us, when our job has. */
function helper(): (question: string) => Promise<unknown> {
  const shell = join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), asked: ((answer: unknown) => void)[] = [];
  // Node ends its own children with itself, but not theirs: so there is a cmd.exe between us, and the helper outlives us
  const line = `"${shell} -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "${join(import.meta.dirname, 'windows.ps1')}""`;
  const program = spawn(process.env['COMSPEC'] ?? 'cmd.exe', ['/d', '/s', '/c', line], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true, windowsVerbatimArguments: true });
  const gone = () => { for (const answer of asked.splice(0)) answer(null); };
  program.on('error', gone).on('exit', gone);
  program.stdin.on('error', gone);
  createInterface(program.stdout).on('line', (line) => asked.shift()?.(JSON.parse(line)));
  return (question) => new Promise((done) => { asked.push(done); program.stdin.write(`${question}\n`); });
}

// ---- elsewhere than on Windows: /proc, or `ps` where there is none
interface Row { process: number; group: number; began: string }
/** What runs, or this one program. One that has ended and only waits for its parent to fetch its code does not run. */
function rows(only?: number): Row[] {
  if (process.platform === 'linux') return (only ? [only] : readdirSync('/proc').map(Number).filter((n) => n > 0)).flatMap((number) => {
    try {
      const text = readFileSync(`/proc/${number}/stat`, 'utf8'), rest = text.slice(text.lastIndexOf(')') + 2).split(' '); // man7.org/linux/man-pages/man5/proc_pid_stat.5.html
      return 'ZXx'.includes(rest[0]) ? [] : [{ process: number, group: Number(rest[2]), began: rest[19] }];
    } catch { return []; }
  });
  let out = '';
  try { out = execFileSync('ps', [...(only ? ['-p', String(only)] : ['-ax']), '-o', 'pid=,pgid=,stat=,lstart='], { encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' } }); } catch { /* nobody has this number */ }
  return out.trim().split('\n').map((row) => row.trim().split(/\s+/)).filter(([, , state]) => state && state[0] !== 'Z').map(([number, group, , ...began]) => ({ process: Number(number), group: Number(group), began: began.join('').replaceAll(':', '') }));
}
export const beganOf = (number: number): string | undefined => rows(number)[0]?.began;
const groupOf = (leader: number): number[] => rows().filter((r) => r.group === leader && r.process !== leader).map((r) => r.process);
function stillRun(programs: Program[], group?: number): number[] {
  const here = programs.filter((p) => { const began = beganOf(p.process); return began && (!p.began || p.began === began); }).map((p) => p.process);
  const isAnother = group && !here.includes(group) && beganOf(group); // the number of our group was given to somebody else, so nobody is left in ours
  return [...here, ...(group && !isAnother ? groupOf(group).filter((one) => !here.includes(one)) : [])];
}
