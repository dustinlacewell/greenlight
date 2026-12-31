/** The parts of what `greenlight begin` hands to a maker: whole what the job must keep to, and lists of what may help. */
import { askedOf } from '../core/formats/lookbacks.ts';
import { body, count, what as whatOf } from '../core/formats/pages.ts';
import type { Master } from '../core/formats/masters.ts';
import { byName, strip } from '../core/formats/text.ts';
import { aroundArea, pieces, piecesAbove } from '../core/formats/way.ts';
import {
  at, craftPages, departmentCard, ideaOf, page, shown, talkOf, what, wayOf, wonOf, type Production,
} from '../core/production.ts';
import { reaches, type Entry } from '../core/rules/changelog.ts';
import type { Told } from '../core/rules/handover.ts';
import { rowsNear } from '../core/rules/materials.ts';
import { signOf } from '../core/rules/signs.ts';
import { isFile, matching, read } from '../core/store/files.ts';
import { newsSince, usesOf } from './changelog.ts';
import { standingIn } from './masters.ts';
import { workedOn, type Lists } from './materials.ts';
import { askedOfDepartments } from './open-lines.ts';
import { peerNews, takeIt } from './peers.ts';
import { notesOn, shownOn, verdictsOn } from './said.ts';

/** `where`: an area, a piece, a folder below one, or `-` for the production itself. */
export interface Handed { production: Production; job: string; where: string; departments: string[]; lists: Lists }
type Part = (handed: Handed) => Told[];

/** lines of the patron's words of one kind */
const MOST_SAID = 12;
/** words of the vision handed over whole; the rest by its first line */
const WHOLE_PAGES = 3000;
const THE_WORK = 'the-work.md';
const LISTS = ['wants.md', 'notes.md', 'questions.md'];
/** The claims of the parts that may be cut where all of it cannot be told: what this piece asks goes last. What the vision, the departments and the house ask of everyone is never cut. */
const [MUST, SHOULD] = [2, 1];
/** rows told of a table about a whole area: those nearest to the task */
const ROWS = 4;
const MOST_NEWS = 8;

/** Nothing where there is no text. */
const section = (title: string, text: string): Told[] => (strip(text) ? [{ title, text: strip(text) }] : []);
const said = (text: string): Told[] => (text ? [{ text }] : []);
/** A text that may be cut, and where all of it stands. */
const long = (title: string, text: string, weight: number, rest: string): Told[] => section(title, text).map((told) => ({ ...told, cut: { weight, rest } }));
const longPage = (p: Production, title: string, name: string, weight: number): Told[] => long(title, body(page(p, name)), weight, name);
const areaPage = (p: Production, title: string, name: string, task: string): Told[] => long(title, rowsNear(body(page(p, name)), task, ROWS, name), SHOULD, name);
const wholeFile = (title: string, path: string | undefined): Told[] => (path ? section(title, body(read(path))) : []);

const vision: Part = ({ production: p, job, where }) => {
  const { whole, short } = wholeOrShort(p);
  const area = where.split('/')[0];
  return [
    ...said(`${p.settings.name}: you are the maker of \`${job}\`. Read this whole before you do anything.`),
    ...whole.flatMap((name) => {
      const path = `${p.paths.vision}/${name}`;
      const [title, text] = [`THE VISION: ${name.slice(0, -3)}`, name === THE_WORK ? aroundArea(body(page(p, path)), area) : body(page(p, path))];
      return p.settings.read_whole.length ? section(title, text) : long(title, text, MUST, path);
    }),
    ...section('MORE PAGES OF THE VISION', short.map((name) => `- ${p.paths.vision}/${name}: ${what(p, `${p.paths.vision}/${name}`)}`).join('\n')),
  ];
};

