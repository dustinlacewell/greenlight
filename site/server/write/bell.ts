/** Marks what the bell told as read. */
import { join } from 'node:path';
import { firstMarks, marked, type ReadMarks, type ReadRequest } from '../../shared/notices.ts';
import { threadsOf } from '../../shared/threads.ts';
import type { State } from '../../shared/types.ts';
import { production } from '../production.ts';
import { bellPage, marksIn } from '../read/bell.ts';
import { changePage, type Format } from '../../../core/store/page.ts';
import { Refused } from '../../../core/refused.ts';

const isRow = (v: unknown): v is ReadRequest['read'][number] =>
  !!v && typeof (v as { key: unknown }).key === 'string' && (v as { key: string }).key.length < 300 && Number.isFinite((v as { ts: unknown }).ts);
const BELL: Format<ReadMarks | undefined> = { parse: marksIn, print: (marks) => JSON.stringify(marks, null, 1) };

/** On its first day the bell does not ring for the whole past: all that stands there already is read. */
export async function beginBell(root: string, film: Pick<State, 'entries' | 'feed'>, now = Date.now()): Promise<ReadMarks> {
  const first = firstMarks(threadsOf(film.entries, film.feed), now);
  if (production.readonly) return first;
  return (await changePage(join(root, bellPage()), BELL, (there) => there ?? first))!;
}

export async function markRead(root: string, { read }: ReadRequest): Promise<void> {
  if (!Array.isArray(read) || !read.every(isRow)) throw new Refused('that is not something the bell told');
  await changePage(join(root, bellPage()), BELL, (there) => marked(there ?? { since: 0, read: {} }, read));
}
