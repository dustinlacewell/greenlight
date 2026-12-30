import { resolve } from 'node:path';
import { isFilm } from '../../core/formats/kinds.ts';
import { lookerSays, unchecked, type Checked, type Master } from '../../core/formats/masters.ts';
import { slashed } from '../../core/formats/paths.ts';
import { count } from '../../core/formats/pages.ts';
import { flat, strip } from '../../core/formats/text.ts';
import { at, fileNamed, placeNamed, type Production } from '../../core/production.ts';
import { Refused } from '../../core/refused.ts';
import { FEWEST_WORDS, question } from '../../core/rules/masters.ts';
import { isFile } from '../../core/store/files.ts';
import { any, maybe } from '../args.ts';
import { command, type Desk } from '../command.ts';
import { keep, record, shut, standing, standingIn } from '../masters.ts';
import { answerFrom, hand, lookFolder } from '../strangers.ts';
import { largeMoments } from '../video/sheet.ts';

const about = `    greenlight masters                              the list
    greenlight masters AREA                         the masters of an area or a piece, whole; \`begin\` hands them to each maker
    greenlight masters shows FILE boat,quay         what a picture or film shows; prints the words for one fresh looker
    greenlight masters shows FILE none "why"        nothing in it has a master
    greenlight masters seen FILE ANSWER.txt         what the looker answered ( - reads it from the pipe)
    greenlight masters without FILE boat 1 "why"    something is missing on purpose; it is said to the patron with the piece

\`greenlight new master boat "the boat that lies down"\` lays one down. What is lost or weak, without a reason, keeps a piece in the house.`;

/** how many words may follow each */
const STEPS = { shows: [2, 3], seen: [1, 2], without: [4, 4] } as const;
const isStep = (word: string): word is keyof typeof STEPS => Object.hasOwn(STEPS, word);

export default command({
  about,
  takes: { does: maybe('', undefined, { shown: 'AREA | shows | seen | without' }), words: any() },
  async run(desk, { does, words }) {
    if (!does || !isStep(does)) return list(desk, does);
    const [fewest, most] = STEPS[does];
    if (words.length < fewest || words.length > most) throw new Refused('How to call it: greenlight help masters');
    const [typed, ...rest] = words;
    const file = fileNamed(desk.production, typed, desk.folder);
    if (does === 'shows') return shows(desk, file, rest[0], rest[1]);
    if (does === 'seen') return seen(desk, file, rest[0]);
    return without(desk, file, rest[0], rest[1], rest[2]);
  },
});

function list({ production: p, say }: Desk, place: string | undefined): void {
  const found = place ? standingIn(p, placeNamed(p, place)) : standing(p);
  if (!found.length) return say('There is no master here yet. When something is loved and comes back in the film: greenlight new master NAME "what it is"');
  if (place) return say(found.map((m) => strip(m.text)).join('\n\n'));
  say(found.map((m) => `${m.name.padEnd(18)} ${m.must.size} things  ${m.places.join(' ')}  ${m.program}`).join('\n'));
}

function shows(desk: Desk, file: string, things: string, why = ''): void {
  const { production: p, say } = desk;
  if (things === 'none') {
    keep(p, file, unchecked(file, [], sentence(why, 'Say in a sentence why nothing in it has a master.')));
    return say('written down');
  }
  const there = new Map(standing(p).map((m) => [m.name, m]));
  const names = things.split(',').map(strip).filter(Boolean);
  const unknown = names.filter((name) => !there.has(name));
  if (unknown.length) throw new Refused(`No master ${unknown.join(', ')}. There are: ${[...there.keys()].join(', ')}`);
  const folder = lookFolder();
  const asked = question(picturesOf(desk, file, folder), names.map((name) => there.get(name)!), (m) => pictureOf(p, m));
  const words = hand(p, 'one looker', asked, folder);
  keep(p, file, unchecked(file, names));
  say(`${words}\nThen its answer, whole: greenlight masters seen ${file} ANSWER.txt`);
}

/** What the looker is shown: the picture itself, or large moments of the film. */
function picturesOf({ production: p, run }: Desk, file: string, folder: string): string[] {
  if (!isFilm(file)) return [slashed(at(p, file))];
  return largeMoments(run, at(p, file), folder).map(([sheet, holds]) => `${slashed(sheet)}  (${holds})`);
}

function pictureOf(p: Production, { picture }: Master): string {
  const full = resolve(p.root, picture);
  return picture && isFile(full) ? slashed(full) : '';
}

async function seen(desk: Desk, file: string, source = '-'): Promise<number> {
  const kept = alreadyAsked(desk.production, file);
  const found = lookerSays(await answerFrom(desk, source));
  if (!Object.keys(found).length) throw new Refused('No line has the form "boat 1 yes | what I see".');
  keep(desk.production, file, { ...kept, seen: { ...kept.seen, ...found } });
  return howItStands(desk, file);
}

function without(desk: Desk, file: string, thing: string, number: string, why: string): number {
  const p = desk.production;
  if (!standing(p).some((m) => m.name === thing && m.must.has(number))) throw new Refused(`There is no \`${thing} ${number}\`: greenlight masters`);
  const kept = alreadyAsked(p, file);
  const reason = sentence(why, 'Say why in a whole sentence: the patron reads it.');
  keep(p, file, { ...kept, without: { ...kept.without, [`${thing} ${number}`]: reason } });
  return howItStands(desk, file);
}

function alreadyAsked(p: Production, file: string): Checked {
  const kept = record(p, file);
  if (!kept) throw new Refused(`First: greenlight masters shows ${file} THING[,THING]`);
  return kept;
}

function sentence(why: string, otherwise: string): string {
  if (count(why) < FEWEST_WORDS) throw new Refused(otherwise);
  return flat(why);
}

function howItStands({ production: p, say }: Desk, file: string): number {
  const left = shut(p, file);
  say(left.length ? ['It stays in the house:', ...left].join('\n- ') : 'Nothing is lost.');
  return left.length ? 1 : 0;
}
