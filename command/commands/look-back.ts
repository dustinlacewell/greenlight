import { newestBegun } from '../../core/formats/begun.ts';
import { lookBackForm } from '../../core/formats/lookbacks.ts';
import { clockText } from '../../core/formats/times.ts';
import { at, departmentNames, lookBackOf, page } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { signOf } from '../../core/rules/signs.ts';
import { label, unopened } from '../../core/rules/told.ts';
import { isFile } from '../../core/store/files.ts';
import { writeWhole } from '../../core/store/whole.ts';
import { maybe, option } from '../args.ts';
import { command, type Desk } from '../command.ts';
import { events, marksOf } from '../feeds.ts';
import { account } from '../hand-ins.ts';
import { askedOfDepartments } from '../open-lines.ts';

const about = `    greenlight look-back JOB                lays down the page to fill in, or says what it still lacks
    greenlight look-back                    every open line that asks something of a department
    greenlight look-back --of DEPARTMENT    the open lines of one department

Answer an open line with \`greenlight answer SIGN "changed: FILE"\`.`;

export default command({
  about,
  takes: { job: maybe(), of: option('', undefined, { shown: 'DEPARTMENT' }) },
  run(desk, { job, of }) {
    if (!job) return openOnes(desk, of);
    const p = desk.production;
    if (!newestBegun(page(p, p.pages.begun), job)) throw new Refused(`\`${job}\` never began: greenlight begin ${job} PLACE DEPARTMENT`);
    if (!isFile(at(p, lookBackOf(p, job)))) return layDown(desk, job);
    const missing = account(desk, job).lacks;
    desk.say((missing.length ? missing : [`It is whole. Hand in the piece with it: greenlight hand-in ${job} FILE`]).join('\n'));
    neverOpened(desk, job);
    return missing.length ? 1 : 0;
  },
});

function openOnes({ production, say }: Desk, of: string | undefined): void {
  for (const { line, job } of askedOfDepartments(production, of ? [of] : departmentNames(production))) say(`${signOf(line)}  ${line.slice(6)}  (asked by ${job})`);
}

function layDown({ production: p, now, say }: Desk, job: string): void {
  const path = lookBackOf(p, job);
  writeWhole(at(p, path), lookBackForm(job, clockText(now()).slice(0, 10)));
  say(`Fill in ${path}, then call this again.`);
}

/** Comments on their own posts that nobody opened. Shown, and no answer is demanded. */
function neverOpened(desk: Desk, job: string): void {
  const all = events(desk);
  const left = unopened(all, job, marksOf(desk, job).opened);
  if (!left.length) return;
  const posts = new Map(all.map((e) => [e.id, e]));
  desk.say(`\nComments on your posts that you never opened. No answer is demanded. greenlight feed open ${job} ID`);
  desk.say(left.map((e) => `- ${e.who} on ${label(posts.get(e.of!)!)}: ${e.words}  [${e.of}]`).join('\n'));
}
