/**
 * One card of options in their hands: which one is in front, what each wears, the word on all of them, sending it and
 * taking it back. The page of a choice and the desk's Judge both stand on this.
 */
import { useState } from 'react';
import type { Choice, Grade } from '../../shared/types.ts';
import { answered, box, newId, sendCard, useBox } from '../deck/box.ts';
import { useDraft } from '../deck/drafts.ts';
import { answerOf, nextBare, tapped, worn } from '../deck/marks.ts';
import type { Index } from '../film-index.ts';
import { giveBack, takeOptions, useDrawnOn } from '../markup/withCard.ts';
import { sayKey } from '../deck/OwnWords.tsx';
import { usePictures } from '../pictures/usePictures.ts';
import type { Steering } from '../steering.ts';

export const choiceCardKey = (shot: string, offer: Choice) => `choice:${shot}:${offer.ts}`;

export function useChoice(index: Index, shot: string, offer: Choice, steering: Steering) {
  const card = choiceCardKey(shot, offer);
  const { options } = offer;
  const { draft, set } = useDraft(card, !!offer.marked);
  const pics = usePictures(sayKey(card));
  const wears = worn(options, draft.marks);
  const [at, setAt] = useState(() => Math.max(0, wears.findIndex((w) => !w)));
  useBox();
  const drawn = useDrawnOn(options.map((o) => o.media.path)) > 0;
  const scene = index.sceneOf(shot)!;
  const held = index.shot(shot)!;
  const untouched = !Object.keys(draft.marks).length && !draft.words.trim();
  const sent = !!draft.sent || (!!offer.marked && untouched);
  const waits = box.held()?.card === card;

  function mark(on: number, grade: Grade) {
    const marks = tapped(draft.marks, options[on].n, grade);
    set({ marks, words: draft.words });
    const next = marks[options[on].n] ? nextBare(worn(options, marks), on) : undefined;
    setAt(next ?? on);
  }
  /** Taken back while the phone or the desk still holds it: nothing was written. */
  function takeBack(kept: { marks: typeof draft.marks; words: string }) {
    if (box.held()?.card !== card) throw new Error('That one is written. Mark it again to change it.');
    const was = box.undo();
    giveBack(was);
    pics.give(was?.pictures);
    answered.delete(card);
    set(kept);
  }
  /** `words`: as the field has them once the keyboard has let go. */
  function done(words = draft.words) {
    const kept = { marks: draft.marks, words };
    set({ ...kept, sent: true });
    sendCard({ id: newId(), at: Date.now(), card, title: held.name, words: words.trim(), pictures: pics.take(), kind: 'marks', shot, place: scene.domain, ...answerOf(options, kept.marks), ...takeOptions(options) });
    steering.remember(async () => takeBack(kept));
  }
  return {
    scene, held, options, wears, at, setAt, sent, waits, mark, done, takeBack: () => takeBack({ marks: draft.marks, words: draft.words }),
    words: draft.words, pics, setWords: (words: string) => set({ marks: draft.marks, words }),
    ready: wears.some(Boolean) || !!draft.words.trim() || drawn || pics.any,
  };
}
