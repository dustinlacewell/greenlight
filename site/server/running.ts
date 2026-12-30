/** Which program serves this production now, and from which folder: for tools/release.ts, which puts another in its place. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DIR } from '../shared/folders.ts';
import { clockText } from '../../core/formats/times.ts';
import { writeWhole } from '../../core/store/whole.ts';

export interface Running { pid: number; port: number; folder: string; since: string }
/** The top of this copy of Greenlight. */
export const FOLDER = join(import.meta.dirname, '..', '..');
const fileIn = (root: string) => join(root, DIR.cache, 'greenlight', 'site.json');

export function itRuns(root: string, port: number): void {
  const now: Running = { pid: process.pid, port, folder: FOLDER, since: clockText(new Date()) };
  // Without it only the release does not find the site.
  try { writeWhole(fileIn(root), `${JSON.stringify(now)}\n`); } catch (e) { console.error('site.json:', (e as Error).message); }
}
/** Whether a site that is to last, `pnpm start`, serves this production in another program: `pnpm dev` then leaves to it what is done once. */
export function anotherRuns(root: string): boolean {
  const it = whatRuns(root);
  if (!it || it.pid === process.pid) return false;
  try { process.kill(it.pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === 'EPERM'; }
}
export function whatRuns(root: string): Running | undefined {
  try { return JSON.parse(readFileSync(fileIn(root), 'utf8')) as Running; } catch { return undefined; }
}
