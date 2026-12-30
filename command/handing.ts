/** The parts of what `greenlight begin` hands to a maker. Each gives lines of text. */
import { join } from 'node:path';
import { askedOf } from '../core/formats/lookbacks.ts';
import { body, count, what as whatOf } from '../core/formats/pages.ts';
import { byName, byPath, strip } from '../core/formats/text.ts';
import { piecesAbove } from '../core/formats/way.ts';
import {
  at, craftPages, departmentCard, ideaOf, journalOf, page, shown, talkOf, what, wayOf, wonOf, type Production,
} from '../core/production.ts';
import { signOf } from '../core/rules/signs.ts';
import { isFile, isFolder, matching, namesIn, read } from '../core/store/files.ts';
import { standingIn } from './masters.ts';
import { askedOfDepartments } from './open-lines.ts';
import { notesOn, shownOn, verdictsOn } from './said.ts';

/** `where`: an area, a piece, a folder below one, or `-` for the production itself. */
export interface Handed { production: Production; job: string; where: string; departments: string[] }
type Part = (handed: Handed) => string[];

/** lines of the patron's words of one kind */
const MOST_SAID = 12;
/** words of the vision handed over whole; the rest by its first line */
const WHOLE_PAGES = 3000;
const LISTS = ['wants.md', 'notes.md', 'questions.md'];
/** what a department has that is not handed over by its name or size */
const KNOWN = ['department.md', 'journal.md', 'handbook', 'checks', 'open'];

const section = (title: string, text: string): string[] => (strip(text) ? ['', `===== ${title} =====`, strip(text)] : []);
const bodyAt = (path: string | undefined): string => (path ? body(read(path)) : '');
const bodyOf = (p: Production, name: string): string => body(page(p, name));
/** of a page named whole: a shared one lies outside of the production */
const about = (full: string): string => whatOf(read(full));

const vision: Part = ({ production: p, job }) => {
  const { whole, short } = wholeOrShort(p);
  return [
    `${p.settings.name}: you are the maker of \`${job}\`. Read this whole before you do anything.`,
    ...whole.flatMap((name) => section(`THE VISION: ${name.slice(0, -3)}`, bodyOf(p, `${p.paths.vision}/${name}`))),
    ...section('MORE PAGES OF THE VISION', short.map((name) => `- ${p.paths.vision}/${name}: ${what(p, `${p.paths.vision}/${name}`)}`).join('\n')),
  ];
};

/** The work first. Then the pages that greenlight.json names in `read_whole`, in that order; without it, as many as fit. */
function wholeOrShort(p: Production): { whole: string[]; short: string[] } {
  const rank = (name: string): number => (name === 'the-work.md' ? 0 : 1);
  const there = matching(at(p, p.paths.vision), '*.md').filter((name) => !LISTS.includes(name)).sort((a, b) => rank(a) - rank(b) || byName(a, b));
  const named = p.settings.read_whole;
  if (named.length) {
    const whole = [...there.filter((name) => name === 'the-work.md'), ...named.flatMap((one) => there.filter((name) => name === one))];
    return { whole, short: there.filter((name) => !whole.includes(name)) };
  }
  let left = WHOLE_PAGES;
  const whole: string[] = [], short: string[] = [];
  for (const name of there) {
    left -= count(bodyOf(p, `${p.paths.vision}/${name}`));
    (left > 0 || name === 'the-work.md' ? whole : short).push(name);
  }
  return { whole, short };
}

const place: Part = ({ production: p, where }) => {
  if (where === '-') return [];
  const area = where.split('/')[0];
  return [...section(`THE WAY THROUGH ${area}`, bodyOf(p, wayOf(p, area))), ...section('WHAT IS WON HERE AND MUST STAY', bodyOf(p, wonOf(p, area)))];
};

const masters: Part = ({ production: p, where }) => {
  const found = where === '-' ? [] : standingIn(p, where);
  if (!found.length) return [];
  return [
    ...section('WHAT STANDS ALREADY', `One version of each thing. Begin from its program and make that one better; never build a second beside it.
Before your piece leaves the house, somebody who was told nothing looks for every line under "Must be there". Something may be left out on purpose, if you say why: greenlight help masters`),
    ...found.flatMap((m) => section(`THE MASTER ${m.name}`, body(m.text))),
  ];
};

const patronSaid: Part = ({ production: p, where }) => {
  if (where === '-') return [];
  const area = where.split('/')[0], who = p.settings.patron.toUpperCase();
  const here = verdictsOn(p, where);
  const around = verdictsOn(p, area).filter((line) => !here.includes(line));
  return [
    ...section(`WHAT ${who} SAID HERE, NEWEST FIRST`, here.slice(0, MOST_SAID).join('\n')),
    ...section(`WHAT THEY SAID ELSEWHERE IN ${area}`, around.slice(0, Math.max(3, MOST_SAID - here.length)).join('\n')),
    ...section(`NOTES OF ${who}, NEWEST FIRST (open every picture that is named)`, notesOn(p, where).slice(0, MOST_SAID).join('\n')),
    ...section('SHOWN BEFORE YOU, AND NO WORD YET', shownOn(p, where).slice(0, MOST_SAID).join('\n')),
    `\nAll of it, with the hearts: greenlight heard ${where}`,
  ];
};

