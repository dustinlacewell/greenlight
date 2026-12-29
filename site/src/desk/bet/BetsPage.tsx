/** "Do they know your eye?": every bet that has opened, the newest first. */
import type { State } from '../../../shared/types.ts';
import { PartHead } from '../../ui/PartHead.tsx';
import { BetRow } from './BetRow.tsx';
import { Legend } from './Marks.tsx';
import { useBets } from './useBets.ts';
import './bet.css';

export function BetsPage({ film }: { film: State }) {
  const { bets, lost } = useBets(film);
  return (
    <div data-help="Before you choose, the crew writes down its bet. A tick is what you chose, a ring is what they bet on. Press a film to watch it.">
      <PartHead name="Do they know your eye?" count={bets?.open.length || undefined}>{!!bets?.open.length && <Legend />}</PartHead>
      {bets && bets.open.length > 0 && <ul className="bet-rows">{bets.open.map((b) => <BetRow key={`${b.shot}|${b.ts}`} bet={b} />)}</ul>}
      {bets && !bets.open.length && <p className="part-none">{bets.sealed.length ? 'A bet waits for your choice.' : 'No bet has opened yet.'}</p>}
      {!bets && <p className="part-none" role="status">{lost ? 'The bets could not be read.' : 'Opening…'}</p>}
    </div>
  );
}
