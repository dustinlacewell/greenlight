/**
 * Options of one shot, shown on the same day with a note that begins "Option 1:", "Option 2:", …: they are one
 * choice for the patron. Nobody else marks anything: it stands in sent.md. Pure.
 */
import type { Sent } from '../read/sent.ts';
import type { Timeline } from '../read/timeline.ts';
import { link } from './link.ts';

const MARK = /^option\s+([1-9])(?:\s+of\s+[1-9])?\s*(?:[:.,)\u2013\u2014-]\s*|$)/i;

export interface Offered { shot: string; ts: number; options: { n: number; file: string; note: string }[] }

type Day = { shot: string; byNumber: Map<number, Sent & { words: string }>; gone: string[] };

/** The showings that are options, by shot and day, and in each day the files whose number was shown again. */
function days(timeline: Timeline, sent: Sent[]) {
  const shots = new Set(timeline.sections.flatMap((s) => s.scenes).flatMap((c) => c.shots.map((x) => x.id)));
  // The place of the file says which shot it is; a file kept elsewhere is found by the shot's name in the note.
  const shotOf = (s: Sent) => link(timeline, { file: s.file }).find((id) => shots.has(id))
    ?? link(timeline, { text: s.note }).find((id) => shots.has(id));
  const out = new Map<string, Day>();
  for (const s of [...sent].sort((a, b) => a.ts - b.ts)) {
    const m = MARK.exec(s.note);
    const shot = m && shotOf(s);
    if (!m || !shot) continue;
    const key = `${shot}|${s.when.slice(0, 10)}`;
    const day: Day = out.get(key) ?? { shot, byNumber: new Map(), gone: [] };
    const was = day.byNumber.get(+m[1]);
    if (was && was.file !== s.file) day.gone.push(was.file);
    day.byNumber.set(+m[1], { ...s, words: s.note.slice(m[0].length) });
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
