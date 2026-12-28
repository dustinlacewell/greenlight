import type { CardRow } from '../../shared/effort.ts';
import { JobName } from './JobName.tsx';
import { waitWords } from './words.ts';

/** One that waits, with its place in the line. */
export const WaitRow = ({ row, place, name, now }: { row: CardRow; place: number; name?: string; now: number }) => (
  <li className="card-row is-wait"><b className="place">{place}</b><JobName effort={row.effort} name={name} job={row.name} /><time>{waitWords(row.since, now)}</time></li>
);
