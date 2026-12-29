/** A marked frame or picture goes the way of every answer: held while Undo stands, then sent until the server has it. */
import { frameOf, secondOf } from '../../shared/frame.ts';
import { fitted, linesOf } from '../../shared/strokes.ts';
import type { FilmInfo, Reply } from '../../shared/types.ts';
import { box, newId, UNDO_MS } from '../deck/box.ts';
import { length } from '../ui/format.ts';
import type { Steering } from '../steering.ts';
import { givePictures } from '../pictures/lists.ts';
import { dropDraft, frameOn, keepDraft, markKey, type Draft } from './drafts.ts';

const FRAME = 'frame:';
/** It answers no card of Judge, so its Undo stands at the film it was drawn on. */
export const isFrame = (reply: Pick<Reply, 'card'>): boolean => reply.card.startsWith(FRAME);

/** What goes to the server. Pure but for the hour. */
export const replyOf = (draft: Draft, thing: string, film?: FilmInfo): Reply => ({
  id: draft.id, at: Date.now(), card: `${FRAME}${draft.id}`, title: draft.second === undefined ? 'Your drawing' : `The frame at ${length(Math.floor(draft.second))}`, words: draft.words.trim(), ...(draft.pictures?.length ? { pictures: draft.pictures } : {}),
  kind: 'note', thing, file: draft.file,
  frame: { ...(draft.second === undefined ? {} : { second: film ? secondOf(frameOf(draft.second, film), film) : draft.second }),
    lines: fitted(linesOf(draft.drawing), film ? film.height / film.width : draft.shape ?? 1) },
});

export function sendFrame(draft: Draft, thing: string, film: FilmInfo | undefined, steering: Steering): void {
  const reply = replyOf(draft, thing, film);
  box.hold(reply);
  dropDraft(draft.id);
  setTimeout(() => box.release(reply.id), UNDO_MS);
  steering.remember(async () => {
    if (box.held()?.id !== reply.id) throw new Error('That one is sent already.');
    box.undo();
    // Another name: were the first one on its way after all, this one must not count as the same.
    const id = newId();
    givePictures(markKey(id), draft.pictures);
    keepDraft({ ...draft, id });
  });
}

/** Of films that are options or go with a question: each frame that was drawn on is a remark of its own. */
export function sendFrames(files: string[], thing: string, steering: Steering): void {
  for (const file of files) { const draft = frameOn(file); if (draft) sendFrame(draft, thing, undefined, steering); }
}
