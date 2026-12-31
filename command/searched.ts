/** One need, searched in everything the production keeps: what `greenlight find` answers from, and `greenlight begin` lists. */
import { readWords, type Sign, type Thing } from '../core/formats/wordlist.ts';
import { page, pageNamed, shown, type Production } from '../core/production.ts';
import { asked, lifts, rank, STANDING, type Find, type Group } from '../core/rules/finds.ts';
import { signsIn, thingsIn } from '../core/rules/named-things.ts';
import { bare, stem, telling } from '../core/rules/search.ts';
import { groupsOf, knownFiles } from './find-files.ts';
import { withIndex, type Index } from './find-index.ts';

/** What was asked for, and what of the production's own word list it speaks of. */
export interface Need { words: string; things: Thing[]; signs: Sign[] }
/** `names`: of the pages, by their numbers. `ranked`: the best first. `missing`: words that no page of ours that stands has. */
export interface Searched { names: Map<number, string>; ranked: Find[]; missing: string[] }

export const searched = (p: Production, need: Need): Promise<Searched> => withIndex(p, knownFiles(p), (index) => search(p, index, need));

export function needOf(p: Production, words: string): Need {
  const { things, signs } = readWords(page(p, p.paths.words));
  return { words, things: thingsIn(words, things), signs: signsIn(words, signs) };
}

function search(p: Production, index: Index, need: Need): Searched {
  const names = index.pages();
  const kinds = groupsOf(p, names);
  return { names, ranked: ranked(index, need, kinds, lifts(named(p, need, names))), missing: unheard(index, need.words, kinds) };
}

/** Pages of somebody else, by the names they are told by, searched apart: they weigh nothing in the search of our own. */
export const searchedApart = (p: Production, need: Need, files: ReadonlyMap<string, string>, index: string): Promise<Pick<Searched, 'names' | 'ranked'>> =>
  withIndex(p, files, (its) => {
    const names = its.pages();
    return { names, ranked: ranked(its, need, new Map([...names.keys()].map((page) => [page, 'craft'])), new Map()) };
  }, index);

function ranked(index: Index, need: Need, kinds: ReadonlyMap<number, Group>, lifted: ReadonlyMap<number, number>): Find[] {
  const others = bare([...need.things.flatMap((t) => t.names), ...need.signs.map((s) => s.cause)].join(' '));
  const words = asked(bare(need.words), others);
  return rank({ spots: index.spots(), kinds, passages: index.inPassages(words), pages: index.inPages(words), heads: index.inHeads(words), lifted });
}

/** The pages the word list names, as the index knows them. */
function named(p: Production, { things, signs }: Need, names: ReadonlyMap<number, string>): { rank: number; pages: number[] }[] {
  const numbers = new Map([...names].map(([id, name]) => [name, id]));
  const pagesOf = (first: string[]): number[] => first.flatMap((name) => pageNamed(p, name) ?? []).flatMap((full) => numbers.get(shown(p, full)) ?? []);
  return [...things.map((t, k) => ({ rank: k, pages: pagesOf(t.first) })), ...signs.map((s) => ({ rank: 0, pages: pagesOf(s.first) }))];
}

/** Words of the need that stand nowhere but in the library and in old talk. */
function unheard(index: Index, need: string, kinds: ReadonlyMap<number, Group>): string[] {
  return [...new Set(telling(need))].filter((word) => !index.pagesWith(stem(word)).some((id) => STANDING.includes(kinds.get(id)!)));
}
