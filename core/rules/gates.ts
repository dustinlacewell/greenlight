/** Which answers a gate takes (docs/formats/gates.md). Pure. */
import { count } from '../formats/pages.ts';

const FEWEST_WORDS = 5;

export const faults = (asked: readonly string[], answers: readonly string[]): string[] => [
  ...(answers.length === asked.length ? [] : [`${asked.length} questions, ${answers.length} answers`]),
  ...answers.flatMap((words, k) => (count(words) < FEWEST_WORDS ? [`answer ${k + 1} says nothing: name what was seen, where, or how much`] : [])),
];
