/**
 * A talk as two sides. The order that began it is long and written for a machine: it stands behind a press. A long piece shows its first eight lines, the first sentence bold, until it is asked for. It
 * knows only of turns: whoever has turns can show them.
 */
import { useState } from 'react';
import { hours } from '../../ui/format.ts';
import { Markdown } from '../../ui/Markdown.tsx';
import { isLong, lead } from './fold.ts';

export interface Said { hour: string; who: 'director' | 'maker'; /** who of the makers, where the page says it */ name?: string; text: string }

/** The first words of the director to one maker. In a room, where each has a name, nobody gives an order. */
const isOrder = (turn: Said, i: number, of: Said[]) => i === 0 && turn.who === 'director' && !turn.name && of.length > 1;

function Order({ turn }: { turn: Said }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="director">
      <header><b>Director</b><time>{hours(turn.hour)}</time></header>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Fold the order' : 'Read the order'}</button>
      {open && <Markdown text={hours(turn.text)} />}
    </li>
  );
}

function Turn({ turn }: { turn: Said }) {
  const text = hours(turn.text);
  const long = isLong(text);
  const [open, setOpen] = useState(false);
  const [first, rest] = lead(text);
  return (
    <li className={turn.who}>
      <header><b>{turn.name ?? (turn.who === 'director' ? 'Director' : 'Maker')}</b><time>{hours(turn.hour)}</time></header>
      {long && !open ? <p className="talk-peek"><b>{first}</b> {rest}</p> : <Markdown text={text} />}
      {long && <button aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Fold' : 'Read all'}</button>}
    </li>
  );
}

export const Conversation = ({ turns }: { turns: Said[] }) => (
  turns.length === 0 ? <p className="nothing-yet">Nothing was said in it.</p>
    : <ol className="talk-turns">{turns.map((t, i) => (isOrder(t, i, turns) ? <Order key={i} turn={t} /> : <Turn key={i} turn={t} />))}</ol>
);
