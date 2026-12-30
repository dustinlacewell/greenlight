import { top } from '../../core/formats/pages.ts';
import { flat, words } from '../../core/formats/text.ts';
import { clockText } from '../../core/formats/times.ts';
import { wants } from '../../core/formats/wants.ts';
import { at, page } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { appendLine } from '../../core/store/append.ts';
import { isFile } from '../../core/store/files.ts';
import { changePage, TEXT } from '../../core/store/page.ts';
import { maybe, option } from '../args.ts';
import { command, type Desk } from '../command.ts';

const about = `    greenlight want JOB "I want ..."
    greenlight want                        what is wanted and not signed yet
    greenlight want --sign JOB             yes: do it`;

const TITLE = top('what makers want to do that nobody ordered', 'raw', 'recorded', 'written by greenlight want', 'Wants');
/** fewer words are no sentence */
const WORDS = 5;

export default command({
  about,
  takes: { job: maybe(), words: maybe(), sign: option('', undefined, { shown: 'JOB' }) },
  async run(desk, args) {
    if (args.sign) return sign(desk, args.sign);
    if (!args.job) return show(desk);
    await writeDown(desk, args.job, flat(args.words ?? ''));
  },
});

async function writeDown({ production: p, now, say }: Desk, job: string, said: string): Promise<void> {
  if (words(said).length < WORDS) throw new Refused('Say it in a sentence: greenlight want JOB "I want ..."');
  const path = at(p, p.pages.wants);
  if (!isFile(path)) await changePage(path, TEXT, (text) => text || TITLE);
  appendLine(path, `- [ ] ${clockText(now())} | ${job} | ${said}`);
  say('written down; the director sees it in greenlight clock');
}

const open = ({ production: p }: Desk) => wants(page(p, p.pages.wants)).filter((w) => !w.signed);

function show(desk: Desk): void {
  for (const want of open(desk)) desk.say(`${want.job}: ${want.words}`);
}

async function sign(desk: Desk, job: string): Promise<void> {
  const waiting = open(desk).filter((w) => w.job === job);
  if (!waiting.length) throw new Refused(`\`${job}\` has no want that waits.`);
  await changePage(at(desk.production, desk.production.pages.wants), TEXT,
    (text) => waiting.reduce((all, { line }) => all.replace(line, () => line.replace('- [ ]', '- [x]')), text));
  desk.say(waiting.map((w) => `signed: ${w.words}`).join('\n'));
}
