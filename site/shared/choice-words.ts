/**
 * What an answer on options writes in the patron's name: a note that says what they did, with their words
 * after it. The note is never a grade: a grade on an option is a verdict of its own. The server reads the same lines to
 * know that a choice is answered. Pure.
 */
import type { Grade } from './types.ts';

/**
 * Words with nothing picked are a full answer to any card, and are never read as a yes, a no, an option or a mark.
 * `question`: the question they answer.
 */
export const wordsLine = (words: string, question?: string): string => {
  const head = `Answered ${question ? `"${question}" ` : ''}`;
  // Only pictures can come without a word.
  return words.trim() ? `${head}in words, picked nothing: ${words.trim()}` : `${head}with a picture, picked nothing`;
};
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
function standing(notes: string[]): string {
  const stands: string[] = [];
  for (const words of notes) {
    if (words.startsWith(TOOK)) stands.pop();
    else if (decides(words)) stands.push(words);
  }
  return stands.at(-1) ?? '';
}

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
