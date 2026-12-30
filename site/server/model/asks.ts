/** The open questions, each with its picture as it is on the disk now. */
import type { Ask } from '../../shared/types.ts';
import { marks } from './film.ts';
import type { Reader } from '../read/reader.ts';
import type { Sources } from './sources.ts';

export function asks(r: Reader, src: Sources): Ask[] {
  const mark = marks(src);
  return src.questions.filter((q) => !q.answered).sort((a, b) => a.ts - b.ts).map((q) => {
    const size = q.picture ? r.size(q.picture) : undefined;
    const picture = size === undefined ? undefined : mark({ path: q.picture!, size, mtime: r.mtime(q.picture!) })[0];
    return { id: q.id, ts: q.ts, question: q.question, answers: q.answers, ours: q.ours, about: q.about, picture };
  });
}
