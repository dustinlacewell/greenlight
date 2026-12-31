/** A department's own pages on their shelves. */
import { DIR } from '../../shared/folders.ts';
import { read } from '../read/studio-disk.ts';
import { facesOf } from './craft.ts';
import { type Dept } from './house.ts';
import { chapter as chapterOf, journalOf } from './journal.ts';
import { leavesOf } from './leaves.ts';
import { line } from './research.ts';
import { said } from './said.ts';
import { quarrelIn } from './quarrel.ts';
import { namedItems } from './skills.ts';
import type { PageLine, PartId, Shelf, Shelves, Thinking } from './shapes.ts';
import { nameOf } from './words.ts';
import { journalOf as journalPage } from '../../../core/production.ts';

/** What stands in the folder itself has no name of its own; each folder in it has one. The page that gives the shelf its name stands first. Pure. */
export function shelvesOf(pages: PageLine[], home: string): Shelf[] {
  const by = new Map<string, PageLine[]>();
  for (const page of pages) {
    const rest = page.path.slice(home.length + 1).split('/');
    const key = rest.length > 1 ? rest[0] : '';
    by.set(key, [...(by.get(key) ?? []), page]);
  }
  return [...by].sort(([a], [b]) => a.localeCompare(b)).map(([key, own]) => ({ name: key && nameOf(key), pages: own }));
}

const BOOKS = ['handbook', 'techniques', 'masters'];
/** Pages that have a part of the department's page to themselves. */
const ELSEWHERE = /^(department|work)\.md$|^(handbook|techniques|masters|checks)\//;

/** What can be looked at stands first on its shelf. */
export const seenFirst = <T extends { picture?: unknown }>(all: T[]): T[] => [...all.filter((x) => x.picture), ...all.filter((x) => !x.picture)];

export async function shelfOf(root: string, d: Dept, part: PartId): Promise<Shelves> {
  const home = `${DIR.departments}/${d.id}/${part}`;
  const pages = (await leavesOf(root, `${DIR.departments}/${d.id}`)).filter((p) => p.path.startsWith(`${home}/`)).map(line);
  // The handbook's front page is called like its department.
  const front = pages.findIndex((p) => p.path === `${home}/${d.id}.md`);
  const ordered = front > 0 ? [pages[front], ...pages.filter((_, i) => i !== front)] : pages;
  const faces = part === 'techniques' ? await facesOf(root, d.id) : undefined;
  return { shelves: shelvesOf(ordered.map((p) => { const picture = faces?.get(p.path); return picture ? { ...p, picture } : p; }), home) };
}

const THINKING: [string, RegExp][] = [
  ['Their journal and their finds', /^(journal|finds)\.md$/],
  ['Their arguments', /argument|fight|quarrel/],
  ['Thrown away, and why', /^kills\//],
  ['Open questions', /^open\/(?!look-backs\/)/],
  ['How they test themselves', /^exam\//],
  ['Looking back at finished work', /^open\/look-backs\//],
  ['More pages', /./],
];
/** Each page on the first shelf that takes it. Pure. */
export function thoughts(pages: PageLine[], home: string): Shelf[] {
  const rest = pages.filter((p) => !ELSEWHERE.test(p.path.slice(home.length + 1)));
  // The journal first: it is the way into all the rest.
  rest.sort((a, b) => +b.path.endsWith('/journal.md') - +a.path.endsWith('/journal.md'));
  const taken = new Set<PageLine>();
  return THINKING.map(([name, form]) => ({ name, pages: rest.filter((p) => !taken.has(p) && form.test(p.path.slice(home.length + 1)) && !!taken.add(p)) }))
    .filter((s) => s.pages.length);
}

export async function thinkingOf(root: string, d: Dept): Promise<Thinking> {
  const home = `${DIR.departments}/${d.id}`;
  const journal = read(root, journalPage({ paths: DIR }, d.id));
  const { next, argument } = journalOf(journal ?? '');
  const quarrel = quarrelIn(root, d, journal ?? '');
  return {
    journal: journal !== undefined,
    lacks: namedItems(chapterOf(journal ?? '', /can.t do yet/i) ?? '').slice(0, 3), ...(next ? { rung: next } : {}),
    ...(quarrel ? { quarrel } : { argument: said(root, journalPage({ paths: DIR }, d.id), argument) }),
    shelves: thoughts((await leavesOf(root, home)).map(line), home),
  };
}

export const countsOf = async (root: string, d: Dept) => {
  const home = `${DIR.departments}/${d.id}`;
  const pages = await leavesOf(root, home);
  const on = (part: string) => pages.filter((p) => p.path.startsWith(`${home}/${part}/`)).length;
  const [handbook, techniques, masters] = BOOKS.map(on);
  return { handbook, techniques, masters, thinking: thoughts(pages.map(line), home).reduce((n, s) => n + s.pages.length, 0) };
};
