import { pages } from '../../shared/folders.ts';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Green } from '../../../core/formats/timeline.ts';
import type { OpResult, TimelineOp } from '../../shared/types.ts';
import { changePage, type Format } from '../../../core/store/page.ts';
import { filmTree } from '../read/film-tree.ts';
import { readNotes } from '../read/notes.ts';
import { read } from '../read/studio-disk.ts';
import { greenOf } from '../model/greens.ts';
import { GREEN_WORDS } from '../../shared/green.ts';
import { addNote } from './notes.ts';
import { Refused } from '../../../core/refused.ts';
import { applyOp } from './ops.ts';

export const hasTimeline = (root: string): boolean => existsSync(join(root, pages.timeline));

/** The green light that stands on a piece now. */
export function lightOn(root: string, id: string): Green | undefined {
  const own = filmTree(root);
  if (own.editable) return own.sections.flatMap((s) => s.scenes).flatMap((c) => c.shots).find((s) => s.id === id)?.green;
  return greenOf(readNotes(read(root, pages.notes) ?? '').items, id);
}

/** The order and the lengths stand in the crew's own pages then. A green light is a word of the patron: it goes to their notes. */
async function withoutTimeline(root: string, op: TimelineOp): Promise<OpResult> {
  if (['addElement', 'setElement', 'uses', 'dropElement', 'restoreElement'].includes(op.op)) {
    throw new Refused('this production keeps no timeline.json, so its list of elements cannot be changed here');
  }
  if (op.op !== 'green') throw new Refused('the crew keeps the order and the lengths in the pages of each scene: write them a note');
  if (op.value !== null && !(op.value in GREEN_WORDS)) throw new Refused('green is yes, later or no');
  if (op.value !== null) await addNote(root, { id: op.id, words: GREEN_WORDS[op.value] });
  return { id: op.id, inverse: { op: 'green', id: op.id, value: null } };
}

const TIMELINE: Format<Record<string, unknown>> = {
  parse(text) {
    try { return JSON.parse(text.replace(/^\uFEFF/, '')); } catch {
      throw new Refused('timeline.json could not be read, so nothing was changed');
    }
  },
  print: (json) => `${JSON.stringify(json, null, 1)}\n`,
};

/** Read fresh, change one thing, write the whole file. Fields this program does not know are kept. */
export async function changeTimeline(root: string, op: TimelineOp): Promise<OpResult> {
  if (!hasTimeline(root)) return withoutTimeline(root, op);
  let result!: OpResult;
  await changePage(join(root, pages.timeline), TIMELINE, (json) => {
    const next = { ...json };
    result = applyOp(next, op);
    return next;
  });
  return result;
}
