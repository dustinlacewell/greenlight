/**
 * What an answer on options writes in the patron's name, and how it is read again (docs/formats/notes.md): a note that
 * says what they did, with their words after it. The note is never a grade: a grade on an option is a verdict of its own. Pure.
 */
import type { Grade } from './verdicts.ts';

/**
 * Words with nothing picked are a full answer to any card, and are never read as a yes, a no, an option or a mark.
 * `question`: the question they answer.
 */
export const wordsLine = (words: string, question?: string): string => {
  const head = `Answered ${question ? `"${question}" ` : ''}`;
  // Only pictures can come without a word.
  return words.trim() ? `${head}in words, picked nothing: ${words.trim()}` : `${head}with a picture, picked nothing`;
};
/** A drawing and no mark answers the card, as words alone do. */
export const drawnLine = (words: string, question?: string): string =>
  withWhy(`Answered ${question ? `"${question}" ` : ''}with a drawing, picked nothing`, words);
export const byDrawing = (line: string): boolean => /^Answered (?:".*" )?with a drawing, picked nothing(?:: |$)/.test(line);
export const inWords = (line: string): boolean => /^Answered (?:".*" )?(?:in words, picked nothing: |with a picture, picked nothing$)/.test(line);

const PICKED = /^Picked options? [1-9](?:,? (?:and )?[1-9])* of [1-9]\b/;
const SEVERAL = /^Picked options /;
const NONE = /^None of the [1-9]\b/;
const JUDGED = /^Judged [1-9] options: /;
const ABOUT = /^About the [1-9] options: /;
export const TOOK = 'Took back: ';
const withWhy = (head: string, why: string) => (why.trim() ? `${head}: ${why.trim()}` : head);

export const pickedLine = (n: number, of: number, why: string) => withWhy(`Picked option ${n} of ${of}`, why);
export const noneLine = (of: number, why: string) => withWhy(`None of the ${of}`, why);
export const tookBackLine = (line: string) => `${TOOK}${line}`;

/** "Judged 3 options: 1 liked, 2 not judged, 3 loved: <words>". An option left alone is "not judged", never refused. */
export function judgedLine(marks: { n: number; grade: Grade }[], left: number[], why: string): string {
  const all = [...marks, ...left.map((n) => ({ n, grade: undefined }))].sort((a, b) => a.n - b.n);
  return withWhy(`Judged ${all.length} options: ${all.map((o) => `${o.n} ${o.grade ?? 'not judged'}`).join(', ')}`, why);
}
/** A word on the options with no mark on any of them. */
export const aboutLine = (of: number, why: string) => `About the ${of} options: ${why.trim()}`;

/** The note closes the choice: nothing more is asked of them about these options. */
export const decides = (words: string): boolean => [PICKED, NONE, JUDGED, ABOUT].some((form) => form.test(words));

/** The last line that stands among the notes on one shot since its options were shown, oldest first. */
export function standing(notes: string[]): string {
  const stands: string[] = [];
  for (const words of notes) {
    if (words.startsWith(TOOK)) stands.pop();
    else if (decides(words)) stands.push(words);
  }
  return stands.at(-1) ?? '';
}

/** The answers they took back, as they once stood. */
export const takenBack = (notes: string[]): Set<string> => new Set(notes.flatMap((n) => (n.startsWith(TOOK) ? [n.slice(TOOK.length)] : [])));
/** The standing line alone says that the choice is over. A single pick is told by the timeline, which names the picked file. */
export const settles = (line: string): boolean => [SEVERAL, NONE, JUDGED, ABOUT].some((form) => form.test(line));

const allRefused = (line: string) => JUDGED.test(line) && line.split(': ')[1].split(', ').every((o) => o.endsWith(' refused'));

/** "None of the 3", or every one of them marked refused. */
export const refused = (notes: string[]): boolean => {
  const line = standing(notes);
  return NONE.test(line) || allRefused(line);
};
/** "Picked options 1 and 3 of 3": more than one is kept, so no single file on the timeline can say it. */
export const pickedSeveral = (notes: string[]): boolean => SEVERAL.test(standing(notes));
/** The card with its four marks was sent: with marks, or with a word alone. */
export const marked = (notes: string[]): boolean => [JUDGED, ABOUT].some((form) => form.test(standing(notes)));
