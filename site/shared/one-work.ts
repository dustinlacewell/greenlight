/**
 * Words on a work and the mark they gave it are written on two pages. To them it is one answer: one entry, with the
 * mark, all their words, and what came of the words. A frame they drew on stays an entry of its own, with its picture; a
 * drawing on a picture that was sent with a mark has that mark. Pure.
 */
import { marksWithDrawings } from './drawn.ts';
import { allPictures } from './pictures.ts';
import type { Came, Entry } from './types.ts';

const isWord = (e: Entry) => e.kind === 'patron' && !!e.note?.file && !e.note.marked && (!!e.body || !!e.pictures);
const isMark = (e: Entry) => e.kind === 'patron' && !e.note && !!e.grade && !!e.file;

/** Shown again between the two, it was another look, and another answer. */
const sameLook = (a: Entry, b: Entry, shown: Entry[]) => {
  const [from, to] = a.ts < b.ts ? [a.ts, b.ts] : [b.ts, a.ts];
  return !shown.some((s) => s.ts > from && s.ts <= to);
};

/** The words were answered in their own right: that answer says more than the one to the mark. */
function cameOf(mark: Entry, words: Entry[]): Came | undefined {
  const answered = words.filter((w) => w.note!.done && w.note!.answer);
  return answered.length ? { words: answered.map((w) => w.note!.answer).join('\n'), ts: mark.came?.ts ?? 0 } : mark.came;
}

function joined(mark: Entry, words: Entry[]): Entry {
  const all = [...words, mark].sort((a, b) => a.ts - b.ts);
  return {
    ...mark,
    ts: all.at(-1)!.ts,
    body: all.map((e) => e.body).filter(Boolean).join('\n'),
    pictures: allPictures(...all.map((e) => e.pictures)),
    links: [...new Set([...words, mark].flatMap((e) => e.links))],
    came: cameOf(mark, words),
    again: all.findLast((e) => e.again)?.again,
  };
}

export function oneWork(all: Entry[]): Entry[] {
  const entries = marksWithDrawings(all);
  const words = entries.filter(isWord);
  if (!words.length) return entries;
  const shown = entries.filter((e) => e.kind === 'shown');
  const gone = new Set<Entry>();
  const whole = new Map<Entry, Entry>();
  // The newest mark first, as a changed mark stands for the whole.
  for (const mark of entries.filter(isMark).sort((a, b) => b.ts - a.ts)) {
    const its = words.filter((w) => !gone.has(w) && w.note!.file === mark.file && sameLook(w, mark, shown.filter((s) => s.file === mark.file)));
    if (!its.length) continue;
    for (const w of its) gone.add(w);
    whole.set(mark, joined(mark, its));
  }
  return entries.filter((e) => !gone.has(e)).map((e) => whole.get(e) ?? e);
}