const idea: Part = ({ production: p, where }) => (where === '-' ? [] : [
  ...piecesAbove(where).flatMap((piece) => section(`THE PIECE ${piece}`, bodyOf(p, ideaOf(p, piece)))),
  ...(isFile(at(p, talkOf(p, where))) ? [`\nThe talk about it: greenlight room ${where} read`] : []),
]);

const departments: Part = ({ production: p, departments: names }) => names.flatMap((name) => [
  ...section(`YOUR DEPARTMENT: ${name}`, bodyAt(departmentCard(p, name))),
  ...section(`${name} IN THIS FILM`, bodyOf(p, `${p.pages.inThisFilm}/${name}.md`)),
  ...craftListed(p, name, 'handbook', 'Pages to open when you need them'),
  ...craftListed(p, name, 'checks', 'Checks before you hand in'),
  ...moreOf(p, name),
  ...section(`THE JOURNAL OF ${name}`, bodyOf(p, journalOf(p, name))),
]);

/** The pages of one kind, under the folder each lies in. */
function craftListed(p: Production, department: string, kind: 'handbook' | 'checks', call: string): string[] {
  const folders = new Map<string, string[]>();
  for (const [name, full] of craftPages(p, department, kind)) {
    const folder = shown(p, join(full, '..'));
    folders.set(folder, [...(folders.get(folder) ?? []), `- ${name}: ${about(full)}`]);
  }
  return [...folders].flatMap(([folder, listed]) => [`\n${call}, in ${folder}/`, ...listed]);
}

/** What a department keeps beside its handbook and checks: single pages by name, folders by their size. */
function moreOf(p: Production, department: string): string[] {
  const home = at(p, p.paths.departments, department);
  const pages = matching(home, '*.md').filter((name) => !KNOWN.includes(name));
  const folders = namesIn(home).filter((name) => isFolder(join(home, name)) && !KNOWN.includes(name) && !/^[._]/.test(name)).sort(byPath);
  return [
    ...pages.map((name) => `- ${p.paths.departments}/${department}/${name}: ${about(join(home, name))}`),
    ...folders.flatMap((name) => {
      const many = matching(join(home, name), '**/*.md').length;
      return many ? [`- ${p.paths.departments}/${department}/${name}/: ${many} pages. greenlight find WORDS --more craft`] : [];
    }),
  ];
}

/** What every maker of this production must keep to, whatever the job. */
const house: Part = ({ production: p }) => section('THE RULES OF THIS HOUSE', bodyAt(craftPages(p, 'production', 'handbook').get('house-rules.md')));

const lessons: Part = ({ production: p, departments: names }) => {
  const listed = askedOfDepartments(p, names).filter(({ line }) => askedOf(line, names).length)
    .map(({ line, job }) => `- ${signOf(line)}  ${line.slice(6)}  (asked by ${job})`);
  if (!listed.length) return [];
  return [...section('OTHERS ASK THIS OF YOUR DEPARTMENT', listed.slice(0, 10).join('\n')),
    'Answer what you deal with: greenlight answer SIGN "changed: FILE"  (or "refused: why", "waits: on whom", "let go: why")'];
};

const news: Part = ({ job, where }) => (where === '-' ? [] : section('THE BOARD OF YOUR SHOT', `What the others post reaches you between two steps; you never ask for news. News may change what was ordered: fit your work to it, or answer why not.
Show what is different now: greenlight feed post ${where} ${job} test FILE "one whole sentence" --touches DEPARTMENT --asks "what you want of them"
Nothing useful to do now? Never make work for yourself: greenlight feed sleep ${job} ${where} "what you wait for", and end your turn. A call by @name or a new film wakes you.`));

const ownWords: Part = ({ production: p, job, where }) => {
  const piece = where === '-' ? 'AREA/PIECE' : where;
  return [
    ...section('BEFORE YOU BEGIN', `Look for what we have already: greenlight find WORDS . Say what you make, or what looks wrong, as you would say it to a friend. Ask in two or three wordings, and again whenever something looks wrong. If nothing fits, say so in the room: that is a gap.
Is this KIND of thing new to us? Then look first how others have made it: papers, manuals, makers who talk about their work. Bring back causes and recipes with their sources, never code or pictures. No word about this film or its people goes into a search.
Before a render that costs much: one still, and one stranger who says what they see. greenlight first-sight STILL`),
    ...section('BEFORE YOU HAND IN', `1. Say what YOU want from this, that nobody ordered: greenlight want ${job} "I want ..."
2. Look again for what we have: greenlight find WORDS
3. Speak with the others: greenlight room ${piece} say ${job} "..."
   Show them what you make while it is still rough: greenlight feed post ${piece} ${job} test FILE "one sentence on what is different now"
   Put GREENLIGHT_ME=${job} into the first line of each shell. Then greenlight shows you beneath every answer what the others said to you.
4. Change one page, check or tool so that the next maker starts further on. Your own layer is ${p.paths.departments}/DEPARTMENT/. What holds only for this film goes into ${p.pages.inThisFilm}/DEPARTMENT.md.
5. Lay down what you won, every new look, trick or tool, where the next maker can call it: greenlight new stock KIND/NAME "what it is", or the master of the thing.
6. Write down what you learned: greenlight look-back ${job}
7. Rewrite the journal of your department where it is no longer true.
8. Hand in the piece: greenlight hand-in ${job} FILE. It says no while one of these is missing.`),
  ];
};

/** In the order in which the maker reads them. */
export const PARTS: readonly Part[] = [vision, place, masters, patronSaid, idea, departments, house, lessons, news, ownWords];
