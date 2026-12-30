/** Writing down who began, and the empty journal of a department that begins for the first time. */
import { begunLine, newestBegun } from '../core/formats/begun.ts';
import { top } from '../core/formats/pages.ts';
import { filled } from '../core/formats/text.ts';
import { clockText } from '../core/formats/times.ts';
import { at, journalOf, page } from '../core/production.ts';
import { Refused } from '../core/refused.ts';
import { appendLine } from '../core/store/append.ts';
import { isFile } from '../core/store/files.ts';
import { changePage, TEXT } from '../core/store/page.ts';
import type { Desk } from './command.ts';

/** Stands in a page of the work until somebody says what the film is. */
export const UNFILLED = 'FILL THIS IN';
/** Stands in a journal until its first maker writes the page. */
export const NOBODY = 'NOBODY HAS WRITTEN HERE YET';
const TITLE = top('who read the vision, the place and the department before a job', 'raw', 'checked', 'written by greenlight begin', 'Begun');
const JOURNAL = `---
what: what {d} is after in this film, what it can do now, and what it tries next
state: raw
basis: memory
from: laid down by greenlight begin
---
# Journal of {d}

${NOBODY}. The first maker removes this line and writes the page. It is rewritten, never added to; 900 words at most.

## What we are after

## What we can do now

## What we can't do yet, worst first

## What we try next, and how somebody else can check that we got there

## What we argue about
`;

/** A job that begins again keeps its place; the newest line counts. */
export async function noteBegun({ production: p, now }: Pick<Desk, 'production' | 'now'>, job: string, place: string, departments: string[]): Promise<void> {
  const before = newestBegun(page(p, p.pages.begun), job);
  if (before && before.place !== place) throw new Refused(`\`${job}\` was the name of a job at ${before.place}. A name is never used twice.`);
  const lay = async (name: string, empty: string): Promise<void> => {
    if (!isFile(at(p, name))) await changePage(at(p, name), TEXT, (text) => text || empty);
  };
  await lay(p.pages.begun, TITLE);
  appendLine(at(p, p.pages.begun), begunLine({ at: clockText(now()), job, place, departments }).trimEnd());
  for (const d of departments) await lay(journalOf(p, d), filled(JOURNAL, { d }));
}
