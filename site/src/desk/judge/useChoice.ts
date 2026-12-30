/** The options of a choice in the owner's hands: which one is in front, what each wears, the words on all of them, sending it and taking it back. */
import { useMemo, useState } from 'react';
import type { Choice } from '../../../shared/types.ts';
import type { Grade } from '../../../../core/formats/verdicts.ts';
import { answered, box, newId, sendCard } from '../../deck/box.ts';
import { useDraft } from '../../deck/drafts.ts';
import { answerOf, nextBare, tapped, worn } from '../../deck/marks.ts';
import { giveMark, takeMark } from '../../deck/worn.ts';
import type { Index } from '../../film-index.ts';
import { sendFrames } from '../../markup/sending.ts';
import { giveBack, takeOptions, useDrawnOn, useFramesOn } from '../../markup/withCard.ts';
import { usePictures } from '../../pictures/usePictures.ts';
import type { Steering } from '../../steering.ts';

const NONE: Choice['options'] = [];

/** `card`: its key; no `offer`: something else is in front. */
export function useChoice(card: string, offer: Choice | undefined, index: Index, steering: Steering) {
  const options = offer?.options ?? NONE;
  const { draft, set } = useDraft(card, !!offer?.marked);
  const pics = usePictures(`say:${card}`);
  const wears = worn(options, draft.marks);
  // It opens at the first one without a mark.
  const first = useMemo(() => Math.max(0, wears.findIndex((w) => !w)), [card]);
  const [own, setOwn] = useState({ card, at: first });
  const at = own.card === card ? own.at : first;
  const setAt = (to: number) => setOwn({ card, at: to });
  const files = options.map((o) => o.media.path);
  const drawn = useDrawnOn(files) > 0;
  const framed = useFramesOn(files) > 0;
  const untouched = !Object.keys(draft.marks).length && !draft.words.trim();
  const sent = !!draft.sent || (!!offer?.marked && untouched);
  const answers = wears.some(Boolean) || !!draft.words.trim() || drawn || pics.any;

  function mark(on: number, grade: Grade) {
    const marks = tapped(draft.marks, options[on].n, grade);
    set({ marks, words: draft.words });
    const next = marks[options[on].n] ? nextBare(worn(options, marks), on) : undefined;
    setAt(next ?? on);
  }
  /** True where the card has its answer now; drawings on frames of films are remarks of their own, and go before it. */
  function send(): boolean {
    const shot = offer!.thing;
    sendFrames(files, shot, steering);
    if (!answers) return false;
    const kept = { marks: draft.marks, words: draft.words };
    const answer = answerOf(options, kept.marks);
    const pictures = pics.take();
    set({ ...kept, sent: true });
    sendCard({ id: newId(), at: Date.now(), card, title: index.nameOf(shot), words: kept.words.trim(), pictures, kind: 'marks', shot, place: index.sceneOf(shot)?.domain ?? 'whole', ...answer, ...takeOptions(options) });
    for (const m of answer.marks) giveMark(m.file, shot, m.grade);
    steering.remember(async () => {
      if (box.held()?.card !== card) throw new Error('That one is written. Mark it again to change it.');
      giveBack(box.undo());
      pics.give(pictures);
      for (const m of answer.marks) takeMark(m.file);
      answered.delete(card);
      set(kept);
    });
    return true;
  }
  return { options, wears, at, setAt, mark, send, words: draft.words, pics, setWords: (words: string) => set({ marks: draft.marks, words }), ready: (answers && !sent) || framed };
}
export type InHands = ReturnType<typeof useChoice>;
