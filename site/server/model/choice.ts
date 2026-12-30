/**
 * Options of one shot, shown on the same day with a note that begins "Option 1:", "Option 2:", …: they are one
 * choice for the patron. Nobody else marks anything: it stands in sent.md. Pure.
 */
import type { Sent } from '../read/sent.ts';
import type { Timeline } from '../read/timeline.ts';
import { link } from './link.ts';

const MARK = /^option\s+([1-9])(?:\s+of\s+[1-9])?\s*(?:[:.,)\u2013\u2014-]\s*|$)/i;

export interface Offered { shot: string; ts: number; options: { n: number; file: string; note: string }[] }

type Day = { shot: string; byNumber: Map<number, OptionLine>; gone: string[] };

/** One line of sent.md that is an option: its number, the shot it is of, and its words without the number. */
export interface OptionLine extends Sent { n: number; shot: string; words: string }

/** Every option that was sent, oldest first. */
export function optionLines(timeline: Timeline, sent: Sent[]): OptionLine[] {
  const shots = new Set(timeline.sections.flatMap((s) => s.scenes).flatMap((c) => c.shots.map((x) => x.id)));
  // The place of the file says which shot it is; a file kept elsewhere is found by the shot's name in the note.
  const shotOf = (s: Sent) => link(timeline, { file: s.file }).find((id) => shots.has(id))
    ?? link(timeline, { text: s.note }).find((id) => shots.has(id));
  return [...sent].sort((a, b) => a.ts - b.ts).flatMap((s) => {
    const m = MARK.exec(s.note);
    const shot = m && shotOf(s);
    return m && shot ? [{ ...s, n: +m[1], shot, words: s.note.slice(m[0].length) }] : [];
  });
}

/** The showings that are options, by shot and day, and in each day the files whose number was shown again. */
function days(timeline: Timeline, sent: Sent[]) {
  const out = new Map<string, Day>();
  for (const line of optionLines(timeline, sent)) {
    const key = `${line.shot}|${line.when.slice(0, 10)}`;
    const day: Day = out.get(key) ?? { shot: line.shot, byNumber: new Map(), gone: [] };
    const was = day.byNumber.get(line.n);
    if (was && was.file !== line.file) day.gone.push(was.file);
    day.byNumber.set(line.n, line);
    out.set(key, day);
  }
  return [...out.values()];
}

const isChoice = (options: { file: string }[]) => new Set(options.map((o) => o.file)).size > 1;

/** The options another file took the number of: they are not asked about on their own. */
export const replaced = (timeline: Timeline, sent: Sent[]): Set<string> =>
  new Set(days(timeline, sent).filter((d) => isChoice([...d.byNumber.values()])).flatMap((d) => d.gone));

export function offered(timeline: Timeline, sent: Sent[]): Offered[] {
  const newest = new Map<string, Offered>();
  for (const { shot, byNumber } of days(timeline, sent)) {
    const options = [...byNumber].sort(([a], [b]) => a - b).map(([n, s]) => ({ n, file: s.file, note: s.words }));
    if (!isChoice(options)) continue;
    const ts = Math.max(...[...byNumber.values()].map((s) => s.ts));
    if (ts >= (newest.get(shot)?.ts ?? 0)) newest.set(shot, { shot, ts, options });
  }
  return [...newest.values()].sort((a, b) => b.ts - a.ts);
}

/** The files of the choice this shot had at that time, by their numbers; none where it had none. */
export const offeredThen = (timeline: Timeline, sent: Sent[], shot: string, ts: number): string[] =>
  offered(timeline, sent.filter((s) => s.ts <= ts)).find((c) => c.shot === shot)?.options.map((o) => o.file) ?? [];
