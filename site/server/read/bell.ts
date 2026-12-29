/** What the patron has read of what the bell told them: one page on the disk, so that the phone and the desk agree. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DIR } from '../../shared/folders.ts';
import type { ReadMarks } from '../../shared/notices.ts';

export const bellPage = (): string => `${DIR.cache}/greenlight/feed/patron.json`;

/** Nothing where there is no such page yet, or a broken one: the bell begins anew then (write/bell.ts). */
export function readBell(root: string): ReadMarks | undefined {
  try {
    const { since, read } = JSON.parse(readFileSync(join(root, bellPage()), 'utf8'));
    if (Number.isFinite(since) && read && typeof read === 'object') return { since, read };
  } catch { /* not there yet */ }
  return undefined;
}
