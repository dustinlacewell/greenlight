/** What they love, newest first, and whether each file still looks as it did then. */
import { pages } from '../../shared/folders.ts';
import type { Heart } from '../../shared/types.ts';
import type { HashOf } from '../media/hash.ts';
import { parseHearts } from '../../../core/formats/hearts.ts';
import type { Reader } from '../read/reader.ts';

export function hearts(r: Reader, hashOf: HashOf): Heart[] {
  let rows;
  try { rows = parseHearts(r.text(pages.hearts)); } catch { r.unread.push(`${pages.hearts} could not be read`); return []; }
  return rows.reverse().map(({ file, hash, at, copy }) => {
    const size = r.size(file);
    const now = size === undefined ? undefined : hashOf({ path: file, mtime: r.mtime(file), size }) ?? hash;
    return { file, at, ...(copy && { copy }), same: now === hash };
  });
}
