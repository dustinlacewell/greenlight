/**
 * Which pages of a frozen copy can the program reach? A folder brings much along that nobody uses, and no maker should be turned
 * away for a sketch of somebody else. Pure: names and words, no files.
 *
 * It says yes too often rather than too seldom. What it misses is seen while the job runs (card/on_start).
 */
import { BLANK, EDGE, escaped, LETTER } from '../formats/text.ts';
import { nameOf, SCANNED, silent } from './living.ts';

const W = `[${LETTER}]`;
const ENDINGS = SCANNED.toSorted((a, b) => b.length - a.length).map(escaped).join('|');
const MADE_UP = new RegExp(`(endswith\\([${BLANK}]*)?['"]?([^'"/\\\\${BLANK}]*)(${ENDINGS})(?!${W})`, 'gu');
const HOLES = new RegExp(`%\\(${W}+\\)${W}|%\\p{Nd}*${W}|\\{[^}]*\\}|\\*`, 'gu');
const WORDS = new RegExp(`[${LETTER}.-]+`, 'gu');
const IMPORTS = /(?<![^\n])[ \t]*(?:import|from)[ \t]+([^\n#;]+)|[;:][ \t]*(?:import|from)[ \t]+([^\n#;]+)/g;
const BY_NAME = new RegExp(`(?:import_module|__import__)\\([${BLANK}]*['"](?:${W}+\\.)*(${W}+)`, 'gu');

export class Reach {
  /** Pages and words named so far; folders the pages so far know. */
  readonly #names = new Set<string>();
  readonly #words = new Set<string>();
  readonly #folders = new Set<string>();
  /** `sun-*.cu` in a folder: names put together while it runs. */
  readonly #patterns = new Map<string, { folder: string; form: RegExp }>();

  /** One more page that is used; `folders`: its own, and those its paths lead to. */
  read(given: string, python: boolean, folders: Iterable<string>): void {
    let text = given;
    if (python) {
      for (const [start, end] of silent(text).sort((a, b) => b[0] - a[0] || b[1] - a[1])) text = text.slice(0, start) + text.slice(end);
      for (const name of imported(text)) this.#names.add(name);
    }
    for (const word of text.match(WORDS) ?? []) this.#words.add(word);
    const here = [...folders];
    for (const folder of here) this.#folders.add(folder);
    for (const [, harmless, stem, ending] of text.matchAll(MADE_UP)) {
      const name = stem.replace(HOLES, '*') + ending;
      if (name.includes('*') || (!stem && !harmless)) {
        const pattern = stem ? name : `*${ending}`;
        for (const folder of here) this.#patterns.set(`${folder}\n${pattern}`, { folder, form: shell(pattern) });
      } else this.#names.add(name);
    }
  }

  uses(page: string): boolean {
    const name = nameOf(page), folder = page.slice(0, Math.max(0, page.length - name.length - 1));
    if (name === '__init__.py') return this.#names.has(`${nameOf(folder)}.py`);
    if (this.#names.has(name) && (this.#folders.has(folder) || this.#words.has(nameOf(folder)))) return true;
    return [...this.#patterns.values()].some((p) => p.folder === folder && p.form.test(name));
  }
}

/** `*`, `?` and `[abc]` as the shells know them. */
function shell(pattern: string): RegExp {
  const form = pattern.replace(/\*+|\?|\[(!?)(\]?[^\]]*)\]|[^*?[]+|\[/gs, (part, not: string | undefined, signs: string | undefined) =>
    part[0] === '*' ? '.*' : part === '?' ? '.' : signs === undefined ? escaped(part) : `[${not ? '^' : ''}${signs.replace(/[\\\]^[]/g, '\\$&')}]`);
  return new RegExp(`^${form}$`, 's');
}

/** `import fog, lamp` and `from fog import thick` as fog.py, lamp.py, thick.py. */
export function imported(text: string): Set<string> {
  const out = [...text.matchAll(IMPORTS)].flatMap((m) => `${m[1] ?? ''} ${m[2] ?? ''}`.match(new RegExp(`${W}+`, 'gu')) ?? []);
  return new Set([...out, ...[...text.matchAll(BY_NAME)].map((m) => m[1])].map((name) => `${name}.py`));
}
