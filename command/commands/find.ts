import { resolve } from 'node:path';
import { passagesOf } from '../../core/formats/passages.ts';
import { words as wordsOf } from '../../core/formats/text.ts';
import { readWords, type Sign, type Thing } from '../../core/formats/wordlist.ts';
import { page, pageNamed, shown, type Production } from '../../core/production.ts';
import { answer, asked, best, glimpse, GROUPS, lifts, MORE, rank, STANDING, type Find, type Group } from '../../core/rules/finds.ts';
import { signsIn, thingsIn } from '../../core/rules/named-things.ts';
import { bare, stem, telling } from '../../core/rules/search.ts';
import { read } from '../../core/store/files.ts';
import { oneOf, option, some } from '../args.ts';
import { command } from '../command.ts';
import { groupsOf, knownFiles } from '../find-files.ts';
import { withIndex, type Index } from '../find-index.ts';

const about = `    greenlight find "a boat that lies down in the mud"       say what you make, in your own words
    greenlight find "the mud looks like plastic"             or what looks wrong
    greenlight find WORDS --more faults                      twenty finds of one kind: stands, rules, faults, craft, facts, happened

Each find is a page and the line to open it at. The pages that stand come before the library and old talk. Names that only this crew
uses, and what a picture shows when something is wrong, belong in the production's own word list: docs/formats/words.md.`;

const titles = (patron: string): Record<Group, string> => ({
  stands: 'STANDS NOW (masters, stock)', rules: `${patron.toUpperCase()} AND THE RULES`, faults: 'FAULTS WE KNOW', craft: 'CRAFT', facts: 'FACTS (the library)',
  happened: 'WHAT HAPPENED (pieces, talks, journals)',
});

/** What was asked for, and what of the production's own word list it speaks of. */
interface Need { words: string; things: Thing[]; signs: Sign[] }

export default command({
  about,
  takes: { words: some(), more: option('twenty finds of one kind', oneOf(GROUPS)) },
  async run({ production: p, say }, { words, more }) {
    const need = needOf(p, words.join(' '));
    const { names, ranked, missing } = await withIndex(p, knownFiles(p), (index) => search(p, index, need));
    const lines = (found: Find[]): string[] => found.map((find) => lineOf(p, names.get(find.page)!, find, need));
    const title = titles(p.settings.patron);
    if (more) {
      const found = best(ranked, MORE, more);
      say(`${title[more]}\n${lines(found).join('\n')}`);
      return found.length ? 0 : 1;
    }
    const { first, more: next } = answer(ranked);
    say(opening(need, missing).join('\n'));
    for (const [head, found] of [['READ THESE FIRST', first] as const, ...GROUPS.map((g) => [title[g], next[g]] as const)]) {
      if (found.length) say(`\n${head}\n${lines(found).join('\n')}`);
    }
    if (!first.length) return 1;
    say(`\nMore of one kind: --more ${GROUPS.join('|')}`);
  },
});

function needOf(p: Production, words: string): Need {
  const { things, signs } = readWords(page(p, p.paths.words));
  return { words, things: thingsIn(words, things), signs: signsIn(words, signs) };
}

function search(p: Production, index: Index, need: Need): { names: Map<number, string>; ranked: Find[]; missing: string[] } {
  const names = index.pages();
  const kinds = groupsOf(p, names);
  const others = bare([...need.things.flatMap((t) => t.names), ...need.signs.map((s) => s.cause)].join(' '));
  const words = asked(bare(need.words), others);
  const ranked = rank({
    spots: index.spots(), kinds, passages: index.inPassages(words), pages: index.inPages(words), heads: index.inHeads(words), lifted: lifts(named(p, need, names)),
  });
  return { names, ranked, missing: unheard(index, need.words, kinds) };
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

/** It never says that we have nothing: that was wrong too often, and somebody built the thing a second time. */
function opening({ things, signs }: Need, missing: string[]): string[] {
  const ways = (t: Thing): string => ([['open', t.first.slice(0, 1)], ['then', t.first.slice(1)], ['see also', t.see]] as const)
    .filter(([, names]) => names.length).map(([way, names]) => `${way} ${names.join(', ')}`).join('. ');
  return [
    ...things.slice(0, 2).map((t) => `${t.name.toUpperCase()}: ${ways(t)}`),
    ...signs.slice(0, 1).map((s) => `IT MAY BE THIS: ${s.seen}\n  cause: ${s.cause}${s.first.slice(0, 1).map((name) => `\n  open ${name}`).join('')}`),
    ...(missing.length ? [`No page of ours that stands has the word: ${missing.slice(0, 6).join(', ')}. That does not mean that we have nothing: ask again in other words.`] : []),
  ];
}

/** A find in words: the page, the line, and the piece of it that was asked for. */
function lineOf(p: Production, name: string, find: Find, need: Need): string {
  const wanted = new Set(bare([need.words, ...need.things.map((t) => t.name)].join(' ')));
  const { what, passages } = passagesOf(name, read(resolve(p.root, name)));
  const words = wordsOf((passages.find((passage) => passage.line === find.line)?.text ?? what).replace(/[*`]/g, ''));
  return `  ${name}:${find.line}\n    ${glimpse(words, words.map((word) => bare(word).some((w) => wanted.has(w))))}`;
}
