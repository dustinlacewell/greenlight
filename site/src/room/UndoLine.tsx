/** What was just sent, for the seconds in which it can still be taken back. */
import { box, useBox } from '../deck/box.ts';
import { cardAddress, fileAddress } from '../desk/judge/address.ts';
import type { Index } from '../film-index.ts';
import { isFrame } from '../markup/sending.ts';
import { go } from '../route.ts';
import type { Steering } from '../steering.ts';

/** Where a card is looked at: in the row, or, marked earlier, by its file. */
const backTo = (card: string) => (card.startsWith('again:') ? fileAddress(card.slice(6)) : cardAddress(card));

/** `stay`: the page stays where it is after Undo; else Judge brings the thing to the front again. */
export interface Told { index: Index; steering: Steering; stay?: boolean }

export function UndoLine({ index, steering, stay }: Told) {
  useBox();
  const held = box.held();
  // A frame they drew on has its Undo at its film.
  if (!held || isFrame(held)) return null;
  // Nothing where nothing was picked: then it went in their words alone.
  const what = held.kind === 'verdict' ? held.grade : held.kind === 'marks' ? (held.marks.length ? `${held.marks.length} marked` : undefined)
    : held.kind === 'green' ? held.value && { yes: 'make it', later: 'not yet', no: 'no' }[held.value]
      : held.kind === 'question' && !held.choice ? undefined : 'answered';
  const name = held.kind === 'verdict' && held.thing !== 'film' ? index.nameOf(held.thing) : held.kind === 'verdict' ? '' : held.title;
  return (
    <div className="undo-line" role="status">
      <span>{what ? <>Sent: <b>{what}</b></> : <b>{held.drawn && !held.words ? 'Sent with your drawing' : 'Sent in your words'}</b>}{name && ` · ${name}`}</span>
      <button type="button" title="Take it back (Ctrl+Z)" onClick={() => { const card = held.card; void steering.undo(); if (!stay) go(backTo(card), true); }}>Undo</button>
    </div>
  );
}
