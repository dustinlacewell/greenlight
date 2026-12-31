/** Hands every page the design names to the one who can read it. Pure: the pages and the tree of the film are given. */
import { pages as at } from '../../shared/folders.ts';
import { readBoard } from '../read/board.ts';
import { readNow } from '../read/now.ts';
import { readGates } from '../read/gates.ts';
import { parseHearts } from '../../../core/formats/hearts.ts';
import { readLookBack } from '../read/lookback.ts';
import { readNotes } from '../read/notes.ts';
import { readQuestions } from '../read/questions.ts';
import { readSent } from '../read/sent.ts';
import type { Reader } from '../read/reader.ts';
import { notes as notesOf } from '../../../core/formats/notes.ts';
import { verdicts as verdictsOf } from '../../../core/formats/verdicts.ts';
import type { Seen } from '../../../core/rules/waiting.ts';
import type { Timeline } from '../../../core/formats/timeline.ts';
import { seenAsShots } from '../../../core/rules/shots.ts';
import { readVerdictPage } from '../read/verdicts.ts';
import { isVerdictPage } from '../../../core/formats/folders.ts';

/** The marks of what they love. A broken page of hearts holds none; the hearts' own part of the page says that. */
function lovedMarks(text: string): ReadonlySet<string> {
  try { return new Set(parseHearts(text).map((h) => h.hash)); } catch { return new Set(); }
}

export function sources(r: Reader, timeline: Timeline, now: Date) {
  const sent = readSent(r.text(at.sent));
  const pages = r.list(at.verdicts).filter(isVerdictPage);
  const judged = pages.map((f) => ({ kind: f.slice(0, -3), text: r.text(`${at.verdicts}/${f}`) }));
  const verdicts = judged.map((p) => readVerdictPage(p.kind, p.text));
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
  const loved = lovedMarks(r.text(at.hearts));
  return {
    timeline, sent: sent.items, verdicts: verdicts.flatMap((v) => v.items), gates: gates.items,
    board, now: inHand, notes: notes.items, questions: questions.items, lookbacks, loved,
    // the same pages as the rule of what waits reads them
    seen: { shots: seenAsShots(timeline), sent: sent.items, verdicts: judged.flatMap((p) => verdictsOf(p.text)), loved, notes: notesOf(r.text(at.notes)) } satisfies Seen,
  };
}
export type Sources = ReturnType<typeof sources>;
