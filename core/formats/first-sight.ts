/** First sight: do strangers who were told nothing say what we meant? (docs/formats/first-sight.md) Pure. */
import { pattern } from './patterns.ts';
import { escaped, strip, words } from './text.ts';

export const LONGEST = 40;
/** What stands for the ending of a film in the name of its page. */
export const SIGHT = '.seen.md';

const above = (page: string) => page.split('\n## ')[0];
export function lineOf(page: string, key: string): string {
  return strip(pattern(`^- ${escaped(key)}: (.*)$`, 'm').exec(above(page))?.[1] ?? '');
}
/** The page with this line set, among the lines above the first stranger. */
export function withLine(page: string, key: string, value: string): string {
  const top = above(page);
  const line = `- ${key}: ${value}`;
  const next = lineOf(page, key) ? top.replace(pattern(`^- ${escaped(key)}: .*$`, 'gm'), () => line) : `${top.replace(/\n+$/, '')}\n${line}\n`;
  return next + page.slice(top.length);
}
/** What we meant stays; the strangers of another film go. */
export const begunAnew = (page: string): string => `${above(page).replace(/^- (film|verdict|nobody saw|goes all the same): [^\n]*\n?/gm, '').replace(/\n+$/, '')}\n`;

export const isStranger = (heading: string): boolean => heading.startsWith('Stranger ');
/** Each part below the lines above the first of them: its heading, and what stands under it. */
export const parts = (page: string): { name: string; under: string }[] => page.split(/^## /m).slice(1).map((block) => {
  const [name = '', ...under] = block.split('\n');
  return { name, under: under.join('\n') };
});
export const strangers = (page: string): string[] => parts(page).filter((p) => isStranger(p.name)).map((p) => strip(p.under));
export const withAnswer = (page: string, title: string, said: string): string => `${page.replace(/\n+$/, '')}\n\n## ${title}\n${strip(said).replace(/^#+ */gm, '')}\n`;
export const filmMark = (page: string): string => words(lineOf(page, 'film')).at(-1) ?? '';

export interface Compared { word: 'same' | 'partly' | 'no'; lost: string }
/** From the last lines of the reader who compared; nothing where they lack one. */
export function readerSays(text: string): Compared | undefined {
  const word = pattern(String.raw`^[^\w]*WORD[^\w]+(same|partly|no)\b`, 'mi').exec(text);
  const lost = pattern(String.raw`^[^\w]*NOBODY SAW[^\w]+(.*)$`, 'mi').exec(text);
  return word && lost ? { word: word[1].toLowerCase() as Compared['word'], lost: strip(lost[1]) } : undefined;
}

/** Why this film may not be shown yet; empty when it may. `mark`: of the film as it is now. */
export function shut(page: string, mark: string): string {
  const [verdict, lost] = [lineOf(page, 'verdict'), lineOf(page, 'nobody saw')];
  if (!verdict) return 'No stranger has said what happens in this film.';
  if (filmMark(page) !== mark) return 'The film is another one than the strangers saw.';
  if (verdict === 'no') return `Strangers do not see what we meant (nobody saw: ${lost}). Change the film.`;
  if (verdict === 'partly' && !lineOf(page, 'goes all the same')) return `Strangers saw only a part (nobody saw: ${lost}). Change the film, or say why it goes all the same.`;
  return '';
}
