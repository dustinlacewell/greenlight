/** What the patron has read of what the bell told them: one page on the disk, so that the phone and the desk agree. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pages } from '../../shared/folders.ts';
import { PATRON } from '../../../core/formats/feed.ts';
import { toldOf } from '../../../core/production.ts';
import type { ReadMarks } from '../../shared/notices.ts';

export const bellPage = (): string => toldOf({ pages }, PATRON);

/** Nothing for an empty page or a broken one: the bell begins anew then (write/bell.ts). Pure. */
export function marksIn(text: string): ReadMarks | undefined {
  try {
    const { since, read } = JSON.parse(text);
    if (Number.isFinite(since) && read && typeof read === 'object') return { since, read };
  } catch { /* not there yet */ }
  return undefined;
}

export function readBell(root: string): ReadMarks | undefined {
  try { return marksIn(readFileSync(join(root, bellPage()), 'utf8')); } catch { return undefined; }
}
