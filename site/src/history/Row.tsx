/** One thing that happened: the hour, who, on which shot, one plain sentence, its pictures small. All of it opens what lies behind; a picture opens itself. */
import type { HistoryPlace, HistoryRow } from '../../shared/history.ts';
import { Plate } from '../lines/Plate.tsx';
import { hours } from '../ui/format.ts';
import { Link } from '../ui/Link.tsx';
import { Mark } from '../ui/Mark.tsx';
import { hour } from '../ui/format.ts';
import { behindOf, placeName, whoOf } from './words.ts';

export function Row({ row, places, to, on }: { row: HistoryRow; places: HistoryPlace[]; to: string; on: boolean }) {
  const [who, place, much] = [whoOf(row), placeName(row.places, places), behindOf(row)];
  return (
    <li className={`hy-row${on ? ' on' : ''}`} data-key={row.key}>
      <time>{row.hourless ? '' : hour(row.ts)}</time>
      <div className="hy-said">
        <Link to={to} className="hy-open" aria-label={[who, place, row.name ?? row.words].filter(Boolean).join(', ')} aria-current={on || undefined} />
        <header><b>{who}</b>{place && <span>{place}</span>}{row.grade && <Mark grade={row.grade} />}</header>
        {row.name && row.name !== place && <p className="hy-name">{row.name}</p>}
        {row.words && <p className="hy-words">{hours(row.words)}</p>}
        {much && <small>{much}</small>}
        {row.files.length > 0 && (
          <div className="hy-pics">
            {row.files.map((f) => <Plate key={f.path} shot={f} name={row.files.length === 1 ? row.name : undefined} width={160} />)}
            {row.of && <small>{row.of - row.files.length} more</small>}
          </div>
        )}
      </div>
    </li>
  );
}
