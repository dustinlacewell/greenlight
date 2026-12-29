/** "Do they know your eye?": every bet that has opened, the newest first. */
import type { State } from '../../../shared/types.ts';
import { Panel } from '../../ui/Panel.tsx';
import { usePhone } from '../../ui/useNarrow.ts';
import { BetRow } from './BetRow.tsx';
import { Legend } from './Marks.tsx';
import { useBets } from './useBets.ts';
import './bet.css';

export function BetsPage({ film }: { film: State }) {
  const phone = usePhone();
  const { bets, lost } = useBets(film);
  const body = (
    <>
      {bets && bets.open.length > 0 && <ul className="bet-rows">{bets.open.map((b) => <BetRow key={`${b.shot}|${b.ts}`} bet={b} />)}</ul>}
      {bets && !bets.open.length && <p className="bet-empty">{bets.sealed.length ? 'A bet waits for your choice.' : 'No bet has opened yet.'}</p>}
      {!bets && <p className="bet-empty" role="status">{lost ? 'The bets could not be read.' : 'Opening…'}</p>}
    </>
  );
  if (phone) {
    return (
      <div className="bets-phone">
        <Legend />
        {body}
      </div>
    );
  }
  return (
    <div className="page-bets">
      <Panel name="Do they know your eye?" icon="eye" main className="bets" actions={<Legend />}
        help="Before you choose, the crew writes down its bet. A tick is what you chose, a ring is what they bet on. Press a film to watch it.">
        {body}
      </Panel>
    </div>
  );
}
