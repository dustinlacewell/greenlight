/** The owner's order as the page gets it. No file, or a file that is broken: the scenes of the crew's list, all empty. */
import { firstCut, type SavedCut } from '../../shared/cut.ts';
import { pages } from '../../shared/folders.ts';
import type { Scene } from '../../shared/types.ts';
import { parseCut, stampOf } from '../read/cut.ts';
import type { Reader } from '../read/reader.ts';

export function cut(r: Reader, scenes: Pick<Scene, 'id' | 'name'>[]): SavedCut {
  const text = r.text(pages.cut);
  const stamp = stampOf(text, r.mtime(pages.cut));
  if (!text) return { ...firstCut(scenes), stamp };
  try { return { ...parseCut(text), stamp }; } catch {
    r.unread.push(`${pages.cut} could not be read`);
    return { ...firstCut(scenes), stamp };
  }
}
