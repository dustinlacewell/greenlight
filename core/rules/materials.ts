/** What of all that is known belongs on the list a maker is handed for one task. Pure. */
import type { RawElement } from '../formats/timeline.ts';
import type { Find } from './finds.ts';
import { bare, every, knownOf, scores } from './search.ts';

/** The words of a task: what the job is called, what it hands over, what its place is, and what the director adds. */
export const taskOf = (job: string, ...said: readonly (string | undefined)[]): string =>
  [job.replaceAll('-', ' '), ...said].map((s) => s?.trim()).filter(Boolean).join('. ');

/** Do these words name it? The parts of the name stand there one behind the other. */
export function names(task: string, name: string): boolean {
  const [said, wanted] = [every(task), every(name)];
  return wanted.length > 0 && said.some((_, at) => wanted.every((word, k) => said[at + k] === word));
}

/** The first find of each kind that `keyOf` tells; nothing leaves a find out. */
export function firstOfEach(ranked: readonly Find[], keyOf: (find: Find) => string | undefined, most: number): Find[] {
  const [told, out]: [Set<string>, Find[]] = [new Set(), []];
  for (const find of ranked) {
    const key = out.length < most ? keyOf(find) : undefined;
    if (key === undefined || told.has(key)) continue;
    told.add(key);
    out.push(find);
  }
  return out;
}

/** What programs near by call already is a hint, however the task is worded: nobody writes into an order which tools a job needs. */
const CALLED = .75;
export type Weights = ReadonlyMap<string, number>;
const parts = (weights: Weights): ((name: string) => number) => {
  const most = Math.max(...weights.values());
  return (name) => (weights.get(name) ?? 0) / most;
};
/** The tenth caller says less than the second. */
const damped = (calls: Weights): Weights => new Map([...calls].map(([name, count]) => [name, Math.log1p(count)]));
/** Names, the best first: by how well they answer, and by how many programs of this place and of its area call them. */
export function bestParts(found: Weights, here: Weights, near: Weights, most: number): string[] {
  const [answers, calledHere, calledNear] = [found, damped(here), damped(near)].map(parts);
  const worth = (name: string): number => answers(name) + CALLED * (calledHere(name) + calledNear(name));
  return [...new Set([...found.keys(), ...here.keys(), ...near.keys()])].map((name) => ({ name, worth: worth(name) }))
    .sort((a, b) => b.worth - a.worth).slice(0, most).map((x) => x.name);
}

/** The parts KIND/NAME of the stock that a program names, however it writes the path: `stock/tool/rope`, `'stock' / 'tool' / 'rope'`. */
export function partsNamed(program: string, stock: string): string[] {
  const paths = program.replace(/['"]?\s*[/\\,]+\s*['"]?/g, '/');
  return [...new Set([...paths.matchAll(new RegExp(`(?<![\\w-])${stock}/([\\w-]+/[\\w-]+)`, 'g'))].map((m) => m[1]))];
}

/** Each table of a page with only the rows nearest to the task, in their order; where none is near, the first. `page`: where all of them stand. */
export function rowsNear(text: string, task: string, most: number, page: string): string {
  return text.replace(/^[ \t]*\|.*(?:\n[ \t]*\|.*)+$/gm, (table) => {
    const [head, line, ...rows] = table.split('\n');
    if (rows.length <= most) return table;
    const near = nearest(task, rows);
    const kept = rows.map((_, k) => k).sort((a, b) => (near.get(b) ?? 0) - (near.get(a) ?? 0) || a - b).slice(0, most).sort((a, b) => a - b);
    return [head, line, ...kept.map((k) => rows[k]), '', `[Other rows, ${rows.length - most}: ${page}]`].join('\n');
  });
}
/** How near each text is to the task: the rarer a word they share, the nearer. */
const nearest = (task: string, texts: readonly string[]): ReadonlyMap<number, number> =>
  scores(new Map(bare(task).map((word) => [word, 1])), knownOf(texts.map((text) => bare(text))));

const FEWEST_SHARED = 2;
/** The elements that share the rarest words with the task. */
export function elementsFor(task: string, elements: readonly RawElement[], most: number): RawElement[] {
  const wanted = new Set(bare(task));
  const texts = elements.map((e) => bare([e.name, ...(e.was ?? []), e.line].join(' ')));
  const shared = (k: number): number => new Set(texts[k].filter((word) => wanted.has(word))).size;
  return [...scores(new Map([...wanted].map((word) => [word, 1])), knownOf(texts))].filter(([k]) => shared(k) >= FEWEST_SHARED)
    .sort((a, b) => b[1] - a[1]).slice(0, most).map(([k]) => elements[k]);
}
