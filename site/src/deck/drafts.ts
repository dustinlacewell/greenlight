/**
 * What stands on a card of options before "Done": the marks and the word. Kept in the phone's storage, so that a phone
 * that sleeps, "Later" or Undo loses nothing.
 */
import { useState } from 'react';
import type { Marks } from './marks.ts';

/** `sent`: "Done" was pressed. Once the film's words say so too, they are the truth and not this. */
export interface Draft { marks: Marks; words: string; sent?: boolean }

const KEY = 'greenlight.marks';
const MOST = 20;
const EMPTY: Draft = { marks: {}, words: '' };
let spare: Record<string, Draft> = {};
const all = (): Record<string, Draft> => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? spare; } catch { return spare; }
};
function keep(card: string, draft: Draft) {
  const { [card]: _, ...rest } = all();
  spare = Object.fromEntries([...Object.entries(rest), [card, draft]].slice(-MOST));
  try { localStorage.setItem(KEY, JSON.stringify(spare)); } catch { /* kept in the page */ }
}

/** `answered`: the film's words say that this card was sent. */
export function useDraft(card: string, answered = false) {
  const [own, setOwn] = useState<{ card: string; draft: Draft }>();
  const kept = own?.card === card ? own.draft : all()[card] ?? EMPTY;
  const draft = kept.sent && answered ? EMPTY : kept;
  const set = (next: Draft) => { keep(card, next); setOwn({ card, draft: next }); };
  return { draft, set };
}
