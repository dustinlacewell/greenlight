/** What the patron said of a work, one page for each area, newest first (docs/formats/verdicts.md). Pure. */
import { fieldsOf } from './pages.ts';
import { strip, stripOf, unix, words as wordsOf } from './text.ts';

export type Grade = 'loved' | 'liked' | 'mixed' | 'refused';
export const GRADES: readonly Grade[] = ['loved', 'liked', 'mixed', 'refused'];
export const isGrade = (word: string): word is Grade => (GRADES as readonly string[]).includes(word);

export interface Verdict {
  title: string;
  /** what it was said of; empty where nobody knows the file */
  file: string;
  /** their own words, without the quotes; empty where none are quoted */
  words: string;
  at: string;
  /** where their words came in, and what was added there: "typed in the site; finished 22:07" */
  where: string;
  /** the line of the words as it stands: one without quotes tells what they said */
  said: string;
  grade: string;
  about: string[];
  cameOfIt: string;
  /** what they drew on or sent with it, as `{marked PATH} {picture PATH}` */
  pictures: string;
}

const WORDS = /^"(.*)" \(([^;)]*)(?:; ?([^)]*))?\)\s*$/s;

/** Each entry with all its lines, as it stands on the page. */
export const blocks = (page: string): string[] => unix(page).split(/^(?=## )/m).filter((b) => b.startsWith('## '));

/** Nothing where it is no entry: one has their words, a grade or a file. */
export function verdictOf(block: string): Verdict | undefined {
  const [title, ...lines] = block.split('\n');
  const has = fieldsOf(lines);
  const said = has['words'] ?? '';
  const file = /`([^`]+)`/.exec(has['the work'] ?? '')?.[1] ?? '';
  if (!file && !said && !has['verdict']) return undefined;
  const m = WORDS.exec(said);
  return {
    title: strip(title.slice(3)), file, words: m?.[1] ?? '', at: strip(m?.[2] ?? ''), where: strip(m?.[3] ?? ''), said,
    grade: stripOf(wordsOf(has['verdict'] ?? '')[0] ?? '', '.,;'), about: (has['about'] ?? '').split(',').map(strip).filter(Boolean),
    cameOfIt: has['what came of it'] ?? '', pictures: has['pictures'] ?? '',
  };
}
export const verdicts = (page: string): Verdict[] => blocks(page).flatMap((b) => verdictOf(b) ?? []);

/** What it was said of: the file, or where none is known the title. */
export const workOf = (v: Pick<Verdict, 'file' | 'title'>): string => v.file || `on "${v.title}"`;

export type Entry = Pick<Verdict, 'title' | 'file' | 'words' | 'at' | 'where' | 'grade' | 'about' | 'pictures'>;
export const entryText = (v: Entry): string => [
  `## ${v.title}`, `- **the work:** \`${v.file}\``, `- **words:** "${v.words.replaceAll('"', "'")}" (${v.at}; ${v.where})`,
  ...(v.pictures ? [`- **pictures:** ${v.pictures}`] : []), `- **verdict:** ${v.grade}`, `- **about:** ${v.about.join(', ')}`,
].join('\n') + '\n';

/** The newest entry stands on top, below the title. */
export function putOnTop(page: string, entry: string): string {
  const at = page.search(/^## /m);
  const [above, rest] = at < 0 ? [page, ''] : [page.slice(0, at), page.slice(at)];
  return `${above.replace(/\n+$/, '')}\n\n${entry.replace(/\n+$/, '')}\n${rest && `\n${rest}`}`;
}

/** "words (2027-03-02 14:40)": what came of an entry, and when. One written by hand may have no time. Nothing without words. */
export function cameOf(line: string): { words: string; at?: string } | undefined {
  const m = /^(.*?)\s*\((\d{4}-\d\d-\d\d \d\d:\d\d)\)$/.exec(line.trim());
  const words = (m ? m[1] : line).trim();
  return words ? { words, ...(m ? { at: m[2] } : {}) } : undefined;
}

/** The same page, with what came of this entry written into it. */
export function withCame(page: string, block: string, came: string, at: string): string {
  const old = `${block.replace(/\n+$/, '')}\n`;
  return (page.endsWith('\n') ? page : `${page}\n`).replace(old, () => `${old}- **what came of it:** ${came} (${at})\n`);
}

