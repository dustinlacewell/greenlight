import { HAND_IN, type HandIn } from '../../core/formats/hand-ins.ts';
import { learned, nothingNew, nothingWon } from '../../core/formats/lookbacks.ts';
import { clockText, secondsText } from '../../core/formats/times.ts';
import { at, fileNamed, lookBackOf } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { changelog } from '../../core/rules/changelog.ts';
import { markOf } from '../../core/store/files.ts';
import { writeWhole } from '../../core/store/whole.ts';
import { any, maybe } from '../args.ts';
import { usersOf } from '../changelog.ts';
import { command, type Desk } from '../command.ts';
import { account, handIns, newestHandIn } from '../hand-ins.ts';

const about = `    greenlight hand-in JOB FILE [FILE ...]     a film, a picture, a sound, a page
    greenlight hand-in JOB                     what this job handed in, and which lines of our pages it changed
    greenlight hand-in                         everything that was handed in, newest first

It says no until the look-back (\`greenlight look-back JOB\`) is written for this very piece and ends with "We learned ..., so from
now on ...", until a page that the next maker is handed is truly different, and until each thing that was won lies where others can
call it. Each piece needs its own. This is between the maker and the director: the patron is told nothing of it.`;

export default command({
  about,
  takes: { job: maybe(), files: any('', undefined, { shown: 'FILE' }) },
  run(desk, { job, files }) {
    if (!job) return list(desk);
    if (!files.length) return show(desk, newestHandIn(desk, job) ?? noneYet(desk, job));
    handIn(desk, job, files.map((file) => fileNamed(desk.production, file, desk.folder)));
  },
});

function list(desk: Desk): void {
  for (const h of handIns(desk).reverse()) desk.say(`${h.at.slice(0, 16)}  ${h.job}: ${h.files.map((f) => f.path).join(', ')}\n  ${h.learned}`);
}

function handIn(desk: Desk, job: string, files: string[]): void {
  const { production: p, now, say } = desk;
  const owes = account(desk, job);
  if (owes.lacks.length) throw new Refused(['Not handed in:', ...owes.lacks].join('\n- '));
  const lookBack = lookBackOf(p, job);
  const record: HandIn = {
    job, at: clockText(now()), since: clockText(owes.since!),
    files: files.map((path) => ({ path, mark: markOf(at(p, path)) })),
    lookBack, backMark: markOf(at(p, lookBack)), learned: learned(owes.text),
    changed: owes.changed, nothingNew: owes.changed.length ? '' : nothingNew(owes.text),
    won: owes.won, nothingWon: owes.won.length ? '' : nothingWon(owes.text),
  };
  const stamp = secondsText(now()).replace('T', '-').replaceAll(':', '');
  writeWhole(at(p, `${p.pages.handIns}/${stamp}-${job}.json`), HAND_IN.print(record));
  show(desk, record);
  const users = usersOf(p, changelog([record], p.paths).flatMap((e) => e.things));
  if (users.length) say(`\nThe next maker there hears of it, because these use what you changed: ${users.join(', ')}`);
  say(`The director looks at it next: greenlight gate review ${job}`);
}

function show({ say }: Desk, h: HandIn): void {
  say([`handed in ${h.at.slice(0, 16)}:`, ...h.files.map((f) => f.path)].join(' '));
  say(h.learned);
  for (const c of h.changed) say([`\nchanged: ${c.path}`, ...(c.diff ? [c.diff] : [])].join('\n'));
  for (const w of h.won ?? []) say(`\nwon: ${w.what}\n  kept: ${w.path}`);
  say([h.nothingNew, h.nothingWon].filter(Boolean).join('\n'));
}

function noneYet(desk: Desk, job: string): never {
  throw new Refused([`${job} has handed in nothing yet.`, ...account(desk, job).lacks].join('\n- '));
}
