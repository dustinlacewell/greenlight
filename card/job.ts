/** The folder of one job, `jobs/NAME`: what to start, what it writes, and how it ended. Whoever is stopped in between, the rest is still there to be read. */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { mtime, namesIn, read } from '../core/store/files.ts';
import { writeWhole } from '../core/store/whole.ts';
import { now, type Words } from './line.ts';
import type { Place } from './place.ts';

/** How the job stands to the line: it gets a turn; it sits on a seat and takes its turns itself; it works in the turn of whoever started us; or it needs nothing, for they sit already. */
export type Way = { turn: true } | { seat: true } | { inside: string } | { free: true };
export interface Start { program: string; args: string[]; verbatim: boolean; folder: string; env: Record<string, string | undefined> }
export interface Task { place: Place; words: Words; way: Way; start: Start }
const KEPT_DAYS = 14;

export class JobFolder {
  readonly folder: string;
  constructor(folder: string) { this.folder = folder; }
  #at(name: string): string { return join(this.folder, name); }
  /** Nothing, too, while somebody else has it in hand: whoever asks, asks again. */
  #read(name: string): string { try { return read(this.#at(name)); } catch { return ''; } }

  /** Only we may read the task: it has the job's whole environment. */
  static lay(task: Task): JobFolder {
    const jobs = join(task.place.folder, 'jobs');
    mkdirSync(jobs, { recursive: true });
    for (const name of namesIn(jobs)) try { if (now() - mtime(join(jobs, name)) > KEPT_DAYS * 86_400) new JobFolder(join(jobs, name)).remove(); } catch { /* it is just going */ }
    const files = new JobFolder(mkdtempSync(join(jobs, `${task.words.who.replace(/[^\p{L}\p{N}_-]/gu, '-')}-`)));
    for (const path of [files.out, files.err]) writeFileSync(path, '');
    writeFileSync(files.#at('job.json'), JSON.stringify(task), { mode: 0o600 });
    return files;
  }
  get task(): Task { return JSON.parse(readFileSync(this.#at('job.json'), 'utf8')) as Task; }
  /** Only one can take it: the keeper, to start it, or the command, so that nobody starts it any more. Whoever makes this file has it; the task may be in somebody's hand. */
  take(): boolean {
    try { writeFileSync(this.#at('taken'), '', { flag: 'wx' }); } catch (e) { if ((e as NodeJS.ErrnoException).code === 'EEXIST') return false; throw e; }
    try { rmSync(this.#at('job.json')); } catch { /* it goes with the folder */ }
    return true;
  }

  get out(): string { return this.#at('out'); }
  get err(): string { return this.#at('err'); }
  /** The number of the program that keeps the job. */
  get keeper(): number { return Number(this.#read('keeper')); }
  set keeper(number: number) { writeWhole(this.#at('keeper'), String(number)); }
  get code(): number | undefined { const text = this.#read('end'); return text ? Number(text) : undefined; }
  set code(code: number) { writeWhole(this.#at('end'), String(code)); }
  remove(): void { try { rmSync(this.folder, { recursive: true, force: true, maxRetries: 3 }); } catch { /* what the job left running still writes there */ } }
}
