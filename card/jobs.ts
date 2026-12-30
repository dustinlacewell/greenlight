/** The folder of one job, `jobs/TICKET`: what to start, what it writes, and how it ended. Whoever is stopped in between, the rest is still there to be read. */
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { mtime, namesIn, read } from '../core/store/files.ts';
import { writeWhole } from '../core/store/whole.ts';

export interface Job { program: string; args: string[]; verbatim: boolean; folder: string; env: Record<string, string | undefined> }
const KEPT_DAYS = 14;

export class JobFolder {
  readonly folder: string;
  constructor(line: string, ticket: string) { this.folder = join(line, 'jobs', ticket.replace(/\.json$/, '')); }

  get out(): string { return join(this.folder, 'out'); }
  get err(): string { return join(this.folder, 'err'); }

  /** Only we may read it: it has the job's whole environment, and is gone as soon as the job begins. */
  lay(job: Job): void {
    mkdirSync(this.folder, { recursive: true });
    for (const path of [this.out, this.err]) writeFileSync(path, '');
    writeFileSync(join(this.folder, 'job.json'), JSON.stringify(job), { mode: 0o600 });
  }
  take(): Job | undefined {
    const text = read(join(this.folder, 'job.json'));
    rmSync(join(this.folder, 'job.json'), { force: true });
    return text ? JSON.parse(text) as Job : undefined;
  }
  get hasBegun(): boolean { return existsSync(join(this.folder, 'begun')); }
  /** `process`: its number, once it has one. */
  begins(process?: number): void { writeWhole(join(this.folder, 'begun'), String(process ?? '')); }
  get process(): string { return read(join(this.folder, 'begun')); }
  ends(code: number): void { writeWhole(join(this.folder, 'end'), String(code)); }
  get code(): number | undefined { const text = read(join(this.folder, 'end')); return text ? Number(text) : undefined; }
  remove(): void { rmSync(this.folder, { recursive: true, force: true, maxRetries: 3 }); }
}

export function clearOldJobs(line: string): void {
  for (const name of namesIn(join(line, 'jobs'))) {
    const { folder, hasBegun } = new JobFolder(line, name);
    if (Date.now() / 1000 - mtime(folder) > (hasBegun ? KEPT_DAYS : 1) * 86_400) try { rmSync(folder, { recursive: true, force: true }); } catch { /* somebody reads in it */ }
  }
}
