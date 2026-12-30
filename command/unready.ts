/** Why the review gate stays shut. Empty: the maker began, wanted something, handed in, and the department keeps its journal and exam. */
import { join } from 'node:path';
import { begun as begunIn, newestBegun } from '../core/formats/begun.ts';
import { LETTER } from '../core/formats/text.ts';
import { daysSince, when } from '../core/formats/times.ts';
import { wants } from '../core/formats/wants.ts';
import { at, journalOf, page, shown, type Production } from '../core/production.ts';
import { isFile, matching, mtime, read } from '../core/store/files.ts';
import { NOBODY } from './begun.ts';
import type { Desk } from './command.ts';
import { account, neverBegan, newestHandIn } from './hand-ins.ts';

type At = Pick<Desk, 'production' | 'now' | 'run'>;
const EXAM_AFTER_JOBS = 3;
const EXAM_EVERY_DAYS = 7;

export function unready(desk: At, job: string): string[] {
  const p = desk.production;
  const begun = newestBegun(page(p, p.pages.begun), job);
  if (!begun) return [neverBegan(job)];
  const since = when(begun.at, desk.now())!;
  return [
    ...(wants(page(p, p.pages.wants)).some((w) => w.job === job) ? [] : [`the maker wanted nothing of their own: greenlight want ${job} "I want ..."`]),
    ...handedIn(desk, job, since),
    ...begun.departments.flatMap((d) => [...journal(p, d, since), ...exam(desk, d)]),
  ];
}

/** The hand-in looked at the look-back and at what it changed; here it only has to be there. */
function handedIn(desk: At, job: string, since: Date): string[] {
  const last = newestHandIn(desk, job);
  if (last && when(last.at.slice(0, 16), desk.now())! >= since) return [];
  return [`nothing of this job was handed in: greenlight hand-in ${job} FILE`, ...account(desk, job).lacks];
}

function journal(p: Production, department: string, since: Date): string[] {
  const name = journalOf(p, department);
  const text = page(p, name);
  if (!text || text.includes(NOBODY)) return [`the journal of ${department} is still empty: ${name}`];
  if (mtime(at(p, name)) < since.getTime() / 1000) return [`nobody touched the journal of ${department} in this job. What can it do now that it could not before? ${name}`];
  return [];
}

function exam(desk: At, department: string): string[] {
  const owed = examOwed(desk, department);
  if (!owed) return [];
  const where = examPage(desk.production, department);
  return ['jobs' in owed ? `${department} has begun ${owed.jobs} jobs and never sat its exam: ${where}` : `${department} sat no exam for ${owed.days} days: ${where}`];
}

/** After so many jobs without one, or so many days since the last. */
export function examOwed(desk: Pick<At, 'production' | 'now'>, department: string): { jobs: number } | { days: number } | undefined {
  const jobs = jobsOf(desk.production, department);
  const days = daysSinceExam(desk, department);
  if (days === undefined) return jobs >= EXAM_AFTER_JOBS ? { jobs } : undefined;
  return days > EXAM_EVERY_DAYS ? { days } : undefined;
}
/** So many jobs were begun for this department. */
export const jobsOf = (p: Production, department: string): number => begunIn(page(p, p.pages.begun)).filter((b) => b.departments.includes(department)).length;

/** The production's own exam goes before the shared one. */
function examPage(p: Production, department: string): string {
  const pages = [at(p, p.paths.departments, department, 'exam.md'), join(p.craft, department, 'exam.md')];
  return shown(p, pages.find(isFile) ?? pages[0]);
}

const DAY = new RegExp(`(?<![${LETTER}])\\d{4}-\\d\\d-\\d\\d(?![${LETTER}])`, 'gu');
/** Exam results are table rows with a day like 2027-03-02, in exam*.md and exam/*.md of the production's own folder of that department. */
function daysSinceExam({ production: p, now }: Pick<At, 'production' | 'now'>, department: string): number | undefined {
  const folder = at(p, p.paths.departments, department);
  const files = [...matching(folder, '*.md').filter((f) => f.toLowerCase().startsWith('exam')), ...matching(folder, 'exam/*.md')];
  const rows = files.flatMap((f) => read(join(folder, f)).split('\n')).filter((line) => line.startsWith('|'));
  const newest = rows.flatMap((line) => line.match(DAY) ?? []).sort().at(-1);
  return newest === undefined ? undefined : daysSince(newest, now());
}
