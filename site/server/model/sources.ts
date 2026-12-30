/** Opens every page the design names, and hands each to its reader. The only reading of the disk for words. */
import { pages as at } from '../../shared/folders.ts';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { readBoard } from '../read/board.ts';
import { readNow } from '../read/now.ts';
import { readGates } from '../read/gates.ts';
import { parseHearts } from '../read/hearts.ts';
import { readLookBack } from '../read/lookback.ts';
import { readNotes } from '../read/notes.ts';
import { readQuestions } from '../read/questions.ts';
import { readSent } from '../read/sent.ts';
import { filmTree } from '../read/film-tree.ts';
import { readVerdictPage } from '../read/verdicts.ts';

export function reader(root: string) {
  const unread: string[] = [];
  const text = (rel: string): string => {
    try { return readFileSync(join(root, rel), 'utf8'); } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') unread.push(`${rel} could not be opened`);
      return '';
    }
  };
  const list = (rel: string): string[] => {
    try { return readdirSync(join(root, rel)).sort(); } catch { return []; }
  };
  const mtime = (rel: string): number => {
    try { return Math.round(statSync(join(root, rel)).mtimeMs); } catch { return 0; }
  };
  const size = (rel: string): number | undefined => {
    try { return statSync(join(root, rel)).size; } catch { return undefined; }
  };
  return { text, list, mtime, size, unread };
}
export type Reader = ReturnType<typeof reader>;

/** The marks of what they love. A broken page of hearts holds none; the hearts' own part of the page says that. */
function lovedMarks(text: string): ReadonlySet<string> {
  try { return new Set(parseHearts(text).map((h) => h.hash)); } catch { return new Set(); }
}

export function sources(root: string, r: Reader, now: Date) {
  const timeline = filmTree(root);
  const sent = readSent(r.text(at.sent));
  const pages = r.list(at.verdicts).filter((f) => f.endsWith('.md') && f !== 'sent.md');
  const verdicts = pages.map((f) => readVerdictPage(f.slice(0, -3), r.text(`${at.verdicts}/${f}`)));
  const gates = readGates(r.text(at.gates), now);
  const board = readBoard(r.text(at.board), now);
  // A broken line there is not told as unread: the page shows that part the old way.
  const { bad: _, ...inHand } = readNow(r.text(at.now), r.mtime(at.now));
  const notes = readNotes(r.text(at.notes));
  const questions = readQuestions(r.text(at.questions));
  const lookbacks = r.list(at.lookbacks).filter((f) => f.endsWith('.md')).map((f) => {
    const path = `${at.lookbacks}/${f}`;
    return { path, name: f.slice(0, -3), mtime: r.mtime(path), ...readLookBack(r.text(path)) };
  });
  r.unread.push(...timeline.bad, ...sent.bad, ...verdicts.flatMap((v) => v.bad), ...gates.bad, ...board.bad, ...notes.bad, ...questions.bad);
  return {
    timeline, sent: sent.items, verdicts: verdicts.flatMap((v) => v.items), gates: gates.items,
    board, now: inHand, notes: notes.items, questions: questions.items, lookbacks, loved: lovedMarks(r.text(at.hearts)),
  };
}
export type Sources = ReturnType<typeof sources>;
