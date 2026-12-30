/** The lists of a handover: what a department, the stock, the masters and the elements hold for one task, found by `greenlight find`'s own search. */
import { basename, dirname, extname, join } from 'node:path';
import { jobs } from '../core/formats/board.ts';
import { docstring } from '../core/formats/docstring.ts';
import type { Master } from '../core/formats/masters.ts';
import { body, head, what } from '../core/formats/pages.ts';
import { passagesOf } from '../core/formats/passages.ts';
import { flat, lineAt } from '../core/formats/text.ts';
import { readTimeline } from '../core/formats/timeline.ts';
import { pieces, piecesAbove } from '../core/formats/way.ts';
import { at, ideaOf, journalOf, page, shown, wayOf, type Production } from '../core/production.ts';
import type { Find } from '../core/rules/finds.ts';
import { shortened } from '../core/rules/handover.ts';
import { bestParts, elementsFor, firstOfEach, names, partsNamed, taskOf } from '../core/rules/materials.ts';
import { filesBelow, isFile, read, sizeOf } from '../core/store/files.ts';
import { NOBODY } from './begun.ts';
import { standing } from './masters.ts';
import { needOf, searched, type Searched } from './searched.ts';

/** lines of each list; of one page that is told by its sections; of the stock for each department more */
const [PAGES, SECTIONS, SHARED, SHARED_MORE, ELEMENTS, FAULTS] = [12, 1, 12, 4, 3, 6];
/** signs of the sentence that says what a thing is */
const SENTENCE = 150;
const PROGRAM = new Set(['.py', '.sh', '.ts', '.js', '.c', '.cc', '.cpp', '.h', '.hpp', '.cu', '.cuh', '.glsl', '.rs', '.go']);
/** bytes: what is larger is no program that somebody wrote */
const LARGEST = 400_000;

/** `shelf`, `stock`: all there is, by its name alone, for what no words of a task would find. */
export interface Lists { task: string; ofDepartment: Map<string, { found: string[]; shelf: string[] }>; shared: string[]; stock: string[]; faults: string[] }

/** `more`: the director's own words on the task. */
export async function materialsFor(p: Production, job: string, where: string, departments: readonly string[], more?: string): Promise<Lists> {
  const task = taskFor(p, job, where, more);
  const found = await searched(p, needOf(p, task));
  return {
    task,
    ofDepartment: new Map(departments.map((d) => [d, { found: departmentList(p, found, d), shelf: shelfOf(p, d) }])),
    shared: sharedList(p, found, task, where, departments.length),
    stock: stockByName(p),
    faults: faultList(p, found, departments),
  };
}

export const taskFor = (p: Production, job: string, where: string, more?: string): string =>
  taskOf(job, jobs(page(p, p.pages.board)).findLast((j) => j.who === job)?.handsOver, ...sentencesOf(p, where), more);

