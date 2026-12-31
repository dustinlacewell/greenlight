import { basename, extname, join } from 'node:path';
import { given, HEARTS } from '../../core/formats/hearts.ts';
import { top } from '../../core/formats/pages.ts';
import { pieceOf } from '../../core/formats/sent.ts';
import { byName, flat, strip } from '../../core/formats/text.ts';
import { clockText } from '../../core/formats/times.ts';
import { entryText, GRADES, putOnTop, workOf, type Grade } from '../../core/formats/verdicts.ts';
import { at, departmentNames, fileNamed, verdictsOf } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { copyWhole, isFile, markOf } from '../../core/store/files.ts';
import { changePage, TEXT } from '../../core/store/page.ts';
import { flag, maybe, oneOf, option, options } from '../args.ts';
import { command, type Desk } from '../command.ts';
import { allVerdicts } from '../../core/pages.ts';

const about = `    greenlight verdict FILE loved|liked|mixed|refused "their words" --about motion,sound [--title "..."]
    greenlight verdict FILE liked "their words" --by "said on the phone" --picture sketch.jpg
    greenlight verdict FILE --heart       a heart, with or without words
    greenlight verdict                    verdicts nobody has answered yet

Their words whole, never your reading of them. A heart means: the right direction, compared with what they have seen so far.`;

export default command({
  about,
  takes: {
    file: maybe(),
    grade: maybe('', oneOf(GRADES)),
    words: maybe(),
    about: option('the departments it concerns, with commas'),
    title: option(),
    by: option('where their words came in'),
    picture: options('a picture they sent with it; once for each', undefined, { shown: 'FILE' }),
    heart: flag(),
  },
  async run(desk, { file, grade, heart, ...said }) {
    if (!file) return show(desk);
    const name = fileNamed(desk.production, file, desk.folder);
    if (heart) await giveHeart(desk, name);
    if (grade) await writeDown(desk, name, grade, said);
    else if (!heart) throw new Refused(`Which? ${GRADES.join(', ')}`);
  },
});

interface Said { words?: string; about?: string; title?: string; by?: string; picture: string[] }

async function writeDown({ production: p, now, say, folder }: Desk, file: string, grade: Grade, said: Said): Promise<void> {
  const about = (said.about ?? '').split(',').map(strip).filter(Boolean);
  const unknown = [...new Set(about)].filter((d) => !departmentNames(p).includes(d)).sort(byName);
  if (unknown.length) throw new Refused(`No department ${unknown.join(', ')}.`);
  const entry = entryText({
    title: said.title || basename(file), file, words: flat(said.words ?? ''), at: clockText(now()),
    where: flat(said.by ?? 'said to the director').replaceAll('"', "'"), grade, about,
    pictures: said.picture.map((picture) => `{picture ${fileNamed(p, picture, folder)}}`).join(' '),
  });
  const area = pieceOf(file, p.paths.output).split('/')[0];
  const title = top(`the patron's verdicts on ${area}, newest first`, 'argued', 'recorded', 'written by greenlight as it happened', `Verdicts: ${area}`);
  await changePage(at(p, verdictsOf(p, area)), TEXT, (text) => putOnTop(text || title, entry));
  say(`written down in ${verdictsOf(p, area)}. Before you change anything: greenlight gate remark NAME`);
}

/** The copy is never a link: a program that writes over the film would write over the loved one too. */
async function giveHeart({ production: p, now, say }: Desk, file: string): Promise<void> {
  const full = at(p, file);
  const hash = markOf(full);
  const copy = `${p.pages.heartCopies}/${hash}${extname(file).toLowerCase()}`;
  if (!isFile(at(p, copy))) copyWhole(full, at(p, copy));
  await changePage(join(p.root, p.pages.hearts), HEARTS, (rows) => given(rows, { file, at: clockText(now()), hash, copy }));
  say('a heart, written down');
}

function show({ production: p, say }: Desk): void {
  for (const v of allVerdicts(p)) if (!v.cameOfIt) say(`${v.at}  ${v.grade}: "${v.words}"  ${workOf(v)}`);
}
