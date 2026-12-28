/** The left column: what waits, one row each, and what was marked today. */
import type { Card } from '../../deck/cards.ts';
import type { Index } from '../../film-index.ts';
import { Link } from '../../ui/Link.tsx';
import { Mark } from '../../ui/Mark.tsx';
import { Panel } from '../../ui/Panel.tsx';
import { Thumb } from '../../ui/Thumb.tsx';
import type { Judged } from '../../deck/worn.ts';
import { titleOf } from '../../ui/title.ts';
import { askedOf } from './queue.ts';

const stillOf = (card: Card) => (card.type === 'choice' ? card.options[0]?.media : card.media);

export function WaitingList({ cards, front }: { cards: Card[]; front?: string }) {
  return (
    <Panel name="Waits for you" icon="queue" count={cards.length || undefined} className="waiting" help="What waits for your word. Click a row to look at it.">
      <ul className="rows">
        {cards.map((c) => {
          const media = stillOf(c);
          return (
            <li key={c.key}>
              <Link to={`/judge?at=${encodeURIComponent(c.key)}`} className={`row-wait${c.key === front ? ' here' : ''}`} aria-current={c.key === front}>
                <Thumb media={media} />
                <span><b>{c.title}</b><em>{askedOf(c, cards)}</em></span>
              </Link>
            </li>
          );
        })}
      </ul>
      {cards.length === 0 && <p className="nothing-yet">Nothing.</p>}
    </Panel>
  );
}

export function JudgedList({ rows, index, open }: { rows: Judged[]; index: Index; open?: string | null }) {
  return (
    <Panel name="Judged today" icon="check" count={rows.length || undefined} className="judged" help="What you marked today. Click one to change its mark.">
      <ul className="rows">
        {rows.map((r) => (
          <li key={r.file}>
            <Link to={`/?f=${encodeURIComponent(r.file)}`} className={`row-judged${r.file === open ? ' here' : ''}`}>
              <Thumb path={r.file} />
              <b>{r.thing === 'film' ? titleOf(r.file, index) : index.nameOf(r.thing)}</b>
              <Mark grade={r.grade} />
            </Link>
          </li>
        ))}
      </ul>
      {rows.length === 0 && <p className="nothing-yet">Nothing yet.</p>}
    </Panel>
  );
}
