/** What the system knows of programs: when one began, whether it still lives, who started it. Everything here only looks. */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import type { Program } from '../core/rules/turns.ts';
import { Helper } from './helper.ts';

export interface System {
  /** The program of this number, with the time it was started, if anybody can tell. */
  known(process: number): Promise<Program>;
  /** Nothing: nobody can tell. */
  lives(program: Program): Promise<boolean | undefined>;
  /** The names of the programs that started this one, the next one first. Empty where nobody can tell. */
  above(process: number): Promise<string[]>;
  /** From now on all that this program starts belongs together under this name, and all that those start. False: that can't be had here. */
  gather(process: number, name: string): Promise<boolean>;
  /** What belongs together under this name, or was started by this program, and still runs. The one who gathered is among them. Nothing: nobody can tell. */
  left(name: string, process: number): Promise<number[] | undefined>;
  end(): void;
}

/** `stays`: it is going to gather, and keeps that until the end. */
export function thisSystem(stays = false): System {
  const { beganOf, ...rest } = process.platform === 'win32' ? onWindows(stays) : process.platform === 'linux' ? ON_LINUX : ELSEWHERE;
  return {
    ...rest,
    known: async (number) => ({ process: number, began: await beganOf(number) }),
    async lives(program) {
      if (!answers(program.process)) return false;
      const began = await beganOf(program.process);
      if (began === OVER) return false;
      if (program.began && began) return program.began === began;
      return answers(program.process) ? undefined : false;
    },
  };
}

/** Does any program have this number? */
export function answers(number: number): boolean {
  try { process.kill(number, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code !== 'ESRCH'; }
}

type Knows = Omit<System, 'known' | 'lives'> & { beganOf(process: number): Promise<string | undefined> };

function onWindows(stays: boolean): Knows {
  const helper = new Helper(stays);
  return {
    beganOf: async (number) => { const said = await helper.ask(`began ${number}`); return typeof said === 'string' ? said : undefined; },
    above: async (number) => listed(await helper.ask(`above ${number}`)) as string[],
    gather: async (number, name) => await helper.ask(`gather ${number} ${name}`) === true,
    left: async (name) => { const said = await helper.ask(`in ${name}`); return Array.isArray(said) ? said as number[] : undefined; },
    end: () => helper.end(),
  };
}
const listed = (said: unknown): unknown[] => (Array.isArray(said) ? said : []);

/** man7.org/linux/man-pages/man5/proc_pid_stat.5.html: the name stands in brackets; then state (0), parent (1), group (2), start (19). */
function stat(number: number): { name: string; rest: string[] } | undefined {
  try {
    const text = readFileSync(`/proc/${number}/stat`, 'utf8'), end = text.lastIndexOf(')');
    return { name: text.slice(text.indexOf('(') + 1, end), rest: text.slice(end + 2).split(' ') };
  } catch { return undefined; }
}
/** It has ended, and only waits for its parent to fetch its code. */
const OVER = 'over';
const isOver = (state: string): boolean => 'ZXx'.includes(state);
/** A job has a group of its own, so there nothing has to be gathered. */
const BY_GROUP = { gather: async () => true, end: () => {} };
const ON_LINUX: Knows = {
  ...BY_GROUP,
  /** Ticks since the start of the computer, and which start that was. */
  beganOf: async (number) => { const s = stat(number); return s && (isOver(s.rest[0]) ? OVER : `${s.rest[19]} ${readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim()}`); },
  above: async (number) => {
    const names: string[] = [];
    for (let s = stat(number); s && names.length < 40;) { s = stat(Number(s.rest[1])); if (s) names.push(s.name); }
    return names;
  },
  left: async (_, number) => readdirSync('/proc').map(Number).filter((n) => { const s = n > 0 && n !== number && stat(n); return s && s.rest[2] === String(number) && !isOver(s.rest[0]); }),
};

const ps = (...args: string[]): string => { try { return execFileSync('ps', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, LC_ALL: 'C' } }).trim(); } catch { return ''; } };
const ELSEWHERE: Knows = {
  ...BY_GROUP,
  beganOf: async (number) => { const [state, ...began] = ps('-o', 'stat=,lstart=', '-p', String(number)).split(/\s+/); return began.length ? (isOver(state[0]) ? OVER : began.join(' ')) : undefined; },
  above: async (number) => {
    const names: string[] = [];
    for (let at = number; at > 1 && names.length < 40;) {
      at = Number(ps('-o', 'ppid=', '-p', String(at)));
      if (at > 0) names.push(ps('-o', 'comm=', '-p', String(at)).split('/').at(-1)!);
    }
    return names;
  },
  left: async (_, number) => ps('-axo', 'pid=,pgid=,stat=').split('\n').map((row) => row.trim().split(/\s+/)).filter(([one, group, state]) => group === String(number) && one !== group && !isOver(state[0])).map(([one]) => Number(one)),
};
