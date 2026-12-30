/**
 * From the scores of passages and pages to a short answer. Pure.
 *
 * The weights were found on questions that makers of one film really had, with the pages that would have answered them.
 * What helped most: the pages that stand (a master, a card, a handbook, the patron's words) come before the library and
 * old talk.
 */

/** a passage gains from its whole page, and from what the page says it is */
const [WHOLE_PAGE, HEAD] = [1, .5];
/** weight of names out of the word list; lift of the pages it names */
const [OTHER_NAMES, NAMED] = [.2, .3];
/** the library and old talk are many and loud */
const LESS: Partial<Record<Group, number>> = { facts: .7, happened: .5 };
const [FIRST, EACH] = [5, 3];
/** as many of one group, when it is asked for alone */
export const MORE = 20;
export const GROUPS = ['stands', 'rules', 'faults', 'craft', 'facts', 'happened'] as const;
export type Group = (typeof GROUPS)[number];
export const STANDING: readonly Group[] = ['stands', 'rules', 'faults', 'craft'];

/** A passage as the index knows it. */
export interface Spot { page: number; line: number; heading: string; fault: boolean }
/** `score`: how well it answers, beside the other finds of the same need. */
export interface Find { page: number; line: number; group: Group; score: number }
type Scores = ReadonlyMap<number, number>;

/** A fault told in the craft or on a card is a fault first. */
const groupOf = (kind: Group, fault: boolean): Group => (fault && (kind === 'craft' || kind === 'stands') ? 'faults' : kind);

/** The words of the need, each with its weight, and faintly the other names of the things in it. */
export const asked = (need: readonly string[], others: readonly string[]): Map<string, number> =>
  new Map([...others.map((w) => [w, OTHER_NAMES] as const), ...need.map((w) => [w, 1] as const)]);

/** What a page gains because the word list names it. Less for the second thing, less for its second page. */
export function lifts(firstPages: readonly { rank: number; pages: number[] }[]): Map<number, number> {
  const out = new Map<number, number>();
  for (const { rank, pages } of firstPages) for (const [k, page] of pages.entries()) out.set(page, Math.max(out.get(page) ?? 0, NAMED / (1 + rank) / (1 + .5 * k)));
  return out;
}

export interface Asked { spots: ReadonlyMap<number, Spot>; kinds: ReadonlyMap<number, Group>; passages: Scores; pages: Scores; heads: Scores; lifted: Scores }
/** The best first. */
export function rank({ spots, kinds, passages, pages, heads, lifted }: Asked): Find[] {
  const raw = [...spots].flatMap(([n, spot]) => {
    const score = (passages.get(n) ?? 0) + WHOLE_PAGE * (pages.get(spot.page) ?? 0) + HEAD * (heads.get(spot.page) ?? 0);
    return score > 0 ? [{ n, spot, score }] : [];
  });
  const top = raw.reduce((most, r) => Math.max(most, r.score), 0);
  return raw.map(({ n, spot, score }) => {
    const group = groupOf(kinds.get(spot.page)!, spot.fault);
    return { n, find: { page: spot.page, line: spot.line, group, score: (score + top * (lifted.get(spot.page) ?? 0)) * (LESS[group] ?? 1) } };
  }).sort((a, b) => b.find.score - a.find.score || a.n - b.n).map((r) => r.find);
}

/** The best passage of each of the best pages. `without`: pages told already. */
export function best(ranked: readonly Find[], count: number, only?: Group, without: readonly number[] = []): Find[] {
  const [told, out]: [Set<number>, Find[]] = [new Set(without), []];
  for (const find of ranked) {
    if (out.length === count) break;
    if (told.has(find.page) || (only && find.group !== only)) continue;
    told.add(find.page);
    out.push(find);
  }
  return out;
}

/** The pages to read first, and for each group the next ones. */
export function answer(ranked: readonly Find[]): { first: Find[]; more: Record<Group, Find[]> } {
  const first = best(ranked, FIRST);
  const used = first.map((f) => f.page);
  return { first, more: Object.fromEntries(GROUPS.map((g) => [g, best(ranked, EACH, g, used)])) as Record<Group, Find[]> };
}

const [ROOM, BEFORE] = [24, 6];
/** The piece of a passage that holds most of what was asked for. `hits`: one yes or no for each word. */
export function glimpse(words: readonly string[], hits: readonly boolean[]): string {
  if (words.length <= ROOM) return words.join(' ');
  const held = words.map((_, i) => hits.slice(i, i + ROOM - BEFORE).filter(Boolean).length);
  const at = held.indexOf(held.reduce((a, b) => Math.max(a, b)));
  const start = hits.some(Boolean) ? Math.max(0, Math.min(at - BEFORE, words.length - ROOM)) : 0;
  return `${start ? '... ' : ''}${words.slice(start, start + ROOM).join(' ')}${start + ROOM < words.length ? ' ...' : ''}`;
}
