/** The lists of best finds each researcher made of a field: "1. **Name.** what it is ... (where it stands)". Pure. */
import { firstSentence, upper } from './words.ts';

export interface Best { name: string; rest: string; at?: string; /** the list it stands in */ from?: string }

const WHERE = /`((?:[\w-]+\/)+[\w-]+)(?:\.md)?\/?`|\(((?:[\w-]+\/)+[\w-]+)(?:\.md)?\/?(?:[;,][^)]*)?\)/;
/** What stands in slanted letters after a find is for the crew: who shall use it. */
const FOR_CREW = /(^|\s)(\*(?!\*)|(For|Use|Gives|Shot|Look): |KNOW\b|SEEN\b)[\s\S]*$/;
const PATHS = /\s*[([]?`[^`]*\/[^`]*`[)\]]?|\s*\((?:[\w-]+\/)+[^)]*\)/g;

export function bestOf(text: string): Best[] {
  return [...text.replace(/\r\n?/g, '\n').matchAll(/^\s*\d+\.\s+\*\*(.+?)\*\*[:.]?\s*(.*(?:\n(?!\s*\d+\.|\s*\n|#).+)*)$/gm)].map((m) => {
    const at = WHERE.exec(m[2]);
    const all = m[2].replace(/\s+/g, ' ').replace(PATHS, '').trim();
    const said = all.replace(FOR_CREW, '').replace(/[`*]/g, '').replace(/([.!?])\s*[,;]/g, '$1').replace(/([^.])\.\s*\.(?!\.)/g, '$1.').replace(/^[^()]{0,30}\)\.?/, '').replace(/^\s*\(([^()]*)\)[.:,]?\s*(?=[A-Z]|$)/, '$1. ')
      .replace(/^[\s:;,.-]+|[\s:;,.-]+$/g, '');
    const rest = said && !/[!?…]$/.test(said) ? `${said}.` : said;
    return { name: m[1].replace(/[`*]/g, '').replace(/[.:,]$/, '').trim(), rest: upper(rest), ...(at ? { at: at[1] ?? at[2] } : {}) };
  });
}

/** Words only the crew understands: its own film, its machines, its numbers. */
const INSIDE = /\b(we|our|ours|us|the patron|a's|b's|shader|renderer?|render|sampl\w+|the card|desk|shots?|lens(es)?|mm|dots?|codes|stops|frames?|law \d+|cable|percent|per cent|formula|parallax|albedo|ratio|our door|Hz|dB|ms|loss|door sizes?|clock)\b|\d[\d.,]*\s*(%|px|GB|to the)|=|→|\^| \/ |\d+ to \d+/gi;

/** How well somebody understands it who knows neither the film nor the trade: a true thing of the world, told in a sentence. */
export function plainness(b: Best): number {
  const says = `${b.name}. ${firstSentence(b.rest, 400)}`;
  const inside = says.match(INSIDE)?.length ?? 0;
  const world = /\b(1[0-9]{3}|20[0-2]\d)\b/.test(says) ? 1 : 0;
  const person = /\b[A-Z][a-z]+(?:'s)? (?:[A-Z][a-z]+)/.test(b.rest) ? 0.5 : 0;
  const long = Math.max(0, says.split(' ').length - 34) / 12;
  const words = firstSentence(b.rest, 400).split(' ').length;
  const thin = words < 6 ? 1.6 : words < 9 ? 0.6 : 0;
  const numbers = Math.max(0, (says.match(/\d+/g)?.length ?? 0) - 2) * 0.4;
  return world + person - inside * 0.8 - long - thin - numbers;
}

/** The finds a visitor meets first: those that need no knowledge of the film, the researchers' own order between equals. */
export function forVisitors(lists: Best[][], many: number): Best[] {
  const all = lists.flatMap((list) => list.map((b, i) => ({ b, score: plainness(b) - i / 40 })));
  const seen = new Set<string>();
  return all.sort((x, y) => y.score - x.score).map((x) => x.b).filter((b) => !seen.has(b.name) && !!seen.add(b.name)).slice(0, many);
}
