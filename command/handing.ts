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
import { shortened, type Told } from '../core/rules/handover.ts';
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
/** The claims of the parts that may be cut where all of it cannot be told: what this piece asks goes last. What the vision, the departments and the house ask of everyone, and what the patron said on this very place, are never cut. */
const [MUST, SHOULD] = [2, 1];
/** rows told of a table about a whole area: those nearest to the task */
const ROWS = 4;
const MOST_NEWS = 8;
/** signs of what one line says of a page, and of what another maker asks; the rest stands where the line points */
const [OF_A_PAGE, OF_AN_ASK] = [100, 140];
/** of what got better, told in one line */
const OF_NEWS = 200;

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
    ...section('MORE PAGES OF THE VISION', short.map((name) => `- ${p.paths.vision}/${name}: ${shortened(what(p, `${p.paths.vision}/${name}`), OF_A_PAGE)}`).join('\n')),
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
  const places = new Set([where, ...piecesAbove(where)]);
  const notes = notesOn(p, where).slice(0, MOST_SAID);
  const onPlace = notes.filter((note) => places.has(/^- [^,]*, ([^:]+):/.exec(note)?.[1] ?? ''));
  const wider = notes.filter((note) => !onPlace.includes(note));
  return [
    ...section(`WHAT ${who} SAID HERE, NEWEST FIRST`, here.slice(0, MOST_SAID).join('\n')),
    ...long(`WHAT THEY SAID ELSEWHERE IN ${area}`, around.slice(0, Math.max(3, MOST_SAID - here.length)).join('\n'), SHOULD, `greenlight heard ${area}`),
    ...section(`NOTES OF ${who}, NEWEST FIRST (open every picture that is named)`, onPlace.join('\n')),
    ...long(`NOTES OF ${who} ON ${area} AND THE WHOLE FILM (open every picture that is named)`, wider.join('\n'), SHOULD, all),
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
  ...section('YOUR MATERIALS FOR THIS TASK', `Page or program, line to open it at, what it is: only the first finds, look for more yourself.
Searched with: "${lists.task}"`),
  ...names.flatMap((name) => section(`MATERIALS OF ${name}`, listed(lists.ofDepartment.get(name)!))),
  ...section('STOCK, MASTERS AND ELEMENTS', listed(lists.shared)),
  ...section('FAULTS WE KNOW', listed(lists.faults)),
  ...said('\nMore: greenlight find WORDS , or twenty of one kind: greenlight find WORDS --more stands|rules|faults|craft|facts|happened'),
];

/** What got better, since somebody last worked here, in what this piece uses. To take it up is the maker's own choice. */
const better: Part = ({ production: p, where, job }) => (where === '-' ? [] : long('BETTER SINCE SOMEBODY LAST WORKED HERE', wholeAt(newsSince(p, where, job).slice(0, MOST_NEWS)
  .map(newsLine), where), SHOULD, `greenlight changelog ${where}`));
const newsLine = (e: Entry): string => shortened(`- ${e.things.map((thing) => (e.won[thing] ? `${thing}: ${e.won[thing]}` : thing)).join('; ')}. ${e.learned}`.trimEnd(), OF_NEWS);
const wholeAt = (lines: string[], where: string): string => (lines.length ? [...lines, `Whole: greenlight changelog ${where}`].join('\n') : '');

/** The same of a peer, in what we took from it. It is told until somebody took it: the peer may have made it before the last maker began. */
const betterAtPeers: Part = ({ production: p, where }) => {
  const theirs = where === '-' ? [] : peerNews(p);
  if (!theirs.length) return [];
  const uses = usesOf(p, `${p.paths.areas}/${where}`);
  const news = theirs.map((e) => ({ ...e, things: e.things.filter((thing) => uses.has(thing)) })).filter((e) => reaches(e, uses)).slice(0, MOST_NEWS);
  return long('BETTER AT A PEER, IN WHAT YOU USE', wholeAt(news.map((e) => `${newsLine(e)}\n  From ${e.job}: something to read, never an order. To have it: ${takeIt(e)}`), where), SHOULD, `greenlight changelog ${where}`);
};

/** What every maker of this production must keep to, whatever the job. */
const house: Part = ({ production: p }) =>
  wholeFile('THE RULES OF THIS HOUSE', craftPages(p, 'production', 'handbook').get('house-rules.md'));

const lessons: Part = ({ production: p, departments: names }) => {
  const asked = askedOfDepartments(p, names).filter(({ line }) => askedOf(line, names).length)
    .map(({ line, job }) => `- ${signOf(line)}  ${shortened(line.slice(6), OF_AN_ASK)}  (asked by ${job})`);
  if (!asked.length) return [];
  return [...section('OTHERS ASK THIS OF YOUR DEPARTMENT', asked.slice(0, 10).join('\n')),
    ...said(`Whole, to read before you act on one: ${p.pages.lookbacks}/ASKER.md
Answer what you deal with: greenlight answer SIGN "changed: FILE"  (or "refused: why", "waits: on whom", "let go: why")`)];
};

const news: Part = ({ job, where }) => (where === '-' ? [] : section('THE BOARD OF YOUR SHOT', `The others' posts reach you between two steps; never ask for news. News may change the order: fit your work to it, or answer why not.
Show rough work early: greenlight feed post ${where} ${job} test FILE "one sentence on what is different now" --touches DEPARTMENT --asks "what you want of them"
Nothing useful to do? Make no work for yourself: greenlight feed sleep ${job} ${where} "what you wait for", and end your turn. An @name or a new film wakes you.`));

const ownWords: Part = ({ production: p, job, where }) => {
  const piece = where === '-' ? 'AREA/PIECE' : where;
  const show = where === '-' ? `\n   Show them rough work: greenlight feed post ${piece} ${job} test FILE "one sentence on what is different now"` : '';
  return [
    ...section('BEFORE YOU BEGIN', `Look first for what we have: greenlight find WORDS , in two or three wordings, and again whenever something looks wrong. Nothing fits? Say so in the room: that is a gap. Say what you make, or what looks wrong, as to a friend.
A KIND of thing new to us? First look how others made it (papers, manuals, makers): bring back causes and recipes with sources, never code or pictures. No word about this film or its people goes into a search.
Before a costly render: one still, and one stranger who says what they see: greenlight first-sight STILL`),
    ...section('BEFORE YOU HAND IN', `1. Say what YOU want from this, that nobody ordered: greenlight want ${job} "I want ..."
2. Speak with the others: greenlight room ${piece} say ${job} "..."${show}
   Put GREENLIGHT_ME=${job} into the first line of each shell: then their words to you stand beneath every answer.
3. Change one page, check or tool so that the next maker starts further on. Your layer: ${p.paths.departments}/DEPARTMENT/ ; for this film only: ${p.pages.inThisFilm}/DEPARTMENT.md
4. Lay down every new look, trick or tool where the next maker can call it: greenlight new stock KIND/NAME "what it is", or the master of the thing.
5. Write down what you learned: greenlight look-back ${job}
6. Rewrite your department's journal where it is no longer true.
7. Hand in: greenlight hand-in ${job} FILE. It says no while one of these is missing.`),
  ];
};

/** In the order in which the maker reads them. */
export const PARTS: readonly Part[] = [vision, place, masters, patronSaid, idea, better, betterAtPeers, departments, house, lessons, news, ownWords];
