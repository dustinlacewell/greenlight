/**
 * Which paths in a program lead to living code, that others may change while the program waits or runs, and which of them can be
 * led into a frozen copy. Pure: text in, text out; what lies on the disk is asked of `Disk`. A way starts at the top of the
 * production and has forward strokes.
 */
import { BLANK, EDGE, escaped, LETTER, lineAt } from '../formats/text.ts';

export interface Disk {
  kind(way: string): 'file' | 'folder' | undefined;
  /** Does code lie in this folder? */ hasCode(way: string): boolean;
  /** In it or below it? */ codeBelow(way: string): boolean;
  /** Copies the code of a folder (`tree`: and all below). False: that is too much. */ bring(way: string, tree: boolean): boolean;
}

const CODE = ['.py', '.cu', '.cuh', '.h', '.hh', '.hpp', '.c', '.cc', '.cpp', '.cl', '.glsl', '.vert', '.frag', '.comp', '.hlsl', '.wgsl', '.metal', '.osl',
  '.js', '.mjs', '.ts', '.lua', '.sh', '.json', '.csv', '.toml', '.yaml', '.yml', '.ini', '.txt'];
/** The pages whose text is searched. */
export const SCANNED = ['.py', '.cu', '.cuh', '.h', '.hh', '.hpp', '.c', '.cc', '.cpp', '.cl'];
const HOLE = /[%{*?$<]/;

export type Verdict = 'leave' | 'lead' | 'refuse';
/** `lead`: the folder it needs has been brought. */
export type Judged = [what: Verdict, why: string];
const LEAVE: Judged = ['leave', ''], LEAD: Judged = ['lead', ''];
const refuse = (why: string): Judged => ['refuse', why];

const strokesOff = (way: string): string => way.replace(/^\/+|\/+$/g, '');
const folders = (names: string[]): string[] => names.map((n) => strokesOff(n.toLowerCase().replaceAll('\\', '/'))).filter(Boolean).map((n) => `${n}/`);
const above = (way: string): string => way.slice(0, Math.max(0, way.lastIndexOf('/')));
export const nameOf = (way: string): string => way.slice(way.lastIndexOf('/') + 1);

/** `living`: folders with code that others change; empty: all but `free`. `free`: folders and files anybody may read in full. `code`: endings that count as code, too. */
export class Living {
  readonly living: string[];
  readonly free: string[];
  readonly code: string[];

  constructor(living: string[], free: string[], code: string[] = []) {
    [this.living, this.free, this.code] = [folders(living), folders(free), [...CODE, ...code]];
  }

  isLiving(given: string): boolean {
    const way = `${strokesOff(given.toLowerCase())}/`;
    if (this.free.some((f) => way.startsWith(f))) return false;
    return !this.living.length || this.living.some((f) => way.startsWith(f) || f.startsWith(way));
  }

  isCode(way: string): boolean {
    return this.code.some((ending) => way.toLowerCase().endsWith(ending));
  }

  judge(given: string, disk: Disk): Judged {
    const way = given.replace(/[\\/]+/g, '/');
    if (!strokesOff(way) || !this.isLiving(way)) return LEAVE;
    if (way.split('/').includes('..')) return refuse('nobody can tell where `..` ends');
    const hole = way.search(HOLE);
    return hole < 0 ? this.#whole(way.replace(/[.:]+$/, '').replace(/\/+$/, ''), disk) : this.#withAHole(way.slice(0, hole), way.slice(hole), disk);
  }

  #whole(way: string, disk: Disk): Judged {
    const kind = disk.kind(way);
    if (kind === 'folder') return this.#folder(way, disk);
    if (!this.isCode(way)) return kind || (nameOf(way).includes('.') && disk.kind(above(way))) ? LEAVE : refuse('there is no such folder');
    if (!kind) return refuse('there is no such file');
    return disk.bring(above(way), false) ? LEAD : refuse('there is too much beside it to be copied');
  }

  #withAHole(sure: string, rest: string, disk: Disk): Judged {
    const folder = above(sure), ending = new RegExp(`\\.[${LETTER}]+$`, 'u').test(rest);
    if (ending && !this.isCode(rest)) return LEAVE;
    if (disk.kind(folder) !== 'folder') return refuse('there is no such folder');
    if (ending && !disk.codeBelow(folder)) return refuse('no such file lies there');
    return this.#folder(folder, disk);
  }

  #folder(way: string, disk: Disk): Judged {
    if (!disk.codeBelow(way)) return LEAVE; // only pictures, sound and tables: results
    return disk.bring(way, true) || (disk.hasCode(way) && disk.bring(way, false)) ? LEAD : refuse('it holds too much code to be copied');
  }
}

