/** Marks what the bell told as read. */
import { join } from 'node:path';
import { firstMarks, marked, type ReadMarks, type ReadRequest } from '../../shared/notices.ts';
import { threadsOf } from '../../shared/threads.ts';
import type { State } from '../../shared/types.ts';
import { production } from '../production.ts';
import { bellPage, readBell } from '../read/bell.ts';
import { locked, writeWhole } from './atomic.ts';
import { Refused } from './ops.ts';

const isRow = (v: unknown): v is ReadRequest['read'][number] =>
  !!v && typeof (v as { key: unknown }).key === 'string' && (v as { key: string }).key.length < 300 && Number.isFinite((v as { ts: unknown }).ts);
const keep = (root: string, marks: ReadMarks) => writeWhole(join(root, bellPage()), JSON.stringify(marks, null, 1));

/** On its first day the bell does not ring for the whole past: all that stands there already is read. */
export function beginBell(root: string, film: Pick<State, 'entries' | 'feed'>, now = Date.now()): ReadMarks {
  const first = firstMarks(threadsOf(film.entries, film.feed), now);
  if (production.readonly) return first;
  return locked(join(root, bellPage()), () => {
    const there = readBell(root);
    if (!there) keep(root, first);
    return there ?? first;
  });
}

export function markRead(root: string, { read }: ReadRequest): void {
  if (!Array.isArray(read) || !read.every(isRow)) throw new Refused('that is not something the bell told');
  locked(join(root, bellPage()), () => keep(root, marked(readBell(root) ?? { since: 0, read: {} }, read)));
}
