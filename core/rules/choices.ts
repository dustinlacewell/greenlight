/**
 * Options of one shot, shown on the same day with a note that begins "Option 1:", "Option 2:": they are one choice for the
 * patron (docs/formats/sent-list.md). Nobody else marks anything: it stands in sent.md. Pure.
 */
import type { Sent } from '../formats/sent.ts';
import { byName } from '../formats/text.ts';
import { firstShot, type Shot } from './shots.ts';

const MARK = /^option\s+([1-9])(?:\s+of\s+[1-9])?\s*(?:[:.,)\u2013\u2014-]\s*|$)/i;

/** One line of sent.md that is an option: its number, the shot it is of, and its words without the number. */
export type OptionLine<S extends Sent = Sent> = S & { n: number; shot: string; words: string };
/** `at`: when the last of its options was shown. */
export interface Offered { shot: string; at: string; options: { n: number; file: string; note: string }[] }

/** Every option that was sent, oldest first. `sent` is newest first. The place of the file says which shot it is; a file kept elsewhere is found by the shot's name in the note. */
export const optionLines = <S extends Sent>(shots: readonly Shot[], sent: readonly S[]): OptionLine<S>[] =>
  [...sent].reverse().sort((a, b) => byName(a.at, b.at)).flatMap((s) => {
    const m = MARK.exec(s.note);
    const shot = m && (firstShot(shots, { file: s.file }) ?? firstShot(shots, { text: s.note }));
    return m && shot ? [{ ...s, n: Number(m[1]), shot: shot.id, words: s.note.slice(m[0].length) }] : [];
  });

interface Day { shot: string; byNumber: Map<number, OptionLine>; gone: string[] }
/** The showings that are options, by shot and day, and in each day the files whose number was shown again. */
function days(shots: readonly Shot[], sent: readonly Sent[]): Day[] {
  const out = new Map<string, Day>();
  for (const line of optionLines(shots, sent)) {
    const key = `${line.shot}|${line.at.slice(0, 10)}`;
    const day: Day = out.get(key) ?? { shot: line.shot, byNumber: new Map(), gone: [] };
    const was = day.byNumber.get(line.n);
    if (was && was.file !== line.file) day.gone.push(was.file);
    out.set(key, { ...day, byNumber: day.byNumber.set(line.n, line) });
  }
  return [...out.values()];
}
const isChoice = (options: Iterable<{ file: string }>) => new Set([...options].map((o) => o.file)).size > 1;

/** The options another file took the number of: they are not asked about on their own. */
export const replaced = (shots: readonly Shot[], sent: readonly Sent[]): Set<string> =>
  new Set(days(shots, sent).filter((d) => isChoice(d.byNumber.values())).flatMap((d) => d.gone));

/** The newest choice of each shot, newest first. */
export function offered(shots: readonly Shot[], sent: readonly Sent[]): Offered[] {
  const newest = new Map<string, Offered>();
  for (const { shot, byNumber } of days(shots, sent)) {
    if (!isChoice(byNumber.values())) continue;
    const options = [...byNumber].sort(([a], [b]) => a - b).map(([n, s]) => ({ n, file: s.file, note: s.words }));
    const at = [...byNumber.values()].map((s) => s.at).sort(byName).at(-1)!;
    if (at >= (newest.get(shot)?.at ?? '')) newest.set(shot, { shot, at, options });
  }
  return [...newest.values()].sort((a, b) => byName(b.at, a.at));
}
/** The files of the choice this shot had at that time, by their numbers; none where it had none. */
export const offeredThen = (shots: readonly Shot[], sent: readonly Sent[], shot: string, at: string): string[] =>
  offered(shots, sent.filter((s) => s.at <= at)).find((c) => c.shot === shot)?.options.map((o) => o.file) ?? [];