/** The work first. Then the pages that greenlight.json names in `read_whole`, in that order; without it, as many as fit. */
function wholeOrShort(p: Production): { whole: string[]; short: string[] } {
  const rank = (name: string): number => (name === THE_WORK ? 0 : 1);
  const there = matching(at(p, p.paths.vision), '*.md').filter((name) => !LISTS.includes(name)).sort((a, b) => rank(a) - rank(b) || byName(a, b));
  const named = p.settings.read_whole;
  if (named.length) {
    const whole = [...there.filter((name) => name === THE_WORK), ...named.flatMap((one) => there.filter((name) => name === one))];
    return { whole, short: there.filter((name) => !whole.includes(name)) };
  }
  let left = WHOLE_PAGES;
  const whole: string[] = [], short: string[] = [];
  for (const name of there) {
    left -= count(body(page(p, `${p.paths.vision}/${name}`)));
    (left > 0 || name === THE_WORK ? whole : short).push(name);
  }
  return { whole, short };
}

const place: Part = ({ production: p, where, lists }) => {
  if (where === '-') return [];
  const area = where.split('/')[0];
  return [...areaPage(p, `THE WAY THROUGH ${area}`, wayOf(p, area), lists.task), ...areaPage(p, 'WHAT IS WON HERE AND MUST STAY', wonOf(p, area), lists.task)];
};

const masters: Part = ({ production: p, where, lists }) => {
  const mine = where === '-' ? [] : workedOn(p, where, lists.task);
  const others = where === '-' ? [] : standingIn(p, where).filter((m) => !mine.some((my) => my.name === m.name));
  if (!mine.length && !others.length) return [];
  const pageOf = ({ name }: Master): string => `${p.paths.masters}/${name}.md`;
  return [
    ...section('WHAT STANDS ALREADY', [`One version of each thing. Begin from its program and make that one better; never build a second beside it.
Before your piece leaves the house, somebody who was told nothing looks for every line under "Must be there". Something may be left out on purpose, if you say why: greenlight help masters`,
      ...others.map((m) => `- ${pageOf(m)}:1  ${what(p, pageOf(m))}`)].join('\n')),
    ...mine.flatMap((m) => long(`THE MASTER ${m.name}`, body(m.text), MUST, pageOf(m))),
  ];
};

const patronSaid: Part = ({ production: p, where }) => {
  if (where === '-') return [];
  const area = where.split('/')[0], who = p.settings.patron.toUpperCase();
  const all = `greenlight heard ${where}`;
  const here = verdictsOn(p, where);
  const around = verdictsOn(p, area).filter((line) => !here.includes(line));
  return [
    ...long(`WHAT ${who} SAID HERE, NEWEST FIRST`, here.slice(0, MOST_SAID).join('\n'), MUST, all),
    ...long(`WHAT THEY SAID ELSEWHERE IN ${area}`, around.slice(0, Math.max(3, MOST_SAID - here.length)).join('\n'), SHOULD, `greenlight heard ${area}`),
    ...long(`NOTES OF ${who}, NEWEST FIRST (open every picture that is named)`, notesOn(p, where).slice(0, MOST_SAID).join('\n'), SHOULD, all),
    ...long('SHOWN BEFORE YOU, AND NO WORD YET', shownOn(p, where).slice(0, MOST_SAID).join('\n'), SHOULD, all),
    ...said(`\nAll of it, with the hearts: ${all}`),
  ];
};

/** Its page; where nobody wrote one yet, what the way through its area says of it. */
const idea: Part = ({ production: p, where }) => (where === '-' ? [] : [
  ...piecesAbove(where).flatMap((piece) => {
    const [area, ...name] = piece.split('/');
    const told = pieces(page(p, wayOf(p, area))).find((one) => one.piece === name.join('/'));
    const own = longPage(p, `THE PIECE ${piece}`, ideaOf(p, piece), MUST);
    return own.length ? own : section(`THE PIECE ${piece}`, told && told.happens !== '-' ? `${told.name}: ${told.happens}` : '');
  }),
  ...(isFile(at(p, talkOf(p, where))) ? said(`\nThe talk about it: greenlight room ${where} read`) : []),
]);

const GAP = 'Nothing was found: that is a gap. Say so in the room, and leave here what you make.';
const listed = (entries: readonly string[]): string => (entries.length ? entries.join('\n') : GAP);

