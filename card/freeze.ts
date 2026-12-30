/**
 * A frozen copy of the code a job runs from, so that everybody may go on editing while it waits and runs. Code that changes under a
 * running renderer has stopped the card more than once.
 *
 * The copy keeps the paths below the top of the production. Paths to living code are led into it (core/rules/living.ts). Only pages
 * the program can reach are led and judged: a folder brings much along that nobody uses.
 */
import { chmodSync, copyFileSync, existsSync, linkSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { type Disk, Leader, type Living, type Refusal, SCANNED } from '../core/rules/living.ts';
import { Reach } from '../core/rules/reach.ts';
import { Refused } from '../core/refused.ts';
import { mtime, namesIn, sizeOf } from '../core/store/files.ts';
import { asBytes, asText } from './bytes.ts';

/** A larger file of code is a table; the maker is told that it stays behind. */
const LARGEST = 2_000_000;
/** Linked, not copied: they are large and seldom change. */
const TABLES = ['.npy', '.npz', '.bin'];
/** Folders deep that a folder named by the maker is copied. */
const DEEP = 3;
/** Files and bytes of code that one path may bring along. */
const TREE = { files: 1500, bytes: 25_000_000 };
export const MARK = '.greenlight-copy';
const KEPT_DAYS = 14;

/** `refused`: still leads to living code, by page. `told`: sentences for the maker. */
export interface Frozen { folder: string; program: string; refused: { page: string; refusal: Refusal }[]; told: string[] }
export interface From { top: string; /** where the copies lie */ folder: string; living: Living; now: Date; tree?: typeof TREE }

export function freeze(from: From, who: string, program: string, folders: string[] = []): Frozen {
  const way = wayIn(from.top, program), more = folders.map((folder) => wayIn(from.top, folder));
  return new Freezer(from, who).freeze(way, more);
}

/** From the top on, with forward strokes. */
export function wayIn(top: string, path: string): string {
  const way = relative(top, resolve(top, windowsWay(path))).replaceAll('\\', '/');
  if (way === '..' || way.startsWith('../') || isAbsolute(way)) throw new Refused(`${path} does not lie in ${top}.`);
  return way || '.';
}
/** /c/film/x, as the shells of Git write it, for C:/film/x */
const windowsWay = (path: string): string => (process.platform === 'win32' ? path.replace(/^\/([a-z])\//i, '$1:/') : path);

/** Copies of two weeks ago; no job waits so long. Only those with our mark: other tools may keep theirs beside them. */
export function clearOldCopies(folder: string, now: Date): void {
  for (const name of namesIn(folder)) {
    const made = mtime(join(folder, name, MARK));
    if (made && now.getTime() / 1000 - made > KEPT_DAYS * 86_400) try { rmSync(join(folder, name), { recursive: true, force: true }); } catch { /* somebody still reads in it */ }
  }
}

class Freezer implements Disk {
  readonly from: From;
  readonly copy: string;
  readonly leader: Leader;
  readonly pages: string[] = [];
  readonly linked: string[] = [];
  readonly leftOut: string[] = [];
  readonly refused: Frozen['refused'] = [];
  readonly #below = new Map<string, boolean>();
  readonly #brought = new Map<string, boolean>();
  /** The folders that the page in hand knows. */
  #known = new Set<string>();

  constructor(from: From, who: string) {
    this.from = from;
    this.copy = newFolder(from, who);
    this.leader = new Leader(from.top, this.copy, from.living, this);
  }

  freeze(program: string, folders: string[]): Frozen {
    const { top } = this.from;
    try {
      if (this.kind(program) !== 'file') throw new Refused(`There is no program ${program} in ${top}.`);
      for (const folder of [above(program), ...folders]) {
        if (this.kind(folder) !== 'folder') throw new Refused(`There is no folder ${folder} in ${top}.`);
        for (const { here, files } of this.#walk(folder, DEEP)) this.#bringFiles(here, files);
      }
    } catch (e) { rmSync(this.copy, { recursive: true, force: true }); throw e; }
    this.#leadAll(program);
    return { folder: this.copy, program: join(this.copy, program), refused: this.refused, told: this.#told() };
  }

  // ---- what core/rules/living.ts asks
  kind(way: string): 'file' | 'folder' | undefined {
    try { const found = statSync(join(this.from.top, way)); return found.isDirectory() ? 'folder' : found.isFile() ? 'file' : undefined; } catch { return undefined; }
  }
  hasCode(way: string): boolean { return [...this.#walk(way, 1)].some(({ files }) => files.some((f) => this.from.living.isCode(f))); }
  codeBelow(way: string): boolean {
    return kept(this.#below, way, () => [...this.#walk(way)].some(({ files }) => files.some((f) => this.from.living.isCode(f))));
  }
  bring(way: string, tree: boolean): boolean {
    this.#known.add(way);
    return kept(this.#brought, `${way}\n${tree}`, () => {
      const found = [...this.#walk(way, tree ? undefined : 1)], most = this.from.tree ?? TREE;
      const code = found.flatMap(({ here, files }) => files.filter((f) => this.from.living.isCode(f)).map((f) => join(this.from.top, here, f)));
      if (tree && (code.length > most.files || code.reduce((sum, f) => sum + sizeOf(f), 0) > most.bytes)) return false;
      for (const { here, files } of found) this.#bringFiles(here, files, true);
      return true;
    });
  }

  // ---- copying
  /** Each folder and its files, without what programs leave behind, and never into our own copies. */
  *#walk(way: string, deep = Infinity): Generator<{ here: string; files: string[] }> {
    let entries;
    try { entries = readdirSync(join(this.from.top, way), { withFileTypes: true }); } catch { return; }
    const isFolder = (path: string) => this.kind(path) === 'folder', at = (name: string) => (way === '.' || !way ? name : `${way}/${name}`);
    yield { here: way || '.', files: entries.filter((e) => !e.isDirectory() && !(e.isSymbolicLink() && isFolder(at(e.name)))).map((e) => e.name) };
    if (deep <= 1) return;
    for (const { name } of entries.filter((e) => e.isDirectory())) {
      if (name !== '__pycache__' && !name.startsWith('.git') && resolve(this.from.top, at(name)) !== resolve(this.from.folder)) yield* this.#walk(at(name), deep - 1);
    }
  }

  #bringFiles(folder: string, files: string[], tables = false): void {
    const { top, living } = this.from;
    for (const name of files) {
      const way = folder === '.' ? name : `${folder}/${name}`, [old, fresh] = [join(top, way), join(this.copy, way)];
      if (existsSync(fresh) || !(living.isCode(name) || (tables && TABLES.some((ending) => name.toLowerCase().endsWith(ending))))) continue;
      const isLarge = sizeOf(old) > LARGEST;
      if (isLarge && !tables) { this.leftOut.push(way); continue; }
      mkdirSync(dirname(fresh), { recursive: true });
      if (isLarge || !living.isCode(name)) { link(old, fresh); this.linked.push(way); continue; }
      copy(old, fresh);
      this.pages.push(way);
      if (isPython(way)) this.leader.learn(asText(readFileSync(fresh)));
    }
  }

  /** The program first, then page after page that one of those before may use. */
  #leadAll(program: string): void {
    const reach = new Reach(), left = [...this.pages];
    let known = this.pages.length;
    for (let page: string | undefined = program; page; page = left.find((p) => SCANNED.some((ending) => p.toLowerCase().endsWith(ending)) && reach.uses(p))) {
      if (left.includes(page)) left.splice(left.indexOf(page), 1);
      this.#known = new Set([above(page)]);
      reach.read(this.#lead(page), isPython(page), this.#known);
      left.push(...this.pages.slice(known));
      known = this.pages.length;
    }
  }
  #lead(way: string): string {
    const page = join(this.copy, way), old = asText(readFileSync(page)), { text, refused } = this.leader.lead(old, isPython(way));
    this.refused.push(...refused.map((refusal) => ({ page: way, refusal })));
    if (text !== old) { chmodSync(page, 0o666); writeFileSync(page, asBytes(text)); }
    return text;
  }

  #told(): string[] {
    return [
      ...(this.linked.length ? [`Linked, not copied, so a change would show through: ${some(this.linked)}`] : []),
      ...(this.leftOut.length ? [`Not copied, over ${LARGEST / 1_000_000} MB: ${some(this.leftOut)}`] : []),
    ];
  }
}

const above = (way: string): string => way.slice(0, Math.max(0, way.lastIndexOf('/'))) || '.';
const isPython = (way: string): boolean => way.toLowerCase().endsWith('.py');
const some = (names: string[], most = 3): string => names.slice(0, most).join(', ') + (names.length > most ? ` and ${names.length - most} more` : '');
function kept<T>(all: Map<string, T>, key: string, make: () => T): T {
  if (!all.has(key)) all.set(key, make());
  return all.get(key)!;
}

/** With its times, as the original has them. */
function copy(old: string, fresh: string): void {
  copyFileSync(old, fresh);
  const { atime, mtime: made } = statSync(old);
  try { utimesSync(fresh, atime, made); } catch { /* it may only be read; the times are no matter of life */ }
}
/** Another drive, or a disk without links: copied. */
function link(old: string, fresh: string): void { try { linkSync(old, fresh); } catch { copy(old, fresh); } }

function newFolder({ folder, now }: From, who: string): string {
  const two = (n: number) => String(n).padStart(2, '0');
  const stamp = `${two(now.getMonth() + 1)}${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}`;
  const name = `${who.replace(/[^\p{L}\p{N}_-]/gu, '-')}-${stamp}-${process.pid}`;
  mkdirSync(folder, { recursive: true });
  for (let n = 1; ; n++) {
    const made = join(folder, n > 1 ? `${name}-${n}` : name);
    try { mkdirSync(made); } catch (e) { if ((e as NodeJS.ErrnoException).code === 'EEXIST') continue; throw e; }
    writeFileSync(join(made, MARK), '');
    return made;
  }
}