/** The top of the production in all the ways one writes it: C:/film, c:\film, C:\\film, /c/film, /mnt/c/film; with the strokes behind it. */
export function topPattern(given: string): string {
  const top = given.replaceAll('\\', '/').replace(/\/+$/, ''), at = top.indexOf(':');
  const end = `(?![${LETTER}.-])`, stroke = '(?:/|\\\\{1,2})';
  if (at < 0) return `${escaped(top)}${end}/*`;
  const drive = top.slice(0, at), parts = strokesOff(top.slice(at + 1)).split('/').map((part) => stroke + escaped(part)).join('');
  return `(?:(?<![${LETTER}])${drive}:|(?<![${LETTER}.])/(?:mnt/)?${drive})${parts}${end}${stroke}*`;
}

/** How Python writes a text. */
function quoted(text: string): string {
  const mark = text.includes("'") && !text.includes('"') ? '"' : "'";
  return mark + text.replaceAll('\\', '\\\\').replaceAll(mark, `\\${mark}`) + mark;
}

type Part = [start: number, end: number];
export type Refusal = [line: number, words: string, why: string];
const LINE = '(?<![^\\n])', S = `[${BLANK}]*`, W = `[${LETTER}]`;
const WAY = `[^'"\`${BLANK},;)\\]]*`;
const PIECES = /['"]([^'"]*)['"]/g;
const FROM = new RegExp(`${LINE}[ \\t]*from[${BLANK}]+[${LETTER}.]+[${BLANK}]+import[${BLANK}]+([^\\n#]+)`, 'gu');
const OPENED = new RegExp(`(?:${EDGE}open\\(|${EDGE}Path\\(|${EDGE}sys\\.path\\.append\\(|${EDGE}sys\\.path\\.insert\\(${S}\\p{Nd}+${S},)${S}[rRfFuU]*['"]()(${W}${WAY})`, 'gud');
const pieces = (text: string): string => [...text.matchAll(PIECES)].map((m) => m[1]).join('/');

/** Leads the paths of one program after the other into a copy. */
export class Leader {
  readonly #copy: string;
  readonly #full: RegExp;
  readonly #names: RegExp;
  readonly #living: Living;
  readonly #disk: Disk;
  /** Names that mean the top, from all files so far. */
  readonly #known = new Set<string>();

