/** What a production means by living code, the frozen copy of one job, and the watch over it while it runs. */
import { delimiter, join } from 'node:path';
import { at, type Production, SETTINGS } from '../core/production.ts';
import { Living } from '../core/rules/living.ts';
import { Refused } from '../core/refused.ts';
import { read } from '../core/store/files.ts';
import { clearOldCopies, freeze, type Frozen, wayIn } from './freeze.ts';
import { queueOf } from './settings.ts';
import { valueOf } from './which.ts';

type Env = Record<string, string | undefined>;
const NOTES = 'reads-living-code.txt';
/** Ours in Python: what a renderer imports, and what runs at the start of each Python program of a frozen job. */
const CLIENT = join(import.meta.dirname, 'client'), ON_START = join(CLIENT, 'on_start');

export function makeCopy(production: Production, env: Env, who: string, program: string, folders: string[], now: Date): Frozen {
  const { frozen } = queueOf(production), living = livingOf(production);
  const folder = frozen ? at(production, frozen) : at(production, production.pages.own, 'frozen');
  noLivingCodeInPythonPath(production, living, env);
  clearOldCopies(folder, now);
  return freeze({ top: production.root, folder, living, now }, who, program, folders);
}

export const pythonPath = (env: Env, ...folders: string[]): Env => ({ PYTHONPATH: [...folders, CLIENT, valueOf(env, 'PYTHONPATH')].filter(Boolean).join(delimiter) });
/** What the job needs in its environment, so that it notes which living code it reads. */
export function watched(production: Production, copy: Frozen, env: Env): Env {
  const { living, free, code } = livingOf(production);
  return { ...pythonPath(env, ON_START), GREENLIGHT_FROZEN: JSON.stringify({ top: production.root, notes: join(copy.folder, NOTES), living, free, code }) };
}
export const readAllTheSame = (copy: Frozen): string[] => [...new Set(read(join(copy.folder, NOTES)).split('\n').filter(Boolean))].sort();

function livingOf(production: Production): Living {
  const { living, may_read_living: mayRead, code } = queueOf(production), { output, shared_output: shared, cache, intake } = production.paths;
  return new Living(living, [...[output, shared, cache, intake].filter(Boolean), ...mayRead, SETTINGS], code);
}

function noLivingCodeInPythonPath({ root }: Production, living: Living, env: Env): void {
  for (const folder of (valueOf(env, 'PYTHONPATH') ?? '').split(delimiter).filter(Boolean)) {
    let way: string;
    try { way = wayIn(root, folder); } catch { continue; } // outside the production
    if (living.isLiving(way)) throw new Refused(`Not sent: PYTHONPATH names living code, ${folder}. Take it out, or name it in queue.may_read_living of greenlight.json.`);
  }
}
