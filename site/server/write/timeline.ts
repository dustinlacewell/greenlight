import { pages } from '../../shared/folders.ts';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Green, OpResult, TimelineOp } from '../../shared/types.ts';
import { locked, writeWhole } from './atomic.ts';
import { filmTree } from '../read/film-tree.ts';
import { readNotes } from '../read/notes.ts';
import { read } from '../read/studio-disk.ts';
import { greenOf } from '../model/greens.ts';
import { GREEN_WORDS } from '../../src/ui/green.ts';
import { addNote } from './notes.ts';
import { applyOp, Refused } from './ops.ts';

export const hasTimeline = (root: string): boolean => existsSync(join(root, pages.timeline));

/** The green light that stands on a piece now. */
export function lightOn(root: string, id: string): Green | undefined {
  const own = filmTree(root);
  if (own.editable) return own.sections.flatMap((s) => s.scenes).flatMap((c) => c.shots).find((s) => s.id === id)?.green;
  return greenOf(readNotes(read(root, pages.notes) ?? '').items, id);
}

/** The order and the lengths stand in the crew's own pages then. A green light is a word of the patron: it goes to their notes. */
function withoutTimeline(root: string, op: TimelineOp): OpResult {
  if (op.op !== 'green') throw new Refused('the crew keeps the order and the lengths in the pages of each scene: write them a note');
  if (op.value !== null && !(op.value in GREEN_WORDS)) throw new Refused('green is yes, later or no');
  if (op.value !== null) addNote(root, { id: op.id, words: GREEN_WORDS[op.value] });
  return { id: op.id, inverse: { op: 'green', id: op.id, value: null } };
}

/** Read fresh, change one thing, write the whole file. Fields this program does not know are kept. */
export function changeTimeline(root: string, op: TimelineOp): OpResult {
  if (!hasTimeline(root)) return withoutTimeline(root, op);
  const path = join(root, pages.timeline);
  return locked(path, () => {
    let json: unknown;
    try {
      json = JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
    } catch {
      throw new Refused('timeline.json could not be read, so nothing was changed');
    }
    const result = applyOp(json as Record<string, unknown>, op);
    writeWhole(path, `${JSON.stringify(json, null, 1)}\n`);
    return result;
  });
}