  constructor(top: string, copy: string, living: Living, disk: Disk) {
    [this.#living, this.#disk, this.#copy] = [living, disk, `${copy.replaceAll('\\', '/').replace(/\/+$/, '')}/`];
    this.#full = new RegExp(`${topPattern(top)}(${WAY})`, 'giud');
    this.#names = new RegExp(`${LINE}[ \\t]*(${W}+)${S}=[^\\n#]*?(['"])${topPattern(top)}\\2`, 'giu');
  }

  learn(text: string): void {
    for (const m of text.matchAll(this.#names)) this.#known.add(m[1]);
  }

  /** The new text, and what still leads to living code. */
  lead(text: string, python: boolean): { text: string; refused: Refusal[] } {
    const quiet = python ? silent(text) : [], refused: Refusal[] = [], changes = new Map<number, { end: number; put: string }>();
    /** The part from `start` to `end` becomes `put` when the way can be led. */
    const look = (m: RegExpMatchArray, [start, end]: Part, put: string, way: string): void => {
      const at = m.index!;
      if (quiet.some(([a, b]) => a <= at && at < b) || changes.has(start)) return;
      const [what, why] = this.#living.judge(way, this.#disk);
      if (what === 'lead') changes.set(start, { end, put });
      else if (what === 'refuse') refused.push([lineAt(text, at), m[0], why]);
    };
    for (const m of text.matchAll(this.#full)) look(m, [m.index, m.indices![1]![0]], this.#copy, m[1]);
    if (python) {
      for (const name of this.#namesIn(text)) this.#leadName(text, name, look);
      for (const m of text.matchAll(OPENED)) this.#leadOpened(m, look);
    }
    let out = text;
    for (const [start, { end, put }] of [...changes].sort((a, b) => b[0] - a[0])) out = out.slice(0, start) + put + out.slice(end);
    return { text: out, refused: refused.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0)) };
  }

  /** The names that mean the top in this page: its own, and those it takes from a page that was learned. */
  #namesIn(text: string): Set<string> {
    const taken = [...text.matchAll(FROM)].flatMap((m) => m[1].match(new RegExp(`${W}+`, 'gu')) ?? []).filter((n) => this.#known.has(n));
    return new Set([...[...text.matchAll(this.#names)].map((m) => m[1]), ...taken]);
  }

  /** `R + 'way'`, `f'{R}way'`, `join(R, 'a', 'b')`, `R / 'a' / 'b'`. */
  #leadName(text: string, name: string, look: (m: RegExpMatchArray, part: Part, put: string, way: string) => void): void {
    const each = (form: string, put: string, way: (m: RegExpMatchArray) => string) => {
      for (const m of text.matchAll(new RegExp(form, 'gud'))) look(m, m.indices![1]!, put, way(m));
    };
    const top = quoted(this.#copy);
    each(`${EDGE}(${name})${S}\\+${S}[rRfFbBuU]*['"](${WAY})`, top, (m) => m[2]);
    each(`(\\{${name}\\})(${WAY})`, this.#copy, (m) => m[2]);
    each(`${EDGE}join\\(${S}(${name})${S}((?:,${S}['"][^'"]*['"]${S})+)`, top, (m) => pieces(m[2]));
    each(`(?<![${LETTER})\\]])(${name})${S}((?:/${S}['"][^'"]*['"]${S})+)`, `__import__("pathlib").Path(${top})`, (m) => pieces(m[2]));
  }

  /** A path from the folder the job starts in, which is the top. */
  #leadOpened(m: RegExpMatchArray, look: (m: RegExpMatchArray, part: Part, put: string, way: string) => void): void {
    const way = m[2].replaceAll('\\', '/');
    if (new RegExp(`^${W}:`, 'u').test(way)) return;
    if (this.#disk.kind(way.split(HOLE)[0].replace(/\/+$/, '').split('/')[0]) === 'folder') look(m, m.indices![1]!, this.#copy, m[2]);
  }
}

// ---- what nobody opens in a Python program

/** `text`: a plain one; `end`: of a line. `what`: the name or the sign itself. */
interface Token { is: 'text' | 'comment' | 'end' | 'word' | 'sign' | 'other'; what: string; start: number; end: number }

/** The comments and the free standing texts of a Python program: nothing in there is ever opened. A page that can't be read as Python has none. */
export function silent(text: string): Part[] {
  if (/[\p{Surrogate}\0]/u.test(text)) return [];
  try {
    const tokens = new Tokens(text).all();
    return [...tokens.filter((t) => t.is === 'comment'), ...freeStanding(tokens.filter((t) => t.is !== 'comment'))].map((t) => [t.start, t.end]);
  } catch (e) {
    if (e instanceof NotPython) return [];
    throw e;
  }
}

class NotPython extends Error {}
const COMPOUND = new Set(['if', 'elif', 'else', 'for', 'while', 'try', 'except', 'finally', 'with', 'def', 'class', 'async', 'match', 'case']);

const opens = (t: Token): boolean => t.is === 'sign' && '([{'.includes(t.what);
const shuts = (t: Token): boolean => t.is === 'sign' && ')]}'.includes(t.what);

/** Statements that are nothing but a text. */
function freeStanding(tokens: Token[]): Token[] {
  const out: Token[] = [];
  let statement: Token[] = [], depth = 0, lambdas = 0, compound = false;
  const close = () => {
    while (statement[0]?.what === '(' && partner(statement) === statement.length - 1) statement = statement.slice(1, -1);
    if (statement.length && statement.every((t) => t.is === 'text')) out.push({ ...statement[0], end: statement.at(-1)!.end });
    [statement, lambdas, compound] = [[], 0, false];
  };
  for (const [i, t] of tokens.entries()) {
    if (!statement.length && !depth) compound = t.is === 'word' && COMPOUND.has(t.what) && !['=', '.', ',', ')', t.what === 'case' ? ':' : ''].includes(tokens[i + 1]?.what);
    if (depth || !(t.is === 'end' || [';', ':', 'lambda'].includes(t.what))) {
      depth += opens(t) ? 1 : shuts(t) ? -1 : 0;
      statement.push(t);
    } else if (t.is === 'end' || t.what === ';') close();
    else if (t.what === ':' && compound && !lambdas) [statement, compound] = [[], false];
    else { lambdas += t.what === ':' ? -Math.min(1, lambdas) : 1; statement.push(t); }
  }
  close();
  return out;
}

/** Where the first bracket of these is closed. */
function partner(tokens: Token[]): number {
  let depth = 0;
  return tokens.findIndex((t) => (depth += opens(t) ? 1 : shuts(t) ? -1 : 0) === 0);
}

const NAME = new RegExp(`${W}+`, 'uy');
const PREFIX = /^(?:[rubft]|br|rb|[ft]r|r[ft])$/i;
const JOINED = /\\(?:\r\n|\n|\r)/y;
const CLOSES: Record<string, string> = { '(': ')', '[': ']', '{': '}' };

/** The signs of a Python program, so far as one must tell texts, comments, brackets and lines apart. */
class Tokens {
  readonly #text: string;
  #at = 0;
  #out: Token[] = [];

  constructor(text: string) { this.#text = text.replace(/^\uFEFF/, ' '); }

  all(): Token[] {
    this.#until(undefined);
    this.#put('end', this.#at);
    return this.#out;
  }

  #put(is: Token['is'], start: number): void { this.#out.push({ is, what: is === 'word' || is === 'sign' ? this.#text.slice(start, this.#at) : '', start, end: this.#at }); }
  #fail(): never { throw new NotPython(); }
  /** What this form finds just here. */
  #here(form: RegExp): string {
    form.lastIndex = this.#at;
    return form.exec(this.#text)?.[0] ?? '';
  }

  /** Up to the bracket that closes, or to the end. `field`: we stand in the field of a filled text, which ends at `:` or `!`, too. */
  #until(closing: string | undefined, field = false): void {
    for (; ;) {
      const start = this.#at, sign = this.#text[start], name = this.#here(NAME);
      if (sign === undefined ? !closing : sign === closing) return;
      if (field && (sign === ':' || (sign === '!' && this.#text[start + 1] !== '='))) return;
      if (sign === '#') { this.#at += this.#here(/[^\n\r]*/y).length; this.#put('comment', start); }
      else if (name) this.#name(name, start);
      else if (sign === '"' || sign === "'") this.#string('', start);
      else if (sign === '\\') this.#at += this.#here(JOINED).length || this.#fail();
      else if (sign === undefined || ')]}$?`'.includes(sign)) this.#fail();
      else if (CLOSES[sign]) this.#bracket(sign, start);
      else { this.#at++; if (sign === '\n' && !closing) this.#put('end', start); else if (/\S/.test(sign)) this.#put('sign', start); }
    }
  }

  #name(name: string, start: number): void {
    this.#at += name.length;
    if (PREFIX.test(name) && /['"]/.test(this.#text[this.#at] ?? '')) this.#string(name.toLowerCase(), start);
    else this.#put('word', start);
  }

  #bracket(sign: string, start: number): void {
    this.#at++;
    this.#put('sign', start);
    this.#until(CLOSES[sign]);
    this.#at++;
    this.#put('sign', this.#at - 1);
  }

  #string(prefix: string, start: number): void {
    const sign = this.#text[this.#at], mark = this.#text.startsWith(sign.repeat(3), this.#at) ? sign.repeat(3) : sign;
    const filled = /[ft]/.test(prefix), before = this.#out;
    this.#at += mark.length;
    this.#out = [];
    this.#body(mark, filled, prefix.includes('r'), false);
    this.#at += mark.length;
    this.#out = [...before, ...this.#out.filter((t) => t.is === 'comment')]; // what stands in its fields is no statement
    this.#put(filled || prefix.includes('b') ? 'other' : 'text', start);
  }

  /** The inside of a text, up to its mark. `spec`: what stands behind the `:` of a field, up to its `}`. */
  #body(mark: string, filled: boolean, raw: boolean, spec: boolean): void {
    for (; ;) {
      const sign = this.#text[this.#at], next = this.#text[this.#at + 1];
      if (spec && sign === '}') return;
      if (this.#text.startsWith(mark, this.#at)) { if (spec) this.#fail(); return; }
      if (sign === undefined || (mark.length === 1 && /[\n\r]/.test(sign))) this.#fail();
      if (sign === '\\') this.#at += (filled && !raw ? this.#here(/\\N\{[^}]*\}/y).length : 0) || (filled && /[{}]/.test(next) ? 1 : this.#here(JOINED).length || 2);
      else if (filled && sign === '{' && (spec || next !== '{')) this.#field(mark, raw);
      else if (filled && /[{}]/.test(sign)) this.#at += next === sign ? 2 : this.#fail();
      else this.#at++;
    }
  }

  #field(mark: string, raw: boolean): void {
    this.#at++;
    this.#until('}', true);
    this.#at += this.#here(new RegExp(`![${BLANK}]*${W}+[${BLANK}]*`, 'uy')).length;
    if (this.#text[this.#at] === ':') { this.#at++; this.#body(mark, true, raw, true); }
    if (this.#text[this.#at] !== '}') this.#fail();
    this.#at++;
  }
}
