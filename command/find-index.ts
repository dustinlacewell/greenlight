/** The index behind `greenlight find`, in the cache: made once, then only changed pages are cut anew. It can always be deleted. */
import { mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { passagesOf } from '../core/formats/passages.ts';
import { at, type Production } from '../core/production.ts';
import type { Spot } from '../core/rules/finds.ts';
import { bare, scores } from '../core/rules/search.ts';
import { markOf, read } from '../core/store/files.ts';

const TABLES = `
create table made (by_rules text);
create table page (id integer primary key, path text unique, changed text, size int, words int, head_words int);
create table passage (id integer primary key, page int, line int, heading text, fault int, words int);
create table word (id integer primary key, word text unique);
create table in_passage (word int, text int, often int, primary key (word, text)) without rowid;
create table in_page (word int, text int, often int, primary key (word, text)) without rowid;
create table in_head (word int, text int, often int, primary key (word, text)) without rowid;
create index passages_of on passage (page);`;
/** milliseconds to wait while somebody else brings the index up to date */
const PATIENCE = 120_000;
const CORE = join(import.meta.dirname, '..', 'core');
/** When the way of cutting changes, everything is cut anew. */
const RULES = ['formats/passages.ts', 'rules/search.ts'].map((file) => markOf(join(CORE, file))).join('');

/** What `act` finds in the index of these files, brought up to date. What it reads belongs together, whatever others write. `name`: of the index; what is searched apart has one of its own. */
export async function withIndex<T>(p: Production, files: ReadonlyMap<string, string>, act: (index: Index) => T, name = 'find.db'): Promise<T> {
  const { DatabaseSync } = await sqlite();
  const home = at(p, p.pages.own, name);
  mkdirSync(dirname(home), { recursive: true });
  const book = new DatabaseSync(home, { timeout: PATIENCE });
  try {
    refresh(book, withStates(files));
    book.exec('begin');
    return act(new Index(book));
  } finally { book.close(); }
}

/** Node tells whoever loads it that it is new; nobody who searches for a page needs to read that. */
async function sqlite(): Promise<typeof import('node:sqlite')> {
  const { emitWarning } = process;
  process.emitWarning = () => {};
  try { return await import('node:sqlite'); } finally { process.emitWarning = emitWarning; }
}

/** `changed`: nanoseconds, more than a number holds. */
interface State { path: string; changed: string; size: number }
function withStates(files: ReadonlyMap<string, string>): Map<string, State> {
  return new Map([...files].flatMap(([name, path]) => {
    const stat = statSync(path, { bigint: true, throwIfNoEntry: false }); // somebody may just have taken it away
    return stat ? [[name, { path, changed: String(stat.mtimeNs), size: Number(stat.size) }] as const] : [];
  }));
}

type Row = Record<string, any>;
const all = (book: DatabaseSync, asks: string, ...values: (string | number)[]): Row[] => book.prepare(asks).all(...values);

function refresh(book: DatabaseSync, files: Map<string, State>): void {
  const isWhole = (): boolean => { const { gone, fresh } = changes(book, files); return !gone.length && !fresh.length; };
  if (isWhole()) return;
  book.exec('begin immediate'); // from here on alone; somebody may have done the work while we waited
  try {
    if (rulesOf(book) !== RULES) beginAnew(book);
    const { gone, fresh } = changes(book, files);
    forget(book, gone);
    add(book, fresh.map((name) => ({ name, ...files.get(name)! })));
    book.exec('commit');
  } catch (e) {
    book.exec('rollback');
    throw e;
  }
}

function rulesOf(book: DatabaseSync): string | undefined {
  return all(book, "select 1 from sqlite_master where name = 'made'").length ? all(book, 'select by_rules from made')[0]?.by_rules : undefined;
}
function beginAnew(book: DatabaseSync): void {
  for (const { name } of all(book, "select name from sqlite_master where type = 'table'")) book.exec(`drop table ${name}`);
  book.exec(TABLES);
  book.prepare('insert into made values (?)').run(RULES);
}

/** `gone`: numbers of pages that are gone or changed. `fresh`: names of pages that are new or changed. */
function changes(book: DatabaseSync, files: Map<string, State>): { gone: number[]; fresh: string[] } {
  if (rulesOf(book) !== RULES) return { gone: [], fresh: [...files.keys()] };
  const known = all(book, 'select id, path, changed, size from page');
  const same = new Set(known.filter((k) => files.get(k.path)?.changed === k.changed && files.get(k.path)?.size === k.size).map((k) => k.path as string));
  return { gone: known.filter((k) => !same.has(k.path)).map((k) => k.id as number), fresh: [...files.keys()].filter((name) => !same.has(name)) };
}

function forget(book: DatabaseSync, pages: number[]): void {
  if (!pages.length) return;
  book.exec('create temp table gone (id integer primary key)');
  const into = book.prepare('insert into gone values (?)');
  for (const page of pages) into.run(page);
  book.exec(`delete from in_passage where text in (select id from passage where page in (select id from gone));
    delete from in_page where text in (select id from gone); delete from in_head where text in (select id from gone);
    delete from passage where page in (select id from gone); delete from page where id in (select id from gone); drop table gone`);
}

type Counted = Map<string, number>;
const counted = (words: readonly string[], into: Counted = new Map()): Counted => { for (const w of words) into.set(w, (into.get(w) ?? 0) + 1); return into; };
const total = (count: Counted): number => [...count.values()].reduce((a, b) => a + b, 0);

/** The pages with their passages, and which word stands how often in each of them. */
function add(book: DatabaseSync, pages: (State & { name: string })[]): void {
  const numbers = new Map(all(book, 'select word, id from word').map((r) => [r.word as string, r.id as number]));
  const [aPage, aPassage, aWord] = ['page (path, changed, size, words, head_words) values (?, ?, ?, ?, ?)',
    'passage (page, line, heading, fault, words) values (?, ?, ?, ?, ?)', 'word (word) values (?)'].map((into) => book.prepare(`insert into ${into}`));
  const rows: Record<'in_passage' | 'in_page' | 'in_head', [word: number, text: number, often: number][]> = { in_passage: [], in_page: [], in_head: [] };
  const numberOf = (word: string): number => {
    let n = numbers.get(word);
    if (n === undefined) numbers.set(word, n = Number(aWord.run(word).lastInsertRowid));
    return n;
  };
  const place = (table: keyof typeof rows, text: number, count: Counted): void => { for (const [word, often] of count) rows[table].push([numberOf(word), text, often]); };
  for (const { name, path, changed, size } of pages) {
    const cut = passagesOf(name, read(path));
    const texts = cut.passages.map((p) => bare(`${p.heading} ${p.text}`));
    const [whole, head] = [counted(texts.flat()), counted(bare([...lastOf(name), cut.title, cut.what].join(' ')))];
    const page = Number(aPage.run(name, changed, size, total(whole), total(head)).lastInsertRowid);
    for (const [k, p] of cut.passages.entries()) {
      place('in_passage', Number(aPassage.run(page, p.line, p.heading, Number(p.fault), texts[k].length).lastInsertRowid), counted(texts[k]));
    }
    place('in_page', page, whole);
    place('in_head', page, head);
  }
  for (const [table, its] of Object.entries(rows)) {
    const into = book.prepare(`insert into ${table} values (?, ?, ?)`);
    for (const row of its.sort((a, b) => a[0] - b[0] || a[1] - b[1])) into.run(...row); // in the order in which they lie: many times faster
  }
}
/** Its folder and its own name. */
const lastOf = (name: string): string[] => name.replace(/\.md$/, '').replace(/\/card$/, '').split('/').slice(-2);

type Table = 'in_passage' | 'in_page' | 'in_head';
export class Index {
  readonly #book: DatabaseSync;
  constructor(book: DatabaseSync) { this.#book = book; }

  /** The names of all pages, by their numbers. */
  pages(): Map<number, string> { return new Map(all(this.#book, 'select id, path from page').map((r) => [r.id, r.path])); }
  spots(): Map<number, Spot> {
    return new Map(all(this.#book, 'select id, page, line, heading, fault from passage order by id').map(({ id, fault, ...at }) => [id, { ...at, fault: !!fault } as Spot]));
  }
  inPassages(asked: Map<string, number>): Map<number, number> { return this.#scores('in_passage', asked, 'select id, words from passage'); }
  inPages(asked: Map<string, number>): Map<number, number> { return this.#scores('in_page', asked, 'select id, words from page'); }
  /** Heads are all short: their length says little. */
  inHeads(asked: Map<string, number>): Map<number, number> { return this.#scores('in_head', asked, 'select id, head_words as words from page', .3); }
  /** The pages on which this word stands. */
  pagesWith(word: string): number[] { return this.#places('in_page', word).map(([page]) => page); }

  #scores(table: Table, asked: Map<string, number>, asks: string, length?: number): Map<number, number> {
    const sizes = new Map(all(this.#book, asks).map((r) => [r.id as number, r.words as number]));
    const mean = [...sizes.values()].reduce((a, b) => a + b, 0) / Math.max(1, sizes.size) || 1;
    return scores(asked, { places: new Map([...asked.keys()].map((w) => [w, this.#places(table, w)])), sizes, mean, length });
  }
  #places(table: Table, word: string): [text: number, often: number][] {
    return all(this.#book, `select text, often from ${table} where word = (select id from word where word = ?)`, word).map((r) => [r.text, r.often]);
  }
}