/** What the nearest page of a piece says it is: in its head, else in its first sentence. A place without a page of its own is also known by its name, and by what the way through its area says happens there. */
function sentencesOf(p: Production, where: string): (string | undefined)[] {
  if (where === '-') return [];
  const [area, ...piece] = where.split('/');
  const pages = piecesAbove(where).map((one) => page(p, ideaOf(p, one)));
  const row = pieces(page(p, wayOf(p, area))).find((one) => one.piece === piece.join('/'));
  return [...(pages.at(-1) ? [] : [piece.at(-1)?.replaceAll('-', ' '), row?.happens.replace(/^-$/, '')]), sentenceOf(pages.findLast(Boolean) ?? '')];
}
function sentenceOf(text: string): string {
  const prose = body(text).split(/\n\s*\n/).find((block) => /^[^#>|]/.test(block)) ?? '';
  return head(text)['what'] ?? firstSentence(prose.replace(/^\*\*[^*]+:\*\*\s*/, ''));
}
const firstSentence = (text: string): string => /^.*?[.!?](?=\s|$)/.exec(flat(text))?.[0] ?? flat(text);
/** Without the sign of a list before it. */
const bareItem = (text: string): string => text.replace(/^(?:[-*+]|\d+[.)]) /, '');
const entry = (path: string, line: number, says: string): string => `- ${path}:${line}  ${shortened(flat(says.replace(/[*`]/g, '')), SENTENCE)}`;

// ---- one department

/** Its pages and programs by what they say they are; its journal and its page in this film by their sections. */
function departmentList(p: Production, { names: paths, ranked }: Searched, department: string): string[] {
  const homes = homesOf(p, department);
  const bySection = [journalOf(p, department), `${p.pages.inThisFilm}/${department}.md`];
  const isOurs = (name: string): boolean => homes.some((home) => name.startsWith(home)) && !/\/(department\.md$|exam)/.test(name);
  const sections = bySection.flatMap((name) => sectionsOf(p, name, ranked.filter((f) => paths.get(f.page) === name)));
  const pages = firstOfEach(ranked, ({ page: n }) => { const name = paths.get(n)!; return isOurs(name) && !bySection.includes(name) ? name : undefined; }, PAGES);
  return [...pages.map((f) => pageEntry(p, paths.get(f.page)!, f.line)), ...sections];
}
const homesOf = (p: Production, department: string): string[] => [`${p.paths.departments}/${department}/`, `${shown(p, join(p.craft, department))}/`];

const fullOf = (p: Production, name: string): string => (isFile(at(p, name)) ? at(p, name) : name);
function pageEntry(p: Production, name: string, line: number): string {
  const text = read(fullOf(p, name));
  return entry(name, line, firstSentence(what(name.endsWith('.py') ? docstring(text) : text)));
}

function sectionsOf(p: Production, name: string, finds: readonly Find[]): string[] {
  const text = page(p, name);
  if (text.includes(NOBODY)) return [];
  const { passages } = passagesOf(name, text);
  const passageAt = new Map(passages.map((passage) => [passage.line, passage]));
  return firstOfEach(finds, (f) => (f.line > 1 ? passageAt.get(f.line)?.heading : undefined), SECTIONS)
    .map((f) => { const { heading, text } = passageAt.get(f.line)!; return entry(name, f.line, `${heading}: ${bareItem(text)}`); });
}

const SHELVES = ['handbook', 'techniques', 'checks'];
/** Every page and program a department keeps for its trade, one line for each folder. */
const shelfOf = (p: Production, department: string): string[] => homesOf(p, department).flatMap((home) => SHELVES.flatMap((kind) =>
  byFolder(filesBelow(at(p, home, kind), (path) => !path.startsWith('__')).filter((file) => /\.(md|py)$/.test(file)).map((file) => `${home}${kind}/${file}`))));

/** Every part of the stock, one line for each kind. */
const stockByName = (p: Production): string[] =>
  byFolder(filesBelow(at(p, p.paths.stock)).filter((file) => /^[^/]+\/[^/]+\/card\.md$/.test(file)).map((file) => `${p.paths.stock}/${dirname(file)}`));

/** `- FOLDER/: a, b, c` */
const byFolder = (paths: readonly string[]): string[] =>
  [...new Set(paths.map((path) => dirname(path)))].map((folder) =>
    `- ${folder}/: ${paths.filter((path) => dirname(path) === folder).map((path) => basename(path, '.md')).join(', ')}`);

// ---- what all departments share

/** Stock and masters the task speaks of or programs near by call, and the elements of the film. */
function sharedList(p: Production, { names: paths, ranked }: Searched, task: string, where: string, departments: number): string[] {
  const { stock, masters } = p.paths;
  const partOf = (name: string): string | undefined => {
    if (name.startsWith(`${masters}/`)) return name;
    const [kind, part, ...below] = name.startsWith(`${stock}/`) ? name.slice(stock.length + 1).split('/') : [];
    return below?.length ? `${stock}/${kind}/${part}` : undefined;
  };
  const found = new Map<string, number>();
  for (const f of ranked) { const part = partOf(paths.get(f.page)!); if (part && !found.has(part)) found.set(part, f.score); }
  const elements = elementsHere(p, task);
  const most = SHARED + SHARED_MORE * (departments - 1) - elements.length;
  const { here, near } = called(p, where);
  return [...bestParts(found, here, near, most).map((part) => partEntry(p, part)), ...elements];
}
function partEntry(p: Production, part: string): string {
  const card = part.endsWith('.md') ? part : `${part}/card.md`;
  return entry(card, 1, firstSentence(what(page(p, card))));
}

/** How many programs of this place, and of its whole area, call each part of the stock. */
export function called(p: Production, where: string): { here: Map<string, number>; near: Map<string, number> } {
  const [here, near] = [new Map<string, number>(), new Map<string, number>()];
  if (where === '-') return { here, near };
  const [area, ...below] = where.split('/');
  const home = at(p, p.paths.areas, area);
  for (const file of filesBelow(home).filter((name) => PROGRAM.has(extname(name)) && sizeOf(join(home, name)) < LARGEST)) {
    for (const named of partsNamed(read(join(home, file)), basename(p.paths.stock))) {
      const part = `${p.paths.stock}/${named}`;
      if (!isFile(at(p, part, 'card.md'))) continue;
      near.set(part, (near.get(part) ?? 0) + 1);
      if (below.length && file.startsWith(`${below.join('/')}/`)) here.set(part, (here.get(part) ?? 0) + 1);
    }
  }
  return { here, near };
}

function elementsHere(p: Production, task: string): string[] {
  const text = page(p, p.pages.timeline);
  if (!text) return [];
  return elementsFor(task, readTimeline(text).elements, ELEMENTS)
    .map((e) => entry(p.pages.timeline, lineAt(text, text.indexOf(`"${e.id}"`)), `the element ${e.id}: ${e.line || e.name}`));
}

/** The masters the piece works on: they name the piece as their place, or the task names them. */
export const workedOn = (p: Production, where: string, task: string): Master[] =>
  standing(p).filter((m) => piecesAbove(where).some((piece) => m.places.includes(piece)) || names(task, m.name));

// ---- faults

/** What went wrong before, in the craft of these departments and on the cards of the stock. */
function faultList(p: Production, { names: paths, ranked }: Searched, departments: readonly string[]): string[] {
  const homes = [`${p.paths.stock}/`, `${p.paths.masters}/`, ...departments.flatMap((d) => homesOf(p, d))];
  return firstOfEach(ranked, (f) => { const name = paths.get(f.page)!; return f.group === 'faults' && homes.some((home) => name.startsWith(home)) ? name : undefined; }, FAULTS)
    .map((f) => { const name = paths.get(f.page)!; return entry(name, f.line, bareItem(passagesOf(name, read(fullOf(p, name))).passages.find((x) => x.line === f.line)?.text ?? '')); });
}
