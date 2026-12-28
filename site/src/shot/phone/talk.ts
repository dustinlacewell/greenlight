/** A shot's talk as two sides, and its versions. Pure. */
import { pictureOf } from '../../../shared/marked.ts';
import type { Again, Entry, Grade, Media, Shot } from '../../../shared/types.ts';
import { lastWord, wordMark } from '../../deck/last.ts';
import { byGrade } from '../../film/standing.ts';
import { plain } from '../../ui/words.ts';

/** `marked`: the picture of the frame they drew on. `again`: set on their newest word here, which a tap opens. `mark`: "finished 22:07". */
export interface Bubble {
  id: string; mine: boolean; ts: number; text: string; grade?: Grade; file?: string; second?: number; dayOnly?: boolean; again?: Again; mark?: string; marked?: string; pictures?: string[];
}

/** Their words on one side, what was shown to them and our answers on the other, the oldest first. */
export function bubbles(entries: Entry[]): Bubble[] {
  const shown = entries.filter((e) => e.kind === 'shown');
  const last = lastWord(entries);
  const out = entries.flatMap((e): Bubble[] => {
    if (e.kind === 'shown') return [{ id: e.id, mine: false, ts: e.ts, text: plain(e.body), file: e.file }];
    if (e.kind !== 'patron') return [];
    // A verdict with a day and no hour stands after what was shown of that file, not at midnight before it.
    const day = e.when.length === 10 ? shown.find((s) => s.file === e.file && s.when.startsWith(e.when)) : undefined;
    const ts = day ? day.ts + 1 : e.ts;
    const mine: Bubble = { id: e.id, mine: true, ts, text: e.body, grade: e.grade, file: e.note?.file ?? e.file, second: e.note?.second, marked: pictureOf(e.note?.marked), ...(e.pictures ? { pictures: e.pictures } : {}),
      dayOnly: e.when.length === 10, ...(e === last ? { again: e.again } : {}), ...(wordMark(e) ? { mark: wordMark(e) } : {}) };
    const ours = e.came ? plain(e.came.words) : e.note?.done ? plain(e.note.answer || 'Done.')
      : e.note?.before ? `Before you finished it: ${plain(e.note.before)}` : '';
    return ours ? [mine, { id: `${e.id}:answer`, mine: false, ts: Math.max(ts, e.came?.ts ?? 0), text: ours }] : [mine];
  });
  return out.sort((a, b) => a.ts - b.ts);
}

const newest = (list: Media[]) => [...list].sort((a, b) => (b.shownAt ?? b.mtime) - (a.shownAt ?? a.mtime) || byGrade(a, b));

/** `theirs`: what they have had before them or judged, newest first, and of one showing the better judged first. `rest`: all the makers' other pictures and films. */
export function versions(shot: Shot): { theirs: Media[]; rest: Media[] } {
  const had = (m: Media) => !!m.shownAt || !!m.grade || m.path === shot.pick;
  const theirs = newest(shot.media.filter(had));
  if (theirs.length === 0 && shot.best) theirs.push(shot.best);
  return { theirs, rest: newest(shot.media.filter((m) => !theirs.includes(m) && m.kind !== 'audio')) };
}
