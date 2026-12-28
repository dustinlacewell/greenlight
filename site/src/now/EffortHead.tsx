/** What an effort is, how it stands, who works on it, and the way to its card where their word is needed. */
import type { EffortRow } from '../../shared/effort.ts';
import { AliveDot } from '../ui/AliveDot.tsx';
import { hours } from '../ui/format.ts';
import { useNow } from '../ui/useNow.ts';
import { useToCard } from '../things/waits.ts';
import { Cut } from './Cut.tsx';
import { Makers } from './Makers.tsx';
import { nobody, STATE, untilWords } from './words.ts';

/** `named`: its name stands here; on a phone it stands in the bar above, with the way back. */
export function EffortHead({ row, named }: { row: EffortRow; named: boolean }) {
  const now = useNow();
  const judge = useToCard(row.waits[0]);
  const until = row.state === 'done' || row.state === 'you' ? undefined : untilWords(row.until, now);
  return (
    <header className="effort-head" data-help="What this is, how it stands, and who works on it.">
      {named && <h1>{row.name}</h1>}
      <p className={`effort-state is-${row.state}`}><b>{row.state === 'working' && <AliveDot />}{STATE[row.state]}</b>{until && <span>{until}</span>}</p>
      {row.now && <Cut className="effort-now">{hours(row.now)}</Cut>}
      {judge && <button type="button" className="effort-judge" onClick={judge}>Open it in Judge</button>}
      {row.hands.length > 0 ? <Makers hands={row.hands} effort={row.id} now={now} />
        : row.state !== 'done' && <p className="effort-nobody">{nobody(row, now)}</p>}
    </header>
  );
}
