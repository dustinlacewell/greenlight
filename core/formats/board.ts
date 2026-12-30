/** departments/production/open/board.md: every job in hand (docs/formats/board.md). Pure. */
import { cells, unix, type Read } from './text.ts';

export interface Job { place: string; stage: string; who: string; began: string; minutes: number; handsOver: string }

/** put down with its page and its pictures; somebody goes on with it later */
export const PARKED = 'parked';
const NOT_RUNNING = ['taken', 'dropped', 'waits', PARKED];
export const runs = (job: Pick<Job, 'stage'>): boolean => !NOT_RUNNING.includes(job.stage);

/** What a job may be called. */
export const isJobName = (text: string): boolean => /^[a-z0-9][a-z0-9-]*$/.test(text);

const TIME = /^(?:\d{4}-)?\d\d-\d\d \d\d:\d\d$/;

/** A row is a job if it has six cells and the fourth is a time. */
function jobOf(line: string): Job | undefined {
  if (!line.startsWith('|')) return undefined;
  const [place, stage, who, began = '', minutes, handsOver, ...more] = cells(line);
  if (handsOver === undefined || more.length || !TIME.test(began)) return undefined;
  return { place, stage, who, began, minutes: Number(/^\d*/.exec(minutes)![0]), handsOver };
}
/** The head of the table and the line under it: told by all their cells, for `-` is also a place. */
function isHeading(line: string): boolean {
  const c = cells(line);
  return c.every((x) => /^:?-+:?$/.test(x)) || (['scene', 'place'].includes(c[0]) && !TIME.test(c[3] ?? ''));
}

export function readBoard(page: string): Read<Job> {
  const rows = unix(page).split('\n').filter((line) => line.startsWith('|') && !isHeading(line)).map((line) => ({ line, job: jobOf(line) }));
  return { items: rows.flatMap((r) => r.job ?? []), bad: rows.flatMap((r) => (r.job ? [] : [`board.md: a row is not in its shape: ${r.line.slice(0, 60)}`])) };
}
export const jobs = (page: string): Job[] => readBoard(page).items;

export const jobLine = (j: Job): string => `| ${[j.place, j.stage, j.who, j.began, j.minutes, j.handsOver].map((c) => String(c).replaceAll('|', '/')).join(' | ')} |`;

/** The page with this job at a new stage; one that lay still and goes on begins anew. Nothing: no such job. */
export function withStage(page: string, name: string, stage: string, now: string): string | undefined {
  const lines = page.split('\n');
  const at = lines.findIndex((line) => jobOf(line)?.who === name);
  if (at < 0) return undefined;
  const job = jobOf(lines[at])!;
  const next = { ...job, stage };
  lines[at] = jobLine({ ...next, began: !runs(job) && runs(next) ? now : job.began });
  return lines.join('\n');
}
