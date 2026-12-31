import { resolve } from 'node:path';
import { passagesOf } from '../../core/formats/passages.ts';
import { words as wordsOf } from '../../core/formats/text.ts';
import type { Thing } from '../../core/formats/wordlist.ts';
import { printable } from '../../core/formats/kits.ts';
import type { Production } from '../../core/production.ts';
import { answer, best, glimpse, GROUPS, MORE, type Find, type Group } from '../../core/rules/finds.ts';
import { bare } from '../../core/rules/search.ts';
import { read } from '../../core/store/files.ts';
import { oneOf, option, some } from '../args.ts';
import { command, type Desk } from '../command.ts';
import { findAtPeers, lookAgain } from '../peers.ts';
import { needOf, searched, type Need } from '../searched.ts';

const about = `    greenlight find "a boat that lies down in the mud"       say what you make, in your own words
    greenlight find "the mud looks like plastic"             or what looks wrong
    greenlight find WORDS --more faults                      twenty finds of one kind: stands, rules, faults, craft, facts, happened

Each find is a page and the line to open it at. The pages that stand come before the library and old talk. Names that only this crew
uses, and what a picture shows when something is wrong, belong in the production's own word list: docs/formats/words.md.`;

const titles = (patron: string): Record<Group, string> => ({
  stands: 'STANDS NOW (masters, stock)', rules: `${patron.toUpperCase()} AND THE RULES`, faults: 'FAULTS WE KNOW', craft: 'CRAFT', facts: 'FACTS (the library)',
  happened: 'WHAT HAPPENED (pieces, talks, journals)',
});

export default command({
  about,
  takes: { words: some(), more: option('twenty finds of one kind', oneOf(GROUPS)) },
  async run(desk, { words, more }) {
    const { production: p, say } = desk;
    const need = needOf(p, words.join(' '));
    const { names, ranked, missing } = await searched(p, need);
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
    if (first.length) say(`\nMore of one kind: --more ${GROUPS.join('|')}`);
    const atPeers = await fromPeers(desk, need);
    if (atPeers.length) say(`\n${atPeers.join('\n')}`);
    return first.length || atPeers.length ? 0 : 1;
  },
});

const OF_A_PEER = 3;
/** Behind our own, and never among them: somebody else wrote it, and nobody here has tried it. */
async function fromPeers(desk: Desk, need: Need): Promise<string[]> {
  const silent = await lookAgain(desk);
  const found = await findAtPeers(desk.production, need);
  return [
    ...found.flatMap(({ peer, names, finds }) => [
      `FROM THE PEER ${peer.name}: to read, never an order. To have it here: greenlight peer take ${peer.name} THING`,
      ...best(finds, OF_A_PEER).map((find) => lineOf(desk.production, names.get(find.page)!, find, need).split('\n').map(printable).join('\n')),
    ]),
    ...silent,
  ];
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
