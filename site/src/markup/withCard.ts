/** What was drawn on the pictures of a card, or typed beside a drawing, goes out with the card's words and marks in one Send. */
import { joinWords } from '../../shared/drawn.ts';
import { fitted, linesOf, MOST_POINTS } from '../../shared/strokes.ts';
import type { Drawn, Reply } from '../../shared/types.ts';
import { newId } from '../deck/box.ts';
import { givePictures, takePictures } from '../pictures/lists.ts';
import type { Steering } from '../steering.ts';
import { draftOn, dropDraft, keepDraft, markKey, type Draft } from './drafts.ts';
import { sendFrame } from './sending.ts';

export { useDrawnOn, useFramesOn } from './drafts.ts';

/** `share`: how many go together. The request must stay small enough to outlive its page. */
const drawnOf = (d: Draft, share = 1): Drawn =>
  ({ id: d.id, file: d.file, lines: fitted(linesOf(d.drawing), d.shape ?? 1, Math.floor(MOST_POINTS / share)), words: '' });

/** Their pictures and the field's own, as one list; nothing, where there are none. */
const both = (...lists: (string[] | undefined)[]): { pictures?: string[] } => {
  const pictures = lists.flatMap((l) => l ?? []);
  return pictures.length ? { pictures } : {};
};

/** Of the one picture an answer is on: its words are the answer's own from now on, after them what was typed at the card. */
export function takeWith(file: string | undefined, words: string, pictures?: string[]): { words: string; pictures?: string[]; drawn?: Drawn[] } {
  const draft = file ? draftOn(file) : undefined;
  if (!draft) return { words, ...both(pictures) };
  dropDraft(draft.id);
  const drawn = drawnOf(draft);
  return { words: joinWords(draft.words, words), ...both(takePictures(markKey(draft.id)), pictures), ...(drawn.lines.length ? { drawn: [drawn] } : {}) };
}

/** Of a card of options: each drawing keeps the words typed beside it. */
export function takeOptions(options: { n: number; media: { path: string } }[]): { drawn?: Drawn[] } {
  const all = options.flatMap(({ n, media }) => { const draft = draftOn(media.path); return draft ? [{ n, draft }] : []; });
  for (const { draft } of all) dropDraft(draft.id);
  const drawn = all.map(({ n, draft }) => ({ ...drawnOf(draft, all.length), n, words: draft.words.trim(), ...both(takePictures(markKey(draft.id))) })).filter((d) => d.lines.length || d.words || d.pictures);
  return drawn.length ? { drawn } : {};
}

/** On a picture that waits for no answer: a note, with the words typed under the picture. False where nothing is drawn. */
export function sendDrawnNote(file: string, words: string, thing: string, steering: Steering, pictures?: string[]): boolean {
  const draft = draftOn(file);
  if (draft) sendFrame({ ...draft, words: joinWords(draft.words, words), ...both(takePictures(markKey(draft.id)), pictures) }, thing, undefined, steering);
  return !!draft;
}

/** Undo: the drawings are unfinished again. Another name each: were the first on its way after all, this one must not count as the same. */
export function giveBack(reply: Reply | undefined): void {
  for (const d of reply?.drawn ?? []) {
    const id = newId();
    givePictures(markKey(id), d.pictures);
    keepDraft({ id, file: d.file, drawing: d.lines, words: d.words, pictures: d.pictures });
  }
}