/** The places, and no list of what is in them: a maker looks there by itself. */
function map(p: Production): string {
  const { departments, stock, masters, areas, knowledge, output, record } = p.paths;
  const craft = shown(p, p.craft);
  return [
    `- ${departments}/NAME/: a department. handbook/ why and when, techniques/ how, checks/ what a program tells, journal.md where it stands`,
    ...(craft === departments ? [] : [`- ${craft}/NAME/: the same, shared by all productions`]),
    `- ${stock}/KIND/NAME/: a part that is ready to use; its card.md says what it is and how to call it`,
    `- ${masters}/: the loved version of each thing that comes back`,
    `- ${areas}/AREA/PIECE/: a piece. idea.md, its programs, room/talk.md`,
    `- ${knowledge}/: facts, gathered from outside`,
    `- ${output}/AREA/PIECE/: films, pictures and sounds. ${record}/: old talks`,
  ].join('\n');
}

const departments: Part = ({ production: p, departments: names, lists }) => [
  ...names.flatMap((name) => wholeFile(`YOUR DEPARTMENT: ${name}`, departmentCard(p, name))),
  ...section('WHERE THINGS LIE', map(p)),
  ...section('YOUR MATERIALS FOR THIS TASK', `Only what a search for this task brought up first: a page or a program, the line to open it at, and what it is. There is more where things lie; look for yourself.
Searched with: "${lists.task}"`),
  ...names.flatMap((name) => section(`MATERIALS OF ${name}`, listed(lists.ofDepartment.get(name)!))),
  ...section('STOCK, MASTERS AND ELEMENTS', listed(lists.shared)),
  ...section('FAULTS WE KNOW', listed(lists.faults)),
  ...said(`\nMore: greenlight find WORDS , or twenty of one kind: greenlight find WORDS --more stands|rules|faults|craft|facts|happened
Ask again in other words, and again whenever something looks wrong.`),
];

/** What got better, since somebody last worked here, in what this piece uses. To take it up is the maker's own choice. */
const better: Part = ({ production: p, where, job }) => (where === '-' ? [] : long('BETTER SINCE SOMEBODY LAST WORKED HERE', newsSince(p, where, job).slice(0, MOST_NEWS)
  .map(newsLine).join('\n'), SHOULD, `greenlight changelog ${where}`));
const newsLine = (e: Entry): string => `- ${e.things.map((thing) => (e.won[thing] ? `${thing}: ${e.won[thing]}` : thing)).join('; ')}. ${e.learned}`.trimEnd();

/** The same of a peer, in what we took from it. It is told until somebody took it: the peer may have made it before the last maker began. */
const betterAtPeers: Part = ({ production: p, where }) => {
  const theirs = where === '-' ? [] : peerNews(p);
  if (!theirs.length) return [];
  const uses = usesOf(p, `${p.paths.areas}/${where}`);
  const news = theirs.map((e) => ({ ...e, things: e.things.filter((thing) => uses.has(thing)) })).filter((e) => reaches(e, uses)).slice(0, MOST_NEWS);
  return long('BETTER AT A PEER, IN WHAT YOU USE', news.map((e) => `${newsLine(e)}\n  From ${e.job}: something to read, never an order. To have it: ${takeIt(e)}`).join('\n'), SHOULD, `greenlight changelog ${where}`);
};

/** What every maker of this production must keep to, whatever the job. */
const house: Part = ({ production: p }) =>
  wholeFile('THE RULES OF THIS HOUSE', craftPages(p, 'production', 'handbook').get('house-rules.md'));

const lessons: Part = ({ production: p, departments: names }) => {
  const asked = askedOfDepartments(p, names).filter(({ line }) => askedOf(line, names).length)
    .map(({ line, job }) => `- ${signOf(line)}  ${line.slice(6)}  (asked by ${job})`);
  if (!asked.length) return [];
  return [...section('OTHERS ASK THIS OF YOUR DEPARTMENT', asked.slice(0, 10).join('\n')),
    ...said('Answer what you deal with: greenlight answer SIGN "changed: FILE"  (or "refused: why", "waits: on whom", "let go: why")')];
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
export const PARTS: readonly Part[] = [vision, place, masters, patronSaid, idea, better, betterAtPeers, departments, house, lessons, news, ownWords];
