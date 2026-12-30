/** What keeps a piece in the house, held against the masters as they stand today (docs/formats/masters.md). Pure. */
import type { Checked, Master, Word } from '../formats/masters.ts';

/** A reason has so many words at least. */
export const FEWEST_WORDS = 5;

const FAULT: Partial<Record<Word, string>> = { no: 'is lost', weak: 'is weak' };

export function missing(record: Checked, masters: readonly Master[]): string[] {
  const standing = new Map(masters.map((m) => [m.name, m]));
  return record.shows.flatMap((name) => [...(standing.get(name)?.must ?? [])].flatMap(([n, what]) => {
    const [key, word] = [`${name} ${n}`, record.seen[`${name} ${n}`]?.word];
    return word === 'yes' || key in record.without ? [] : [`${key} ${(word && FAULT[word]) ?? 'was not looked at'}: ${what}`];
  }));
}
/** What the patron has to hear with the piece. */
export function leftOut(record: Checked, masters: readonly Master[]): string[] {
  const features = new Map<string, string>(masters.flatMap((m) => [...m.must].map(([n, what]): [string, string] => [`${m.name} ${n}`, what])));
  return Object.entries(record.without).map(([key, why]) => `${features.get(key) ?? key} Left out on purpose: ${why}`);
}

/** The words for one fresh looker, who is told nothing else. */
export const question = (newPictures: readonly string[], masters: readonly Master[], pictureOf: (m: Master) => string | undefined): string => [
  'You compare a new work with what was good in earlier ones. Be strict: a thing counts only if you see it plainly in the new pictures.', '',
  'Look first at the NEW pictures:', ...newPictures, '',
  ...masters.flatMap((m) => {
    const picture = pictureOf(m);
    return [...(picture ? [`Then look at the earlier picture of "${m.name}":`, picture] : []),
      'Is each of these in the new pictures, as strongly as it was?', ...[...m.must].map(([n, what]) => `${m.name} ${n}: ${what}`), ''];
  }),
  'Answer with one line for each, nothing else, in exactly this form:', 'NAME NUMBER yes | what you see in the new pictures',
  'Write "weak" instead of "yes" if it is there but clearly less than before, and "no" if it is not there. Open no other file.',
].join('\n');
