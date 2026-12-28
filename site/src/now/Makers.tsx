/** Who works on it, on one line; pressed, what each of them does, since when and until when, and the way to their talk. */
import { useState } from 'react';
import type { Hand } from '../../shared/effort.ts';
import { hours } from '../ui/format.ts';
import { Link } from '../ui/Link.tsx';
import { effortAt } from './address.ts';
import { handWords, lastAt, makersNamed } from './words.ts';

const One = ({ hand, effort, now, named }: { hand: Hand; effort: string; now: number; named: boolean }) => (
  <li>
    <p>{named && <b>{hand.who}, </b>}{handWords(hand, now)}</p>
    {hand.does && <p>{hours(hand.does)}</p>}
    {hand.talk && <Link to={effortAt(effort, 'talk', hand.talk.path)}>Read their talk</Link>}
  </li>
);

export function Makers({ hands, effort, now }: { hands: Hand[]; effort: string; now: number }) {
  const [open, setOpen] = useState(false);
  const since = lastAt(Math.min(...hands.map((h) => h.since)), now);
  const does = hands.length === 1 ? hours(hands[0].does) : '';
  return (
    <div className={`makers${open ? ' open' : ''}`}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <b>{makersNamed(hands)}</b><span>since {since}{!open && does && `. ${does}`}</span><i aria-hidden="true">›</i>
      </button>
      {open && <ul>{hands.map((h) => <One key={h.key} hand={h} effort={effort} now={now} named={hands.length > 1} />)}</ul>}
    </div>
  );
}
